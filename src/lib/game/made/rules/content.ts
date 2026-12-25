// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What is in the world and what can be said of it. Data only: every rule is in
 * world.ts.
 */
import type { Axis, State } from "../../contract";
import type { Level } from "./paths";

export const AXES: Axis[] = ["size", "heat", "water", "noise", "heart", "body"];
export type Say = readonly [axis: Axis, dir: 1 | -1];
/**
 * Every word a gap can offer. No two start with the same letter, so the first
 * key is always a decision.
 */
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
	WORD_LIST.find((w) => WORDS[w][0] === axis && WORDS[w][1] === dir) as string;

export interface Noun extends State {
	/**
	 * What it is known for: this is what rubs off before anyone has said anything
	 * of it.
	 */
	mark: Axis;
	/** What it really is, for whoever sees through masks. They go in pairs. */
	rhyme?: string;
	/** What it is for, in play. */
	role: string;
	/** Which run first lets it in. */
	run: number;
	/** Belongs to one scene and is never cast. */
	fixed?: true;
	/** Goes its own way once I am past, so it never holds the end. */
	leaves?: true;
	/** Finds it, and is glad. */
	wants?: Say;
	/** Finds it, and is gone. */
	fears?: Say;
}
const n = (
	size: number,
	heat: number,
	water: number,
	noise: number,
	heart: number,
	body: number,
	mark: Axis,
	role: string,
	run: number,
	rhyme?: string,
): Noun => ({ size, heat, water, noise, heart, body, mark, role, run, rhyme });
/** size, heat, water, noise, heart, body */
export const NOUNS: Record<string, Noun> = {
	wolf: n(0, 0, 0, 0, -1, 0, "heart", "bites, eats small neighbours", 1),
	demon: n(
		1,
		0,
		0,
		-1,
		-1,
		0,
		"noise",
		"huge, asleep, terrible when woken",
		1,
		"scarecrow",
	),
	scarecrow: n(
		0,
		0,
		-1,
		0,
		0,
		0,
		"water",
		"dry, waiting for a spark",
		1,
		"demon",
	),
	whale: n(
		2,
		0,
		1,
		0,
		0,
		0,
		"size",
		"a huge wall that puts out fires",
		1,
		"slime",
	),
	slime: n(
		-2,
		0,
		1,
		-1,
		0,
		0,
		"water",
		"everybody's lunch, and lunch rubs off",
		1,
		"whale",
	),
	harpy: n(-1, 0, 0, 1, 0, 0, "noise", "wakes sleepers, breaks ice", 1, "boar"),
	boar: n(1, 0, 0, 1, -1, 0, "noise", "a loud eater", 2, "harpy"),
	mech: n(1, 0, 0, 0, 0, 1, "body", "iron, and carries fire", 1, "dragon"),
	dragon: n(
		2,
		1,
		0,
		-1,
		0,
		0,
		"heat",
		"a hot wall; lights what can burn",
		5,
		"mech",
	),
	lantern: n(
		-1,
		1,
		0,
		0,
		0,
		1,
		"heat",
		"a small iron fire nobody can eat",
		1,
		"spider",
	),
	spider: n(
		-1,
		0,
		-1,
		0,
		-1,
		0,
		"heart",
		"tiny teeth, dry as tinder",
		4,
		"lantern",
	),
	ghost: n(0, 0, 0, 0, 0, -1, "body", "a door, until it meets fire", 1, "wisp"),
	wisp: n(-1, 1, -1, 0, 1, 0, "heat", "warm, kind and small", 2, "ghost"),
	shrine: n(2, 0, 0, 1, 0, 0, "size", "a huge bell", 2, "shark"),
	shark: n(-1, 0, 1, 0, -1, 0, "water", "a wet mouth", 4, "shrine"),
	moon: n(2, -1, 0, 0, 0, 0, "heat", "cold and enormous; you slip", 3, "kite"),
	kite: n(1, 0, 0, 0, 1, -1, "heart", "paper, kind and easily lost", 3, "moon"),
	hornet: n(-2, 0, 0, 1, -1, 0, "noise", "a small loud mouth", 4, "tree"),
	tree: n(1, 0, -1, 0, 1, 0, "heart", "kind and flammable", 2, "hornet"),
	train: n(2, 1, 0, 1, 0, 1, "body", "loud, hot, iron, enormous", 5, "samurai"),
	samurai: n(
		1,
		0,
		0,
		-1,
		0,
		1,
		"body",
		"iron, and asleep on its feet",
		4,
		"train",
	),
	river: n(1, 0, 2, 0, 0, 0, "water", "a swim, and a great deal of ice", 1),
	yeti: n(0, -1, 0, 0, 1, 0, "heart", "kind, once it thaws", 3),
	firefly: n(-2, 1, 0, -1, 0, 0, "heat", "a tiny flame that starts things", 3),
	/** These three belong to a scene each. */
	bridge: {
		...n(
			0,
			0,
			-1,
			0,
			0,
			0,
			"water",
			"whatever it is, the end has to cross it too",
			1,
		),
		fixed: true,
	},
	hill: {
		...n(3, 0, 0, -1, 0, 0, "size", "the first boss: I am standing on it", 1),
		fixed: true,
	},
	editor: {
		...n(
			1,
			0,
			0,
			1,
			-2,
			-1,
			"heart",
			"the second boss: no word of mine sticks to it",
			1,
		),
		fixed: true,
		leaves: true,
	},
};
/**
 * What each of them is after, and what it cannot stand. One thing each, and
 * only things a person would guess.
 */
