/** Everything about a ride, as one plain object, so that it can be saved in the middle. The rest of the folder is functions over it. */
import type { Happening } from "../contract";
import type { Beat, GapKind, Who } from "./beats";
import type { PlaceId } from "./content";
import type { Path } from "./meeting";
import type { Memory } from "./memory";
import type { Move } from "./moves";
import { LESSONS, TAUGHT } from "./scenes";
import { newSaved, type Page, type Saved, type Setup } from "./setup";
import type { Option, UpId } from "./upgrades";
import type { Reaction, Thing } from "./world";
import { newWorld, type World } from "./world-state";

/** What happened, for pictures and sound: the contract's events, and four more. */
export type Event =
	| Happening
	/** A stretch of road is there to be shown. */
	| { kind: "laid"; line: number }
	| { kind: "scene"; id: string; chapter: number }
	| { kind: "learnt"; up: UpId }
	/** The last gap is typed: this is the ride it asks for. */
	| { kind: "again"; setup: Setup };

export interface Gap {
	kind: GapKind;
	/** Who the word will be said of. */
	on: string[];
	options: Option[];
	/** The options are not to be shown, but they are the ones that fit. */
	blank?: true;
	/** The end chose the words. */
	red?: true;
	/** Whatever is said does not stick. */
	undone?: true;
}

/** Moves that happen when the rider reaches this letter of the line. */
export interface Mark {
	at: number;
	moves: Move[];
}

/** One stretch of road: link, result, setup, and then a gap. */
export interface Line {
	n: number;
	scene: string;
	chapter: number;
	place: PlaceId;
	/** How much faster than the rider the end is here. */
	heat: number;
	/** Turning off: the end is a long way back, and what I left is safe. */
	rest?: true;
	link: string;
	result: string;
	setup: string;
	gap: Gap;
	/** What was typed in the gap. */
	said: string;
	/** Letters that were passed over wrong. */
	missed: number[];
	marks: Mark[];
	/** Keys of the lines of `voice.ts` in it. */
	used: string[];
	/** The link of the line after this one, known before the choice. */
	next: string;
	/** Who is coming, before they get here. */
	coming: string[];
	/** The first of them is somebody I met before. */
	friend?: true;
	/** How I will get past each thing on this stretch, known as soon as it is laid. */
	met: { noun: string; how: string; way: Path }[];
	/** The end cut it off after this many letters. */
	cut?: number;
	/** What comes of each word, where that is written by hand, and how I must get past the thing for it to be true. */
	says?: Record<string, string>;
	how?: Record<string, string>;
}

/** What the story means to do next. */
export interface Plan {
	/** Which part of the run this is, and where on the road it began. */
	block: number;
	blockBeganAt: number;
	/** Beats still to come in this scene. */
	queue: Beat[];
	/** Who plays each part. */
	names: Partial<Record<Who, string>>;
	scene: string;
	/** Ids of scenes drawn so far. */
	scenesPlayed: string[];
	/** Nouns cast so far, the latest last. */
	recentNouns: string[];
	/** The helpful word of each gap so far. */
	bestWords: string[];
	/** How many scenes had been drawn when the letter was written. */
	mailWrittenAt: number;
	/** Things that still stood when I turned off, as I left them. */
	friends: Thing[];
	/** The lesson of this part, or "". */
	lesson: string;
}

/** Where the hands are: on the road, at a gap, in a word chosen there, after a word that needs another, after the last letter of the choice,
 * and past the space after that, where I may go on or ride on. */
export type Stage =
	"text" | "gap" | "word" | "space" | "joint" | "branch" | "done";

/** Ground lost, or how long a thing held the end, to work out why I was caught. */
export interface Loss {
	cause: "meet" | "slip" | "slow" | "haste" | "hold";
	what: string;
	letters: number;
	/** Where on the road. */
	at: number;
}

export interface RideState {
	setup: Setup;
	/** Counted from 1. */
	run: number;
	/** Ids of lessons ridden, this ride's included. */
	known: string[];
	memory: Memory;
	world: World;
	plan: Plan;
	lines: Line[];
	/** Events not handed out yet. Never saved. */
	pending: Event[];

	/** Where the hands are. */
	lineIndex: number;
	/** Letters of the line's text that are ridden. */
	letterIndex: number;
	stage: Stage;
	chosen: Option | null;
	/** What may be chosen now. */
	options: Option[];
	/** Letters typed of the chosen option. */
	optionLetters: number;
	/** The last wrong letter, and how many there have been since a right one. */
	wrongLetter: string;
	wrongLetters: number;
	/** A letter the road filled in, which the hands may still type. */
	filledIn: string;

	/** The word just said, who it was said of, and everything it has done so far. */
	spokenWord: string;
	spokenOf: string[];
	reactions: Reaction[];
	/** What an upgrade did that no word says: itself, become, like or swap. */
	turned: string;
	/** The word did not stick. */
	crossedOut: boolean;
	/** Upgrades used in this gap. */
	upgradesUsed: UpId[];
	/** What to go back to when a further option means the next line has to be laid again. */
	beforeLaying: { plan: Plan; known: string[]; untaught: string[] } | null;

