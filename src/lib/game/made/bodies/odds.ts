// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Small things that boar, spider, shark, yeti and hornet are made of: cheap
 * cords, stakes, coats of hair, and legs that stay where they were put.
 */
import * as THREE from "three";
import { type Hold, hex, hold, mix, V } from "./lay";
import { K, M, type P3, type Puppet, type Sculpt } from "./sculpt";
export type By = [number, number][];
/**
 * A thin cord through these points: `n` lengths of it, `seg` flat sides. `h`
 * may change along it.
 */
export function cord(
	s: Sculpt,
	h: Hold | ((t: number) => By),
	line: THREE.Vector3[],
	r: number | ((t: number) => number),
	n = 8,
	seg = 3,
) {
	const c = new THREE.CatmullRomCurve3(line);
	const pts = Array.from({ length: n + 1 }, (_, i) => c.getPoint(i / n));
	const w = typeof h === "function" ? h : hold(s, h);
	return s.tube(
		typeof w === "function" ? w : () => w,
		pts,
		pts.map((_, i) => (typeof r === "function" ? r(i / n) : r)),
		seg,
		true,
	);
}
/** A straight cord that sags, hung from one joint to another. */
export function slung(
	s: Sculpt,
	a: THREE.Vector3,
	ha: string,
	b: THREE.Vector3,
	hb: string,
	sag: number,
	r: number,
	n = 5,
) {
	const A = s.bone(ha);
	const B = s.bone(hb);
	const m = a.clone().lerp(b, 0.5);
	m.y -= sag;
	return cord(
		s,
		(t) =>
			t <= 0
				? [[A, 1]]
				: t >= 1
					? [[B, 1]]
					: [
							[A, 1 - t],
							[B, t],
						],
		[a, m, b],
		r,
		n,
	);
}
/** A post somebody sharpened with an axe. */
export function stake(
	s: Sculpt,
	bone: string,
	a: THREE.Vector3,
	d: THREE.Vector3,
	long: number,
	r: number,
	hue: THREE.Color,
	seg = 5,
) {
	const u = d.clone().normalize();
	const p = (t: number): P3 => {
		const q = a.clone().addScaledVector(u, long * t);
		return [q.x, q.y, q.z];
	};
	const cut = Math.min(0.3, (r * 3.4) / long);
	return s
		.hued(hue)
		.bar(bone, p(0), p(1 - cut), r * 0.94, r, seg)
		.hued(hue.clone().multiplyScalar(1.35))
		.bar(bone, p(1 - cut), p(1), r, 0.0015, seg);
}
/**
 * Hair wherever `long` is above nothing, one blade to each `gap` of its own
 * length. `lie` is the way it lies there.
 */
export function coat(
	s: Sculpt,
	rnd: () => number,
	o: {
		long: (p: THREE.Vector3, n: THREE.Vector3) => number;
		lie: (p: THREE.Vector3, n: THREE.Vector3) => THREE.Vector3;
		hue: (p: THREE.Vector3, c: THREE.Color) => THREE.Color;
		gap?: number;
		wide?: number;
		lift?: number;
		mat?: number;
	},
) {
	const l = [...s.spots()];
	for (let i = l.length - 1; i > 0; i--) {
		const j = Math.floor(rnd() * (i + 1));
		[l[i], l[j]] = [l[j], l[i]];
	}
	const full = new Set<string>();
	let n = 0;
	for (const q of l) {
		const a = o.long(q.p, q.n);
		if (a <= 0) {
			continue;
		}
		const g = a * (o.gap ?? 0.42);
		const key = `${Math.round(q.p.x / g)},${Math.round(q.p.y / g)},${Math.round(q.p.z / g)}`;
		if (full.has(key)) {
			continue;
		}
		full.add(key);
		const d = o
			.lie(q.p, q.n)
			.normalize()
			.addScaledVector(q.n, (o.lift ?? 0.3) * (0.7 + 0.7 * rnd()));
		d.x += (rnd() - 0.5) * 0.22;
		d.y += (rnd() - 0.5) * 0.22;
		d.z += (rnd() - 0.5) * 0.25;
		const b = a * (0.7 + 0.7 * rnd());
		s.of(o.mat ?? M.fur, 0)
			.as(K.hair, rnd())
			.hued(o.hue(q.p, q.c).multiplyScalar(0.6 + 0.9 * rnd()))
			.blade(
				"root",
				q.p.clone().addScaledVector(q.n, -0.03 * a),
				d,
				q.n,
				b,
				b * (o.wide ?? 0.26) * (0.8 + 0.5 * rnd()),
				0.24,
				q.w,
			);
		n++;
	}
	s.as(K.body);
	return n;
}
/**
 * Something flat with a front, a back and no thickness worth the name: a pane,
 * a scale, a leaf.
 */
export function pane(
	s: Sculpt,
	bone: string,
	pts: THREE.Vector3[],
	out: THREE.Vector3,
	open = 1,
) {
	s.face(bone, pts, open, out);
	return s.face(
		bone,
		pts.map((p) => p.clone().addScaledVector(out, -0.004)),
		open,
		out.clone().negate(),
	);
}
/** A block with flat faces and no chamfer: twelve triangles. */
export const box = (
	s: Sculpt,
	bone: string,
	c: P3,
	size: P3,
	rot: P3 = [0, 0, 0],
	taper: [number, number] = [1, 1],
) => s.block(bone, c, size, rot, 0.0005, taper);
/**
 * A splinter of anything hard: `sides` flat faces that lean in and end in a
 * cut, not a point.
 */
