/** The pieces that textures are put together from. */
import { lerp } from "./maths";
import type { SeededRandom } from "./seeded-random";
import {
	addGlide,
	addNoise,
	addRing,
	type Clip,
	type Curve,
} from "./waveforms";

/** Draws a sound that is not a note onto a silent clip of the given length. */
export interface Texture {
	seconds: number;
	draw: (clip: Clip, random: SeededRandom) => void;
}

/** Up to full at `peak`, then down. A higher `power` falls faster. */
export const swell =
	(peak: number, power = 1): Curve =>
	(progress) =>
		progress < peak ? progress / peak : ((1 - progress) / (1 - peak)) ** power;

export function addBubble(
	clip: Clip,
	random: SeededRandom,
	{ at, hz, amp, rise }: { at: number; hz: number; amp: number; rise: number },
) {
	addGlide(clip, {
		at,
		seconds: random.range(0.05, 0.11),
		hz: (progress) => hz * (1 + rise * progress * progress),
		amp: (progress) => amp * Math.exp(-4 * progress) * (1 - progress),
	});
}

interface Ticks {
	count: number;
	when: Curve;
	hz: [low: number, high: number];
	decay: number;
	amp: Curve;
}

/** A scatter of tiny rings: ice, glass, embers. */
export function addTicks(
	clip: Clip,
	random: SeededRandom,
	{ count, when, hz, decay, amp }: Ticks,
) {
	for (let i = 0; i < count; i++) {
		const progress = i / count;
		addRing(clip, {
			hz: random.range(hz[0], hz[1]),
			amp: amp(progress) * random.range(0.35, 1),
			decay: decay * random.range(0.6, 1.5),
			at: when(progress) + random.range(0, 0.012),
		});
	}
}

/** Paper, or ash: many short scraps of noise. */
export function addCrumple(
	clip: Clip,
	random: SeededRandom,
	{ count, seconds, at = 0 }: { count: number; seconds: number; at?: number },
) {
	for (let i = 0; i < count; i++) {
		const start = at + seconds * (i / count) * random.range(0.85, 1.15);
		const hz = random.range(1300, 3600);
		const amp = random.range(0.15, 1) ** 2;
		addNoise(clip, random, {
			at: start,
			seconds: random.range(0.008, 0.035),
			hz: () => hz,
			q: 1.1,
			amp: (progress) => amp * (1 - progress),
		});
	}
}

/** A flickering roar with crackles in it. */
export function addFlames(clip: Clip, random: SeededRandom, seconds: number) {
	const shape = swell(0.14, 1.4);
	let flicker = 0.6;
	let flickerTo = 0.6;
	addNoise(clip, random, {
		seconds,
		hz: (progress) =>
			lerp(260, 950, Math.min(1, progress * 5)) * (0.9 + flicker * 0.3),
		q: 0.8,
		amp: (progress) => {
			if (random.next() < 0.06) {
				flickerTo = random.range(0.25, 1);
			}
			flicker += (flickerTo - flicker) * 0.05;
			return 0.8 * flicker * shape(progress);
		},
	});
	let at = 0.06;
	while (at < seconds * 0.92) {
		addRing(clip, {
			hz: random.range(700, 2600),
			amp: 0.75 * random.next() ** 2.5 * (1 - (at / seconds) * 0.6),
			decay: random.range(0.002, 0.007),
			at,
		});
		// crackles come at random moments, about thirty a second
		at += -Math.log(1 - random.next()) * 0.034;
	}
}

/** Wood on wood. */
export function addClack(clip: Clip, at: number, amp: number, hz: number) {
	addRing(clip, { hz, amp, decay: 0.014, at });
	addRing(clip, { hz: hz * 1.72, amp: amp * 0.6, decay: 0.009, at });
	addRing(clip, { hz: hz * 0.46, amp: amp * 0.5, decay: 0.02, at });
}

interface Thump {
	at: number;
	amp: number;
	hz: number;
	seconds: number;
}

/** A soft drum: the pitch drops as it is hit. */
export function addThump(clip: Clip, { at, amp, hz, seconds }: Thump) {
	addGlide(clip, {
		at,
		seconds,
		hz: (progress) => hz * (0.55 + 0.95 * Math.exp(-progress * 9)),
		amp: (progress) => amp * Math.exp(-4.5 * progress) * (1 - progress),
		drive: 1.6,
	});
}
