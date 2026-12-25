// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What the rules and the pictures agree on about going places. Types and plain
 * data only; PATHS.md is the same thing in words. The rules own when and how
 * much. The pictures own where and what it looks like.
 */
import type { Axis, State } from "../../contract";

/**
 * A way of travelling. Each one is a different answer to "what is typing here?"
 */
export type MoveId =
	| "run"
	| "leap"
	| "climb"
	| "dive"
	| "slide"
	| "swing"
	| "ride"
	| "swim"
	| "balance"
	| "glide"
	| "break"
	| "turn";
/** Where a path leaves to. Two paths at one fork never share one. */
export type Dir = "on" | "up" | "down" | "side" | "back";
/**
 * How high the road runs. Up adds one, down takes one away, and there is
 * nothing above 1 or below -1.
 */
export type Level = -1 | 0 | 1;

/**
 * What a word is, while I am going that way. Known as soon as a line is laid.
 * `none`: a plain word of road.
 */
export type UnitKind =
	| "none"
	| "slab"
	| "hold"
	| "ring"
	| "glass"
	| "arc"
	| "stride"
	| "stroke"
	| "step"
	| "gust"
	| "wall"
	| "echo";
/** One word of a line. `at` and `n` are letters into the line's text. */
export interface Unit {
	kind: UnitKind;
	at: number;
	n: number;
	/** The count along this line. */
	i: number;
	/** swim: the space after this word is a breath. */
	breath?: true;
}

/** Something that stands somewhere, as the pictures need it. */
export interface Who {
	noun: string;
	/** The word that is true of it, or "". */
	word: string;
	state: State;
}

/** A way on from a fork. */
export interface Path {
	/** Unique in a run. */
	id: string;
	move: MoveId;
	dir: Dir;
	/** For "side": -1 is left, 1 is right. */
	hand: -1 | 1;
	/**
	 * What is typed to take it. The first letter is enough to tell it from the
	 * others: "climb the whale".
	 */
	text: string;
	/**
	 * What the path is made of: I go over, down, through or on this. Null for the
	 * plain road, and for "back", where it is the end.
	 */
	by: Who | null;
	/** Something I said made this path. Show it as mine. */
	mine: boolean;
	/** Where it comes out. Two paths may come out at the same stop. */
	to: string;
	place: string;
	level: Level;
	/** Who is waiting at the other end, or "". */
	waits: string;
	/** A way off the road, and what opened it. */
	off?: "through" | "short" | "close" | "secret";
	/** What kind of stop it leads to, if the roguelike layer has said. */
	stop?: string;
	/**
	 * How the end takes this road, for how it is now: below 1 it is slower than
	 * usual there, above 1 faster.
	 */
	end: number;
}

/**
 * What one unit came to. `what` is all a picture needs to choose a gesture; `k`
 * is how well, 0 to 1; `gain` is letters of lead, and may be negative.
 */
export type What =
	| "over"
	| "short"
	| "far" // leap: cleared the gap, or caught the edge with my hands; far: right over the next little word, which is `word`
	| "hold"
	| "slip"
	| "top" // climb: a hold held; down one hold; over the edge at the top
	| "thread"
	| "clip" // dive: through the ring in time, or late and spun by it
	| "faster"
	| "spill" // slide
	| "push"
	| "fly"
	| "sag" // swing: an ordinary word; let go near the top; let go too early or too late
	| "stride"
	| "buck" // ride: it goes; I made a mistake and it minds
	| "stroke"
	| "breath"
	| "held"
	| "gulp"
	| "gasp" // held: past a breath without taking it. swim: gulp is a space bar under water, gasp is no air left
	| "step"
	| "wobble"
	| "fall" // balance
	| "lift"
	| "carry"
	| "dip"
	| "bump" // glide: up; along; a mistake; no height left
	| "through"
	| "bounce" // break
	| "under"
	| "knew"
	| "ahead"
	| "behind"; // turn: I am past the end; I typed a letter it had knocked out

