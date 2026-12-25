/** The shape of a run: which parts it has, how long they are, and how hard the end presses in each. */
import type { Boss } from "./scenes";

/** One part of a run. */
export type Block = {
	/** Page one is chapter 0, each place after it is one more, and the last page is 5. */
	chapter: number;
	/** Speed of the end against the rider's own. 1% more loses about 5 more rides in 100. */
	heat: number;
} & (
	| {
			kind: "scenes";
			/** For a typist of 70 words a minute. */
			letters: number;
	  }
	| { kind: "page" | "lesson" | "fork" }
	| { kind: "boss"; boss: Boss["id"] }
);

/** A sawtooth: each place starts easy and closes in, and there is a rest at every fork. */
export const BLOCKS: Block[] = [
	{ kind: "page", chapter: 0, heat: 0.927 },
	{ kind: "fork", chapter: 1, heat: 0.998 },
	{ kind: "lesson", chapter: 1, heat: 1.076 },
	{ kind: "scenes", chapter: 1, letters: 170, heat: 1.137 },
	{ kind: "boss", boss: "hill", chapter: 1, heat: 1.127 },
	{ kind: "fork", chapter: 2, heat: 1.036 },
	{ kind: "lesson", chapter: 2, heat: 1.127 },
	{ kind: "scenes", chapter: 2, letters: 220, heat: 1.207 },
	{ kind: "fork", chapter: 3, heat: 1.076 },
	{ kind: "scenes", chapter: 3, letters: 200, heat: 1.207 },
	{ kind: "boss", boss: "editor", chapter: 3, heat: 1.157 },
	{ kind: "fork", chapter: 4, heat: 1.107 },
	{ kind: "scenes", chapter: 4, letters: 210, heat: 1.258 },
	{ kind: "boss", boss: "end", chapter: 5, heat: 1.237 },
];
/** One place, no fork, straight to the last page. */
export const SHORT: Block[] = [
	BLOCKS[0],
	{ kind: "fork", chapter: 2, heat: 0.998 },
	{ kind: "scenes", chapter: 3, letters: 260, heat: 1.127 },
	{ kind: "boss", boss: "end", chapter: 5, heat: 1.137 },
];
/** Slow hands get fewer scenes between the fixed parts, so a run is about as many minutes for everyone. */
export const lettersAtSpeed = (letters: number, wpm: number): number =>
	letters *
	Math.min(2, Math.max(0.15, 1 + (wpm - 70) / (wpm < 70 ? 38.5 : 45)));

/** A run of slow hands is fewer letters, and so fewer chances to be caught. This makes up for it. */
export const heatAtSpeed = (wpm: number): number =>
	1 + Math.max(-60, Math.min(40, 70 - wpm)) * (wpm > 70 ? 0.0012 : 0.0018);

/** How gentle the end is with somebody new, by run. In the first two a third of the rules are not true yet, which already makes them easier. */
const EASE: { heat: number; listens: number }[] = [
	{ heat: 1.09, listens: 0.5 },
	{ heat: 1.07, listens: 0.35 },
	{ heat: 0.98, listens: 0.25 },
	{ heat: 0.98, listens: 0.15 },
	{ heat: 0.98, listens: 0.1 },
	{ heat: 0.99, listens: 0.05 },
];

export const easeHeat = (run: number): number => EASE[run - 1]?.heat ?? 1;

/** The end leans in to hear for this long before I say a word. The same for fast hands and slow ones. */
const LISTENS = 0.6;
export const secondsListening = (run: number): number =>
	LISTENS + (EASE[run - 1]?.listens ?? 0);
