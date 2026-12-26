// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The model kit. A prop is a few blocks, tubes and balls put together, then
 * turned into one mesh with its colours and its soft shading painted into the
 * vertices. Shading is baked from the same shapes as distance fields, so
 * creases and undersides darken for free. Every prop in every place uses one
 * material, so the whole country costs one shader to build and one draw per
 * kind.
 */
import * as THREE from "three";
import { GIVE, weight } from "../bodies/heavy";
import { WIND } from "../physics/air";
import { FIELD } from "../physics/field";
import { RING, ring } from "../physics/lines";
import { GRAIN } from "./grain";
import { MATTER, matter } from "./matter";

export type V3 = [number, number, number];
/**
 * How a part moves, all on the GPU: sway in the wind, turn about its pivot,
 * flap, turn about y, or ride the water.
 */
export type Move = {
	kind: "sway" | "spin" | "flap" | "beam" | "curl" | "ring";
	amount: number;
	pivot?: V3;
};
const MOVES = { sway: 1, spin: 2, flap: 3, beam: 4, curl: 5, ring: 6 } as const;
export interface Part {
	at?: V3;
	rot?: V3;
	scale?: V3;
	move?: Move;
	glow?: number;
	/** Second colour towards the top. */
	top?: number;
	/** Leave it out of the baked shading (thin things). */
	open?: boolean;
	/** Light it like the ground it grows from, not like a card. */
	grass?: boolean;
	/** What it is made of (`places/surface.ts`). */
	mat?: number;
	/** A colour for every point, instead of one or two. */
	paint?: (x: number, y: number, z: number, up: number) => number;
	/**
	 * What its surface is made of, drawn at the true size of the world. Only for
	 * parts that stand still.
	 */
	surf?: Surf;
	/**
	 * Which loose thing it belongs to, 1 to 24: something that can be taken off
	 * this one prop and not off its neighbours.
	 */
	loose?: number;
}
export type Surf = "leaves" | "cover" | "wood" | "iron" | "scroll";
const SURF: Record<Surf, number> = {
	leaves: 1,
	cover: 2,
	wood: 3,
	iron: 4,
	scroll: 5,
};
type Solid = {
	inv: THREE.Matrix4;
	sdf: (p: THREE.Vector3) => number;
	k: number;
};
const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const soft = new THREE.Color();
const soft2 = new THREE.Color();

/**
 * A box with one bevel all round and normals that make the bevel look turned.
 * 44 triangles.
 */
function bevelBox(
	w: number,
	h: number,
	d: number,
	r: number,
): THREE.BufferGeometry {
	const a = [w / 2, h / 2, d / 2];
	r = Math.min(r, ...a.map((v) => v * 0.95));
	const pos: number[] = [];
	const nor: number[] = [];
	const idx: number[] = [];
	const vid = (axis: number, s: V3) =>
		axis * 8 + (s[0] > 0 ? 1 : 0) + (s[1] > 0 ? 2 : 0) + (s[2] > 0 ? 4 : 0);
	for (let axis = 0; axis < 3; axis++) {
		for (let c = 0; c < 8; c++) {
			const s = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1];
			for (let k = 0; k < 3; k++) {
				pos.push(s[k] * (k === axis ? a[k] : a[k] - r));
				nor.push(k === axis ? s[k] : 0);
			}
		}
	}
	const tri = (i: number, j: number, k: number) => {
		const p = (n: number) =>
			new THREE.Vector3(pos[n * 3], pos[n * 3 + 1], pos[n * 3 + 2]);
		const A = p(i);
		const n = p(j).sub(A).cross(p(k).sub(A));
		if (n.dot(A.add(p(j)).add(p(k))) < 0) {
			idx.push(i, k, j);
		} else {
			idx.push(i, j, k);
		}
	};
	for (let axis = 0; axis < 3; axis++) {
		for (const sg of [-1, 1]) {
			const u = (axis + 1) % 3;
			const v = (axis + 2) % 3;
			const at = (x: number, y: number) => {
				const s: V3 = [0, 0, 0];
				s[axis] = sg;
				s[u] = x;
				s[v] = y;
				return vid(axis, s);
			};
			tri(at(-1, -1), at(1, -1), at(1, 1));
			tri(at(-1, -1), at(1, 1), at(-1, 1));
		}
	}
	for (let along = 0; along < 3; along++) {
		const u = (along + 1) % 3;
		const v = (along + 2) % 3;
		for (const x of [-1, 1]) {
			for (const y of [-1, 1]) {
				const at = (axis: number, t: number) => {
					const s: V3 = [0, 0, 0];
					s[along] = t;
					s[u] = x;
					s[v] = y;
					return vid(axis, s);
				};
				tri(at(u, -1), at(u, 1), at(v, 1));
				tri(at(u, -1), at(v, 1), at(v, -1));
			}
		}
	}
	for (let c = 0; c < 8; c++) {
		const s: V3 = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1];
		tri(vid(0, s), vid(1, s), vid(2, s));
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
	g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
	g.setIndex(idx);
	return g;
}

