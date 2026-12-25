// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What the roguelike layer, the core and the pictures agree on. Plain data.
 * ROGUE.md is the same thing in words.
 */

/**
 * What a rider does that a find can hear. Everything in a build is made of
 * these few, so finds from different families meet.
 */
export type Deed =
	| "long" // a clean word of seven letters or more
	| "beat" // three words in a row at one pace
	| "fire"
	| "frost" // something near me burns, or freezes
	| "friend" // somebody kind comes along
	| "hop" // I change lane
	| "leap" // I clear a gap, or go over somebody smaller
	| "dare" // the end was close, and I got away
	| "near" // the end has just come close
	| "clean" // eight clean words in a row
	| "line" // a stretch is over
	| "place" // the place I am in does me its own kind of favour
	| "trouble"; // or turns on me
export type Family = "long" | "beat" | "weather" | "herd" | "lanes" | "brink";
export const FAMILIES: Record<
	Family,
	{ name: string; likes: string; moves: string[] }
> = {
	long: {
		name: "long words",
		likes: "long words, wherever they lead",
		moves: ["leap", "glide"],
	},
	beat: {
		name: "even hands",
		likes: "one pace, fast or slow",
		moves: ["balance", "swing"],
	},
	weather: {
		name: "fire and ice",
		likes: "things that burn and things that freeze",
		moves: ["slide", "glide"],
	},
	herd: { name: "company", likes: "whoever is kind", moves: ["ride", "swim"] },
	lanes: {
		name: "lanes and leaps",
		likes: "never the same lane for long",
		moves: ["leap", "climb"],
	},
	brink: {
		name: "tempting the end",
		likes: "the end, close enough to touch",
		moves: ["turn", "dive"],
	},
};
export const FAMILY_LIST = Object.keys(FAMILIES) as Family[];

/**
 * What comes of a find. The core does the first five; the layer keeps the rest
 * itself and only reports them, so they can be shown.
 */
export type Fx = { by: string } & (
	| { do: "hold"; n: number } // the end stands still this many letters
	| { do: "push"; n: number } // I am carried this many letters on; may be negative
	| { do: "write"; n: number } // the next n words write themselves
	| { do: "slow"; n: number } // the end is this much slower for the rest of the run
	| { do: "sky"; what: "fire" | "frost" } // whatever is next burns, or freezes
	| { do: "safe"; n: number } // nothing on the next n cells can hurt me
	| { do: "spare"; n: number } // my next n mistakes cost nothing
	| { do: "comma"; n: number }
	| { do: "pause"; n: number } // the end is at my heel: a comma goes down by itself, and the end stops for it, n letters
	| { do: "friend"; n: number } // one more with me, or one fewer
	| { do: "lunge" } // the end comes to look: it is at once as near as counts as close
	| { do: "hat" } // I have it back
	| { do: "twice" } // the next thing I do happens twice
	| { do: "deed"; deed: Deed }
); // it counts as this as well
export type FxKind = Fx["do"];

/**
 * How typing and the road themselves are changed while a build holds. The core
 * reads this before each line.
 */
export interface Bend {
	/** Letters in a long word. */
	long: number;
	/** After this many letters the rest of a word writes itself. 0: never. */
	tail: number;
	/** Words up to this long type themselves. */
	small: number;
	/** Changing lane costs no beat. */
	freeHop: boolean;
	/**
	 * How far one word's pace may be from the last one's and still be even: 0.12
	 * is 12 in 100.
	 */
	even: number;
	/** Even words that make a beat. */
	beat: number;
	/** The end is close from this many letters. */
	near: number;
	/** The longest lead that can be kept. */
	cap: number;
	/** A third lane wherever there are two. */
	third: boolean;
	/** I take what lies on the lane beside me too. */
	both: boolean;
	/** The end's speed while my hands are even. */
	calm: number;
	/** Letters a mistake costs, on top of the usual one. */
	slip: number;
	/** Words that are always among those offered at a gap. */
	always: string[];
	/** Letters lost for each cell passed without a change of lane. */
	still: number;
	/** Plain cells use longer words. */
	wordy: boolean;
	/** How much longer all holds last while the end is close, or has my hat. */
	scar: number;
	/** The end's speed while nothing burns. */
	dark: number;
}
export const PLAIN: Bend = {
	long: 7,
	tail: 0,
	small: 0,
	freeHop: false,
	even: 0.12,
	beat: 3,
	near: 9,
	cap: 34,
	third: false,
	both: false,
	calm: 1,
	slip: 0,
	always: [],
	still: 0,
	wordy: false,
	scar: 1,
	dark: 1,
};

