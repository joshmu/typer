// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What makes one rider a different person from the next. Same joints, same
 * marks: everything else is theirs.
 */
import type * as THREE from "three";
import type { Grid } from "../cloth";
import type { Frame } from "../kit";
import type { Move, Pose } from "../moves";
import type { Joint, Puppet, Sculpt } from "../sculpt";
/**
 * How a body gets along. Lengths are metres for somebody 1.8 tall, angles are
 * radians.
 */
export interface Gait {
	/** Road covered by a left and a right, slow and flat out. */
	stride: [number, number];
	/**
	 * Share of that a foot is on the ground: above a half and they never leave
	 * it.
	 */
	duty: [number, number];
	/** Pitch of the foot as it lands: below 0 on the heel, above on the ball. */
	strike: number;
	/** And as it pushes off. */
	push: number;
	/** How high a foot is carried. */
	lift: number;
	/** How far it is thrown up behind. */
	kick: number;
	/** Half the space between the feet. */
	tread: number;
	/** Whole body forward: standing, running, climbing. */
	lean: [number, number, number];
	/** Knees bent: standing, running. */
	sink: [number, number];
	/** Pelvis turning with the legs, and shoulders against it. */
	twist: [number, number];
	/** Weight going from foot to foot. */
	sway: number;
	/**
	 * What a landing foot does to the rest of it: how hard, and how stiff the
	 * body is.
	 */
	hit: number;
	firm: number;
	/** Coming down from something: how deep, and how long until upright again. */
	land: [number, number];
	/** Head carried up (+) or down. */
	chin: number;
	/** Feet when standing: right, left, along the road. */
	stand: [number, number];
}
export interface Now {
	t: number;
	/** 0 standing, 1 running. */
	g: number;
	still: number;
	/** 0 to 1, how fast. */
	fast: number;
	climb: number;
	/** Phase of the stride, in radians: the right foot lands at 0. */
	a: number;
	/** Fallen from something, just now. */
	land: number;
	/** In the air. */
	air: number;
	blast: number;
	trip: number;
	cheer: number;
	wince: number;
	/** Looking back at it. */
	back: number;
	breath: number;
	slope: number;
	/** Where each foot is. */
	feet: Record<"R" | "L", THREE.Vector3>;
}
export interface Who {
	id: string;
	name: string;
	/** Why they are on this road. */
	line: string;
	age: string;
	hue: number;
	/** Kilograms. */
	mass: number;
	tall: number;
	frame: Frame;
	grids: Grid[];
	/** Joints for what they carry. */
	more?: Joint[];
	/** How thick the legs are, for cloth. */
	legs: [number, number, number];
	gait: Gait;
	/** The left shin is a spring. */
	blade?: boolean;
	make(s: Sculpt): void;
	/** Arms and hands, once the body stands. `z` is 1 for the right. */
	arm(p: Puppet, c: Now, n: "R" | "L", z: 1 | -1): void;
	/** Anything else that is theirs. */
	also?(p: Puppet, c: Now): void;
	/** What they do their own way, of everything that is not running. */
	moves?: Partial<
		Record<Move, (c: Now, beat: number, plain: Pose) => Partial<Pose>>
	>;
	/** Things that swing: joint, how slowly. */
	swing?: [string, number][];
}
