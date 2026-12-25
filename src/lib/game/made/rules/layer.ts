// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What something built on top of the core may do: hear everything, put things
 * on lanes, change a few numbers, give orders, and say what waits at a stop. A
 * layer must be as deterministic as the core: no clock, no dice but the seed it
 * is handed. Its state goes into `save()` with the ride's.
 */
import type { Path } from "./paths";
import type { Event } from "./ride";
import type { Seed } from "./rnd";
import type { Beat, Block } from "./scenes";

/** Something lying on a lane, in the last cell. Riding over it takes it. */
export interface Goods {
	id: string;
	/**
	 * What is typed. With `whole` it is the clause as it stands; otherwise a
	 * preposition is put before it.
	 */
	text: string;
	whole?: true;
	/** Carried to the cell, for the picture. The core never charges it. */
	price?: number;
}
/**
 * Read before every line and at every key. Everything left out is as it was.
 */
export interface Tune {
	/** Times the end's speed. */
	pace?: number;
	/** The longest lead that can be kept. */
	cap?: number;
	/** Letters a mistake costs on top of the usual one. */
	slip?: number;
	/** What changing lane costs: 0 is free, 1 is usual. */
	hop?: number;
	/** Three lanes wherever there are lanes. */
	third?: boolean;
	/** Lanes on every line that can have them. */
	lanes?: boolean;
	/** What lies beside me I take too. */
	both?: boolean;
	/** Letters lost for each cell without a change of lane. */
	still?: number;
	/** After this many letters a word writes the rest of itself. */
	tail?: number;
	/** Words up to this long write themselves. */
	small?: number;
	/** Words always among those offered. */
	always?: string[];
	/** What the next lanes should have on them somewhere, if they can. */
	wants?: ("fire" | "frost" | "kind")[];
	/** Seconds more that the end listens at a choice. */
	listens?: number;
	/**
	 * The end's speed when it is at my heel and when it is as far off as it can
	 * be, times this: 0.84 and 1.16 if left out. The further apart, the longer
	 * everybody's race stays close.
	 */
	leash?: [near: number, far: number];
	/**
	 * The most letters that holding can add up to: more than that at once is
	 * lost. Left out: any number.
	 */
	stand?: number;
	/** Times what brushing past somebody costs, and what it brings. */
	hurts?: number;
	helps?: number;
}
/** Things a layer may have done, at once. */
export type Order =
	| { do: "hold"; n: number } // the end stands still for n letters
	| { do: "push"; n: number } // n letters of lead; may be negative
	| { do: "write"; n: number } // the next n words write themselves
	| { do: "safe"; n: number } // the next n cells cannot cost anything
	| { do: "spare"; n: number } // the next n mistakes cost nothing
	| { do: "sky"; what: "fire" | "frost" } // whoever is next burns, or freezes
	| { do: "learn"; id: string } // one of the core's own sixteen ways to speak
	| { do: "hat" }; // I have it back
/** What the core knows when it asks. */
export interface Now {
	/** How many things may lie beside me on one line. Left out: two. */
	room?: 1;
	run: number;
	seed: number;
	line: number;
	chapter: number;
	place: string;
	scene: string;
	lead: number;
	cap: number;
	hat: boolean;
	/** Ways to speak I have already. */
	ups: string[];
	/** Letters ridden. */
	letters: number;
	/** Seconds on the ride's own clock. The core always gives it. */
	time?: number;
	/**
	 * Whether there is room for this idea now (`IDEAS` in teach.ts): it is known,
	 * or it may be the next new one.
	 */
	may?(idea: string): boolean;
	/** It is on the road from now on. */
	meet?(idea: string): void;
}
export interface Layer {
	tune?(now: Now): Tune;
	/**
	 * What to put beside the road on this line: up to two things, each at the end
	 * of a lane of its own. Leave it out and the core lays its own sixteen ways
	 * to speak; `[]` is nothing.
	 */
	goods?(now: Now, dice: Seed): Goods[];
	/** Every event, in the order it happens, at the moment it happens. */
	hear?(e: Event, now: Now): Order[] | void;
	/**
	 * What kind of stop each path leads to. Goes into `Path.stop`, for the
	 * picture to show at the fork.
	 */
	stops?(paths: Path[], now: Now, dice: Seed): (string | null)[];
	/**
	 * What happens on a path, instead of what the core would have there. `null`
	 * leaves it to the core. A beat of `gap: "layer"` offers `gives`, and `chose`
	 * hears which.
	 */
	beats?(path: Path | null, now: Now, dice: Seed): Beat[] | null;
	chose?(text: string, beat: string, now: Now): Order[] | void;
	/** The shape of the run. */
	blocks?(now: {
		run: number;
		seed: number;
		wpm: number;
		/** Never more than one lane beside mine. */
		fewer?: true;
	}): Block[] | null;
	/**
	 * Whether there is a road between two stops of the map (`level:lane` in a
	 * column, as in `Path.to`). Left out, every corner has one. There is always
	 * at least one way on.
	 */
	may?(from: string, to: string): boolean;
	save?(): string;
	load?(text: string): void;
}
