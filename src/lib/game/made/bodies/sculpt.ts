// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Bodies made of numbers. Muscles and bones are laid down as rounded solids
 * that melt into each other, a skin is pulled over them once (surface nets),
 * hard parts are bolted on as flat sided blocks, and everything ends as one
 * skinned mesh: one draw, one shadow. No file is loaded.
 */
import * as THREE from "three";
import { thinned } from "./thin";
export type P3 = readonly [number, number, number];
/** What a surface is made of, told to `heavy.ts`. */
export const M = {
	/**
	 * Water that stands up. `grow` y is how white it breaks, z how much light
	 * lies behind it.
	 */
	flood: 60,
	/** What the hill is under its land, and what it sees with. */
	hide: 61,
	eye: 62,
	concrete: 0,
	iron: 1,
	lacquer: 2,
	fur: 3,
	cloth: 4,
	bone: 5,
	pitch: 6,
	brass: 7,
	leather: 8,
	ice: 9,
	paper: 10,
	flame: 11,
	water: 12,
	smoke: 13,
	earth: 14,
	steel: 15,
	feather: 16,
	horn: 17,
	cast: 18,
	/** Riders only, from here on: seen from close by. */
	skin: 19,
	hair: 20,
	wool: 21,
	satin: 22,
	net: 23,
	/** What beasts are made of. */
	rock: 30,
	wood: 31,
	tile: 32,
	lamp: 33,
	mossy: 34,
	ember: 35,
	wing: 36,
	gel: 37,
	leaf: 38,
	mask: 39,
	/**
	 * Not people (`heroes/stuff.ts`): paint on steel, light, turned wood,
	 * burnished steel, a printed page (its flow is where on the page), horn with
	 * a light in it.
	 */
	enamel: 40,
	glow: 41,
	timber: 42,
	plate: 43,
	page: 44,
	litHorn: 45,
	/**
	 * A lamp with a hot middle, ink, skin from the deep, feathers, a pelt, old
	 * glaze.
	 */
	bulb: 46,
	ink: 47,
	slick: 48,
	plume: 49,
	pelt: 50,
	glaze: 51,
} as const;
/**
 * What the states may do with a point (`grow.x`): the body itself, hair and
 * small feathers, big feathers, and what a state adds.
 */
export const K = {
	body: 0,
	hair: 1,
	flight: 2,
	crystal: 3,
	hull: 4,
	flame: 5,
	drip: 6,
	puff: 7,
	slab: 8,
	plume: 10,
	bird: 11,
} as const;
/**
 * Something that can come off: where it sits in the index, the joint it hangs
 * on, its middle and half size at rest, and what it weighs. For the physics.
 */
export interface Part {
	name: string;
	bone: string;
	start: number;
	count: number;
	at: P3;
	half: P3;
	kg: number;
}
export interface Joint {
	name: string;
	at: P3;
	up?: string;
}
interface Solid {
	bone: number;
	k: number;
	cut: boolean;
	mat: number;
	hue: THREE.Color;
	box: THREE.Box3;
	d: (x: number, y: number, z: number) => number;
}
const c3 = (h: number) => new THREE.Color().setHex(h, THREE.SRGBColorSpace);
export const rng = (seed: number) => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export interface Spot {
	p: THREE.Vector3;
	n: THREE.Vector3;
	c: THREE.Color;
	w: [number, number][];
	f: THREE.Vector3;
}
/**
 * Numbers that go on for ever without the rubbish that a plain list of a
 * million of them leaves behind.
 */
