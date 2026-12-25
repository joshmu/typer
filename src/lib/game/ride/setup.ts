/** What a ride starts from, and what is kept between rides. These are stored in players' browsers and sent in links, so their shape is fixed. */
import type { PlaceId } from "./content";
import { type Memory, newMemory } from "./memory";
import { hash } from "./random";
import type { Thing } from "./world";

export type Mode = "daily" | "short" | "blank" | "friend";

/** One sentence in the book. A caught one is kept too, broken off where it broke. */
export interface Page {
	title: string;
	/** One paragraph for each place. */
	text: string[];
	won: boolean;
	why: string;
	seed: number;
	seconds: number;
	date?: string;
}

/** Kept between rides. */
export interface Saved {
	runs: number;
	finished: number;
	memory: Memory;
	/** Ids of lessons ridden. */
	known: string[];
	places: string[];
	unlocks: string[];
	book: Page[];
}

export const newSaved = (): Saved => ({
	runs: 0,
	finished: 0,
	memory: newMemory(),
	known: [],
	places: [],
	unlocks: [],
	book: [],
});

/** What a friend sends: who waits, and which words the end will use. */
export interface FriendPage {
	things: Thing[];
	words: string[];
}

export interface Setup {
	seed: number;
	saved?: Saved;
	/** Typing speed. Left out, page one listens for it. */
	wpm?: number;
	mode?: Mode;
	/** No end behind. */
	quiet?: boolean;
	/** Ride as something: kettle, ghost, whale, snowman. */
	as?: string;
	/** Every place has the law of the mirror. */
	liar?: boolean;
	/** Other words for the same seed. */
	voice?: number;
	page?: FriendPage;
	date?: string;
	/** From the last gap of the ride before: a thing to meet again, or the place to begin with. */
	keep?: Thing;
	first?: PlaceId;
}

/** The same page for everyone on this day, whoever they are and whatever they have read. */
export const today = (date: string, wpm?: number): Setup => ({
	seed: hash(`come true ${date}`),
	mode: "daily",
	date,
	...(wpm ? { wpm } : {}),
});
