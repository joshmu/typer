/** What the story does next: walks through the parts of the run, and draws scenes to fill them. */
import type { Beat } from "./beats";
import { NOUNS } from "./content";
import { pick, type Random } from "./random";
import type { Plan, RideState } from "./ride-state";
import { BLOCKS, type Block, lettersAtSpeed, SHORT } from "./run-shape";
import { BOSSES, FORK, LESSONS, SCENES, type Scene } from "./scenes";
import type { World } from "./world-state";

export const blocksOf = (ride: RideState): Block[] =>
	ride.setup.mode === "short" ? SHORT : BLOCKS;

/** A part is over this many letters before its length, since the scene in hand still has to end. */
const ROOM_FOR_A_SCENE = 45;
/** Page one without a lesson is this long at 70 words a minute, and never shorter than the second. */
const PLAIN_PAGE_ONE = { letters: 230, least: 60 };

/** Far more than any run needs. Only a mistake in the data gets there. */
const MOST_STEPS = 60;

/** The next beat of this scene, or of the next one. Null at the end of the run. `trial` is the world as it will be by then. */
export function nextBeat(
	ride: RideState,
	trial: World,
	random: Random,
): Beat | null {
	const { plan } = ride;
	for (let i = 0; i < MOST_STEPS; i++) {
		const beat = nextInQueue(ride, trial);
		if (beat) {
			return beat;
		}
		const block = blocksOf(ride)[plan.block] as Block | undefined;
		const length = block ? lengthOf(ride, block) : 0;
		const ridden = trial.riderAt - plan.blockBeganAt;
		if (block && length && ridden < length - ROOM_FOR_A_SCENE) {
			drawScene(ride, block.chapter, trial, random);
		} else if (!beginNextBlock(ride, trial)) {
			return null;
		}
	}
	return null;
}

function nextInQueue({ plan, setup }: RideState, trial: World): Beat | null {
	const isSkipped = ({ on, setup: id }: Beat) =>
		(setup.quiet && on[0] === "end" && !id.startsWith("last")) ||
		(trial.untaught.includes("rub") && on.length === 1 && on[0] === "me");
	for (;;) {
		const next = plan.queue.shift();
		if (!next) {
			return null;
		}
		const beat = { ...next };
		if (!isSkipped(beat)) {
			return beat;
		}
		if (beat.meet) {
			passOnMeetings(plan, beat.meet);
		}
	}
}

/** What a skipped beat would have met is still in the road, so the next one meets it. */
function passOnMeetings({ queue }: Plan, meet: NonNullable<Beat["meet"]>) {
	const next = queue[0];
	if (next) {
		queue[0] = { ...next, meet: [...meet, ...(next.meet ?? [])] };
	} else {
		queue.push({ meet, setup: "leave", on: [meet[0]] });
	}
}

/** In letters, or 0 for a part that ends when its own beats do. */
function lengthOf({ plan, lettersPerSecond }: RideState, block: Block): number {
	const wpm = lettersPerSecond * 12;
	if (block.kind === "scenes") {
		return lettersAtSpeed(block.letters, wpm);
	}
	return block.kind === "page" && !plan.lesson
		? Math.max(
				PLAIN_PAGE_ONE.least,
				lettersAtSpeed(PLAIN_PAGE_ONE.letters, wpm),
			)
		: 0;
}

function beginNextBlock(ride: RideState, trial: World): boolean {
	const { plan } = ride;
	plan.block++;
	plan.blockBeganAt = trial.riderAt;
	plan.lesson = "";
	plan.names = {};
	const block = blocksOf(ride)[plan.block] as Block | undefined;
	if (!block) {
		return false;
	}
	if (block.kind === "page" || block.kind === "lesson") {
		beginLesson(ride, block, trial);
	} else if (block.kind === "fork") {
		plan.scene = "fork";
		plan.queue = [...FORK];
	} else if (block.kind === "boss") {
		plan.scene = `boss: ${block.boss}`;
		plan.queue = [
			...(BOSSES.find((boss) => boss.id === block.boss)?.beats ?? []),
		];
	}
	return true;
}

/** Begins the first lesson that is due here, if any, and its rules become true. */
function beginLesson(ride: RideState, block: Block, trial: World) {
	const { plan, known, run, world } = ride;
	const lesson = LESSONS.find(
		({ id, run: from, at }) =>
			!known.includes(id) &&
			from <= run &&
			(block.kind === "page" ? at === 0 : at > 0 && at <= block.chapter),
	);
	if (!lesson) {
		return;
	}
	plan.lesson = lesson.id;
	plan.scene = lesson.id;
	plan.queue = lesson.beats.map((beat) => ({ ...beat }));
	known.push(lesson.id);
	for (const taughtTo of [trial, world]) {
		taughtTo.untaught = taughtTo.untaught.filter(
			(rule) => !lesson.rules.includes(rule),
		);
	}
}

/** Draws a scene that fits, among those played least. A letter arrives two scenes after it was written. */
function drawScene(
	ride: RideState,
	chapter: number,
	trial: World,
	random: Random,
) {
	const { plan } = ride;
	plan.names = {};
	const { scenesPlayed: played } = plan;
	const isDelivery = trial.mail && played.length - plan.mailWrittenAt >= 2;
	const fitting = SCENES.filter((scene) =>
		canPlay(ride, scene, Math.max(1, chapter), trial),
	);
	const latest = played.slice(fitting.length > 3 ? -2 : -1);
	const rested = fitting.filter(({ id }) => !latest.includes(id));
	const from = rested.length ? rested : fitting;
	const timesPlayed = ({ id }: Scene) =>
		played.filter((other) => other === id).length;
	const fewest = Math.min(...from.map(timesPlayed));
	const scene = isDelivery
		? (SCENES.find(({ id }) => id === "delivery") as Scene)
		: pick(
				random,
				from.filter((other) => timesPlayed(other) <= fewest),
			);
	played.push(scene.id);
	plan.scene = scene.id;
	plan.queue = [...scene.beats];
}

function canPlay(
	{ run, place, plan }: RideState,
	scene: Scene,
	chapter: number,
	trial: World,
): boolean {
	if (scene.run > run || scene.from > chapter) {
		return false;
	}
	if (scene.only && scene.only !== place) {
		return false;
	}
	// The mirror and the valley have a scene of their own that does the same and shows their law.
	if (scene.id === "meeting" && (place === "mirror" || place === "valley")) {
		return false;
	}
	if (scene.id === "letter" && trial.mail) {
		return false;
	}
	switch (scene.needs) {
		case "back":
			return (
				trial.passed > 0 && !NOUNS[trial.things[trial.passed - 1].noun].fixed
			);
		case "friend":
			return plan.friends.length > 0;
		case "mail":
			// Drawn only by the letter that was written.
			return false;
		default:
			return true;
	}
}
