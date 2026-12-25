import type * as THREE from "three";
import { smoothstep } from "../easing";
import { type Arm, evenly, PALM } from "./arm";

/** How long it takes to reach a letter, to close on it, and to bring it back, in seconds. */
const OUT = 0.3;
const SHUT = 0.12;
const BACK = 0.36;

/** "out": the hand is on its way to the letter, or closing on it. "back": it is bringing it to the mouth. */
export type BiteStage = "out" | "back" | "over";

/** A letter being fetched, from the moment it is chosen until it is in the mouth. */
export class Bite {
	/** The hand has closed on it. */
	hasLetter = false;
	private time = 0;
	/** Where the wrist goes to have the letter under the fingers. */
	private readonly wrist: THREE.Vector3;

	constructor(
		readonly arm: Arm,
		private readonly at: THREE.Vector3,
		/** Runs on every frame while the hand has the letter, with where the hand is. */
		readonly take?: (hand: THREE.Vector3) => void,
		/** Runs when it is in the mouth. */
		readonly gone?: () => void,
	) {
		this.wrist = at.clone();
	}

	/** `unit` is one unit of its file in the world. `slam` is called when the hand comes down, at no place along the road. */
	advance(
		dt: number,
		unit: number,
		mouth: THREE.Vector3,
		slam: (s: number, at: THREE.Vector3) => void,
	): BiteStage {
		this.time += dt;
		const { arm, at, wrist, time } = this;
		const palm = PALM * unit;
		wrist.set(
			at.x - Math.cos(arm.yaw) * palm,
			at.y + 0.04 * unit,
			at.z + Math.sin(arm.yaw) * palm,
		);
		arm.hold = 1;
		arm.roll = 0.25;
		if (time < OUT) {
			const share = time / OUT;
			arm.at.lerp(wrist, evenly(share));
			arm.at.y += Math.sin(Math.PI * share) * 0.5 * unit;
			arm.curl = -0.35 * Math.sin(Math.PI * share);
			return "out";
		}
		if (time < OUT + SHUT) {
			arm.at.copy(wrist);
			arm.curl = 0.95 * smoothstep(0, SHUT, time - OUT);
			if (!this.hasLetter) {
				this.hasLetter = true;
				slam(Number.NaN, at);
			}
			return "out";
		}
		if (time < OUT + SHUT + BACK) {
			const share = (time - OUT - SHUT) / BACK;
			arm.at.lerpVectors(wrist, mouth, evenly(share));
			arm.at.y += Math.sin(Math.PI * share) * 0.7 * unit;
			arm.curl = 0.95;
			arm.roll = -0.5 * share;
			return "back";
		}
		return "over";
	}
}
