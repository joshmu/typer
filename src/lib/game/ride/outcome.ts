/** What came of a move, and the changes to the world that several moves share. */
import type { Happening } from "../contract";
import type { Say } from "./content";
import { stuns, watches } from "./holding";
import {
	force,
	type Reaction,
	settle,
	type Thing,
	trait,
	type Wearing,
	wear,
} from "./world";
import type { World } from "./world-state";

export class Outcome {
	/** For pictures and sound, in order. */
	readonly events: Happening[] = [];
	readonly reactions: Reaction[] = [];
	/** Lead won or lost. */
	letters = 0;

	addChain(reactions: Reaction[], depthBefore = 0) {
		for (const reaction of reactions) {
			const { id, a, b, depth } = reaction;
			this.reactions.push(reaction);
			this.events.push({
				kind: "chain",
				what: id,
				a: a.noun,
				...(b ? { b: b.noun } : {}),
				depth: depth + depthBefore,
			});
		}
	}
}

/** Lets everything on the road react, and takes away what did not survive. */
export function react(world: World, outcome: Outcome) {
	const reactions = settle(world.things, world.untaught);
	world.endStandsStill += watches(reactions);
	outcome.addChain(reactions);
	const first = world.things[0];
	world.passed -= world.things
		.slice(0, world.passed)
		.filter((it) => it.gone).length;
	world.things = world.things.filter((it) => !it.gone);
	if (world.things[0] !== first) {
		world.eaten = 0;
	}
}

/** Wins lead, or loses it when `letters` is negative. */
export function gainLead(world: World, outcome: Outcome, letters: number) {
	outcome.letters += letters;
	world.endAt = Math.max(world.endAt - letters, world.riderAt - world.maxLead);
}

/** Leaves a word on the rider or the end. A word said for good outlasts one that only rubs off. */
export function rubOff(
	world: World,
	wearer: Thing,
	word: Say | null,
	stays: boolean,
	how: Wearing = {},
): Reaction[] {
	const outlasts = wearer.who === "me" ? "myWordOutlasts" : "endWordOutlasts";
	if (world[outlasts] > 0 && !how.outright) {
		world[outlasts]--;
		const before = { ...wearer };
		const reactions = word ? wear(wearer, word, world.untaught, how) : [];
		if (!reactions.length) {
			Object.assign(wearer, before);
		}
		return reactions;
	}
	if (how.outright || word) {
		world[outlasts] = stays ? 1 : 0;
	}
	return wear(wearer, word, world.untaught, how);
}

/** The end swallows the first thing on the road, and takes after it. */
export function swallowFirst(world: World, outcome: Outcome): Thing {
	const food = world.things[0];
	const reactions = world.untaught.includes("after")
		? []
		: rubOff(world, world.end, trait(food), !!food.stays, {
				times: force(food),
			});
	world.endStandsStill += stuns(reactions);
	world.things.shift();
	world.passed--;
	world.eaten = 0;
	outcome.events.push({
		kind: "chain",
		what: "takes after",
		a: "end",
		b: food.noun,
		depth: 1,
	});
	outcome.addChain(reactions, 1);
	return food;
}
