import { describe, expect, it } from "vitest";
import { applyKeystroke } from "../engine/process-keystroke";
import { createTypingState } from "../types/test-fixtures";
import { calculateCharBreakdown } from "./breakdown";

function typed(text: string, keys: string[]) {
	const state = createTypingState(text, {
		mode: { type: "time", seconds: 15 },
	});
	keys.forEach((key, i) => {
		applyKeystroke(state, key, 1000 + i);
	});
	return state;
}

describe("calculateCharBreakdown", () => {
	it("counts correct and incorrect characters", () => {
		const result = calculateCharBreakdown(typed("abc", ["a", "b", "x"]));
		expect(result).toEqual({
			correct: 2,
			incorrect: 1,
			missed: 0,
			extra: 0,
			total: 3,
		});
	});

	it("never counts untyped text after the cursor as missed", () => {
		const state = typed("the quick brown fox jumps", ["t", "h", "x"]);
		const result = calculateCharBreakdown(state);
		expect(result.missed).toBe(0);
		expect(result.total).toBe(3);
	});

	it("is empty before anything is typed", () => {
		expect(calculateCharBreakdown(typed("hello world", []))).toEqual({
			correct: 0,
			incorrect: 0,
			missed: 0,
			extra: 0,
			total: 0,
		});
	});

	it("does not count backspaced characters", () => {
		const state = typed("abc", ["a", "b", "Backspace"]);
		expect(calculateCharBreakdown(state)).toMatchObject({
			correct: 1,
			missed: 0,
			total: 1,
		});
	});

	it("counts the letters an early Space skipped as missed", () => {
		const state = typed("abcd ef", ["a", " ", "e"]);
		expect(calculateCharBreakdown(state)).toEqual({
			correct: 2,
			incorrect: 1,
			missed: 3,
			extra: 0,
			total: 6,
		});
	});

	it("counts letters typed where the space belongs as extra", () => {
		const state = typed("ab cd", ["a", "b", "b", "x", " ", "c"]);
		expect(calculateCharBreakdown(state)).toEqual({
			correct: 4,
			incorrect: 0,
			missed: 0,
			extra: 2,
			total: 6,
		});
	});

	it("does not count extras that were erased", () => {
		const state = typed("ab cd", ["a", "b", "x", "Backspace", " "]);
		expect(calculateCharBreakdown(state)).toMatchObject({ extra: 0, total: 3 });
	});

	it("counts the whole text once every word is typed", () => {
		const state = typed("ab c", ["a", "b", " ", "c"]);
		expect(calculateCharBreakdown(state)).toMatchObject({
			correct: 4,
			total: 4,
		});
	});
});
