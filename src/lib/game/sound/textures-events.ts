/** Everything else that is not a note: chains, meetings, drums, a wrong key, the end of the book. */
import { lerp } from "./maths";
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
import { addGlide, addNoise, addRing } from "./waveforms";

export const EVENT_TEXTURES = {
	// one thing changing another
	steam: {
		seconds: 1.2,
		draw: (clip, random) => {
			const shape = swell(0.05, 1.8);
			addNoise(clip, random, {
				seconds: 1.15,
				hz: (progress) => lerp(2900, 1100, progress),
				q: 0.8,
				amp: (progress) => (random.next() < 0.03 ? 0.4 : 1) * shape(progress),
			});
		},
	},
	fwoomph: {
		seconds: 1.1,
		draw: (clip, random) => {
			addThump(clip, { at: 0.03, amp: 1, hz: 85, seconds: 0.4 });
			const shape = swell(0.2, 1.8);
			addNoise(clip, random, {
				seconds: 0.6,
				hz: (progress) => lerp(300, 1100, progress),
				q: 0.8,
				amp: (progress) => 0.8 * shape(progress),
			});
			addCrumple(clip, random, { count: 20, seconds: 0.55, at: 0.4 });
		},
	},
	squelch: {
		seconds: 0.7,
		draw: (clip, random) => {
			addNoise(clip, random, {
				seconds: 0.42,
				hz: (progress) => 420 + 380 * Math.sin(progress * 14),
				q: 3.2,
				amp: swell(0.12),
			});
			addBubble(clip, random, { at: 0.3, hz: 210, amp: 0.9, rise: 1.6 });
			addBubble(clip, random, { at: 0.43, hz: 300, amp: 0.6, rise: 1.4 });
		},
	},
	catch: {
		seconds: 0.9,
		draw: (clip, random) => {
			addFlames(clip, random, 0.85);
		},
	},
	drips: {
		seconds: 0.9,
		draw: (clip, random) => {
			for (let i = 0; i < 6; i++) {
				addBubble(clip, random, {
					at: i * 0.12 + random.range(0, 0.04),
					hz: 900 - i * 95,
					amp: 0.9 - i * 0.1,
					rise: 0.5,
				});
			}
		},
	},
	chill: {
		seconds: 0.8,
		draw: (clip, random) => {
			addTicks(clip, random, {
				count: 20,
				when: (progress) => 0.42 * progress ** 1.5,
				hz: [1300, 3200],
				decay: 0.013,
				amp: () => 0.8,
			});
		},
	},
	boing: {
		seconds: 0.6,
		draw: (clip) => {
			addGlide(clip, {
				seconds: 0.55,
				hz: (progress) =>
					240 *
					(1 + 0.8 * progress) *
					(1 + 0.16 * Math.sin(progress * 42) * (1 - progress)),
				amp: (progress) => (1 - progress) ** 2,
				drive: 1.5,
			});
		},
	},
	gulp: {
		seconds: 0.6,
		draw: (clip) => {
			addClack(clip, 0, 0.9, 700);
			const down = swell(0.3);
			addGlide(clip, {
				at: 0.1,
				seconds: 0.19,
				hz: (progress) => lerp(330, 120, progress),
				amp: (progress) => 1.1 * down(progress),
				drive: 1.5,
			});
			const back = swell(0.6);
			addGlide(clip, {
				at: 0.33,
				seconds: 0.11,
				hz: (progress) => lerp(150, 420, progress),
				amp: (progress) => 0.8 * back(progress),
			});
		},
	},
	shatter: {
		seconds: 1.2,
		draw: (clip, random) => {
			addThump(clip, { at: 0, amp: 0.8, hz: 130, seconds: 0.14 });
			addTicks(clip, random, {
				count: 42,
				when: (progress) => 0.7 * progress ** 2.2,
				hz: [1100, 3600],
				decay: 0.03,
				amp: (progress) => 0.55 * (1 - progress) ** 1.2,
			});
		},
	},

	// meeting things, being held, being hurt
	thud: {
		seconds: 0.5,
		draw: (clip, random) => {
			addThump(clip, { at: 0, amp: 1, hz: 95, seconds: 0.36 });
			addNoise(clip, random, {
				seconds: 0.08,
				hz: () => 380,
				q: 0.8,
				amp: (progress) => 0.8 * (1 - progress),
			});
		},
	},
	rip: {
		seconds: 0.65,
		draw: (clip, random) => {
			const shape = swell(0.75);
			let phase = 0;
			addNoise(clip, random, {
				seconds: 0.55,
				hz: (progress) => lerp(1100, 2900, progress),
				q: 0.9,
				amp: (progress) => {
					phase += lerp(0.25, 0.75, progress);
					return (0.4 + 0.6 * Math.abs(Math.sin(phase))) * shape(progress);
				},
			});
		},
	},
	swish: {
		seconds: 0.7,
		draw: (clip, random) => {
			addNoise(clip, random, {
				seconds: 0.65,
				hz: (progress) => lerp(600, 1900, Math.sin(progress * Math.PI)),
				q: 1.3,
				amp: swell(0.4),
			});
		},
	},
	step: {
		seconds: 0.2,
		draw: (clip, random) => {
			addClack(clip, 0, 0.7, 420);
			addNoise(clip, random, {
				seconds: 0.06,
				hz: () => 520,
				q: 1,
				amp: (progress) => 0.5 * (1 - progress),
			});
		},
	},
	creak: {
		seconds: 1.5,
		draw: (clip, random) => {
			const shape = swell(0.5, 0.7);
			let at = 0;
			while (at < 1.4) {
				const progress = at / 1.4;
				const amp = 0.5 * shape(progress) * random.range(0.6, 1);
				const strain = 1 + progress * 0.12;
				addRing(clip, { hz: 236 * strain, amp, decay: 0.02, at });
				addRing(clip, { hz: 417 * strain, amp: amp * 0.8, decay: 0.014, at });
				addRing(clip, { hz: 890, amp: amp * 0.4, decay: 0.007, at });
				at += 1 / (22 + 26 * Math.sin(progress * 7) ** 2 + random.range(0, 6));
			}
		},
	},

	/** A wrong letter: a damped string, with no pitch to clash with. */
	fluff: {
		seconds: 0.13,
		draw: (clip, random) => {
			addNoise(clip, random, {
				seconds: 0.05,
				hz: () => 430,
				q: 1.3,
				amp: (progress) => 0.9 * (1 - progress),
			});
			addRing(clip, { hz: 148, amp: 0.7, decay: 0.018 });
			addRing(clip, { hz: 311, amp: 0.3, decay: 0.01 });
		},
	},
	/** The book shuts. */
	shut: {
		seconds: 1.4,
		draw: (clip, random) => {
			addNoise(clip, random, {
				seconds: 0.22,
				hz: (progress) => lerp(1600, 500, progress),
				q: 0.8,
				amp: (progress) => 0.5 * progress * progress,
			});
			addThump(clip, { at: 0.21, amp: 1.4, hz: 72, seconds: 0.9 });
			addNoise(clip, random, {
				at: 0.21,
				seconds: 0.35,
				hz: () => 420,
				q: 0.7,
				amp: (progress) => 0.9 * (1 - progress) ** 3,
			});
		},
	},
	brush: {
		seconds: 0.12,
		draw: (clip, random) => {
			addNoise(clip, random, {
				seconds: 0.1,
				hz: () => 2400,
				q: 0.7,
				amp: (progress) => (1 - progress) ** 2,
			});
		},
	},
	drum: {
		seconds: 0.3,
		draw: (clip) => {
			addThump(clip, { at: 0, amp: 1, hz: 95, seconds: 0.26 });
		},
	},
} satisfies Record<string, Texture>;
