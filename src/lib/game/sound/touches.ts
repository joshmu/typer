import type { ByPole } from "./harmony";
import type { InstrumentName } from "./instruments";
import type { TextureName } from "./textures";

/** What a true word puts under the fingers. */
export interface Touch {
	/** Laid under every key. `takes` is how many drawings of it there are to pick from. */
	grain?: { texture: TextureName; gain: number; takes: number };
	/** Played instead of the place's own lead. */
	lead?: InstrumentName;
	/** Semitones that the lead is moved up. */
	up?: number;
	loudness?: number;
	/** Joins in on the first letter of a word and every third after it. Without `up` it plays the chord note above. */
	second?: { instrument: InstrumentName; gain: number; up?: number };
}

export const TOUCHES: ByPole<Touch> = {
	heat: {
		1: { grain: { texture: "gBurning", gain: 0.34, takes: 3 } },
		[-1]: {
			grain: { texture: "gFrozen", gain: 0.17, takes: 3 },
			lead: "glass",
		},
	},
	water: {
		1: { grain: { texture: "gWet", gain: 0.3, takes: 3 } },
		[-1]: { grain: { texture: "gDry", gain: 0.26, takes: 3 }, lead: "pizz" },
	},
	size: {
		1: { second: { instrument: "tuba", gain: 0.5, up: -24 } },
		[-1]: { lead: "box", up: 12, loudness: 0.62 },
	},
	noise: {
		1: {
			grain: { texture: "gLoud", gain: 0.16, takes: 1 },
			loudness: 1.15,
			second: { instrument: "brass", gain: 0.42, up: -12 },
		},
		[-1]: {
			grain: { texture: "gAsleep", gain: 0.1, takes: 1 },
			lead: "felt",
			loudness: 0.5,
		},
	},
	heart: {
		1: { second: { instrument: "ocarina", gain: 0.42 } },
		[-1]: {
			grain: { texture: "gHungry", gain: 0.2, takes: 2 },
			loudness: 0.85,
		},
	},
	body: {
		1: { grain: { texture: "gIron", gain: 0.13, takes: 1 }, lead: "toy" },
		[-1]: {
			grain: { texture: "gPaper", gain: 0.3, takes: 3 },
			lead: "pizz",
			loudness: 0.9,
		},
	},
};
