/**
 * Where the names stand, down to the outline of every letter, in the world and
 * as a window sees it. The plain page draws its letters from this, so that they
 * lie exactly where the road's own blocks will be. No three.js in here.
 */
import {
	blockWidth,
	contours,
	type Outlines,
	type Point,
	UNIT,
} from "../road/letters";

type Vector = [x: number, y: number, z: number];
/** Across, height of the deck, towards the reader, and how large the letters
 * are. */
export type Spot = [x: number, y: number, z: number, big: number];

/** Where the first three stand. */
const FRONT: Spot[] = [
	[-19.9, 1.95, 1.3, 1.0],
	[-15.2, 1.95, -0.6, 0.96],
	[-11.7, 1.95, 0.7, 0.92],
];
/** An old length of road on its piers, high up behind them. Whoever has to be
 * won stands on it, and their name is on its front once they are. */
export const PIER = { y: 7.9, z: -5.4, x0: -29, x1: -3, step: 0.62 };
/** The names on it: how large, below its deck, in front of it, and around which
 * middle and over what width they are spread. */
const HIGH = {
	big: 0.6,
	down: 0.62,
	out: 2.0,
	middle: -16.05,
	width: 17.2,
	widestGap: 1.1,
};

/** How far the letters lean back: the road's own. */
export const LEAN = 1.0;
/** From where it is all seen, and what is looked at. */
export const EYE: Vector = [-16.3, 3.9, 14.6];
export const AT: Vector = [-16.0, 4.35, 0];

/** The angle of the lens in degrees: wider for a narrower window. */
export const lens = (aspect: number) =>
	Math.min(74, (Math.atan(Math.max(0.315, 0.5 / aspect)) * 360) / Math.PI);

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
const widthsOf = (id: string, big: number) =>
	[...id].map((letter) => blockWidth(letter) * big);

/** A place for everybody, in the order they are told. */
export function layOut(ids: readonly string[]): Map<string, Spot> {
	const spots = new Map<string, Spot>();
	ids.slice(0, FRONT.length).forEach((id, i) => {
		spots.set(id, FRONT[i]);
	});
	const high = ids.slice(FRONT.length);
	const widths = high.map((id) => sum(widthsOf(id, HIGH.big)));
	const gaps = Math.max(1, high.length - 1);
	const gap = Math.min(HIGH.widestGap, (HIGH.width - sum(widths)) / gaps);
	let x = HIGH.middle - (sum(widths) + gap * (high.length - 1)) / 2;
	high.forEach((id, i) => {
		const middle = x + widths[i] / 2;
		spots.set(id, [middle, PIER.y - HIGH.down, PIER.z + HIGH.out, HIGH.big]);
		x += widths[i] + gap;
	});
	return spots;
}

/** The middle of each letter of a name. */
export function along(id: string, [x, , , big]: Spot): number[] {
	const widths = widthsOf(id, big);
	let edge = x - sum(widths) / 2;
	return widths.map((width) => {
		edge += width;
		return edge - width / 2;
	});
}

/** The same sums as the road's shader (made/stage/blocks.ts): how the face of a
 * block lies, for a point `u` across it and `v` up from the baseline. */
const FACE = 1.16;
const FOOT = 0.31;
const RIDGE = -0.19;
const RAISE = 0.055;

/** A point on the face of a letter, in the world. `up` lifts it. */
export function face(
	x: number,
	[, y, z, big]: Spot,
	[u, v]: Point,
	up = 0,
): Vector {
	const cos = Math.cos(LEAN);
	const sin = Math.sin(LEAN);
	const down = FACE - (v + FOOT);
	return [
		x + u * big,
		y + (-sin * down + cos * RAISE) * big + up,
		z + (RIDGE + cos * down + sin * RAISE) * big,
	];
}

const minus = (a: Vector, b: Vector): Vector => [
	a[0] - b[0],
	a[1] - b[1],
	a[2] - b[2],
];
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vector, b: Vector): Vector => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vector): Vector => {
	const length = Math.hypot(...a);
	return [a[0] / length, a[1] / length, a[2] / length];
};

/** The world as a window this large sees it, in its own pixels. */
export function seenIn(
	width: number,
	height: number,
): (point: Vector) => Point {
	const ahead = unit(minus(AT, EYE));
	const right = unit(cross(ahead, [0, 1, 0]));
	const up = cross(right, ahead);
	const aspect = width / height;
	const half = Math.tan((lens(aspect) * Math.PI) / 360);
	return (point) => {
		const from = minus(point, EYE);
		const reach = dot(from, ahead) * half;
		return [
			(0.5 + (dot(from, right) / reach / aspect) * 0.5) * width,
			(0.5 - (dot(from, up) / reach) * 0.5) * height,
		];
	};
}

/** Fewer than in the picture: these are small. */
const CURVE_STEPS = 5;

/** The outline of a letter with its ink centred, in metres of the road. */
export function outline(letter: string, face?: Outlines): Point[][] {
	if (letter === " ") return [];
	const rings = contours(letter, CURVE_STEPS, face);
	const across = rings.flat().map(([x]) => x);
	const middle = (Math.min(...across) + Math.max(...across)) / 2;
	return rings.map((ring) =>
		ring.map(([x, y]): Point => [(x - middle) * UNIT, y * UNIT]),
	);
}
