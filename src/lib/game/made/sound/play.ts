// Written by scripts/game/port. The next run writes over any change made here.
/**
 * How things that are played sound: strings that are bowed, plucked and struck,
 * people who sing and blow. Pure, like `tools.ts`. Nothing here is one wave
 * held still. Whatever lasts is several players who don't agree about the
 * pitch, whose tone opens and closes, inside a wooden or a metal body.
 */
import { type Buf, blank, clamp, hiss, lerp, Rng, ring, TAU } from "./tools";

type Curve = (t: number) => number;
/**
 * The body a sound is made in: hollows that answer at their own pitches. `dry`
 * is what comes past it.
 */
export function body(
	x: Buf,
	sr: number,
	peaks: readonly (readonly [f: number, q: number, g: number])[],
	dry = 0.5,
): Buf {
	const out = new Float32Array(x.length) as Buf;
	for (let i = 0; i < x.length; i++) {
		out[i] = x[i] * dry;
	}
	for (const [f, q, g] of peaks) {
		if (f > sr * 0.45) {
			continue;
		}
		const w = (TAU * f) / sr;
		const a = Math.sin(w) / (2 * q);
		const n = 1 / (1 + a);
		const b0 = a * n * g;
		const a1 = -2 * Math.cos(w) * n;
		const a2 = (1 - a) * n;
		let x1 = 0;
		let x2 = 0;
		let y1 = 0;
		let y2 = 0;
		for (let i = 0; i < x.length; i++) {
			const v = x[i];
			const y = b0 * (v - x2) - a1 * y1 - a2 * y2;
			x2 = x1;
			x1 = v;
			y2 = y1;
			y1 = y;
			out[i] += y;
		}
	}
	return out;
}
/** Hollows of a cello, of a double bass, and of a viola. */
export const CELLO = [
	[98, 5, 0.9],
	[185, 6, 1],
	[370, 4, 0.7],
	[720, 3, 0.55],
	[1450, 2.5, 0.45],
	[2600, 2, 0.5],
] as const;
export const BASS = [
	[62, 4, 1],
	[110, 5, 0.9],
	[230, 4, 0.7],
	[520, 3, 0.45],
	[1200, 2, 0.3],
] as const;
export const VIOLA = [
	[220, 5, 0.9],
	[440, 5, 0.8],
	[830, 4, 0.7],
	[1300, 3, 0.5],
	[2700, 2, 0.6],
] as const;
export const HORN = [
	[340, 2, 0.7],
	[560, 2, 0.6],
	[1100, 2, 0.35],
] as const;

