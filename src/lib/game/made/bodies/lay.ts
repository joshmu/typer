// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Pieces that more than one of them is built from: horns, roofs, rope, trees,
 * stones, and joints that are pointed somewhere instead of turned.
 */
import * as THREE from "three";
import { K, M, type P3, type Puppet, type Sculpt } from "./sculpt";

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const hex = (h: number) =>
	new THREE.Color().setHex(h, THREE.SRGBColorSpace);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export type Hold = string | [string, number][];
export const hold = (s: Sculpt, h: Hold): [number, number][] =>
	typeof h === "string" ? [[s.bone(h), 1]] : h.map(([n, k]) => [s.bone(n), k]);
/**
 * A horn along these points: ridged like a ram's, thick at the root, worn at
 * the tip.
 */
export function horn(
	s: Sculpt,
	h: Hold | ((t: number) => [number, number][]),
	line: P3[] | THREE.Vector3[],
	r0: number,
	r1: number,
	o: {
		rings?: number;
		seg?: number;
		n?: number;
		pow?: number;
		deep?: number;
	} = {},
) {
	const c = new THREE.CatmullRomCurve3(
		line.map((p) => (p instanceof THREE.Vector3 ? p : V(...p))),
	);
	const n = o.n ?? 26;
	const pts: THREE.Vector3[] = [];
	const r: number[] = [];
	for (let i = 0; i <= n; i++) {
		const t = i / n;
		pts.push(c.getPoint(t));
		const saw = (t * (o.rings ?? 11)) % 1;
		r.push(
			Math.max(
				0.004,
				mix(r0, r1, t ** (o.pow ?? 0.85)) *
					(1 + (o.deep ?? 0.12) * (1 - saw) * (1 - t * 0.7)),
			),
		);
	}
	const w = typeof h === "function" ? h : hold(s, h);
	return s.tube(
		typeof w === "function" ? w : () => w,
		pts,
		r,
		o.seg ?? 9,
		true,
	);
}
/**
 * Hanging cloth, seen from both sides: rows of points from the top down, each
 * held by the joints it hangs between. A grid, so that the physics can have it.
 */
export function cloth(
	s: Sculpt,
	rows: { pts: THREE.Vector3[]; hold: [string, number][] }[],
) {
	const [a, b] = rows;
	return s.sheet(
		rows,
		V()
			.subVectors(b.pts[1], a.pts[0])
			.cross(V().subVectors(b.pts[0], a.pts[1])),
	);
}
/** Twisted rope: three strands round each other. */
export function rope(
	s: Sculpt,
	h: Hold | ((t: number) => [number, number][]),
	line: THREE.Vector3[],
	r: number,
	turns: number,
	shut = false,
) {
	const c = new THREE.CatmullRomCurve3(line, shut);
	const n = Math.max(12, Math.round(turns * 7));
	const w = typeof h === "function" ? h : hold(s, h);
	for (let q = 0; q < 3; q++) {
		const pts: THREE.Vector3[] = [];
		for (let i = 0; i <= n; i++) {
			const t = i / n;
			const p = c.getPoint(shut ? t % 1 : t);
			const d = c.getTangent(shut ? t % 1 : t);
			const u = V(0.02, 1, 0.03).cross(d).normalize();
			const v = V().crossVectors(d, u);
			const a = t * turns * Math.PI * 2 + (q / 3) * Math.PI * 2;
			pts.push(
				p
					.addScaledVector(u, Math.cos(a) * r * 0.55)
					.addScaledVector(v, Math.sin(a) * r * 0.55),
			);
		}
		s.tube(
			typeof w === "function" ? w : () => w,
			pts,
			pts.map(() => r * 0.6),
			6,
		);
	}
	return s;
}
/**
 * One side of a tiled roof: steep at the top, flat at the eaves, its corners
 * swept up. `out` is the way it faces. a is half its width at the top and how
 * far out it begins, b the same at the eaves.
 */
