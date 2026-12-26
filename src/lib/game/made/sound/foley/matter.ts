// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What things are made of. Nothing here is an oscillator with an envelope:
 * things have modes that die by themselves, the high ones first; they are
 * struck with something soft or hard, cracked, dragged, wetted, burnt. Every
 * number is a size, a loss or a time. Pure: no audio context, no clock, no
 * Math.random.
 */
import { type Buf, clamp, lerp, Rng, TAU } from "./tools";

export { clamp, lerp, Rng, TAU };
export type Curve = (u: number) => number;
/**
 * One way a body can ring: how high, how much of it, how long (seconds to 1/e).
 */
export type Mode = [f: number, a: number, tau: number];
export type Body = Mode[];

/**
 * How much a second of it is lost: the inner loss of the stuff (1/Q), and what
 * the ground it lies on takes.
 */
export interface Stuff {
	eta: number;
	hold: number;
}
export const STUFF = {
	tar: { eta: 0.085, hold: 60 },
	stone: { eta: 0.017, hold: 26 },
	concrete: { eta: 0.026, hold: 34 },
	basalt: { eta: 0.008, hold: 14 },
	wood: { eta: 0.02, hold: 18 },
	dry: { eta: 0.011, hold: 12 },
	rotten: { eta: 0.05, hold: 40 },
	bone: { eta: 0.014, hold: 24 },
	iron: { eta: 0.0016, hold: 1.6 },
	rust: { eta: 0.006, hold: 7 },
	steel: { eta: 0.0007, hold: 1.1 },
	tile: { eta: 0.007, hold: 20 },
	ice: { eta: 0.0065, hold: 11 },
	glass: { eta: 0.0024, hold: 6 },
	hide: { eta: 0.16, hold: 50 },
	horn: { eta: 0.03, hold: 22 },
} satisfies Record<string, Stuff>;
const tauOf = (f: number, s: Stuff) => 1 / (s.hold + Math.PI * s.eta * f);

/** A lump: ways of ringing crowd together the higher one goes. */
export function lump(rng: Rng, f1: number, s: Stuff, n = 9): Body {
	const b: Body = [];
	for (let k = 1; k <= n; k++) {
		const f = f1 * k ** 0.52 * (k === 1 ? 1 : rng.range(0.94, 1.07));
		b.push([f, rng.range(0.35, 1) * k ** -0.25, tauOf(f, s)]);
	}
	return b;
}
/**
 * A slab or a sheet, struck at one point of it: `x`, `y` from 0 to 1. Every
 * point of a slab has a sound of its own.
 */
export function slab(
	f1: number,
	s: Stuff,
	x: number,
	y: number,
	o: { long?: number; n?: number; warp?: number; rng?: Rng } = {},
): Body {
	const L = o.long ?? 1.62;
	const all: Body = [];
	const base = 1 + 1 / (L * L);
	for (let m = 1; m <= 6; m++) {
		for (let k = 1; k <= 7; k++) {
			let f = (f1 * (m * m + (k * k) / (L * L))) / base;
			if (o.rng && m + k > 2) {
				f *= 1 + (o.warp ?? 0.03) * (o.rng.next() * 2 - 1);
			}
			const a = Math.abs(Math.sin(m * Math.PI * x) * Math.sin(k * Math.PI * y));
			if (a > 0.04) {
				all.push([f, a, tauOf(f, s)]);
			}
		}
	}
	return all.sort((p, q) => p[0] - q[0]).slice(0, o.n ?? 14);
}
/**
 * A great plate of metal, hit hard: not a dozen notes but hundreds, closer
 * together the higher they lie, and none of them the leader.
 */
export function crash(
	rng: Rng,
	f1: number,
	o: { n?: number; tau?: number; top?: number; tilt?: number } = {},
): Body {
	const n = o.n ?? 90;
	const top = o.top ?? 7500;
	const tau = o.tau ?? 0.7;
	const b: Body = [];
	for (let i = 0; i < n; i++) {
		const u = (i + rng.next()) / n;
		const f = f1 * (top / f1) ** (u ** 0.72);
		b.push([
			f,
			rng.range(0.25, 1) *
				(f1 / f) ** (o.tilt ?? 0.3) *
				Math.min(1, 0.35 + u * 4),
			(tau * rng.range(0.5, 1.15)) / (1 + f / 900) + 0.012,
		]);
	}
	return b;
}
/** A bar, a beam, a bone, free at both ends. */
export function bar(rng: Rng, f1: number, s: Stuff, n = 6, warp = 0.02): Body {
	return [1, 2.757, 5.404, 8.933, 13.34, 18.64, 24.8]
		.slice(0, n)
		.map((r, i) => {
			const f = f1 * r * (i ? 1 + warp * (rng.next() * 2 - 1) : 1);
			return [f, rng.range(0.5, 1) / (1 + i * 0.35), tauOf(f, s)];
		});
}
/**
 * Cast bronze: a hum an octave under the note, a minor third, and pairs that
 * beat.
 */
export function bell(rng: Rng, f: number, tau: number): Body {
	const b: Body = [];
	for (const [r, a, t] of [
		[0.5, 0.55, 1.6],
		[1, 1, 1],
		[1.195, 0.75, 0.75],
		[1.5, 0.4, 0.5],
		[2, 0.9, 0.42],
		[2.52, 0.3, 0.26],
		[2.67, 0.34, 0.24],
		[3.01, 0.42, 0.2],
		[4.17, 0.3, 0.12],
		[5.43, 0.22, 0.08],
		[6.8, 0.15, 0.05],
	] as const) {
		const d = rng.range(0.0012, 0.004);
		b.push(
			[f * r * (1 - d), a * 0.6, tau * t],
			[f * r * (1 + d), a * 0.5, tau * t * 0.94],
		);
	}
	return b;
}
/** The same thing, larger or smaller, or of other stuff. */
export const scaled = (b: Body, by: number): Body =>
	b.map(([f, a, t]) => [f * by, a, t / Math.sqrt(by)]);

/**
 * A slow, uneven wandering between 0 and 1, as wind and fire have: several
 * speeds at once, the slow ones larger.
 */
export function wander(rng: Rng, turns: number, oct = 3): Curve {
	const rows = Array.from({ length: oct }, (_, o) =>
		Array.from({ length: Math.ceil(turns * 2.3 ** o) + 2 }, () => rng.next()),
	);
	let sum = 0;
	for (let o = 0; o < oct; o++) {
		sum += 0.55 ** o;
	}
	return (u) => {
		let v = 0;
		for (let o = 0; o < oct; o++) {
			const p = clamp(u, 0, 0.99999) * turns * 2.3 ** o;
			const i = p | 0;
			const w = p - i;
			const t = w * w * (3 - 2 * w);
			v += 0.55 ** o * (rows[o][i] * (1 - t) + rows[o][i + 1] * t);
		}
		return v / sum;
	};
}
/** Many small and a few large: how breaking things share out their strength. */
export const pareto = (rng: Rng, a = 1.4) =>
	Math.min(1, 0.04 * (1 - rng.next() * 0.9995) ** (-1 / a));
