import { describe, expect, it } from "vitest";
import type { Setup } from "./ride";
import { BOSSES, LESSONS, SCENES } from "./scenes";
import { headOf, quietSetup, range, textOfLine, wander } from "./test-support";
import { UP_LIST } from "./upgrades";
import { thing } from "./world";

const SEEDS = 500;
const PARTS = 10;
const A_PART = SEEDS / PARTS;

describe("a run", () => {
	/** What came up in all the seeds together. */
	const scenes = new Set<string>();
	const upgrades = new Set<string>();
	const gaps = new Set<string>();

	// In parts, so that a slow computer does not run into the time limit of one long test.
	it.each(range(PARTS, 0).map((part) => part * A_PART + 1))(
		"reaches its last page whatever is typed, and offers the next ride (50 seeds from %i)",
		(from) => {
			for (const seed of range(A_PART, from)) {
				let wins = 0;
				const ride = wander(quietSetup(seed), (_, events) => {
					for (const event of events) {
						if (event.kind === "scene") {
							scenes.add(event.id);
						} else if (event.kind === "learnt") {
							upgrades.add(event.up);
						} else if (event.kind === "over" && event.won) {
							wins++;
						}
					}
				});
				for (const { gap } of ride.lines()) {
					gaps.add(gap.kind);
				}
				expect({ seed, wins }).toEqual({ seed, wins: 1 });
				expect(ride.next()?.saved?.finished).toBeGreaterThan(0);
			}
		},
		60_000,
	);

	it("has shown every scene, lesson, boss, upgrade and kind of gap by then", () => {
		const expected = [
			...SCENES.map(({ id }) => id),
			...LESSONS.map(({ id }) => id),
			...BOSSES.map(({ id }) => `boss: ${id}`),
		];
		expect(expected.filter((id) => !scenes.has(id))).toEqual([]);
		expect(upgrades.size).toBe(UP_LIST.length);
		expect([...gaps].sort()).toEqual(
			"again buy cast ending learn place sell word".split(" "),
		);
	});

	it("always has a real choice in a gap for words", () => {
		let withoutChoice = 0;
		let all = 0;
		for (const seed of range(120)) {
			for (const { gap } of wander(quietSetup(seed)).lines()) {
				if (gap.kind === "word") {
					all++;
					withoutChoice += gap.options.length < 2 ? 1 : 0;
				}
			}
		}
		expect(withoutChoice / all).toBeLessThan(0.002);
	}, 30_000);

	it("says only letters and spaces, and nothing too long to hold in the head", () => {
		let letters = 0;
		let count = 0;
		for (const seed of range(150)) {
			for (const line of wander(quietSetup(seed)).lines()) {
				const text = textOfLine(line);
				expect(`${text} ${line.said}`).toMatch(/^[a-z]+( [a-z]+)*$/);
				expect(text).not.toMatch(/\b(undefined|null|nan)\b/);
				expect(line.setup.length).toBeLessThanOrEqual(46);
				expect(headOf(line).length).toBeLessThanOrEqual(64);
				letters += text.length;
				count++;
			}
		}
		expect(letters / count).toBeLessThan(42);
	}, 30_000);
});

describe("every mode and every rider", () => {
	const extras: Partial<Setup>[] = [
		{ mode: "short" },
		{ mode: "blank" },
		{
			mode: "friend",
			page: {
				things: [thing("goose"), thing("moon")],
				words: ["hungry", "loud"],
			},
		},
		{ mode: "daily" },
		{ liar: true },
		{ as: "kettle" },
		{ as: "ghost" },
		{ as: "whale" },
		{ as: "snowman" },
		{ voice: 99 },
	];
	it.each(
		extras.map((extra) => [Object.entries(extra)[0].join(" "), extra] as const),
	)(
		"can be ridden to the end: %s",
		(_, extra) => {
			for (const seed of range(12)) {
				const ride = wander({ ...quietSetup(seed), ...extra });
				expect(ride.state.over).toBe("won");
			}
		},
		20_000,
	);
});

describe("speed", () => {
	it("answers a key in well under a millisecond", () => {
		let spent = 0;
		let keys = 0;
		for (const seed of range(20)) {
			const began = performance.now();
			wander(quietSetup(seed), () => {
				keys++;
			});
			spent += performance.now() - began;
		}
		expect(spent / keys).toBeLessThan(0.2);
	}, 20_000);
});
