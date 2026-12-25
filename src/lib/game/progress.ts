import type { FriendPage, Page, Saved, Setup } from "./ride/ride";

/** What is kept between rides. One row, replaced after every ride. */
export interface RideProgress {
	id: "come-true";
	/** Changes when the shape of anything below does. See `readProgress`. */
	version: typeof PROGRESS_VERSION;
	saved: Saved;
	/** Chosen on the last page of the ride before, and not begun yet. */
	next?: Setup;
	/** What a friend would be sent: made by the last ride that ended. */
	friend?: FriendPage;
}

export const PROGRESS_VERSION = 1;

/** The stored row if this build understands it, or null for none. */
export function readProgress(row: unknown): RideProgress | null {
	const progress = row as RideProgress | null | undefined;
	return progress?.version === PROGRESS_VERSION && progress.saved?.book
		? progress
		: null;
}

const newerOf = (a: Saved["memory"], b: Saved["memory"]) =>
	b.tick >= a.tick ? b : a;
const union = (a: readonly string[], b: readonly string[]) => [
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
