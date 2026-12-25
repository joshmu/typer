// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The shrine. For three hundred years people climbed up to it, rang the bell
 * and asked for something. One evening it had heard enough. It stood up, and it
 * rings its own bell now.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { Aloft, beam, cord, done, net, slack } from "./bulk";
import type { Lane } from "./giant";
import { hex, mix, rope, stone, V } from "./lay";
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

const FL = 2.72;
/** The floor, standing. */
const HIP: P3 = [0.92, FL - 0.1, 0.74];
const KNEE: P3 = [1.62, 1.86, 1.3];
const FOOT: P3 = [1.34, 0.0, 1.16];
const BELL = 2.36;
const LEGS = [
	["FR", -1, 1],
	["FL", -1, -1],
	["BR", 1, 1],
	["BL", 1, -1],
] as const;
const STEPS = 3;
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "hall", at: [0, FL, 0], up: "root" },
	{ name: "roof", at: [0, FL + 1.0, 0], up: "hall" },
	{ name: "doorR", at: [-0.79, FL + 0.45, 0.36], up: "hall" },
	{ name: "doorL", at: [-0.79, FL + 0.45, -0.36], up: "hall" },
	{ name: "bell", at: [0.05, BELL, 0], up: "hall" },
	{ name: "tongue", at: [0.05, BELL - 0.3, 0], up: "bell" },
	{ name: "beam", at: [0.8, BELL + 0.22, 0], up: "hall" },
	...Array.from(
		{ length: STEPS },
		(_, i): Joint => ({
			name: `step${i}`,
			at: [-1.16 - i * 0.3, FL - 0.06 - i * 0.5, 0],
			up: i ? `step${i - 1}` : "hall",
		}),
	),
	{ name: "cloth0", at: [-1.3, FL + 1.02, 0.3], up: "roof" },
	{ name: "cloth1", at: [-1.3, FL + 1.02, -0.3], up: "roof" },
	{ name: "lampR", at: [-1.42, FL + 0.98, 1.1], up: "roof" },
	{ name: "lampL", at: [-1.42, FL + 0.98, -1.1], up: "roof" },
	...LEGS.flatMap(([n, a, k]): Joint[] => [
		{ name: `hip${n}`, at: [HIP[0] * a, HIP[1], HIP[2] * k], up: "hall" },
		{
			name: `shin${n}`,
			at: [KNEE[0] * a, KNEE[1], KNEE[2] * k],
			up: `hip${n}`,
		},
		{
			name: `foot${n}`,
			at: [FOOT[0] * a, FOOT[1], FOOT[2] * k],
			up: `shin${n}`,
		},
	]),
];
export const SHRINE: Nature = {
	noun: "shrine",
	state: { size: 2, heat: 0, noise: 1, heart: 0, body: 0, water: 0 },
	kg: 54000,
	plates: 460,
	folds: 860,
	grain: 54,
	chains: [
		{ name: "hall", joints: ["hall", "roof"], stiff: 40, damp: 0.75 },
		{ name: "bell", joints: ["bell", "tongue"], stiff: 14, damp: 0.1 },
		{ name: "beam", joints: ["beam"], stiff: 20, damp: 0.2 },
		{
			name: "stair",
			joints: ["step0", "step1", "step2"],
			stiff: 40,
			damp: 0.32,
		},
		{ name: "doors", joints: ["doorR", "doorL"], stiff: 60, damp: 0.4 },
		{ name: "cloth", joints: ["cloth0", "cloth1"], stiff: 20, damp: 0.2 },
		{ name: "lamps", joints: ["lampR", "lampL"], stiff: 16, damp: 0.12 },
	],
	soles: LEGS.map(([n, a, k]) => ({
		bone: `foot${n}`,
		at: [FOOT[0] * a, 0, FOOT[2] * k] as const,
		half: [0.26, 0.26] as [number, number],
	})),
	mouth: { bone: "hall", at: [-0.95, FL + 0.45, 0], dir: [-1, 0, 0] },
};
const WOOD = 0x3b2a1f;
const RED = 0x7d2715;
const THATCH = 0x3a352a;
const PLASTER = 0x9a917c;
const BRONZE = 0x4f6156;
const ROPE = 0xa3936b;
const WHITE = 0xe0dccb;
/**
 * The roof from the side: how high above the floor at a place across (0 the
 * ridge, 1 the eaves) and along (−1 to 1). Steep, then out nearly flat, and up
 * at the corners.
 */
const RX = 1.92;
const RZ = 1.86;
const roofY = (e: number, v: number) =>
	FL +
	2.62 -
	1.46 * (1 - (1 - v) ** 1.75) +
	0.3 * Math.abs(e) ** 3.2 * v ** 2 +
	0.07 * Math.abs(e) ** 2 * (1 - v);
