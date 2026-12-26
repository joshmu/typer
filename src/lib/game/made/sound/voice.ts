// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The end. It is a full stop, so it sounds like the end of a sentence: a quiet
 * person reading, whose voice comes down on the last word, as every voice does,
 * and stops. It has nothing against you. It is only finishing what you were
 * saying, and it always comes home to the key note, which the player's own
 * music never does.
 */
import { BASS, body, falls, players } from "./play";
import {
	add,
	type Buf,
	blank,
	clamp,
	type Draw,
	highpass,
	hiss,
	hold,
	hz,
	lerp,
	lowpass,
	Rng,
	ring,
	thump,
} from "./tools";

/** A vowel is three hollow places in a head. */
const VOWEL: Record<string, [number, number, number]> = {
	uh: [600, 1120, 2400],
	oh: [450, 820, 2350],
	ah: [700, 1180, 2500],
	eh: [530, 1500, 2450],
	m: [250, 950, 2100],
};
export interface Syllable {
	/** Half tones above the last one. */
	up: number;
	s: number;
	v: keyof typeof VOWEL;
	g: number;
}
/** A mouth. No roughness anywhere: that is what makes a voice a monster's. */
export function speak(
	x: Buf,
	sr: number,
	rng: Rng,
	midi: number,
	all: Syllable[],
	o: { at?: number; breath: number; close: boolean },
) {
	const total = all.reduce((a, s) => a + s.s, 0);
	const n = Math.floor(total * sr);
	const from = Math.floor((o.at ?? 0) * sr);
	let ph = 0;
	let k = 0;
	let t0 = 0;
	let f0 = hz(midi + all[0].up);
	let g = 0;
	let src = 0;
	const lo = [0, 0, 0];
	const bd = [0, 0, 0];
	const F = [...VOWEL[all[0].v]];
	const A = [1, 0.42, 0.13];
	const Q = [0.13, 0.1, 0.09];
	const w = [0, 0, 0];
	let gTo = 0;
	const slow = 1 - Math.exp(-1 / (0.03 * sr));
	const glide = 1 - Math.exp(-1 / (0.045 * sr));
	for (let i = 0; i < n && from + i < x.length; i++) {
		const t = i / sr;
		while (k < all.length - 1 && t > t0 + all[k].s) {
			t0 += all[k++].s;
		}
		const s = all[k];
		const u = clamp((t - t0) / s.s, 0, 1);
		const last = k === all.length - 1;
		const shut = o.close && last ? clamp((u - 0.42) / 0.3, 0, 1) : 0;
		if (i % 32 === 0) {
			const V = VOWEL[s.v];
			const M = VOWEL.m;
			for (let j = 0; j < 3; j++) {
				F[j] += (lerp(V[j], M[j], shut) - F[j]) * 0.05;
				w[j] = 2 * Math.sin((Math.PI * Math.min(F[j], sr / 7)) / sr);
			}
			gTo =
				s.g *
				Math.min(1, (u * s.s) / 0.05) *
				(last
					? clamp((1 - u) / 0.4, 0, 1) ** 0.8
					: 0.45 + 0.55 * clamp((1 - u) / 0.25, 0, 1)) *
				(1 - 0.65 * shut);
		}
		// it comes down inside each word too, and most in the last
		f0 +=
			(hz(midi + s.up + (last ? 0.9 * (1 - u) ** 2 : 0.3 - 0.35 * u)) - f0) *
			glide;
		g += (gTo - g) * slow;
		ph += f0 / sr;
		if (ph >= 1) {
			ph -= 1;
		}
		const pulse =
			ph < 0.6
				? Math.sin((Math.PI * ph) / 0.6) ** 2 * (ph < 0.4 ? 1 : 1.15)
				: 0;
		const flow = (pulse - 0.33) * 1.5;
		const push = (flow - src) * 7 + flow * 0.25;
		src = flow;
		const e = push + (rng.next() * 2 - 1) * o.breath * (0.4 + pulse);
		let y = 0;
		for (let j = 0; j < 3; j++) {
			const hp = e - lo[j] - Q[j] * bd[j];
			bd[j] += w[j] * hp;
			lo[j] += w[j] * bd[j];
			y += bd[j] * A[j] * Q[j] * (j ? 1 - 0.7 * shut : 1);
		}
		x[from + i] += y * g;
	}
}
/**
 * Nobody's voice: breath through a mouth, with no throat behind it. Somebody
 * reading to himself, whose lips move.
 */