class Row {
	a = new Float32Array(4096);
	length = 0;
	room(k: number) {
		if (this.length + k > this.a.length) {
			const b = new Float32Array(this.a.length * 2);
			b.set(this.a);
			this.a = b;
		}
		return this.a;
	}
}
export class Sculpt {
	readonly joints: Joint[];
	private ix = new Map<string, number>();
	private solids: Solid[] = [];
	private mat = 0;
	private hue = c3(0x808080);
	private pos = new Row();
	private nor = new Row();
	private col = new Row();
	private surf = new Row();
	private flow = new Row();
	private si = new Row();
	private sw = new Row();
	private idx: number[] = [];
	private gro = new Row();
	readonly parts: Part[] = [];
	private kind = 0;
	private seed = 0;
	constructor(joints: Joint[]) {
		this.joints = joints;
		joints.forEach((j, i) => this.ix.set(j.name, i));
	}
	bone(n: string) {
		const i = this.ix.get(n);
		if (i === undefined) {
			throw new Error(`no joint ${n}`);
		}
		return i;
	}
	/**
	 * Everything `f` lays down can come off as one piece. `dense` is kilograms a
	 * cubic metre of the box round it.
	 */
	part(name: string, bone: string, dense: number, f: () => void) {
		const start = this.idx.length;
		const v0 = this.pos.length;
		f();
		const b = new THREE.Box3();
		const v = new THREE.Vector3();
		for (let i = v0; i < this.pos.length; i += 3) {
			b.expandByPoint(v.fromArray(this.pos.a, i));
		}
		if (b.isEmpty()) {
			return this;
		}
		const c = b.getCenter(new THREE.Vector3());
		const h = b.getSize(v).multiplyScalar(0.5);
		this.parts.push({
			name,
			bone,
			start,
			count: this.idx.length - start,
			at: [c.x, c.y, c.z],
			half: [h.x, h.y, h.z],
			kg: +(
				dense *
				8 *
				Math.max(h.x, 0.01) *
				Math.max(h.y, 0.01) *
				Math.max(h.z, 0.01)
			).toFixed(2),
		});
		return this;
	}
	/**
	 * What the states may do with the next points. `seed` tells one from its
	 * neighbour.
	 */
	as(kind: number, seed = 0) {
		this.kind = kind;
		this.seed = seed;
		return this;
	}
	/** Hair of five faces after all, for the few that are looked at. */
	whole = false;
	/** What the next parts are made of. */
	of(mat: number, hue: number) {
		this.mat = mat;
		this.hue = c3(hue);
		return this;
	}
	/** Everything after this is laid down so much further along and higher. */
	shift(x: number, y: number) {
		this.ox = x;
		this.oy = y;
		return this;
	}
	private ox = 0;
	private oy = 0;
	private solid(
		bone: string,
		k: number,
		cut: boolean,
		lo0: P3,
		hi0: P3,
		d0: Solid["d"],
	) {
		const { ox, oy } = this;
		const lo: P3 = [lo0[0] + ox, lo0[1] + oy, lo0[2]];
		const hi: P3 = [hi0[0] + ox, hi0[1] + oy, hi0[2]];
		const d: Solid["d"] = ox || oy ? (x, y, z) => d0(x - ox, y - oy, z) : d0;
		this.solids.push({
			bone: this.bone(bone),
			k,
			cut,
			mat: this.mat,
			hue: this.hue,
			d,
			box: new THREE.Box3(new THREE.Vector3(...lo), new THREE.Vector3(...hi)),
		});
		return this;
	}
	/** A rounded rod that may taper. `flat` squashes it along z. */
	rod(
		bone: string,
		a: P3,
		b: P3,
		ra: number,
		rb: number,
		k = 0.1,
		cut = false,
	) {
		const ax = b[0] - a[0];
		const ay = b[1] - a[1];
		const az = b[2] - a[2];
		const l2 = ax * ax + ay * ay + az * az || 1e-6;
		const r = Math.max(ra, rb);
		return this.solid(
			bone,
			k,
			cut,
			[
				Math.min(a[0], b[0]) - r,
				Math.min(a[1], b[1]) - r,
				Math.min(a[2], b[2]) - r,
			],
			[
				Math.max(a[0], b[0]) + r,
				Math.max(a[1], b[1]) + r,
				Math.max(a[2], b[2]) + r,
			],
			(x, y, z) => {
				const px = x - a[0];
				const py = y - a[1];
				const pz = z - a[2];
				const t = clamp((px * ax + py * ay + pz * az) / l2);
				const qx = px - ax * t;
				const qy = py - ay * t;
				const qz = pz - az * t;
				return Math.sqrt(qx * qx + qy * qy + qz * qz) - (ra + (rb - ra) * t);
			},
		);
	}
	/** An egg, turned by `rot` (z, then y, then x). */
	egg(bone: string, c: P3, r: P3, rot: P3 = [0, 0, 0], k = 0.12, cut = false) {
		const q = new THREE.Matrix4()
			.makeRotationFromEuler(new THREE.Euler(...rot))
			.invert().elements;
		const R = Math.max(...r);
		const least = Math.min(...r);
		return this.solid(
			bone,
			k,
			cut,
			[c[0] - R, c[1] - R, c[2] - R],
			[c[0] + R, c[1] + R, c[2] + R],
			(x, y, z) => {
				const px = x - c[0];
				const py = y - c[1];
				const pz = z - c[2];
				const X = (q[0] * px + q[4] * py + q[8] * pz) / r[0];
				const Y = (q[1] * px + q[5] * py + q[9] * pz) / r[1];
				const Z = (q[2] * px + q[6] * py + q[10] * pz) / r[2];
				const l = Math.sqrt(X * X + Y * Y + Z * Z);
				const gx = X / r[0];
				const gy = Y / r[1];
				const gz = Z / r[2];
				const g = Math.sqrt(gx * gx + gy * gy + gz * gz);
				return g < 1e-5 ? -least : (l * (l - 1)) / g;
			},
		);
	}
	/** A block with its edges taken off by `round`. */
	slab(
		bone: string,
		c: P3,
		half: P3,
		rot: P3 = [0, 0, 0],
		round = 0.03,
		k = 0.03,
		cut = false,
	) {
		const q = new THREE.Matrix4()
			.makeRotationFromEuler(new THREE.Euler(...rot))
			.invert().elements;
		const R = Math.hypot(...half);
		return this.solid(
			bone,
			k,
			cut,
			[c[0] - R, c[1] - R, c[2] - R],
			[c[0] + R, c[1] + R, c[2] + R],
			(x, y, z) => {
				const px = x - c[0];
				const py = y - c[1];
				const pz = z - c[2];
				const X = Math.abs(q[0] * px + q[4] * py + q[8] * pz) - half[0] + round;
				const Y = Math.abs(q[1] * px + q[5] * py + q[9] * pz) - half[1] + round;
				const Z =
					Math.abs(q[2] * px + q[6] * py + q[10] * pz) - half[2] + round;
				const mx = Math.max(X, 0);
				const my = Math.max(Y, 0);
				const mz = Math.max(Z, 0);
				return (
					Math.sqrt(mx * mx + my * my + mz * mz) +
					Math.min(Math.max(X, Y, Z), 0) -
					round
				);
			},
		);
	}
	/**
	 * Both sides at once: `f` is called with 1 and -1, for z, and the ending of
	 * the joint's name.
	 */
	both(f: (s: 1 | -1, n: "R" | "L") => void) {
		f(1, "R");
		f(-1, "L");
		return this;
	}
	private field(S: Solid[], x: number, y: number, z: number) {
		let d = 9;
		for (const s of S) {
			const e = s.d(x, y, z);
			if (s.cut) {
				const h = clamp(0.5 - (0.5 * (d + e)) / s.k);
				d = d + (-e - d) * h + s.k * h * (1 - h);
			} else {
				const h = clamp(0.5 + (0.5 * (d - e)) / s.k);
				d = d + (e - d) * h - s.k * h * (1 - h);
			}
		}
		return d;
	}
	/**
	 * Pull a skin over every solid laid since the last time. `cell` is the size
	 * of a face. `drift` is which way hair, brush marks and folds run, at a point
	 * with this normal.
	 */
	skin(
		cell: number,
		drift: (p: THREE.Vector3, n: THREE.Vector3) => THREE.Vector3 = () =>
			new THREE.Vector3(1, 0, 0),
		rough: number | ((x: number, y: number, z: number) => number) = 0,
		melt = 0.05,
		shade = 0.16,
	) {
		const S = this.solids;
		this.solids = [];
		if (!S.length) {
			return this;
		}
		this.last = S;
		this.lastMelt = melt;
		const bump =
			typeof rough === "function"
				? rough
				: rough
					? (x: number, y: number, z: number) =>
							rough *
							(Math.sin(x * 9.1 + z * 3) *
								Math.sin(y * 8.3 + 1) *
								Math.sin(z * 9.7 + 2))
					: null;
		this.lastBump = typeof rough === "function" ? rough : null;
		const b = new THREE.Box3();
		for (const s of S) {
			if (!s.cut) {
				b.union(s.box);
			}
		}
		b.expandByScalar(cell * 2.2);
		const n = [0, 1, 2].map(
			(i) =>
				Math.ceil((b.max.getComponent(i) - b.min.getComponent(i)) / cell) + 1,
		);
		const [nx, ny, nz] = n;
		const { x: bx, y: by, z: bz } = b.min;
		const g = new Float32Array(nx * ny * nz).fill(1);
		const nxy = nx * ny;
		// solids only near themselves, and points only near the skin: the grid is
		// cut in bricks, each brick asks only those that can reach it, and one
		// whose middle is further from the skin than its own corners is not looked
		// into
		const B = 5;
		const mx = Math.ceil(nx / B);
		const my = Math.ceil(ny / B);
		const mz = Math.ceil(nz / B);
		const lists = new Array<Solid[] | undefined>(mx * my * mz);
		const within = (
			s: Solid,
			x0: number,
			y0: number,
			z0: number,
			x1: number,
			y1: number,
			z1: number,
		) => {
			const lo = s.box.min;
			const hi = s.box.max;
			return (
				hi.x >= x0 &&
				lo.x <= x1 &&
				hi.y >= y0 &&
				lo.y <= y1 &&
				hi.z >= z0 &&
				lo.z <= z1
			);
		};
		let kmax = 0;
		for (const s of S) {
			kmax = Math.max(kmax, s.k);
		}
		const reach = cell * 2 + kmax;
		const wide = Math.max(reach, cell * 3 + 0.25);
		const skip =
			cell * (B - 1) * 0.5 * 1.7321 * 1.5 + cell * 2.5 + (bump ? 0.03 : 0);
		const h = (B - 1) * 0.5 * cell;
		for (let kk = 0; kk < mz; kk++) {
			for (let jj = 0; jj < my; jj++) {
				for (let ii = 0; ii < mx; ii++) {
					const x0 = bx + ii * B * cell;
					const y0 = by + jj * B * cell;
					const z0 = bz + kk * B * cell;
					const e = B * cell;
					const near = S.filter((s) =>
						within(
							s,
							x0 - reach,
							y0 - reach,
							z0 - reach,
							x0 + e + reach,
							y0 + e + reach,
							z0 + e + reach,
						),
					);
					if (!near.some((s) => !s.cut)) {
						continue;
					}
					const i0 = ii * B;
					const j0 = jj * B;
					const k0 = kk * B;
					const i1 = Math.min(nx, i0 + B);
					const j1 = Math.min(ny, j0 + B);
					const k1 = Math.min(nz, k0 + B);
					const mid = this.field(near, x0 + h, y0 + h, z0 + h);
					if (mid > skip) {
						continue;
					}
					if (mid < -skip) {
						for (let k = k0; k < k1; k++) {
							for (let j = j0; j < j1; j++) {
								g.fill(-1, i0 + nx * j + nxy * k, i1 + nx * j + nxy * k);
							}
						}
						continue;
					}
					lists[ii + mx * (jj + my * kk)] = S.filter((s) =>
						within(
							s,
							x0 - wide,
							y0 - wide,
							z0 - wide,
							x0 + e + wide,
							y0 + e + wide,
							z0 + e + wide,
						),
					);
					for (let k = k0; k < k1; k++) {
						for (let j = j0; j < j1; j++) {
							for (let i = i0; i < i1; i++) {
								const x = bx + i * cell;
								const y = by + j * cell;
								const z = bz + k * cell;
								g[i + nx * j + nxy * k] =
									this.field(near, x, y, z) + (bump ? bump(x, y, z) : 0);
							}
						}
					}
				}
			}
		}
		const vert = new Int32Array(nx * ny * nz).fill(-1);
		const base = this.pos.length / 3;
		let count = 0;
		const v = new THREE.Vector3();
		const nn = new THREE.Vector3();
		const tint = new THREE.Color();
		const COR = [0, 1, nx, nx + 1, nxy, nxy + 1, nxy + nx, nxy + nx + 1];
		const own = this.lastBump;
		const e = cell * 0.45;
		const rb = cell + 0.25;
		let near: Solid[] = [];
		const f = own
			? (x: number, y: number, z: number) =>
					this.field(near, x, y, z) + own(x, y, z)
			: (x: number, y: number, z: number) => this.field(near, x, y, z);
		const share = new Float64Array(this.joints.length);
		const touched: number[] = [];
		for (let k = 0; k + 1 < nz; k++) {
			for (let j = 0; j + 1 < ny; j++) {
				for (let ii = 0; ii < mx; ii++) {
					const list = lists[ii + mx * (((j / B) | 0) + my * ((k / B) | 0))];
					if (!list) {
						continue;
					}
					for (let i = ii * B; i < Math.min(nx - 1, ii * B + B); i++) {
						const o0 = i + nx * j + nxy * k;
						let mask = 0;
						for (let c = 0; c < 8; c++) {
							if (g[o0 + COR[c]] < 0) {
								mask |= 1 << c;
							}
						}
						if (mask === 0 || mask === 255) {
							continue;
						}
						let sx = 0;
						let sy = 0;
						let sz = 0;
						let m = 0;
						for (let c = 0; c < 8; c++) {
							for (let a = 1; a < 5; a <<= 1) {
								if (c & a) {
									continue;
								}
								const o = c | a;
								if (((mask >> c) & 1) === ((mask >> o) & 1)) {
									continue;
								}
								const d0 = g[o0 + COR[c]];
								const d1 = g[o0 + COR[o]];
								const t = d0 / (d0 - d1);
								sx += (c & 1) + (a === 1 ? t : 0);
								sy += ((c >> 1) & 1) + (a === 2 ? t : 0);
								sz += (c >> 2) + (a === 4 ? t : 0);
								m++;
							}
						}
						v.set(
							bx + (i + sx / m) * cell,
							by + (j + sy / m) * cell,
							bz + (k + sz / m) * cell,
						);
						near =
							list.length < 8
								? list
								: list.filter((s) =>
										within(
											s,
											v.x - rb,
											v.y - rb,
											v.z - rb,
											v.x + rb,
											v.y + rb,
											v.z + rb,
										),
									);
						nn.set(
							f(v.x + e, v.y, v.z) - f(v.x - e, v.y, v.z),
							f(v.x, v.y + e, v.z) - f(v.x, v.y - e, v.z),
							f(v.x, v.y, v.z + e) - f(v.x, v.y, v.z - e),
						).normalize();
						let tr = 0;
						let tg = 0;
						let tb = 0;
						let mine = 0;
						if (this.kin) {
							let b0 = 9;
							for (const s of near) {
								if (!s.cut) {
									const d = s.d(v.x, v.y, v.z);
									if (d < b0) {
										b0 = d;
										mine = this.kin[s.bone];
									}
								}
							}
						}
						let sum = 0;
						let mat = 0;
						let best = 9;
						for (const s of near) {
							if (s.cut) {
								continue;
							}
							const d = s.d(v.x, v.y, v.z);
							const hers = this.kin ? this.kin[s.bone] : 0;
							if (hers && hers !== mine) {
								continue;
							}
							const w = (d > 0 ? Math.exp(-d / melt) : 1) + 1e-6;
							if (share[s.bone] === 0) {
								touched.push(s.bone);
							}
							share[s.bone] += w;
							const wc =
								(d > 0 ? (d < 0.25 ? Math.exp(-d / 0.012) : 0) : 1) + 1e-9;
							tr += s.hue.r * wc;
							tg += s.hue.g * wc;
							tb += s.hue.b * wc;
							sum += wc;
							if (d < best) {
								best = d;
								mat = s.mat;
							}
						}
						tint.setRGB(tr / sum, tg / sum, tb / sum);
						const w = touched.map((q): [number, number] => [q, share[q]]);
						for (const q of touched) {
							share[q] = 0;
						}
						touched.length = 0;
						if (w.length > 1) {
							w.sort((p, q) => q[1] - p[1]);
						}
						if (w.length > 4) {
							w.length = 4;
						}
						// how closed in it is here: creases are dark
						const shut = clamp(
							f(v.x + nn.x * shade, v.y + nn.y * shade, v.z + nn.z * shade) /
								shade,
							0.0,
							1,
						);
						vert[o0] = base + count++;
						this.point(v, nn, tint, mat, 0.35 + 0.65 * shut, drift(v, nn), w);
					}
				}
			}
		}
		for (let k = 1; k + 1 < nz; k++) {
			for (let j = 1; j + 1 < ny; j++) {
				for (let i = 1; i + 1 < nx; i++) {
					if (
						!lists[((i / B) | 0) + mx * (((j / B) | 0) + my * ((k / B) | 0))]
					) {
						i += B - 1 - (i % B);
						continue;
					}
					const at = (i: number, j: number, k: number) => i + nx * j + nxy * k;
					const d0 = g[at(i, j, k)] < 0;
					for (let a = 0; a < 3; a++) {
						const d1 =
							g[
								at(
									i + (a === 0 ? 1 : 0),
									j + (a === 1 ? 1 : 0),
									k + (a === 2 ? 1 : 0),
								)
							] < 0;
						if (d0 === d1) {
							continue;
						}
						const q =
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
										];
						const [p0, p1, p2, p3] = q.map((x) => vert[x]);
						if (p0 < 0 || p1 < 0 || p2 < 0 || p3 < 0) {
							continue;
						}
						if (d0) {
							this.idx.push(p0, p1, p2, p0, p2, p3);
						} else {
							this.idx.push(p0, p2, p1, p0, p3, p2);
						}
					}
				}
			}
		}
		return this;
	}
	private kin: number[] | null = null;
	/**
	 * Which limb a joint belongs to, 0 for the trunk: a point on one limb is
	 * never held by another that happens to hang beside it.
	 */
	limbs(f: (name: string) => number) {
		this.kin = this.joints.map((j) => f(j.name));
		return this;
	}
	private last: Solid[] = [];
	private lastMelt = 0.05;
	private lastBump: ((x: number, y: number, z: number) => number) | null = null;
	/**
	 * A free point and a free face, for things made elsewhere (cloth, cords,
	 * seams).
	 */
	vert(
		p: THREE.Vector3,
		n: THREE.Vector3,
		w: [number, number][],
		flow: THREE.Vector3,
		open = 1,
		hue = this.hue,
		mat = this.mat,
	) {
		return this.point(p, n, hue, mat, open, flow, w);
	}
	tri(a: number, b: number, c: number) {
		const P = this.pos.a;
		const N = this.nor.a;
		const q = (i: number, k: number) => P[i * 3 + k];
		const ux = q(b, 0) - q(a, 0);
		const uy = q(b, 1) - q(a, 1);
		const uz = q(b, 2) - q(a, 2);
		const vx = q(c, 0) - q(a, 0);
		const vy = q(c, 1) - q(a, 1);
		const vz = q(c, 2) - q(a, 2);
		const m = (k: number) => N[a * 3 + k] + N[b * 3 + k] + N[c * 3 + k];
		/* turned so that it faces the way its corners say */
		if (
			(uy * vz - uz * vy) * m(0) +
				(uz * vx - ux * vz) * m(1) +
				(ux * vy - uy * vx) * m(2) <
			0
		) {
			this.idx.push(a, c, b);
		} else {
			this.idx.push(a, b, c);
		}
		return this;
	}
	private near: Set<number> | null = null;
	/**
	 * Throw things only at what these joints hold: a belt should not catch an
	 * arm.
	 */
	only(...names: string[]) {
		this.near = names.length ? new Set(names.map((n) => this.bone(n))) : null;
		return this;
	}
	/**
	 * As `skin`, but a sleeve is its own piece of cloth, set into the body at the
	 * shoulder: so that an arm that hangs by the hip is not sewn to it.
	 */
	skinSleeves(...a: Parameters<Sculpt["skin"]>) {
		const all = this.solids;
		const arm = new Set(
			this.joints.map((j, i) => (/^(arm|fore|hand)/.test(j.name) ? i : -1)),
		);
		const name = (i: number) => this.joints[i].name.slice(-1);
		this.solids = all.filter((x) => !arm.has(x.bone));
		this.skin(...a);
		for (const n of ["R", "L"]) {
			this.solids = all.filter((x) => arm.has(x.bone) && name(x.bone) === n);
			this.skin(...a);
		}
		this.last = all;
		return this;
	}
	/** Lay solids to throw things at without pulling a skin over them. */
	aim(
		melt = 0.05,
		bump: ((x: number, y: number, z: number) => number) | null = null,
	) {
		this.last = this.solids;
		this.solids = [];
		this.lastMelt = melt;
		this.lastBump = bump;
		return this;
	}
	/**
	 * Where a line from `o` along `d` first meets the skin that was pulled last,
	 * and which joints hold it there. So a button sits on the coat, not near it.
	 */
	trace(
		o: THREE.Vector3,
		d: THREE.Vector3,
		far = 0.8,
	): { p: THREE.Vector3; n: THREE.Vector3; w: [number, number][] } | null {
		const S = this.near
			? this.last.filter((k) => (this.near as Set<number>).has(k.bone))
			: this.last;
		const f = (x: number, y: number, z: number) =>
			this.field(S, x, y, z) + (this.lastBump ? this.lastBump(x, y, z) : 0);
		const u = d.clone().normalize();
		const p = o.clone();
		let t = 0;
		for (let i = 0; i < 60; i++) {
			const e = f(p.x, p.y, p.z);
			if (e < 0.0006) {
				break;
			}
			t += e * 0.8;
			if (t > far) {
				return null;
			}
			p.copy(o).addScaledVector(u, t);
		}
		const e = 0.005;
		const n = new THREE.Vector3(
			f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z),
			f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z),
			f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e),
		).normalize();
		const m = new Map<number, number>();
		for (const s of S) {
			if (!s.cut) {
				m.set(
					s.bone,
					(m.get(s.bone) ?? 0) +
						Math.exp(-Math.max(0, s.d(p.x, p.y, p.z)) / this.lastMelt) +
						1e-6,
				);
			}
		}
		return { p, n, w: [...m].sort((a, b) => b[1] - a[1]).slice(0, 4) };
	}
	point(
		p: THREE.Vector3,
		n0: THREE.Vector3,
		c: THREE.Color,
		mat: number,
		open: number,
		flow: THREE.Vector3,
		w: [number, number][],
		t = 0,
		long = 0,
	) {
		const n = this.pos.length / 3;
		let a = this.gro.room(4);
		let o = n * 4;
		a[o] = this.kind;
		a[o + 1] = t;
		a[o + 2] = long;
		a[o + 3] = this.seed;
		this.gro.length += 4;
		o = n * 3;
		a = this.pos.room(3);
		a[o] = p.x + this.ox;
		a[o + 1] = p.y + this.oy;
		a[o + 2] = p.z;
		this.pos.length += 3;
		a = this.nor.room(3);
		a[o] = n0.x;
		a[o + 1] = n0.y;
		a[o + 2] = n0.z;
		this.nor.length += 3;
		a = this.col.room(3);
		a[o] = c.r;
		a[o + 1] = c.g;
		a[o + 2] = c.b;
		this.col.length += 3;
		a = this.surf.room(2);
		a[n * 2] = mat;
		a[n * 2 + 1] = open;
		this.surf.length += 2;
		a = this.flow.room(3);
		a[o] = flow.x;
		a[o + 1] = flow.y;
		a[o + 2] = flow.z;
		this.flow.length += 3;
		let s = 0;
		for (let i = 0; i < w.length; i++) {
			s += w[i][1];
		}
		const I = this.si.room(4);
		const W = this.sw.room(4);
		o = n * 4;
		for (let i = 0; i < 4; i++) {
			I[o + i] = i < w.length ? w[i][0] : 0;
			W[o + i] = i < w.length ? w[i][1] / s : 0;
		}
		this.si.length += 4;
		this.sw.length += 4;
		return n;
	}
	/**
	 * Any flat face, held by one joint. Corners go round the way that faces out.
	 */
	face(bone: string, pts: THREE.Vector3[], open = 1, out?: THREE.Vector3) {
		const n = new THREE.Vector3()
			.subVectors(pts[1], pts[0])
			.cross(new THREE.Vector3().subVectors(pts[2], pts[0]))
			.normalize();
		let l = pts;
		if (out && n.dot(out) < 0) {
			l = [...pts].reverse();
			n.negate();
		}
		const f = new THREE.Vector3().subVectors(l[1], l[0]).normalize();
		const b = this.bone(bone);
		const ids = l.map((p) =>
			this.point(p, n, this.hue, this.mat, open, f, [[b, 1]]),
		);
		for (let i = 1; i + 1 < ids.length; i++) {
			this.idx.push(ids[0], ids[i], ids[i + 1]);
		}
		return this;
	}
	/** Cloth: rows of points, each row held by the joints it hangs between. */
	sheet(
		rows: { pts: THREE.Vector3[]; hold: [string, number][] }[],
		out: THREE.Vector3,
		under?: number,
	) {
		for (let i = 0; i + 1 < rows.length; i++) {
			const a = rows[i];
			const b = rows[i + 1];
			const w = (h: [string, number][]) =>
				h.map(([n, k]) => [this.bone(n), k] as [number, number]);
			const wa = w(a.hold);
			const wb = w(b.hold);
			for (let j = 0; j + 1 < a.pts.length; j++) {
				const q = [a.pts[j], a.pts[j + 1], b.pts[j + 1], b.pts[j]];
				const n = new THREE.Vector3()
					.subVectors(q[2], q[0])
					.cross(new THREE.Vector3().subVectors(q[3], q[1]))
					.normalize();
				if (n.dot(out) < 0) {
					n.negate();
				}
				const f = new THREE.Vector3().subVectors(q[3], q[0]).normalize();
				const put = (o: number, m: THREE.Vector3) => {
					const id = q.map((p, k) =>
						this.point(
							p.clone().addScaledVector(m, o),
							m,
							this.hue,
							this.mat,
							1,
							f,
							k < 2 ? wa : wb,
						),
					);
					this.idx.push(id[0], id[1], id[2], id[0], id[2], id[3]);
				};
				put(0, n);
				if (under !== undefined) {
					const h = this.hue;
					this.hue = c3(under);
					put(0.006, n.clone().negate());
					this.hue = h;
				}
			}
		}
		return this;
	}
	/** A block with flat faces and a narrow chamfer that catches the light. */
	block(
		bone: string,
		c: P3,
		size: P3,
		rot: P3 = [0, 0, 0],
		ch = 0.02,
		taper: [number, number] = [1, 1],
	) {
		const m = new THREE.Matrix4()
			.makeRotationFromEuler(new THREE.Euler(...rot))
			.setPosition(...c);
		const h = size.map((s) => s / 2);
		ch = Math.min(ch, ...h.map((x) => x * 0.9));
		const mid = new THREE.Vector3(...c);
		const at = (axis: number, s: number[]) => {
			const p = s.map((v, k) => v * (k === axis ? h[k] : h[k] - ch));
			const t = p[1] > 0 ? 1 : 0;
			const T = t ? taper : [1, 1];
			return new THREE.Vector3(p[0] * T[0], p[1], p[2] * T[1]).applyMatrix4(m);
		};
		const q = (l: [number, number[]][]) => {
			const pts = l.map(([a, s]) => at(a, s));
			const o = pts
				.reduce((a, p) => a.add(p), new THREE.Vector3())
				.multiplyScalar(1 / pts.length)
				.sub(mid);
			this.face(bone, pts, 1, o);
		};
		for (let a = 0; a < 3; a++) {
			for (const s of [-1, 1]) {
				const u = (a + 1) % 3;
				const v = (a + 2) % 3;
				const p = (x: number, y: number) => {
					const r = [0, 0, 0];
					r[a] = s;
					r[u] = x;
					r[v] = y;
					return r;
				};
				q([
					[a, p(-1, -1)],
					[a, p(1, -1)],
					[a, p(1, 1)],
					[a, p(-1, 1)],
				]);
			}
		}
		if (ch > 0.004) {
			for (let along = 0; along < 3; along++) {
				const u = (along + 1) % 3;
				const v = (along + 2) % 3;
				for (const x of [-1, 1]) {
					for (const y of [-1, 1]) {
						const p = (t: number) => {
							const r = [0, 0, 0];
							r[along] = t;
							r[u] = x;
							r[v] = y;
							return r;
						};
						q([
							[u, p(-1)],
							[u, p(1)],
							[v, p(1)],
							[v, p(-1)],
						]);
					}
				}
			}
			for (let i = 0; i < 8; i++) {
				const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
				q([
					[0, s],
					[1, s],
					[2, s],
				]);
			}
		}
		return this;
	}
	/**
	 * A round bar or disc from a to b, with flat sides. `r1` for a taper, `hole`
	 * for a ring.
	 */
	bar(bone: string, a: P3, b: P3, r0: number, r1 = r0, seg = 10, hole = 0) {
		const A = new THREE.Vector3(...a);
		const B = new THREE.Vector3(...b);
		const ax = new THREE.Vector3().subVectors(B, A).normalize();
		const u = new THREE.Vector3(
			Math.abs(ax.y) > 0.9 ? 1 : 0,
			Math.abs(ax.y) > 0.9 ? 0 : 1,
			0,
		)
			.cross(ax)
			.normalize();
		const v = new THREE.Vector3().crossVectors(ax, u);
		const p = (o: THREE.Vector3, r: number, i: number) => {
			const t = (i / seg) * Math.PI * 2;
			return new THREE.Vector3()
				.copy(o)
				.addScaledVector(u, Math.cos(t) * r)
				.addScaledVector(v, Math.sin(t) * r);
		};
		for (let i = 0; i < seg; i++) {
			const t = ((i + 0.5) / seg) * Math.PI * 2;
			const o = new THREE.Vector3()
				.addScaledVector(u, Math.cos(t))
				.addScaledVector(v, Math.sin(t));
			this.face(
				bone,
				[p(A, r0, i), p(A, r0, i + 1), p(B, r1, i + 1), p(B, r1, i)],
				1,
				o,
			);
			if (hole) {
				this.face(
					bone,
					[
						p(A, r0 * hole, i),
						p(A, r0 * hole, i + 1),
						p(B, r1 * hole, i + 1),
						p(B, r1 * hole, i),
					],
					0.6,
					o.clone().negate(),
				);
				this.face(
					bone,
					[
						p(A, r0 * hole, i),
						p(A, r0 * hole, i + 1),
						p(A, r0, i + 1),
						p(A, r0, i),
					],
					1,
					ax.clone().negate(),
				);
				this.face(
					bone,
					[
						p(B, r1 * hole, i),
						p(B, r1 * hole, i + 1),
						p(B, r1, i + 1),
						p(B, r1, i),
					],
					1,
					ax,
				);
			}
		}
		if (!hole) {
			this.face(
				bone,
				Array.from({ length: seg }, (_, i) => p(A, r0, i)),
				1,
				ax.clone().negate(),
			);
			if (r1 > 0.002) {
				this.face(
					bone,
					Array.from({ length: seg }, (_, i) => p(B, r1, i)),
					1,
					ax,
				);
			}
		}
		return this;
	}
	/**
	 * Turned on a wheel round an upright line through `c`: r and y from the
	 * bottom up. Smooth round, hard where the outline is. `hue` may change it
	 * from place to place; `wob` makes it a casting and not a lathe's work.
	 */
	lathe(
		bone: string,
		c: P3,
		line: [number, number][],
		seg = 40,
		o: {
			hue?: (p: THREE.Vector3, c: THREE.Color) => void;
			wob?: number;
			sharp?: number;
		} = {},
	) {
		const w: [number, number][] = [[this.bone(bone), 1]];
		const wob = (a: number, y: number) =>
			1 +
			(o.wob ?? 0) * (Math.sin(a * 3 + y * 4) + Math.sin(a * 7 - y * 9) * 0.5);
		const N = line.length;
		const cn = (i: number) => {
			const a = line[i];
			const b = line[i + 1];
			const l = Math.hypot(b[1] - a[1], b[0] - a[0]) || 1;
			return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
		};
		for (let i = 0; i + 1 < N; i++) {
			const n = cn(i);
			const soft = (j: number) => {
				if (j < 0 || j + 1 >= N) {
					return n;
				}
				const m = cn(j);
				if (m[0] * n[0] + m[1] * n[1] < (o.sharp ?? 0.8)) {
					return n;
				}
				const l = Math.hypot(n[0] + m[0], n[1] + m[1]);
				return [(n[0] + m[0]) / l, (n[1] + m[1]) / l];
			};
			const na = soft(i - 1);
			const nb = soft(i + 1);
			let A: number[] = [];
			for (let k = 0; k <= seg; k++) {
				const t = (k / seg) * Math.PI * 2;
				const C = Math.cos(t);
				const S = Math.sin(t);
				const put = (q: [number, number], m: number[]) => {
					const r = q[0] * wob(t, q[1]);
					const p = new THREE.Vector3(c[0] + C * r, c[1] + q[1], c[2] + S * r);
					const h = this.hue.clone();
					o.hue?.(p, h);
					return this.point(
						p,
						new THREE.Vector3(C * m[0], m[1], S * m[0]).normalize(),
						h,
						this.mat,
						1,
						new THREE.Vector3(-S, 0, C),
						w,
					);
				};
				const l = [put(line[i], na), put(line[i + 1], nb)];
				if (k) {
					this.idx.push(A[0], A[1], l[1], A[0], l[1], l[0]);
				}
				A = l;
			}
		}
		return this;
	}
	/** A tube along a line of points, with a radius at each. */
	tube(
		bone: string | ((t: number) => [number, number][]),
		line: THREE.Vector3[],
		r: number[],
		seg = 12,
		flat = false,
	) {
		const c = new THREE.CatmullRomCurve3(line);
		const n = line.length;
		let up = new THREE.Vector3(0, 0, 1);
		let A: number[] = [];
		for (let i = 0; i < n; i++) {
			const t = i / (n - 1);
			const d = c.getTangent(t);
			const u = up.clone().addScaledVector(d, -up.dot(d)).normalize();
			up = u;
			const v = new THREE.Vector3().crossVectors(d, u);
			const w =
				typeof bone === "string"
					? ([[this.bone(bone), 1]] as [number, number][])
					: bone(t);
			const slope =
				i + 1 < n
					? (r[i] - r[i + 1]) / (line[i].distanceTo(line[i + 1]) || 1)
					: 0;
			const l: number[] = [];
			for (let k = 0; k <= seg; k++) {
				const a = ((k + (flat ? 0.5 : 0)) / seg) * Math.PI * 2;
				const o = new THREE.Vector3()
					.addScaledVector(u, Math.cos(a))
					.addScaledVector(v, Math.sin(a));
				l.push(
					this.point(
						line[i].clone().addScaledVector(o, r[i]),
						o.clone().addScaledVector(d, slope).normalize(),
						this.hue,
						this.mat,
						1,
						d,
						w,
					),
				);
			}
			if (i) {
				for (let k = 0; k < seg; k++) {
					this.idx.push(A[k], A[k + 1], l[k + 1], A[k], l[k + 1], l[k]);
				}
			}
			A = l;
		}
		return this;
	}
	/**
	 * A blade: three long faces that meet in a point. Hair, claws, teeth,
	 * splinters. What is hair to the states is two faces instead of five, lit the
	 * same: there are thousands of those.
	 */
	blade(
		bone: string,
		root: THREE.Vector3,
		dir: THREE.Vector3,
		flat: THREE.Vector3,
		long: number,
		wide: number,
		thick = 0.4,
		weights?: [number, number][],
		dark = 1,
	) {
		const d = dir.clone().normalize();
		const s = new THREE.Vector3().crossVectors(d, flat).normalize();
		const up = new THREE.Vector3().crossVectors(s, d).normalize();
		const tip = root.clone().addScaledVector(d, long);
		const mid = root.clone().addScaledVector(d, long * 0.38);
		const a = root.clone().addScaledVector(s, wide * 0.32);
		const b = root.clone().addScaledVector(s, -wide * 0.32);
		const A = mid.clone().addScaledVector(s, wide * 0.5);
		const Bq = mid.clone().addScaledVector(s, -wide * 0.5);
		const r = mid.clone().addScaledVector(up, wide * thick);
		const w = weights ?? [[this.bone(bone), 1] as [number, number]];
		if (this.kind === K.hair && !this.whole) {
			const o = root.clone().addScaledVector(up, wide * thick * 0.5);
			for (const [e, k] of [
				[A, 1],
				[Bq, -1],
			] as const) {
				const n = new THREE.Vector3()
					.subVectors(e, r)
					.cross(new THREE.Vector3().subVectors(tip, r))
					.normalize();
				if (n.dot(up) < 0) {
					n.negate();
				}
				const i = [
					this.point(o, n, this.hue, this.mat, 0.35 * dark, d, w, 0, long),
					this.point(e, n, this.hue, this.mat, 0.85 * dark, d, w, 0.38, long),
					this.point(tip, n, this.hue, this.mat, 1, d, w, 1, long),
				];
				if (k > 0) {
					this.idx.push(i[0], i[1], i[2]);
				} else {
					this.idx.push(i[0], i[2], i[1]);
				}
			}
			return this;
		}
		const tri = (p: THREE.Vector3[], o: THREE.Vector3) => {
			const n = new THREE.Vector3()
				.subVectors(p[1], p[0])
				.cross(new THREE.Vector3().subVectors(p[2], p[0]))
				.normalize();
			if (n.dot(o) < 0) {
				p.reverse();
				n.negate();
			}
			const k = p.map((q) =>
				this.point(
					q,
					n,
					this.hue,
					this.mat,
					q === tip ? 1 : q === a || q === b ? 0.35 * dark : 0.85 * dark,
					d,
					w,
					q === tip ? 1 : q === a || q === b ? 0 : 0.38,
					long,
				),
			);
			for (let i = 1; i + 1 < k.length; i++) {
				this.idx.push(k[0], k[i], k[i + 1]);
			}
		};
		const L = up.clone().add(s);
		const R = up.clone().sub(s);
		tri([a, A, r], L);
		tri([A, tip, r], L);
		tri([b, r, Bq], R);
		tri([Bq, r, tip], R);
		tri([a, r, b], up);
		return this;
	}
	/** Faces from points already put down. */
	faces(...i: number[]) {
		this.idx.push(...i);
		return this;
	}
	/**
	 * One feather: a quill, and a vane on each side of it that has an edge of its
	 * own, split here and there where the wind has been at it. `flat` is the way
	 * its upper side faces.
	 */
	feather(
		bone: string,
		root: THREE.Vector3,
		dir: THREE.Vector3,
		flat: THREE.Vector3,
		long: number,
		wide: number,
		o: {
			tip?: THREE.Color;
			curl?: number;
			split?: number;
			blunt?: number;
			n?: number;
			skew?: number;
			weights?: [number, number][];
			quill?: boolean;
			roof?: number;
		} = {},
	) {
		const n = o.n ?? 5;
		const d = dir.clone().normalize();
		const s = new THREE.Vector3().crossVectors(d, flat).normalize();
		const up = new THREE.Vector3().crossVectors(s, d).normalize();
		const w = o.weights ?? [[this.bone(bone), 1] as [number, number]];
		const c = new THREE.Color();
		const skew = o.skew ?? 0;
		const curl = o.curl ?? 0.1;
		const roof = o.roof ?? 0.16;
		const spine = (t: number) =>
			root
				.clone()
				.addScaledVector(d, long * t)
				.addScaledVector(up, -curl * long * t * t);
		const half = (t: number) => {
			const b = o.blunt ?? 0.62;
			return t < b
				? 0.42 + 0.58 * Math.sin((t / b) * Math.PI * 0.5)
				: Math.sqrt(Math.max(0, 1 - ((t - b) / (1 - b)) ** 2));
		};
		const hue = this.hue;
		for (const side of [1, -1]) {
			const m = up
				.clone()
				.addScaledVector(s, side * roof * 1.6)
				.normalize();
			const w0 = wide * 0.5 * (1 + side * skew);
			let a = -1;
			let b = -1;
			for (let i = 0; i <= n; i++) {
				const t = i / n;
				c.copy(hue);
				if (o.tip) {
					c.lerp(o.tip, smooth(0.55, 0.95, t));
				}
				const q = spine(t);
				const h = half(t) * w0;
				const cut =
					o.split &&
					i > 1 &&
					i < n &&
					Math.sin(this.seed * 91 + i * 2.7 + side * 1.3) > 1 - o.split
						? 0.5
						: 1;
				const e = q
					.clone()
					.addScaledVector(s, side * h * cut)
					.addScaledVector(up, -h * roof)
					.addScaledVector(d, h * 0.5 * (cut < 1 ? 0.2 : 1));
				const keep = this.hue;
				this.hue = c.clone();
				const A = this.point(
					q,
					m,
					this.hue,
					this.mat,
					0.55 + 0.45 * t,
					d,
					w,
					t,
					long,
				);
				const Bq = this.point(
					e,
					m,
					o.tip
						? this.hue.clone().lerp(o.tip, 0.55)
						: this.hue.clone().multiplyScalar(0.86),
					this.mat,
					0.8 + 0.2 * t,
					d,
					w,
					t,
					long,
				);
				this.hue = keep;
				if (i) {
					if (side > 0) {
						this.idx.push(a, b, Bq, a, Bq, A);
					} else {
						this.idx.push(a, Bq, b, a, A, Bq);
					}
				}
				a = A;
				b = Bq;
			}
		}
		if (o.quill) {
			const k = this.hue;
			this.hue = hue.clone().lerp(new THREE.Color(0.55, 0.5, 0.42), 0.28);
			const r = wide * 0.024;
			let L: number[] = [];
			for (let i = 0; i <= n; i++) {
				const t = (i / n) * 0.94;
				const q = spine(t).addScaledVector(up, r * 0.9);
				const R = r * (1.2 - t);
				const l = [
					this.point(
						q.clone().addScaledVector(s, R).addScaledVector(up, -r),
						s,
						this.hue,
						M.bone,
						1,
						d,
						w,
						t,
						long,
					),
					this.point(q, up, this.hue, M.bone, 1, d, w, t, long),
					this.point(
						q.clone().addScaledVector(s, -R).addScaledVector(up, -r),
						s.clone().negate(),
						this.hue,
						M.bone,
						1,
						d,
						w,
						t,
						long,
					),
				];
				if (i) {
					this.idx.push(
						L[0],
						L[1],
						l[1],
						L[0],
						l[1],
						l[0],
						L[1],
						L[2],
						l[2],
						L[1],
						l[2],
						l[1],
					);
				}
				L = l;
			}
			this.hue = k;
		}
		return this;
	}
	/**
	 * Points of the skin so far, for growing things on it. `ok` is asked first,
	 * with a place and a way out that are used again for the next: five things
	 * made for each of fifty thousand points is most of what a worker has to
	 * sweep up.
	 */
	*spots(
		ok?: (p: THREE.Vector3, n: THREE.Vector3) => boolean,
	): Generator<Spot> {
		const n = this.count;
		const p = new THREE.Vector3();
		const m = new THREE.Vector3();
		for (let i = 0; i < n; i++) {
			if (
				!ok ||
				ok(p.fromArray(this.pos.a, i * 3), m.fromArray(this.nor.a, i * 3))
			) {
				yield this.spot(i);
			}
		}
	}
	spot(i: number): Spot {
		const w: [number, number][] = [];
		for (let k = 0; k < 4; k++) {
			if (this.sw.a[i * 4 + k] > 0) {
				w.push([this.si.a[i * 4 + k], this.sw.a[i * 4 + k]]);
			}
		}
		return {
			p: new THREE.Vector3().fromArray(this.pos.a, i * 3),
			n: new THREE.Vector3().fromArray(this.nor.a, i * 3),
			c: new THREE.Color().fromArray(this.col.a, i * 3),
			f: new THREE.Vector3().fromArray(this.flow.a, i * 3),
			w,
		};
	}
	/**
	 * How many points there are, and where one is and which way it faces, written
	 * into two that are given.
	 */
	get count() {
		return this.pos.length / 3;
	}
	place(i: number, p: THREE.Vector3, n: THREE.Vector3) {
		p.fromArray(this.pos.a, i * 3);
		n.fromArray(this.nor.a, i * 3);
	}
	/** Paint every point so far. */
	paint(f: (p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color) => void) {
		const p = new THREE.Vector3();
		const n = new THREE.Vector3();
		const c = new THREE.Color();
		for (let i = 0; i < this.pos.length; i += 3) {
			p.fromArray(this.pos.a, i);
			n.fromArray(this.nor.a, i);
			c.fromArray(this.col.a, i);
			f(p, n, c);
			c.toArray(this.col.a, i);
		}
		return this;
	}
	hued(h: THREE.Color) {
		this.hue = h;
		return this;
	}
	get tris() {
		return this.idx.length / 3;
	}
	/**
	 * Give the points from `from` on more firmly to one joint, by `k` at each
	 * place. For skin that something hard is set into.
	 */
	hold(from: number, bone: string, k: (p: THREE.Vector3) => number) {
		const b = this.bone(bone);
		const p = new THREE.Vector3();
		for (let i = from; i < this.surf.length / 2; i++) {
			const q = clamp(k(p.fromArray(this.pos.a, i * 3)));
			if (q <= 0) {
				continue;
			}
			const w = new Map<number, number>([[b, q]]);
			for (let j = 0; j < 4; j++) {
				const v = this.sw.a[i * 4 + j] * (1 - q);
				if (v > 0) {
					w.set(this.si.a[i * 4 + j], (w.get(this.si.a[i * 4 + j]) ?? 0) + v);
				}
			}
			const l = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4);
			const t = l.reduce((x, y) => x + y[1], 0);
			for (let j = 0; j < 4; j++) {
				this.si.a[i * 4 + j] = l[j]?.[0] ?? 0;
				this.sw.a[i * 4 + j] = l[j] ? l[j][1] / t : 0;
			}
		}
		return this;
	}
	/**
	 * Say how open to the light a point is, by hand. 2 to 3 is ink that is
	 * running dry: 3 is nearly gone.
	 */
	dress(
		f: (p: THREE.Vector3, mat: number, was: number) => number | null,
		from = 0,
	) {
		const p = new THREE.Vector3();
		for (let i = from; i < this.surf.length / 2; i++) {
			const o = f(
				p.fromArray(this.pos.a, i * 3),
				this.surf.a[i * 2],
				this.surf.a[i * 2 + 1],
			);
			if (o !== null) {
				this.surf.a[i * 2 + 1] = o;
			}
		}
		return this;
	}
	get points() {
		return this.pos.length / 3;
	}
	/**
	 * Done: one mesh. `want` is how many triangles it may have, `far` how many
	 * from a long way off (a second list over the same points, in
	 * `userData.far`). What was laid down as one surface is folded together where
	 * nobody would see it (`thin.ts`); without a number, only where it changes
	 * nothing.
	 */
	build(
		want?: number,
		far = want ? Math.round(want * 0.3) : 0,
	): THREE.BufferGeometry {
		const g = new THREE.BufferGeometry();
		let H = 0;
		let L = 9;
		for (let i = 1; i < this.pos.length; i += 3) {
			H = Math.max(H, this.pos.a[i]);
			L = Math.min(L, this.pos.a[i]);
		}
		H = Math.max(0.1, H - L);
		let index = this.idx;
		let farther: number[] | null = null;
		let parts = this.parts;
		if (want !== 0 && index.length) {
			const t = thinned(
				{
					n: this.pos.length / 3,
					pos: this.pos.a,
					nor: this.nor.a,
					col: this.col.a,
					surf: this.surf.a,
					si: this.si.a,
					sw: this.sw.a,
					gro: this.gro.a,
					idx: this.idx,
				},
				far ? [want ?? 0, far] : [want ?? 0],
				H,
				want ? [0.006, 0.008] : [0.0006],
			);
			index = t.index[0];
			const upto = new Int32Array(this.idx.length / 3 + 1);
			{
				let k = 0;
				const from = t.from[0];
				for (let i = 0; i < upto.length; i++) {
					while (k < from.length && from[k] < i) {
						k++;
					}
					upto[i] = k;
				}
			}
			parts = this.parts.map((p) => {
				const a = upto[p.start / 3];
				const b = upto[(p.start + p.count) / 3];
				return { ...p, start: a * 3, count: (b - a) * 3 };
			});
			this.mapped = (i) => upto[i / 3] * 3;
			if (far) {
				farther = t.index[1];
			}
			g.userData.off = t.off;
		}
		// points nobody uses any more are not sent
		const id = new Int32Array(this.pos.length / 3).fill(-1);
		let n = 0;
		for (let i = 0; i < index.length; i++) {
			if (id[index[i]] < 0) {
				id[index[i]] = 0;
			}
		}
		for (let i = 0; i < id.length; i++) {
			if (id[i] === 0) {
				id[i] = n++;
			}
		}
		const put = (name: string, { a }: Row, k: number) => {
			const o =
				name === "skinIndex" ? new Uint16Array(n * k) : new Float32Array(n * k);
			for (let i = 0; i < id.length; i++) {
				const q = id[i];
				if (q >= 0) {
					for (let j = 0; j < k; j++) {
						o[q * k + j] = a[i * k + j];
					}
				}
			}
			g.setAttribute(name, new THREE.BufferAttribute(o, k));
		};
		put("position", this.pos, 3);
		put("normal", this.nor, 3);
		put("hue", this.col, 3);
		put("surf", this.surf, 2);
		put("flow", this.flow, 3);
		put("skinIndex", this.si, 4);
		put("skinWeight", this.sw, 4);
		put("grow", this.gro, 4);
		const ix = (l: number[]) => {
			const o =
				n < 65536 ? new Uint16Array(l.length) : new Uint32Array(l.length);
			for (let i = 0; i < l.length; i++) {
				o[i] = id[l[i]];
			}
			return o;
		};
		g.userData.parts = parts;
		if (farther) {
			g.userData.far = ix(farther);
		}
		g.setIndex(new THREE.BufferAttribute(ix(index), 1));
		return g;
	}
	/**
	 * After `build`, `s.mapped(i)`: where a place in the list of triangles has
	 * gone to.
	 */
	mapped: (i: number) => number = (i) => i;
}