export class Model {
	private bits: { g: THREE.BufferGeometry; colour: number; part: Part }[] = [];
	private solids: Solid[] = [];
	/**
	 * `floor` is where the ground is for the baked shading; null for things in
	 * the air.
	 */
	constructor(private floor: number | null = 0) {}
	/** What the next parts are made of. */
	mat = 0;
	of(mat: number) {
		this.mat = mat;
		return this;
	}
	/** Any shape at all. `sdf` lets it shade the parts next to it. */
	raw(
		g: THREE.BufferGeometry,
		colour: number,
		part: Part = {},
		sdf: ((p: THREE.Vector3) => number) | null = null,
	) {
		return this.put(g, colour, part, sdf);
	}
	private put(
		g: THREE.BufferGeometry,
		colour: number,
		part: Part,
		sdf: ((p: THREE.Vector3) => number) | null,
	) {
		const m = new THREE.Matrix4().compose(
			new THREE.Vector3(...(part.at ?? [0, 0, 0])),
			new THREE.Quaternion().setFromEuler(
				new THREE.Euler(...(part.rot ?? [0, 0, 0])),
			),
			new THREE.Vector3(...(part.scale ?? [1, 1, 1])),
		);
		if (part.surf) {
			const p = g.getAttribute("position");
			g.setAttribute(
				"loc",
				new THREE.BufferAttribute(new Float32Array(p.array as Float32Array), 3),
			);
			g.computeBoundingBox();
			const b = g.boundingBox as THREE.Box3;
			g.userData.high =
				b.max.y - b.min.y > b.max.x - b.min.x
					? b.max.y - b.min.y
					: -(b.max.x - b.min.x);
		}
		g.applyMatrix4(m);
		this.bits.push({
			g,
			colour,
			part:
				part.mat === undefined && this.mat ? { ...part, mat: this.mat } : part,
		});
		if (sdf && !part.open) {
			this.solids.push({
				inv: m.clone().invert(),
				sdf,
				k: Math.min(...(part.scale ?? [1, 1, 1])),
			});
		}
		return this;
	}
	box(
		w: number,
		h: number,
		d: number,
		colour: number,
		part: Part = {},
		bevel = 0.08,
	) {
		return this.put(bevelBox(w, h, d, bevel), colour, part, (p) => {
			const x = Math.abs(p.x) - w / 2;
			const y = Math.abs(p.y) - h / 2;
			const z = Math.abs(p.z) - d / 2;
			return (
				Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) +
				Math.min(Math.max(x, y, z), 0)
			);
		});
	}
	/**
	 * A box with sharp edges, for the hundredth book on a shelf. 12 triangles.
	 */
	slab(w: number, h: number, d: number, colour: number, part: Part = {}) {
		const g = new THREE.BoxGeometry(w, h, d);
		g.deleteAttribute("uv");
		return this.put(g, colour, { open: true, ...part }, null);
	}
	/** A tube standing on its base at y = 0. */
	tube(
		r0: number,
		r1: number,
		h: number,
		colour: number,
		part: Part = {},
		seg = 10,
	) {
		const b = Math.min(0.08, h * 0.2, Math.max(r0, r1) * 0.3);
		const pts = [
			[0, 0],
			[Math.max(r0 - b * 0.4, 0.001), 0],
			[r0, b * 0.5],
			[r1, h - b],
			[Math.max(r1 - b, 0), h],
			[0, h],
		]
			.filter(([r], i) => i === 0 || i === 5 || r > 0.0009)
			.map(([r, y]) => new THREE.Vector2(r, y));
		const g = new THREE.LatheGeometry(pts, seg);
		g.deleteAttribute("uv");
		return this.put(g, colour, part, (p) => {
			const k = Math.max(0, Math.min(1, p.y / h));
			const a = Math.hypot(p.x, p.z) - (r0 + (r1 - r0) * k);
			const y = Math.max(-p.y, p.y - h);
			return (
				Math.hypot(Math.max(a, 0), Math.max(y, 0)) + Math.min(Math.max(a, y), 0)
			);
		});
	}
	/** A ball, or with `rough` a lump: hand-cut rather than turned. */
	ball(r: number, colour: number, part: Part = {}, detail = 1, rough = 0) {
		const g = new THREE.IcosahedronGeometry(r, detail);
		const p = g.getAttribute("position");
		for (let i = 0; i < p.count; i++) {
			tmp.fromBufferAttribute(p, i);
			const n =
				1 +
				rough *
					(Math.sin((tmp.x * 5.1) / r + 1) * Math.sin((tmp.y * 4.3) / r + 2) +
						Math.sin((tmp.z * 6.7) / r)) *
					0.5;
			tmp.multiplyScalar(n);
			p.setXYZ(i, tmp.x, tmp.y, tmp.z);
		}
		g.deleteAttribute("uv");
		const w = weld(g);
		w.computeVertexNormals();
		return this.put(w, colour, part, (q) => q.length() - r);
	}
	/** A flat card, seen from both sides: blades, sails, pages. */
	card(pts: V3[], colour: number, part: Part = {}) {
		const g = new THREE.BufferGeometry();
		const n = pts.length;
		const pos = [...pts, ...pts].flat();
		const a = new THREE.Vector3(...pts[0]);
		const nn = new THREE.Vector3(...pts[1])
			.sub(a)
			.cross(new THREE.Vector3(...pts[2]).sub(a))
			.normalize();
		const nor = part.grass
			? [...pts, ...pts].flatMap(() => [-0.25, 0.86, 0.44])
			: [
					...pts.map(() => [nn.x, nn.y, nn.z]),
					...pts.map(() => [-nn.x, -nn.y, -nn.z]),
				].flat();
		const idx: number[] = [];
		for (let i = 1; i + 1 < n; i++) {
			idx.push(0, i, i + 1, n, n + i + 1, n + i);
		}
		g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
		g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
		g.setIndex(idx);
		return this.put(g, colour, { open: true, ...part }, null);
	}
	add(f: (m: Model) => void) {
		f(this);
		return this;
	}
	/** Any shape at all, with half sizes for the baked shading. */
	shape(g: THREE.BufferGeometry, half: V3, colour: number, part: Part = {}) {
		return this.put(g, colour, part, (q) => {
			const x = Math.abs(q.x) - half[0];
			const y = Math.abs(q.y) - half[1];
			const z = Math.abs(q.z) - half[2];
			return (
				Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) +
				Math.min(0, Math.max(x, y, z))
			);
		});
	}
	/**
	 * Darkness at a point: how much closer the nearest surface is than open air
	 * would make it.
	 */
	private shade(p: THREE.Vector3, n: THREE.Vector3): number {
		let dark = 0;
		let w = 1;
		for (const h of [0.08, 0.22, 0.5, 1.0, 1.8]) {
			tmp.copy(n).multiplyScalar(h).add(p);
			let d = this.floor === null ? 9 : tmp.y - this.floor;
			for (const s of this.solids) {
				d = Math.min(d, s.sdf(tmp2.copy(tmp).applyMatrix4(s.inv)) * s.k);
			}
			dark += (w * Math.max(0, h - d)) / h;
			w *= 0.72;
		}
		return Math.max(0.16, 1 - dark * 0.36);
	}
	build(): THREE.BufferGeometry {
		let nv = 0;
		let ni = 0;
		for (const { g } of this.bits) {
			nv += g.getAttribute("position").count;
			ni += (g.index as THREE.BufferAttribute).count;
		}
		const pos = new Float32Array(nv * 3);
		const nor = new Float32Array(nv * 3);
		const tint = new Uint8Array(nv * 4);
		const fx = new Float32Array(nv * 4);
		const piv = new Float32Array(nv * 3);
		const idx = nv > 65000 ? new Uint32Array(ni) : new Uint16Array(ni);
		let v = 0;
		let ii = 0;
		const P = new THREE.Vector3();
		const N = new THREE.Vector3();
		const box = new THREE.Box3();
		for (const { g, colour, part } of this.bits) {
			const p = g.getAttribute("position");
			const n = g.getAttribute("normal");
			soft.setHex(colour, THREE.LinearSRGBColorSpace);
			soft2.setHex(part.top ?? colour, THREE.LinearSRGBColorSpace);
			g.computeBoundingBox();
			const bb = g.boundingBox as THREE.Box3;
			const tall = Math.max(0.001, bb.max.y - bb.min.y);
			box.union(bb);
			const piv0 = part.move?.pivot ?? [0, bb.min.y, 0];
			for (let i = 0; i < p.count; i++) {
				P.fromBufferAttribute(p, i);
				N.fromBufferAttribute(n, i);
				const a = part.glow ? 1 : this.shade(P, N);
				const up = (P.y - bb.min.y) / tall;
				const j = v + i;
				pos.set([P.x, P.y, P.z], j * 3);
				nor.set([N.x, N.y, N.z], j * 3);
				const q = part.top === undefined ? 0 : up;
				if (part.paint) {
					soft.setHex(
						part.paint(P.x, P.y, P.z, N.y),
						THREE.LinearSRGBColorSpace,
					);
					soft2.copy(soft);
				}
				tint.set(
					[
						(soft.r + (soft2.r - soft.r) * q) * 255,
						(soft.g + (soft2.g - soft.g) * q) * 255,
						(soft.b + (soft2.b - soft.b) * q) * 255,
						a * 255,
					],
					j * 4,
				);
				fx.set(
					[
						part.move ? MOVES[part.move.kind] : 0,
						part.move?.amount ?? (part.surf ? g.userData.high : 0),
						part.surf ? -SURF[part.surf] : (part.glow ?? 0),
						part.loose ?? -(part.mat ?? 0),
					],
					j * 4,
				);
				const loc = part.surf && !part.move ? g.getAttribute("loc") : null;
				piv.set(loc ? [loc.getX(i), loc.getY(i), loc.getZ(i)] : piv0, j * 3);
			}
			const gi = g.index as THREE.BufferAttribute;
			for (let i = 0; i < gi.count; i++) {
				idx[ii + i] = gi.getX(i) + v;
			}
			ii += gi.count;
			v += p.count;
			g.dispose();
		}
		const out = new THREE.BufferGeometry();
		out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
		out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
		out.setAttribute("tint", new THREE.BufferAttribute(tint, 4, true));
		out.setAttribute("fx", new THREE.BufferAttribute(fx, 4));
		out.setAttribute("pivot", new THREE.BufferAttribute(piv, 3));
		out.setIndex(new THREE.BufferAttribute(idx, 1));
		out.boundingBox = box;
		out.computeBoundingSphere();
		return out;
	}
}
/** Join corners that share a place, so a lump shades smoothly. */
function weld(g: THREE.BufferGeometry) {
	const p = g.getAttribute("position");
	const seen = new Map<string, number>();
	const pos: number[] = [];
	const idx: number[] = [];
	for (let i = 0; i < p.count; i++) {
		const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
		let j = seen.get(k);
		if (j === undefined) {
			j = pos.length / 3;
			seen.set(k, j);
			pos.push(p.getX(i), p.getY(i), p.getZ(i));
		}
		idx.push(j);
	}
	const o = new THREE.BufferGeometry();
	o.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
	o.setIndex(idx);
	return o;
}