/** The new events. They arrive in the same list as the old ones, in order. */
export type PathEvent =
	/**
	 * The line that ends in a fork is laid: the paths are in the world from now
	 * on, about two seconds before the choice.
	 */
	| { kind: "fork"; line: number; paths: Path[] }
	/** One is taken, on its first letter. The others fall away. */
	| { kind: "took"; path: Path }
	/**
	 * From this line on I go this way. Comes when that line begins, not when it
	 * is chosen. `by` is what is under me. Also sent when a word changes what is
	 * under me.
	 */
	| {
			kind: "move";
			move: MoveId;
			dir: Dir;
			line: number;
			by: Who | null;
			from: MoveId;
	  }
	/** A unit is done. */
	| {
			kind: "did";
			move: MoveId;
			what: What;
			word: string;
			k: number;
			gain: number;
	  }
	/**
	 * The place, or what it is made of, has changed. `why` is the rule, or "said"
	 * if I said it, `by` is who did it.
	 */
	| { kind: "ground"; place: string; state: State; why: string; by: string }
	/**
	 * turn: its hand has come down on a letter of the road, `at` in the line. It
	 * can no longer be read. A mistake there shows it again (`shown`). Never less
	 * than two seconds after it was laid.
	 */
	| { kind: "struck"; line: number; at: number }
	| { kind: "shown"; line: number; at: number }
	/**
	 * A word, or the rest of one, wrote itself. The letters are ridden as if
	 * typed, all at once.
	 */
	| { kind: "wrote"; word: string; letters: number }
	/** The path is over, and what was under me stands behind me now. */
	| { kind: "land"; at: string; place: string; level: Level };

/**
 * Something this player has never met is on the road from now on. `id` is
 * `kind:what`, as in `IDEAS` (core/teach.ts): `move:climb`, `cell:arm`,
 * `law:winter`, `find`. Never two at once if the rules can help it, so there is
 * time to make each one plain. The first time costs nothing: whatever it takes
 * from me then has a `gain` of 0.
 */
export interface IdeaEvent {
	kind: "idea";
	id: string;
	line: number;
}

/**
 * What a line of road is for, in `ride.lines()[n].pace` as soon as it is laid.
 * Only `lanes` has others beside it, and now and then a `fork`, before the ways
 * on are read. `giant`: somebody huge is coming, and the choice at the end of
 * the line is about them. `passing`: the word has landed and I go over, under
 * or through them. `open`: the first line of a path, and often of a place.
 * `fork`: ways on. `boss`. `breath`: road, and nothing asked but a small word.
 */
export type Pace =
	"giant" | "passing" | "open" | "fork" | "boss" | "lanes" | "breath";

/**
 * `view().going`: read it every frame. Everything is a number that moves
 * smoothly or in steps you were told about.
 */
export interface Going {
	move: MoveId;
	dir: Dir;
	hand: -1 | 1;
	level: Level;
	/** What is under me. */
	by: Who | null;
	/**
	 * 0 to 1, the one number that says how well this is going: speed on ice,
	 * height on a swing, air in my lungs, steadiness on a wire.
	 */
	power: number;
	/**
	 * 0 to 1, how near I am to the bad thing: falling off, running out of air,
	 * being late for the ring.
	 */
	risk: number;
	/** climb: holds up. glide: height. Otherwise units done. */
	count: number;
	/**
	 * 0 to 1 along this path, by letters. An estimate: a path may turn out a
	 * little longer.
	 */
	along: number;
	/** The unit I am in, and 0 to 1 through it by letters. */
	unit: Unit | null;
	through: number;
}

/** Lanes: two or three sentences side by side, cut into cells. See PATHS.md. */
export type CellKind =
	"thing" | "plain" | "light" | "gift" | "door" | "arm" | "hole";
export interface Cell {
	/**
	 * "past a hungry demon": starts with a preposition, and no two in a column
	 * begin alike.
	 */
	text: string;
	kind: CellKind;
	who: Who | null;
	/** How I would get past: one of the old `met` words. */
	how: string;
	/** What it is worth to me as I was when it was laid. */
	gain: number;
	/** door: where to. */
	place?: string;
	/**
	 * thing: how it may stand there. Only small ones are there whole; anybody
	 * bigger is there as a part of themselves, and this is which.
	 */
	stands?: "whole" | "part";
	part?: "jaw" | "hand" | "back" | "tail";
	/**
	 * gift: what it is, and what it costs if it is not free: draw that many
	 * commas before it. Never typed.
	 */
	gift?: string;
	price?: number;
}
export interface Lane {
	side: "left" | "right" | "above" | "below" | "mid";
	cells: Cell[];
	/**
	 * Only in the mirror: every word of it is typed from its last letter to its
	 * first.
	 */
	mirror?: true;
}
export interface Lanes {
	/** Letters into the line's text. */
	at: number;
	cols: number;
	lanes: Lane[];
	/** The one I am in. */
	mine: number;
	/** The lane I took in each column so far. */
	went: number[];
}
export type LaneEvent =
	| { kind: "lanes"; line: number; lanes: Lanes }
	| { kind: "hop"; line: number; col: number; from: number; to: number }
	| {
			kind: "passed";
			line: number;
			col: number;
			lane: number;
			cell: Cell;
			gain: number;
	  };
