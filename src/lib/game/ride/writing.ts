/** Writes a line: the link and the clause about the last choice, and then the setup, which ends where a word goes. */
import type { Beat, Who } from "./beats";
import { NOUNS, PLACES } from "./content";
import { nextInt, type Random } from "./random";
import { type Encounter, type Facts, tellResult } from "./results";
import type { Line, Plan, RideState } from "./ride-state";
import type { Staged } from "./staging";
import type { Names, Teller } from "./teller";
import { UP_LIST, UPGRADES } from "./upgrades";
import * as voice from "./voice";
import {
	endsOnTheThing,
	endsWithMyDoing,
	fillIn,
	isPlainMovement,
	LONGEST_CLAUSE,
	LONGEST_LINE,
	nameOf,
} from "./wording";
import { findThing, type World } from "./world-state";

/** How long a whole stretch may be: mostly short, now and then with room for a joke. In the mirror every result is longer, so the long ones are left out. */
const LINE_LENGTHS = [20, 23, 27, 30, 33, LONGEST_LINE - 16];
const LENGTHS_IN_MIRROR = 4;

/** `previous` is the line whose gap was just answered. The very first line has none, and no result. */
export function writeWords(
	ride: RideState,
	teller: Teller,
	previous: Line | undefined,
	staged: Staged,
	trial: World,
	random: Random,
): Pick<Line, "link" | "result" | "setup"> {
	const { beat, on } = staged;
	const isMirrored =
		previous?.gap.kind === "word" &&
		!!PLACES[ride.world.place].flip &&
		!ride.crossedOut;
	const link = previous ? previous.next : openingOf(ride, teller);
	const length =
		LINE_LENGTHS[
			nextInt(random, isMirrored ? LENGTHS_IN_MIRROR : LINE_LENGTHS.length)
		];
	const room = { link, length, isMirrored };
	const result = previous
		? writeResult(ride, teller, previous, staged, trial, room)
		: "";
	const names = namesFor(ride.plan, beat, on, trial);
	const setup = beat.line
		? fillIn(beat.line, names[names.length - 1])
		: (sayingIt(ride, teller, beat, on, link, result) ??
			teller.setup(
				beat.setup,
				nextInt(random, 5) < 2 ? names : names.slice(-1),
				Math.max(
					isMirrored ? 12 : 15,
					length - link.length - result.length - 2,
				),
				link,
				result,
			));
	return { link, result, setup };
}

/** "one windy night", for every ride but a player's first: that one has its first words in the lesson. */
const openingOf = ({ plan, run }: RideState, teller: Teller): string =>
	plan.block === 0 && run === 1 ? "" : teller.any("opener", voice.OPENERS);

interface Room {
	link: string;
	/** How long the whole stretch may be. */
	length: number;
	isMirrored: boolean;
}

/** The clause about the last choice. Tells the teller what kind of clause it was, so that the setup can go on from it. */
function writeResult(
	ride: RideState,
	teller: Teller,
	previous: Line,
	{ beat, met }: Staged,
	trial: World,
	{ link, length, isMirrored }: Room,
): string {
	// In the mirror the line first says what came true, since that is not what was typed.
	const correction = isMirrored ? `${ride.spokenWord || "it"} so ` : "";
	let result: string;
	if (ride.hatIsNews) {
		ride.hatIsNews = false;
		const lines = voice.HAT.filter(
			(line) => link !== "until" || !line.startsWith("there"),
		);
		const means = link === "which" ? "means " : "";
		result = `${means}${correction}${teller.any("hat", lines)}`;
	} else {
		const setupLength = beat.line?.length ?? usualLength(beat.setup);
		const most = Math.min(
			LONGEST_CLAUSE - link.length - 1,
			Math.max(13, length - link.length - setupLength),
		);
		result =
			writtenResult(ride, previous, met) ??
			correction +
				tellResult(
					teller,
					factsFor(ride, previous, met, trial, !!beat.rest),
					Math.max(isMirrored ? 9 : 11, most - correction.length),
				);
	}
	const clause = result.slice(correction.length);
	teller.afterMyDoing = endsWithMyDoing(clause);
	teller.afterMovement = isPlainMovement(clause);
	return result;
}

