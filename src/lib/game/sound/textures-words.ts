/** What a word sounds like as it comes true: one texture for each end of the six axes. */
import { lerp } from "./maths";
import type { SeededRandom } from "./seeded-random";
import {
	addBubble,
	addClack,
	addCrumple,
	addFlames,
	addThump,
	addTicks,
	swell,
	type Texture,
} from "./texture-parts";
import { addGlide, addNoise, addRing, type Clip } from "./waveforms";

const TURN = Math.PI * 2;

/** The rattle in a snore: strength going up and down `hz` times a second. */
const rasp = (hz: number, seconds: number) => (progress: number) =>
	0.55 + 0.45 * Math.sin(TURN * hz * progress * seconds);

/** A growl: a wavering buzz through a mouth that opens and shuts. */
function addGrowl({ samples, sampleRate }: Clip, random: SeededRandom) {
	const shape = swell(0.4, 0.8);
	const count = Math.floor(sampleRate * 0.85);
	let phase = 0;
	let jitter = 0;
	let low = 0;
	let band = 0;
	for (let i = 0; i < count; i++) {
		const progress = i / count;
		if (i % 64 === 0) {
			jitter = random.range(-1, 1);
		}
		phase += (58 + 16 * Math.sin(progress * 5) + jitter * 7) / sampleRate;
		if (phase > 1) {
			phase -= 1;
		}
		const mouthHz = 300 + 560 * Math.sin(progress * Math.PI) ** 2;
		const tuning = 2 * Math.sin((Math.PI * mouthHz) / sampleRate);
		const buzz =
			(phase * 2 - 1) * (0.6 + 0.4 * Math.sin(TURN * 23 * (i / sampleRate)));
		const high = buzz - low - 0.28 * band;
		band += tuning * high;
		low += tuning * band;
		samples[i] += (band * 0.42 + low * 0.12) * shape(progress);
	}
}

function addIronHit(clip: Clip, at: number, hz: number, amp: number) {
	for (const [ratio, strength, decay] of [
		[1, 0.7, 0.55],
		[1.51, 0.6, 0.65],
		[2.13, 0.5, 0.45],
		[2.97, 0.4, 0.3],
		[4.18, 0.22, 0.18],
		[5.4, 0.1, 0.1],
	]) {
		addRing(clip, { hz: hz * ratio, amp: strength * amp, decay, at });
	}
}