export const fall =
	(p = 2): Curve =>
	(u) =>
		(1 - u) ** p;
export const hump =
	(at = 0.3, p = 1.5): Curve =>
	(u) =>
		u < at ? (u / at) ** 1.3 : ((1 - u) / (1 - at)) ** p;

/**
 * White noise, once: five and a half seconds of it, begun somewhere else each
 * time.
 */
const MANY = 1 << 18;
const NOISE = new Float32Array(MANY);
{
	const r = new Rng(90210);
	for (let i = 0; i < MANY; i++) {
		NOISE[i] = r.next() * 2 - 1;
	}
}
/**
 * Paper to work on, used again and again: making new arrays costs more than
 * filling them.
 */
const pads: Float32Array[] = [];
function pad(which: number, n: number) {
	if (!pads[which] || pads[which].length < n) {
		pads[which] = new Float32Array(Math.ceil(n * 1.3));
	}
	return pads[which].subarray(0, n).fill(0);
}
const LOUD = [1, 0.85, 0.5, 0.32, 0.2];
const WIDE1 = [0.62, 0.8, 0.98, 1, 1];
const WIDE2 = [0.75, 0.14, 0, 0, 0];
const SHARP = [3.2, 5, 6, 7, 7];
/**
 * Its strongest moment, but for the one or two samples that stand out of it.
 */
function top(...ch: Float32Array[]) {
	let pk = 1e-9;
	for (const x of ch) {
		for (let i = 0; i < x.length; i += 1) {
			const v = Math.abs(x[i]);
			if (v > pk) {
				pk = v;
			}
		}
	}
	return pk;
}
/**
 * What a band of noise has to be turned up by, so that a narrow one is as
 * strong as a wide one (0.25 all through).
 */
const even = (sr: number, lo: number, hi: number) =>
	0.433 * Math.sqrt(sr / 2 / Math.max(25, 0.85 * hi - 0.95 * lo));
/**
 * The bench: one sound, one or two sides. Everything is put on it at a time and
 * a place.
 */
export class Bench {
	readonly l: Buf;
	readonly r: Buf;
	readonly n: number;
	readonly mono: boolean;
	constructor(
		readonly sr: number,
		readonly s: number,
		readonly rng: Rng,
		sides: 1 | 2 = 2,
	) {
		this.n = Math.floor(sr * s);
		this.l = new Float32Array(this.n) as Buf;
		this.mono = sides === 1;
		this.r = this.mono ? this.l : (new Float32Array(this.n) as Buf);
	}
	get out(): Buf[] {
		return this.mono ? [this.l] : [this.l, this.r];
	}
	/** Put a finished piece on it. */
	lay(x: Float32Array, at: number, g = 1, pan = 0) {
		const o = Math.floor(at * this.sr);
		const [gl, gr] = this.sides(pan, g);
		const from = Math.max(0, -o);
		const to = Math.min(x.length, this.n - o);
		const { l, r } = this;
		if (this.mono) {
			for (let i = from; i < to; i++) {
				l[o + i] += x[i] * g;
			}
		} else {
			for (let i = from; i < to; i++) {
				l[o + i] += x[i] * gl;
				r[o + i] += x[i] * gr;
			}
		}
	}
	private sides(pan: number, g: number): [number, number] {
		const a = ((clamp(pan, -1, 1) + 1) * Math.PI) / 4;
		return [Math.cos(a) * g * 1.19, Math.sin(a) * g * 1.19];
	}
	/** One mode, left to die. */
	ring(at: number, f: number, a: number, tau: number, pan = 0) {
		const { sr, l, r } = this;
		if (f > sr * 0.45 || f < 14 || a < 1e-5) {
			return;
		}
		const from = Math.max(0, Math.floor(at * sr));
		const end = Math.min(this.n, from + Math.ceil(tau * sr * 6));
		const d = Math.exp(-1 / (tau * sr));
		const c = 2 * d * Math.cos((TAU * f) / sr);
		const d2 = d * d;
		let y1 = 0;
		let y2 = (-a * Math.sin((TAU * f) / sr)) / d;
		if (this.mono) {
			for (let i = from; i < end; i++) {
				const y = c * y1 - d2 * y2;
				y2 = y1;
				y1 = y;
				l[i] += y;
			}
			return;
		}
		const [gl, gr] = this.sides(pan, 1);
		for (let i = from; i < end; i++) {
			const y = c * y1 - d2 * y2;
			y2 = y1;
			y1 = y;
			l[i] += y * gl;
			r[i] += y * gr;
		}
	}
	/**
	 * Strike a body. `tc`: how long the two touch, in seconds. Something soft
	 * touches long and wakes only the low modes.
	 */
	strike(at: number, body: Body, g = 1, tc = 0.0004, pan = 0, wide = 0) {
		for (const [f, a, t] of body) {
			this.ring(
				at,
				f,
				(a * g) / (1 + (1.9 * f * tc) ** 2),
				t,
				wide ? pan + wide * (this.rng.next() * 2 - 1) : pan,
			);
		}
	}
	/**
	 * The touch itself: two rough faces meeting, a few thousandths of a second of
	 * it, before anything rings.
	 */
	touch(at: number, g: number, dur: number, lo: number, hi: number, pan = 0) {
		this.wash({
			at,
			dur,
			lo,
			hi,
			gain: (u) => g * (1 - u) ** 2.2,
			pan,
			sharp: true,
		});
	}
	/**
	 * Noise between two edges that can move: air, spray, dust, sand. `wide` 0 to
	 * 1: how different the two sides are.
	 */
	wash(o: {
		at?: number;
		dur: number;
		lo: number | Curve;
		hi: number | Curve;
		gain: Curve;
		pan?: number | Curve;
		wide?: number;
		sharp?: boolean;
	}) {
		const { sr, rng } = this;
		const from = Math.max(0, Math.floor((o.at ?? 0) * sr));
		const n = Math.min(this.n - from, Math.floor(o.dur * sr));
		if (n <= 0) {
			return;
		}
		const lo = typeof o.lo === "number" ? () => o.lo as number : o.lo;
		const hi = typeof o.hi === "number" ? () => o.hi as number : o.hi;
		const pan = typeof o.pan === "function" ? o.pan : null;
		const both = !this.mono && (o.wide ?? 0) > 0;
		const w = o.wide ?? 0;
		const m = Math.sqrt(1 - w * w * 0.5);
		let kl = 0;
		let kh = 0;
		let g = o.sharp ? o.gain(0) * even(sr, lo(0), hi(0)) : 0;
		let gTo = 0;
		let gl = 1;
		let gr = 1;
		const follow = o.sharp ? 1 : 0.04;
		if (!pan) {
			[gl, gr] = this.sides((o.pan as number) ?? 0, 1);
		}
		const { l, r } = this;
		let p0 = rng.int(MANY);
		let p1 = rng.int(MANY);
		let a0 = 0;
		let a1 = 0;
		let a2 = 0;
		let a3 = 0;
		let b0 = 0;
		let b1 = 0;
		let b2 = 0;
		let b3 = 0;
		for (let i = 0; i < n; i++) {
			if ((i & 31) === 0) {
				const u = i / n;
				kl = 1 - Math.exp((-TAU * clamp(lo(u), 5, sr * 0.4)) / sr);
				kh = 1 - Math.exp((-TAU * clamp(hi(u), 10, sr * 0.45)) / sr);
				gTo =
					o.gain(u) *
					even(sr, clamp(lo(u), 5, sr * 0.4), clamp(hi(u), 10, sr * 0.45));
				if (pan) {
					[gl, gr] = this.sides(pan(u), 1);
				}
			}
			g += (gTo - g) * follow;
			const x = NOISE[p0];
			p0 = (p0 + 1) & (MANY - 1);
			a0 += (x - a0) * kh;
			a1 += (a0 - a1) * kh;
			a2 += (a1 - a2) * kl;
			const h = a1 - a2;
			a3 += (h - a3) * kl;
			const y = (h - a3) * g;
			if (!both) {
				if (this.mono) {
					l[from + i] += y;
				} else {
					l[from + i] += y * gl;
					r[from + i] += y * gr;
				}
				continue;
			}
			const q = NOISE[p1];
			p1 = (p1 + 1) & (MANY - 1);
			b0 += (q - b0) * kh;
			b1 += (b0 - b1) * kh;
			b2 += (b1 - b2) * kl;
			const e = b1 - b2;
			b3 += (e - b3) * kl;
			const z = (e - b3) * g;
			l[from + i] += (y * m + z * w * 0.707) * gl;
			r[from + i] += (y * m - z * w * 0.707) * gr;
		}
	}
	/**
	 * Something goes on touching a body: it is dragged, rubbed, rained on. `e` is
	 * what the touching does, and the body answers. `g` is the strongest it gets.
	 */
	through(e: Float32Array, at: number, body: Body, g = 1, pan = 0, wide = 0) {
		const { sr } = this;
		const from = Math.max(0, Math.floor(at * sr));
		let long = 0;
		for (const [, , t] of body) {
			long = Math.max(long, t);
		}
		const n = Math.min(this.n - from, e.length + Math.floor(long * sr * 6));
		if (n <= 0) {
			return;
		}
		const L = pad(0, n);
		const R = this.mono ? L : pad(1, n);
		for (const [f, a, t] of body) {
			if (f > sr * 0.45) {
				continue;
			}
			const d = Math.exp(-1 / (t * sr));
			const c = 2 * d * Math.cos((TAU * f) / sr);
			const d2 = d * d;
			const k = a * Math.sin((TAU * f) / sr);
			const m = Math.min(n, e.length + Math.floor(t * sr * 6));
			const [gl, gr] = this.sides(
				wide ? pan + wide * (this.rng.next() * 2 - 1) : pan,
				k,
			);
			let y1 = 0;
			let y2 = 0;
			const E = Math.min(m, e.length);
			if (this.mono) {
				for (let i = 0; i < m; i++) {
					const y = c * y1 - d2 * y2 + (i < E ? e[i] : 0);
					y2 = y1;
					y1 = y;
					L[i] += y * k;
				}
			} else {
				for (let i = 0; i < m; i++) {
					const y = c * y1 - d2 * y2 + (i < E ? e[i] : 0);
					y2 = y1;
					y1 = y;
					L[i] += y * gl;
					R[i] += y * gr;
				}
			}
		}
		const k = g / top(L, R);
		const { l, r } = this;
		for (let i = 0; i < n; i++) {
			l[from + i] += L[i] * k;
		}
		if (!this.mono) {
			for (let i = 0; i < n; i++) {
				r[from + i] += R[i] * k;
			}
		}
	}

