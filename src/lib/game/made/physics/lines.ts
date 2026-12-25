// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The dead power line, birds, and paper: far or light things that only the air
 * moves.
 */
import * as THREE from "three";
import { Air, C } from "./air";
import { Rope } from "./cloth";
import { dice } from "./hull";
import { G } from "./solver";
/**
 * How a mast rings after a blow: still, until the front arrives, then swaying
 * at its own pace and dying away. Exact, not stepped, so the same sum is done
 * for the picture (`RING`) and for the cables that hang from it.
 */
export const MAST = { w: 8.2, z: 0.62, k: 0.055 };
export const ringing = (d: number, t: number, n: number) => {
	const s = t - d / C;
	return s <= 0 || s > 9
		? 0
		: (n / (1 + d * 0.085)) *
				MAST.k *
				Math.exp(-MAST.z * s) *
				Math.sin(MAST.w * s);
};
export const RING = /* glsl */ `
	uniform vec4 uRing[ 2 ];
	/* x, z, seconds ago, how hard */ vec2 ringing( vec2 q ) {
		vec2 o = vec2( 0.0 );
		for ( int i = 0; i < 2; i++ ) {
			vec4 r = uRing[ i ];
			if ( r.w == 0.0 ) continue;
			vec2 d = q - r.xy;
			float l = length( d ) + 0.01;
			float s = r.z - l / ${C.toFixed(1)};
			if ( s > 0.0 && s < 9.0 ) o += d / l * r.w / ( 1.0 + l * 0.085 ) * ${MAST.k} * exp( -${MAST.z} * s ) * sin( ${MAST.w} * s );
		}
		return o;
	}
`;
export const ring = {
	uRing: { value: [new THREE.Vector4(), new THREE.Vector4()] },
};
/**
 * Cables between masts. Give `masts` where the masts stand and it hangs them.
 */
