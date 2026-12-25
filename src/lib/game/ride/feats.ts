/** Watches a ride for the things that open something. See `unlocks.ts`. */
import type { Happening } from "../contract";
import type { RideState } from "./ride-state";
import type { Thing } from "./world";

const WALKS_FOR_GHOST = 3;
const WORDS_FOR_BLANK = 10;

export function earn(ride: RideState, feat: string) {
	if (!ride.feats.includes(feat)) {
		ride.feats.push(feat);
	}
}

/** `it` is null for the end. */
export function earnByMeeting(
	ride: RideState,
	{ how, thing }: Extract<Happening, { kind: "met" }>,
	it: Thing | null,
) {
	if (how === "through") {
		ride.walkedThrough++;
		if (ride.walkedThrough === WALKS_FOR_GHOST) {
			earn(ride, "ghost");
		}
	}
	if (thing === "whale" && how === "step") {
		earn(ride, "whale");
	}
	if (thing === "snowman" && it && it.heat >= 0) {
		earn(ride, "snowman");
	}
	if (thing === "hill" && it) {
		earn(ride, "short");
	}
}

export function earnByWord(ride: RideState, word: string) {
	if (word && !ride.wordsSaid.includes(word)) {
		ride.wordsSaid.push(word);
		if (ride.wordsSaid.length === WORDS_FOR_BLANK) {
			earn(ride, "blank");
		}
	}
}
