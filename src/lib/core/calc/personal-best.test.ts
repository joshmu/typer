import { describe, expect, it } from "vitest";
import { generateWords } from "../text/words";
import {
	bestScope,
	comparePersonalBest,
	MIN_BEST_ACCURACY,
	MIN_BEST_CHARS,
	uncountedReason,
} from "./personal-best";

describe("uncountedReason", () => {
	const run = { mode: "words", afk: false, charCount: 200, accuracy: 96 };

	it("counts an ordinary run", () => {
		expect(uncountedReason(run)).toBeNull();
	});

	it("does not count a tiny run, however accurate", () => {
		expect(uncountedReason({ ...run, charCount: 21, accuracy: 100 })).toBe(
			"short",
		);
		expect(uncountedReason({ ...run, charCount: MIN_BEST_CHARS })).toBeNull();
	});

	it("counts a slow time test, which ran its full length", () => {
		// 15 seconds at 22 wpm is 28 characters
		const slow = { ...run, mode: "time", charCount: 28, accuracy: 100 };
		expect(uncountedReason(slow)).toBeNull();
		expect(uncountedReason({ ...slow, accuracy: 60 })).toBe("inaccurate");
		expect(uncountedReason({ ...slow, afk: true })).toBe("afk");
	});

	it("does not count a run mashed out with most keys wrong", () => {
		expect(uncountedReason({ ...run, accuracy: 71 })).toBe("inaccurate");
		expect(uncountedReason({ ...run, accuracy: MIN_BEST_ACCURACY })).toBeNull();
	});

	it("names a run left idle first", () => {
		expect(
			uncountedReason({ ...run, afk: true, charCount: 3, accuracy: 20 }),
		).toBe("afk");
	});

	it("still counts every ten-word test", () => {
		const lengths = Array.from({ length: 500 }, () => generateWords(10).length);
		expect(Math.min(...lengths)).toBeGreaterThanOrEqual(MIN_BEST_CHARS);
	});
});

describe("comparePersonalBest", () => {
	it("reports a new best and the margin over the old one", () => {
		expect(comparePersonalBest(92, 80, null)).toEqual({
			kind: "new",
			delta: 12,
			previous: 80,
		});
	});

	it("holds the old best when the result ties or falls short", () => {
		expect(comparePersonalBest(80, 80, null)).toEqual({
			kind: "held",
			best: 80,
		});
		expect(comparePersonalBest(70, 80, null)).toEqual({
			kind: "held",
			best: 80,
		});
	});

	it("marks the first counted result in a mode", () => {
		expect(comparePersonalBest(60, null, null)).toEqual({ kind: "first" });
	});

	it("never compares a run that does not count, however fast", () => {
		for (const reason of ["afk", "short", "inaccurate"] as const) {
			expect(comparePersonalBest(150, 80, reason)).toEqual({
				kind: "uncounted",
				reason,
			});
		}
	});

	it("has nothing to say about a zero result with no history", () => {
		expect(comparePersonalBest(0, null, null)).toEqual({ kind: "none" });
	});
});

describe("bestScope", () => {
	it("compares time tests of the same length", () => {
		expect(bestScope({ type: "time", seconds: 30 })).toEqual({
			mode: "time",
			duration: 30,
		});
	});

	it("compares words tests of the same count and quotes of the same length", () => {
		expect(bestScope({ type: "words", count: 25 })).toEqual({
			mode: "words",
			option: "25",
		});
		expect(bestScope({ type: "quote", length: "short" })).toEqual({
			mode: "quote",
			option: "short",
		});
	});

	it("has no best for book, custom and zen", () => {
		expect(bestScope({ type: "book", bookId: "a/b", chapterIndex: 0 })).toBe(
			null,
		);
		expect(bestScope({ type: "custom" })).toBeNull();
		expect(bestScope({ type: "zen" })).toBeNull();
	});
});
