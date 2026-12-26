import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/contrast";
import { INK, WORLD_INK, WORLD_PLATE } from "./world-ink";

const AA = 4.5;

describe("ink over the world", () => {
	it.each([
		["text on a plate", INK.cream, INK.dark],
		["the next letter", INK.lit, INK.dark],
		["a word on a block", INK.dark, INK.block],
		["the next letter on a block", INK.litOnBlock, INK.block],
	])("%s reads at AA", (_, ink, ground) => {
		expect(contrastRatio(ink, ground)).toBeGreaterThanOrEqual(AA);
	});

	it("text straight on the world has a dark edge, and a plate is dark", () => {
		expect(WORLD_INK).toContain(INK.cream);
		expect(WORLD_INK).toContain(`0_0_2px_${INK.dark}`);
		expect(WORLD_PLATE).toContain(`bg-[${INK.dark}]`);
	});
});
