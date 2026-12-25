/** Where everybody is, and what they stand on, in the world's own units. */
import * as THREE from "three";
import type { End } from "../scene/cast/end/end";
import type { Rider } from "../scene/cast/rider/rider";
import type { Stage } from "../scene/stage/stage";
import { spot } from "../scene/stage/track";
import type { BodyNow, Limb, Point } from "./contract";

/** The road takes hold of a foot over a few frames. Before that it may slide. */
const HELD = 0.99;
/** Any more of these and the hand is busy with something else. */
const BUSY = 0.01;
/** Letters further along than this are not under anybody. */
const NEAR = 9;
/** A block is a little wider than its letter is said to be. */
const LIP = 0.05;

const scratch = new THREE.Vector3();
const here = spot();
const pointOf = ({ x, y, z }: THREE.Vector3): Point => [x, y, z];

/** The top of the block that is under a place, or null when none is. */
function roadUnder(stage: Stage, at: THREE.Vector3, s: number): number | null {
	for (const letter of stage.path) {
		if (Math.abs(letter.s - s) > NEAR) continue;
		// options hang over the road until one is taken
		if (letter.lane >= 0 && !letter.piece.text) continue;
		const { x, y, z } = stage.where(letter, scratch);
		const { heading, pitch, stairs } = stage.track.at(letter.s, here);
		const along =
			(at.x - x) * Math.cos(heading) - (at.z - z) * Math.sin(heading);
		if (Math.abs(along) > letter.w / 2 + LIP) continue;
		return y + (stairs ? 0 : Math.tan(pitch) * along);
	}
	return null;
}

function feetOf(stage: Stage): Limb[] {
	const { gait } = stage.rider as unknown as Rider;
	const { feet, grip } = gait;
	if (!feet) return [];
	return feet.legs.map((leg, i) => {
		const bone = gait.actor.pose.bones[leg.foot];
		const at = bone.localToWorld(leg.ball.clone());
		const road = roadUnder(stage, at, stage.shownS);
		return {
			name: i ? "left foot" : "right foot",
			at: pointOf(at),
			road,
			planted: road !== null && grip > HELD && leg.isDown,
		};
	});
}

function handsOf(stage: Stage): Limb[] {
	const end = stage.end as unknown as End;
	const { weights } = end.actor;
	const isBusy =
		end.hunger.isInScene ||
		Math.max(
			weights.asleep,
			weights.ice,
			weights.loud,
			weights.kind,
			end.hunger.listen,
			end.hunger.pull,
		) > BUSY;
	return end.arms.map((arm) => {
		const bone = end.actor.pose.bones[arm.joints[arm.joints.length - 1]];
		const at = bone.getWorldPosition(new THREE.Vector3());
		const road = roadUnder(stage, at, stage.fallS);
		const isFree = !isBusy && end.bite?.arm !== arm;
		return {
			name: arm.side > 0 ? "right hand" : "left hand",
			at: pointOf(at),
			road,
			planted: road !== null && isFree && arm.progress >= 1,
		};
	});
}

export function bodiesNow(stage: Stage): BodyNow[] {
	stage.scene.updateMatrixWorld();
	const placeOf = (object: THREE.Object3D) =>
		pointOf(object.getWorldPosition(new THREE.Vector3()));
	const bodies: BodyNow[] = [];
	if (stage.rider.root.parent?.visible) {
		const at = placeOf(stage.rider.root);
		bodies.push({ who: "rider", at, limbs: feetOf(stage) });
	}
	if (stage.end.root.visible) {
		const at = placeOf(stage.end.root);
		bodies.push({ who: "pursuer", at, limbs: handsOf(stage) });
	}
	for (const thing of stage.things) {
		if (thing.gone) continue;
		bodies.push({
			who: thing.noun,
			at: placeOf(thing.body.root),
			limbs: [],
		});
	}
	return bodies;
}