export interface LaneView {
	mine: number;
	col: number;
	of: number;
	sides: Lane["side"][];
}

/** What only one place does. See the table in PATHS.md. */
export type QuirkWhat =
	| "open"
	| "tip"
	| "rise"
	| "ebb"
	| "flood"
	| "dry"
	| "echo"
	| "stir"
	| "settle"
	| "wake"
	| "between"
	| "bite"
	| "glide"
	| "carried"
	| "stop"
	| "cross"
	| "tear";
export type QuirkEvent = {
	kind: "quirk";
	place: string;
	what: QuirkWhat;
	k: number;
	gain: number;
	lane?: number;
};
export interface QuirkView {
	place: string;
	power: number;
	risk: number;
	count: number;
	/** Lanes that cannot be typed into just now. */
	shut: number[];
}

/**
 * Who I am. The ids are kinds, not names: names belong to whoever draws them.
 */
export type HeroId =
	| "machine"
	| "wizard"
	| "armour"
	| "puppet"
	| "fox"
	| "crow"
	| "ink"
	| "deep"
	| "juno"
	| "ione";
export type HeroEvent = {
	kind: "trait";
	hero: HeroId;
	what: "up" | "down" | "lost" | "saved";
	k: number;
	gain: number;
};
export interface HeroView {
	id: HeroId;
	power: number;
	risk: number;
	count: number;
}
/** `rule` is the whole of it, in the character's own voice. */
export interface HeroFacts {
	rule: string;
	/** Can be chosen from the first run. */
	open?: true;
	/** Otherwise: what has to happen in a run. */
	by?: string;
	/** On the shape in the dark. */
	hint?: string;
}
/** Who a new player is, until they choose. */
export const FIRST: HeroId = "wizard";
export const HEROES: Record<HeroId, HeroFacts> = {
	juno: {
		open: true,
		rule: "I get up again: the next clean word wins back what a mistake cost.",
	},
	machine: {
		open: true,
		rule: "I do not stop: clean letters build speed, and one mistake grinds all of it away.",
	},
	wizard: {
		open: true,
		rule: "Words hold me up and a pause lets me sink. Mistakes I hardly notice.",
	},
	fox: {
		open: true,
		rule: "The faster I go, the more fox I am: words quicker than my usual win ground, slower ones lose a little.",
	},
	ione: {
		by: "finish a run",
		hint: "somebody who has read to the end",
		rule: "I mean what I say: a long word at a choice holds the end, a short one hurries it.",
	},
	armour: {
		by: "make ten mistakes and still get off the hill",
		hint: "falls down a great deal",
		rule: "The first mistake on a line costs me nothing. The second takes me apart.",
	},
	crow: {
		by: "let go high on a swing, or carry far on a glide, three times in a run",
		hint: "somebody who likes to let go",
		rule: "Long words carry me, short ones only beat the wings.",
	},
	puppet: {
		by: "type eighty letters without a mistake",
		hint: "very good at standing up straight",
		rule: "An even hand earns on every word. A jerk snaps a string, and I have three until the next fork.",
	},
	ink: {
		by: "go through three things in a run",
		hint: "no trouble with doors",
		rule: "What is in my way costs me half, and what helps me helps half. A mistake is a splash, and costs double.",
	},
	deep: {
		by: "come up from the water with air to spare, three times in a run",
		hint: "was there before you held your breath",
		rule: "I hang still while I think: the end listens longer at a choice. In between it is a little quicker.",
	},
};

/** One stop on the map of a run. */
export interface Stop {
	id: string;
	/** How far into the run, counted in paths. */
	col: number;
	level: Level;
	/** 0 is the road, 1 is off to the side. */
	lane: 0 | 1;
	place: string;
	who: string;
	state: "been" | "here" | "ahead" | "missed";
	/** Every path joins here again. */
	joins?: string;
}
export interface RunMap {
	stops: Stop[];
	/** The paths I took, in order, and those I left at each fork. */
	took: { from: string; to: string; move: MoveId }[];
	left: { from: string; to: string; move: MoveId }[];
}

/** What a place is, like anything else: six numbers. */
export interface Ground {
	place: string;
	state: State;
	/** Its law now: what everything that comes here becomes. */
	law: string;
	/** What has happened to it, newest last. */
	marks: (
		| "burnt"
		| "flooded"
		| "hole"
		| "snowed"
		| "thawed"
		| "broken"
		| "awake"
	)[];
}