export const WORD_TEXTURES = {
	frozen: {
		seconds: 1.7,
		draw: (clip, random) => {
			addTicks(clip, random, {
				count: 34,
				when: (progress) => 0.62 * progress ** 1.7,
				hz: [1300, 3300],
				decay: 0.012,
				amp: (progress) => 0.6 * (1 - progress * 0.5),
			});
			for (const [hz, amp] of [
				[1175, 0.5],
				[1181, 0.5],
				[1760, 0.22],
				[2637, 0.08],
			]) {
				addRing(clip, { hz, amp: amp * 0.34, decay: 0.42, at: 0.6 });
			}
			addClack(clip, 0.6, 0.35, 1500);
		},
	},
	burning: {
		seconds: 1.9,
		draw: (clip, random) => {
			addFlames(clip, random, 1.85);
			const shape = swell(0.15);
			addNoise(clip, random, {
				seconds: 1.2,
				hz: () => 130,
				q: 0.8,
				keep: "low",
				amp: (progress) => 0.9 * shape(progress),
			});
		},
	},
	wet: {
		seconds: 1.4,
		draw: (clip, random) => {
			addNoise(clip, random, {
				seconds: 0.4,
				hz: (progress) => lerp(1700, 420, progress),
				q: 0.8,
				amp: (progress) => 0.75 * (1 - progress) ** 2,
			});
			for (let i = 0; i < 11; i++) {
				addBubble(clip, random, {
					at: 0.05 + 1.1 * (i / 11) ** 1.3,
					hz: random.range(330, 980),
					amp: 0.9 * (1 - i / 16),
					rise: 0.8,
				});
			}
		},
	},
	dry: {
		seconds: 1.1,
		draw: (clip, random) => {
			addClack(clip, 0, 0.45, 620);
			for (let i = 0; i < 46; i++) {
				const progress = i / 46;
				const hz = random.range(1500, 3000);
				const amp = 1.6 * (1 - progress * 0.8) * random.range(0.4, 1);
				addNoise(clip, random, {
					at: 0.08 + 0.95 * progress ** 1.6,
					seconds: 0.012,
					hz: () => hz,
					q: 3,
					amp: (within) => amp * (1 - within),
				});
			}
		},
	},
	enormous: {
		seconds: 2.3,
		draw: (clip, random) => {
			const rise = swell(0.32, 1.6);
			addGlide(clip, {
				seconds: 2.2,
				hz: (progress) => lerp(110, 52, Math.min(1, progress * 1.8)),
				amp: (progress) => 0.9 * rise(progress),
				drive: 2.6,
			});
			const rumble = swell(0.35, 1.5);
			addNoise(clip, random, {
				seconds: 2,
				hz: () => 170,
				q: 0.7,
				keep: "low",
				amp: (progress) => 1.1 * rumble(progress),
			});
			addThump(clip, { at: 0.68, amp: 1.1, hz: 78, seconds: 0.7 });
		},
	},
	tiny: {
		seconds: 0.75,
		draw: (clip) => {
			const shape = swell(0.3);
			addGlide(clip, {
				seconds: 0.2,
				hz: (progress) => 420 * 3.1 ** progress,
				amp: (progress) => 0.45 * shape(progress),
			});
			let at = 0.2;
			let gap = 0.1;
			for (let i = 0; i < 6; i++) {
				addRing(clip, {
					hz: 1250 * 1.07 ** i,
					amp: 0.6 * 0.72 ** i,
					decay: 0.018,
					at,
				});
				at += gap;
				gap *= 0.78;
			}
		},
	},
	loud: {
		seconds: 0.9,
		draw: (clip, random) => {
			for (let i = 0; i < 4; i++) {
				addNoise(clip, random, {
					at: i * 0.045,
					seconds: 0.06,
					hz: () => 1500,
					q: 0.7,
					amp: (progress) => (0.4 + i * 0.12) * (1 - progress) ** 2,
				});
			}
			addThump(clip, { at: 0.18, amp: 1.2, hz: 120, seconds: 0.3 });
			for (const [hz, amp, decay] of [
				[523, 0.5, 0.3],
				[708, 0.4, 0.25],
				[1130, 0.3, 0.2],
				[1610, 0.22, 0.14],
			]) {
				addRing(clip, { hz, amp: amp * 0.55, decay, at: 0.18 });
			}
			addNoise(clip, random, {
				at: 0.18,
				seconds: 0.6,
				hz: () => 2600,
				q: 0.6,
				amp: (progress) => 0.4 * (1 - progress) ** 3,
			});
		},
	},
	asleep: {
		seconds: 2.7,
		draw: (clip, random) => {
			const snore = rasp(27, 0.95);
			const breath = rasp(9, 1.2);
			const breathIn = swell(0.6, 0.8);
			const breathOut = swell(0.2, 1.5);
			const whistle = swell(0.3);
			addNoise(clip, random, {
				seconds: 0.95,
				hz: (progress) => lerp(260, 520, progress),
				q: 2.4,
				amp: (progress) => 1.1 * snore(progress) * breathIn(progress),
			});
			addNoise(clip, random, {
				at: 1.15,
				seconds: 1.3,
				hz: (progress) => lerp(560, 240, progress),
				q: 1.8,
				amp: (progress) =>
					0.55 * (0.7 + 0.3 * breath(progress)) * breathOut(progress),
			});
			addGlide(clip, {
				at: 1.2,
				seconds: 1,
				hz: (progress) => lerp(620, 440, progress),
				amp: (progress) => 0.05 * whistle(progress),
			});
		},
	},
	kind: {
		seconds: 1.2,
		draw: (clip, random) => {
			// a heartbeat
			addThump(clip, { at: 0, amp: 0.5, hz: 74, seconds: 0.22 });
			addThump(clip, { at: 0.2, amp: 0.7, hz: 82, seconds: 0.26 });
			const shape = swell(0.5);
			addNoise(clip, random, {
				seconds: 1.1,
				hz: (progress) => lerp(500, 1100, progress),
				q: 1.2,
				amp: (progress) => 0.1 * shape(progress),
			});
		},
	},
	hungry: {
		seconds: 1.35,
		draw: (clip, random) => {
			addGrowl(clip, random);
			// and the teeth
			addClack(clip, 0.93, 1.1, 760);
			addClack(clip, 1.05, 0.9, 700);
		},
	},
	iron: {
		seconds: 1.9,
		draw: (clip) => {
			addIronHit(clip, 0, 294, 1);
			addThump(clip, { at: 0, amp: 0.9, hz: 100, seconds: 0.2 });
			addIronHit(clip, 0.2, 392, 0.4);
			addIronHit(clip, 0.31, 392, 0.22);
		},
	},
	paper: {
		seconds: 1.05,
		draw: (clip, random) => {
			addCrumple(clip, random, { count: 58, seconds: 0.72 });
			const shape = swell(0.7);
			addNoise(clip, random, {
				at: 0.74,
				seconds: 0.24,
				hz: (progress) => lerp(900, 3000, progress),
				q: 1.2,
				amp: (progress) => 0.6 * shape(progress),
			});
		},
	},
} satisfies Record<string, Texture>;
