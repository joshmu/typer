import { ATLAS, atlasPixels, fetchFace, glyphOf } from "./glyphs";
import { blockWidth, CHARS, UNIT } from "./letters";

/** Half grey is the edge of the ink. */
const INSIDE = 128;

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
		[" ", 0.62],
	])("of %j is %d", (ch, width) => {
		expect(blockWidth(ch)).toBeCloseTo(width, 10);
	});
});

describe.each(["game", "clear"] as const)("the %s face", (face) => {
	let pixels: Uint8Array;
	beforeAll(async () => {
		await fetchFace(face);
		pixels = atlasPixels(face);
	});

	it.each([...CHARS])("has a %j that fits on its block", (ch) => {
		const { cols, cell, span } = ATLAS;
		const index = glyphOf(ch);
		const from = Math.floor(index / cols) * cell * cols * cell;
		const inked = Array.from({ length: cell }, (_, i) => i).filter((i) => {
			const x = (index % cols) * cell + i;
			return Array.from({ length: cell }).some(
				(_, j) => pixels[from + j * cols * cell + x] > INSIDE,
			);
		});
		const width = inked[inked.length - 1] - inked[0] + 1;
		expect(width).toBeGreaterThan(0);
		expect((width * span * UNIT) / cell).toBeLessThan(blockWidth(ch));
	});
});
