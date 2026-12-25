// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The train. The line was taken up, and it went on without. It has been a long
 * time since anybody drove it. It still stops for people.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { Aloft, beam, cord, done, net } from "./bulk";
import type { Lane } from "./giant";
import { hex, mix, V } from "./lay";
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

const AX = 1.98;
const BR = 0.64;
/** Where its legs come out of the engine, and out of each carriage. */
const LX = [-1.42, -0.86, -0.28, 0.32, 0.88];
const CARS = [1.42, 3.36, 5.24];
const CL = 1.66;
const CX = [0.34, 1.34];
const hipZ = 0.52;
const hipY = 1.72;
const KN = (x: number, i: number): P3 => [
	x + (i % 2 ? 0.08 : -0.06),
	1.66,
	1.18,
];
const FT = (x: number, i: number): P3 => [x + (i % 2 ? 0.16 : -0.14), 0, 1.02];
const NAMES: { n: string; up: string; x: number; i: number }[] = [
	...LX.map((x, i) => ({ n: `e${i}`, up: "boiler", x, i })),
	...CARS.flatMap((c, j) =>
		CX.map((x, i) => ({ n: `c${j}${i}`, up: `car${j}`, x: c + x, i: i + j })),
	),
];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "boiler", at: [0.95, 1.85, 0], up: "root" },
	{ name: "face", at: [-2.02, AX, 0], up: "boiler" },
	{ name: "lidU", at: [-2.14, AX + 0.02, 0], up: "face" },
	{ name: "lidD", at: [-2.14, AX - 0.02, 0], up: "face" },
	{ name: "jaw", at: [-1.78, 1.3, 0], up: "boiler" },
	{ name: "wheel0", at: [-0.92, 1.12, 0], up: "boiler" },
	{ name: "wheel1", at: [0.1, 1.12, 0], up: "boiler" },
	{ name: "funnel", at: [-1.42, 2.55, 0], up: "boiler" },
	{ name: "cap", at: [0.62, 2.62, 0.18], up: "boiler" },
	...CARS.map(
		(x, i): Joint => ({
			name: `car${i}`,
			at: [x, 1.55, 0],
			up: i ? `car${i - 1}` : "root",
		}),
	),
	{ name: "hook", at: [7.0, 1.7, 0], up: "car2" },
	...NAMES.flatMap(({ n, up, x, i }) =>
		(
			[
				["R", 1],
				["L", -1],
			] as const
		).flatMap(([m, k]): Joint[] => {
			const a = KN(x, i);
			const f = FT(x, i);
			return [
				{ name: `${n}${m}`, at: [x, hipY, hipZ * k], up },
				{ name: `${n}k${m}`, at: [a[0], a[1], a[2] * k], up: `${n}${m}` },
				{ name: `${n}f${m}`, at: [f[0], f[1], f[2] * k], up: `${n}k${m}` },
			];
		}),
	),
];
export const TRAIN: Nature = {
	noun: "train",
	state: { size: 2, heat: 1, noise: 1, heart: 0, body: 1, water: 0 },
	kg: 96000,
	plates: 420,
	folds: 860,
	grain: 56,
	hot: 1,
	chains: [
		{ name: "engine", joints: ["boiler"], stiff: 60, damp: 0.7 },
		{ name: "face", joints: ["face", "lidU", "lidD"], stiff: 220, damp: 0.6 },
		{ name: "jaw", joints: ["jaw"], stiff: 200, damp: 0.45 },
		{
			name: "train",
			joints: ["car0", "car1", "car2", "hook"],
			stiff: 34,
			damp: 0.55,
		},
		{ name: "funnel", joints: ["funnel"], stiff: 130, damp: 0.25 },
		{ name: "cap", joints: ["cap"], stiff: 16, damp: 0.1 },
	],
	soles: [
		{ bone: "root", at: [-1.3, 0, 0.9], half: [0.4, 0.24] },
		{ bone: "root", at: [-1.3, 0, -0.9], half: [0.4, 0.24] },
		{ bone: "root", at: [0.7, 0, 0.9], half: [0.4, 0.24] },
		{ bone: "root", at: [2.4, 0, -0.6], half: [0.4, 0.24] },
	],
	mouth: { bone: "face", at: [-2.2, 1.5, 0], dir: [-1, 0.1, 0] },
};
const IRON = 0x2b3034;
const DARK = 0x15181a;
const RED = 0x5e1c14;
const BRASS = 0x8a6a30;
const PANEL = 0x3a1d18;
const CREAM = 0x8f8468;
const RAIL = 0x5b4b40;
function model(): THREE.BufferGeometry {
	return shaped("train", () => {
		const s = new Sculpt(J);
		const rnd = rng(911);
		const ring = (x: number, r: number, n: number, y = AX) =>
			Array.from({ length: n }, (_, i) => {
				const a = (i / n) * Math.PI * 2;
				return V(x, y + Math.cos(a) * r, Math.sin(a) * r);
			});
		// ---- the boiler: a chest. Its plates went long ago, and what is behind
		// the ribs is still alight
		net(
			s,
			16,
			18,
			(u, v) => {
				const a = v * Math.PI * 2;
				const r =
					0.4 *
					(1 +
						0.1 * Math.sin(u * 19 + a * 3) +
						0.08 * Math.sin(a * 5 - u * 9)) *
					(1 - 0.25 * Math.max(0, u * 2 - 1.6));
				return V(
					mix(-1.95, 0.42, u),
					AX - 0.04 + Math.cos(a) * r,
					Math.sin(a) * r,
				);
			},
			{
				mat: M.ember,
				round: true,
				hue: 0xff7a20,
				hold: "boiler",
				open: (_u, v) => 0.75 + 0.25 * Math.cos(v * Math.PI * 2 + Math.PI),
			},
		);
		const RIB = [-1.62, -1.36, -1.1, -0.84, -0.58, -0.32, -0.06, 0.2];
		for (const [i, x] of RIB.entries()) {
			for (const k of [1, -1]) {
				const pts: THREE.Vector3[] = [];
				const r: number[] = [];
				for (let j = 0; j <= 11; j++) {
					const a = (j / 11) * 2.72;
					const w = BR * (1 + 0.05 * Math.sin(i * 1.7));
					pts.push(
						V(
							x + 0.1 * Math.sin(a) + 0.03 * Math.sin(a * 2 + i),
							AX + Math.cos(a) * w * 1.02,
							Math.sin(a) * w * k * 1.04,
						),
					);
					r.push(mix(0.068, 0.03, j / 11) * (1 + 0.12 * Math.sin(j * 2.1 + i)));
				}
				s.of(M.iron, IRON).tube("boiler", pts, r, 6);
			}
		}
		for (let i = 0; i < 12; i++) {
			const x = -1.82 + i * 0.205;
			s.of(M.iron, i % 2 ? IRON : 0x343a3e).block(
				"boiler",
				[x, AX + BR + 0.03, 0],
				[0.165, 0.15, 0.24],
				[0, 0, 0.05 * Math.sin(i * 2)],
				0.03,
				[0.8, 0.45],
			);
			if (i % 2 && i < 11) {
				s.blade(
					"boiler",
					V(x + 0.03, AX + BR + 0.08, 0),
					V(0.55, 1, 0),
					V(0, 0, 1),
					0.2,
					0.1,
					0.4,
				);
			}
		}
		s.of(M.iron, DARK);
		for (const k of [1, -1]) {
			beam(
				s,
				"boiler",
				V(-1.95, AX - 0.28, 0.64 * k),
				V(0.45, AX - 0.28, 0.64 * k),
				0.05,
				0.07,
			);
			s.of(M.brass, BRASS);
			const pipe = [
				V(-1.7, AX + 0.44, 0.52 * k),
				V(-0.9, AX + 0.47, 0.5 * k),
				V(0.1, AX + 0.4, 0.55 * k),
				V(0.4, AX + 0.1, 0.68 * k),
			];
			s.tube("boiler", pipe, [0.028, 0.028, 0.028, 0.028], 6);
			s.of(M.iron, DARK);
		}
		beam(s, "boiler", V(-2.0, 1.27, 0), V(1.25, 1.27, 0), 0.62, 0.13);
		s.of(M.iron, RED);
		beam(s, "boiler", V(-2.06, 1.29, -0.62), V(-2.06, 1.29, 0.62), 0.15, 0.24);
		s.of(M.iron, DARK);
		for (const k of [1, -1]) {
			s.bar(
				"boiler",
				[-2.12, 1.31, 0.42 * k],
				[-2.3, 1.31, 0.42 * k],
				0.055,
				0.045,
				7,
			).bar(
				"boiler",
				[-2.3, 1.31, 0.42 * k],
				[-2.35, 1.31, 0.42 * k],
				0.135,
				0.12,
				10,
			);
		}
		// a dome, a whistle, and a funnel that has been hit by a bridge
		s.of(M.brass, BRASS).lathe(
			"boiler",
			[-0.5, AX + BR + 0.02, 0],
			[
				[0.19, 0],
				[0.2, 0.04],
				[0.165, 0.09],
				[0.165, 0.22],
				[0.12, 0.33],
				[0.0, 0.37],
			],
			12,
			{ sharp: 0.6 },
		);
		s.bar(
			"boiler",
			[0.16, AX + BR, 0],
			[0.16, AX + BR + 0.22, 0],
			0.022,
			0.022,
			6,
		).bar(
			"boiler",
			[0.16, AX + BR + 0.22, 0],
			[0.16, AX + BR + 0.4, 0],
			0.05,
			0.045,
			7,
		);
		s.of(M.iron, IRON);
		net(
			s,
			9,
			14,
			(u, v) => {
				const a = v * Math.PI * 2;
				const y = u * 1.22;
				const r =
					u > 0.8
						? mix(0.22, 0.36, smooth(0.8, 0.93, u)) * (u > 0.97 ? 0.94 : 1)
						: mix(0.24, 0.185, u / 0.8) * (u < 0.1 ? 1.25 : 1);
				const jag = u > 0.99 ? 0.07 * Math.abs(Math.sin(v * 17)) : 0;
				return V(
					-1.42 + 0.1 * u * u + Math.cos(a) * r,
					2.56 + y - jag,
					Math.sin(a) * r,
				);
			},
			{
				mat: M.iron,
				round: true,
				hue: (u) => hex(u > 0.78 ? 0x3a3027 : IRON),
				hold: "funnel",
			},
		);
		s.of(M.pitch, 0x020202).bar(
			"funnel",
			[-1.33, 3.6, 0],
			[-1.33, 3.62, 0],
			0.3,
			0.3,
			12,
		);
		// ---- the face: a door with one lamp in it, and two iron lids
		s.of(M.iron, IRON)
			.bar("face", [-1.9, AX, 0], [-2.04, AX, 0], 0.7, 0.7, 22)
			.bar("face", [-2.04, AX, 0], [-2.1, AX, 0], 0.66, 0.6, 22);
		for (let i = 0; i < 14; i++) {
			const a = (i / 14) * 6.283;
			s.of(M.iron, 0x4a5054).bar(
				"face",
				[-2.04, AX + Math.cos(a) * 0.645, Math.sin(a) * 0.645],
				[-2.085, AX + Math.cos(a) * 0.645, Math.sin(a) * 0.645],
				0.032,
				0.025,
				6,
			);
		}
		s.of(M.pitch, 0x050505).bar(
			"face",
			[-2.09, AX, 0],
			[-2.115, AX, 0],
			0.5,
			0.5,
			20,
		);
		{
			const disc = (
				r0: number,
				r1: number,
				x0: number,
				x1: number,
				h: number,
				seed: number,
			) => {
				s.as(K.body, seed).of(M.lamp, h);
				const A = ring(x0, r0, 20);
				const B = ring(x1, r1, 20);
				for (let i = 0; i < 20; i++) {
					s.face(
						"face",
						[A[i], A[(i + 1) % 20], B[(i + 1) % 20], B[i]],
						1.7,
						V(-1, 0, 0),
					);
				}
			};
			disc(0.4, 0.28, -2.12, -2.18, 0xd98a34, 0.05);
			disc(0.28, 0.13, -2.18, -2.215, 0xffd27a, 0.08);
			disc(0.13, 0.002, -2.215, -2.22, 0xfffbe6, 0.1);
			s.as(K.body);
		}
		s.of(M.iron, DARK);
		for (const [y, z, a, b] of [
			[0.43, 0, -0.43, 0],
			[0, 0.43, 0, -0.43],
		] as const) {
			beam(s, "face", V(-2.245, AX + y, z), V(-2.245, AX + a, b), 0.03);
		}
		for (const [b, q] of [
			["lidU", 1],
			["lidD", -1],
		] as const) {
			net(
				s,
				5,
				14,
				(u, v) => {
					const a = (v * 2 - 1) * 1.45;
					const e =
						mix(
							b === "lidU"
								? -0.3 * (1 - Math.abs(a) / 1.45) + 0.1 * Math.abs(a)
								: 0,
							1.45,
							u,
						) * q;
					const r = 0.5;
					return V(
						-2.1 - 0.2 * Math.cos(e) * Math.cos(a),
						AX + r * Math.sin(e),
						r * Math.sin(a) * Math.cos(e * 0.8),
					);
				},
				{
					mat: M.iron,
					hue: (u) => hex(IRON).multiplyScalar(u < 0.12 ? 1.6 : 0.9),
					hold: b,
					grain: "v",
				},
			);
		}
		// what is left of the teeth it had for cattle, and two lengths of its own
		// rail that came up with it
		{
			const N = 11;
			for (let i = 0; i < N; i++) {
				const z = (i / (N - 1)) * 2 - 1;
				const a = V(-1.86, 1.16, z * 0.62);
				const e = V(-2.98 + 0.92 * Math.abs(z) ** 1.25, 0.4, z * 0.86);
				const m = a
					.clone()
					.lerp(e, 0.55)
					.add(V(0.1, -0.16, 0));
				s.of(M.iron, i % 3 ? 0x3b2a22 : IRON);
				s.tube(
					"jaw",
					[
						a,
						a
							.clone()
							.lerp(m, 0.5)
							.add(V(0.02, -0.03, 0)),
						m,
						m
							.clone()
							.lerp(e, 0.6)
							.add(V(0, -0.05, 0)),
						e,
					],
					[0.045, 0.05, 0.05, 0.04, 0.006],
					5,
				);
			}
			for (const [t, y] of [
				[0.4, 0.82],
				[0.8, 0.47],
			] as const) {
				const l = Array.from({ length: 9 }, (_, i) => {
					const z = (i / 8) * 2 - 1;
					return V(
						mix(-1.86, -2.86 + 0.92 * Math.abs(z) ** 1.25, t) + 0.06,
						y - (t < 0.5 ? 0 : 0.0),
						z * mix(0.62, 0.84, t),
					);
				});
				s.of(M.iron, IRON).tube(
					"jaw",
					l,
					l.map(() => 0.038),
					5,
				);
			}
			for (let i = 0; i < 9; i++) {
				const z = (i / 8) * 2 - 1;
				s.of(M.iron, 0x4a3a30).blade(
					"boiler",
					V(-2.12, 1.18, z * 0.54),
					V(-0.35, -1, 0),
					V(-1, 0, 0),
					0.24 + 0.14 * rnd() + (i === 1 || i === 7 ? 0.12 : 0),
					0.105,
					0.6,
				);
			}
		}
		for (const k of [1, -1]) {
			const l = [
				V(0.2, 0.86, 0.72 * k),
				V(-1.0, 0.72, 0.78 * k),
				V(-2.2, 0.5, 0.9 * k),
				V(-3.15, 0.62, 0.9 * k),
				V(-3.66, 1.02, 0.8 * k),
				V(-3.72, 1.5, 0.72 * k),
				V(-3.52, 1.86, 0.66 * k),
			];
			const c = new THREE.CatmullRomCurve3(l);
			const n = 17;
			for (let i = 0; i < n; i++) {
				const a = c.getPoint(i / n);
				const b = c.getPoint((i + 1) / n);
				const up = V(0.3, 1, 0);
				s.of(M.iron, RAIL);
				beam(s, "jaw", a, b, 0.105, 0.03, 0.105, 0.03, up);
				beam(
					s,
					"jaw",
					a.clone().add(V(0.0, 0.055, 0)),
					b.clone().add(V(0.0, 0.055, 0)),
					0.035,
					0.09,
					0.035,
					0.09,
					up,
				);
			}
			s.of(M.wood, 0x2b221a);
			for (const [t, d, w] of [
				[0.3, 0.3, 0.55],
				[0.46, -0.2, 0.62],
				[0.62, 0.5, 0.42],
			] as const) {
				const p = c.getPoint(t);
				beam(
					s,
					"jaw",
					p.clone().add(V(d * 0.2, -0.05, -w * 0.5 * k)),
					p.clone().add(V(-d * 0.2, -0.1, w * 0.75 * k)),
					0.15,
					0.09,
				);
			}
		}
		// ---- wheels it does not use any more. They still turn
		for (const [b, x] of [
			["wheel0", -0.92],
			["wheel1", 0.1],
		] as const) {
			for (const k of [1, -1]) {
				const z = 0.44 * k;
				s.of(M.iron, RED);
				const R = 0.46;
				const o = ring(x, R, 18, 0).map((q) => V(x + q.z, 1.12 + q.y, z));
				void o;
				s.bar(b, [x, 1.12, z - 0.045], [x, 1.12, z + 0.045], R, R, 20, 0.86);
				s.bar(b, [x, 1.12, z - 0.07], [x, 1.12, z + 0.07], 0.085, 0.085, 8);
				for (let i = 0; i < 9; i++) {
					const a = (i / 9) * 6.283;
					beam(
						s,
						b,
						V(x + Math.cos(a) * 0.06, 1.12 + Math.sin(a) * 0.06, z),
						V(x + Math.cos(a) * R * 0.9, 1.12 + Math.sin(a) * R * 0.9, z),
						0.05,
						0.035,
					);
				}
				s.of(M.steel, 0x6d7376).bar(
					b,
					[x + 0.2, 1.12, z],
					[x + 0.2, 1.12, z + 0.13 * k],
					0.045,
					0.045,
					7,
				);
			}
		}
		// ---- the cab. There is a cap on the brake
		s.of(M.iron, IRON);
		for (const k of [1, -1]) {
			s.block(
				"boiler",
				[0.86, 1.62, 0.66 * k],
				[0.86, 0.62, 0.05],
				[0, 0, 0],
				0.012,
			);
			for (const x of [0.46, 0.88, 1.27]) {
				beam(s, "boiler", V(x, 1.9, 0.66 * k), V(x, 2.66, 0.64 * k), 0.055);
			}
			beam(s, "boiler", V(0.45, 2.62, 0.65 * k), V(1.29, 2.62, 0.65 * k), 0.06);
			beam(
				s,
				"boiler",
				V(0.45, 2.2, 0.665 * k),
				V(1.29, 1.96, 0.665 * k),
				0.028,
			);
		}
		net(
			s,
			6,
			10,
			(u, v) => {
				const a = (v * 2 - 1) * 1.05;
				return V(
					mix(0.32, 1.44, u),
					2.66 + 0.23 * Math.cos(a * 1.35) - 0.03 * Math.sin(u * 9 + v * 4),
					(0.8 * Math.sin(a)) / Math.sin(1.05),
				);
			},
			{ mat: M.iron, hue: 0x2a2624, hold: "boiler", grain: "v" },
		);
		s.of(M.iron, DARK)
			.block("boiler", [0.4, 1.86, 0], [0.06, 1.15, 1.2], [0, 0, 0], 0.01)
			.block("boiler", [0.86, 1.34, 0], [0.9, 0.05, 1.28], [0, 0, 0], 0.01);
		s.of(M.ember, 0xff8830).bar(
			"boiler",
			[0.435, 1.72, 0],
			[0.445, 1.72, 0],
			0.19,
			0.19,
			12,
		);
		s.of(M.brass, BRASS);
		for (const [y, z] of [
			[2.12, 0.18],
			[2.18, -0.2],
			[2.36, 0.02],
		] as const) {
			s.bar("boiler", [0.43, y, z], [0.47, y, z], 0.075, 0.07, 9);
		}
		beam(s, "cap", V(0.62, 2.62, 0.18), V(0.62, 2.4, 0.2), 0.016);
		s.of(M.cloth, 0x1c2230).bar(
			"cap",
			[0.62, 2.3, 0.2],
			[0.62, 2.4, 0.2],
			0.13,
			0.145,
			10,
		);
		s.of(M.leather, 0x0c0c0e).block(
			"cap",
			[0.5, 2.3, 0.2],
			[0.14, 0.018, 0.16],
			[0, 0, 0.25],
			0.004,
		);
		// ---- the carriages. All the lights are on
		CARS.forEach((c, j) => {
			const b = `car${j}`;
			const x0 = c + 0.1;
			const x1 = c + CL;
			const bare = j === 2;
			const Y0 = 1.42;
			const Y1 = 2.34;
			const W = 0.6;
			s.of(M.iron, DARK);
			beam(s, b, V(c - 0.16, 1.36, 0), V(x1 + 0.06, 1.36, 0), 0.42, 0.12);
			s.bar(b, [c - 0.02, 1.36, 0.34], [c - 0.02, 1.36, -0.34], 0.09, 0.09, 7);
			const wood = hex(PANEL).multiplyScalar([1.15, 0.95, 0.8][j]);
			const N = 5;
			for (const k of [1, -1]) {
				if (!bare) {
					s.of(M.wood, 0)
						.hued(wood)
						.block(
							b,
							[(x0 + x1) / 2, Y0 + 0.17, W * k],
							[x1 - x0, 0.4, 0.055],
							[0, 0, 0],
							0.012,
						);
					s.of(M.wood, 0)
						.hued(hex(CREAM).multiplyScalar(0.62))
						.block(
							b,
							[(x0 + x1) / 2, Y0 + 0.4, W * k * 1.01],
							[x1 - x0, 0.035, 0.06],
							[0, 0, 0],
							0.004,
						)
						.block(
							b,
							[(x0 + x1) / 2, Y1 - 0.03, W * k * 1.005],
							[x1 - x0, 0.1, 0.06],
							[0, 0, 0],
							0.01,
						);
				}
				for (let i = 0; i <= N; i++) {
					const x = mix(x0, x1, i / N);
					s.of(M.wood, 0).hued(bare ? hex(0x2a211b) : wood);
					if (bare) {
						const l = Array.from({ length: 6 }, (_, q) =>
							V(
								x + 0.06 * Math.sin(q),
								mix(Y0 - 0.05, Y1 + 0.16, q / 5),
								k *
									(W + 0.1 * Math.sin((q / 5) * 2.6)) *
									(1 - 0.72 * (q / 5) ** 4),
							),
						);
						s.of(M.iron, IRON).tube(
							b,
							l,
							[0.05, 0.055, 0.055, 0.05, 0.042, 0.03],
							5,
						);
					} else {
						beam(s, b, V(x, Y0 + 0.36, W * k), V(x, Y1, W * k), 0.075, 0.06);
					}
					if (i < N && !bare) {
						const xm = mix(x0, x1, (i + 0.5) / N);
						const h = 0.115;
						const on = [
							0.04, 0.05, 0.9, 0.06, 0.05, 0.05, 0.04, 0.95, 0.06, 0.05,
						][i + (k > 0 ? 0 : 5)];
						s.as(K.body, on)
							.of(M.lamp, j ? 0xf0b050 : 0xffc468)
							.face(
								b,
								[
									V(xm - h, Y0 + 0.44, W * k * 0.97),
									V(xm + h, Y0 + 0.44, W * k * 0.97),
									V(xm + h, Y1 - 0.09, W * k * 0.97),
									V(xm - h, Y1 - 0.09, W * k * 0.97),
								],
								0.75,
								V(0, 0, k),
							);
						s.as(K.body);
						/* a blind, half down; a hanging strap; nobody */
						if ((i + j) % 2) {
							s.of(M.cloth, 0x5a4632).face(
								b,
								[
									V(xm - h, Y1 - 0.09 - 0.17 * rnd(), W * k * 0.985),
									V(xm + h, Y1 - 0.24, W * k * 0.985),
									V(xm + h, Y1 - 0.08, W * k * 0.985),
									V(xm - h, Y1 - 0.08, W * k * 0.985),
								],
								1,
								V(0, 0, k),
							);
						} else {
							s.of(M.pitch, 0x050403);
							beam(
								s,
								b,
								V(xm, Y1 - 0.08, W * k * 0.985),
								V(xm + 0.02, Y1 - 0.24, W * k * 0.985),
								0.014,
							);
							beam(
								s,
								b,
								V(xm - 0.03, Y1 - 0.26, W * k * 0.985),
								V(xm + 0.06, Y1 - 0.26, W * k * 0.985),
								0.03,
							);
						}
					}
				}
			}
			if (!bare) {
				net(
					s,
					8,
					12,
					(u, v) => {
						const a = (v * 2 - 1) * 1.2;
						const x = mix(x0 - 0.1, x1 + 0.1, u);
						return V(
							x,
							Y1 +
								0.24 * Math.cos(a * 1.2) -
								0.03 +
								0.025 * Math.sin(u * 13 + v * 7),
							(0.69 * Math.sin(a)) / Math.sin(1.2),
						);
					},
					{
						mat: M.iron,
						hue: (_u, v) =>
							hex(0x2a2d2e).multiplyScalar(
								0.8 + 0.4 * Math.abs(Math.sin(v * 19)),
							),
						hold: b,
						grain: "v",
					},
				);
				s.of(M.wood, 0).hued(wood.clone().multiplyScalar(0.7));
				for (const x of [x0, x1]) {
					s.block(
						b,
						[x, (Y0 + Y1) / 2, 0.4],
						[0.05, Y1 - Y0, 0.4],
						[0, 0, 0],
						0.01,
					)
						.block(
							b,
							[x, (Y0 + Y1) / 2, -0.4],
							[0.05, Y1 - Y0, 0.4],
							[0, 0, 0],
							0.01,
						)
						.block(b, [x, Y1 - 0.02, 0], [0.05, 0.3, 0.44], [0, 0, 0], 0.01);
				}
				for (let i = 0; i < 3; i++) {
					const x = mix(x0, x1, 0.2 + i * 0.3);
					s.of(M.iron, IRON)
						.bar(b, [x, Y1 + 0.19, 0], [x, Y1 + 0.32, 0], 0.045, 0.045, 6)
						.bar(b, [x, Y1 + 0.32, 0], [x, Y1 + 0.36, 0], 0.09, 0.03, 7);
				}
			} else {
				for (let i = 0; i < 7; i++) {
					const x = mix(x0, x1 + 0.35, i / 6);
					s.of(M.iron, IRON).block(
						b,
						[x, Y1 + 0.1 - 0.02 * i * i * 0.6, 0],
						[0.18, 0.13, 0.16],
						[0, 0, -0.06 * i],
						0.03,
						[0.7, 0.5],
					);
					s.blade(
						b,
						V(x, Y1 + 0.14 - 0.012 * i * i, 0),
						V(0.7, 1, 0),
						V(0, 0, 1),
						0.24,
						0.09,
						0.4,
					);
				}
				s.as(K.body, 0.04)
					.of(M.lamp, 0xc62a18)
					.bar(b, [x1 + 0.12, 1.78, 0], [x1 + 0.17, 1.78, 0], 0.1, 0.08, 10);
				s.as(K.body)
					.of(M.iron, IRON)
					.bar(b, [x1 - 0.02, 1.78, 0], [x1 + 0.12, 1.78, 0], 0.13, 0.13, 10);
			}
			if (j < 2) {
				s.of(M.iron, DARK);
				for (const [y, z] of [
					[1.36, 0],
					[2.0, 0.2],
					[2.0, -0.2],
				] as const) {
					cord(
						s,
						[V(x1, y, z), V(x1 + 0.13, y - 0.1, z), V(c + 1.94 + 0.1, y, z)],
						0.03,
						(t) => [
							[b, 1 - t + 0.0001],
							[`car${j + 1}`, t + 0.0001],
						],
						5,
					);
				}
			}
		});
		{
			const l = [
				V(6.92, 1.62, 0),
				V(7.25, 1.52, 0),
				V(7.55, 1.62, 0),
				V(7.72, 1.95, 0),
				V(7.55, 2.28, 0),
				V(7.28, 2.28, 0),
			];
			s.of(M.iron, IRON).tube(
				(t) => [[s.bone(t < 0.2 ? "car2" : "hook"), 1]],
				l,
				[0.075, 0.08, 0.085, 0.08, 0.055, 0.008],
				7,
			);
		}
		// ---- the legs. They were its ribs, and there were always too many
		for (const { n, x, i } of NAMES) {
			for (const [m, k] of [
				["R", 1],
				["L", -1],
			] as const) {
				const H = V(x, hipY, hipZ * k);
				const A = V(...KN(x, i));
				const F = V(...FT(x, i));
				A.z *= k;
				F.z *= k;
				const eng = n[0] === "e";
				const r = eng ? 0.098 : 0.074;
				s.of(M.iron, eng ? IRON : 0x383230);
				const up = H.clone()
					.lerp(A, 0.5)
					.add(V(0, 0.2, 0));
				s.tube(
					`${n}${m}`,
					[
						H,
						H.clone().lerp(up, 0.6),
						up,
						A.clone().add(V(0, 0.05, -0.05 * k)),
						A.clone().add(V(0, -0.02, 0.03 * k)),
					],
					[r, r * 1.1, r, r * 1.15, r * 0.9],
					6,
				);
				s.of(M.steel, 0x565c60).bar(
					`${n}k${m}`,
					[A.x - r * 1.1, A.y, A.z],
					[A.x + r * 1.1, A.y, A.z],
					r * 1.15,
					r * 1.15,
					8,
				);
				s.of(M.iron, eng ? IRON : 0x383230);
				const o = A.clone()
					.lerp(F, 0.42)
					.add(V(0, 0, 0.2 * k));
				s.tube(
					`${n}k${m}`,
					[
						A,
						A.clone()
							.lerp(o, 0.55)
							.add(V(0, 0, 0.05 * k)),
						o,
						o
							.clone()
							.lerp(F, 0.6)
							.add(V(0, 0, 0.03 * k)),
						F.clone().add(V(0, -0.02, 0)),
					],
					[r * 0.95, r * 1.05, r * 0.88, r * 0.55, 0.008],
					6,
				);
				if (eng) {
					s.of(M.iron, 0x4a3a30).blade(
						`${n}k${m}`,
						o.clone().add(V(0, 0.1, 0)),
						V(0, -0.4, 1 * k),
						V(1, 0, 0),
						0.17,
						0.09,
						0.5,
					);
				}
			}
		}
		return done(s, 20000);
	});
}
const T = V();
const P = V();
const M4 = new THREE.Matrix4();
export class Train extends Aloft {
	private spin = 0;
	private tap = false;
	private rear = 0;
	private low = 0;
	private go = 0;
	constructor() {
		super(J, model(), TRAIN, [0.36, 0.55, 0.88, 1.4, 2.55, 3.6], 3.8, {
			width: 11,
			height: 3.8,
			depth: 2.6,
		});
		this.ready();
	}
	protected get press() {
		return 0.3;
	}
	protected way(how: string, s: State): Lane | null {
		return s.body >= 0 &&
			(how === "ladder" || how === "climb" || how === "slip")
			? {
					z: 0.98,
					up: [
						[-5.4, 0],
						[-3.0, 1.5],
						[-1.7, 2.42],
						[0.9, 2.75],
						[5.0, 2.62],
						[8.4, 0],
					],
					done: 5,
				}
			: null;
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
		const tiny = c(w.tiny);
		const deep = c(w.asleep / 2) * (1 - loud);
		const cry =
			this.act_ === "notice" || this.act_ === "become" || this.act_ === "strain"
				? smooth(0, 0.4, this.at) * (1 - smooth(1.0, 1.8, this.at))
				: 0;
		const wake = 1 - deep;
		const flat =
			this.passing === 1 || (this.passing === 2 && this.passed < 1.5) ? 1 : 0;
		this.go += (flat - this.go) * (dt ? 1 - Math.exp(-dt * 4) : 1);
		const run = this.go;
		this.skin.uLamp.value = mix(1, 0.0, deep) * (1 - 0.25 * wet);
		const breath = Math.sin(t * 1.6);
		const lunge = hungry * (0.5 + 0.5 * Math.sin(t * 1.9)) ** 2;
		const rear =
			(Math.max(
				loud * (0.92 + 0.08 * Math.sin(t * 3)),
				0.55 * burn,
				0.35 * ice,
				0.3 * huge * (1 - kind),
			) +
				0.1 * cry) *
			(1 - run * 0.9) *
			(1 - deep);
		this.rear = rear;
		const low =
			0.02 * breath * wake -
			1.02 * deep -
			0.42 * kind -
			0.3 * hungry * (1 - lunge) -
			0.25 * wet -
			0.35 * this.crouch -
			0.12 * c(w.iron) +
			0.2 * huge;
		this.low = low;
		p.r("root", 0, 0.42 * (1 - run), 0);
		p.m("boiler", -0.35 * lunge, low + 0.12 * rear, 0);
		this.turn(
			"boiler",
			0.02 * Math.sin(t * 1.1) * wake,
			this.look.x * 0.1 * wake * (1 - run) +
				0.05 * Math.sin(t * 0.7) * wake * (1 - run),
			-0.62 * rear +
				0.1 * kind +
				0.14 * lunge +
				0.05 * hungry +
				0.02 * breath * wake +
				0.035 * deep,
		);
		this.turn(
			"face",
			0,
			this.look.x * 0.35 * wake + 0.9 * hungry * 0.0,
			0.1 * rear,
		);
		const blink = Math.sin(t * 0.61) > 0.985 ? 1 : 0;
		const shut = c(deep * 1.1 + blink);
		const mad = c(0.95 + 0.3 * loud + 0.3 * hungry - 0.9 * kind);
		this.turn(
			"lidU",
			0,
			0,
			-mix(0.95 - 0.38 * mad + 0.35 * huge + 0.3 * cry, 0.0, shut),
		);
		this.turn("lidD", 0, 0, mix(0.98 - 0.24 * mad + 0.2 * huge, 0.0, shut));
		this.turn(
			"jaw",
			0,
			0,
			clamp(
				0.03 * breath * wake +
					0.42 * loud +
					0.62 * hungry * (0.35 + 0.65 * lunge) +
					0.25 * burn +
					0.2 * ice +
					0.18 * cry +
					0.18 * huge -
					0.1 * kind,
				-0.1,
				0.6,
			) -
				0.16 * deep,
		);
		this.turn(
			"funnel",
			0.02 * Math.sin(t * 3.1) * wake,
			0,
			0.02 * Math.sin(t * 4.3) * wake + 0.06 * loud * Math.sin(t * 15),
		);
		this.turn(
			"cap",
			0.18 * Math.sin(t * 1.7),
			0,
			0.62 * rear + 0.14 * Math.sin(t * 1.3),
		);
		this.spin += dt * (0.7 + 7 * loud + 2 * hungry) * wake * (1 - ice);
		p.r("wheel0", 0, 0, this.spin).r("wheel1", 0, 0, this.spin);
		// the carriages follow it round, and the last of them does what a tail does
		const cur = (1 - run) * (0.3 + 0.25 * deep);
		for (let i = 0; i < 3; i++) {
			this.turn(
				`car${i}`,
				0.03 * Math.sin(t * 0.9 + i) * wake,
				cur * [0.55, 1.0, 1.15][i] +
					0.04 * Math.sin(t * 0.8 - i * 0.9) * wake * (1 - run),
				[0, -0.03, 0.0][i] +
					0.015 * Math.sin(t * 1.3 - i) * wake +
					(i === 2
						? 0.55 *
								Math.max(loud, 0.5 * hungry, 0.4 * burn, 0.4 * huge) *
								(1 - run) +
							0.05 * breath * wake
						: i === 1
							? 0.1 * loud * (1 - run)
							: 0),
			);
		}
		p.m("car0", 0.1 * rear, low * (1 - 0.35 * rear) + 0.0, 0);
		this.turn(
			"hook",
			0,
			0.1 * Math.sin(t * 0.8),
			0.25 * Math.sin(t * 0.6) * wake + 0.35 * loud,
		);
		if (tiny) {
			p.b("face").scale.setScalar(1 + 0.18 * tiny);
		}
		if (this.wear) {
			this.wear.breath +=
				(0.95 * loud * (0.55 + 0.45 * Math.sin(t * 2.1)) +
					0.5 * lunge +
					0.4 * cry +
					0.25 * wake * Math.max(0, breath) ** 3 -
					this.wear.breath) *
				(1 - Math.exp(-dt * 6));
			this.wear.aim(-1.1 - 0.7 * loud, 0.15 + 0.3 * loud, 0.35, 1.1);
			const st = Math.sin(t * 2.0) > 0.6 && loud > 0.6;
			if (st && !this.tap) {
				this.tap = true;
				this.play(0.75);
			}
			if (!st) {
				this.tap = false;
			}
			if (
				loud > 0.5 &&
				this.since.noise !== undefined &&
				this.since.noise > 0.7 &&
				this.since.noise - dt / slow <= 0.7
			) {
				this.play(1);
				this.stamp(0.9, 0.8, 0.9);
			}
		}
	}
	/**
	 * Every foot stands where it was put. Now and then it thinks better of one,
	 * and a ripple goes down that side.
	 */
	protected after() {
		const p = this.p;
		const t = this.t;
		const w = this.wear?.w;
		const deep = w ? clamp(w.asleep / 2) : 0;
		const kind = w ? clamp(w.kind) : 0;
		const loud = w ? clamp(w.loud) : 0;
		const root = p.b("root");
		root.updateMatrix();
		let base = "";
		NAMES.forEach(({ n, up, x, i }, q) => {
			if (up !== base) {
				base = up;
				M4.identity();
				if (up !== "boiler") {
					for (
						let o: THREE.Object3D | null = p.b(up);
						o && o !== p.mesh;
						o = o.parent
					) {
						o.updateMatrix();
						M4.premultiply(o.matrix);
					}
				}
			}
			const home = p.at(up);
			for (const [m, k] of [
				["R", 1],
				["L", -1],
			] as const) {
				const f = FT(x, i);
				const beat =
					Math.max(
						0,
						Math.sin(t * (1.5 + 2.2 * loud) - q * 0.75 + (k > 0 ? 0 : 1.9)),
					) ** 8;
				const step = beat * 0.34 * (1 - deep) * (1 - 0.7 * kind);
				const spread = 0.62 * deep + 0.34 * kind;
				if (up === "boiler") {
					const hang = this.rear * (1 - this.go) * smooth(0.6, -0.5, x);
					T.set(
						f[0] - 0.1 * hang,
						step + 0.0,
						(f[2] + spread) * k,
					).applyMatrix4(root.matrix);
					if (hang > 0.02) {
						P.set(
							f[0] - 0.55 + 0.22 * Math.sin(t * 3 + i * 1.3 + k),
							1.15 + 1.25 * hang + 0.18 * Math.sin(t * 4 + i + k),
							(1.0 + 0.45 * hang) * k,
						).applyMatrix4(root.matrix);
						T.lerp(P, smooth(0.05, 0.45, hang));
					}
				} else {
					T.set(f[0] - home.x, 0, (f[2] + spread) * k).applyMatrix4(M4);
					const lift = up === "car2" ? Math.max(0, p.b("car2").rotation.z) : 0;
					T.y =
						Math.max(0, T.y - 1.55 - this.low + 0) * (lift > 0.12 ? 1 : 0) +
						step +
						(lift > 0.12 ? 0 : 0);
				}
				P.set(
					i % 2 ? 0.25 : -0.2,
					(0.9 + 0.4 * deep) * (1 - 0.85 * this.go),
					1.0 * k,
				).applyQuaternion(root.quaternion);
				p.reach(`${n}${m}`, `${n}k${m}`, `${n}f${m}`, T, P, 1.18);
			}
		});
	}
}