	// ---- breaking
	/**
	 * It gives way: one crack, then the small ones after it, fewer and fewer.
	 * `f`: how high its pieces ring, from the largest to the smallest.
	 */
	crack(
		at: number,
		g: number,
		o: {
			f: [number, number];
			stuff: Stuff;
			n?: number;
			dur?: number;
			pan?: number;
			wide?: number;
			snap?: number;
		},
	) {
		const { rng } = this;
		const pan = o.pan ?? 0;
		const wide = o.wide ?? 0.4;
		const snap = o.snap ?? 1;
		const dead = o.stuff.eta > 0.012 ? 0.45 : 1;
		if (snap) {
			this.touch(at, g * 1.5 * snap, 0.0035, 300, 9000, pan);
			this.touch(at, g * 0.9 * snap, 0.018, 180, 2600, pan);
		}
		this.strike(at, lump(rng, o.f[0], o.stuff, 8), g, 0.00018, pan, wide * 0.4);
		const n = o.n ?? 22;
		const dur = o.dur ?? 0.4;
		for (let i = 0; i < n; i++) {
			const u = rng.next();
			const t = (dur * (Math.exp(u * 3.2) - 1)) / (Math.exp(3.2) - 1);
			const e = pareto(rng, 1.1) * (1 - t / dur) ** 0.7;
			const f =
				o.f[0] *
				(o.f[1] / o.f[0]) **
					clamp(1 - e ** 0.35 + rng.range(-0.15, 0.15), 0, 1);
			const p = pan + wide * (rng.next() * 2 - 1);
			this.strike(
				at + 0.002 + t,
				lump(rng, f, o.stuff, 4),
				g * 1.3 * e * dead,
				0.0001,
				p,
			);
			this.touch(at + 0.002 + t, (g * 1.2 * e) / dead, 0.003, f * 0.5, 9000, p);
		}
	}
	/**
	 * Pieces come down, each bounces a few times, lower and quicker, and lies
	 * still. `f` as in `crack`: low is large.
	 */
	rubble(
		at: number,
		dur: number,
		n: number,
		g: number,
		o: {
			f: [number, number];
			stuff: Stuff;
			first?: number;
			pan?: number;
			wide?: number;
			back?: number;
			floor?: number;
			onto?: Body;
		},
	) {
		const { rng } = this;
		const wide = o.wide ?? 0.8;
		/* stone hardly rings: what rings there is heard as plastic */
		const dead = o.stuff.eta > 0.012 ? 0.45 : 1;
		for (let i = 0; i < n; i++) {
			const size = pareto(rng, 1.2);
			const f =
				o.f[0] *
				(o.f[1] / o.f[0]) **
					clamp(1 - size ** 0.3 + rng.range(-0.1, 0.25), 0, 1);
			let t = at + dur * rng.next() ** (o.first ?? 1.7);
			let v = rng.range(0.4, 1) * (0.3 + size ** 0.5);
			const p = clamp((o.pan ?? 0) + wide * (rng.next() * 2 - 1), -1, 1);
			const body = lump(rng, f, o.stuff, 5);
			let gap = rng.range(0.05, 0.13) * (0.5 + v);
			const back = (o.back ?? 0.42) * rng.range(0.8, 1.2);
			const tc = 0.14 / f;
			for (let b = 0; b < 9 && v > 0.03; b++) {
				const turned = body.map(
					([q, a, d]) => [q, a * rng.range(0.25, 1.2), d] as Mode,
				);
				this.strike(t, turned, g * v * 0.6 * dead, tc, p);
				this.touch(
					t,
					(g * v * 0.34) / dead,
					0.004 + 0.8 / f,
					f * 0.6,
					Math.min(7000, f * 7),
					p,
				);
				if (o.onto) {
					this.strike(t, o.onto, g * v * 0.18, tc * 2, p);
				}
				t += gap;
				gap *= back + 0.18;
				v *= back;
			}
		}
	}
	/**
	 * Hundreds of very small ones: grit, sand, crumbs, sparks of ice. Sparse, so
	 * it stays grain and never becomes hiss.
	 */
	grit(
		at: number,
		dur: number,
		per: number,
		g: number,
		o: {
			f: [number, number];
			tau?: number;
			gain?: Curve;
			pan?: number;
			wide?: number;
			a?: number;
		},
	) {
		const { rng } = this;
		const env = o.gain ?? fall(1.5);
		let t = 0;
		while (t < dur) {
			t += -Math.log(1 - rng.next() * 0.9999) / per;
			if (t >= dur) {
				break;
			}
			const e = pareto(rng, o.a ?? 1.3) * env(t / dur);
			if (e < 0.004) {
				continue;
			}
			const f = o.f[0] * (o.f[1] / o.f[0]) ** rng.next();
			const tau = (o.tau ?? 0.0018) * rng.range(0.5, 1.6);
			this.ring(
				at + t,
				f,
				g * 1.5 * e,
				tau,
				(o.pan ?? 0) + (o.wide ?? 0.5) * (rng.next() * 2 - 1),
			);
		}
	}
	/**
	 * Broken stone under a load. It doesn't ring: every piece is a small dull
	 * noise, thousands of them, large ones slow and few, small ones quick and
	 * many. `size` in Hz, from the largest to the smallest.
	 */
	crunch(
		at: number,
		dur: number,
		g: number,
		o: {
			size: [number, number];
			per?: number;
			gain?: Curve;
			pan?: number;
			wide?: number;
			even?: number;
		},
	) {
		const { rng, sr } = this;
		const env = o.gain ?? hump(0.06, 1.6);
		const per = o.per ?? 900;
		const from = Math.floor(at * sr);
		const { l, r } = this;
		let t = 0;
		while (t < dur) {
			t += -Math.log(1 - rng.next() * 0.999) / per;
			if (t >= dur) {
				break;
			}
			const x = rng.next() ** 0.7;
			const f =
				o.size[0] * (o.size[1] / o.size[0]) ** x * rng.range(0.85, 1.18);
			const a =
				g *
				env(t / dur) *
				(o.even ? 1 : 0.18 + 1.1 * pareto(rng, 1.3)) *
				(o.size[0] / f) ** 0.35;
			if (a < 0.0015) {
				continue;
			}
			const n = Math.floor((sr * rng.range(1.6, 3.4)) / f);
			const [gl, gr] = this.mono
				? [a, a]
				: this.sides((o.pan ?? 0) + (o.wide ?? 0.5) * (rng.next() * 2 - 1), a);
			let p = rng.int(MANY);
			let lo = 0;
			let lo2 = 0;
			let hi = 0;
			const k = 1 - Math.exp((-TAU * f * 1.5) / sr);
			const kh = 1 - Math.exp((-TAU * f * 0.4) / sr);
			const i0 = from + Math.floor(t * sr);
			const lift = Math.sqrt(sr / f) * 0.55;
			for (let i = 0; i < n && i0 + i < this.n; i++) {
				const u = i / n;
				lo += (NOISE[p] - lo) * k;
				p = (p + 1) & (MANY - 1);
				lo2 += (lo - lo2) * k;
				hi += (lo2 - hi) * kh;
				const y = (lo2 - hi) * lift * Math.sin(Math.PI * Math.sqrt(u)) ** 2;
				if (this.mono) {
					l[i0 + i] += y * gl;
				} else {
					l[i0 + i] += y * gl;
					r[i0 + i] += y * gr;
				}
			}
		}
	}
	// ---- dragging
	/**
	 * Stick and slip: it holds, and lets go, and holds. `rate`: slips a second.
	 * Under 30 it is a creak, over 100 a groan.
	 */
	creak(
		at: number,
		dur: number,
		g: number,
		body: Body,
		rate: Curve,
		o: {
			gain?: Curve;
			loose?: number;
			pan?: number;
			wide?: number;
			soft?: number;
		} = {},
	) {
		const { sr, rng } = this;
		const e = pad(4, Math.floor(dur * sr));
		const env = o.gain ?? hump(0.35, 1);
		let t = 0;
		const soft = Math.max(2, Math.floor(sr * (o.soft ?? 0.0003)));
		while (t < dur) {
			const u = t / dur;
			const a = env(u) * rng.range(1 - (o.loose ?? 0.4), 1);
			const i0 = Math.floor(t * sr);
			for (let i = 0; i < soft && i0 + i < e.length; i++) {
				e[i0 + i] += (a * Math.sin((Math.PI * i) / soft)) / Math.sqrt(soft);
			}
			t +=
				(1 / Math.max(4, rate(u))) *
				rng.range(1 - (o.loose ?? 0.4) * 0.8, 1 + (o.loose ?? 0.4));
		}
		this.through(e, at, body, g, o.pan, o.wide);
	}
	/**
	 * Two rough things slide over each other: a grain for every bump, through
	 * both of them.
	 */
	scrape(
		at: number,
		dur: number,
		g: number,
		body: Body,
		speed: Curve,
		o: {
			gain?: Curve;
			per?: number;
			pan?: number;
			wide?: number;
			dull?: number;
		} = {},
	) {
		const { sr, rng } = this;
		const e = pad(4, Math.floor(dur * sr));
		const env = o.gain ?? hump(0.2, 1.3);
		const per = o.per ?? 900;
		let y = 0;
		const k = 1 - Math.exp((-TAU * (o.dull ?? 5000)) / sr);
		let p = 0;
		let v = 0;
		let q0 = rng.int(MANY);
		for (let i = 0; i < e.length; i++) {
			if ((i & 63) === 0) {
				const u = i / e.length;
				v = Math.max(0, speed(u));
				p = (per * v) / sr;
			}
			let x = 0;
			q0 = (q0 + 1) & (MANY - 1);
			if (NOISE[q0] * 0.5 + 0.5 < p) {
				x =
					(rng.next() * 2 - 1) *
					(0.3 + pareto(rng, 1.2) * 2) *
					env(i / e.length) *
					Math.sqrt(v);
			}
			y += (x - y) * k;
			e[i] = y;
		}
		this.through(e, at, body, g, o.pan, o.wide);
	}

