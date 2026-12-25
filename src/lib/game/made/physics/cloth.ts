// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Cloth, straps, cables, tails: points held at a distance from each other.
 * Worked in many small steps with one pass each, which is what keeps cloth from
 * stretching without making it stiff. Points are kept relative to whoever wears
 * them, and are told how he moved, so cloth is never a frame behind the
 * shoulder it hangs from and never stretches because he is fast.
 */
import type { Air } from "./air";
import { G } from "./solver";
/** Something cloth may not go through: from a to b, this thick. World space. */
export interface Limb {
	ax: number;
	ay: number;
	az: number;
	bx: number;
	by: number;
	bz: number;
	r: number;
	/** Thickness at b, if it tapers. */
	q?: number;
}
export const limb = (r: number, q = r): Limb => ({
	ax: 0,
	ay: 0,
	az: 0,
	bx: 0,
	by: 0,
	bz: 0,
	r,
	q,
});
const wind = { x: 0, y: 0, z: 0 };
export class Points {
	readonly n: number;
	/** Where each is, relative to the wearer. */
	readonly p: Float64Array;
	readonly v: Float64Array;
	private was: Float64Array;
	readonly show: Float64Array;
	readonly w: Float64Array;
	/** Pins: where the held ones must be, relative. */
	readonly hold: Float64Array;
	private from: Float64Array;
	private li: Int32Array;
	private ll: Float64Array;
	private ls: Float64Array;
	private nl = 0;
	/**
	 * The held point each hangs from, and how far from it the thread lets it go.
	 */
	private tie: Int32Array;
	private far: Float64Array;
	private lie: Float64Array;
	/** Which limbs each point is near enough to touch this step, one bit each. */
	private by: Int32Array;
	private tri: number[] = [];
	/** How much the air takes hold of it. */
	drag = 2.2;
	damp = 0.6;
	/**
	 * Deepest anything got into a limb after being pushed out, and the most a
	 * thread stretched, for measuring.
	 */
	deep = 0;
	stretch = 0;
	sub = 8;
	thick = 0.012;
	grip = 0.35;
	private ox = 0;
	private oy = 0;
	private oz = 0;
	private begun = false;
	floor: ((x: number, z: number) => number) | null = null;
	constructor(n: number, links: number) {
		this.n = n;
		const F = () => new Float64Array(n * 3);
		this.p = F();
		this.v = F();
		this.was = F();
		this.show = F();
		this.hold = F();
		this.from = F();
		this.w = new Float64Array(n).fill(1);
		this.tie = new Int32Array(n).fill(-1);
		this.far = new Float64Array(n);
		this.lie = new Float64Array(n);
		this.by = new Int32Array(n);
		this.li = new Int32Array(links * 2);
		this.ll = new Float64Array(links);
		this.ls = new Float64Array(links);
	}
	/**
	 * Tie two together at the distance they are now. `give` 0 is thread; higher
	 * is how easily it lengthens (or, for bending ties, folds).
	 */
	link(a: number, b: number, give = 0, long?: number) {
		const { p } = this;
		const k = this.nl++;
		this.li[k * 2] = a;
		this.li[k * 2 + 1] = b;
		this.ll[k] =
			long ??
			Math.hypot(
				p[a * 3] - p[b * 3],
				p[a * 3 + 1] - p[b * 3 + 1],
				p[a * 3 + 2] - p[b * 3 + 2],
			);
		this.ls[k] = give;
	}
	/** All links this long from now on. Only for ropes held at both ends. */
	lengthen(l: number) {
		this.ll.fill(l);
	}
	face(a: number, b: number, c: number) {
		this.tri.push(a, b, c);
	}
	pin(i: number) {
		this.w[i] = 0;
	}
	/**
	 * It can never be further from `to` than the thread between them is long.
	 * Keeps cloth its length however hard it is pulled.
	 */
	tether(i: number, to: number, long: number) {
		this.tie[i] = to;
		this.far[i] = long * 1.015;
	}
	reset() {
		this.begun = false;
	}
	/**
	 * One fixed step. (x, y, z) is where the wearer is now. `hold` has been set
	 * for the pinned ones.
	 */
	step(
		dt: number,
		x: number,
		y: number,
		z: number,
		air: Air | null,
		limbs: readonly Limb[],
	) {
		const { p, v, was, w, hold, from, li, ll, ls, n } = this;
		if (!this.begun || Math.hypot(x - this.ox, y - this.oy, z - this.oz) > 3) {
			this.begun = true;
			this.ox = x;
			this.oy = y;
			this.oz = z;
			for (let i = 0; i < n; i++) {
				if (!w[i]) {
					for (let k = 0; k < 3; k++) {
						from[i * 3 + k] = p[i * 3 + k] = hold[i * 3 + k];
					}
				}
			}
		}
		const h = dt / this.sub;
		const inv = 1 / h;
		const mx = (x - this.ox) / this.sub;
		const my = (y - this.oy) / this.sub;
		const mz = (z - this.oz) / this.sub;
		const keep = Math.exp(-this.damp * h);
		let deep = 0;
		const lie =
			this.lie; /* asked once a step: the ground does not change in between */
		if (this.floor) {
			for (let i = 0; i < n; i++) {
				lie[i] =
					this.floor(p[i * 3] + this.ox, p[i * 3 + 2] + this.oz) + this.thick;
			}
		}
		const by = this.by;
		for (let i = 0; i < n; i++) {
			let bits = 0;
			if (w[i]) {
				const X = p[i * 3] + x;
				const Y = p[i * 3 + 1] + y;
				const Z = p[i * 3 + 2] + z;
				const fast =
					0.12 +
					(Math.abs(v[i * 3] * dt - x + this.ox) +
						Math.abs(v[i * 3 + 1] * dt - y + this.oy) +
						Math.abs(v[i * 3 + 2] * dt - z + this.oz));
				for (let k = 0; k < limbs.length; k++) {
					const c = limbs[k];
					const ux = c.bx - c.ax;
					const uy = c.by - c.ay;
					const uz = c.bz - c.az;
					const px = X - c.ax;
					const py = Y - c.ay;
					const pz = Z - c.az;
					const t = Math.max(
						0,
						Math.min(
							1,
							(px * ux + py * uy + pz * uz) /
								(ux * ux + uy * uy + uz * uz + 1e-9),
						),
					);
					const ex = px - ux * t;
					const ey = py - uy * t;
					const ez = pz - uz * t;
					const r = Math.max(c.r, c.q ?? c.r) + fast;
					if (ex * ex + ey * ey + ez * ez < r * r) {
						bits |= 1 << k;
					}
				}
			}
			by[i] = bits;
		}
		for (let s = 0; s < this.sub; s++) {
			this.ox += mx;
			this.oy += my;
			this.oz += mz;
			const u = (s + 1) / this.sub;
			// air on each bit of cloth, by which way it faces
			if (air) {
				const t = this.tri;
				if (t.length) {
					for (let k = 0; k < t.length; k += 3) {
						const a = t[k] * 3;
						const b = t[k + 1] * 3;
						const c = t[k + 2] * 3;
						const e1 = p[b] - p[a];
						const e2 = p[b + 1] - p[a + 1];
						const e3 = p[b + 2] - p[a + 2];
						const f1 = p[c] - p[a];
						const f2 = p[c + 1] - p[a + 1];
						const f3 = p[c + 2] - p[a + 2];
						let nx = e2 * f3 - e3 * f2;
						let ny = e3 * f1 - e1 * f3;
						let nz = e1 * f2 - e2 * f1;
						const l = Math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-12;
						nx /= l;
						ny /= l;
						nz /= l;
						if (s === 0 || k % 6 === 0) {
							air.at(
								this.ox + p[a],
								this.oy + p[a + 1],
								this.oz + p[a + 2],
								wind,
							);
						}
						/* v is speed over the ground */
						const rx = wind.x - (v[a] + v[b] + v[c]) / 3;
						const ry = wind.y - (v[a + 1] + v[b + 1] + v[c + 1]) / 3;
						const rz = wind.z - (v[a + 2] + v[b + 2] + v[c + 2]) / 3;
						const sp = Math.sqrt(rx * rx + ry * ry + rz * rz);
						const q = rx * nx + ry * ny + rz * nz;
						const f = Math.min(this.drag * (0.35 + sp) * h, 0.6) / 1.6;
						const gx = nx * q * f + rx * f * 0.07;
						const gy = ny * q * f + ry * f * 0.07;
						const gz = nz * q * f + rz * f * 0.07;
						if (w[t[k]]) {
							v[a] += gx;
							v[a + 1] += gy;
							v[a + 2] += gz;
						}
						if (w[t[k + 1]]) {
							v[b] += gx;
							v[b + 1] += gy;
							v[b + 2] += gz;
						}
						if (w[t[k + 2]]) {
							v[c] += gx;
							v[c + 1] += gy;
							v[c + 2] += gz;
						}
					}
				} else {
					for (let i = 0; i < n; i++) {
						if (!w[i]) {
							continue;
						}
						const o = i * 3;
						air.at(
							this.ox + p[o],
							this.oy + p[o + 1],
							this.oz + p[o + 2],
							wind,
						);
						const f = Math.min(0.5, this.drag * h);
						v[o] += (wind.x - v[o]) * f;
						v[o + 1] += (wind.y - v[o + 1]) * f;
						v[o + 2] += (wind.z - v[o + 2]) * f;
					}
				}
			}
			for (let i = 0; i < n; i++) {
				const o = i * 3;
				was[o] = p[o];
				was[o + 1] = p[o + 1];
				was[o + 2] = p[o + 2];
				if (!w[i]) {
					for (let k = 0; k < 3; k++) {
						p[o + k] = from[o + k] + (hold[o + k] - from[o + k]) * u;
					}
					continue;
				}
				v[o] *= keep;
				v[o + 1] = v[o + 1] * keep - G * h;
				v[o + 2] *= keep;
				p[o] += v[o] * h - mx;
				p[o + 1] += v[o + 1] * h - my;
				p[o + 2] += v[o + 2] * h - mz;
			}
			for (let q = 0; q < this.nl; q++) {
				const k = q;
				const a = li[k * 2];
				const b = li[k * 2 + 1];
				const wa = w[a];
				const wb = w[b];
				const sum = wa + wb;
				if (!sum) {
					continue;
				}
				const A = a * 3;
				const B = b * 3;
				const dx = p[B] - p[A];
				const dy = p[B + 1] - p[A + 1];
				const dz = p[B + 2] - p[A + 2];
				const l = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
				const c = (l - ll[k]) / l / (sum + ls[k] * inv * inv);
				p[A] += dx * c * wa;
				p[A + 1] += dy * c * wa;
				p[A + 2] += dz * c * wa;
				p[B] -= dx * c * wb;
				p[B + 1] -= dy * c * wb;
				p[B + 2] -= dz * c * wb;
			}
			const T = this.tie;
			for (let i = 0; i < n; i++) {
				const t = T[i];
				if (t < 0 || !w[i]) {
					continue;
				}
				const o = i * 3;
				const q = t * 3;
				const dx = p[o] - p[q];
				const dy = p[o + 1] - p[q + 1];
				const dz = p[o + 2] - p[q + 2];
				const l = dx * dx + dy * dy + dz * dz;
				const f = this.far[i];
				if (l > f * f) {
					const k = f / Math.sqrt(l);
					p[o] = p[q] + dx * k;
					p[o + 1] = p[q + 1] + dy * k;
					p[o + 2] = p[q + 2] + dz * k;
				}
			}
			// out of legs and ground, last, so nothing is ever left inside
			for (let i = 0; i < n; i++) {
				if (!w[i]) {
					continue;
				}
				const o = i * 3;
				const X = p[o] + x;
				const Y = p[o + 1] + y;
				const Z = p[o + 2] + z;
				/* limbs are where they will be at the end of the step */
				let x0 = X;
				let y0 = Y;
				let z0 = Z;
				for (let k = 0, bits = by[i]; bits; k++, bits >>= 1) {
					if (!(bits & 1)) {
						continue;
					}
					const c = limbs[k];
					const ux = c.bx - c.ax;
					const uy = c.by - c.ay;
					const uz = c.bz - c.az;
					const t = Math.max(
						0,
						Math.min(
							1,
							((x0 - c.ax) * ux + (y0 - c.ay) * uy + (z0 - c.az) * uz) /
								(ux * ux + uy * uy + uz * uz + 1e-9),
						),
					);
					const ex = x0 - c.ax - ux * t;
					const ey = y0 - c.ay - uy * t;
					const ez = z0 - c.az - uz * t;
					const r = c.r + ((c.q ?? c.r) - c.r) * t + this.thick;
					const l = Math.sqrt(ex * ex + ey * ey + ez * ez) + 1e-9;
					if (l < r) {
						const g = r / l;
						x0 = c.ax + ux * t + ex * g;
						y0 = c.ay + uy * t + ey * g;
						z0 = c.az + uz * t + ez * g;
					}
				}
				if (this.floor) {
					const f = lie[i];
					if (y0 < f) {
						y0 = f;
					}
				}
				if (x0 !== X || y0 !== Y || z0 !== Z) {
					p[o] = x0 - x;
					p[o + 1] = y0 - y;
					p[o + 2] = z0 - z;
					/* it rubs */
					was[o] += (p[o] + mx - was[o]) * this.grip * 0.5;
					was[o + 2] += (p[o + 2] + mz - was[o + 2]) * this.grip * 0.5;
				}
			}
			for (let i = 0; i < n; i++) {
				const o = i * 3;
				let a = (p[o] + mx - was[o]) * inv;
				let b = (p[o + 1] + my - was[o + 1]) * inv;
				let c = (p[o + 2] + mz - was[o + 2]) * inv;
				const l = a * a + b * b + c * c;
				if (l > 900) {
					const k = 30 / Math.sqrt(l);
					a *= k;
					b *= k;
					c *= k;
				}
				v[o] = a;
				v[o + 1] = b;
				v[o + 2] = c;
			}
		}
		for (let i = 0; i < n * 3; i++) {
			from[i] = hold[i];
		}
		this.ox = x;
		this.oy = y;
		this.oz = z;
		for (let i = 0; i < n; i++) {
			if (!w[i]) {
				continue;
			}
			const o = i * 3;
			for (let k = 0; k < limbs.length; k++) {
				const c = limbs[k];
				const ux = c.bx - c.ax;
				const uy = c.by - c.ay;
				const uz = c.bz - c.az;
				const X = p[o] + x - c.ax;
				const Y = p[o + 1] + y - c.ay;
				const Z = p[o + 2] + z - c.az;
				const t = Math.max(
					0,
					Math.min(
						1,
						(X * ux + Y * uy + Z * uz) / (ux * ux + uy * uy + uz * uz + 1e-9),
					),
				);
				deep = Math.max(
					deep,
					c.r +
						((c.q ?? c.r) - c.r) * t -
						Math.hypot(X - ux * t, Y - uy * t, Z - uz * t),
				);
			}
		}
		this.deep = deep;
		let st = 0;
		for (let k = 0; k < this.nl; k++) {
			if (ls[k] === 0) {
				const A = li[k * 2] * 3;
				const B = li[k * 2 + 1] * 3;
				st = Math.max(
					st,
					Math.hypot(p[A] - p[B], p[A + 1] - p[B + 1], p[A + 2] - p[B + 2]) /
						ll[k] -
						1,
				);
			}
		}
		this.stretch = st;
	}
}
/**
 * A piece of cloth, `cols` by `rows`, hung by its first row. `at(c, r)` is
 * where each point is to begin with, relative to the wearer.
 */
