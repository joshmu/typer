// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Every way of getting along that is not running: leap, dive, slide, swing,
 * swim, ride, balance, glide, break through. (Climbing is a way of running, and
 * lives in `rider.ts` and each person's `arm`.) One pose for each, alive by
 * itself, and then what this one person does about it. `rider.mode = "swing"`
 * eases into it from whatever he was doing. `rider.beat`, 0 to 1, is where he
 * is in it: the arc of a swing or a leap, a stroke, a step; left alone it goes
 * round by itself. Lengths are the body's own; turns are radians, + is forward
 * and down for the back, + is backwards for a limb.
 */
import * as THREE from "three";
import type { Now, Who } from "./people/who";
import type { Puppet } from "./sculpt";
export type Move =
	| "leap"
	| "dive"
	| "slide"
	| "swing"
	| "swim"
	| "ride"
	| "balance"
	| "glide"
	| "break";
export const MOVES: readonly Move[] = [
	"leap",
	"dive",
	"slide",
	"swing",
	"swim",
	"ride",
	"balance",
	"glide",
	"break",
];
/**
 * What the air does to cloth in each: along him, up past him, how much of
 * gravity is left, and whether there is a floor.
 */
export const AIR: Record<Move, [number, number, number, boolean]> = {
	leap: [1.25, 0.2, 1, false],
	dive: [0.35, 9.5, 0.6, false],
	slide: [1.35, 0.3, 1, true],
	swing: [1.1, 0.4, 1, false],
	swim: [0.42, 0.25, 0.1, false],
	ride: [1.2, 0.2, 1, false],
	balance: [1, 0.15, 1, false],
	glide: [0.55, 5.2, 0.8, false],
	break: [1.25, 0, 1, true],
};
interface Limb {
	/** Shoulder or hip: back and forth, out. */
	z: number;
	out?: number;
	turn?: number;
	/** Elbow or knee. */
	bend: number;
	/** Wrist or ankle. */
	end?: number;
}
export interface Pose {
	hips: [number, number, number];
	/** Pitch, turn, roll of the pelvis. */
	tip: [number, number, number];
	waist?: number;
	chest?: number;
	twist?: number;
	neck?: number;
	head?: number;
	look?: number;
	armR: Limb;
	armL: Limb;
	legR: Limb;
	legL: Limb;
}
const sin = Math.sin;
const PI = Math.PI;
/**
 * The plain way of doing it. `b` is the beat, `h` how high the hips are when he
 * stands.
 */
export function plain(m: Move, c: Now, b: number, h: number): Pose {
	const w = sin(b * PI * 2);
	const w2 = sin(b * PI * 2 + PI / 2);
	switch (m) {
		case "leap": {
			const k = sin(PI * Math.min(1, b));
			return {
				hips: [-0.03, 0.03, 0],
				tip: [0.16, -0.1, 0],
				waist: 0.02,
				chest: 0.04,
				twist: 0.32,
				neck: -0.1,
				head: -0.1,
				armR: { z: 0.9 * k + 0.2, out: 0.5, bend: -0.7 },
				armL: { z: -1.5 * k - 0.2, out: 0.25, bend: -0.5 },
				legR: { z: -0.5 - 0.65 * k, bend: 0.75 - 0.45 * k, end: 0.35 },
				legL: { z: 0.35 + 0.65 * k, bend: 0.65 - 0.15 * k, end: 0.7 },
			};
		}
		case "dive":
			return {
				hips: [0, 0, 0],
				tip: [2.3 + 0.04 * w, 0, 0.05 * w2],
				waist: -0.12,
				chest: -0.14,
				neck: -0.45,
				head: -0.4,
				armR: { z: -0.75 + 0.05 * w, out: 1.15, bend: -0.55 },
				armL: { z: -0.75 - 0.05 * w, out: 1.15, bend: -0.55 },
				legR: { z: 0.22 + 0.04 * w, out: 0.2, bend: 0.55, end: 0.7 },
				legL: { z: 0.12 - 0.04 * w, out: 0.2, bend: 0.75, end: 0.7 },
			};
		case "slide":
			return {
				hips: [0.06, 0.52 - h + 0.012 * w, 0],
				tip: [0.1, 0.75, 0],
				waist: 0.16,
				chest: 0.12,
				twist: -0.25,
				neck: -0.05,
				head: -0.1,
				look: -0.45,
				armR: { z: 0.45, out: 0.85, bend: -0.35 },
				armL: { z: -0.75, out: 0.55, bend: -0.5 },
				legR: { z: -0.35, out: 0.35, bend: 1.62, end: -0.95 },
				legL: { z: -1.42, out: 0.05, bend: 0.72, end: 0.35 },
			};
		case "swing": {
			const a = w * 0.55;
			return {
				hips: [0.1, 0, 0],
				tip: [-0.22 - a, 0.1, 0.06 * w2],
				waist: -0.12 - a * 0.3,
				chest: -0.08,
				neck: 0.12,
				head: 0.06 + a * 0.3,
				armR: { z: -2.72 + a * 1.3, out: -0.06, bend: -0.06 },
				armL: { z: -2.66 + a * 1.3, out: -0.06, bend: -0.12 },
				legR: { z: 0.4 + a * 0.7, bend: 0.35 + 0.2 * w, end: 0.7 },
				legL: { z: 0.05 + a * 0.8, bend: 0.75, end: 0.7 },
			};
		}
		case "swim":
			return {
				hips: [0, 0, 0],
				tip: [1.42, 0.22 * w, 0.2 * w],
				waist: -0.05,
				chest: -0.05,
				twist: 0.25 * w,
				neck: -0.5,
				head: -0.5,
				armR: {
					z: -PI * 0.55 + b * PI * 2 - PI * 2 * Math.round(b),
					out: 0.25,
					bend: -0.55 - 0.4 * w,
				},
				armL: {
					z:
						-PI * 0.55 +
						((b + 0.5) % 1) * PI * 2 -
						PI * 2 * Math.round((b + 0.5) % 1),
					out: 0.25,
					bend: -0.55 + 0.4 * w,
				},
				legR: { z: 0.1 + 0.26 * sin(c.t * 9), bend: 0.25, end: 1.0 },
				legL: { z: 0.1 - 0.26 * sin(c.t * 9), bend: 0.25, end: 1.0 },
			};
		case "ride":
			return {
				hips: [0, 0.03 * w, 0],
				tip: [0.22 - 0.06 * w, 0, 0],
				waist: 0.1 + 0.05 * w,
				chest: 0.06 + 0.05 * w,
				neck: -0.12,
				head: -0.15 - 0.05 * w,
				armR: { z: -0.75, out: 0.15, bend: -0.75 },
				armL: { z: -0.75, out: 0.15, bend: -0.75 },
				legR: { z: -1.02, out: 0.55, bend: 1.1, end: 0.05 },
				legL: { z: -1.02, out: 0.55, bend: 1.1, end: 0.05 },
			};
		case "balance": {
			const s = 0.09 * sin(c.t * 1.9) + 0.05 * sin(c.t * 3.7 + 1);
			const f = Math.max(0, w);
			return {
				hips: [0, -0.05 - 0.03 * Math.abs(w), -s * 0.3],
				tip: [0.03, 0, s],
				waist: 0.02,
				chest: 0.02,
				neck: 0.1,
				head: 0.16,
				armR: { z: -0.12, out: 1.42 + s * 1.6, bend: -0.12 },
				armL: { z: -0.12, out: 1.42 - s * 1.6, bend: -0.12 },
				legR: {
					z: -0.3 - 0.3 * f,
					out: -0.09,
					bend: 0.38 + 0.5 * f,
					end: -0.05,
				},
				legL: { z: 0.16, out: -0.09, bend: 0.36, end: 0.2 },
			};
		}
		case "glide":
			return {
				hips: [0, 0, 0],
				tip: [1.12 + 0.06 * w, 0, 0.12 * w2],
				waist: -0.1,
				chest: -0.1,
				neck: -0.4,
				head: -0.35,
				armR: { z: -1.35, out: 1.05, bend: -0.2 },
				armL: { z: -1.35, out: 1.05, bend: -0.2 },
				legR: { z: 0.16 + 0.05 * w, out: 0.12, bend: 0.3, end: 0.9 },
				legL: { z: 0.05 - 0.05 * w, out: 0.12, bend: 0.45, end: 0.9 },
			};
		case "break":
			return {
				hips: [-0.06, -0.14, 0],
				tip: [0.52, 0.55, 0],
				waist: 0.2,
				chest: 0.12,
				twist: 0.35,
				neck: 0.25,
				head: 0.2,
				armR: { z: -0.85, out: 0.1, turn: 0.4, bend: -2.1 },
				armL: { z: -1.15, out: -0.1, turn: -0.3, bend: -1.9 },
				legR: { z: -0.95, bend: 0.95, end: 0.0 },
				legL: { z: 0.48, bend: 0.35, end: 0.75 },
			};
	}
}
/** Put a body in it. */
export function strike(p: Puppet, q: Pose) {
	p.m("hips", q.hips[0], q.hips[1], q.hips[2]);
	p.r("hips", q.tip[2], q.tip[1], q.tip[0])
		.r("waist", 0, (q.twist ?? 0) * 0.4, q.waist ?? 0)
		.r("chest", 0, (q.twist ?? 0) * 0.6, q.chest ?? 0)
		.r("neck", 0, (q.look ?? 0) * 0.5, q.neck ?? 0)
		.r("head", 0, (q.look ?? 0) * 0.5, q.head ?? 0);
	for (const [n, z, a, l] of [
		["R", 1, q.armR, q.legR],
		["L", -1, q.armL, q.legL],
	] as const) {
		p.r(`arm${n}`, -z * (a.out ?? 0), z * (a.turn ?? 0), a.z)
			.r(`fore${n}`, 0, 0, a.bend)
			.r(`hand${n}`, 0, 0, a.end ?? -0.1);
		p.r(`thigh${n}`, -z * (l.out ?? 0), 0, l.z)
			.r(`shin${n}`, 0, 0, l.bend)
			.r(`foot${n}`, 0, 0, l.end ?? 0)
			.r(`toe${n}`, 0, 0, -0.1);
	}
}
/** The pose of this person in this move, now. */
export function poseOf(w: Who, m: Move, c: Now, beat: number): Pose {
	const base = plain(m, c, beat, w.frame.hip);
	const own = w.moves?.[m];
	return own ? { ...base, ...own(c, beat, base) } : base;
}
void THREE;