	// ---- weight
	/**
	 * The ground takes a weight. It doesn't glide like a drum and it has no note:
	 * it is shoved, and a few feet of earth and stone shake against each other
	 * round `f` until it is spent.
	 */
	ground(
		at: number,
		f: number,
		g: number,
		o: {
			q?: number;
			bent?: number;
			loose?: number;
			earth?: number;
			pan?: number;
		} = {},
	) {
		const { sr, rng } = this;
		const q = o.q ?? 2.6;
		const tau = (q / (Math.PI * f)) * 1.6;
		const n = Math.min(this.n - Math.floor(at * sr), Math.floor(tau * 6 * sr));
		if (n <= 0) {
			return;
		}
		const x = pad(2, n);
		const bent = o.bent ?? 2.2;
		const nrm = 1 / Math.tanh(bent);
		const up = Math.max(1, sr * 0.0014);
		// the shove, once: one push and its rebound
		const push = 0.5 / f;
		const c0 = Math.floor(push * sr * 2.4);
		for (let i = 0; i < c0 && i < n; i++) {
			const t = i / sr;
			x[i] = Math.sin((Math.PI * t) / push) * Math.exp((-t / push) * 1.1);
		}
		// what shakes: noise as wide as earth is soft, wandering a little
		const w = wander(rng, Math.max(3, tau * 26), 2);
		let p0 = rng.int(MANY);
		let z1 = 0;
		let z2 = 0;
		let v1 = 0;
		let a1 = 0;
		let a2 = 0;
		let a3 = 0;
		let k = 0;
		const lift = Math.sqrt(sr / f) * 0.24;
		for (let i = 0; i < n; i++) {
			if ((i & 63) === 0) {
				const fr =
					f *
					(0.86 +
						0.5 * w(i / n) +
						0.28 * (o.loose ?? 0.8) * Math.exp((-i / sr) * f * 0.5));
				const G = Math.tan((Math.PI * fr) / sr);
				k = 0.62;
				a1 = 1 / (1 + G * (G + k));
				a2 = G * a1;
				a3 = G * a2;
			}
			p0 = (p0 + 1) & (MANY - 1);
			const v3 = NOISE[p0] - z2;
			v1 = a1 * z1 + a2 * v3;
			const v2 = z2 + a2 * z1 + a3 * v3;
			z1 = 2 * v1 - z1;
			z2 = 2 * v2 - z2;
			const e = Math.exp(-i / sr / tau);
			x[i] =
				Math.tanh(
					(x[i] * 1.1 + v1 * lift * 1.5 * Math.min(1, i / (sr * 0.004))) *
						bent *
						(0.3 + 0.7 * e),
				) *
				nrm *
				e *
				Math.min(1, i / up) *
				Math.min(1, (n - i) / (sr * 0.02));
		}
		this.lay(x, at, g, o.pan ?? 0);
		const earth = o.earth ?? 0.5;
		if (earth) {
			this.wash({
				at,
				dur: Math.min(1.2, tau * 4),
				lo: f * 0.9,
				hi: (u) => lerp(f * 11, f * 3, Math.sqrt(u)),
				gain: (u) => g * earth * 0.62 * (1 - u) ** 3,
				pan: o.pan ?? 0,
				wide: 0.35,
				sharp: true,
			});
		}
	}
	/** A push of air: something large moved, and the air had to go somewhere. */
	air(
		at: number,
		dur: number,
		f: number,
		g: number,
		o: { peak?: number; pan?: number | Curve; wide?: number; to?: number } = {},
	) {
		const end = o.to ?? 0.5;
		this.wash({
			at,
			dur,
			lo: (u) => f * 0.45 * lerp(1, end, u),
			hi: (u) => f * 2.2 * lerp(1, end, u),
			gain: (u) => g * hump(o.peak ?? 0.2, 1.8)(u),
			pan: o.pan,
			wide: o.wide ?? 0.5,
		});
	}
	/** What is left hanging: dust, and the last grains of it coming down. */
	dust(
		at: number,
		dur: number,
		g: number,
		o: { pan?: number; f?: number } = {},
	) {
		const f = o.f ?? 1;
		const w = wander(this.rng, dur * 5);
		this.wash({
			at,
			dur,
			lo: 900 * f,
			hi: (u) => lerp(5200, 2200, u) * f,
			gain: (u) => g * 0.3 * hump(0.12, 2.4)(u) * (0.4 + w(u)),
			pan: o.pan,
			wide: 0.8,
		});
		this.grit(at, dur, 90, g * 0.5, {
			f: [1500 * f, 6500 * f],
			gain: hump(0.15, 1.8),
			wide: 0.9,
			pan: o.pan,
		});
	}

