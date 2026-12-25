/** The alphabet: which letters there are, how wide they stand, and their
 * outlines. Plain numbers, so that a page can draw them before three.js. */
import { OUTLINES } from "./glyph-outlines";

export type Point = [x: number, y: number];

/** World size of one font unit. A tall letter is about 0.76 high and a small
 * one 0.56. */
export const UNIT = 0.00075;

/** Every character the road can show. */
export const CHARS = "abcdefghijklmnopqrstuvwxyz'-,.!?";

/** Between two words. */
const GAP = 0.62;
/** Never too thin to look like something that can be stood on. */
const NARROWEST = 0.4;
/** Round the ink on its block, both sides together. */
const MARGIN = 0.2;

/** Width of the block under a letter. */
export function blockWidth(ch: string): number {
	if (ch === " ") return GAP;
	const outline = OUTLINES[ch];
	if (!outline) return NARROWEST;
	return Math.max(NARROWEST, (outline.right - outline.left) * UNIT + MARGIN);
}

/** The outline of a letter as rings of short straight runs, in font units. A
 * curve becomes `steps` of them. */
export function contours(ch: string, steps = 6): Point[][] {
	const tokens = (OUTLINES[ch]?.path ?? "").split(" ");
	const found: Point[][] = [];
	let at: Point = [0, 0];
	let i = 0;
	const point = (): Point => [Number(tokens[i++]), Number(tokens[i++])];
	while (i < tokens.length) {
		const command = tokens[i++];
		if (command === "m") {
			at = point();
			found.push([at]);
		} else if (command === "l") {
			at = point();
			found[found.length - 1].push(at);
		} else if (command === "q") {
			const end = point();
			const control = point();
			found[found.length - 1].push(...curve(at, control, end, steps));
			at = end;
		}
	}
	return found.map(withoutRepeatedEnd);
}

/** Points along a quadratic curve, leaving out the first. */
const curve = (from: Point, control: Point, to: Point, steps: number) =>
	Array.from({ length: steps }, (_, step): Point => {
		const u = (step + 1) / steps;
		const v = 1 - u;
		return [
			v * v * from[0] + 2 * v * u * control[0] + u * u * to[0],
			v * v * from[1] + 2 * v * u * control[1] + u * u * to[1],
		];
	});

/** Outlines end on the point they began at, which would give an edge of no
 * length. */
function withoutRepeatedEnd(contour: Point[]): Point[] {
	const first = contour[0];
	const last = contour[contour.length - 1];
	return Math.hypot(first[0] - last[0], first[1] - last[1]) < 1
		? contour.slice(0, -1)
		: contour;
}
