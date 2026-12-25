/** Where everything is and what it is like, as plain JSON. Distances are letters. Only `moves.ts` and `chase.ts` change it. */
import { PLACES, type PlaceId, type Say, WORD_LIST, WORDS } from "./content";
import type { UpId } from "./upgrades";
import { newEnd, newMe, type Thing } from "./world";

export interface World {
	/** Whose law holds. */
	place: PlaceId;
	/** Letters ridden, and where the end is. The lead is the difference. */
	riderAt: number;
	endAt: number;
	/** The longest lead that can be kept. */
	maxLead: number;
	/** In road order. The first `passed` of them are behind the rider. */
	things: Thing[];
	passed: number;
	end: Thing;
	me: Thing;
	/** Written about, and not here yet. */
	mail: Thing | null;
	/** Letters the end will still stand still. */
	endStandsStill: number;
	/** How much of the first thing is eaten, 0 to 1. */
	eaten: number;
	/** How many more touches the word on it will outlast. */
	endWordOutlasts: number;
	myWordOutlasts: number;
	/** The thing the open gap is about. The end eats only half of it until the word is said, so the word still matters. */
	inQuestion: string;
	upgrades: UpId[];
	/** For the upgrade that offers it again. */
	lastWord: string;
	/** The thing was called quite itself, so the next word is twice as true and stays. */
	nextWordIsStrong: boolean;
	slipsSinceGap: number;
	/** Right letters in a row. */
	streak: number;
	soldWords: string[];
	boughtWord: string;
	/** Rules the player has not been shown. They are not true yet. */
	untaught: string[];
}

export const newWorld = (
	untaught: string[],
	lead: number,
	maxLead: number,
	as?: string,
): World => ({
	place: "field",
	riderAt: 0,
	endAt: -lead,
	maxLead,
	things: [],
	passed: 0,
	end: newEnd(),
	me: newMe(as),
	mail: null,
	endStandsStill: 0,
	eaten: 0,
	endWordOutlasts: 0,
	myWordOutlasts: 0,
	inQuestion: "",
	upgrades: [],
	lastWord: "",
	nextWordIsStrong: false,
	slipsSinceGap: 0,
	streak: 0,
	soldWords: [],
	boughtWord: "",
	untaught,
});

/** To try something out on. Copied by hand because it runs several times a gap, for every word on offer. */
export const cloneWorld = (world: World): World => ({
	...world,
	things: world.things.map((it) => ({ ...it })),
	end: { ...world.end },
	me: { ...world.me },
	mail: world.mail && { ...world.mail },
	upgrades: [...world.upgrades],
	soldWords: [...world.soldWords],
	untaught: [...world.untaught],
});

export const leadOf = (world: World): number => world.riderAt - world.endAt;

export const thingsAhead = (world: World): Thing[] =>
	world.things.slice(world.passed);

export const thingsBehind = (world: World): Thing[] =>
	world.things.slice(0, world.passed);

export function findThing(world: World, name: string): Thing | null {
	if (name === "end") {
		return world.end;
	}
	if (name === "me") {
		return world.me;
	}
	return (
		world.things.find((it) => it.noun === name) ??
		(world.mail?.noun === name ? world.mail : null)
	);
}

/** Already true of it, so saying it is no news. Dry is only news about something wet. */
export function isStale(of: Thing, word: string): boolean {
	const [axis, dir] = WORDS[word];
	if (word === "dry" && of.water <= 0) {
		return true;
	}
	if (axis === "size") {
		const biggest = of.who === "end" ? 3 : 2;
		return dir > 0 ? of.size >= biggest : of.size <= -1;
	}
	return Math.sign(of[axis]) === dir;
}

export function staleWords(world: World, name: string): string[] {
	const found = findThing(world, name);
	return found ? WORD_LIST.filter((word) => isStale(found, word)) : [];
}

/** What a word comes true as here. In the mirror it is its opposite. */
export const landsAs = (world: World, say: Say): Say =>
	PLACES[world.place].flip ? opposite(say) : say;

export const opposite = ([axis, dir]: Say): Say => [axis, -dir as 1 | -1];
