/** What is in the world and what can be said of it. Data only: what it all does is in `world.ts`, `meeting.ts` and `holding.ts`. */
import type { Axis, State } from "../contract";

export const AXES: Axis[] = ["size", "heat", "water", "noise", "heart", "body"];

/** What a word does: it moves one number up or down. */
export type Say = readonly [axis: Axis, dir: 1 | -1];

/** Every word a gap can offer. No two start with the same letter, so the first key is always a decision. */
export const WORDS: Record<string, Say> = {
	enormous: ["size", 1],
	tiny: ["size", -1],
	burning: ["heat", 1],
	frozen: ["heat", -1],
	wet: ["water", 1],
	dry: ["water", -1],
	loud: ["noise", 1],
	asleep: ["noise", -1],
	kind: ["heart", 1],
	hungry: ["heart", -1],
	iron: ["body", 1],
	paper: ["body", -1],
};
export const WORD_LIST = Object.keys(WORDS);

export const wordFor = ([axis, dir]: Say): string =>
	WORD_LIST.find(
		(word) => WORDS[word][0] === axis && WORDS[word][1] === dir,
	) as string;

export interface Noun extends State {
	/** What it is known for. This rubs off on others before anyone has said anything of it. */
	mark: Axis;
	/** The first run it can turn up in. */
	run: number;
	/** What it can turn into with the rhyme upgrade. */
	rhyme?: string;
	/** Belongs to one scene, and is never cast in another. */
	fixed?: true;
	/** Goes its own way once I am past, so it never holds the end. */
	leaves?: true;
}

type Qualities = [
	size: number,
	heat: number,
	water: number,
	noise: number,
	heart: number,
	body: number,
];

const noun = (
	[size, heat, water, noise, heart, body]: Qualities,
	mark: Axis,
	run: number,
	rhyme?: string,
): Noun => ({ size, heat, water, noise, heart, body, mark, run, rhyme });

/** The order matters: it is the order things are shuffled from, so moving one changes every seeded ride. */
export const NOUNS: Record<string, Noun> = {
	// size, heat, water, noise, heart, body
	wolf: noun([0, 0, 0, 0, -1, 0], "heart", 1), // bites, eats small neighbours
	bear: noun([1, 0, 0, -1, -1, 0], "noise", 1, "chair"), // safe until something wakes it
	chair: noun([0, 0, -1, 0, 0, 0], "water", 1, "bear"), // dry wood, waiting for a spark
	whale: noun([2, 0, 1, 0, 0, 0], "size", 1, "snail"), // a huge wall that puts out fires
	snail: noun([-2, 0, 1, -1, 0, 0], "water", 1, "whale"), // everybody's lunch, and lunch rubs off
	goose: noun([-1, 0, 0, 1, 0, 0], "noise", 1, "moose"), // wakes sleepers, breaks ice
	moose: noun([1, 0, 0, 1, -1, 0], "noise", 2, "goose"), // a loud eater
	piano: noun([1, 0, 0, 0, 0, 1], "body", 1, "volcano"), // iron strings that carry fire
	volcano: noun([2, 1, 0, -1, 0, 0], "heat", 5, "piano"), // a hot wall that lights what can burn
	kettle: noun([-1, 1, 0, 0, 0, 1], "heat", 1, "nettle"), // a small fire nobody can eat
	nettle: noun([-1, 0, -1, 0, -1, 0], "heart", 4, "kettle"), // tiny teeth, dry as tinder
	ghost: noun([0, 0, 0, 0, 0, -1], "body", 1, "toast"), // a door, until it meets fire
	toast: noun([-1, 1, -1, 0, 1, 0], "heat", 2, "ghost"), // warm, kind and small
	church: noun([2, 0, 0, 1, 0, 0], "size", 2, "perch"), // a huge bell
	perch: noun([-1, 0, 1, 0, -1, 0], "water", 4, "church"), // a wet mouth
	moon: noun([2, -1, 0, 0, 0, 0], "heat", 3, "balloon"), // cold and enormous, so I slide
	balloon: noun([1, 0, 0, 0, 1, -1], "heart", 3, "moon"), // kind and easily lost
	bee: noun([-2, 0, 0, 1, -1, 0], "noise", 4, "tree"), // a small loud mouth
	tree: noun([1, 0, -1, 0, 1, 0], "heart", 2, "bee"), // kind and flammable
	train: noun([2, 1, 0, 1, 0, 1], "body", 5, "crane"), // loud, hot, iron, enormous
	crane: noun([1, 0, 0, -1, 0, 1], "body", 4, "train"), // an iron sleeper
	river: noun([1, 0, 2, 0, 0, 0], "water", 1), // a swim, or a great deal of ice
	snowman: noun([0, -1, 0, 0, 1, 0], "heart", 3), // kind, once it thaws
	candle: noun([-2, 1, 0, -1, 0, 0], "heat", 3), // a tiny flame that starts things

	// These three belong to one scene each.
	/** Whatever it is, the end has to cross it too. */
	bridge: { ...noun([0, 0, -1, 0, 0, 0], "water", 1), fixed: true },
	/** The first boss: I stand on it. */
	hill: { ...noun([3, 0, 0, -1, 0, 0], "size", 1), fixed: true },
	/** The second boss: no word of mine sticks to it. */
	editor: {
		...noun([1, 0, 0, 1, -2, -1], "heart", 1),
		fixed: true,
		leaves: true,
	},
};

