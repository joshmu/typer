import type { RideBrain } from "./scene/ride-brain";

const SPEED = 48;
/** Seconds a letter takes at a words-a-minute speed, five letters a word. */
const LETTER = 12 / SPEED;
const FIRST_LETTER = 1.2;
/** Uneven like hands are, in a fixed pattern, so it never needs a random number. */
const UNEVEN = [1, 0.82, 1.16, 0.94, 1.3, 0.88, 1.05, 0.79];

export interface Demonstration {
	/** The letter to type now, if it is time for one. */
	next(seconds: number, brain: RideBrain): string | undefined;
}

/** Types what the road says, for devices that have no keys. */
export function createDemonstration(): Demonstration {
	let wait = FIRST_LETTER;
	let typed = 0;
	return {
		next(seconds, brain) {
			wait -= seconds;
			if (wait > 0) return undefined;
			const wants = brain.wants();
			if (!wants.length) return undefined;
			typed++;
			wait += LETTER * UNEVEN[typed % UNEVEN.length];
			// A choice gets the time a reader would take, and takes turns.
			if (wants.length > 1) wait += LETTER * 3;
			return wants[(typed * 5) % wants.length];
		},
	};
}
