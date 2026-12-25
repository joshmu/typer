/** Why I was caught, in one sentence: whatever cost me the most ground lately. */
import { IDLE_SECONDS, STEPS_A_SECOND } from "./clock-rate";
import type { Loss, RideState } from "./ride-state";

/** Losses further back than this many letters no longer matter. */
const LATELY = 130;
/** Letters that things usually hold the end for in that stretch. */
const USUALLY_HELD = 22;
/** Fewer letters than this explain nothing. */
const TOO_LITTLE = 5;
/** How far back to look for a pause, and the most it can explain. */
const PAUSE_SECONDS = 10;
const MOST_FOR_A_PAUSE = 40;

type Cost = Omit<Loss, "at">;

export function whyCaught(ride: RideState): string {
	const costs = costsLately(ride);
	const worst = costs.sort((a, b) => b.letters - a.letters)[0];
	if (worst.letters < TOO_LITTLE || worst.cause === "hold") {
		return nothingHeldIt(ride);
	}
	const caught = "and the end caught up";
	switch (worst.cause) {
		case "slip":
			return `${Math.round(worst.letters)} wrong keys let the end catch up.`;
		case "slow":
			return ride.idleTime > IDLE_SECONDS
				? "I stopped riding, and the end did not."
				: `I slowed down for a moment, ${caught}.`;
		case "haste":
			return `The end was ${worst.what}, so it came faster than I could ride.`;
		case "meet":
			return `${badMeeting(worst.what)}, ${caught}.`;
	}
}

/** What each kind of thing cost: one for each thing met, and one for every other cause. */
function costsLately(ride: RideState): Cost[] {
	const since = ride.world.riderAt - LATELY;
	const byCause = new Map<string, Cost>();
	let held = 0;
	for (const { cause, what, letters, at } of ride.losses) {
		if (at < since) {
			continue;
		}
		if (cause === "hold") {
			held += letters;
			continue;
		}
		const id = cause === "meet" ? `meet ${what}` : cause;
		const sum = byCause.get(id)?.letters ?? 0;
		byCause.set(id, { cause, what, letters: sum + letters });
	}
	const paused = lettersLostToPausing(ride);
	return [
		...byCause.values(),
		...(paused > 0
			? [{ cause: "slow" as const, what: "", letters: paused }]
			: []),
		{ cause: "hold", what: "", letters: USUALLY_HELD - held },
	];
}

function lettersLostToPausing({ keyLog, pace }: RideState): number {
	let keys = 0;
	let steps = 0;
	for (
		let i = keyLog.length - 1;
		i >= 0 && steps < STEPS_A_SECOND * PAUSE_SECONDS;
		i--
	) {
		steps += keyLog[i][0];
		keys++;
	}
	return Math.min(
		MOST_FOR_A_PAUSE,
		(steps / STEPS_A_SECOND) * pace * 0.9 - keys,
	);
}

function nothingHeldIt({ held }: RideState): string {
	if (!held.thing) {
		return "Nothing I left behind stood in the way of the end.";
	}
	return held.letters < 14
		? `The ${held.thing} held the end for only ${held.letters} letters.`
		: `Once the end had eaten the ${held.thing}, nothing stood between us.`;
}

/** `what` is how it went and who it was, as in "climb whale". After "self" it is the word I said of myself. */
function badMeeting(what: string): string {
	const [how, name] = what.split(" ");
	const reasons: Record<string, string> = {
		climb: `The ${name} was a long climb`,
		ladder: `The ${name} was still a climb`,
		bite: `The ${name} bit me`,
		singe: `The ${name} burnt me`,
		swim: `The ${name} was a long swim`,
		ring: `The ${name} told the end where I was`,
		slide: `The ${name} was too big to slide over quickly`,
		pass: `I had to squeeze past the ${name}`,
		ash: `I was paper and the ${name} was on fire`,
		mush: `I was paper and the ${name} was wet`,
		ice: `I was wet and the ${name} froze me stiff`,
		self: `Making myself ${name} went badly`,
	};
	return reasons[how] ?? `The ${name} slowed me down`;
}
