import { clamp01, smoothstep } from "../easing";
import { sizeOf } from "../size";
import { frozenness, type Weights } from "../weights";

/** What the road asks of the rider. "run" is anything on foot along the top of the letters. */
export type Mode = "run" | "tiptoe" | "climb" | "slide" | "swim" | "ride";

/**
 * How far one loop of each clip carries, in the file's own units: the length of road that goes by under a planted foot, over the share
 * of the loop for which it is planted. A new clip needs its number here, or the feet slide.
 */
export const REACH: Record<string, number> = {
	walk: 0.76,
	run: 1.56,
	sprint: 3.5,
	tiptoe: 0.67,
	climb: 0.6,
	swim: 1.5,
	ride: 2.6,
	slide: 3.4,
	march: 0.88,
	skip: 1.0,
	sleepwalk: 0.48,
	trudge: 0.52,
	prowl: 1.27,
	panic: 0.81,
	clank: 0.86,
	skate: 4.5,
	float: 1.54,
};

/** The share of a loop that each foot is down for, as it was drawn. The right foot lands at 0 and the left at a half. */
const PLANTED: Record<string, number> = {
	walk: 0.58,
	run: 0.36,
	sprint: 0.2,
	tiptoe: 0.6,
	march: 0.5,
	skip: 0.4,
	sleepwalk: 0.62,
	trudge: 0.66,
	prowl: 0.44,
	panic: 0.42,
	clank: 0.56,
	float: 0.26,
};
/** For the clips where feet are not put down one by one. */
const USUALLY_PLANTED = 0.4;

/** No legs go round faster than this, in loops a second at size 0. Past it, the rider skims. */
const FASTEST = 3.4;

/** Short legs go round faster. */
export const fastestLegs = (size: number) => FASTEST / Math.sqrt(sizeOf(size));

/** Clips and how much of each. */
export type Mix = [clip: string, share: number][];

const sumOf = (mix: Iterable<[string, number]>) => {
	let sum = 0;
	for (const [, share] of mix) {
		sum += share;
	}
	return sum;
};

/** The clips that a body in this state would go along with. `speed` is in units of its own size a second. */
export function chooseStride(mode: Mode, weights: Weights, speed: number): Mix {
	if (frozenness(weights) > 0.5) {
		return [["skate", 1]];
	}
	if (mode !== "run" && mode !== "tiptoe") {
		return [[mode, 1]];
	}
	const fast = smoothstep(5, 12, speed);
	const jog = smoothstep(1.4, 4.6, speed);
	const creep = mode === "tiptoe" ? 1 : 0;
	const said: Mix = [
		["prowl", weights.hungry],
		["skip", weights.kind],
		["march", weights.loud],
		["trudge", weights.wet],
		["panic", weights.burn * (1 - weights.iron)],
		["clank", weights.iron],
		["float", weights.paper],
		["sleepwalk", weights.asleep * 1.6],
	];
	const sum = sumOf(said);
	const strongest = Math.max(...said.map(([, share]) => Math.min(1, share)), 0);
	// a word shows less the faster it goes, but never less than half
	const told = strongest * (1 - 0.3 * fast) * (1 - creep * 0.55);
	const plain = 1 - told;
	return [
		...said.map(([clip, share]): Mix[number] => [
			clip,
			sum ? (share / sum) * told : 0,
		]),
		["tiptoe", plain * creep],
		["walk", plain * (1 - creep) * (1 - jog)],
		["run", plain * (1 - creep) * jog * (1 - fast)],
		["sprint", plain * (1 - creep) * fast],
	];
}

/**
 * The same for the legs alone. Short steps cannot keep up with a fast typist, so the legs change to a run underneath as far as they have
 * to, and no further.
 */
export function legsFor(mix: Mix, speed: number, size: number): Mix {
	if (mix.length === 1) {
		return mix;
	}
	const needed = speed / fastestLegs(size);
	let reach = 0;
	for (const [clip, share] of mix) {
		reach += share * REACH[clip];
	}
	const short = reach / (sumOf(mix) || 1);
	if (short >= needed) {
		return mix;
	}
	const fast = clamp01((needed - REACH.run) / (REACH.sprint - REACH.run));
	const best = REACH.run + (REACH.sprint - REACH.run) * fast;
	const change = clamp01((needed - short) / Math.max(0.05, best - short));
	return mix.map(([clip, share]) => {
		const left = share * (1 - change);
		if (clip === "run") {
			return [clip, left + change * (1 - fast)];
		}
		if (clip === "sprint") {
			return [clip, left + change * fast];
		}
		return [clip, left];
	});
}

/** How far one loop of these clips together carries. */
export function reachOf(mix: Map<string, number>) {
	let reach = 0;
	for (const [clip, share] of mix) {
		reach += share * REACH[clip];
	}
	return reach / (sumOf(mix) || 1);
}

/** For how much of a loop each foot is down. */
export function plantedShareOf(mix: Map<string, number>) {
	let planted = 0;
	for (const [clip, share] of mix) {
		planted += share * (PLANTED[clip] ?? USUALLY_PLANTED);
	}
	return planted / (sumOf(mix) || 1);
}
