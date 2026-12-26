// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What people are made with, on top of `sculpt.ts`: a frame to measure them by,
 * hands with fingers, boots with soles, faces, and everything that is sewn,
 * buckled or tied on. Seams, straps, pockets and buttons are thrown at the skin
 * from outside and stay where they land, held by the same joints, so nothing
 * floats and nothing sinks in.
 */
import * as THREE from "three";
import { type Joint, M, type P3, rng, type Sculpt } from "./sculpt";
export const V = (x: number, y: number, z: number) =>
	new THREE.Vector3(x, y, z);
const U3 = (p: P3) => new THREE.Vector3(...p);
/** Heights and half widths of a body standing up straight, in metres. */
export interface Frame {
	hip: number;
	hipZ: number;
	knee: number;
	ankle: number;
	waist: number;
	chest: number;
	shoulder: number;
	shoulderZ: number;
	elbow: number;
	elbowZ: number;
	wrist: number;
	wristZ: number;
	neck: number;
	head: number;
	hat: number;
	/** How far forward the head is carried. */
	poke: number;
}
export const FRAME: Frame = {
	hip: 0.97,
	hipZ: 0.09,
	knee: 0.53,
	ankle: 0.09,
	waist: 1.08,
	chest: 1.24,
	shoulder: 1.44,
	shoulderZ: 0.18,
	elbow: 1.16,
	elbowZ: 0.225,
	wrist: 0.91,
	wristZ: 0.235,
	neck: 1.5,
	head: 1.57,
	hat: 1.7,
	poke: 0.02,
};
/**
 * Same names for everybody: what the stage, the end and the camera know about a
 * rider.
 */
export function joints(f: Frame): Joint[] {
	return [
		{ name: "root", at: [0, 0, 0] },
		{ name: "hips", at: [0, f.hip + 0.01, 0], up: "root" },
		{ name: "waist", at: [0, f.waist, 0], up: "hips" },
		{ name: "chest", at: [0, f.chest, 0], up: "waist" },
		{ name: "neck", at: [-f.poke * 0.5, f.neck, 0], up: "chest" },
		{ name: "head", at: [-f.poke, f.head, 0], up: "neck" },
		{ name: "hat", at: [-f.poke, f.hat, 0], up: "head" },
		/** Only there once the hat is gone. */ {
			name: "bare",
			at: [-f.poke, f.hat, 0],
			up: "head",
		},
		...(["R", "L"] as const).flatMap((n): Joint[] => {
			const s = n === "R" ? 1 : -1;
			return [
				{ name: `arm${n}`, at: [0, f.shoulder, f.shoulderZ * s], up: "chest" },
				{ name: `fore${n}`, at: [0.015, f.elbow, f.elbowZ * s], up: `arm${n}` },
				{
					name: `hand${n}`,
					at: [-0.02, f.wrist, f.wristZ * s],
					up: `fore${n}`,
				},
				{ name: `thigh${n}`, at: [0, f.hip - 0.02, f.hipZ * s], up: "hips" },
				{
					name: `shin${n}`,
					at: [-0.02, f.knee, (f.hipZ + 0.008) * s],
					up: `thigh${n}`,
				},
				{
					name: `foot${n}`,
					at: [0.02, f.ankle, (f.hipZ + 0.01) * s],
					up: `shin${n}`,
				},
				{
					name: `toe${n}`,
					at: [-0.1, 0.028, (f.hipZ + 0.012) * s],
					up: `foot${n}`,
				},
			];
		}),
	];
}
/** Which way folds and threads run down a hanging cloth. */
export const down = (p: THREE.Vector3, n: THREE.Vector3) => {
	const f = V(0.1, -1, 0.25 * Math.sin(p.y * 20));
	f.addScaledVector(n, -f.dot(n));
	return f.normalize();
};
export const along = (d: P3) => (_p: THREE.Vector3, n: THREE.Vector3) => {
	const f = U3(d);
	f.addScaledVector(n, -f.dot(n));
	return f.lengthSq() < 1e-4 ? V(1, 0, 0) : f.normalize();
};
/**
 * Creases where a sleeve or a leg bends: ridges that run round, strongest at
 * `at`. Give the sum to `skin` as its roughness.
 */
export const crease =
	(at: number, reach: number, deep: number, tight = 95) =>
	(x: number, y: number, z: number) => {
		const q = Math.exp(-(((y - at) / reach) ** 2));
		return q < 0.02
			? 0
			: deep *
					q *
					Math.sin(
						y * tight + Math.sin(x * 21 + 1) * 1.5 + Math.sin(z * 17) * 1.3,
					);
	};
/** Long folds that hang from something tight above. */
export const hang =
	(y0: number, y1: number, deep: number, many: number) =>
	(x: number, y: number, z: number) => {
		if (y > y0 || y < y1) {
			return 0;
		}
		const t = (y0 - y) / (y0 - y1);
		return (
			deep *
			Math.sin(Math.min(1, t) * Math.PI) *
			Math.sin(Math.atan2(z, x) * many + y * 5)
		);
	};
export const sum =
	(...f: ((x: number, y: number, z: number) => number)[]) =>
	(x: number, y: number, z: number) => {
		let s = 0;
		for (const g of f) {
			s += g(x, y, z);
		}
		return s;
	};

type Ray = readonly [P3, P3];
type W = [number, number][];
const mixW = (a: W, b: W): W => {
	const m = new Map<number, number>();
	for (const [k, v] of [...a, ...b]) {
		m.set(k, (m.get(k) ?? 0) + v);
	}
	return [...m].sort((p, q) => q[1] - p[1]).slice(0, 4);
};
/**
 * A strip laid on the skin through these points: a seam, a strap, a tape.
 * `dash` leaves gaps, for thread.
 */
