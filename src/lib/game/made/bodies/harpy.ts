// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The harpy. She was a letter nobody should have sent. It was folded, and
 * folded again, until every edge on it would cut, and it has been going from
 * house to house ever since, reading itself out.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { Giant, type Lane } from "./giant";
import { aim, hex, horn, mix, V } from "./lay";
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

const SH = V(-0.02, 2.06, 0.21);
const ARM = [0.52, 0.72, 0.62];
const N1 = 5;
const N2 = 6;
const NB = N1 + N2;
const LEN = (g: number) => mix(0.85, 2.2, Math.sin((g / (NB - 1)) * 1.45));
const WIDE = (g: number) => mix(0.2, 0.145, g / (NB - 1));
const wing = (n: "R" | "L", k: number): Joint[] => [
	{ name: `wa${n}`, at: [SH.x, SH.y, SH.z * k], up: "chest" },
	{ name: `wf${n}`, at: [SH.x, SH.y, (SH.z + ARM[0]) * k], up: "chest" },
	{
		name: `wh${n}`,
		at: [SH.x, SH.y, (SH.z + ARM[0] + ARM[1]) * k],
		up: "chest",
	},
	...Array.from(
		{ length: NB },
		(_, g): Joint => ({
			name: `b${g}${n}`,
			at: [0.6, 0.6 + g * 0.18, (2.4 + g * 0.05) * k],
			up: "chest",
		}),
	),
];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "hips", at: [0.16, 1.44, 0], up: "root" },
	{ name: "chest", at: [0.06, 1.72, 0], up: "hips" },
	{ name: "neck", at: [-0.06, 2.16, 0], up: "chest" },
	{ name: "head", at: [-0.15, 2.36, 0], up: "neck" },
	{ name: "jaw", at: [-0.17, 2.31, 0], up: "head" },
	...[0, 1, 2, 3].map(
		(i): Joint => ({
			name: `lock${i}`,
			at: [0.02 + i * 0.34, 2.5 - i * 0.05, 0],
			up: i ? `lock${i - 1}` : "head",
		}),
	),
	{ name: "tail", at: [0.32, 1.42, 0], up: "hips" },
	{ name: "sash", at: [0.05, 1.42, 0], up: "hips" },
	{ name: "sash1", at: [0.06, 1.05, 0], up: "sash" },
	...wing("R", 1),
	...wing("L", -1),
	...(["R", "L"] as const).flatMap((n): Joint[] => {
		const k = n === "R" ? 1 : -1;
		return [
			{ name: `thigh${n}`, at: [0.16, 1.4, 0.12 * k], up: "hips" },
			{ name: `shin${n}`, at: [-0.06, 1.02, 0.16 * k], up: `thigh${n}` },
			{ name: `hock${n}`, at: [0.14, 0.56, 0.17 * k], up: `shin${n}` },
			{ name: `foot${n}`, at: [0.02, 0.12, 0.17 * k], up: `hock${n}` },
			{ name: `claw${n}`, at: [-0.06, 0.09, 0.17 * k], up: `foot${n}` },
			{ name: `spur${n}`, at: [0.09, 0.09, 0.17 * k], up: `foot${n}` },
		];
	}),
];
export const HARPY: Nature = {
	noun: "harpy",
	state: { size: -1, heat: 0, noise: 1, heart: 0, body: 0, water: 0 },
	kg: 42,
	plates: 200,
	folds: 440,
	chains: [
		{ name: "neck", joints: ["neck", "head"], stiff: 220, damp: 0.6 },
		{ name: "jaw", joints: ["jaw"], stiff: 900, damp: 0.7 },
		{
			name: "hair",
			joints: ["lock0", "lock1", "lock2", "lock3"],
			stiff: 30,
			damp: 0.34,
		},
		{ name: "tail", joints: ["tail"], stiff: 70, damp: 0.45 },
		{ name: "sash", joints: ["sash", "sash1"], stiff: 26, damp: 0.28 },
		...["R", "L"].flatMap((n) => [
			{
				name: `leg ${n}`,
				joints: [`thigh${n}`, `shin${n}`, `hock${n}`, `foot${n}`],
				stiff: 70,
				damp: 0.5,
			},
			{
				name: `claws ${n}`,
				joints: [`claw${n}`, `spur${n}`],
				stiff: 260,
				damp: 0.6,
			},
		]),
	],
	soles: [
		{ bone: "footR", at: [-0.1, 0.02, 0.17], half: [0.24, 0.16] },
		{ bone: "footL", at: [-0.1, 0.02, -0.17], half: [0.24, 0.16] },
	],
	mouth: { bone: "head", at: [-0.4, 2.26, 0], dir: [-1, -0.1, 0] },
};
const DARK = 0x1b1e25;
const EDGE = 0x565c66;
const SKIN = 0x4a4a50;
const BONE = 0xd6ccb2;
const SCALE = 0x6a5636;
const CLAW = 0x121113;
const SHEET = 0xe6e0cf;
function model(): THREE.BufferGeometry {
	return shaped("harpy", () => {
		const s = new Sculpt(J);
		const rnd = rng(307);
		// ---- a body with nothing on it that isn't needed: keel, ribs, a waist you
		// could close your hands round
		s.of(M.feather, DARK)
			.egg("chest", [0.02, 1.92, 0], [0.185, 0.25, 0.205], [0, 0, 0.2], 0.1)
			.egg("chest", [-0.09, 1.86, 0], [0.13, 0.2, 0.13], [0, 0, 0.25], 0.08)
			.rod("chest", [0.05, 1.74, 0], [0.15, 1.5, 0], 0.12, 0.108, 0.08)
			.egg("hips", [0.17, 1.43, 0], [0.165, 0.15, 0.175], [0, 0, 0], 0.08)
			.rod("neck", [-0.05, 2.1, 0], [-0.14, 2.34, 0], 0.085, 0.066, 0.08);
		s.both((k, n) => {
			s.egg(
				"chest",
				[0.0, 2.05, 0.18 * k],
				[0.13, 0.11, 0.11],
				[0, 0, 0],
				0.08,
			).rod(
				`thigh${n}`,
				[0.16, 1.4, 0.12 * k],
				[-0.06, 1.02, 0.16 * k],
				0.135,
				0.07,
				0.06,
			);
		});
		s.of(M.horn, SCALE);
		s.both((k, n) => {
			s.rod(
				`shin${n}`,
				[-0.06, 1.03, 0.16 * k],
				[0.14, 0.56, 0.17 * k],
				0.062,
				0.04,
				0.04,
			)
				.egg(
					`hock${n}`,
					[0.14, 0.56, 0.17 * k],
					[0.056, 0.056, 0.05],
					[0, 0, 0],
					0.02,
				)
				.rod(
					`hock${n}`,
					[0.14, 0.55, 0.17 * k],
					[0.02, 0.12, 0.17 * k],
					0.04,
					0.044,
					0.02,
				)
				.egg(
					`foot${n}`,
					[0.02, 0.095, 0.17 * k],
					[0.075, 0.055, 0.065],
					[0, 0, 0],
					0.02,
				);
			for (const t of [-1, 0, 1]) {
				const a = t * 0.55;
				const d = V(-Math.cos(a), 0, Math.sin(a) * k);
				const q = V(-0.03, 0.09, 0.17 * k);
				const e = q.clone().addScaledVector(d, 0.17);
				const f = q.clone().addScaledVector(d, 0.32).setY(0.075);
				s.rod(
					`claw${n}`,
					q.toArray() as never as P3,
					e.toArray() as never as P3,
					0.042,
					0.036,
					0.015,
				)
					.rod(
						`claw${n}`,
						e.toArray() as never as P3,
						f.toArray() as never as P3,
						0.036,
						0.03,
						0.012,
					)
					.egg(
						`claw${n}`,
						e.toArray() as never as P3,
						[0.042, 0.042, 0.04],
						[0, 0, 0],
						0.012,
					);
			}
			s.rod(
				`spur${n}`,
				[0.05, 0.09, 0.17 * k],
				[0.2, 0.075, 0.17 * k],
				0.04,
				0.03,
				0.015,
			);
		});
		const run = (p: THREE.Vector3, n: THREE.Vector3) => {
			const f = V(p.y > 2.1 ? 0.7 : 0.25, -1, 0);
			f.addScaledVector(n, -f.dot(n));
			return f.lengthSq() < 0.01 ? V(1, 0, 0) : f.normalize();
		};
		s.skin(0.028, run, 0.002, 0.05);
		s.both((k, n) => {
			s.of(M.horn, CLAW);
			for (const t of [-1, 0, 1]) {
				const a = t * 0.55;
				const d = V(-Math.cos(a), 0, Math.sin(a) * k);
				const q = V(-0.03, 0.082, 0.17 * k).addScaledVector(d, 0.31);
				const l = t ? 0.19 : 0.24;
				horn(
					s,
					`claw${n}`,
					[
						q,
						q
							.clone()
							.addScaledVector(d, l * 0.45)
							.add(V(0, 0.035, 0)),
						q
							.clone()
							.addScaledVector(d, l * 0.85)
							.add(V(0, -0.005, 0)),
						q
							.clone()
							.addScaledVector(d, l)
							.add(V(0, -0.085, 0)),
					],
					0.036,
					0.003,
					{ rings: 3, n: 12, seg: 7, deep: 0.04 },
				);
			}
			const q = V(0.19, 0.078, 0.17 * k);
			horn(
				s,
				`spur${n}`,
				[
					q,
					q.clone().add(V(0.1, 0.03, 0)),
					q.clone().add(V(0.18, -0.02, 0)),
					q.clone().add(V(0.2, -0.09, 0)),
				],
				0.036,
				0.003,
				{ rings: 3, n: 11, seg: 7, deep: 0.04 },
			);
			s.of(M.horn, 0x7d683f);
			for (let i = 0; i < 10; i++) {
				const t = i / 10;
				s.hued(hex(SCALE).multiplyScalar(0.8 + 0.6 * rnd())).block(
					`hock${n}`,
					[0.115 - 0.125 * t - 0.012, 0.52 - 0.38 * t, 0.17 * k],
					[0.022, 0.034, 0.066],
					[0, 0, -0.27],
					0.007,
				);
			}
		});
		// ---- small feathers, like slates, each with a pale edge; ruffs of them
		// where the paper begins
		type Spot = {
			p: THREE.Vector3;
			n: THREE.Vector3;
			c: THREE.Color;
			w: [number, number][];
			f: THREE.Vector3;
		};
		const spots = [...s.spots((p) => p.y > 0.98)] as Spot[];
		for (let i = spots.length - 1; i > 0; i--) {
			const j = Math.floor(rnd() * (i + 1));
			[spots[i], spots[j]] = [spots[j], spots[i]];
		}
		const grid = new Set<string>();
		const edge = hex(EDGE);
		for (const q of spots) {
			if (q.c.r > 0.05 && q.p.y < 1.04) {
				continue;
			}
			const l = q.p.y > 2.12 ? 0.1 : q.p.y < 1.3 ? 0.15 : 0.13;
			const g = l * 0.46;
			const key = `${Math.round(q.p.x / g)},${Math.round(q.p.y / g)},${Math.round(q.p.z / g)}`;
			if (grid.has(key)) {
				continue;
			}
			grid.add(key);
			const d = q.f.clone().addScaledVector(q.n, 0.18 + 0.1 * rnd());
			s.as(K.hair, rnd())
				.of(M.feather, 0)
				.hued(hex(DARK).multiplyScalar(0.7 + 0.8 * rnd()))
				.feather("chest", q.p, d, q.n, l * (0.9 + 0.4 * rnd()), l * 0.66, {
					tip: edge,
					curl: 0.12,
					n: 4,
					weights: q.w,
					roof: 0.1,
					blunt: 0.5,
				});
		}
		for (let i = 0; i < 34; i++) {
			const a = (i / 34) * Math.PI * 2;
			const o = V(-Math.cos(a), 0, Math.sin(a));
			s.as(K.hair, rnd())
				.of(M.feather, 0)
				.hued(hex(0x0d0f13).multiplyScalar(0.8 + rnd()))
				.blade(
					"neck",
					V(-0.05, 2.13, 0).addScaledVector(o, 0.085),
					o.clone().add(V(0, 0.55 + 0.5 * rnd(), 0)),
					V(0, 1, 0),
					0.17 + 0.1 * rnd(),
					0.055,
					0.25,
				);
		}
		s.as(K.body);
		// ---- the face: a skull that belonged to something else, worn low, and
		// under it her own mouth
		s.of(M.leather, SKIN)
			.egg("head", [-0.14, 2.42, 0], [0.105, 0.125, 0.092], [0, 0, 0.1], 0.04)
			.egg("head", [-0.205, 2.355, 0], [0.06, 0.05, 0.055], [0, 0, 0], 0.03)
			.egg(
				"head",
				[-0.215, 2.318, 0],
				[0.066, 0.03, 0.052],
				[0, 0, 0.05],
				0.012,
				true,
			);
		s.skin(0.017, () => V(0, -1, 0), 0, 0.02);
		s.of(M.leather, SKIN)
			.rod(
				"jaw",
				[-0.12, 2.325, 0.052],
				[-0.232, 2.268, 0.02],
				0.022,
				0.02,
				0.012,
			)
			.rod(
				"jaw",
				[-0.12, 2.325, -0.052],
				[-0.232, 2.268, -0.02],
				0.022,
				0.02,
				0.012,
			)
			.egg("jaw", [-0.236, 2.264, 0], [0.028, 0.024, 0.032], [0, 0, 0], 0.015)
			.egg("jaw", [-0.18, 2.283, 0], [0.05, 0.014, 0.04], [0, 0, 0.3], 0.012);
		s.skin(0.014, () => V(0, -1, 0), 0, 0.02);
		s.of(M.pitch, 0x080405).block(
			"head",
			[-0.185, 2.318, 0],
			[0.09, 0.02, 0.075],
			[0, 0, 0],
			0.006,
		);
		s.of(M.bone, 0xe2d8bd);
		for (const k of [1, -1]) {
			for (let i = 0; i < 6; i++) {
				const t = i / 5;
				const x = mix(-0.262, -0.165, t);
				const z = mix(0.01, 0.05, Math.sqrt(t)) * k;
				s.blade(
					"head",
					V(x, 2.334, z),
					V(-0.05, -1, 0),
					V(-0.4, 0, k),
					i === 2 ? 0.042 : 0.022 + 0.006 * rnd(),
					0.018,
					0.5,
				).blade(
					"jaw",
					V(x + 0.018, 2.288 + 0.012 * t, z * 0.85),
					V(0, 1, 0),
					V(-0.4, 0, k),
					0.02,
					0.016,
					0.5,
				);
			}
		}
		s.of(M.mask, BONE)
			.egg("head", [-0.165, 2.5, 0], [0.165, 0.115, 0.122], [0, 0, 0.16], 0.03)
			.rod("head", [-0.27, 2.47, 0], [-0.52, 2.375, 0], 0.072, 0.034, 0.03)
			.rod("head", [-0.52, 2.375, 0], [-0.6, 2.285, 0], 0.034, 0.01, 0.03);
		s.both((k) => {
			s.egg(
				"head",
				[-0.265, 2.49, 0.088 * k],
				[0.052, 0.042, 0.05],
				[0, 0.4 * k, 0.2],
				0.015,
				true,
			)
				.rod(
					"head",
					[-0.34, 2.525, 0.05 * k],
					[-0.16, 2.575, 0.108 * k],
					0.022,
					0.026,
					0.02,
				)
				.egg(
					"head",
					[-0.46, 2.415, 0.034 * k],
					[0.034, 0.011, 0.02],
					[0, 0, 0.36],
					0.01,
					true,
				);
		});
		s.slab(
			"head",
			[-0.2, 2.3, 0],
			[0.2, 0.1, 0.2],
			[0, 0, 0.1],
			0.02,
			0.03,
			true,
		);
		s.skin(0.015, () => V(1, 0, 0), 0.001, 0.015);
		s.both((k) => {
			s.as(K.body, 0.35).of(M.lamp, 0xfff0c8);
			const c = V(-0.272, 2.488, 0.07 * k);
			s.face(
				"head",
				[
					V(-0.018, -0.006, 0),
					V(-0.004, 0.009, 0),
					V(0.017, 0.008, 0),
					V(0.012, -0.006, 0),
				].map((o) => o.add(c)),
				2.4,
				V(-0.35, 0, k),
			);
			s.as(K.body);
		});
		// ---- paper. A blade of it: one sheet, creased down the middle, its end
		// cut off slantwise with a knife. It is printed on both sides, and none of
		// it is good news
		const knife = (
			b: string,
			root: THREE.Vector3,
			d: THREE.Vector3,
			up: THREE.Vector3,
			long: number,
			wide: number,
			o: { slant?: number; roof?: number; stain?: number; nick?: number } = {},
		) => {
			const S = V().crossVectors(d, up).normalize();
			const U = V().crossVectors(S, d).normalize();
			const roof = o.roof ?? 0.3;
			const sl = o.slant ?? 0.9;
			const off = rnd() * 40;
			const W: [number, number][] = [[s.bone(b), 1]];
			const N = 7;
			for (const side of [1, -1]) {
				const n = U.clone()
					.addScaledVector(S, side * roof)
					.normalize();
				let a = -1;
				let bb = -1;
				for (let i = 0; i <= N; i++) {
					const t = i / N;
					const w = wide * 0.5 * (0.34 + 0.66 * Math.min(1, t * 3.2));
					const reach =
						long + (side > 0 ? sl : -sl) * wide * 0.5 * (i === N ? 1 : 0);
					const bow = -0.05 * long * t * t;
					const m = root
						.clone()
						.addScaledVector(d, long * t)
						.addScaledVector(U, bow);
					const bite = o.nick && i === o.nick && side > 0 ? 0.55 : 1;
					const e = root
						.clone()
						.addScaledVector(d, i === N ? reach : long * t)
						.addScaledVector(S, side * w * bite)
						.addScaledVector(U, -w * roof + bow);
					const c = hex(SHEET).multiplyScalar(
						(side > 0 ? 0.92 : 0.74) * (0.92 + 0.1 * rnd()),
					);
					if (o.stain) {
						c.lerp(hex(0x2a1c18), o.stain * smooth(0.45, 1, t));
					}
					const A = s.point(
						m,
						n,
						c,
						M.paper,
						i % 7 ? 0.62 : 0.3,
						V(off + long * t, side * 0.004, 0),
						W,
					);
					const B = s.point(
						e,
						n,
						c,
						M.paper,
						0.19,
						V(off + long * t, side * w, 0),
						W,
					);
					if (i) {
						if (side > 0) {
							s.faces(a, bb, B, a, B, A);
						} else {
							s.faces(a, B, bb, a, A, B);
						}
					}
					a = A;
					bb = B;
				}
			}
		};
		s.both((k, n) => {
			const z = (a: number) => (SH.z + a) * k;
			s.of(M.feather, DARK)
				.rod(
					`wa${n}`,
					[SH.x, SH.y, z(0)],
					[SH.x, SH.y, z(ARM[0])],
					0.075,
					0.052,
					0.02,
				)
				.rod(
					`wf${n}`,
					[SH.x, SH.y, z(ARM[0])],
					[SH.x, SH.y, z(ARM[0] + ARM[1])],
					0.05,
					0.036,
					0.02,
				)
				.rod(
					`wh${n}`,
					[SH.x, SH.y, z(ARM[0] + ARM[1])],
					[SH.x, SH.y, z(ARM[0] + ARM[1] + ARM[2])],
					0.036,
					0.016,
					0.02,
				);
			s.skin(0.024, () => V(0, 0, k), 0, 0.02);
			s.of(M.horn, CLAW);
			horn(
				s,
				`wh${n}`,
				[
					V(SH.x, SH.y, z(ARM[0] + ARM[1])),
					V(SH.x - 0.09, SH.y + 0.03, z(ARM[0] + ARM[1] + 0.03)),
					V(SH.x - 0.19, SH.y + 0.01, z(ARM[0] + ARM[1] + 0.09)),
					V(SH.x - 0.25, SH.y - 0.07, z(ARM[0] + ARM[1] + 0.12)),
				],
				0.036,
				0.003,
				{ rings: 3, n: 11, seg: 7 },
			);
			for (const [b, a, l] of [
				[`wa${n}`, 0, ARM[0]],
				[`wf${n}`, ARM[0], ARM[1]],
				[`wh${n}`, ARM[0] + ARM[1], ARM[2] * 0.7],
			] as const) {
				for (let r = 0; r < 3; r++) {
					for (let i = 0; i < 8; i++) {
						s.as(K.hair, rnd())
							.of(M.feather, 0)
							.hued(hex(DARK).multiplyScalar(0.7 + 0.8 * rnd()))
							.feather(
								b,
								V(
									SH.x - 0.05 + r * 0.035,
									SH.y + 0.045 - r * 0.004,
									z(a + (l * (i + 0.5 * (r % 2))) / 8),
								),
								V(1, 0.05, 0),
								V(0, 1, 0),
								0.12,
								0.085,
								{ tip: edge, n: 3, curl: 0.2 },
							);
					}
				}
			}
			s.as(K.body);
			for (let g = 0; g < NB; g++) {
				const b = `b${g}${n}`;
				const at = V(...J[s.bone(b)].at);
				s.part(`blade ${n}`, b, 9, () => {
					knife(b, at, V(1, 0, 0), V(0, 1, 0), LEN(g), WIDE(g), {
						slant: 2.3 * k,
						stain: g > 7 ? 0.35 : g % 4 === 1 ? 0.18 : 0,
						nick: g === 3 || g === 6 ? 5 : 0,
					});
					knife(
						b,
						at.clone().add(V(0.02, 0.018, 0.045 * k)),
						V(1, 0.012, 0.05 * k),
						V(0, 1, 0),
						LEN(g) * 0.56,
						WIDE(g) * 0.92,
						{ slant: 1.8 * k },
					);
					knife(
						b,
						at.clone().add(V(0.01, 0.032, -0.03 * k)),
						V(1, 0.02, -0.04 * k),
						V(0, 1, 0),
						LEN(g) * 0.3,
						WIDE(g) * 0.9,
						{ slant: 1.8 * k },
					);
				});
			}
		});
		// a crown of it, a tail of it, and a sash of what is left
		for (let i = 0; i < 7; i++) {
			const a = (i - 3) * 0.3;
			s.part("crest", "head", 9, () =>
				knife(
					"head",
					V(-0.1, 2.575, (i - 3) * 0.022),
					V(0.72, 0.68 - Math.abs(i - 3) * 0.1, Math.sin(a) * 0.9).normalize(),
					V(-0.6, 0.7, 0),
					0.62 - Math.abs(i - 3) * 0.075,
					0.085,
					{ slant: i < 3 ? -2.4 : 2.4, roof: 0.4 },
				),
			);
		}
		for (let i = 0; i < 7; i++) {
			const a = (i - 3) * 0.21;
			s.part("tail blade", "tail", 9, () =>
				knife(
					"tail",
					V(0.3, 1.42 - 0.006 * i, (i - 3) * 0.035),
					V(Math.cos(a), -0.42, Math.sin(a)).normalize(),
					V(0.3, 1, 0),
					1.02 - Math.abs(i - 3) * 0.1,
					0.17,
					{ slant: i < 3 ? -2.2 : 2.2, stain: i % 2 ? 0.15 : 0 },
				),
			);
		}
		for (let i = 0; i < 9; i++) {
			const a = (i / 9) * Math.PI * 2;
			const o = V(-Math.cos(a), 0, Math.sin(a));
			const l = 0.42 + 0.34 * rnd();
			knife(
				i % 3 === 0 ? "sash1" : "sash",
				V(0.15, i % 3 === 0 ? 1.3 : 1.46, 0).addScaledVector(o, 0.165),
				V(o.x * 0.18, -1, o.z * 0.18).normalize(),
				o,
				l,
				0.085,
				{ slant: 0.7, roof: 0.15, stain: 0.3 * rnd() },
			);
		}
		// ---- hair, black, and far too much of it
		for (let i = 0; i < 90; i++) {
			const q = Math.floor(rnd() * 3.6);
			const b = `lock${q}`;
			const j = J[s.bone(b)].at;
			const a = (rnd() - 0.5) * 2.4;
			const z = Math.sin(a) * (0.1 + 0.02 * q);
			const y = Math.cos(a) * 0.055;
			s.as(K.hair, rnd())
				.of(M.fur, 0)
				.hued(hex(0x0c0d11).multiplyScalar(0.8 + 1.4 * rnd()))
				.blade(
					b,
					V(j[0] - 0.05, j[1] + y, z),
					V(1, -0.1 - 0.18 * rnd(), z * (0.6 + rnd())),
					V(0, 1, 0),
					0.55 + 0.35 * rnd(),
					0.07,
					0.2,
					q < 3
						? [
								[s.bone(b), 0.6],
								[s.bone(`lock${q + 1}`), 0.4],
							]
						: undefined,
				);
		}
		s.as(K.body);
		return s.build(14000);
	});
}
/**
 * Arm, forearm and hand; then the way the first blade points and the last. All
 * for the side towards the reader.
 */