export class Cloth extends Points {
	constructor(
		readonly cols: number,
		readonly rows: number,
		at: (c: number, r: number) => [number, number, number],
		o: { bend?: number; shear?: number } = {},
	) {
		super(cols * rows, cols * rows * 6);
		const id = (c: number, r: number) => r * cols + c;
		for (let r = 0; r < rows; r++) {
			for (let c = 0; c < cols; c++) {
				this.p.set(at(c, r), id(c, r) * 3);
				this.hold.set(at(c, r), id(c, r) * 3);
				if (!r) {
					this.pin(id(c, r));
				}
			}
		}
		const sh = o.shear ?? 2e-6;
		const be = o.bend ?? 4e-5;
		for (let r = 0; r < rows; r++) {
			for (let c = 0; c < cols; c++) {
				if (r + 1 < rows) {
					this.link(id(c, r), id(c, r + 1));
				}
				if (c + 1 < cols) {
					this.link(id(c, r), id(c + 1, r));
				}
				if (r + 1 < rows && c + 1 < cols) {
					this.link(id(c, r), id(c + 1, r + 1), sh);
					this.link(id(c + 1, r), id(c, r + 1), sh);
					this.face(id(c, r), id(c + 1, r), id(c + 1, r + 1));
					this.face(id(c, r), id(c + 1, r + 1), id(c, r + 1));
				}
				if (r + 2 < rows) {
					this.link(id(c, r), id(c, r + 2), be);
				}
				if (c + 2 < cols) {
					this.link(id(c, r), id(c + 2, r), be);
				}
			}
		}
		for (let c = 0; c < cols; c++) {
			let l = 0;
			for (let r = 1; r < rows; r++) {
				const a = id(c, r - 1) * 3;
				const b = id(c, r) * 3;
				l += Math.hypot(
					this.p[a] - this.p[b],
					this.p[a + 1] - this.p[b + 1],
					this.p[a + 2] - this.p[b + 2],
				);
				this.tether(id(c, r), id(c, 0), l);
			}
		}
	}
}
/** A rope of n points between two, or hung from one. */
export class Rope extends Points {
	constructor(
		n: number,
		at: (i: number) => [number, number, number],
		both = false,
		long?: number,
	) {
		super(n, n * 2);
		for (let i = 0; i < n; i++) {
			this.p.set(at(i), i * 3);
			this.hold.set(at(i), i * 3);
		}
		this.pin(0);
		if (both) {
			this.pin(n - 1);
		}
		for (let i = 0; i + 1 < n; i++) {
			this.link(i, i + 1, 0, long);
		}
		if (!both) {
			let l = 0;
			for (let i = 1; i < n; i++) {
				const a = at(i - 1);
				const b = at(i);
				l += long ?? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
				this.tether(i, 0, l);
			}
		}
	}
}
