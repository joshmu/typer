/** The end comes on: it runs, stands still, or chews whatever I left in its way. */
import { chew, haste } from "./holding";
import { type Outcome, react, swallowFirst } from "./outcome";
import { SWALLOWED } from "./tuning";
import { devours, type Thing, wear } from "./world";
import type { World } from "./world-state";

export interface Chase {
	/** How long it moves: the time the rider would take over this many letters. */
	letters: number;
	/** How much faster than the rider it is. */
	heat: number;
	/** Whatever stands in its way keeps it, and is not eaten. */
	rest?: boolean;
}

/** Smaller than any real distance: what floating point leaves over. */
export const NOTHING = 1e-9;
/** Marks a thing as begun, so that its `held` event is sent once. */
const FIRST_NIBBLE = 1e-6;
/** The end stops here while the gap is still about its food. */
const HALF_EATEN = 0.5;
/** Nothing is swallowed faster than this many letters. */
const SHORTEST_MEAL = 0.5;

export function chase(world: World, outcome: Outcome, move: Chase) {
	let left = move.letters;
	while (left > NOTHING) {
		if (world.endStandsStill > 0) {
			const waited = Math.min(world.endStandsStill, left);
			world.endStandsStill -= waited;
			left -= waited;
			continue;
		}
		const food = world.passed > 0 ? world.things[0] : null;
		if (!food || food.at - world.endAt > 0) {
			const run = runTowards(world, food, left, haste(world.end) * move.heat);
			left -= run.spent;
			if (world.endAt >= world.riderAt) {
				world.endAt = world.riderAt;
				return;
			}
			if (!food || !run.arrived) {
				continue;
			}
		}
		if (move.rest) {
			return;
		}
		const meal = Math.max(SHORTEST_MEAL, chew(food, world.end, world.untaught));
		if (world.eaten === 0) {
			outcome.events.push({
				kind: "held",
				thing: food.noun,
				letters: Math.round(meal),
			});
			world.eaten = FIRST_NIBBLE;
		}
		if (!world.untaught.includes("eaten") && devours(food, world.end)) {
			endIsEaten(world, outcome, food);
			continue;
		}
		const isInQuestion = food.noun === world.inQuestion;
		const stopAt = isInQuestion ? HALF_EATEN : 1;
		const chewed = Math.min(left, Math.max(0, stopAt - world.eaten) * meal);
		world.eaten += chewed / meal;
		left -= chewed;
		if (world.eaten >= 1 - NOTHING) {
			swallowFirst(world, outcome);
			react(world, outcome);
		} else if (isInQuestion && world.eaten >= HALF_EATEN) {
			return;
		}
	}
}

/** Runs as far as its food, or as far as the time allows. `spent` is in the rider's letters. */
function runTowards(
	world: World,
	food: Thing | null,
	left: number,
	speed: number,
): { spent: number; arrived: boolean } {
	const needed = food
		? (food.at - world.endAt) / speed
		: Number.POSITIVE_INFINITY;
	const spent = Math.min(needed, left);
	const arrived = spent === needed;
	world.endAt = arrived && food ? food.at : world.endAt + spent * speed;
	return { spent, arrived };
}

/** A hungry thing bigger than the end eats it. It comes back plain, and a long way behind. */
function endIsEaten(world: World, outcome: Outcome, eater: Thing) {
	world.endStandsStill += SWALLOWED;
	wear(world.end, null);
	world.endWordOutlasts = 0;
	world.things.shift();
	world.passed--;
	world.eaten = 0;
	outcome.events.push({
		kind: "chain",
		what: "eat",
		a: eater.noun,
		b: "end",
		depth: 1,
	});
	react(world, outcome);
}
