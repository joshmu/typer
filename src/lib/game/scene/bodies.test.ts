// @vitest-environment node
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import type { Act, State } from "../contract";
import { End } from "../made/bodies/end";
import { AXES, NOUNS, PLACES } from "../made/rules/content";
import { HEROES } from "../made/rules/paths";
import { BOSSES } from "../made/rules/scenes";
import { type Thing, tell } from "../made/rules/world";
import { PLACES as STAGED } from "../made/stage/places";
import { WHO } from "../made/stage/who";
import type { Told } from "./bodies";
import { borrow, foot, natural, scaleOf } from "./cast";
import { CREATURES } from "./creatures";
import { fetchRider, RIDERS } from "./riders";

/**
 * What every body has to do, whoever it is. A new one is held to all of this as
 * soon as it has its line in creatures.ts or riders.ts.
 */
const TRIANGLES = { creature: 36_000, rider: 45_000, end: 42_000 };
/** The hill is all there is to see while he is on it, and it is never one of
 * several. */
const HILL = 40_000;
/** Shaping one takes a second or two of work, and more on a busy machine. */
const PATIENCE = 60_000;
const STEP = 1 / 60;
/** Bodies breathe and sway, so a little more room than they were measured at,
 * and a few points of a rag, a string or a tail may still be out of it. */
const LEEWAY = 0.5;
const STRAYS = 0.04;
/** The road lies on these and not beside them, so they may reach as far as they
 * like, but not up through the road. */
const CARRY_THE_ROAD = ["hill", "bridge"];
/** A blade of grass between two letters hides neither. */
const SPECKS = 0.0005;
/** Half as wide as the letters stand. */
const LETTERS = 0.6;
const ACTS: Act[] = ["arrive", "notice", "become", "met", "strain", "cheer"];

const meshOf = (root: THREE.Object3D) => {
	const found: THREE.SkinnedMesh[] = [];
	root.traverse((one) => {
		if ((one as THREE.SkinnedMesh).isSkinnedMesh) {
			found.push(one as THREE.SkinnedMesh);
		}
	});
	return found[0];
};
const trianglesOf = ({ geometry }: THREE.Mesh) =>
	(geometry.index ?? geometry.getAttribute("position")).count / 3;

function expectSound(mesh: THREE.SkinnedMesh) {
	for (const [name, attribute] of Object.entries(mesh.geometry.attributes)) {
		const isSound = (attribute.array as Float32Array).every(Number.isFinite);
		expect(isSound, name).toBe(true);
	}
	const { length } = mesh.skeleton.bones;
	const indices = mesh.geometry.getAttribute("skinIndex").array;
	expect(Math.max(...new Set(indices))).toBeLessThan(length);
}

/** Every point of a body where it is drawn. */
function pointsOf(root: THREE.Object3D): THREE.Vector3[] {
	root.updateMatrixWorld(true);
	const mesh = meshOf(root);
	const { count } = mesh.geometry.getAttribute("position");
	return Array.from({ length: count }, (_, i) =>
		mesh
			.getVertexPosition(i, new THREE.Vector3())
			.applyMatrix4(mesh.matrixWorld),
	);
}

