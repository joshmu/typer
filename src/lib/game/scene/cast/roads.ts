import * as THREE from "three";
import type { Baked } from "./format";
import type { Door } from "./nature";

export type Curve = THREE.Curve<THREE.Vector3>;
type Line = [x: number, y: number][];

/** The steepest a road over a body may be. */
const SLOPE = 0.62;

const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const curveThrough = (points: THREE.Vector3[]): Curve =>
	new THREE.CatmullRomCurve3(points, false, "centripetal");

const endsOf = (line: Line) => {
	const along = line.map(([x]) => x);
	return { start: Math.min(...along), end: Math.max(...along) };
};

/** The lowest road that clears every point of the body and is never too steep. `unit`: one unit of the file in the world. */
export function roadOver(line: Line, unit: number): Curve {
	const { start, end } = endsOf(line);
	const width = end - start;
	const top = Math.max(...line.map(([, y]) => y));
	const from = start - top / SLOPE - 0.4;
	const to = end + top / SLOPE + 0.4;
	const steps = Math.max(14, Math.min(40, Math.round((to - from) / 0.55)));
	const heights: number[] = [];
	for (let i = 0; i <= steps; i++) {
		const x = from + ((to - from) * i) / steps;
		const needed = line.map(
			([px, py]) =>
				py +
				0.05 +
				0.03 * unit -
				SLOPE * Math.max(0, Math.abs(x - px) - (width / steps) * 0.6),
		);
		heights.push(Math.max(0, ...needed));
	}
	// round off the corners, but never by going lower
	for (let round = 0; round < 2; round++) {
		const was = heights.slice();
		for (let i = 1; i < steps; i++) {
			heights[i] = Math.max(was[i], (was[i - 1] + was[i] + was[i + 1]) / 3);
		}
	}
	return curveThrough(
		heights.map((y, i) => at(from + ((to - from) * i) / steps, y, 0)),
	);
}

/** Bends in from the road to the door, goes through, and bends back. */
export function roadThroughDoor(
	{ path }: Door,
	turn: number,
	unit: number,
): Curve {
	const cos = Math.cos(turn);
	const sin = Math.sin(turn);
	const inside = path.map(([x, y, z]) =>
		at((x * cos + z * sin) * unit, y * unit, (-x * sin + z * cos) * unit),
	);
	const first = inside[0];
	const last = inside[inside.length - 1];
	const lead = 0.7 * unit;
	return curveThrough([
		at(first.x - lead * 1.6, 0, 0),
		at(first.x - lead * 0.8, 0, first.z * 0.62),
		...inside,
		at(last.x + lead * 0.8, 0, last.z * 0.62),
		at(last.x + lead * 1.6, 0, 0),
	]);
}

/** Straight on, for a body that tears in two. */
export function roadThroughPaper(line: Line): Curve {
	const { start, end } = endsOf(line);
	return curveThrough([
		at(start - 0.8, 0, 0),
		at(start, 0, 0),
		at((start + end) / 2, 0, 0),
		at(end, 0, 0),
		at(end + 0.8, 0, 0),
	]);
}

/** Round the front of it, on the reader's side. */
export function roadAlong(line: Line, baked: Baked, unit: number): Curve {
	const { start, end } = endsOf(line);
	const width = end - start;
	const cos = Math.cos(baked.turn);
	const sin = Math.sin(baked.turn);
	const { min, max } = baked.box;
	let front = 0;
	for (const x of [min.x, max.x]) {
		for (const z of [min.z, max.z]) {
			front = Math.max(front, (-x * sin + z * cos) * unit);
		}
	}
	// the corners of the box are further out than any skin on a body that stands askew
	const depth = (max.z - min.z) * baked.scale;
	const likely = (depth * unit) / baked.scale / 2 + 0.6 + sin * width * 0.3;
	const out = Math.min(front, likely) + 0.7;
	return curveThrough([
		at(start - 1.6, 0, 0),
		at(start - 0.3, 0, out * 0.72),
		at((start * 2 + end) / 3, 0, out),
		at((start + end * 2) / 3, 0, out),
		at(end + 0.3, 0, out * 0.72),
		at(end + 1.6, 0, 0),
	]);
}
