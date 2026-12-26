/**
 * Whether anything that is loose, thrown or fallen has come between the lens
 * and what has to be seen. Worked out from the corners of every piece, in
 * every frame, whatever the rule in made/physics thinks it has done.
 */
import * as THREE from "three";
import type { Stage } from "../made/stage/stage";
import type { InTheWay } from "./contract";

/** Nearer to the lens than this nothing is drawn. */
const NEAR = 0.15;
/** A piece at the height of a letter or beside the rider is not before them. */
const BEFORE = 0.4;
/** Where on the rider to look, in world units over his feet. */
const HEIGHTS = [0.3, 0.8, 1.3, 1.8];
/** Where along a letter, as shares of its width. */
const ACROSS = [-0.25, 0, 0.25];
/** Smaller than this, before nobody, is not worth a word. */
const SMALL = 0.03;

type Flat = [x: number, y: number];
interface Looked {
	/** Whose place this is: a letter's id, or the rider. */
	of: number | "rider";
	at: Flat;
	far: number;
}

const turn = (o: Flat, a: Flat, b: Flat) =>
	(a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

/** Half of the outline round some points, from left to right or back. */
function halfRound(points: Flat[]): Flat[] {
	const round: Flat[] = [];
	for (const point of points) {
		while (
			round.length > 1 &&
			turn(round[round.length - 2], round[round.length - 1], point) <= 0
		) {
			round.pop();
		}
		round.push(point);
	}
	return round.slice(0, -1);
}

/** The outline round some points, against the clock. */
function outlineOf(points: Flat[]): Flat[] {
	const sorted = points.toSorted((a, b) => a[0] - b[0] || a[1] - b[1]);
	return [...halfRound(sorted), ...halfRound(sorted.toReversed())];
}

const isInside = (outline: Flat[], at: Flat) =>
	outline.every((a, i) => turn(a, outline[(i + 1) % outline.length], at) >= 0);

/** What is left of an outline where `side` is above nothing. */
function cut(outline: Flat[], side: (at: Flat) => number): Flat[] {
	return outline.flatMap((a, i) => {
		const b = outline[(i + 1) % outline.length];
		const [from, to] = [side(a), side(b)];
		const kept: Flat[] = from >= 0 ? [a] : [];
		if (from >= 0 === to >= 0) return kept;
		const share = from / (from - to);
		const edge: Flat = [
			a[0] + (b[0] - a[0]) * share,
			a[1] + (b[1] - a[1]) * share,
		];
		return [...kept, edge];
	});
}

/** The share of the picture inside an outline that is told from -1 to 1. */
function shareOf(outline: Flat[]): number {
	const sides = [
		([x]: Flat) => x + 1,
		([x]: Flat) => 1 - x,
		([, y]: Flat) => y + 1,
		([, y]: Flat) => 1 - y,
	];
	const shown = sides.reduce(cut, outline);
	const twice = shown.reduce((sum, a, i) => {
		const b = shown[(i + 1) % shown.length];
		return sum + a[0] * b[1] - b[0] * a[1];
	}, 0);
	return Math.abs(twice) / 2 / 4;
}

export function inTheWay(stage: Stage): InTheWay[] {
	const { camera, phys } = stage;
	const { solid } = phys;
	const high = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
	const wide = high * camera.aspect;
	const seenFrom = (point: THREE.Vector3) =>
		point.applyMatrix4(camera.matrixWorldInverse);
	const flat = ({ x, y, z }: THREE.Vector3): Flat => [
		x / -z / wide,
		y / -z / high,
	];
	const looked: Looked[] = [];
	const look = (of: Looked["of"], point: THREE.Vector3) => {
		const seen = seenFrom(point);
		looked.push({ of, at: flat(seen), far: -seen.z });
	};
	for (const { id, mid, along, w } of stage.reading().next) {
		for (const share of ACROSS) {
			look(id, mid.clone().addScaledVector(along, share * w));
		}
	}
	const feet = stage.hero.position;
	for (const height of HEIGHTS) {
		look("rider", feet.clone().setY(feet.y + height));
	}

	const found: InTheWay[] = [];
	for (const body of phys.bodies) {
		const hull = solid.shape(body);
		if (!hull) continue;
		const at = solid.corners(body);
		const corners = Array.from({ length: hull.v.length / 3 }, (_, i) =>
			seenFrom(new THREE.Vector3(at[i * 3], at[i * 3 + 1], at[i * 3 + 2])),
		);
		const points = corners.filter(({ z }) => -z > NEAR).map(flat);
		if (!points.length) continue;
		// what is partly behind the lens is cut off just before it
		for (let i = 0; i < hull.edges.length; i += 3) {
			const a = corners[hull.edges[i]];
			const b = corners[hull.edges[i + 1]];
			if (-a.z > NEAR === -b.z > NEAR) continue;
			points.push(flat(a.clone().lerp(b, (-NEAR - a.z) / (b.z - a.z))));
		}
		const outline = outlineOf(points);
		if (outline.length < 3) continue;
		const far = corners.reduce((sum, { z }) => sum - z, 0) / corners.length;
		const hides = new Set(
			looked
				.filter((one) => far < one.far - BEFORE && isInside(outline, one.at))
				.map(({ of }) => of),
		);
		const share = shareOf(outline);
		if (share < SMALL && !hides.size) continue;
		found.push({
			share,
			hidesRider: hides.delete("rider"),
			letters: [...hides].filter((of) => of !== "rider"),
		});
	}
	return found;
}
