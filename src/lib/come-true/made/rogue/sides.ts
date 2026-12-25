// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Ways off the road. Each is one lane, or a chain of them, that leads somewhere
 * the road does not: rewarding, dangerous or useless, and it says which before
 * I am on it. They lie where nothing else does. Leave one out and it is gone;
 * hands that never look are never led astray. The core has four of its own at a
 * fork (through a creature, a short cut for the tiny, the shadow of the end,
 * three small lights). These five are the ones that hang on a build.
 */
import type { Build } from "./build";
import type { Family } from "./types";

export type SideId = "red" | "cold" | "cut" | "loop" | "dark";
export interface Side {
	/**
	 * What is typed at each step, in order: the whole clause. The first letter is
	 * never f or w, which are for things to keep.
	 */
	steps: string[];
	/** Seen from afar as. */
	sees: string;
	/** The promise in it. */
	is: "rewarding" | "dangerous" | "useless" | "a short cut" | "a way back";
	/** There only if. */
	when(
		b: Build,
		at: { place: string; left: string[]; lean: Family; much: number },
	): boolean;
	/** Letters each step costs. */
	costs: number;
	/** How likely, against the others that are there. */
	often: number;
	what: string;
}
/** A short cut that only my own kind of build can use. */
export const CUTS: Record<Family, string> = {
	long: "into a gate that has to be read",
	beat: "over a bridge that keeps time",
	weather: "into a wall of steam",
	herd: "along a path for the pack",
	lanes: "over a gap between two roofs",
	brink: "under the arm it is reaching with",
};
export const SIDES: Record<SideId, Side> = {
	red: {
		steps: [
			"after a red thread",
			"down a red stair",
			"into a room full of teeth",
		],
		sees: "a red light under the road",
		is: "dangerous",
		costs: 7,
		often: 3,
		when: () => true,
		what: "every step brings the end seven letters closer; at the bottom lies something that changes everything",
	},
	cold: {
		steps: ["after a cold thread", "down a cold stair"],
		sees: "a stair with no light on it",
		is: "useless",
		costs: 0,
		often: 1,
		when: () => true,
		what: "a dead end. One comma, and what I did not pick up meanwhile",
	},
	cut: {
		steps: ["CUT"],
		sees: "a gap that only I would fit",
		is: "a short cut",
		costs: 0,
		often: 3,
		when: (_, a) => a.much >= 4,
		what: "with four finds of a family: a corner cut, and the end left standing for eighteen letters",
	},
	loop: {
		steps: ["back for LEFT"],
		sees: "the thing I left behind",
		is: "a way back",
		costs: 9,
		often: 2,
		when: (_, a) => a.left.length > 0,
		what: "the road loops back to something I left lying. The end is nine letters closer when I am out of it",
	},
	dark: {
		steps: ["into a door in the dark"],
		sees: "a door where no light falls",
		is: "rewarding",
		costs: 0,
		often: 6,
		when: (b, a) => !b.lit && (a.place === "nursery" || b.bend.dark < 1),
		what: "only in the nursery, or with a black lamp, while nothing burns: my hat, or six commas",
	},
};
export const SIDE_LIST = Object.keys(SIDES) as SideId[];