export function whisper(
	x: Buf,
	sr: number,
	rng: Rng,
	all: Syllable[],
	o: { at?: number; g: number; close: boolean },
) {
	const total = all.reduce((a, s) => a + s.s, 0);
	const n = Math.floor(total * sr);
	const from = Math.floor((o.at ?? 0) * sr);
	let k = 0;
	let t0 = 0;
	let g = 0;
	let gTo = 0;
	const lo = [0, 0, 0, 0];
	const bd = [0, 0, 0, 0];
	const w = [0, 0, 0, 0];
	const F: number[] = [...VOWEL[all[0].v], 3500];
	const A = [0.55, 1, 0.62, 0.3];
	const Q = [0.24, 0.16, 0.12, 0.12];
	const slow = 1 - Math.exp(-1 / (0.016 * sr));
	let pink = 0;
	for (let i = 0; i < n && from + i < x.length; i++) {
		const t = i / sr;
		while (k < all.length - 1 && t > t0 + all[k].s) {
			t0 += all[k++].s;
			/* the tongue, between two of them */
			const c = rng.next();
			if (c > 0.35) {
				hiss(x, sr, rng, {
					at: (o.at ?? 0) + t0 - 0.03,
					dur: c > 0.7 ? 0.075 : 0.022,
					f: () => (c > 0.7 ? 4600 : 2700),
					q: c > 0.7 ? 1.3 : 0.9,
					gain: (u) =>
						o.g *
						(c > 0.7 ? 0.32 : 0.6) *
						Math.sin(Math.PI * Math.min(1, u * 1.02)),
				});
			}
		}
		const s = all[k];
		const u = clamp((t - t0) / s.s, 0, 1);
		const last = k === all.length - 1;
		const shut = o.close && last ? clamp((u - 0.5) / 0.3, 0, 1) : 0;
		if (i % 32 === 0) {
			const V = VOWEL[s.v];
			const M = VOWEL.m;
			for (let j = 0; j < 4; j++) {
				F[j] +=
					(lerp(j < 3 ? V[j] : 3500, j < 3 ? M[j] : 2900, shut) * 1.06 - F[j]) *
					0.045;
				w[j] = 2 * Math.sin((Math.PI * Math.min(F[j], sr / 7)) / sr);
			}
			gTo =
				s.g *
				Math.min(1, (u * s.s) / 0.03) *
				(last
					? clamp((1 - u) / 0.55, 0, 1) ** 1.3
					: 0.3 + 0.7 * clamp((1 - u) / 0.35, 0, 1)) *
				(1 - 0.8 * shut);
		}
		g += (gTo - g) * slow;
		const nz = rng.next() * 2 - 1;
		pink += (nz - pink) * 0.35;
		const e = pink * 1.4 + nz * 0.25;
		let y = 0;
		for (let j = 0; j < 4; j++) {
			const hp = e - lo[j] - Q[j] * bd[j];
			bd[j] += w[j] * hp;
			lo[j] += w[j] * bd[j];
			y += bd[j] * A[j] * Q[j];
		}
		x[from + i] += y * g * o.g * 2.4;
	}
}
/**
 * One low string that says it: the bow goes on through the whole sentence, and
 * the finger slides as a voice does.
 */
export function bowsays(
	x: Buf,
	sr: number,
	rng: Rng,
	midi: number,
	all: Syllable[],
	o: { at?: number; g: number },
) {
	const at = o.at ?? 0;
	const total = all.reduce((a, s) => a + s.s, 0) + 0.25;
	const mid = (t: number) => {
		let a = 0;
		for (let k = 0; k < all.length; k++) {
			const s = all[k];
			if (t < a + s.s || k === all.length - 1) {
				const u = Math.max(0, t - a);
				const last = k === all.length - 1;
				const was = k ? all[k - 1].up : s.up + 0.6;
				const go = 1 - Math.exp(-u / (last ? 0.07 : 0.035));
				return was + (s.up - was) * go + (last ? 0 : -0.4 * (u / s.s));
			}
			a += s.s;
		}
		return 0;
	};
	const env = (t: number) => {
		let a = 0;
		for (let k = 0; k < all.length; k++) {
			const s = all[k];
			const last = k === all.length - 1;
			if (t < a + s.s || last) {
				const u = (t - a) / s.s;
				return (
					s.g *
					(last
						? Math.min(1, u * 9 + 0.55) * Math.exp(-Math.max(0, u - 0.45) * 2.6)
						: 0.62 + 0.38 * Math.sin(Math.PI * clamp(u, 0, 1)))
				);
			}
			a += s.s;
		}
		return 0;
	};
	const l = hold(
		sr,
		hz(midi),
		total,
		Array.from({ length: 22 }, (_, i) => 1 / (i + 1) ** 0.95),
		{
			a: 0.05,
			spread: 0.0011,
			bright: 3200,
			bend: (t) =>
				2 ** (mid(t) / 12) *
				(1 + 0.0035 * Math.sin(t * 31) * clamp((t - total + 0.7) * 3, 0, 1)),
			env,
		},
	);
	hiss(l, sr, rng, {
		dur: total,
		f: () => 900,
		q: 0.7,
		gain: (u) => 0.09 * env(u * total),
	});
	add(x, body(l, sr, BASS, 0.55), at, sr, o.g);
}
/**
 * What is heard at each step nearer, over the note where it comes to rest. From
 * far away it is a whole phrase, from close by hardly more than its last word.
 * Whatever it says, it comes down by the same two steps (`ITS`, `themes.ts`):
 * `b` and `c` are how high they are here.
 */
