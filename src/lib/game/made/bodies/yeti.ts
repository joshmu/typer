// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The yeti. A glacier with hands. Somebody mapped it, and named it, and sent
 * people up it with a rope and a ladder; there is still a light on in the tent.
 * It has not noticed. It is gentle, for a mountain.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { Giant, type Lane } from "./giant";
import {
	among,
	type By,
	berg,
	box,
	coat,
	cord,
	hex,
	level,
	mix,
	plant,
	shard,
	slung,
	V,
} from "./odds";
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

const SH: P3 = [0.12, 2.02, 0.9];
const EL: P3 = [0.34, 1.28, 1.72];
const WR: P3 = [-0.52, 0.86, 1.94];
const FZ = [-0.235, -0.08, 0.08, 0.235];
const FL = [0.24, 0.28, 0.27, 0.22];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "hips", at: [0.42, 0.72, 0], up: "root" },
	{ name: "chest", at: [0.36, 1.3, 0], up: "hips" },
	{ name: "head", at: [-0.18, 1.8, 0], up: "chest" },
	{ name: "jaw", at: [-0.42, 1.42, 0], up: "head" },
	{ name: "peak", at: [0.4, 2.3, 0], up: "chest" },
	{ name: "serac", at: [0.62, 2.15, -0.45], up: "chest" },
	{ name: "flag", at: [0.66, 3.86, 0.02], up: "peak" },
	...(["R", "L"] as const).flatMap((n): Joint[] => {
		const k = n === "R" ? 1 : -1;
		const z = (p: P3): P3 => [p[0], p[1], p[2] * k];
		return [
			{ name: `arm${n}`, at: z(SH), up: "chest" },
			{ name: `fore${n}`, at: z(EL), up: `arm${n}` },
			{ name: `hand${n}`, at: z(WR), up: `fore${n}` },
			...FZ.flatMap((q, i): Joint[] => [
				{
					name: `f${i}${n}`,
					at: [WR[0] - 0.42 + Math.abs(i - 1.5) * 0.03, WR[1], (WR[2] + q) * k],
					up: `hand${n}`,
				},
				{
					name: `g${i}${n}`,
					at: [
						WR[0] - 0.42 - FL[i] + Math.abs(i - 1.5) * 0.03,
						WR[1],
						(WR[2] + q * 1.12) * k,
					],
					up: `f${i}${n}`,
				},
			]),
			{
				name: `th${n}`,
				at: [WR[0] - 0.1, WR[1] - 0.05, (WR[2] - 0.28) * k],
				up: `hand${n}`,
			},
			{ name: `leg${n}`, at: [0.46, 0.76, 0.42 * k], up: "hips" },
			{ name: `knee${n}`, at: [-0.1, 0.64, 0.74 * k], up: `leg${n}` },
			{ name: `foot${n}`, at: [0.1, 0.16, 0.62 * k], up: `knee${n}` },
		];
	}),
];
export const YETI: Nature = {
	noun: "yeti",
	state: { size: 0, heat: -1, noise: 0, heart: 1, body: 0, water: 0 },
	kg: 3100,
	plates: 380,
	folds: 440,
	grain: 44,
	chains: [
		{ name: "head", joints: ["head"], stiff: 70, damp: 0.8 },
		{ name: "jaw", joints: ["jaw"], stiff: 260, damp: 0.7 },
		{ name: "ice", joints: ["peak", "serac"], stiff: 240, damp: 0.35 },
		{ name: "flag", joints: ["flag"], stiff: 60, damp: 0.2 },
		...["R", "L"].flatMap((n) =>
			[0, 1, 2, 3].map((i) => ({
				name: `finger ${i}${n}`,
				joints: [`f${i}${n}`, `g${i}${n}`],
				stiff: 120,
				damp: 0.7,
			})),
		),
	],
	soles: (["R", "L"] as const).flatMap((n) => {
		const k = n === "R" ? 1 : -1;
		return [
			{
				bone: `foot${n}`,
				at: [-0.02, 0, 0.62 * k] as P3,
				half: [0.28, 0.2] as [number, number],
			},
			{
				bone: `hand${n}`,
				at: [WR[0] - 0.35, WR[1] - 0.18, WR[2] * k] as P3,
				half: [0.36, 0.34] as [number, number],
			},
		];
	}),
	mouth: { bone: "head", at: [-0.85, 1.55, 0], dir: [-1, 0, 0] },
};
const ROCK = 0x2d343d;
const FUR = 0xc9d4db;
const SKIN = 0x23282e;
const ICE = 0xffffff;
const ROPE = 0xc9a35a;
function model(): THREE.BufferGeometry {
	return shaped("yeti", () => {
		const s = new Sculpt(J);
		const rnd = rng(203);
		// ---- the animal under the glacier: mostly shoulders
		s.of(M.fur, 0x7c8993)
			.egg("hips", [0.48, 0.76, 0], [0.62, 0.48, 0.66], [0, 0, 0], 0.22)
			.egg("chest", [0.34, 1.52, 0], [0.72, 0.78, 0.86], [0, 0, 0.12], 0.22)
			.egg("chest", [0.3, 2.02, 0], [0.56, 0.42, 0.88], [0, 0, 0.1], 0.2)
			.egg("head", [-0.32, 1.76, 0], [0.42, 0.46, 0.46], [0, 0, 0.1], 0.14);
		s.both((k, n) => {
			const z = (p: P3): P3 => [p[0], p[1], p[2] * k];
			s.egg(
				`arm${n}`,
				z([0.12, 1.98, 0.96]),
				[0.44, 0.42, 0.36],
				[0, 0, 0],
				0.16,
			)
				.rod(`arm${n}`, z(SH), z(EL), 0.32, 0.25, 0.12)
				.rod(`fore${n}`, z(EL), z(WR), 0.29, 0.21, 0.1)
				.egg(
					`fore${n}`,
					z([0.08, 1.14, 1.8]),
					[0.38, 0.3, 0.27],
					[0, 0.2 * k, 0.45],
					0.1,
				);
			s.rod(
				`leg${n}`,
				z([0.46, 0.76, 0.42]),
				z([-0.1, 0.62, 0.74]),
				0.38,
				0.28,
				0.14,
			)
				.rod(
					`knee${n}`,
					z([-0.1, 0.6, 0.74]),
					z([0.1, 0.2, 0.62]),
					0.27,
					0.2,
					0.1,
				)
				.egg(
					`foot${n}`,
					z([-0.04, 0.13, 0.62]),
					[0.34, 0.13, 0.22],
					[0, 0, 0],
					0.08,
				);
		});
		// where another animal has a face, this has the mouth of an ice cave
		s.egg(
			"head",
			[-0.74, 1.66, 0],
			[0.44, 0.31, 0.3],
			[0, 0, 0.05],
			0.06,
			true,
		);
		const down = (p: THREE.Vector3, n: THREE.Vector3) => {
			const f = V(p.y > 1.9 ? 0.3 : 0.05, -1, 0);
			f.addScaledVector(n, -f.dot(n));
			return f.lengthSq() < 0.01 ? V(1, 0, 0) : f.normalize();
		};
		s.skin(0.086, down, 0.014, 0.1, 0.18);
		const pale = hex(FUR);
		const night = hex(0x05070b);
		const sea = hex(0x4f9db8);
		s.paint((p, n, c) => {
			const q =
				((p.x + 0.74) / 0.5) ** 2 +
				((p.y - 1.66) / 0.37) ** 2 +
				(p.z / 0.36) ** 2;
			if (q < 1.05) {
				c.copy(sea).lerp(night, smooth(-0.78, -0.44, p.x));
				return;
			}
			c.lerp(pale, 0.7 * smooth(-0.2, 0.8, n.y));
		});
		// ---- hands. They are the only part of it that has ever done anything
		const Z = (k: number) => V(WR[0], WR[1], WR[2] * k);
		s.of(M.concrete, SKIN);
		s.both((k, n) => {
			const h = `hand${n}`;
			const w = Z(k);
			s.rod(
				h,
				[w.x + 0.12, w.y, w.z],
				[w.x - 0.08, w.y, w.z],
				0.19,
				0.19,
				0.08,
			).slab(
				h,
				[w.x - 0.25, w.y, w.z],
				[0.24, 0.115, 0.32],
				[0, 0, 0.04],
				0.09,
				0.08,
			);
			FZ.forEach((q, i) => {
				const a = J[s.bone(`f${i}${n}`)].at;
				const b = J[s.bone(`g${i}${n}`)].at;
				const e: P3 = [b[0] - FL[i] * 0.8, b[1] - 0.02, (WR[2] + q * 1.22) * k];
				s.rod(h, [w.x - 0.2, w.y + 0.03, w.z + q * 0.8 * k], a, 0.1, 0.11, 0.05)
					.rod(`f${i}${n}`, a, b, 0.102, 0.094, 0.035)
					.egg(
						`f${i}${n}`,
						[a[0], a[1] + 0.035, a[2]],
						[0.118, 0.105, 0.1],
						[0, 0, 0],
						0.03,
					)
					.rod(`g${i}${n}`, b, e, 0.096, 0.086, 0.03);
			});
			const a = J[s.bone(`th${n}`)].at;
			s.rod(
				`th${n}`,
				a,
				[a[0] - 0.24, a[1] - 0.05, a[2] - 0.16 * k],
				0.125,
				0.1,
				0.06,
			).rod(
				`th${n}`,
				[a[0] - 0.24, a[1] - 0.05, a[2] - 0.16 * k],
				[a[0] - 0.44, a[1] - 0.06, a[2] - 0.17 * k],
				0.1,
				0.085,
				0.03,
			);
		});
		s.skin(0.07, () => V(-1, 0, 0), 0.008, 0.05, 0.1);
		const frost = hex(0xaebcc6);
		s.paint((p, n, c) => {
			if (Math.abs(p.z) > 1.45 && c.b < 0.04 && p.x < -0.4) {
				c.lerp(
					frost,
					0.55 *
						smooth(0.35, 0.95, n.y) *
						(0.6 + 0.4 * Math.sin(p.x * 23) * Math.sin(p.z * 19)),
				);
			}
		});
		s.of(M.bone, 0x9fb0b8);
		s.both((k, n) => {
			FZ.forEach((q, i) => {
				const b = J[s.bone(`g${i}${n}`)].at;
				s.blade(
					`g${i}${n}`,
					V(b[0] - FL[i] * 0.8, b[1] + 0.03, (WR[2] + q * 1.22) * k),
					V(-1, 0.05, 0),
					V(0, 1, 0),
					0.15,
					0.13,
					0.3,
				);
			});
		});
		// ---- hair: long, and most of it is ice by the end
		coat(s, rnd, {
			gap: 0.4,
			wide: 0.24,
			lift: 0.16,
			lie: down,
			hue: (p) =>
				hex(0x93a1ac).lerp(
					hex(0xf4fafc),
					rnd() * 0.9 * smooth(2.4, 0.6, p.y) + 0.2,
				),
			long: (p, n) => {
				const q =
					((p.x + 0.74) / 0.5) ** 2 +
					((p.y - 1.66) / 0.37) ** 2 +
					(p.z / 0.36) ** 2;
				if (q < 1.25 || p.y < 0.3 || (Math.abs(p.z) > 1.4 && p.x < -0.6)) {
					return 0;
				}
				if (p.y > 2.05 && n.y > 0.3 && Math.abs(p.z) < 0.9) {
					return 0;
				}
				const hang = n.y < 0.25 ? 1 : 0.6;
				return (Math.abs(p.z) > 1.05 ? 0.4 : p.y < 1.2 ? 0.4 : 0.26) * hang;
			},
		});
		// ---- rock, that shows through where the ice is thin
		const go = (
			h: string | [string, number][],
			x: number,
			y: number,
			z: number,
			dx: number,
			dy: number,
			dz: number,
			l: number,
			r: number,
			top = 0.1,
			flat = 0.75,
			sides = 5,
		) =>
			shard(s, h, V(x, y, z), V(dx, dy, dz), l, r, rnd, { top, flat, sides });
		s.of(M.concrete, ROCK);
		go("peak", 0.46, 2.15, 0.02, 0.1, 1, 0.02, 1.24, 0.3);
		go("peak", 0.62, 2.05, 0.34, 0.16, 1, 0.24, 0.72, 0.24);
		go("serac", 0.66, 2.0, -0.44, 0.22, 1, -0.3, 0.86, 0.24);
		go("chest", 0.86, 1.75, 0.1, 0.75, 0.9, 0.05, 0.62, 0.24);
		// the brow of the cave, and what hangs from it. It does very well for teeth
		s.of(M.cloth, 0xcfeaf4);
		for (let i = 0; i < 9; i++) {
			const a = (i - 4) * 0.3;
			const c = Math.cos(a);
			const q = Math.sin(a);
			const x = -0.4 - 0.42 * c;
			const z = 0.4 * q;
			const y = 1.94 - 0.1 * Math.abs(a);
			shard(
				s,
				"head",
				V(x, y + 0.04, z),
				V(-0.1 * c, -1, 0.05 * q),
				(0.26 + 0.2 * rnd()) * (i === 3 || i === 5 ? 1.45 : 1),
				0.052,
				rnd,
				{ top: 0.04, at: 0.35, sides: 4 },
			);
			if (i > 0 && i < 8) {
				shard(
					s,
					"jaw",
					V(x + 0.05, 1.33 + 0.03 * Math.abs(a), z * 0.92),
					V(-0.14 * c, 1, 0.05 * q),
					0.13 + 0.13 * rnd(),
					0.048,
					rnd,
					{ top: 0.05, at: 0.35, sides: 4 },
				);
			}
		}
		s.of(M.concrete, ROCK);
		cord(
			s,
			"jaw",
			[
				V(-0.3, 1.44, 0.36),
				V(-0.66, 1.33, 0.27),
				V(-0.78, 1.3, 0),
				V(-0.66, 1.33, -0.27),
				V(-0.3, 1.44, -0.36),
			],
			(t) => 0.05 + 0.03 * Math.sin(Math.PI * t),
			10,
			5,
		);
		s.of(M.fur, 0);
		for (let i = 0; i < 46; i++) {
			const a = (i / 45 - 0.5) * 2.6;
			s.as(K.hair, rnd())
				.hued(hex(0x7a8893).lerp(hex(0xeaf2f4), rnd()))
				.blade(
					"jaw",
					V(-0.34 - 0.5 * Math.cos(a), 1.42, 0.4 * Math.sin(a)),
					V(-0.1 * Math.cos(a), -1, 0.1 * Math.sin(a)),
					V(-Math.cos(a), 0, Math.sin(a)),
					0.44 + 0.4 * rnd() * Math.cos(a),
					0.12,
					0.4,
				);
		}
		s.as(K.body);
		// two lights, a long way in
		s.of(M.bone, 0xa9ecff);
		for (const k of [1, -1]) {
			const c = V(-0.44, 1.75, 0.135 * k);
			const o = V(-1, 0, 0.12 * k).normalize();
			s.face(
				"head",
				[0, 1, 2, 3, 4, 5].map((i) =>
					c
						.clone()
						.add(
							V(
								0,
								Math.sin(i * 1.047) * 0.036 - 0.01 * Math.cos(i * 1.047) * -1,
								Math.cos(i * 1.047) * 0.064 * k,
							),
						),
				),
				8,
				o,
			);
		}
		// ---- the expedition
		{
			const top = V(0.66, 3.58, 0.04);
			s.of(M.concrete, 0x6b5a40);
			s.bar(
				"peak",
				[top.x, top.y - 0.1, top.z],
				[top.x + 0.02, top.y + 0.62, top.z],
				0.014,
				0.01,
				4,
			);
			s.of(M.cloth, 0xd9a13a);
			const f = (x: number, y: number, z = 0) =>
				V(top.x + 0.02 + x, top.y + 0.58 + y, top.z + z);
			for (const o of [1, -1]) {
				s.face(
					"flag",
					[f(0, 0), f(0.2, -0.02, 0.03), f(0.17, -0.17, 0.02), f(0, -0.2)],
					1,
					V(0, 0, o),
				);
				s.face(
					"flag",
					[f(0.2, -0.02, 0.03), f(0.4, -0.06, -0.02), f(0.17, -0.17, 0.02)],
					1,
					V(0, 0, o),
				);
			}
			const way: [string, THREE.Vector3][] = [
				["chest", V(-0.02, 2.36, 0.88)],
				["chest", V(0.24, 2.46, 0.66)],
				["peak", V(0.26, 2.72, 0.42)],
				["peak", V(0.36, 3.04, 0.3)],
				["peak", V(0.5, 3.34, 0.18)],
				["peak", top.clone().add(V(0, 0.05, 0))],
			];
			way.forEach(([b, p], i) => {
				if (i < 5) {
					s.of(M.concrete, 0x6b5a40).bar(
						b,
						[p.x, p.y - 0.12, p.z - 0.02],
						[p.x - 0.02, p.y + 0.14, p.z + 0.03],
						0.012,
						0.012,
						3,
					);
				}
				if (i) {
					s.of(M.cloth, ROPE);
					const [a, q] = way[i - 1];
					slung(
						s,
						q.clone().add(V(-0.02, 0.12, 0.02)),
						a,
						p.clone().add(V(-0.02, i === 5 ? 0 : 0.12, 0.02)),
						b,
						0.05,
						0.01,
						3,
					);
				}
			});
			// a ladder over the crack, for the way back
			s.of(M.concrete, 0xb59a6a);
			const a = V(0.1, 2.58, 0.6);
			const b = V(0.3, 2.98, 0.34);
			for (const e of [-0.045, 0.045]) {
				cord(
					s,
					"peak",
					[a.clone().add(V(e, 0, e * 0.6)), b.clone().add(V(e, 0, e * 0.6))],
					0.01,
					1,
					3,
				);
			}
			for (let i = 1; i < 7; i++) {
				const p = a.clone().lerp(b, i / 7);
				cord(
					s,
					"peak",
					[
						p.clone().add(V(-0.045, 0, -0.027)),
						p.clone().add(V(0.045, 0, 0.027)),
					],
					0.008,
					1,
					3,
				);
			}
			// the tent, on the shoulder towards the road, with its light on
			const t = V(-0.1, 2.36, 0.92);
			const P = (x: number, y: number, z: number) => t.clone().add(V(x, y, z));
			s.of(M.lamp, 0xff8a22).as(K.body, 0.1);
			const r = 0.25;
			for (const k of [1, -1]) {
				s.face(
					"armR",
					[
						P(-0.17, 0, 0.17 * k),
						P(0.17, 0, 0.17 * k),
						P(0.13, r, 0),
						P(-0.13, r, 0),
					],
					0.75,
					V(0, 0.5, k),
				);
				s.face(
					"armR",
					[
						P(-0.17 * -k, 0, 0.17),
						P(-0.17 * -k, 0, -0.17),
						P(-0.13 * -k, r, 0),
					],
					1.3,
					V(k, 0.2, 0),
				);
			}
			s.as(K.body).of(M.concrete, 0x4d4030);
			for (const k of [1, -1]) {
				cord(
					s,
					"armR",
					[P(-0.18, -0.01, 0.175 * k), P(-0.12, r + 0.03, 0)],
					0.01,
					1,
					3,
				);
			}
		}
		// ---- the glacier. Drawn last, and looked through
		const from = s.tris * 3;
		s.of(M.ice, ICE);
		const G = (
			h: string,
			x: number,
			y: number,
			z: number,
			dx: number,
			dy: number,
			dz: number,
			l: number,
			r: number,
			top = 0.16,
			flat = 0.8,
			sides = 6,
		) => {
			s.hued(new THREE.Color(1, 1, 1).multiplyScalar(0.8 + 0.35 * rnd()));
			s.part("serac", h, 900, () =>
				go(h, x, y, z, dx, dy, dz, l, r, top, flat, sides),
			);
		};
		// one mountain, as wide as its shoulders, and it goes all the way down its
		// back
		s.part("mountain", "peak", 900, () =>
			berg(
				s,
				"peak",
				V(0.5, 1.62, 0),
				[
					[0, 0.95],
					[0.42, 0.86],
					[0.78, 0.66],
					[1.1, 0.46],
					[1.42, 0.31],
					[1.8, 0.17],
					[2.24, 0.02],
				],
				rnd,
				{ sides: 8, rough: 0.17, lean: [0.08, 0, 0.02], flat: 0.95 },
			),
		);
		G("peak", 0.34, 1.8, 0.52, 0.02, 1, 0.1, 1.12, 0.48, 0.3, 0.8, 5);
		G("serac", 0.42, 1.7, -0.58, 0.04, 1, -0.14, 1.32, 0.5, 0.26, 0.8, 5);
		G("serac", 0.94, 1.62, -0.38, 0.18, 1, -0.1, 1.06, 0.46, 0.34, 0.85, 5);
		G("chest", 1.1, 1.06, 0.1, 0.1, 1, 0.03, 1.2, 0.52, 0.4, 0.95, 6);
		G("chest", 1.26, 0.86, 0.36, 0.14, 1, 0.1, 0.8, 0.38, 0.45, 0.9, 5);
		G("chest", 1.28, 0.8, -0.34, 0.16, 1, -0.1, 0.9, 0.4, 0.36, 0.9, 5);
		G("head", -0.36, 1.92, 0.0, -0.2, 1, 0.0, 0.56, 0.42, 0.42, 1.0, 6);
		G("head", -0.26, 1.9, -0.34, -0.12, 1, -0.2, 0.62, 0.27, 0.3);
		s.both((k, n) => {
			const a = `arm${n}`;
			if (k < 0) {
				G(
					a,
					0.04,
					1.96,
					1.0 * k,
					-0.04,
					1,
					0.12 * k,
					0.86,
					0.36,
					0.34,
					0.85,
					5,
				);
			}
			G(
				a,
				0.42,
				1.86,
				1.04 * k,
				0.16,
				1,
				0.2 * k,
				k > 0 ? 0.62 : 0.8,
				0.38,
				0.42,
				0.85,
				5,
			);
			G(a, 0.2, 1.66, 1.3 * k, 0.1, 1, 0.42 * k, 0.56, 0.27, 0.4, 0.8, 5);
			const f = `fore${n}`;
			G(f, 0.4, 1.12, 1.84 * k, 0.4, 1, 0.22 * k, 0.6, 0.25, 0.36, 0.8, 5);
			G(f, 0.14, 1.12, 2.0 * k, 0.15, 0.9, 0.45 * k, 0.36, 0.17, 0.4, 0.8, 5);
			for (let i = 0; i < 4; i++) {
				const t = i / 3;
				G(
					f,
					mix(0.3, -0.36, t),
					mix(1.06, 0.72, t),
					(1.74 + 0.05 * (i % 2)) * k,
					0.05,
					-1,
					0.05 * k,
					0.26 + 0.24 * rnd(),
					0.055,
					0.05,
					0.8,
					4,
				);
			}
		});
		const g = s.build(17500);
		g.userData.gel = s.mapped(from);
		void box;
		void level;
		return g;
	});
}
/**
 * Each hand: where it is, how it is turned (rolled, across, tipped), how far
 * shut, how far spread. Near hand, then far.
 */
