// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What machines, horns, armour and puppets are made with, on top of `sculpt.ts`
 * and `kit.ts`: things turned on a lathe, bent tubes, beaten plates, and lines
 * that can be seen from far away.
 */
import * as THREE from "three";
import { type P3, rng, type Sculpt } from "../sculpt";
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type W = [number, number][];
/**
 * Turned on a lathe about an axis through `c`: `prof` is [along, radius], and
 * the inside too if it comes back up. `sharp` corners get their own edge.
 */
export function lathe(
	s: Sculpt,
	bone: string | ((t: number) => [string, number][]),
	c: P3,
	prof: readonly (readonly [number, number])[],
	o: {
		seg?: number;
		axis?: P3;
		sharp?: number;
		open?: (i: number) => number;
		wave?: (a: number, i: number) => number;
		from?: number;
		to?: number;
	} = {},
) {
	const seg = o.seg ?? 28;
	const ax = V(...(o.axis ?? [0, 1, 0])).normalize();
	const u = Math.abs(ax.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
	u.addScaledVector(ax, -u.dot(ax)).normalize();
	const v = V().crossVectors(ax, u);
	const C = V(...c);
	const sharp = o.sharp ?? 0.5;
	const f0 = o.from ?? 0;
	const f1 = o.to ?? Math.PI * 2;
	const hold = (i: number): W =>
		typeof bone === "string"
			? [[s.bone(bone), 1]]
			: bone(i / (prof.length - 1)).map(([n, k]) => [s.bone(n), k]);
	const dir = (a: number) =>
		u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
	const nrm = (i: number) => {
		const [a, b] = [prof[i], prof[i + 1]];
		return [b[0] - a[0], b[1] - a[1]];
	};
	const unit = (t: number[]) => {
		const l = Math.hypot(t[0], t[1]) || 1;
		return [t[0] / l, t[1] / l];
	};
	for (let i = 0; i + 1 < prof.length; i++) {
		const t = unit(nrm(i));
		const soft = (k: number) => {
			if (k < 0 || k > prof.length - 2) {
				return t;
			}
			const q = unit(nrm(k));
			return q[0] * t[0] + q[1] * t[1] > sharp
				? unit([q[0] + t[0], q[1] + t[1]])
				: t;
		};
		const A = soft(i - 1);
		const B = soft(i + 1);
		const row = (k: number, m: number[]) =>
			Array.from({ length: seg + 1 }, (_, j) => {
				const a = f0 + ((f1 - f0) * j) / seg;
				const d = dir(a);
				const r = prof[k][1] + (o.wave?.(a, k) ?? 0);
				return s.vert(
					C.clone().addScaledVector(ax, prof[k][0]).addScaledVector(d, r),
					d.clone().multiplyScalar(m[0]).addScaledVector(ax, -m[1]).normalize(),
					hold(k),
					V().crossVectors(ax, d),
					o.open?.(k) ?? 1,
				);
			});
		const p = row(i, A);
		const q = row(i + 1, B);
		for (let j = 0; j < seg; j++) {
			s.tri(p[j], p[j + 1], q[j + 1]).tri(p[j], q[j + 1], q[j]);
		}
	}
	return s;
}
/**
 * A bent tube. `r` is how thick at `t` (0 to 1) and round it, `by` which joints
 * hold it there.
 */
export function tube(
	s: Sculpt,
	pts: P3[],
	r: (t: number, a: number) => number,
	by: string | ((t: number) => [string, number][]),
	o: {
		seg?: number;
		n?: number;
		open?: (t: number, a: number) => number;
		flat?: number;
		face?: P3;
		cap?: boolean;
		hue?: (t: number, a: number) => THREE.Color | undefined;
	} = {},
) {
	const c = new THREE.CatmullRomCurve3(
		pts.map((p) => V(...p)),
		false,
		"centripetal",
	);
	const n = o.n ?? pts.length * 6;
	const seg = o.seg ?? 10;
	const F = V(...(o.face ?? [0, 0, 1]));
	const rows: number[][] = [];
	const hold = (t: number): W =>
		typeof by === "string"
			? [[s.bone(by), 1]]
			: by(t).map(([b, k]) => [s.bone(b), k]);
	const u0 = V();
	const last = V();
	for (let i = 0; i <= n; i++) {
		const t = i / n;
		const p = c.getPointAt(t);
		const d = c.getTangentAt(t);
		if (i) {
			u0.copy(last).addScaledVector(d, -last.dot(d));
		} else {
			u0.copy(F).addScaledVector(d, -F.dot(d));
		}
		if (u0.lengthSq() < 1e-6) {
			u0.set(1, 0, 0).addScaledVector(d, -d.x);
		}
		u0.normalize();
		last.copy(u0);
		const w = V().crossVectors(d, u0);
		const e = 0.004;
		rows.push(
			Array.from({ length: seg + 1 }, (_, j) => {
				const a = (j / seg) * Math.PI * 2;
				const g = u0
					.clone()
					.multiplyScalar(Math.cos(a))
					.addScaledVector(w, Math.sin(a) * (o.flat ?? 1));
				const m = u0
					.clone()
					.multiplyScalar(Math.cos(a) * (o.flat ?? 1))
					.addScaledVector(w, Math.sin(a))
					.normalize();
				const slope =
					(r(Math.min(1, t + e), a) - r(Math.max(0, t - e), a)) /
					(2 * e * c.getLength());
				const h = o.hue?.(t, a);
				const at = p.clone().addScaledVector(g, r(t, a));
				const nn = m.addScaledVector(d, -slope * 0.8).normalize();
				return h
					? s.vert(at, nn, hold(t), d, o.open?.(t, a) ?? 1, h)
					: s.vert(at, nn, hold(t), d, o.open?.(t, a) ?? 1);
			}),
		);
	}
	for (let i = 0; i < n; i++) {
		for (let j = 0; j < seg; j++) {
			s.tri(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1]).tri(
				rows[i][j],
				rows[i + 1][j + 1],
				rows[i + 1][j],
			);
		}
	}
	if (o.cap !== false) {
		for (const [i, g] of [
			[0, -1],
			[n, 1],
		] as const) {
			const p = c.getPointAt(i / n);
			const d = c.getTangentAt(i / n).multiplyScalar(g);
			const m = s.vert(p, d, hold(i / n), V(0, 1, 0));
			const l = rows[i];
			for (let j = 0; j < seg; j++) {
				s.tri(m, l[j], l[j + 1]);
			}
		}
	}
	return s;
}
/**
 * Beaten plate: a sheet given by `f(u, v)`, with a thickness and a rolled edge.
 * `u` runs across and `v` down.
 */
