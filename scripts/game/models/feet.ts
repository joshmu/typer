/**
 * bun scripts/game/models/feet.ts
 *
 * Writes src/lib/game/scene/stage/feet.ts: what each body covers, read off its own skin. Run it when a body has changed its shape.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import * as THREE from "three";
import { Actor } from "../../../src/lib/game/scene/cast/actor";
import { type Baked, unpack } from "../../../src/lib/game/scene/cast/format";
import { fxShapes } from "../../../src/lib/game/scene/cast/fx";
import { CAST } from "../../../src/lib/game/scene/cast/natures";

const ROOT = join(import.meta.dirname, "../../..");
const FEET = join(ROOT, "src/lib/game/scene/stage/feet.ts");

/** Things that only show now and then, or are worn, and so are not what a road has to go round. */
const PASSING = /^(cap|bow|puff|spout|drops|jet|glow|bubble|bombs|wisp|gift)/;
/** How many steps the height along the road is given in, and the reach towards the reader. */
const RIDGE_STEPS = 18;
const FRONT_STEPS = 8;

const round = (value: number) => +value.toFixed(2);

function readBody(noun: string): Baked {
	const zipped = readFileSync(join(ROOT, `public/game/cast/${noun}.body`));
	const { buffer, byteOffset, length } = gunzipSync(zipped);
	const work = unpack(
		buffer.slice(byteOffset, byteOffset + length) as ArrayBuffer,
	);
	let step = work.next();
	while (!step.done) {
		step = work.next();
	}
	return step.value;
}

/** Every point of its skin in the world, at size 0, awake, and otherwise as it is by nature. */
function pointsOf(noun: string, baked: Baked): THREE.Vector3[] {
	const nature = CAST[noun];
	const { natural } = nature;
	const actor = new Actor(baked, nature, fxShapes(baked));
	actor.set({ ...natural, size: 0, noise: Math.max(0, natural.noise) }, true);
	for (let i = 0; i < 4; i++) {
		actor.update(1 / 60);
	}
	actor.root.updateMatrixWorld(true);

	const { geometry, worn, body } = baked.skins.flesh;
	const mesh = actor.inner.children.find(
		(child): child is THREE.SkinnedMesh => child instanceof THREE.SkinnedMesh,
	);
	const index = geometry.index;
	if (!mesh || !index) {
		throw new Error(`the ${noun} has no skin`);
	}
	mesh.geometry = geometry;
	const { aInfo, skinIndex } = geometry.attributes;
	const points: THREE.Vector3[] = [];
	const seen = new Set<number>();
	// what is worn comes first in the list, and is left out
	for (let i = 0; i < body; i++) {
		const point = index.getX(worn + i);
		if (seen.has(point)) {
			continue;
		}
		seen.add(point);
		const isSkin = aInfo.getX(point) === 0;
		if (!isSkin || PASSING.test(baked.bones[skinIndex.getX(point)].name)) {
			continue;
		}
		const place = mesh.getVertexPosition(point, new THREE.Vector3());
		place.applyMatrix4(mesh.matrixWorld);
		// the river is the only one that is meant to be below the road
		if (place.y >= -0.3 || noun === "river") {
			points.push(place);
		}
	}
	return points;
}

function measure(points: THREE.Vector3[]) {
	const { min, max } = new THREE.Box3().setFromPoints(points);
	const height = Math.max(0, max.y);
	const long = max.x - min.x;
	const deep = max.z - min.z;
	const ridge = new Array<number>(RIDGE_STEPS + 1).fill(0);
	const front = new Array<number>(FRONT_STEPS + 1).fill(0);
	for (const { x, y, z } of points) {
		if (Math.abs(z) < deep * 0.3) {
			const step = Math.round(((x - min.x) / long) * RIDGE_STEPS);
			ridge[step] = Math.max(ridge[step], y);
		}
		if (Math.abs(x - (min.x + max.x) / 2) < long * 0.42) {
			const share = Math.round((y / height) * FRONT_STEPS);
			const step = Math.min(FRONT_STEPS, Math.max(0, share));
			front[step] = Math.max(front[step], z);
		}
	}
	return {
		x0: round(min.x),
		x1: round(max.x),
		z0: round(min.z),
		z1: round(max.z),
		h: round(height),
		ridge: ridge.map((y, i) => [
			round(min.x + (long * i) / RIDGE_STEPS),
			round(y),
		]),
		front: front.map(round),
	};
}

const lines = Object.keys(CAST).map((noun) => {
	const foot = measure(pointsOf(noun, readBody(noun)));
	const long = round(foot.x1 - foot.x0);
	const deep = round(foot.z1 - foot.z0);
	console.log(`${noun}: ${long} long, ${deep} deep, ${foot.h} tall`);
	return `${noun}: ${JSON.stringify(foot)},`;
});

writeFileSync(
	FEET,
	`/**
 * What a body covers at size 0, in world units, standing at 0 and facing -x. Known before the body has been fetched, so that the road can
 * be laid round somebody who is still on the way. Written by scripts/game/models/feet.ts: do not change it by hand.
 */
export interface Foot {
	/** Along the road, across it, and how tall. */
	x0: number;
	x1: number;
	z0: number;
	z1: number;
	h: number;
	/** Its height along the road, front to back. */
	ridge: [number, number][];
	/** How far it reaches towards the reader near its middle, in eighths of its height. */
	front: number[];
}
export const FEET: Record<string, Foot> = {
${lines.join("\n")}
};
`,
);
execFileSync(join(ROOT, "node_modules/.bin/biome"), [
	"format",
	"--write",
	FEET,
]);
