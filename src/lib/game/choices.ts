import type { Options } from "@/lib/game-options";
import { daily, type Kept, nextKinds } from "./made/rogue/legacy";
import type { HeroId } from "./made/rules/paths";
import { type Page, type Saved, today } from "./made/rules/ride";
import { hash } from "./made/rules/rnd";
import { type Finds, newFinds } from "./progress";
import type { Opened, RideSetup } from "./scene/ride-brain";

export interface Offer {
	saved?: Saved;
	finds?: Finds;
	/** Whoever goes, if that is known already. */
	hero?: HeroId;
	/** What the settings say about playing. */
	play?: Options["play"];
	/** Nobody behind you. */
	quiet: boolean;
	/** A number nobody has picked: one from `newSeed`, or a fixed one in tests. */
	seed: number;
}

const openedBy = ({ kept, tier }: Finds): Opened => ({
	tier: Math.min(tier, kept.tier),
	open: kept.open,
	kinds: nextKinds(kept),
});

/** What of the settings is a part of the ride itself. Left out where it is as
 * usual, so that a ride kept from before goes the same. */
const wishes = (play?: Options["play"]): Partial<RideSetup> => ({
	...(play && play.pressure !== "even" ? { pressure: play.pressure } : {}),
	...(play?.lanes === "fewer" ? { lanes: play.lanes } : {}),
});

/** An ordinary ride. */
export function freshRide({
	saved,
	finds = newFinds(),
	hero,
	play,
	quiet,
	seed,
}: Offer): RideSetup {
	return {
		seed,
		opened: openedBy(finds),
		...(saved ? { saved } : {}),
		...(hero ? { hero } : {}),
		...(quiet ? { quiet: true } : {}),
		...wishes(play),
	};
}

/** The ride that was chosen on a last page, with what is known and wished for
 * by now. */
export function chosenRide(offer: Offer, next: RideSetup): RideSetup {
	const { pressure: _, lanes: __, ...chosen } = next;
	const { saved } = offer;
	return { ...freshRide(offer), ...chosen, ...(saved ? { saved } : {}) };
}

/** The runs after which every kind of stop can be on the map. */
const ALL_KINDS: Pick<Kept, "runs"> = { runs: 99 };

/** The same story, rider and finds for everybody on this day, wherever they
 * are. */
export function todaysRide(offer: Offer, now = new Date()): RideSetup {
	const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
		.map((part) => String(part).padStart(2, "0"))
		.join("-");
	const { seed, hero, tier, open } = daily(date);
	return {
		...freshRide({ ...offer, play: undefined }),
		...today(date),
		seed,
		hero,
		opened: { tier, open, kinds: nextKinds(ALL_KINDS as Kept) },
	};
}

/**
 * A page from the book, ridden again. With the setup it had, the story starts
 * and turns exactly as it did; without, the same number starts one like it.
 */
export function pageAgain(
	offer: Offer,
	page: Page,
	had?: RideSetup,
): RideSetup {
	if (!had) return { ...freshRide(offer), seed: page.seed };
	return offer.quiet ? { ...had, quiet: true } : had;
}

const RIDE_AS = new Set(["lantern", "ghost", "whale", "yeti"]);

/**
 * The ride behind an opened spine (`UNLOCKS` in made/rules/scenes.ts), or null
 * for "friend", which is a page to send and not a ride to begin.
 */
export function rideFor(unlock: string, offer: Offer): RideSetup | null {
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