export function strip(
	s: Sculpt,
	rays: Ray[],
	wide: number,
	high: number,
	o: { closed?: boolean; dash?: number; lift?: number } = {},
) {
	const hits = rays
		.map(([a, d]) => s.trace(U3(a), U3(d)))
		.filter((h): h is NonNullable<typeof h> => !!h);
	const n = hits.length;
	if (n < 2) {
		return s;
	}
	const seg = o.closed ? n : n - 1;
	const at = (i: number) => hits[(i + n) % n];
	const rows = hits.map((h, i) => {
		const a = o.closed ? at(i - 1) : at(Math.max(0, i - 1));
		const b = o.closed ? at(i + 1) : at(Math.min(n - 1, i + 1));
		const t = b.p.clone().sub(a.p).normalize();
		const side = new THREE.Vector3().crossVectors(t, h.n).normalize();
		const l = o.lift ?? 0;
		return {
			h,
			t,
			side,
			q: [
				h.p
					.clone()
					.addScaledVector(side, -wide / 2)
					.addScaledVector(h.n, -0.004),
				h.p
					.clone()
					.addScaledVector(side, -wide * 0.4)
					.addScaledVector(h.n, high + l),
				h.p
					.clone()
					.addScaledVector(side, wide * 0.4)
					.addScaledVector(h.n, high + l),
				h.p
					.clone()
					.addScaledVector(side, wide / 2)
					.addScaledVector(h.n, -0.004),
			],
		};
	});
	const put = (a: (typeof rows)[0], b: (typeof rows)[0], k0 = 0, k1 = 1) => {
		const A = a.q.map((v, i) => v.clone().lerp(b.q[i], k0));
		const B = a.q.map((v, i) => v.clone().lerp(b.q[i], k1));
		for (const [i, j, m] of [
			[0, 1, -1],
			[1, 2, 0],
			[2, 3, 1],
		] as const) {
			const na = a.h.n
				.clone()
				.multiplyScalar(m ? 0.5 : 1)
				.addScaledVector(a.side, m)
				.normalize();
			const nb = b.h.n
				.clone()
				.multiplyScalar(m ? 0.5 : 1)
				.addScaledVector(b.side, m)
				.normalize();
			const id = [
				s.vert(A[i], na, a.h.w, a.t, m ? 0.6 : 1),
				s.vert(A[j], na, a.h.w, a.t),
				s.vert(B[j], nb, b.h.w, a.t),
				s.vert(B[i], nb, b.h.w, a.t, m ? 0.6 : 1),
			];
			s.tri(id[0], id[2], id[1]).tri(id[0], id[3], id[2]);
		}
		if (o.dash || !o.closed) {
			for (const [Q, r, g] of [
				[A, a, -1],
				[B, b, 1],
			] as const) {
				const nn = r.t.clone().multiplyScalar(g);
				const id = Q.map((v) => s.vert(v, nn, r.h.w, r.side));
				s.tri(id[0], id[1], id[2]).tri(id[0], id[2], id[3]);
			}
		}
	};
	for (let i = 0; i < seg; i++) {
		const a = rows[i];
		const b = rows[(i + 1) % n];
		if (a.h.p.distanceTo(b.h.p) > 0.2) {
			continue;
		}
		if (!o.dash) {
			put(a, b);
		} else {
			const m = Math.max(1, Math.round(a.h.p.distanceTo(b.h.p) / o.dash));
			for (let k = 0; k < m; k++) {
				put(a, b, (k + 0.2) / m, (k + 0.75) / m);
			}
		}
	}
	return s;
}
/** Points on a line, all thrown the same way. */
export const line = (a: P3, b: P3, d: P3, n = 10): Ray[] =>
	Array.from({ length: n + 1 }, (_, i) => {
		const t = i / n;
		return [
			[
				a[0] + (b[0] - a[0]) * t,
				a[1] + (b[1] - a[1]) * t,
				a[2] + (b[2] - a[2]) * t,
			],
			d,
		] as const;
	});
/** Points on a ring round `c`, thrown inwards. `ax` is what it goes round. */
export const ring = (
	c: P3,
	ax: P3,
	r: number,
	n = 20,
	from = 0,
	to = Math.PI * 2,
): Ray[] => {
	const A = U3(ax).normalize();
	const u = Math.abs(A.x) > 0.9 ? V(0, 0, 1) : V(1, 0, 0);
	u.addScaledVector(A, -u.dot(A)).normalize();
	const v = new THREE.Vector3().crossVectors(A, u);
	const all = Math.abs(to - from) > 6.28;
	return Array.from({ length: all ? n : n + 1 }, (_, i) => {
		const t = from + ((to - from) * i) / n;
		const d = u
			.clone()
			.multiplyScalar(Math.cos(t))
			.addScaledVector(v, Math.sin(t));
		return [
			[c[0] + d.x * r, c[1] + d.y * r, c[2] + d.z * r],
			[-d.x, -d.y, -d.z],
		] as const;
	});
};
/**
 * A piece of cloth or leather laid on the skin: a pocket, a patch, a badge.
 * `up` is its top edge's way. `cut` makes the bottom come to a point.
 */
