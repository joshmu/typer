/** Where everybody is, and what they stand on, in the world's own units. */
import * as THREE from "three";
import type { End } from "../made/bodies/end";
import type { Stage, Thing } from "../made/stage/stage";
import { spot } from "../made/stage/track";
import type { BodyNow, Limb, Point } from "./contract";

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

/** What the end keeps to itself about a hand: where its palm is, and how far it
 * is on its way there. 1 is down. */
interface Hand {
	side: 1 | -1;
	at: THREE.Vector3;
	u: number;
}

function handsOf(stage: Stage): Limb[] {
	const { hands } = stage.end as unknown as { hands: Hand[] };
	return hands.map(({ side, at, u }) => {
		const road = roadUnder(stage, at, stage.fallS);
		return {
			name: side > 0 ? "right hand" : "left hand",
			at: pointOf(at),
			road,
			planted: road !== null && !stage.end.grip && u >= 1,
		};
	});
}

/** What riders keep to themselves about their soles: whether each is down, and
 * where it is in the space of their mesh. Only those who run on two legs keep
 * it; of the others the handle says no limbs, so nobody judges their steps by
 * it. */
interface Runner {
	p: { mesh: THREE.Object3D };
	soles?: Record<string, { down: boolean; at: THREE.Vector3 }>;
}

const NAMES: Record<string, string> = { R: "right foot", L: "left foot" };

function feetOf(stage: Stage): Limb[] {
	const { p, soles = {} } = stage.rider as unknown as Runner;
	return Object.entries(soles).map(([side, { down, at }]) => {
		const here = p.mesh.localToWorld(at.clone());
		const road = roadUnder(stage, here, stage.shownS);
		return {
			name: NAMES[side] ?? side,
			at: pointOf(here),
			road,
			planted: down && road !== null,
		};
	});
}

const names = new WeakMap<Thing, string>();
const met = new Map<string, number>();

/** Two trees one after the other are two, and not one that jumped. */
function nameOf(thing: Thing): string {
	const known = names.get(thing);
	if (known) return known;
	const { noun } = thing;
	const count = (met.get(noun) ?? 0) + 1;
	met.set(noun, count);
	const name = count > 1 ? `${noun} ${count}` : noun;
	names.set(thing, name);
	return name;
}

/** What the picture of the giants keeps to itself: who has it, how far up he is,
 * and who is on his way down. */
interface Changing {
	star: { root: THREE.Object3D } | null;
	old: { root: THREE.Object3D } | null;
	rise: number;
}

function isPassing(stage: Stage, { body }: Thing): boolean {
	const { star, old, rise } = stage.framing as unknown as Changing;
	return body.root === old?.root || (rise < 1 && body.root === star?.root);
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
		const at = placeOf((stage.end as unknown as End).p.b("ball"));
		bodies.push({ who: "pursuer", at, limbs: handsOf(stage) });
	}
	for (const thing of stage.things) {
		// whoever doesn't have the picture is put where he will be seen next
		if (thing.gone || !thing.body.root.visible) continue;
		const at = placeOf(thing.body.root);
		const now: BodyNow = { who: nameOf(thing), at, limbs: [] };
		if (isPassing(stage, thing)) now.isPassing = true;
		bodies.push(now);
	}
	return bodies;
}
