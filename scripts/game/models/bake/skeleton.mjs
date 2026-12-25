import * as THREE from "three";

/**
 * The bones, stood upright: of each only where its joint is. Clips are written as turns about the joint in plain world axes, so that
 * the game never needs to know which way a bone pointed in Blender.
 */
export function readBones(skeleton) {
	const joints = skeleton.bones;
	const indexOf = new Map(joints.map((joint, i) => [joint.name, i]));
	const worldTurn = (node) => node.getWorldQuaternion(new THREE.Quaternion());
	return joints.map((joint) => ({
		name: joint.name,
		parent: indexOf.get(joint.parent?.name) ?? -1,
		at: joint.getWorldPosition(new THREE.Vector3()),
		turn: worldTurn(joint),
		parentTurn: worldTurn(joint.parent),
		/** As the model has it, against its parent. */
		local: {
			position: joint.position.clone(),
			turn: joint.quaternion.clone(),
		},
	}));
}

/**
 * How far the middle of each pupil is from its joint, or null for any other bone. The game keeps a pupil on the eyeball with this
 * when it shrinks or grows.
 */
export function reachOfPupils(bones, { position, skinIndex, skinWeight }) {
	return bones.map(({ name, at }, bone) => {
		if (!name.startsWith("pupil")) {
			return null;
		}
		const middle = new THREE.Vector3();
		let count = 0;
		for (let i = 0; i < position.length / 3; i++) {
			if (skinIndex[i * 4] === bone && skinWeight[i * 4] > 0.9) {
				middle.add(
					new THREE.Vector3(...position.slice(i * 3, i * 3 + 3)).sub(at),
				);
				count++;
			}
		}
		return middle
			.divideScalar(count || 1)
			.toArray()
			.map((value) => +value.toFixed(4));
	});
}