/** The result written by hand for this word, if the world agrees with it. */
function writtenResult(
	{ spokenWord }: RideState,
	{ gap, says, how }: Line,
	met: Encounter[],
): string | undefined {
	const isTrue =
		!how ||
		met.some(
			(encounter) =>
				encounter.noun === gap.on[0] && encounter.how === how[spokenWord],
		);
	return isTrue ? says?.[spokenWord] : undefined;
}

/** How long a setup of this kind tends to be, names and all, so that the result before it can leave room. */
function usualLength(id: voice.SetupId): number {
	const lines: readonly string[] = voice.SETUPS[id];
	const lengths = lines
		.map((line) => {
			const text = line.split(" > ")[0].replace(/^[~^]/, "");
			return fillIn(text, { N: "wolfs", M: "wolfs" }).length;
		})
		.sort((a, b) => a - b);
	return lengths[Math.floor(lengths.length / 3)];
}

function factsFor(
	ride: RideState,
	previous: Line,
	met: Encounter[],
	trial: World,
	isResting: boolean,
): Facts {
	const { world, crossedOut } = ride;
	const { gap, said } = previous;
	const on = ride.spokenOf.length ? ride.spokenOf : gap.on;
	const index = world.things.findIndex((it) => it.noun === on[0]);
	const next = index >= 0 ? world.things[index + 1] : undefined;
	const isOne = on.length === 1;
	return {
		kind: gap.kind as Facts["kind"],
		said:
			gap.kind === "learn"
				? (UP_LIST.find((id) => UPGRADES[id].say === said) as string)
				: said,
		word: ride.spokenWord,
		on,
		reactions: ride.reactions,
		turned: ride.turned,
		met,
		link: previous.next,
		isNear: isOne && on[0] === gap.on[0] && endsOnTheThing(previous.setup),
		isInTheWay: index >= 0 && index < world.passed && !met.length && !isResting,
		quiet: !!ride.setup.quiet,
		crossedOut,
		endTakesAfterFood: !trial.untaught.includes("after"),
		mustSayRubbedOff: previous.scene === "rubbing off",
		echo: PLACES[world.place].echo && next && isOne ? next.noun : "",
	};
}

/** "and leave it", when the last thing named is the one that is left. Null when it is not clear what "it" would be. */
function sayingIt(
	{ spokenOf }: RideState,
	teller: Teller,
	beat: Beat,
	on: string[],
	link: string,
	result: string,
): string | null {
	if (beat.setup !== "leave" || on.length !== 1 || spokenOf[0] !== on[0]) {
		return null;
	}
	if (link === "which" && !result.startsWith("means ")) {
		return teller.afterMyDoing
			? teller.any("leave which", voice.LEAVE_WHICH)
			: null;
	}
	const namesSomebody = result
		.split(" ")
		.some((word) => word in NOUNS || word === "end");
	if (!/ (it|me)$/.test(result) || namesSomebody) {
		return null;
	}
	const hasAnd = link === "and" || / and /.test(result);
	return teller.any(
		"leave it",
		voice.LEAVE_IT.filter(
			(line) =>
				!(hasAnd && /^~?and /.test(line)) &&
				!(teller.afterMyDoing && line.startsWith("and i ")),
		),
	);
}

/** Two ways to name them: first with the word that is true of N, then without. */
function namesFor(plan: Plan, beat: Beat, on: string[], trial: World): Names[] {
	const { N, M, K } = plan.names;
	const main = on[0] ?? N;
	const others = [N, M, K].filter((noun) => noun && noun !== main);
	const brings = beat.brings ?? [];
	let other: string | undefined;
	if (brings.length === 2 && !brings.includes("bridge")) {
		other = plan.names[brings.find((who) => plan.names[who] !== main) as Who];
	} else if (beat.on.includes("M") && brings.length !== 2) {
		other = N;
	} else {
		other = brings.includes("M") ? M : others[0];
	}
	const it = main ? findThing(trial, main) : null;
	const short = main ?? "thing";
	const beside = other ?? "thing";
	return [
		{ N: it ? nameOf(it) : short, M: beside },
		{ N: short, M: beside },
	];
}
