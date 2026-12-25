// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Convex solids: what everything that falls is made of. A hull knows its
 * corners, faces, volume and how hard it is to turn, all worked out from its
 * shape, so nothing has a made-up weight. Boxes, prisms, and any hull cut by a
 * plane, which is how slabs crack and ice breaks along its lines.
 */

export interface Hull {
	/** Corners, xyz, about its own middle of mass. */
	readonly v: Float64Array;
	/** Each face: its corners in order, seen from outside. */
	readonly faces: number[][];
	/** Outward normal of each face, xyz, and how far out it is. */
	readonly n: Float64Array;
	readonly d: Float64Array;
	/** Edges: two corners and which direction it is. */
	readonly edges: number[];
	/** The different directions edges run in, xyz. */
	readonly dirs: Float64Array;
	readonly volume: number;
	/** Turning mass per unit of density: xx yy zz xy xz yz. */
	readonly inertia: Float64Array;
	/** The farthest corner. */
	readonly radius: number;
	/** The thinnest it is, and which face that is across. */
	readonly thin: number;
	readonly flat: number;
	/** Where the middle of mass was in the space it was made in. */
	readonly com: [number, number, number];
}
type P = [number, number, number];
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: P, b: P): P => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0],
];
const unit = (a: P): P => {
	const l = Math.hypot(...a) || 1;
	return [a[0] / l, a[1] / l, a[2] / l];
};

/** Close a set of outward faces (corner loops) into a hull. */
export function hull(points: P[], faces: number[][]): Hull {
	// volume, middle and turning mass, from tetrahedra to the origin
	let vol = 0;
	const c: P = [0, 0, 0];
	let xx = 0;
	let yy = 0;
	let zz = 0;
	let xy = 0;
	let xz = 0;
	let yz = 0;
	const o = points[0];
	for (const f of faces) {
		for (let i = 1; i + 1 < f.length; i++) {
			const a = sub(points[f[0]], o);
			const b = sub(points[f[i]], o);
			const q = sub(points[f[i + 1]], o);
			const six = dot(a, cross(b, q));
			vol += six / 6;
			const s: P = [a[0] + b[0] + q[0], a[1] + b[1] + q[1], a[2] + b[2] + q[2]];
			for (let k = 0; k < 3; k++) {
				c[k] += (six / 24) * s[k];
			}
			const m = (i0: number, i1: number) =>
				(six / 120) *
				(a[i0] * a[i1] + b[i0] * b[i1] + q[i0] * q[i1] + s[i0] * s[i1]);
			xx += m(0, 0);
			yy += m(1, 1);
			zz += m(2, 2);
			xy += m(0, 1);
			xz += m(0, 2);
			yz += m(1, 2);
		}
	}
	for (let k = 0; k < 3; k++) {
		c[k] /= vol;
	}
	const [cx, cy, cz] = c;
	xx -= vol * cx * cx;
	yy -= vol * cy * cy;
	zz -= vol * cz * cz;
	xy -= vol * cx * cy;
	xz -= vol * cx * cz;
	yz -= vol * cy * cz;
	const com: P = [o[0] + cx, o[1] + cy, o[2] + cz];
	const v = new Float64Array(points.length * 3);
	points.forEach((p, i) => v.set(sub(p, com), i * 3));
	const at = (i: number): P => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]];
	const n = new Float64Array(faces.length * 3);
	const d = new Float64Array(faces.length);
	let thin = 1e9;
	let flat = 0;
	faces.forEach((f, i) => {
		const q: P = [0, 0, 0];
		for (let k = 0; k < f.length; k++) {
			const x = cross(at(f[k]), at(f[(k + 1) % f.length]));
			q[0] += x[0];
			q[1] += x[1];
			q[2] += x[2];
		}
		const u = unit(q);
		n.set(u, i * 3);
		d[i] = dot(u, at(f[0]));
		let lo = 1e9;
		for (let k = 0; k < points.length; k++) {
			lo = Math.min(lo, dot(u, at(k)));
		}
		if (d[i] - lo < thin) {
			thin = d[i] - lo;
			flat = i;
		}
	});
	const edges: number[] = [];
	const dirs: P[] = [];
	for (const f of faces) {
		for (let k = 0; k < f.length; k++) {
			const a = f[k];
			const b = f[(k + 1) % f.length];
			if (a > b) {
				continue;
			}
			const e = unit(sub(at(b), at(a)));
			let j = dirs.findIndex((x) => Math.abs(dot(x, e)) > 0.9995);
			if (j < 0) {
				j = dirs.length;
				dirs.push(e);
			}
			edges.push(a, b, j);
		}
	}
	let radius = 0;
	for (let i = 0; i < points.length; i++) {
		radius = Math.max(radius, Math.hypot(...at(i)));
	}
	return {
		v,
		faces,
		n,
		d,
		edges,
		dirs: new Float64Array(dirs.flat()),
		volume: vol,
		inertia: new Float64Array([yy + zz, xx + zz, xx + yy, -xy, -xz, -yz]),
		radius,
		thin,
		flat,
		com,
	};
}
/** A shape pulled along x: `loop` is its outline in y and z. */
export function prism(loop: [number, number][], x0: number, x1: number): Hull {
	let area = 0;
	loop.forEach(([y, z], i) => {
		const [y1, z1] = loop[(i + 1) % loop.length];
		area += y * z1 - y1 * z;
	});
	const l = area > 0 ? loop : [...loop].reverse();
	const n = l.length;
	const pts: P[] = [
		...l.map(([y, z]): P => [x1, y, z]),
		...l.map(([y, z]): P => [x0, y, z]),
	];
	return hull(pts, [
		Array.from({ length: n }, (_, i) => i),
		Array.from({ length: n }, (_, i) => n + (n - 1 - i)),
		...Array.from({ length: n }, (_, i) => [
			i,
			n + i,
			n + ((i + 1) % n),
			(i + 1) % n,
		]),
	]);
}
export const box = (w: number, h: number, d: number) =>
	prism(
		[
			[-h / 2, -d / 2],
			[h / 2, -d / 2],
			[h / 2, d / 2],
			[-h / 2, d / 2],
		],
		-w / 2,
		w / 2,
	);