const NODES = 13;
const SPANS = 9;
const PER = 2;
const TOP = [12.0 * 1.5, 15.2 * 1.5];
export class Cables {
	readonly mesh: THREE.Mesh;
	private ropes: { r: Rope; a: number; at: string }[] = [];
	private pos: Float32Array;
	private masts: { x: number; y: number; z: number }[] = [];
	awake = 0;
	constructor() {
		const n = SPANS * PER;
		for (let i = 0; i < n; i++) {
			const r = new Rope(NODES, (k) => [k, 0, 0], true, 1);
			r.sub = 8;
			r.drag = 0.32;
			r.damp = 0.12;
			this.ropes.push({ r, a: -1, at: "" });
		}
		this.pos = new Float32Array(n * NODES * 3 * 3);
		const nor = new Float32Array(this.pos.length);
		for (let i = 0; i < nor.length; i += 9) {
			nor.set([0, 0.5, 0.86, 0, 1, 0, 0, -0.5, 0.86], i);
		}
		const idx: number[] = [];
		for (let c = 0; c < n; c++) {
			for (let k = 0; k + 1 < NODES; k++) {
				for (let s = 0; s < 3; s++) {
					const a = (c * NODES + k) * 3 + s;
					const b = (c * NODES + k) * 3 + ((s + 1) % 3);
					idx.push(a, b, a + 3, b, b + 3, a + 3);
				}
			}
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute(
			"position",
			new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage),
		);
		g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
		g.setIndex(idx);
		this.mesh = new THREE.Mesh(
			g,
			new THREE.MeshLambertMaterial({
				color: 0x39424a,
				side: THREE.DoubleSide,
			}),
		);
		this.mesh.frustumCulled = false;
		this.mesh.name = "cables";
	}
	/** Where masts stand now, in order along the country. */
	string(m: { x: number; y: number; z: number }[]) {
		this.masts = m;
		const want = new Map<string, [number, number]>();
		for (let i = 0; i + 1 < m.length && i < SPANS; i++) {
			if (Math.hypot(m[i + 1].x - m[i].x, m[i + 1].z - m[i].z) < 60) {
				for (let c = 0; c < PER; c++) {
					want.set(`${m[i].x.toFixed(1)},${m[i].z.toFixed(1)}:${c}`, [i, c]);
				}
			}
		}
		for (const r of this.ropes) {
			const w = want.get(r.at);
			if (w) {
				r.a = w[0];
				want.delete(r.at);
			} else {
				r.at = "";
				r.a = -1;
			}
		}
		for (const [at, [i, c]] of want) {
			const o = this.ropes.find((r) => !r.at);
			if (!o) {
				break;
			}
			o.at = at;
			o.a = i;
			const a = m[i];
			const b = m[i + 1];
			const L = Math.hypot(b.x - a.x, b.z - a.z);
			const p = o.r.p;
			/* hung as a chain hangs, to begin with */
			for (let k = 0; k < NODES; k++) {
				const u = k / (NODES - 1);
				p[k * 3] = (b.x - a.x) * u;
				p[k * 3 + 1] = (b.y - a.y) * u - 3.9 * 4 * u * (1 - u);
				p[k * 3 + 2] = (b.z - a.z) * u;
			}
			void c;
			let len = 0;
			for (let k = 0; k + 1 < NODES; k++) {
				len += Math.hypot(
					p[k * 3 + 3] - p[k * 3],
					p[k * 3 + 4] - p[k * 3 + 1],
					p[k * 3 + 5] - p[k * 3 + 2],
				);
			}
			o.r.lengthen(len / (NODES - 1));
			o.r.v.fill(0);
			o.r.reset();
			void L;
		}
	}
	step(dt: number, air: Air) {
		const h = dt * 2;
		let up = 0;
		this.turn ^= 1;
		/*
		 * one cable after the other: each is worked every second step, for twice as
		 * long
		 */
		for (let i = 0; i < this.ropes.length; i++) {
			const o = this.ropes[i];
			if (!o.at) {
				continue;
			}
			up++;
			if ((i & 1) !== this.turn) {
				continue;
			}
			const c = Number(o.at.split(":")[1]);
			const a = this.masts[o.a];
			const b = this.masts[o.a + 1];
			if (!a || !b) {
				continue;
			}
			const H = o.r.hold;
			const e = (NODES - 1) * 3;
			const A = this.sway(a, air);
			const ax = A.x;
			const az = A.z;
			const B = this.sway(b, air);
			H[0] = ax;
			H[1] = 0;
			H[2] = az;
			H[e] = b.x - a.x + B.x;
			H[e + 1] = b.y - a.y;
			H[e + 2] = b.z - a.z + B.z;
			o.r.step(h, a.x, a.y + TOP[c], a.z, air, NONE);
		}
		this.awake = up * NODES;
	}
	private turn = 0;
	private s = { x: 0, z: 0 };
	/** How far the head of a mast is from upright. */
	private sway(m: { x: number; z: number }, air: Air) {
		const s = this.s;
		s.x = s.z = 0;
		for (const b of air.blows) {
			if (b.t > 12) {
				continue;
			}
			const dx = m.x - b.x;
			const dz = m.z - b.z;
			const d = Math.hypot(dx, dz) + 0.01;
			const q = ringing(d, b.t, b.n) * 14;
			s.x += (dx / d) * q;
			s.z += (dz / d) * q;
		}
		return s;
	}
	show() {
		const P = this.pos;
		let any = false;
		this.ropes.forEach((o, i) => {
			const base = i * NODES * 9;
			const a = o.at ? this.masts[o.a] : null;
			if (!a) {
				P.fill(0, base, base + NODES * 9);
				return;
			}
			any = true;
			const y = a.y + TOP[Number(o.at.split(":")[1])];
			const p = o.r.p;
			for (let k = 0; k < NODES; k++) {
				const x = a.x + p[k * 3];
				const Y = y + p[k * 3 + 1];
				const z = a.z + p[k * 3 + 2];
				const q = base + k * 9;
				P[q] = x;
				P[q + 1] = Y - 0.028;
				P[q + 2] = z + 0.03;
				P[q + 3] = x;
				P[q + 4] = Y + 0.045;
				P[q + 5] = z;
				P[q + 6] = x;
				P[q + 7] = Y - 0.028;
				P[q + 8] = z - 0.03;
			}
		});
		this.mesh.visible = any;
		(
			this.mesh.geometry.getAttribute("position") as THREE.BufferAttribute
		).needsUpdate = true;
	}
	/** How much a cable has moved from where it hung, for measuring. */
	middle(i: number) {
		const p = this.ropes[i].r.p;
		const k = ((NODES - 1) / 2) * 3;
		return [p[k], p[k + 1], p[k + 2]];
	}
}
const NONE: never[] = [];
/**
 * Rooks. They keep loosely together and mostly glide. When a blow reaches one
 * it is thrown, and it flies for its life; the ones further off have not heard
 * yet.
 */