type Wing = [P3, P3, P3, P3, P3];
const W: Record<string, Wing> = {
	rest: [
		[0.3, 0.42, 0.86],
		[-0.42, 0.42, 0.8],
		[0.2, -0.05, 0.98],
		[0.42, -0.9, -0.05],
		[0.18, -0.62, 0.76],
	],
	loud: [
		[0.1, 0.8, 0.6],
		[-0.25, 0.88, 0.42],
		[0.1, 0.8, 0.58],
		[0.72, -0.3, 0.62],
		[-0.1, 0.95, 0.3],
	],
	fold: [
		[0.12, -0.66, 0.62],
		[-0.8, -0.18, 0.05],
		[-0.18, 0.1, -0.95],
		[0.34, -0.95, 0.22],
		[-0.42, -0.92, -0.05],
	],
	sweep: [
		[0.55, 0.6, 0.58],
		[0.6, 0.55, 0.56],
		[0.8, 0.35, 0.4],
		[0.95, -0.25, 0.1],
		[0.98, 0.18, 0.12],
	],
	ramp: [
		[-0.5, 0.05, 0.7],
		[-0.9, 0.28, 0.3],
		[-0.95, 0.38, 0.1],
		[-0.1, -0.45, 0.88],
		[-0.95, 0.28, 0.16],
	],
	limp: [
		[0.2, -0.5, 0.8],
		[0.05, -0.7, 0.62],
		[0.1, -0.8, 0.4],
		[0.35, -0.93, 0.05],
		[0.3, -0.93, 0.18],
	],
	wide: [
		[0.15, 0.45, 0.88],
		[-0.15, 0.3, 0.94],
		[0.15, 0.1, 0.98],
		[0.5, -0.8, 0.1],
		[0.2, 0.12, 0.97],
	],
};
const D = V();
const E0 = V();
const E1 = V();
const NN = V();
const T = V();
const PO = V();
const AX = V(0, 0, 1);
const BX = V(1, 0, 0);
const at = [V(), V(), V(), V()];
const cur = [V(), V(), V(), V(), V()];
export class Harpy extends Giant {
	private wing = {
		R: W.rest.map((v) => V(...v)),
		L: W.rest.map((v) => V(...v)),
	};
	private vel = { R: W.rest.map(() => V()), L: W.rest.map(() => V()) };
	private fly = 1;
	private strike = 9;
	private land = 0;
	constructor() {
		super(J, model(), HARPY, [0.42, 1.0, 1.45, 2.3, 4.9, 5.8], 3.2, {
			width: 3.4,
			height: 3.6,
			depth: 2.4,
		});
		this.ready();
	}
	get reaching() {
		return 1.0 * clamp(this.wear.w.kind) * this.k * (this.k < 3 ? 1 : 0);
	}
	private spread(
		n: "R" | "L",
		to: Wing | THREE.Vector3[],
		dt: number,
		slow: number,
		flap: number,
	) {
		const k = n === "R" ? 1 : -1;
		const p = this.p;
		const w = this.wing[n];
		const v = this.vel[n];
		const st = Math.max(1, Math.ceil(Math.min(dt, 0.05) / 0.009));
		const h = Math.min(dt, 0.05) / st;
		for (let i = 0; i < 5; i++) {
			const q = to[i] as THREE.Vector3;
			if (dt === 0) {
				w[i].copy(q);
				v[i].set(0, 0, 0);
			}
			const stiff = (i < 3 ? 90 - i * 18 : 46) * slow;
			const c = (i < 3 ? 11 : 8) * Math.sqrt(slow);
			for (let j = 0; j < st; j++) {
				v[i].x += ((q.x - w[i].x) * stiff - v[i].x * c) * h;
				v[i].y += ((q.y - w[i].y) * stiff - v[i].y * c) * h;
				v[i].z += ((q.z - w[i].z) * stiff - v[i].z * c) * h;
				w[i].addScaledVector(v[i], h);
			}
		}
		at[0].copy(SH);
		for (let i = 0; i < 3; i++) {
			D.copy(w[i]).normalize();
			const lift = flap * (0.3 + 0.22 * i);
			const c = Math.cos(lift);
			const s = Math.sin(lift);
			const y = D.y * c + D.z * s;
			const z = D.z * c - D.y * s;
			D.y = y;
			D.z = z;
			NN.set(-0.35, 0.9, -0.3);
			aim(p, ["wa", "wf", "wh"][i] + n, "chest", at[i], D, NN, AX, k);
			at[i + 1].copy(at[i]).addScaledVector(D, ARM[i]);
		}
		for (let g = 0; g < NB; g++) {
			const a = g < N1 ? 1 : 2;
			const u = g < N1 ? (g + 0.2) / N1 : (g - N1 + 0.3) / N2;
			T.lerpVectors(at[a], at[a + 1], u);
			const q = g / (NB - 1);
			D.copy(w[3])
				.lerp(w[4], q ** 1.15)
				.normalize();
			const bend = flap * (0.1 + 0.35 * q);
			D.y -= bend * 0.6;
			D.normalize();
			E0.subVectors(at[a + 1], at[a]).normalize();
			NN.crossVectors(E0, D);
			if (NN.lengthSq() < 0.02) {
				NN.set(-0.5, 0.5, -0.4);
			}
			NN.normalize();
			T.addScaledVector(NN, 0.006 * (g % 3));
			E1.copy(NN).addScaledVector(E0, 0.3).normalize();
			aim(p, `b${g}${n}`, "chest", T, D, E1, BX, k);
		}
	}
	protected way(how: string, s: State): Lane | null {
		return how === "carry"
			? {
					z: 1.35,
					up: [
						[-3.2, 0],
						[-1.2, 1.0],
						[0.8, 1.15],
						[3.0, 0],
					],
					done: 1,
				}
			: how === "climb" && s.size > 0
				? { z: 0.95, done: 0.8 }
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
		const huge = c(w.huge);
		const iron = c(w.iron);
		const tiny = c(w.tiny);
		const act = this.act_;
		const cry =
			act === "notice" || act === "become" || act === "strain"
				? smooth(0, 0.12, this.at) *
					(1 - smooth(0.7, 1.4, this.at)) *
					(1 - sleep)
				: 0;
		this.strike += dt;
		if (hungry > 0.5 && this.strike > 1.9) {
			this.strike = 0;
		}
		const hit =
			this.strike < 1.2
				? smooth(0, 0.12, this.strike) * (1 - smooth(0.25, 0.8, this.strike))
				: 0;
		const ground = c(Math.max(sleep, wet, iron, kind, ice));
		this.land += (ground - this.land) * (dt ? 1 - Math.exp(-dt * 5) : 1);
		const fly = 1 - this.land;
		this.fly = fly;
		const F = 5.4 + 2.2 * loud + 2 * burn;
		const ph = t * F * 0.55;
		const beat = Math.sin(ph) * fly;
		this.skin.uLamp.value =
			(1 - sleep) * (0.7 + 0.3 * Math.max(loud, cry)) * (1 - 0.3 * kind);
		// ---- she hangs from her wings: they go down and she comes up
		const lift =
			fly *
				(0.62 +
					0.1 * Math.cos(ph) +
					0.05 * Math.sin(t * 0.9) +
					0.25 * loud -
					0.1 * hungry +
					0.2 * huge) -
			0.3 * this.crouch;
		const sit =
			0.5 * kind + 0.42 * wet * (1 - kind) + 0.22 * iron + 0.1 * sleep;
		const dive = hungry * (0.55 + 0.45 * hit);
		p.r(
			"root",
			0.05 * Math.sin(t * 0.7) * fly,
			0.52 + 0.08 * Math.sin(t * 0.5) * fly - 0.25 * hungry - 0.15 * huge,
			0,
		);
		p.m(
			"hips",
			0.1 * Math.sin(t * 0.6) * fly - 0.35 * hungry * hit + 0.1 * dive,
			lift - sit,
			0,
		).r(
			"hips",
			0,
			0,
			0.12 * fly -
				0.62 * dive -
				0.3 * loud * (1 - dive) +
				0.35 * kind +
				0.18 * wet -
				0.2 * burn,
		);
		p.r(
			"chest",
			0,
			0,
			0.22 * fly * (1 - loud) +
				0.3 * kind +
				0.35 * wet +
				0.16 * sleep +
				0.3 * iron -
				0.16 * loud +
				0.25 * dive -
				0.1 * ice +
				0.02 * Math.sin(t * 1.7),
		);
		if (tiny) {
			p.b("head").scale.setScalar(1 + 0.55 * tiny);
		}
		if (huge) {
			p.b("head").scale.setScalar(1 - 0.1 * huge);
		}
		const y = this.look.x * (1 - sleep);
		const u = -this.look.y;
		const tw = Math.sign(Math.sin(t * 0.8)) * 0.16 * (1 - sleep) * (1 - kind);
		this.turn(
			"neck",
			0,
			y * 0.4,
			-0.1 -
				0.25 * loud +
				0.4 * sleep +
				0.35 * wet +
				0.15 * kind +
				0.3 * dive +
				u * 0.2 -
				0.2 * iron,
		);
		this.turn(
			"head",
			tw,
			y * 0.6 + tw,
			0.05 -
				0.3 * loud +
				0.62 * sleep +
				0.35 * wet +
				0.05 * kind +
				0.32 * dive +
				u * 0.5 -
				0.12 * cry -
				0.1 * iron,
		);
		this.turn(
			"jaw",
			0,
			0,
			clamp(
				0.12 +
					0.85 * loud +
					0.75 * cry +
					0.65 * hungry +
					0.55 * burn +
					0.45 * ice -
					0.15 * kind +
					0.12 * Math.max(0, Math.sin(t * 2.6)) * (1 - sleep),
				0,
				1.0,
			) *
				(1 - sleep),
		);
		for (let i = 0; i < 4; i++) {
			this.turn(
				`lock${i}`,
				0.08 * Math.sin(t * 1.3 + i),
				0.14 * Math.sin(t * 1.1 - i * 0.9) * (1 - wet),
				-(i ? 0.1 : 0.85 - 0.7 * dive) * (1 + 0.5 * wet) -
					0.25 * sleep * (i < 2 ? 1 : 0) +
					0.12 * Math.sin(ph - 1 - i * 0.7) * fly +
					0.35 * loud * (i ? 0.4 : 1.4) +
					0.2 * hit,
			);
		}
		this.turn(
			"tail",
			0,
			0.1 * Math.sin(t * 1.1),
			-0.42 +
				0.35 * fly * (0.6 + 0.4 * beat) +
				0.4 * loud -
				0.45 * sleep -
				0.35 * wet +
				0.3 * dive,
		);
		this.turn(
			"sash",
			0.05 * Math.sin(t * 1.4),
			0,
			0.1 * Math.sin(ph - 0.8) * fly + 0.4 * dive,
		);
		this.turn("sash1", 0, 0, 0.16 * Math.sin(ph - 1.6) * fly + 0.2 * dive);
		// ---- the wings
		for (const n of ["R", "L"] as const) {
			const R = n === "R";
			const S: [string, number][] = [
				["loud", Math.max(loud, 0.85 * burn, 0.55 * cry)],
				["sweep", dive * (1 - loud)],
				["fold", Math.max(sleep, kind * (R ? 0 : 1))],
				["ramp", kind * (R ? 1 : 0)],
				[
					"limp",
					Math.max(wet * (1 - kind) * (1 - sleep), 0.85 * iron * (1 - sleep)),
				],
				[
					"wide",
					Math.max(huge * 0.9, 0.9 * ice) *
						(1 - loud) *
						(1 - kind) *
						(1 - sleep),
				],
			];
			let sum = 0;
			for (const x of S) {
				sum += x[1];
			}
			S.push(["rest", Math.max(0, 1 - sum)]);
			sum = Math.max(1, sum);
			cur.forEach((v) => v.set(0, 0, 0));
			for (const [q, v] of S) {
				if (v > 0) {
					W[q].forEach((d, i) => cur[i].addScaledVector(D.set(...d), v / sum));
				}
			}
			this.spread(
				n,
				cur,
				dt,
				slow,
				beat * (0.75 + 0.55 * loud) * (R ? 1 : 0.94) - 0.12 * fly,
			);
		}
		if (this.wear) {
			this.wear.breath +=
				(0.9 * loud * (0.5 + 0.5 * Math.sin(t * 2.6)) +
					0.8 * cry +
					0.4 * hungry * hit -
					this.wear.breath) *
				(1 - Math.exp(-dt * 9));
			this.wear.aim(-1.2, 0.1, 0, 1.3);
			this.wear.raise = 0.6 * loud + 0.5 * cry + 0.3 * hungry;
			if (
				loud > 0.5 &&
				this.since.noise !== undefined &&
				this.since.noise > 0.24 &&
				this.since.noise - dt / slow <= 0.24
			) {
				this.play(1);
			}
		}
		// ---- legs that hang, and talons that do not
		const grab = Math.max(0.55 * dive + 0.45 * hit, 0);
		const curl = 0.55 * fly * (1 - hit) + 0.05;
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			const s = k > 0 ? 0 : 0.6;
			if (fly > 0.02) {
				this.turn(
					`thigh${n}`,
					0,
					0,
					fly *
						(-0.1 + 0.08 * Math.sin(t * 1.0 + s) - 0.95 * grab - 0.25 * loud),
				);
				this.turn(
					`shin${n}`,
					0,
					0,
					fly *
						(0.55 +
							0.1 * Math.sin(ph - 0.6 + s) -
							0.15 * grab +
							(k > 0 ? 0 : 0.25)),
				);
				this.turn(
					`hock${n}`,
					0,
					0,
					fly * (-0.62 - 0.25 * grab + 0.05 * Math.sin(ph - 1 + s)),
				);
				this.turn(`foot${n}`, 0, 0, fly * (0.75 - 0.9 * grab));
			}
			this.turn(`claw${n}`, 0, 0, curl * 1.1 - 0.5 * hit);
			this.turn(`spur${n}`, 0, 0, -curl * 1.0 + 0.4 * hit);
		}
	}
	protected after() {
		const p = this.p;
		const g = this.land;
		if (g < 0.02) {
			return;
		}
		const root = p.b("root");
		root.updateMatrix();
		const sit = -(p.b("hips").position.y - p.at("hips").y);
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			const names = [`thigh${n}`, `shin${n}`, `hock${n}`, `foot${n}`];
			const was = names.map((q) => p.b(q).quaternion.clone());
			const down = smooth(0.15, 0.55, sit);
			T.set(
				0.14 + 0.06 * down + (k > 0 ? -0.05 : 0.1) * (1 - down),
				0.56 - 0.38 * down,
				0.19 * k,
			).applyMatrix4(root.matrix);
			p.reach(
				names[0],
				names[1],
				names[2],
				T,
				PO.set(-1, 0.15, 0.25 * k).applyQuaternion(root.quaternion),
				1.2,
			);
			const a = -0.95 * down;
			p.b(names[2]).rotateZ(a);
			p.b(names[3]).quaternion.identity();
			p.b(names[3]).rotateZ(-a);
			names.forEach((q, i) => {
				const b = p.b(q);
				b.quaternion.copy(was[i].slerp(b.quaternion, g));
			});
		}
		const low = this.lowest([
			`footR`,
			`footL`,
			"clawR",
			"clawL",
			"head",
			"jaw",
			"wfR",
			"whR",
		]);
		if (low < 0) {
			p.b("hips").position.y -= low * g;
		}
	}
}