const N = 2048;
function table(
	f: number,
	top: number,
	amp: (k: number, hz: number) => number,
	seed: number,
): Float32Array {
	const t = new Float32Array(N + 1);
	for (let k = 1; f * k < top && k < 64; k++) {
		const h = amp(k, f * k);
		if (Math.abs(h) < 1e-4) {
			continue;
		}
		const ph = (k * k * 0.37 + seed) % TAU;
		for (let i = 0; i <= N; i++) {
			t[i] += h * Math.sin((TAU * k * i) / N + ph);
		}
	}
	return t;
}
export interface Players {
	/** How many. */
	n: number;
	/** How far apart they are, in hundredths of a half tone. */
	cents: number;
	/**
	 * How strong each overtone is, when the tone is closed and when it is open.
	 */
	closed: (k: number, hz: number) => number;
	open: (k: number, hz: number) => number;
	/** How open, 0 to 1. */
	tone: Curve;
	/** Seconds to speak, and the whole shape. */
	a: number;
	env: Curve;
	/** Beats a second, depth, and seconds before it begins. */
	vib?: readonly [number, number, number];
	/**
	 * Where the pitch starts, in half tones from where it belongs, and how
	 * quickly it gets there.
	 */
	scoop?: readonly [number, number];
	/** How much they wander. */
	drift?: number;
	/** How far apart they sit. */
	width?: number;
	top?: number;
}
/** Several people on one note. */
export function players(
	sr: number,
	f: number,
	dur: number,
	rng: Rng,
	o: Players,
): [Buf, Buf] {
	const L = blank(sr, dur);
	const R = blank(sr, dur);
	const top = Math.min(sr * 0.44, o.top ?? 9000);
	const drift = o.drift ?? 1;
	for (let p = 0; p < o.n; p++) {
		const at = o.n > 1 ? p / (o.n - 1) - 0.5 : 0;
		const own =
			2 ** ((at * o.cents + rng.range(-1, 1) * o.cents * 0.15) / 1200);
		const pan =
			(o.n > 1 ? (p % 2 ? 1 : -1) * (0.25 + Math.abs(at)) : 0) *
			(o.width ?? 0.7);
		const gl = Math.cos(((clamp(pan, -1, 1) + 1) * Math.PI) / 4);
		const gr = Math.sin(((clamp(pan, -1, 1) + 1) * Math.PI) / 4);
		const late = o.n > 1 ? rng.range(0, 0.4) * o.a : 0;
		const g = 1 / Math.sqrt(o.n);
		const seed = rng.range(0, 6);
		const dark = table(f, top, o.closed, seed);
		const light = table(f, top, o.open, seed);
		let ph = rng.next();
		let e = 0;
		let eTo = 0;
		let wander = 0;
		let wTo = 0;
		let shake = 1;
		let sTo = 1;
		let inc = 0;
		let tone = 0;
		let tTo = 0;
		const rate = (o.vib?.[0] ?? 5) * rng.range(0.92, 1.08);
		const vp = rng.range(0, 6);
		const [sc, sq] = o.scoop ?? [0, 0.03];
		for (let i = 0; i < L.length; i++) {
			if (i % 32 === 0) {
				const t = Math.max(0, i / sr - late);
				if (i % 2048 === 0) {
					wTo = rng.range(-1, 1);
					sTo = rng.range(0.86, 1.1);
				}
				wander += (wTo - wander) * 0.03;
				shake += (sTo - shake) * 0.03;
				const v = o.vib
					? o.vib[1] *
						clamp((t - o.vib[2]) * 2.4, 0, 1) *
						Math.sin(TAU * rate * t + vp)
					: 0;
				inc =
					(f / sr) *
					own *
					(1 + v + wander * 0.0022 * drift) *
					2 ** ((sc * Math.exp(-t / sq)) / 12);
				eTo =
					Math.min(1, t / o.a) ** 0.8 *
					o.env(t) *
					shake *
					clamp((dur - i / sr) / 0.04, 0, 1);
				tTo = clamp(o.tone(t) + 0.08 * wander, 0, 1);
			}
			e += (eTo - e) * (o.a < 0.012 ? 0.12 : 0.02);
			tone += (tTo - tone) * 0.02;
			ph += inc;
			ph -= ph | 0;
			const y = ph * N;
			const j = y | 0;
			const r = y - j;
			const d = dark[j] + (dark[j + 1] - dark[j]) * r;
			const l = light[j] + (light[j + 1] - light[j]) * r;
			const s = (d + (l - d) * tone) * e * g;
			L[i] += s * gl;
			R[i] += s * gr;
		}
	}
	return [L, R];
}
export const both = (x: [Buf, Buf], f: (y: Buf) => Buf): [Buf, Buf] => [
	f(x[0]),
	f(x[1]),
];
export const middle = (x: [Buf, Buf]): Buf => {
	const y = new Float32Array(x[0].length) as Buf;
	for (let i = 0; i < y.length; i++) {
		y[i] = (x[0][i] + x[1][i]) * 0.7071;
	}
	return y;
};

/**
 * One string, let go or struck. It is stiff, so its overtones are not quite a
 * scale; it swings two ways, so it beats and dies in two stages; where it is
 * struck decides which overtones are missing.
 */
