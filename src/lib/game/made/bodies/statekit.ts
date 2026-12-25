// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Makes what a state wears out of any sculpted body, once, before play. It
 * takes the skin as it stands, not as it was laid out, and gives everything it
 * makes back to the same joints. Every shard, plate and leaf is a `Part` of its
 * own, so that whatever breaks it can take it off.
 */
import * as THREE from "three";
import { dots, type Few, fewer, gathered } from "./reduce";
import {
	clamp,
	K,
	M,
	type P3,
	type Part,
	type Puppet,
	rng,
	Sculpt,
	smooth,
} from "./sculpt";
import type { Nature } from "./states";

export interface Kit {
	geo: THREE.BufferGeometry;
	parts: Part[];
	tris: number;
}
type W = [number, number][];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const col = (h: number) => new THREE.Color().setHex(h, THREE.SRGBColorSpace);

/**
 * A body as it stands: where every point is, and the way back to how it was
 * laid out.
 */
export class Posed {
	readonly pos: Float32Array;
	readonly nor: Float32Array;
	readonly n: number;
	readonly box = new THREE.Box3();
	readonly H: number;
	readonly L: number;
	readonly D: number;
	readonly kind: Uint8Array;
	private bones: THREE.Matrix4[];
	private I: ArrayLike<number>;
	private Wt: ArrayLike<number>;
	private grid = new Map<number, number[]>();
	private cell: number;
	readonly index: ArrayLike<number>;
	/** The body from afar: enough to make things from. */
	readonly few: ArrayLike<number>;
	private used: Uint8Array;
	readonly rnd: () => number;
	constructor(
		private p: Puppet,
		readonly g: THREE.BufferGeometry,
		readonly nature: Nature,
	) {
		const P = g.getAttribute("position").array;
		const N = g.getAttribute("normal").array;
		const G = g.getAttribute("grow").array;
		this.I = g.getAttribute("skinIndex").array;
		this.Wt = g.getAttribute("skinWeight").array;
		this.index = (g.index as THREE.BufferAttribute).array;
		this.few = (g.userData.far as ArrayLike<number> | undefined) ?? this.index;
		const n = (this.n = P.length / 3);
		this.pos = new Float32Array(n * 3);
		this.nor = new Float32Array(n * 3);
		this.kind = new Uint8Array(n);
		this.rnd = rng(
			[...nature.noun].reduce((a, c) => a * 31 + c.charCodeAt(0), 7),
		);
		const keep = p.mesh.scale.clone();
		const at = p.mesh.position.clone();
		const rootless = new THREE.Matrix4();
		this.bones = p.bones.map((b, i) => {
			b.updateMatrix();
			const m = b.matrix.clone();
			for (let o = b.parent; o && o !== p.mesh; o = o.parent) {
				o.updateMatrix();
				m.premultiply(o.matrix);
			}
			return m.multiply(p.mesh.skeleton.boneInverses[i]);
		});
		void keep;
		void at;
		void rootless;
		const e = this.bones.map((b) => b.elements);
		const { pos, nor } = this;
		const lo = [1e9, 1e9, 1e9];
		const hi = [-1e9, -1e9, -1e9];
		this.used = new Uint8Array(n);
		for (let i = 0; i < this.few.length; i++) {
			this.used[this.few[i]] = 1;
		}
		for (let i = 0; i < n; i++) {
			if (!this.used[i]) {
				this.kind[i] = 99;
				continue;
			}
			let x = 0;
			let y = 0;
			let z = 0;
			let a = 0;
			let b = 0;
			let c = 0;
			for (let k = 0; k < 4; k++) {
				const w = this.Wt[i * 4 + k];
				if (!w) {
					continue;
				}
				const m = e[this.I[i * 4 + k]];
				const px = P[i * 3];
				const py = P[i * 3 + 1];
				const pz = P[i * 3 + 2];
				const nx = N[i * 3];
				const ny = N[i * 3 + 1];
				const nz = N[i * 3 + 2];
				x += w * (m[0] * px + m[4] * py + m[8] * pz + m[12]);
				y += w * (m[1] * px + m[5] * py + m[9] * pz + m[13]);
				z += w * (m[2] * px + m[6] * py + m[10] * pz + m[14]);
				a += w * (m[0] * nx + m[4] * ny + m[8] * nz);
				b += w * (m[1] * nx + m[5] * ny + m[9] * nz);
				c += w * (m[2] * nx + m[6] * ny + m[10] * nz);
			}
			pos[i * 3] = x;
			pos[i * 3 + 1] = y;
			pos[i * 3 + 2] = z;
			const l = Math.sqrt(a * a + b * b + c * c) || 1;
			nor[i * 3] = a / l;
			nor[i * 3 + 1] = b / l;
			nor[i * 3 + 2] = c / l;
			this.kind[i] = G[i * 4] + (G[i * 4 + 1] > 0.3 && G[i * 4] ? 10 : 0);
			if (this.kind[i] < 10) {
				if (x < lo[0]) {
					lo[0] = x;
				}
				if (y < lo[1]) {
					lo[1] = y;
				}
				if (z < lo[2]) {
					lo[2] = z;
				}
				if (x > hi[0]) {
					hi[0] = x;
				}
				if (y > hi[1]) {
					hi[1] = y;
				}
				if (z > hi[2]) {
					hi[2] = z;
				}
			}
		}
		this.box.min.fromArray(lo);
		this.box.max.fromArray(hi);
		this.H = this.box.max.y;
		this.L = this.box.max.x - this.box.min.x;
		this.D = this.box.max.z - this.box.min.z;
		this.cell = this.H * 0.06;
		for (let i = 0; i < n; i++) {
			if (!this.solid(i) || !this.used[i]) {
				continue;
			}
			const k = this.key(
				this.pos[i * 3],
				this.pos[i * 3 + 1],
				this.pos[i * 3 + 2],
			);
			const l = this.grid.get(k);
			if (l) {
				l.push(i);
			} else {
				this.grid.set(k, [i]);
			}
		}
	}
	/** Body, or the foot of a hair, but not its tip. */
	solid(i: number) {
		return this.kind[i] < 10;
	}
	at(i: number, out = V()) {
		return out.fromArray(this.pos, i * 3);
	}
	out(i: number, o = V()) {
		return o.fromArray(this.nor, i * 3);
	}
	private key(x: number, y: number, z: number) {
		const c = this.cell;
		return (
			(Math.floor(x / c) + 512) * 1048576 +
			(Math.floor(y / c) + 512) * 1024 +
			Math.floor(z / c) +
			512
		);
	}
	nearest(q: THREE.Vector3) {
		let best = -1;
		let d = 1e9;
		const c = this.cell;
		for (let r = 0; r < 9; r++) {
			for (let x = -r; x <= r; x++) {
				for (let y = -r; y <= r; y++) {
					for (let z = -r; z <= r; z++) {
						if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) !== r) {
							continue;
						}
						const l = this.grid.get(
							this.key(q.x + x * c, q.y + y * c, q.z + z * c),
						);
						if (!l) {
							continue;
						}
						for (const i of l) {
							const e =
								(this.pos[i * 3] - q.x) ** 2 +
								(this.pos[i * 3 + 1] - q.y) ** 2 +
								(this.pos[i * 3 + 2] - q.z) ** 2;
							if (e < d) {
								d = e;
								best = i;
							}
						}
					}
				}
			}
			if (best >= 0 && Math.sqrt(d) <= r * c) {
				break;
			}
		}
		return best;
	}
	weights(i: number): W {
		const w: W = [];
		if (i < 0) {
			return [[0, 1]];
		}
		for (let k = 0; k < 4; k++) {
			if (this.Wt[i * 4 + k] > 0.02) {
				w.push([this.I[i * 4 + k], this.Wt[i * 4 + k]]);
			}
		}
		return w;
	}
	/** The one joint that holds this point most. */
	main(i: number) {
		let b = 0;
		let m = -1;
		for (let k = 0; k < 4; k++) {
			if (this.Wt[i * 4 + k] > m) {
				m = this.Wt[i * 4 + k];
				b = this.I[i * 4 + k];
			}
		}
		return b;
	}
	/** From where it stands to how it was laid out. */
	private known = new WeakMap<W, THREE.Matrix4>();
	back(w: W) {
		let m = this.known.get(w);
		if (!m) {
			this.known.set(w, (m = this.undo(w)));
		}
		return m.clone();
	}
	private undo(w: W) {
		const m = new THREE.Matrix4();
		m.elements.fill(0);
		let s = 0;
		for (const x of w) {
			s += x[1];
		}
		for (const [b, k] of w) {
			for (let i = 0; i < 16; i++) {
				m.elements[i] += (this.bones[b].elements[i] * k) / s;
			}
		}
		/*
		 * two joints that point different ways have no middle: go with the stronger
		 */
		if (Math.abs(m.determinant()) < 0.55 && w.length > 1) {
			const t = w.reduce((a, x) => (x[1] > a[1] ? x : a));
			w.splice(0, w.length, [t[0], 1]);
			m.copy(this.bones[t[0]]);
		}
		return m.invert();
	}
	name(b: number) {
		return this.p.bones[b].name;
	}
	bone(n: string) {
		return this.p.bones.findIndex((b) => b.name === n);
	}
	/**
	 * Points spread over the skin, no two nearer than `gap`, in an order that
	 * depends on nothing but the seed.
	 */
	spread(
		gap: number,
		ok: (p: THREE.Vector3, n: THREE.Vector3, i: number) => boolean,
		rank?: (p: THREE.Vector3) => number,
	) {
		let all: number[] = [];
		const p = V();
		const n = V();
		for (let i = 0; i < this.n; i++) {
			if (this.kind[i] < 10 && ok(this.at(i, p), this.out(i, n), i)) {
				all.push(i);
			}
		}
		for (let i = all.length - 1; i > 0; i--) {
			const j = Math.floor(this.rnd() * (i + 1));
			const q = all[i];
			all[i] = all[j];
			all[j] = q;
		}
		if (rank) {
			const r = Float64Array.from(all, (i) => rank(this.at(i, p)));
			all = Array.from(all.keys())
				.sort((a, b) => r[a] - r[b])
				.map((k) => all[k]);
		}
		const got: number[] = [];
		const near = new Map<number, number[]>();
		const P = this.pos;
		const c = (v: number) => Math.floor(v / gap) + 512;
		for (const i of all) {
			const x = P[i * 3];
			const y = P[i * 3 + 1];
			const z = P[i * 3 + 2];
			const X = c(x);
			const Y = c(y);
			const Z = c(z);
			let free = true;
			for (let a = X - 1; free && a <= X + 1; a++) {
				for (let b = Y - 1; free && b <= Y + 1; b++) {
					for (let d = Z - 1; free && d <= Z + 1; d++) {
						const l = near.get((a * 1024 + b) * 1024 + d);
						if (l) {
							for (const g of l) {
								if (
									(P[g * 3] - x) ** 2 +
										(P[g * 3 + 1] - y) ** 2 +
										(P[g * 3 + 2] - z) ** 2 <=
									gap * gap
								) {
									free = false;
									break;
								}
							}
						}
					}
				}
			}
			if (!free) {
				continue;
			}
			got.push(i);
			const k = (X * 1024 + Y) * 1024 + Z;
			const l = near.get(k);
			if (l) {
				l.push(i);
			} else {
				near.set(k, [i]);
			}
		}
		return got;
	}
	/** One of the small ones: what it wears has to be small too. */
	get small() {
		return this.index.length < 24000;
	}
	sculpt() {
		return new Sculpt(
			this.p.bones.map((b) => ({ name: b.name, at: [0, 0, 0] as P3 })),
		);
	}
	/** Writes flat faces given where they stand. */
	pen(s: Sculpt, w: W, mat: number, hue: THREE.Color) {
		const m = this.back(w);
		const nm = new THREE.Matrix3().getNormalMatrix(m);
		const pen = {
			hue,
			mat,
			flow: V(1, 0, 0),
			t: 0,
			long: 0,
			open: 1,
			dot: (
				p: THREE.Vector3,
				n: THREE.Vector3,
				o: {
					t?: number;
					long?: number;
					open?: number;
					flow?: THREE.Vector3;
					raw?: boolean;
					hue?: THREE.Color;
				} = {},
			) =>
				s.point(
					p.clone().applyMatrix4(m),
					n.clone().applyMatrix3(nm).normalize(),
					o.hue ?? pen.hue,
					pen.mat,
					o.open ?? pen.open,
					o.raw
						? (o.flow ?? pen.flow).clone()
						: (o.flow ?? pen.flow).clone().transformDirection(m),
					w,
					o.t ?? pen.t,
					o.long ?? pen.long,
				),
			face: (
				l: THREE.Vector3[],
				out: THREE.Vector3,
				o: { t?: number[]; open?: number | number[] } = {},
			) => {
				const n = V()
					.subVectors(l[1], l[0])
					.cross(V().subVectors(l[2], l[0]))
					.normalize();
				let q = l.map((p, i) => ({
					p,
					t: o.t?.[i] ?? pen.t,
					open: Array.isArray(o.open) ? o.open[i] : (o.open ?? pen.open),
				}));
				if (n.dot(out) < 0) {
					q = q.reverse();
					n.negate();
				}
				const id = q.map((x) => pen.dot(x.p, n, { t: x.t, open: x.open }));
				for (let i = 1; i + 1 < id.length; i++) {
					s.faces(id[0], id[i], id[i + 1]);
				}
			},
		};
		return pen;
	}
}
const done = (s: Sculpt): Kit => ({
	geo: s.build(0),
	parts: s.parts,
	tris: s.tris,
});
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const side = (d: THREE.Vector3) => {
	const a = V(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0)
		.cross(d)
		.normalize();
	return [a, V().crossVectors(d, a)] as const;
};

