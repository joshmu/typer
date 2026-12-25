// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The line the sentence is written along. No drawing and no rules here, only
 * geometry. It has no end.
 *
 * Two coordinates, and it matters which one you use:
 * u how far along the land. Things and bends live in u. Laying a bend never
 * moves what is already there. s how far along the road as the rider goes, up
 * hills and round detours. Letters live in s, so spacing is always even. Only a
 * window of it is kept: `trim` forgets what is far behind, so a run of any
 * length costs the same.
 */
import * as THREE from "three";

const STEP = 0.25;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** 0 to 1 with no jolt in speed or acceleration at either end. */
export const smoother = (x: number) => {
	const k = clamp01(x);
	return k * k * k * (k * (k * 6 - 15) + 10);
};
/** Rises over the first `edge` of the span, holds at 1, falls over the last. */
export const plateau = (x: number, edge = 0.3) =>
	x <= 0 || x >= 1 ? 0 : smoother(x / edge) * smoother((1 - x) / edge);

/** A turn or a change of height in the land itself. Fixed once laid. */
export interface Bend {
	u0: number;
	u1: number;
	/** radians, + is left, away from the camera */
	turn: number;
	/** net change of height */
	rise: number;
	/** Letters keep level tops on it, and climb or fall like stairs. */
	stairs?: boolean;
	/**
	 * This much of the rise is the way he is going, and not the lie of the land.
	 */
	way?: number;
}
/**
 * A local change of the road that eases in: what a word did to the ground.
 * Heights and offsets are 0 at both ends.
 */
export interface Swell {
	u0: number;
	u1: number;
	/** height above the land at x = 0..1 */
	lift(x: number): number;
	/** sideways, + is left */
	side(x: number): number;
	/**
	 * true: letters keep level tops and climb like stairs. false: they lie along
	 * the slope
	 */
	stairs: boolean;
	/**
	 * 0..1, how far it has come true. Driven by update(), unless something
	 * carries it up: then by that.
	 */
	k: number;
	v: number;
	held?: boolean;
}
export interface Spot {
	pos: THREE.Vector3;
	/** direction of travel, radians about y */
	heading: number;
	/** slope, + is up */
	pitch: number;
	/** 1 / radius, + is left */
	curve: number;
	stairs: number;
	u: number;
}
export const spot = (): Spot => ({
	pos: new THREE.Vector3(),
	heading: 0,
	pitch: 0,
	curve: 0,
	stairs: 0,
	u: 0,
});

