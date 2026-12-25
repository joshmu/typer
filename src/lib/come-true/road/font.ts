/** The letters' outlines, under the names that made/road/glyphs.ts reads. */
import { OUTLINES } from "./glyph-outlines";

const glyphs = Object.fromEntries(
	Object.entries(OUTLINES).map(([letter, { left, right, path }]) => [
		letter,
		{ ha: right, x_min: left, x_max: right, o: path },
	]),
);

export default { glyphs };
