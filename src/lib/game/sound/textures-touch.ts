/** One grain of each state, laid under every key while a word is still true. */
import { lerp } from "./maths";
import {
	addBubble,
	addClack,
	addCrumple,
	addTicks,
	swell,
	type Texture,
} from "./texture-parts";
import { addNoise, addRing } from "./waveforms";

export const TOUCH_TEXTURES = {
	gFrozen: {
		seconds: 0.12,
		draw: (clip, random) => {
			addTicks(clip, random, {
				count: 3,
				when: (progress) => progress * 0.05,
				hz: [1500, 3000],
				decay: 0.012,
				amp: () => 1,
			});
		},
	},
	gBurning: {
		seconds: 0.16,
		draw: (clip, random) => {
			addNoise(clip, random, {
				seconds: 0.15,
				hz: (progress) => lerp(900, 400, progress),
				q: 0.8,
				amp: (progress) => 0.5 * (1 - progress),
			});
			addTicks(clip, random, {
				count: 4,
				when: (progress) => progress * 0.09,
				hz: [800, 2400],
				decay: 0.004,
				amp: () => 1,
			});
		},
	},
	gWet: {
		seconds: 0.14,
		draw: (clip, random) => {
			const hz = random.range(420, 760);
			addBubble(clip, random, { at: 0, hz, amp: 1, rise: 1.1 });
		},
	},
	gDry: {
		seconds: 0.09,
		draw: (clip, random) => {
			for (let i = 0; i < 4; i++) {
				addNoise(clip, random, {
					at: i * 0.016,
					seconds: 0.012,
					hz: () => 2300,
					q: 2,
					amp: (progress) => (1 - progress) * (1 - i * 0.2),
				});
			}
		},
	},
	gIron: {
		seconds: 0.4,
		draw: (clip) => {
			for (const [hz, amp, decay] of [
				[587, 0.5, 0.1],
				[887, 0.5, 0.12],
				[1250, 0.4, 0.08],
				[1743, 0.25, 0.05],
			]) {
				addRing(clip, { hz, amp, decay });
			}
		},
	},
	gPaper: {
		seconds: 0.13,
		draw: (clip, random) => {
			addCrumple(clip, random, { count: 7, seconds: 0.09 });
		},
	},
	gHungry: {
		seconds: 0.12,
		draw: (clip) => {
			addClack(clip, 0, 1, 720);
			addClack(clip, 0.045, 0.6, 640);
		},
	},
	gLoud: {
		seconds: 0.14,
		draw: (clip, random) => {
			addNoise(clip, random, {
				seconds: 0.12,
				hz: () => 1500,
				q: 0.7,
				amp: (progress) => (1 - progress) ** 2,
			});
			addRing(clip, { hz: 210, amp: 0.6, decay: 0.03 });
		},
	},
	gAsleep: {
		seconds: 0.3,
		draw: (clip, random) => {
			addNoise(clip, random, {
				seconds: 0.28,
				hz: (progress) => lerp(420, 260, progress),
				q: 1.4,
				amp: swell(0.35),
			});
		},
	},
} satisfies Record<string, Texture>;
