// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The book every sound is written in: a name, how many, how long, how strong it
 * means to be, and what draws it.
 */
import type { Bench } from "./matter";
import type { Rng } from "./tools";
export interface Page {
	/** How many different ones. */
	n: number;
	/** Seconds. */
	s: number;
	/**
	 * How loud it means to be, in dB, where a letter under the left hand on the
	 * field's road is 0.
	 */
	want: number;
	what: string;
	/** `b` is the bench, `k` which one of them, `r` its dice. */
	draw(b: Bench, k: number, r: Rng): void;
	sides?: 1 | 2;
	sr?: 48000 | 24000 | 12000;
	deep?: true;
	loop?: true;
	every?: [number, number];
	hit?: number;
	/** Loudness is taken over this many seconds. */
	win?: number;
	/** Seconds a loop runs over into itself. */
	over?: number;
}
export const PAGES = new Map<string, Page>();
export const page = (name: string, p: Page) => {
	PAGES.set(name, p);
};
/**
 * Points spread evenly, so that no two of a few are near each other: the way to
 * make eight that differ.
 */
export const spread = (k: number, d = 0) =>
	((k + 1) *
		[0.7548776662, 0.569840291, 0.8191725134, 0.6710436067, 0.5497004779][
			d % 5
		] +
		0.31 * d) %
	1;
