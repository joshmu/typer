// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Who I am: one rule each, that bends what a letter, a word, a pause or a
 * mistake is worth. Like the moves, every one is measured against the rider's
 * own hands. `pace` is how fast the end comes for somebody like that, so that
 * nobody is simply better. It is set by measuring: see numbers.md.
 */
import type { HeroId } from "./paths";

export interface Hero {
	id: HeroId;
	power: number;
	risk: number;
	count: number;
	/** Mistakes in this word, and what it is owed. */
	bad: number;
	owed: number;
	/** How uneven this word has been. */
	jerk: number;
}
export interface Felt {
	what: "up" | "down" | "lost" | "saved";
	k: number;
	gain: number;
}
interface Trait {
	pace: number;
	start?: Partial<Hero>;
	/** What a meeting comes to, times this. */
	meets?: number;
	/** Seconds more that the end listens at a choice. */
	listens?: number;
	/** `beat`: how long this letter took against my usual, 1 is usual. */
	letter?(h: Hero, beat: number, uneven: number): Felt[];
	slip?(h: Hero): Felt[];
	/** `quick`: how much faster than usual this word was, 0 is usual. */
	word?(h: Hero, w: string, quick: number): Felt[];
	/** The word I chose. */
	chose?(h: Hero, w: string): Felt[];
	line?(h: Hero): Felt[];
	fork?(h: Hero): Felt[];
}
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const f = (what: Felt["what"], k: number, gain: number): Felt[] => [
	{ what, k: clamp(k), gain },
];
export const TRAITS: Record<HeroId, Trait> = {
	juno: {
		pace: 1.02,
		slip: (h) => {
			h.owed = Math.min(2, h.owed + 1);
			h.risk = 1;
			return [];
		},
		word: (h) => {
			if (h.bad || !h.owed) {
				return [];
			}
			const n = h.owed;
			h.owed = 0;
			h.risk = 0;
			h.power = clamp(h.power + 0.2);
			return f("saved", 1, n * 1.2);
		},
	},
	machine: {
		pace: 1.035,
		letter: (h) => {
			h.power = clamp(h.power + 0.022);
			return [];
		},
		word: (h) => (h.power > 0.2 ? f("up", h.power, h.power * 0.5) : []),
		slip: (h) => {
			const was = h.power;
			h.power = 0;
			return was > 0.15 ? f("lost", was, 0) : [];
		},
	},
	wizard: {
		pace: 1.047,
		start: { power: 0.5 },
		letter: (h, beat) => {
			if (beat < 2.3) {
				return [];
			}
			h.power = clamp(h.power - 0.14 * Math.min(3, beat - 1.3));
			h.risk = 1 - h.power;
			return f("down", h.power, 0);
		},
		word: (h) => {
			h.power = clamp(h.power + 0.07);
			h.risk = clamp(0.4 - h.power);
			return f(h.power > 0.5 ? "up" : "down", h.power, (h.power - 0.5) * 0.7);
		},
		slip: () => f("saved", 0.5, 0.5),
	},
	armour: {
		pace: 0.99,
		slip: (h) => {
			h.count++;
			h.power = clamp(1 - h.count / 2);
			h.risk = h.count === 1 ? 0.6 : 1;
			return h.count === 1
				? f("saved", 1, 1)
				: h.count === 2
					? f("lost", 1, -3)
					: [];
		},
		line: (h) => {
			h.count = 0;
			h.power = 1;
			h.risk = 0;
			return [];
		},
		start: { power: 1 },
	},
	fox: {
		pace: 0.928,
		word: (h, w, quick) => {
			if (w.length < 2) {
				return [];
			}
			h.power = clamp(h.power + (clamp(0.5 + quick * 1.4) - h.power) * 0.25);
			const g = clamp(quick * 1.5, -0.45, 0.9);
			return f(g >= 0 ? "up" : "down", h.power, g);
		},
	},
	crow: {
		pace: 1.02,
		word: (h, w) => {
			if (w.length >= 6) {
				h.power = 1;
				return f("up", w.length / 10, (w.length - 5) * 0.5);
			}
			h.power = clamp(h.power - 0.12);
			return w.length > 3 ? f("down", h.power, -0.06) : [];
		},
	},
	puppet: {
		pace: 0.997,
		start: { count: 3, power: 1 },
		letter: (h, beat, uneven) => {
			const off = Math.abs(Math.log(beat));
			h.jerk += (off / uneven - h.jerk) * 0.18;
			h.risk = clamp(off / 1.2);
			if (off < 1.15 || !h.count) {
				return [];
			}
			h.count--;
			h.power = h.count / 3;
			return f("lost", 1, -0.5);
		},
		word: (h) =>
			h.count
				? f("up", h.power, (1.6 - h.jerk) * 0.12 * h.count)
				: f("down", 0, -0.1),
		fork: (h) => {
			h.count = 3;
			h.power = 1;
			h.risk = 0;
			return [];
		},
	},
	ink: { pace: 0.995, meets: 0.5, slip: () => f("lost", 0.5, -1) },
	deep: { pace: 1.022, listens: 0.45, start: { power: 1 } },
	ione: {
		pace: 1.08,
		chose: (h, w) => {
			const g = clamp((w.length - 5) * 0.8, -1.6, 3.2);
			h.power = clamp(0.5 + g / 6);
			return f(g >= 0 ? "up" : "down", h.power, g);
		},
	},
};
export const beHero = (id: HeroId): Hero => ({
	id,
	power: 0,
	risk: 0,
	count: 0,
	bad: 0,
	owed: 0,
	jerk: 1,
	...TRAITS[id].start,
});
