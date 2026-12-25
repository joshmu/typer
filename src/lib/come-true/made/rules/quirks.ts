// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What each place does to typing, and no other place does. One rule each, over
 * the same few facts as the moves and the characters: which word, clean or not,
 * quicker or slower than my usual, and whether I changed lane. They are true
 * from the second run on.
 */

import type { PlaceId } from "./content";
import type { QuirkWhat } from "./paths";

/** Where I am with it. Starts afresh whenever I come to a place. */
export interface Quirk {
	place: PlaceId;
	power: number;
	risk: number;
	count: number;
	/** Lanes closed on this line. */
	fallen: number[];
	/** I am carried past the next chance to hop. */
	carried: number;
	/** It has done its worst here. */
	over: boolean;
}
export interface Felt {
	what: QuirkWhat;
	k: number;
	gain: number;
	lane?: number;
}
interface Law {
	/** The end's speed here, times this. */
	pace?(q: Quirk): number;
	/** What a hop costs, times this. */
	hop?: number;
	/** Always three lanes. */
	open?: true;
	/** `quick` is 0 at my usual pace, 0.2 when I am a fifth quicker. */
	word?(q: Quirk, w: string, clean: boolean, quick: number): Felt[];
	slip?(q: Quirk): Felt[];
	/** `beat`: this letter against my usual. */
	letter?(q: Quirk, beat: number): Felt[];
	hops?(q: Quirk, from: number): Felt[];
	line?(q: Quirk): void;
	/** Lanes that cannot be typed into, of `n`. */
	shut?(q: Quirk, n: number): number[];
}
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const f = (what: QuirkWhat, k: number, gain = 0, lane?: number): Felt[] => [
	{ what, k: clamp(k), gain, ...(lane === undefined ? {} : { lane }) },
];
export const Q = {
	tip: 2.2,
	/** Water. */
	rise: 0.45,
	ebb: 0.55,
	high: 0.7,
	swims: 0.16,
	/** Noise. */
	slip: 0.42,
	rush: 0.1,
	hush: 0.03,
	wake: -6,
	tiptoe: 0.965,
	/** Teeth. */
	between: 0.7,
	bite: -3.2,
	/** Ice. */
	speed: 0.07,
	glide: 0.34,
	far: 0.6,
	/** The reflection. */
	cross: 2.5,
	/** The page. */
	tear: -2,
	stops: 3.2,
};
export const QUIRKS: Record<PlaceId, Law> = {
	field: { hop: 0, open: true, hops: () => f("open", 1) },
	library: {
		hops: (q, from) => {
			q.fallen.push(from);
			q.count++;
			return f("tip", 1, Q.tip, from);
		},
		line: (q) => {
			q.fallen = [];
		},
		shut: (q) => q.fallen,
	},
	harbour: {
		pace: (q) => 1 + Q.swims * (q.power - 0.4),
		shut: (q, n) => (q.power > Q.high ? [n - 1] : []),
		word: (q, w, _, quick) => {
			if (w.length < 2) {
				return [];
			}
			const was = q.power > Q.high;
			q.power = clamp(
				q.power -
					clamp(quick, -0.5, 0.5) * (quick > 0 ? Q.ebb : Q.rise) * 0.5 -
					0.004,
			);
			q.risk = clamp((q.power - 0.4) / 0.6);
			const is = q.power > Q.high;
			return f(
				is && !was ? "flood" : was && !is ? "dry" : quick > 0 ? "ebb" : "rise",
				q.power,
			);
		},
	},
	valley: {},
	nursery: {
		pace: (q) => (q.over ? 1 : Q.tiptoe),
		slip: (q) => stir(q, Q.slip),
		word: (q, w, clean, quick) => {
			if (q.over || !clean) {
				return [];
			}
			if (quick > 0.35 && w.length > 2) {
				return stir(q, Q.rush);
			}
			q.power = clamp(q.power - Q.hush);
			q.risk = q.power;
			return f("settle", q.power);
		},
	},
	circus: {
		word: (q, _, clean) => {
			q.count = (q.count + 3) % 4;
			q.risk = q.count === 1 ? 1 : 0;
			if (q.count) {
				return [];
			}
			return clean ? f("between", 1, Q.between) : f("bite", 1, Q.bite);
		},
	},
	winter: {
		word: (q, _, clean) => {
			if (!clean) {
				return [];
			}
			q.power = clamp(q.power + Q.speed);
			return f("glide", q.power, Q.glide * q.power);
		},
		slip: (q) => {
			const was = q.power;
			q.power *= 0.25;
			return was > 0.3 ? f("stop", was) : [];
		},
		hops: (q) => {
			if (q.power < Q.far) {
				return [];
			}
			q.carried = 1;
			return f("carried", q.power);
		},
		shut: (q, n) => (q.carried ? Array.from({ length: n }, (_, i) => i) : []),
		line: (q) => {
			q.carried = 0;
		},
	},
	mirror: {},
	last: {
		letter: (q, beat) => {
			q.risk = clamp((beat - 1.5) / 2);
			return beat > Q.stops ? f("tear", 1, Q.tear) : [];
		},
	},
};
function stir(q: Quirk, by: number): Felt[] {
	if (q.over) {
		return [];
	}
	q.power = clamp(q.power + by);
	q.risk = q.power;
	if (q.power < 1) {
		return f("stir", q.power);
	}
	q.over = true;
	return f("wake", 1, Q.wake);
}
export const arrive = (place: PlaceId): Quirk => ({
	place,
	power: place === "harbour" ? 0.4 : 0,
	risk: 0,
	count: place === "circus" ? 3 : 0,
	fallen: [],
	carried: 0,
	over: false,
});
/**
 * What the reflection says: the same thing, denied. Nothing else on a lane
 * begins with an n there.
 */
export const mirrored = (t: string): string =>
	`not ${t.replace(/^(?:as|before) (an? .+?) (?:turns|swings|sews|lights|goes|slams|reaches|can)(?: .+)?$/, "beside $1")}`;