/**
 * What is left of a hull on the inside of a plane: n.x < k, in its own space.
 * Null if nothing is. The new corners are in the space it was made in, less
 * `com`.
 */
export function cut(h: Hull, n: P, k: number): Hull | null {
	const pts: P[] = [];
	const seen = new Map<string, number>();
	const put = (p: P) => {
		const key = p.map((x) => Math.round(x * 1e4)).join();
		let i = seen.get(key);
		if (i === undefined) {
			i = pts.length;
			pts.push(p);
			seen.set(key, i);
		}
		return i;
	};
	const at = (i: number): P => [h.v[i * 3], h.v[i * 3 + 1], h.v[i * 3 + 2]];
	const side = (p: P) => dot(n, p) - k;
	const faces: number[][] = [];
	const rim: P[] = [];
	for (const f of h.faces) {
		const out: number[] = [];
		for (let i = 0; i < f.length; i++) {
			const a = at(f[i]);
			const b = at(f[(i + 1) % f.length]);
			const sa = side(a);
			const sb = side(b);
			if (sa <= 1e-9) {
				out.push(put(a));
			}
			if ((sa < -1e-9 && sb > 1e-9) || (sa > 1e-9 && sb < -1e-9)) {
				const t = sa / (sa - sb);
				const p: P = [
					a[0] + (b[0] - a[0]) * t,
					a[1] + (b[1] - a[1]) * t,
					a[2] + (b[2] - a[2]) * t,
				];
				out.push(put(p));
				rim.push(p);
			} else if (Math.abs(sa) <= 1e-9) {
				rim.push(a);
			}
		}
		const clean = out.filter((x, i) => x !== out[(i + 1) % out.length]);
		if (clean.length > 2) {
			faces.push(clean);
		}
	}
	if (faces.length < 3) {
		return null;
	}
	if (rim.length > 2) {
		const m: P = [0, 0, 0];
		for (const p of rim) {
			for (let i = 0; i < 3; i++) {
				m[i] += p[i] / rim.length;
			}
		}
		const u = unit(cross(n, Math.abs(n[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0]));
		const w = cross(n, u);
		const loop = [...new Set(rim.map(put))].sort((a, b) => {
			const pa = sub(pts[a], m);
			const pb = sub(pts[b], m);
			return (
				Math.atan2(dot(pa, w), dot(pa, u)) - Math.atan2(dot(pb, w), dot(pb, u))
			);
		});
		if (loop.length > 2) {
			faces.push(loop);
		}
	}
	const out = hull(pts, faces);
	return out.volume > 1e-6 ? out : null;
}
/**
 * Break a hull into cells, one for each seed: every part goes to the seed it is
 * nearest. Cracks run half way between seeds.
 */
export function shatter(h: Hull, seeds: P[]): Hull[] {
	const out: Hull[] = [];
	for (let i = 0; i < seeds.length; i++) {
		let c: Hull | null = h;
		const at: P = [0, 0, 0];
		for (let j = 0; j < seeds.length && c; j++) {
			if (j === i) {
				continue;
			}
			const n = unit(sub(seeds[j], seeds[i]));
			const mid: P = [
				(seeds[i][0] + seeds[j][0]) / 2 - at[0],
				(seeds[i][1] + seeds[j][1]) / 2 - at[1],
				(seeds[i][2] + seeds[j][2]) / 2 - at[2],
			];
			c = cut(c, n, dot(n, mid));
			if (c) {
				for (let k = 0; k < 3; k++) {
					at[k] += c.com[k];
				}
			}
		}
		if (c) {
			out.push({ ...c, com: at });
		}
	}
	return out;
}
/** A seeded dice, so that the same keys always break things the same way. */
export const dice = (seed: number) => {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};