	/** Seconds since the first key. */
	time: number;
	/** Seconds given to `tick` that do not make a whole step yet. */
	timeOwed: number;
	stepsSinceKey: number;
	/** Every key, with the steps since the one before. With the setup, this is the whole ride. */
	keyLog: [steps: number, key: string][];
	began: boolean;
	/** Seconds since the last right key. */
	idleTime: number;
	/** Seconds the end has leaned in to hear, at this gap and in all. */
	listened: number;
	listenedInAll: number;
	lettersPerSecond: number;
	/** Letters a second that the end takes for my speed, reading and mistakes and all. */
	pace: number;
	/** The last time my pace was measured. */
	measured: { time: number; riderAt: number; listenedInAll: number };

	place: PlaceId;
	places: string[];
	/** 2 while I have my hat. The first capture takes the hat, the second ends the ride. */
	lives: number;
	/** The end has reached me, and waits for the end of the word. */
	grabbed: boolean;
	/** The end has just taken my hat, and nobody has said so yet. */
	hatIsNews: boolean;
	/** I have ridden into the end and out of the other side. */
	pastTheEnd: boolean;
	over: "" | "won" | "lost";
	why: string;
	losses: Loss[];
	lastMet: string;
	/** The last thing that held the end. */
	held: { thing: string; letters: number };

	/** Things done that open something. See `unlocks.ts`. */
	feats: string[];
	/** Different words said. */
	wordsSaid: string[];
	/** Things walked through. */
	walkedThrough: number;

	next: Setup | null;
	page: Page | null;
}

/** The lead at the start and after every fork, and the longest that can be kept. */
export const STARTING_LEAD = 24;
const LONGEST_LEAD = 34;

/** For somebody whose speed is not known yet. */
const LIKELY_WPM = 40;

/** Seconds a letter that no typing test counts: wrong keys, glances ahead. Fast hands pay the same seconds, so for them it is more letters. */
const UNCOUNTED_SECONDS = 0.018;

/** Today's page is the same for everyone, so everyone rides it as somebody who has seen every rule. */
const savedForToday = (): Saved => ({
	...newSaved(),
	runs: 8,
	known: LESSONS.map((lesson) => lesson.id),
});

export function newRideState(setup: Setup): RideState {
	const saved =
		setup.mode === "daily" ? savedForToday() : (setup.saved ?? newSaved());
	const known = [...saved.known];
	const untaught = TAUGHT.filter(
		(rule) =>
			!LESSONS.some(
				(lesson) => lesson.rules.includes(rule) && known.includes(lesson.id),
			),
	);
	const world = newWorld(untaught, STARTING_LEAD, LONGEST_LEAD, setup.as);
	if (setup.liar) {
		world.place = "mirror";
	}
	const wpm = setup.wpm ?? LIKELY_WPM;
	const friends = [
		...(setup.page?.things ?? []),
		...(setup.keep ? [setup.keep] : []),
	].map((friend) => ({ ...friend }));
	return {
		setup,
		run: saved.runs + 1,
		known,
		memory: { tick: saved.memory.tick, seen: { ...saved.memory.seen } },
		world,
		plan: {
			block: -1,
			blockBeganAt: 0,
			queue: [],
			names: {},
			scene: "",
			scenesPlayed: [],
			recentNouns: [],
			bestWords: [],
			mailWrittenAt: 0,
			friends,
			lesson: "",
		},
		lines: [],
		pending: [],
		lineIndex: 0,
		letterIndex: 0,
		stage: "text",
		chosen: null,
		options: [],
		optionLetters: 0,
		wrongLetter: "",
		wrongLetters: 0,
		filledIn: "",
		spokenWord: "",
		spokenOf: [],
		reactions: [],
		turned: "",
		crossedOut: false,
		upgradesUsed: [],
		beforeLaying: null,
		time: 0,
		timeOwed: 0,
		stepsSinceKey: 0,
		keyLog: [],
		began: false,
		idleTime: 0,
		listened: 0,
		listenedInAll: 0,
		lettersPerSecond: (wpm * 5) / 60,
		pace: 1 / (12 / wpm + UNCOUNTED_SECONDS),
		measured: { time: 0, riderAt: 0, listenedInAll: 0 },
		place: "field",
		places: ["field"],
		lives: 2,
		grabbed: false,
		hatIsNews: false,
		pastTheEnd: false,
		over: "",
		why: "",
		losses: [],
		lastMet: "",
		held: { thing: "", letters: 0 },
		feats: [],
		wordsSaid: [],
		walkedThrough: 0,
		next: null,
		page: null,
	};
}

export const currentLine = (ride: RideState): Line =>
	ride.lines[ride.lineIndex];

/** What there is to type of a line before its gap, with the space that leads to it. */
export const textOf = ({ link, result, setup }: Line): string =>
	`${[link, result, setup].filter(Boolean).join(" ")} `;

export const hasHat = (ride: RideState): boolean => ride.lives > 1;
