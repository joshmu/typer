/** Moves the rider along road that is laid already, and makes things happen where they stand in it. */
import { earn, earnByMeeting } from "./feats";
import { meet } from "./meeting";
import { remember } from "./memory";
import { applyMove, type Move } from "./moves";
import { currentLine, type Event, type RideState } from "./ride-state";
import { leadOf } from "./world-state";

/** The end keeps the rider's pace: each stretch moves its idea of my speed this much of the way. A sprint gains ground now, and a slow evening is not a lost one. */
const FOLLOWS = 0.12;
/** On page one of somebody whose speed nobody gave, it listens harder. */
const FOLLOWS_A_STRANGER = 0.4;
/** Typing speed, without the pauses at gaps, is this much above the pace. */
const SPEED_OVER_PACE = 1.1;

/** Off this gap and onto the next line, whose first letter has just been typed. */
export function rideOn(ride: RideState) {
	const before = currentLine(ride);
	measurePace(ride, before.chapter);
	ride.lineIndex++;
	ride.letterIndex = 1;
	ride.stage = "text";
	const line = currentLine(ride);
	ride.upgradesUsed = [];
	ride.beforeLaying = null;
	remember(ride.memory, line.used);
	if (line.scene !== before.scene || line.chapter !== before.chapter) {
		ride.pending.push({
			kind: "scene",
			id: line.scene,
			chapter: line.chapter,
		});
	}
	if (line.friend && line.scene === "boss: end") {
		earn(ride, "friend");
	}
	reachMarks(ride);
}

function measurePace(ride: RideState, chapter: number) {
	const { measured, setup, world, time, listenedInAll, pace } = ride;
	const seconds =
		time - measured.time - (listenedInAll - measured.listenedInAll);
	const measuredPace =
		seconds > 1 ? (world.riderAt - measured.riderAt) / seconds : pace;
	const believable = Math.max(pace * 0.6, Math.min(pace * 1.6, measuredPace));
	const follows = setup.wpm || chapter > 0 ? FOLLOWS : FOLLOWS_A_STRANGER;
	ride.pace += (believable - pace) * follows;
	ride.measured = { time, riderAt: world.riderAt, listenedInAll };
	if (!setup.wpm) {
		ride.lettersPerSecond = ride.pace * SPEED_OVER_PACE;
	}
}

/** Makes every move whose place in the line the rider has reached. */
export function reachMarks(ride: RideState) {
	const { marks } = currentLine(ride);
	while (marks.length && marks[0].at <= ride.letterIndex) {
		const { moves } = marks[0];
		marks.shift();
		for (const move of moves) {
			makeMove(ride, move);
			keepDistance(ride);
		}
	}
}

function makeMove(ride: RideState, move: Move) {
	const { world } = ride;
	if (move.do !== "meet") {
		ride.pending.push(...applyMove(world, move).events);
		return;
	}
	const isEnd = move.noun === "end";
	const it = isEnd
		? null
		: (world.things.find((other) => other.noun === move.noun) ?? null);
	const events = isEnd ? meetTheEnd(ride) : applyMove(world, move).events;
	ride.pending.push(...events);
	for (const event of events) {
		if (event.kind !== "met") {
			continue;
		}
		ride.lastMet = event.thing;
		if (event.letters < 0) {
			ride.losses.push({
				cause: "meet",
				what: `${event.how} ${event.thing}`,
				letters: -event.letters,
				at: world.riderAt,
			});
		}
		earnByMeeting(ride, event, it);
	}
}

/** The end is a thing like any other, and I ride into it. */
function meetTheEnd(ride: RideState): Event[] {
	const { world } = ride;
	const { how, letters } = meet(world.end, world.me, world.untaught);
	world.endAt = Math.max(world.endAt - letters, world.riderAt - world.maxLead);
	if (leadOf(world) > 0 || ride.setup.quiet) {
		ride.pastTheEnd = true;
	} else {
		ride.grabbed = true;
	}
	return [{ kind: "met", how, thing: "end", letters }];
}

/** The closest the end comes on page one, in letters. */
const CLOSEST_ON_PAGE_ONE = 7;

/** On page one the end is only frightening. Once the ride is over it has no reason to come closer. */
export function keepDistance(ride: RideState) {
	const { world } = ride;
	if (currentLine(ride).chapter === 0 || ride.over) {
		world.endAt = Math.min(world.endAt, world.riderAt - CLOSEST_ON_PAGE_ONE);
	}
}