/**
 * Movement of the country. `iKind`: its own number, what it does as a whole (0
 * stands, 1 floats on water, 2 flies in a wide ring, 3 drifts like a page or a
 * seed, 4 hops like spray), its speed, and when it arrived.
 */
const LIVE = /* glsl */ `
	${GIVE}
	${WIND}
	${FIELD}
	${RING}
	attribute vec4 tint;
	attribute vec4 fx;
	attribute vec3 pivot;
	uniform float uTime;
	uniform float uWind;
	uniform float uBite;
	varying float vSheen;
	varying float vDark;
	uniform vec4 uLoom;
	uniform float uLoomK;
#ifdef USE_INSTANCING
	attribute vec4 iKind;
	attribute float iGone;
#endif
	mat2 turn( float a ) {
		float c = cos( a );
		float s = sin( a );
		return mat2( c, s, -s, c );
	}
	void live( inout vec3 p, inout vec3 n ) {
#ifdef USE_INSTANCING
		if ( fx.w > 0.5 && mod( floor( iGone / exp2( fx.w - 1.0 ) ), 2.0 ) > 0.5 ) {
			p = vec3( 0.0, -999.0, 0.0 );
			return;
		}
		float own = iKind.x;
		vec3 root = instanceMatrix[ 3 ].xyz;
		vSheen = 0.0;
		vDark = uLoomK * smoothstep( 1.04, 0.96, length( ( root.xz - uLoom.xy ) / uLoom.zw ) );
#else
		float own = 0.0;
		vec3 root = vec3( 0.0 );
		vSheen = 0.0;
		vDark = 0.0;
#endif
		if ( fx.x > 0.5 ) {
			vec3 q = p - pivot;
			if ( fx.x < 1.5 ) {
				float gust = gustAt( root.xz, uTime );
				float bow = ( gust * 0.95 - 0.35 + 0.22 * gust * sin( uTime * 4.3 + own * 6.0 ) ) * fx.y * q.y * uWind;
				p.x -= 0.93 * bow;
				p.z += 0.36 * bow;
				vSheen = smoothstep( 1.25, 1.75, gust ) * step( 0.05, fx.y );
				/* the wind of physics/air.ts */
				if ( fx.y > 0.05 ) {
					vec3 b = leaning( root.xz );
					float bl = length( b.xy );
					vec2 to = bl > 0.02 ? b.xy / bl : vec2( cos( own * 40.0 ), sin( own * 40.0 ) );
					float k = min( max( bl, b.z * ( 1.25 + 0.2 * own ) ), 1.42 );
					if ( k > 0.004 ) {
						p.xz += to * sin( k ) * q.y * 0.95;
						p.y -= ( 1.0 - cos( k ) ) * q.y * 0.97;
						vSheen = max( vSheen, min( bl, 1.0 ) * ( 1.0 - b.z ) );
					}
				}
			}
			else if ( fx.x < 2.5 ) {
				mat2 r = turn( uTime * fx.y + own * 6.28 );
				q.xy = r * q.xy;
				n.xy = r * n.xy;
				p = pivot + q;
			}
			else if ( fx.x < 3.5 ) {
				mat2 r = turn( sin( uTime * ( 7.0 + own * 2.5 ) + own * 20.0 ) * 0.75 * sign( q.z ) * fx.y );
				q.yz = r * q.yz;
				n.yz = r * n.yz;
				p = pivot + q;
			}
			else if ( fx.x < 4.5 ) {
				mat2 r = turn( uTime * fx.y );
				q.xz = r * q.xz;
				n.xz = r * n.xz;
				p = pivot + q;
			}
			else if ( fx.x < 5.5 ) {
				p.y += sin( uTime * 2.4 + own * 30.0 + q.x * 2.5 ) * fx.y * abs( q.x );
			}
#ifdef USE_INSTANCING
			else {
				vec2 r = ringing( root.xz );
				float h = max( p.y, 0.0 ) / 15.2;
				p.xz += r * 14.0 / length( instanceMatrix[ 1 ].xyz ) * h * sqrt( h ) * fx.y;
			}
			// a mast: it rings after a blow
#endif
		}
#ifdef USE_INSTANCING
		float t = uTime * iKind.z + own * 50.0;
		if ( iKind.y > 0.5 && iKind.y < 1.5 ) {
			mat2 r = turn( sin( t * 0.9 ) * 0.045 );
			p.xy = r * p.xy;
			n.xy = r * n.xy;
			p.y += sin( t * 0.7 + 1.0 ) * 0.12;
		}
		else if ( iKind.y > 1.5 && iKind.y < 2.5 ) {
			float a = t * 0.35;
			mat2 r = turn( -a );
			mat2 b = turn( 0.35 );
			p.xy = b * p.xy;
			p.xz = r * p.xz;
			n.xz = r * n.xz;
			p += vec3( sin( a ) * 9.0, sin( t * 0.6 ) * 1.2, cos( a ) * 4.0 );
		}
		else if ( iKind.y > 2.5 && iKind.y < 3.5 ) {
			mat2 r = turn( t * 0.8 );
			p.xz = r * p.xz;
			n.xz = r * n.xz;
			r = turn( sin( t * 1.1 ) * 0.7 );
			p.xy = r * p.xy;
			n.xy = r * n.xy;
			p += vec3( -mod( t * 1.6, 26.0 ) + 13.0, sin( t * 0.9 ) * 0.9 + sin( t * 0.37 ) * 1.3, cos( t * 0.5 ) * 1.6 );
		}
		else if ( iKind.y > 3.5 && iKind.y < 4.5 ) {
			float k = fract( t * 0.35 );
			p *= ( 1.0 - k ) * smoothstep( 0.0, 0.08, k );
			p += vec3( ( own - 0.5 ) * 1.6 * k, 5.2 * k * ( 1.0 - k ), ( fract( own * 7.0 ) - 0.3 ) * 1.4 * k );
		}
		else if ( iKind.y > 4.5 && iKind.y < 5.5 ) {
			float b = sin( uTime * 0.75 * iKind.z + own * 6.0 );
			p.y *= 1.0 + 0.022 * b * smoothstep( 0.0, 1.0, p.y );
		}
		// asleep: it breathes
		else if ( iKind.y > 5.5 && iKind.y < 6.5 ) {
			float k = fract( t / 18.0 );
			p.y -= k * 18.0;
			p.x -= k * 18.0 * 0.16 * min( iKind.z * 0.08, 1.0 );
		}
		// falls
		else if ( iKind.y > 6.5 && iKind.y < 7.5 ) {
			float k = fract( t / 16.0 );
			p *= smoothstep( 0.0, 0.08, k ) * ( 1.0 - k * k );
			mat2 r = turn( t * 0.6 );
			p.xz = r * p.xz;
			p += vec3( sin( t * 0.55 + own * 9.0 ) * 1.1, k * 16.0, cos( t * 0.4 ) * 0.8 );
		}
		// rises
		else if ( iKind.y > 7.5 && iKind.y < 8.5 ) {
			float k = fract( t / 90.0 );
			mat2 r = turn( t * 0.35 );
			p.xy = r * p.xy;
			n.xy = r * n.xy;
			r = turn( t * 0.22 + own * 9.0 );
			p.yz = r * p.yz;
			n.yz = r * n.yz;
			p *= smoothstep( 0.0, 0.05, k );
			p += vec3( k * k * 22.0, k * 10.0 + sin( t * 0.2 ), - k * 90.0 );
		}
		// is drawn away
		else if ( iKind.y > 9.5 ) {
			p.y += ( iKind.y > 10.5 ? 1.0 : -1.0 ) * uBite * 9.5;
		}
		// a jaw
		else if ( iKind.y > 8.5 ) {
			float k = fract( t / 9.0 );
			p.xz *= 0.15 + k;
			p.y *= 1.0 - k;
		}
		// a ring on water
		float came = uTime - iKind.w;
		if ( came < 1.0 ) {
			float k = clamp( came / 0.85, 0.0, 1.0 ) - 1.0;
			p *= max( 0.0, 1.0 + 2.2 * k * k * k + 1.2 * k * k );
		}
		if ( iKind.y < 0.5 ) p.y -= sunk( root.xz ) / max( length( instanceMatrix[ 1 ].xyz ), 0.001 );
#endif
	}
`;
/** What the things built here are made of is in `matter.ts`, with the land. */
/** Shared by every prop. `uWind` can be eased by the place. */
export const kitUniforms = {
	uTime: { value: 0 },
	uWind: { value: 1 },
	uLamp: { value: 1 },
	/** How far a jaw is shut. */
	uBite: { value: 0 },
	/** How much of the baked shading to use. */
	uShade: { value: 1 },
	/** How the wheat leans, from `physics/field.ts`, once there is one. */
	uField: { value: null as THREE.Texture | null },
	...ring,
};
let story: THREE.MeshLambertMaterial | null = null;
let depth: THREE.MeshDepthMaterial | null = null;
export function storyMaterial() {
	if (story) {
		return story;
	}
	/*
	 * its fragment shader is the land's (`matter.ts`): one of its own cost a
	 * first visit a third of a second
	 */
	story = matter(
		"story-prop",
		new THREE.MeshLambertMaterial(),
		MATTER.prop,
		(s) => {
			Object.assign(s.uniforms, kitUniforms, weight);
			s.vertexShader = s.vertexShader
				.replace("#include <common>", `#include <common>\n${LIVE}\n`)
				.replace(
					"#include <beginnormal_vertex>",
					`
						vec3 objectNormal = normal;
						vec3 lived = position;
						live( lived, objectNormal );
					`,
				)
				.replace(
					"#include <begin_vertex>",
					`
						vec3 transformed = lived;
						vTint = tint;
						vLoc = vec4( pivot, max( -fx.z, 0.0 ) );
						vSelf = vec2( fx.y, tint.r * 7.0 + tint.g * 13.0 );
						vMarks = vec4( max( fx.z, 0.0 ), max( -fx.w, 0.0 ), vSheen, vDark );
#ifdef USE_INSTANCING
						{
							float sc = length( instanceMatrix[ 1 ].xyz );
							vAt = position * vec3( length( instanceMatrix[ 0 ].xyz ), sc, length( instanceMatrix[ 2 ].xyz ) ) + vec3( iKind.x * 91.0, 0.0, iKind.x * 37.0 );
							vNow = normal;
						}
#else
						vAt = position;
						vNow = normal;
#endif
#ifdef USE_INSTANCING
						vLoc.xyz *= vec3( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 1 ].xyz ), length( instanceMatrix[ 2 ].xyz ) );
						vSelf.x *= length( instanceMatrix[ 1 ].xyz );
						float shift = ( iKind.x - 0.5 ) * 0.16;
						vTint.rgb *= 1.0 + shift * vec3( 1.0, 0.7, 0.2 );
#endif`,
				);
		},
	);
	return story;
}
export function storyDepth() {
	if (depth) {
		return depth;
	}
	depth = new THREE.MeshDepthMaterial();
	depth.customProgramCacheKey = () => "story-prop-shadow";
	depth.onBeforeCompile = (s) => {
		Object.assign(s.uniforms, kitUniforms, weight);
		s.vertexShader = s.vertexShader
			.replace("#include <common>", `#include <common>\n${LIVE}`)
			.replace(
				"#include <begin_vertex>",
				`
					vec3 transformed = position;
					vec3 idle = vec3( 0.0, 1.0, 0.0 );
					live( transformed, idle );
				`,
			);
	};
	return depth;
}
/**
 * One of a thing by itself. It is a crowd of one, so that it needs no shader of
 * its own.
 */
