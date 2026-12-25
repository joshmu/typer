// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { State } from "../../contract";
import { Actor } from "./actor";
import { fxShapes } from "./fx";
import { CAST } from "./natures";
import { readBody } from "./testing";

function stand(noun: string) {
	const baked = readBody(noun);
	return new Actor(baked, CAST[noun], fxShapes(baked));
}
const wolf = stand("wolf");
const church = stand("church");
const change = (actor: Actor, state: Partial<State>) => ({
	...actor.now,
	...state,
});

describe("the road past a body", () => {
	it("goes over the top of it and comes down on both sides", () => {
		const road = wolf.path(wolf.now, "over");
		const heights = road?.getPoints(60).map(({ y }) => y) ?? [];
		expect(Math.max(...heights)).toBeGreaterThan(wolf.bounds.height * 0.8);
		expect(heights[0]).toBeCloseTo(0);
		expect(heights.at(-1)).toBeCloseTo(0);
	});

	it("goes through a door, but not into ice or into somebody without one", () => {
		expect(church.path(church.now, "through")).not.toBeNull();
		expect(church.path(change(church, { heat: -1 }), "through")).toBeNull();
		expect(wolf.path(wolf.now, "through")).toBeNull();
		expect(wolf.path(change(wolf, { body: -1 }), "through")).not.toBeNull();
	});

	it("is for the state it is asked about, and not for the one the body is in", () => {
		const huge = wolf.path(change(wolf, { size: 2 }), "over");
		const plain = wolf.path(wolf.now, "over");
		const top = (road: typeof huge) =>
			Math.max(...(road?.getPoints(60).map(({ y }) => y) ?? []));
		expect(top(huge)).toBeGreaterThan(top(plain) * 1.5);
		expect(wolf.now.size).toBe(0);
	});
});

describe("coming and going", () => {
	it("is seen, then not, then seen again", () => {
		const bear = stand("bear");
		const pass = (seconds: number) => {
			for (let time = 0; time < seconds; time += 1 / 60) {
				bear.update(1 / 60);
			}
		};
		expect(bear.inner.visible).toBe(true);
		bear.act("leave");
		pass(1);
		expect(bear.inner.visible).toBe(false);
		bear.act("cheer");
		pass(0.1);
		expect(bear.inner.visible).toBe(false);
		bear.act("arrive");
		pass(0.2);
		expect(bear.inner.visible).toBe(true);
	});
});
