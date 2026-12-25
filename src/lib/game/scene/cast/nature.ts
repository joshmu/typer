import type { State } from "../../contract";
import type { Actor } from "./actor";
import type { Poser } from "./pose";
import type { Mood, Weights } from "./weights";

/** The ways a road can go past, over or into a body. */
export type How = "over" | "through" | "under" | "along";

/** A way through a body, for the road and the rider on it. Lengths are in the file's own units. */
export interface Door {
	/** From the rider's side to the far side. */
	path: [number, number, number][];
	wide: number;
	high: number;
	/** At a size below this nobody fits, unless it is paper and tears. Ice is never open. */
	least: number;
}

/** What the code knows about one thing that its file does not say. */
export interface Nature {
	/** What it is before any word has been said. */
	natural: State;
	/** The road has to cross it: there is no way round. */
	crosses?: boolean;
	/** Its own bones show how dry it is, so its skin need not. */
	parches?: boolean;
	/** How much each mood shows when several are true at once. */
	says?: Partial<Record<Mood, number>>;
	/**
	 * Turns that no clip can hold, because they depend on a state. Called after the clips and before the bones are set. The road calls it
	 * too, on another pose and at time 0, to ask what the body would look like.
	 */
	extra?(pose: Poser, weights: Weights, time: number, actor: Actor): void;
	/** The most a joint may turn, in radians, when a mood and an act pull the same way. */
	limits?: Record<string, number>;
	/** Half the width, in the file's own units, of the strip that a road over it has to clear, for things that swing in from the side. */
	sweep?: number;
	door?: Door;
	/** Joints such as chins and tails that are lifted, with all that hangs on them, by as much as they would otherwise go into the ground. */
	clear?: string[];
	/** Which way it shouts, in radians above straight ahead. */
	voice?: number;
}

/** Something that moves a body besides its moods: going along a road, or coming after somebody. One at a time, set as `actor.layer`. */
export interface Layer {
	/** How much of a mood is left while this is going on, 0 to 1. */
	keep(mood: Mood, share: number): number;
	/** Its own clips, averaged in with what is left of the moods. */
	add(pose: Poser): void;
	/** The last word on where a hand or a foot is, when the bones are set. */
	after?(pose: Poser): void;
}
