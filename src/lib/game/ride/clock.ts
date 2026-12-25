/** Time goes by, and the end comes on. */
import { IDLE_SECONDS, STEPS_A_SECOND } from "./clock-rate";
import { getCaught, isReached } from "./ending";
import { haste } from "./holding";
import { applyMove } from "./moves";
import { currentLine, type RideState } from "./ride-state";
import { keepDistance } from "./riding";
import { secondsListening } from "./run-shape";
import { adjective, nameOf } from "./wording";
import { leadOf } from "./world-state";

/** The end comes a little slower when it is close and faster when it is far behind, so it is always in the picture. */
const HEAT_WHEN_CLOSE = 0.84;
const HEAT_WHEN_FAR = 1.16;

/** Any size of step gives the same ride: what does not make a whole step is owed. */
export function passTime(ride: RideState, seconds: number) {
	ride.timeOwed += Math.max(0, seconds);
	const steps = Math.floor(ride.timeOwed * STEPS_A_SECOND + 1e-6);
	ride.timeOwed -= steps / STEPS_A_SECOND;
	passSteps(ride, steps);
}

export function passSteps(ride: RideState, steps: number) {
	for (let i = 0; i < steps; i++) {
		passStep(ride);
	}
}

function passStep(ride: RideState) {
	ride.stepsSinceKey++;
	if (!ride.began || ride.over || ride.stage === "done") {
		return;
	}
	ride.time += 1 / STEPS_A_SECOND;
	ride.idleTime += 1 / STEPS_A_SECOND;
	if (ride.setup.quiet || ride.pastTheEnd) {
		return;
	}
	if (ride.stage === "gap" && ride.listened < secondsListening(ride.run)) {
		ride.listened += 1 / STEPS_A_SECOND;
		ride.listenedInAll += 1 / STEPS_A_SECOND;
		return;
	}
	letTheEndCome(ride);
	keepDistance(ride);
	if (!isReached(ride) && !ride.grabbed) {
		return;
	}
	ride.grabbed = true;
	if (ride.idleTime > IDLE_SECONDS) {
		getCaught(ride);
	}
}

function letTheEndCome(ride: RideState) {
	const { world, losses } = ride;
	const line = currentLine(ride);
	const { inQuestion } = world;
	if (ride.idleTime > IDLE_SECONDS) {
		// It waits for a word, but not for ever.
		world.inQuestion = "";
	}
	const letters = ride.pace / STEPS_A_SECOND;
	const speed = haste(world.end);
	const farness = Math.min(1, Math.max(0, leadOf(world) / world.maxLead));
	const { events } = applyMove(world, {
		do: "chase",
		letters,
		heat:
			line.heat *
			(HEAT_WHEN_CLOSE + (HEAT_WHEN_FAR - HEAT_WHEN_CLOSE) * farness),
		rest: line.rest,
	});
	world.inQuestion = inQuestion;
	ride.pending.push(...events);
	const front = world.things[0];
	for (const event of events) {
		if (event.kind === "held") {
			const { thing } = event;
			ride.held = {
				thing: front?.noun === thing ? nameOf(front) : thing,
				letters: event.letters,
			};
			losses.push({
				cause: "hold",
				what: thing,
				letters: event.letters,
				at: world.riderAt,
			});
		}
	}
	if (speed > 1) {
		losses.push({
			cause: "haste",
			what: adjective(world.end) || "hungry",
			letters: letters * (speed - 1),
			at: world.riderAt,
		});
	}
}