const LAST = (b: number, c: number): Syllable[][][] => [
	[
		[
			{ up: 7, s: 0.19, v: "eh", g: 0.7 },
			{ up: 5, s: 0.17, v: "uh", g: 0.7 },
			{ up: b, s: 0.3, v: "ah", g: 0.9 },
			{ up: c, s: 0.24, v: "uh", g: 0.8 },
			{ up: 0, s: 0.95, v: "oh", g: 1 },
		],
		[
			{ up: 5, s: 0.18, v: "oh", g: 0.7 },
			{ up: 7, s: 0.24, v: "ah", g: 0.8 },
			{ up: 5, s: 0.16, v: "eh", g: 0.7 },
			{ up: b, s: 0.3, v: "eh", g: 0.9 },
			{ up: c, s: 0.24, v: "oh", g: 0.8 },
			{ up: 0, s: 0.95, v: "uh", g: 1 },
		],
	],
	[
		[
			{ up: 5, s: 0.18, v: "uh", g: 0.7 },
			{ up: b, s: 0.3, v: "eh", g: 0.9 },
			{ up: c, s: 0.24, v: "uh", g: 0.8 },
			{ up: 0, s: 0.85, v: "oh", g: 1 },
		],
		[
			{ up: b, s: 0.32, v: "oh", g: 0.85 },
			{ up: c, s: 0.24, v: "uh", g: 0.8 },
			{ up: 0, s: 0.85, v: "ah", g: 1 },
		],
	],
	[
		[
			{ up: b, s: 0.28, v: "ah", g: 0.9 },
			{ up: c, s: 0.24, v: "eh", g: 0.85 },
			{ up: 0, s: 0.8, v: "uh", g: 1 },
		],
		[
			{ up: b, s: 0.3, v: "eh", g: 0.9 },
			{ up: c, s: 0.22, v: "uh", g: 0.8 },
			{ up: 0, s: 0.8, v: "oh", g: 1 },
		],
	],
	[
		[
			{ up: c, s: 0.2, v: "uh", g: 0.85 },
			{ up: 0, s: 0.62, v: "oh", g: 1 },
		],
		[
			{ up: c, s: 0.22, v: "eh", g: 0.85 },
			{ up: 0, s: 0.62, v: "uh", g: 1 },
		],
	],
];
export const TAKES = 2;
/** The full stop itself: something put down on a very large table, once. */
const stop_ = (x: Buf, sr: number, rng: Rng, at: number, near: number) => {
	thump(x, sr, at, 0.5 + 0.6 * near, 52, 0.5, 1.8);
	ring(x, sr, 187, 0.12, 0.03, at);
	ring(x, sr, 420, 0.07 * near, 0.008, at);
	hiss(x, sr, rng, {
		at,
		dur: 0.02,
		f: () => 700,
		q: 0.7,
		gain: (u) => 0.3 * near * (1 - u),
	});
};
/**
 * `midi` is where it comes to rest, `step` 1 to 4 how near it is, `b` and `c`
 * the two steps down. `who`: two voices were made, see `measures.json`.
 */
export const cadence =
	(
		midi: number,
		step: number,
		take: number,
		b = 3,
		c = 2,
		who: "page" | "reader" = "page",
	): Draw =>
	(sr, rng) => {
		const all = LAST(b, c)[step - 1][take % TAKES];
		const near = (step - 1) / 3;
		const long = all.reduce((a, s) => a + s.s, 0);
		const x = blank(sr, long + 0.75);
		if (who === "reader") {
			speak(x, sr, rng, midi, all, {
				breath: lerp(0.05, 0.4, near),
				close: true,
			});
			lowpass(x, sr, lerp(620, 5200, near ** 1.4), 2);
			highpass(x, sr, 70);
		} else {
			bowsays(x, sr, rng, midi, all, { g: 0.5 });
			const w = blank(sr, long + 0.75);
			whisper(w, sr, rng, all, { g: lerp(0.4, 1.15, near), close: true });
			lowpass(w, sr, lerp(2400, 4600, near), 2);
			add(x, w, 0, sr, 1.5);
		}
		if (step >= 2) {
			stop_(x, sr, rng, long + 0.03, near);
		}
		return x;
	};