export class Track {
	bends: Bend[] = [];
	swells: Swell[] = [];
	/** First sample kept, in samples from the start. */
	private i0 = 0;
	private sunk = 0;
	private readonly n: number;
	private bx: Float64Array;
	private by: Float64Array;
	private bz: Float64Array;
	private bh: Float64Array;
	private bk: Float64Array;
	private x: Float64Array;
	private y: Float64Array;
	private z: Float64Array;
	private s: Float64Array;
	private st: Float64Array;
	/**
	 * Changes whenever the shape does, so ground and scenery know to look again.
	 */
	version = 0;
	/** Everything before this u is as it was at the last version. */
	dirty = 0;
	private baseFrom = 0;
	constructor(length = 260) {
		this.n = Math.ceil(length / STEP) + 1;
		const f = () => new Float64Array(this.n);
		[
			this.bx,
			this.by,
			this.bz,
			this.bh,
			this.bk,
			this.x,
			this.y,
			this.z,
			this.s,
			this.st,
		] = [f(), f(), f(), f(), f(), f(), f(), f(), f(), f()];
		this.solve();
	}
	reset() {
		this.bends = [];
		this.swells = [];
		this.sunkWay = 0;
		this.i0 = this.sunk = this.baseFrom = this.dirty = 0;
		for (const a of [this.bx, this.by, this.bz, this.bh, this.bk, this.s]) {
			a.fill(0);
		}
		this.solve();
	}
	get start() {
		return this.i0 * STEP;
	}
	get end() {
		return (this.i0 + this.n - 1) * STEP;
	}
	/** Lay a bend. Only over land with no letters on it yet. */
	bend(
		u0: number,
		length: number,
		turn: number,
		rise = 0,
		way = 0,
		stairs = false,
	) {
		this.bends.push({ u0, u1: u0 + length, turn, rise, way, stairs });
		this.redo(u0);
		this.solve();
	}
	/**
	 * Make the ground change. Must start ahead of the rider: a swell never moves
	 * road that has been ridden.
	 */
	swell(
		u0: number,
		length: number,
		o: Partial<Pick<Swell, "lift" | "side" | "stairs">>,
		snap = false,
	): Swell {
		const w: Swell = {
			u0,
			u1: u0 + length,
			lift: o.lift ?? (() => 0),
			side: o.side ?? (() => 0),
			stairs: o.stairs ?? false,
			k: snap ? 1 : 0,
			v: snap ? 0 : 1e-6,
		};
		this.swells.push(w);
		this.dirty = Math.min(this.dirty, u0);
		this.solve();
		return w;
	}
	/**
	 * Everything words have done to the ground from u on moves along by d:
	 * something was written in before it.
	 */
	shift(u: number, d: number) {
		for (const w of this.swells) {
			if (w.u0 >= u) {
				w.u0 += d;
				w.u1 += d;
			}
		}
		this.dirty = Math.min(this.dirty, u);
		this.solve();
	}
	/** Undo what words did from u on. */
	cut(u: number) {
		const n = this.swells.length;
		this.swells = this.swells.filter((w) => w.u0 < u);
		if (this.swells.length !== n) {
			this.dirty = Math.min(this.dirty, u);
			this.solve();
		}
	}
	/**
	 * Take back the bends that start after u, for road that is going to be laid
	 * again another way. Gives back where the last one left ends.
	 */
	unbend(u: number): number {
		const n = this.bends.length;
		this.bends = this.bends.filter((b) => b.u0 < u);
		if (this.bends.length !== n) {
			this.redo(u);
			this.solve();
		}
		return Math.max(u, ...this.bends.map((b) => b.u1));
	}
	/** How high the ways he has gone have brought him. */
	get high() {
		let h = this.sunkWay;
		for (const b of this.bends) {
			h += b.way ?? 0;
		}
		return h;
	}
	private sunkWay = 0;
	private redo(u: number) {
		this.baseFrom = Math.min(
			this.baseFrom,
			Math.max(0, Math.floor(u / STEP) - this.i0 - 1),
		);
		this.dirty = Math.min(this.dirty, u);
	}
	/** A swell from u on has changed by itself. */
	touch(u: number) {
		this.dirty = Math.min(this.dirty, u);
		this.solve();
	}
	/** Swells come true with a slight overshoot, in about half a second. */
	update(dt: number) {
		let moved = false;
		for (const w of this.swells) {
			if (w.held || (w.k === 1 && w.v === 0)) {
				continue;
			}
			w.v += ((1 - w.k) * 110 - w.v * 15.5) * dt;
			w.k += w.v * dt;
			if (Math.abs(1 - w.k) < 0.002 && Math.abs(w.v) < 0.02) {
				w.k = 1;
				w.v = 0;
			}
			moved = true;
			this.dirty = Math.min(this.dirty, w.u0);
		}
		if (moved) {
			this.solve();
		}
		return moved;
	}
	/** Forget everything more than a little before u. */
	trim(u: number) {
		const drop = Math.floor(u / STEP) - this.i0;
		if (drop < 160) {
			return;
		}
		for (const a of [
			this.bx,
			this.by,
			this.bz,
			this.bh,
			this.bk,
			this.x,
			this.y,
			this.z,
			this.s,
			this.st,
		]) {
			a.copyWithin(0, drop);
		}
		this.i0 += drop;
		const from = this.start;
		for (const b of this.bends) {
			if (b.u1 <= from) {
				this.sunk += b.rise;
				this.sunkWay += b.way ?? 0;
			}
		}
		this.bends = this.bends.filter((b) => b.u1 > from);
		this.swells = this.swells.filter((w) => w.u1 > from);
		this.baseFrom = Math.max(1, this.n - drop);
		const keep = this.dirty;
		this.solve(true);
		this.dirty = keep;
	}
	private solve(kept = false) {
		const { n, bx, by, bz, bh, bk, x, y, z, s, st, i0 } = this;
		this.version++;
		if (this.baseFrom < n) {
			for (let i = this.baseFrom; i < n; i++) {
				const u = (i + i0) * STEP;
				let k = 0;
				let h = this.sunk;
				for (const b of this.bends) {
					const l = b.u1 - b.u0;
					const q = (u - b.u0) / l;
					if (q > 0 && q < 1) {
						k += (b.turn / l) * plateau(q) * 1.4286;
					}
					if (b.rise && q > 0) {
						h +=
							(b.way ?? 0) * Math.min(1, q) +
							(b.rise - (b.way ?? 0)) * smoother(q);
					}
				}
				bk[i] = k;
				by[i] = h;
				if (!i) {
					continue;
				}
				bh[i] = bh[i - 1] + ((k + bk[i - 1]) / 2) * STEP;
				const m = (bh[i] + bh[i - 1]) / 2;
				bx[i] = bx[i - 1] + Math.cos(m) * STEP;
				bz[i] = bz[i - 1] - Math.sin(m) * STEP;
			}
			this.baseFrom = n;
		}
		for (let i = 0; i < n; i++) {
			const u = (i + i0) * STEP;
			let lift = 0;
			let side = 0;
			st[i] = 0;
			for (const b of this.bends) {
				if (b.stairs && u > b.u0 && u < b.u1) {
					st[i] = 1;
				}
			}
			for (const w of this.swells) {
				const q = (u - w.u0) / (w.u1 - w.u0);
				if (q <= 0 || q >= 1) {
					continue;
				}
				lift += w.lift(q) * w.k;
				side += w.side(q) * w.k;
				if (w.stairs) {
					st[i] = 1;
				}
			}
			x[i] = bx[i] - Math.sin(bh[i]) * side;
			z[i] = bz[i] - Math.cos(bh[i]) * side;
			y[i] = by[i] + lift;
			if (i) {
				s[i] =
					s[i - 1] +
					Math.hypot(
						x[i] - x[i - 1],
						st[i] ? 0 : y[i] - y[i - 1],
						z[i] - z[i - 1],
					); // on stairs a letter needs its width level
			}
		}
		void kept;
	}
	private f(u: number) {
		return clamp01((u / STEP - this.i0) / (this.n - 1)) * (this.n - 1);
	}
	/** The land under the road, ignoring what words have done to it. */
	land(u: number, out: THREE.Vector3) {
		const f = this.f(u);
		const i = Math.min(this.n - 2, Math.floor(f));
		const k = f - i;
		const { bx, by, bz } = this;
		return out.set(
			bx[i] + (bx[i + 1] - bx[i]) * k,
			by[i] + (by[i + 1] - by[i]) * k,
			bz[i] + (bz[i + 1] - bz[i]) * k,
		);
	}
	heading(u: number) {
		return this.bh[Math.round(this.f(u))];
	}
	/** Any point beside the road: v to the left of it. */
	beside(u: number, v: number, out: THREE.Vector3) {
		const h = this.heading(u);
		this.land(u, out);
		out.x -= Math.sin(h) * v;
		out.z -= Math.cos(h) * v;
		return out;
	}
	private find(s: number) {
		let a = 0;
		let b = this.n - 1;
		while (b - a > 1) {
			const m = (a + b) >> 1;
			if (this.s[m] <= s) {
				a = m;
			} else {
				b = m;
			}
		}
		return a;
	}
	uAt(s: number) {
		const i = this.find(s);
		const l = this.s[i + 1] - this.s[i];
		return (i + this.i0 + (l > 0 ? (s - this.s[i]) / l : 0)) * STEP;
	}
	sAt(u: number) {
		const f = this.f(u);
		const i = Math.min(this.n - 2, Math.floor(f));
		return this.s[i] + (this.s[i + 1] - this.s[i]) * (f - i);
	}
	/** Where the road is at s, and which way it points. */
	at(s: number, out: Spot): Spot {
		if (s < this.s[0]) {
			const d = s - this.s[0];
			this.at(this.s[0], out);
			out.pos.x += Math.cos(out.heading) * d;
			out.pos.z -= Math.sin(out.heading) * d;
			return out;
		}
		const i = this.find(s);
		const { x, y, z } = this;
		const l = this.s[i + 1] - this.s[i] || 1;
		const k = (s - this.s[i]) / l;
		const a = Math.max(0, i - 1);
		const b = Math.min(this.n - 1, i + 2);
		out.pos.set(
			x[i] + (x[i + 1] - x[i]) * k,
			y[i] + (y[i + 1] - y[i]) * k,
			z[i] + (z[i + 1] - z[i]) * k,
		);
		const dx = x[b] - x[a];
		const dz = z[b] - z[a];
		const dy = y[b] - y[a];
		const d = Math.hypot(dx, dz) || 1e-4;
		out.heading = Math.atan2(-dz, dx);
		const near = this.bh[i];
		while (out.heading - near > Math.PI) {
			out.heading -= Math.PI * 2;
		}
		while (out.heading - near < -Math.PI) {
			out.heading += Math.PI * 2;
		}
		out.pitch = Math.atan2(dy, d);
		out.curve = this.bk[i];
		out.stairs = this.st[i];
		out.u = (i + this.i0 + k) * STEP;
		return out;
	}
	/**
	 * Mean heading over a stretch: what a camera should follow, so it never
	 * twitches with a detour.
	 */
	aim(u0: number, u1: number) {
		let h = 0;
		let n = 0;
		for (let u = Math.max(this.start, u0); u <= u1; u += 1) {
			h += this.heading(u);
			n++;
		}
		return n ? h / n : 0;
	}
}
/**
 * Turn a height profile into one the road can climb: never steeper than
 * `slope`, always clear of the body, with its ends on the ground.
 */
