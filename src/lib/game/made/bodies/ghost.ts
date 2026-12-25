// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The ghost. A front door, torn out of its house with some of the wall still on
 * it, that goes about at night on its hands. Somebody lives in it who is a
 * great deal too large. He is made of everything that was ever pushed through
 * the letter box, and he has only ever wanted to be let out, or to let you in.
 * You may walk through. He holds his breath while you do.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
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
import { chain, Late3, limb, Spirit, strip } from "./spirit";
import type { Nature, Weights } from "./states";

const W0 = 0.6;
const Y0 = 0.62;
const Y1 = 2.86;
/* the opening */
const SIDES = [
	["R", 1],
	["L", -1],
] as const;
const SH = (k: number): P3 => [0.05, k > 0 ? 1.34 : 2.46, 0.52 * k];
const EL = (k: number): P3 => [-1.06, SH(k)[1] + 0.02, 0.54 * k];
const WR = (k: number): P3 => [-2.24, SH(k)[1], 0.54 * k];
/**
 * Where each finger leaves the hand, how it is turned, how long it is. The last
 * is the thumb.
 */
const FI: [number, number, number][] = [
	[0.12, 0.2, 0.46],
	[0.045, 0.05, 0.54],
	[-0.04, -0.08, 0.52],
	[-0.115, -0.22, 0.42],
	[0.125, 0.95, 0.34],
];
const root = (k: number, i: number): P3 => {
	const w = WR(k);
	return i < 4
		? [w[0] - 0.3, w[1], w[2] + FI[i][0] * -k]
		: [w[0] - 0.1, w[1] - 0.02, w[2] - 0.1 * k];
};
const way = (k: number, i: number) =>
	V(-Math.cos(FI[i][1]), 0, -Math.sin(FI[i][1]) * k);
const EYE: P3 = [0.066, 2.035, -0.05];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "door", at: [0, 1.7, 0], up: "root" },
	{ name: "leaf", at: [-0.1, 1.7, -0.64], up: "door" },
	{ name: "face", at: [0.06, 1.75, 0], up: "door" },
	{ name: "jaw", at: [0.04, 1.42, 0.1], up: "face" },
	{ name: "eye", at: EYE, up: "face" },
	{ name: "lid", at: EYE, up: "face" },
	...[0, 1, 2].flatMap((i): Joint[] =>
		[0, 1, 2].map(
			(j): Joint => ({
				name: `rag${i}${j}`,
				at: [0.02 + 0.02 * i, 0.5 - j * 0.55, -0.4 + i * 0.4],
				up: j ? `rag${i}${j - 1}` : "door",
			}),
		),
	),
	...SIDES.flatMap(([n, k]): Joint[] => [
		{ name: `sh${n}`, at: SH(k), up: "door" },
		{ name: `el${n}`, at: EL(k), up: `sh${n}` },
		{ name: `wr${n}`, at: WR(k), up: `el${n}` },
		...FI.flatMap((f, i): Joint[] => {
			const a = root(k, i);
			const d = way(k, i);
			const b: P3 = [a[0] + d.x * f[2] * 0.46, a[1], a[2] + d.z * f[2] * 0.46];
			return [
				{ name: `f${n}${i}`, at: a, up: `wr${n}` },
				{ name: `g${n}${i}`, at: b, up: `f${n}${i}` },
			];
		}),
	]),
];
export const GHOST: Nature = {
	noun: "ghost",
	state: { size: 0, heat: 0, noise: 0, heart: 0, body: -1, water: 0 },
	kg: 90,
	plates: 230,
	folds: 300,
	grain: 34,
	chains: [
		{ name: "door", joints: ["door"], stiff: 34, damp: 0.42 },
		{ name: "leaf", joints: ["leaf"], stiff: 26, damp: 0.22 },
		{ name: "face", joints: ["face", "eye"], stiff: 60, damp: 0.7 },
		{ name: "jaw", joints: ["jaw"], stiff: 120, damp: 0.5 },
		...[0, 1, 2].map((i) => ({
			name: `rag ${i}`,
			joints: [`rag${i}0`, `rag${i}1`, `rag${i}2`],
			stiff: 20 + i * 3,
			damp: 0.32,
		})),
		...SIDES.map(([n]) => ({
			name: `hand ${n}`,
			joints: FI.flatMap((_, i) => [`f${n}${i}`]),
			stiff: 90,
			damp: 0.5,
		})),
	],
	soles: [{ bone: "root", at: [0, 0, 0], half: [0.4, 0.7] }],
	mouth: { bone: "face", at: [-0.3, 1.4, 0.1], dir: [-1, 0, 0] },
};
const WOOD = 0x3b3029;
const DARKW = 0x201a17;
const PAGE = 0xe6dfcb;
const PLASTER = 0x8d8778;
const g2 = (u: number, v: number, a: number, b: number, r: number, q = r) =>
	Math.exp(-(((u - a) / r) ** 2) - ((v - b) / q) ** 2);