	// ---- water
	/**
	 * One bubble, of a radius in millimetres: it sings by its size and rises as
	 * it nears the top.
	 */
	bubble(at: number, mm: number, g: number, pan = 0, rise = 0.05) {
		const { sr } = this;
		const r = mm / 1000;
		const f = 3.26 / r;
		const d = Math.max(34, (0.13 / r + 0.0072 * r ** -1.5) * 1.5);
		const n = Math.floor(Math.min(0.5, 6 / d) * sr);
		const from = Math.floor(at * sr);
		if (from >= this.n || f > sr * 0.4) {
			return;
		}
		const [gl, gr] = this.sides(pan, 1);
		let ph = 0;
		for (let i = 0; i < n && from + i < this.n; i++) {
			const t = i / sr;
			ph += (TAU * f * (1 + rise * d * t)) / sr;
			const y =
				g * Math.sin(ph) * Math.exp(-d * t) * Math.min(1, i / (sr * 0.0006));
			if (from + i < 0) {
				continue;
			}
			if (this.mono) {
				this.l[from + i] += y;
			} else {
				this.l[from + i] += y * gl;
				this.r[from + i] += y * gr;
			}
		}
	}
	/**
	 * Water broken by something: the slap, the hole that closes behind it, the
	 * spray that comes down.
	 */
	splash(
		at: number,
		size: number,
		g: number,
		o: { pan?: number; wide?: number; dur?: number } = {},
	) {
		const { rng } = this;
		const pan = o.pan ?? 0;
		const wide = o.wide ?? 0.7;
		const dur = o.dur ?? 0.35 + size * 0.9;
		this.wash({
			at,
			dur: 0.05 + size * 0.09,
			lo: 160 / (0.5 + size),
			hi: 5200,
			gain: (u) => g * 0.9 * (1 - u) ** 2,
			pan,
			wide: 0.4,
			sharp: true,
		});
		this.bubble(
			at + 0.02 + 0.07 * size,
			Math.min(34, 12 + 18 * size),
			g * 0.9,
			pan,
			0.1,
		);
		this.bubble(
			at + 0.05 + 0.1 * size,
			Math.min(24, 7 + 10 * size),
			g * 0.6,
			pan,
			0.12,
		);
		const w = wander(rng, 9 * dur);
		this.wash({
			at: at + 0.01,
			dur,
			lo: (u) => lerp(500, 1200, u),
			hi: (u) => lerp(7500, 3400, u),
			gain: (u) => g * 0.42 * (1 - u) ** 1.7 * (0.5 + w(u)),
			pan,
			wide,
		});
		const n = Math.floor(30 + 80 * size);
		for (let i = 0; i < n; i++) {
			this.bubble(
				at + 0.03 + dur * rng.next() ** 1.5,
				0.8 + 5 * rng.next() ** 2.5,
				g * 0.4 * rng.next() ** 1.5,
				pan + wide * (rng.next() * 2 - 1),
				0.05,
			);
		}
	}
	/** Thick: air caught in slime, let go one after another. */
	gloop(
		at: number,
		dur: number,
		n: number,
		g: number,
		mm: [number, number],
		pan = 0,
		wide = 0.3,
	) {
		for (let i = 0; i < n; i++) {
			const u = (i + this.rng.next()) / n;
			const r = mm[0] * (mm[1] / mm[0]) ** this.rng.next();
			const p = pan + wide * (this.rng.next() * 2 - 1);
			this.bubble(
				at + dur * u,
				r,
				g * this.rng.range(0.3, 1) * (1 - 0.5 * u),
				p,
				this.rng.range(0.015, 0.07),
			);
			this.touch(at + dur * u, g * 0.12, 0.012, 500, 2600, p);
		}
	}

