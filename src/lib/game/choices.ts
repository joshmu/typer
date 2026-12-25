import { hash } from "./ride/random";
import { type Page, type Saved, type Setup, today } from "./ride/ride";

export interface Offer {
	saved?: Saved;
	/** Nobody behind you. */
	quiet: boolean;
	/** A number nobody has picked: one from `newSeed`, or a fixed one in tests. */
	seed: number;
}

/** An ordinary ride. */
export function freshRide({ saved, quiet, seed }: Offer): Setup {
	return {
		seed,
		...(saved ? { saved } : {}),
		...(quiet ? { quiet: true } : {}),
	};
}

/** The same story for everybody on this day, wherever they are. */
export function todaysRide(offer: Offer, now = new Date()): Setup {
	const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
		.map((part) => String(part).padStart(2, "0"))
		.join("-");
	return { ...freshRide(offer), ...today(date) };
}

/**
 * A page from the book, ridden again. With the setup it had, the story starts
 * and turns exactly as it did; without, the same number starts one like it.
 */
export function pageAgain(offer: Offer, page: Page, had?: Setup): Setup {
	if (!had) return { ...freshRide(offer), seed: page.seed };
	return offer.quiet ? { ...had, quiet: true } : had;
}

const RIDE_AS = new Set(["kettle", "ghost", "whale", "snowman"]);

/**
 * The ride behind an opened spine (`UNLOCKS` in ride/scenes.ts), or null for
 * "friend", which is a page to send and not a ride to begin.
 */
export function rideFor(unlock: string, offer: Offer): Setup | null {
	const ride = freshRide(offer);
	if (RIDE_AS.has(unlock)) return { ...ride, as: unlock };
	const last = offer.saved?.book.at(-1);
	switch (unlock) {
		case "today":
			return todaysRide(offer);
		case "retell":
			return last
				? { ...ride, seed: last.seed, voice: hash(`voice ${offer.seed}`) }
				: ride;
		case "blank":
			return { ...ride, mode: "blank" };
		case "short":
			return { ...ride, mode: "short" };
		case "liar":
			return { ...ride, liar: true };
		default:
			return null;
	}
}

export function newSeed(): number {
	return crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
}
