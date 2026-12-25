// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Water with weight. A sheet of heights that waves run across, and a push on
 * whatever is in it: as much as the water it moves aside, at each corner, so a
 * floe tips when somebody steps on its edge. `splash` is a blow to the surface:
 * a hole, a ring, drops thrown up that fall back and make rings of their own.
 * Something enormous makes a wave that arrives.
 */
import type { Chips } from "./loose";
import { G, type Solver } from "./solver";
export class Water {
	readonly h: Float32Array;
	readonly v: Float32Array;
	awake = 0;
	/** Heaviness against stone at 1: concrete sinks, ice floats. */
	static readonly DENSITY = 0.44;
	private quiet = 0;
	constructor(
		readonly nx = 96,
		readonly nz = 64,
		readonly d = 0.35,
		readonly x0 = 0,
		readonly z0 = 0,
		readonly level = 0,
		readonly deep = 3,
		/** How far down a wave can feel: speed is the root of G times this. */
		private feel = 1.6,
	) {
		this.h = new Float32Array(nx * nz);
		this.v = new Float32Array(nx * nz);
	}
	height(x: number, z: number) {
		const i = (x - this.x0) / this.d;
		const j = (z - this.z0) / this.d;
		const a = Math.floor(i);
		const b = Math.floor(j);
		if (a < 0 || b < 0 || a >= this.nx - 1 || b >= this.nz - 1) {
			return this.level;
		}
		const u = i - a;
		const w = j - b;
		const k = b * this.nx + a;
		const { h, nx } = this;
		return (
			this.level +
			(h[k] * (1 - u) + h[k + 1] * u) * (1 - w) +
			(h[k + nx] * (1 - u) + h[k + nx + 1] * u) * w
		);
	}
	/**
	 * Something this wide goes in this fast. The water it pushes down comes up
	 * round it, so there is always as much as there was.
	 */
	press(x: number, z: number, r: number, speed: number) {
		const { nx, nz, d } = this;
		const a = Math.max(1, Math.floor((x - r * 2 - this.x0) / d));
		const b = Math.min(nx - 2, Math.ceil((x + r * 2 - this.x0) / d));
		const c = Math.max(1, Math.floor((z - r * 2 - this.z0) / d));
		const e = Math.min(nz - 2, Math.ceil((z + r * 2 - this.z0) / d));
		let sum = 0;
		let n = 0;
		for (let j = c; j <= e; j++) {
			for (let i = a; i <= b; i++) {
				const q = Math.hypot(this.x0 + i * d - x, this.z0 + j * d - z) / r;
				if (q > 2) {
					continue;
				}
				const f = q < 1 ? -(1 - q * q) : 0;
				this.v[j * nx + i] += f * speed;
				sum += f * speed;
				if (q >= 1) {
					n++;
				}
			}
		}
		if (n) {
			for (let j = c; j <= e; j++) {
				for (let i = a; i <= b; i++) {
					const q = Math.hypot(this.x0 + i * d - x, this.z0 + j * d - z) / r;
					if (q >= 1 && q <= 2) {
						this.v[j * nx + i] -= sum / n;
					}
				}
			}
		}
		this.quiet = 0;
	}
	/**
	 * `m` is how heavy it is against him, `v` how fast it comes down. Drops go up
	 * as fast as it came, and further out the wider it is.
	 */
	splash(
		x: number,
		z: number,
		r: number,
		v: number,
		chips: Chips | null,
		colour = 0xd6e6e6,
	) {
		this.press(x, z, r, v * 0.55);
		if (!chips) {
			return;
		}
		const y = this.level + 0.05;
		chips.colour(colour);
		const n = Math.min(70, Math.round(10 + 16 * r * Math.sqrt(v)));
		for (let k = 0; k < n; k++) {
			const a = (k / n) * 6.283 + chips.rnd() * 0.4;
			const out = r * (0.75 + 0.35 * chips.rnd());
			const up = v * (0.35 + 0.75 * chips.rnd());
			/* a crown, leaning out */
			chips.put(
				x + Math.cos(a) * out,
				y,
				z + Math.sin(a) * out,
				Math.cos(a) * up * 0.42,
				up,
				Math.sin(a) * up * 0.42,
				0.05 + 0.1 * chips.rnd() * Math.min(1.6, r),
				6,
				1,
			);
		}
		/* and the jet from the middle, when the hole shuts */
		for (let k = 0; k < n * 0.35; k++) {
			chips.put(
				x + (chips.rnd() - 0.5) * r * 0.3,
				y - 0.1,
				z + (chips.rnd() - 0.5) * r * 0.3,
				(chips.rnd() - 0.5) * 0.9,
				v * (0.6 + 0.7 * chips.rnd()),
				(chips.rnd() - 0.5) * 0.9,
				0.06 + 0.08 * chips.rnd(),
				6,
				1,
			);
		}
	}
	step(dt: number) {
		if (this.quiet > 1.5) {
			this.awake = 0;
			return;
		}
		const { nx, nz, h, v, d } = this;
		const n = 2;
		const s = dt / n;
		const c = (G * this.feel) / (d * d);
		const keep = Math.exp(-0.22 * s);
		let most = 0;
		for (let q = 0; q < n; q++) {
			for (let j = 1; j < nz - 1; j++) {
				for (let i = 1, k = j * nx + 1; i < nx - 1; i++, k++) {
					v[k] =
						(v[k] +
							c *
								(h[k - 1] + h[k + 1] + h[k - nx] + h[k + nx] - 4 * h[k]) *
								s) *
						keep;
				}
			}
			for (let j = 1; j < nz - 1; j++) {
				for (let i = 1, k = j * nx + 1; i < nx - 1; i++, k++) {
					h[k] += v[k] * s;
					const a = Math.abs(v[k]);
					if (a > most) {
						most = a;
					}
				}
			}
			/* waves run out at the edges and do not come back */
			for (let i = 0; i < nx; i++) {
				h[i] += (h[i + nx] - h[i]) * 0.3;
				const b = (nz - 1) * nx + i;
				h[b] += (h[b - nx] - h[b]) * 0.3;
			}
			for (let j = 0; j < nz; j++) {
				const a = j * nx;
				h[a] += (h[a + 1] - h[a]) * 0.3;
				h[a + nx - 1] += (h[a + nx - 2] - h[a + nx - 1]) * 0.3;
			}
		}
		this.awake = nx * nz;
		if (most < 0.012) {
			this.quiet += dt;
		} else {
			this.quiet = 0;
		}
	}
	private wet = new Uint8Array(1024);
	/** Hold up everything that is in it. Call before the solver's step. */
	lift(s: Solver, dt: number, chips: Chips | null = null) {
		for (let i = 0; i < s.max; i++) {
			const m = s.mass(i);
			if (!m) {
				continue;
			}
			const hull = s.shape(i);
			if (!hull) {
				continue;
			}
			const o = i * 7;
			const p = s.pose;
			if (s.asleep(i)) {
				if (
					Math.abs(this.height(p[o], p[o + 2]) - this.level) < 0.03 ||
					p[o + 1] < this.level - hull.radius
				) {
					continue;
				}
				s.wake(i);
			}
			if (p[o + 1] - hull.radius > this.level + 0.7) {
				this.wet[i] = 0;
				continue;
			}
			const n = hull.v.length / 3;
			const W = s.corners(i);
			const y0 = this.height(p[o], p[o + 2]);
			const vy = s.move[i * 6 + 1];
			if (!this.wet[i] && p[o + 1] - hull.radius * 0.4 < y0) {
				this.wet[i] = 1;
				if (vy < -1) {
					this.splash(p[o], p[o + 2], hull.radius * 0.9, -vy, chips);
				}
			}
			const push = (hull.volume * Water.DENSITY * G * dt) / n;
			const tall = Math.max(0.12, hull.thin);
			const N = s.normals(i);
			const q = hull.flat * 3;
			const nx = N[q];
			const ny = N[q + 1];
			const nz = N[q + 2];
			let any = 0;
			for (let k = 0; k < n; k++) {
				const x = W[k * 3];
				const y = W[k * 3 + 1];
				const z = W[k * 3 + 2];
				/*
				 * each corner stands for the piece of it that is there, measured from
				 * half way through
				 */
				const off =
					((x - p[o]) * nx + (y - p[o + 1]) * ny + (z - p[o + 2]) * nz) * ny;
				const u = Math.max(
					0,
					Math.min(1, (this.height(x, z) - y + off) / tall + 0.5),
				);
				if (u) {
					any += u;
					s.nudge(i, x, y, z, 0, push * u, 0);
				}
			}
			if (any && (any / n) * hull.volume * Water.DENSITY > m * 1.02) {
				s.stay(i);
			}
			if (any) {
				s.slow(
					i,
					1 - Math.min(0.5, (any / n) * dt * 2.6),
					1 - Math.min(0.5, (any / n) * dt * 2.0),
				);
			}
		}
	}
}
