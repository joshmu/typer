import * as THREE from "three";
import type { Actor } from "../actor";
import { smoothstep } from "../easing";
import type { Arm } from "./arm";

/** The side of its own that is nearest the reader when it faces the reader's left is Blender's +y, which is three.js -z. */
const NEAR_SIDE = -1;
/** An arm is never pulled quite straight, and past this share of its length it stretches. */
const STRAIGHT = 0.985;

const shoulder = new THREE.Vector3();
const clipHand = new THREE.Vector3();
const goal = new THREE.Vector3();
const toGoal = new THREE.Vector3();
const up = new THREE.Vector3();
const bent = Array.from({ length: 5 }, () => new THREE.Vector3());
const span = new THREE.Vector3();
const spanDirection = new THREE.Vector3();
const restDirection = new THREE.Vector3();
const stretch = new THREE.Vector3();
const parentTurn = new THREE.Quaternion();
const ownTurn = new THREE.Quaternion();
const scratchTurn = new THREE.Quaternion();
const handTurn = new THREE.Quaternion();
const euler = new THREE.Euler();

/** What an arm is asked to do for one frame. Turns are in radians. */
export interface Reach {
	/** Where the wrist is to be, in the space that the root of the body stands in. */
	goal: THREE.Vector3;
	/** 0: leave the arm to the clips. 1: put the hand exactly there. */
	hold: number;
	/** Which way the hand lies. */
	yaw: number;
	/** How far it has hold of something, 0 to 1: the hand stands up and closes round it. */
	grip: number;
}

/** Everything about the body that both arms need, taken once a frame when its bones have been set. */
export class Reacher {
	private readonly toOwn = new THREE.Matrix4();
	private readonly bodyTurn = new THREE.Quaternion();

	constructor(private readonly actor: Actor) {}

	begin() {
		const { inner, pose } = this.actor;
		inner.updateWorldMatrix(true, true);
		this.toOwn.copy(inner.matrixWorld).invert();
		pose.bone("body").getWorldQuaternion(this.bodyTurn);
		this.bodyTurn.premultiply(inner.getWorldQuaternion(scratchTurn).invert());
	}

	/**
	 * Two bones and an elbow, rounded off into four, and longer than they are if they must be. `Hose` in kit_d.py does the same sum when
	 * the clips are made.
	 */
	reach(arm: Arm, { goal: wanted, hold, yaw, grip }: Reach) {
		if (hold < 0.002) {
			return;
		}
		const { bones } = this.actor.pose;
		const [first, , , , last] = arm.joints;
		shoulder
			.setFromMatrixPosition(bones[first].matrixWorld)
			.applyMatrix4(this.toOwn);
		goal.copy(wanted);
		this.actor.root.parent?.localToWorld(goal);
		goal.applyMatrix4(this.toOwn);
		if (hold < 0.999) {
			clipHand
				.setFromMatrixPosition(bones[last].matrixWorld)
				.applyMatrix4(this.toOwn);
			goal.lerpVectors(clipHand, goal, smoothstep(0, 1, hold));
		}
		this.bend(arm);
		this.setBones(arm);
		this.setHand(arm, hold, yaw, grip);
	}

	/** Where the five joints go, on a curve from the shoulder to the goal that arches up and out. */
	private bend(arm: Arm) {
		toGoal.subVectors(goal, shoulder);
		const straight = toGoal.length();
		const longer = Math.max(1, straight / ((arm.upper + arm.lower) * STRAIGHT));
		const upper = arm.upper * longer;
		const lower = arm.lower * longer;
		const distance = Math.max(straight, Math.abs(upper - lower) + 0.03);
		toGoal.normalize();
		up.set(0.35, 0.95, arm.side * 0.8 * NEAR_SIDE);
		up.addScaledVector(toGoal, -up.dot(toGoal)).normalize();
		// how far along the line to the goal the elbow is, and how far above it
		const along =
			(upper * upper + distance * distance - lower * lower) / (2 * distance);
		const above = Math.sqrt(Math.max(0, upper * upper - along * along));
		const arch = 0.16 * above * (1 - this.actor.weights.iron);
		const [start, upperArm, elbow, forearm, wrist] = bent;
		start.copy(shoulder);
		elbow
			.copy(shoulder)
			.addScaledVector(toGoal, along)
			.addScaledVector(up, above);
		wrist.copy(goal);
		upperArm.lerpVectors(start, elbow, 0.5).addScaledVector(up, arch);
		forearm.lerpVectors(elbow, wrist, 0.5).addScaledVector(up, arch);
	}

	/** Turns each bone to lie along the curve, and moves the next one to where it ends. Leaves the last turn in `parentTurn`. */
	private setBones(arm: Arm) {
		const { bones } = this.actor.pose;
		parentTurn.copy(this.bodyTurn);
		stretch.set(0, 0, 0);
		for (let i = 0; i < 4; i++) {
			const bone = bones[arm.joints[i]];
			const rest = arm.spans[i];
			span.subVectors(bent[i + 1], bent[i]);
			ownTurn.setFromUnitVectors(
				restDirection.copy(rest).normalize(),
				spanDirection.copy(span).normalize(),
			);
			bone.quaternion.copy(
				scratchTurn.copy(parentTurn).invert().multiply(ownTurn),
			);
			if (i) {
				bone.position.copy(arm.spans[i - 1]).add(stretch);
			}
			parentTurn.copy(ownTurn);
			stretch
				.copy(span)
				.applyQuaternion(scratchTurn.copy(ownTurn).invert())
				.sub(rest);
		}
	}

	/** The hand lies along the road, or closes round what it has. */
	private setHand(arm: Arm, hold: number, yaw: number, grip: number) {
		const { inner, root, pose } = this.actor;
		const hand = pose.bones[arm.joints[4]];
		hand.position.copy(arm.spans[3]).add(stretch);
		handTurn.setFromEuler(euler.set(0, Math.PI + yaw, 0));
		if (root.parent) {
			handTurn.premultiply(root.parent.getWorldQuaternion(scratchTurn));
		}
		handTurn.premultiply(inner.getWorldQuaternion(scratchTurn).invert());
		handTurn.multiply(
			scratchTurn.setFromEuler(
				euler.set(0, 0, -arm.roll * (1 - grip) - 0.95 * grip),
			),
		);
		hand.quaternion.copy(parentTurn.invert().multiply(handTurn));
		if (hold < 0.999) {
			hand.quaternion.slerp(scratchTurn.identity(), 1 - hold);
		}
		const curl = arm.curl * (1 - grip) + 0.72 * grip;
		const close = (bone: number, z: number, y = 0) =>
			pose.bones[bone].quaternion.setFromEuler(euler.set(0, y, z));
		close(arm.finger, 1.08 * curl);
		close(arm.fingertip, 1.29 * curl);
		close(arm.thumb, 0.52 * curl, 0.8 * curl * arm.side);
	}
}
