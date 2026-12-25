// @vitest-environment node
import { describe, expect, it } from "vitest";
import { STUFFS } from "./format";
import { CAST } from "./natures";
import { REACH } from "./rider/strides";
import { readBody } from "./testing";

const MOODS = ["idle", "hungry", "asleep", "kind", "loud", "frozen", "wet"];
const ACTS = [
	"notice",
	"become",
	"met",
	"strain",
	"eat",
	"wake",
	"leave",
	"cheer",
];

describe.each(Object.keys(CAST))("the file of the %s", (noun) => {
	const baked = readBody(noun);

	it("has bones that hang together", () => {
		expect(baked.name).toBe(noun);
		expect(baked.bones.length).toBeGreaterThan(0);
		baked.bones.forEach(({ parent }, i) => {
			expect(parent).toBeGreaterThanOrEqual(-1);
			expect(parent).not.toBe(i);
			expect(parent).toBeLessThan(baked.bones.length);
		});
		expect(baked.bones.some(({ parent }) => parent < 0)).toBe(true);
		expect(baked.mouthBone).toBeGreaterThanOrEqual(0);
	});

	it("has every mood and every act, and numbers for all of them", () => {
		// something wet by nature need not show that it is
		const moods =
			CAST[noun].natural.water > 0 && !baked.clips.wet
				? MOODS.filter((mood) => mood !== "wet")
				: MOODS;
		expect(Object.keys(baked.clips)).toEqual(
			expect.arrayContaining([...moods, ...ACTS]),
		);
		for (const mood of moods) {
			expect(baked.clips[mood].loop).toBe(true);
		}
		for (const act of ACTS) {
			expect(baked.clips[act].loop).toBe(false);
		}
		let numbers = 0;
		for (const { tracks } of Object.values(baked.clips)) {
			for (const [bone, kind, rows, start] of tracks) {
				expect(bone).toBeLessThan(baked.bones.length);
				expect(start).toBe(numbers);
				numbers += rows * (kind === 0 ? 4 : 3);
			}
		}
		expect(numbers).toBe(baked.track.length);
	});

	it("has a skin of flesh, of paper and of iron, and a block of ice", () => {
		for (const stuff of STUFFS) {
			const { geometry, worn, wide, body } = baked.skins[stuff];
			const index = geometry.index;
			const points = geometry.attributes.position.count;
			expect(body).toBeGreaterThan(300);
			expect(index?.count).toBe(worn + body + wide + worn);
			const last = index ? Math.max(...index.array) : Number.NaN;
			expect(last).toBeLessThan(points);
		}
		expect(baked.ice.attributes.position.count).toBeGreaterThan(300);
	});

	it("stays under 12,000 triangles in every skin", () => {
		const { flesh, iron, paper } = baked.skins;
		for (const { worn, body } of [flesh, iron, paper]) {
			expect((worn + body) / 3).toBeLessThan(12_000);
		}
	});
});

it("gives the rider a clip for every way of going", () => {
	const { clips } = readBody("me");
	expect(Object.keys(clips)).toEqual(
		expect.arrayContaining([...Object.keys(REACH), "hop", "stumble"]),
	);
});

it("gives the end the clips that make it come", () => {
	const { clips } = readBody("end");
	expect(Object.keys(clips)).toEqual(
		expect.arrayContaining([
			"crawl",
			"loom",
			"pull",
			"listen",
			"stagger",
			"win",
			"swallow",
		]),
	);
});
