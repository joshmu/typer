/** The alphabet: which letters there are, how wide they stand, and their
 * outlines. Plain numbers, so that a page can draw them before three.js. */
import { OUTLINES as GAME } from "./faces/game";

export type Point = [x: number, y: number];

/** A letter in font units, from the baseline and the left. In its path a curve
 * gives its end before its control point. */
export interface Outline {
	left: number;
	right: number;
	path: string;
}
export type Outlines = Record<string, Outline>;

/** World size of one font unit. A tall letter is about 0.76 high and a small
 * one 0.56. */
export const UNIT = 0.00075;

/** Every character the road can show. */
export const CHARS = "abcdefghijklmnopqrstuvwxyz'-,.!?";

/** How wide the ink of each is, in font units. The road is laid by these, so
 * every face is cut to them, and none of them moves a block. */
const INK: Record<string, number> = {
	a: 700,
	b: 722,
	c: 751.390625,
	d: 722,
	e: 708,
	f: 424,
	g: 724,
	h: 669,
	i: 200,
	j: 296,
	k: 688.890625,
	l: 389,
	m: 1065,
	n: 669,
	o: 764,
	p: 722,
	q: 722,
	r: 431.9375,
	s: 681,
	t: 412,
	u: 668,
	v: 740.28125,
	w: 1056.953125,
	x: 738.890625,
	y: 738.890625,
	z: 663.890625,
	"'": 192,
	"-": 386.109375,
	",": 206,
	".": 206,
	"!": 204,
	"?": 686,
};
/** Between two words. */
const GAP = 0.62;
/** Never too thin to look like something that can be stood on. */
const NARROWEST = 0.4;
/** Round the ink on its block, both sides together. */
const MARGIN = 0.2;

/** Width of the block under a letter. */
export function blockWidth(ch: string): number {
	if (ch === " ") return GAP;
	return Math.max(NARROWEST, (INK[ch] ?? 0) * UNIT + MARGIN);
}

/** The outline of a letter as rings of short straight runs, in font units. A
 * curve becomes `steps` of them. */
export function contours(
	ch: string,
	steps = 6,
	outlines: Outlines = GAME,
): Point[][] {
	const tokens = (outlines[ch]?.path ?? "").split(" ");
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
	return found.map(withoutRepeats);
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

/** Outlines end on the point they began at, and some stop on the way, which
 * would give edges of no length. */
const withoutRepeats = (contour: Point[]): Point[] =>
	contour.filter(([x, y], i) => {
		const [nextX, nextY] = contour[(i + 1) % contour.length];
		return x !== nextX || y !== nextY;
	});