	// ---- fire
	/** It draws, it flaps, and it cracks. */
	fire(
		at: number,
		dur: number,
		g: number,
		o: { size?: number; gain?: Curve; pan?: number; crackle?: number } = {},
	) {
		const { rng } = this;
		const size = o.size ?? 1;
		const env = o.gain ?? hump(0.12, 1.4);
		const slow = wander(rng, dur * 2.2);
		const lick = wander(rng, (dur * 13) / Math.sqrt(size), 2);
		const pan = o.pan ?? 0;
		this.wash({
			at,
			dur,
			lo: 42 / size,
			hi: (u) => (260 + 420 * slow(u)) / Math.sqrt(size),
			gain: (u) => g * 0.75 * env(u) * (0.35 + 0.65 * lick(u)),
			pan,
			wide: 0.5,
		});
		this.wash({
			at,
			dur,
			lo: 480,
			hi: (u) => 1300 + 2400 * slow(u),
			gain: (u) => g * 0.32 * env(u) * lick(u) ** 1.6 * 1.7,
			pan,
			wide: 0.8,
		});
		const per = 26 * (o.crackle ?? 1);
		let t = 0;
		while (t < dur) {
			t += -Math.log(1 - rng.next() * 0.9999) / per;
			if (t >= dur) {
				break;
			}
			const e = pareto(rng, 1.05) * env(t / dur);
			const p = pan + 0.7 * (rng.next() * 2 - 1);
			const f = (900 * 5 ** rng.next()) / (0.6 + e);
			this.touch(at + t, g * 2.6 * e, 0.0022, 500, 8000, p);
			this.ring(at + t, f, g * 1.4 * e, 0.0028, p);
			if (e > 0.25) {
				this.ring(at + t, f * 0.31, g * e, 0.007, p);
			}
		}
	}
	// ---- paper
	/**
	 * Sheets: the crackle of folds, and the wobble of the whole. `size` 1 is a
	 * page, 20 a sail, 200 a ton of it.
	 */
	sheets(
		at: number,
		dur: number,
		g: number,
		size: number,
		o: { gain?: Curve; per?: number; pan?: number; wide?: number } = {},
	) {
		const { sr, rng } = this;
		const env = o.gain ?? hump(0.12, 1.4);
		const pan = o.pan ?? 0;
		const wide = o.wide ?? 0.6;
		const big = Math.log10(1 + size);
		const wob = wander(rng, dur * lerp(34, 13, big / 2.3), 3);
		this.wash({
			at,
			dur,
			lo: 420 / (1 + 2.2 * big),
			hi: 1500 / (1 + 0.6 * big),
			gain: (u) => g * (0.45 + 0.5 * big) * env(u) * wob(u) ** 1.6,
			pan,
			wide: wide * 0.6,
		});
		for (const side of this.mono ? [0] : [-1, 1]) {
			const e = pad(4, Math.floor(dur * sr));
			const per = (o.per ?? 420) * (0.7 + 0.5 * big);
			let t = 0;
			while (t < dur) {
				t += -Math.log(1 - rng.next() * 0.9999) / per;
				const i = Math.floor(t * sr);
				if (i >= e.length - 1) {
					break;
				}
				const a =
					pareto(rng, 1.15) *
					env(t / dur) *
					(rng.next() < 0.5 ? -1 : 1) *
					(0.4 + wob(t / dur));
				e[i] += a;
				e[i + 1] -= a * 0.5;
			}
			const k = 1 / (1 + 0.3 * big);
			this.through(
				e,
				at,
				[
					[760 * k, 0.9, 0.0011],
					[1450 * k, 1, 0.0008],
					[2700 * k, 0.7, 0.0005],
					[5200 * k, 0.5, 0.0003],
				],
				g * 0.9,
				pan + side * wide,
			);
		}
	}
	/** Paper or cloth is torn: a thread at a time, quicker and quicker. */
	rip(
		at: number,
		dur: number,
		g: number,
		o: { from?: number; to?: number; pan?: number | Curve } = {},
	) {
		const { rng } = this;
		const w = wander(rng, dur * 16);
		const from = o.from ?? 1100;
		const to = o.to ?? 3000;
		let t = 0;
		while (t < dur) {
			const u = t / dur;
			const p = typeof o.pan === "function" ? o.pan(u) : (o.pan ?? 0);
			const a =
				g * (0.35 + 0.65 * rng.next()) * (0.4 + w(u)) * hump(0.7, 1.2)(u);
			const f = lerp(from, to, u) * rng.range(0.7, 1.3);
			this.touch(at + t, a, 0.004, f * 0.5, f * 2.4, p + rng.range(-0.1, 0.1));
			t += (1 / lerp(90, 320, u ** 1.4)) * rng.range(0.4, 1.6);
		}
	}