export function patch(
	s: Sculpt,
	o: P3,
	d: P3,
	up: P3,
	w: number,
	h: number,
	high = 0.006,
	cut = 0,
	n = 4,
) {
	const D = U3(d).normalize();
	const Y = U3(up);
	Y.addScaledVector(D, -Y.dot(D)).normalize();
	const X = new THREE.Vector3().crossVectors(Y, D);
	const g: { p: THREE.Vector3; n: THREE.Vector3; w: W }[][] = [];
	for (let j = 0; j <= n; j++) {
		const r = [];
		for (let i = 0; i <= n; i++) {
			const a = i / n - 0.5;
			const b = 0.5 - j / n;
			const y = b * h - (j === n ? cut * h * (1 - Math.abs(a) * 2) : 0);
			const t = s.trace(
				U3(o)
					.addScaledVector(X, a * w)
					.addScaledVector(Y, y),
				D,
			);
			if (!t) {
				return s;
			}
			r.push(t);
		}
		g.push(r);
	}
	const F = Y.clone().negate();
	const top = g.map((r) =>
		r.map((t) => s.vert(t.p.clone().addScaledVector(t.n, high), t.n, t.w, F)),
	);
	for (let j = 0; j < n; j++) {
		for (let i = 0; i < n; i++) {
			s.tri(top[j][i], top[j + 1][i + 1], top[j][i + 1]).tri(
				top[j][i],
				top[j + 1][i],
				top[j + 1][i + 1],
			);
		}
	}
	const rim: [number, number][] = [];
	for (let i = 0; i < n; i++) {
		rim.push([0, i]);
	}
	for (let j = 0; j < n; j++) {
		rim.push([j, n]);
	}
	for (let i = n; i > 0; i--) {
		rim.push([n, i]);
	}
	for (let j = n; j > 0; j--) {
		rim.push([j, 0]);
	}
	const mid = g[n >> 1][n >> 1].p;
	for (let k = 0; k < rim.length; k++) {
		const a = g[rim[k][0]][rim[k][1]];
		const q = rim[(k + 1) % rim.length];
		const b = g[q[0]][q[1]];
		const m = a.p.clone().add(b.p).multiplyScalar(0.5).sub(mid).normalize();
		const id = [
			s.vert(a.p.clone().addScaledVector(a.n, high), m, a.w, F),
			s.vert(b.p.clone().addScaledVector(b.n, high), m, b.w, F),
			s.vert(
				b.p.clone().addScaledVector(b.n, -0.004).addScaledVector(m, 0.002),
				m,
				b.w,
				F,
				0.45,
			),
			s.vert(
				a.p.clone().addScaledVector(a.n, -0.004).addScaledVector(m, 0.002),
				m,
				a.w,
				F,
				0.45,
			),
		];
		s.tri(id[0], id[1], id[2]).tri(id[0], id[2], id[3]);
	}
	return s;
}
/** A disc on the skin: a button, a rivet, a badge. */
export function stud(
	s: Sculpt,
	o: P3,
	d: P3,
	r: number,
	high = 0.006,
	seg = 10,
) {
	const t = s.trace(U3(o), U3(d));
	if (!t) {
		return s;
	}
	const u = Math.abs(t.n.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
	u.addScaledVector(t.n, -u.dot(t.n)).normalize();
	const v = new THREE.Vector3().crossVectors(t.n, u);
	const c = s.vert(t.p.clone().addScaledVector(t.n, high * 1.15), t.n, t.w, u);
	const at = (i: number, k: number, h: number, nn?: THREE.Vector3) => {
		const a = (i / seg) * Math.PI * 2;
		const e = u
			.clone()
			.multiplyScalar(Math.cos(a))
			.addScaledVector(v, Math.sin(a));
		return s.vert(
			t.p
				.clone()
				.addScaledVector(e, r * k)
				.addScaledVector(t.n, h),
			nn ?? e.multiplyScalar(0.8).add(t.n).normalize(),
			t.w,
			u,
			h > 0 ? 1 : 0.4,
		);
	};
	for (let i = 0; i < seg; i++) {
		const a = at(i, 0.82, high, t.n);
		const b = at(i + 1, 0.82, high, t.n);
		s.tri(c, a, b);
		const p = at(i, 0.82, high);
		const q = at(i + 1, 0.82, high);
		const x = at(i + 1, 1, -0.003);
		const y = at(i, 1, -0.003);
		s.tri(p, x, q).tri(p, y, x);
	}
	return s;
}
/**
 * A cord or a strap through the air: points, each held by one joint, `flat`
 * below 1 makes it a strap. `twist` winds the strands of a rope.
 */
export function cord(
	s: Sculpt,
	pts: { p: P3; by: string }[],
	r: number,
	o: {
		seg?: number;
		flat?: number;
		face?: P3;
		twist?: number;
		fine?: number;
	} = {},
) {
	const seg = o.seg ?? 7;
	const c = new THREE.CatmullRomCurve3(
		pts.map((q) => U3(q.p)),
		false,
		"centripetal",
	);
	const n = (pts.length - 1) * (o.fine ?? 5);
	const rows: number[][] = [];
	const face = U3(o.face ?? [0, 0, 1]);
	for (let i = 0; i <= n; i++) {
		const t = i / n;
		const f = t * (pts.length - 1);
		const a = Math.min(pts.length - 2, Math.floor(f));
		const k = f - a;
		const p = c.getPoint(t);
		const d = c.getTangent(t);
		const u = face.clone().addScaledVector(d, -face.dot(d));
		if (u.lengthSq() < 1e-4) {
			u.set(1, 0, 0);
		}
		u.normalize();
		const v = new THREE.Vector3().crossVectors(d, u);
		const w: W = [
			[s.bone(pts[a].by), 1 - k],
			[s.bone(pts[a + 1].by), k],
		];
		rows.push(
			Array.from({ length: seg + 1 }, (_, j) => {
				const g = (j / seg) * Math.PI * 2;
				const e = u
					.clone()
					.multiplyScalar(Math.cos(g) * (o.flat ?? 1))
					.addScaledVector(v, Math.sin(g));
				const m = u
					.clone()
					.multiplyScalar(Math.cos(g))
					.addScaledVector(v, Math.sin(g) * (o.flat ?? 1))
					.normalize();
				const rr =
					r *
					(o.twist
						? 0.86 + 0.14 * Math.abs(Math.sin(g * 1.5 + t * o.twist))
						: 1);
				return s.vert(
					p.clone().addScaledVector(e, rr),
					m,
					w,
					d
						.clone()
						.addScaledVector(e, o.twist ? 0.8 : 0)
						.normalize(),
					o.twist ? 0.5 + 0.5 * Math.abs(Math.sin(g * 1.5 + t * o.twist)) : 1,
				);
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
	return s;
}

/**
 * A hand that hangs from the wrist, palm in, thumb forward. `curl` 0 flat, 1 a
 * fist.
 */
export function hand(
	s: Sculpt,
	f: Frame,
	k: 1 | -1,
	n: "R" | "L",
	mat: number,
	hue: number,
	o: { curl?: number; big?: number; cell?: number } = {},
) {
	const b = `hand${n}`;
	const y = f.wrist;
	const z = f.wristZ * k;
	const x = -0.02;
	const B = o.big ?? 1;
	const c = o.curl ?? 0.55;
	s.of(mat, hue)
		.rod(b, [x, y + 0.035, z], [x, y - 0.012, z], 0.029 * B, 0.027 * B, 0.012)
		.slab(
			b,
			[x - 0.002, y - 0.052 * B, z],
			[0.04 * B, 0.044 * B, 0.015 * B],
			[0, 0, 0],
			0.014,
			0.014,
		)
		.egg(
			b,
			[x - 0.026 * B, y - 0.04 * B, z - 0.01 * k],
			[0.018 * B, 0.028 * B, 0.014 * B],
			[0, 0, 0.3],
			0.012,
		);
	for (let i = 0; i < 4; i++) {
		const fx = x + (0.03 - i * 0.021) * B;
		const l = [0.03, 0.037, 0.04, 0.036][i] * B;
		const a = c * 1.25 + 0.12 + (3 - i) * 0.05;
		const r = 0.0098 * B;
		let p: P3 = [fx, y - 0.092 * B, z];
		for (const [q, w] of [
			[1, a],
			[0.72, a * 2.0],
			[0.55, a * 2.6],
		] as const) {
			const e: P3 = [
				p[0] - 0.002,
				p[1] - Math.cos(w) * l * q,
				p[2] - Math.sin(w) * l * q * k,
			];
			s.rod(b, p, e, r, r * 0.92, 0.004);
			p = e;
		}
	}
	const t0: P3 = [x - 0.034 * B, y - 0.028 * B, z - 0.008 * k];
	const t1: P3 = [x - 0.06 * B, y - 0.062 * B, z - 0.016 * k];
	const t2: P3 = [
		x - (0.066 - 0.018 * c) * B,
		y - 0.094 * B,
		z - (0.02 + 0.014 * c) * k,
	];
	s.rod(b, t0, t1, 0.0135 * B, 0.0115 * B, 0.01).rod(
		b,
		t1,
		t2,
		0.0115 * B,
		0.0095 * B,
		0.004,
	);
	s.skin(o.cell ?? 0.0062, along([0, -1, 0]), 0, 0.02, 0.035);
}
/**
 * A boot: shaft, foot, toe that bends, a welted sole with a heel and a tread.
 * `top` is how high it comes.
 */
export function boot(
	s: Sculpt,
	f: Frame,
	k: 1 | -1,
	n: "R" | "L",
	hue: number,
	o: {
		top?: number;
		wide?: number;
		sole?: number;
		soleHue?: number;
		heel?: number;
		laces?: number;
		cuff?: number;
		calf?: number;
		long?: number;
		cell?: number;
		slim?: number;
		lug?: boolean;
	} = {},
) {
	const z = (f.hipZ + 0.01) * k;
	const w = o.wide ?? 1;
	const top = o.top ?? 0.34;
	const sole = o.sole ?? 0.022;
	const heel = o.heel ?? 0.012;
	const L = o.long ?? 1;
	const sl = o.slim ?? 1;
	const c = o.calf ?? 0.06;
	s.of(M.leather, hue)
		.rod(
			`shin${n}`,
			[0.012, top, z],
			[0.022, 0.12, z],
			c * w,
			0.043 * w * sl,
			0.02,
		)
		.rod(
			`foot${n}`,
			[0.022, 0.125, z],
			[0.018, 0.075, z],
			0.044 * w * sl,
			0.046 * w,
			0.02,
		)
		.egg(
			`foot${n}`,
			[0.045 * L, 0.058, z],
			[0.04, 0.04, 0.037 * w],
			[0, 0, 0],
			0.02,
		)
		.rod(
			`foot${n}`,
			[0.0, 0.082, z],
			[-0.085 * L, 0.052, z],
			0.04 * w,
			0.034 * w,
			0.03,
		)
		.rod(
			`toe${n}`,
			[-0.095 * L, 0.05, z],
			[-0.155 * L, 0.043, z + 0.004 * k],
			0.036 * w,
			0.03 * w,
			0.02,
		)
		.slab(
			`foot${n}`,
			[0, 0.0, z],
			[0.4, 0.012 + sole * 0.4, 0.2],
			[0, 0, 0],
			0.002,
			0.004,
			true,
		);
	s.skin(
		o.cell ?? 0.0098,
		along([0, -1, 0]),
		sum(crease(0.13, 0.035, 0.0035, 150), crease(top - 0.03, 0.05, 0.002, 110)),
		0.03,
		0.06,
	);
	// laces up the front, eyelets either side, a pull loop at the back
	const m = o.laces ?? 5;
	s.of(M.leather, o.soleHue ?? 0x2a2320);
	if (m) {
		for (let i = 0; i < m; i++) {
			const y = 0.088 + i * 0.03;
			const fx = -0.055 + Math.min(1, i / 3) * 0.02;
			strip(
				s,
				line(
					[fx - 0.2, y + 0.05 + 0.007 * (i % 2 ? 1 : -1), z - 0.021],
					[fx - 0.2, y + 0.05 - 0.007 * (i % 2 ? 1 : -1), z + 0.021],
					[1, -0.25, 0],
					4,
				),
				0.0055,
				0.005,
			);
		}
	}
	strip(
		s,
		ring([0.012, top - 0.012, z], [0, 1, 0], 0.16, 18),
		o.cuff ?? 0.022,
		0.006,
		{ closed: true },
	);
	// the sole is one block in two parts, so that it can bend where a foot bends
	s.of(M.leather, o.soleHue ?? 0x100f0f);
	const P = (t: number, r: number): [number, number] => [t, r];
	const out = [
		P(0.082, 0.01),
		P(0.07, 0.031),
		P(0.03, 0.036),
		P(-0.03, 0.032),
		P(-0.1, 0.041),
	];
	const tip = [
		P(-0.1, 0.041),
		P(-0.145, 0.038),
		P(-0.178, 0.024),
		P(-0.188, 0.006),
	];
	const slab = (
		bone: string,
		l: [number, number][],
		lo: number,
		hi: number,
	) => {
		const top_: THREE.Vector3[] = [];
		const bot: THREE.Vector3[] = [];
		const pts = [
			...l.map(([x, r]) => [x, r]),
			...[...l].reverse().map(([x, r]) => [x, -r]),
		];
		for (const [x, r] of pts) {
			top_.push(V(x * L, hi, z + r * w));
			bot.push(V(x * L, lo, z + r * w * 0.96));
		}
		const c0 = V(((l[0][0] + l[l.length - 1][0]) / 2) * L, (lo + hi) / 2, z);
		for (let i = 0; i < pts.length; i++) {
			const j = (i + 1) % pts.length;
			s.face(
				bone,
				[top_[i], top_[j], bot[j], bot[i]],
				0.9,
				top_[i].clone().add(top_[j]).multiplyScalar(0.5).sub(c0).setY(0),
			);
		}
		s.face(bone, bot, 0.5, V(0, -1, 0));
		s.face(bone, top_, 1, V(0, 1, 0));
	};
	slab(`foot${n}`, out, heel, sole + heel);
	slab(`toe${n}`, tip, heel * 0.6, sole + heel);
	s.slab;
	slab(`foot${n}`, [P(0.08, 0.012), P(0.068, 0.031), P(0.022, 0.034)], 0, heel);
	if (!o.lug) {
		slab(`foot${n}`, [P(-0.04, 0.03), P(-0.1, 0.039)], 0, heel);
		slab(
			`toe${n}`,
			[P(-0.1, 0.039), P(-0.145, 0.036), P(-0.176, 0.021)],
			0,
			heel * 0.62,
		);
	} else {
		for (let i = 0; i < 4; i++) {
			slab(
				`${i < 2 ? "foot" : "toe"}${n}`,
				[
					P(-0.055 - i * 0.03, 0.034 - (i === 3 ? 0.012 : 0)),
					P(-0.072 - i * 0.03, 0.034 - (i === 3 ? 0.016 : 0)),
				],
				0,
				heel,
			);
		}
	}
}
export interface Face {
	skin: number;
	/** Of the hair on the face. */
	brow: number;
	eye: number;
	/** Half width of the jaw, 1 is ordinary. */
	jaw?: number;
	chin?: number;
	nose?: number;
	cheek?: number;
	long?: number;
	/** 0 to 1. */
	age?: number;
	/** How far the eyes are narrowed. */
	narrow?: number;
	/** The brows, inner end down. */
	frown?: number;
	lips?: number;
	mouth?: "shut" | "set" | "grin" | "open";
	neck?: number;
	ears?: boolean;
	cell?: number;
	/** 0 cut in planes, 1 round. */
	soft?: number;
	/** Colour of the lips, when they have one. */
	lip?: number;
}
/**
 * A grown face, cut in planes: brow, cheekbone, nose and jaw do the work, and
 * the eyes are narrow. The head joint is at the bottom of the skull.
 */
export function face(s: Sculpt, f: Frame, o: Face) {
	const x = -f.poke;
	const y = f.head + 0.085;
	const J = o.jaw ?? 1;
	const C = o.chin ?? 1;
	const N = o.nose ?? 1;
	const K = o.cheek ?? 1;
	const L = o.long ?? 1;
	const A = o.age ?? 0;
	const at = (a: number, b: number, c: number): P3 => [x + a, y + b * L, c];
	const h = "head";
	const S = o.soft ?? 0;
	s.of(M.skin, o.skin);
	s.egg(h, at(0.014, 0.038, 0), [0.099, 0.098, 0.079], [0, 0, 0], 0.02)
		.egg(
			h,
			at(-0.034, -0.02, 0),
			[0.06 + 0.002 * S, 0.092 * L, 0.061 + 0.004 * S],
			[0, 0, 0],
			0.03,
		)
		.slab(
			h,
			at(-0.072, 0.045, 0),
			[0.014, 0.03, 0.05],
			[0, 0, 0.16],
			0.02,
			0.03,
		);
	s.both((k) => {
		s.rod(
			h,
			at(0.012, -0.045, 0.056 * J * k),
			at(-0.074 + 0.006 * S, -0.096 + 0.008 * S, 0.019 * J * k),
			0.018 - 0.001 * S,
			0.017,
			0.028 + 0.016 * S,
		)
			.egg(
				h,
				at(-0.06, -0.012 - 0.006 * S, 0.044 * k),
				[0.026, (0.014 + 0.009 * S) * K, 0.021],
				[0.2 * k, 0, 0.35],
				0.018 + 0.018 * S,
			)
			.rod(
				h,
				at(-0.088 + 0.006 * S, 0.03, 0.01 * k),
				at(-0.07 + 0.003 * S, 0.036, 0.055 * k),
				0.0095,
				0.009,
				0.012 + 0.012 * S,
			);
		if (A) {
			s.rod(
				h,
				at(-0.08, -0.042, 0.028 * k),
				at(-0.076, -0.066, 0.036 * k),
				0.007,
				0.006,
				0.012,
			).egg(
				h,
				at(-0.08, -0.01, 0.03 * k),
				[0.008, 0.006, 0.014],
				[0, 0, 0],
				0.008,
			);
		}
	});
	if (S > 0.6) {
		s.both((k) =>
			s.egg(
				h,
				at(-0.058, -0.044, 0.034 * k),
				[0.022, 0.026, 0.018],
				[0, 0, 0.3],
				0.022,
			),
		);
	}
	s.egg(
		h,
		at(-0.082 + 0.005 * S, -0.096 - 0.004 * C + 0.008 * S, 0),
		[0.018 * C, 0.018 * C, 0.022 * J],
		[0, 0, 0],
		0.022,
	);
	s.rod(
		h,
		at(-0.09, 0.026, 0),
		at(-0.098 - 0.019 * N, -0.024 + 0.004 * S, 0),
		0.0085 * (0.6 + 0.4 * N),
		0.0115 * N,
		0.012,
	).both((k) =>
		s.egg(
			h,
			at(-0.096 - 0.006 * N, -0.028 + 0.003 * S, 0.0105 * N * k),
			[0.012 * N, 0.0085 * N, 0.0085 * N],
			[0, 0, 0],
			0.007,
		),
	);
	const lip = o.lips ?? 1;
	s.rod(
		h,
		at(-0.094, -0.053, -0.013),
		at(-0.094, -0.053, 0.013),
		0.0062 * lip,
		0.0062 * lip,
		0.008,
	).rod(
		h,
		at(-0.092, -0.068, -0.011),
		at(-0.092, -0.068, 0.011),
		0.0072 * lip,
		0.0072 * lip,
		0.009,
	);
	s.both((k) => {
		s.egg(
			h,
			at(-0.097, 0.008, 0.032 * k),
			[0.02 - 0.004 * S, 0.0135, 0.022],
			[0, 0, 0],
			0.01 + 0.006 * S,
			true,
		);
		if (A) {
			s.egg(
				h,
				at(-0.066, -0.052, 0.062 * k),
				[0.03, 0.03, 0.015],
				[0, 0, 0],
				0.02,
				true,
			);
		}
		if (o.ears !== false) {
			s.egg(
				h,
				at(0.016, -0.002, 0.08 * k),
				[0.021, 0.034, 0.01],
				[0.0, -0.35 * k, 0.12],
				0.006,
			).egg(
				h,
				at(0.01, 0.002, 0.092 * k),
				[0.011, 0.02, 0.008],
				[0, 0, 0.12],
				0.005,
				true,
			);
		}
	});
	const g = o.neck ?? 1;
	s.rod(
		"neck",
		[x + 0.03, f.neck - 0.02, 0],
		[x + 0.02, y - 0.045, 0],
		0.056 * g,
		0.054 * g,
		0.03,
	);
	if (S < 0.4) {
		s.both((k) =>
			s.rod(
				"neck",
				[x - 0.03, f.neck - 0.01, 0.014 * k],
				[x + 0.02, y - 0.03, 0.056 * k],
				0.013 * g,
				0.012 * g,
				0.012,
			),
		);
	}
	if (S < 0.4 && A < 0.4) {
		s.egg(
			"neck",
			[x - 0.03, f.neck + 0.045, 0],
			[0.012, 0.015, 0.011],
			[0, 0, 0],
			0.014,
		);
	}
	s.skin(o.cell ?? 0.0062, along([0, -1, 0.1]), 0, 0.016, 0.03);
	// eyes: a dark lid that does most of it, a sliver of white, no shine
	const nar = (1 - (o.narrow ?? 0.35)) * (1.28 + 0.22 * S);
	const fr = o.frown ?? 0.15;
	s.both((k) => {
		const e = (a: number, b: number, c: number) => at(a, b, (0.0315 + c) * k);
		const tilt: P3 = [0.1 * k * (1 + fr), 0.36 * k, 0];
		s.of(M.skin, 0xb5aa9c).block(
			h,
			e(-0.0835, 0.006, 0),
			[0.01, 0.0125 * nar + 0.003, 0.029],
			tilt,
			0.003,
		);
		{
			const c0 = e(-0.0868, 0.0072, -0.001);
			const c1 = e(-0.0906, 0.0072, -0.0024);
			const R = Math.min(0.0082, 0.0062 * nar + 0.0024);
			s.of(M.skin, o.eye).bar(h, c0, c1, R, R, 12);
			s.of(M.skin, 0x080808).bar(
				h,
				c0,
				[c1[0] - 0.0005, c1[1], c1[2] - 0.0002 * k],
				R * 0.48,
				R * 0.48,
				8,
			);
		}
		s.of(M.hair, 0x0d0b0b)
			.block(
				h,
				e(-0.0885, 0.0135 * nar + 0.0035, 0.001),
				[0.01, 0.0046 + 0.0012 * S, 0.0345 + 0.002 * S],
				[tilt[0] * 1.6, tilt[1], 0.2],
				0.0015,
			)
			.block(
				h,
				e(-0.0865, -0.0035 * nar - 0.0005, 0.003),
				[0.006, 0.0018, 0.022],
				tilt,
				0.0008,
			);
		s.of(M.hair, o.brow);
		const by = 0.029 + 0.0035 * S;
		strip(
			s,
			[0, 0.2, 0.4, 0.6, 0.8, 1].map(
				(t) =>
					[
						at(
							-0.3,
							by - fr * 0.012 * (1 - t) + 0.005 * Math.sin(t * 2.4),
							(0.011 + t * 0.043) * k,
						),
						[1, 0, 0],
					] as const,
			),
			0.0085 - 0.003 * S,
			0.0034 - 0.0012 * S,
		);
	});
	const m = o.mouth ?? "shut";
	const mouth = (
		y0: number,
		w: number,
		curve: number,
		wide: number,
		high: number,
	) =>
		strip(
			s,
			[-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map(
				(t) => [at(-0.3, y0 + curve * t * t, t * w), [1, 0, 0]] as const,
			),
			wide,
			high,
		);
	if (o.lip !== undefined) {
		s.of(M.skin, o.lip);
		mouth(-0.0553, 0.0155, -0.0016, 0.0072, 0.0016);
		mouth(-0.0668, 0.0135, 0.003, 0.009, 0.002);
	}
	s.of(M.skin, 0x2a1210);
	if (m === "shut" || m === "set") {
		mouth(
			-0.0606,
			m === "set" ? 0.0185 : 0.0165,
			m === "set" ? 0.0012 : 0.0022,
			0.003,
			0.0022,
		);
	} else if (m === "grin") {
		s.block(h, at(-0.0985, -0.06, 0), [0.005, 0.01, 0.036], [0, 0, 0], 0.002);
		s.of(M.bone, 0xe8e2d6).block(
			h,
			at(-0.0995, -0.058, 0),
			[0.005, 0.0055, 0.032],
			[0, 0, 0],
			0.001,
		);
	} else {
		s.block(h, at(-0.0985, -0.062, 0), [0.005, 0.017, 0.026], [0, 0, 0], 0.004);
		s.of(M.bone, 0xe8e2d6).block(
			h,
			at(-0.0995, -0.056, 0),
			[0.005, 0.0045, 0.021],
			[0, 0, 0],
			0.001,
		);
	}
	return { x, y, at };
}
/**
 * Hair as clumps: long flat blades thrown out of the skull. `f` gives, for a
 * place on the head, which way and how long, or null.
 */
export function mane(
	s: Sculpt,
	bone: string,
	c: P3,
	r: P3,
	many: number,
	seed: number,
	f: (
		n: THREE.Vector3,
		rnd: () => number,
	) => { d: THREE.Vector3; long: number; wide: number } | null,
) {
	const rnd = rng(seed);
	for (let i = 0; i < many; i++) {
		const u = 1 - (2 * (i + 0.5)) / many;
		const a = i * 2.39996;
		const q = Math.sqrt(1 - u * u);
		const n = V(Math.cos(a) * q, u, Math.sin(a) * q);
		const o = f(n, rnd);
		if (!o) {
			continue;
		}
		s.blade(
			bone,
			V(c[0] + n.x * r[0], c[1] + n.y * r[1], c[2] + n.z * r[2]),
			o.d,
			n,
			o.long,
			o.wide,
			0.34,
			undefined,
			1.15,
		);
	}
	return s;
}
export type { Sculpt };
export { M };
/**
 * Trousers: hips, thighs, shins to the ankle, with creases at the knee and
 * behind it, an outer seam and a stitched knee.
 */
export function trousers(
	s: Sculpt,
	f: Frame,
	hue: number,
	o: {
		hip?: number;
		thigh?: number;
		knee?: number;
		hem?: number;
		end?: number;
		patch?: number;
		mat?: number;
		seam?: number;
		only?: "R" | "L";
		pants?: boolean;
	} = {},
) {
	const mat = o.mat ?? M.wool;
	const T = o.thigh ?? 0.09;
	const K = o.knee ?? 0.058;
	const E = o.hem ?? 0.054;
	const H = o.hip ?? 0.115;
	const end = o.end ?? 0.3;
	s.of(mat, hue);
	s.both((k, n) => {
		const z = f.hipZ * k;
		s.rod(
			"hips",
			[0.005, f.hip + 0.05, 0],
			[0.012, f.hip - 0.04, f.hipZ * 0.6 * k],
			H,
			H * 0.92,
			0.05,
		)
			.rod(
				`thigh${n}`,
				[0.0, f.hip - 0.04, z * 0.95],
				[-0.018, f.knee + 0.01, z + 0.008 * k],
				T,
				K,
				0.03,
			)
			.rod(
				`thigh${n}`,
				[0.03, f.hip - 0.1, z],
				[0.004, f.knee + 0.1, z + 0.006 * k],
				T * 0.8,
				K * 0.85,
				0.04,
			)
			.rod(
				`thigh${n}`,
				[-0.03, f.hip - 0.12, z],
				[-0.022, f.knee + 0.1, z + 0.006 * k],
				T * 0.72,
				K * 0.8,
				0.04,
			);
		if (o.only && n !== o.only) {
			return;
		}
		s.rod(
			`shin${n}`,
			[-0.018, f.knee, z + 0.008 * k],
			[0.012, end, z + 0.01 * k],
			K * 0.98,
			E,
			0.02,
		)
			.egg(
				`shin${n}`,
				[0.028, f.knee - 0.13, z + 0.012 * k],
				[0.034, 0.09, 0.036],
				[0, 0, 0.06],
				0.03,
			)
			.egg(
				`shin${n}`,
				[-0.04, f.knee, z + 0.008 * k],
				[0.026, 0.045, 0.036],
				[0, 0, 0],
				0.025,
			);
	});
	s.skin(
		0.0125,
		down,
		sum(
			crease(f.knee, 0.055, 0.0042, 100),
			crease(f.hip - 0.06, 0.05, 0.0035, 80),
			crease(end + 0.05, 0.05, 0.003, 90),
		),
		0.03,
		0.09,
	);
	s.both((k, n) => {
		if (o.only && n !== o.only) {
			return;
		}
		const z = f.hipZ * k;
		s.of(mat, o.seam ?? hue);
		strip(
			s,
			line(
				[0.004, f.hip, z + 0.3 * k],
				[0.006, end + 0.02, z + 0.3 * k],
				[0, 0, -k],
				16,
			),
			0.01,
			0.0028,
		);
		if (o.patch !== undefined) {
			s.of(mat, o.patch);
			patch(
				s,
				[-0.3, f.knee + 0.005, z + 0.008 * k],
				[1, 0, 0],
				[0, 1, 0],
				0.092,
				0.155,
				0.005,
				0.12,
				6,
			);
			s.of(M.wool, 0x8d8878);
			for (const dz of [-0.039, 0.039]) {
				strip(
					s,
					line(
						[-0.3, f.knee + 0.07, z + dz + 0.008 * k],
						[-0.3, f.knee - 0.062, z + dz + 0.008 * k],
						[1, 0, 0],
						8,
					),
					0.0032,
					0.0072,
					{ dash: 0.01 },
				);
			}
		}
	});
}
/**
 * Both sleeves, from the shoulder to the wrist, with the slack that gathers
 * inside the elbow.
 */
export function sleeves(
	s: Sculpt,
	f: Frame,
	hue: number,
	mat: number,
	o: {
		up?: number;
		mid?: number;
		end?: number;
		stop?: number;
		round?: number;
	} = {},
) {
	const U = o.up ?? 0.068;
	const D = o.mid ?? 0.054;
	const E = o.end ?? 0.043;
	const st = o.stop ?? f.wrist + 0.03;
	s.of(mat, hue);
	s.both((k, n) => {
		const z = f.shoulderZ * k;
		s.egg(
			`arm${n}`,
			[0, f.shoulder - 0.005, z + 0.012 * k],
			[U * 1.05 * (o.round ?? 1), U * 1.15 * (o.round ?? 1), U * 1.0],
			[0.3 * k, 0, 0],
			0.04,
		)
			.rod(
				`arm${n}`,
				[0, f.shoulder - 0.02, z + 0.01 * k],
				[0.012, f.elbow + 0.01, f.elbowZ * k],
				U * 0.94,
				D,
				0.03,
			)
			.rod(
				`fore${n}`,
				[0.014, f.elbow, f.elbowZ * k],
				[-0.018, st, f.wristZ * k],
				D * 1.0,
				E,
				0.018,
			)
			.egg(
				`fore${n}`,
				[0.0, f.elbow - 0.055, f.elbowZ * k],
				[D * 1.02, 0.065, D * 0.95],
				[0, 0, 0],
				0.03,
			);
	});
}
export const sleeveFolds = (f: Frame, deep = 0.0045) => {
	const e = crease(f.elbow, 0.062, deep, 92);
	const w = crease(f.wrist + 0.07, 0.05, deep * 0.7, 105);
	const a = crease(f.shoulder - 0.09, 0.04, deep * 0.7, 80);
	return (x: number, y: number, z: number) =>
		Math.abs(z) > f.shoulderZ - 0.02 ? e(x, y, z) + w(x, y, z) + a(x, y, z) : 0;
};
/** The way from a ring round a forearm: cuffs, tapes, straps. */
export const round = (
	f: Frame,
	k: 1 | -1,
	t: number,
	r = 0.14,
	n = 16,
): Ray[] => {
	const y = f.elbow + (f.wrist - f.elbow) * t;
	const z = (f.elbowZ + (f.wristZ - f.elbowZ) * t) * k;
	const x = 0.014 - 0.032 * t;
	return ring([x, y, z], [0, 1, 0], r, n);
};

/**
 * Hair that lies on the skull, with a hairline that is where a hairline is.
 * `low` brings it down the forehead.
 */
export function scalp(
	s: Sculpt,
	f: Frame,
	hue: number,
	o: {
		bone?: string;
		thick?: number;
		low?: number;
		nape?: number;
		comb?: number;
		cell?: number;
		flow?: P3;
	} = {},
) {
	const x = -f.poke;
	const y = f.head + 0.085;
	const t = o.thick ?? 0.009;
	const b = o.bone ?? "head";
	const low = o.low ?? 0;
	s.of(M.hair, hue)
		.egg(
			b,
			[x + 0.014, y + 0.04, 0],
			[0.099 + t, 0.098 + t, 0.079 + t],
			[0, 0, 0],
			0.02,
		)
		.egg(
			b,
			[x + 0.045, y + 0.0, 0],
			[0.064 + t, 0.07 + t, 0.062 + t],
			[0, 0, 0],
			0.03,
		);
	s.slab(
		b,
		[x - 0.158 - low * 0.6, y - 0.03 - low, 0],
		[0.12, 0.22, 0.2],
		[0, 0, 0.51],
		0.02,
		0.01,
		true,
	)
		.slab(
			b,
			[x, y - 0.15 - (o.nape ?? 0.03), 0],
			[0.2, 0.105, 0.2],
			[0, 0, 0.12],
			0.02,
			0.012,
			true,
		)
		.egg(
			b,
			[x + 0.014, y - 0.006, 0.098],
			[0.026, 0.036, 0.022],
			[0, 0, 0],
			0.008,
			true,
		)
		.egg(
			b,
			[x + 0.014, y - 0.006, -0.098],
			[0.026, 0.036, 0.022],
			[0, 0, 0],
			0.008,
			true,
		);
	const comb = o.comb ?? 0.0018;
	s.skin(
		o.cell ?? 0.0068,
		along(o.flow ?? [1, 0.25, 0]),
		(_x, Y, z) => comb * Math.sin(Math.atan2(Y - y - 0.03, z) * 34),
		0.03,
		0.05,
	);
}
/**
 * From the neck down to the points of the shoulders, so that arms hang from
 * something.
 */
export function yoke(s: Sculpt, f: Frame, r: number, rise = 0) {
	s.both((k) => {
		s.rod(
			"chest",
			[0.018, f.neck - 0.01 + rise, 0.028 * k],
			[0.01, f.shoulder + 0.012, (f.shoulderZ - 0.028) * k],
			r * 0.8,
			r,
			0.05,
		);
	});
	return s;
}

/**
 * Tight curls: a great many small round locks, so that the edge is soft and
 * still broken.
 */
export function curls(
	s: Sculpt,
	bone: string,
	c: P3,
	r: P3,
	many: number,
	seed: number,
	hue: number,
	lock: number,
	cut?: (n: THREE.Vector3) => boolean,
) {
	const rnd = rng(seed);
	s.of(M.hair, hue).egg(
		bone,
		c,
		[r[0] * 0.95, r[1] * 0.95, r[2] * 0.95],
		[0, 0, 0],
		0.01,
	);
	for (let i = 0; i < many; i++) {
		const u = 1 - (2 * (i + 0.5)) / many;
		const a = i * 2.39996;
		const q = Math.sqrt(1 - u * u);
		const n = V(Math.cos(a) * q, u, Math.sin(a) * q);
		if (cut?.(n)) {
			continue;
		}
		const k = 0.94 + rnd() * 0.13;
		const l = lock * (0.7 + rnd() * 0.6);
		s.egg(
			bone,
			[c[0] + n.x * r[0] * k, c[1] + n.y * r[1] * k, c[2] + n.z * r[2] * k],
			[l, l * (0.8 + rnd() * 0.4), l],
			[rnd() * 3, rnd() * 3, rnd() * 3],
			0.006,
		);
	}
	s.skin(
		0.0085,
		(p) =>
			V(
				Math.sin(p.y * 190),
				Math.cos(p.x * 210),
				Math.sin(p.z * 200),
			).normalize(),
		(x, y, z) => 0.0022 * Math.sin(x * 210 + z * 60) * Math.sin(y * 230),
		0.03,
		0.05,
	);
}
