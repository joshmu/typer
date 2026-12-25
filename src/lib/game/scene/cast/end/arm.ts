import * as THREE from "three";
import type { Actor } from "../actor";

/** How far one of its hands is from the wrist to the middle of what its fingers cover, in the file's units. That part lands on a letter. */
export const PALM = 0.42;

/** The five bones of an arm, from the shoulder to the hand. The two in the middle of each half are what makes it bend like a hose. */
const JOINTS = ["arm", "arn", "fore", "form", "hand"];

/** One arm, and what its hand is doing on the road. Places are in the space that the root of the body stands in. */
export interface Arm {
	/** 1 on its right, -1 on its left. */
	readonly side: 1 | -1;
	/** The numbers of its bones. */
	readonly joints: number[];
	readonly finger: number;
	readonly fingertip: number;
	readonly thumb: number;
	/** From each joint to the next, at rest. */
	readonly spans: THREE.Vector3[];
	/** From the shoulder to the elbow, and from the elbow to the wrist. */
	readonly upper: number;
	readonly lower: number;

	/** Where the wrist is, where it left, and where it is going. */
	readonly at: THREE.Vector3;
	readonly from: THREE.Vector3;
	readonly to: THREE.Vector3;
	/** Which way the road runs where the hand is, in radians. */
	yaw: number;
	/** Which of its steps along the road the hand is on or on its way to, and how far on its way, 0 to 1. */
	step: number;
	progress: number;
	/** 0: the clips have the hand. 1: the road has it. */
	hold: number;
	/** How far the fingers are closed, and how far the wrist is bent back. */
	curl: number;
	roll: number;
}

/** A step that no road has, for a hand that has not been anywhere. */
export const NOWHERE = -99;

export function armsOf(actor: Actor): Arm[] {
	const numberOf = (name: string) => actor.pose.names.get(name) as number;
	const placeOf = (bone: number) => actor.b.bones[bone].at;
	return (["R", "L"] as const).map((side) => {
		const joints = JOINTS.map((joint) => numberOf(joint + side));
		const [shoulder, , elbow, , wrist] = joints;
		return {
			side: side === "R" ? 1 : -1,
			joints,
			finger: numberOf(`fing${side}`),
			fingertip: numberOf(`tip${side}`),
			thumb: numberOf(`thumb${side}`),
			spans: joints
				.slice(1)
				.map((joint, i) => placeOf(joint).clone().sub(placeOf(joints[i]))),
			upper: placeOf(elbow).distanceTo(placeOf(shoulder)),
			lower: placeOf(wrist).distanceTo(placeOf(elbow)),
			at: new THREE.Vector3(),
			from: new THREE.Vector3(),
			to: new THREE.Vector3(),
			yaw: 0,
			step: NOWHERE,
			progress: 1,
			hold: 0,
			curl: 0,
			roll: 0,
		};
	});
}

/** An even curve from 0 to 1. */
export const evenly = (share: number) => share * share * (3 - 2 * share);