	// ---- throats
	/**
	 * A throat. `f`: how often the folds shut. `m`: how long the way out is, in
	 * metres: a man has 0.17, a house has 3. `open` 0 to 1: the jaw. `rough`:
	 * every second and third beat of the folds is weaker.
	 */
	throat(
		at: number,
		dur: number,
		g: number,
		o: {
			f: Curve;
			m: number;
			open: Curve;
			gain?: Curve;
			rough?: number;
			breath?: number;
			pan?: number;
			wide?: number;
			dirt?: number;
		},
	) {
		const { sr, rng } = this;
		const n = Math.min(Math.floor(dur * sr), this.n - Math.floor(at * sr));
		if (n <= 0) {
			return;
		}
		const x = pad(2, n);
		const side = pad(3, this.mono ? 0 : n);
		const env = o.gain ?? hump(0.18, 1.2);
		const rough = o.rough ?? 0.3;
		const breath = o.breath ?? 0.3;
		const c0 = 343 / (4 * o.m);
		const N = 5;
		const z1 = new Float64Array(N);
		const z2 = new Float64Array(N);
		const w1 = new Float64Array(N);
		const w2 = new Float64Array(N);
		const A = new Float64Array(N);
		const G = new Float64Array(N);
		const K = new Float64Array(N);
		let ph = 0;
		let amp = 1;
		let beat = 0;
		let f = o.f(0);
		let e = 0;
		let jit = 1;
		const third = rng.range(0.2, 0.5);
		let lp = 0;
		let p0 = rng.int(MANY);
		for (let i = 0; i < n; i++) {
			if ((i & 31) === 0) {
				const u = i / n;
				f = o.f(u);
				e = env(u);
				const op = clamp(o.open(u), 0, 1);
				for (let k = 0; k < N; k++) {
					const fk = c0 * (2 * k + 1) * (WIDE1[k] + WIDE2[k] * op);
					const q = SHARP[k];
					const w = Math.tan((Math.PI * clamp(fk, 20, sr * 0.4)) / sr);
					K[k] = 1 / q;
					G[k] = w;
					A[k] = 1 / (1 + w * (w + 1 / q));
				}
			}
			ph += (f * jit) / sr;
			if (ph >= 1) {
				ph -= 1;
				beat++;
				amp =
					1 -
					rough *
						((beat & 1) * 0.6 + (beat % 3 === 0 ? third : 0)) *
						rng.range(0.6, 1.3);
				jit = 1 + rough * 0.16 * (rng.next() * 2 - 1);
			}
			const oq = 0.62;
			const p = ph / oq;
			const fl =
				p < 1
					? p < 0.72
						? Math.sin((p / 0.72) * Math.PI) * 0.7
						: -2.1 * ((p - 0.72) / 0.28) ** 1.5
					: 0;
			p0 = (p0 + 1) & (MANY - 1);
			const nz = NOISE[p0];
			const src = (fl * amp + nz * breath * (p < 1 ? 0.9 : 0.25)) * e;
			const src2 = nz * breath * 0.7 * e;
			let y = 0;
			let s = 0;
			for (let k = 0; k < N; k++) {
				const g0 = G[k];
				const a = A[k];
				const v3 = src - z2[k];
				const v1 = a * (z1[k] + g0 * v3);
				const v2 = z2[k] + g0 * v1;
				z1[k] = 2 * v1 - z1[k];
				z2[k] = 2 * v2 - z2[k];
				y += v1 * K[k] * LOUD[k] * (k & 1 ? -1 : 1);
				if (side.length && k < 3) {
					const h3 = src2 - w2[k];
					const h1 = a * (w1[k] + g0 * h3);
					const h2 = w2[k] + g0 * h1;
					w1[k] = 2 * h1 - w1[k];
					w2[k] = 2 * h2 - w2[k];
					s += h1 * K[k];
				}
			}
			lp += (src - lp) * 0.01;
			x[i] = y + lp * 0.25;
			if (side.length) {
				side[i] = s;
			}
		}
		const d = o.dirt ?? 0;
		const pk = top(x);
		if (d) {
			const b = 1 + d * 4;
			const nrm = 1 / Math.tanh(b);
			for (let i = 0; i < n; i++) {
				x[i] = Math.tanh((x[i] / pk) * b) * nrm;
			}
		} else {
			for (let i = 0; i < n; i++) {
				x[i] /= pk;
			}
		}
		this.lay(x, at, g, o.pan ?? 0);
		if (side.length) {
			const w = ((o.wide ?? 0.5) * g * 0.6) / top(side, x);
			const o0 = Math.floor(at * sr);
			for (let i = 0; i < n; i++) {
				this.l[o0 + i] += side[i] * w;
				this.r[o0 + i] -= side[i] * w;
			}
		}
	}
	// ---- a few things of their own
	/**
	 * A plate of ice, a wire: high sound runs faster in it than low, so far off a
	 * crack arrives as a fall, again from each edge.
	 */
	pew(
		at: number,
		g: number,
		o: { far?: number; low?: number; times?: number; pan?: number } = {},
	) {
		const { sr, rng } = this;
		const far = o.far ?? 1;
		const low = o.low ?? 220;
		for (let e = 0; e < (o.times ?? 3); e++) {
			const k = 9 * far * (1 + 2 * e);
			const n = Math.floor(Math.min(1.4, (0.16 + 0.12 * e) * (1 + far)) * sr);
			const x = pad(2, n);
			const lo = low * rng.range(0.998, 1.002);
			let ph = 0;
			for (let i = 0; i < n; i++) {
				const t = i / sr + 0.0016 * (1 + e);
				const f = Math.min(9000, lo + (k / (t * 34)) ** 1.5 * 9);
				ph += (TAU * f) / sr;
				x[i] =
					Math.sin(ph) *
					Math.exp((-t / (n / sr)) * 5.5) *
					Math.min(1, i / 40) *
					(1 - i / n);
			}
			this.lay(
				x,
				at + 0.03 * far * e,
				g * 0.62 ** e,
				(o.pan ?? 0) + (e % 2 ? 0.6 : -0.3) * (e ? 1 : 0),
			);
		}
	}
	/**
	 * Wings, a sail, a coat: a sheet of air is shut, with cloth at the edge of
	 * it.
	 */
	flap(at: number, g: number, size: number, pan = 0) {
		const f = 340 / size ** 0.6;
		this.wash({
			at,
			dur: 0.09 + 0.09 * size,
			lo: f * 0.3,
			hi: (u) => f * lerp(3.4, 1, Math.sqrt(u)),
			gain: (u) => g * 1.5 * hump(0.13, 2.2)(u),
			pan,
			wide: 0.4,
		});
		this.wash({
			at: at + 0.01,
			dur: 0.05 + 0.03 * size,
			lo: 900,
			hi: 3600,
			gain: (u) => g * 0.22 * hump(0.2, 2)(u),
			pan,
			wide: 0.5,
		});
	}
	/** Links, one after another. */
	chain(
		at: number,
		dur: number,
		n: number,
		g: number,
		o: {
			f?: [number, number];
			pan?: number;
			wide?: number;
			when?: Curve;
			stuff?: Stuff;
		} = {},
	) {
		const { rng } = this;
		const fr = o.f ?? [700, 1900];
		const links = Array.from({ length: 5 }, () =>
			bar(rng, rng.range(fr[0], fr[1]), o.stuff ?? STUFF.rust, 4, 0.12),
		);
		for (let i = 0; i < n; i++) {
			const u = (i + rng.next() * 0.8) / n;
			this.strike(
				at + dur * (o.when ? o.when(u) : u),
				links[rng.int(5)],
				g * rng.range(0.25, 1) * 0.5,
				0.0001,
				(o.pan ?? 0) + (o.wide ?? 0.2) * (rng.next() * 2 - 1),
			);
			this.touch(
				at + dur * (o.when ? o.when(u) : u),
				g * 0.2,
				0.002,
				900,
				7000,
				o.pan ?? 0,
			);
		}
	}

