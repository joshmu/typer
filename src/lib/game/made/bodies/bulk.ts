// Written by scripts/game/port. The next run writes over any change made here.
/**
 * For the giants: surfaces laid as a net of points instead of being grown and
 * pulled over with a skin. A whale's side is a sheet bent round; asked for as
 * one it costs a tenth of the faces and of the time.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { Giant } from "./giant";
import { hex, V } from "./lay";
import { clamp, type P3, type Sculpt } from "./sculpt";
export type Held = [string, number][];
/**
 * Joints one after another, evenly along 0 to 1: who holds a point at `t`, and
 * how much.
 */
export const along = (names: readonly string[], t: number, soft = 1): Held => {
	const x = clamp(t) * (names.length - 1);
	const i = Math.min(names.length - 2, Math.floor(x));
	const f = clamp((x - i - 0.5) / soft + 0.5);
	return f <= 0.001
		? [[names[i], 1]]
		: f >= 0.999
			? [[names[i + 1], 1]]
			: [
					[names[i], 1 - f],
					[names[i + 1], f],
				];
};
interface Net {
	mat?: number;
	hue:
		| number
		| ((
				u: number,
				v: number,
				p: THREE.Vector3,
				n: THREE.Vector3,
		  ) => THREE.Color);
	hold: string | ((u: number, v: number, p: THREE.Vector3) => Held);
	/** The last column is the first again. */
	round?: boolean;
	open?: number | ((u: number, v: number, p: THREE.Vector3) => number);
	/** Which way hair, grain and scratches run: along `u` unless it says `v`. */
	grain?: "u" | "v";
	/** Or always the same way. */
	flow?: THREE.Vector3;
	/** What the paint is told besides, `grow` y and z. */
	grow?: (u: number, v: number) => [number, number];
	/** Leave this face out. */
	skip?: (u: number, v: number) => boolean;
	/** Turned the other way: an inside. */
	inside?: boolean;
}
/**
 * `at(u, v)`, both 0 to 1, as `nu` by `nv` faces. A round one faces away from
 * the middle of each ring.
 */
export function net(
	s: Sculpt,
	nu: number,
	nv: number,
	at: (u: number, v: number) => THREE.Vector3,
	o: Net,
) {
	const P: THREE.Vector3[][] = [];
	for (let i = 0; i <= nu; i++) {
		P.push(Array.from({ length: nv + 1 }, (_, j) => at(i / nu, j / nv)));
	}
	const mid = P.map((r) =>
		r.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / r.length),
	);
	const id: number[][] = [];
	const a = V();
	const b = V();
	for (let i = 0; i <= nu; i++) {
		const row: number[] = [];
		for (let j = 0; j <= nv; j++) {
			const l = o.round ? P[i][(j - 1 + nv) % nv] : P[i][Math.max(0, j - 1)];
			const r = o.round ? P[i][(j + 1) % nv] : P[i][Math.min(nv, j + 1)];
			a.subVectors(P[Math.min(nu, i + 1)][j], P[Math.max(0, i - 1)][j]);
			b.subVectors(r, l);
			const n = V().crossVectors(a, b);
			if (n.lengthSq() < 1e-12) {
				n.subVectors(P[i][j], mid[Math.min(nu - 1, Math.max(1, i))]);
			}
			n.normalize();
			if (o.round && n.dot(b.subVectors(P[i][j], mid[i])) < -1e-7) {
				n.negate();
			}
			if (o.inside) {
				n.negate();
			}
			const u = i / nu;
			const v = j / nv;
			const p = P[i][j];
			const c = typeof o.hue === "number" ? hex(o.hue) : o.hue(u, v, p, n);
			const w =
				typeof o.hold === "string" ? ([[o.hold, 1]] as Held) : o.hold(u, v, p);
			const g = o.grow?.(u, v) ?? [0, 0];
			const f = o.flow
				? o.flow.clone()
				: o.grain === "v"
					? V().subVectors(r, l).normalize()
					: a.clone().normalize();
			row.push(
				s.point(
					p,
					n,
					c,
					o.mat ?? 0,
					typeof o.open === "function" ? o.open(u, v, p) : (o.open ?? 1),
					f,
					w.map(([k, x]) => [s.bone(k), x] as [number, number]),
					g[0],
					g[1],
				),
			);
		}
		id.push(row);
	}
	for (let i = 0; i < nu; i++) {
		for (let j = 0; j < nv; j++) {
			if (o.skip?.((i + 0.5) / nu, (j + 0.5) / nv)) {
				continue;
			}
			const q = [id[i][j], id[i + 1][j], id[i + 1][j + 1], id[i][j + 1]];
			if (P[i][j].distanceToSquared(P[i][j + 1]) > 1e-9) {
				s.tri(q[0], q[2], q[3]);
			}
			if (P[i + 1][j].distanceToSquared(P[i + 1][j + 1]) > 1e-9) {
				s.tri(q[0], q[1], q[2]);
			}
		}
	}
	return s;
}
/** Straight lines between [t, value]. */
export const line =
	(l: readonly (readonly [number, number])[]) => (t: number) => {
		if (t <= l[0][0]) {
			return l[0][1];
		}
		for (let i = 1; i < l.length; i++) {
			if (t <= l[i][0]) {
				const [a, x] = l[i - 1];
				const [b, y] = l[i];
				return x + ((y - x) * (t - a)) / (b - a || 1);
			}
		}
		return l[l.length - 1][1];
	};
