import type { State } from "../../contract";
import { clamp01 } from "./easing";
import type { Stuff } from "./format";
import type { Nature } from "./nature";

export type Mood =
	"idle" | "asleep" | "loud" | "kind" | "hungry" | "frozen" | "wet";

/**
 * How much of each thing a body shows, all from 0 to 1. This is a change from what it is by nature: a whale is always wet and shows
 * nothing of it. The names that end in 2 are for a word said twice, or said of what it already was: the same again, and more of it.
 */
export interface Weights {
	tiny: number;
	huge: number;
	ice: number;
	burn: number;
	wet: number;
	dry: number;
	paper: number;
	iron: number;
	asleep: number;
	loud: number;
	kind: number;
	hungry: number;
	ice2: number;
	burn2: number;
	wet2: number;
	dry2: number;
	paper2: number;
	iron2: number;
	asleep2: number;
	loud2: number;
	kind2: number;
	hungry2: number;
}

export function weigh(state: State, natural: State): Weights {
	const cold = Math.min(0, natural.heat) - state.heat;
	const hot = state.heat - Math.max(0, natural.heat);
	const dry = Math.min(0, natural.water) - state.water;
	const thin = Math.min(0, natural.body) - state.body;
	const hard = state.body - Math.max(0, natural.body);
	return {
		tiny: clamp01((natural.size - state.size) / 2),
		huge: clamp01((state.size - natural.size) / 2),
		ice: clamp01(cold),
		burn: clamp01(hot),
		wet: clamp01(state.water - 0.4 * Math.max(0, natural.water)),
		dry: clamp01(dry),
		paper: clamp01(thin),
		iron: clamp01(hard),
		asleep: clamp01(-state.noise),
		loud: clamp01(state.noise),
		kind: clamp01(state.heart),
		hungry: clamp01(-state.heart),
		ice2: clamp01(cold - 1),
		burn2: clamp01(hot - 1),
		wet2: clamp01(state.water - Math.max(1, natural.water)),
		dry2: clamp01(dry - 1),
		paper2: clamp01(thin - 1),
		iron2: clamp01(hard - 1),
		asleep2: clamp01(-state.noise - 1),
		loud2: clamp01(state.noise - 1),
		kind2: clamp01(state.heart - 1),
		hungry2: clamp01(-state.heart - 1),
	};
}

/** Ice that is alight is not ice any more. */
export const frozenness = (weights: Weights) =>
	weights.ice * (1 - weights.burn);

/** Which skin it wears. */
export const stuffOf = ({ paper, iron }: Weights): Stuff =>
	paper > 0.5 ? "paper" : iron > 0.5 ? "iron" : "flesh";

/** How much wetter it is than it minds. Below 0 for something wet by nature. */
export const thirstOf = (weights: Weights, { natural }: Nature) =>
	weights.wet - (natural.water > 0 ? 1 : 0);

/** How strongly each mood speaks against the others, unless a nature says otherwise. */
const LOUDNESS: Record<Mood, number> = {
	idle: 0,
	asleep: 3,
	loud: 1,
	kind: 0.9,
	hungry: 1.1,
	frozen: 0.55,
	wet: 0.4,
};

/**
 * Shares of each mood, coming to 1. A stronger mood crowds out a weaker one, but never hides it. `thirst` is how much wetter it is than
 * it likes. The order of the moods is the order they are added up in.
 */
export function moodShares(
	weights: Weights,
	nature: Nature,
	thirst: number,
): Record<Mood, number> {
	const strength = { ...LOUDNESS, ...nature.says };
	strength.hungry *= 1 + 1.6 * weights.hungry2;
	strength.loud *= 1 + 0.6 * weights.loud2;
	strength.kind *= 1 + 0.6 * weights.kind2;
	const shares: Record<Mood, number> = {
		idle: 0,
		asleep: weights.asleep,
		loud: weights.loud,
		kind: weights.kind,
		hungry: weights.hungry,
		frozen: weights.ice,
		wet: thirst,
	};
	const most = Math.max(...Object.values(shares));
	const moods = Object.keys(shares) as Mood[];
	let sum = 0;
	for (const mood of moods) {
		shares[mood] *= strength[mood];
		sum += shares[mood];
	}
	for (const mood of moods) {
		shares[mood] = sum > 0 ? (shares[mood] / sum) * most : 0;
	}
	shares.idle = 1 - most;
	return shares;
}

/** Where a mood is held when time stops for it, as in ice and on paper: the second of its clip that says it best. */
export const HELD_AT: Partial<Record<Mood, number>> = {
	loud: 0.9,
	wet: 1.2,
	idle: 1.6,
};

/** The same for a mood that is laid on once more because it was said twice. */
export const EXAGGERATED_AT = 0.9;
