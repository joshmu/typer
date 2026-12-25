// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The dragon. For four hundred years it has been a ridge: rain has cut its
 * flanks, slate has come up along its spine, pines have taken root, and
 * somebody built a flight of steps and put a lamp at the top. It is warm
 * underfoot, and nobody has asked why. Its wings are the two peaks. The dead
 * thicket at the low end is its horns.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { Giant, type Lane } from "./giant";
import { aim, bend, hex, horn, mix, moss, pine, stone, V } from "./lay";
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

const NECK: P3[] = [
	[-1.15, 1.32, 0],
	[-1.6, 1.52, 0],
	[-2.05, 1.66, 0],
	[-2.5, 1.74, 0],
	[-2.92, 1.78, 0],
];
const HX = -3.32;
const HY = 1.8;
const TAIL: P3[] = Array.from(
	{ length: 7 },
	(_, i): P3 => [2.55 + i * 0.58, 1.02 - i * 0.03, 0],
);
const ROOT = V(-0.3, 1.78, 0.42);
const ARM = [1.35, 1.95];
const FING = [3.0, 2.85, 2.5, 1.95];
const A0 = V(0.3, 0, 0.954);
const F0 = V(-0.3, 0, 0.954);
const FA = [-0.12, 0.38, 0.86, 1.34];
const FD = FA.map((a) => V(Math.sin(a), 0, Math.cos(a)));
const ELB = ROOT.clone().addScaledVector(A0, ARM[0]);
const WRI = ELB.clone().addScaledVector(F0, ARM[1]);
const wing = (n: "R" | "L", k: number): Joint[] => [
	{ name: `wa${n}`, at: [ROOT.x, ROOT.y, ROOT.z * k], up: "chest" },
	{ name: `wf${n}`, at: [ELB.x, ELB.y, ELB.z * k], up: "chest" },
	...FD.map(
		(_, i): Joint => ({
			name: `f${i}${n}`,
			at: [WRI.x, WRI.y, WRI.z * k],
			up: "chest",
		}),
	),
];
const PINES: [number, number, number, number][] = [
	[0.75, 0.1, 1.5, 0],
	[1.45, -0.25, 1.25, 1],
	[0.12, -0.2, 1.2, 2],
	[2.05, 0.12, 1.05, 3],
];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "belly", at: [0.9, 1.05, 0], up: "root" },
	{ name: "chest", at: [-0.2, 1.15, 0], up: "belly" },
	{ name: "hips", at: [1.9, 1.05, 0], up: "belly" },
	...NECK.map(
		(at, i): Joint => ({
			name: `neck${i}`,
			at,
			up: i ? `neck${i - 1}` : "chest",
		}),
	),
	{ name: "head", at: [HX, HY, 0], up: "neck4" },
	{ name: "jaw", at: [HX - 0.12, HY - 0.14, 0], up: "head" },
	...TAIL.map(
		(at, i): Joint => ({
			name: `tail${i}`,
			at,
			up: i ? `tail${i - 1}` : "hips",
		}),
	),
	...wing("R", 1),
	...wing("L", -1),
	...PINES.map(
		([x, z], i): Joint => ({
			name: `tree${i}`,
			at: [x, 1.86, z],
			up: x < 0.3 ? "chest" : x > 1.5 ? "hips" : "belly",
		}),
	),
	...(["R", "L"] as const).flatMap((n): Joint[] => {
		const k = n === "R" ? 1 : -1;
		return [
			{ name: `sh${n}`, at: [-0.62, 1.15, 0.56 * k], up: "chest" },
			{ name: `el${n}`, at: [-0.22, 0.72, 0.8 * k], up: `sh${n}` },
			{ name: `wr${n}`, at: [-0.66, 0.24, 0.84 * k], up: `el${n}` },
			{ name: `th${n}`, at: [2.0, 1.05, 0.48 * k], up: "hips" },
			{ name: `kn${n}`, at: [1.5, 0.7, 0.86 * k], up: `th${n}` },
			{ name: `ho${n}`, at: [2.12, 0.34, 0.82 * k], up: `kn${n}` },
			{ name: `ft${n}`, at: [1.92, 0.1, 0.82 * k], up: `ho${n}` },
		];
	}),
];
export const DRAGON: Nature = {
	noun: "dragon",
	state: { size: 2, heat: 1, noise: -1, heart: 0, body: 0, water: 0 },
	kg: 9200,
	plates: 420,
	folds: 900,
	chains: [
		{
			name: "neck",
			joints: ["neck0", "neck1", "neck2", "neck3", "neck4", "head"],
			stiff: 60,
			damp: 0.72,
		},
		{ name: "jaw", joints: ["jaw"], stiff: 240, damp: 0.6 },
		{
			name: "tail",
			joints: TAIL.map((_, i) => `tail${i}`),
			stiff: 34,
			damp: 0.5,
		},
		{
			name: "wing right",
			joints: ["waR", "wfR", "f0R", "f1R", "f2R", "f3R"],
			stiff: 40,
			damp: 0.6,
		},
		{
			name: "wing left",
			joints: ["waL", "wfL", "f0L", "f1L", "f2L", "f3L"],
			stiff: 40,
			damp: 0.6,
		},
	],
	soles: [
		{ bone: "wrR", at: [-0.86, 0, 0.84], half: [0.34, 0.26] },
		{ bone: "wrL", at: [-0.86, 0, -0.84], half: [0.34, 0.26] },
		{ bone: "ftR", at: [1.74, 0, 0.82], half: [0.36, 0.26] },
		{ bone: "ftL", at: [1.74, 0, -0.82], half: [0.36, 0.26] },
	],
	mouth: { bone: "head", at: [HX - 1.45, HY - 0.16, 0], dir: [-1, 0.1, 0] },
	hot: 1,
};
const HIDE = 0x2e3436;
const HIDE2 = 0x434a4b;
const STONE = 0x5a5d5a;
const HORN = 0x5d5648;
const TOOTH = 0xc9bf9f;
const WEB = 0x2b2a28;
function model(): THREE.BufferGeometry {
	return shaped("dragon", () => {
		const s = new Sculpt(J);
		const rnd = rng(71);
		const back = (x: number) =>
			x < 0.35 ? "chest" : x > 1.45 ? "hips" : "belly";
		// ---- the hill: a keel of a chest, a waist, haunches; a neck like the root
		// of a tree; a tail that goes on
		s.of(M.horn, HIDE)
			.egg("chest", [-0.35, 1.18, 0], [0.98, 0.7, 0.66], [0, 0, -0.1], 0.3)
			.egg("belly", [0.85, 1.12, 0], [1.1, 0.62, 0.6], [0, 0, 0], 0.3)
			.egg("hips", [1.95, 1.08, 0], [0.86, 0.6, 0.58], [0, 0, 0.1], 0.3)
			.rod("belly", [-0.8, 1.55, 0], [2.4, 1.4, 0], 0.26, 0.24, 0.3);
		const R = [0.5, 0.4, 0.335, 0.29, 0.265, 0.26];
		const P: P3[] = [...NECK, [HX, HY, 0]];
		for (let i = 0; i < 5; i++) {
			s.rod(`neck${i}`, P[i], P[i + 1], R[i], R[i + 1], 0.2);
		}
		for (let i = 0; i < 7; i++) {
			const a = TAIL[i];
			const b = TAIL[i + 1] ?? [6.5, 0.8, 0];
			s.rod(`tail${i}`, a, b as P3, 0.4 - i * 0.052, 0.348 - i * 0.052, 0.12);
		}
		s.both((k, n) => {
			s.egg(
				"chest",
				[-0.55, 1.22, 0.44 * k],
				[0.42, 0.5, 0.3],
				[0, 0, 0.3],
				0.2,
			)
				.rod(
					`sh${n}`,
					[-0.62, 1.15, 0.56 * k],
					[-0.22, 0.72, 0.8 * k],
					0.27,
					0.19,
					0.12,
				)
				.rod(
					`el${n}`,
					[-0.22, 0.72, 0.8 * k],
					[-0.66, 0.24, 0.84 * k],
					0.19,
					0.13,
					0.06,
				)
				.egg(
					"hips",
					[1.92, 1.04, 0.42 * k],
					[0.52, 0.5, 0.28],
					[0, 0, -0.4],
					0.2,
				)
				.rod(
					`th${n}`,
					[2.0, 1.02, 0.5 * k],
					[1.5, 0.7, 0.86 * k],
					0.34,
					0.2,
					0.12,
				)
				.rod(
					`kn${n}`,
					[1.5, 0.7, 0.86 * k],
					[2.12, 0.34, 0.82 * k],
					0.19,
					0.12,
					0.05,
				)
				.rod(
					`ho${n}`,
					[2.12, 0.34, 0.82 * k],
					[1.92, 0.1, 0.82 * k],
					0.12,
					0.13,
					0.05,
				);
			for (const [b, x, z] of [
				[`wr${n}`, -0.66, 0.84],
				[`ft${n}`, 1.92, 0.82],
			] as const) {
				s.egg(b, [x - 0.1, 0.13, z * k], [0.24, 0.13, 0.2], [0, 0, 0], 0.06);
				for (const t of [-1, 0, 1]) {
					const a = t * 0.5;
					const d = V(-Math.cos(a), 0, Math.sin(a));
					const q = V(x - 0.1, 0.12, z * k);
					s.rod(
						b,
						[q.x + d.x * 0.12, 0.13, q.z + d.z * 0.12],
						[q.x + d.x * 0.36, 0.13, q.z + d.z * 0.36],
						0.08,
						0.07,
						0.04,
					).rod(
						b,
						[q.x + d.x * 0.36, 0.13, q.z + d.z * 0.36],
						[q.x + d.x * 0.5, 0.075, q.z + d.z * 0.5],
						0.07,
						0.055,
						0.03,
					);
				}
			}
		});
		s.skin(
			0.078,
			(_p, n) => {
				const f = V(1, -0.15, 0);
				f.addScaledVector(n, -f.dot(n));
				return f.lengthSq() < 0.01 ? V(1, 0, 0) : f.normalize();
			},
			0.012,
			0.22,
		);
		const hide = hex(HIDE);
		const hide2 = hex(HIDE2);
		s.paint((p, n, c) => {
			c.copy(hide).lerp(
				hide2,
				smooth(0.2, 0.9, n.y) * 0.6 + 0.3 * Math.sin(p.x * 3.1) ** 2,
			);
		});
		// claws
		s.both((k, n) => {
			for (const [b, x, z] of [
				[`wr${n}`, -0.76, 0.84],
				[`ft${n}`, 1.82, 0.82],
			] as const) {
				for (const t of [-1, 0, 1]) {
					const a = t * 0.5;
					const d = V(-Math.cos(a), 0, Math.sin(a));
					const q = V(x, 0.1, z * k).addScaledVector(d, 0.46);
					s.of(M.horn, HORN);
					horn(
						s,
						b,
						[
							q,
							q
								.clone()
								.addScaledVector(d, 0.15)
								.add(V(0, 0.045, 0)),
							q
								.clone()
								.addScaledVector(d, 0.3)
								.add(V(0, -0.02, 0)),
							q
								.clone()
								.addScaledVector(d, 0.37)
								.add(V(0, -0.1, 0)),
						],
						0.068,
						0.006,
						{ rings: 5, n: 9, seg: 7 },
					);
				}
				s.of(M.horn, HORN);
				horn(
					s,
					b,
					[
						V(x + 0.24, 0.14, z * k),
						V(x + 0.36, 0.16, z * k),
						V(x + 0.46, 0.06, z * k),
					],
					0.05,
					0.005,
					{ rings: 4, n: 7, seg: 6 },
				);
			}
		});
		// ---- underneath, where it was never a hill: plates, and between them the
		// heat
		for (let i = 0; i < 9; i++) {
			const j = Math.min(4, Math.floor(i / 2));
			const t = i / 8;
			const x = mix(-1.05, -3.1, t);
			const u = (i / 2) % 1;
			const a = P[j];
			const b = P[j + 1];
			const y = mix(a[1], b[1], u) - mix(R[j], R[j + 1], u) - 0.045;
			s.of(M.ember, 0xffffff).block(
				`neck${j}`,
				[x + 0.12, y + 0.05, 0],
				[0.16, 0.1, 0.5 - t * 0.18],
				[0, 0, 0],
				0.01,
			);
			s.of(M.horn, 0x3d3a34).block(
				`neck${j}`,
				[x, y, 0],
				[0.2, 0.1, 0.62 - t * 0.24],
				[0, 0, 0.24],
				0.03,
				[0.8, 0.85],
			);
		}
		for (let i = 0; i < 9; i++) {
			const x = -0.95 + i * 0.34;
			const b = back(x);
			const y = 0.44 + 0.035 * Math.abs(i - 3);
			s.of(M.ember, 0xffffff).block(
				b,
				[x + 0.17, y + 0.07, 0],
				[0.13, 0.12, 0.78],
				[0, 0, 0],
				0.01,
			);
			s.of(M.horn, 0x3d3a34).block(
				b,
				[x, y, 0],
				[0.28, 0.12, 0.92],
				[0, 0, 0.12],
				0.035,
				[0.9, 0.9],
			);
		}
		// ---- the ridge: slate, stood on edge by whatever is pushing from below,
		// biggest between the wings
		for (let i = 0; i < 120; i++) {
			const t = rnd();
			const x = mix(-1.0, 2.75, t);
			const side = (rnd() - 0.5) * 2;
			const near = Math.abs(side);
			const top =
				1.62 + 0.22 * Math.sin((x + 1) * 0.85) - 0.1 * Math.max(0, x - 1.8);
			const y = top - near * near * 0.62;
			const z = side * 0.66;
			const big =
				(1 - near * 0.55) *
				(0.6 + 0.8 * rnd()) *
				(0.75 + 0.5 * Math.sin(Math.PI * t));
			s.of(M.rock, 0).hued(hex(STONE).multiplyScalar(0.75 + 0.7 * rnd()));
			const crag = 1 + 0.9 * Math.exp(-(((x - 1.15) / 0.45) ** 2));
			s.part("slate", back(x), 2600, () =>
				stone(
					s,
					back(x),
					[x, y, z],
					[0.4 * big + 0.12, 0.7 * big * crag + 0.12, 0.36 * big + 0.12],
					[
						side * 0.75 + (rnd() - 0.5) * 0.4,
						rnd() * 0.6 - 0.3,
						-0.38 + (rnd() - 0.5) * 0.4,
					],
					rnd,
				),
			);
		}
		for (let i = 0; i < 46; i++) {
			const t = i / 45;
			const nk = t < 0.42;
			const x = nk
				? mix(-3.05, -1.1, t / 0.42)
				: mix(2.65, 6.2, (t - 0.42) / 0.58);
			const j = nk
				? clamp(4 - Math.floor((x + 3.32) / 0.45), 0, 4)
				: clamp(Math.floor((x - 2.55) / 0.58), 0, 6);
			const y = nk
				? mix(1.98, 1.78, (x + 3.05) / 1.95) + 0.05
				: 1.02 - (x - 2.55) * 0.05 + 0.4 - (x - 2.55) * 0.09;
			const b = nk ? `neck${j}` : `tail${j}`;
			const big = nk
				? 0.2 + 0.2 * (t / 0.42)
				: 0.36 - 0.26 * ((t - 0.42) / 0.58);
			s.of(M.rock, 0).hued(hex(STONE).multiplyScalar(0.65 + 0.6 * rnd()));
			s.part("slate", b, 2600, () =>
				stone(
					s,
					b,
					[x, y + big * 0.2, (rnd() - 0.5) * 0.12],
					[big * 0.75, big * (1.1 + 0.5 * rnd()), big * 0.34],
					[(rnd() - 0.5) * 0.3, 0, -0.55],
					rnd,
					0.35,
				),
			);
		}
		// the end of the tail: a spade of three slabs
		s.of(M.rock, 0x3c3e3d);
		for (const [a, l] of [
			[0, 0.95],
			[0.55, 0.62],
			[-0.55, 0.62],
		] as const) {
			s.blade(
				"tail6",
				V(6.25, 0.82, 0),
				V(Math.cos(a), Math.sin(a), 0),
				V(0, 0, 1),
				l,
				0.34,
				0.3,
			);
		}
		// ---- steps up its shoulder, a rail, a pole with its wires down, and a
		// lamp that somebody still lights
		for (let i = 0; i < 15; i++) {
			const t = i / 14;
			const x = mix(-0.95, 0.55, t);
			const y = mix(0.98, 1.98, t);
			const z = mix(0.8, 0.4, t);
			s.of(M.rock, 0x6d6c64).block(
				back(x),
				[x, y, z],
				[0.13, 0.055, 0.3],
				[0.05 * Math.sin(i), 0.35, 0.02 * Math.cos(i * 3)],
				0.01,
			);
			if (i % 3 === 0) {
				s.of(M.wood, 0x3a2e24).bar(
					back(x),
					[x, y, z + 0.17],
					[x - 0.01, y + 0.2, z + 0.18],
					0.012,
					0.01,
					5,
				);
			}
		}
		s.of(M.wood, 0x35291f)
			.block(
				"belly",
				[0.6, 2.16, 0.42],
				[0.055, 0.4, 0.055],
				[0, 0.35, 0.1],
				0.008,
			)
			.block(
				"belly",
				[0.585, 2.4, 0.42],
				[0.2, 0.03, 0.2],
				[0, 0.35, 0.1],
				0.008,
			)
			.block(
				"belly",
				[0.58, 2.44, 0.42],
				[0.11, 0.05, 0.11],
				[0, 0.35, 0.1],
				0.02,
			);
		s.as(K.body, 0.05)
			.of(M.lamp, 0xffb45a)
			.block(
				"belly",
				[0.588, 2.33, 0.42],
				[0.105, 0.1, 0.105],
				[0, 0.35, 0.1],
				0.004,
			)
			.as(K.body);
		{
			s.of(M.wood, 0x2b231c);
			const at = V(1.72, 1.7, 0.2);
			const up = V(0.24, 1, 0.1).normalize();
			const p = (t: number) => at.clone().addScaledVector(up, t);
			s.bar(
				"hips",
				p(0).toArray() as never as P3,
				p(1.25).toArray() as never as P3,
				0.03,
				0.02,
				7,
			);
			for (const [h, w] of [
				[1.12, 0.52],
				[0.96, 0.4],
			] as const) {
				const c = p(h);
				s.block(
					"hips",
					[c.x, c.y, c.z],
					[0.03, 0.035, w],
					[0.1, 0.2, -0.22],
					0.006,
				);
				for (const e of [-0.42, 0.42]) {
					s.of(M.lacquer, 0x8a8d86)
						.bar(
							"hips",
							[c.x, c.y + 0.015, c.z + e * w],
							[c.x, c.y + 0.07, c.z + e * w],
							0.014,
							0.01,
							6,
						)
						.of(M.wood, 0x2b231c);
				}
			}
			s.of(M.pitch, 0x0a0a0a);
			const w0 = p(1.12).add(V(0, 0.05, 0.22));
			s.tube(
				"hips",
				[
					w0,
					w0.clone().add(V(0.1, -0.42, 0.12)),
					w0.clone().add(V(0.16, -0.85, 0.2)),
					w0.clone().add(V(0.32, -1.05, 0.34)),
				],
				[0.006, 0.006, 0.006, 0.005],
				4,
			);
		}
		// ---- the head. Long, flat, armoured like the lid of a tomb
		s.shift(HX, HY);
		s.of(M.horn, HIDE)
			.egg("head", [-0.26, 0.1, 0], [0.44, 0.27, 0.35], [0, 0, 0.05], 0.12)
			.egg("head", [-0.92, 0.055, 0], [0.7, 0.155, 0.225], [0, 0, 0.06], 0.1)
			.egg("head", [-1.46, 0.015, 0], [0.19, 0.135, 0.155], [0, 0, 0.1], 0.08)
			.rod("neck4", [0.45, -0.02, 0], [0.0, 0.0, 0], 0.27, 0.27, 0.12);
		s.both((k) => {
			s.rod(
				"head",
				[-0.98, 0.215, 0.145 * k],
				[-0.1, 0.36, 0.33 * k],
				0.055,
				0.105,
				0.06,
			)
				.egg(
					"head",
					[-0.16, -0.06, 0.27 * k],
					[0.3, 0.2, 0.13],
					[0, 0, 0.2],
					0.08,
				)
				.rod(
					"head",
					[-0.45, 0.02, 0.3 * k],
					[-1.35, -0.045, 0.145 * k],
					0.055,
					0.045,
					0.05,
				)
				.egg(
					"head",
					[-0.6, 0.155, 0.285 * k],
					[0.17, 0.06, 0.07],
					[0, 0.3 * k, 0.16],
					0.03,
					true,
				)
				.egg(
					"head",
					[-1.57, 0.075, 0.095 * k],
					[0.06, 0.034, 0.04],
					[0, 0.5 * k, 0.3],
					0.02,
					true,
				)
				.egg(
					"head",
					[-1.44, 0.1, 0.085 * k],
					[0.12, 0.055, 0.06],
					[0, 0, 0.3],
					0.04,
				);
		});
		s.egg(
			"head",
			[-0.95, -0.2, 0],
			[0.8, 0.115, 0.16],
			[0, 0, 0.05],
			0.03,
			true,
		);
		s.shift(0, 0)
			.skin(0.04, () => V(1, 0, 0), 0.005, 0.03)
			.shift(HX, HY);
		s.of(M.horn, HIDE2);
		s.both((k) => {
			s.rod(
				"jaw",
				[-0.1, -0.15, 0.255 * k],
				[-1.34, -0.285, 0.1 * k],
				0.12,
				0.095,
				0.05,
			).egg(
				"jaw",
				[-0.28, -0.22, 0.24 * k],
				[0.32, 0.2, 0.1],
				[0, 0, 0.1],
				0.05,
			);
		});
		s.slab(
			"jaw",
			[-0.78, -0.285, 0],
			[0.62, 0.03, 0.13],
			[0, 0, 0.09],
			0.02,
			0.06,
		).egg("jaw", [-1.34, -0.3, 0], [0.19, 0.125, 0.145], [0, 0, 0], 0.05);
		s.shift(0, 0)
			.skin(0.04, () => V(1, 0, 0), 0.005, 0.03)
			.shift(HX, HY);
		// brow plates and snout plates, lapped like slates; nose horns; barbs under
		// the jaw
		s.both((k) => {
			for (let i = 0; i < 6; i++) {
				const t = i / 5;
				s.of(M.horn, 0)
					.hued(hex(HORN).multiplyScalar(0.45 + 0.35 * rnd()))
					.block(
						"head",
						[mix(-0.98, -0.12, t), mix(0.27, 0.43, t), mix(0.15, 0.33, t) * k],
						[0.24, 0.055, 0.15 + 0.06 * t],
						[0.45 * k, -0.18 * k, -0.24],
						0.018,
						[0.8, 0.7],
					);
			}
			for (const [t, l] of [
				[0.0, 1.5],
				[0.22, 0.8],
				[0.4, 1.15],
				[0.86, 0.7],
				[1.0, 1.7],
			] as const) {
				s.of(M.horn, HORN);
				const p = V(
					mix(-0.24, -1.36, t),
					mix(-0.34, -0.38, t),
					mix(0.23, 0.08, t) * k,
				);
				horn(
					s,
					"jaw",
					[
						p,
						p.clone().add(V(0.1 * l, -0.06 * l, 0.03 * k)),
						p.clone().add(V(0.26 * l, -0.09 * l, 0.05 * k)),
					],
					0.05 * l ** 0.5,
					0.004,
					{ rings: 4, n: 9, seg: 7 },
				);
			}
		});
		for (let i = 0; i < 7; i++) {
			const t = i / 6;
			s.of(M.horn, 0)
				.hued(hex(HIDE2).multiplyScalar(0.7 + 0.5 * rnd()))
				.block(
					"head",
					[mix(-1.42, -0.38, t), mix(0.155, 0.335, t), 0],
					[0.22, 0.05, mix(0.14, 0.25, t)],
					[0, 0, -0.2],
					0.02,
					[0.75, 0.6],
				);
		}
		s.of(M.horn, HORN);
		horn(
			s,
			"head",
			[V(-1.4, 0.14, 0), V(-1.44, 0.26, 0), V(-1.38, 0.42, 0)],
			0.075,
			0.006,
			{ rings: 5, n: 9, seg: 7 },
		);
		// the thicket: horns that have forgotten they were not trees
		s.both((k) => {
			s.of(M.horn, HORN);
			const main = [
				V(0.02, 0.32, 0.23 * k),
				V(0.36, 0.56, 0.4 * k),
				V(0.82, 0.72, 0.52 * k),
				V(1.22, 1.02, 0.54 * k),
				V(1.42, 1.52, 0.46 * k),
				V(1.36, 1.92, 0.4 * k),
			];
			horn(s, "head", main, 0.15, 0.014, {
				rings: 17,
				n: 40,
				seg: 10,
				pow: 0.75,
			});
			const c = new THREE.CatmullRomCurve3(main);
			for (const [t, x, y, z, l] of [
				[0.3, -0.3, 1, 0.3, 0.52],
				[0.46, 0.85, 0.35, 0.45, 0.62],
				[0.58, -0.45, 1, 0.05, 0.6],
				[0.74, 0.95, 0.65, -0.2, 0.46],
				[0.86, -0.6, 0.8, 0.3, 0.3],
			] as const) {
				const p = c.getPointAt(t);
				const d = V(x, y, z * k).normalize();
				horn(
					s,
					"head",
					[
						p,
						p
							.clone()
							.addScaledVector(d, l * 0.45)
							.add(V(0.03, -0.02, 0)),
						p
							.clone()
							.addScaledVector(d, l * 0.8)
							.add(V(0, 0.05, 0)),
						p
							.clone()
							.addScaledVector(d, l)
							.add(V(-0.02, 0.15, 0)),
					],
					0.075 * (1.2 - t),
					0.006,
					{ rings: 6, n: 13, seg: 7 },
				);
			}
			horn(
				s,
				"head",
				[
					V(-0.02, 0.02, 0.36 * k),
					V(0.3, -0.06, 0.58 * k),
					V(0.62, 0.02, 0.72 * k),
					V(0.86, 0.22, 0.76 * k),
				],
				0.085,
				0.006,
				{ rings: 9, n: 18, seg: 8 },
			);
			horn(
				s,
				"head",
				[
					V(0.0, -0.1, 0.3 * k),
					V(0.2, -0.22, 0.44 * k),
					V(0.44, -0.24, 0.52 * k),
				],
				0.06,
				0.005,
				{ rings: 6, n: 11, seg: 7 },
			);
		});
		// teeth, like what comes down from the roof of a cave and up from its floor
		s.both((k) => {
			s.of(M.bone, TOOTH);
			for (let i = 0; i < 12; i++) {
				const t = i / 11;
				const x = mix(-1.52, -0.42, t);
				const z = mix(0.105, 0.265, t) * k;
				const l =
					i === 1 || i === 5
						? 0.24
						: 0.085 + 0.055 * rnd() + (i % 3 === 0 ? 0.04 : 0);
				s.blade(
					"head",
					V(x, -0.075 + 0.02 * t, z),
					V(0.12, -1, 0.1 * k),
					V(-0.3, 0, k),
					l,
					0.052 + 0.02 * (l > 0.2 ? 1 : 0),
					0.55,
				);
				if (i < 11) {
					const m = i === 0 || i === 3 ? 0.22 : 0.08 + 0.05 * rnd();
					s.blade(
						"jaw",
						V(x + 0.05, -0.2, z * 0.92),
						V(0.06, 1, 0.12 * k),
						V(-0.3, 0, k),
						m,
						0.05,
						0.55,
					);
				}
			}
		});
		s.of(M.leather, 0x2a1210).block(
			"jaw",
			[-0.78, -0.215, 0],
			[0.95, 0.045, 0.13],
			[0, 0, 0.05],
			0.02,
		);
		s.of(M.ember, 0xffffff).egg(
			"head",
			[-0.16, -0.11, 0],
			[0.16, 0.085, 0.13],
			[0, 0, 0],
			0.02,
		);
		s.shift(0, 0).skin(0.05).shift(HX, HY);
		// eyes: a slot under the brow. When it is asleep there is nothing there
		s.both((k) => {
			const c = V(-0.605, 0.158, 0.272 * k);
			s.as(K.body, 0.55).of(M.lamp, 0xffc46a);
			s.face(
				"head",
				[
					V(-0.095, -0.028, -0.035 * k),
					V(-0.045, 0.014, -0.012 * k),
					V(0.055, 0.034, 0.012 * k),
					V(0.1, 0.022, 0.02 * k),
					V(0.045, -0.018, 0.012 * k),
					V(-0.035, -0.036, -0.012 * k),
				].map((o) => o.add(c)),
				2.4,
				V(-0.2, 0.05, k),
			);
			s.as(K.body)
				.of(M.lacquer, 0x020202)
				.face(
					"head",
					[
						V(-0.012, -0.036, 0.006 * k),
						V(-0.02, 0.0, 0.006 * k),
						V(-0.008, 0.03, 0.006 * k),
						V(0.004, 0.0, 0.006 * k),
					].map((o) => o.add(c)),
					1,
					V(-0.2, 0.05, k),
				);
		});
		s.shift(0, 0);
		// ---- wings. Laid out flat and open; `spread` folds them. On top they are
		// hillside, with grass on; underneath they are what they are
		s.both((k, n) => {
			const f = (p: THREE.Vector3) => V(p.x, p.y, p.z * k);
			const seg = (
				b: string,
				a: THREE.Vector3,
				z: THREE.Vector3,
				r0: number,
				r1: number,
			) => {
				const A = f(a);
				const B = f(z);
				s.rod(b, [A.x, A.y, A.z], [B.x, B.y, B.z], r0, r1, 0.03);
			};
			s.of(M.horn, HIDE2);
			seg(`wa${n}`, ROOT, ELB, 0.2, 0.13);
			seg(`wf${n}`, ELB, WRI, 0.13, 0.1);
			s.egg(
				`wf${n}`,
				[ELB.x, ELB.y, ELB.z * k],
				[0.17, 0.15, 0.17],
				[0, 0, 0],
				0.05,
			).egg(
				`f0${n}`,
				[WRI.x, WRI.y, WRI.z * k],
				[0.15, 0.13, 0.16],
				[0, 0, 0],
				0.05,
			);
			s.skin(0.072, () => V(0, 0, 1), 0.01, 0.03);
			FD.forEach((d, i) => {
				const w = f(WRI);
				const D = V(d.x, 0, d.z * k);
				const pts = [0, 0.33, 0.66, 1].map((t) =>
					w
						.clone()
						.addScaledVector(D, FING[i] * t)
						.add(V(0, 0.06 * Math.sin(t * 3.1), 0)),
				);
				s.of(M.horn, HIDE2);
				horn(s, `f${i}${n}`, pts, 0.092 - i * 0.008, 0.012, {
					rings: 3,
					n: 22,
					seg: 7,
					deep: 0.3,
				});
			});
			{
				const w = f(WRI);
				s.of(M.horn, HORN);
				horn(
					s,
					`wf${n}`,
					[
						w,
						w.clone().add(V(-0.22, 0.1, 0.1 * k)),
						w.clone().add(V(-0.44, 0.12, 0.24 * k)),
						w.clone().add(V(-0.62, 0.02, 0.36 * k)),
					],
					0.09,
					0.006,
					{ rings: 8, n: 16, seg: 8 },
				);
				const e = f(ELB);
				horn(
					s,
					`wa${n}`,
					[
						e,
						e.clone().add(V(0.2, 0.08, 0.1 * k)),
						e.clone().add(V(0.42, 0.04, 0.16 * k)),
					],
					0.07,
					0.006,
					{ rings: 5, n: 10, seg: 7 },
				);
			}
			// the skin between: panels that sag, ragged along the free edge
			const web = (
				S: number,
				C: number,
				at: (u: number, v: number) => THREE.Vector3,
				w: (u: number, v: number) => [string, number][],
				rag: (v: number) => number,
			) => {
				const ids: number[][] = [];
				const quad = (i: number, j: number, half = 0) => {
					const q = [
						ids[i][j],
						ids[i + 1][j],
						ids[i + 1][j + 1],
						ids[i][j + 1],
					];
					const f = k > 0 ? q : [...q].reverse();
					if (half) {
						s.faces(
							...(half > 0 ? [q[0], q[1], q[3]] : [q[0], q[2], q[3]]).sort(
								(x, y) => f.indexOf(x) - f.indexOf(y),
							),
						);
					} else {
						s.faces(f[0], f[1], f[2], f[0], f[2], f[3]);
					}
				};
				const id = (u: number, v: number) => {
					const p = f(at(u, v));
					const e = 0.03;
					const nn = V()
						.subVectors(
							f(at(Math.min(1, u + e), v)),
							f(at(Math.max(0, u - e), v)),
						)
						.cross(
							V().subVectors(
								f(at(u, Math.min(1, v + e))),
								f(at(u, Math.max(0, v - e))),
							),
						)
						.normalize();
					if (nn.y < 0) {
						nn.negate();
					}
					const c = hex(WEB).lerp(
						hex(0x3a4026),
						0.55 *
							smooth(
								0.35,
								0.9,
								0.5 +
									0.5 * Math.sin(p.x * 4.1 + p.z * 2.3) * Math.cos(p.z * 3.7),
							) *
							(1 - u * 0.6),
					);
					return s.point(
						p,
						nn,
						c,
						M.wing,
						0.6 + 0.4 * u,
						f(at(Math.min(1, u + 0.02), v))
							.sub(p)
							.normalize(),
						w(u, v).map(
							([b, q]) => [s.bone(b), q + 0.0001] as [number, number],
						),
					);
				};
				for (let i = 0; i <= S; i++) {
					ids.push(
						Array.from({ length: C + 1 }, (_, j) =>
							id((i / S) * rag(j / C), j / C),
						),
					);
				}
				for (let i = 0; i < S; i++) {
					for (let j = 0; j < C; j++) {
						if (i === S - 1) {
							if (rnd() < 0.35) {
								quad(i, j, 1);
							} else if (rnd() < 0.7) {
								quad(i, j, -1);
							}
							if (rnd() < 0.55) {
								continue;
							}
						}
						if (i > S * 0.55 && rnd() < 0.02) {
							continue;
						}
						quad(i, j);
					}
				}
			};
			for (let g = 0; g < 3; g++) {
				web(
					12,
					7,
					(u, v) => {
						const a = WRI.clone().addScaledVector(FD[g], FING[g] * u);
						const b = WRI.clone().addScaledVector(FD[g + 1], FING[g + 1] * u);
						return a
							.lerp(b, v)
							.add(
								V(
									0,
									-0.16 * Math.sin(Math.PI * v) * u +
										0.02 * Math.sin(v * 20 + u * 5) * u,
									0,
								),
							);
					},
					(_u, v) => [
						[`f${g}${n}`, 1 - v],
						[`f${g + 1}${n}`, v],
					],
					(v) =>
						0.985 -
						0.2 * Math.sin(Math.PI * v) ** 0.7 +
						0.035 * Math.sin(v * 31 + g * 2),
				);
			}
			const FL = V(1.75, 1.35, 0.44);
			const top = (v: number) =>
				v < 0.58
					? WRI.clone().lerp(ELB, v / 0.58)
					: ELB.clone().lerp(ROOT, (v - 0.58) / 0.42);
			const low = (v: number) =>
				WRI.clone().addScaledVector(FD[3], FING[3]).lerp(FL, v);
			web(
				12,
				10,
				(u, v) =>
					top(v)
						.lerp(low(v), u)
						.add(V(0, -0.14 * Math.sin(Math.PI * v) * u, 0)),
				(u, v) => {
					const l: [string, number][] = [];
					const a = 1 - u;
					if (v < 0.5) {
						l.push([`wf${n}`, a]);
					} else if (v < 0.66) {
						l.push(
							[`wf${n}`, a * (1 - (v - 0.5) / 0.16)],
							[`wa${n}`, a * ((v - 0.5) / 0.16)],
						);
					} else {
						l.push([`wa${n}`, a]);
					}
					l.push([`f3${n}`, u * (1 - v)], [v > 0.5 ? "belly" : "belly", u * v]);
					return l;
				},
				(v) =>
					0.98 - 0.42 * Math.sin(Math.PI * v) ** 0.8 + 0.05 * Math.sin(v * 26),
			);
		});
		// ---- what has grown on it
		PINES.forEach(([x, z, t], i) => {
			const at = V(x, 1.84, z);
			pine(s, `tree${i}`, at, t, rnd);
			s.of(M.earth, 0xffffff);
			for (let q = 0; q < 6; q++) {
				const a = q * 1.05 + rnd();
				s.blade(
					`tree${i}`,
					at.clone().add(V(Math.cos(a) * 0.03, -0.02, Math.sin(a) * 0.03)),
					V(Math.cos(a), -0.5, Math.sin(a)),
					V(0, 1, 0),
					0.16 + 0.1 * rnd(),
					0.1,
					0.6,
				);
			}
		});
		for (const [x, y, z, t] of [
			[-0.55, 1.78, -0.1, 0.95],
			[-0.8, 1.7, 0.22, 0.62],
			[0.45, 1.86, -0.42, 0.85],
			[1.05, 1.8, 0.38, 0.86],
			[1.15, 1.92, 0.02, 1.1],
			[1.72, 1.8, -0.3, 0.95],
			[2.35, 1.58, -0.1, 0.8],
			[2.6, 1.45, 0.16, 0.6],
			[2.45, 1.52, 0.3, 0.48],
		] as const) {
			pine(s, back(x), V(x, y, z), t, rnd);
		}
		pine(s, "tail0", V(2.95, 1.34, 0.02), 0.42, rnd);
		pine(s, "tail1", V(3.45, 1.26, -0.02), 0.34, rnd);
		pine(s, "neck1", V(-1.75, 1.92, 0.05), 0.38, rnd);
		pine(s, "neck0", V(-1.3, 1.86, -0.08), 0.52, rnd);
		moss(
			s,
			(p, n) =>
				n.y > 0.55 &&
				p.y > 1.2 &&
				p.x > -2.8 &&
				p.x < 4.4 &&
				Math.abs(p.z) < 1.0
					? 0.9
					: 0,
			0.122,
			rnd,
			0x39452a,
		);
		return s.build(34000);
	});
}
const FOLD = {
	a: V(0.7, 0.5, 0.5).normalize(),
	f: V(-0.93, 0.2, 0.2).normalize(),
	an: [-0.24, -0.46, -0.74, -1.08],
	z: [0.02, 0.08, 0.14, 0.18],
};
const OPEN = {
	a: V(0.34, 0.66, 0.62).normalize(),
	f: V(-0.5, 0.8, 0.34).normalize(),
	an: [2.25, 1.66, 1.02, 0.3],
	z: [0.2, 0.26, 0.3, 0.34],
};
const T = V();
const E = V();
const W = V();
const D = V();
const N = V();
const L0 = V();
const L1 = V();
const PO = V();
/**
 * Where the hinge of its jaw lies while somebody runs through it, and how high
 * the road is there.
 */
