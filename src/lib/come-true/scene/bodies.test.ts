// @vitest-environment node
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import type { Act, State } from "../contract";
import { End } from "../made/bodies/end";
import { AXES } from "../made/rules/content";
import type { Told } from "./bodies";
import { natural, scaleOf } from "./cast";
import { CREATURES } from "./creatures";
import { RIDERS } from "./riders";

/**
 * What every body has to do, whoever it is. A new one is held to all of this as
 * soon as it has its line in creatures.ts or riders.ts.
 */
const TRIANGLES = { creature: 36_000, rider: 45_000, end: 42_000 };
/** Shaping one takes a second or two of work, and more on a busy machine. */
const PATIENCE = 60_000;
const STEP = 1 / 60;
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
		expect(trianglesOf(mesh)).toBeLessThan(TRIANGLES.creature);
	});

	it("stands on the ground, about as large as it says", () => {
		const { min, max } = new THREE.Box3().setFromObject(
			inState({ ...natural(noun), size: 0 }).root,
			true,
		);
		expect(min.y).toBeGreaterThan(-0.4);
		expect(min.y).toBeLessThan(0.3);
		expect(max.y).toBeLessThan(body.bounds.height * 2.2);
	});

	it.each(AXES)("looks different at the two ends of its %s", (axis) => {
		const [low, high] = [-2, 2].map((value) => {
			const one = inState({ ...natural(noun), [axis]: value });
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

describe.each(RIDERS)("$name", (kind) => {
	it(
		"can be drawn, hurried, tripped and robbed",
		() => {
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