// ---- ice
/**
 * Fat, cold and stopped: a skin of ice as thick as a hand with flat broken
 * faces, its feet locked in a mass that has climbed the legs, spikes that all
 * point the way the blast went, and icicles.
 */
export function iceKit(src: Posed): Kit {
	const { H, rnd, box, nature } = src;
	const way = nature.ice ?? {};
	const s = src.sculpt();
	const h = H / (src.small ? 13 : 17);
	const pad = 3;
	const lo = V(box.min.x - pad * h, -h * 0.5, box.min.z - pad * h);
	const nx = Math.ceil((box.max.x - lo.x) / h) + pad + 1;
	const ny = Math.ceil((box.max.y - lo.y) / h) + pad + 1;
	const nz = Math.ceil((box.max.z - lo.z) / h) + pad + 1;
	const f = new Float32Array(nx * ny * nz).fill(9);
	const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
	const thick = h * 0.8;
	const D = way.bare ? [] : dots(src, h * 0.8);
	for (let v = 0; v < D.length; v += 3) {
		const x = (D[v] - lo.x) / h;
		const y = (D[v + 1] - lo.y) / h;
		const z = (D[v + 2] - lo.z) / h;
		if (x < 1 || y < 0 || z < 1 || x > nx - 2 || y > ny - 2 || z > nz - 2) {
			continue;
		}
		const X = Math.floor(x);
		const Y = Math.floor(y);
		const Z = Math.floor(z);
		for (let k = Math.max(0, Z - 1); k <= Math.min(nz - 1, Z + 2); k++) {
			for (let j = Math.max(0, Y - 1); j <= Math.min(ny - 1, Y + 2); j++) {
				for (let i = Math.max(0, X - 1); i <= Math.min(nx - 1, X + 2); i++) {
					const d =
						Math.sqrt((i - x) ** 2 + (j - y) ** 2 + (k - z) ** 2) * h - thick;
					const a = at(i, j, k);
					if (d < f[a]) {
						f[a] = d;
					}
				}
			}
		}
	}
	// what has climbed the legs
	const feet = nature.soles.map((o) => {
		const b = src.bone(o.bone);
		return V(...o.at).applyMatrix4(src.back([[b, 1]]).invert());
	});
	const mounds = feet.map((p) => ({
		x: p.x + 0.02 * H,
		z: p.z,
		r: H * (0.17 + rnd() * 0.05) * (way.mound ?? 1),
		y: H * (0.26 + rnd() * 0.12) * (way.mound ?? 1),
	}));
	const cx = feet.reduce((a, p) => a + p.x, 0) / feet.length;
	mounds.push({
		x: cx,
		z: 0,
		r: src.L * 0.36 * (way.mound ?? 1),
		y: H * 0.13 * (way.mound ?? 1),
	});
	const peak = Math.max(...mounds.map((m) => m.y)) + h * 6;
	for (let k = 0; k < nz; k++) {
		for (let j = 0; j < ny; j++) {
			for (let i = 0; i < nx; i++) {
				const x = lo.x + i * h;
				const y = lo.y + j * h;
				const z = lo.z + k * h;
				const a = at(i, j, k);
				if (y < peak) {
					for (const m of mounds) {
						const mx = x - m.x;
						const mz = (z - m.z) * 1.15;
						const r = Math.sqrt(mx * mx + mz * mz);
						const d =
							(r / m.r + Math.max(0, y) / m.y - 1) * Math.min(m.r, m.y) * 0.75;
						if (d < f[a]) {
							f[a] = d;
						}
					}
				}
				f[a] += h * 0.34 * (rnd() - 0.5);
				if (j === 0) {
					f[a] = 1;
				}
				if (
					i === 0 ||
					k === 0 ||
					i === nx - 1 ||
					k === nz - 1 ||
					j === ny - 1
				) {
					f[a] = 1;
				}
			}
		}
	}
	const vert = new Map<number, THREE.Vector3>();
	for (let k = 0; k + 1 < nz; k++) {
		for (let j = 0; j + 1 < ny; j++) {
			for (let i = 0; i + 1 < nx; i++) {
				let sx = 0;
				let sy = 0;
				let sz = 0;
				let m = 0;
				for (let c = 0; c < 8; c++) {
					for (const a of [1, 2, 4]) {
						if (c & a) {
							continue;
						}
						const o = c | a;
						const d0 = f[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))];
						const d1 = f[at(i + (o & 1), j + ((o >> 1) & 1), k + (o >> 2))];
						if (d0 < 0 === d1 < 0) {
							continue;
						}
						const t = d0 / (d0 - d1);
						sx += (c & 1) + (a === 1 ? t : 0);
						sy += ((c >> 1) & 1) + (a === 2 ? t : 0);
						sz += (c >> 2) + (a === 4 ? t : 0);
						m++;
					}
				}
				if (m) {
					vert.set(
						at(i, j, k),
						V(
							lo.x + (i + sx / m) * h,
							Math.max(0, lo.y + (j + sy / m) * h),
							lo.z + (k + sz / m) * h,
						),
					);
				}
			}
		}
	}
	// the corners of one piece move together, so each corner is held by what is
	// nearest to it and not to the face
	const held = new Map<THREE.Vector3, W>();
	const hold = (p: THREE.Vector3) => {
		let w = held.get(p);
		if (!w) {
			held.set(
				p,
				(w = p.y < H * 0.05 ? [[0, 1]] : src.weights(src.nearest(p))),
			);
		}
		return w;
	};
	// it cracks along the joints, and between them into pieces a man could lie
	// under: a shell that goes all the way round a head comes off as a box
	const lump = Math.max(H, src.L * 0.5) * 0.3;
	const byBone = new Map<
		string,
		{ b: number; l: { l: THREE.Vector3[]; w: W; o: THREE.Vector3 }[] }
	>();
	for (let k = 1; k + 1 < nz; k++) {
		for (let j = 1; j + 1 < ny; j++) {
			for (let i = 1; i + 1 < nx; i++) {
				const d0 = f[at(i, j, k)] < 0;
				for (let a = 0; a < 3; a++) {
					const d1 = f[at(i + +(a === 0), j + +(a === 1), k + +(a === 2))] < 0;
					if (d0 === d1) {
						continue;
					}
					const q = (
						a === 0
							? [
									at(i, j - 1, k - 1),
									at(i, j, k - 1),
									at(i, j, k),
									at(i, j - 1, k),
								]
							: a === 1
								? [
										at(i - 1, j, k - 1),
										at(i - 1, j, k),
										at(i, j, k),
										at(i, j, k - 1),
									]
								: [
										at(i - 1, j - 1, k),
										at(i, j - 1, k),
										at(i, j, k),
										at(i - 1, j, k),
									]
					).map((x) => vert.get(x));
					if (q.some((x) => !x)) {
						continue;
					}
					const o = V(+(a === 0), +(a === 1), +(a === 2)).multiplyScalar(
						d0 ? 1 : -1,
					);
					const Q = q as THREE.Vector3[];
					const w = hold(Q[0]);
					const b =
						Q[0].y < H * 0.1 ? 0 : w.reduce((a, x) => (x[1] > a[1] ? x : a))[0];
					const key = `${b} ${Math.round(Q[0].x / lump)} ${Math.round(Q[0].y / lump)} ${o.z > 0.5 || Q[0].z > 0 ? 1 : 0}`;
					let piece = byBone.get(key);
					if (!piece) {
						byBone.set(key, (piece = { b, l: [] }));
					}
					const list = piece.l;
					list.push(
						{ l: [Q[0], Q[1], Q[2]], w, o },
						{ l: [Q[0], Q[2], Q[3]], w, o },
					);
				}
			}
		}
	}
	for (const { b, l } of byBone.values()) {
		s.part(`shell ${src.name(b)}`, src.name(b), 160, () => {
			for (const t of l) {
				const n = V()
					.subVectors(t.l[1], t.l[0])
					.cross(V().subVectors(t.l[2], t.l[0]))
					.normalize();
				const q = n.dot(t.o) < 0 ? [t.l[0], t.l[2], t.l[1]] : t.l;
				if (n.dot(t.o) < 0) {
					n.negate();
				}
				const hue = new THREE.Color(1, 1, 1).multiplyScalar(0.78 + rnd() * 0.4);
				s.as(K.hull);
				const id = q.map((p) => src.pen(s, hold(p), M.ice, hue).dot(p, n));
				s.faces(id[0], id[1], id[2]);
			}
		});
	}
	const spike = (
		root: THREE.Vector3,
		dir: THREE.Vector3,
		long: number,
		r: number,
		w: W,
		sides = 5,
	) => {
		const d = dir.clone().normalize();
		const [a, b] = side(d);
		const turn = rnd() * 6;
		const seed = rnd();
		s.as(K.crystal, seed);
		const pen = src.pen(
			s,
			w,
			M.ice,
			new THREE.Color(1, 1, 1).multiplyScalar(0.85 + rnd() * 0.4),
		);
		pen.flow = d;
		pen.long = long;
		const base = root.clone().addScaledVector(d, -r * 0.8);
		const ring = (t: number, k: number) =>
			Array.from({ length: sides }, (_, i) => {
				const u = turn + (i / sides) * Math.PI * 2;
				return base
					.clone()
					.addScaledVector(d, long * t)
					.addScaledVector(a, Math.cos(u) * r * k)
					.addScaledVector(b, Math.sin(u) * r * k * 0.8);
			});
		const A = ring(0, 1);
		const B = ring(0.7 + rnd() * 0.12, 0.8);
		const tip = base
			.clone()
			.addScaledVector(d, long)
			.addScaledVector(a, r * 0.35 * (rnd() - 0.5));
		const tb = 0.75;
		for (let i = 0; i < sides; i++) {
			const j = (i + 1) % sides;
			const o = V().addVectors(A[i], A[j]).multiplyScalar(0.5).sub(base);
			pen.face([A[i], A[j], B[j], B[i]], o, { t: [0, 0, tb, tb] });
			pen.face([B[i], B[j], tip], o, { t: [tb, tb, 1] });
		}
	};
	const wind = way.wind ? V(...way.wind) : V(0.95, 0.3, -0.1);
	const [short, far] = way.long ?? [0.1, 0.44];
	const from = way.from;
	const top = src.spread(
		H * (way.gap ?? 0.105),
		(p, n) =>
			from ? from(p.x, p.y, p.z, n.x, n.y, n.z) : n.y > 0.15 && p.y > H * 0.3,
		from ? (p) => -p.dot(wind) : (p) => -p.y - 0.1 * p.x,
	);
	top.forEach((i, k) => {
		const p = src.at(i);
		const n = src.out(i);
		const big = k % 3 === 0;
		const long =
			H * (big ? mix(short, far, 0.42 + rnd() * 0.58) : short * (1 + rnd()));
		s.part("spike", src.name(src.main(i)), 300, () =>
			spike(
				p.clone().addScaledVector(n, thick * 0.5),
				n
					.multiplyScalar(0.8)
					.addScaledVector(wind, 0.9)
					.add(V((rnd() - 0.5) * 0.5, rnd() * 0.3, (rnd() - 0.5) * 0.7)),
				long,
				long * (big ? 0.12 : 0.15),
				src.weights(i),
				6,
			),
		);
	});
	for (const i of src.spread(
		(H * 0.085) / (way.drops ?? 1),
		(p, n) => n.y < -0.35 && p.y > H * 0.3,
	)) {
		const p = src.at(i);
		const long = Math.min(p.y * 0.72, H * (0.08 + rnd() ** 2 * 0.26));
		s.part("icicle", src.name(src.main(i)), 300, () =>
			spike(
				p.addScaledVector(V(0, -1, 0), thick * 0.6),
				V(0.1 + 0.1 * rnd(), -1, 0),
				long,
				long * 0.1 + H * 0.006,
				src.weights(i),
			),
		);
	}
	for (let k = 0; k < 17; k++) {
		const a = (k / 17) * Math.PI * 2 + rnd() * 0.3;
		const c = Math.cos(a);
		const z = Math.sin(a);
		const r = 0.3 * src.L;
		const long = H * (0.15 + rnd() * 0.2) * (c > 0 ? 1.25 : 0.9);
		s.part("ground ice", "root", 300, () =>
			spike(
				V(
					cx + c * r * (0.8 + rnd() * 0.35),
					H * 0.01,
					z * (src.D * 0.42 + H * 0.05),
				),
				V(c * 0.9 + 0.35, 0.55 + rnd() * 0.6, z * 0.9),
				long,
				long * 0.17,
				[[0, 1]],
				5,
			),
		);
	}
	return done(s);
}

