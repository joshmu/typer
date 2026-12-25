/** Everything that can happen to the world, and the one function that does it. It knows nothing of time or of what the sentences say:
 * the ride decides when each move happens. */
import { chase } from "./chase";
import { NOUNS, PLACES, type PlaceId, WORDS } from "./content";
import { meet } from "./meeting";
import { gainLead, Outcome, react, swallowFirst } from "./outcome";
import { sayHits } from "./saying";
import type { Hit, UpId } from "./upgrades";
import { type Thing, tell, thing, trait } from "./world";
import type { World } from "./world-state";

export type Move =
	| { do: "place"; id: PlaceId }
	| {
			do: "arrive";
			noun: string;
			/** As it was left, instead of new. */
			as?: Thing;
			/** In front of this one. */
			before?: string;
			/** A long way behind the last thing, so they do not touch. */
			apart?: true;
	  }
	| { do: "key"; good: boolean }
	| {
			do: "say";
			hits: Hit[];
			/** Letters the end stands still to read it. */
			holds?: number;
	  }
	| { do: "meet"; noun: string }
	/** It goes behind me without being met. */
	| { do: "pass"; noun: string }
	| { do: "up"; id: UpId }
	| { do: "write"; noun: string }
	| { do: "sell" | "buy"; word: string }
	/** Everything on the road is left behind for good. */
	| { do: "clear" }
	/** At least this far ahead again. */
	| { do: "rest"; lead: number }
	/** The road bends back, and the last thing passed is ahead again. */
	| { do: "back"; noun: string }
	/** The end finishes everything behind me. */
	| { do: "feed" }
	/** The end moves for as long as the rider would take over `letters`. */
	| {
			do: "chase";
			letters: number;
			/** How much faster than the rider it is. */
			heat: number;
			/** I am turning off: whatever stands in its way keeps it, and is not eaten. */
			rest?: boolean;
	  };

/** The only way anything changes. Mutates the world and says what happened, in order. */
export function applyMove(world: World, move: Move): Outcome {
	const outcome = new Outcome();
	switch (move.do) {
		case "place":
			world.place = move.id;
			world.boughtWord = "";
			outcome.events.push({ kind: "place", id: move.id });
			break;
		case "clear":
			world.things = [];
			world.passed = 0;
			world.eaten = 0;
			world.inQuestion = "";
			break;
		case "rest":
			world.endAt = Math.min(world.endAt, world.riderAt - move.lead);
			break;
		case "back":
			goBack(world, move.noun);
			break;
		case "feed":
			feed(world, outcome);
			break;
		case "up":
			if (!world.upgrades.includes(move.id)) {
				world.upgrades.push(move.id);
			}
			break;
		case "write":
			world.mail = thing(move.noun);
			break;
		case "sell":
			sell(world, outcome, move.word);
			break;
		case "buy":
			world.boughtWord = move.word;
			break;
		case "arrive":
			arrive(world, outcome, move);
			break;
		case "key":
			typeKey(world, move.good);
			break;
		case "say":
			sayHits(world, outcome, move.hits, move.holds);
			break;
		case "pass":
			passNext(world, move.noun);
			break;
		case "meet":
			meetNext(world, outcome, move.noun);
			break;
		case "chase":
			chase(world, outcome, move);
			break;
	}
	return outcome;
}

function typeKey(world: World, good: boolean) {
	if (good) {
		world.riderAt++;
		world.streak++;
		world.endAt = Math.max(world.endAt, world.riderAt - world.maxLead);
	} else {
		world.slipsSinceGap++;
		world.streak = 0;
		world.endAt++;
	}
}

function goBack(world: World, noun: string) {
	if (world.passed > 0 && world.things[world.passed - 1].noun === noun) {
		world.passed--;
		world.eaten = world.passed ? world.eaten : 0;
	}
}

/** The end never comes closer than this while it finishes what is behind me. */
const FEEDING_DISTANCE = 12;

function feed(world: World, outcome: Outcome) {
	while (world.passed > 0) {
		const eaten = swallowFirst(world, outcome);
		world.endAt = Math.max(
			world.endAt,
			Math.min(eaten.at, world.riderAt - FEEDING_DISTANCE),
		);
	}
}

/** Nothing is that word any more: everything that was goes back to what it was without it. */
function sell(world: World, outcome: Outcome, word: string) {
	const [axis, dir] = WORDS[word];
	world.soldWords.push(word);
	if (world.lastWord === word) {
		world.lastWord = "";
	}
	for (const it of [world.end, world.me, ...world.things]) {
		if (Math.sign(it[axis]) === dir && (it.who === "thing" || trait(it))) {
			it[axis] = it.base?.[axis] ?? withoutWord(it, axis);
		}
	}
	react(world, outcome);
}

function withoutWord(it: Thing, axis: string): number {
	if (it.who === "end" && axis === "heart") {
		return -1;
	}
	return it.who === "end" && axis === "size" ? 2 : 0;
}

function arrive(
	world: World,
	outcome: Outcome,
	move: Extract<Move, { do: "arrive" }>,
) {
	if (world.things.some((it) => it.noun === move.noun)) {
		return;
	}
	const comer = move.as ? { ...move.as, at: 0, gone: "" } : thing(move.noun);
	const law = PLACES[world.place].arrive;
	if (law && !move.as && !NOUNS[move.noun].fixed) {
		tell(comer, law);
	}
	if (move.apart) {
		comer.apart = true;
	}
	if (world.mail?.noun === move.noun) {
		world.mail = null;
	}
	const index = move.before
		? world.things.findIndex((it) => it.noun === move.before)
		: -1;
	if (index >= world.passed) {
		world.things.splice(index, 0, comer);
	} else {
		world.things.push(comer);
	}
	react(world, outcome);
}

// ------------------------------------------------------------------ getting to things

/** Moves it from ahead to just behind me. Returns null if it is not ahead. */
function passNext(world: World, noun: string): Thing | null {
	const index = world.things.findIndex((it) => it.noun === noun);
	if (index < world.passed) {
		return null;
	}
	const [it] = world.things.splice(index, 1);
	world.things.splice(world.passed, 0, it);
	it.at = world.riderAt;
	world.passed++;
	return it;
}

function meetNext(world: World, outcome: Outcome, noun: string) {
	const it = passNext(world, noun);
	if (!it) {
		return;
	}
	if (NOUNS[it.noun].leaves) {
		world.passed--;
		world.things.splice(world.passed, 1);
	}
	const before = { ...world.me };
	const meeting = meet(it, world.me, world.untaught);
	if (world.myWordOutlasts > 0 && !meeting.reactions.length) {
		world.myWordOutlasts--;
		world.me = before;
	} else {
		world.myWordOutlasts = it.stays ? 1 : 0;
	}
	gainLead(world, outcome, meeting.letters);
	outcome.events.push({
		kind: "met",
		how: meeting.how,
		thing: it.noun,
		letters: meeting.letters,
	});
	outcome.addChain(meeting.reactions);
}
