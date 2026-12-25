// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The boar. It went through a village once, and most of the village is still in
 * it: the palisade, the gate, and the bell they rang when they saw it coming.
 * That is the bell you hear.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { Giant, type Lane } from "./giant";
import { horn } from "./lay";
import { among, box, coat, cord, hex, level, plant, stake, V } from "./odds";
import {
	clamp,
	type Joint,
	K,
	M,
	type P3,
	rng,
	Sculpt,
	smooth,
} from "./sculpt";
import type { Nature, Weights } from "./states";

const LEG = {
	a: [-0.62, 1.46, 0.5],
	f: [-0.46, 0.8, 0.56],
	h: [-0.66, 0.2, 0.52],
	t: [1.28, 1.24, 0.38],
	k: [1.58, 0.64, 0.46],
	g: [1.34, 0.18, 0.44],
} as const;
const TIP: P3 = [-3.02, 1.98, 1.02];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "hips", at: [0.9, 1.5, 0], up: "root" },
	{ name: "chest", at: [0.1, 1.7, 0], up: "hips" },
	{ name: "neck", at: [-1.0, 1.9, 0], up: "chest" },
	{ name: "head", at: [-1.5, 1.8, 0], up: "neck" },
	{ name: "jaw", at: [-1.72, 1.34, 0], up: "head" },
	{ name: "earR", at: [-1.52, 2.16, 0.34], up: "head" },
	{ name: "earL", at: [-1.52, 2.16, -0.34], up: "head" },
	{ name: "rope", at: TIP, up: "head" },
	{ name: "bell", at: [TIP[0], TIP[1] - 0.34, TIP[2]], up: "rope" },
	{ name: "tongue", at: [TIP[0], TIP[1] - 0.44, TIP[2]], up: "bell" },
	{ name: "pale", at: [-0.45, 2.55, 0], up: "chest" },
	{ name: "gate", at: [0.92, 2.14, 0.3], up: "hips" },
	{ name: "tail0", at: [1.8, 1.62, 0], up: "hips" },
	{ name: "tail1", at: [2.02, 1.36, 0], up: "tail0" },
	...(["R", "L"] as const).flatMap((n): Joint[] => {
		const k = n === "R" ? 1 : -1;
		const z = (p: readonly [number, number, number]): P3 => [
			p[0],
			p[1],
			p[2] * k,
		];
		return [
			{ name: `arm${n}`, at: z(LEG.a), up: "chest" },
			{ name: `fore${n}`, at: z(LEG.f), up: `arm${n}` },
			{ name: `hoof${n}`, at: z(LEG.h), up: `fore${n}` },
			{ name: `thigh${n}`, at: z(LEG.t), up: "hips" },
			{ name: `hock${n}`, at: z(LEG.k), up: `thigh${n}` },
			{ name: `foot${n}`, at: z(LEG.g), up: `hock${n}` },
		];
	}),
];
export const BOAR: Nature = {
	noun: "boar",
	state: { size: 1, heat: 0, noise: 1, heart: -1, body: 0, water: 0 },
	kg: 2600,
	plates: 420,
	folds: 480,
	grain: 46,
	raise: 0.25,
	chains: [
		{ name: "neck", joints: ["neck", "head"], stiff: 120, damp: 0.7 },
		{ name: "jaw", joints: ["jaw"], stiff: 500, damp: 0.6 },
		{ name: "bell", joints: ["rope", "bell", "tongue"], stiff: 26, damp: 0.1 },
		{ name: "gate", joints: ["gate"], stiff: 34, damp: 0.16 },
		{ name: "fence", joints: ["pale"], stiff: 200, damp: 0.3 },
		{ name: "tail", joints: ["tail0", "tail1"], stiff: 60, damp: 0.3 },
		{ name: "ears", joints: ["earR", "earL"], stiff: 160, damp: 0.35 },
	],
	soles: (["R", "L"] as const).flatMap((n) => {
		const k = n === "R" ? 1 : -1;
		return [
			{
				bone: `hoof${n}`,
				at: [-0.72, 0, 0.52 * k] as P3,
				half: [0.17, 0.14] as [number, number],
			},
			{
				bone: `foot${n}`,
				at: [1.28, 0, 0.44 * k] as P3,
				half: [0.16, 0.13] as [number, number],
			},
		];
	}),
	mouth: { bone: "head", at: [-2.9, 1.2, 0], dir: [-1, 0, 0] },
};
const COAT = 0x2b2521;
const GREY = 0x6c6459;
const MUD = 0x4a3f31;
const HOOF = 0x15130f;
const TUSK = 0xf0e4c2;
const PALE = 0xddd2ba;
const IRON = 0x2a2c2e;
function model(): THREE.BufferGeometry {
	return shaped("boar", () => {
		const s = new Sculpt(J);
		const rnd = rng(77);
		// ---- a wedge: all shoulder, no waist, and hindquarters that only have to
		// keep up
		s.of(M.fur, COAT)
			.egg("chest", [-0.42, 1.8, 0], [0.92, 0.94, 0.7], [0, 0, 0.35], 0.2)
			.egg("chest", [-0.46, 2.32, 0], [0.62, 0.36, 0.34], [0, 0, -0.1], 0.2)
			.egg("chest", [0.36, 1.68, 0], [0.92, 0.66, 0.62], [0, 0, -0.1], 0.2)
			.egg("hips", [1.14, 1.46, 0], [0.7, 0.56, 0.54], [0, 0, -0.2], 0.2)
			.egg("chest", [0.2, 1.22, 0], [0.85, 0.34, 0.46], [0, 0, -0.06], 0.2)
			.egg("neck", [-1.18, 1.8, 0], [0.56, 0.66, 0.54], [0, 0, 0.3], 0.2);
		const lie = (p: THREE.Vector3, n: THREE.Vector3) => {
			const f = V(1, -0.18 - 0.5 * smooth(1.9, 1.1, p.y), 0);
			if (p.y < 0.95) {
				f.set(0.15, -1, 0);
			}
			if (p.x < -1.3) {
				f.set(0.95, 0.35, Math.sign(p.z) * 0.2);
			}
			f.addScaledVector(n, -f.dot(n));
			return f.lengthSq() < 0.01 ? V(1, 0, 0) : f.normalize();
		};
		s.both((k, n) => {
			const z = (p: P3): P3 => [p[0], p[1], p[2] * k];
			s.egg(
				"chest",
				z([-0.62, 1.52, 0.42]),
				[0.42, 0.56, 0.26],
				[0, 0, 0.15],
				0.14,
			)
				.rod(`arm${n}`, z(LEG.a as P3), z(LEG.f as P3), 0.3, 0.19, 0.12)
				.rod(`fore${n}`, z(LEG.f as P3), z(LEG.h as P3), 0.17, 0.095, 0.07)
				.egg(
					`fore${n}`,
					z([-0.5, 0.76, 0.56]),
					[0.15, 0.17, 0.14],
					[0, 0, 0],
					0.05,
				)
				.egg(
					"hips",
					z([1.22, 1.3, 0.32]),
					[0.42, 0.48, 0.24],
					[0, 0, -0.3],
					0.14,
				)
				.rod(`thigh${n}`, z(LEG.t as P3), z(LEG.k as P3), 0.27, 0.12, 0.1)
				.rod(`hock${n}`, z(LEG.k as P3), z(LEG.g as P3), 0.11, 0.085, 0.05);
		});
		s.skin(0.088, lie, 0.012, 0.09, 0.2);
		// a skull as long as a door, dished along the top
		s.of(M.leather, 0x75655a)
			.egg("head", [-1.62, 1.78, 0], [0.48, 0.42, 0.42], [0, 0, 0.3], 0.14)
			.rod("head", [-1.75, 1.72, 0], [-2.74, 1.22, 0], 0.33, 0.225, 0.12)
			.rod("head", [-1.9, 1.95, 0], [-2.6, 1.52, 0], 0.1, 0.06, 0.12);
		s.both((k) => {
			s.rod(
				"head",
				[-2.1, 1.9, 0.2 * k],
				[-1.62, 2.12, 0.32 * k],
				0.085,
				0.105,
				0.07,
			)
				.egg(
					"head",
					[-1.8, 1.5, 0.27 * k],
					[0.36, 0.32, 0.2],
					[0, 0.15 * k, 0.4],
					0.1,
				)
				.egg(
					"head",
					[-2.4, 1.24, 0.22 * k],
					[0.2, 0.12, 0.12],
					[0, 0.2 * k, 0.5],
					0.06,
				)
				.egg(
					"head",
					[-2.02, 1.79, 0.3 * k],
					[0.11, 0.055, 0.08],
					[0, 0.4 * k, 0.45],
					0.03,
					true,
				);
		});
		s.of(M.leather, 0x33231f)
			.egg("head", [-2.84, 1.18, 0], [0.105, 0.225, 0.245], [0, 0, 0.28], 0.05)
			.of(M.leather, 0x75655a);
		s.both((k) =>
			s.egg(
				"head",
				[-2.95, 1.17, 0.095 * k],
				[0.09, 0.075, 0.05],
				[0, 0, 0.3],
				0.02,
				true,
			),
		);
		s.rod("jaw", [-1.74, 1.24, 0.12], [-2.52, 0.93, 0.06], 0.17, 0.1, 0.08).rod(
			"jaw",
			[-1.74, 1.24, -0.12],
			[-2.52, 0.93, -0.06],
			0.17,
			0.1,
			0.08,
		);
		const crease = (x: number, y: number, z: number) => {
			const m =
				smooth(-1.7, -2.1, x) * smooth(-2.8, -2.6, x) * smooth(1.05, 1.3, y);
			return (
				m * (0.016 * Math.sin(x * 34 + Math.abs(z) * 9 + y * 6)) +
				0.01 *
					Math.sin(x * 13 + z * 7) *
					Math.sin(y * 15 + 2) *
					Math.sin(z * 12)
			);
		};
		s.skin(0.056, () => V(1, -0.5, 0).normalize(), crease, 0.06, 0.12);
		const grey = hex(GREY);
		const mud = hex(MUD);
		const dark = hex(0x0c0a09);
		s.paint((p, n, c) => {
			const spine = smooth(0.35, 0.9, n.y) * (p.x > -1.2 ? 1 : 0.4);
			c.lerp(dark, spine * 0.75);
			if (p.x < -1.5) {
				c.lerp(grey, 0.4 * smooth(-1.7, -2.4, p.x) * smooth(1.9, 1.3, p.y));
				const eye = Math.hypot((p.x + 2.02) / 0.16, (p.y - 1.8) / 0.11);
				if (Math.abs(p.z) > 0.14) {
					c.lerp(dark, smooth(1.3, 0.7, eye));
				}
			}
			c.lerp(grey, 0.3 * smooth(0.1, -0.8, n.y));
			c.lerp(
				mud,
				0.75 *
					smooth(1.15, 0.35, p.y + 0.16 * Math.sin(p.x * 7 + p.z * 5)) *
					(p.x > -1.4 ? 1 : 0),
			);
		});
		// ---- bristles. On the spine they are as long as an arm and stand
		coat(s, rnd, {
			gap: 0.46,
			wide: 0.2,
			lift: 0.34,
			lie,
			hue: (p, c) =>
				c
					.clone()
					.lerp(grey, rnd() < 0.16 ? 0.7 : 0)
					.multiplyScalar(p.y > 2 ? 0.8 : 1),
			long: (p, n) => {
				if (p.x < -1.95 || p.y < 0.9) {
					return p.x < -1.6 && p.y < 1.3 && n.y < -0.2 ? 0.2 : 0;
				}
				const top = smooth(0.45, 0.95, n.y);
				if (p.x < -1.35) {
					return p.y > 1.95 ? 0.32 : p.y < 1.5 ? 0.3 : 0.2;
				}
				if (p.y < 1.25 && n.y < 0.1) {
					return 0.32;
				}
				return p.x > 0.95 ? 0.24 + 0.16 * top : 0.28 + 0.26 * top;
			},
		});
		for (let i = 0; i < 74; i++) {
			const t = i / 73;
			const x = -1.55 + 2.85 * t;
			const y =
				2.12 +
				0.6 * Math.sin(Math.PI * clamp(0.1 + t * 0.86)) ** 1.3 -
				0.35 * t;
			const b = x < -1.25 ? "head" : x < 0.75 ? "chest" : "hips";
			const l =
				(0.52 + 0.55 * Math.sin(Math.PI * clamp(0.12 + t * 0.8))) *
				(0.75 + 0.5 * rnd());
			s.of(M.fur, 0)
				.as(K.hair, rnd())
				.hued(hex(0x120f0d).lerp(grey, rnd() < 0.25 ? 0.55 : 0.05))
				.blade(
					b,
					V(x, y - 0.12, (rnd() - 0.5) * 0.3),
					V(0.75 + 0.5 * t, 1, (rnd() - 0.5) * 0.7),
					V(-1, 0.6, 0),
					l,
					0.105,
					0.35,
				);
		}
		s.as(K.body);
		// ---- the village. A palisade across the shoulders, still tied to its
		// rails; the rest of it wherever it stuck
		const wood = (k = 1) => hex(PALE).multiplyScalar(k * (0.55 + 0.6 * rnd()));
		const run = (
			bone: string,
			a: THREE.Vector3,
			b: THREE.Vector3,
			up: THREE.Vector3,
			tall: number,
			n: number,
			gone: (i: number) => boolean,
		) => {
			const at = (t: number) =>
				a
					.clone()
					.lerp(b, t)
					.add(V(0, 0.1 * Math.sin(Math.PI * t), 0));
			for (let i = 0; i < n; i++) {
				if (gone(i)) {
					continue;
				}
				const t = i / (n - 1);
				const l = tall * (0.82 + 0.36 * rnd());
				const d = up
					.clone()
					.add(
						V((rnd() - 0.5) * 0.22 + 0.1 * (t - 0.5), 0, (rnd() - 0.5) * 0.14),
					);
				s.part("stake", bone, 420, () =>
					stake(
						s,
						bone,
						at(t).addScaledVector(d, -0.3),
						d,
						l + 0.3,
						0.062 + 0.014 * rnd(),
						wood(),
					),
				);
			}
			for (const h of [0.24, 0.62]) {
				const q = V(0, 0, up.z > 0 ? 0.075 : -0.075);
				s.of(M.concrete, 0).hued(wood(0.8));
				cord(
					s,
					bone,
					[
						at(-0.07)
							.addScaledVector(up, h * tall)
							.add(q),
						at(0.5)
							.addScaledVector(up, h * tall)
							.add(q),
						at(1.08)
							.addScaledVector(up, h * tall)
							.add(q),
					],
					0.036,
					4,
					4,
				);
			}
		};
		s.of(M.concrete, PALE);
		run(
			"pale",
			V(-1.12, 2.28, 0.42),
			V(0.62, 2.24, 0.5),
			V(0.3, 1, 0.34).normalize(),
			0.98,
			10,
			(i) => i === 6,
		);
		s.of(M.concrete, PALE);
		run(
			"pale",
			V(-0.95, 2.34, -0.4),
			V(0.4, 2.3, -0.46),
			V(0.36, 1, -0.42).normalize(),
			1.1,
			8,
			(i) => i === 3,
		);
		s.of(M.concrete, PALE);
		for (const [b, x, y, z, dx, dy, dz, l] of [
			["neck", -1.3, 2.05, 0.42, 0.55, 0.6, 0.75, 0.95],
			["chest", 0.05, 1.72, 0.6, 0.8, 0.42, 0.8, 0.9],
			["hips", 1.45, 1.78, 0.36, 0.95, 0.7, 0.35, 1.05],
			["hips", 1.52, 1.62, -0.34, 1.0, 0.45, -0.5, 0.9],
			["chest", -0.75, 1.62, 0.66, 0.7, 0.1, 0.85, 0.62],
			["neck", -1.25, 2.1, -0.4, 0.4, 0.8, -0.8, 0.9],
		] as const) {
			s.part("stake", b, 420, () =>
				stake(
					s,
					b,
					V(x, y, z).addScaledVector(V(dx, dy, dz).normalize(), -0.2),
					V(dx, dy, dz),
					l + 0.2,
					0.06,
					wood(),
				),
			);
		}
		// its gate, hung on by one hinge
		s.part("gate", "gate", 300, () => {
			const o = V(0.92, 2.14, 0.38);
			const X = V(0.86, -0.34, 0.3).normalize();
			const Y = V(0.3, 0.92, 0.12).normalize();
			const at = (a: number, b: number, z = 0) =>
				o
					.clone()
					.addScaledVector(X, a)
					.addScaledVector(Y, b)
					.add(V(0, 0, z));
			s.of(M.concrete, 0);
			for (let i = 0; i < 6; i++) {
				stake(
					s,
					"gate",
					at(0.1 + i * 0.155, -0.36 + 0.04 * rnd()),
					Y,
					1.12 + 0.1 * Math.sin(i * 1.1) + 0.05 * rnd(),
					0.05,
					wood(1.1),
					4,
				);
			}
			s.hued(wood(0.75));
			for (const [a, b, c, d] of [
				[0.02, -0.14, 0.98, -0.12],
				[0.02, 0.46, 0.98, 0.44],
				[0.05, -0.12, 0.95, 0.42],
			]) {
				cord(
					s,
					"gate",
					[at(a, b, 0.06), at((a + c) / 2, (b + d) / 2, 0.06), at(c, d, 0.06)],
					0.04,
					1,
					4,
				);
			}
			s.of(M.iron, IRON);
			for (const b of [-0.14, 0.46]) {
				cord(
					s,
					"gate",
					[at(-0.06, b, 0.1), at(0.12, b, 0.1), at(0.34, b, 0.1)],
					0.028,
					2,
					4,
				);
			}
		});
		// ---- ears, torn; a tail with a rope still tied to it, and a post on the
		// end of the rope
		s.of(M.fur, COAT);
		s.both((k, n) => {
			const e = V(-1.5, 2.12, 0.33 * k);
			s.hued(hex(0x1c1816))
				.blade(
					`ear${n}`,
					e,
					V(0.55, 0.85, 0.42 * k),
					V(-0.8, 0.4, 0.45 * k),
					0.46,
					0.27,
					0.22,
				)
				.blade(
					`ear${n}`,
					e.clone().add(V(0.05, -0.02, 0.05 * k)),
					V(0.8, 0.5, 0.55 * k),
					V(0.4, 0.2, k),
					0.36,
					0.2,
					0.3,
				);
		});
		cord(
			s,
			(t) => (t < 0.45 ? [[s.bone("tail0"), 1]] : [[s.bone("tail1"), 1]]),
			[
				V(1.72, 1.66, 0),
				V(1.95, 1.52, 0.02),
				V(2.04, 1.28, 0.03),
				V(2.08, 1.02, 0.02),
			],
			(t) => 0.06 - 0.035 * t,
			6,
			5,
		);
		for (let i = 0; i < 9; i++) {
			s.as(K.hair, rnd())
				.hued(hex(0x120f0d))
				.blade(
					"tail1",
					V(2.08, 1.08, 0.02),
					V((rnd() - 0.5) * 0.7, -1, (rnd() - 0.5) * 0.7),
					V(1, 0, 0),
					0.34,
					0.06,
					0.4,
				);
		}
		s.as(K.body);
		// ---- hoofs: two toes and two spurs, split like an axe has been at them
		s.of(M.leather, HOOF);
		s.both((k, n) => {
			for (const [b, x, z, q] of [
				[`hoof${n}`, -0.68, 0.52, 1],
				[`foot${n}`, 1.32, 0.44, 0.9],
			] as const) {
				for (const e of [-1, 1]) {
					box(
						s,
						b,
						[x - 0.06 * q, 0.1 * q, (z + e * 0.068 * q) * k],
						[0.27 * q, 0.2 * q, 0.115 * q],
						[0, e * 0.1 * k, -0.1],
						[0.62, 0.8],
					);
				}
				for (const e of [-1, 1]) {
					s.blade(
						b,
						V(x + 0.12 * q, 0.24, (z + e * 0.075) * k),
						V(0.5, -1, 0),
						V(1, 0, 0),
						0.17,
						0.08,
						0.6,
					);
				}
			}
		});
		// ---- tusks. The upper two are for show. The lower two have been through a
		// wall
		const tusk = (k: 1 | -1, long: number) => {
			const l = [
				V(-2.36, 1.02, 0.17 * k),
				V(-2.62, 1.05, 0.44 * k),
				V(-2.96, 1.28, 0.8 * k),
				V(-3.1, 1.68, 1.0 * k),
				V(-2.94, 2.1 * long, 1.0 * k),
				V(-2.58, 2.42 * long, 0.86 * k),
			];
			horn(s, "head", l, 0.135, 0.01, {
				rings: 5,
				n: 18,
				seg: 8,
				pow: 1.15,
				deep: 0.05,
			});
		};
		s.of(M.bone, TUSK);
		tusk(1, 1);
		tusk(-1, 1.08);
		s.both((k) =>
			horn(
				s,
				"head",
				[
					V(-2.4, 1.22, 0.24 * k),
					V(-2.5, 1.34, 0.42 * k),
					V(-2.52, 1.54, 0.5 * k),
					V(-2.44, 1.72, 0.48 * k),
				],
				0.085,
				0.01,
				{ rings: 3, n: 8, seg: 6, deep: 0.05 },
			),
		);
		s.of(M.bone, 0xa9966b);
		s.both((k) => {
			for (let i = 0; i < 5; i++) {
				s.blade(
					"jaw",
					V(-2.5 + i * 0.13, 1.0 + i * 0.045, (0.07 + 0.012 * i) * k),
					V(-0.1, 1, 0.1 * k),
					V(-0.3, 0, k),
					0.1 + 0.03 * (i % 2),
					0.075,
					0.5,
				).blade(
					"head",
					V(-2.62 + i * 0.14, 1.09 + i * 0.05, (0.09 + 0.014 * i) * k),
					V(0, -1, 0.05 * k),
					V(-0.3, 0, k),
					0.1 + 0.03 * ((i + 1) % 2),
					0.075,
					0.5,
				);
			}
		});
		s.of(M.leather, 0x3a1412);
		box(s, "jaw", [-2.12, 1.12, 0], [0.8, 0.05, 0.2], [0, 0, 0.38]);
		// a small wet eye that has already decided
		s.of(M.bone, 0xff9a2a);
		s.both((k) => {
			const c = V(-2.07, 1.8, 0.268 * k);
			const o = V(-0.75, 0.05, 0.75 * k).normalize();
			const a = V(0.75, 0.42, 0.62 * k);
			a.addScaledVector(o, -a.dot(o)).normalize();
			const b = V().crossVectors(o, a);
			if (b.y < 0) {
				b.negate();
			}
			s.face(
				"head",
				[
					c.clone().addScaledVector(a, -0.085),
					c.clone().addScaledVector(a, -0.02).addScaledVector(b, 0.022),
					c.clone().addScaledVector(a, 0.075).addScaledVector(b, 0.016),
					c.clone().addScaledVector(a, 0.02).addScaledVector(b, -0.03),
				],
				8,
				o,
			);
		});
		// what the village did to it, before it did that to the village
		s.of(M.leather, 0xc4a894);
		for (const [a, b, c] of [
			[
				[-2.3, 1.7, 0.13],
				[-2.18, 1.72, 0.22],
				[-2.1, 1.62, 0.31],
			],
			[
				[-2.42, 1.61, 0.1],
				[-2.3, 1.6, 0.21],
				[-2.24, 1.5, 0.29],
			],
			[
				[-2.0, 1.98, 0.02],
				[-2.14, 1.92, -0.1],
				[-2.3, 1.78, -0.16],
			],
			[
				[-1.86, 1.7, 0.44],
				[-1.92, 1.52, 0.46],
				[-1.92, 1.36, 0.42],
			],
		] as const) {
			cord(
				s,
				"head",
				[V(...a), V(...b), V(...c)],
				(t) => 0.004 + 0.018 * Math.sin(Math.PI * t),
				5,
				4,
			);
		}
		// ---- the bell
		{
			const [x, y, z] = TIP;
			s.of(M.leather, 0x8a7a55);
			for (let i = 0; i < 2; i++) {
				s.bar(
					"head",
					[x - 0.02, y - 0.05 + i * 0.05, z - 0.01],
					[x + 0.02, y - 0.01 + i * 0.05, z + 0.005],
					0.135,
					0.13,
					7,
				);
			}
			cord(
				s,
				"rope",
				[
					V(x, y, z + 0.02),
					V(x + 0.015, y - 0.17, z + 0.02),
					V(x, y - 0.36, z),
				],
				0.03,
				3,
				4,
			);
			s.of(M.brass, 0xa87f3a);
			s.part("bell", "bell", 2200, () =>
				s
					.lathe(
						"bell",
						[x, y - 0.86, z],
						[
							[0.285, 0.0],
							[0.292, 0.035],
							[0.24, 0.1],
							[0.185, 0.24],
							[0.16, 0.38],
							[0.11, 0.455],
							[0.04, 0.48],
							[0.045, 0.54],
							[0.0, 0.56],
						],
						14,
					)
					.lathe(
						"bell",
						[x, y - 0.86, z],
						[
							[0.262, 0.0],
							[0.2, 0.12],
							[0.15, 0.36],
							[0.0, 0.42],
						]
							.map(([a, b]) => [a, b] as [number, number])
							.reverse(),
						12,
					),
			);
			s.of(M.iron, IRON);
			cord(
				s,
				"tongue",
				[V(x, y - 0.46, z), V(x, y - 0.7, z), V(x, y - 0.84, z)],
				0.018,
				2,
				3,
			);
			s.bar("tongue", [x, y - 0.9, z], [x, y - 0.8, z], 0.05, 0.03, 6);
		}
		return s.build(17000);
	});
}
const Q = new THREE.Quaternion();
const AT = V();
const BT = V();
/**
 * Where each foot is: x and lift of the front pair, then the hind pair, near
 * side first.
 */
