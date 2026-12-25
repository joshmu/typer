// @vitest-environment node
import { describe, expect, it } from "vitest";
import { NOUNS } from "../../ride/content";
import { FILES } from "./files";
import { needs } from "./needs";

const KB = 1024;
const MB = 1024 * KB;
const bytesOf = (names: string[]) =>
	names.reduce((sum, name) => sum + FILES[name][1], 0);

describe("who a run needs", () => {
	it("begins with the rider, the end and whoever is in the first line of page one", () => {
		expect(needs(1).now).toEqual(["me", "end", "wolf"]);
	});

	it("then has the rest of page one, and nobody twice", () => {
		const { now, soon, later } = needs(1);
		expect(soon.length).toBeGreaterThan(0);
		const all = [...now, ...soon, ...later];
		expect(new Set(all).size).toBe(all.length);
	});

	it.each([1, 2, 3, 5, 9])("has everybody who can turn up in run %i", (run) => {
		const { now, soon, later } = needs(run);
		const all = [...now, ...soon, ...later];
		for (const [noun, { run: first, fixed }] of Object.entries(NOUNS)) {
			if (fixed || first <= run) {
				expect(all).toContain(noun);
			}
		}
		for (const name of all) {
			expect(FILES).toHaveProperty(name);
		}
	});

	it("puts those of the first places before the others", () => {
		const { later } = needs(1, ["page one"], ["harbour"]);
		expect(later.indexOf("whale")).toBeLessThan(later.indexOf("chair"));
	});
});

describe("what it costs to fetch them", () => {
	it("is at most 700 KB before the first key of the first run", () => {
		expect(bytesOf(needs(1).now)).toBeLessThanOrEqual(700 * KB);
	});

	it("is at most 2.6 MB for a first run in all", () => {
		const { now, soon, later } = needs(1);
		expect(bytesOf([...now, ...soon, ...later])).toBeLessThanOrEqual(2.6 * MB);
	});

	it("is at most 4.8 MB for everybody", () => {
		expect(bytesOf(Object.keys(FILES))).toBeLessThanOrEqual(4.8 * MB);
	});
});
