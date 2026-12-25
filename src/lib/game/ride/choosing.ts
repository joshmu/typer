/** The first letter of a choice is typed: it comes true at once, and the road after it is laid. */
import { type PlaceId, WORDS, wordFor } from "./content";
import { endRide } from "./ending";
import { earn, earnByWord } from "./feats";
import { befriendWhatStands } from "./friends";
import { nextSetup } from "./keeping";
import { layNextLine } from "./laying";
import { applyMove } from "./moves";
import { furtherOptions, questionOf } from "./options";
import {
	currentLine,
	type Gap,
	type RideState,
	STARTING_LEAD,
	textOf,
} from "./ride-state";
import { keepDistance } from "./riding";
import { type Option, UP_LIST, UPGRADES, type UpId } from "./upgrades";
import { landsAs, leadOf } from "./world-state";

export function choose(ride: RideState, option: Option) {
	const line = currentLine(ride);
	const { gap } = line;
	// The next line is laid already, so this goes on from a word.
	const goesOn = ride.lines.length > ride.lineIndex + 1;
	line.said += (ride.stage === "branch" ? " " : "") + option.text;
	ride.chosen = option;
	ride.optionLetters = 1;
	ride.stage = "word";
	if (option.up) {
		ride.upgradesUsed.push(option.up);
	}
	switch (gap.kind) {
		case "word":
			if (!option.hits.length) {
				// "not" and the like: nothing is said until the word after it.
				return;
			}
			if (!goesOn) {
				forgetWhatWasSaid(ride);
			}
			sayChosen(ride, option, gap);
			layNextLine(ride, goesOn);
			break;
		case "place":
			enterPlace(ride, option.text as PlaceId);
			layNextLine(ride, goesOn);
			break;
		case "learn":
			learn(ride, option.text);
			layNextLine(ride, goesOn);
			break;
		case "sell":
		case "buy":
			ride.pending.push(
				...applyMove(ride.world, { do: gap.kind, word: option.text }).events,
			);
			layNextLine(ride, goesOn);
			break;
		case "cast": {
			const { queue } = ride.plan;
			queue[0] = { ...queue[0], cast: { N: option.text } };
			layNextLine(ride, goesOn);
			break;
		}
		case "ending":
			endRide(ride, true, "");
			break;
		case "again":
			ride.next = nextSetup(ride, option.text);
			break;
	}
}

function learn(ride: RideState, says: string) {
	const up = UP_LIST.find((id) => UPGRADES[id].say === says) as UpId;
	applyMove(ride.world, { do: "up", id: up });
	ride.pending.push({ kind: "learnt", up });
}

function forgetWhatWasSaid(ride: RideState) {
	ride.reactions = [];
	ride.spokenWord = "";
	ride.spokenOf = [];
	ride.turned = "";
}

function sayChosen(ride: RideState, option: Option, gap: Gap) {
	const { world } = ride;
	const word = option.word ?? "";
	const cameTrue = word ? wordFor(landsAs(world, WORDS[word])) : "";
	ride.crossedOut = !!gap.undone;
	if (gap.undone) {
		ride.pending.push({
			kind: "said",
			word,
			axis: WORDS[word]?.[0] ?? null,
			dir: WORDS[word]?.[1] ?? 1,
			of: gap.on[0],
		});
	} else {
		makeItTrue(ride, option, cameTrue);
	}
	world.slipsSinceGap = 0;
	noteWhatWasSaid(ride, option, cameTrue);
	earnByWord(ride, word);
}

function makeItTrue(ride: RideState, option: Option, cameTrue: string) {
	const { world } = ride;
	const { events, reactions, letters } = applyMove(world, {
		do: "say",
		hits: option.hits,
		holds: option.holds,
	});
	ride.pending.push(...events);
	// Copied as they are now: the things go on changing, and the next line tells of this moment.
	ride.reactions.push(
		...reactions.map((reaction) => ({
			...reaction,
			a: { ...reaction.a },
			...(reaction.b ? { b: { ...reaction.b } } : {}),
		})),
	);
	if (letters < 0) {
		ride.losses.push({
			cause: "meet",
			what: `self ${cameTrue}`,
			letters: -letters,
			at: world.riderAt,
		});
	}
	keepDistance(ride);
}

/** For the next line, which tells what came of it. */
function noteWhatWasSaid(ride: RideState, { hits }: Option, cameTrue: string) {
	const { names } = ride.plan;
	for (const hit of hits) {
		if ("become" in hit) {
			for (const who of Object.keys(names) as (keyof typeof names)[]) {
				if (names[who] === hit.to) {
					names[who] = hit.become;
				}
			}
			ride.spokenOf.push(hit.become);
			ride.turned = "become";
		} else if ("like" in hit) {
			ride.turned = "like";
		} else if ("swap" in hit) {
			ride.turned = "swap";
		} else if ("hush" in hit) {
			ride.turned = "itself";
		}
	}
	const [first] = hits;
	if (!first || !("say" in first)) {
		ride.spokenWord = "";
	} else if (!ride.spokenWord) {
		ride.spokenWord = cameTrue;
	}
	for (const hit of hits) {
		if ("to" in hit && !("become" in hit) && !ride.spokenOf.includes(hit.to)) {
			ride.spokenOf.push(hit.to);
		}
	}
}

/** The lead that shows I left the mirror well. */
const LONG_LEAD = 24;

function enterPlace(ride: RideState, place: PlaceId) {
	const { world } = ride;
	if (world.me.heat > 0) {
		earn(ride, "kettle");
	}
	if (ride.place === "mirror" && leadOf(world) >= LONG_LEAD) {
		earn(ride, "liar");
	}
	befriendWhatStands(ride);
	ride.place = place;
	ride.places.push(place);
	ride.pending.push(...applyMove(world, { do: "place", id: place }).events);
	if (ride.setup.liar) {
		world.place = "mirror";
	}
	applyMove(world, { do: "clear" });
	applyMove(world, { do: "rest", lead: STARTING_LEAD });
}

/** Whatever may be said now that the word is typed out, instead of riding on. */
export function waysToGoOn(ride: RideState, option: Option): Option[] {
	const { gap } = currentLine(ride);
	if (gap.kind !== "word" || !option.word || gap.undone) {
		return [];
	}
	const [first] = option.hits;
	const on =
		first && "to" in first && gap.on.length <= 1 ? [gap.on[0]] : gap.on;
	const dealt = gap.options
		.filter(({ word, up }) => word && !up)
		.map(({ text }) => text);
	const nextLetter = textOf(ride.lines[ride.lineIndex + 1])[0];
	return furtherOptions(questionOf(ride.world, on, dealt, ride.plan.friends), {
		word: option.word,
		typed: option.text,
		on,
		used: ride.upgradesUsed,
	}).filter(({ text }) => text[0] !== nextLetter);
}