type Arm = readonly number[];
const A: Record<string, Arm> = {
	rest: [
		-2.2, 0.98, 1.75, 0.35, 0.15, -0.1, 0.34, 0.8, -1.15, 0.17, 2.05, 0, 0.05,
		0.02, 0.1, 0.22,
	],
	sleep: [
		-2.1,
		0.17,
		1.15,
		Math.PI,
		0.15,
		0,
		0.3,
		0.2,
		-1.75,
		0.17,
		1.75,
		0,
		-0.1,
		0.02,
		0.12,
		0.25,
	],
	loud: [
		-0.2, 3.05, 2.05, 0.6, 0.1, -1.0, -0.1, 0.35, -0.35, 3.25, 1.7, 0.6, 0.1,
		-1.1, -0.1, 0.35,
	],
	hungry: [
		-2.25, 0.62, 0.92, 2.7, 0.15, -0.1, 0.22, 0.34, -0.95, 0.17, 1.45, 0, 0.1,
		0.03, 0.3, 0.15,
	],
	kind: [
		-1.7,
		1.02,
		0.9,
		Math.PI,
		0.05,
		-0.04,
		0.16,
		0.16,
		-1.05,
		0.17,
		1.3,
		0,
		0.25,
		0.03,
		0.16,
		0.05,
	],
	huge: [
		-2.05, 1.45, 1.2, 0, 0.05, 0.12, 0.2, 0.28, -0.7, 0.17, 1.6, 0, 0.1, 0.02,
		0.24, 0.15,
	],
	ice: [
		-1.25, 2.05, 1.05, 0.3, 0.2, -0.9, 0.0, 0.3, -0.85, 0.17, 1.5, 0, 0.1, 0,
		0.2, 0.2,
	],
	burn: [
		-0.7, 2.75, 1.0, 0.3, 0.5, -0.8, 0.3, 0.2, -0.95, 0.17, 1.35, 0, 0.2, 0,
		0.4, 0.2,
	],
	wet: [
		-1.15, 3.4, 1.0, 0, 0.3, -0.1, 0.1, 0.3, -1.45, 0.17, 1.8, 0, 0.05, 0.02,
		0.1, 0.25,
	],
};
const T = V();
export class Yeti extends Giant {
	private a = [...A.rest];
	private stand = 0;
	private offer = 0;
	private sit = 0;
	constructor() {
		super(J, model(), YETI, [0.42, 0.72, 1.22, 1.95, 4.4, 5.3], 3.5, {
			width: 2.8,
			height: 3.9,
			depth: 3.4,
		});
		this.ready();
	}
	get reaching() {
		return (
			0.55 *
			this.k *
			(this.k < 3 ? 1 : 0) *
			(0.4 + 0.6 * clamp(this.wear.w.kind))
		);
	}
	/**
	 * Over its open hand, which it has laid in the road for the purpose. Vast,
	 * under the wrist.
	 */
	protected way(how: string, s: State): Lane | null {
		return how === "carry" || how === "slide"
			? {
					z: 1.42,
					up: [
						[-3.5, 0],
						[-2.4, 0.94],
						[-1.5, 0.98],
						[0.6, 0],
					],
					done: 0.4,
				}
			: how === "tiptoe" && s.size > 1
				? { z: 1.3, done: 0.5 }
				: null;
	}
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		const t = this.t;
		const c = (v: number) => clamp(v);
		const deep = c(w.asleep);
		const kind =
			Math.max(
				c(w.kind),
				(this.offer +=
					((this.passing === 1 || (this.passing === 2 && this.passed < 1.4)
						? 1
						: 0) -
						this.offer) *
					(dt ? 1 - Math.exp(-dt * 6) : 1)),
			) *
			(1 - deep) *
			(1 - c(w.ice));
		const loud = c(w.loud) * (1 - deep);
		const hungry = c(w.hungry) * (1 - deep);
		const ice = c(w.ice);
		const burn = c(w.burn);
		const wet = c(w.wet);
		const iron = c(w.iron);
		const huge = c(w.huge * 2);
		const tiny = c(w.tiny);
		const cry =
			this.act_ === "notice" || this.act_ === "become" || this.act_ === "strain"
				? smooth(0, 0.4, this.at) * (1 - smooth(1.0, 1.9, this.at)) * (1 - deep)
				: 0;
		const breath = Math.sin(t * 0.8);
		const S = {
			sleep: deep,
			loud,
			hungry: hungry * (1 - loud),
			kind: kind * (1 - loud),
			ice,
			burn: burn * (1 - loud) * (1 - kind),
			huge: huge * (1 - loud) * (1 - hungry) * (1 - kind) * (1 - ice),
			wet: wet * (1 - loud) * (1 - hungry) * (1 - kind) * (1 - deep),
		};
		const to = among(A, S, "rest");
		const e = dt ? 1 - Math.exp(-dt * 5 * slow ** 0.5) : 1;
		if (loud > 0) {
			const slam = Math.max(0, Math.sin(t * 2.2)) ** 6 * 0.35 * loud;
			to[1] -= slam;
			to[9] -= slam;
		}
		if (hungry > 0) {
			to[0] -= 0.2 * hungry * Math.max(0, Math.sin(t * 1.6));
		}
		if (kind > 0) {
			to[1] += 0.02 * kind * breath;
		}
		to.forEach((v, i) => {
			this.a[i] += (v - this.a[i]) * e;
		});
		const up =
			Math.max(
				loud,
				0.6 * burn,
				0.35 * ice,
				0.4 * huge,
				0.45 * (1 - deep) * (1 - hungry) * (1 - wet),
			) *
			(1 - kind);
		this.stand += (up - this.stand) * e;
		this.sit += (Math.max(1.35 * deep, 0.35 * kind, 0.1 * wet) - this.sit) * e;
		p.r("root", 0, 0.5 - 0.18 * huge - 0.12 * hungry, 0);
		p.m(
			"hips",
			0.05 * up - 0.1 * hungry,
			0.34 * this.stand - 0.42 * this.sit - 0.1 * iron - 0.22 * this.crouch,
			0,
		).r(
			"hips",
			0,
			0.03 * Math.sin(t * 0.5) * (1 - deep),
			0.08 * hungry - 0.06 * up,
		);
		p.r(
			"chest",
			0.02 * Math.sin(t * 0.45),
			0.1 * hungry + 0.03 * Math.sin(t * 0.5),
			0.05 +
				0.02 * breath +
				0.2 * hungry +
				0.16 * kind +
				0.1 * wet +
				0.05 * deep -
				0.2 * up,
		);
		const big = 1 + 0.012 * breath;
		p.b("chest").scale.set(big, big, big);
		/*
		 * a mountain, but an animal first: with the summit any higher it is a
		 * castle on a hill, and its flag flies on that
		 */
		p.b("peak").scale.set(1.05, 0.62, 1);
		p.b("flag").scale.set(0.55, 0.9, 0.55);
		p.b("serac").scale.set(1, 0.8, 1);
		p.b("head").scale.setScalar(1.22);
		if (tiny) {
			p.b("head").scale.setScalar(1.22 + 0.22 * tiny);
		}
		p.m("head", -0.34 * (1 - deep), 0.16 * (1 - deep), 0);
		const y = this.look.x * (1 - deep);
		const v = -this.look.y;
		this.turn(
			"head",
			0.05 * Math.sin(t * 0.5) + 0.16 * kind,
			y * 0.45,
			0.02 * breath +
				0.42 * deep +
				0.06 * wet +
				0.1 * kind -
				0.16 * up -
				0.08 * hungry +
				v * 0.3 -
				0.08 * cry,
		);
		p.m("head", 0.1 * deep, -0.1 * deep, 0);
		this.turn(
			"jaw",
			0,
			0,
			clamp(
				0.06 +
					0.03 * breath +
					0.62 * loud * (0.85 + 0.15 * Math.sin(t * 6)) +
					0.5 * hungry * (0.6 + 0.4 * Math.sin(t * 2)) +
					0.4 * burn +
					0.35 * ice +
					0.22 * cry +
					0.1 * huge,
				0,
				0.8,
			) *
				(1 - deep),
		);
		const shake =
			(loud * Math.sin(t * 21) + 0.4 * cry * Math.sin(t * 27)) * 0.012;
		this.turn(
			"peak",
			shake + 0.1 * wet,
			0,
			0.05 * burn + shake - 0.3 * wet,
		).turn(
			"serac",
			-shake * 1.5 - 0.06 * burn - 0.22 * wet,
			0,
			0.1 * burn - 0.35 * wet,
		);
		this.turn(
			"flag",
			0,
			0.45 * Math.sin(t * 3.1) + 0.2 * Math.sin(t * 7),
			0.1 * Math.sin(t * 2.3) - 0.8 * wet,
		);
		this.skin.uLamp.value = 1 - 0.0 * deep;
		(["R", "L"] as const).forEach((n, m) => {
			const [shut, wide] = [this.a[m * 8 + 6], this.a[m * 8 + 7]];
			for (let i = 0; i < 4; i++) {
				this.turn(
					`f${i}${n}`,
					0,
					(i - 1.5) * wide * (m ? 1 : -1) * 0.7,
					shut * 0.9 - 0.06 + 0.02 * Math.sin(t * 0.9 + i),
				);
				this.turn(`g${i}${n}`, 0, 0, 0.12 + shut * 1.2);
			}
			p.r(`th${n}`, 0, wide * (m ? -1 : 1) * 0.9, shut * 0.6);
		});
		if (this.wear) {
			this.wear.breath +=
				(0.9 * loud * (0.5 + 0.5 * Math.sin(t * 2)) +
					0.5 * cry +
					0.4 * hungry +
					0.14 * smooth(0.2, 0.9, breath) -
					this.wear.breath) *
				(1 - Math.exp(-dt * 6));
			this.wear.aim(-1.0, 0.02 + 0.4 * loud, 0, 0.8);
			this.wear.raise = 0.35 * loud + 0.2 * hungry;
			if (
				loud > 0.5 &&
				this.since.noise !== undefined &&
				this.since.noise > 0.6 &&
				this.since.noise - dt / slow <= 0.6
			) {
				this.play(1);
				this.stamp(0.8, 0, 0);
			}
		}
	}
	protected after() {
		const p = this.p;
		const f = this.stand;
		const a = this.a;
		for (const [n, k, o] of [
			["R", 1, 0],
			["L", -1, 8],
		] as const) {
			plant(
				p,
				[`leg${n}`, `knee${n}`, `foot${n}`],
				[mix(0.06, 0.26, f), 0.16, (0.64 + 0.1 * f) * k],
				[-1, 0.1, 1.1 * k],
				[0, mix(0.35, 0.1, f) * k, 0],
				1.2,
			);
			T.set(a[o], a[o + 1], a[o + 2] * k);
			plant(
				p,
				[`arm${n}`, `fore${n}`, `hand${n}`],
				T,
				[
					a[o + 1] > 2.4 ? 0.2 : 0.75,
					a[o + 1] > 2.4 ? 0.1 : 0.3,
					(a[o + 1] > 2.4 ? 1.2 : 0.85) * k,
				],
				[a[o + 3] * k, a[o + 4] * k, a[o + 5]],
				1.28,
			);
		}
	}
}
export type { By };