export function plate(
	s: Sculpt,
	bone: string,
	f: (u: number, v: number) => THREE.Vector3,
	o: {
		nu?: number;
		nv?: number;
		thick?: number;
		inside?: number;
		insideMat?: number;
		roll?: number;
		open?: (u: number, v: number) => number;
		closed?: boolean;
	} = {},
) {
	const nu = o.nu ?? 16;
	const nv = o.nv ?? 10;
	const th = o.thick ?? 0.006;
	const w: W = [[s.bone(bone), 1]];
	const e = 0.004;
	const mid = f(0.5, 0.5);
	void mid;
	const N = (u: number, v: number) =>
		f(u + e, v)
			.sub(f(u - e, v))
			.cross(f(u, v + e).sub(f(u, v - e)))
			.normalize();
	const hue = new THREE.Color().setHex(
		o.inside ?? 0x000000,
		THREE.SRGBColorSpace,
	);
	/* outside is away from the middle of it */
	const M0 = V();
	for (let i = 0; i < 6; i++) {
		for (let j = 0; j < 4; j++) {
			M0.addScaledVector(f((i + 0.5) / 6, (j + 0.5) / 4), 1 / 24);
		}
	}
	let away = 0;
	for (let i = 0; i < 6; i++) {
		for (let j = 0; j < 4; j++) {
			const u = (i + 0.5) / 6;
			const v = (j + 0.5) / 4;
			away += N(u, v).dot(f(u, v).sub(M0).normalize());
		}
	}
	const turn = away < 0 ? -1 : 1;
	const side = (k: 1 | -1) => {
		const rows: number[][] = [];
		for (let j = 0; j <= nv; j++) {
			const r: number[] = [];
			for (let i = 0; i <= nu; i++) {
				const u = i / nu;
				const v = j / nv;
				const n = N(u, v).multiplyScalar(turn);
				const p = f(u, v).addScaledVector(n, (k * th) / 2);
				const fl = f(u, v + e)
					.sub(f(u, v - e))
					.normalize();
				const m = n.multiplyScalar(k);
				r.push(
					k < 0 && o.inside !== undefined
						? s.vert(p, m, w, fl, 0.62, hue, o.insideMat)
						: s.vert(p, m, w, fl, o.open?.(u, v) ?? (k > 0 ? 1 : 0.55)),
				);
			}
			rows.push(r);
		}
		for (let j = 0; j < nv; j++) {
			for (let i = 0; i < nu; i++) {
				s.tri(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1]).tri(
					rows[j][i],
					rows[j + 1][i + 1],
					rows[j + 1][i],
				);
			}
		}
	};
	side(1);
	side(-1);
	const R = o.roll ?? 0.006;
	const edge = (
		g: (t: number) => [number, number],
		n: number,
		shut = false,
	) => {
		const pts: P3[] = [];
		for (let i = 0; i <= n; i++) {
			const p = f(...g(i / n));
			pts.push([p.x, p.y, p.z]);
		}
		tube(s, pts, () => R, bone, { seg: 6, n: n * 2, cap: !shut });
	};
	if (R > 0) {
		edge((t) => [t, 1], nu, o.closed);
		edge((t) => [t, 0], nu, o.closed);
		if (!o.closed) {
			edge((t) => [0, t], nv);
			edge((t) => [1, t], nv);
		}
	}
	return s;
}
/** A row of rivets, each a small dome standing on the way it faces. */
export function rivets(
	s: Sculpt,
	bone: string,
	at: readonly (readonly [P3, P3])[],
	r = 0.009,
) {
	for (const [p, n] of at) {
		const N = V(...n).normalize();
		const P = V(...p);
		lathe(
			s,
			bone,
			p,
			[
				[-0.004, r * 1.05],
				[r * 0.35, r * 0.9],
				[r * 0.72, r * 0.5],
				[r * 0.85, 0.0005],
			],
			{ seg: 7, axis: [N.x, N.y, N.z], sharp: -1 },
		);
		void P;
	}
	return s;
}
/** A bolt with six sides. */
export function bolt(
	s: Sculpt,
	bone: string,
	p: P3,
	n: P3,
	r = 0.014,
	h = 0.012,
) {
	const N = V(...n).normalize();
	s.bar(
		bone,
		p,
		[p[0] + N.x * h, p[1] + N.y * h, p[2] + N.z * h],
		r,
		r * 0.92,
		6,
	);
	return s;
}

