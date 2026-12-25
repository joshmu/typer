import * as THREE from "three";
import { clamp, damp } from "../util";
import type { Baked } from "./format";
import type { Poser } from "./pose";

/** Things that only show now and then, or are worn, and so have no say in where the ground is. */
const PASSING = /^(cap|bow|puff|spout|drops|jet|glow)/;
/** The most a joint is ever lifted, in the file's units. */
const MOST = 1.5;
/** Directions in which something on a joint may reach the ground first, however it is turned: down, and down a little on each side. */
const DOWNWARDS = [
	[0, -1, 0],
	[-1, -0.3, 0],
	[1, -0.3, 0],
	[-0.5, -0.3, 0.8],
	[-0.5, -0.3, -0.8],
];

/** One joint that is kept off the ground, and the points on it that could touch first: [x, y, z, bone] of each, from that bone's joint. */
interface Probe {
	joint: string;
	points: number[];
}

const known = new WeakMap<Baked, Probe[]>();

/** Worked out once for each file. */
export function probesOf(baked: Baked, joints: string[]): Probe[] {
	let probes = known.get(baked);
	if (!probes) {
		probes = joints.map((joint) => ({
			joint,
			points: lowPoints(baked, joint),
		}));
		known.set(baked, probes);
	}
	return probes;
}

/** For each bone that hangs on `joint`, the furthest point of its skin in every one of `DOWNWARDS`. */
function lowPoints({ bones, skins }: Baked, joint: string): number[] {
	const { geometry, worn, body } = skins.flesh;
	const { position, skinIndex, skinWeight } = geometry.attributes;
	const index = geometry.index as THREE.BufferAttribute;
	const top = bones.findIndex((bone) => bone.name === joint);
	const hangsOnTop = (bone: number): boolean =>
		bone >= 0 && (bone === top || hangsOnTop(bones[bone].parent));

	const furthest = new Map<
		string,
		{ bone: number; point: number; reach: number }
	>();
	for (let i = 0; i < body; i += 2) {
		const point = index.getX(worn + i);
		const bone = skinIndex.getX(point);
		if (
			skinWeight.getX(point) < 0.6 ||
			!hangsOnTop(bone) ||
			PASSING.test(bones[bone].name)
		) {
			continue;
		}
		DOWNWARDS.forEach(([x, y, z], direction) => {
			const reach =
				position.getX(point) * x +
				position.getY(point) * y +
				position.getZ(point) * z;
			const key = `${bone}.${direction}`;
			const best = furthest.get(key);
			if (!best || reach > best.reach) {
				furthest.set(key, { bone, point, reach });
			}
		});
	}
	return [...furthest.values()].flatMap(({ bone, point }) => {
		const { at } = bones[bone];
		return [
			position.getX(point) - at.x,
			position.getY(point) - at.y,
			position.getZ(point) - at.z,
			bone,
		];
	});
}

const inverse = new THREE.Matrix4();

/** How far the lowest of these points is under the ground, in the file's units; below 0 if it is above. `whole` holds the whole body. */
function depthOf(
	pose: Poser,
	{ points }: Probe,
	whole: THREE.Matrix4,
	baked: Baked,
) {
	const back = inverse.copy(whole).invert().elements;
	let low = 9;
	let bone = -1;
	// the height of a point on this bone is a sum of its three coordinates and `base`
	let perX = 0;
	let perY = 0;
	let perZ = 0;
	let base = 0;
	for (let i = 0; i < points.length; i += 4) {
		if (points[i + 3] !== bone) {
			bone = points[i + 3];
			const m = pose.bones[bone].matrixWorld.elements;
			perX = back[1] * m[0] + back[5] * m[1] + back[9] * m[2];
			perY = back[1] * m[4] + back[5] * m[5] + back[9] * m[6];
			perZ = back[1] * m[8] + back[5] * m[9] + back[9] * m[10];
			base = back[1] * m[12] + back[5] * m[13] + back[9] * m[14] + back[13];
		}
		low = Math.min(
			low,
			perX * points[i] + perY * points[i + 1] + perZ * points[i + 2] + base,
		);
	}
	return -0.015 * baked.box.max.y - low;
}

/** Keeps chins and tails out of the ground, whatever moods and acts add up to. */
export class Clearance {
	private readonly probes: (Probe & { lift: number })[];

	constructor(
		private readonly baked: Baked,
		joints: string[],
	) {
		this.probes = probesOf(baked, joints).map((probe) => ({
			...probe,
			lift: 0,
		}));
	}

	/** Before the bones are set: what it was lifted by a moment ago. */
	hold(pose: Poser) {
		for (const { joint, lift } of this.probes) {
			if (lift > 0.001) {
				pose.shift(joint, 0, lift, 0);
			}
		}
	}

	/** When the bones are set: lifts at once whatever has gone under, and lets it down slowly. */
	settle(pose: Poser, whole: THREE.Matrix4, dt: number) {
		if (!this.probes.length) {
			return;
		}
		for (const root of pose.roots) {
			root.updateMatrixWorld(true);
		}
		for (const probe of this.probes) {
			const was = probe.lift;
			const depth = depthOf(pose, probe, whole, this.baked);
			const wanted = clamp(was + depth, 0, MOST);
			probe.lift = wanted > was ? wanted : damp(was, wanted, 7, dt);
			if (probe.lift !== was) {
				pose.bone(probe.joint).position.y += probe.lift - was;
			}
		}
	}

	/** The same for a pose that is only being tried out: lifted by just enough. Says whether anything was. */
	liftNow(pose: Poser, whole: THREE.Matrix4) {
		let hasLifted = false;
		for (const probe of this.probes) {
			const depth = Math.min(MOST, depthOf(pose, probe, whole, this.baked));
			if (depth > 0) {
				pose.bone(probe.joint).position.y += depth;
				hasLifted = true;
			}
		}
		return hasLifted;
	}
}