export function eave(
	s: Sculpt,
	bone: Hold,
	mid: P3,
	out: P3,
	a: [half: number, off: number],
	b: [half: number, off: number],
	drop: number,
	o: {
		lift?: number;
		ribs?: number;
		tile?: number;
		edge?: number;
		under?: number;
		steps?: number;
	} = {},
) {
	const O = V(...out).normalize();
	const X = V(0, 1, 0).cross(O).normalize();
	const M0 = V(...mid);
	const lift = o.lift ?? drop * 0.7;
	const ribs = o.ribs ?? 11;
	const N = o.steps ?? 6;
	const w = hold(s, bone);
	const at = (u: number, v: number, up = 0) =>
		M0.clone()
			.addScaledVector(X, u * mix(a[0], b[0], v))
			.addScaledVector(O, mix(a[1], b[1], v))
			.add(
				V(
					0,
					-drop * (1 - Math.max(0, 1 - v) ** 1.9) +
						lift * Math.abs(u) ** 4 * v * v +
						up,
					0,
				),
			);
	const nr = (u: number, v: number) => {
		const e = 0.02;
		const n = V()
			.subVectors(at(u + e, v), at(u - e, v))
			.cross(V().subVectors(at(u, Math.min(1, v + e)), at(u, v - e)))
			.normalize();
		return n.y < 0 ? n.negate() : n;
	};
	const S0 = s as never as { hue: THREE.Color; mat: number };
	const put = (
		x: THREE.Vector3,
		n: THREE.Vector3,
		open: number,
		f: THREE.Vector3,
	) => s.point(x, n, S0.hue, S0.mat, open, f, w);
	const name = typeof bone === "string" ? bone : bone[0][0];
	/**
	 * A sheet of points, each lit by the way the sheet goes there: so that it can
	 * be folded flat where it is flat.
	 */
	const sheet = (
		P: THREE.Vector3[][],
		n: (i: number, j: number) => THREE.Vector3,
		open: number,
		f: THREE.Vector3,
	) => {
		const id = P.map((r, i) => r.map((p, j) => put(p, n(i, j), open, f)));
		for (let i = 0; i + 1 < P.length; i++) {
			for (let j = 0; j + 1 < P[i].length; j++) {
				s.tri(id[i][j], id[i + 1][j], id[i + 1][j + 1]).tri(
					id[i][j],
					id[i + 1][j + 1],
					id[i][j + 1],
				);
			}
		}
	};
	const tile = o.tile ?? 0x1c2126;
	s.of(M.tile, tile);
	const U = 12;
	const u = (i: number) => -1 + (2 * i) / U;
	sheet(
		Array.from({ length: U + 1 }, (_, i) =>
			Array.from({ length: N + 1 }, (_, j) => at(u(i), j / N)),
		),
		(i, j) => nr(u(i), Math.min(0.98, Math.max(0.02, j / N))),
		0.55,
		O,
	);
	// the round tiles that cover the joints, one row after another down to a disc
	// at the eaves
	const rr = o.edge ?? 0.022;
	const rows = Math.min(N, 5);
	for (let i = 0; i <= ribs; i++) {
		const u = -1 + (2 * i) / ribs;
		const big = i === 0 || i === ribs ? 1.55 : 1;
		const r = rr * big;
		s.of(M.tile, tile);
		s.hued(hex(tile).multiplyScalar(0.85 + 0.45 * ((i * 0.618) % 1)));
		for (let j = 0; j < rows; j++) {
			const v0 = j / rows;
			const v1 = (j + 1) / rows + 0.012;
			const n0 = nr(u, v0 + 0.03);
			const n1 = nr(u, Math.min(1, v1));
			const p0 = at(u, v0);
			const p1 = at(u, Math.min(1.02, v1));
			const ring = (p: THREE.Vector3, n: THREE.Vector3, k: number) =>
				[-1, 0, 1].map((e) =>
					put(
						p
							.clone()
							.addScaledVector(X, e * r * k)
							.addScaledVector(n, Math.sqrt(1 - e * e * 0.98) * r * 1.5 * k),
						n
							.clone()
							.addScaledVector(X, e * 0.9)
							.normalize(),
						1,
						O,
					),
				);
			const A = ring(p0, n0, 0.88);
			const B = ring(p1, n1, 1.06);
			for (let q = 0; q < 2; q++) {
				s.tri(A[q], A[q + 1], B[q + 1]).tri(A[q], B[q + 1], B[q]);
			}
		}
		const e = at(u, 1.0);
		s.hued(hex(0x4c5257));
		const c = e.clone().addScaledVector(O, 0.004);
		s.bar(
			name,
			[c.x, c.y + rr * 0.5, c.z],
			[c.x + O.x * 0.018, c.y + rr * 0.5, c.z + O.z * 0.018],
			rr * 1.35 * big,
			rr * 1.2 * big,
			6,
		);
	}
	// what is underneath: a board, and rafters
	s.of(M.wood, o.under ?? 0x2a211a);
	const down = V(0, -0.028, 0);
	sheet(
		Array.from({ length: U / 2 + 1 }, (_, i) =>
			[0, 0.5, 1].map((v) => at(u(i * 2), v).add(down)),
		),
		(i, j) => nr(u(i * 2), 0.1 + j * 0.4).negate(),
		0.35,
		O,
	);
	{
		const id = Array.from({ length: U + 1 }, (_, i) => [
			put(at(u(i), 1), O, 1, X),
			put(at(u(i), 1).add(down), O, 1, X),
		]);
		for (let i = 0; i < U; i++) {
			s.tri(id[i][0], id[i + 1][0], id[i + 1][1]).tri(
				id[i][0],
				id[i + 1][1],
				id[i][1],
			);
		}
	}
	// a rafter is seen from below and from its two sides
	const R = Math.round(ribs * 0.8);
	const wide = X.clone().multiplyScalar(0.013);
	for (let i = 0; i < R; i++) {
		const u = -0.94 + (1.88 * i) / (R - 1);
		const l = [0.25, 0.6, 0.98].map((v) => {
			const p = at(u, v).add(V(0, -0.03, 0));
			const q = p.clone().add(V(0, -0.03, 0));
			return [
				p.clone().sub(wide),
				q.clone().sub(wide),
				q.clone().add(wide),
				p.clone().add(wide),
			];
		});
		for (let q = 0; q < 3; q++) {
			const n = [X.clone().negate(), V(0, -1, 0), X][q];
			const id = l.map((k) => [put(k[q], n, 0.3, O), put(k[q + 1], n, 0.3, O)]);
			for (let j = 0; j < 2; j++) {
				s.tri(id[j][0], id[j][1], id[j + 1][1]).tri(
					id[j][0],
					id[j + 1][1],
					id[j + 1][0],
				);
			}
		}
	}
	return s;
}
/**
 * A tree that has been leant on by the wind. Hair to the states: it burns away,
 * hangs when wet, and iron has no use for it.
 */