/**
 * Lines in the world that never get thinner than a point and a bit on the
 * screen: strings, laces, the light a skate leaves. All of them are one draw.
 */
export class Threads {
	readonly mesh: THREE.Mesh;
	private a: THREE.InstancedBufferAttribute;
	private b: THREE.InstancedBufferAttribute;
	private c: THREE.InstancedBufferAttribute;
	private n = 0;
	private was = 0;
	private col = new THREE.Color();
	readonly uniforms = {
		uRes: { value: new THREE.Vector2(1440, 900) },
		uMin: { value: 1.5 },
	};
	constructor(readonly max = 96) {
		const g = new THREE.InstancedBufferGeometry();
		g.setAttribute(
			"position",
			new THREE.Float32BufferAttribute(
				[0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0],
				3,
			),
		);
		g.setIndex([0, 1, 2, 0, 2, 3]);
		const at = (k: string, n: number) => {
			const t = new THREE.InstancedBufferAttribute(
				new Float32Array(max * n),
				n,
			);
			t.setUsage(THREE.DynamicDrawUsage);
			g.setAttribute(k, t);
			return t;
		};
		this.a = at("ta", 4);
		this.b = at("tb", 4);
		this.c = at("tc", 4);
		g.instanceCount = 0;
		const m = new THREE.ShaderMaterial({
			uniforms: this.uniforms,
			side: THREE.DoubleSide,
			transparent: true,
			depthWrite: false,
			vertexShader: /* glsl */ `
				attribute vec4 ta;
				attribute vec4 tb;
				attribute vec4 tc;
				uniform vec2 uRes;
				uniform float uMin;
				varying vec4 vC;
				varying float vY;
				void main() {
					vec4 A = projectionMatrix * viewMatrix * vec4( ta.xyz, 1.0 );
					vec4 B = projectionMatrix * viewMatrix * vec4( tb.xyz, 1.0 );
					if ( A.w < 0.1 || B.w < 0.1 ) {
						gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
						return;
					}
					vec4 P = mix( A, B, position.x );
					vec2 d = ( B.xy / B.w - A.xy / A.w ) * uRes;
					d = dot( d, d ) < 1e-6 ? vec2( 1.0, 0.0 ) : normalize( d );
					float w = mix( ta.w, tb.w, position.x );
					float px = w * projectionMatrix[1][1] * uRes.y * 0.5 / P.w;
					float thin = clamp( px / uMin, 0.0, 1.0 );
					px = max( px, w > 0.0 ? uMin : 0.0 );
					P.xy += vec2( -d.y, d.x ) * position.y * px / uRes * P.w;
					vC = vec4( tc.rgb, tc.a * mix( 0.72, 1.0, thin ) );
					vY = position.y;
					gl_Position = P;
				}
			`,
			fragmentShader: `
				varying vec4 vC;
				varying float vY;
				void main() {
					gl_FragColor = vec4( vC.rgb * ( 1.0 - 0.45 * vY * vY ), vC.a );
				}
			`,
			toneMapped: false,
		});
		this.mesh = new THREE.Mesh(g, m);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 4;
		this.mesh.name = "threads";
	}
	begin() {
		this.n = 0;
	}
	/** From a to b in the world, `w` metres thick at each end. */
	line(
		ax: number,
		ay: number,
		az: number,
		bx: number,
		by: number,
		bz: number,
		w0: number,
		w1: number,
		hue: number,
		alpha = 1,
	) {
		if (this.n >= this.max) {
			return;
		}
		const i = this.n++;
		this.col.setHex(hue, THREE.LinearSRGBColorSpace);
		this.a.setXYZW(i, ax, ay, az, w0);
		this.b.setXYZW(i, bx, by, bz, w1);
		this.c.setXYZW(i, this.col.r, this.col.g, this.col.b, alpha);
	}
	end() {
		(this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount =
			this.n;
		this.mesh.visible = this.n > 0;
		const m = Math.max(this.n, this.was);
		this.was = this.n;
		if (m) {
			for (const t of [this.a, this.b, this.c]) {
				t.clearUpdateRanges();
				t.addUpdateRange(0, m * 4);
				t.needsUpdate = true;
			}
		}
	}
	dispose() {
		this.mesh.geometry.dispose();
		(this.mesh.material as THREE.Material).dispose();
		this.mesh.removeFromParent();
	}
}
export interface Tuft {
	long: number;
	wide: number;
	/** Away from the skin: 0 lies flat, 1 stands up. */
	lift?: number;
	dir?: THREE.Vector3;
	hue?: number;
	dark?: number;
}
/**
 * Grow blades of fur out of the skin laid since `from`. `f` says, for a point,
 * how long and which way, or null for none. `share` is how many of the points
 * get one.
 */
export function grow(
	s: Sculpt,
	from: number,
	seed: number,
	share: number,
	f: (
		p: THREE.Vector3,
		n: THREE.Vector3,
		flow: THREE.Vector3,
		rnd: () => number,
	) => (Tuft & { share?: number }) | null,
) {
	const rnd = rng(seed);
	const all = [...s.spots()].slice(from);
	let made = 0;
	for (const o of all) {
		const r = rnd();
		if (r > share * 3) {
			continue;
		}
		const t = f(o.p, o.n, o.f, rnd);
		if (!t || r > share * (t.share ?? 1)) {
			continue;
		}
		const l = t.lift ?? 0.3;
		const d = (t.dir ?? o.f)
			.clone()
			.normalize()
			.multiplyScalar(1 - l * 0.4)
			.addScaledVector(o.n, l)
			.add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.26))
			.normalize();
		const c =
			t.hue === undefined
				? o.c.clone()
				: new THREE.Color().setHex(t.hue, THREE.SRGBColorSpace);
		s.hued(c.multiplyScalar(0.86 + rnd() * 0.26));
		s.blade(
			"",
			o.p.clone().addScaledVector(o.n, -0.004),
			d,
			o.n,
			t.long * (0.72 + rnd() * 0.56),
			t.wide * (0.8 + rnd() * 0.4),
			0.26,
			o.w,
			t.dark ?? 1.2,
		);
		made++;
	}
	return made;
}
/**
 * One feather: a shaft and two vanes, a little hollow underneath, with a tip of
 * its own shape and a split or two where the barbs have come apart. `flat` is
 * the side that shows.
 */
