import { CASTS, type PlaceId } from "../ride/content";
import type { Event, Ride } from "../ride/ride";

export interface Company {
	/** Bodies to fetch now, in the order they are likely to be met. */
	fetch: string[];
	/** Everybody else may go. Null while nobody should. */
	stay: string[] | null;
}

/** They may turn up in any place. */
const ANYWHERE = ["hill", "editor", "bridge"];

/**
 * Who to fetch and whom to let go after an event: the folk of the places on
 * offer before one is chosen, then of the one that was. Null for no change.
 */
export function companyAfter(event: Event, ride: Ride): Company | null {
	if (event.kind === "laid") {
		const gap = ride.lines()[event.line]?.gap;
		const offered = gap?.options.map((option) => option.text) ?? [];
		if (gap?.kind === "place") {
			return { stay: null, fetch: offered.flatMap(folkOf) };
		}
		return gap?.kind === "cast" ? { stay: null, fetch: offered } : null;
	}
	if (event.kind !== "place") return null;
	const { behind, ahead, friends, mail, coming } = ride.view();
	const standing = [...behind, ...ahead, ...friends, ...(mail ? [mail] : [])];
	const stay = new Set([
		...folkOf(event.id),
		...standing.map((one) => one.noun),
		...coming,
		...ANYWHERE,
	]);
	return { stay: [...stay], fetch: [...stay] };
}

const folkOf = (place: string): string[] => CASTS[place as PlaceId] ?? [];
