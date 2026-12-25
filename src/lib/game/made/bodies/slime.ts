// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The slime. It ate somebody, some time ago, all of him at once, and kept what
 * it could not digest. It has been working out how he went together. It has the
 * helmet the right way up now.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { Giant, type Lane } from "./giant";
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

const HE: P3 = [-0.1, 1.92, 0];
const LA: P3 = [-0.06, 0.98, 0.1];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "base", at: [0, 0.22, 0], up: "root" },
	{ name: "mid", at: [0, 0.85, 0], up: "base" },
	{ name: "top", at: [-0.03, 1.42, 0], up: "mid" },
	{ name: "helm", at: HE, up: "top" },
	{ name: "visor", at: [-0.08, 1.98, 0], up: "helm" },
	{ name: "lamp", at: LA, up: "mid" },
	{ name: "watch", at: [0.16, 1.16, -0.16], up: "mid" },
	{ name: "pack", at: [0.3, 1.28, 0.02], up: "top" },
	{ name: "bootR", at: [-0.1, 0.1, 0.24], up: "root" },
	{ name: "bootL", at: [0.14, 0.1, -0.24], up: "root" },
	{ name: "sword", at: [-0.42, 1.18, 0.62], up: "root" },
	{ name: "trail0", at: [0.52, 0.18, 0], up: "root" },
	{ name: "trail1", at: [1.05, 0.12, 0.05], up: "trail0" },
	{ name: "trail2", at: [1.55, 0.08, 0.14], up: "trail1" },
	...(["R", "L"] as const).flatMap((n): Joint[] => {
		const k = n === "R" ? 1 : -1;
		return [
			{ name: `arm${n}`, at: [-0.02, 1.48, 0.3 * k], up: "top" },
			{ name: `fore${n}`, at: [-0.02, 1.16, 0.62 * k], up: `arm${n}` },
			{ name: `hand${n}`, at: [-0.28, 0.98, 0.86 * k], up: `fore${n}` },
		];
	}),
];
export const SLIME: Nature = {
	noun: "slime",
	state: { size: -2, heat: 0, noise: -1, heart: 0, body: 0, water: 1 },
	kg: 640,
	plates: 110,
	folds: 330,
	chains: [
		{ name: "body", joints: ["mid", "top"], stiff: 60, damp: 0.3 },
		{ name: "helmet", joints: ["helm", "visor"], stiff: 90, damp: 0.3 },
		{
			name: "arm right",
			joints: ["armR", "foreR", "handR"],
			stiff: 46,
			damp: 0.34,
		},
		{
			name: "arm left",
			joints: ["armL", "foreL", "handL"],
			stiff: 40,
			damp: 0.34,
		},
		{
			name: "trail",
			joints: ["trail0", "trail1", "trail2"],
			stiff: 24,
			damp: 0.7,
		},
	],
	soles: [{ bone: "root", at: [0, 0, 0], half: [0.62, 0.52] }],
	mouth: { bone: "helm", at: [-0.36, 1.84, 0], dir: [-1, 0.2, 0] },
};
const GEL = 0x17392f;
const STEEL = 0x8c9499;
const DARKS = 0x40464b;
const LEATHER = 0x4a3222;
const BRASS = 0x9a7b3a;
function model(): THREE.BufferGeometry {
	return shaped("slime", () => {
		const s = new Sculpt(J);
		const rnd = rng(409);
		// ---- his things, first. The helmet: dented where it happened
		s.of(M.steel, STEEL).lathe(
			"helm",
			[HE[0], HE[1] - 0.16, 0],
			[
				[0.215, 0.0],
				[0.225, 0.02],
				[0.215, 0.1],
				[0.22, 0.2],
				[0.205, 0.31],
				[0.15, 0.41],
				[0.07, 0.465],
				[0.0, 0.475],
			],
			22,
			{
				wob: 0.012,
				hue: (p, c) => {
					const d = Math.hypot(p.x + 0.02, p.y - 2.1, p.z - 0.16);
					c.multiplyScalar(0.55 + 0.45 * smooth(0.03, 0.13, d));
				},
			},
		);
		s.of(M.steel, 0x5d656a)
			.block(
				"helm",
				[HE[0] + 0.01, HE[1] + 0.31, 0],
				[0.4, 0.05, 0.025],
				[0, 0, 0],
				0.01,
			)
			.bar(
				"helm",
				[HE[0], HE[1] - 0.165, 0],
				[HE[0], HE[1] - 0.135, 0],
				0.245,
				0.24,
				22,
				0.88,
			);
		s.of(M.pitch, 0x030303).block(
			"helm",
			[HE[0] - 0.06, HE[1] + 0.02, 0],
			[0.24, 0.24, 0.32],
			[0, 0, 0],
			0.03,
		);
		s.of(M.steel, STEEL);
		for (const e of [-1, 0, 1]) {
			s.block(
				"visor",
				[-0.315 - (e ? 0 : 0.025), 1.915, e * 0.115],
				[0.03, 0.22, 0.135],
				[0, e * 0.72, 0.1],
				0.012,
			);
		}
		s.of(M.pitch, 0x030303);
		for (const k of [1, -1]) {
			s.block(
				"visor",
				[-0.335, 1.972, 0.078 * k],
				[0.016, 0.02, 0.115],
				[0.1 * k, -0.42 * k, 0.1],
				0.003,
			);
		}
		for (let i = 0; i < 5; i++) {
			s.block(
				"visor",
				[-0.352, 1.875 - (i % 2) * 0.03, -0.05 + i * 0.025],
				[0.012, 0.014, 0.01],
				[0, 0, 0],
				0,
			);
		}
		s.of(M.brass, BRASS);
		for (const k of [1, -1]) {
			s.bar(
				"visor",
				[-0.1, 1.98, 0.215 * k],
				[-0.1, 1.98, 0.245 * k],
				0.034,
				0.03,
				8,
			);
		}
		s.of(M.cloth, 0x6a2f2a);
		for (let i = 0; i < 12; i++) {
			s.as(K.hair, rnd()).blade(
				"helm",
				V(HE[0] + 0.16, HE[1] + 0.27, (rnd() - 0.5) * 0.04),
				V(1, 0.2 + 0.4 * rnd(), (rnd() - 0.5) * 0.6),
				V(0, 1, 0),
				0.24 + 0.12 * rnd(),
				0.045,
				0.3,
			);
		}
		s.as(K.body);
		/** What looks out of it. Nobody does. */
		s.as(K.body, 0.55).of(M.lamp, 0xb8f0d0);
		for (const k of [1, -1]) {
			s.block(
				"helm",
				[-0.262, 1.955, 0.075 * k],
				[0.012, 0.022, 0.05],
				[0.1 * k, -0.4 * k, 0.1],
				0.004,
			);
		}
		s.as(K.body);
		// the lantern. It was lit, and it still is, and nobody has asked how
		s.of(M.brass, BRASS)
			.bar(
				"lamp",
				[LA[0], LA[1] - 0.15, LA[2]],
				[LA[0], LA[1] - 0.115, LA[2]],
				0.092,
				0.084,
				8,
			)
			.bar(
				"lamp",
				[LA[0], LA[1] + 0.09, LA[2]],
				[LA[0], LA[1] + 0.15, LA[2]],
				0.092,
				0.04,
				8,
			);
		for (let i = 0; i < 4; i++) {
			const a = i * 1.571 + 0.78;
			s.bar(
				"lamp",
				[
					LA[0] + Math.cos(a) * 0.076,
					LA[1] - 0.12,
					LA[2] + Math.sin(a) * 0.076,
				],
				[LA[0] + Math.cos(a) * 0.076, LA[1] + 0.1, LA[2] + Math.sin(a) * 0.076],
				0.008,
				0.008,
				5,
			);
		}
		{
			const pts = Array.from({ length: 9 }, (_, i) => {
				const a = Math.PI * (i / 8);
				return V(
					LA[0] + Math.cos(a) * 0.07,
					LA[1] + 0.14 + Math.sin(a) * 0.1,
					LA[2],
				);
			});
			s.tube(
				"lamp",
				pts,
				pts.map(() => 0.008),
				5,
			);
		}
		s.as(K.body, 0.02)
			.of(M.lamp, 0xffa640)
			.bar(
				"lamp",
				[LA[0], LA[1] - 0.11, LA[2]],
				[LA[0], LA[1] + 0.09, LA[2]],
				0.06,
				0.045,
				7,
			);
		s.as(K.body);
		// boots; a satchel with a blanket on it; a watch on its chain, stopped;
		// coins, a key, spectacles, somebody's letter
		for (const [b, x, z, yaw] of [
			["bootR", -0.1, 0.24, 0.15],
			["bootL", 0.14, -0.24, -0.3],
		] as const) {
			const R = (px: number, pz: number): [number, number] => [
				x + px * Math.cos(yaw) + pz * Math.sin(yaw),
				z - px * Math.sin(yaw) + pz * Math.cos(yaw),
			];
			const [a0, a1] = R(0.03, 0);
			const [b0, b1] = R(-0.07, 0);
			const [c0, c1] = R(-0.03, 0);
			s.of(M.leather, LEATHER)
				.bar(b, [a0, 0.08, a1], [a0 + 0.01, 0.36, a1], 0.074, 0.088, 9)
				.block(
					b,
					[b0, 0.075, b1],
					[0.25, 0.1, 0.125],
					[0, yaw, 0.08],
					0.03,
					[0.8, 0.8],
				);
			s.of(M.leather, 0x1c140e).block(
				b,
				[c0, 0.018, c1],
				[0.32, 0.036, 0.14],
				[0, yaw, 0],
				0.01,
			);
			s.of(M.brass, BRASS).block(
				b,
				[R(-0.05, 0.07)[0], 0.2, R(-0.05, 0.07)[1]],
				[0.02, 0.05, 0.05],
				[0, yaw, 0],
				0.005,
			);
		}
		s.of(M.leather, 0x5a4028)
			.block("pack", [0.33, 1.2, 0.02], [0.17, 0.3, 0.3], [0, 0, -0.12], 0.035)
			.block(
				"pack",
				[0.25, 1.27, 0.02],
				[0.04, 0.19, 0.31],
				[0, 0, -0.12],
				0.012,
			);
		s.of(M.cloth, 0x3d4a56).bar(
			"pack",
			[0.31, 1.41, -0.2],
			[0.31, 1.41, 0.24],
			0.085,
			0.085,
			10,
		);
		s.of(M.leather, LEATHER);
		for (const z of [-0.08, 0.12]) {
			s.bar(
				"pack",
				[0.31, 1.41, z - 0.015],
				[0.31, 1.41, z + 0.015],
				0.092,
				0.092,
				10,
			);
		}
		s.of(M.brass, 0xb8934a)
			.bar("watch", [0.16, 1.16, -0.175], [0.16, 1.16, -0.15], 0.06, 0.06, 14)
			.bar(
				"watch",
				[0.16, 1.225, -0.163],
				[0.16, 1.245, -0.163],
				0.014,
				0.014,
				6,
			);
		s.of(M.bone, 0xe8e0cc).bar(
			"watch",
			[0.16, 1.16, -0.179],
			[0.16, 1.16, -0.175],
			0.05,
			0.05,
			14,
		);
		for (let i = 0; i < 9; i++) {
			const a = i * 0.5;
			s.of(M.brass, 0xb8934a).block(
				"watch",
				[0.16 + 0.03 * i, 1.245 + 0.03 * Math.sin(a * 2), -0.163 + 0.02 * i],
				[0.028, 0.012, 0.012],
				[i * 0.8, 0, 0.3],
				0.003,
			);
		}
		for (let i = 0; i < 11; i++) {
			const a = rnd() * 6.28;
			const r = 0.1 + 0.26 * rnd();
			const y = 0.1 + 0.5 * rnd();
			s.of(M.brass, i % 3 ? 0xb8934a : 0x9aa0a4).bar(
				y > 0.4 ? "mid" : "base",
				[Math.cos(a) * r, y, Math.sin(a) * r],
				[Math.cos(a) * r + 0.012 * rnd(), y + 0.01, Math.sin(a) * r + 0.01],
				0.03,
				0.03,
				9,
			);
		}
		s.of(M.iron, 0x5b5f62)
			.bar("mid", [0.05, 0.62, 0.26], [0.1, 0.8, 0.28], 0.01, 0.01, 6)
			.bar("mid", [0.1, 0.82, 0.272], [0.1, 0.82, 0.29], 0.032, 0.032, 9, 0.6)
			.block(
				"mid",
				[0.035, 0.64, 0.262],
				[0.05, 0.03, 0.008],
				[0, 0, -0.27],
				0.002,
			);
		s.of(M.paper, 0xe6e0cf);
		{
			const p = [
				[-0.09, 0.5, 0.33],
				[0.05, 0.47, 0.36],
				[0.07, 0.56, 0.35],
				[-0.07, 0.59, 0.32],
			].map((q) => V(q[0] - 0.1, q[1], q[2]));
			s.face("base", p, 1, V(0, 0, 1));
		}
		s.of(M.steel, 0x9aa0a4)
			.bar("mid", [-0.2, 1.2, -0.1], [-0.196, 1.2, -0.1], 0.04, 0.04, 11, 0.8)
			.bar("mid", [-0.2, 1.21, 0.0], [-0.196, 1.21, 0.0], 0.04, 0.04, 11, 0.8);
		// a glove of plates on each hand, or where the hands would be
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			const b = `hand${n}`;
			const [x, y, z] = [-0.28, 0.98, 0.86 * k];
			s.of(M.steel, STEEL)
				.bar(
					b,
					[x + 0.1, y + 0.075, z - 0.09 * k],
					[x + 0.02, y + 0.01, z - 0.02 * k],
					0.085,
					0.06,
					9,
				)
				.block(
					b,
					[x - 0.03, y - 0.02, z],
					[0.13, 0.055, 0.115],
					[0, 0.5 * k, 0.5],
					0.015,
				);
			for (let i = 0; i < 4; i++) {
				for (let j = 0; j < 2; j++) {
					s.of(M.steel, 0x757d82).block(
						b,
						[
							x - 0.105 - j * 0.052,
							y - 0.075 - j * 0.045,
							z + (0.045 - i * 0.03) * k,
						],
						[0.058, 0.032, 0.026],
						[0, 0.4 * k, 0.75],
						0.007,
					);
				}
			}
		}
		// the sword, that did not help
		{
			const [x, y, z] = [-0.42, 1.18, 0.62];
			s.of(M.steel, 0xa9b1b5);
			const L = 1.42;
			for (const [a, w0, w1, t] of [
				[0, 0.04, 0.034, 0.9],
				[0.9, 0.034, 0.002, 1],
			] as const) {
				const y0 = y - L * a;
				const y1 = y - L * t;
				for (const q of [1, -1]) {
					for (const e of [1, -1]) {
						s.face(
							"sword",
							[
								V(x, y0, z + 0.012 * q),
								V(x + w0 * e, y0, z),
								V(x + w1 * e, y1, z),
								V(x, y1, z + 0.012 * q * (t < 1 ? 1 : 0.1)),
							],
							1,
							V(0.2 * e, 0, q),
						);
					}
				}
			}
			s.of(M.brass, BRASS)
				.block("sword", [x, y + 0.01, z], [0.3, 0.035, 0.035], [0, 0, 0], 0.01)
				.bar("sword", [x, y + 0.23, z], [x, y + 0.29, z], 0.032, 0.026, 8);
			s.of(M.leather, 0x2a1a12).bar(
				"sword",
				[x, y + 0.02, z],
				[x, y + 0.23, z],
				0.02,
				0.018,
				7,
			);
		}
		// ---- and then itself. A person, seen by something that has only met one
		// from the inside
		const from = s.tris * 3;
		s.of(M.gel, GEL);
		s.egg("base", [0.02, 0.1, 0], [0.7, 0.22, 0.6], [0, 0, 0], 0.22)
			.egg("base", [0.0, 0.34, 0], [0.46, 0.4, 0.42], [0, 0, 0], 0.22)
			.egg("mid", [0.0, 0.86, 0], [0.36, 0.42, 0.34], [0, 0, 0], 0.22)
			.egg("top", [0.06, 1.34, 0], [0.34, 0.32, 0.38], [0, 0, 0.1], 0.2)
			.egg("helm", [-0.02, 1.76, 0], [0.24, 0.24, 0.24], [0, 0, 0], 0.16)
			.egg("trail0", [0.62, 0.08, 0.0], [0.44, 0.13, 0.3], [0, 0, 0], 0.16)
			.egg("trail1", [1.12, 0.055, 0.05], [0.38, 0.09, 0.2], [0, 0, 0], 0.12)
			.egg("trail2", [1.58, 0.04, 0.14], [0.3, 0.06, 0.12], [0, 0.2, 0], 0.1);
		for (const [x, z, r] of [
			[1.98, 0.24, 0.1],
			[2.18, 0.2, 0.06],
			[-0.8, 0.3, 0.1],
			[0.3, 0.78, 0.12],
			[0.1, -0.8, 0.1],
		] as const) {
			s.egg(
				x > 1.5 ? "trail2" : "root",
				[x, 0.02, z],
				[r * 1.3, r * 0.45, r],
				[0, 0, 0],
				0.03,
			);
		}
		s.both((k, n) => {
			s.rod(
				`arm${n}`,
				[-0.02, 1.48, 0.26 * k],
				[-0.02, 1.16, 0.62 * k],
				0.155,
				0.105,
				0.14,
			)
				.rod(
					`fore${n}`,
					[-0.02, 1.16, 0.62 * k],
					[-0.26, 1.0, 0.84 * k],
					0.1,
					0.105,
					0.08,
				)
				.egg(
					`hand${n}`,
					[-0.29, 0.97, 0.87 * k],
					[0.12, 0.095, 0.11],
					[0, 0, 0.4],
					0.06,
				);
			/* what runs off the arms, and has not let go */
			for (const [b, x, y, z, l, r] of [
				[`arm${n}`, -0.03, 1.2, 0.5, 0.26, 0.036],
				[`fore${n}`, -0.08, 1.05, 0.7, 0.36, 0.03],
				[`fore${n}`, 0.0, 1.1, 0.6, 0.16, 0.03],
				[`hand${n}`, -0.24, 0.92, 0.86, 0.3, 0.028],
			] as const) {
				s.rod(
					b,
					[x, y, z * k],
					[x + 0.01, y - l, z * k],
					r,
					r * 0.55,
					0.07,
				).egg(
					b,
					[x + 0.01, y - l, z * k],
					[r * 1.05, r * 1.5, r * 1.05],
					[0, 0, 0],
					0.03,
				);
			}
			s.egg(
				"base",
				[0.1 * k, 0.05, 0.42 * k],
				[0.3, 0.1, 0.24],
				[0, 0, 0],
				0.1,
			);
		});
		for (const [x, y, z, l] of [
			[-0.18, 1.62, 0.16, 0.22],
			[-0.2, 1.6, -0.12, 0.3],
			[0.24, 1.2, 0.26, 0.26],
			[0.28, 1.15, -0.2, 0.34],
		] as const) {
			s.rod(
				y > 1.5 ? "helm" : "top",
				[x, y, z],
				[x * 1.12, y - l, z * 1.1],
				0.045,
				0.026,
				0.08,
			).egg(
				y > 1.5 ? "helm" : "top",
				[x * 1.12, y - l, z * 1.1],
				[0.036, 0.05, 0.036],
				[0, 0, 0],
				0.04,
			);
		}
		s.skin(0.05, () => V(0, -1, 0), 0.006, 0.16);
		const g = s.build(5200, 0);
		g.userData.gel = s.mapped(from);
		return g;
	});
}
const T = V();
const Q = new THREE.Quaternion();
export class Slime extends Giant {
	private flat = 0;
	private fv = 0;
	private up1 = 0;
	constructor() {
		super(J, model(), SLIME, [0.62, 0.86, 1.15, 1.75, 4.2, 5.4], 2.2, {
			width: 2.8,
			height: 2.0,
			depth: 1.8,
		});
		this.ready();
	}
	/**
	 * Nobody can hit you with a thing that has no bones. It gets up like the sea
	 * and breaks over you, and you run down the inside of it.
	 */
	protected way(how: string, s: State): Lane | null {
		return (how === "tiptoe" || how === "climb") &&
			s.size > 0 &&
			s.heart <= 0 &&
			s.heat >= 0
			? { z: 1.42, done: 0.95 }
			: null;
	}
	/** How far it stands over the road, 0 to 1. */
	private crest = 0;
	private broke = true;
	private beat = 0;
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		const t = this.t;
		const c = (v: number) => clamp(v);
		const deep = c(w.asleep);
		const ice = c(w.ice);
		const wet = c(w.wet);
		const burn = c(w.burn);
		const kind = c(w.kind);
		const loud = c(w.loud);
		const hungry = c(w.hungry);
		const huge = c(w.huge);
		const iron = c(w.iron);
		const tiny = c(w.tiny);
		const act = this.act_;
		const cry =
			act === "notice" || act === "become" || act === "strain"
				? smooth(0, 0.2, this.at) * (1 - smooth(0.8, 1.6, this.at))
				: 0;
		const wake =
			c(
				Math.max(
					this.up,
					loud,
					0.75 * hungry,
					burn,
					0.9 * ice,
					0.95 * huge,
					0.7 * kind,
					0.8 * iron,
				),
			) *
			(1 - deep);
		// ---- it wobbles: one spring for how flat it is, fed by everything that
		// happens to it
		const to =
			0.86 * (1 - wake) +
			0.55 * wet +
			0.35 * hungry +
			0.1 * kind +
			0.25 * iron +
			0.5 * this.crouch +
			0.36 * deep -
			0.12 * loud -
			0.12 * cry;
		if (dt === 0) {
			this.flat = to;
			this.fv = 0;
		}
		const st = Math.max(1, Math.ceil(Math.min(dt, 0.05) / 0.009));
		const h = Math.min(dt, 0.05) / st;
		for (let i = 0; i < st; i++) {
			this.fv +=
				((to - this.flat) * 60 * slow - this.fv * 4.2 * Math.sqrt(slow)) * h;
			this.flat += this.fv * h;
		}
		const f = clamp(this.flat, -0.25, 1.32);
		this.up1 = 1 - f;
		const breath = Math.sin(t * 1.1);
		const run = Math.sin(t * 2.3) * 0.02;
		this.skin.uLamp.value =
			clamp(
				0.66 + 0.1 * breath + 0.34 * Math.max(loud, hungry, cry) - 0.25 * deep,
			) *
			(1 - 0.4 * wet);
		p.r("root", 0, 0.42 - 0.12 * hungry, 0);
		p.b("base").scale.set(
			1 + 0.42 * Math.max(0, f) + run + 0.35 * wet,
			1 - 0.18 * f + 0.02 * breath,
			1 + 0.42 * Math.max(0, f) - run + 0.35 * wet,
		);
		const drop = Math.max(0, f);
		p.m("mid", -0.02 * drop, -0.52 * drop, 0);
		p.b("mid").scale.set(
			(1 + 0.3 * drop) / p.b("base").scale.x ** 0.85,
			1 - 0.32 * drop + 0.02 * breath,
			(1 + 0.3 * drop) / p.b("base").scale.z ** 0.85,
		);
		p.m("top", 0.02 * drop, -0.2 * drop + 0.12 * loud, 0);
		p.m(
			"helm",
			-0.1 * drop,
			-0.2 * drop + 0.03 * breath + 0.1 * loud,
			0.03 * drop,
		);
		const y = this.look.x * wake;
		const u = -this.look.y * wake;
		this.turn(
			"mid",
			0.05 * Math.sin(t * 0.9),
			0.06 * Math.sin(t * 0.7),
			0.08 * Math.sin(t * 0.8) * wake +
				0.1 * (1 - wake) +
				0.34 * hungry +
				0.22 * kind -
				0.12 * loud,
		);
		this.turn(
			"top",
			0.08 * Math.sin(t * 0.9 - 0.6),
			y * 0.3,
			0.1 * Math.sin(t * 0.8 - 0.6) * wake +
				0.12 * (1 - wake) +
				0.3 * hungry +
				0.28 * kind -
				0.2 * loud +
				0.2 * wet,
		);
		this.turn(
			"helm",
			0.1 * Math.sin(t * 0.6) +
				0.22 * (1 - wake) +
				0.18 * wake * smooth(0.2, 0.6, Math.sin(t * 0.7)) * (1 - loud),
			y * 0.8,
			0.3 * (1 - wake) -
				0.1 * wake +
				0.3 * kind -
				0.35 * loud -
				0.5 * hungry +
				0.2 * wet +
				u * 0.5,
		);
		this.turn(
			"visor",
			0,
			0,
			-0.8 * this.crest -
				0.95 * loud -
				0.75 * hungry * (0.7 + 0.3 * Math.sin(t * 5)) -
				0.6 * burn -
				0.35 * cry -
				0.3 * ice,
		);
		if (tiny) {
			p.b("helm").scale.setScalar(1 + 0.35 * tiny);
		}
		if (huge) {
			p.b("helm").scale.setScalar(1 - 0.18 * huge);
		}
		// ---- the wave. It rises on its own foot, hangs over the road while he is
		// under it, and comes down where he was
		{
			const over =
				this.passing === 1
					? smooth(0, 1.0, this.passed)
					: this.passing === 2 && this.passed < 0.16
						? 1
						: 0;
			this.crest +=
				(over - this.crest) * (1 - Math.exp(-dt * (over ? 3.4 : 9)));
			if (this.passing === 1) {
				this.broke = false;
			} else if (!this.broke && this.passed > 0.2) {
				this.broke = true;
				this.fv += 11 * Math.sqrt(slow);
				this.play(1);
				this.stamp(0.8, 0, 0.9 * this.k);
			}
			const v = this.crest;
			const sway = Math.sin(t * 1.7) * 0.04;
			if (v > 0.002) {
				const b = p.b("base").scale;
				b.set(b.x * (1 - 0.16 * v), b.y * (1 + 0.35 * v), b.z * (1 + 0.1 * v));
				p.m("mid", 0, 0.16 * v, 0.1 * v);
				p.m("top", 0, 0.12 * v, 0.06 * v);
				p.b("top").scale.multiplyScalar(1 + 0.12 * v);
				p.r("mid", (0.6 + sway) * v, 0, -0.1 * v)
					.r("top", (0.82 + sway) * v, 0, -0.06 * v)
					.r("helm", 0.42 * v, 0, 0.18 * v);
			}
		}
		// hungry, it does the same to whatever is in front of it: draws itself up,
		// and is there
		const g = hungry * (1 - loud) * (1 - clamp(this.crest * 2));
		let bite = 0;
		if (g > 0.01) {
			this.beat += dt * 0.42;
			if (this.beat > 1) {
				this.beat -= 1;
			}
			const q = this.beat;
			const back = smooth(0.25, 0.6, q) * (1 - smooth(0.62, 0.68, q));
			bite = smooth(0.62, 0.69, q) * (1 - smooth(0.78, 1, q));
			if (q - dt * 0.42 <= 0.66 && q > 0.66) {
				this.fv += 6;
				this.play(0.5);
			}
			p.m("root", (0.16 * back - 0.34 * bite) * g, 0, 0);
			p.b("base").scale.x *= 1 + (0.3 * bite - 0.12 * back) * g;
			p.b("base").scale.y *= 1 + 0.22 * back * g;
			p.r("mid", 0, 0, (-0.3 * back + 0.44 * bite) * g).r(
				"top",
				0,
				0,
				(-0.22 * back + 0.4 * bite) * g,
			);
		}
		// what it is carrying drifts
		p.m(
			"lamp",
			0.03 * Math.sin(t * 0.7),
			0.05 * Math.sin(t * 0.9) - 0.06 * drop,
			0.02 * Math.sin(t * 0.5) + 0.06 * drop,
		).r(
			"lamp",
			0.3 * Math.sin(t * 0.6),
			t * 0.12,
			0.3 * Math.sin(t * 0.8) + 0.3 * drop,
		);
		p.m(
			"watch",
			0.03 * Math.sin(t * 0.6 + 1),
			0.05 * Math.sin(t * 0.8 + 2),
			0,
		).r("watch", 0.5 * Math.sin(t * 0.5), t * 0.2, 0);
		p.r(
			"pack",
			0.1 * Math.sin(t * 0.7),
			0,
			-0.9 * drop + 0.08 * Math.sin(t * 0.9),
		);
		p.m("pack", 0.08 * drop, -0.05 * drop, 0.12 * drop);
		p.m("bootR", 0.1 * drop, 0.05 * drop, 0.04).r("bootR", 0, 0, 0);
		p.m("bootL", 0.16 * drop, 0.14 * drop, -0.06 * drop).r(
			"bootL",
			0.4 * drop,
			0.5 * drop,
			1.35 * drop,
		);
		// ---- the arms. It has the idea
		const A = {
			R: [
				0.05 - 0.55 * loud - 0.4 * burn - 0.5 * ice - 1.7 * this.crest,
				0,
				-0.1 -
					0.35 * this.crest -
					0.95 * loud -
					1.05 * hungry -
					0.55 * kind -
					0.7 * ice -
					0.8 * burn -
					0.5 * huge,
			],
			L: [
				0.1 - 0.85 * loud - 0.75 * burn - 2.0 * this.crest,
				0,
				-0.05 -
					0.55 * loud -
					0.8 * hungry -
					0.65 * kind -
					0.4 * ice -
					0.5 * burn,
			],
		};
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			const a = A[n];
			const s = k > 0 ? 0 : 1.7;
			this.turn(
				`arm${n}`,
				k * (0.45 * drop + a[0] * 1.0 + 0.06 * Math.sin(t * 0.9 + s) * wake),
				0.25 * k * hungry,
				a[2] + 0.12 * Math.sin(t * 0.8 + s) * wake + 0.55 * drop,
			);
			this.turn(
				`fore${n}`,
				-k * 0.2 * loud,
				0,
				-0.35 * loud -
					0.25 * hungry +
					0.15 * Math.sin(t * 1.1 + s) * wake -
					0.2 * kind,
			);
			this.turn(
				`hand${n}`,
				0,
				0,
				0.3 * Math.sin(t * 1.3 + s) * wake + 0.5 * kind,
			);
			if (drop > 0) {
				p.m(`arm${n}`, 0.05 * drop, -0.16 * drop, -0.02 * k * drop);
				p.b(`arm${n}`).scale.setScalar(1 - 0.3 * drop);
			}
		}
		for (let i = 0; i < 3; i++) {
			this.turn(`trail${i}`, 0, 0.12 * Math.sin(t * 0.6 - i), 0);
			p.b(`trail${i}`).scale.set(
				1 + 0.05 * Math.sin(t * 1.1 - i),
				1 + 0.12 * Math.sin(t * 1.3 - i * 1.2) + 0.2 * wet,
				1 + 0.2 * wet,
			);
		}
		if (this.wear) {
			this.wear.breath +=
				(0.6 * loud * (0.5 + 0.5 * Math.sin(t * 3)) +
					0.3 * cry -
					this.wear.breath) *
				(1 - Math.exp(-dt * 8));
			this.wear.aim(-0.9, 0.35, 0, 1.2);
			if (
				loud > 0.5 &&
				this.since.noise !== undefined &&
				this.since.noise > 0.3 &&
				this.since.noise - dt / slow <= 0.3
			) {
				this.play(0.7);
				this.fv -= 3;
			}
		}
	}
	/**
	 * The sword is through it when it is lying about, and in its hand when it has
	 * got up.
	 */
	protected after() {
		const p = this.p;
		const s = p.b("sword");
		const hold = this.wear
			? clamp(
					Math.max(
						this.wear.w.loud,
						this.wear.w.hungry,
						this.wear.w.huge,
						this.wear.w.burn,
						this.wear.w.ice,
						this.up1 > 0.6 ? this.up : 0,
					),
				) *
				(1 - clamp(this.wear.w.asleep))
			: 0;
		const h = p.b("handR");
		p.b("root").updateMatrix();
		let o: THREE.Object3D | null = h;
		const m = MM.identity();
		for (; o && o !== p.b("root"); o = o.parent) {
			o.updateMatrix();
			m.premultiply(o.matrix);
		}
		T.set(-0.12, -0.08, 0.02).applyMatrix4(m);
		const lie = V0.set(0.1, 1.42 - 0.18 * (1 - this.up1), -0.06);
		s.position.lerpVectors(lie, T, hold);
		m.decompose(V1, Q, V2);
		const kind = this.wear ? clamp(this.wear.w.kind) : 0;
		const hungry = this.wear ? clamp(this.wear.w.hungry) : 0;
		Q.multiply(Q2.setFromEuler(E.set(0.25, 0, Math.PI - 0.55 - 0.9 * hungry)));
		s.quaternion
			.setFromEuler(E.set(-0.28, 0, 0.42 + 0.5 * kind))
			.slerp(Q, hold);
	}
}
const MM = new THREE.Matrix4();
const V0 = V();
const V1 = V();
const V2 = V();
const Q2 = new THREE.Quaternion();
const E = new THREE.Euler();
