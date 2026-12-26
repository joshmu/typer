/** The test handle over the new game. What it promises is in the contract. */
import type { Object3D } from "three";
import type { Game } from "../game";
import { waitForGpu } from "../made/road/smooth";
import type { Stage, Thing } from "../made/stage/stage";
import type { RideSetup } from "../scene/ride-brain";
import { Rng } from "../util";
import { bodiesNow } from "./bodies-now";
import type {
	Recording,
	Setup as SetupSeen,
	TestHandle,
	Who,
} from "./contract";
import { LettersSeen } from "./letters-seen";
import { inTheWay } from "./loose-seen";
import { lettersOf } from "./names-seen";

/** The longest step that a frame of the game itself may take. */
const LONGEST_STEP = 0.05;
/** Laying a ride moves its scene on this many steps before anyone sees it. */
const LAID_STEPS = 40;
/** Waiting at the door does nothing to a ride, so however long somebody waited,
 * this is what is kept of it. */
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

/** Made by the page when it is opened with `?testMode=1`. */
export function createTestHandle(game: Game): TestHandle<Game> {
	const { world } = game;
	const { stage, renderer } = world;
	const letters = new LettersSeen(stage, renderer);
	let keys: Recording["keys"] = [];
	let typed = 0;
	let chance = new Rng(1);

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
			text: game.brain.textAhead,
			options: game.brain.options,
			view: {
				...game.brain.ride.view(),
				place: game.brain.view().place,
			},
			sentence: game.brain.ride.sentence(),
			finds: game.pockets()?.finds.map(({ name }) => name) ?? [],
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

		async replay(setup: SetupSeen, recorded, level = "high") {
			game.hold();
			// Bodies come whenever a worker is done with them. Here everybody is
			// ready before the first step.
			await world.gather();
			world.quality.set(level);
			// Sparks and dust fly by chance.
			chance = new Rng(1);
			Math.random = () => chance.next();
			keys = recorded;
			typed = 0;
			await game.begin(setup as RideSetup);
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
			const choose = game.phase === "choosing" ? game.choose : null;
			letters.paint();
			const see = letters.see.bind(letters);
			return {
				time: stage.clock,
				shot: reading.shot,
				next: reading.next.map(see),
				space: letters.space(),
				options:
					(choose ? lettersOf(stage, choose) : reading.options)?.map(see) ??
					null,
				ahead: thingAhead(stage)?.noun ?? null,
			};
		},

		bodies: () => bodiesNow(stage),
		inTheWay: () => inTheWay(stage),
	};
}
