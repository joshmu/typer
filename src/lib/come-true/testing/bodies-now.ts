/** Where everybody is, and what they stand on, in the world's own units. */
import * as THREE from "three";
import type { BodyNow, Limb, Point } from "../../game/testing/contract";
import type { End } from "../made/bodies/end";
import type { Stage } from "../made/stage/stage";
import { spot } from "../made/stage/track";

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
		return y + letter.plank.y + (stairs ? 0 : Math.tan(pitch) * along);
	}
	return null;
}

/** The end pulls itself along by two hands, and says which of them hold. */
function handsOf(stage: Stage): Limb[] {
	const end = stage.end as unknown as End;
	const holding = new Set<number>();
	end.holds((_s, side) => holding.add(side));
	return ([1, -1] as const).map((side) => {
		const bone = end.p.b(side > 0 ? "handR" : "handL");
		const at = bone.getWorldPosition(new THREE.Vector3());
		const road = roadUnder(stage, at, stage.fallS);
		return {
			name: side > 0 ? "right hand" : "left hand",
			at: pointOf(at),
			road,
			planted: road !== null && !end.grip && holding.has(side),
		};
	});
}

export function bodiesNow(stage: Stage): BodyNow[] {
	stage.scene.updateMatrixWorld();
	const placeOf = (object: THREE.Object3D) =>
		pointOf(object.getWorldPosition(new THREE.Vector3()));
	const bodies: BodyNow[] = [];
	if (stage.rider.root.parent?.visible) {
		// he floats: nothing of him is meant to touch the road
		bodies.push({ who: "rider", at: placeOf(stage.rider.root), limbs: [] });
	}
	if (stage.end.root.visible) {
		const at = placeOf((stage.end as unknown as End).p.b("ball"));
		bodies.push({ who: "pursuer", at, limbs: handsOf(stage) });
	}
	for (const thing of stage.things) {
		if (thing.gone) continue;
		const at = placeOf(thing.body.root);
		bodies.push({ who: thing.noun, at, limbs: [] });
	}
	return bodies;
}
