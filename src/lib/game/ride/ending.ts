/** The end gets me, or I get to the last page. */
import { NOTHING } from "./chase";
import { earn } from "./feats";
import { befriendWhatStands } from "./friends";
import { applyMove } from "./moves";
import { fillGap } from "./offers";
import { createRandom, hash } from "./random";
import {
	currentLine,
	type Gap,
	hasHat,
	type RideState,
	textOf,
} from "./ride-state";
import { sentenceOf } from "./sentence";
import { Teller } from "./teller";
import * as voice from "./voice";
import { whyCaught } from "./why-caught";
import { titleOf } from "./wording";
import { leadOf } from "./world-state";

/** After taking my hat, the end is this far back, and stands still this long. */
const LEAD_AFTER_HAT = 18;
const LOOKS_AT_HAT = 4;
/** A word that wins this many letters saves me, even with the end's hand on my collar. */
const ENOUGH_TO_ESCAPE = 3;

/** The end never stops a hand in the middle of a word: only here is it decided whether I am caught. */
export function wordTyped(ride: RideState) {
	if (!ride.grabbed || ride.over) {
		return;
	}
	if (leadOf(ride.world) > ENOUGH_TO_ESCAPE) {
		ride.grabbed = false;
	} else {
		getCaught(ride);
	}
}

export function getCaught(ride: RideState) {
	const { world } = ride;
	ride.grabbed = false;
	if (hasHat(ride)) {
		ride.lives--;
		ride.pending.push({ kind: "hurt", hp: ride.lives });
		applyMove(world, { do: "rest", lead: LEAD_AFTER_HAT });
		world.endStandsStill += LOOKS_AT_HAT;
		ride.hatIsNews = true;
		ride.pastTheEnd = ride.lastMet === "end";
		return;
	}
	ride.why = whyCaught(ride);
	ride.lives = 0;
	endRide(ride, false, ride.why);
}

/** Decides the ride, writes its page in the book, and lays the last gap, which begins the next ride. */
export function endRide(ride: RideState, won: boolean, why: string) {
	const { setup, world, lines } = ride;
	ride.over = won ? "won" : "lost";
	if (won) {
		earn(ride, "won");
	} else {
		cutOff(ride);
	}
	world.inQuestion = "";
	befriendWhatStands(ride);
	const n = lines.length;
	layLastGap(ride, n, won);
	ride.pending.push({ kind: "laid", line: n });
	ride.page = {
		title: titleOf(world, won, ride.lastMet),
		text: sentenceOf(ride, won ? undefined : ride.lineIndex),
		won,
		why,
		seed: setup.seed,
		seconds: Math.round(ride.time),
		...(setup.date ? { date: setup.date } : {}),
	};
	ride.pending.push({ kind: "over", won });
	if (!won) {
		ride.lineIndex = n;
		ride.letterIndex = 0;
		ride.stage = "text";
	}
}

/** The sentence breaks off where the end caught me. */
function cutOff(ride: RideState) {
	const line = currentLine(ride);
	if (ride.stage === "text" || ride.stage === "gap") {
		line.cut = ride.letterIndex;
		line.said = "";
	} else {
		line.cut = textOf(line).length;
	}
	ride.lines.length = ride.lineIndex + 1;
}

function layLastGap(ride: RideState, n: number, won: boolean) {
	const { setup, world } = ride;
	const teller = new Teller(
		createRandom(hash(`${setup.seed}/${n}`)),
		ride.memory,
		[],
		[],
		hasHat(ride),
	);
	const gap: Gap = { kind: "again", on: [], options: [] };
	const random = createRandom(hash(`${setup.seed}:${n}`));
	fillGap(ride, gap, { setup: "again.i", on: [] }, world, random);
	const result = won ? "" : teller.any("caught", voice.CAUGHT);
	ride.lines.push({
		n,
		scene: "again",
		chapter: currentLine(ride).chapter,
		place: ride.place,
		heat: 0,
		link: "",
		result,
		setup: teller.setup("again.i", [{}], 99),
		gap,
		said: "",
		missed: [],
		marks: [],
		used: teller.used,
		next: "",
		coming: [],
		met: [],
	});
}

/** Whether the end has reached the rider, give or take what floating point leaves over. */
export const isReached = ({ world }: RideState): boolean =>
	world.endAt >= world.riderAt - NOTHING;