const W = (w: string): Say => WORDS[w];
const MINDS: Record<string, [wants: string, fears: string]> = {
	wolf: ["tiny", "burning"],
	demon: ["asleep", "loud"],
	scarecrow: ["kind", "burning"],
	whale: ["wet", "dry"],
	slime: ["wet", "dry"],
	harpy: ["loud", "hungry"],
	boar: ["frozen", "burning"],
	mech: ["loud", "wet"],
	dragon: ["burning", "wet"],
	lantern: ["wet", "frozen"],
	spider: ["dry", "frozen"],
	ghost: ["asleep", "loud"],
	wisp: ["burning", "wet"],
	shrine: ["kind", "burning"],
	shark: ["wet", "dry"],
	moon: ["frozen", "burning"],
	kite: ["kind", "burning"],
	hornet: ["kind", "wet"],
	tree: ["wet", "burning"],
	train: ["iron", "wet"],
	samurai: ["iron", "frozen"],
	river: ["wet", "dry"],
	yeti: ["frozen", "burning"],
	firefly: ["asleep", "wet"],
};
for (const [k, [a, b]] of Object.entries(MINDS)) {
	NOUNS[k].wants = W(a);
	NOUNS[k].fears = W(b);
}
/** Everything that may turn up by the time of this run. */
export const cast = (run: number): string[] =>
	Object.keys(NOUNS).filter((k) => !NOUNS[k].fixed && NOUNS[k].run <= run);

/** Who lives where. Anything may turn up anywhere, but mostly these. */
export const CASTS: Record<PlaceId, string[]> = {
	field: [
		"wolf",
		"harpy",
		"yeti",
		"scarecrow",
		"hornet",
		"tree",
		"lantern",
		"river",
		"spider",
	],
	library: [
		"firefly",
		"demon",
		"scarecrow",
		"boar",
		"slime",
		"mech",
		"wolf",
		"whale",
	],
	harbour: [
		"whale",
		"shark",
		"samurai",
		"river",
		"harpy",
		"shrine",
		"demon",
		"mech",
	],
	winter: [
		"moon",
		"yeti",
		"wolf",
		"river",
		"demon",
		"harpy",
		"scarecrow",
		"ghost",
	],
	nursery: [
		"demon",
		"firefly",
		"kite",
		"slime",
		"hornet",
		"wisp",
		"mech",
		"lantern",
	],
	circus: ["boar", "mech", "wolf", "ghost", "harpy", "kite", "train", "spider"],
	valley: [
		"harpy",
		"shrine",
		"boar",
		"tree",
		"dragon",
		"samurai",
		"hornet",
		"slime",
	],
	mirror: [
		"ghost",
		"moon",
		"scarecrow",
		"shark",
		"firefly",
		"whale",
		"wolf",
		"tree",
	],
	last: ["wolf", "whale", "demon", "harpy", "mech", "ghost", "lantern", "moon"],
};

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
/**
 * A place is a thing like any other: six numbers, and what is truest of it is
 * its law. Two bend what saying does instead.
 */
export interface Place {
	name: string;
	/** Which run first has it. */
	run: number;
	/** What it is made of. */
	state: Partial<State>;
	/** What everything that comes here becomes. */
	law?: Axis;
	/** Up in the hills, on the plain, or down by the water. */
	level: Level;
	flip?: true;
	echo?: true;
	end?: true;
}
export const PLACES: Record<PlaceId, Place> = {
	field: { name: "the field", run: 1, state: {}, level: 0 },
	library: {
		name: "the library",
		run: 1,
		state: { body: -1, water: -1 },
		law: "body",
		level: 0,
	},
	harbour: {
		name: "the harbour",
		run: 1,
		state: { water: 1 },
		law: "water",
		level: -1,
	},
	winter: {
		name: "the winter",
		run: 1,
		state: { heat: -1 },
		law: "heat",
		level: 1,
	},
	nursery: {
		name: "the nursery",
		run: 1,
		state: { noise: -1 },
		law: "noise",
		level: 0,
	},
	circus: {
		name: "the circus",
		run: 1,
		state: { heart: -1 },
		law: "heart",
		level: 0,
	},
	valley: {
		name: "the valley",
		run: 2,
		state: { size: 1 },
		echo: true,
		level: 1,
	},
	mirror: { name: "the mirror", run: 3, state: {}, flip: true, level: -1 },
	last: { name: "the last page", run: 9, state: {}, level: 0, end: true },
};
export const PLACE_LIST = Object.keys(PLACES) as PlaceId[];
