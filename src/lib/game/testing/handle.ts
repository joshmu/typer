import type { Object3D } from "three";
import type { Game } from "../game";
import { createRandom, nextFloat } from "../ride/random";
import { type RideState, textOf } from "../ride/ride-state";
import { everyone } from "../scene/cast/index";
import { waitForGpu } from "../scene/road/smooth";
import { load } from "../scene/stage/cast";
import type { Stage, Thing } from "../scene/stage/stage";
import { bodiesNow } from "./bodies-now";
import type { Recording, TestHandle, Who } from "./contract";
import { LettersSeen } from "./letters-seen";

/** The longest step that a frame of the game itself may take. */
const LONGEST_STEP = 0.05;
/** Milliseconds of work at a time while everybody is fetched. */
const FETCHING = 100;
/** Laying a ride moves its scene on this many steps before anyone sees it. */
const LAID_STEPS = 40;
/** How long the title of a recording is shown. Waiting at the door does nothing
 * to a ride, so however long somebody waited, this is what is kept of it. */
const DOOR_STEPS = 60;
/** Along the road: a thing is ahead from just behind the rider to this far. */
const AHEAD = { from: -2, to: 25 };

/** Whoever a word has just changed, then whoever the choice is about, and
 * otherwise the next one along the road. */
function thingAhead(stage: Stage): Thing | null {
	const { shown } = stage;
	const changed =
		shown && shown.until > stage.clock
			? shown.on.find((one): one is Thing => one !== "end" && !one.gone)
			: undefined;
	if (changed) return changed;
	const asked = stage.gap?.abouts.find((thing) => !thing.gone);
	if (asked) return asked;
	const here = stage.track.uAt(stage.shownS);
	return (
		stage.things.find(
			({ gone, u }) => !gone && u > here + AHEAD.from && u < here + AHEAD.to,
		) ?? null
	);
}

/** What is written on the road from the next letter to the next choice. */
function textAhead({
	stage,
	lines,
	lineIndex,
	letterIndex,
	...ride
}: RideState) {
	if (stage === "text") return textOf(lines[lineIndex]).slice(letterIndex);
	if (stage === "word")
		return ride.chosen?.text.slice(ride.optionLetters) ?? "";
	return stage === "space" || stage === "joint" ? " " : "";
}

const isChoice = ({ stage }: RideState) =>
	stage === "gap" || stage === "branch";

/** Made by the page when it is opened with `?testMode=1`. */
export function createTestHandle(game: Game): TestHandle {
	const { world } = game;
	const { stage, renderer } = world;
	const letters = new LettersSeen(stage, renderer);
	let keys: Recording["keys"] = [];
	let typed = 0;

	const bodyOf = (who: Who): Object3D | undefined => {
		if (who === "rider") return stage.rider.root;
		if (who === "pursuer") return stage.end.root;
		return thingAhead(stage)?.body.root;
	};

	return {
		game,

		inspect: () => ({
			phase: game.phase,
			wants: game.brain.wants(),
			text: textAhead(game.brain.ride.state),
			options: isChoice(game.brain.ride.state)
				? game.brain.ride.state.options.map(({ text }) => text)
				: [],
			view: game.brain.ride.view(),
			sentence: game.brain.ride.sentence(),
			quality: world.quality.level,
		}),

		recording() {
			const { setup, ride } = game.brain;
			const log = ride.log();
			const keys = log.keys.map(([steps, letter], i): [number, string] => [
				i ? steps : Math.min(steps, LAID_STEPS + DOOR_STEPS),
				letter,
			]);
			return structuredClone({ setup, keys, steps: log.steps });
		},

		skip(seconds) {
			for (let left = seconds; left > 0; left -= LONGEST_STEP) {
				game.move(Math.min(left, LONGEST_STEP));
			}
			world.draw();
		},

		async replay(setup, recorded, level = "high") {
			game.hold();
			// Bodies usually come and go while somebody rides, whenever the network
			// likes. Here everybody is ready before the first step, and stays.
			world.receive = () => {};
			world.invite = () => {};
			await load(everyone(), { budget: FETCHING });
			await world.warm();
			world.quality.set(level);
			// Sparks and dust fly by chance.
			const random = createRandom(1);
			Math.random = () => nextFloat(random);
			keys = recorded;
			typed = 0;
			game.begin(setup);
		},

		advance(seconds) {
			while (
				typed < keys.length &&
				game.brain.ride.log().steps >= keys[typed][0]
			) {
				game.type(keys[typed++][1]);
			}
			game.move(seconds);
			return keys.length - typed;
		},

		draw(without) {
			const body = without && bodyOf(without);
			if (!body?.visible) {
				world.draw();
				return !without;
			}
			const { shadowMap } = renderer;
			// Their shadow stays, so that only they are missing.
			shadowMap.autoUpdate = false;
			body.visible = false;
			world.draw();
			body.visible = true;
			shadowMap.autoUpdate = true;
			return true;
		},

		gpu: () => waitForGpu(renderer),

		info: () => ({
			drawCalls: renderer.info.render.calls,
			triangles: renderer.info.render.triangles,
			geometries: renderer.info.memory.geometries,
			textures: renderer.info.memory.textures,
			programs: renderer.info.programs?.length ?? 0,
		}),

		sample() {
			const reading = stage.reading();
			letters.paint();
			const see = letters.see.bind(letters);
			return {
				time: stage.clock,
				shot: reading.shot,
				next: reading.next.map(see),
				options: reading.options?.map(see) ?? null,
				ahead: thingAhead(stage)?.noun ?? null,
			};
		},

		bodies: () => bodiesNow(stage),
	};
}