function model(): THREE.BufferGeometry {
	return shaped("shrine", () => {
		const s = new Sculpt(J);
		const rnd = rng(577);
		// ---- the roof, bark laid on bark for as long as it has stood: one sweep,
		// thick as a man at the edge
		const sheet = (e: number, v: number, k: number, up = 0) => {
			const x = e * (RX - 0.42 * (1 - v) ** 1.4);
			const y = roofY(e, v) + up;
			return V(x, y, k * RZ * v * (1 + 0.03 * Math.abs(e) ** 3));
		};
		for (const k of [1, -1]) {
			net(
				s,
				12,
				18,
				(v, u) => {
					const e = u * 2 - 1;
					const p = sheet(e, v, k);
					p.y +=
						0.018 * Math.sin(e * 23 + v * 5) * Math.sin(v * 17) +
						0.016 * ((v * 7) % 1);
					return p;
				},
				{
					mat: M.wood,
					hue: (v, u) =>
						hex(THATCH)
							.lerp(
								hex(0x2e3618),
								0.75 *
									smooth(
										0.5,
										0.62,
										0.5 +
											0.34 *
												Math.sin(u * 14 + v * 5) *
												Math.sin(v * 9 + u * 3) +
											0.2 * (1 - v),
									),
							)
							.multiplyScalar(0.75 + 0.3 * ((v * 7) % 1)),
					hold: "roof",
				},
			);
			for (let l = 0; l < 3; l++) {
				const d = 0.062;
				net(
					s,
					1,
					16,
					(q, u) => {
						const e = u * 2 - 1;
						const p = sheet(e, 1, k, -d * (l + q));
						p.z -= k * 0.045 * (l + 0.2 * q);
						return p;
					},
					{
						mat: M.wood,
						hue: l === 1 ? 0x241d15 : 0x4a4232,
						hold: "roof",
						open: 1 - 0.18 * l,
					},
				);
			}
			net(
				s,
				5,
				12,
				(v, u) => {
					const e = (u * 2 - 1) * 0.985;
					const p = sheet(e, mix(0.985, 0.3, v), k, -0.19 - 0.05 * v);
					p.z -= k * 0.12 * (1 - v);
					return p;
				},
				{
					mat: M.wood,
					hue: 0x2a1d14,
					hold: "roof",
					open: (v) => 0.75 - 0.5 * v,
					grain: "u",
				},
			);
			// rafters: two rows of ends, red once
			for (let i = 0; i < 15; i++) {
				const e = -0.94 + (1.88 * i) / 14;
				const a = sheet(e, 0.985, k, -0.235);
				const b = sheet(e * 0.985, 0.62, k, -0.27);
				s.of(M.wood, i % 2 ? RED : 0x5e2013);
				beam(s, "roof", a, b, 0.055, 0.06);
			}
			for (const a of [-1, 1]) {
				const N = 12;
				const pts = Array.from({ length: N + 1 }, (_, i) =>
					sheet(a * 1.0, i / N, k, 0.03),
				);
				s.of(M.wood, 0x54422e);
				for (let i = 0; i < N; i++) {
					beam(
						s,
						"roof",
						pts[i].clone().add(V(a * 0.02, -0.06, 0)),
						pts[i + 1].clone().add(V(a * 0.02, -0.06, 0)),
						0.1,
						0.2,
						0.1,
						0.2,
					);
				}
			}
		}
		// the gables, dark, with a white fish board hung in each
		for (const a of [-1, 1]) {
			const x = a * (RX - 0.44);
			s.of(M.wood, WOOD);
			const top = V(x, roofY(1, 0) - 0.12, 0);
			for (const k of [1, -1]) {
				s.face(
					"roof",
					[
						top,
						V(x, roofY(0.7, 0.3) - 0.1, k * RZ * 0.3),
						V(x, roofY(0.7, 0.56) - 0.08, k * RZ * 0.56),
						V(x, roofY(0.7, 0.56) - 0.08, 0),
					],
					0.45,
					V(a, 0, 0),
				);
			}
			s.of(M.wood, RED);
			beam(
				s,
				"roof",
				V(x + a * 0.03, FL + 1.58, -0.86),
				V(x + a * 0.03, FL + 1.58, 0.86),
				0.07,
				0.1,
			);
			beam(
				s,
				"roof",
				V(x + a * 0.03, FL + 1.58, 0),
				V(x + a * 0.03, FL + 2.32, 0),
				0.08,
			);
			s.of(M.bone, WHITE);
			const h = V(a * (RX - 0.38), roofY(1, 0) - 0.22, 0);
			s.blade(
				"roof",
				h.clone().add(V(a * 0.06, 0.05, 0)),
				V(0, -1, 0),
				V(a, 0, 0),
				0.5,
				0.34,
				0.12,
			);
		}
		for (const k of [1, -1]) {
			s.of(M.wood, 0x1c1410).face(
				"roof",
				[
					V(-1.28, FL + 1.1, -0.95),
					V(-1.28, FL + 1.1, 0.95),
					V(-1.46, FL + 1.66, 1.02),
					V(-1.46, FL + 1.66, -1.02),
				].map((p) => V(p.x * k, p.y, p.z)),
				0.4,
				V(-k, 0, 0),
			);
		}
		// the ridge, five logs across it, and the crossed blades at each end that
		// go up past everything
		s.of(M.wood, WOOD);
		{
			const n = 8;
			for (let i = 0; i < n; i++) {
				const e0 = -1 + (2 * i) / n;
				const e1 = -1 + (2 * (i + 1)) / n;
				const P0 = V(e0 * (RX - 0.4), roofY(e0, 0) + 0.1, 0);
				const P1 = V(e1 * (RX - 0.4), roofY(e1, 0) + 0.1, 0);
				beam(s, "roof", P0, P1, 0.3, 0.22);
			}
		}
		for (let i = 0; i < 5; i++) {
			const x = -0.92 + i * 0.46;
			const y = roofY(x / 1.5, 0) + 0.3;
			s.of(M.wood, 0x4b382a)
				.bar("roof", [x, y, -0.36], [x, y, 0], 0.075, 0.105, 8)
				.bar("roof", [x, y, 0.36], [x, y, 0], 0.075, 0.105, 8);
		}
		for (const a of [-1, 1]) {
			const x = a * (RX - 0.34);
			for (const k of [1, -1]) {
				const p = V(x + 0.05 * k, roofY(1, 0.12) - 0.02, -k * RZ * 0.12);
				const q = V(x + a * 0.16, roofY(1, 0) + 1.02, k * 0.66);
				s.of(M.wood, 0x54422e);
				beam(s, "roof", p, q, 0.075, 0.17, 0.06, 0.13);
				s.of(M.brass, 0x8a6a30);
				beam(
					s,
					"roof",
					q.clone().lerp(p, 0.13),
					q.clone().lerp(p, -0.02),
					0.085,
					0.15,
				);
			}
		}
		// ---- the hall: posts, plaster, a floor that goes all round, and two doors
		const Y0 = FL;
		const Y1 = FL + 1.12;
		s.of(M.wood, WOOD);
		for (const [y, x, z, h] of [
			[Y0 - 0.05, 1.22, 1.06, 0.1],
			[Y0 - 0.17, 1.02, 0.86, 0.16],
		] as const) {
			s.block("hall", [0, y, 0], [x * 2, h, z * 2], [0, 0, 0], 0.012);
		}
		for (const k of [1, -1]) {
			for (let i = 0; i < 7; i++) {
				const x = -1.16 + i * 0.386;
				beam(s, "hall", V(x, Y0, 1.0 * k), V(x, Y0 + 0.3, 1.0 * k), 0.045);
			}
			s.of(M.wood, RED);
			beam(
				s,
				"hall",
				V(-1.24, Y0 + 0.3, 1.0 * k),
				V(1.24, Y0 + 0.3, 1.0 * k),
				0.05,
			);
			beam(
				s,
				"hall",
				V(-1.2, Y0 + 0.17, 1.0 * k),
				V(1.2, Y0 + 0.17, 1.0 * k),
				0.028,
			);
			s.of(M.wood, WOOD);
		}
		s.of(M.pitch, 0x030202).block(
			"hall",
			[0.02, (Y0 + Y1) / 2, 0],
			[1.42, Y1 - Y0, 1.3],
			[0, 0, 0],
			0,
		);
		for (const x of [-0.78, 0, 0.78]) {
			for (const k of [1, -1]) {
				s.of(M.wood, RED).bar(
					"hall",
					[x, Y0, 0.72 * k],
					[x, Y1 + 0.02, 0.72 * k],
					0.07,
					0.066,
					8,
				);
				s.of(M.wood, WOOD);
				s.block(
					"hall",
					[x, Y1 + 0.05, 0.72 * k],
					[0.24, 0.09, 0.24],
					[0, 0, 0],
					0.01,
				)
					.block(
						"hall",
						[x, Y1 + 0.15, 0.72 * k],
						[0.5, 0.09, 0.13],
						[0, 0, 0],
						0.01,
					)
					.block(
						"hall",
						[x, Y1 + 0.15, 0.8 * k],
						[0.13, 0.09, 0.42],
						[0, 0, 0],
						0.01,
					);
			}
		}
		for (const k of [1, -1]) {
			s.of(M.wood, WOOD);
			beam(
				s,
				"hall",
				V(-1.0, Y1 + 0.24, 0.9 * k),
				V(1.0, Y1 + 0.24, 0.9 * k),
				0.12,
			);
			for (const y of [Y0 + 0.36, Y1 - 0.12]) {
				beam(
					s,
					"hall",
					V(-0.8, y, 0.725 * k),
					V(0.8, y, 0.725 * k),
					0.06,
					0.05,
				);
			}
			for (const x of [-0.39, 0.39]) {
				s.of(M.bone, 0)
					.hued(hex(PLASTER).multiplyScalar(0.8 + 0.2 * rnd()))
					.block(
						"hall",
						[x, Y0 + 0.19, 0.7 * k],
						[0.64, 0.32, 0.02],
						[0, 0, 0],
						0,
					);
				/* paper windows, lit from inside, and one of them torn */
				const lit = x < 0 ? 0.35 : 0.25;
				s.as(K.body, lit).of(M.lamp, 0xf0a848);
				s.face(
					"hall",
					[
						V(x - 0.3, Y0 + 0.39, 0.69 * k),
						V(x + 0.3, Y0 + 0.39, 0.69 * k),
						V(x + 0.3, Y1 - 0.15, 0.69 * k),
						V(x - 0.3, Y1 - 0.15, 0.69 * k),
					],
					0.62,
					V(0, 0, k),
				);
				s.as(K.body).of(M.wood, 0x20160f);
				for (let i = 1; i < 6; i++) {
					beam(
						s,
						"hall",
						V(x - 0.3 + i * 0.1, Y0 + 0.38, 0.705 * k),
						V(x - 0.3 + i * 0.1, Y1 - 0.14, 0.705 * k),
						0.02,
					);
				}
				for (let i = 1; i < 4; i++) {
					beam(
						s,
						"hall",
						V(x - 0.3, Y0 + 0.38 + i * 0.15, 0.705 * k),
						V(x + 0.3, Y0 + 0.38 + i * 0.15, 0.705 * k),
						0.02,
					);
				}
			}
		}
		for (const x of [-0.75, 0.75]) {
			s.of(M.wood, WOOD);
			beam(
				s,
				"hall",
				V(x * 1.06, Y1 + 0.24, -1.0),
				V(x * 1.06, Y1 + 0.24, 1.0),
				0.12,
			);
			beam(
				s,
				"hall",
				V(x * 1.05, Y1 - 0.1, -0.72),
				V(x * 1.05, Y1 - 0.1, 0.72),
				0.07,
				0.1,
			);
		}
		// what looks out when the doors are open: everybody who ever lit a candle
		// to it
		for (let i = 0; i < 34; i++) {
			const z = (rnd() * 2 - 1) * 0.3;
			const y = Y0 + 0.1 + rnd() * 0.8;
			const r = 0.016 + 0.017 * rnd();
			s.as(K.body, 0.55 + 0.3 * rnd())
				.of(M.lamp, rnd() < 0.8 ? 0xffc468 : 0xff7a2a)
				.blade(
					"hall",
					V(-0.705, y, z),
					V(0, 1, 0),
					V(-1, 0, 0),
					r * 4.2,
					r * 1.7,
					0.6,
				);
		}
		s.as(K.body);
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			s.of(M.wood, WOOD).block(
				`door${n}`,
				[-0.8, Y0 + 0.48, 0.18 * k],
				[0.045, 0.94, 0.355],
				[0, 0, 0],
				0.008,
			);
			s.of(M.wood, RED);
			for (const y of [Y0 + 0.06, Y0 + 0.46, Y0 + 0.9]) {
				beam(
					s,
					`door${n}`,
					V(-0.828, y, 0.012 * k),
					V(-0.828, y, 0.345 * k),
					0.025,
					0.055,
				);
			}
			for (const z of [0.03, 0.33]) {
				beam(
					s,
					`door${n}`,
					V(-0.828, Y0 + 0.03, z * k),
					V(-0.828, Y0 + 0.93, z * k),
					0.025,
					0.045,
				);
			}
			s.of(M.brass, 0x8a6a30).bar(
				`door${n}`,
				[-0.83, Y0 + 0.48, 0.055 * k],
				[-0.85, Y0 + 0.48, 0.055 * k],
				0.045,
				0.045,
				9,
				0.6,
			);
		}
		// ---- the rope over the door, and the paper in it that says who may come
		// in
		{
			s.of(M.wood, ROPE);
			const l = slack(
				V(-1.16, FL + 1.2, -0.98),
				V(-1.16, FL + 1.2, 0.98),
				0.22,
				6,
			);
			const r = (t: number) => 0.055 + 0.085 * Math.sin(Math.PI * t);
			const c = new THREE.CatmullRomCurve3(l);
			for (let q = 0; q < 3; q++) {
				const n = 34;
				const pts: THREE.Vector3[] = [];
				const rs: number[] = [];
				for (let i = 0; i <= n; i++) {
					const t = i / n;
					const p = c.getPoint(t);
					const a = t * 6.283 * 6 + (q / 3) * 6.283;
					pts.push(
						p.add(V(Math.cos(a) * r(t) * 0.55, Math.sin(a) * r(t) * 0.55, 0)),
					);
					rs.push(r(t) * 0.6);
				}
				s.tube("roof", pts, rs, 5);
			}
			for (const [z, y] of [
				[-0.62, 1.04],
				[-0.22, 0.9],
				[0.22, 0.9],
				[0.62, 1.04],
			] as const) {
				const b = z > 0 ? "cloth0" : "cloth1";
				let p = V(-1.2, FL + y, z);
				for (let f = 0; f < 4; f++) {
					const q = p.clone().add(V(-0.01, -0.155, f % 2 ? -0.1 : 0.1));
					s.of(M.leaf, 0)
						.hued(hex(WHITE).multiplyScalar(f % 2 ? 0.78 : 1))
						.face(
							b,
							[
								p.clone().add(V(0, 0, -0.085)),
								p.clone().add(V(0, 0, 0.085)),
								q.clone().add(V(0, 0, 0.085)),
								q.clone().add(V(0, 0, -0.085)),
							],
							1,
							V(-1, 0, 0),
						);
					p = q;
				}
			}
			for (const z of [-0.42, 0, 0.42]) {
				for (let i = 0; i < 6; i++) {
					const a = i * 1.05;
					s.of(M.wood, ROPE).blade(
						"roof",
						V(-1.18, FL + 0.98 - 0.02 * (z ? 0 : 1), z),
						V(Math.cos(a) * 0.16, -1, Math.sin(a) * 0.16),
						V(Math.cos(a), 0, Math.sin(a)),
						0.34 + 0.05 * rnd(),
						0.055,
						0.3,
					);
				}
			}
		}
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			const p = V(-1.42, FL + 0.98, 1.1 * k);
			s.of(M.iron, 0x2a2c2c);
			cord(s, [p, p.clone().add(V(0, -0.24, 0))], 0.012, `lamp${n}`, 3);
			s.bar(
				`lamp${n}`,
				[p.x, p.y - 0.22, p.z],
				[p.x, p.y - 0.16, p.z],
				0.15,
				0.03,
				6,
			).bar(
				`lamp${n}`,
				[p.x, p.y - 0.5, p.z],
				[p.x, p.y - 0.46, p.z],
				0.1,
				0.1,
				6,
			);
			s.as(K.body, 0.2)
				.of(M.lamp, 0xffb452)
				.bar(
					`lamp${n}`,
					[p.x, p.y - 0.46, p.z],
					[p.x, p.y - 0.22, p.z],
					0.085,
					0.1,
					6,
				);
			s.as(K.body).of(M.iron, 0x2a2c2c);
			for (let i = 0; i < 6; i++) {
				const a = i * 1.047;
				beam(
					s,
					`lamp${n}`,
					V(p.x + Math.cos(a) * 0.09, p.y - 0.47, p.z + Math.sin(a) * 0.09),
					V(p.x + Math.cos(a) * 0.105, p.y - 0.21, p.z + Math.sin(a) * 0.105),
					0.016,
				);
			}
		}
		// ---- under the floor: the bell. As tall as the people who cast it
		{
			const X = 0.05;
			const B = BELL;
			s.of(M.brass, BRONZE).lathe(
				"bell",
				[X, B - 1.28, 0],
				[
					[0.4, 0.03],
					[0.44, 0.0],
					[0.475, 0.03],
					[0.47, 0.1],
					[0.445, 0.16],
					[0.43, 0.36],
					[0.415, 0.62],
					[0.4, 0.84],
					[0.36, 1.0],
					[0.24, 1.1],
					[0.0, 1.13],
				],
				26,
				{
					sharp: 0.7,
					hue: (p, c) => {
						c.lerp(
							hex(0x22302b),
							0.6 * smooth(0.0, 1, Math.sin(p.y * 31) * 0.5 + 0.5) * 0.4,
						).lerp(
							hex(0x86795a),
							0.35 * smooth(0.35, 0.47, Math.hypot(p.x - X, p.z)),
						);
					},
				},
			);
			s.of(M.pitch, 0x040504).lathe(
				"bell",
				[X, B - 1.27, 0],
				[
					[0.4, 0.02],
					[0.385, 0.4],
					[0.34, 0.9],
					[0.0, 1.0],
				],
				16,
			);
			for (const y of [0.17, 0.24, 0.8, 0.86]) {
				s.of(M.brass, 0x5f7266).bar(
					"bell",
					[X, B - 1.28 + y, 0],
					[X, B - 1.28 + y + 0.022, 0],
					0.452 - 0.06 * y,
					0.452 - 0.06 * y,
					26,
					0.9,
				);
			}
			for (let r = 0; r < 3; r++) {
				for (let i = 0; i < 16; i++) {
					const a = (i / 16) * 6.283;
					const R = 0.418 - r * 0.004;
					const y = B - 0.62 + r * 0.075;
					s.of(M.brass, 0x6b7a68).bar(
						"bell",
						[X + Math.cos(a) * R, y, Math.sin(a) * R],
						[X + Math.cos(a) * (R + 0.045), y, Math.sin(a) * (R + 0.045)],
						0.024,
						0.008,
						5,
					);
				}
			}
			for (const a of [Math.PI, 0]) {
				s.of(M.brass, 0x8a8a6c).bar(
					"bell",
					[X + Math.cos(a) * 0.42, B - 0.92, 0],
					[X + Math.cos(a) * 0.465, B - 0.92, 0],
					0.095,
					0.08,
					12,
				);
			}
			{
				const pts = Array.from({ length: 9 }, (_, i) => {
					const a = Math.PI * (i / 8);
					return V(X, B - 0.17 + Math.sin(a) * 0.2, Math.cos(a) * 0.13);
				});
				s.of(M.brass, BRONZE).tube(
					"bell",
					pts,
					pts.map(() => 0.042),
					6,
				);
			}
			s.of(M.iron, 0x2b2d2c);
			beam(s, "bell", V(X, B - 0.02, 0), V(X, FL - 0.2, 0), 0.06);
			s.bar("tongue", [X, B - 0.3, 0], [X, B - 1.3, 0], 0.025, 0.035, 6).bar(
				"tongue",
				[X, B - 1.44, 0],
				[X, B - 1.26, 0],
				0.075,
				0.1,
				8,
			);
		}
		{
			s.of(M.wood, 0x5d4a37).bar(
				"beam",
				[0.62, 1.62, 0],
				[1.75, 1.62, 0],
				0.092,
				0.085,
				9,
			);
			s.of(M.iron, 0x2b2d2c).bar(
				"beam",
				[0.6, 1.62, 0],
				[0.7, 1.62, 0],
				0.102,
				0.102,
				9,
			);
			s.of(M.wood, ROPE);
			for (const x of [0.86, 1.52]) {
				for (const k of [1, -1]) {
					cord(
						s,
						[V(x, FL - 0.2, 0.16 * k), V(x, 1.62, 0.06 * k)],
						0.014,
						"beam",
						3,
					);
				}
			}
		}
		// ---- the stair: it was twenty steps, and it hangs out of the front like a
		// tongue
		for (let i = 0; i < 10; i++) {
			const b = `step${Math.min(STEPS - 1, Math.floor(i / 3.34))}`;
			const t = i / 9;
			const x = -1.2 - t * 0.98;
			const y = FL - 0.1 - t * 1.52;
			const miss = i === 6;
			if (!miss) {
				s.of(M.wood, 0)
					.hued(hex(0x5b4632).multiplyScalar(0.8 + 0.4 * rnd()))
					.block(
						b,
						[x, y, i === 4 ? 0.05 : 0],
						[0.2, 0.045, 0.92],
						[i === 8 ? 0.22 : 0.02 * (rnd() - 0.5), 0, 0],
						0.006,
					);
			}
			if (i < 9) {
				for (const k of [1, -1]) {
					if (i === 7 && k > 0) {
						continue;
					}
					s.of(M.wood, i % 3 ? WOOD : RED);
					beam(
						s,
						b,
						V(x + 0.03, y - 0.06, 0.45 * k),
						V(x - 0.12, y - 0.24, 0.45 * k),
						0.05,
						0.13,
					);
				}
			}
			if (i % 3 === 0) {
				for (const k of [1, -1]) {
					s.of(M.wood, RED);
					beam(s, b, V(x, y, 0.45 * k), V(x, y + 0.36, 0.45 * k), 0.05);
					s.of(M.brass, 0x8a6a30).bar(
						b,
						[x, y + 0.36, 0.45 * k],
						[x, y + 0.43, 0.45 * k],
						0.045,
						0.012,
						6,
					);
				}
			}
		}
		// ---- four posts that go on down. Red once, bound where they split, and
		// each brought the stone it stood on
		for (const [n, a, k] of LEGS) {
			const H = V(HIP[0] * a, HIP[1], HIP[2] * k);
			const Q = V(KNEE[0] * a, KNEE[1], KNEE[2] * k);
			const F = V(FOOT[0] * a, FOOT[1], FOOT[2] * k);
			const post = (
				b: string,
				p: THREE.Vector3,
				q: THREE.Vector3,
				r0: number,
				r1: number,
			) => {
				const l = Array.from({ length: 7 }, (_, i) => p.clone().lerp(q, i / 6));
				net(
					s,
					6,
					9,
					(u, v) => {
						const c = l[0].clone().lerp(l[6], u);
						const d = q.clone().sub(p).normalize();
						const x = V(0, 0, 1).cross(d).normalize();
						const z = d.clone().cross(x);
						const g = v * Math.PI * 2;
						const r =
							mix(r0, r1, u) *
							(1 + 0.05 * Math.sin(u * 9 + a) + 0.03 * Math.sin(g * 3 + u * 4));
						return c
							.addScaledVector(x, Math.cos(g) * r)
							.addScaledVector(z, Math.sin(g) * r);
					},
					{
						mat: M.wood,
						round: true,
						hue: (u, v) =>
							hex(RED).lerp(
								hex(0x4e4032),
								smooth(
									0.4,
									0.62,
									0.5 +
										0.3 * Math.sin(u * 7 + v * 9 + a * 2) +
										0.28 * Math.sin(v * 25 + k),
								) * (b.startsWith("shin") ? 0.95 : 0.55),
							),
						hold: b,
					},
				);
			};
			post(`hip${n}`, H, Q, 0.15, 0.135);
			post(
				`shin${n}`,
				Q.clone().add(V(-0.02 * a, 0.1, 0.02 * k)),
				F.clone().add(V(0, 0.14, 0)),
				0.145,
				0.12,
			);
			const d = Q.clone().sub(H).normalize();
			const e = F.clone().sub(Q).normalize();
			s.of(M.iron, 0x2d2f2f);
			const band = (b: string, p: THREE.Vector3, w: THREE.Vector3, r: number) =>
				s.bar(
					b,
					[p.x - w.x * 0.035, p.y - w.y * 0.035, p.z - w.z * 0.035],
					[p.x + w.x * 0.035, p.y + w.y * 0.035, p.z + w.z * 0.035],
					r,
					r,
					10,
					0.8,
				);
			band(`hip${n}`, H.clone().lerp(Q, 0.3), d, 0.17);
			band(`shin${n}`, Q.clone().lerp(F, 0.28), e, 0.168);
			band(`shin${n}`, Q.clone().lerp(F, 0.8), e, 0.15);
			s.of(M.wood, WOOD);
			/* the brackets that held the eaves are knees now */
			s.block(
				`shin${n}`,
				[Q.x, Q.y + 0.02, Q.z],
				[0.4, 0.2, 0.36],
				[0, -a * k * 0.7, 0],
				0.03,
			)
				.block(
					`shin${n}`,
					[Q.x + 0.05 * a, Q.y + 0.17, Q.z + 0.04 * k],
					[0.56, 0.11, 0.2],
					[0, -a * k * 0.7, 0],
					0.02,
				)
				.block(
					`shin${n}`,
					[Q.x + 0.09 * a, Q.y + 0.28, Q.z + 0.07 * k],
					[0.24, 0.1, 0.52],
					[0, -a * k * 0.7, 0],
					0.02,
				);
			s.of(M.concrete, 0x6a675c);
			stone(
				s,
				`foot${n}`,
				[F.x, 0.1, F.z],
				[0.62, 0.24, 0.58],
				[0, rnd(), 0],
				rnd,
				0.14,
			);
			stone(
				s,
				`foot${n}`,
				[F.x, 0.24, F.z],
				[0.4, 0.12, 0.38],
				[0, rnd(), 0],
				rnd,
				0.1,
			);
			s.of(M.wood, ROPE);
			for (let q = 0; q < 2; q++) {
				const pts = Array.from({ length: 9 }, (_, i) => {
					const g = (i / 8) * Math.PI * 2;
					return V(
						F.x + Math.cos(g) * 0.15,
						0.4 + q * 0.055 + 0.02 * Math.sin(g * 2),
						F.z + Math.sin(g) * 0.15,
					);
				});
				s.tube(
					`shin${n}`,
					pts,
					pts.map(() => 0.028),
					5,
				);
			}
		}
		// ---- what grows on the roof: grass on the ridge side, and one pine that a
		// bird planted
		for (let i = 0; i < 120; i++) {
			const e = rnd() * 2 - 1;
			const v = 0.06 + 0.9 * rnd() ** 1.5;
			const k = rnd() < 0.6 ? 1 : -1;
			const p = sheet(e, v, k);
			s.of(M.leaf, 0)
				.hued(hex(0x4c5a28).multiplyScalar(0.5 + 0.9 * rnd()))
				.as(K.hair, rnd())
				.blade(
					"roof",
					p.add(V(0, -0.01, 0)),
					V((rnd() - 0.5) * 0.9 + 0.3, 1, k * 0.4 + (rnd() - 0.5) * 0.6),
					V(1, 0, 0),
					0.1 + 0.2 * rnd(),
					0.045,
					0.3,
				);
		}
		s.as(K.body);
		void rope;
		return done(s, 24000);
	});
}
const T = V();
const P = V();
const D = V();
const Q = new THREE.Quaternion();
export class Shrine extends Aloft {
	private down = 0;
	private rung = false;
	private over = 0;
	private hit = false;
	private swing = 0;
	constructor() {
		super(J, model(), SHRINE, [0.32, 0.48, 0.78, 1.25, 2.15, 3.1], 6.2, {
			width: 4.6,
			height: 6.4,
			depth: 4.2,
		});
		this.ready();
	}
	protected get press() {
		return 0.3;
	}
	protected way(how: string, s: State): Lane | null {
		return s.size < 0 || s.body < 0 || how === "through"
			? null
			: s.heart > 0 && how === "carry"
				? null
				: { z: 2.05, done: 0.2 };
	}
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		const t = this.t;
		const c = (v: number) => clamp(v);
		const ice = c(w.ice);
		const wet = c(w.wet);
		const burn = c(w.burn);
		const kind = c(w.kind);
		const loud = c(w.loud);
		const hungry = c(w.hungry) * (1 - loud);
		const huge = c(w.huge * 2) * (1 - loud);
		const iron = c(w.iron);
		const deep = c(w.asleep) * (1 - loud);
		const cry =
			this.act_ === "notice" || this.act_ === "become" || this.act_ === "strain"
				? smooth(0, 0.4, this.at) * (1 - smooth(1.0, 1.8, this.at))
				: 0;
		const wake = 1 - deep;
		{
			const to = this.passing === 1 ? 1 : 0;
			this.over +=
				(to - this.over) * (dt ? 1 - Math.exp(-dt * (to ? 3.2 : 7)) : 1);
		}
		const sway = Math.sin(t * 0.62);
		const breath = Math.sin(t * 0.9);
		p.r("root", 0, 0.66 * (1 - 0.35 * this.over), 0);
		this.skin.uLamp.value =
			0.32 +
			0.68 *
				smooth(0.0, 0.5, Math.max(loud, hungry, huge, burn, 0.62 * wake)) *
				(1 - 0.5 * wet);
		const lash = hungry * Math.max(0, Math.sin(t * 1.7)) ** 3;
		// it sits down flat and is a shrine again; it gets up higher than it was to
		// be heard
		const y =
			-(FL - 0.52) * deep -
			0.72 * kind -
			0.45 * hungry -
			0.38 * iron -
			0.3 * wet +
			0.3 * loud +
			0.22 * huge +
			0.05 * breath * wake -
			0.4 * this.crouch +
			0.14 * cry -
			0.25 * ice;
		this.down = y;
		p.m("hall", -0.12 * hungry - 0.3 * lash, y, 0.1 * sway * wake);
		this.turn(
			"hall",
			0.045 * sway * wake * (1 - ice) - 0.1 * this.over,
			this.look.x * 0.16 * wake + 0.03 * Math.sin(t * 0.41) * wake,
			0.15 * hungry +
				0.16 * kind +
				0.1 * lash -
				0.15 * loud -
				0.06 * huge -
				0.08 * burn +
				0.02 * breath * wake +
				0.05 * wet,
		);
		this.turn(
			"roof",
			0.02 * Math.sin(t * 0.62 - 0.7) * wake,
			0,
			0.03 * loud * Math.sin(t * 6) - 0.16 * lash - 0.05 * cry,
		);
		p.m(
			"roof",
			0,
			0.1 * hungry + 0.16 * lash + 0.06 * loud * Math.max(0, Math.sin(t * 3.1)),
			0,
		);
		const open =
			c(
				0.1 * wake +
					loud * 0.9 +
					hungry * 1.1 +
					0.55 * huge +
					0.6 * burn +
					0.7 * ice +
					0.5 * kind +
					0.4 * cry,
			) * wake;
		this.turn(
			"doorR",
			0,
			-2.1 * open + 0.03 * Math.sin(t * 2.3) * wake,
			0,
		).turn("doorL", 0, 2.1 * open + 0.03 * Math.sin(t * 2.9) * wake, 0);
		// the bell: a slow swing always, and struck when it is loud
		const cyc = (t * 0.55) % 1;
		const blow = loud * smooth(0.4, 0.46, cyc) * (1 - smooth(0.46, 0.9, cyc));
		const back = loud * smooth(0, 0.36, cyc) * (1 - smooth(0.36, 0.44, cyc));
		this.swing = -0.85 * blow * Math.cos(cyc * 20);
		this.turn(
			"bell",
			0.1 * sway * wake * -1 + 0.16 * this.over * Math.sin(t * 2.4),
			0,
			0.1 * Math.sin(t * 1.15) * wake +
				this.swing +
				0.18 * hungry * Math.sin(t * 1.7),
		);
		this.turn(
			"tongue",
			0,
			0,
			0.16 * Math.sin(t * 1.15 - 0.8) * wake + 0.5 * blow,
		);
		this.turn(
			"beam",
			0,
			0,
			-0.5 * back * -1 + 0.2 * blow * -1 + 0.03 * Math.sin(t),
		);
		p.m("beam", 0.42 * back - 0.22 * blow, 0, 0);
		if (deep > 0.02) {
			p.m("bell", 0, 1.35 * deep, 0).m("beam", 0, 0.92 * deep, 0);
			const k = Math.max(0.02, 1 - 0.75 * deep);
			p.b("bell").scale.setScalar(k);
			p.b("beam").scale.set(1, k, k);
		}
		for (let i = 0; i < STEPS; i++) {
			this.turn(
				`step${i}`,
				0.05 * Math.sin(t * 0.9 - i * 0.8) * wake * (1 + 2 * hungry),
				0.05 * Math.sin(t * 0.6 - i) * wake,
				[0.4, 0.22, 0.2][i] * (1 - deep) * (1 - kind) * (1 - hungry) +
					0.06 * Math.sin(t * 1.05 - i * 0.7) * wake +
					[-0.62, 0.0, 0.0][i] * deep * 1.0 +
					hungry *
						([-0.55, -0.35, 0.1][i] * (0.3 + 0.7 * lash) + 0.25 * (1 - lash)) +
					kind * [-0.05, -0.12, -0.1][i] -
					0.35 * loud * (i ? 0.4 : 1),
			);
		}
		for (const [i, n] of ["cloth0", "cloth1"].entries()) {
			this.turn(
				n,
				0.05 * Math.sin(t * 1.7 + i),
				0,
				-0.08 -
					0.1 * Math.sin(t * 1.3 + i) -
					0.35 * loud * Math.max(0, Math.sin(t * 3 + i)),
			);
		}
		for (const [i, n] of ["lampR", "lampL"].entries()) {
			this.turn(
				n,
				0.12 * Math.sin(t * 1.3 + i * 2) * wake,
				0,
				0.12 * Math.sin(t * 1.1 + i) * wake,
			);
		}
		if (this.wear) {
			this.wear.breath +=
				(0.7 * loud * blow + 0.6 * lash + 0.3 * cry - this.wear.breath) *
				(1 - Math.exp(-dt * 5));
			this.wear.aim(-1.6, 0.15, 0, 0.9);
			if (blow > 0.6 && !this.rung) {
				this.rung = true;
				this.play(1);
			}
			if (blow < 0.1) {
				this.rung = false;
			}
			if (this.passing !== 2) {
				this.hit = false;
			} else if (!this.hit && this.passed > 0.35) {
				this.hit = true;
				this.stamp(0.95, -1.0, 1.9);
			}
		}
	}
	/**
	 * Each foot keeps its place. When somebody runs past, the near one goes up
	 * and over him, and comes down behind.
	 */
	protected after() {
		const p = this.p;
		const t = this.t;
		const w = this.wear?.w;
		const deep = w ? clamp(w.asleep) * (1 - clamp(w.loud)) : 0;
		const loud = w ? clamp(w.loud) : 0;
		const kind = w ? clamp(w.kind) : 0;
		const hungry = w ? clamp(w.hungry) : 0;
		const root = p.b("root");
		root.updateMatrix();
		for (const [i, [n, a, k]] of LEGS.entries()) {
			const front = a < 0;
			const beat =
				Math.max(0, Math.sin(t * 0.8 - i * 1.7)) ** 12 *
				(1 - deep) *
				(1 - kind);
			const over = n === "FR" ? this.over : 0;
			const x =
				FOOT[0] * a * (1 + 0.1 * loud) -
				(front ? 0.45 * hungry + 0.3 * kind : 0) -
				0.15 * deep * a;
			const z = (FOOT[2] + 0.12 * loud + 0.24 * kind - 0.34 * deep) * k;
			T.set(x, 0.1 * beat, z).applyMatrix4(root.matrix);
			if (over > 0.01) {
				T.lerp(D.set(-0.72, 1.92 + 0.05 * Math.sin(t * 3), 2.45), over);
			}
			P.set(
				1.0 * a,
				mix(0.75, 0.1, deep),
				mix(0.85, 1.1, deep) * k,
			).applyQuaternion(root.quaternion);
			p.reach(`hip${n}`, `shin${n}`, `foot${n}`, T, P, 1.12);
			const b = p.b(`foot${n}`);
			Q.identity();
			for (
				let o: THREE.Object3D | null = b.parent;
				o && o !== p.mesh;
				o = o.parent
			) {
				Q.premultiply(o.quaternion);
			}
			b.quaternion.copy(Q.invert()).multiply(root.quaternion);
		}
	}
}
