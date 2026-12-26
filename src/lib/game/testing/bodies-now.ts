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
 * who is on his way down, and the figures that stand over there, or are on their
 * way down, for somebody who is small or not here yet. */
interface Changing {
	star: Shown | null;
	old: Shown | null;
	rise: number;
	lone: Figure | null;
	parting: Figure | null;
}

interface Shown {
	noun: string;
	root: THREE.Object3D;
}

interface Figure {
	noun: string;
	body: { root: THREE.Object3D };
}

const changing = ({ framing }: Stage) => framing as unknown as Changing;

function isPassing(stage: Stage, root: THREE.Object3D): boolean {
	const { star, old, rise } = changing(stage);
	return root === old?.root || (rise < 1 && root === star?.root);
}

/** Who such a figure is for, if he is here. */
const smallOne = (stage: Stage, figure: Figure): Thing | undefined =>
	stage.things.find(
		({ gone, noun, state }) => !gone && noun === figure.noun && state.size < 0,
	);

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
	const listed = new Set<THREE.Object3D>();
	const add = (who: string, { root }: { root: THREE.Object3D }) => {
		listed.add(root);
		// whoever doesn't have the picture is put where he will be seen next
		if (!root.visible) return;
		const now: BodyNow = { who, at: placeOf(root), limbs: [] };
		if (isPassing(stage, root)) now.isPassing = true;
		bodies.push(now);
	};
	// Who has been made small is seen twice: large and far off, and by the road.
	// The large one keeps the name, whichever body he is drawn with, so that he
	// is caught if he moves when the bodies change places.
	const twice = new Set<Thing>();
	const { lone, parting, star, old } = changing(stage);
	for (const figure of [lone, parting]) {
		if (!figure) continue;
		const small = smallOne(stage, figure);
		if (small) twice.add(small);
		add(small ? nameOf(small) : `${figure.noun} far off`, figure.body);
	}
	for (const thing of stage.things) {
		if (thing.gone) continue;
		const name = nameOf(thing);
		add(twice.has(thing) ? `${name} by the road` : name, thing.body);
	}
	// whoever stands across the lanes, or at the end of a fork
	for (const one of [star, old]) {
		if (one && !listed.has(one.root)) add(`${one.noun} far off`, one);
	}
	return bodies;
}