/**
 * The face, as much as fits: how far it comes out, at a place in the doorway;
 * and how dark it is there. Its middle is off to one side, so that one eye has
 * the doorway to itself.
 */
const relief = (y: number, z: number) => {
	const c = Math.cos(0.2);
	const n = Math.sin(0.2);
	const a = (z - 0.34) / 0.8;
	const b = (y - 1.8) / 1.22;
	const u = a * c + b * n * 1.2;
	const v = b * c - a * n * 0.6;
	const e = Math.max(0, 1 - (u * 0.74) ** 2 - (v * 0.7) ** 2);
	let x = 0.36 * Math.sqrt(e);
	const sock =
		g2(u, v, -0.42, 0.2, 0.24, 0.13) + g2(u, v, 0.42, 0.2, 0.24, 0.13);
	x -= 0.19 * sock;
	x += 0.075 * g2(u, v + 0.1 * Math.abs(u) - 0.42, 0, 0, 0.62, 0.085);
	const nose =
		Math.exp(-((u / (0.1 + 0.1 * smooth(0.25, -0.18, v))) ** 2)) *
		smooth(0.36, -0.12, v) *
		smooth(-0.26, -0.19, v);
	x += 0.2 * nose;
	x +=
		0.06 *
		(g2(u, v, -0.56, -0.08, 0.17, 0.12) + g2(u, v, 0.56, -0.08, 0.17, 0.12));
	x -=
		0.05 * (g2(u, v, -0.5, -0.42, 0.16, 0.2) + g2(u, v, 0.5, -0.42, 0.16, 0.2));
	const m = v + 0.5 + 0.05 * u * u;
	const lips = Math.exp(-((m / 0.075) ** 2)) * smooth(0.5, 0.34, Math.abs(u));
	x += 0.04 * lips;
	const slit = Math.exp(-((m / 0.018) ** 2)) * smooth(0.46, 0.38, Math.abs(u));
	x -= 0.05 * slit;
	x += 0.05 * g2(u, v, 0, -0.8, 0.2, 0.13);
	return {
		x,
		dark: clamp(
			1 -
				0.95 * smooth(0.25, 0.95, sock) -
				0.9 * slit -
				0.35 * g2(u, v, -0.5, -0.42, 0.15, 0.2) -
				0.4 *
					Math.exp(-(((v + 0.24) / 0.03) ** 2)) *
					smooth(0.22, 0.1, Math.abs(u)),
		),
		below: m < 0,
	};
};
function model(q: number): THREE.BufferGeometry {
	return shaped(`ghost ${q}`, () => {
		const s = new Sculpt(J);
		const rnd = rng(77);
		const n = (a: number, least = 1) => Math.max(least, Math.round(a * q));
		const ch = q < 1 ? 0 : 0.012;
		const fine = q >= 1;
		const beam = (
			b: string,
			c: P3,
			z: P3,
			rot: P3 = [0, 0, 0],
			hue = WOOD,
			mat: number = M.wood,
			bev = ch,
		) => {
			s.of(mat, hue)
				.hued(hex(hue).multiplyScalar(0.8 + 0.4 * rnd()))
				.block(b, c, z, rot, bev);
		};
		// ---- the frame: two posts, the near one broken off at the foot; a lintel
		// that went on into the next room; a worn stone step
		beam("door", [0, 1.78, -0.7], [0.3, 2.42, 0.19]);
		beam("door", [0, 2.02, 0.7], [0.3, 1.94, 0.19]);
		for (let i = 0; i < 6; i++) {
			s.of(M.wood, 0x6a5a48).blade(
				"door",
				V(-0.12 + 0.05 * i, 1.08, 0.7 + 0.05 * (rnd() - 0.5)),
				V((rnd() - 0.5) * 0.25, -1, (rnd() - 0.5) * 0.3),
				V(0, 0, 1),
				0.16 + 0.34 * rnd(),
				0.07,
				0.5,
			);
		}
		beam("door", [0, 3.0, 0.16], [0.36, 0.24, 2.36], [0.025, 0, 0]);
		beam(
			"door",
			[-0.04, 3.17, -0.12],
			[0.46, 0.09, 1.72],
			[0.025, 0, 0],
			DARKW,
		);
		beam(
			"door",
			[0, 0.545, -0.1],
			[0.5, 0.15, 1.42],
			[-0.03, 0, 0],
			0x3f3d38,
			M.concrete,
			fine ? 0.03 : 0,
		);
		beam("door", [-0.06, 2.72, -0.6], [0.2, 0.05, 0.05], [0, 0, 0], DARKW);
		for (const [z, y, l] of [
			[1.36, 3.02, 0.34],
			[-0.98, 2.98, 0.22],
		] as const) {
			for (let i = 0; i < 4; i++) {
				s.of(M.wood, 0x6a5a48).blade(
					"door",
					V(
						-0.12 + 0.08 * i,
						y + 0.08 * (rnd() - 0.5),
						z - Math.sign(z) * 0.06,
					),
					V((rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.5, Math.sign(z)),
					V(0, 1, 0),
					l * (0.6 + rnd()),
					0.08,
					0.5,
				);
			}
		}
		// what is left of the house: plaster on laths, and where it was torn the
		// laths go on by themselves
		const wall = (
			k: number,
			from: number,
			y0: number,
			y1: number,
			wide: (y: number) => number,
		) => {
			const N = fine ? 9 : 5;
			s.of(M.concrete, PLASTER);
			const e = Array.from({ length: N + 1 }, (_, i) => {
				const y = mix(y0, y1, i / N) + (i && i < N ? 0.1 * (rnd() - 0.5) : 0);
				return V(
					0,
					y,
					k *
						(from +
							Math.max(
								0.03,
								wide(i / N) * (i % 2 ? 1.18 : 0.62 + 0.3 * rnd()),
							)),
				);
			});
			for (let i = 0; i < N; i++) {
				for (const x of [-0.085, 0.085]) {
					s.face(
						"door",
						[
							V(x, e[i].y, k * from),
							V(x, e[i].y, e[i].z),
							V(x, e[i + 1].y, e[i + 1].z),
							V(x, e[i + 1].y, k * from),
						],
						0.95,
						V(x, 0, 0),
					);
				}
			}
			for (let i = 0; i < N; i++) {
				s.of(M.concrete, 0x5b574d).face(
					"door",
					[
						V(-0.085, e[i].y, e[i].z),
						V(0.085, e[i].y, e[i].z),
						V(0.085, e[i + 1].y, e[i + 1].z),
						V(-0.085, e[i + 1].y, e[i + 1].z),
					],
					0.8,
					V(0, 0, k),
				);
			}
			const L = 7;
			for (let i = 0; i < L; i++) {
				const t = (i + 0.5) / L;
				const y = mix(y0 + 0.05, y1 - 0.05, t);
				const l = wide(t) + (rnd() < 0.42 ? 0.2 + 0.4 * rnd() : 0.02);
				const droop = rnd() < 0.35 ? 0.35 * rnd() : 0.06 * (rnd() - 0.5);
				beam(
					"door",
					[0.02, y - droop * l * 0.5, k * (from + l / 2)],
					[0.028, 0.055, l],
					[k * droop, 0, 0],
					0x5a4a39,
					M.wood,
					0,
				);
			}
		};
		wall(-1, 0.79, 2.42, 3.05, (t) => 0.08 + 0.58 * t);
		wall(1, 0.79, 1.95, 3.0, (t) => 0.06 + 0.62 * t);
		// a number, a bell nobody pulls, nails
		s.of(M.brass, 0x9c7c3a)
			.bar(
				"door",
				[-0.16, 2.3, -0.7],
				[-0.18, 2.3, -0.7],
				0.06,
				0.056,
				fine ? 14 : 7,
			)
			.block("door", [-0.185, 2.3, -0.715], [0.012, 0.062, 0.012], [0, 0, 0], 0)
			.block(
				"door",
				[-0.185, 2.3, -0.685],
				[0.012, 0.062, 0.012],
				[0.45, 0, 0],
				0,
			);
		s.of(M.iron, 0x54585b);
		for (let i = 0; i < n(9); i++) {
			const z = -0.9 + rnd() * 2.0;
			s.bar(
				"door",
				[-0.16, 2.93 + 0.14 * rnd(), z],
				[-0.24 - 0.05 * rnd(), 2.95 + 0.14 * rnd(), z + 0.03],
				0.012,
				0.008,
				5,
			);
		}
		// ---- the dark: a box as deep as the frame. It is a good deal deeper from
		// inside
		s.of(M.pitch, 0x020203);
		const dx = 0.13;
		s.face(
			"door",
			[V(dx, Y0, -W0), V(dx, Y0, W0), V(dx, Y1, W0), V(dx, Y1, -W0)],
			0.25,
			V(-1, 0, 0),
		).face(
			"door",
			[
				V(dx + 0.012, Y0, -W0),
				V(dx + 0.012, Y0, W0),
				V(dx + 0.012, Y1, W0),
				V(dx + 0.012, Y1, -W0),
			],
			0.25,
			V(1, 0, 0),
		);
		// ---- the leaf: hung on its last hinge. Six panes of oiled paper with a
		// light behind them, two put out by a finger
		{
			const zc = -0.64;
			const L = 1.18;
			const x = -0.1;
			const at = (u: number, y: number): P3 => [x, y, zc + u];
			const H = 2.2;
			const b = Y0 + 0.02;
			for (const u of [0.05, L - 0.05]) {
				beam("leaf", at(u, b + H / 2), [0.07, H, 0.1], [0, 0, 0], WOOD);
			}
			for (const y of [b + 0.07, b + 0.8, b + H - 0.06]) {
				beam("leaf", at(L / 2, y), [0.065, 0.13, L], [0, 0, 0], WOOD);
			}
			beam(
				"leaf",
				at(L / 2, b + 0.43),
				[0.03, 0.66, L - 0.09],
				[0, 0, 0],
				DARKW,
				M.wood,
				0,
			);
			for (const u of [L / 3, (2 * L) / 3]) {
				beam(
					"leaf",
					at(u, b + 1.48),
					[0.04, 1.26, 0.035],
					[0, 0, 0],
					WOOD,
					M.wood,
					0,
				);
			}
			beam(
				"leaf",
				at(L / 2, b + 1.46),
				[0.04, 0.035, L - 0.1],
				[0, 0, 0],
				WOOD,
				M.wood,
				0,
			);
			for (let i = 0; i < 3; i++) {
				for (let j = 0; j < 2; j++) {
					const u = (L / 3) * (i + 0.5);
					const y = b + 1.16 + j * 0.64;
					const hole = j === 1 || i === 0;
					/* put out for good: the evening shows through them */
					const S = fine ? 4 : 2;
					const sz = 0.165;
					const sy = 0.285;
					for (let a = 0; a < S; a++) {
						for (let c = 0; c < S; c++) {
							if (hole) {
								continue;
							}
							const p = (A: number, C: number) =>
								V(
									x + 0.004,
									y - sy + (2 * sy * C) / S,
									zc + u - sz + (2 * sz * A) / S,
								);
							s.as(K.body, 0.1).of(M.lamp, 0xa9772c);
							const g = (A: number, C: number) => {
								const v = p(A, C);
								const d = Math.hypot(v.y - 2.02, v.z - zc - L * 0.6);
								return s.point(
									v,
									V(-1, 0, 0),
									hex(0xa9772c),
									M.lamp,
									clamp(
										0.72 - 0.75 * d + 0.12 * Math.sin(v.y * 9 + v.z * 7),
										0.1,
										1,
									),
									V(0, 1, 0),
									[[s.bone("leaf"), 1]],
								);
							};
							const q4 = [g(a, c), g(a + 1, c), g(a + 1, c + 1), g(a, c + 1)];
							s.tri(q4[0], q4[1], q4[2]).tri(q4[0], q4[2], q4[3]);
						}
					}
					if (hole) {
						for (let e = 0; e < (fine ? 2 : 1); e++) {
							s.as(K.body)
								.of(M.paper, PAGE)
								.face(
									"leaf",
									[
										V(x, y - sy + e * 0.11, zc + u - sz + 0.1 * rnd()),
										V(x, y - sy + e * 0.11 + 0.12, zc + u - sz + 0.02),
										V(
											x - 0.1 - 0.1 * rnd(),
											y - sy + e * 0.11 - 0.04,
											zc + u - sz + 0.16,
										),
									],
									1,
								);
						}
					}
				}
			}
			s.as(K.body);
			s.of(M.brass, 0x9c7c3a).bar(
				"leaf",
				[x - 0.035, b + 0.98, zc + L - 0.08],
				[x - 0.11, b + 0.98, zc + L - 0.08],
				0.022,
				0.034,
				fine ? 9 : 5,
			);
			for (const y of [2.5]) {
				s.of(M.iron, 0x303335).block(
					"leaf",
					[x - 0.04, y, zc + 0.05],
					[0.02, 0.09, 0.26],
					[0, 0, 0],
					0,
				);
			}
		}
		// ---- him. The face is written on: the page is as wide as the doorway
		{
			const A = n(20);
			const B = n(38);
			const w = [[s.bone("face"), 1]] as [number, number][];
			const wj = [[s.bone("jaw"), 1]] as [number, number][];
			const id: number[][] = [];
			const low: number[][] = [];
			const base = new THREE.Color(0.8, 0.96, 1.1);
			const e = 0.012;
			const put = (y: number, z: number, jaw: boolean) => {
				const r = relief(y, z);
				const gx = (relief(y + e, z).x - relief(y - e, z).x) / (2 * e);
				const gz = (relief(y, z + e).x - relief(y, z - e).x) / (2 * e);
				const edge = smooth(
					0.0,
					0.16,
					Math.min(
						W0 - Math.abs(z) + 0.02,
						jaw ? (y - Y0 - 0.24) * 0.6 : 1,
						Y1 - y + 0.03,
					),
				);
				const N3 = V(-1, gx, gz).normalize();
				const lit = clamp(N3.x * -0.42 + N3.y * 0.86 + N3.z * -0.3);
				const under = clamp(-N3.y);
				const hue = base
					.clone()
					.multiplyScalar(
						0.015 +
							0.985 *
								r.dark *
								edge *
								(0.1 + 1.15 * lit ** 1.4) *
								(1 - 0.55 * under),
					);
				hue.r *= 1 + 0.05 * lit;
				hue.b *= 1 - 0.1 * lit;
				return s.point(
					V(0.115 - r.x * smooth(0, 0.1, W0 - Math.abs(z)), y, z),
					V(-1, -gx, -gz).normalize(),
					hue,
					M.mask,
					0.55 + 0.45 * r.dark,
					V(1, 0, 0),
					jaw ? wj : w,
				);
			};
			const mouth = (z: number) => {
				const c = Math.cos(0.2);
				const nn = Math.sin(0.2);
				let lo = 0.8;
				let hi = 1.6;
				for (let i = 0; i < 16; i++) {
					const m = (lo + hi) / 2;
					const a = (z - 0.34) / 0.8;
					const b = (m - 1.8) / 1.22;
					const u = a * c + b * nn * 1.2;
					const v = b * c - a * nn * 0.6;
					if (v + 0.5 + 0.05 * u * u < 0) {
						lo = m;
					} else {
						hi = m;
					}
				}
				return lo;
			};
			const up = Math.round(B * 0.72);
			const dn = B - up;
			for (let i = 0; i <= A; i++) {
				const z = -W0 + (2 * W0 * i) / A;
				const m = mouth(z);
				id.push(
					Array.from({ length: up + 1 }, (_, j) =>
						put(mix(m + 0.004, Y1, (j / up) ** 1.15), z, false),
					),
				);
				low.push(
					Array.from({ length: dn + 1 }, (_, j) =>
						put(mix(Y0 + 0.24, m - 0.004, 1 - (1 - j / dn) ** 1.15), z, true),
					),
				);
			}
			for (const [g, h] of [
				[id, up],
				[low, dn],
			] as const) {
				for (let i = 0; i < A; i++) {
					for (let j = 0; j < h; j++) {
						s.tri(g[i][j], g[i][j + 1], g[i + 1][j + 1]).tri(
							g[i][j],
							g[i + 1][j + 1],
							g[i + 1][j],
						);
					}
				}
			}
		}
		// teeth that are the corners of envelopes; and the one eye there is room
		// for
		for (let i = 0; i < 7; i++) {
			const z = -0.4 + i * 0.135;
			s.of(M.paper, 0xd8cfb6).face(
				i % 2 ? "jaw" : "face",
				[
					V(-0.1, 1.26 + (i % 2 ? -0.1 : 0.04) + z * 0.12, z),
					V(-0.1, 1.26 + (i % 2 ? -0.1 : 0.04) + z * 0.12, z + 0.12),
					V(-0.13, 1.2 + z * 0.12 + (i % 2 ? 0.03 : -0.05), z + 0.06),
				],
				1,
			);
		}
		{
			const [x, y, z] = EYE;
			const seg = fine ? 14 : 8;
			const ball = (
				r: number,
				mat: number,
				hue: number,
				a0: number,
				a1: number,
				m: number,
				o: number,
				bone = "eye",
				out = 0,
			) => {
				s.of(mat, hue);
				let L: number[] = [];
				for (let i = 0; i <= m; i++) {
					const a = mix(a0, a1, i / m);
					const l = Array.from({ length: seg + 1 }, (_, k) => {
						const b = (k / seg) * Math.PI * 2;
						const d = V(
							-Math.cos(a),
							Math.sin(a) * Math.sin(b),
							Math.sin(a) * Math.cos(b),
						);
						return s.point(
							V(x, y, z).addScaledVector(d, r + out),
							d,
							hex(hue),
							mat,
							o,
							V(0, 1, 0),
							[[s.bone(bone), 1]],
						);
					});
					if (i) {
						for (let k = 0; k < seg; k++) {
							s.tri(L[k], L[k + 1], l[k + 1]).tri(L[k], l[k + 1], l[k]);
						}
					}
					L = l;
				}
			};
			ball(0.205, M.pitch, 0x060505, 0, 1.6, fine ? 6 : 4, 1);
			s.as(K.body, 0.06);
			ball(0.207, M.lamp, 0xffd98c, 0.15, 0.2, 1, 1);
			ball(0.207, M.lamp, 0xb8560e, 0.2, 0.27, 1, 0.6);
			ball(0.207, M.lamp, 0x3a1604, 0.28, 0.36, 1, 0.4);
			s.as(K.body);
		}
		// ---- the arms: too long for anybody, bound in strips of old post
		SIDES.forEach(([nm, k]) => {
			const a = V(...SH(k));
			const b = V(...EL(k));
			const c = V(...WR(k));
			const w = chain(s, [`sh${nm}`, `el${nm}`, `wr${nm}`], 0.3);
			const page = hex(PAGE);
			const dark = hex(0x4a4338);
			limb(
				s,
				w,
				[
					a.clone().add(V(0.02, 0, 0)),
					a.clone().lerp(b, 0.5),
					b,
					b.clone().lerp(c, 0.5),
					c.clone().add(V(-0.02, 0, 0)),
				],
				(t) =>
					(0.074 +
						0.03 * Math.exp(-(((t - 0.5) / 0.07) ** 2)) +
						0.018 * Math.sin(t * 6.28) ** 2 -
						0.02 * t) *
					(1 + 0.07 * (((t * 15) % 1) - 0.5)),
				n(30),
				n(9, 5),
				{
					mat: M.paper,
					uv: true,
					hue: (t, x) => {
						const e = (t * 15 + x * 0.16) % 1;
						return page
							.clone()
							.lerp(dark, 0.85 * smooth(0.86, 1, e) + 0.55 * smooth(0.1, 0, t))
							.multiplyScalar(
								0.72 +
									0.28 * Math.sin(Math.floor(t * 15 + x * 0.16) * 2.4) ** 2,
							);
					},
				},
			);
			// ends that have come loose
			for (let i = 0; i < n(5, 2); i++) {
				const t = 0.2 + 0.7 * rnd();
				const p = a.clone().lerp(c, t);
				strip(
					s,
					w(t),
					[
						p,
						p.clone().add(V(0.05, -0.16, 0.04 * k)),
						p.clone().add(V(0.12, -0.34 - 0.24 * rnd(), 0.02)),
					],
					(u) => 0.075 * (1 - 0.5 * u),
					V(1, 0, 0.3),
					fine ? 4 : 2,
					{
						mat: M.paper,
						uv: true,
						across: 1,
						hue: () => page.clone().multiplyScalar(0.6 + 0.4 * rnd()),
					},
				);
			}
			s.of(M.paper, PAGE);
			const wr = `wr${nm}`;
			const palm = (x: number) => mix(0.052, 0.04, x);
			for (const [y0, sgn] of [
				[1, 1],
				[-1, -1],
			] as const) {
				void y0;
				const pts = [
					[0, 0.062],
					[-0.16, 0.135],
					[-0.32, 0.15],
				];
				for (let i = 0; i < 2; i++) {
					for (const e of [1, -1]) {
						s.face(
							wr,
							[
								V(c.x + pts[i][0], c.y + sgn * palm(i / 2), c.z),
								V(
									c.x + pts[i][0],
									c.y + sgn * palm(i / 2) * 0.55,
									c.z + e * pts[i][1],
								),
								V(
									c.x + pts[i + 1][0],
									c.y + sgn * palm((i + 1) / 2) * 0.55,
									c.z + e * pts[i + 1][1],
								),
								V(c.x + pts[i + 1][0], c.y + sgn * palm((i + 1) / 2), c.z),
							],
							1,
							V(0, sgn, e * 0.4),
						);
					}
				}
			}
			FI.forEach((f, i) => {
				const r = V(...root(k, i));
				const d = way(k, i);
				const l = f[2];
				const wf = chain(s, [`f${nm}${i}`, `g${nm}${i}`], 0.25);
				limb(
					s,
					wf,
					[
						r.clone().addScaledVector(d, -0.05),
						r.clone().addScaledVector(d, l * 0.45),
						r.clone().addScaledVector(d, l),
					],
					(t) =>
						(0.034 + 0.01 * Math.exp(-(((t - 0.48) / 0.09) ** 2)) - 0.012 * t) *
						(1 - 0.75 * smooth(0.86, 1, t)),
					n(9, 4),
					n(6, 4),
					{
						mat: M.paper,
						uv: true,
						hue: (t) =>
							page.clone().lerp(hex(0x1a1512), 0.92 * smooth(0.55, 0.85, t)),
					},
				);
			});
		});
		// ---- where a doorstep would be: what is left of a curtain
		for (let i = 0; i < 3; i++) {
			for (const e of fine ? [0, 1] : [0]) {
				const z = -0.4 + i * 0.4 + e * 0.14;
				const L = 1.25 + 0.85 * ((i * 0.7 + e * 0.4) % 1);
				strip(
					s,
					chain(s, [`rag${i}0`, `rag${i}1`, `rag${i}2`], 0.9),
					[
						V(0.04 + e * 0.06, 0.5, z),
						V(0.06 + e * 0.05, 0.5 - L * 0.5, z + 0.03),
						V(0.08, 0.5 - L, z - 0.02),
					],
					(t) => 0.34 * (1 - 0.88 * t ** 1.1),
					V(0.15, 0, 1),
					n(7, 3),
					{
						mat: M.leather,
						across: 3,
						sag: 0.1,
						hue: (t) => hex(0x1d2126).lerp(hex(0x050607), t),
						tear: (t, u) => 0.2 * t * t * Math.sin(u * 7 + i * 3 + e * 2),
					},
				);
			}
		}
		return s.build();
	});
}
const POLE = V();
export class Ghost extends Spirit {
	private hand = { R: new Late3(38, 0.5), L: new Late3(30, 0.5) };
	private flip = { R: 0, L: 0 };
	private deep = 0;
	private step = 0;
	constructor() {
		super(J, model, GHOST, [0.4, 0.72, 1.12, 1.62, 3.0, 4.2], 3.2, {
			width: 2.4,
			height: 3.2,
			depth: 2.4,
		});
		this.ready();
	}
	/** Through it is the way it is meant to be gone through. */
	protected way(how: string, s: State): Lane | null {
		return how === "through" ||
			(s.body <= 0 && s.size >= 0 && how !== "pass" && how !== "gone")
			? { z: 0, done: 0.7 }
			: null;
	}
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		const t = this.t;
		const { deep, ice, wet, burn, iron, loud, kind, hungry, huge, tiny, cry } =
			this.say(w);
		const live = 1 - deep;
		const pass =
			this.passing === 1
				? smooth(-3.4, -1.5, this.him.x)
				: this.passing === 2
					? 1 - smooth(0.35, 1.0, this.passed)
					: 0;
		const after =
			this.passing === 2
				? smooth(0.45, 1.0, this.passed) * (1 - smooth(3.4, 4.6, this.passed))
				: 0;
		const shake = Math.sin(t * 41) * 0.012 * Math.max(loud, 0.6 * cry);
		// ---- the door. It hangs in the air and tips; it has no hurry, except when
		// it has
		const bob = 0.05 * Math.sin(t * 1.15) * live;
		p.r("root", 0, 0.66 * (1 - 0.35 * pass) - 0.1 * hungry + 2.35 * after, 0);
		if (pass > 0.01 && this.him.y < 9) {
			this.step = this.him.y - 1.05 / this.k - Y0;
		}
		const air =
			live * (1 - Math.max(hungry, iron, wet, this.passing ? 0.6 : 0));
		const lift = mix(
			0.34 +
				0.72 * air +
				bob +
				0.1 * huge +
				0.1 * loud +
				0.12 * cry -
				0.5 * deep -
				0.42 * hungry -
				0.4 * iron -
				0.1 * wet -
				0.24 * this.crouch +
				0.16 * burn,
			this.step,
			pass,
		);
		/* its step is where his foot comes down */
		p.m("door", 0.1 * hungry, lift, 0);
		this.turn(
			"door",
			(0.05 +
				0.05 * Math.sin(t * 0.8) +
				0.15 * deep -
				0.05 * huge +
				0.12 * hungry) *
				(1 - pass) +
				shake,
			0.05 * Math.sin(t * 0.6),
			(0.1 * Math.sin(t * 0.93) * live +
				0.24 * hungry +
				0.3 * kind +
				0.14 * wet -
				0.2 * loud -
				0.16 * cry -
				0.1 * deep +
				0.1 * huge) *
				(1 - pass) +
				shake,
		);
		if (tiny) {
			p.b("face").scale.setScalar(1 + 0.0 * tiny);
		}
		const open = clamp(
			0.62 +
				0.1 * Math.sin(t * 0.7) -
				0.56 * deep +
				0.38 * loud +
				0.3 * pass +
				0.2 * kind +
				0.12 * huge -
				0.12 * wet,
		);
		this.turn(
			"leaf",
			0,
			-2.3 * open - 0.25 * loud * Math.sin(t * 13) * (1 - pass),
			0,
		);
		// ---- the face: it leans out to see, and for as long as somebody walks
		// through it is not there at all
		this.deep +=
			(Math.max(pass, 0.75 * deep) - this.deep) *
			(dt ? 1 - Math.exp(-dt * 7) : 1);
		const f = p.b("face");
		const out =
			1 +
			0.55 * hungry +
			0.45 * loud +
			0.25 * cry +
			0.25 * huge +
			0.1 * Math.sin(t * 0.8) * live;
		f.scale.set(Math.max(0.04, out * (1 - 0.94 * this.deep)), 1, 1);
		this.turn("face", 0.03 * Math.sin(t * 0.55), 0, 0.03 * Math.sin(t * 0.7));
		p.m(
			"jaw",
			-0.02 * loud,
			-0.3 *
				Math.max(
					loud,
					0.5 * cry,
					0.55 * hungry * (0.6 + 0.4 * Math.sin(t * 2.1)),
					0.5 * burn,
				),
			0,
		);
		this.turn("jaw", 0, 0, 0.12 * loud);
		this.turn(
			"eye",
			0,
			this.look.x * 0.8 + 0.42 * (1 - pass) + 0.12 * Math.sin(t * 0.9),
			-this.look.y * 0.6 - 0.1 * Math.sin(t * 0.5),
		);
		const blink = Math.max(
			deep,
			0.45 * kind,
			smooth(0.985, 1, Math.sin(t * 0.61)),
		);
		p.b("eye").scale.set(1, Math.max(0.06, 1 - 0.95 * blink + 0.12 * loud), 1);
		this.skin.uLamp.value =
			clamp(0.86 - 0.8 * deep - 0.3 * wet + 0.05 * Math.sin(t * 2)) *
			(1 - 0.9 * deep);
		// ---- the hands. One is on the ground and one is out for something
		const S = {
			R: [
				-1.85 - 0.15 * hungry + 0.35 * huge - 0.1 * loud,
				2.25 - 2.09 * hungry - 0.2 * loud - 1.4 * kind + 0.3 * cry - 2.0 * huge,
				1.05 + 0.35 * loud - 0.3 * hungry,
			],
			L: [
				-1.55 - 0.45 * hungry - 0.12 * kind + 0.25 * loud,
				3.35 -
					3.03 * hungry -
					2.08 * kind +
					0.95 * loud +
					0.2 * cry -
					3.0 * huge +
					0.3 * burn,
				-1.15 + 0.35 * hungry + 0.55 * kind - 0.25 * loud - 0.5 * huge,
			],
		};
		for (const [n, k] of SIDES) {
			const a = S[n];
			const drift = live * (n === "R" ? 0.4 : 1);
			let x = a[0] + 0.1 * drift * Math.sin(t * 0.9 + k);
			let y = a[1] + 0.09 * drift * Math.sin(t * 1.3 + k);
			let z = a[2];
			if (deep) {
				x = mix(x, n === "R" ? -0.55 : -0.35, deep);
				y = mix(y, n === "R" ? 0.07 : 2.1, deep);
				z = mix(z, n === "R" ? 0.62 : -0.1, deep);
			}
			if (iron || wet) {
				const q = Math.max(iron, 0.8 * wet);
				y = mix(y, 0.1, q);
				x = mix(x, -1.0, q);
				z = mix(z, 0.75 * k, q);
			}
			if (this.passing === 1) {
				/* not across the words */
				y = Math.max(y, 1.3 + 0.35 * k * -1);
			}
			if (pass > 0) {
				x = mix(x, 0.15, pass);
				y = mix(y, 2.9, pass);
				z = mix(z, 1.3 * k, pass);
			}
			if (ice) {
				x = mix(x, -1.35, ice);
				y = mix(y, n === "R" ? 1.0 : 2.4, ice);
				z = mix(z, 0.9 * k, ice);
			}
			this.hand[n].go(x, y, z, dt * slow);
			this.flip[n] = clamp(Math.max(n === "L" ? 0.9 * kind : 0, 0));
			const claw =
				0.16 +
				0.44 * hungry -
				0.2 * loud +
				0.25 * deep +
				0.3 * cry -
				0.12 * kind;
			FI.forEach((_, i) => {
				const wave = 0.1 * Math.sin(t * 1.9 + i * 0.8 + k) * live;
				this.turn(
					`f${n}${i}`,
					0,
					(0.2 + 0.1 * loud) * (1.5 - i) * k,
					claw * (i === 4 ? 0.5 : 1) - 0.25 + wave,
				);
				p.r(`g${n}${i}`, 0, 0, claw * 1.5 + wave);
			});
		}
		for (let i = 0; i < 3; i++) {
			for (let j = 0; j < 3; j++) {
				this.turn(
					`rag${i}${j}`,
					0.05 * Math.sin(t * 1.4 + i - j),
					0,
					0.1 * Math.sin(t * 1.7 + i * 1.3 - j * 0.9) -
						0.12 * hungry -
						0.16 * loud +
						0.4 * huge * 0.2 +
						[0.3, 0.42, 0.55][j] * (0.75 + 0.25 * i) * air,
				);
			}
		}
		if (this.wear) {
			this.wear.breath +=
				(0.75 * loud * (0.6 + 0.4 * Math.sin(t * 3.4)) +
					0.25 * cry -
					this.wear.breath) *
				(1 - Math.exp(-dt * 7));
			this.wear.aim(-1.3, 0.1, 0, 1.0);
			if (loud > 0.5 && this.once("noise", 0.35, dt)) {
				this.play(0.8);
				this.knock("leaf", 0, -14, 0);
				this.knock("door", 0, 0, -4);
			}
		}
	}
	protected after() {
		const p = this.p;
		for (const [n, k] of SIDES) {
			const h = this.hand[n].at;
			POLE.set(-0.3, 1, (k > 0 ? 1.5 : 0.55) * k).normalize();
			p.b(`wr${n}`).scale.setScalar(1.28);
			p.reach(`sh${n}`, `el${n}`, `wr${n}`, T.set(h.x, h.y, h.z), POLE, 1.12);
			const up = smooth(2.8, 3.7, h.y);
			/* held up, it is held open: you should be able to count the fingers */
			p.r(
				`wr${n}`,
				(n === "L" ? 1 : 0) * Math.PI * this.flip[n] + 1.25 * up * k,
				0,
				(h.y < 0.4 ? 0.25 : 0.1) - 0.75 * up,
			);
			/* and hangs from the wrist when it only floats there */
			p.r(
				`wr${n}`,
				0,
				0,
				0.75 * smooth(1.4, 2.0, h.y) * (1 - smooth(2.6, 3.2, h.y)),
			);
		}
	}
}
const T = V();