const wind = { x: 0, y: 0, z: 0 };
export class Birds {
	readonly mesh: THREE.InstancedMesh;
	private p: Float32Array;
	private v: Float32Array;
	private fear: Float32Array;
	private beat: Float32Array;
	private look: THREE.InstancedBufferAttribute;
	private m = new THREE.Matrix4();
	private q = new THREE.Quaternion();
	private e = new THREE.Euler(0, 0, 0, "YZX");
	private a = new THREE.Vector3();
	private s = new THREE.Vector3();
	private rnd = dice(3);
	private begun = false;
	private bank: Float32Array;
	on = true;
	private lift: Float32Array;
	constructor(
		readonly n = 34,
		colour = 0x15181b,
	) {
		const g = new THREE.BufferGeometry();
		const P: number[] = [];
		const W: number[] = [];
		const t = (...q: [number, number, number, number][]) => {
			for (const [x, y, z, w] of q) {
				P.push(x, y, z);
				W.push(w);
			}
		};
		for (const s of [1, -1]) {
			/* body, tail, two joints to a wing */
			t([0.42, 0.02, 0, 0], [0, 0.09, 0, 0], [0, 0, 0.09 * s, 0]);
			t([0, 0.09, 0, 0], [-0.55, 0.03, 0, 0], [0, 0, 0.09 * s, 0]);
			t([0.42, 0.02, 0, 0], [0, 0, 0.09 * s, 0], [0, -0.09, 0, 0]);
			t([0, -0.09, 0, 0], [0, 0, 0.09 * s, 0], [-0.55, 0.03, 0, 0]);
			t([-0.4, 0.03, 0, 0], [-0.72, 0.03, 0.13 * s, 0], [-0.75, 0.03, 0, 0]);
			t(
				[0.18, 0.04, 0.05 * s, 0],
				[0.16, 0.04, 0.5 * s, 1 * s],
				[-0.2, 0.04, 0.05 * s, 0],
			);
			t(
				[-0.2, 0.04, 0.05 * s, 0],
				[0.16, 0.04, 0.5 * s, 1 * s],
				[-0.18, 0.04, 0.5 * s, 1 * s],
			);
			t(
				[0.16, 0.04, 0.5 * s, 1 * s],
				[-0.1, 0.04, 1.08 * s, 2 * s],
				[-0.18, 0.04, 0.5 * s, 1 * s],
			);
		}
		g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
		g.setAttribute("wing", new THREE.Float32BufferAttribute(W, 1));
		g.computeVertexNormals();
		this.look = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
		this.look.setUsage(THREE.DynamicDrawUsage);
		g.setAttribute("aBeat", this.look);
		const m = new THREE.MeshLambertMaterial({
			color: colour,
			side: THREE.DoubleSide,
		});
		m.customProgramCacheKey = () => "physics-birds";
		m.onBeforeCompile = (s) => {
			s.vertexShader = s.vertexShader
				.replace(
					"#include <common>",
					"#include <common>\nattribute float wing; attribute vec2 aBeat;",
				)
				.replace(
					"#include <begin_vertex>",
					`
						vec3 transformed = position;
						{
							float w = abs( wing );
							float g = sign( wing );
							float a = sin( aBeat.x ) * aBeat.y + 0.12;
							float b = sin( aBeat.x - 0.9 ) * aBeat.y * 1.1 - 0.10;
							if ( w > 0.5 ) {
								float in0 = min( abs( position.z ), 0.5 );
								float out0 = max( abs( position.z ) - 0.5, 0.0 );
								transformed.z = g * ( cos( a ) * in0 + cos( a + b ) * out0 );
								transformed.y += sin( a ) * in0 + sin( a + b ) * out0;
							}
						}
					`,
				);
		};
		this.mesh = new THREE.InstancedMesh(g, m, n);
		this.mesh.frustumCulled = false;
		this.mesh.name = "birds";
		this.p = new Float32Array(n * 3);
		this.v = new Float32Array(n * 3);
		this.fear = new Float32Array(n);
		this.beat = new Float32Array(n);
		this.bank = new Float32Array(n);
		this.lift = new Float32Array(n);
	}
	reset() {
		this.begun = false;
		this.rnd = dice(3);
	}
	step(h: number, air: Air, cx: number, cy: number, cz: number) {
		const { p, v, fear, n } = this;
		if (!this.begun) {
			this.begun = true;
			for (let i = 0; i < n; i++) {
				const r = this.rnd;
				p[i * 3] = cx - 20 + r() * 70;
				p[i * 3 + 1] = cy + 8 + r() * 14;
				p[i * 3 + 2] = cz - 18 - r() * 34;
				const a = r() * 6.28;
				v[i * 3] = Math.cos(a) * 4;
				v[i * 3 + 2] = Math.sin(a) * 4;
				fear[i] = 0;
				this.beat[i] = r() * 6;
			}
		}
		let mx = 0;
		let mz = 0;
		for (let i = 0; i < n; i++) {
			mx += p[i * 3] / n;
			mz += p[i * 3 + 2] / n;
		}
		for (let i = 0; i < n; i++) {
			const k = i * 3;
			air.at(p[k], p[k + 1], p[k + 2], wind);
			const hit = Math.hypot(wind.x, wind.z) + Math.abs(wind.y);
			if (hit > 6 && fear[i] < 0.6) {
				fear[i] = 1;
			}
			fear[i] = Math.max(0, fear[i] - h * 0.22);
			const f = fear[i];
			// round a wandering middle, apart from the next one, away from a fright
			const hx = cx + 14 + 10 * Math.sin(air.t * 0.13 + i);
			const hz = cz - 32 + 6 * Math.cos(air.t * 0.1 + i * 1.7);
			const hy = cy + 13 + ((i * 7) % 11) * 0.9 + f * 5;
			const dx = hx - p[k];
			const dy = hy - p[k + 1];
			const dz = hz - p[k + 2];
			const d = Math.hypot(dx, dz) + 0.1;
			let ax = (-dz / d) * 1.6 + dx * 0.05 + (mx - p[k]) * 0.01;
			let az = (dx / d) * 1.6 + dz * 0.07 + (mz - p[k + 2]) * 0.01;
			let ay = dy * 0.35 - v[k + 1] * 0.9;
			for (let j = i + 1; j < i + 4; j++) {
				const q = (j % n) * 3;
				const ex = p[k] - p[q];
				const ey = p[k + 1] - p[q + 1];
				const ez = p[k + 2] - p[q + 2];
				const l = ex * ex + ey * ey + ez * ez;
				if (l < 6) {
					ax += (ex / (l + 0.3)) * 3;
					ay += (ey / (l + 0.3)) * 2;
					az += (ez / (l + 0.3)) * 3;
				}
			}
			if (f > 0.3) {
				ax += v[k] * 0.9;
				az += v[k + 2] * 0.9;
			}
			const drag = 0.3;
			ax += (wind.x - v[k]) * drag;
			ay += (wind.y - v[k + 1] * 0.3) * drag;
			az += (wind.z - v[k + 2]) * drag;
			if (hit > 6) {
				ax += wind.x * 1.2;
				ay += wind.y * 1.5;
				az += wind.z * 1.2;
			}
			v[k] += ax * h;
			v[k + 1] += ay * h;
			v[k + 2] += az * h;
			const sp = Math.hypot(v[k], v[k + 2]);
			const want = 4.2 + f * 5;
			const c = 1 + ((want - sp) / (sp + 0.1)) * Math.min(1, h * 1.2);
			v[k] *= c;
			v[k + 2] *= c;
			p[k] += v[k] * h;
			p[k + 1] += v[k + 1] * h;
			p[k + 2] += v[k + 2] * h;
			if (p[k] < cx - 46) {
				p[k] += 104;
			} else if (p[k] > cx + 62) {
				p[k] -= 104;
			}
			const turn = (v[k] * az - v[k + 2] * ax) / (sp * 9 + 0.1);
			this.bank[i] +=
				(Math.max(-1.1, Math.min(1.1, turn)) - this.bank[i]) *
				Math.min(1, h * 5);
			/* they beat when they climb or hurry, and glide when they need not */
			const work = Math.max(
				0,
				Math.min(
					1,
					0.25 +
						v[k + 1] * 0.5 +
						f * 1.4 +
						0.45 * Math.sin(air.t * 0.7 + i * 2.1),
				),
			);
			this.lift[i] += (work - this.lift[i]) * Math.min(1, h * 4);
			this.beat[i] += h * (9 + 12 * f + 5 * this.lift[i]);
		}
	}
	show(ahead: number) {
		this.mesh.visible = this.on;
		if (!this.on || !this.begun) {
			return;
		}
		const { p, v } = this;
		for (let i = 0; i < this.n; i++) {
			const k = i * 3;
			this.a.set(
				p[k] + v[k] * ahead,
				p[k + 1] + v[k + 1] * ahead,
				p[k + 2] + v[k + 2] * ahead,
			);
			this.e.set(
				-this.bank[i],
				-Math.atan2(v[k + 2], v[k]),
				Math.atan2(v[k + 1], Math.hypot(v[k], v[k + 2])) * 0.7,
			);
			this.m.compose(
				this.a,
				this.q.setFromEuler(this.e),
				this.s.setScalar(0.62),
			);
			this.mesh.setMatrixAt(i, this.m);
			this.look.setXY(i, this.beat[i], 0.12 + 0.75 * this.lift[i]);
		}
		this.mesh.instanceMatrix.needsUpdate = this.look.needsUpdate = true;
	}
}
/**
 * Sheets of paper. Each is a flat plate in moving air: hard to push face on,
 * easy edge on, and pushed hardest near its leading edge. That is all it takes
 * to flutter, tumble and slide sideways as paper does.
 */
