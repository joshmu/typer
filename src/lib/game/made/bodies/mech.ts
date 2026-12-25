// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The mech. It won, or everybody it was fighting has died of something else;
 * either way nobody came to switch it off. It has one arm, one eye, a boiler
 * from before anyone's grandmother, a tree where the other arm was, and orders.
 * The siren still works.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { Giant, type Lane } from "./giant";
import { cloth, hex, mix, moss, pine, V } from "./lay";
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

const SH: P3 = [-0.02, 2.62, 1.02];
const EL: P3 = [0.18, 1.72, 1.24];
const WR: P3 = [-0.22, 0.98, 1.22];
const HP = 1.62;
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "hips", at: [0.1, HP, 0], up: "root" },
	{ name: "hull", at: [0.06, 1.92, 0], up: "hips" },
	{ name: "head", at: [-0.62, 2.82, 0], up: "hull" },
	{ name: "door", at: [-0.8, 2.42, 0.34], up: "hull" },
	{ name: "stack", at: [0.62, 3.1, 0], up: "hull" },
	{ name: "horn", at: [0.1, 3.2, -0.4], up: "hull" },
	{ name: "mast", at: [-0.42, 3.1, -0.24], up: "head" },
	{ name: "armR", at: SH, up: "hull" },
	{ name: "foreR", at: EL, up: "armR" },
	{ name: "fistR", at: WR, up: "foreR" },
	{ name: "ram", at: [WR[0], 0.72, WR[2]], up: "fistR" },
	{ name: "stump", at: [0, 2.6, -1.0], up: "hull" },
	{ name: "tree", at: [0.02, 2.82, -1.1], up: "stump" },
	...[0, 1, 2].flatMap((i): Joint[] => [
		{ name: `wire${i}`, at: [-0.12 + i * 0.14, 2.3, -1.2], up: "stump" },
		{ name: `wirf${i}`, at: [-0.12 + i * 0.14, 1.8, -1.22], up: `wire${i}` },
	]),
	...(["R", "L"] as const).flatMap((n): Joint[] => {
		const k = n === "R" ? 1 : -1;
		return [
			{ name: `thigh${n}`, at: [0.1, HP, 0.5 * k], up: "hips" },
			{ name: `shin${n}`, at: [-0.42, 1.0, 0.58 * k], up: `thigh${n}` },
			{ name: `foot${n}`, at: [0.16, 0.3, 0.6 * k], up: `shin${n}` },
		];
	}),
];
export const MECH: Nature = {
	noun: "mech",
	state: { size: 1, heat: 0, noise: 0, heart: 0, body: 1, water: 0 },
	kg: 21000,
	plates: 320,
	folds: 800,
	chains: [
		{ name: "arm", joints: ["armR", "foreR", "fistR"], stiff: 46, damp: 0.62 },
		{ name: "ram", joints: ["ram"], stiff: 900, damp: 0.5 },
		{ name: "head", joints: ["head"], stiff: 120, damp: 0.85 },
		{ name: "mast", joints: ["mast"], stiff: 260, damp: 0.1 },
		{ name: "furnace door", joints: ["door"], stiff: 60, damp: 0.16 },
		{ name: "tree", joints: ["tree"], stiff: 130, damp: 0.16 },
		...[0, 1, 2].map((i) => ({
			name: `cable ${i}`,
			joints: [`wire${i}`, `wirf${i}`],
			stiff: 26,
			damp: 0.18,
		})),
	],
	soles: [
		{ bone: "footR", at: [0.02, 0, 0.6], half: [0.44, 0.28] },
		{ bone: "footL", at: [0.02, 0, -0.6], half: [0.44, 0.28] },
		{ bone: "ram", at: [WR[0], 0.02, WR[2]], half: [0.3, 0.3] },
	],
	mouth: { bone: "horn", at: [-0.55, 3.42, -0.4], dir: [-1, 0.2, 0] },
	hot: 0,
};
const GREEN = 0x626d58;
const IRON = 0x4a5055;
const STEEL = 0x7b8388;
const BRASS = 0x7b6532;
const YELL = 0x8f7432;
function model(): THREE.BufferGeometry {
	return shaped("mech", () => {
		const s = new Sculpt(J);
		const rnd = rng(211);
		const bolts = (
			b: string,
			a: P3,
			z: P3,
			n: number,
			r = 0.02,
			out: P3 = [0, 0, 1],
		) => {
			/*
			 * each comes off by itself: a row of them that falls as a row is not
			 * bolts
			 */
			for (let i = 0; i < n; i++) {
				s.part("bolt", b, 7800, () => {
					s.of(M.mossy, STEEL);
					const t = n > 1 ? i / (n - 1) : 0;
					const c = [0, 1, 2].map((q) => mix(a[q], z[q], t)) as never as P3;
					s.bar(
						b,
						c,
						[
							c[0] + out[0] * r * 1.1,
							c[1] + out[1] * r * 1.1,
							c[2] + out[2] * r * 1.1,
						],
						r,
						r * 0.85,
						6,
					);
				});
			}
		};
		// ---- the hull: a boiler laid on its side between two slabs of ship's
		// plate, with everything that was ever bolted on to it
		s.of(M.mossy, GREEN);
		s.block(
			"hull",
			[0.06, 2.48, 0],
			[1.42, 1.06, 1.36],
			[0, 0, 0.05],
			0.12,
			[0.8, 0.86],
		)
			.block(
				"hull",
				[-0.42, 2.26, 0],
				[0.7, 0.74, 1.1],
				[0, 0, 0.2],
				0.1,
				[0.9, 0.9],
			)
			.block(
				"hull",
				[-0.02, 1.9, 0],
				[0.86, 0.34, 0.86],
				[0, 0, 0],
				0.06,
				[1.25, 1.2],
			);
		s.of(M.mossy, IRON)
			.bar("hull", [0.5, 2.62, -0.56], [0.5, 2.62, 0.56], 0.6, 0.6, 22)
			.bar("hull", [0.5, 2.62, 0.56], [0.5, 2.62, 0.66], 0.52, 0.4, 22)
			.bar("hull", [0.5, 2.62, -0.56], [0.5, 2.62, -0.66], 0.52, 0.4, 22);
		for (const z of [-0.44, -0.15, 0.15, 0.44]) {
			s.of(M.mossy, STEEL).bar(
				"hull",
				[0.5, 2.62, z - 0.03],
				[0.5, 2.62, z + 0.03],
				0.625,
				0.625,
				22,
				0.94,
			);
		}
		for (let i = 0; i < 14; i++) {
			const a = (i / 14) * 6.283;
			bolts(
				"hull",
				[0.5 + Math.cos(a) * 0.45, 2.62 + Math.sin(a) * 0.45, 0.61],
				[0.5 + Math.cos(a) * 0.45, 2.62 + Math.sin(a) * 0.45, 0.61],
				1,
				0.026,
			);
		}
		// collar plates over the shoulders: the widest thing about it
		s.both((k) => {
			s.of(M.mossy, GREEN)
				.block(
					"hull",
					[0.02, 3.0, 0.78 * k],
					[0.98, 0.16, 0.84],
					[-0.26 * k, 0, 0.03],
					0.04,
					[0.92, 0.95],
				)
				.block(
					"hull",
					[-0.5, 2.78, 0.7 * k],
					[0.1, 0.52, 0.62],
					[0, 0.25 * k, 0.14],
					0.03,
				);
			s.of(M.mossy, YELL).block(
				"hull",
				[-0.485, 2.93, 0.7 * k],
				[0.1, 0.06, 0.6],
				[0, 0.25 * k, 0.14],
				0.01,
			);
			bolts(
				"hull",
				[-0.36, 3.1, 0.6 * k],
				[0.42, 3.13, 0.6 * k],
				7,
				0.024,
				[0, 1, 0],
			);
			bolts(
				"hull",
				[-0.36, 3.0, 1.08 * k],
				[0.42, 3.03, 1.08 * k],
				7,
				0.024,
				[0, 1, 0],
			);
			bolts(
				"hull",
				[-0.552, 2.6, 0.48 * k],
				[-0.6, 2.6, 0.9 * k],
				4,
				0.022,
				[-1, 0, 0],
			);
		});
		// a side hatch with a wheel on it, a ladder up to it, a number that meant
		// something, and three holes that did not go through
		s.of(M.mossy, IRON)
			.block("hull", [-0.2, 2.4, 0.675], [0.42, 0.54, 0.04], [0, 0, 0.05], 0.02)
			.block("hull", [-0.2, 2.4, 0.7], [0.34, 0.46, 0.03], [0, 0, 0.05], 0.03);
		s.of(M.mossy, STEEL)
			.bar("hull", [-0.2, 2.42, 0.715], [-0.2, 2.42, 0.76], 0.02, 0.02, 6)
			.bar(
				"hull",
				[-0.2, 2.42, 0.745],
				[-0.2, 2.42, 0.765],
				0.105,
				0.105,
				14,
				0.8,
			);
		for (let i = 0; i < 3; i++) {
			s.block(
				"hull",
				[-0.2, 2.42, 0.755],
				[0.19, 0.018, 0.014],
				[0, 0, i * 1.05],
				0.003,
			);
		}
		for (const x of [-0.31, -0.09]) {
			s.bar("hull", [x, 1.78, 0.6], [x, 2.14, 0.66], 0.01, 0.01, 5);
		}
		for (let i = 0; i < 5; i++) {
			s.bar(
				"hull",
				[-0.31, 1.8 + i * 0.08, 0.605 + i * 0.013],
				[-0.09, 1.8 + i * 0.08, 0.605 + i * 0.013],
				0.008,
				0.008,
				5,
			);
		}
		{
			s.of(M.concrete, 0x9a968a);
			const seg = [
				[1, 1, 1, 0, 1, 1, 1],
				[0, 0, 1, 0, 0, 1, 0],
			];
			seg.forEach((g, q) => {
				const x = 0.3 + q * 0.17;
				const y = 2.98;
				const put = (
					i: number,
					dx: number,
					dy: number,
					w: number,
					h: number,
				) => {
					if (g[i]) {
						s.block(
							"hull",
							[x + dx, 2.62 + dy, 0.668],
							[w, h, 0.008],
							[0, 0, 0.05],
							0.001,
						);
					}
				};
				void y;
				put(0, 0, 0.12, 0.1, 0.024);
				put(1, -0.05, 0.06, 0.024, 0.12);
				put(2, 0.05, 0.06, 0.024, 0.12);
				put(3, 0, 0, 0.1, 0.024);
				put(4, -0.05, -0.06, 0.024, 0.12);
				put(5, 0.05, -0.06, 0.024, 0.12);
				put(6, 0, -0.12, 0.1, 0.024);
			});
			s.of(M.pitch, 0x060606);
			for (const [x, y, r] of [
				[0.16, 2.14, 0.045],
				[0.34, 2.06, 0.034],
				[-0.44, 2.1, 0.038],
			] as const) {
				s.bar("hull", [x, y, 0.6], [x, y, 0.668], r, r, 7);
				s.of(M.mossy, STEEL);
				for (let i = 0; i < 6; i++) {
					const a = i * 1.05;
					s.blade(
						"hull",
						V(x + Math.cos(a) * r, y + Math.sin(a) * r, 0.66),
						V(Math.cos(a), Math.sin(a), 0.5),
						V(0, 0, 1),
						r * 0.9,
						r * 0.7,
						0.3,
					);
				}
				s.of(M.pitch, 0x060606);
			}
		}
		// ---- the furnace, in its chest, behind a door that no longer shuts
		s.of(M.mossy, IRON).bar(
			"hull",
			[-0.74, 2.3, 0],
			[-0.86, 2.27, 0],
			0.36,
			0.33,
			14,
			0.8,
		);
		s.of(M.pitch, 0x050505).bar(
			"hull",
			[-0.7, 2.3, 0],
			[-0.745, 2.295, 0],
			0.3,
			0.3,
			14,
		);
		s.of(M.ember, 0xffffff).bar(
			"hull",
			[-0.735, 2.3, 0],
			[-0.76, 2.295, 0],
			0.27,
			0.27,
			14,
		);
		s.as(K.body, 0.55).of(M.lamp, 0xff7a24);
		for (let i = 0; i < 5; i++) {
			s.block(
				"hull",
				[-0.775, 2.12 + 0.03 * Math.abs(i - 2), -0.16 + i * 0.08],
				[0.05, 0.09, 0.055],
				[0.3 * i, i, 0.4],
				0.015,
			);
		}
		s.as(K.body).of(M.mossy, 0x2a2e31);
		for (let i = 0; i < 6; i++) {
			s.block(
				"hull",
				[-0.855, 2.27, -0.2 + i * 0.08],
				[0.028, 0.5 - 0.1 * Math.abs(i - 2.5), 0.022],
				[0, 0, 0.24],
				0.006,
			);
		}
		s.of(M.mossy, IRON).bar(
			"door",
			[-0.88, 2.26, 0.02],
			[-0.92, 2.25, 0.02],
			0.35,
			0.33,
			14,
		);
		s.of(M.mossy, STEEL)
			.block(
				"door",
				[-0.935, 2.25, 0.02],
				[0.03, 0.06, 0.6],
				[0, 0, 0.24],
				0.01,
			)
			.block(
				"door",
				[-0.935, 2.25, 0.02],
				[0.03, 0.55, 0.05],
				[0, 0, 0.24],
				0.01,
			)
			.bar("door", [-0.8, 2.1, 0.36], [-0.8, 2.46, 0.36], 0.03, 0.03, 8);
		// ---- the head: a turret with one slot to look out of
		s.of(M.mossy, IRON).bar(
			"hull",
			[-0.56, 2.86, 0],
			[-0.6, 2.98, 0],
			0.3,
			0.26,
			14,
		);
		s.of(M.mossy, GREEN)
			.block(
				"head",
				[-0.62, 3.12, 0],
				[0.58, 0.32, 0.5],
				[0, 0, 0.02],
				0.07,
				[0.72, 0.78],
			)
			.block("head", [-0.92, 3.04, 0], [0.1, 0.2, 0.44], [0, 0, 0.18], 0.03)
			.block("head", [-0.8, 3.225, 0], [0.34, 0.045, 0.5], [0, 0, 0.14], 0.015)
			.block("head", [-0.6, 3.3, 0.02], [0.24, 0.05, 0.24], [0, 0, 0], 0.02);
		s.of(M.pitch, 0x040404).block(
			"head",
			[-0.905, 3.155, 0],
			[0.08, 0.07, 0.4],
			[0, 0, 0.05],
			0.004,
		);
		s.as(K.body, 0.4)
			.of(M.lamp, 0xffc870)
			.bar(
				"head",
				[-0.93, 3.155, 0.075],
				[-0.965, 3.155, 0.075],
				0.058,
				0.052,
				12,
			);
		s.as(K.body, 0.42)
			.of(M.lamp, 0x9c4a1a)
			.block("head", [-0.944, 3.155, 0], [0.004, 0.018, 0.36], [0, 0, 0], 0);
		s.as(K.body);
		s.both((k) => {
			s.of(M.mossy, STEEL).bar(
				"head",
				[-0.62, 3.1, 0.24 * k],
				[-0.62, 3.1, 0.31 * k],
				0.1,
				0.09,
				10,
			);
			s.of(M.mossy, IRON).block(
				"head",
				[-0.95, 3.02, 0.13 * k],
				[0.05, 0.03, 0.16],
				[0, 0, 0.18],
				0.006,
			);
		});
		bolts("head", [-0.4, 3.03, 0.262], [-0.84, 3.03, 0.262], 5, 0.016);
		s.of(M.mossy, STEEL)
			.bar("mast", [-0.46, 3.18, -0.16], [-0.4, 4.02, -0.16], 0.014, 0.008, 6)
			.bar("mast", [-0.54, 3.74, -0.16], [-0.32, 3.72, -0.16], 0.007, 0.007, 5)
			.bar("mast", [-0.4, 4.02, -0.16], [-0.24, 4.2, -0.12], 0.008, 0.005, 5);
		// ---- two funnels, one of them shot away, and a siren like the bell of a
		// trumpet
		s.of(M.mossy, IRON)
			.bar("stack", [0.6, 3.0, 0.26], [0.7, 3.86, 0.26], 0.125, 0.115, 14)
			.bar(
				"stack",
				[0.695, 3.8, 0.26],
				[0.712, 3.94, 0.26],
				0.15,
				0.15,
				14,
				0.82,
			)
			.bar(
				"stack",
				[0.6, 3.0, -0.18],
				[0.655, 3.44, -0.18],
				0.125,
				0.118,
				14,
				0.8,
			);
		for (let i = 0; i < 7; i++) {
			const a = i * 0.9;
			s.blade(
				"stack",
				V(0.655 + Math.cos(a) * 0.112, 3.42, -0.18 + Math.sin(a) * 0.112),
				V(Math.cos(a) * 0.7, 0.7 + rnd(), Math.sin(a) * 0.7),
				V(Math.cos(a), 0, Math.sin(a)),
				0.1 + 0.1 * rnd(),
				0.09,
				0.15,
			);
		}
		s.of(M.mossy, STEEL);
		for (const y of [3.24, 3.56]) {
			s.bar(
				"stack",
				[0.6 + (y - 3) * 0.116 - 0.003, y, 0.26],
				[0.6 + (y - 3) * 0.116 + 0.003, y + 0.035, 0.26],
				0.14,
				0.14,
				14,
				0.9,
			);
		}
		{
			const tube: THREE.Vector3[] = [
				V(0.3, 3.1, -0.4),
				V(0.28, 3.34, -0.4),
				V(0.12, 3.46, -0.4),
				V(-0.1, 3.46, -0.4),
				V(-0.3, 3.45, -0.4),
				V(-0.44, 3.45, -0.4),
				V(-0.52, 3.45, -0.4),
			];
			s.of(M.brass, BRASS).tube(
				"horn",
				tube,
				[0.04, 0.044, 0.052, 0.075, 0.12, 0.2, 0.275],
				16,
			);
			s.of(M.pitch, 0x080604).bar(
				"horn",
				[-0.36, 3.45, -0.4],
				[-0.37, 3.45, -0.4],
				0.145,
				0.145,
				14,
			);
			s.of(M.brass, 0x94794a).bar(
				"horn",
				[-0.505, 3.45, -0.4],
				[-0.535, 3.45, -0.4],
				0.29,
				0.29,
				16,
				0.93,
			);
			s.of(M.mossy, IRON).block(
				"hull",
				[0.1, 3.22, -0.4],
				[0.06, 0.34, 0.1],
				[0, 0, 0],
				0.01,
			);
		}
		// ---- pipes, valves, a gauge that says it is fine
		const pipe = (b: string, pts: P3[], r: number, hue = IRON) => {
			s.of(M.mossy, hue).tube(
				b,
				new THREE.CatmullRomCurve3(
					pts.map((p) => V(...p)),
					false,
					"catmullrom",
					0.2,
				).getPoints(pts.length * 5),
				Array.from({ length: pts.length * 5 + 1 }, () => r),
				8,
			);
		};
		pipe(
			"hull",
			[
				[0.96, 2.32, 0.5],
				[1.1, 2.62, 0.52],
				[1.0, 2.98, 0.48],
				[0.72, 3.1, 0.36],
			],
			0.05,
		);
		pipe(
			"hull",
			[
				[1.0, 2.4, -0.2],
				[1.2, 2.1, -0.18],
				[1.02, 1.84, -0.1],
				[0.48, 1.8, 0],
			],
			0.065,
		);
		pipe(
			"hull",
			[
				[0.1, 3.08, 0.3],
				[0.06, 3.22, 0.34],
				[-0.2, 3.22, 0.34],
				[-0.36, 3.02, 0.26],
			],
			0.028,
			BRASS,
		);
		pipe(
			"hull",
			[
				[0.4, 1.98, 0.62],
				[0.1, 1.92, 0.7],
				[-0.3, 1.98, 0.66],
				[-0.58, 2.1, 0.42],
			],
			0.03,
			BRASS,
		);
		s.of(M.brass, BRASS).bar(
			"hull",
			[-0.58, 2.58, 0.42],
			[-0.65, 2.565, 0.44],
			0.07,
			0.07,
			14,
		);
		s.as(K.body, 0.3)
			.of(M.lamp, 0xd8c48a)
			.bar(
				"hull",
				[-0.65, 2.565, 0.44],
				[-0.655, 2.564, 0.44],
				0.056,
				0.056,
				14,
			);
		s.as(K.body)
			.of(M.iron, 0x100c08)
			.block(
				"hull",
				[-0.66, 2.575, 0.44],
				[0.004, 0.05, 0.008],
				[0.7, 0, 0],
				0,
			);
		// ---- the arm: a pile driver with a shoulder. It hangs, and what it hangs
		// from is not tired
		const seg = (
			b: string,
			a: P3,
			z: P3,
			w: number,
			d: number,
			hue: number,
			t0 = 0,
			t1 = 1,
		) => {
			const p = V(...a).lerp(V(...z), t0);
			const q = V(...a).lerp(V(...z), t1);
			const c = p.clone().lerp(q, 0.5);
			const l = p.distanceTo(q);
			const dir = q.clone().sub(p).normalize();
			const e = new THREE.Euler().setFromRotationMatrix(
				new THREE.Matrix4().makeBasis(
					V(dir.y, -dir.x, 0).normalize().multiplyScalar(-1),
					dir.clone().multiplyScalar(-1),
					V().crossVectors(
						V(dir.y, -dir.x, 0).normalize().multiplyScalar(-1),
						dir.clone().multiplyScalar(-1),
					),
				),
			);
			s.of(M.mossy, hue).block(
				b,
				[c.x, c.y, c.z],
				[w, l, d],
				[e.x, e.y, e.z],
				0.035,
			);
			return dir;
		};
		s.of(M.mossy, IRON)
			.bar("armR", [SH[0], SH[1], 0.74], [SH[0], SH[1], 1.34], 0.33, 0.33, 18)
			.bar("armR", [SH[0], SH[1], 1.34], [SH[0], SH[1], 1.42], 0.22, 0.18, 12);
		s.of(M.mossy, STEEL).bar(
			"armR",
			[SH[0], SH[1], 1.1],
			[SH[0], SH[1], 1.16],
			0.355,
			0.355,
			18,
			0.9,
		);
		for (let i = 0; i < 8; i++) {
			const a = i * 0.785;
			bolts(
				"armR",
				[SH[0] + Math.cos(a) * 0.26, SH[1] + Math.sin(a) * 0.26, 1.345],
				[SH[0] + Math.cos(a) * 0.26, SH[1] + Math.sin(a) * 0.26, 1.345],
				1,
				0.028,
			);
		}
		seg("armR", SH, EL, 0.38, 0.36, GREEN, 0.2, 0.94);
		{
			const p = V(SH[0] + 0.26, SH[1] - 0.12, 1.12);
			const q = V(EL[0] + 0.26, EL[1] + 0.1, 1.22);
			s.of(M.mossy, STEEL)
				.bar(
					"armR",
					p.toArray() as never as P3,
					p.clone().lerp(q, 0.6).toArray() as never as P3,
					0.075,
					0.075,
					10,
				)
				.bar(
					"armR",
					p.toArray() as never as P3,
					q.toArray() as never as P3,
					0.04,
					0.04,
					8,
				);
		}
		s.of(M.mossy, IRON)
			.bar("foreR", [EL[0], EL[1], 1.0], [EL[0], EL[1], 1.48], 0.21, 0.21, 14)
			.bar("foreR", [EL[0], EL[1], 1.48], [EL[0], EL[1], 1.53], 0.12, 0.09, 8);
		seg("foreR", EL, WR, 0.42, 0.44, GREEN, 0.08, 0.92);
		seg("foreR", EL, WR, 0.46, 0.48, IRON, 0.62, 0.78);
		seg("foreR", EL, WR, 0.445, 0.46, YELL, 0.44, 0.52);
		pipe(
			"foreR",
			[
				[EL[0] + 0.22, EL[1] - 0.05, 1.4],
				[0.26, 1.42, 1.5],
				[0.08, 1.18, 1.5],
				[-0.1, 1.02, 1.44],
			],
			0.03,
		);
		s.of(M.mossy, IRON)
			.bar("fistR", [WR[0], 1.06, WR[2]], [WR[0], 0.66, WR[2]], 0.34, 0.36, 12)
			.bar("fistR", [WR[0], 0.92, WR[2]], [WR[0], 0.85, WR[2]], 0.39, 0.39, 12);
		s.of(M.mossy, STEEL);
		for (let i = 0; i < 6; i++) {
			const a = i * 1.047;
			s.bar(
				"fistR",
				[WR[0] + Math.cos(a) * 0.37, 1.02, WR[2] + Math.sin(a) * 0.37],
				[WR[0] + Math.cos(a) * 0.37, 0.66, WR[2] + Math.sin(a) * 0.37],
				0.03,
				0.03,
				6,
			);
		}
		s.of(M.steel, 0x7b8388).bar(
			"ram",
			[WR[0], 0.76, WR[2]],
			[WR[0], 0.24, WR[2]],
			0.24,
			0.24,
			14,
		);
		s.of(M.mossy, 0x4a4f53).bar(
			"ram",
			[WR[0], 0.26, WR[2]],
			[WR[0], 0.02, WR[2]],
			0.4,
			0.46,
			8,
		);
		for (let i = 0; i < 8; i++) {
			const a = (i + 0.5) * 0.785;
			s.of(M.steel, 0x9aa2a6).block(
				"ram",
				[WR[0] + Math.cos(a) * 0.33, 0.035, WR[2] + Math.sin(a) * 0.33],
				[0.13, 0.07, 0.15],
				[0, -a, 0],
				0.02,
			);
		}
		// ---- the other one came off at the shoulder. What was inside still hangs
		// out, and something has taken root
		s.of(M.mossy, IRON).bar(
			"stump",
			[0, 2.62, -0.72],
			[0, 2.62, -1.14],
			0.33,
			0.33,
			18,
			0.8,
		);
		for (let i = 0; i < 9; i++) {
			const a = i * 0.7;
			s.blade(
				"stump",
				V(Math.cos(a) * 0.3, 2.62 + Math.sin(a) * 0.3, -1.12),
				V(Math.cos(a) * 0.5, Math.sin(a) * 0.5, -0.6 - rnd()),
				V(Math.cos(a), Math.sin(a), 0),
				0.12 + 0.18 * rnd(),
				0.16,
				0.12,
			);
		}
		s.of(M.pitch, 0x080808).bar(
			"stump",
			[0, 2.62, -0.8],
			[0, 2.62, -1.02],
			0.25,
			0.25,
			12,
		);
		for (const [x, y] of [
			[0.1, 2.7],
			[-0.12, 2.66],
		] as const) {
			s.of(M.mossy, STEEL).bar(
				"stump",
				[x, y, -1.0],
				[x + 0.02, y - 0.08, -1.42],
				0.035,
				0.03,
				6,
			);
		}
		for (let i = 0; i < 3; i++) {
			const x = -0.12 + i * 0.14;
			const c = [
				[0x14171a, 1],
				[0x5a2a1c, 0.7],
				[0x14171a, 0.8],
			][i];
			s.of(M.leather, c[0]);
			s.tube(
				(t) =>
					(t < 0.5
						? [
								[s.bone("stump"), 1 - t * 2],
								[s.bone(`wire${i}`), t * 2 + 0.001],
							]
						: [
								[s.bone(`wire${i}`), 2 - t * 2],
								[s.bone(`wirf${i}`), t * 2 - 1 + 0.001],
							]) as [number, number][],
				[
					V(x, 2.52, -1.02),
					V(x, 2.5, -1.22),
					V(x, 2.3, -1.24),
					V(x, 2.05, -1.22),
					V(x + 0.01, 1.8, -1.22),
					V(x + 0.02, 1.8 - 0.4 * c[1], -1.21),
				],
				[0.032, 0.032, 0.03, 0.03, 0.028, 0.026],
				7,
			);
			s.of(M.brass, 0xa07a3c);
			for (let q = 0; q < 4; q++) {
				s.blade(
					`wirf${i}`,
					V(x + 0.02, 1.82 - 0.4 * c[1], -1.21),
					V(Math.cos(q * 1.6) * 0.5, -1, Math.sin(q * 1.6) * 0.5),
					V(1, 0, 0),
					0.09,
					0.012,
					0.6,
				);
			}
		}
		s.of(M.earth, 0xffffff).egg(
			"tree",
			[0.02, 2.9, -0.98],
			[0.34, 0.14, 0.3],
			[0, 0, 0],
			0.05,
		);
		s.skin(0.06);
		s.of(M.wood, 0x2b221a);
		const twig = (
			a: THREE.Vector3,
			d: THREE.Vector3,
			l: number,
			r: number,
			deep: number,
		) => {
			const m = a
				.clone()
				.addScaledVector(d, l * 0.5)
				.add(V((rnd() - 0.5) * 0.1 * l, 0, (rnd() - 0.5) * 0.1 * l));
			const e = a
				.clone()
				.addScaledVector(d, l)
				.add(V(0, 0.05 * l, 0));
			s.of(M.wood, 0x2b221a).tube("tree", [a, m, e], [r, r * 0.85, r * 0.6], 6);
			if (deep) {
				const n = deep > 2 ? 3 : 2 + Math.round(rnd());
				for (let i = 0; i < n; i++) {
					twig(
						e,
						d
							.clone()
							.add(
								V((rnd() - 0.5) * 1.7, 0.15 + 0.3 * rnd(), (rnd() - 0.5) * 1.7),
							)
							.normalize(),
						l * (0.62 + 0.2 * rnd()),
						r * 0.6,
						deep - 1,
					);
				}
			} else {
				for (let i = 0; i < 9; i++) {
					const c = e
						.clone()
						.add(
							V((rnd() - 0.5) * 0.3, (rnd() - 0.4) * 0.22, (rnd() - 0.5) * 0.3),
						);
					s.as(K.hair, rnd())
						.of(M.leaf, 0)
						.hued(hex(0x4a5a2a).multiplyScalar(0.55 + 0.9 * rnd()))
						.blade(
							"tree",
							c,
							V((rnd() - 0.5) * 2, 0.4 + rnd() * 0.5, (rnd() - 0.5) * 2),
							V(0, 1, 0),
							0.12 + 0.08 * rnd(),
							0.085,
							0.2,
						);
					s.as(K.body);
				}
			}
		};
		twig(V(0.02, 2.92, -1.0), V(0.16, 1, -0.16).normalize(), 0.52, 0.062, 3);
		for (const [x, z] of [
			[0.18, -0.9],
			[-0.14, -0.86],
			[0.02, -1.14],
		] as const) {
			s.of(M.wood, 0x2b221a).tube(
				"tree",
				[
					V(0.02, 2.98, -1.0),
					V(x * 0.8, 2.97, z),
					V(x * 1.5, 2.78, z - 0.02),
					V(x * 1.7, 2.52, z - 0.1),
				],
				[0.05, 0.036, 0.024, 0.008],
				6,
			);
		}
		// ---- hips, and legs that bend the wrong way
		s.of(M.mossy, IRON)
			.bar("hips", [0.1, HP, -0.66], [0.1, HP, 0.66], 0.2, 0.2, 14)
			.block("hips", [0.08, HP + 0.1, 0], [0.62, 0.24, 0.62], [0, 0, 0], 0.05)
			.bar("hips", [0.06, HP + 0.18, 0], [0.06, HP + 0.32, 0], 0.36, 0.34, 18);
		s.both((k, n) => {
			const H: P3 = [0.1, HP, 0.5 * k];
			const Kn: P3 = [-0.42, 1.0, 0.58 * k];
			const F: P3 = [0.16, 0.3, 0.6 * k];
			s.of(M.mossy, IRON).bar(
				`thigh${n}`,
				[H[0], H[1], 0.38 * k],
				[H[0], H[1], 0.76 * k],
				0.27,
				0.27,
				16,
			);
			seg(`thigh${n}`, H, Kn, 0.36, 0.32, GREEN, 0.12, 0.98);
			seg(`thigh${n}`, H, Kn, 0.4, 0.355, YELL, 0.5, 0.58);
			s.of(M.mossy, STEEL)
				.bar(
					`shin${n}`,
					[Kn[0], Kn[1], (0.58 - 0.25) * k],
					[Kn[0], Kn[1], (0.58 + 0.25) * k],
					0.185,
					0.185,
					14,
				)
				.bar(
					`shin${n}`,
					[Kn[0], Kn[1], (0.58 + 0.25) * k],
					[Kn[0], Kn[1], (0.58 + 0.3) * k],
					0.1,
					0.08,
					8,
				);
			s.of(M.mossy, GREEN).block(
				`shin${n}`,
				[Kn[0] - 0.15, Kn[1] - 0.02, 0.58 * k],
				[0.14, 0.42, 0.38],
				[0, 0, 0.35],
				0.04,
				[0.8, 0.8],
			);
			seg(`shin${n}`, Kn, F, 0.28, 0.28, IRON, 0.06, 0.95);
			{
				const p = V(-0.2, 1.1, 0.76 * k);
				const q = V(0.24, 0.52, 0.76 * k);
				s.of(M.mossy, STEEL)
					.bar(
						`shin${n}`,
						p.toArray() as never as P3,
						p.clone().lerp(q, 0.55).toArray() as never as P3,
						0.062,
						0.062,
						9,
					)
					.bar(
						`shin${n}`,
						p.toArray() as never as P3,
						q.toArray() as never as P3,
						0.032,
						0.032,
						7,
					);
			}
			s.of(M.mossy, STEEL).bar(
				`foot${n}`,
				[F[0], F[1], (0.6 - 0.22) * k],
				[F[0], F[1], (0.6 + 0.22) * k],
				0.15,
				0.15,
				12,
			);
			s.of(M.mossy, GREEN).block(
				`foot${n}`,
				[0.06, 0.17, 0.6 * k],
				[0.62, 0.2, 0.42],
				[0, 0, 0.05],
				0.05,
				[0.72, 0.8],
			);
			s.of(M.mossy, IRON).block(
				`foot${n}`,
				[0.02, 0.055, 0.6 * k],
				[0.88, 0.11, 0.56],
				[0, 0, 0],
				0.03,
			);
			for (const z of [-0.17, 0, 0.17]) {
				s.of(M.mossy, STEEL).block(
					`foot${n}`,
					[-0.46, 0.06, (0.6 + z) * k],
					[0.22, 0.12, 0.13],
					[0, 0, 0.1],
					0.03,
					[0.85, 0.9],
				);
			}
			s.block(
				`foot${n}`,
				[0.5, 0.06, 0.6 * k],
				[0.2, 0.12, 0.24],
				[0, 0, -0.1],
				0.03,
			);
			bolts(
				`foot${n}`,
				[-0.26, 0.1, 0.885 * k],
				[0.32, 0.1, 0.885 * k],
				5,
				0.02,
				[0, 0, k],
			);
		});
		// what is left of a flag, tied round the mast by somebody small
		s.of(M.cloth, 0x3b2a26);
		cloth(
			s,
			[0, 1, 2, 3].map((i) => ({
				hold: [["mast", 1]] as [string, number][],
				pts: Array.from({ length: 6 }, (_, j) =>
					V(
						-0.405 + j * 0.065,
						3.98 -
							i * 0.075 -
							j * 0.02 +
							(i === 3 ? 0.04 * Math.sin(j * 2.3) : 0),
						-0.16 + 0.02 * Math.sin(j * 1.4 + i),
					),
				),
			})),
		);
		// ---- moss, and what the moss has let in
		pine(s, "hull", V(0.3, 3.08, 0.86), 0.34, rnd, 0x2c3a1c);
		pine(s, "hull", V(0.95, 3.02, -0.05), 0.24, rnd, 0x2c3a1c);
		moss(
			s,
			(p, n) =>
				p.y > 0.35 && n.y > 0.75
					? 0.75
					: p.y > 1.2 && n.y < -0.6 && Math.abs(p.z) < 1.4
						? 0.35
						: 0,
			0.13,
			rnd,
			0x44562a,
		);
		/* threads of it off every edge it has */
		s.as(K.hair, 0);
		for (let i = 0; i < 150; i++) {
			const e = i % 5;
			const [x, y, z] =
				e === 0
					? [mix(-0.45, 0.5, rnd()), 2.86, 1.2]
					: e === 1
						? [mix(-0.45, 0.5, rnd()), 2.86, -1.2]
						: e === 2
							? [mix(-0.4, 0.3, rnd()), 1.78, mix(-0.4, 0.42, rnd())]
							: e === 3
								? [mix(-0.72, 0.62, rnd()), 2.02, 0.62]
								: [-0.94, 3.21, mix(-0.24, 0.24, rnd())];
			const b = e === 4 ? "head" : "hull";
			const l = (e === 4 ? 0.1 : 0.16) + (e === 4 ? 0.1 : 0.34) * rnd() ** 2;
			s.as(K.hair, rnd())
				.of(M.leaf, 0)
				.hued(hex(0x3c4c24).multiplyScalar(0.45 + 0.9 * rnd()))
				.blade(
					b,
					V(x, y, z),
					V((rnd() - 0.5) * 0.1, -1, (rnd() - 0.5) * 0.1),
					V(0, 0, 1),
					l,
					0.022,
					0.4,
				);
		}
		s.as(K.body);
		return s.build(14500);
	});
}
const T = V();
const P = V();
const Q = new THREE.Quaternion();
export class Mech extends Giant {
	private step = { R: V(-0.1, 0.3, 0.6), L: V(0.34, 0.3, -0.6) };
	private drive = 0;
	private last = 0;
	private hot = 0;
	private kneel = 0;
	private hail = 0;
	constructor() {
		super(J, model(), MECH, [0.32, 0.5, 0.82, 1.62, 4.0, 4.8], 3.5, {
			width: 3,
			height: 3.6,
			depth: 2.8,
		});
		this.ready();
	}
	protected way(how: string, s: State): Lane | null {
		return how === "climb" && s.noise > 0 && s.heat <= 0
			? { z: 1.72, done: 0.9 }
			: null;
	}
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		const t = this.t;
		const c = (v: number) => clamp(v);
		const sleep = c(w.asleep);
		const ice = c(w.ice);
		const wet = c(w.wet);
		const burn = c(w.burn);
		const kind = c(w.kind) * (1 - sleep);
		const loud = c(w.loud) * (1 - sleep);
		const hungry = c(w.hungry) * (1 - sleep);
		const huge = c(w.huge * 2);
		const iron = c(w.iron);
		const tiny = c(w.tiny);
		const cry =
			this.act_ === "notice" || this.act_ === "become" || this.act_ === "strain"
				? smooth(0, 0.15, this.at) *
					(1 - smooth(0.8, 1.5, this.at)) *
					(1 - sleep)
				: 0;
		const live = 1 - sleep;
		const tick = Math.sin(t * 23) * 0.004 * (1 - QUIET0) * live;
		const flick = Math.sin(t * 1.3) > 0.985 ? 0.2 : 1;
		this.skin.uLamp.value =
			live *
			(0.46 * flick + 0.45 * Math.max(loud, hungry, burn, cry) + 0.12 * huge) *
			(1 - 0.35 * wet);
		const stoke = Math.max(burn, 0.9 * hungry, 0.55 * loud, 0.3 * cry);
		this.hot += (stoke - this.hot) * (dt ? 1 - Math.exp(-dt * 4) : 1);
		if (this.hot > 0.02) {
			this.skin.uHot.value = Math.max(this.skin.uHot.value, this.hot);
		}
		// ---- the hips. Everything it does starts there, with a clank
		this.kneel = Math.max(kind, sleep);
		const low =
			0.88 * sleep +
			0.74 * kind +
			0.34 * hungry +
			0.1 * iron +
			0.1 * wet +
			0.34 * this.crouch -
			0.05 * huge;
		const sway = Math.sin(t * 0.8) * live;
		p.r("root", 0, 0.34 - 0.1 * huge - 0.1 * hungry, 0);
		p.m(
			"hips",
			-0.24 * hungry + 0.1 * kind,
			-low + 0.012 * sway + tick,
			0.02 * sway,
		).r("hips", 0.012 * sway, 0, 0.05 * hungry);
		const recoil = this.drive;
		p.r(
			"hull",
			0.02 * sway + 0.05 * sleep,
			0.06 * sway - 0.26 * hungry * Math.sin(t * 1.1) * 0.5 - 0.2 * recoil,
			0.02 +
				0.4 * sleep +
				0.42 * kind +
				0.34 * hungry -
				0.13 * loud +
				0.16 * recoil +
				0.1 * wet -
				0.1 * burn -
				0.06 * ice -
				0.05 * huge,
		);
		if (tiny) {
			p.b("head").scale.setScalar(1 + 0.45 * tiny);
		}
		if (huge) {
			p.b("head").scale.setScalar(1 - 0.12 * huge);
		}
		const y = this.look.x * live;
		const u = -this.look.y * live;
		this.turn(
			"head",
			0,
			y * 0.9 +
				0.35 *
					Math.sign(Math.sin(t * 0.55)) *
					live *
					(1 - Math.max(loud, hungry, kind, huge)) *
					0.6,
			0.36 * sleep +
				0.1 * kind -
				0.1 * loud -
				0.12 * hungry +
				0.2 * wet +
				u * 0.6 +
				0.16 * huge,
		);
		this.turn(
			"door",
			0,
			0.42 +
				0.25 * Math.sin(t * 0.9) * 0.3 +
				1.5 * Math.max(hungry, 0.8 * burn, 0.5 * loud) -
				0.25 * kind,
			0,
		);
		this.turn(
			"mast",
			0.03 * Math.sin(t * 2) + 0.05 * loud * Math.sin(t * 19),
			0,
			0.05 * Math.sin(t * 1.4) + 0.25 * recoil,
		);
		this.turn(
			"tree",
			0.03 * Math.sin(t * 0.9) + 0.12 * recoil,
			0,
			0.04 * Math.sin(t * 1.2) - 0.1 * loud + 0.12 * recoil,
		);
		for (let i = 0; i < 3; i++) {
			this.turn(
				`wire${i}`,
				0.05 * Math.sin(t * 1.1 + i),
				0,
				-0.2 * kind -
					0.35 * sleep -
					0.1 * hungry +
					0.07 * Math.sin(t * 0.9 + i * 2) +
					0.4 * recoil,
			);
			this.turn(
				`wirf${i}`,
				0.06 * Math.sin(t * 1.3 + i),
				0,
				0.1 * Math.sin(t * 0.8 + i),
			);
		}
		p.b("horn").scale.setScalar(
			1 + loud * (0.1 + 0.03 * Math.sin(t * 40) * (1 - QUIET0)) + 0.06 * huge,
		);
		p.b("stack").scale.set(1, 1 + 0.05 * loud * Math.sin(t * 9), 1);
		// ---- the arm. Loud, it is lifted over its head and let go: that is what
		// it is for
		/* it holds it up while somebody runs under it, and lets go behind him */
		const on =
			this.passing === 1
				? Math.min(0.55, this.passed * 0.75)
				: this.passing === 2 && this.passed < 1.0
					? 0.55 + this.passed * 0.45
					: -1;
		const beat = loud > 0.5 ? (on >= 0 ? on : (this.t * 0.55) % 1) : 0;
		const up =
			loud > 0.5 ? smooth(0.05, 0.5, beat) * (1 - smooth(0.6, 0.68, beat)) : 0;
		if (dt > 0 && loud > 0.6 && beat >= 0.665 && this.last < 0.665) {
			this.drive = 1;
			this.play(1);
			this.stamp(1, -1.1, 1.0);
			this.knock("mast", 0, 0, 6);
			this.knock("tree", 3, 0, 2);
		}
		this.last = beat;
		this.drive = Math.max(0, this.drive - dt * 2.2);
		const grab = hungry * (0.5 + 0.5 * Math.sin(t * 1.3));
		this.hail = kind;
		const arm =
			-1.4 *
				(1 - Math.max(up, sleep, hungry, kind, burn, iron, wet * 0.6)) *
				(1 - 0.6 * loud) -
			0.06 * sway -
			2.6 * up -
			0.45 * grab -
			1.15 * hungry -
			0.45 * ice -
			1.5 * burn * (1 - loud) +
			0.1 * huge +
			0.3 * sleep -
			1.3 * kind -
			0.75 * iron -
			1.0 * c(w.paper) -
			0.55 * loud * (1 - up);
		const fore =
			-0.18 -
			0.75 * up -
			0.1 * grab +
			0.05 * hungry -
			0.3 * ice -
			0.5 * burn +
			0.1 * sleep +
			0.62 * kind +
			0.05 * huge +
			0.25 * loud * (1 - up);
		this.turn("armR", -0.06 - 0.12 * up - 0.1 * hungry, 0, arm);
		this.turn("foreR", 0, 0, fore);
		this.turn(
			"fistR",
			0,
			0,
			-(arm + fore) * (0.72 * (1 - up)) * (1 - 1.1 * hungry) + 0.1 * kind,
		);
		const shot =
			loud > 0.5
				? smooth(0.62, 0.67, beat) * (1 - smooth(0.72, 0.95, beat))
				: 0;
		this.turn("ram", 0, 0, 0);
		p.m("ram", 0, 0.1 - 0.42 * shot + 0.16 * kind, 0);
		if (this.wear) {
			this.wear.breath +=
				(1.0 * loud * (0.35 + 0.65 * smooth(0.05, 0.3, beat)) +
					0.5 * cry +
					0.1 * live * Math.max(0, Math.sin(t * 0.8)) -
					this.wear.breath) *
				(1 - Math.exp(-dt * 7));
			this.wear.aim(-1.7, 0.35, 0, 1.2);
		}
	}
	/**
	 * The feet are where they were put. Down on one knee it folds the leg behind;
	 * the fist is a foot when it needs one.
	 */
	protected after() {
		const p = this.p;
		const root = p.b("root");
		root.updateMatrix();
		const kn = this.kneel;
		const w = this.wear ? this.wear.w : null;
		const wide = w
			? 0.16 +
				0.3 * clamp(w.hungry) +
				0.14 * clamp(w.loud) +
				0.24 * clamp(w.huge) +
				0.28 * clamp(w.iron)
			: 0;
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			const s = this.step[n];
			T.set(
				s.x - (n === "R" ? wide * 0.9 + 0.2 * kn : -wide - 0.36 * kn),
				s.y,
				s.z + wide * 0.5 * k,
			);
			T.applyMatrix4(root.matrix);
			p.reach(
				`thigh${n}`,
				`shin${n}`,
				`foot${n}`,
				T,
				P.set(-1, 0.05, 0.12 * k).applyQuaternion(root.quaternion),
				1.12,
			);
			const f = p.b(`foot${n}`);
			Q.identity();
			for (
				let o: THREE.Object3D | null = f.parent;
				o && o !== root;
				o = o.parent
			) {
				Q.premultiply(o.quaternion);
			}
			f.quaternion.copy(Q.invert());
		}
		const low = this.lowest(["ram", "shinR", "shinL", "hull"]);
		if (low < 0) {
			const up = -low;
			const ram = this.lowest(["ram"]);
			if (ram <= low + 1e-4) {
				p.b("armR").rotateZ(-Math.min(1.2, up * 0.75));
				const l2 = this.lowest(["ram"]);
				if (l2 < 0) {
					p.b("ram").position.y += Math.min(0.5, -l2);
				}
			} else {
				p.b("hips").position.y += up;
			}
		}
	}
}
const QUIET0 = 0;
