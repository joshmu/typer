// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The wolf. An animal: long in the leg, narrow, high at the shoulder, its head
 * carried low. Nothing on it looks at you kindly. Told to be enormous it does
 * not swell. The ground goes first, it gathers itself, and then it stands up,
 * and goes on standing up.
 */
import * as THREE from "three";
import type { Act, Body, State } from "../../contract";
import { type Foot, foot, lift, plant } from "../physics/feet";
import { Jerk, Lag } from "../physics/lag";
import { shaped } from "../road/shaped";
import { dress, type Heavy } from "./giant";
import { heavyMaterial, newSkin } from "./heavy";
import {
	clamp,
	type Joint,
	K,
	M,
	type P3,
	Puppet,
	rng,
	Sculpt,
	smooth,
} from "./sculpt";
import type { Nature, Wear } from "./states";

const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "hips", at: [1.2, 1.66, 0], up: "root" },
	{ name: "chest", at: [-0.1, 1.72, 0], up: "root" },
	{ name: "neck", at: [-0.82, 1.86, 0], up: "chest" },
	{ name: "neck2", at: [-1.24, 1.92, 0], up: "neck" },
	{ name: "head", at: [-1.62, 1.98, 0], up: "neck2" },
	{ name: "jaw", at: [-1.8, 1.85, 0], up: "head" },
	{ name: "earR", at: [-1.7, 2.17, 0.13], up: "head" },
	{ name: "earL", at: [-1.7, 2.17, -0.13], up: "head" },
	{ name: "tail0", at: [1.52, 1.62, 0], up: "hips" },
	{ name: "tail1", at: [1.95, 1.3, 0], up: "tail0" },
	{ name: "tail2", at: [2.25, 0.86, 0], up: "tail1" },
	...(["R", "L"] as const).flatMap((n): Joint[] => {
		const s = n === "R" ? 1 : -1;
		return [
			{ name: `arm${n}`, at: [-0.72, 1.36, 0.27 * s], up: "chest" },
			{ name: `fore${n}`, at: [-0.44, 0.98, 0.3 * s], up: `arm${n}` },
			{ name: `paw${n}`, at: [-0.6, 0.26, 0.3 * s], up: `fore${n}` },
			{ name: `thigh${n}`, at: [1.22, 1.44, 0.2 * s], up: "hips" },
			{ name: `shin${n}`, at: [0.9, 0.9, 0.28 * s], up: `thigh${n}` },
			{ name: `hock${n}`, at: [1.44, 0.55, 0.28 * s], up: `shin${n}` },
			{ name: `foot${n}`, at: [1.34, 0.14, 0.28 * s], up: `hock${n}` },
		];
	}),
];
const COAT = 0x5a5e66;
const DARK = 0x2b2e35;
const PALE = 0xc9c3b6;
const GUM = 0x2a0f10;
const FANG = 0xe4dcc6;
export const WOLF: Nature = {
	noun: "wolf",
	state: { size: 0, heat: 0, noise: 0, heart: -1, body: 0, water: 0 },
	kg: 520,
	chains: [
		{ name: "neck", joints: ["neck", "neck2", "head"], stiff: 160, damp: 0.8 },
		{ name: "jaw", joints: ["jaw"], stiff: 700, damp: 0.7 },
		{
			name: "tail",
			joints: ["tail0", "tail1", "tail2"],
			stiff: 40,
			damp: 0.35,
		},
	],
	soles: (["R", "L"] as const).flatMap((n) => {
		const k = n === "R" ? 1 : -1;
		return [
			{
				bone: `paw${n}`,
				at: [-0.72, 0, 0.3 * k] as P3,
				half: [0.13, 0.11] as [number, number],
			},
			{
				bone: `foot${n}`,
				at: [1.24, 0, 0.28 * k] as P3,
				half: [0.13, 0.11] as [number, number],
			},
		];
	}),
	mouth: { bone: "head", at: [-2.36, 1.8, 0], dir: [-1, 0, 0] },
	eyes: [[-1.952, 2.016, 0.026]],
};
function model(): THREE.BufferGeometry {
	return shaped("wolf", () => {
		const s = new Sculpt(J);
		const rnd = rng(11);
		s.of(M.fur, COAT);
		// the trunk: a deep keel of a chest, a high shoulder, a waist with nothing
		// in it
		s.egg("chest", [-0.52, 1.42, 0], [0.6, 0.5, 0.3], [0, 0, 0.18], 0.16)
			.egg("chest", [-0.62, 1.72, 0], [0.44, 0.34, 0.24], [0, 0, 0.2], 0.16)
			.egg("chest", [0.12, 1.5, 0], [0.62, 0.38, 0.27], [0, 0, 0.1], 0.16)
			.rod("chest", [-0.75, 1.98, 0], [0.5, 1.8, 0], 0.13, 0.11, 0.12)
			.rod("hips", [0.45, 1.72, 0], [1.3, 1.66, 0], 0.17, 0.2, 0.16)
			.egg("hips", [1.24, 1.52, 0], [0.36, 0.33, 0.25], [0, 0, -0.35], 0.14)
			.rod("chest", [-0.98, 1.38, 0], [-0.7, 1.12, 0], 0.18, 0.14, 0.14);
		// neck and skull
		s.rod("neck", [-0.7, 1.78, 0], [-1.24, 1.86, 0], 0.3, 0.23, 0.16).rod(
			"neck2",
			[-1.2, 1.88, 0],
			[-1.6, 1.96, 0],
			0.24,
			0.18,
			0.14,
		);
		s.egg("head", [-1.74, 2.02, 0], [0.26, 0.17, 0.185], [0, 0, 0.12], 0.08);
		s.rod(
			"head",
			[-1.88, 1.985, 0],
			[-2.33, 1.845, 0],
			0.122,
			0.066,
			0.07,
		).slab(
			"head",
			[-2.08, 1.95, 0],
			[0.28, 0.034, 0.055],
			[0, 0, 0.29],
			0.03,
			0.04,
		);
		s.both((k) => {
			s.rod(
				"head",
				[-1.98, 2.085, 0.105 * k],
				[-1.68, 2.13, 0.15 * k],
				0.04,
				0.055,
				0.045,
			)
				.rod(
					"head",
					[-1.66, 1.93, 0.16 * k],
					[-2.02, 1.9, 0.1 * k],
					0.075,
					0.045,
					0.06,
				)
				.egg(
					"head",
					[-1.955, 2.005, 0.128 * k],
					[0.075, 0.03, 0.05],
					[0, 0.5 * k, 0.42],
					0.02,
					true,
				);
		});
		s.of(M.leather, 0x0a0b0c)
			.egg("head", [-2.385, 1.885, 0], [0.05, 0.038, 0.05], [0, 0, 0.4], 0.02)
			.of(M.fur, COAT);
		s.rod("jaw", [-1.8, 1.8, 0], [-2.29, 1.722, 0], 0.075, 0.034, 0.05)
			.rod("jaw", [-1.72, 1.8, 0.07], [-1.9, 1.78, 0.05], 0.05, 0.05, 0.05)
			.rod("jaw", [-1.72, 1.8, -0.07], [-1.9, 1.78, -0.05], 0.05, 0.05, 0.05);
		// legs: bone and cord, one hard bulge at the top of each
		s.both((k, n) => {
			s.rod(
				"chest",
				[-0.56, 1.92, 0.15 * k],
				[-0.8, 1.36, 0.27 * k],
				0.13,
				0.15,
				0.1,
			)
				.rod(
					`arm${n}`,
					[-0.76, 1.36, 0.27 * k],
					[-0.46, 1.0, 0.3 * k],
					0.155,
					0.095,
					0.08,
				)
				.rod(
					`arm${n}`,
					[-0.55, 1.42, 0.24 * k],
					[-0.43, 1.02, 0.3 * k],
					0.12,
					0.07,
					0.08,
				)
				.rod(
					`fore${n}`,
					[-0.43, 1.0, 0.3 * k],
					[-0.6, 0.3, 0.3 * k],
					0.085,
					0.048,
					0.05,
				)
				.rod(
					`fore${n}`,
					[-0.5, 0.98, 0.31 * k],
					[-0.56, 0.68, 0.31 * k],
					0.075,
					0.05,
					0.05,
				)
				.egg(
					`fore${n}`,
					[-0.6, 0.3, 0.3 * k],
					[0.062, 0.075, 0.055],
					[0, 0, 0],
					0.04,
				)
				.rod(
					`paw${n}`,
					[-0.6, 0.27, 0.3 * k],
					[-0.67, 0.09, 0.3 * k],
					0.05,
					0.055,
					0.04,
				);
			for (let t = 0; t < 4; t++) {
				const z = (t - 1.5) * 0.058;
				s.rod(
					`paw${n}`,
					[-0.66, 0.08, (0.3 + z * 0.6) * k],
					[-0.8 + Math.abs(t - 1.5) * 0.03, 0.045, (0.3 + z * 1.15) * k],
					0.042,
					0.036,
					0.02,
				);
			}
			s.egg(
				`thigh${n}`,
				[1.14, 1.26, 0.235 * k],
				[0.25, 0.38, 0.13],
				[0, 0, -0.5],
				0.1,
			)
				.rod(
					`thigh${n}`,
					[1.12, 1.25, 0.25 * k],
					[0.9, 0.92, 0.28 * k],
					0.17,
					0.085,
					0.08,
				)
				.rod(
					`shin${n}`,
					[0.91, 0.91, 0.28 * k],
					[1.43, 0.57, 0.28 * k],
					0.088,
					0.042,
					0.05,
				)
				.rod(
					`shin${n}`,
					[1.16, 0.9, 0.27 * k],
					[1.45, 0.58, 0.28 * k],
					0.055,
					0.026,
					0.05,
				)
				.egg(
					`hock${n}`,
					[1.46, 0.56, 0.28 * k],
					[0.055, 0.065, 0.042],
					[0, 0, 0],
					0.03,
				)
				.rod(
					`hock${n}`,
					[1.45, 0.55, 0.28 * k],
					[1.34, 0.12, 0.28 * k],
					0.044,
					0.045,
					0.03,
				);
			for (let t = 0; t < 4; t++) {
				const z = (t - 1.5) * 0.055;
				s.rod(
					`foot${n}`,
					[1.33, 0.08, (0.28 + z * 0.6) * k],
					[1.18 + Math.abs(t - 1.5) * 0.03, 0.042, (0.28 + z * 1.15) * k],
					0.04,
					0.034,
					0.02,
				);
			}
		});
		s.rod("tail0", [1.46, 1.64, 0], [1.95, 1.3, 0], 0.085, 0.095, 0.1)
			.rod("tail1", [1.95, 1.3, 0], [2.25, 0.86, 0], 0.095, 0.08, 0.08)
			.rod("tail2", [2.25, 0.86, 0], [2.36, 0.42, 0], 0.08, 0.02, 0.06);
		const run = (p: THREE.Vector3, n: THREE.Vector3) => {
			const f = new THREE.Vector3(0.92, -0.38, 0);
			if (p.y < 1.15) {
				f.set(0.25, -1, 0);
			}
			if (p.x < -1.55) {
				f.set(0.95, 0.1 - (2.0 - p.y) * 0.6, Math.sign(p.z) * 0.25);
			}
			if (p.x > 1.5 && p.y > 0.4 && Math.abs(p.z) < 0.14) {
				f.set(0.7, -0.75, 0);
			}
			f.addScaledVector(n, -f.dot(n));
			return f.lengthSq() < 0.01 ? new THREE.Vector3(1, 0, 0) : f.normalize();
		};
		s.skin(0.034, run, 0.004, 0.06);
		const pale = new THREE.Color(PALE).convertSRGBToLinear();
		const dark = new THREE.Color(DARK).convertSRGBToLinear();
		pale.setHex(PALE);
		dark.setHex(DARK);
		s.paint((p, n, c) => {
			const leg = p.y < 0.95 && Math.abs(p.z) > 0.12;
			const belly =
				smooth(0.15, -0.7, n.y) * (p.x > -1.2 && p.x < 1.2 ? 1 : 0.4);
			const cheek = p.x < -1.6 && p.y < 1.93 ? 0.55 : 0;
			c.lerp(
				pale,
				Math.max(
					belly * 0.5,
					cheek * 0.95,
					p.x < -1.95 ? smooth(0.6, -0.2, n.y) * 0.6 : 0,
					leg ? smooth(0.95, 0.2, p.y) * 0.1 : 0,
				),
			);
			if (p.x < -2.35 && p.y > 1.855) {
				c.copy(dark).multiplyScalar(0.25);
			}
			/* the line of the lip */
			if (
				p.x < -1.85 &&
				Math.abs(p.y - (1.8 + (p.x + 2.33) * -0.05 + 0.0)) < 0.018 &&
				n.y < 0.2
			) {
				c.multiplyScalar(0.25);
			}
			c.lerp(dark, smooth(1.75, 2.05, p.y) * 0.75);
			if (
				p.x > -2.05 &&
				p.x < -1.86 &&
				p.y > 1.94 &&
				p.y < 2.05 &&
				Math.abs(p.z) > 0.07
			) {
				c.multiplyScalar(0.1);
			}
		});
		// hair, in blades that lie the way the wind of its own running would lay
		// them. Long on the neck and the shoulder, short on the leg
		type Spot = {
			p: THREE.Vector3;
			n: THREE.Vector3;
			c: THREE.Color;
			w: [number, number][];
			f: THREE.Vector3;
		};
		const spots = [...s.spots()] as Spot[];
		const pick: Spot[] = [];
		const grid = new Map<string, number>();
		const long = (p: THREE.Vector3, n: THREE.Vector3) => {
			const top = smooth(0.1, 0.9, n.y);
			if (p.x < -1.93 || p.y < 0.62) {
				return 0;
			}
			if (p.x < -1.62) {
				return p.y > 1.98 ? 0.1 : 0.15;
			}
			if (p.x < -0.15 && p.y > 1.2) {
				return 0.24 + 0.24 * top + (p.x < -0.6 && p.y < 1.5 ? 0.1 : 0);
			}
			if (p.x > 1.5) {
				return 0.3;
			}
			if (p.y > 1.55) {
				return 0.17 + 0.15 * top;
			}
			if (p.y < 1.0) {
				return n.x > 0.3 ? 0.1 : 0;
			}
			return 0.13;
		};
		for (let i = spots.length - 1; i > 0; i--) {
			const j = Math.floor(rnd() * (i + 1));
			[spots[i], spots[j]] = [spots[j], spots[i]];
		}
		for (const q of spots) {
			const l = long(q.p, q.n);
			if (!l) {
				continue;
			}
			const g = l * 0.4;
			const key = `${Math.round(q.p.x / g)},${Math.round(q.p.y / g)},${Math.round(q.p.z / g)}`;
			if (grid.has(key)) {
				continue;
			}
			grid.set(key, 1);
			pick.push(q);
		}
		let third = 0;
		for (const q of pick) {
			const l = long(q.p, q.n) * (0.75 + rnd() * 0.6);
			const top = smooth(0.25, 0.9, q.n.y);
			const d = q.f
				.clone()
				.addScaledVector(q.n, 0.22 + top * 0.38 + rnd() * 0.12);
			d.x += (rnd() - 0.5) * 0.2;
			d.y += (rnd() - 0.5) * 0.2;
			d.z += (rnd() - 0.5) * 0.25;
			const c = q.c.clone().multiplyScalar(0.65 + rnd() * 0.75);
			s.of(M.fur, 0).as(K.hair, rnd()).hued(c);
			/* every third has the ridge along it that catches the light */
			s.whole = third++ % 3 === 0;
			s.blade(
				"chest",
				q.p.clone().addScaledVector(q.n, -0.02),
				d,
				q.n,
				l,
				l * (0.27 + rnd() * 0.12),
				0.24,
				q.w,
			);
		}
		s.as(K.body);
		// ears laid back
		s.of(M.fur, 0x3a3d45);
		s.both((k, n) => {
			s.blade(
				`ear${n}`,
				V(-1.76, 2.1, 0.12 * k),
				V(0.5, 0.85, 0.24 * k),
				V(-0.7, 0.4, 0.65 * k),
				0.36,
				0.2,
				0.25,
			);
			s.blade(
				`ear${n}`,
				V(-1.71, 2.1, 0.13 * k),
				V(0.7, 0.62, 0.26 * k),
				V(0.4, 0.2, k),
				0.26,
				0.14,
				0.3,
			);
		});
		// mouth: long teeth, not many, none of them alike
		s.of(M.bone, FANG);
		s.both((k) => {
			s.blade(
				"head",
				V(-2.33, 1.8, 0.052 * k),
				V(0.06, -1, 0.1 * k),
				V(-1, 0, 0.3 * k),
				0.175,
				0.052,
				0.5,
			);
			s.blade(
				"jaw",
				V(-2.27, 1.735, 0.04 * k),
				V(-0.05, 1, 0.12 * k),
				V(-1, 0, 0.3 * k),
				0.13,
				0.045,
				0.5,
			);
			for (let i = 0; i < 5; i++) {
				s.blade(
					"head",
					V(-2.23 + i * 0.085, 1.8 + i * 0.012, (0.06 + i * 0.008) * k),
					V(0.05, -1, 0.06 * k),
					V(-0.4, 0, k),
					0.052 + (i % 2) * 0.026 + (i === 3 ? 0.03 : 0),
					0.042,
					0.4,
				);
				s.blade(
					"jaw",
					V(-2.17 + i * 0.08, 1.755 + i * 0.012, (0.048 + i * 0.006) * k),
					V(0.05, 1, 0.06 * k),
					V(-0.4, 0, k),
					0.045 + ((i + 1) % 2) * 0.022,
					0.036,
					0.4,
				);
			}
			for (const z of [0.012, 0.034]) {
				s.blade(
					"head",
					V(-2.37, 1.79, z * k),
					V(-0.1, -1, 0),
					V(-1, 0, 0),
					0.045,
					0.024,
					0.4,
				);
			}
		});
		s.of(M.leather, GUM)
			.block("jaw", [-2.03, 1.772, 0], [0.5, 0.022, 0.085], [0, 0, 0.17], 0.01)
			.block("head", [-2.06, 1.815, 0], [0.52, 0.02, 0.1], [0, 0, 0.28], 0.01);
		// one small cold point where the eye is, deep under the bone
		s.of(M.bone, 0xfff3c4);
		s.both((k) => {
			const c = V(-1.952, 2.012, 0.122 * k);
			s.face(
				"head",
				[
					c.clone().add(V(-0.038, -0.01, -0.012 * k)),
					c.clone().add(V(0.0, 0.012, 0.004 * k)),
					c.clone().add(V(0.036, 0.018, 0.012 * k)),
					c.clone().add(V(0.004, -0.01, 0.006 * k)),
				],
				9,
				V(-0.2, 0, k),
			);
		});

		// claws
		s.of(M.bone, 0x1a1a1b);
		s.both((k, n) => {
			for (let t = 0; t < 4; t++) {
				const z = (t - 1.5) * 0.058;
				s.blade(
					`paw${n}`,
					V(-0.815 + Math.abs(t - 1.5) * 0.03, 0.05, (0.3 + z * 1.15) * k),
					V(-1, -0.5, 0),
					V(0, 1, 0),
					0.085,
					0.032,
					0.6,
				);
				s.blade(
					`foot${n}`,
					V(1.165 + Math.abs(t - 1.5) * 0.03, 0.045, (0.28 + z * 1.15) * k),
					V(-1, -0.5, 0),
					V(0, 1, 0),
					0.07,
					0.028,
					0.6,
				);
			}
		});
		return s.build(15000);
	});
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/**
 * When the ground takes a knock as it grows, if it has no ground to stand on:
 * the first comes from the ground itself.
 */
const ALL = [
	[1, 0.1, 0.5, 0, 0],
	[2, 0.8, 1, -0.75, 0.3],
	[4, 1.38, 1, -0.75, -0.3],
	[8, 1.85, 0.7, 1.3, 0.3],
] as const;
const FIRST = [ALL[0]] as const;
/**
 * Told size, drawn size. The road is laid for the smaller number it always was;
 * what stands beside it is this.
 */
const DRAWN = [0.34, 0.6, 1.28, 2.6, 6.4, 7.4];
const T = V(0, 0, 0);
const P = V(0, 0, 0);
const L = V(0, 0, 0);
export class Wolf implements Heavy {
	readonly root = new THREE.Group();
	readonly bounds = { width: 4.5, height: 2.4, depth: 1 };
	readonly skin = newSkin();
	readonly wear: Wear;
	readonly vastAt = 4;
	play: Heavy["play"] = () => {};
	private p: Puppet;
	private s: State = {
		size: 0,
		heat: 0,
		noise: 0,
		heart: -1,
		body: 0,
		water: 0,
	};
	private t = 0;
	private k = DRAWN[2];
	private from = DRAWN[2];
	private to = DRAWN[2];
	private grow = 9;
	private act_ = "";
	private at = 9;
	prey: THREE.Vector3 | null = null;
	/** It has seen what is coming after him. */
	alarm = false;
	private rear = 0;
	stamp: Heavy["stamp"] = () => {};
	private look = new THREE.Vector2();
	readonly sink = { deep: 0, wide: 1 };
	private stamped = 0;
	private cried = 0;
	constructor() {
		this.p = new Puppet(J, model(), heavyMaterial(this.skin));
		this.root.add(this.p.mesh);
		this.wear = dress(this.p, this.skin, WOLF);
		this.wear.make(() => this.update(0));
	}
	/**
	 * Height of the ground, so that it can stand on it. Four feet, in the world:
	 * a foot that is down does not move, whatever the body above it does.
	 */
	floor: ((x: number, z: number) => number) | null = null;
	readonly feet: Foot[] = [foot(), foot(), foot(), foot()];
	private stood = false;
	/** Farthest a foot moved while it was down, centimetres. */
	slid = 0;
	private shift = new Lag();
	private heel = new Lag();
	private tail = Array.from({ length: 6 }, () => new Lag());
	private jaw = new Lag();
	private nod = new Lag();
	private hip = new Jerk();
	private crown = new Jerk();
	private ground = 0;
	private wave = 0;
	/**
	 * Where the feet want to be, in its own space, R fore, L fore, R hind, L
	 * hind: under the shoulder and the hip, closer in when small.
	 */
	private home(i: number, vast: number, out: THREE.Vector3) {
		const R = i % 2 === 0;
		return i < 2
			? out.set(
					-0.6 - 0.1 * vast * (R ? 1.6 : 0.2) + (R ? 0 : 0.16),
					0,
					(0.3 + 0.03 * vast) * (R ? 1 : -1),
				)
			: out.set(1.34 + (R ? 0.12 : -0.14), 0, 0.28 * (R ? 1 : -1));
	}
	/**
	 * The weight goes over first, then a foot comes up, and it comes down hard.
	 * Two at a time, crosswise, when it must hurry.
	 */
	private stand(dt: number, vast: number) {
		const { feet, root, k } = this;
		const floor = this.floor as (x: number, z: number) => number;
		const c = Math.cos(root.rotation.y);
		const n = Math.sin(root.rotation.y);
		const s = root.scale.x;
		const o = root.position;
		const at = (i: number) => {
			this.home(i, vast, P);
			const x = P.x * k * s;
			const z = P.z * k * s;
			return P.set(o.x + c * x + n * z, 0, o.z - n * x + c * z);
		};
		if (!this.stood || Math.hypot(feet[0].x - o.x, feet[0].z - o.z) > 9 * k) {
			this.stood = true;
			feet.forEach((f, i) => {
				at(i);
				f.x = f.tx = P.x;
				f.z = f.tz = P.z;
				f.down = true;
				f.u = 1;
				f.hold = -1;
				f.y = floor(f.x, f.z);
			});
		}
		const up = feet.reduce((m, f) => m + (f.down && f.hold < 0 ? 0 : 1), 0);
		let worst = -1;
		let w = 0.17 * k;
		feet.forEach((f, i) => {
			at(i);
			if (!f.down) {
				if (f.u < 0.75) {
					f.tx = P.x;
					f.tz = P.z;
				}
				return;
			}
			if (f.hold >= 0) {
				f.tx = P.x;
				f.tz = P.z;
				return;
			}
			const d = Math.hypot(P.x - f.x, P.z - f.z);
			if (d > w) {
				w = d;
				worst = i;
			}
		});
		const T = 0.27 * Math.sqrt(k / 1.28);
		const cross = feet.findIndex((f) => !f.down || f.hold >= 0);
		if (
			worst >= 0 &&
			(up === 0 || (up === 1 && cross === 3 - worst && w > 0.3 * k))
		) {
			at(worst);
			lift(
				feet[worst],
				P.x,
				P.z,
				T,
				0.17 * k + Math.min(0.12 * k, w * 0.1),
				0.1 * Math.sqrt(k / 1.28),
			);
		}
		let sx = 0;
		let sz = 0;
		let low = 0;
		feet.forEach((f, i) => {
			const x0 = f.x;
			const z0 = f.z;
			const was = f.down;
			const hit = plant(f, dt, floor);
			if (hit) {
				const q = clamp(k / 5.5, 0.05, 1);
				if (k > 2) {
					this.stamp(
						q,
						c * (f.x - o.x) - n * (f.z - o.z),
						n * (f.x - o.x) + c * (f.z - o.z),
					);
				}
				this.heel.v += (i < 2 ? -1 : 1) * 0.3 * q;
				this.wave = 1;
			} else if (f.down && was) {
				this.slid = Math.max(this.slid, Math.hypot(f.x - x0, f.z - z0) * 100);
			}
			/* away from the one that is to come up */
			if (!f.down || f.hold >= 0) {
				sz += i % 2 === 0 ? -1 : 1;
				sx += i < 2 ? 1 : -1;
			}
			low += f.down ? f.y : f.fy;
		});
		this.ground +=
			(low / 4 - this.ground) *
			(Math.abs(low / 4 - this.ground) > 6 * k ? 1 : 1 - Math.exp(-dt * 9));
		const hz = 1.5 / Math.sqrt(k / 1.28);
		this.shift.step(dt, sz * 0.085, 0, hz, 0.5);
		this.heel.step(dt, sx * 0.02, 0, hz, 0.35);
	}
	path() {
		return null;
	}
	get drawn() {
		return this.k;
	}
	/** How much of the way up it is, 0 to 1. */
	get risen() {
		return this.grow > 8 || this.to <= this.from || this.to < 4
			? 1
			: Math.min(1, this.rise());
	}
	set(s: State, snap?: boolean, said?: keyof State) {
		this.wear.set(s, snap, said);
		const i = clamp(s.size + 2, 0, 5);
		const a = Math.floor(i);
		const to = DRAWN[a] + ((DRAWN[a + 1] ?? DRAWN[a]) - DRAWN[a]) * (i - a);
		if (snap) {
			this.k = this.from = this.to = to;
			this.grow = 9;
		} else if (Math.abs(to - this.to) > 0.01) {
			this.from = this.k;
			this.to = to;
			this.grow = 0;
			this.stamped = 0;
		}
		this.s = { ...s };
		if (snap) {
			this.update(0);
		}
	}
	act(what: Act) {
		this.act_ = what;
		this.at = 0;
	}
	/** 0 to 1, how far it has got to its feet. */
	private rise() {
		const g = this.grow;
		return g > 8
			? 1
			: 0.1 * smooth(0.18, 0.55, g) +
					0.58 * smooth(0.45, 1.15, g) +
					0.32 * smooth(1.05, 1.75, g);
	}
	update(dt: number) {
		const p = this.p;
		const one = (v: number) => Math.min(1, v);
		const w = this.wear.w;
		const loud = one(w.loud);
		const hungry = one(w.hungry);
		const wet = one(w.wet);
		const burn = one(w.burn);
		const ice = one(w.ice);
		const tiny = one(w.tiny);
		const iron = one(w.iron);
		const ticks = dt * this.wear.alive;
		this.t += ticks;
		this.at += dt;
		const big = this.to > this.from;
		const G = this.grow;
		this.grow = Math.min(9, this.grow + dt);
		const up = this.rise();
		this.k = this.from + (this.to - this.from) * (big ? up : smooth(0, 0.6, G));
		const vast = smooth(2.2, 5, this.k);
		const slow = 1 / Math.sqrt(Math.max(0.5, this.k / 1.3));
		const t = this.t * slow;
		this.skin.uSize.value = this.k;
		p.mesh.scale.setScalar(this.k);
		// the ground goes before it does
		const deep =
			big && this.to > 4
				? smooth(0, 0.6, G) * 0.62 + smooth(0.6, 1.3, G) * 0.38
				: this.to > 4
					? 1
					: 0;
		this.sink.deep = deep * (this.to > 4 ? 9.2 : 0);
		this.sink.wide = 17;
		if (big && this.to > 4) {
			for (const [i, when, n, x, z] of this.floor ? FIRST : ALL) {
				if (G > when && !(this.stamped & i)) {
					this.stamped |= i;
					this.stamp(n, x * this.k, z * this.k);
				}
			}
		}
		if (this.floor) {
			this.root.updateWorldMatrix(true, false);
			this.stand(dt, vast);
		}
		p.zero();
		if (this.floor) {
			p.m(
				"root",
				0,
				clamp((this.ground - this.root.position.y) / this.k, -1.2, 1.2),
				this.shift.a,
			);
			p.r("root", this.shift.a * 0.35, 0, this.heel.a);
		}
		const breath = Math.sin(t * 1.9);
		const crouch = big ? smooth(0, 0.2, G) * (1 - smooth(0.36, 0.95, G)) : 0;
		const slam = big ? smooth(0.7, 0.8, G) * (1 - smooth(0.8, 1.3, G)) : 0;
		const asleep = one(w.asleep);
		const kind = one(w.kind / 2) * (1 - asleep);
		const snarl =
			this.act_ === "notice" || this.act_ === "become" || this.act_ === "strain"
				? smooth(0, 0.25, this.at) * (1 - smooth(1.2, 2, this.at))
				: 0;
		const bite =
			this.act_ === "eat"
				? smooth(0, 0.3, this.at) * (1 - smooth(0.34, 0.42, this.at))
				: 0;
		const roar =
			big && this.to > 4 ? smooth(1.35, 1.7, G) * (1 - smooth(2.7, 3.4, G)) : 0;
		/* it pushes, and for a moment the ground gives and it does not */
		const push =
			big && this.to > 4 ? smooth(0.3, 0.5, G) * (1 - smooth(0.85, 1.1, G)) : 0;
		p.m(
			"root",
			0.006 * push * Math.sin(this.t * 71),
			0.01 * push * Math.sin(this.t * 53),
			0.006 * push * Math.sin(this.t * 61),
		);
		const low =
			-0.03 -
			0.1 * (1 - vast) -
			crouch * 0.42 -
			asleep * 0.8 -
			0.32 * hungry -
			0.1 * iron -
			0.06 * wet -
			slam * 0.06 +
			breath * 0.008;
		p.m(
			"chest",
			0.05 * crouch - 0.3 * hungry + 0.12 * kind,
			low - 0.84 * kind,
			0,
		)
			.m(
				"hips",
				-0.04 * crouch + 0.1 * asleep,
				low * 0.8 + 0.02 - 0.18 * asleep - 0.015 * vast,
				-0.075 * vast,
			)
			.r("chest", 0, 0, 0.42 * kind - 0.16 * loud - 0.1 * burn)
			.r("hips", 0, 0, 0.16 * kind)
			.r("chest", 0.02 * Math.sin(t * 0.7), 0, crouch * 0.05 - vast * 0.03)
			.r("hips", 0, 0, crouch * -0.06);
		// where it looks. Small: under its brow, up the road. Vast: straight down
		let yaw = 0;
		let pitch = 0;
		if (this.prey) {
			L.copy(this.prey);
			this.root.worldToLocal(L).multiplyScalar(1 / this.k);
			L.sub(P.set(-1.5, 1.9, 0));
			yaw = clamp(Math.atan2(L.z, -L.x), -1.1, 1.1);
			pitch = clamp(Math.atan2(L.y, Math.hypot(L.x, L.z)), -0.9, 0.5);
		}
		const e = 1 - Math.exp(-dt * 2.6 * slow);
		this.look.x += (yaw - this.look.x) * e;
		this.look.y += (pitch - this.look.y) * e;
		const Y = this.look.x * (0.42 + 0.3 * vast);
		const N = -this.look.y;
		const down = 0.3 * (1 - vast) + 0.25 * crouch;
		p.r(
			"neck",
			0,
			Y * 0.3,
			down * 0.9 -
				vast * 0.3 +
				N * 0.3 * vast -
				roar * 0.04 +
				asleep * 0.6 -
				kind * 0.3 +
				0.015 * breath,
		)
			.r("neck2", 0, Y * 0.35, down * 0.4 - vast * 0.1 + N * 0.45 * vast)
			.r(
				"head",
				0.04 * Math.sin(t * 0.9),
				Y * 0.45,
				-down * 0.8 +
					vast * 0.3 +
					N * 0.55 * vast +
					0.03 * Math.sin(t * 1.3) -
					snarl * 0.08 -
					roar * 0.12,
			);
		// howling, lunging, bowed, curled up, soaked, on fire, stopped in the
		// middle of a snarl
		{
			const m = (a: number[]) =>
				a[0] * loud +
				a[1] * hungry +
				a[2] * kind +
				a[3] * asleep +
				a[4] * wet +
				a[5] * burn +
				a[6] * ice;
			const side = asleep;
			p.r(
				"neck",
				0,
				0.9 * side - 0.25 * ice,
				m([-0.95, 0.02, 0.36, 0.42, 0.3, -0.3, -0.25]),
			)
				.r(
					"neck2",
					0,
					0.8 * side - 0.2 * ice,
					m([-0.38, -0.08, 0.1, 0.1, 0.22, -0.25, -0.1]),
				)
				.r(
					"head",
					0,
					0.5 * side - 0.3 * ice,
					m([0.12, -0.12, -0.55, -0.35, -0.3, 0.25, 0.1]),
				)
				.r("jaw", 0, 0, m([0.42, 0.78, 0, 0, 0.05, 0.62, 0.5]));
			for (let i = 0; i < 3; i++) {
				p.r(
					`tail${i}`,
					0,
					0.75 * asleep,
					m([0.1, -0.3, 0.12, -0.15 + 0.25 * i, 0.3, -0.35, -0.2]),
				);
			}
			if (kind || loud) {
				p.r("earR", 0, 0, -0.45 * kind - 0.3 * loud).r(
					"earL",
					0,
					0,
					-0.45 * kind - 0.3 * loud,
				);
			}
			if (hungry) {
				p.b("hips").scale.set(1, 1 - 0.1 * hungry, 1 - 0.14 * hungry);
			}
			if (tiny) {
				p.b("head").scale.setScalar(1 + 0.42 * tiny);
				p.b("chest").position.y -= 0.12 * tiny;
				p.b("hips").position.y -= 0.12 * tiny;
			}
			this.wear.raise =
				0.55 * loud + 1.25 * hungry + 0.4 * burn + 0.45 * ice + 0.3 * snarl;
			this.wear.breath +=
				(0.55 * loud +
					0.35 * hungry * (0.5 + 0.5 * breath) +
					0.5 * roar -
					this.wear.breath) *
				(1 - Math.exp(-ticks * 6));
			this.wear.aim(loud > 0.3 ? -0.8 : -1.1, loud > 0.3 ? 1.1 : 0.05, 0);
			if (loud > 0.5 && this.cried < 0.5) {
				this.play(0.8);
			}
			this.cried = loud;
		}
		this.rear +=
			((this.alarm && vast > 0.5 ? 1 : 0) - this.rear) *
			(1 - Math.exp(-dt * 2.4));
		const rr = this.rear;
		p.r("chest", 0, 0, -0.1 * rr)
			.r("neck", 0, 0, -0.52 * rr)
			.r("neck2", 0, 0, -0.1 * rr)
			.r("head", 0, 0, 0.52 * rr);
		const gape =
			0.45 * rr +
			0.05 +
			snarl * 0.24 +
			bite * 0.6 +
			roar * 0.72 +
			vast * 0.12 +
			0.03 * breath * vast;
		const own = this.hang(dt, vast);
		p.r(
			"jaw",
			0,
			0,
			Math.max(
				0.02,
				this.jaw.step(
					dt,
					gape,
					-own.y * 0.5,
					2.6 / Math.sqrt(this.k / 1.28),
					0.3,
					0.0,
					1.15,
				),
			),
		);
		const flick = Math.max(0, Math.sin(this.t * 1.7) - 0.93) * 6;
		p.r("earR", 0, 0.2 * flick, -0.25 * snarl - 0.3 * roar - 0.1 * flick).r(
			"earL",
			0,
			0,
			-0.25 * snarl - 0.3 * roar,
		);
		for (let i = 0; i < 3; i++) {
			const f = (1.25 - 0.2 * i) / Math.sqrt(this.k / 1.28);
			const before = i ? this.tail[i * 2 - 2] : null;
			const beside = i ? this.tail[i * 2 - 1] : null;
			const lz = this.tail[i * 2].step(
				dt,
				0.06 * Math.sin(t * 0.8 - i) +
					(i ? 0 : -0.25 * snarl - 0.5 * roar + 0.2 * (1 - vast)),
				own.hy * (0.9 + 0.5 * i) + (before ? before.v * 1.5 : 0),
				f,
				0.16,
				-1.1,
				0.9,
			);
			const ly = this.tail[i * 2 + 1].step(
				dt,
				0.12 * Math.sin(t * 1.1 - i * 0.8) +
					/* vast, it carries it on the far side of the road: words go down over its back */ vast *
						[0.62, 0.3, 0.15][i],
				own.hz * (0.9 + 0.5 * i) + (beside ? beside.v * 1.5 : 0),
				f,
				0.16,
				-1,
				1,
			);
			p.r(`tail${i}`, 0, ly, lz);
		}
		// four feet, and they stay where they are put. As it rises it takes two
		// steps to hold itself up
		const step = (a: number, b: number) =>
			big && this.to > 4 ? Math.sin(Math.PI * clamp((G - a) / (b - a))) : 0;
		const D = 1;
		for (const [n, z, arm] of [
			["R", 1, step(0.42, 0.8)],
			["L", -1, step(1.02, 1.38)],
		] as const) {
			const up = n === "R" ? ice * 0.55 : 0;
			T.set(
				-0.6 -
					0.1 * vast * (n === "R" ? 1.6 : 0.2) -
					arm * 0.25 +
					(n === "L" ? 0.16 : 0) -
					0.52 * kind -
					0.42 * asleep -
					hungry * (n === "R" ? 0.42 : 0.05) -
					0.22 * up,
				0.26 + arm * 0.55 - 0.08 * asleep - 0.06 * kind + up,
				(0.3 + 0.03 * vast) * z,
			);
			let air = arm;
			if (this.floor) {
				const f = this.feet[n === "R" ? 0 : 1];
				T.set(f.x, f.y + 0.26 * this.k, f.z);
				p.mesh.worldToLocal(T);
				air = f.down ? 0 : Math.sin(Math.PI * f.u);
			}
			p.reach(`arm${n}`, `fore${n}`, `paw${n}`, T, P.set(1, 0.15, 0), 1.16);
			p.b(`paw${n}`).quaternion.premultiply(
				Qz(air * 0.7 + 0.9 * up, p, `fore${n}`),
			);
		}
		for (const [n, z, arm] of [
			["R", 1, step(1.5, 1.85)],
			["L", -1, 0],
		] as const) {
			T.set(
				1.44 + (n === "R" ? 0.12 : -0.14) + 0.22 * hungry - 0.3 * asleep,
				0.55 + arm * 0.3 - 0.36 * asleep,
				(0.28 + 0.12 * asleep) * z,
			);
			if (this.floor) {
				const f = this.feet[n === "R" ? 2 : 3];
				T.set(f.x, f.y + 0.55 * this.k, f.z);
				p.mesh.worldToLocal(T);
				T.x += 0.1;
			}
			p.reach(`thigh${n}`, `shin${n}`, `hock${n}`, T, P.set(-1, 0.1, 0), 1.16);
			if (asleep > 0.01) {
				p.b(`hock${n}`).rotateZ(-1.15 * asleep);
				p.b(`foot${n}`).rotateZ(1.15 * asleep);
			}
		}
		this.wear.update(dt, this.k, 2.4);
		if (
			this.act_ === "leave" ||
			this.act_ === "burnUp" ||
			this.act_ === "melt" ||
			this.act_ === "shatter"
		) {
			p.mesh.scale.multiplyScalar(
				Math.max(0.01, 1 - smooth(0.2, 0.9, this.at)),
			);
		}
	}
	private felt = { y: 0, hy: 0, hz: 0 };
	/**
	 * What the head and the hips have just been through, in lengths of itself: it
	 * is what throws the jaw, the tail and the ends of the hair about.
	 */
	private hang(dt: number, vast: number) {
		const o = this.felt;
		if (!this.floor) {
			return o;
		}
		const { p, k } = this;
		p.mesh.updateWorldMatrix(true, false);
		p.b("root").updateWorldMatrix(false, true);
		p.b("head").getWorldPosition(L);
		const c = this.crown.feel(dt, L.x, L.y, L.z, 40);
		p.b("hips").getWorldPosition(L);
		const h = this.hip.feel(dt, L.x, L.y, L.z, 40);
		o.y = c.y / k;
		const a = this.root.rotation.y;
		o.hy = h.y / k;
		o.hz = (Math.sin(a) * h.x + Math.cos(a) * h.z) / k;
		this.wave = Math.max(0, this.wave - dt * 0.9);
		// the ends of the hair: behind the body, and the wind in them
		const g = this.skin.uLag.value;
		const w = 0.012 * (1 + vast);
		const lx = clamp(
			-(Math.cos(a) * h.x - Math.sin(a) * h.z) * 0.006,
			-0.06,
			0.06,
		);
		const ly = clamp(-h.y * 0.006, -0.09, 0.09);
		const e = 1 - Math.exp(-dt * 9);
		g.x += (lx + w * (1.1 + Math.sin(this.t * 2.1)) - g.x) * e;
		g.y += (ly + w * 0.4 * Math.sin(this.t * 2.9 + 1) - g.y) * e;
		g.z += (w * 0.7 * Math.sin(this.t * 1.7) - g.z) * e;
		void this.nod;
		return o;
	}
	/**
	 * The parts that things must not pass through: middle, turn and half of each,
	 * in the world.
	 */
	solids(
		out: (
			i: number,
			x: number,
			y: number,
			z: number,
			q: THREE.Quaternion,
		) => void,
	) {
		const { p } = this;
		["chest", "hips", "pawR", "pawL", "hockR", "hockL"].forEach((n, i) => {
			const b = p.b(n);
			b.getWorldPosition(L);
			b.getWorldQuaternion(QW);
			out(i, L.x, L.y, L.z, QW);
		});
	}
	/** The middle of its head, in the world. */
	head(out: THREE.Vector3) {
		return this.p.b("head").getWorldPosition(out);
	}
	get build() {
		return {
			kg: this.wear.mass,
			chains: WOLF.chains,
			soles: WOLF.soles,
			parts: this.wear.parts(),
		};
	}
	dispose() {
		this.wear.dispose();
		this.p.dispose();
		this.root.removeFromParent();
		(this.p.mesh.material as THREE.Material).dispose();
	}
}
const QW = new THREE.Quaternion();
const Z = new THREE.Quaternion();
const Qz = (a: number, _p: Puppet, _n: string) =>
	Z.setFromEuler(new THREE.Euler(0, 0, a));
