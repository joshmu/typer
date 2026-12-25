// @vitest-environment node
import { describe, expect, it } from "vitest";
import { Air } from "../made/physics/air";
import { CUSHION, Hover } from "../made/physics/hover";
import { box, shatter } from "../made/physics/hull";
import { type Ground, Solver } from "../made/physics/solver";

/**
 * Physics from outside: what everybody who sees something fall, stand or float
 * expects of it. How it is worked out is nobody's business here.
 */
const STEP = 1 / 60;
const SECOND = 60;

const flat: Ground = {
	height: () => 0,
	normal(_x, _z, out) {
		out.set([0, 1, 0]);
	},
};

function run(solver: Solver, seconds: number) {
	for (let i = 0; i < seconds * SECOND; i++) solver.step(STEP);
}
const heightOf = (solver: Solver, body: number) => solver.pose[body * 7 + 1];

/** Five blocks of stone, one on the other, dropped a little. */
function pile() {
	const solver = new Solver(flat, 32);
	const bodies = [0, 1, 2, 3, 4].map((i) =>
		solver.add({ hull: box(1, 1, 1), at: [0.03 * i, 0.55 + i * 1.05, 0] }),
	);
	return { solver, bodies };
}

describe("things with weight", () => {
	it("fall as fast as things of any weight fall", () => {
		const solver = new Solver(flat, 8);
		const light = solver.add({
			hull: box(1, 1, 1),
			at: [0, 20, 0],
			density: 0.2,
			air: 0,
		});
		const heavy = solver.add({
			hull: box(1, 1, 1),
			at: [5, 20, 0],
			density: 9,
			air: 0,
		});
		run(solver, 1);
		expect(heightOf(solver, light)).toBeCloseTo(heightOf(solver, heavy), 6);
		expect(20 - heightOf(solver, heavy)).toBeGreaterThan(4);
	});

	it("stand in a pile, come to rest, and don't sink into each other", () => {
		const { solver, bodies } = pile();
		run(solver, 6);
		bodies.forEach((body, i) => {
			expect(heightOf(solver, body)).toBeCloseTo(0.5 + i, 1);
			expect(solver.asleep(body)).toBe(true);
		});
	});

	it("never gain speed from nothing", () => {
		const { solver } = pile();
		run(solver, 0.5);
		const before = solver.energy();
		run(solver, 4);
		expect(solver.energy()).toBeLessThanOrEqual(before);
	});

	it("do the same again, to the last bit", () => {
		const [one, other] = [pile(), pile()].map(({ solver }) => {
			run(solver, 2);
			return [...solver.pose];
		});
		expect(one).toEqual(other);
	});

	it("break into pieces that together weigh what they did", () => {
		const whole = box(2, 1, 1);
		const pieces = shatter(whole, [
			[-0.6, 0.1, 0.2],
			[0.1, -0.3, -0.2],
			[0.7, 0.2, 0.1],
		]);
		const weight = pieces.reduce((sum, { volume }) => sum + volume, 0);
		expect(pieces).toHaveLength(3);
		expect(weight).toBeCloseTo(whole.volume, 1);
	});
});

describe("whoever floats", () => {
	const typing = (seconds: number, speed: number) => {
		const him = new Hover(() => 0, CUSHION.hero).at(0, 0);
		const air = new Air();
		let farthest = 0;
		for (let i = 0; i < seconds * SECOND; i++) {
			const at = i * STEP * speed;
			him.follow(at, 0, 1, 0, speed);
			if (i % 10 === 0) him.key();
			him.step(STEP, air);
			farthest = Math.max(farthest, Math.abs(at - him.x));
		}
		return { him, farthest };
	};

	it.each([3, 6, 9])("stays with the letters at %i a second", (speed) => {
		const { him, farthest } = typing(8, speed);
		expect(farthest).toBeLessThan(3);
		expect(him.y).toBeGreaterThan(0);
	});

	it("stays above the road and comes to rest when nobody types", () => {
		const { him } = typing(3, 5);
		const air = new Air();
		let lowest = Number.POSITIVE_INFINITY;
		for (let i = 0; i < 6 * SECOND; i++) {
			him.follow(15, 0, 1, 0, 0);
			him.step(STEP, air);
			lowest = Math.min(lowest, him.y);
		}
		expect(lowest).toBeGreaterThan(-0.05);
		expect(him.x).toBeCloseTo(15, 0);
	});
});