// ---- iron and paper: both from the same body in few flat faces
const known = new WeakMap<Posed, ReturnType<typeof gathered>>();
const skinOf = (src: Posed, least: number, bare?: readonly string[]) => {
	let m = known.get(src);
	if (!m) {
		known.set(src, (m = gathered(src, least, bare)));
	}
	return m;
};
const norm = (m: Few, t: readonly number[]) =>
	V()
		.subVectors(m.p[t[1]], m.p[t[0]])
		.cross(V().subVectors(m.p[t[2]], m.p[t[0]]))
		.normalize();
/**
 * Armour cut to fit whoever wears it: flat plates of forged steel laid on what
 * it is, which has gone dark underneath and shows between them, bolted at the
 * corners; edges that stick out past the body; and too heavy for the ground it
 * is on. What is too small to be plated (horns, claws, the edge of a wing) is
 * only iron.
 */
export function ironKit(src: Posed): Kit {
	const { H, rnd, nature } = src;
	const s = src.sculpt();
	const m = fewer(
		skinOf(src, Math.max(H, src.L * 0.5) * 0.17, nature.bare),
		nature.plates ?? 340,
	);
	{
		/* no more of them than were asked for, the large ones first */
		const size = (t: readonly number[]) =>
			V()
				.subVectors(m.p[t[1]], m.p[t[0]])
				.cross(V().subVectors(m.p[t[2]], m.p[t[0]]))
				.lengthSq();
		const most = (nature.plates ?? 340) * 1.1;
		if (m.t.length > most) {
			const a = m.t.map(size);
			const bar = [...a].sort((x, y) => y - x)[Math.floor(most)];
			m.t = m.t.filter((_, i) => a[i] > bar);
		}
	}
	const th = H * 0.015;
	const dark = col(0x343a40);
	const lip = col(0x8b939a);
	const bolt = col(0x7d868d);
	const gap = col(0x07080a);
	const N = m.t.map((t) => norm(m, t));
	// two faces that nearly lie flat are one plate
	const by = new Map<string, number[]>();
	m.t.forEach((t, i) => {
		for (let k = 0; k < 3; k++) {
			const a = t[k];
			const b = t[(k + 1) % 3];
			const q = a < b ? `${a},${b}` : `${b},${a}`;
			const l = by.get(q);
			if (l) {
				l.push(i);
			} else {
				by.set(q, [i]);
			}
		}
	});
	const mate = new Array<number>(m.t.length).fill(-1);
	const edges = [...by]
		.filter(([, l]) => l.length === 2)
		.map(([q, l]) => {
			const [a, b] = q.split(",").map(Number);
			return {
				a,
				b,
				l,
				d: N[l[0]].dot(N[l[1]]),
				len: m.p[a].distanceTo(m.p[b]),
			};
		})
		.filter(
			(e) => e.d > 0.88 && m.t[e.l[1]].some((v) => !m.t[e.l[0]].includes(v)),
		)
		.sort((x, y) => y.len * y.d - x.len * x.d);
	for (const e of edges) {
		if (mate[e.l[0]] < 0 && mate[e.l[1]] < 0) {
			mate[e.l[0]] = e.l[1];
			mate[e.l[1]] = e.l[0];
		}
	}
	const held = m.p.map((p) => src.weights(src.nearest(p)));
	const strongest = (w: W) => w.reduce((a, x) => (x[1] > a[1] ? x : a))[0];
	m.t.forEach((t, i) => {
		if (mate[i] >= 0 && mate[i] < i) {
			return;
		}
		let loop: number[] = [...t];
		const n = N[i].clone();
		if (mate[i] >= 0) {
			const o = m.t[mate[i]];
			const other = o.find((v) => !t.includes(v)) as number;
			const k = [0, 1, 2].find(
				(q) => o.includes(t[q]) && o.includes(t[(q + 1) % 3]),
			) as number;
			loop = [t[k], other, t[(k + 1) % 3], t[(k + 2) % 3]];
			n.add(N[mate[i]]).normalize();
		}
		const pts = loop.map((v) => m.p[v]);
		const mid = pts
			.reduce((a, p) => a.add(p), V())
			.multiplyScalar(1 / pts.length);
		const near = src.nearest(mid);
		const w = src.weights(near);
		const b = strongest(w);
		const seed = rnd() * 0.75;
		const size = Math.sqrt(
			pts.reduce((a, p) => a + p.distanceToSquared(mid), 0) / pts.length,
		);
		if (size < H * 0.022) {
			return;
		}
		const thick = Math.min(th * (0.8 + 0.5 * rnd()), size * 0.5);
		const ring = (inset: number, up: number) =>
			pts.map((p) => {
				const d = V().subVectors(p, mid);
				const l = d.length() || 1;
				return mid
					.clone()
					.addScaledVector(d, Math.max(0.2, (l - inset) / l))
					.addScaledVector(n, up);
			});
		s.part(`plate ${src.name(b)}`, src.name(b), 900, () => {
			s.as(K.slab, seed);
			const pen = src.pen(
				s,
				w,
				M.steel,
				dark.clone().multiplyScalar(0.72 + rnd() * 0.62),
			);
			pen.flow = n;
			pen.long = H * 0.34;
			const A = ring(H * 0.0035, -thick * 0.6);
			const B = ring(H * 0.0035, thick * 1.1);
			const C = ring(H * 0.0035 + thick * 0.42, thick * 1.38);
			pen.face(C, n);
			const c0 = pen.hue;
			for (let k = 0; k < A.length; k++) {
				const j = (k + 1) % A.length;
				const o = V().addVectors(A[k], A[j]).multiplyScalar(0.5).sub(mid);
				pen.hue = lip.clone().multiplyScalar(0.7 + rnd() * 0.35);
				pen.face([B[k], B[j], C[j], C[k]], o.clone().addScaledVector(n, size));
				pen.hue = c0.clone().multiplyScalar(0.6);
				pen.face([A[k], A[j], B[j], B[k]], o);
			}
			if (size > H * 0.05) {
				const r = H * 0.008;
				const [x, y] = side(n);
				for (const p of ring(
					H * 0.0035 + thick * 0.42 + r * 2.6,
					thick * 1.38,
				)) {
					/* a bolt: five faces that lean, no more is seen of it */
					const top = p.clone().addScaledVector(n, r * 0.9);
					pen.hue = bolt;
					const R = Array.from({ length: 5 }, (_, z) =>
						p
							.clone()
							.addScaledVector(x, Math.cos(z * 1.2566) * r)
							.addScaledVector(y, Math.sin(z * 1.2566) * r),
					);
					for (let z = 0; z < 5; z++) {
						pen.face(
							[R[z], R[(z + 1) % 5], top],
							V()
								.addVectors(R[z], R[(z + 1) % 5])
								.multiplyScalar(0.5)
								.sub(p)
								.addScaledVector(n, r),
						);
					}
				}
			}
		});
	});
	// where the body turns sharply a flange stands out past it: this is what the
	// outline gets
	const flange = [...by]
		.filter(([, l]) => l.length === 2 && N[l[0]].dot(N[l[1]]) < 0.62)
		.map(([q, l]) => {
			const [a, b] = q.split(",").map(Number);
			return {
				a,
				b,
				l,
				o: V().addVectors(N[l[0]], N[l[1]]).normalize(),
				len: m.p[a].distanceTo(m.p[b]),
			};
		})
		.filter((e) => e.len > H * 0.07 && e.o.y > -0.25)
		.sort((x, y) => y.len - x.len)
		.slice(0, 26);
	for (const e of flange) {
		const a = m.p[e.a];
		const b = m.p[e.b];
		const w = src.weights(src.nearest(a.clone().lerp(b, 0.5)));
		const ax = V().subVectors(b, a).normalize();
		const [T, X] = [V().crossVectors(ax, e.o).normalize(), e.o];
		s.part("flange", src.name(strongest(w)), 1500, () => {
			s.as(K.slab, rnd() * 0.7);
			const pen = src.pen(
				s,
				w,
				M.steel,
				dark.clone().multiplyScalar(0.9 + rnd() * 0.5),
			);
			pen.flow = e.o;
			pen.long = H * 0.3;
			const up = H * (0.03 + 0.022 * rnd());
			const t = H * 0.01;
			const P = (u: number, h: number, k: number) =>
				a
					.clone()
					.addScaledVector(ax, u)
					.addScaledVector(X, h)
					.addScaledVector(T, k * t);
			const l = e.len;
			const top = [
				[l * 0.02, up * 0.2],
				[l * 0.1, up],
				[l * 0.9, up],
				[l * 0.98, up * 0.2],
			];
			for (const k of [1, -1]) {
				pen.face(
					[
						P(top[0][0], -th, k),
						...top.map(([u, h]) => P(u, h, k)),
						P(top[3][0], -th, k),
					],
					T.clone().multiplyScalar(k),
				);
			}
			pen.hue = lip;
			for (let i = 0; i < 3; i++) {
				pen.face(
					[
						P(top[i][0], top[i][1], 1),
						P(top[i + 1][0], top[i + 1][1], 1),
						P(top[i + 1][0], top[i + 1][1], -1),
						P(top[i][0], top[i][1], -1),
					],
					X,
				);
			}
			pen.hue = bolt;
			for (let u = l * 0.18; u < l * 0.86; u += H * 0.06) {
				for (const k of [1, -1]) {
					const c = P(u, up * 0.55, k * 1.5);
					const r = H * 0.007;
					pen.face(
						[
							[1, 1],
							[1, -1],
							[-1, -1],
							[-1, 1],
						].map(([x, y]) =>
							c
								.clone()
								.addScaledVector(ax, x * r)
								.addScaledVector(X, y * r),
						),
						T.clone().multiplyScalar(k),
					);
				}
			}
		});
	}
	// the ground has gone from under it in slabs
	if (!nature.deep) {
		for (const o of nature.soles) {
			const b = src.bone(o.bone);
			const f = V(...o.at).applyMatrix4(src.back([[b, 1]]).invert());
			const R = Math.max(o.half[0], o.half[1]) + H * 0.045;
			const n = 6;
			for (let k = 0; k < n; k++) {
				const a = (k / n) * Math.PI * 2 + rnd() * 0.25;
				const c = Math.cos(a);
				const z = Math.sin(a);
				const long = H * (0.15 + rnd() * 0.12);
				const wide = ((Math.PI * 2 * R) / n) * (1.05 + rnd() * 0.3);
				const up = 0.42 + rnd() * 0.38;
				const out = V(c * Math.cos(up), Math.sin(up), z * Math.cos(up));
				const across = V(-z, 0, c);
				const face = V().crossVectors(across, out).normalize();
				if (face.y < 0) {
					face.negate();
				}
				const e0 = V(f.x + c * R * 0.85, -H * 0.02, f.z + z * R * 0.85);
				s.as(K.slab, 0.15 + rnd() * 0.6);
				s.part("ground slab", "root", 1500, () => {
					const pen = src.pen(s, [[0, 1]], M.earth, col(0xffffff));
					pen.flow = V(0, -1, 0);
					pen.long = H * 0.22;
					const tk = H * 0.045;
					const P = (l: number, x: number, h: number) =>
						e0
							.clone()
							.addScaledVector(out, l * long)
							.addScaledVector(across, x * wide * 0.5)
							.addScaledVector(face, h * tk);
					const j = rnd() * 0.3;
					const t = [
						P(0, -1, 0),
						P(0, 1, 0),
						P(1 - j, 0.8, 0),
						P(1, -0.1, 0),
						P(0.8, -0.9, 0),
					];
					const d = [
						P(0, -1, -1),
						P(0, 1, -1),
						P(0.96 - j, 0.74, -1),
						P(0.95, -0.12, -1),
						P(0.76, -0.82, -1),
					];
					pen.face(t, face, { open: 1 });
					pen.face(d, face.clone().negate(), { open: 0 });
					const m = P(0.5, 0, -0.5);
					for (let i = 0; i < 5; i++) {
						const q = (i + 1) % 5;
						pen.face(
							[t[i], t[q], d[q], d[i]],
							V().addVectors(t[i], d[q]).multiplyScalar(0.5).sub(m),
							{ open: 0 },
						);
					}
				});
			}
		}
	}
	return done(s);
}
/**
 * Folded out of one printed sheet, the way a hand would do it: everything about
 * it that was round is now a crease. White where the folds have worn, with tabs
 * that were never glued down and light coming through it.
 */