export function wire(
	sr: number,
	f: number,
	dur: number,
	rng: Rng,
	o: {
		/** 0 a finger, 1 steel. */
		hard: number;
		/** Seconds until it is 60 dB down. */
		ring: number;
		/** Where along it, 0 to 0.5. */
		at?: number;
		stiff?: number;
		/** The fret, the bridge, a rattle. */
		buzz?: number;
		damp?: number;
	},
): Buf {
	const n = Math.floor(dur * sr);
	const out = new Float32Array(n) as Buf;
	for (const [cents, g] of [
		[-0.9, 0.62],
		[1.3, 0.38],
	] as const) {
		const F = f * 2 ** (cents / 1200);
		const damp = o.damp ?? 0.28;
		/* the filter and the two allpasses keep it waiting too */
		const ap = clamp(-(o.stiff ?? 0.12), -0.7, 0);
		const D = Math.max(4, sr / F - damp - 2 * ((1 - ap) / (1 + ap)));
		const L = Math.ceil(D) - 1;
		const fr = L + 1 - D;
		const loop = new Float32Array(L + 2);
		let s = 0;
		const soft = lerp(0.12, 0.85, o.hard);
		for (let i = 0; i <= L; i++) {
			s += (rng.next() * 2 - 1 - s) * soft;
			loop[i] = s * (o.hard < 0.4 ? Math.sin((Math.PI * i) / L) : 1);
		}
		const c = Math.floor(L * (o.at ?? 0.18));
		const ex = loop.slice();
		for (let i = 0; i <= L; i++) {
			loop[i] = ex[i] - ex[(i + L + 1 - c) % (L + 1)] * 0.9;
		}
		let mean = 0;
		for (let i = 0; i <= L; i++) {
			mean += loop[i] / (L + 1);
		}
		let top = 1e-6;
		for (let i = 0; i <= L; i++) {
			loop[i] -= mean;
			top = Math.max(top, Math.abs(loop[i]));
		}
		for (let i = 0; i <= L; i++) {
			loop[i] /= top;
		}
		const loss = 0.001 ** (1 / (F * o.ring));
		let k = 0;
		let last = 0;
		let a1 = 0;
		let b1 = 0;
		let a2 = 0;
		let b2 = 0;
		const bz = o.buzz ?? 0;
		const M = L + 1;
		for (let i = 0; i < n; i++) {
			const p = loop[k];
			const q = loop[(k + 1) % M];
			let y = p * (1 - fr) + q * fr;
			const z0 = y * (1 - damp) + last * damp;
			last = y;
			let z = z0 * loss;
			const u = ap * z + a1 - ap * b1;
			a1 = z;
			b1 = u;
			const w = ap * u + a2 - ap * b2;
			a2 = u;
			b2 = w;
			z = w;
			if (bz && Math.abs(y) > 1 - bz) {
				y = Math.sign(y) * (1 - bz + (Math.abs(y) - 1 + bz) * 0.25);
			}
			loop[k] = z;
			out[i] += y * g;
			k = (k + 1) % M;
		}
	}
	return out;
}
/** Breath through a hollow: noise that has taken on the pitch. */
export function breath(
	x: Buf,
	sr: number,
	rng: Rng,
	f: number,
	g: number,
	o: { at?: number; dur: number; env?: (u: number) => number; air?: number },
) {
	const env = o.env ?? ((u: number) => Math.min(1, u * 8) * (1 - u));
	for (const [k, a, q] of [
		[1, 1, 16],
		[2, 0.6, 18],
		[3, 0.4, 18],
	] as const) {
		if (f * k < sr / 7) {
			hiss(x, sr, rng, {
				at: o.at,
				dur: o.dur,
				f: () => f * k,
				q,
				gain: (u) => g * a * 3 * env(u),
			});
		}
	}
	hiss(x, sr, rng, {
		at: o.at,
		dur: o.dur,
		f: () => Math.min(sr / 8, f * 4 + 900),
		q: 0.7,
		gain: (u) => g * (o.air ?? 0.25) * env(u),
	});
}
/**
 * Something hard, struck: every overtone twice, a hair apart, so that it beats;
 * the high ones die first.
 */
export function struck(
	x: Buf,
	sr: number,
	rng: Rng,
	f: number,
	list: readonly (readonly [ratio: number, amp: number, tau: number])[],
	o: { at?: number; g?: number; beat?: number; rough?: number } = {},
) {
	const g = o.g ?? 1;
	for (const [r, a, t] of list) {
		const own = r * (1 + (o.rough ?? 0) * rng.range(-0.02, 0.02));
		ring(x, sr, f * own, a * g * 0.62, t, o.at ?? 0);
		ring(
			x,
			sr,
			f * own + (o.beat ?? 0.7) * rng.range(0.6, 1.4),
			a * g * 0.42,
			t * 1.15,
			o.at ?? 0,
		);
	}
}
/** Harmonics of a mouth: humps at the vowel's hollows. */
export const sung =
	(at: readonly [number, number][], tight = 0.16) =>
	(k: number, hz: number) =>
		(1 / k ** 0.75) *
		(0.05 +
			at.reduce(
				(s, [a, g]) => s + g * Math.exp(-(((hz - a) / (a * tight + 60)) ** 2)),
				0,
			));
/** Harmonics that fall away by `p`, more above `knee`. */
export const falls =
	(p: number, knee = 3000, even = 1) =>
	(k: number, hz: number) =>
		(k % 2 ? 1 : even) / k ** p / (1 + (hz / knee) ** 2);