	// ---- done to all of it
	/** Everything under or over an edge goes. */
	cut(o: { under?: number; over?: number }) {
		for (const x of this.out) {
			if (o.under) {
				let a = 0;
				let b = 0;
				const k = 1 - Math.exp((-TAU * o.under) / this.sr);
				for (let i = 0; i < x.length; i++) {
					a += (x[i] - a) * k;
					const h = x[i] - a;
					b += (h - b) * k;
					x[i] = h - b;
				}
			}
			if (o.over) {
				let a = 0;
				let b = 0;
				const k = 1 - Math.exp((-TAU * o.over) / this.sr);
				for (let i = 0; i < x.length; i++) {
					a += (x[i] - a) * k;
					b += (a - b) * k;
					x[i] = b;
				}
			}
		}
		return this;
	}
	/**
	 * Turn down what tires an ear, between two and five thousand, by so much (0
	 * to 1).
	 */
	kind(by = 0.5, f = 3200, q = 0.8) {
		const { sr } = this;
		const w = Math.tan((Math.PI * f) / sr);
		const k = 1 / q;
		const a = 1 / (1 + w * (w + k));
		for (const x of this.out) {
			let z1 = 0;
			let z2 = 0;
			for (let i = 0; i < x.length; i++) {
				const v3 = x[i] - z2;
				const v1 = a * (z1 + w * v3);
				const v2 = z2 + w * v1;
				z1 = 2 * v1 - z1;
				z2 = 2 * v2 - z2;
				x[i] -= by * k * v1;
			}
		}
		return this;
	}
	/**
	 * Mass. The spike gives way and what comes after it stands up: what a heavy
	 * thing does to an ear, to air and to tape. `c` 0 to 1: how many of its
	 * decibels it loses. `back`: seconds until it has let go.
	 */
	mass(c = 0.4, back = 0.07, floor = 0.006) {
		const { l, r, sr } = this;
		const B = 24;
		const m = Math.ceil(l.length / B);
		const top_ = new Float32Array(m + 6);
		for (let i = 0; i < l.length; i++) {
			const v = Math.max(Math.abs(l[i]), Math.abs(r[i]));
			const k = (i / B) | 0;
			if (v > top_[k]) {
				top_[k] = v;
			}
		}
		const down = Math.exp(-B / (sr * back));
		let e = 0;
		let pk = 1e-9;
		const g = new Float32Array(m + 1);
		for (let k = 0; k < m; k++) {
			e = Math.max(e * down, top_[k], top_[k + 1], top_[k + 2], top_[k + 3]);
			g[k] = e;
			if (e > pk) {
				pk = e;
			}
		}
		for (let k = 0; k < m; k++) {
			const x = g[k] / pk;
			g[k] = (x + floor) ** -c * Math.min(1, x / (floor * 0.5));
		}
		g[m] = g[m - 1];
		const same = l === r;
		for (let i = 0; i < l.length; i++) {
			const x = i / B;
			const k = x | 0;
			const q = g[k] + (g[k + 1] - g[k]) * (x - k);
			l[i] *= q;
			if (!same) {
				r[i] *= q;
			}
		}
		return this;
	}
	/** Less of one part of the middle: what makes a thing sound like a box. */
	scoop(f: number, by: number, q = 0.9) {
		return this.kind(by, f, q);
	}
	/**
	 * The land answers: what is left rolling about in it after something very
	 * heavy.
	 */
	thunder(
		at: number,
		dur: number,
		g: number,
		o: { lo?: number; hi?: number; pan?: number } = {},
	) {
		const w = wander(this.rng, dur * 5);
		const q = wander(this.rng, dur * 3);
		const lo = o.lo ?? 38;
		const hi = o.hi ?? 260;
		this.wash({
			at,
			dur,
			lo,
			hi: (u) => lerp(hi * 1.8, hi * 0.45, Math.sqrt(u)) * (0.7 + 0.6 * q(u)),
			gain: (u) => g * Math.min(1, u * 18) * (1 - u) ** 2 * (0.45 + 0.9 * w(u)),
			pan: o.pan,
			wide: 0.8,
		});
		this.wash({
			at,
			dur: dur * 0.6,
			lo: 250,
			hi: (u) => lerp(1500, 380, u),
			gain: (u) =>
				0.32 * g * Math.min(1, u * 18) * (1 - u) ** 2.4 * (0.4 + w(1 - u)),
			pan: o.pan,
			wide: 0.9,
		});
	}
	/** Press it, as tape or a small speaker does: thicker, not louder. */
	press(k: number) {
		let top = 1e-6;
		for (const x of this.out) {
			for (const v of x) {
				top = Math.max(top, Math.abs(v));
			}
		}
		const n = top / Math.tanh(k);
		for (const x of this.out) {
			for (let i = 0; i < x.length; i++) {
				x[i] = Math.tanh((x[i] / top) * k) * n;
			}
		}
		return this;
	}
}