export function paperKit(src: Posed): Kit {
	if (src.nature.sheets) {
		return src.nature.sheets(src);
	}
	const { H, rnd } = src;
	const s = src.sculpt();
	const m = fewer(skinOf(src, H * 0.07), nature0(src).folds ?? 330);
	const mid = (src.box.min.z + src.box.max.z) / 2;
	for (const p of m.p) {
		p.y = Math.max(-(src.nature.deep ?? 0), p.y);
		p.z = mid + (p.z - mid) * 0.86;
	}
	const held = m.p.map((p) => src.weights(src.nearest(p)));
	const N = m.t.map((t) => norm(m, t));
	s.as(K.body);
	const put = (
		pts: THREE.Vector3[],
		w: W[],
		n: THREE.Vector3,
		tone: number,
		spin: number,
	) => {
		const c = pts
			.reduce((a, p) => a.add(p), V())
			.multiplyScalar(1 / pts.length);
		const x = V(Math.cos(spin), 0, 0).addScaledVector(
			V(0, 1, 0),
			Math.sin(spin),
		);
		x.addScaledVector(n, -x.dot(n)).normalize();
		const y = V().crossVectors(n, x);
		const hue = col(0xe9e4d4).multiplyScalar(tone);
		const f = (p: THREE.Vector3) => V(p.dot(x) + spin * 7, p.dot(y), 0);
		let wc: W = w[0];
		const ids = pts.map((p, i) =>
			src
				.pen(s, w[i], M.paper, hue)
				.dot(p, n, { flow: f(p), raw: true, open: 0.12 }),
		);
		{
			const k = new Map<number, number>();
			for (const l of w) {
				for (const [b, v] of l) {
					k.set(b, (k.get(b) ?? 0) + v / w.length);
				}
			}
			wc = [...k].sort((a, b) => b[1] - a[1]).slice(0, 4);
		}
		const ic = src
			.pen(s, wc, M.paper, hue)
			.dot(c, n, { flow: f(c), raw: true, open: 1 });
		for (let i = 0; i < ids.length; i++) {
			s.faces(ids[i], ids[(i + 1) % ids.length], ic);
		}
	};
	s.part("folded", "root", 0.4, () =>
		m.t.forEach((t, i) =>
			put(
				t.map((v) => m.p[v]),
				t.map((v) => held[v]),
				N[i],
				0.8 + 0.16 * N[i].y - 0.1 * N[i].x + 0.08 * rnd(),
				rnd() * 0.5 - 0.25,
			),
		),
	);
	// tabs, along folds that stick out
	const by = new Map<string, number[]>();
	m.t.forEach((t, i) => {
		for (let k = 0; k < 3; k++) {
			const a = t[k];
			const b = t[(k + 1) % 3];
			const q = a < b ? `${a},${b}` : `${b},${a}`;
			const l = by.get(q);
			if (l) {
				l.push(i);
			} else {
				by.set(q, [i]);
			}
		}
	});
	const tabs = [...by]
		.filter(([, l]) => l.length === 2 && N[l[0]].dot(N[l[1]]) < 0.72)
		.map(([q, l]) => {
			const [a, b] = q.split(",").map(Number);
			return {
				a,
				b,
				o: V().addVectors(N[l[0]], N[l[1]]).normalize(),
				n: N[l[0]],
				len: m.p[a].distanceTo(m.p[b]),
			};
		})
		.filter((e) => e.len > H * 0.09 && e.o.y > -0.1)
		.sort((x, y) => y.len - x.len)
		.slice(0, 26);
	for (const e of tabs) {
		const a = m.p[e.a];
		const b = m.p[e.b];
		const up = H * (0.05 + 0.06 * rnd());
		const lean = e.o
			.clone()
			.addScaledVector(e.n, 0.5 * rnd())
			.normalize();
		const p = [
			a,
			b,
			b.clone().lerp(a, 0.22).addScaledVector(lean, up),
			a
				.clone()
				.lerp(b, 0.16 + 0.2 * rnd())
				.addScaledVector(lean, up * (0.6 + 0.5 * rnd())),
		];
		const n = V().crossVectors(V().subVectors(b, a), lean).normalize();
		s.part("tab", src.name(held[e.a][0][0]), 0.4, () =>
			put(p, [held[e.a], held[e.b], held[e.b], held[e.a]], n, 0.97, 0.1),
		);
	}
	src.nature.laid?.(s);
	return done(s);
}
const nature0 = (src: Posed) => src.nature;

