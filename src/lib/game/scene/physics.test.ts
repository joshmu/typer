// @vitest-environment node
import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { Air } from "../made/physics/air";
import { CUSHION, Hover } from "../made/physics/hover";
import { box, shatter } from "../made/physics/hull";
import { Physics } from "../made/physics/index";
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

describe("what somebody runs over", () => {
	it("is not driven before him, however fast he comes", () => {
		const solver = new Solver(flat, 8);
		const stone = solver.add({ hull: box(1, 1, 1), at: [4, 0.5, 0] });
		const turn = [0, 0, 0, 1] as const;
		const body = solver.add({
			hull: box(3, 3, 3),
			at: [0, 1.5, 0],
			driven: true,
		});
		let fastest = 0;
		for (let i = 1; i <= SECOND; i++) {
			solver.drive(body, (25 * i) / SECOND, 1.5, 0, ...turn);
			solver.step(STEP);
			fastest = Math.max(fastest, solver.move[stone * 6]);
		}
		expect(solver.pose[body * 7]).toBeCloseTo(25, 1);
		expect(fastest).toBeLessThan(10);
	});
});

describe("what is loose", () => {
	/** A lens beside the road, the rider under it on the left, and the words. */
	const camera = new PerspectiveCamera(40, 1.6, 0.1, 500);
	camera.position.set(4, 3, 20);
	camera.lookAt(4, 1, 0);
	camera.updateMatrixWorld();
	const rider = new Vector3(0, 1.5, 0);
	const letters = [1, 2, 3, 4, 5, 6, 7].map((x) => new Vector3(x, 0, 0.5));

	/** Throws stones from here and there at the lens, and says how often one was
	 * between it and the rider or a letter. */
	function throwStones(isHeld: boolean): number {
		const physics = new Physics(null, () => -5);
		let before = 0;
		for (let i = 0; i < 4 * SECOND; i++) {
			if (i % 10 === 0) {
				const side = (i / 10) % 5;
				const from = [side * 3 - 4, 3 - side, -1] as const;
				physics.lump("stone", ...from, 4 - side, 5, 14);
			}
			physics.update(STEP, i * STEP, 0, 0, 0);
			const { sight, solid } = physics;
			sight.look(camera);
			for (const seen of [rider, ...letters]) sight.keep(seen, 0.4);
			if (isHeld) physics.clear_();
			for (const body of physics.bodies) {
				const at = new Vector3().fromArray(solid.pose, body * 7);
				const far = camera.position.distanceTo(at);
				at.project(camera);
				const hides = [rider, ...letters].some((seen) => {
					const { x, y } = seen.clone().project(camera);
					const isNearer = far < camera.position.distanceTo(seen) - 1;
					return isNearer && Math.hypot(at.x - x, at.y - y) < 0.05;
				});
				if (hides) before++;
			}
		}
		return before;
	}

	it("comes before the rider and the next letters if nothing holds it", () => {
		expect(throwStones(false)).toBeGreaterThan(0);
	});

	it("never does, whatever threw it", () => {
		expect(throwStones(true)).toBe(0);
	});
});