export function single(g: THREE.BufferGeometry): THREE.InstancedMesh {
	g.setAttribute(
		"iKind",
		new THREE.InstancedBufferAttribute(new Float32Array([0.5, 0, 1, -9]), 4),
	);
	g.setAttribute(
		"iGone",
		new THREE.InstancedBufferAttribute(new Float32Array(1), 1),
	);
	const m = new THREE.InstancedMesh(g, storyMaterial(), 1);
	m.setMatrixAt(0, new THREE.Matrix4());
	m.frustumCulled = false;
	m.customDepthMaterial = storyDepth();
	return m;
}
const KEEP = -8;
/**
 * Many of one prop: one mesh with room for `max`. Only the ones that stand are
 * drawn: they are kept packed at the front.
 */
const box3 = new THREE.Box3();
export class Crowd {
	readonly mesh: THREE.InstancedMesh;
	readonly kind: THREE.InstancedBufferAttribute;
	/** Which loose parts of each have been taken off it, as bits. */
	readonly gone: THREE.InstancedBufferAttribute;
	private m = new THREE.Matrix4();
	private q = new THREE.Quaternion();
	private e = new THREE.Euler();
	private seat: Int32Array;
	private owner: Int32Array;
	private standing = 0;
	private share = 1;
	constructor(
		readonly geometry: THREE.BufferGeometry,
		readonly max: number,
		shadow: boolean,
	) {
		const g = geometry;
		this.seat = new Int32Array(max).fill(-1);
		this.owner = new Int32Array(max);
		this.kind = new THREE.InstancedBufferAttribute(
			new Float32Array(max * 4),
			4,
		);
		g.setAttribute("iKind", this.kind);
		this.gone = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
		g.setAttribute("iGone", this.gone);
		this.mesh = new THREE.InstancedMesh(g, storyMaterial(), max);
		this.mesh.frustumCulled = false;
		this.mesh.castShadow = shadow;
		this.mesh.receiveShadow = true;
		this.mesh.customDepthMaterial = storyDepth();
		this.fit();
	}
	get live() {
		return this.standing;
	}
	/** Draw only this share of them: the cheap way to thin out grass. */
	set thin(k: number) {
		this.share = k;
		this.fit();
	}
	fit() {
		this.mesh.count = Math.ceil(this.standing * this.share);
		this.mesh.visible = this.standing > 0;
	}
	/**
	 * The costly ones, of which a few stand far apart: only those that can be
	 * seen are drawn. They are put first in the row, and the row is drawn that
	 * far.
	 */
	cull(f: THREE.Frustum, away: ((p: THREE.Vector3) => boolean) | null = null) {
		if (this.standing < 1) {
			return;
		}
		const g = this.geometry;
		if (!g.boundingBox) {
			g.computeBoundingBox();
		}
		const b = g.boundingBox as THREE.Box3;
		const M = this.mesh.instanceMatrix.array as Float32Array;
		let n = 0;
		for (let i = 0; i < this.standing; i++) {
			this.m.fromArray(M, i * 16);
			box3.copy(b).applyMatrix4(this.m).expandByScalar(3);
			if (
				!f.intersectsBox(box3) ||
				(away && away(tmp.setFromMatrixPosition(this.m)))
			) {
				continue;
			}
			if (i !== n) {
				const K = this.kind.array as Float32Array;
				const G = this.gone.array as Float32Array;
				for (let q = 0; q < 16; q++) {
					const t = M[i * 16 + q];
					M[i * 16 + q] = M[n * 16 + q];
					M[n * 16 + q] = t;
				}
				for (let q = 0; q < 4; q++) {
					const t = K[i * 4 + q];
					K[i * 4 + q] = K[n * 4 + q];
					K[n * 4 + q] = t;
				}
				const t = G[i];
				G[i] = G[n];
				G[n] = t;
				const a = this.owner[i];
				const c = this.owner[n];
				this.owner[i] = c;
				this.owner[n] = a;
				this.seat[a] = n;
				this.seat[c] = i;
				this.mark(i);
				this.mark(n);
			}
			n++;
		}
		this.mesh.count = n;
		this.mesh.visible = n > 0;
	}
	hide(slot: number) {
		const i = this.seat[slot];
		if (i < 0) {
			return;
		}
		const last = --this.standing;
		this.seat[slot] = -1;
		if (i !== last) {
			this.copy(last, i);
		}
		this.fit();
	}
	private copy(from: number, to: number) {
		(this.mesh.instanceMatrix.array as Float32Array).copyWithin(
			to * 16,
			from * 16,
			from * 16 + 16,
		);
		(this.kind.array as Float32Array).copyWithin(
			to * 4,
			from * 4,
			from * 4 + 4,
		);
		(this.gone.array as Float32Array)[to] = (this.gone.array as Float32Array)[
			from
		];
		const o = this.owner[from];
		this.owner[to] = o;
		this.seat[o] = to;
		this.mark(to);
	}
	/**
	 * Stand one here. It takes a seat at random in the packed row, so thinning
	 * takes from everywhere and not from one patch.
	 */
	put(
		slot: number,
		x: number,
		y: number,
		z: number,
		s: V3,
		yaw: number,
		own: number,
		does = 0,
		speed = 1,
		born = -9,
	) {
		let i = this.seat[slot];
		if (i < 0) {
			i = Math.floor(own * 0.999 * (this.standing + 1));
			if (i !== this.standing) {
				this.copy(i, this.standing);
			}
			this.standing++;
			this.seat[slot] = i;
			this.owner[i] = slot;
		}
		this.m.compose(
			tmp.set(x, y, z),
			this.q.setFromEuler(this.e.set(0, yaw, 0, "YXZ")),
			tmp2.set(...s),
		);
		this.mesh.setMatrixAt(i, this.m);
		this.kind.setXYZW(i, own, does, speed, born);
		if (born !== KEEP) {
			this.gone.setX(i, 0);
		}
		this.mark(i);
		this.fit();
	}
	private mark(i: number) {
		this.mesh.instanceMatrix.addUpdateRange(i * 16, 16);
		this.mesh.instanceMatrix.needsUpdate = true;
		this.kind.addUpdateRange(i * 4, 4);
		this.kind.needsUpdate = true;
		this.gone.addUpdateRange(i, 1);
		this.gone.needsUpdate = true;
	}
	/**
	 * Take one loose part off one of them, or put it back. Gives where that one
	 * stands, so that whoever takes the part knows where it was.
	 */
	take(slot: number, part: number, off = true): THREE.Matrix4 | null {
		const i = this.seat[slot];
		if (i < 0) {
			return null;
		}
		const a = this.gone.array as Float32Array;
		const bit = 2 ** (part - 1);
		const has = Math.floor(a[i] / bit) % 2 === 1;
		if (off !== has) {
			a[i] += off ? bit : -bit;
			this.mark(i);
		}
		this.mesh.getMatrixAt(i, this.m);
		return this.m;
	}
	lost(slot: number, part: number) {
		const i = this.seat[slot];
		return (
			i < 0 ||
			Math.floor((this.gone.array as Float32Array)[i] / 2 ** (part - 1)) % 2 ===
				1
		);
	}
	/**
	 * Show it even when empty, once, so its buffers and shader are ready before
	 * play.
	 */
	show(on: boolean) {
		if (on) {
			this.mesh.visible = true;
			this.mesh.count = Math.max(1, this.standing);
		} else {
			this.fit();
		}
	}
	dispose() {
		this.mesh.removeFromParent();
		this.mesh.dispose();
		this.geometry.dispose();
	}
}