const FEET = {
	stand: [-0.8, 0, -0.52, 0, 1.4, 0, 1.18, 0],
	paw: [-1.12, 0.2, -0.42, 0, 1.52, 0, 1.12, 0],
	rush: [-1.86, 0.3, -0.62, 0, 1.62, 0, 0.72, 0],
	rear: [-1.35, 0.95, -1.05, 1.25, 1.1, 0, 0.88, 0],
	kneel: [-0.42, 0.05, -0.3, 0.05, 1.36, 0, 1.16, 0],
	lie: [-1.18, 0.02, -0.95, 0.02, 1.0, 0.02, 0.86, 0.02],
	wide: [-0.86, 0, -0.72, 0, 1.44, 0, 1.3, 0],
};
export class Boar extends Giant {
	private foot = [...FEET.stand];
	private fold = 0;
	private splay = 0;
	private near = 0;
	constructor() {
		super(J, model(), BOAR, [0.36, 0.62, 1.05, 1.85, 4.1, 5.0], 3.2, {
			width: 5.4,
			height: 3.4,
			depth: 2.2,
		});
		this.ready();
	}
	get reaching() {
		return 0.45 * this.k * (this.k < 3 ? 1 : 0);
	}
	/**
	 * Up its shoulder on what is left of the palisade, and down again by the
	 * gate. On the near side, so that nothing of it stands before the words.
	 */
	protected way(how: string, s: State): Lane | null {
		return how === "climb" && s.noise >= 0
			? {
					z: 1.42,
					up: [
						[-3.6, 0],
						[-1.9, 1.35],
						[-0.5, 2.35],
						[0.6, 2.3],
						[1.6, 1.5],
						[3.4, 0],
					],
					done: 1.6,
				}
			: null;
	}
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		const t = this.t;
		const c = (v: number) => clamp(v);
		const deep = c(w.asleep);
		const kind = c(w.kind) * (1 - deep);
		const loud = c(w.loud) * (1 - deep);
		const hungry = c(w.hungry) * (1 - deep);
		const ice = c(w.ice);
		const burn = c(w.burn);
		const wet = c(w.wet);
		const iron = c(w.iron);
		const huge = c(w.huge * 2);
		const tiny = c(w.tiny);
		const calm = Math.max(deep, kind, 0.7 * wet);
		const breath = Math.sin(t * (1.3 + 0.9 * loud - 0.5 * deep));
		const cry =
			this.act_ === "notice" || this.act_ === "become" || this.act_ === "strain"
				? smooth(0, 0.25, this.at) *
					(1 - smooth(0.8, 1.6, this.at)) *
					(1 - deep)
				: 0;
		/* it scrapes at the ground, stops, and thinks about it */
		const beat = (t * 0.42) % 1;
		const paw =
			(1 - calm) *
			(1 - loud) *
			(1 - hungry) *
			smooth(0.45, 0.52, beat) *
			(1 - smooth(0.9, 0.97, beat));
		const scrape = Math.sin(t * 7.5);
		const f = among(
			FEET,
			{
				paw,
				rush: Math.max(hungry, 0.95 * ice),
				rear: Math.max(loud * (1 - hungry), 0.8 * burn),
				kneel: kind,
				lie: deep,
				wide: Math.max(iron, 0.8 * wet) * (1 - deep) * (1 - kind),
			},
			"stand",
		);
		const e = dt ? 1 - Math.exp(-dt * 7 * slow ** 0.5) : 1;
		f.forEach((v, i) => {
			this.foot[i] += (v - this.foot[i]) * e;
		});
		this.foot[0] += paw * 0.1 * scrape * e;
		this.foot[1] += paw * 0.07 * Math.max(0, Math.cos(t * 7.5)) * e;
		this.fold += (Math.max(deep, 0.8 * kind) - this.fold) * e;
		this.splay += (0.1 * iron + 0.12 * huge + 0.1 * deep - this.splay) * e;
		const up = Math.max(loud * (1 - hungry), 0.8 * burn);
		this.near +=
			((this.passing === 1 && this.him.x > -5 ? 1 : 0) - this.near) *
			(dt ? 1 - Math.exp(-dt * 4) : 0);
		const low = Math.max(hungry, this.near * (1 - up));
		const sink =
			0.98 * deep +
			0.26 * kind * (1 - deep) +
			0.1 * wet +
			0.1 * iron +
			0.2 * this.crouch +
			0.1 * low +
			0.14 * hungry;
		p.r("root", 0, 0.42 - 0.1 * hungry - 0.1 * huge, 0);
		p.m(
			"hips",
			0.12 * up - 0.12 * low - 0.42 * hungry,
			-sink * (1 - 0.35 * kind) + 0.02 * breath - 0.04 * up,
			0,
		).r(
			"hips",
			0.02 * Math.sin(t * 0.9),
			0,
			-0.46 * up + 0.14 * kind * (1 - deep) + 0.08 * low + 0.03 * ice,
		);
		const big = 1 + 0.018 * breath + 0.03 * loud;
		p.r(
			"chest",
			0.02 * Math.sin(t * 0.7),
			0.05 * Math.sin(t * 0.5) * (1 - deep),
			-0.16 * up + 0.12 * kind + 0.07 * low + 0.04 * deep,
		);
		p.b("chest").scale.set(1, big, big);
		if (tiny) {
			p.b("head").scale.setScalar(1 + 0.3 * tiny);
		}
		if (huge) {
			p.b("head").scale.setScalar(1 - 0.06 * huge);
		}
		const y = this.look.x * (1 - calm);
		const v = -this.look.y * (1 - calm);
		const toss = Math.sin(t * 2.4) * hungry;
		this.turn(
			"neck",
			0,
			y * 0.35 + 0.1 * Math.sin(t * 0.6) * (1 - deep),
			0.1 +
				0.06 * breath * (1 - deep) +
				0.1 * low +
				0.05 * wet -
				0.22 * up +
				0.06 * kind -
				0.26 * deep +
				v * 0.2 -
				0.1 * cry +
				0.04 * ice,
		);
		this.turn(
			"head",
			0.1 * toss + 0.2 * kind + 0.26 * deep,
			y * 0.4 + 0.1 * toss,
			0.06 +
				0.1 * low -
				0.1 * toss +
				0.1 * wet -
				0.3 * up -
				0.02 * kind -
				0.04 * deep +
				v * 0.3 -
				0.22 * cry +
				0.05 * paw * scrape +
				0.1 * iron -
				0.1 * ice,
		);
		this.turn(
			"jaw",
			0,
			0,
			clamp(
				0.05 +
					0.03 * breath +
					0.62 * up * (0.85 + 0.15 * Math.sin(t * 9)) +
					0.3 * hungry * (0.5 + 0.5 * Math.sin(t * 5)) +
					0.35 * cry +
					0.35 * ice +
					0.1 * huge,
				0,
				0.8,
			) *
				(1 - deep),
		);
		const flick = Math.max(0, Math.sin(t * 1.7)) ** 12;
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			this.turn(
				`ear${n}`,
				(0.25 * kind + 0.35 * wet + 0.2 * deep) * k,
				0,
				-0.3 * low -
					0.2 * up +
					0.55 * kind +
					0.3 * wet +
					0.25 * flick * (k > 0 ? 1 : 0.4),
			);
		}
		// everything that was not born on it goes on moving when it stops
		const j =
			Math.sin(t * 2.1) *
			(0.1 + 0.55 * loud + 0.35 * hungry + 0.25 * paw + 0.35 * burn) *
			(1 - 0.85 * deep) *
			(1 - iron);
		this.turn("rope", j * 0.7, 0, 0.35 * j - 0.1 - 0.2 * up + 0.3 * low)
			.turn("bell", -j * 0.5, 0, 0.45 * j)
			.turn("tongue", 0, 0, -1.1 * j);
		this.turn(
			"gate",
			0.05 * Math.sin(t * 1.9) + 0.1 * j,
			0,
			0.05 * breath - 0.16 * up + 0.1 * low + 0.25 * j,
		).turn(
			"pale",
			0.02 * Math.sin(t * 1.3),
			0,
			0.02 * breath + 0.06 * j - 0.1 * low,
		);
		this.turn(
			"tail0",
			0,
			0.35 * Math.sin(t * 2.6) * (1 - deep),
			0.35 * up + 0.3 * low - 0.2 * wet,
		).turn("tail1", 0, 0.45 * Math.sin(t * 2.6 - 0.8) * (1 - deep), 0.2 * up);
		if (this.wear) {
			this.wear.breath +=
				(0.95 * up * (0.5 + 0.5 * Math.sin(t * 2.2)) +
					0.55 * cry +
					0.45 * low * (0.5 + 0.5 * breath) +
					0.4 * paw +
					0.22 * smooth(0.3, 0.9, breath) * (1 - kind) -
					this.wear.breath) *
				(1 - Math.exp(-dt * 8));
			this.wear.aim(-1.1, 0.05 + 0.4 * up - 0.18 * low, 0, 1.0);
			this.wear.raise = 0.55 * loud + 0.4 * low + 0.3 * cry + 0.2 * paw;
			if (
				loud > 0.5 &&
				this.since.noise !== undefined &&
				this.since.noise > 0.5 &&
				this.since.noise - dt / slow <= 0.5
			) {
				this.play(1);
				this.stamp(0.7, -1, 0);
			}
		}
	}
	protected after() {
		const p = this.p;
		const f = this.foot;
		const z = this.splay;
		const g = this.fold;
		const front = (n: "R" | "L", k: number, x: number, y: number) =>
			plant(
				p,
				[`arm${n}`, `fore${n}`, `hoof${n}`],
				[x, 0.2 + y, (0.52 + z) * k],
				[g > 0.3 ? -1 : 0.5 - 1.5 * g, 0.2, 0.55 * k],
				[0, 0, 1.25 * clamp(y * 1.6) + 1.35 * g],
			);
		const back = (n: "R" | "L", k: number, x: number, y: number) =>
			plant(
				p,
				[`thigh${n}`, `hock${n}`, `foot${n}`],
				[x, 0.18 + y, (0.44 + z) * k],
				[1, 0.15, 0.3 * k],
				[0, 0, 0.5 * clamp(y * 2)],
			);
		const low = this.lowest(["head", "jaw"]);
		if (low < 0.02) {
			p.m("neck", 0, 0.02 - low, 0);
		}
		{
			/*
			 * a bell hangs straight down, whatever it hangs on; and when there is no
			 * room it lies on the ground
			 */
			const rope = p.b("rope");
			const root = p.b("root");
			Q.copy(rope.quaternion);
			const h = clamp(
				(rope.getWorldPosition(AT).y - this.root.getWorldPosition(BT).y) /
					Math.max(0.01, this.p.mesh.scale.y),
				0.12,
				1.02,
			);
			level(rope, root).quaternion.multiply(Q);
			p.r("rope", 0, 0, -Math.acos(h / 1.02));
		}
		front("R", 1, f[0], f[1]);
		front("L", -1, f[2], f[3]);
		back("R", 1, f[4], f[5]);
		back("L", -1, f[6], f[7]);
	}
}