export function shard(
	s: Sculpt,
	h: Hold,
	root: THREE.Vector3,
	dir: THREE.Vector3,
	long: number,
	r: number,
	rnd: () => number,
	o: {
		sides?: number;
		top?: number;
		flat?: number;
		at?: number;
		hue?: number;
	} = {},
) {
	const w = hold(s, h);
	const name = typeof h === "string" ? h : h[0][0];
	void w;
	const d = dir.clone().normalize();
	const a = V(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0)
		.cross(d)
		.normalize();
	const b = V().crossVectors(d, a);
	const N = o.sides ?? 5;
	const turn = rnd() * 6;
	const ring = (t: number, k: number, tilt = 0) =>
		Array.from({ length: N }, (_, i) => {
			const u =
				turn + ((i + 0.35 * Math.sin(i * 5.1 + turn)) / N) * Math.PI * 2;
			const c = Math.cos(u);
			const e = Math.sin(u) * (o.flat ?? 0.8);
			return root
				.clone()
				.addScaledVector(d, long * (t + tilt * c))
				.addScaledVector(a, c * r * k)
				.addScaledVector(b, e * r * k);
		});
	const q = o.at ?? 0.62;
	const A = ring(0, 1);
	const B = ring(q, 0.86, 0.05);
	const C = ring(1, o.top ?? 0.12, 0.1 * (o.top ?? 0.12) * 4);
	for (const [X, Y] of [
		[A, B],
		[B, C],
	] as const) {
		for (let i = 0; i < N; i++) {
			const j = (i + 1) % N;
			const m = V().addVectors(X[i], Y[j]).multiplyScalar(0.5);
			const t = m.clone().sub(root).dot(d);
			s.face(
				name,
				[X[i], X[j], Y[j], Y[i]],
				X === A ? 0.85 : 1,
				m.sub(root).addScaledVector(d, -t),
			);
		}
	}
	s.face(name, C, 1, d);
	return s;
}

/**
 * A mountain: rings of broken faces, one above the other, narrowing to a point.
 * `line` is `[height, radius]` from the bottom up.
 */
export function berg(
	s: Sculpt,
	bone: string,
	at: THREE.Vector3,
	line: [number, number][],
	rnd: () => number,
	o: { sides?: number; rough?: number; lean?: P3; flat?: number } = {},
) {
	const N = o.sides ?? 8;
	const k = o.rough ?? 0.2;
	const L = o.lean ?? [0, 0, 0];
	const H = line[line.length - 1][0];
	const rings = line.map(([y, r], i) =>
		Array.from({ length: N }, (_, j) => {
			const a = ((j + 0.5 * (i % 2) + 0.35 * (rnd() - 0.5)) / N) * Math.PI * 2;
			const q = r * (1 + k * (rnd() - 0.5) * 2);
			const h =
				i === 0 || i === line.length - 1
					? y
					: y + 0.1 * H * k * 4 * (rnd() - 0.5);
			return at
				.clone()
				.add(
					V(
						Math.cos(a) * q + L[0] * y,
						h,
						Math.sin(a) * q * (o.flat ?? 1) + L[2] * y,
					),
				);
		}),
	);
	for (let i = 0; i + 1 < rings.length; i++) {
		const A = rings[i];
		const B = rings[i + 1];
		const mid = at
			.clone()
			.add(V(L[0] * line[i][0], line[i][0], L[2] * line[i][0]));
		for (let j = 0; j < N; j++) {
			const q = (j + 1) % N;
			const f = (p: THREE.Vector3[]) => {
				const m = p
					.reduce((a, x) => a.add(x), V())
					.multiplyScalar(1 / 3)
					.sub(mid);
				s.face(bone, p, 1, m.setY(Math.max(0.05, m.y * 0.3)));
			};
			if (i % 2) {
				f([A[j], A[q], B[q]]);
				f([A[j], B[q], B[j]]);
			} else {
				f([A[j], A[q], B[j]]);
				f([A[q], B[q], B[j]]);
			}
		}
	}
	return s;
}

const Q = new THREE.Quaternion();
const E = new THREE.Euler();
/** Turned as `root` is, whatever it hangs on. */
export function level(b: THREE.Object3D, root: THREE.Object3D) {
	Q.identity();
	for (let o: THREE.Object3D | null = b.parent; o && o !== root; o = o.parent) {
		Q.premultiply(o.quaternion);
	}
	b.quaternion.copy(Q.invert());
	return b;
}
const T = V();
const P = V();
/**
 * A foot is put down at `to`, told in the root's own measure, with the joint in
 * between pushed towards `pole`; then turned by x, y, z.
 */
export function plant(
	p: Puppet,
	names: readonly [string, string, string],
	to: P3 | THREE.Vector3,
	pole: P3,
	turn: P3 = [0, 0, 0],
	give = 1.15,
) {
	const root = p.b("root");
	root.updateMatrix();
	if (to instanceof THREE.Vector3) {
		T.copy(to);
	} else {
		T.set(...to);
	}
	T.applyMatrix4(root.matrix);
	p.reach(
		names[0],
		names[1],
		names[2],
		T,
		P.set(...pole).applyQuaternion(root.quaternion),
		give,
	);
	level(p.b(names[2]), root).quaternion.multiply(
		Q.setFromEuler(E.set(...turn, "YZX")),
	);
}
/**
 * The middle of several weighted places: `[weight, place]`. What is left over
 * goes to the first.
 */
export function among(
	table: Record<string, readonly number[]>,
	w: Record<string, number>,
	rest: string,
): number[] {
	let sum = 0;
	for (const k in w) {
		sum += w[k];
	}
	const out = table[rest].map((v) => v * Math.max(0, 1 - sum));
	const d = Math.max(1, sum);
	for (const k in w) {
		const v = w[k] / d;
		if (v) {
			table[k].forEach((x, i) => {
				out[i] += x * v;
			});
		}
	}
	return out;
}
export { hex, mix, V };
