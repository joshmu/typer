import { type Kept, after as leaves, newKept } from "./made/rogue/legacy";
import type { Run } from "./made/rogue/run";
import {
	type FriendPage,
	newSaved,
	type Page,
	type Saved,
} from "./made/rules/ride";
import type { RideSetup } from "./scene/ride-brain";

/** What the runs so far have opened: finds, words, stops and tiers. */
export interface Finds {
	kept: Kept;
	/** How hard the next one is: one harder after a win at the hardest that is
	 * open, one easier after a loss. */
	tier: number;
}

/** What is kept between rides. One row, replaced after every ride. */
export interface RideProgress {
	id: "come-true";
	saved: Saved;
	finds: Finds;
	/** What the rules call whoever went last. */
	hero?: string;
	/** Chosen on the last page of the ride before, and not begun yet. */
	next?: RideSetup;
	/** What a friend would be sent: made by the last ride that ended. */
	friend?: FriendPage;
}

/** A ride that is over, as far as it matters for the ones after it. */
export interface Ended {
	won: boolean;
	/** What it began from, and what it ended with. */
	before: Saved;
	after: Saved;
	friend: FriendPage;
	hero?: string;
	/** What was found in it. Null when that opens nothing. */
	run: Run | null;
	/** How often each word was chosen. */
	said: Record<string, number>;
}

export const newFinds = (): Finds => ({ kept: newKept(), tier: 0 });

/** Of somebody who has never ridden. */
export const newProgress = (): RideProgress => ({
	id: "come-true",
	saved: newSaved(),
	finds: newFinds(),
});

/** Adds a ride to all that is known. `news` is one line about what it has
 * opened, or "". */
export function addEnded(
	was: RideProgress,
	{ won, before, after, friend, hero, run, said }: Ended,
): { progress: RideProgress; news: string } {
	const { finds, news } = run
		? addRun(was.finds, run, won, said)
		: { finds: was.finds, news: "" };
	const progress = {
		...was,
		saved: addRide(was.saved, before, after),
		finds,
		friend,
		...(hero ? { hero } : {}),
		next: undefined,
	};
	return { progress, news };
}

function addRun(
	{ kept, tier }: Finds,
	run: Run,
	won: boolean,
	said: Record<string, number>,
): { finds: Finds; news: string } {
	const { kept: now, left } = leaves(kept, run, won, said);
	return {
		finds: { kept: now, tier: won ? now.tier : Math.max(0, tier - 1) },
		news: left.line,
	};
}

const newerOf = (a: Saved["memory"], b: Saved["memory"]) =>
	b.tick >= a.tick ? b : a;
const union = (a: readonly string[] = [], b: readonly string[] = []) => [
	...new Set([...a, ...b]),
];

/**
 * Adds one ride to what is stored. `before` is what that ride began from and
 * `after` is what it ended with; only the difference is added. The stored
 * progress can be further on than `before`: another tab may have finished a
 * ride meanwhile, and a page ridden again starts from what was known the first
 * time.
 */
export function addRide(stored: Saved, before: Saved, after: Saved): Saved {
	return {
		runs: stored.runs + after.runs - before.runs,
		finished: stored.finished + after.finished - before.finished,
		memory: newerOf(stored.memory, after.memory),
		known: union(stored.known, after.known),
		moves: union(stored.moves, after.moves),
		ideas: union(stored.ideas, after.ideas),
		places: after.places,
		unlocks: union(stored.unlocks, after.unlocks),
		book: addPages(stored.book, after.book.slice(before.book.length)),
	};
}

/** Today's page goes in the book once, the first time it is finished. */
function addPages(book: readonly Page[], pages: readonly Page[]): Page[] {
	const done = (page: Page) =>
		page.date !== undefined &&
		book.some((kept) => kept.date === page.date && kept.won);
	return [...book, ...pages.filter((page) => !done(page))];
}
