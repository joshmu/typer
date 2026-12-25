import { describe, expect, it } from "vitest";
import { NOUNS, WORD_LIST } from "./content";

describe("content", () => {
	it("has no two words that start alike", () => {
		expect(new Set(WORD_LIST.map((word) => word[0])).size).toBe(12);
	});

	it("begins with ten things, and has twenty four in the end", () => {
		const cast = Object.values(NOUNS).filter((noun) => !noun.fixed);
		expect(cast.filter(({ run }) => run === 1).length).toBe(10);
		expect(cast.length).toBe(24);
	});
});