/**
 * One syllable on its own, for reading a line out: the lips, and the string
 * under them.
 */
export const SYLLABLES = ["uh", "eh", "oh", "ah", "m"] as const;
export const syllable =
	(k: number): Draw =>
	(sr, rng) => {
		const x = blank(sr, 0.44);
		const all: Syllable[] = [{ up: 0, s: 0.36, v: SYLLABLES[k % 5], g: 1 }];
		hiss(x, sr, rng, {
			dur: 0.04,
			f: () => [4300, 2500, 1700, 3000, 900][k % 5],
			q: 1.1,
			gain: (u) => 0.5 * (1 - u),
		});
		whisper(x, sr, rng, all, { at: 0.015, g: 1, close: k % 5 === 4 });
		return x;
	};
export const murmur =
	(midi: number): Draw =>
	(sr, rng) => {
		const x = blank(sr, 0.7);
		bowsays(x, sr, rng, midi, [{ up: 0, s: 0.4, v: "uh", g: 1 }], { g: 0.5 });
		return x;
	};
/**
 * The other idea for all of it: only the dot. A tap, with everything round it
 * damped, and it keeps perfect time.
 */
export const dot =
	(step: number): Draw =>
	(sr, rng) => {
		const x = blank(sr, 0.22);
		const near = (step - 1) / 3;
		thump(x, sr, 0, 1, 74, 0.16, 1.8);
		ring(x, sr, 236, 0.4, 0.016);
		hiss(x, sr, rng, {
			dur: 0.016,
			f: () => lerp(500, 1300, near),
			q: 0.8,
			gain: (u) => (0.3 + 0.7 * near) * (1 - u),
		});
		lowpass(x, sr, lerp(500, 5000, near));
		return x;
	};
/**
 * What it brings with it: double basses, many, on one note that nobody has
 * begun and nobody ends. A loop; it lies at A, 55 Hz.
 */
export const floor: Draw = (sr, rng) => {
	const [l, r] = players(sr, 55, 9.4, rng, {
		n: 7,
		cents: 26,
		closed: falls(1.3, 420),
		open: falls(0.8, 1100),
		tone: (t) => 0.4 + 0.3 * Math.sin(t * 1.34),
		a: 0.01,
		env: (t) => 0.82 + 0.18 * Math.sin(t * 2.01),
		drift: 2.4,
		width: 0.9,
	});
	for (const x of [l, r]) {
		hiss(x, sr, rng, {
			dur: 9.4,
			f: () => 420,
			q: 0.7,
			gain: (u) => 0.05 * (0.6 + 0.4 * Math.sin(u * 37)),
		});
	}
	return [body(l, sr, BASS, 0.4), body(r, sr, BASS, 0.4)];
};
/** Somebody asleep, breathing: in, and out. */
export const breathIn: Draw = (sr, rng) => {
	const x = blank(sr, 1.7);
	hiss(x, sr, rng, {
		dur: 1.65,
		f: (u) => lerp(420, 900, u),
		q: 1.4,
		gain: (u) => Math.sin(Math.PI * u ** 1.5) ** 1.4,
	});
	hiss(x, sr, rng, {
		dur: 1.6,
		f: () => 1900,
		q: 1.2,
		gain: (u) => 0.12 * Math.sin(Math.PI * u) ** 2,
	});
	return x;
};
export const breathOut: Draw = (sr, rng) => {
	const x = blank(sr, 2.3);
	hiss(x, sr, rng, {
		dur: 2.25,
		f: (u) => lerp(760, 300, Math.sqrt(u)),
		q: 1.1,
		gain: (u) => Math.min(1, u / 0.12) * (1 - u) ** 1.5,
	});
	return x;
};
/** The breath stops half way in: it has heard you. */
export const breathCatch: Draw = (sr, rng) => {
	const x = blank(sr, 0.5);
	hiss(x, sr, rng, {
		dur: 0.3,
		f: (u) => lerp(500, 1300, u),
		q: 1.6,
		gain: (u) => u ** 0.6 * (u > 0.93 ? (1 - u) * 14 : 1),
	});
	return x;
};
void (0 as unknown as Buf);