// ---- fire, water, breath
/**
 * One fire, not many: a mane of it off the top and the back, great tongues
 * first and small ones between, all blown the same way. What is burning stays
 * black in front of it.
 */
export function fireKit(src: Posed): Kit {
	const { H, rnd } = src;
	const s = src.sculpt();
	const own = src.nature.fire;
	const S = Math.min(H, 0.55 * H + 0.28 * src.L) * (own?.scale ?? 1);
	/*
	 * it stands behind what is burning, so that what is burning is a black shape
	 * in front of it
	 */
	const tongue = (i: number, long: number, fat: number, back0 = 0.1) => {
		const p = src.at(i);
		const n = src.out(i);
		const seed = rnd();
		s.as(K.flame, seed);
		const pen = src.pen(
			s,
			src.weights(i),
			M.flame,
			new THREE.Color(1, 1, 1).multiplyScalar(fat),
		);
		const R = 6;
		const ts = [0, 0.05, 0.13, 0.26, 0.42, 0.56, 0.64, 0.74, 0.87, 1];
		const N = ts.length - 1;
		const id: number[][] = [];
		for (let t = 0; t <= N; t++) {
			id.push(
				Array.from({ length: R }, (_, k) => {
					const a = (k / R) * Math.PI * 2;
					const d = V(Math.cos(a), 0, Math.sin(a) * 0.72);
					return pen.dot(
						p
							.clone()
							.addScaledVector(n, -0.03 * S)
							.add(V(0.02 * S, 0, -back0 * S)),
						d,
						{ flow: d.clone().multiplyScalar(fat), raw: true, t: ts[t], long },
					);
				}),
			);
		}
		for (let t = 0; t < N; t++) {
			for (let k = 0; k < R; k++) {
				const j = (k + 1) % R;
				s.faces(
					id[t][k],
					id[t + 1][k],
					id[t + 1][j],
					id[t][k],
					id[t + 1][j],
					id[t][j],
				);
			}
		}
	};
	const back = (p: THREE.Vector3, n: THREE.Vector3) =>
		(!own?.from || own.from(p.x, p.y, p.z)) &&
		((n.y > 0.45 && n.z < 0.45) ||
			(n.x > 0.6 && n.y > 0) ||
			(n.z < -0.25 && n.y > 0.1));
	/*
	 * as many as there is room for: a boiler has more tops than a wolf, and is
	 * not more on fire
	 */
	const some = (
		gap: number,
		most: number,
		ok: Parameters<Posed["spread"]>[1],
		rank: (p: THREE.Vector3) => number,
	) => {
		let l = src.spread(gap, ok, rank);
		while (l.length > most) {
			l = src.spread((gap *= Math.sqrt(l.length / most) * 1.02), ok, rank);
		}
		return l;
	};
	const k = (src.small ? 0.42 : 1) * (own?.many ?? 1);
	const big = some(
		S * 0.175,
		26 * k,
		(p, n) => back(p, n) && p.y > H * 0.42,
		(p) => -p.y - 0.25 * p.x,
	);
	for (const i of big) {
		tongue(
			i,
			S * (0.34 + 0.4 * rnd()) * (0.65 + 0.5 * smooth(0.3, 1, src.at(i).y / H)),
			0.95 + 0.45 * rnd(),
		);
	}
	const mid = some(
		S * 0.135,
		42 * k,
		(p, n) => back(p, n) && p.y > H * 0.2,
		(p) => -p.y,
	);
	for (const i of mid) {
		tongue(i, S * (0.14 + 0.26 * rnd()), 1.05);
	}
	for (const i of src
		.spread(
			S * 0.17,
			(p, n) => n.z > 0.1 && p.y > H * 0.08 && p.y < H * 0.8,
			() => rnd(),
		)
		.slice(0, 7)) {
		tongue(i, S * (0.05 + 0.06 * rnd()), 0.9, 0);
	}
	return done(s);
}
/** Ropes of water off every low edge, down to a pool that it stands in. */
export function dripKit(src: Posed): Kit {
	const { H, L, D, rnd, box } = src;
	const s = src.sculpt();
	const low = src.spread(
		H * 0.068,
		(p, n) => n.y < 0.1 && p.y > H * 0.26,
		() => rnd(),
	);
	for (const i of low.slice(0, src.small ? 34 : 64)) {
		const p = src.at(i);
		const long = H * (0.06 + 0.7 * rnd() ** 2.4);
		s.as(K.drip, rnd());
		const pen = src.pen(s, src.weights(i), M.water, col(0x5f7f8c));
		const ts = [0, 0.1, 0.24, 0.5, 0.64, 0.72, 0.795, 0.8, 0.86, 0.94, 1];
		const S = 4;
		const id = ts.map((t) =>
			Array.from({ length: S }, (_, k) => {
				const a = (k / S) * Math.PI * 2;
				const d = V(Math.cos(a), 0, Math.sin(a));
				return pen.dot(p, d, {
					flow: d.clone().multiplyScalar(H / 2.4),
					raw: true,
					t,
					long,
				});
			}),
		);
		for (let t = 0; t + 1 < ts.length; t++) {
			if (t === 6) {
				continue;
			}
			for (let k = 0; k < S; k++) {
				const j = (k + 1) % S;
				s.faces(
					id[t][k],
					id[t + 1][j],
					id[t + 1][k],
					id[t][k],
					id[t][j],
					id[t + 1][j],
				);
			}
		}
	}
	// the pool: thick at its edge, and not round
	if (src.nature.deep) {
		return done(s);
	}
	s.as(9 as never, 0);
	/*
	 * the road comes down off the hill where its tail begins: no water there, or
	 * the words are under it
	 */
	const land = src.nature.noun === "hill";
	const c = V(land ? 0.6 : (box.min.x + box.max.x) / 2, 0, 0);
	const half = land ? 10.6 : L * 0.6;
	const N = 64;
	const R = (a: number) =>
		1 +
		0.11 * Math.sin(a * 3 + 1) +
		0.1 * Math.sin(a * 5 + 2) +
		0.06 * Math.sin(a * 9);
	const pen = src.pen(s, [[0, 1]], M.water, col(0x4a636e));
	pen.t = 0;
	pen.long = c.x;
	const ring = (k: number, y: number) =>
		Array.from({ length: N }, (_, i) => {
			const a = (i / N) * Math.PI * 2;
			return V(
				c.x + Math.cos(a) * half * R(a) * k,
				y,
				Math.sin(a) * (D * 0.55 + H * 0.22) * R(a) * k,
			);
		});
	const A = ring(1, 0.0);
	const B = ring(0.955, H * 0.02);
	const E = ring(0.5, H * 0.018);
	const mid = pen.dot(V(c.x, H * 0.018, 0), V(0, 1, 0));
	const a = A.map((p) => pen.dot(p, V(p.x - c.x, 0.4, p.z).normalize()));
	const b = B.map((p) =>
		pen.dot(p, V((p.x - c.x) * 0.4, 1, p.z * 0.4).normalize()),
	);
	const e = E.map((p) => pen.dot(p, V(0, 1, 0)));
	for (let i = 0; i < N; i++) {
		const j = (i + 1) % N;
		s.faces(
			a[i],
			b[i],
			b[j],
			a[i],
			b[j],
			a[j],
			b[i],
			e[i],
			e[j],
			b[i],
			e[j],
			b[j],
			e[i],
			mid,
			e[j],
		);
	}
	return done(s);
}
/**
 * Smoke, steam or breath: one rope of it, that twists as it goes, rolls over
 * itself, widens and comes to rags.
 */