/** The same, without corners. */
export const curve = (l: readonly (readonly [number, number])[]) => {
	const n = l.length;
	const m = l.map((_, i) => {
		const a = l[Math.max(0, i - 1)];
		const b = l[Math.min(n - 1, i + 1)];
		return (b[1] - a[1]) / (b[0] - a[0] || 1);
	});
	return (t: number) => {
		if (t <= l[0][0]) {
			return l[0][1];
		}
		for (let i = 1; i < n; i++) {
			if (t <= l[i][0]) {
				const h = l[i][0] - l[i - 1][0];
				const x = (t - l[i - 1][0]) / h;
				const x2 = x * x;
				const x3 = x2 * x;
				return (
					(2 * x3 - 3 * x2 + 1) * l[i - 1][1] +
					(x3 - 2 * x2 + x) * h * m[i - 1] +
					(3 * x2 - 2 * x3) * l[i][1] +
					(x3 - x2) * h * m[i]
				);
			}
		}
		return l[n - 1][1];
	};
};
/**
 * One thin cord: three sided, held as it is told, so that it hangs between two
 * things that move.
 */
export function cord(
	s: Sculpt,
	pts: THREE.Vector3[],
	r: number,
	hold: string | ((t: number) => Held),
	seg = 4,
) {
	const w =
		typeof hold === "string"
			? ([[s.bone(hold), 1]] as [number, number][])
			: null;
	return s.tube(
		(t) =>
			w ??
			(hold as (t: number) => Held)(t).map(
				([n, k]) => [s.bone(n), k] as [number, number],
			),
		pts,
		pts.map(() => r),
		seg,
	);
}
/** From a to b, hanging down by `sag` in the middle. */
export const slack = (a: THREE.Vector3, b: THREE.Vector3, sag: number, n = 8) =>
	Array.from({ length: n + 1 }, (_, i) => {
		const t = i / n;
		return a
			.clone()
			.lerp(b, t)
			.add(V(0, -sag * 4 * t * (1 - t), 0));
	});
/**
 * A flat bar between two places, with square sides. Cheaper than a block: four
 * sides and no edges taken off.
 */
export function beam(
	s: Sculpt,
	bone: string,
	a: THREE.Vector3 | P3,
	b: THREE.Vector3 | P3,
	w: number,
	h = w,
	w1 = w,
	h1 = h,
	up = V(0, 1, 0),
) {
	const A = a instanceof THREE.Vector3 ? a : V(...a);
	const B = b instanceof THREE.Vector3 ? b : V(...b);
	const d = V().subVectors(B, A).normalize();
	const x = V()
		.crossVectors(d, Math.abs(d.dot(up)) > 0.98 ? V(1, 0, 0) : up)
		.normalize();
	const y = V().crossVectors(x, d);
	const c = (o: THREE.Vector3, p: number, q: number) =>
		[
			[1, 1],
			[-1, 1],
			[-1, -1],
			[1, -1],
		].map(([i, j]) =>
			o
				.clone()
				.addScaledVector(x, i * p * 0.5)
				.addScaledVector(y, j * q * 0.5),
		);
	const P = c(A, w, h);
	const Q = c(B, w1, h1);
	for (let i = 0; i < 4; i++) {
		const j = (i + 1) % 4;
		s.face(
			bone,
			[P[i], P[j], Q[j], Q[i]],
			1,
			V().addVectors(P[i], P[j]).multiplyScalar(0.5).sub(A),
		);
	}
	s.face(bone, P, 1, d.clone().negate());
	s.face(bone, Q, 1, d);
	return s;
}
/** A soft step, both ways of a line. */
export const near = (x: number, at: number, wide: number) =>
	Math.exp(-(((x - at) / wide) ** 2));
/**
 * Somebody vast who is not as heavy on the ground as his size says: he swims in
 * the air, or stands on legs that ought to be seen. `press` is how much of the
 * hole there is.
 */
export abstract class Aloft extends Giant {
	protected get press() {
		return Math.min(1, this.wear.w.iron);
	}
	update(dt: number) {
		super.update(dt);
		this.sink.deep *= this.press;
	}
	lane(how: string, s: State) {
		const l = super.lane(how, s);
		if (l) {
			l.deep *= this.press;
		}
		return l;
	}
}
/**
 * The end of a `model()`: folded down to `want` triangles, and once more for
 * from afar, where `sculpt.ts` knows how to (the lean one does; the older one
 * builds everything). `gel` is where in the list of triangles the glass begins.
 */
export function done(s: Sculpt, want: number, gel?: number) {
	const q = s as unknown as {
		build(n: number, far?: number): THREE.BufferGeometry;
		mapped?(i: number): number;
	};
	const g = gel === undefined ? q.build(want) : q.build(want, 0);
	if (gel !== undefined) {
		g.userData.gel = q.mapped ? q.mapped(gel) : gel;
	}
	return g;
}
