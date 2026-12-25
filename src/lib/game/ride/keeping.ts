/** What is left of a ride: what to keep, what to send a friend, and how the next one begins. */
import type { PlaceId } from "./content";
import { hash } from "./random";
import type { RideState } from "./ride-state";
import { type FriendPage, newSaved, type Saved, type Setup } from "./setup";

/** What to keep. Good once the ride is over. A ride left in the middle keeps only what was read and learnt. */
export function savedAfter(ride: RideState): Saved {
	const { setup, over, page, memory } = ride;
	const before = setup.saved ?? newSaved();
	const runs = before.runs + (over ? 1 : 0);
	const finished = before.finished + (over === "won" ? 1 : 0);
	const isDaily = setup.mode === "daily";
	const unlocks = new Set([
		...before.unlocks,
		...ride.feats.filter((feat) => feat !== "won"),
	]);
	if (runs >= 3) {
		unlocks.add("today");
	}
	if (finished >= 2) {
		unlocks.add("retell");
	}
	// Today's page is in the book once: nothing replaces the first one finished.
	const isKept =
		page &&
		!(
			isDaily && before.book.some(({ date, won }) => date === page.date && won)
		);
	return {
		runs,
		finished,
		// Today's page is ridden as somebody else, so what that rider read and learnt is not mine.
		memory: isDaily
			? before.memory
			: { tick: memory.tick, seen: { ...memory.seen } },
		known: isDaily ? before.known : [...ride.known],
		places: ride.places.filter((place) => place !== "field"),
		unlocks: [...unlocks],
		book: isKept ? [...before.book, page] : before.book,
	};
}

/** The ride that the last gap asks for. */
export function nextSetup(ride: RideState, said: string): Setup {
	const { setup, lettersPerSecond, plan } = ride;
	const base: Setup = {
		seed: hash(`${setup.seed} ${said}`),
		wpm: Math.round(lettersPerSecond * 12),
		...(setup.quiet ? { quiet: true } : {}),
		saved: savedAfter(ride),
	};
	const name = said.split(" ").pop() as string;
	if (said.startsWith("keep")) {
		const keep = plan.friends.find((friend) => friend.noun === name);
		return keep ? { ...base, keep } : base;
	}
	return said.startsWith("go") ? { ...base, first: name as PlaceId } : base;
}

/** What a friend gets: whoever still stands, and the words I said last. */
export const friendPageOf = ({ plan, wordsSaid }: RideState): FriendPage => ({
	things: plan.friends.slice(-2).map((friend) => ({ ...friend })),
	words: wordsSaid.slice(-5),
});