export function puffKit(src: Posed, from: "top" | "mouth"): Kit {
	const { H, rnd, nature } = src;
	const s = src.sculpt();
	const m = nature.mouth;
	const mb = src.bone(m.bone);
	const tops = src
		.spread(
			H * 0.3,
			(p, o) => o.y > 0.3 && p.y > H * 0.55,
			(p) => -p.y,
		)
		.slice(0, src.small ? 1 : 3);
	const n = from === "top" ? tops.length : 1;
	for (let i = 0; i < n; i++) {
		const at =
			from === "top"
				? src.at(tops[i])
				: V(...m.at).applyMatrix4(src.back([[mb, 1]]).invert());
		const w: W = from === "top" ? src.weights(tops[i]) : [[mb, 1]];
		s.as(K.plume, (i * 0.37 + 0.2 * rnd()) % 1);
		const pen = src.pen(s, w, M.smoke, new THREE.Color(1, 1, 1));
		const size =
			H *
			(from === "top" ? (i ? 0.052 : 0.08) * (nature.fire?.scale ?? 1) : 0.05);
		const N = 26;
		const R = 14;
		const ids: number[][] = [];
		for (let t = 0; t <= N; t++) {
			ids.push(
				Array.from({ length: R + 1 }, (_, k) => {
					const a = (k / R) * Math.PI * 2;
					const d = V(Math.cos(a), 0, Math.sin(a));
					return pen.dot(at, d.clone().addScaledVector(V(0, 1, 0), 0.25), {
						flow: d,
						raw: true,
						t: t / N,
						long: size,
					});
				}),
			);
		}
		for (let t = 0; t < N; t++) {
			for (let k = 0; k < R; k++) {
				s.faces(
					ids[t][k],
					ids[t + 1][k],
					ids[t + 1][k + 1],
					ids[t][k],
					ids[t + 1][k + 1],
					ids[t][k + 1],
				);
			}
		}
	}
	return done(s);
}
/**
 * Kind: birds come down and sit on it. They only do that on something that will
 * not move against them.
 */