export function drape(
	heights: [number, number][],
	slope: number,
	clear = 0.15,
): { length: number; before: number; lift(x: number): number; top: number } {
	const x0 = heights[0][0];
	const x1 = heights[heights.length - 1][0];
	const pad = 1.6;
	const a =
		Math.min(x0, ...heights.map(([x, y]) => x - (y + clear) / slope)) - pad;
	const b =
		Math.max(x1, ...heights.map(([x, y]) => x + (y + clear) / slope)) + pad;
	const length = b - a;
	const M = 96;
	const raw = Array.from({ length: M + 1 }, (_, i) => {
		const x = a + (length * i) / M;
		let h = 0;
		for (const [px, py] of heights) {
			h = Math.max(h, py + clear - Math.abs(px - x) * slope);
		}
		return h;
	});
	const r = Math.max(1, Math.round((M * pad * 0.33) / length));
	const pass = (src: number[], n: number, f: (xs: number[]) => number) =>
		src.map((_, q) =>
			f(
				Array.from(
					{ length: n * 2 + 1 },
					(_, k) => src[Math.min(M, Math.max(0, q - n + k))],
				),
			),
		);
	let ys = pass(raw, r * 2, (xs) => Math.max(...xs));
	for (let q = 0; q < 2; q++) {
		ys = pass(ys, r, (xs) => xs.reduce((m, x) => m + x, 0) / xs.length);
	}
	ys = ys.map((h, q) => h * smoother(q / 3) * smoother((M - q) / 3));
	return {
		length,
		before: x0 - a,
		top: Math.max(...ys),
		lift: (x) => {
			const f = clamp01(x) * M;
			const i = Math.min(M - 1, Math.floor(f));
			return ys[i] + (ys[i + 1] - ys[i]) * (f - i);
		},
	};
}
