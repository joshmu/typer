// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The end. It is a full stop, so it sounds like the end of a sentence: a quiet
 * person reading, whose voice comes down on the last word, as every voice does,
 * and stops. It has nothing against you. It is only finishing what you were
 * saying, and it always comes home to the key note, which the player's own
 * music never does.
 */
import {
	type Buf,
	blank,
	clamp,
	type Draw,
	highpass,
	hiss,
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
 * What is heard at each step nearer. Far off only the tune of the voice is
 * left; close by there is breath in it, and lips.
 */
/**
 * And from far away it is a whole phrase, from close by one word: two of each,
 * by step.
 */
const LAST: Syllable[][][] = [
	[
		[
			{ up: 5, s: 0.19, v: "eh", g: 0.7 },
			{ up: 7, s: 0.24, v: "uh", g: 0.8 },
			{ up: 5, s: 0.2, v: "oh", g: 0.7 },
			{ up: 3, s: 0.26, v: "ah", g: 0.8 },
			{ up: 0, s: 0.8, v: "oh", g: 1 },
		],
		[
			{ up: 7, s: 0.26, v: "ah", g: 0.8 },
			{ up: 5, s: 0.19, v: "eh", g: 0.7 },
			{ up: 5, s: 0.19, v: "uh", g: 0.7 },
			{ up: 2, s: 0.28, v: "oh", g: 0.8 },
			{ up: 0, s: 0.8, v: "uh", g: 1 },
		],
	],
	[
		[
			{ up: 7, s: 0.18, v: "uh", g: 0.7 },
			{ up: 4, s: 0.21, v: "eh", g: 0.75 },
			{ up: 0, s: 0.66, v: "oh", g: 1 },
		],
		[
			{ up: 5, s: 0.18, v: "oh", g: 0.7 },
			{ up: 2, s: 0.22, v: "uh", g: 0.8 },
			{ up: 0, s: 0.66, v: "ah", g: 1 },
		],
	],
	[
		[
			{ up: 5, s: 0.22, v: "ah", g: 0.85 },
			{ up: 0, s: 0.62, v: "uh", g: 1 },
		],
		[
			{ up: 2, s: 0.22, v: "oh", g: 0.85 },
			{ up: 0, s: 0.62, v: "oh", g: 1 },
		],
	],
	[[{ up: 0, s: 0.52, v: "oh", g: 1 }], [{ up: 0, s: 0.52, v: "uh", g: 1 }]],
];
export const TAKES = 2;
/** `midi` is where it comes to rest, `step` 1 to 4 how near it is. */
export const cadence =
	(midi: number, step: number, take: number): Draw =>
	(sr, rng) => {
		const all = LAST[step - 1][take % TAKES];
		const near = (step - 1) / 3;
		const long = all.reduce((a, s) => a + s.s, 0);
		const x = blank(sr, long + 0.3);
		speak(x, sr, rng, midi, all, {
			breath: lerp(0.05, 0.4, near),
			close: true,
		});
		lowpass(x, sr, lerp(620, 5200, near ** 1.4), 2);
		highpass(x, sr, 70);
		// the stop itself: a pen set down, and lifted
		if (step >= 2) {
			const at = long + 0.02;
			thump(x, sr, at, 0.1 * near, 82, 0.1, 1.2);
			ring(x, sr, 420, 0.03 * near, 0.006, at);
		}
		return x;
	};
/** One syllable on its own, for reading a line out. */
export const SYLLABLES = ["uh", "eh", "oh", "ah", "m"] as const;
export const syllable =
	(k: number): Draw =>
	(sr, rng) => {
		const x = blank(sr, 0.4);
		speak(x, sr, rng, 45, [{ up: 0, s: 0.36, v: SYLLABLES[k % 5], g: 1 }], {
			breath: 0.25,
			close: k % 5 === 4,
		});
		lowpass(x, sr, 3600);
		return x;
	};
/**
 * The other idea: only the dot. A tap, with everything round it damped, and it
 * keeps perfect time.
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