/** Everything that may turn up by the time of this run. */
export const cast = (run: number): string[] =>
	Object.keys(NOUNS).filter(
		(name) => !NOUNS[name].fixed && NOUNS[name].run <= run,
	);

export type PlaceId =
	| "field"
	| "library"
	| "harbour"
	| "winter"
	| "nursery"
	| "circus"
	| "valley"
	| "mirror"
	| "last";

/** Who lives where. Anything may turn up anywhere, but mostly these. */
export const CASTS: Record<PlaceId, string[]> = {
	field: [
		"wolf",
		"goose",
		"snowman",
		"chair",
		"bee",
		"tree",
		"kettle",
		"river",
		"nettle",
	],
	library: [
		"candle",
		"bear",
		"chair",
		"moose",
		"snail",
		"piano",
		"wolf",
		"whale",
	],
	harbour: [
		"whale",
		"perch",
		"crane",
		"river",
		"goose",
		"church",
		"bear",
		"piano",
	],
	winter: [
		"moon",
		"snowman",
		"wolf",
		"river",
		"bear",
		"goose",
		"chair",
		"ghost",
	],
	nursery: [
		"bear",
		"candle",
		"balloon",
		"snail",
		"bee",
		"toast",
		"piano",
		"kettle",
	],
	circus: [
		"moose",
		"piano",
		"wolf",
		"ghost",
		"goose",
		"balloon",
		"train",
		"nettle",
	],
	valley: [
		"goose",
		"church",
		"moose",
		"tree",
		"volcano",
		"crane",
		"bee",
		"snail",
	],
	mirror: [
		"ghost",
		"moon",
		"chair",
		"perch",
		"candle",
		"whale",
		"wolf",
		"tree",
	],
	last: ["wolf", "whale", "bear", "goose", "piano", "ghost", "kettle", "moon"],
};

export interface Place {
	name: string;
	/** Its one law, in words. The fields below are what the law does. */
	law: string;
	/** The first run that offers it at a fork. */
	run: number;
	/** True of everything that comes in. */
	arrive?: Say;
	/** Every word lands as its opposite. */
	flip?: true;
	/** Every word is said of the next thing too. */
	echo?: true;
	/** Every word is said of the end too. */
	end?: true;
}
export const PLACES: Record<PlaceId, Place> = {
	field: { name: "the field", law: "", run: 1 },
	library: {
		name: "the library",
		law: "everything here is paper",
		run: 1,
		arrive: ["body", -1],
	},
	harbour: {
		name: "the harbour",
		law: "everything here is wet",
		run: 1,
		arrive: ["water", 1],
	},
	winter: {
		name: "the winter",
		law: "everything here is frozen",
		run: 1,
		arrive: ["heat", -1],
	},
	nursery: {
		name: "the nursery",
		law: "everything here is asleep",
		run: 1,
		arrive: ["noise", -1],
	},
	circus: {
		name: "the circus",
		law: "everything here is hungry",
		run: 1,
		arrive: ["heart", -1],
	},
	valley: {
		name: "the valley",
		law: "words echo onto the next thing",
		run: 2,
		echo: true,
	},
	mirror: {
		name: "the mirror",
		law: "words come true the other way round",
		run: 3,
		flip: true,
	},
	last: {
		name: "the last page",
		law: "whatever you say is true of the end too",
		run: 9,
		end: true,
	},
};
export const PLACE_LIST = Object.keys(PLACES) as PlaceId[];
