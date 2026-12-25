import { createHash } from "node:crypto";
import {
	ATLAS,
	atlasPixels,
	blockWidth,
	CHARS,
	disposeGlyphAtlas,
	glyphAtlas,
	glyphOf,
} from "./glyphs";

describe("glyphOf", () => {
	it("gives every character a cell of its own in the atlas", () => {
		const cells = [...CHARS].map(glyphOf);
		expect(new Set(cells).size).toBe(CHARS.length);
		expect(Math.max(...cells)).toBeLessThan(ATLAS.cols * ATLAS.rows);
	});

	it("has no cell for a space", () => {
		expect(glyphOf(" ")).toBe(-1);
	});
});

describe("blockWidth", () => {
	it.each([
		["a", 0.725],
		["i", 0.4],
		["j", 0.422],
		["l", 0.49175],
		["m", 0.99875],
		["w", 0.99271484375],
		["'", 0.4],
		["?", 0.7145],
		[" ", 0.4],
	])("of %j is %d", (ch, width) => {
		expect(blockWidth(ch)).toBeCloseTo(width, 10);
	});
});

describe("the atlas", () => {
	it("draws every letter as it always was", () => {
		const hash = createHash("sha256").update(atlasPixels()).digest("hex");
		expect(hash).toBe(
			"ba450bc50c27b11c0b693010d7b112d466f35c55fd80e657cfaaf72eca560196",
		);
	});

	it("is made once, and can be used again after its texture is freed", () => {
		const atlas = glyphAtlas();
		const freed = vi.fn();
		atlas.addEventListener("dispose", freed);
		disposeGlyphAtlas();
		expect(freed).toHaveBeenCalledOnce();
		expect(glyphAtlas()).toBe(atlas);
	});
});
