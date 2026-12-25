// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Whatever streams behind somebody: a grid of points with a mass, a thickness
 * and an edge that is sewn to the body. The points are joints, so the cloth is
 * part of the one skinned mesh, and whoever drives them (a cloth solver, or
 * `follow` below) only has to write where each of them is and call `lay`.
 * `follow` is not a solver: each column is a chain whose lengths never change,
 * that hangs by its weight, leans on the air by its drag, is late by its mass,
 * and is kept off the legs.
 */
import * as THREE from "three";
import { type Joint, type Puppet, type Sculpt } from "./sculpt";
export interface Grid {
	name: string;
	/** Points across, and points down from the sewn edge. */
	cols: number;
	rows: number;
	/** Goes all the way round, like a skirt. */
	closed?: boolean;
	/** Where a point is at rest: `u` across, `v` down, both 0 to 1. */
	at: (u: number, v: number) => THREE.Vector3;
	/** Which joint the edge is sewn to. */
	pin: string | ((u: number) => string);
	/**
	 * Kilograms a square metre: 0.05 a veil, 0.2 a shirt, 0.6 a heavy coat, 2 a
	 * plait.
	 */
	mass: number;
	/** Metres. */
	thick: number;
	/** How much of its own shape it keeps: 0 silk, 1 felt. */
	stiff: number;
	/** How much air it catches. */
	drag: number;
	/** It goes when the hat goes. */
	hat?: boolean;
	/** Kept off the legs. */
	legs?: boolean;
	/** Kept off the back. */
	back?: boolean;
	/** A sleeve: kept off this forearm. */
	arm?: "R" | "L";
	/** Wind that gets under it and throws it sideways, + to the right. */
	splay?: number;
}
export const nameOf = (g: Grid, c: number, r: number) => `${g.name}.${c}.${r}`;
export const gridJoints = (g: Grid): Joint[] =>
	Array.from({ length: g.rows * g.cols }, (_, i): Joint => {
		const c = i % g.cols;
		const r = Math.floor(i / g.cols);
		const p = g.at(
			c / (g.closed ? g.cols : Math.max(1, g.cols - 1)),
			r / (g.rows - 1),
		);
		return { name: nameOf(g, c, r), at: [p.x, p.y, p.z] };
	});
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export interface Look {
	/** Raised off the grid, along its outside. */
	lift?: number;
	/** Which part of it. */
	u?: [number, number];
	v?: [number, number];
	/** Faces across and down, for each gap between points. */
	fine?: [number, number];
	/** Colour of the inside. */
	under?: number;
	/** Folds that are sewn in: metres outwards. */
	fold?: (u: number, v: number) => number;
	/** Colour, as a share of the cloth's own. */
	tone?: (u: number, v: number) => number;
	/** One side only, for a trim. */
	flat?: boolean;
	/**
	 * What goes in the place of the way the threads run: for a page, where on it.
	 */
	mark?: (u: number, v: number, side: 1 | -1) => THREE.Vector3;
	/** Another stuff inside. */
	mat2?: number;
}
/** Skin a grid: a front, a back and an edge between them. */
export function cloth(
	s: Sculpt,
	g: Grid,
	hue: number,
	mat: number,
	o: Look = {},
) {
	const [fu, fv] = o.fine ?? [3, 3];
	const [u0, u1] = o.u ?? [0, 1];
	const [v0, v1] = o.v ?? [0, 1];
	const gu = g.closed ? g.cols : g.cols - 1;
	const gv = g.rows - 1;
	const nu = Math.max(1, Math.round(gu * fu * (u1 - u0)));
	const nv = Math.max(1, Math.round(gv * fv * (v1 - v0)));
	const whole = !!g.closed && u1 - u0 > 0.999;
	s.of(mat, hue);
	const base = new THREE.Color().setHex(hue, THREE.SRGBColorSpace);
	const under = new THREE.Color().setHex(o.under ?? hue, THREE.SRGBColorSpace);
	const P = (u: number, v: number) =>
		g.at(
			g.closed ? (u + 1) % 1 : Math.max(0, Math.min(1, u)),
			Math.max(0, Math.min(1, v)),
		);
	const e = 0.004;
	const nrm = (u: number, v: number) => {
		const a = P(u + e, v).sub(P(u - e, v));
		const b = P(u, Math.min(1, v + e)).sub(P(u, Math.max(0, v - e)));
		return a.cross(b).normalize();
	};
	const out = (() => {
		const n = nrm(0.5, 0.5);
		return n;
	})();
	void out;
	const Q = (u: number, v: number) =>
		P(u, v).addScaledVector(nrm(u, v), (o.fold?.(u, v) ?? 0) + (o.lift ?? 0));
	const hold = (u: number, v: number): [number, number][] => {
		const a = u * gu;
		const b = v * gv;
		const i = Math.min(gu - (g.closed ? 0 : 1), Math.floor(a + 1e-6));
		const j = Math.min(gv - 1, Math.floor(b + 1e-6));
		const x = a - i;
		const y = b - j;
		const c = (k: number) => (g.closed ? k % g.cols : Math.min(g.cols - 1, k));
		return (
			[
				[c(i), j, (1 - x) * (1 - y)],
				[c(i + 1), j, x * (1 - y)],
				[c(i), j + 1, (1 - x) * y],
				[c(i + 1), j + 1, x * y],
			] as const
		)
			.filter((w) => w[2] > 0.002)
			.map(([c0, r, w]) => [s.bone(nameOf(g, c0, r)), w]);
	};
	const side = (sgn: 1 | -1, off: number, col: THREE.Color) => {
		const id: number[][] = [];
		for (let j = 0; j <= nv; j++) {
			const r = [];
			for (let i = 0; i <= nu; i++) {
				const u = u0 + ((u1 - u0) * i) / nu;
				const v = v0 + ((v1 - v0) * j) / nv;
				const p = Q(u, v);
				const a = Q(u + e, v).sub(Q(u - e, v));
				const b = Q(u, Math.min(1, v + e)).sub(Q(u, Math.max(0, v - e)));
				const n = a.clone().cross(b).normalize();
				const t = (o.tone?.(u, v) ?? 1) * (sgn > 0 ? 1 : 0.85);
				const f = o.fold;
				const deep = f ? Math.max(-0.4, Math.min(0.2, f(u, v) * 14 * sgn)) : 0;
				r.push(
					s.vert(
						p.addScaledVector(n, off * sgn),
						n.multiplyScalar(sgn),
						hold(u, v),
						o.mark?.(u, v, sgn) ?? b.normalize(),
						0.82 + deep,
						col.clone().multiplyScalar(t),
						sgn < 0 ? o.mat2 : undefined,
					),
				);
			}
			id.push(r);
		}
		for (let j = 0; j < nv; j++) {
			for (let i = 0; i < nu; i++) {
				const [a, b, c, d] = [
					id[j][i],
					id[j][i + 1],
					id[j + 1][i + 1],
					id[j + 1][i],
				];
				if (sgn > 0) {
					s.tri(a, b, c).tri(a, c, d);
				} else {
					s.tri(a, c, b).tri(a, d, c);
				}
			}
		}
		return id;
	};
	const h = Math.max(g.thick, 0.003) / 2;
	if (o.flat) {
		side(1, h + 0.0015, base);
		return;
	}
	side(1, h, base);
	side(-1, h, under);
	// the cut edge, so that it has a thickness against the light
	const rim = (list: [number, number][], way: THREE.Vector3 | null) => {
		for (let i = 0; i + 1 < list.length; i++) {
			const [a, b] = [list[i], list[i + 1]];
			const pa = Q(...a);
			const pb = Q(...b);
			const na = nrm(...a);
			const nb = nrm(...b);
			const m = new THREE.Vector3()
				.crossVectors(pb.clone().sub(pa), na)
				.normalize();
			if (way && m.dot(way) < 0) {
				m.negate();
			}
			const w0 = hold(...a);
			const w1 = hold(...b);
			const id = [
				s.vert(pa.clone().addScaledVector(na, h), m, w0, na, 1, base),
				s.vert(pb.clone().addScaledVector(nb, h), m, w1, na, 1, base),
				s.vert(pb.clone().addScaledVector(nb, -h), m, w1, na, 0.8, base),
				s.vert(pa.clone().addScaledVector(na, -h), m, w0, na, 0.8, base),
			];
			s.tri(id[0], id[1], id[2]).tri(id[0], id[2], id[3]);
		}
	};
	const run = (n: number, f: (t: number) => [number, number]) =>
		Array.from({ length: n + 1 }, (_, i) => f(i / n));
	rim(
		run(nu, (t) => [u0 + (u1 - u0) * t, v1]),
		null,
	);
	if (!whole) {
		rim(
			run(nv, (t) => [u0, v0 + (v1 - v0) * t]),
			null,
		);
		rim(
			run(nv, (t) => [u1, v0 + (v1 - v0) * t]),
			null,
		);
	}
}
/** A round button on a grid, held by the same points as the cloth under it. */
export function button(
	s: Sculpt,
	g: Grid,
	hue: number,
	mat: number,
	u: number,
	v: number,
	r: number,
	high = 0.007,
	fold?: (u: number, v: number) => number,
) {
	s.of(mat, hue);
	const at = (a: number, b: number) =>
		g.at(
			g.closed ? (a + 1) % 1 : Math.max(0, Math.min(1, a)),
			Math.max(0, Math.min(1, b)),
		);
	const du = at(u + 0.005, v).distanceTo(at(u - 0.005, v)) / 0.01;
	const dv = at(u, v + 0.005).distanceTo(at(u, v - 0.005)) / 0.01;
	const n = at(u + 0.004, v)
		.sub(at(u - 0.004, v))
		.cross(at(u, v + 0.004).sub(at(u, v - 0.004)))
		.normalize();
	const f = fold?.(u, v) ?? 0;
	const gu = g.closed ? g.cols : g.cols - 1;
	const a = u * gu;
	const b = v * (g.rows - 1);
	const i = Math.floor(a);
	const j = Math.min(g.rows - 2, Math.floor(b));
	const x = a - i;
	const y = b - j;
	const c = (k: number) => (g.closed ? k % g.cols : Math.min(g.cols - 1, k));
	const w: [number, number][] = [
		[s.bone(nameOf(g, c(i), j)), (1 - x) * (1 - y)],
		[s.bone(nameOf(g, c(i + 1), j)), x * (1 - y)],
		[s.bone(nameOf(g, c(i), j + 1)), (1 - x) * y],
		[s.bone(nameOf(g, c(i + 1), j + 1)), x * y],
	];
	const seg = 12;
	const p = (q: number, k: number, h: number, nn: THREE.Vector3) => {
		const t = (q / seg) * Math.PI * 2;
		return s.vert(
			at(
				u + (Math.cos(t) * r * k) / du,
				v + (Math.sin(t) * r * k) / dv,
			).addScaledVector(n, f + h),
			nn,
			w,
			n,
		);
	};
	const mid = s.vert(at(u, v).addScaledVector(n, f + high * 1.2), n, w, n);
	for (let q = 0; q < seg; q++) {
		s.tri(mid, p(q, 0.8, high, n), p(q + 1, 0.8, high, n));
		const t = ((q + 0.5) / seg) * Math.PI * 2;
		const o = at(u + (Math.cos(t) * r) / du, v + (Math.sin(t) * r) / dv)
			.sub(at(u, v))
			.normalize()
			.add(n)
			.normalize();
		s.tri(p(q, 0.8, high, o), p(q, 1, -0.002, o), p(q + 1, 1, -0.002, o)).tri(
			p(q, 0.8, high, o),
			p(q + 1, 1, -0.002, o),
			p(q + 1, 0.8, high, o),
		);
	}
}
/**
 * A plait, a rope, a ribbon's core: a grid one point wide, with a round body.
 * `r` is how thick at `v`.
 */