const ROAD = 1.34;
const MOUTH = new THREE.Vector3(-1.6, ROAD + 0.1, 0.84);
const FACE = new THREE.Quaternion();
const FE = new THREE.Euler();
export class Dragon extends Giant {
	private open = { R: 0, L: 0 };
	private ov = { R: 0, L: 0 };
	private lift = 0;
	private down = 1;
	private shed = 0;
	constructor() {
		super(J, model(), DRAGON, [0.42, 0.62, 0.95, 1.5, 3.2, 4.6], 3.0, {
			width: 10,
			height: 3,
			depth: 2.4,
		});
		this.ready();
	}
	get reaching() {
		return 0;
	}
	private spread(n: "R" | "L", o: number, lift: number) {
		const k = n === "R" ? 1 : -1;
		const p = this.p;
		const e = clamp(o, 0, 1.15);
		const roll = (v: THREE.Vector3) => {
			const c = Math.cos(lift);
			const q = Math.sin(lift);
			const y = v.y * c - v.z * q;
			const z = v.y * q + v.z * c;
			v.y = y;
			v.z = z;
			return v;
		};
		const early = smooth(0, 0.7, e) + Math.max(0, e - 1) * 0.5;
		const late = smooth(0.12, 1, e) + Math.max(0, e - 1) * 0.6;
		D.lerpVectors(FOLD.a, OPEN.a, early).normalize();
		roll(D);
		N.set(-0.7, 0.4, -0.3);
		aim(p, `wa${n}`, "chest", ROOT, D, N, A0, k);
		E.copy(ROOT).addScaledVector(D, ARM[0]);
		D.lerpVectors(FOLD.f, OPEN.f, late).normalize();
		roll(D);
		aim(p, `wf${n}`, "chest", E, D, N.set(0.5, 0.2, -0.9), F0, k);
		W.copy(E).addScaledVector(D, ARM[1]);
		L0.set(0, 0, 0);
		for (let i = 0; i < 4; i++) {
			const a = mix(FOLD.an[i], OPEN.an[i], late);
			D.set(
				Math.cos(a),
				Math.sin(a),
				mix(FOLD.z[i], OPEN.z[i], late),
			).normalize();
			roll(D);
			L1.set(-Math.sin(a), Math.cos(a), 0);
			N.crossVectors(L1, D).normalize();
			if (N.z > 0) {
				N.negate();
			}
			aim(p, `f${i}${n}`, "chest", W, D, N, FD[i], k);
		}
	}
	/** Its head is down across the road with its mouth open. */
	private gape = 0;
	private bit = false;
	protected way(how: string, s: State): Lane | null {
		return how === "climb" && s.noise > 0
			? {
					z: MOUTH.z + 0.98,
					up: [
						[-4.9, 0],
						[-3.2, ROAD],
						[-0.6, ROAD],
						[1.6, 0],
					],
					done: MOUTH.x + 0.1,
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
		const hungry = c(w.hungry);
		const huge = c(w.huge * 2);
		const iron = c(w.iron);
		const tiny = c(w.tiny);
		const deep = c(w.asleep);
		const cry =
			this.act_ === "notice" || this.act_ === "become" || this.act_ === "strain"
				? smooth(0, 0.5, this.at) * (1 - smooth(1.2, 2.2, this.at))
				: 0;
		const wake =
			c(
				Math.max(
					this.up,
					loud,
					hungry,
					burn,
					0.95 * ice,
					0.85 * huge,
					0.45 * kind,
				),
			) *
			(1 - deep);
		const breath = Math.sin(t * 0.9);
		this.skin.uLamp.value =
			0.12 + 0.88 * smooth(0.25, 0.7, wake) * (1 - 0.35 * kind);
		this.shed +=
			(smooth(0.3, 0.9, wake) - this.shed) *
			(dt ? 1 - Math.exp(-dt * 2.2 * slow) : 1);
		// ---- how far it has got up: haunches first, like anything that heavy,
		// then the chest
		const back = smooth(0.0, 0.55, wake) * (1 - 0.8 * kind);
		const front = smooth(0.25, 1, wake) * (1 - 0.95 * kind);
		const low = -0.62 + 0.02 * breath * (1 - wake);
		this.down = 1 - front;
		p.m(
			"belly",
			0,
			mix(low, 0.05, (back + front) / 2) -
				0.1 * iron -
				0.1 * wet -
				0.3 * this.crouch -
				0.16 * hungry +
				0.015 * breath * wake,
			0,
		).r(
			"belly",
			0,
			0,
			-0.14 * (front - back) - 0.1 * loud + 0.12 * hungry - 0.06 * huge,
		);
		this.lift = front;
		const heave = 1 + 0.018 * breath + 0.05 * loud;
		p.b("belly").scale.set(1, heave, heave);
		// ---- the neck
		const S = [
			[0.62, 0.1, -0.12, -0.1, -0.06, -0.38],
			/* up */ [-0.85, -0.42, 0.02, 0.42, 0.5, 0.42],
			/* loud */ [-1.02, -0.5, -0.2, 0.1, 0.28, 0.28],
			/* hungry */ [-0.1, -0.22, 0.08, 0.3, 0.22, -0.2],
			/* kind */ [0.42, 0.22, 0.02, -0.12, -0.18, -0.34],
			/* wet */ [0.1, 0.12, 0.22, 0.26, 0.22, 0.05],
			/* burn */ [-0.7, -0.62, -0.22, 0.3, 0.52, 0.5],
			/* ice */ [-0.62, -0.5, -0.2, 0.26, 0.44, 0.3],
			/* huge */ [-0.95, -0.4, 0.05, 0.42, 0.52, 0.55],
		];
		const q = [
			1 - wake,
			0,
			loud,
			hungry * (1 - loud),
			kind * (1 - loud),
			wet * 0.6,
			burn * (1 - loud) * (1 - hungry),
			ice,
			huge * 0.6 * (1 - loud) * (1 - kind),
		];
		let sum = 0;
		for (const v of q) {
			sum += v;
		}
		q[1] = Math.max(0, 1 - sum);
		sum += q[1];
		const y = this.look.x * wake;
		const u = -this.look.y * wake;
		for (let i = 0; i < 6; i++) {
			let z = 0;
			for (let m = 0; m < 9; m++) {
				z += (S[m][i] * q[m]) / sum;
			}
			z +=
				0.03 * Math.sin(t * 0.8 - i * 0.6) * wake +
				u * (i === 5 ? 0.45 : 0.08) -
				0.06 * cry * (i < 3 ? 1 : -0.6);
			this.turn(
				i < 5 ? `neck${i}` : "head",
				0.03 * Math.sin(t * 0.5 + i) * wake,
				y * (i < 5 ? 0.12 : 0.3) +
					(1 - wake) * [0.1, 0.1, 0.06, 0, 0, 0][i] -
					deep * [0.55, 0.62, 0.62, 0.55, 0.45, 0.3][i] +
					hungry * 0.1 * Math.sin(t * 1.2) * (i / 5),
				z,
			);
		}
		this.turn(
			"jaw",
			0,
			0,
			clamp(
				0.03 +
					0.78 * loud +
					0.66 * hungry * (0.75 + 0.25 * Math.sin(t * 1.6)) +
					0.55 * burn +
					0.52 * ice +
					0.34 * cry * wake +
					0.1 * wake * (1 - kind) +
					0.3 * huge * (1 - kind) +
					0.03 * breath,
				0,
				0.95,
			),
		);
		if (tiny) {
			p.b("head").scale.setScalar(1 + 0.35 * tiny);
		}
		if (huge) {
			p.b("head").scale.setScalar(1 - 0.12 * huge);
		}
		{
			const on =
				this.passing === 1 || (this.passing === 2 && this.passed < 0.5) ? 1 : 0;
			this.gape +=
				(on - this.gape) * (dt ? 1 - Math.exp(-dt * (on ? 7 : 3.2)) : 1);
			if (this.passing !== 2) {
				this.bit = false;
			} else if (!this.bit && this.passed > 0.12) {
				this.bit = true;
				this.play(0.8);
				this.stamp(0.6, MOUTH.x, MOUTH.z + 1);
			}
		}
		if (this.gape > 0.01) {
			this.turn(
				"jaw",
				0,
				0,
				this.passing === 2
					? 0.02
					: 0.4 + 0.88 * this.gape + 0.03 * Math.sin(t * 6) * loud,
			);
		}
		// ---- the tail: round behind it when it sleeps, up and over when it does
		// not
		for (let i = 0; i < 7; i++) {
			this.turn(
				`tail${i}`,
				0,
				mix(-0.42 - 0.12 * deep, 0.1 * Math.sin(t * 0.7 - i * 0.7), wake) *
					(kind > 0.5 ? 0.6 : 1),
				mix(
					i ? 0.0 : -0.28,
					i < 2 ? 0.02 : 0.24 + 0.05 * Math.sin(t * 0.9 - i * 0.6),
					wake * (1 - kind * 0.5),
				) +
					0.12 * loud * (i > 1 ? 1 : 0) -
					wet * 0.1,
			);
		}
		// ---- the wings
		for (const n of ["R", "L"] as const) {
			const k = n === "R" ? 1 : -1;
			const to =
				Math.max(
					loud * 1.0,
					0.62 * hungry,
					0.88 * burn,
					0.42 * ice,
					0.8 * huge * (1 - kind),
					0.3 * wake * (1 - kind) * (1 - wet),
					0.3 * cry,
					kind * (k < 0 ? 0.85 : 0.05),
					/* asleep, the far one stands up out of the hill like a torn sail: a hill has no such thing */ k <
						0
						? 0.62 * (1 - wake)
						: 0,
				) *
				(1 - 0.8 * iron) *
				(1 - 0.7 * wet);
			if (dt === 0) {
				this.open[n] = to;
				this.ov[n] = 0;
			}
			const h = Math.min(dt, 0.05);
			const st = Math.max(1, Math.ceil(h / 0.009));
			for (let i = 0; i < st; i++) {
				this.ov[n] +=
					((to - this.open[n]) * 26 * slow -
						this.ov[n] * 5.4 * Math.sqrt(slow)) *
					(h / st);
				this.open[n] += this.ov[n] * (h / st);
			}
			this.spread(
				n,
				this.open[n] + 0.02 * Math.sin(t * 0.8 + k) * wake,
				0.1 * Math.sin(t * 1.5) * loud +
					0.06 * Math.sin(t * 0.9) * wake +
					(kind && k < 0 ? 0.35 * kind : 0) +
					(k < 0 ? 0.42 : 0.1) * (1 - wake),
			);
		}
		// ---- the trees that will not hold: the bigger ones go over as it gets up
		for (let i = 0; i < PINES.length; i++) {
			const g = smooth(i * 0.12, i * 0.12 + 0.55, this.shed) * (1 - tiny);
			const s = i % 2 ? -1 : 1;
			p.r(`tree${i}`, s * 1.75 * g * g, 0, 0.5 * g * (i % 3 ? 1 : -1)).m(
				`tree${i}`,
				0,
				-0.35 * g ** 3,
				s * 0.95 * g ** 2,
			);
			p.b(`tree${i}`).scale.setScalar(1 - 0.985 * smooth(0.82, 1, g));
		}
		if (this.wear) {
			this.wear.breath +=
				((1 - Math.min(1, this.gape * 3)) *
					(0.9 * loud * (0.55 + 0.45 * Math.sin(t * 1.9)) +
						0.55 * hungry +
						0.35 * cry +
						0.22 * (1 - wake) * (0.5 + 0.5 * breath)) -
					this.wear.breath) *
				(1 - Math.exp(-dt * 5));
			this.wear.aim(-1.5 - 0.8 * loud, 0.35 + 0.5 * loud, 0, 0.8);
			if (
				loud > 0.5 &&
				this.since.noise !== undefined &&
				this.since.noise > 0.9 &&
				this.since.noise - dt / slow <= 0.9
			) {
				this.play(1);
				this.stamp(0.8, -0.8, 0.8);
			}
		}
	}
	protected after() {
		const p = this.p;
		const f = this.lift;
		const g = this.gape;
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			T.set(mix(-1.02, -0.72, f), 0.24, mix(1.04, 0.86, f) * k);
			p.reach(`sh${n}`, `el${n}`, `wr${n}`, T, PO.set(1, 0.5, 0.5 * k), 1.25);
			T.set(mix(1.78, 2.05, f), mix(0.22, 0.34, f), mix(1.08, 0.86, f) * k);
			p.reach(`th${n}`, `kn${n}`, `ho${n}`, T, PO.set(-1, 0.6, 0.5 * k), 1.25);
			const a = -0.75 * (1 - f);
			p.b(`ho${n}`).rotateZ(a);
			p.b(`ft${n}`).rotateZ(-a);
		}
		// the head lies on the ground, neither in it nor over it
		if (g > 0.02) {
			FACE.setFromEuler(
				FE.set(0, 1.02, this.passing === 2 ? -0.1 : -0.6, "YZX"),
			);
			bend(
				p,
				["neck0", "neck1", "neck2", "neck3", "neck4"],
				"head",
				MOUTH,
				FACE,
				smooth(0, 1, g),
			);
			if (g > 0.3) {
				return;
			}
		}
		const lie = this.wear
			? Math.max(
					1 -
						clamp(
							this.up +
								this.wear.w.loud +
								this.wear.w.hungry +
								this.wear.w.burn +
								this.wear.w.ice +
								this.wear.w.huge * 2,
						),
					clamp(this.wear.w.kind),
				)
			: 1;
		const low = this.lowest(["head", "jaw"]);
		const b = p.b("neck0");
		if (low < 0.02 || lie > 0.3) {
			const from = b.rotation.z;
			let lo = -0.9;
			let hi = 0.7;
			for (let i = 0; i < 9; i++) {
				const m = (lo + hi) / 2;
				b.rotation.z = from + m;
				if (this.lowest(["head", "jaw"]) > 0.02) {
					lo = m;
				} else {
					hi = m;
				}
			}
			b.rotation.z =
				from +
				(low < 0.02 ? Math.min(0, lo) + Math.max(0, lo) * lie : lo * lie);
		}
	}
}