export function feather(
	s: Sculpt,
	hold: [number, number][] | ((t: number) => [number, number][]),
	root: THREE.Vector3,
	dir: THREE.Vector3,
	flat: THREE.Vector3,
	long: number,
	wide: number,
	o: {
		/** Curves towards the narrow side as it goes out. */
		sweep?: number;
		droop?: number;
		/** The narrow vane against the wide one. */
		lean?: number;
		seg?: number;
		/** Where along it the vane is split, 0 to 1. */
		split?: number;
		shaft?: number;
		mat?: number;
		hue?: number;
		point?: number;
		seed?: number;
		cup?: number;
	} = {},
) {
	const n = o.seg ?? 7;
	const d = dir.clone().normalize();
	const side = new THREE.Vector3().crossVectors(d, flat).normalize();
	const up = new THREE.Vector3().crossVectors(side, d).normalize();
	const lean = o.lean ?? 0.5;
	const sw = o.sweep ?? 0;
	const dr = o.droop ?? 0;
	const cup = o.cup ?? 0.12;
	const at = (t: number) =>
		root
			.clone()
			.addScaledVector(d, long * t)
			.addScaledVector(side, sw * long * t * t)
			.addScaledVector(up, -dr * long * t * t);
	const w = typeof hold === "function" ? hold : () => hold;
	const pt = o.point ?? 0.5;
	const prof = (t: number) =>
		Math.min(1, t / 0.16 + 0.25) *
		Math.pow(Math.max(0, 1 - Math.pow(t, 2.2 + 3 * (1 - pt))), 0.75);
	if (o.mat !== undefined) {
		s.of(o.mat, o.hue ?? 0x101216);
	}
	const rows: number[][] = [];
	for (let i = 0; i <= n; i++) {
		const t = i / n;
		const c = at(t);
		const tan = at(Math.min(1, t + 0.02))
			.sub(at(Math.max(0, t - 0.02)))
			.normalize();
		const sd = new THREE.Vector3().crossVectors(tan, up).normalize();
		const nn = new THREE.Vector3().crossVectors(sd, tan).normalize();
		const p = prof(t);
		const a = p * wide * (1 - lean);
		const b = p * wide * lean;
		const cut =
			o.split !== undefined && Math.abs(t - o.split) < 0.5 / n ? 0.55 : 1;
		const wt = w(t);
		const L = c
			.clone()
			.addScaledVector(sd, a * cut)
			.addScaledVector(tan, a * 0.4)
			.addScaledVector(nn, -a * cup * 2);
		const R = c
			.clone()
			.addScaledVector(sd, -b)
			.addScaledVector(tan, b * 0.4)
			.addScaledVector(nn, -b * cup * 2);
		const fl = tan.clone();
		rows.push([
			s.vert(L, nn.clone().addScaledVector(sd, 0.25).normalize(), wt, fl, 0.8),
			s.vert(c.clone().addScaledVector(nn, 0.0015), nn, wt, fl, 1),
			s.vert(R, nn.clone().addScaledVector(sd, -0.25).normalize(), wt, fl, 0.8),
		]);
	}
	for (let i = 0; i < n; i++) {
		const a = rows[i];
		const b = rows[i + 1];
		s.tri(a[0], a[1], b[1])
			.tri(a[0], b[1], b[0])
			.tri(a[1], a[2], b[2])
			.tri(a[1], b[2], b[1]);
	}
	if (o.shaft) {
		const r = o.shaft;
		const sh: number[][] = [];
		for (let i = 0; i <= 3; i++) {
			const t = (i / 3) * 0.86;
			const c = at(t).addScaledVector(up, 0.002);
			const k = r * (1 - t * 0.85);
			const wt = w(t);
			sh.push([
				s.vert(c.clone().addScaledVector(side, k), side, wt, d, 1),
				s.vert(c.clone().addScaledVector(up, k), up, wt, d, 1),
				s.vert(
					c.clone().addScaledVector(side, -k),
					side.clone().negate(),
					wt,
					d,
					1,
				),
			]);
		}
		for (let i = 0; i < 3; i++) {
			const a = sh[i];
			const b = sh[i + 1];
			s.tri(a[0], a[1], b[1])
				.tri(a[0], b[1], b[0])
				.tri(a[1], a[2], b[2])
				.tri(a[1], b[2], b[1]);
		}
	}
	return s;
}
export const deg = (d: number) => (d * Math.PI) / 180;
