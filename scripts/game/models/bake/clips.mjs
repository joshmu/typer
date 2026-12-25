import * as THREE from "three";

/** Loops are smooth enough at half the frames. An act has moments that a slower clip would miss. */
const LOOP_FPS = 15;
const ACT_FPS = 30;

/** Kinds of track, in the order the game knows them by: 0 turn, 1 shift, 2 scale; with what a whole number stands for in each. */
const UNITS = [32767, 8000, 8000];

/** For each world axis, which of the bone's own axes lies along it, so that a scale made in Blender can be applied in the world. */
function axesOf(turn) {
	const m = new THREE.Matrix4().makeRotationFromQuaternion(turn).elements;
	return [0, 1, 2].map((world) =>
		[0, 1, 2].reduce(
			(best, own) =>
				Math.abs(m[own * 4 + world]) > Math.abs(m[best * 4 + world])
					? own
					: best,
			0,
		),
	);
}

/** One joint through one clip: a row of numbers for each frame, as a change from rest. */
function sample(bone, curves, { frames, fps, duration }) {
	const { parentTurn, local } = bone;
	const parentBack = parentTurn.clone().invert();
	const localBack = local.turn.clone().invert();
	const axes = axesOf(bone.turn);
	const turns = [];
	const shifts = [];
	const scales = [];
	let last = null;
	for (let frame = 0; frame <= frames; frame++) {
		const at = Math.min(frame / fps, duration);
		const own = curves.quaternion
			? new THREE.Quaternion(...curves.quaternion.evaluate(at)).normalize()
			: local.turn.clone();
		const turn = parentTurn
			.clone()
			.multiply(own)
			.multiply(localBack)
			.multiply(parentBack)
			.normalize();
		// the same turn has two signs: keep to one, or halfway between two frames is nowhere
		if (last ? last.dot(turn) < 0 : turn.w < 0) {
			turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
		}
		last = turn;
		turns.push(turn.toArray());
		shifts.push(
			curves.position
				? new THREE.Vector3(...curves.position.evaluate(at))
						.sub(local.position)
						.applyQuaternion(parentTurn)
						.toArray()
				: [0, 0, 0],
		);
		const scale = curves.scale ? [...curves.scale.evaluate(at)] : [1, 1, 1];
		scales.push(axes.map((axis) => scale[axis]));
	}
	return [turns, shifts, scales];
}

/** Whether a kind of track does anything at all, so that what stays at rest is not stored. */
const MOVES = [
	(turns) => turns.some((turn) => Math.abs(turn[3]) < 0.99999),
	(shifts) => shifts.some((shift) => Math.hypot(...shift) > 0.0006),
	(scales) =>
		scales.some((scale) => scale.some((value) => Math.abs(value - 1) > 0.002)),
];
const isSteady = (rows) =>
	rows.every((row) =>
		row.every((value, i) => Math.abs(value - rows[0][i]) < 0.0004),
	);

/** The curves of one animation, by joint. */
function curvesByJoint(animation, indexOf) {
	const joints = new Map();
	for (const curve of animation.tracks) {
		const [name, property] = curve.name.split(".");
		const joint = indexOf.get(name);
		if (joint === undefined) {
			continue;
		}
		if (!joints.has(joint)) {
			joints.set(joint, {});
		}
		joints.get(joint)[property] = curve.createInterpolant();
	}
	return joints;
}

/**
 * Every clip. `track` is one long list of whole numbers for all of them; `clips` says whose they are: [joint, kind, rows] for each
 * track, in the order the numbers come, one component after another.
 */
export function bakeClips(animations, bones, loops) {
	const indexOf = new Map(bones.map(({ name }, i) => [name, i]));
	const clips = {};
	const track = [];
	for (const animation of animations) {
		const { name, duration } = animation;
		const loop = loops.includes(name);
		const fps = loop ? LOOP_FPS : ACT_FPS;
		const frames = Math.max(1, Math.round(duration * fps));
		const tracks = [];
		for (const [joint, curves] of curvesByJoint(animation, indexOf)) {
			const kinds = sample(bones[joint], curves, { frames, fps, duration });
			kinds.forEach((all, kind) => {
				if (!MOVES[kind](all)) {
					return;
				}
				const rows = isSteady(all) ? [all[0]] : all;
				tracks.push([joint, kind, rows.length]);
				for (let component = 0; component < rows[0].length; component++) {
					for (const row of rows) {
						const value = Math.round(row[component] * UNITS[kind]);
						track.push(Math.max(-32768, Math.min(32767, value)));
					}
				}
			});
		}
		clips[name] = { fps, n: frames, loop, tracks };
	}
	return { clips, track };
}
