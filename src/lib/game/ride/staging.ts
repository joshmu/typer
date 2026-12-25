/** Plays out what happens before the next gap: who I meet on the way, and who turns up. */
import type { Beat } from "./beats";
import { castPart, playerOf } from "./casting";
import { meet } from "./meeting";
import { applyMove, type Move } from "./moves";
import { nextBeat } from "./planning";
import type { Random } from "./random";
import type { Encounter } from "./results";
import type { RideState } from "./ride-state";
import { adjective } from "./wording";
import type { Thing } from "./world";
import { findThing, thingsAhead, type World } from "./world-state";

export interface Staged {
	beat: Beat;
	/** Who the gap is about. */
	on: string[];
	met: Encounter[];
	coming: string[];
	/** Moves as I get to the result, and then to the setup. */
	atResult: Move[];
	atSetup: Move[];
}

/** Takes beats until one has a gap that can be asked, and plays them out on the trial world. */
export function stageBeat(
	ride: RideState,
	trial: World,
	random: Random,
): Staged | null {
	const { plan } = ride;
	const staged: Omit<Staged, "beat" | "on"> = {
		met: [],
		coming: [],
		atResult: [],
		atSetup: [],
	};
	for (;;) {
		const beat = nextBeat(ride, trial, random);
		if (!beat) {
			return null;
		}
		for (const who of beat.meet ?? []) {
			stageMeeting(ride, trial, staged, playerOf(plan, who));
		}
		for (const who of beat.pass ?? []) {
			play(trial, staged.atResult, {
				do: "pass",
				noun: playerOf(plan, who),
			});
		}
		if (beat.loopsBack) {
			const last = trial.things[trial.passed - 1];
			if (!last) {
				plan.queue = [];
				continue;
			}
			plan.names.back = last.noun;
			play(trial, staged.atSetup, { do: "back", noun: last.noun });
		}
		if (beat.endFinishesFirst) {
			play(trial, staged.atResult, { do: "feed" });
		}
		for (const who of beat.brings ?? []) {
			const move = castPart(ride, beat, who, trial, random);
			if (move.do === "arrive" || move.do === "write") {
				staged.coming.push(move.noun);
			}
			play(trial, staged.atSetup, move);
		}
		const on = beat.on
			.map((who) => playerOf(plan, who))
			.filter((name) => findThing(trial, name));
		if (on.length || !beat.on.length) {
			return { ...staged, beat, on };
		}
	}
}

function play(trial: World, moves: Move[], move: Move) {
	moves.push(move);
	return applyMove(trial, move);
}

function stageMeeting(
	ride: RideState,
	trial: World,
	{ met, atResult }: Pick<Staged, "met" | "atResult">,
	noun: string,
) {
	if (noun === "end") {
		const { how } = meet(trial.end, trial.me, trial.untaught);
		const myWord = wordThatDecided(how, trial.me);
		met.push({ noun, how, myWord, rubbedOff: "" });
		atResult.push({ do: "meet", noun });
		return;
	}
	if (!thingsAhead(trial).some((it) => it.noun === noun)) {
		if (ride.spokenOf.includes(noun) || !met.length) {
			met.push({ noun, how: "gone", myWord: "", rubbedOff: "" });
		}
		return;
	}
	const before = { ...trial.me };
	const { events } = play(trial, atResult, { do: "meet", noun });
	const meeting = events.find((event) => event.kind === "met");
	if (meeting) {
		const word = adjective(trial.me);
		met.push({
			noun,
			how: meeting.how,
			myWord: wordThatDecided(meeting.how, before),
			rubbedOff: word === adjective(before) ? "" : word,
		});
	}
}

/** The word on me that made a meeting go the way it did, or "". */
function wordThatDecided(how: string, me: Thing): string {
	switch (how) {
		case "warm":
			return me.water > 0 ? "wet" : me.heat < 0 ? "frozen" : "iron";
		case "tooth":
			return "iron";
		case "share":
			return "kind";
		case "ash":
		case "mush":
			return "paper";
		default:
			return "";
	}
}