export function pine(
	s: Sculpt,
	bone: Hold,
	at: THREE.Vector3,
	tall: number,
	rnd: () => number,
	hue = 0x141c14,
) {
	const lean = V(0.1 + 0.12 * rnd(), 1, 0.12 * (rnd() - 0.5)).normalize();
	const w = hold(s, bone);
	const name = typeof bone === "string" ? bone : bone[0][0];
	const p = (t: number) => at.clone().addScaledVector(lean, tall * t);
	s.as(K.hair, rnd()).of(M.wood, 0x1d1712);
	s.whole = true;
	for (let i = 0; i < 3; i++) {
		const a = (i / 3) * 6.28;
		s.blade(
			name,
			at
				.clone()
				.add(
					V(
						Math.cos(a) * tall * 0.008,
						-0.04 * tall,
						Math.sin(a) * tall * 0.008,
					),
				),
			lean,
			V(Math.cos(a), 0, Math.sin(a)),
			tall * 0.95,
			tall * 0.055,
			0.5,
			w,
		);
	}
	const tiers = 7;
	for (let k = 0; k < tiers; k++) {
		const t = 0.2 + 0.72 * (k / tiers) + 0.02 * rnd();
		const n = 7 - Math.floor(k / 2);
		const l = tall * (0.3 * (1 - t) + 0.045);
		const turn = rnd() * 6;
		for (let i = 0; i < n; i++) {
			if (rnd() < 0.12) {
				continue;
			}
			const a = turn + (i / n) * 6.283;
			const d = V(Math.cos(a), -0.32 - 0.25 * rnd(), Math.sin(a));
			s.of(M.leaf, hue)
				.hued(hex(hue).multiplyScalar(0.6 + 0.9 * rnd()))
				.as(K.hair, rnd())
				.blade(
					name,
					p(t),
					d,
					V(0, 1, 0),
					l * (0.8 + 0.5 * rnd()),
					l * 0.62,
					0.3,
					w,
				);
		}
	}
	s.as(K.hair, rnd()).blade(
		name,
		p(0.86),
		lean,
		V(1, 0, 0),
		tall * 0.17,
		tall * 0.04,
		0.5,
		w,
	);
	s.whole = false;
	return s.as(K.body);
}
/** A stone with no two faces alike. */
export function stone(
	s: Sculpt,
	bone: string,
	c: P3,
	size: P3,
	rot: P3,
	rnd: () => number,
	k = 0.22,
) {
	const m = new THREE.Matrix4()
		.makeRotationFromEuler(new THREE.Euler(...rot))
		.setPosition(...c);
	const P = [-1, 1].flatMap((x) =>
		[-1, 1].flatMap((y) =>
			[-1, 1].map((z) =>
				V(
					x * size[0] * 0.5 * (1 - k * rnd()),
					y * size[1] * 0.5 * (1 - k * rnd()),
					z * size[2] * 0.5 * (1 - k * rnd()),
				).applyMatrix4(m),
			),
		),
	);
	const mid = V(...c);
	for (const f of [
		[0, 1, 3, 2],
		[4, 5, 7, 6],
		[0, 1, 5, 4],
		[2, 3, 7, 6],
		[0, 2, 6, 4],
		[1, 3, 7, 5],
	]) {
		const q = f.map((i) => P[i]);
		const o = q
			.reduce((a, p) => a.add(p), V())
			.multiplyScalar(0.25)
			.sub(mid);
		s.face(bone, q, 1, o);
	}
	return s;
}
/**
 * Tufts and hanging threads of moss on whatever looks up, and off whatever
 * hangs over.
 */