/**
 * Facts about each way of going, for whoever draws it. `works` is the only
 * thing the player has to find out.
 */
export interface MoveFacts {
	dir: Dir;
	unit: UnitKind;
	/** The first run that has it. */
	run: number;
	/** What is typed at a fork, before the name of the thing. */
	says: string;
	/** What typing is here. */
	typing: string;
	/** How to be good at it. */
	works: string;
	/** What a mistake costs. */
	risk: string;
}
export const MOVES: Record<MoveId, MoveFacts> = {
	run: {
		dir: "on",
		unit: "none",
		run: 1,
		says: "outrun the",
		typing: "as ever",
		works: "keep going",
		risk: "one letter",
	},
	leap: {
		dir: "on",
		unit: "slab",
		run: 2,
		says: "leap over the",
		typing: "each word is a slab and the space bar is the jump",
		works:
			"long words, clean: after one of six letters or more I may jump over the next little word, by typing the one behind it",
		risk: "a word with a mistake in it falls short",
	},
	climb: {
		dir: "up",
		unit: "hold",
		run: 1,
		says: "climb the",
		typing: "each word is a hold",
		works:
			"take your time: up here the end is slow, and mistakes are not cheap",
		risk: "a mistake slips you one hold",
	},
	slide: {
		dir: "down",
		unit: "glass",
		run: 2,
		says: "slide down the",
		typing:
			"after eight clean letters the spaces go by themselves, after twenty the little words do too",
		works: "no mistakes: there is no need to hurry",
		risk: "a mistake gives all of it back",
	},
	ride: {
		dir: "side",
		unit: "stride",
		run: 3,
		says: "ride the",
		typing: "it runs, I hold on",
		works:
			"pick a good one: big, hot and lively is quick, cold, heavy and sleepy is slow. If it is kind, mistakes are free",
		risk: "it minds mistakes as much as its temper is bad",
	},
	swim: {
		dir: "down",
		unit: "stroke",
		run: 4,
		says: "wade into the",
		typing:
			"no spaces under water; at a comma the space bar is a breath, and may be left out",
		works: "take a breath when you need one, and not when you do not",
		risk: "a mistake is a mouthful of air",
	},
	/**
	 * Not a way to go any more: played, it was a run with another camera. The
	 * name stays so that nothing breaks.
	 */
	balance: {
		dir: "on",
		unit: "step",
		run: 99,
		says: "",
		typing: "",
		works: "",
		risk: "",
	},
	dive: {
		dir: "down",
		unit: "ring",
		run: 5,
		says: "dive after the",
		typing: "the letters come at you, faster and faster",
		works:
			"speed: mistakes are nearly free, being late is not. A long word opens the coat and slows the fall",
		risk: "a late word clips you",
	},
	turn: {
		dir: "back",
		unit: "echo",
		run: 5,
		says: "turn back under the end",
		typing: "its hand knocks letters out of words I have already read",
		works: "read ahead, and remember",
		risk: "the end is very near until you are past it. A mistake shows the letter again",
	},
	swing: {
		dir: "up",
		unit: "arc",
		run: 4,
		says: "hang from the",
		typing:
			"three words at the start of every line and at every choice, and the last letter lets go",
		works:
			"take the word your hands will finish at the top of the swing: a short one for slow hands, a long one for fast",
		risk: "too early or too late lets go low",
	},
	glide: {
		dir: "side",
		unit: "gust",
		run: 3,
		says: "glide on the",
		typing:
			"each line opens with two words to pick from, a short one and a long one",
		works: "short words lift, long words turn height into distance",
		risk: "with no height left, a long word drags",
	},
	break: {
		dir: "on",
		unit: "wall",
		run: 6,
		says: "break through the",
		typing: "one hard word",
		works: "all at once, in a burst",
		risk: "too slow, or a mistake, and you bounce",
	},
};
export const MOVE_LIST = (Object.keys(MOVES) as MoveId[]).filter(
	(m) => MOVES[m].run < 99,
);

/**
 * The one rule behind every path: what is truest of a thing is how you go by
 * it. So the last word I said to it decides, and saying another while I am on
 * it changes how I am going.
 */
export const WAY: Record<`${Axis}${"+" | "-"}`, MoveId> = {
	"size+": "climb",
	"size-": "dive",
	"heat+": "glide",
	"heat-": "slide",
	"water+": "swim",
	"water-": "break",
	"noise+": "leap",
	"noise-": "run",
	"heart+": "ride",
	"heart-": "run",
	"body+": "swing",
	"body-": "glide",
};