export function rope(
	s: Sculpt,
	g: Grid,
	hue: number,
	mat: number,
	r: (v: number, a: number) => number,
	o: {
		seg?: number;
		fine?: number;
		dark?: (v: number, a: number) => number;
		flow?: (a: number) => number;
	} = {},
) {
	const seg = o.seg ?? 9;
	const n = (g.rows - 1) * (o.fine ?? 5);
	s.of(mat, hue);
	const base = new THREE.Color().setHex(hue, THREE.SRGBColorSpace);
	const ids: number[][] = [];
	for (let i = 0; i <= n; i++) {
		const v = i / n;
		const p = g.at(0, v);
		const t = g
			.at(0, Math.min(1, v + 0.01))
			.sub(g.at(0, Math.max(0, v - 0.01)))
			.normalize();
		const u = V(0, 0, 1).addScaledVector(t, -t.z).normalize();
		const w = new THREE.Vector3().crossVectors(t, u);
		const b = v * (g.rows - 1);
		const j = Math.min(g.rows - 2, Math.floor(b + 1e-6));
		const y = b - j;
		const hold: [number, number][] = [
			[s.bone(nameOf(g, 0, j)), 1 - y],
			[s.bone(nameOf(g, 0, j + 1)), y],
		];
		ids.push(
			Array.from({ length: seg + 1 }, (_, k) => {
				const a = (k / seg) * Math.PI * 2;
				const d = u
					.clone()
					.multiplyScalar(Math.cos(a))
					.addScaledVector(w, Math.sin(a));
				const R = (q: number, z: number) => r(Math.max(0, Math.min(1, q)), z);
				const slope = (R(v + 0.01, a) - R(v - 0.01, a)) / 0.02 / 1;
				return s.vert(
					p.clone().addScaledVector(d, R(v, a)),
					d
						.clone()
						.addScaledVector(t, -slope * 1.2)
						.normalize(),
					hold,
					t
						.clone()
						.addScaledVector(d.clone().cross(t), o.flow?.(a) ?? 0)
						.normalize(),
					o.dark?.(v, a) ?? 1,
					base,
				);
			}),
		);
	}
	for (let i = 0; i < n; i++) {
		for (let k = 0; k < seg; k++) {
			s.tri(ids[i][k], ids[i + 1][k + 1], ids[i][k + 1]).tri(
				ids[i][k],
				ids[i + 1][k],
				ids[i + 1][k + 1],
			);
		}
	}
}
/** A rounded bone that cloth may not go through, in the joints' own names. */
export interface Capsule {
	a: string;
	b: string;
	ra: number;
	rb: number;
}
const A = V(0, 0, 0);
const B = V(0, 0, 0);
const C = V(0, 0, 0);
const D = V(0, 0, 0);
const O = V(0, 0, 0);
const P0 = V(0, 0, 0);
const T = V(0, 0, 0);
const C1 = V(0, 0, 0);
const X = V(0, 0, 0);
const Y = V(0, 0, 0);
const Z = V(0, 0, 0);
const MM = new THREE.Matrix4();
const QQ = new THREE.Quaternion();
/** One grid on one body. */
export class Drape {
	/**
	 * Where every point is now, in the body's own space, across then down. Write
	 * here to drive it from outside.
	 */
	readonly now: Float32Array;
	private dir: Float32Array;
	private vel: Float32Array;
	private restDir: Float32Array;
	private len: Float32Array;
	private inv: THREE.Quaternion[];
	private pins: { m: THREE.Matrix4; off: THREE.Vector3; out: THREE.Vector3 }[];
	private bones: THREE.Bone[];
	private root: Float32Array;
	private rv: Float32Array;
	private fresh = true;
	/** Somebody else is moving it. */
	held = false;
	/** Height of what it would lie on. */
	floor = 0.03;
	/**
	 * It never hangs further forward than this (forward is - x): there are words
	 * there.
	 */
	front = -99;
	/** Something else it would lie on, by place, in the body's own space. */
	bed: ((x: number, y: number, z: number) => number) | null = null;
	/** Most it was ever inside a leg, metres. */
	deepest = 0;
	constructor(
		readonly g: Grid,
		p: Puppet,
		mats: Map<string, THREE.Matrix4>,
		private caps: {
			a: THREE.Vector3;
			b: THREE.Vector3;
			ra: number;
			rb: number;
		}[],
	) {
		const n = g.cols * g.rows;
		this.now = new Float32Array(n * 3);
		this.dir = new Float32Array(n * 3);
		this.vel = new Float32Array(n * 3);
		this.restDir = new Float32Array(n * 3);
		this.len = new Float32Array(n);
		this.root = new Float32Array(g.cols * 3);
		this.rv = new Float32Array(g.cols * 3);
		const at = (c: number, r: number) => p.at(nameOf(g, c, r));
		this.bones = Array.from({ length: n }, (_, i) =>
			p.b(nameOf(g, i % g.cols, Math.floor(i / g.cols))),
		);
		this.pins = Array.from({ length: g.cols }, (_, c) => {
			const j =
				typeof g.pin === "string"
					? g.pin
					: g.pin(c / (g.closed ? g.cols : Math.max(1, g.cols - 1)));
			const m = mats.get(j) as THREE.Matrix4;
			const a = at((c + 1) % g.cols, 0)
				.clone()
				.sub(at((c + g.cols - 1) % g.cols, 0));
			if (!g.closed && g.cols > 1) {
				a.copy(at(Math.min(g.cols - 1, c + 1), 0)).sub(
					at(Math.max(0, c - 1), 0),
				);
			}
			const out =
				g.cols > 1
					? a.cross(at(c, 1).clone().sub(at(c, 0))).normalize()
					: V(1, 0, 0);
			return { m, off: at(c, 0).clone().sub(p.at(j)), out };
		});
		for (let r = 1; r < g.rows; r++) {
			for (let c = 0; c < g.cols; c++) {
				const i = r * g.cols + c;
				const d = at(c, r)
					.clone()
					.sub(at(c, r - 1));
				this.len[i] = d.length();
				d.normalize().toArray(this.restDir, i * 3);
				d.toArray(this.dir, i * 3);
			}
		}
		for (let i = 0; i < n; i++) {
			at(i % g.cols, Math.floor(i / g.cols)).toArray(this.now, i * 3);
		}
		this.inv = Array.from({ length: n }, (_, i) => {
			this.frame(i, (k, o) => o.copy(at(k % g.cols, Math.floor(k / g.cols))));
			return QQ.setFromRotationMatrix(MM).invert().clone();
		});
	}
	/** The way the cloth faces at a point, from its neighbours. */
	private frame(i: number, get: (k: number, o: THREE.Vector3) => void) {
		const g = this.g;
		const c = i % g.cols;
		const r = Math.floor(i / g.cols);
		get(Math.min(g.rows - 1, r + 1) * g.cols + c, A);
		get(Math.max(0, r - 1) * g.cols + c, B);
		Y.subVectors(B, A).normalize();
		if (g.cols > 1) {
			get(
				r * g.cols +
					(g.closed ? (c + 1) % g.cols : Math.min(g.cols - 1, c + 1)),
				A,
			);
			get(
				r * g.cols +
					(g.closed ? (c + g.cols - 1) % g.cols : Math.max(0, c - 1)),
				B,
			);
			X.subVectors(A, B);
		} else {
			X.set(0, 0, 1);
		}
		X.addScaledVector(Y, -X.dot(Y));
		if (X.lengthSq() < 1e-8) {
			X.set(0, 0, 1).addScaledVector(Y, -Y.z);
		}
		X.normalize();
		Z.crossVectors(X, Y);
		MM.makeBasis(X, Y, Z);
	}
	/**
	 * Move it by hand. `air` is the wind it feels and `grav` which way is down,
	 * both in the body's space; `t` a clock.
	 */
	follow(dt: number, t: number, air: THREE.Vector3, grav: THREE.Vector3) {
		const g = this.g;
		const steps = Math.min(4, Math.max(1, Math.ceil(dt * 75)));
		const h = dt / steps;
		const w = air.length();
		const push = (g.drag * w * w) / (g.mass * 9.8 * 8);
		const beat = 5 + w * 1.7;
		for (let c = 0; c < g.cols; c++) {
			const pin = this.pins[c];
			P0.copy(pin.off).applyMatrix4(pin.m);
			O.copy(pin.out).transformDirection(pin.m);
			const u = g.closed ? c / g.cols : c / Math.max(1, g.cols - 1);
			const rx = P0.x - this.root[c * 3];
			const ry = P0.y - this.root[c * 3 + 1];
			const rz = P0.z - this.root[c * 3 + 2];
			P0.toArray(this.root, c * 3);
			let jx = 0;
			let jy = 0;
			let jz = 0;
			if (!this.fresh && dt > 0) {
				const k = 1 - Math.exp(-dt * 30);
				const nx = this.rv[c * 3] + (rx / dt - this.rv[c * 3]) * k;
				const ny = this.rv[c * 3 + 1] + (ry / dt - this.rv[c * 3 + 1]) * k;
				const nz = this.rv[c * 3 + 2] + (rz / dt - this.rv[c * 3 + 2]) * k;
				jx = (nx - this.rv[c * 3]) / dt;
				jy = (ny - this.rv[c * 3 + 1]) / dt;
				jz = (nz - this.rv[c * 3 + 2]) / dt;
				this.rv[c * 3] = nx;
				this.rv[c * 3 + 1] = ny;
				this.rv[c * 3 + 2] = nz;
			}
			P0.toArray(this.now, c * 3);
			for (let r = 1; r < g.rows; r++) {
				const i = r * g.cols + c;
				const v = r / (g.rows - 1);
				T.copy(grav);
				if (w > 0.01) {
					T.addScaledVector(air, (push * (0.55 + 0.45 * v)) / w);
				}
				if (g.splay) {
					T.z += g.splay * Math.min(1.2, push) * v;
				}
				T.x -= clamp(jx * 0.035, 1.2);
				T.y -= clamp(jy * 0.035, 1.2);
				T.z -= clamp(jz * 0.035, 1.2);
				D.fromArray(this.restDir, i * 3).transformDirection(pin.m);
				T.addScaledVector(D, g.stiff * (1.3 - 0.6 * v));
				T.normalize();
				// it flaps: a wave that runs down it, faster and wider the more air
				// there is
				C.crossVectors(T, O).normalize();
				D.crossVectors(C, T).normalize();
				const f =
					Math.sin(t * beat - r * 1.05 + u * 3.2) *
					Math.min(0.42, 0.03 + push * 0.3) *
					(0.2 + v);
				const f2 =
					Math.sin(t * beat * 0.61 - r * 0.8 + u * 7 + 2) *
					Math.min(0.22, 0.02 + push * 0.14) *
					v *
					(g.mass < 0.15 ? 3.2 : 1);
				T.addScaledVector(D, f).addScaledVector(C, f2).normalize();
				const K = (210 - 130 * v) / (0.55 + Math.min(1.6, g.mass) * 0.75);
				const Cc = 2 * Math.sqrt(K) * 0.42;
				for (let q = 0; q < 3; q++) {
					const o = i * 3 + q;
					const want = q === 0 ? T.x : q === 1 ? T.y : T.z;
					for (let s = 0; s < steps; s++) {
						this.vel[o] += ((want - this.dir[o]) * K - this.vel[o] * Cc) * h;
						this.dir[o] += this.vel[o] * h;
					}
				}
				if (this.fresh) {
					T.toArray(this.dir, i * 3);
					this.vel[i * 3] = this.vel[i * 3 + 1] = this.vel[i * 3 + 2] = 0;
				}
			}
		}
		for (let r = 1; r < g.rows; r++) {
			for (let c = 0; c < g.cols; c++) {
				const i = r * g.cols + c;
				D.fromArray(this.dir, i * 3).normalize();
				if (g.cols > 2) {
					const l =
						r * g.cols +
						(g.closed ? (c + g.cols - 1) % g.cols : Math.max(0, c - 1));
					const m =
						r * g.cols +
						(g.closed ? (c + 1) % g.cols : Math.min(g.cols - 1, c + 1));
					D.x += 0.35 * (this.dir[l * 3] + this.dir[m * 3]);
					D.y += 0.35 * (this.dir[l * 3 + 1] + this.dir[m * 3 + 1]);
					D.z += 0.35 * (this.dir[l * 3 + 2] + this.dir[m * 3 + 2]);
					D.normalize();
				}
				const up = (r - 1) * g.cols + c;
				B.fromArray(this.now, up * 3);
				A.copy(B).addScaledVector(D, this.len[i]);
				if (g.legs || g.back || g.arm) {
					O.copy(this.pins[c].out).transformDirection(this.pins[c].m);
					for (let k = 0; k < 2; k++) {
						if (this.clear(A, O, g)) {
							D.subVectors(A, B).normalize();
							A.copy(B).addScaledVector(D, this.len[i]);
						}
					}
				}
				if (A.y < this.floor) {
					A.y = this.floor + g.thick;
				}
				if (A.x < this.front) {
					A.x = this.front;
				}
				if (this.bed) {
					const b = this.bed(A.x, A.y, A.z);
					if (A.y < b) {
						A.y = b + g.thick;
					}
				}
				if ((g.legs || g.arm) && !this.fresh) {
					const keep = g.legs ? 0.09 : 0.15;
					/*
					 * between two legs there are two ways round: it goes over to the
					 * other, it does not blink from one to the other
					 */
					C1.fromArray(this.now, i * 3);
					const far = C1.distanceTo(A);
					if (far > keep) {
						A.lerp(C1, 1 - Math.max(keep, far * 0.3) / far);
					}
				}
				A.toArray(this.now, i * 3);
			}
		}
		this.fresh = false;
	}
	/** Push a point outwards until no limb is in the way. */
	private clear(p: THREE.Vector3, o: THREE.Vector3, g: Grid) {
		let hit = false;
		for (let i = 0; i < this.caps.length; i++) {
			if (g.arm ? i !== (g.arm === "R" ? 5 : 6) : i > 4) {
				continue;
			}
			const c = this.caps[i];
			X.subVectors(c.b, c.a);
			const l2 = X.lengthSq();
			Y.subVectors(p, c.a);
			const t = Math.max(0, Math.min(1, Y.dot(X) / l2));
			const R = c.ra + (c.rb - c.ra) * t + g.thick + 0.02;
			Y.addScaledVector(X, -t);
			const d2 = Y.lengthSq();
			if (d2 >= R * R) {
				continue;
			}
			Z.copy(o).addScaledVector(X, -o.dot(X) / l2);
			const a = Z.lengthSq();
			if (a < 0.05) {
				if (d2 > 1e-8) {
					p.addScaledVector(Y, R / Math.sqrt(d2) - 1);
					hit = true;
				}
				continue;
			}
			const b = Y.dot(Z);
			const q = d2 - R * R;
			const k = (-b + Math.sqrt(Math.max(0, b * b - a * q))) / a;
			p.addScaledVector(Z, k);
			hit = true;
		}
		return hit;
	}
	/** Give the joints what is in `now`. `gone` hides it, with the hat. */
	lay(gone: boolean, scaleAt?: THREE.Vector3) {
		const n = this.bones.length;
		const N = this.now;
		for (let i = 0; i < n; i++) {
			const b = this.bones[i];
			if (gone && this.g.hat) {
				b.scale.setScalar(0.0001);
				if (scaleAt) {
					b.position.copy(scaleAt);
				}
				continue;
			}
			b.position.fromArray(N, i * 3);
			this.frame(i, (k, o) => o.fromArray(N, k * 3));
			b.quaternion.setFromRotationMatrix(MM).multiply(this.inv[i]);
		}
	}
	/**
	 * Deepest point inside a limb now, metres, and most a column is longer than
	 * it was cut. For the numbers.
	 */
	check() {
		let deep = 0;
		let stretch = 0;
		const g = this.g;
		for (let r = 1; r < g.rows; r++) {
			for (let c = 0; c < g.cols; c++) {
				const i = r * g.cols + c;
				A.fromArray(this.now, i * 3);
				if (g.legs) {
					for (const k of this.caps.slice(0, 5)) {
						X.subVectors(k.b, k.a);
						Y.subVectors(A, k.a);
						const t = Math.max(0, Math.min(1, Y.dot(X) / X.lengthSq()));
						deep = Math.max(
							deep,
							k.ra + (k.rb - k.ra) * t - Y.addScaledVector(X, -t).length(),
						);
					}
				}
				B.fromArray(this.now, (i - g.cols) * 3);
				stretch = Math.max(
					stretch,
					Math.abs(A.distanceTo(B) / this.len[i] - 1),
				);
			}
		}
		return { deep, stretch };
	}
	reset() {
		this.fresh = true;
	}
}
const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