export type Rarity = "common" | "rare" | "turn";
export interface Rule {
	on: Deed;
	/**
	 * Every nth time. The first time always counts, so that a find is seen
	 * working at once.
	 */
	each?: number;
	/** Only then. */
	when?: "near" | "steam" | "company" | "comma" | "broke";
	fx: (
		| {
				do: Exclude<
					FxKind,
					"deed" | "sky" | "twice" | "lunge" | "hat" | "pause"
				>;
				n: number;
				/** Times the number of friends with me. */
				per?: "herd";
		  }
		| { do: "twice" }
		| /** The last thing I did, again. */ { do: "again" }
		| { do: "sky"; what: "fire" | "frost" }
		| { do: "deed"; deed: Deed }
	)[];
}
export interface Find {
	id: string;
	/** What is typed to take it. */
	name: string;
	/** The one line read in passing. */
	line: string;
	family: Family;
	rarity: Rarity;
	/** Strong, with this cost. */
	curse?: string;
	rules?: Rule[];
	bend?: Partial<Bend>;
	/** These happen twice. `near`: everything does, while the end is close. */
	twice?: Deed[] | "near";
	/**
	 * What the next road should have in it, so that it is seen working within ten
	 * seconds.
	 */
	wants: Want;
	/**
	 * A keepsake: the place it belongs to. Found there, and seldom anywhere else.
	 */
	home?: string;
}
/** Something the core can make likelier on the road. */
export type Want =
	| "long word"
	| "even road"
	| "fire"
	| "frost"
	| "kind"
	| "gap"
	| "lanes"
	| "the end"
	| "gap word"
	| "any";

/** What waits at a stop. */
export type StopKind =
	"road" | "hunt" | "gift" | "trade" | "rest" | "elder" | "unknown" | "boss";
export interface Node {
	id: string;
	col: number;
	level: -1 | 0 | 1;
	lane: 0 | 1;
	act: number;
	kind: StopKind;
	place: string;
	/** Bosses only. */
	boss?: "hill" | "editor" | "end";
	/** The stops a road leads to from here. */
	to: string[];
	/** The family that most of what lies here belongs to. */
	smells: Family;
}
export interface RogueMap {
	nodes: Record<string, Node>;
	/**
	 * What would be at a corner that this act does not have, for as long as the
	 * core still goes there.
	 */
	off: Record<string, StopKind>;
	cols: number;
	shapes: string[];
	start: string;
}

/**
 * Something to be had: at the end of a lane beside mine, or as an answer to a
 * sentence with a gap. Typed, it is taken.
 */
export interface Goods {
	/** What is typed, without a preposition. */
	text: string;
	kind:
		| "find"
		| "commas"
		| "hat"
		| "spare"
		| "friend"
		| "side"
		| "leave"
		| "nothing";
	/** For a find. */
	id?: string;
	/**
	 * In commas, drawn as commas before the name. Each one I do not have costs
	 * four letters instead.
	 */
	price: number;
	n?: number;
	/** This find of mine is what it costs. */
	gives?: string;
	/** The text is the whole clause. */
	whole?: true;
}
/**
 * A sentence with a gap that a stop asks: a trade, a bench, somebody very old.
 */
export interface Asking {
	id: string;
	line: string;
	gives: Goods[];
	/** What the road says after each. */
	says: Record<string, string>;
}