/** How high the road lies over somebody, by the line of his back. */
function backAt(noun: string, x: number): number {
	const { ridge } = foot(noun);
	const after = ridge.findIndex(([at]) => at >= x);
	if (after < 1) return 0;
	const [[x0, y0], [x1, y1]] = ridge.slice(after - 1, after + 1);
	return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

/** Every bone in the world, as one list of numbers. */
function pose(root: THREE.Object3D): number[] {
	root.updateMatrixWorld(true);
	return meshOf(root).skeleton.bones.flatMap(
		({ matrixWorld }) => matrixWorld.elements,
	);
}
const live = (body: { update(dt: number): void }, seconds: number) => {
	for (let t = 0; t < seconds; t += STEP) body.update(STEP);
};

/** All that the shader is told of a body. */
const lookOf = (body: Told): number[] =>
	Object.values(
		(body as unknown as { skin: THREE.ShaderMaterial["uniforms"] }).skin,
	).flatMap(({ value }) =>
		typeof value === "number" ? [value] : (value?.toArray?.() ?? []),
	);

describe("whatever a ride can name can be seen", () => {
	const drawn = [...Object.keys(CREATURES), "end"];

	it("everybody the story tells of, with nobody left out", () => {
		const unseen = Object.keys(NOUNS).filter((id) => !drawn.includes(id));
		expect(unseen).toEqual([]);
	});

	it("every boss, and whoever comes with one", () => {
		const met = BOSSES.flatMap(({ id, beats }) => [
			id,
			// one letter stands for whoever the ride picks
			...beats.flatMap(({ brings = [] }) => brings.filter((n) => n.length > 1)),
		]);
		expect(met.filter((id) => !drawn.includes(id))).toEqual([]);
	});

	it("every place", () => {
		expect(Object.keys(STAGED).sort()).toEqual(Object.keys(PLACES).sort());
	});

	it("every hero", () => {
		const seen = WHO.map(({ rule }) => rule).sort();
		expect(seen).toEqual(Object.keys(HEROES).sort());
	});
});

describe.each(Object.keys(CREATURES))("the %s", (noun) => {
	let create: () => Told;
	let body: Told;
	beforeAll(async () => {
		create = await CREATURES[noun]();
		body = create();
	}, PATIENCE);

	const inState = (state: State) => {
		const one = create();
		one.set(state, true);
		live(one, 1);
		return one;
	};

	it("is made of numbers that a card can draw, and not too many", () => {
		const mesh = meshOf(body.root);
		expectSound(mesh);
		const most = noun === "hill" ? HILL : TRIANGLES.creature;
		expect(trianglesOf(mesh)).toBeLessThan(most);
	});

	it("keeps to the room that the road leaves for it", () => {
		const { root } = inState({ ...natural(noun), size: 0 });
		const { x0, x1, z0, z1, h } = foot(noun);
		// what is under the ground is in nobody's way
		const points = pointsOf(root).filter(({ y }) => y > -LEEWAY);
		if (CARRY_THE_ROAD.includes(noun)) {
			const through = points.filter(
				({ x, y, z }) =>
					x > x0 &&
					x < x1 &&
					Math.abs(z) < LETTERS &&
					y > backAt(noun, x) + LEEWAY,
			);
			expect(through.length / points.length).toBeLessThan(SPECKS);
			return;
		}
		const room = new THREE.Box3(
			new THREE.Vector3(x0, 0, z0),
			new THREE.Vector3(x1, h, z1),
		).expandByScalar(LEEWAY);
		const out = points.filter((point) => !room.containsPoint(point));
		expect(out.length / points.length).toBeLessThan(STRAYS);
	});

	it.each(AXES)("looks different after either word for its %s", (axis) => {
		const [low, high] = ([-1, 1] as const).map((dir) => {
			const told = { ...natural(noun) } as Thing;
			tell(told, [axis, dir]);
			const one = inState(told);
			return [...pose(one.root), ...lookOf(one)];
		});
		expect([...low, ...high].every(Number.isFinite)).toBe(true);
		const most = Math.max(...low.map((x, i) => Math.abs(x - high[i])));
		expect(most).toBeGreaterThan(0.1);
	});

	it.each(ACTS)("can %s and stay in one piece", (act) => {
		const one = inState(natural(noun));
		one.act(act);
		live(one, 2);
		expect(pose(one.root).every(Number.isFinite)).toBe(true);
	});

	it("grows by the steps that the road is laid for", () => {
		const drawn = [-1, 0, 1, 2].map((size) => {
			const { root } = inState({ ...natural(noun), size });
			return new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
		});
		const heights = drawn.map(({ y }) => y);
		expect(heights).toEqual(heights.toSorted((a, b) => a - b));
		expect(scaleOf({ ...natural(noun), size: 0 })).toBe(1);
	});
});

describe.each(RIDERS)("%s", (id) => {
	it(
		"can be drawn, hurried, tripped and robbed",
		async () => {
			const kind = await fetchRider(id);
			const rider = kind.make();
			const mesh = meshOf(rider.root);
			expectSound(mesh);
			expect(trianglesOf(mesh)).toBeLessThan(TRIANGLES.rider);
			rider.speed = 5;
			for (let i = 0; i < 120; i++) {
				if (i % 9 === 0) rider.tap?.(true, "a", i / 9);
				if (i === 60) rider.stumble();
				rider.update(STEP);
			}
			expect(pose(rider.root).every(Number.isFinite)).toBe(true);
			expect(rider.hat).toBeTruthy();
			expect(trianglesOf(kind.taken())).toBeGreaterThan(10);
		},
		PATIENCE,
	);
});

describe("the end", () => {
	it(
		"gives back what it was drawn with once it has stood in the road",
		() => {
			const front = borrow("end");
			const { material, customDepthMaterial } = meshOf(front.root);
			const gone: THREE.Material[] = [];
			const worn = [material, customDepthMaterial] as THREE.Material[];
			for (const one of worn) {
				one.addEventListener("dispose", () => gone.push(one));
			}
			front.dispose();
			expect(gone).toHaveLength(2);
		},
		PATIENCE,
	);

	it(
		"pulls itself along the road by its hands",
		() => {
			const end = new End();
			const mesh = meshOf(end.root);
			expectSound(mesh);
			expect(trianglesOf(mesh)).toBeLessThan(TRIANGLES.end);
			const straight = (s: number, out: THREE.Vector3) => {
				out.set(s, 0, 0);
				return 0;
			};
			const landed: number[] = [];
			end.slam = (s) => landed.push(s);
			const prey = new THREE.Vector3(20, 1, 0);
			for (let i = 0; i < 240; i++) {
				end.update(STEP, straight, i * STEP * 4, prey, 0.5);
			}
			expect(pose(end.root).every(Number.isFinite)).toBe(true);
			expect(landed.length).toBeGreaterThan(1);
			expect(landed).toEqual(landed.toSorted((a, b) => a - b));
		},
		PATIENCE,
	);
});