export function moss(
	s: Sculpt,
	ok: (p: THREE.Vector3, n: THREE.Vector3) => number,
	gap: number,
	rnd: () => number,
	hue = 0x2a3616,
) {
	const grid = new Set<string>();
	const l = Int32Array.from({ length: s.count }, (_, i) => i);
	for (let i = l.length - 1; i > 0; i--) {
		const j = Math.floor(rnd() * (i + 1));
		const q = l[i];
		l[i] = l[j];
		l[j] = q;
	}
	let n = 0;
	const P = V();
	const N = V();
	for (const i of l) {
		s.place(i, P, N);
		const k = ok(P, N);
		if (k <= 0 || rnd() > Math.abs(k)) {
			continue;
		}
		const q = s.spot(i);
		const key = `${Math.round(q.p.x / gap)},${Math.round(q.p.y / gap)},${Math.round(q.p.z / gap)}`;
		if (grid.has(key)) {
			continue;
		}
		grid.add(key);
		const h = hex(hue).multiplyScalar(0.5 + rnd());
		if (q.n.y > 0.2) {
			for (let i = 0; i < 3; i++) {
				s.of(M.leaf, 0)
					.hued(h)
					.as(K.hair, rnd())
					.blade(
						"root",
						q.p,
						V((rnd() - 0.5) * 1.6, 0.8, (rnd() - 0.5) * 1.6).add(q.n),
						q.n,
						gap * (0.35 + 0.6 * rnd()),
						gap * 0.22,
						0.4,
						q.w,
					);
			}
		} else {
			for (let i = 0; i < 2; i++) {
				s.of(M.leaf, 0)
					.hued(h)
					.as(K.hair, rnd())
					.blade(
						"root",
						q.p.clone().add(V((rnd() - 0.5) * gap, 0, (rnd() - 0.5) * gap)),
						V((rnd() - 0.5) * 0.12, -1, (rnd() - 0.5) * 0.12),
						q.n,
						gap * (0.6 + 2.4 * rnd() ** 2),
						gap * 0.13,
						0.35,
						q.w,
					);
			}
		}
		n++;
	}
	s.as(K.body);
	return n;
}
const X = V();
const Y = V();
const Z = V();
const A = new THREE.Matrix4();
const B = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const basis = (m: THREE.Matrix4, d: THREE.Vector3, n: THREE.Vector3) => {
	X.copy(d).normalize();
	Y.copy(n).addScaledVector(X, -n.dot(X)).normalize();
	Z.crossVectors(X, Y);
	return m.makeBasis(X, Y, Z);
};
/**
 * Put a joint at `at` pointing along `d` with its upper side to `n`, on side
 * `k` (z times k). It was laid out along `d0` with its upper side up. Its
 * parent is `up`, which has not been turned here.
 */