/**
 * One body standing in the world: the shared skin, and joints of its own that
 * code can turn.
 */
export class Puppet {
	readonly mesh: THREE.SkinnedMesh;
	readonly bones: THREE.Bone[];
	private ix = new Map<string, number>();
	private rest: THREE.Vector3[];
	readonly home: THREE.Vector3[];
	constructor(joints: Joint[], g: THREE.BufferGeometry, m: THREE.Material) {
		this.bones = joints.map((j, i) => {
			const b = new THREE.Bone();
			b.name = j.name;
			this.ix.set(j.name, i);
			return b;
		});
		this.home = joints.map((j) => new THREE.Vector3(...j.at));
		this.rest = joints.map((j, i) => {
			const up = j.up === undefined ? undefined : this.ix.get(j.up);
			if (up !== undefined) {
				this.bones[up].add(this.bones[i]);
			}
			const r = this.home[i].clone();
			if (up !== undefined) {
				r.sub(this.home[up]);
			}
			this.bones[i].position.copy(r);
			return r;
		});
		this.mesh = new THREE.SkinnedMesh(g, m);
		joints.forEach((j, i) => {
			if (j.up === undefined) {
				this.mesh.add(this.bones[i]);
			}
		});
		this.mesh.updateMatrixWorld(true);
		this.mesh.bind(new THREE.Skeleton(this.bones));
		this.mesh.frustumCulled = false;
		this.mesh.castShadow = this.mesh.receiveShadow = true;
	}
	b(n: string) {
		const i = this.ix.get(n);
		if (i === undefined) {
			throw new Error(`no bone ${n}`);
		}
		return this.bones[i];
	}
	has(n: string) {
		return this.ix.has(n);
	}
	at(n: string) {
		return this.home[this.ix.get(n) as number];
	}
	/** Back to how it was built. */
	zero() {
		this.bones.forEach((b, i) => {
			b.position.copy(this.rest[i]);
			b.quaternion.identity();
			b.scale.setScalar(1);
		});
	}
	/** Turn a joint, radians. z is the pitch of anything that faces -x. */
	r(n: string, x: number, y: number, z: number) {
		const b = this.b(n);
		Q.setFromEuler(E.set(x, y, z, "YZX"));
		b.quaternion.multiply(Q);
		return this;
	}
	m(n: string, x: number, y: number, z: number) {
		this.b(n).position.add(V.set(x, y, z));
		return this;
	}
	/**
	 * Bend a limb of two so that its end is at `to`, in the mesh's own space,
	 * with the middle pushed towards `pole`. Lengths stretch by at most `give`.
	 */
	/**
	 * Which way a limb folds: square to the line from its joint to where it is
	 * going, always to the same side of it, so that a knee never changes sides
	 * however high the foot comes. `side` 1 is a knee, -1 an elbow or a hock.
	 */
	fold(
		up: string,
		to: THREE.Vector3,
		z: number,
		side: 1 | -1,
		out: THREE.Vector3,
		/** A foot on its way through may not come nearer to its hip from below than this: there the knee would have to jump from one side to the other. It is moved down. */ low = 0,
	) {
		const U = this.b(up);
		M0.identity();
		for (let o: THREE.Object3D | null = U; o && o !== this.mesh; o = o.parent) {
			o.updateMatrix();
			M0.premultiply(o.matrix);
		}
		V.setFromMatrixPosition(M0).subVectors(to, V);
		if (low > 0) {
			const m = 0.6 * Math.max(0, Math.abs(V.x) - low * 0.6) - low - 0.08;
			if (V.y > m) {
				const y = m + 0.08 * (1 - Math.exp((m - V.y) / 0.08));
				to.y += y - V.y;
				V.y = y;
			}
		}
		const l = Math.hypot(V.x, V.y) || 1;
		return out.set((V.y / l) * side, (-V.x / l) * side, z);
	}
	reach(
		up: string,
		mid: string,
		end: string,
		to: THREE.Vector3,
		pole: THREE.Vector3,
		give = 1.0,
	) {
		const U = this.b(up);
		const D = this.b(mid);
		const H = this.b(end);
		const p = U.parent as THREE.Object3D;
		M0.identity();
		for (let o: THREE.Object3D | null = p; o && o !== this.mesh; o = o.parent) {
			o.updateMatrix();
			M0.premultiply(o.matrix);
		}
		const inv = M1.copy(M0).invert();
		T.copy(to).applyMatrix4(inv);
		PO.copy(pole).transformDirection(inv);
		const l1 = D.position.length();
		const l2 = H.position.length();
		const d = V.subVectors(T, U.position);
		let D0 = d.length();
		d.normalize();
		const k = clamp(D0 / ((l1 + l2) * 0.999), 1, give);
		const a = l1 * k;
		const c = l2 * k;
		D0 = Math.min(D0, (a + c) * 0.999);
		D0 = Math.max(D0, Math.abs(a - c) + 0.001);
		const x = (a * a + D0 * D0 - c * c) / (2 * D0);
		const h = Math.sqrt(Math.max(0, a * a - x * x));
		PO.addScaledVector(d, -PO.dot(d)).normalize();
		KN.copy(U.position).addScaledVector(d, x).addScaledVector(PO, h);
		N.copy(U.position).addScaledVector(d, D0);
		A.copy(D.position).normalize();
		B.subVectors(KN, U.position).normalize();
		U.quaternion.setFromUnitVectors(A, B);
		A.copy(H.position).normalize();
		B.subVectors(N, KN)
			.normalize()
			.applyQuaternion(Q.copy(U.quaternion).invert());
		D.quaternion.setFromUnitVectors(A, B);
		if (k > 1) {
			D.position.multiplyScalar(k);
			H.position.multiplyScalar(k);
		}
		// the end keeps the turn of the body it hangs on
		H.quaternion.copy(U.quaternion).multiply(D.quaternion).invert();
		return this;
	}
	dispose() {
		this.mesh.skeleton.dispose();
		this.mesh.removeFromParent();
	}
}
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const M0 = new THREE.Matrix4();
const M1 = new THREE.Matrix4();
const [V, T, PO, KN, N, A, B] = Array.from(
	{ length: 7 },
	() => new THREE.Vector3(),
);
export const smooth = (a: number, b: number, x: number) => {
	const t = clamp((x - a) / (b - a));
	return t * t * (3 - 2 * t);
};
export { clamp };
