// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Who I am, as the start of a build: one thing already in my hands, and two
 * families I find more of. The trait itself (what a letter or a mistake is
 * worth to me) is the core's: `HEROES` in paths.ts.
 */
import type { HeroId } from "../rules/paths";
import type { Family } from "./types";
export interface Start {
	find: string;
	leans: [Family, Family];
	/** Why this one, in the character's voice. */
	line: string;
}
export const STARTS: Record<HeroId, Start> = {
	juno: {
		find: "faith",
		leans: ["brink", "long"],
		line: "it has nearly had me before",
	},
	machine: {
		find: "iceblade",
		leans: ["weather", "beat"],
		line: "i was built to carry, not to stop",
	},
	wizard: {
		find: "ember",
		leans: ["long", "weather"],
		line: "i forget how to walk, not how to talk",
	},
	fox: {
		find: "heel",
		leans: ["lanes", "brink"],
		line: "i was never going to use only the one road",
	},
	ione: {
		find: "seal",
		leans: ["long", "herd"],
		line: "i have read to the end, and i know how it is spelt",
	},
	armour: {
		find: "shield",
		leans: ["herd", "beat"],
		line: "there is room in here for company",
	},
	crow: {
		find: "boots",
		leans: ["lanes", "long"],
		line: "landing is the part i am bad at",
	},
	puppet: {
		find: "watch",
		leans: ["beat", "lanes"],
		line: "somebody up there keeps time",
	},
	ink: {
		find: "boiler",
		leans: ["weather", "brink"],
		line: "i take the shape of whatever i touched last",
	},
	deep: {
		find: "flare",
		leans: ["brink", "herd"],
		line: "i have a light, and things come to it",
	},
};
export const HERO_LIST = Object.keys(STARTS) as HeroId[];