export function birdKit(src: Posed): Kit {
	const { H, rnd } = src;
	const s = src.sculpt();
	const z = H * 0.075;
	let c = 0;
	for (const i of src
		.spread(
			H * 0.115,
			(p, n) => n.y > 0.45 && p.y > H * 0.3,
			(p) => -p.y + (rnd() - 0.5) * H * 0.5,
		)
		.slice(0, 13)) {
		const at = src.at(i).add(V(0, z * 0.1, 0));
		const w = src.weights(i);
		const seed = rnd();
		s.as(K.bird, seed);
		const face = rnd() * 6.28;
		const X = V(Math.cos(face), 0, Math.sin(face));
		const Z = V(-X.z, 0, X.x);
		const Y = V(0, 1, 0);
		const hue =
			c++ % 4 === 0
				? col(0xd9d6cc)
				: col(0x23262b).multiplyScalar(0.7 + rnd() * 0.8);
		const pen = src.pen(s, w, M.leaf, hue);
		pen.flow = V(0.9 + rnd(), 1.3 + rnd(), -0.8 - rnd()).multiplyScalar(H);
		const P = (x: number, y: number, q: number) =>
			at
				.clone()
				.addScaledVector(X, x * z)
				.addScaledVector(Y, y * z)
				.addScaledVector(Z, q * z);
		const hull = (rings: [number, number, number, number][]) => {
			const R = rings.map(([x, y, r, h]) =>
				Array.from({ length: 6 }, (_, k) =>
					P(x, y + Math.sin(k * 1.0472) * h, Math.cos(k * 1.0472) * r),
				),
			);
			for (let a = 0; a + 1 < R.length; a++) {
				for (let k = 0; k < 6; k++) {
					const j = (k + 1) % 6;
					const o = V()
						.addVectors(R[a][k], R[a + 1][j])
						.multiplyScalar(0.5)
						.sub(
							P(
								(rings[a][0] + rings[a + 1][0]) / 2,
								(rings[a][1] + rings[a + 1][1]) / 2,
								0,
							),
						);
					pen.face([R[a][k], R[a][j], R[a + 1][j], R[a + 1][k]], o);
				}
			}
		};
		const head = 0.78 + 0.12 * rnd();
		hull([
			[-0.62, 0.2, 0.02, 0.02],
			[-0.42, 0.3, 0.17, 0.15],
			[-0.05, 0.42, 0.28, 0.27],
			[0.28, 0.58, 0.22, 0.24],
			[0.42, head - 0.02, 0.15, 0.17],
			[0.56, head + 0.02, 0.13, 0.13],
			[0.66, head - 0.01, 0.05, 0.05],
		]);
		pen.hue = col(0xb5803a);
		hull([
			[0.64, head, 0.045, 0.045],
			[0.9, head - 0.05, 0.005, 0.005],
		]);
		pen.hue = hue.clone().multiplyScalar(0.7);
		pen.face(
			[
				P(-0.35, 0.36, 0.1),
				P(-0.35, 0.36, -0.1),
				P(-1.2, 0.1, -0.13),
				P(-1.2, 0.1, 0.13),
			],
			Y,
		);
		for (const k of [1, -1]) {
			pen.face(
				[
					P(0.2, 0.62, 0.24 * k),
					P(0.1, 0.28, 0.3 * k),
					P(-0.75, 0.24, 0.1 * k),
					P(-0.3, 0.55, 0.26 * k),
				],
				Z.clone().multiplyScalar(k),
			);
		}
		pen.hue = col(0x6a4a2a);
		for (const k of [1, -1]) {
			pen.face(
				[
					P(0.0, 0.2, 0.08 * k),
					P(0.05, 0.2, 0.08 * k),
					P(0.05, -0.1, 0.09 * k),
					P(0.0, -0.1, 0.09 * k),
				],
				Z,
			);
		}
	}
	return done(s);
}
