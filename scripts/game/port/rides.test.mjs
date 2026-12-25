// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { RideBrain } from "../../../src/lib/game/scene/ride-brain";
import { MADE } from "./plan.mjs";
import { filesIn } from "./port.mjs";
import { RIDES, rideThrough } from "./rides.mjs";

/** Thousands of letters each: a second or two of work, and more on a machine
 * that is busy with other things. Nothing here waits. */
vi.setConfig({ testTimeout: 60_000 });

const rides = JSON.parse(readFileSync(RIDES, "utf8"));

describe.each(rides)("ride $setup.seed, as $setup.hero", (ride) => {
	const { setup, hands, went } = ride;

	it("goes as it went in the draft, event by event", () => {
		const brain = new RideBrain(structuredClone(setup));
		expect(rideThrough(brain, setup.seed, hands)).toEqual(went);
	});

	it("goes the same when its rider is chosen after the road was laid", () => {
		const { hero, ...unknown } = structuredClone(setup);
		const brain = new RideBrain(unknown);
		brain.become(hero);
		expect(rideThrough(brain, setup.seed, hands)).toEqual(went);
	});
});

/** What would make the same keys give another ride, today or elsewhere. */
const CHANCE = /Math\.random|\bDate\b|performance\.|window\.|document\./;

it("the rules ask nobody but the ride's own seed and clock", () => {
	const root = join(import.meta.dirname, "../../..", MADE);
	const files = filesIn(root).filter((file) => /^(rules|rogue)\//.test(file));
	expect(files.length).toBeGreaterThan(20);
	const asks = files.filter((file) => {
		const text = readFileSync(join(root, file), "utf8");
		return CHANCE.test(text.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ""));
	});
	expect(asks).toEqual([]);
});