const W0 = new THREE.Vector3();
const W1 = new THREE.Vector3();
const W2 = new THREE.Vector3();
const QW = new THREE.Quaternion();
const QD = new THREE.Quaternion();
/**
 * Bend a chain of joints until the one after its last lies at `to`, in the
 * body's own measure, turning each as little as will do; and turn that one to
 * `face`. `w` is how much of it.
 */
export function bend(
	p: Puppet,
	names: string[],
	end: string,
	to: THREE.Vector3,
	face: THREE.Quaternion,
	w: number,
	times = 5,
) {
	if (w <= 0) {
		return;
	}
	const bs = names.map((n) => p.b(n));
	const e = p.b(end);
	const was = bs.map((b) => b.quaternion.clone());
	const wasE = e.quaternion.clone();
	p.mesh.updateWorldMatrix(true, false);
	const goal = W0.copy(to).applyMatrix4(p.mesh.matrixWorld).clone();
	for (let k = 0; k < times; k++) {
		for (let i = bs.length - 1; i >= 0; i--) {
			const b = bs[i];
			b.updateWorldMatrix(true, true);
			b.getWorldPosition(W1);
			e.getWorldPosition(W2).sub(W1).normalize();
			W1.negate().add(goal).normalize();
			QD.setFromUnitVectors(W2, W1);
			const a = 2 * Math.acos(Math.min(1, Math.abs(QD.w)));
			const most = 0.5;
			if (a > most) {
				QD.slerp(QW.identity(), 1 - most / a);
			}
			(b.parent as THREE.Object3D).getWorldQuaternion(QW);
			b.quaternion.premultiply(QW).premultiply(QD).premultiply(QW.invert());
		}
	}
	(e.parent as THREE.Object3D).updateWorldMatrix(true, false);
	(e.parent as THREE.Object3D).getWorldQuaternion(QW).invert();
	p.mesh.getWorldQuaternion(QD);
	e.quaternion.copy(QW).multiply(QD).multiply(face);
	bs.forEach((b, i) => b.quaternion.copy(was[i].slerp(b.quaternion, w)));
	e.quaternion.copy(wasE.slerp(e.quaternion, w));
}
export function aim(
	p: Puppet,
	name: string,
	up: string,
	at: THREE.Vector3,
	d: THREE.Vector3,
	n: THREE.Vector3,
	d0: THREE.Vector3,
	k: number,
	n0: THREE.Vector3 = UP,
) {
	const b = p.b(name);
	const home = p.at(up);
	D1.set(d.x, d.y, d.z * k);
	N1.set(n.x, n.y, n.z * k);
	Q.setFromRotationMatrix(basis(A, D1, N1));
	D1.set(d0.x, d0.y, d0.z * k);
	N1.set(n0.x, n0.y, n0.z * k);
	Q2.setFromRotationMatrix(basis(B, D1, N1)).invert();
	b.quaternion.copy(Q.multiply(Q2));
	b.position.set(at.x - home.x, at.y - home.y, at.z * k - home.z);
}
const D1 = V();
const N1 = V();
const UP = V(0, 1, 0);
