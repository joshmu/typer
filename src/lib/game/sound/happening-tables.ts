/** Which sounds go with which happening. Data only: `happening-sounds.ts` plays them. */

import type { ByPole } from "./harmony";
import { hashOf } from "./hash";
import type { Lick } from "./lick";
import type { TextureName } from "./textures";

interface Hit {
	texture: TextureName;
	gain: number;
}

interface WordSound extends Hit {
	/** Seconds that the music steps back for it. */
	stepBack: number;
	licks: Lick[];
}

/** A word coming true. The texture says what it is with eyes shut; the notes keep it in the tune. */
export const WORD_SOUNDS: ByPole<WordSound> = {
	heat: {
		1: {
			texture: "burning",
			gain: 0.62,
			stepBack: 0.7,
			licks: [
				["horn", -2, 0.05, 0.16],
				["horn", 0, 0.16, 0.16],
				["horn", 2, 0.3, 0.13],
			],
		},
		[-1]: {
			texture: "frozen",
			gain: 0.62,
			stepBack: 1,
			licks: [
				["glass", 4, 0.02, 0.1],
				["glass", 3, 0.12, 0.1],
				["glass", 2, 0.26, 0.1],
				["glass", 0, 0.6, 0.2],
				["ice", 1, 0.6, 0.1],
			],
		},
	},
	water: {
		1: {
			texture: "wet",
			gain: 0.66,
			stepBack: 0.6,
			licks: [
				["harp", 3, 0, 0.16],
				["harp", 2, 0.09, 0.15],
				["harp", 1, 0.19, 0.14],
				["harp", 0, 0.31, 0.13],
			],
		},
		[-1]: {
			texture: "dry",
			gain: 0.55,
			stepBack: 0.5,
			licks: [
				["pizz", 0, 0, 0.2],
				["pizz", -1, 0.14, 0.14],
			],
		},
	},
	size: {
		1: {
			texture: "enormous",
			gain: 0.85,
			stepBack: 1.2,
			licks: [
				["tuba", -5, 0, 0.3],
				["horn", -3, 0.1, 0.22],
				["horn", -1, 0.24, 0.22],
				["horn", 1, 0.42, 0.2],
			],
		},
		[-1]: {
			texture: "tiny",
			gain: 0.42,
			stepBack: 0.5,
			licks: [
				["box", 2, 0.2, 0.15],
				["box", 3, 0.3, 0.12],
				["box", 4, 0.38, 0.09],
				["box", 5, 0.44, 0.06],
			],
		},
	},
	noise: {
		1: {
			texture: "loud",
			gain: 0.6,
			stepBack: 0.8,
			licks: [
				["brass", -3, 0.17, 0.26],
				["brass", -1, 0.17, 0.24],
				["brass", 1, 0.17, 0.2],
				["brass", 1, 0.42, 0.12],
			],
		},
		[-1]: {
			texture: "asleep",
			gain: 0.6,
			stepBack: 1.8,
			licks: [
				["hum", -1, 0, 0.14],
				["box", 1, 0.1, 0.1],
				["box", 0, 0.5, 0.08],
				["box", -1, 1.1, 0.06],
			],
		},
	},
	heart: {
		1: {
			texture: "kind",
			gain: 0.42,
			stepBack: 0.7,
			licks: [
				["ocarina", 1, 0, 0.2],
				["ocarina", 2, 0.24, 0.24],
				["reeds", -1, 0.05, 0.16],
				["harp", 0, 0.02, 0.12],
			],
		},
		[-1]: {
			texture: "hungry",
			gain: 0.78,
			stepBack: 0.9,
			licks: [["tuba", -4, 0, 0.16]],
		},
	},
	body: {
		1: {
			texture: "iron",
			gain: 0.6,
			stepBack: 0.7,
			licks: [
				["anvil", 0, 0, 0.16],
				["tuba", -4, 0, 0.24],
			],
		},
		[-1]: {
			texture: "paper",
			gain: 0.5,
			stepBack: 0.6,
			licks: [
				["pizz", 1, 0.05, 0.13],
				["pizz", 2, 0.62, 0.11],
			],
		},
	},
};

/** One thing changing another, by the contract's `what`. */
const CHAIN_SOUNDS: Record<string, Hit> = {
	steam: { texture: "steam", gain: 0.42 },
	ice: { texture: "chill", gain: 0.5 },
	ash: { texture: "fwoomph", gain: 0.62 },
	mush: { texture: "squelch", gain: 0.62 },
	catch: { texture: "catch", gain: 0.55 },
	melt: { texture: "drips", gain: 0.55 },
	chill: { texture: "chill", gain: 0.5 },
	wake: { texture: "boing", gain: 0.42 },
	eat: { texture: "gulp", gain: 0.72 },
	shatter: { texture: "shatter", gain: 0.55 },
};

/** For a chain that has no sound of its own. */
const SPARE_CHAIN_TEXTURES: TextureName[] = [
	"swish",
	"boing",
	"drips",
	"fwoomph",
];

export function chainSound(what: string): Hit {
	return (
		CHAIN_SOUNDS[what] ?? {
			texture: SPARE_CHAIN_TEXTURES[hashOf(what) % SPARE_CHAIN_TEXTURES.length],
			gain: 0.4,
		}
	);
}

/** Meeting a thing, by the contract's `how`. Whether it helped or hurt is told by the notes, not here. */
const MEETING_SOUNDS: Record<string, Hit> = {
	gone: { texture: "thud", gain: 0.35 },
	through: { texture: "rip", gain: 0.6 },
	fire: { texture: "catch", gain: 0.6 },
	warm: { texture: "catch", gain: 0.28 },
	slide: { texture: "swish", gain: 0.34 },
	crack: { texture: "shatter", gain: 0.5 },
	tiptoe: { texture: "step", gain: 0.25 },
	carry: { texture: "swish", gain: 0.24 },
	climb: { texture: "step", gain: 0.55 },
	swim: { texture: "wet", gain: 0.5 },
	bite: { texture: "gHungry", gain: 0.75 },
	tooth: { texture: "gIron", gain: 0.6 },
	share: { texture: "kind", gain: 0.4 },
	ring: { texture: "loud", gain: 0.4 },
	step: { texture: "boing", gain: 0.28 },
	squeeze: { texture: "step", gain: 0.4 },
};

export const meetingSound = (how: string): Hit =>
	MEETING_SOUNDS[how] ?? { texture: "step", gain: 0.4 };

/** Everything above, for drawing before it is needed. */
export const HAPPENING_TEXTURES: TextureName[] = [
	...Object.values(WORD_SOUNDS).flatMap((poles) => Object.values(poles)),
	...Object.values(CHAIN_SOUNDS),
	...Object.values(MEETING_SOUNDS),
].map(({ texture }) => texture);
