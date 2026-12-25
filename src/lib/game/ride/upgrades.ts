/** Sixteen ways to change what can be typed. None adds a number to a number: each opens sentences that were not there before.
 * `options.ts` turns them into things to type. */
import type { Say } from "./content";

/** One thing a sentence does. `to` is a noun, "end" or "me". */
export type Hit =
	| {
			to: string;
			say: Say;
			/** Said twice, it is truer. Zero says nothing new, and only makes what is there stay. */
			times: number;
			/** Outlasts the next word to rub off. */
			stays?: boolean;
	  }
	| { to: string; become: string }
	| { to: string; like: string }
	| { to: string; swap: string }
	/** Called quite itself: the next word is twice as true and stays. */
	| { hush: string };

export type UpId =
	| "not"
	| "again"
	| "both"
	| "me"
	| "pocket"
	| "borrow"
	| "rhyme"
	| "like"
	| "swap"
	| "aside"
	| "hush"
	| "alike"
	| "small"
	| "long"
	| "clean"
	| "stay";

/** One thing the rider may type next. Choosing it does `hits` at once; `followedBy` is what may be typed after it. */
export interface Option {
	text: string;
	/** The word it makes true, if it is one. */
	word?: string;
	/** The upgrade that put it there. */
	up?: UpId;
	hits: Hit[];
	followedBy?: Option[];
	/** The end stands still this many letters while it reads. */
	holds?: number;
}

export interface Upgrade {
	/** How it is said in the road, after "from now on i may". */
	say: string;
	/** One line of plain help. */
	text: string;
	/** An example of what the player types. */
	shows: string;
	/** The run it is first offered in. */
	run: number;
}
export const UPGRADES: Record<UpId, Upgrade> = {
	not: {
		say: "say not",
		text: "Type not before a word. It comes true the other way round.",
		shows: "the whale is not wet",
		run: 1,
	},
	again: {
		say: "repeat myself",
		text: "Type a word a second time and it is twice as true.",
		shows: "the whale is wet wet",
		run: 1,
	},
	both: {
		say: "speak for two",
		text: "Go on, and it is true of the next thing too.",
		shows: "the whale is wet so is the bee",
		run: 1,
	},
	pocket: {
		say: "keep a word",
		text: "The last word you used is always on offer again.",
		shows: "wet, and later wet",
		run: 1,
	},
	clean: {
		say: "earn a fourth word",
		text: "No wrong key since the last gap, and you are offered one more word.",
		shows: "four words instead of three",
		run: 1,
	},
	long: {
		say: "use long words",
		text: "The end has to read it too. Every letter past the fourth holds it still.",
		shows: "the whale is enormous",
		run: 1,
	},
	me: {
		say: "include myself",
		text: "Go on, and it is true of you too.",
		shows: "the whale is iron as am i",
		run: 2,
	},
	small: {
		say: "use two small words",
		text: "After a word of four letters or fewer, say another.",
		shows: "the whale is tiny yet wet",
		run: 2,
	},
	stay: {
		say: "mean it for good",
		text: "Say for good, and it outlasts whatever rubs off next.",
		shows: "the end is frozen for good",
		run: 2,
	},
	alike: {
		say: "alliterate",
		text: "A word that starts like its thing always fits, and is twice as true.",
		shows: "the whale is wet",
		run: 3,
	},
	borrow: {
		say: "borrow a letter",
		text: "Any word that starts with a letter in its name will fit.",
		shows: "a kettle may be kind, tiny, loud or enormous",
		run: 3,
	},
	hush: {
		say: "leave it be",
		text: "Say a thing is quite itself. The next word is twice as true and stays.",
		shows: "the whale is quite itself",
		run: 3,
	},
	aside: {
		say: "change the subject",
		text: "Say your word of the next thing instead.",
		shows: "the whale is okay but the bee is wet",
		run: 3,
	},
	rhyme: {
		say: "find a rhyme",
		text: "Say what a thing rhymes with, and it becomes that.",
		shows: "the whale is really a snail",
		run: 4,
	},
	like: {
		say: "just compare things",
		text: "Say it is like another thing, and it is, in every way.",
		shows: "the whale is just like the bee",
		run: 4,
	},
	swap: {
		say: "trade places",
		text: "Say it swapped with another thing. They trade places on the road.",
		shows: "the whale is swapped with the bee",
		run: 4,
	},
};
export const UP_LIST = Object.keys(UPGRADES) as UpId[];