const PN = 5.4;
const PT = 0.22;
const LIFT = 1.9;
const TIP = 9.5;
const SLOW = 1.7;
export class Paper {
	readonly mesh: THREE.Mesh;
	readonly p: Float32Array;
	readonly v: Float32Array;
	readonly q: Float32Array;
	readonly w: Float32Array;
	private life: Float32Array;
	private bend: Float32Array;
	private lie: Uint8Array;
	private at: THREE.InstancedBufferAttribute;
	private turn: THREE.InstancedBufferAttribute;
	private next = 0;
	awake = 0;
	private live = false;
	private rnd = dice(8);
	/**
	 * How far this is into where the words are read, or less than 0. Paper is
	 * turned back before it gets there.
	 */
	guard: ((x: number, z: number) => number) | null = null;
	constructor(
		readonly max = 60,
		private floor: (x: number, z: number) => number,
	) {
		const g = new THREE.InstancedBufferGeometry();
		const s = new THREE.PlaneGeometry(0.42, 0.58, 4, 6).rotateX(-Math.PI / 2);
		g.index = s.index;
		g.setAttribute("position", s.getAttribute("position"));
		g.setAttribute("normal", s.getAttribute("normal"));
		g.setAttribute("uv", s.getAttribute("uv"));
		const row = (n: string) => {
			const t = new THREE.InstancedBufferAttribute(
				new Float32Array(max * 4),
				4,
			);
			t.setUsage(THREE.DynamicDrawUsage);
			g.setAttribute(n, t);
			return t;
		};
		this.at = row("aAt");
		this.turn = row("aQ");
		const F = (n: number) => new Float32Array(max * n);
		this.p = F(3);
		this.v = F(3);
		this.q = F(4);
		this.w = F(3);
		this.life = F(1);
		this.bend = F(2);
		this.lie = new Uint8Array(max);
		g.instanceCount = max;
		const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
		m.customProgramCacheKey = () => "physics-paper";
		m.onBeforeCompile = (s) => {
			s.vertexShader = s.vertexShader
				.replace(
					"#include <common>",
					`
#include <common>
						attribute vec4 aAt;
						attribute vec4 aQ;
						varying vec2 vU;
						vec3 turned( vec3 v, vec4 q ) {
							return v + 2.0 * cross( q.xyz, cross( q.xyz, v ) + q.w * v );
						}
					`,
				)
				.replace(
					"#include <beginnormal_vertex>",
					`
						float bn = aAt.w;
						vec3 objectNormal = turned( normalize( vec3( - position.x * bn * 2.0, 1.0, - position.z * bn * 0.7 ) ), aQ );
						vU = uv;
					`,
				)
				.replace(
					"#include <begin_vertex>",
					`
						vec3 transformed = turned( vec3( position.x, bn * position.x * position.x + bn * 0.35 * position.z * position.z, position.z ), aQ ) * step( abs( aAt.w ), 50.0 ) + aAt.xyz;
					`,
				);
			s.fragmentShader = s.fragmentShader
				.replace("#include <common>", "#include <common>\nvarying vec2 vU;")
				.replace(
					"#include <color_fragment>",
					`
						diffuseColor.rgb = vec3( 0.86, 0.84, 0.78 );
						{
							float l = vU.y * 26.0;
							float set = step( 0.10, vU.y ) * step( vU.y, 0.92 ) * step( 0.09, vU.x ) * step( vU.x, 0.91 );
							float w = fwidth( l );
							float bar = step( 0.22, fract( l / 6.5 ) ) ;
							diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.10 ), set * bar * smoothstep( 0.16 + w * 0.5, 0.05, abs( fract( l ) - 0.5 ) ) * clamp( 1.2 - w, 0.25, 1.0 ) * 0.8 );
							vec2 c = vec2( vU.x * 17.0, l * 0.5 );
							float n = fract( sin( dot( floor( c ), vec2( 12.98, 78.23 ) ) ) * 43758.5 );
							diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.08 ), set * step( 0.45, n ) * smoothstep( 0.30, 0.22, length( fract( c ) - 0.5 ) ) * clamp( 1.3 - w, 0.0, 1.0 ) );
						}
					`,
				)
				.replace(
					"vec3 totalEmissiveRadiance = emissive;",
					"vec3 totalEmissiveRadiance = diffuseColor.rgb * 0.22;",
				);
		};
		this.mesh = new THREE.Mesh(g, m);
		this.mesh.frustumCulled = false;
		this.mesh.castShadow = false;
		this.mesh.receiveShadow = true;
		this.mesh.name = "paper";
		this.clear();
	}
	clear() {
		this.life.fill(0);
		this.live = false;
		for (let i = 0; i < this.max; i++) {
			this.at.setW(i, 99);
		}
		this.at.needsUpdate = true;
	}
	put(
		x: number,
		y: number,
		z: number,
		vx: number,
		vy: number,
		vz: number,
		life = 9,
	) {
		const i = this.next;
		this.next = (i + 1) % this.max;
		const r = this.rnd;
		this.p.set([x, y, z], i * 3);
		this.v.set([vx, vy, vz], i * 3);
		const q = [r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5];
		const l = Math.hypot(...q);
		this.q.set(
			q.map((a) => a / l),
			i * 4,
		);
		this.w.set([(r() - 0.5) * 7, (r() - 0.5) * 3, (r() - 0.5) * 7], i * 3);
		this.life[i] = life;
		this.bend[i * 2] = 0;
		this.bend[i * 2 + 1] = 0;
		this.lie[i] = 0;
		this.live = true;
		return i;
	}
	step(h: number, air: Air) {
		if (!this.live) {
			return;
		}
		let up = 0;
		let any = false;
		const { p, v, q, w } = this;
		for (let i = 0; i < this.max; i++) {
			if (this.life[i] <= 0) {
				continue;
			}
			any = true;
			this.life[i] -= h;
			if (this.life[i] <= 0) {
				continue;
			}
			const a = i * 3;
			const b = i * 4;
			air.at(p[a], p[a + 1], p[a + 2], wind);
			if (this.lie[i]) {
				if (Math.hypot(wind.x, wind.z) < 5) {
					continue;
				}
				this.lie[i] = 0;
				v[a + 1] = 1.5;
			}
			up++;
			if (this.guard) {
				const g = this.guard(p[a], p[a + 2]) + 1.6;
				if (g > 0) {
					v[a + 2] -= Math.min(g, 3) * 14 * h;
					if (g > 1.6) {
						p[a + 2] -= g - 1.6;
					}
				}
			}
			for (let s = 0; s < 3; s++) {
				const H = h / 3;
				const x = q[b];
				const y = q[b + 1];
				const z = q[b + 2];
				const W = q[b + 3];
				/* which way it faces */
				const nx = 2 * (x * y - W * z);
				const ny = 1 - 2 * (x * x + z * z);
				const nz = 2 * (y * z + W * x);
				const ux = v[a] - wind.x;
				const uy = v[a + 1] - wind.y;
				const uz = v[a + 2] - wind.z;
				const sp = Math.sqrt(ux * ux + uy * uy + uz * uz) + 1e-6;
				const un = ux * nx + uy * ny + uz * nz;
				const tx = ux - nx * un;
				const ty = uy - ny * un;
				const tz = uz - nz * un;
				const tl = Math.sqrt(tx * tx + ty * ty + tz * tz) + 1e-6;
				const fn = Math.min(PN * sp * H, 0.8);
				const ft = Math.min(PT * sp * H, 0.5);
				/* lift: across the flow, towards the side it leans to */
				const cl = Math.max(-8, Math.min(8, LIFT * un * tl)) * H;
				let lx = nx - (ux / sp) * (un / sp);
				let ly = ny - (uy / sp) * (un / sp);
				let lz = nz - (uz / sp) * (un / sp);
				const ll = Math.sqrt(lx * lx + ly * ly + lz * lz) + 1e-6;
				lx /= ll;
				ly /= ll;
				lz /= ll;
				v[a] += -nx * un * fn - tx * ft - lx * cl;
				v[a + 1] += -ny * un * fn - ty * ft - ly * cl - G * H;
				v[a + 2] += -nz * un * fn - tz * ft - lz * cl;
				const k = TIP * un * H;
				w[a] += (ny * tz - nz * ty) * k;
				w[a + 1] += (nz * tx - nx * tz) * k;
				w[a + 2] += (nx * ty - ny * tx) * k;
				const wl = Math.sqrt(w[a] ** 2 + w[a + 1] ** 2 + w[a + 2] ** 2);
				const d = 1 / (1 + (SLOW + 0.16 * wl) * H);
				w[a] *= d;
				w[a + 1] *= d;
				w[a + 2] *= d;
				p[a] += v[a] * H;
				p[a + 1] += v[a + 1] * H;
				p[a + 2] += v[a + 2] * H;
				const ax = w[a] * H * 0.5;
				const ay = w[a + 1] * H * 0.5;
				const az = w[a + 2] * H * 0.5;
				const X = x + ax * W + ay * z - az * y;
				const Y = y + ay * W + az * x - ax * z;
				const Z = z + az * W + ax * y - ay * x;
				const O = W - ax * x - ay * y - az * z;
				const l = 1 / Math.sqrt(X * X + Y * Y + Z * Z + O * O);
				q[b] = X * l;
				q[b + 1] = Y * l;
				q[b + 2] = Z * l;
				q[b + 3] = O * l;
				/* it bows against the push, and rings a little */
				this.bend[i * 2 + 1] +=
					((Math.max(-1.9, Math.min(1.9, un * sp * 0.4)) - this.bend[i * 2]) *
						160 -
						this.bend[i * 2 + 1] * 9) *
					H;
				this.bend[i * 2] += this.bend[i * 2 + 1] * H;
			}
			const g = this.floor(p[a], p[a + 2]) + 0.03;
			if (p[a + 1] < g) {
				p[a + 1] = g;
				v[a + 1] = Math.max(0, v[a + 1]);
				v[a] *= 0.86;
				v[a + 2] *= 0.86;
				/* lies down */
				const x = q[b];
				const y = q[b + 1];
				const z = q[b + 2];
				const W = q[b + 3];
				let nx = 2 * (x * y - W * z);
				let ny = 1 - 2 * (x * x + z * z);
				let nz = 2 * (y * z + W * x);
				const s = ny < 0 ? -1 : 1;
				nx *= s;
				ny *= s;
				nz *= s;
				w[a] = w[a] * 0.7 - nz * 9;
				w[a + 1] *= 0.7;
				w[a + 2] = w[a + 2] * 0.7 + nx * 9;
				if (ny > 0.985 && Math.hypot(v[a], v[a + 2]) < 0.25) {
					this.lie[i] = 1;
					v[a] = v[a + 1] = v[a + 2] = w[a] = w[a + 1] = w[a + 2] = 0;
				}
			}
		}
		this.awake = up;
		if (!any) {
			this.live = false;
		}
	}
	show(ahead: number) {
		this.mesh.visible = this.live;
		if (!this.live) {
			return;
		}
		for (let i = 0; i < this.max; i++) {
			const a = i * 3;
			const b = i * 4;
			const on = this.life[i] > 0;
			this.at.setXYZW(
				i,
				this.p[a] + this.v[a] * ahead,
				this.p[a + 1] + this.v[a + 1] * ahead,
				this.p[a + 2] + this.v[a + 2] * ahead,
				on ? this.bend[i * 2] : 99,
			);
			this.turn.setXYZW(
				i,
				this.q[b],
				this.q[b + 1],
				this.q[b + 2],
				this.q[b + 3],
			);
		}
		this.at.needsUpdate = this.turn.needsUpdate = true;
	}
}
