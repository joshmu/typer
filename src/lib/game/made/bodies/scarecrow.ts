// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The scarecrow. Its pole snapped a long time ago and it did not fall down. It
 * is stuffed with the field it was meant to look after, and the field has come
 * up through the top of it. It never moves. Only, it was not standing like
 * that. And it was not standing there.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import type { Lane } from "./giant";
import { hex, mix, rope, V } from "./lay";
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
import { chain, type Hold, Late3, limb, Spirit, strip } from "./spirit";
import type { Nature, Weights } from "./states";

const SIDES = [
	["R", 1],
	["L", -1],
] as const;
const BAR = 2.02;
const SK: P3 = [-0.13, 2.5, 0];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "stake", at: [0, 0, 0], up: "root" },
	{ name: "waist", at: [0.02, 1.12, 0], up: "stake" },
	{ name: "bar", at: [0, BAR - 0.1, 0], up: "waist" },
	{ name: "neck", at: [0, 2.16, 0], up: "bar" },
	{ name: "head", at: [-0.05, 2.34, 0], up: "neck" },
	{ name: "sheaf", at: [0.0, 2.66, 0], up: "head" },
	...SIDES.flatMap(([n, k]): Joint[] => [
		{ name: `sk${n}`, at: [0.05, 2.5, 0.02 * k], up: "head" },
		{ name: `sh${n}`, at: [0, BAR, 0.16 * k], up: "bar" },
		{ name: `el${n}`, at: [0.02, BAR + 0.02, 0.72 * k], up: `sh${n}` },
		{ name: `ha${n}`, at: [-0.01, BAR, 1.28 * k], up: `el${n}` },
		...[0, 1, 2].map(
			(i): Joint => ({
				name: `s${n}${i}`,
				at: [-0.05 + 0.05 * i, BAR - 0.01, 1.36 * k],
				up: `ha${n}`,
			}),
		),
	]),
	...[
		["f", -0.16],
		["b", 0.18],
	].flatMap(([n, x]): Joint[] =>
		[0, 1, 2].map(
			(i): Joint => ({
				name: `c${n}${i}`,
				at: [x as number, 1.62 - 0.42 * i, 0],
				up: i ? `c${n}${i - 1}` : "waist",
			}),
		),
	),
];
export const SCARECROW: Nature = {
	noun: "scarecrow",
	state: { size: 0, heat: 0, noise: 0, heart: 0, body: 0, water: -1 },
	kg: 46,
	plates: 220,
	folds: 290,
	grain: 46,
	raise: 0,
	chains: [
		{ name: "pole", joints: ["waist", "bar"], stiff: 420, damp: 0.42 },
		{ name: "head", joints: ["neck", "head"], stiff: 340, damp: 0.36 },
		{ name: "sheaf", joints: ["sheaf"], stiff: 90, damp: 0.22 },
		...SIDES.flatMap(([n]) => [
			{ name: `sack ${n}`, joints: [`sk${n}`], stiff: 260, damp: 0.5 },
			{
				name: `arm ${n}`,
				joints: [`sh${n}`, `el${n}`, `ha${n}`],
				stiff: 460,
				damp: 0.34,
			},
			{
				name: `blades ${n}`,
				joints: [0, 1, 2].map((i) => `s${n}${i}`),
				stiff: 300,
				damp: 0.16,
			},
		]),
		{
			name: "coat front",
			joints: ["cf0", "cf1", "cf2"],
			stiff: 30,
			damp: 0.24,
		},
		{ name: "coat back", joints: ["cb0", "cb1", "cb2"], stiff: 26, damp: 0.24 },
	],
	soles: [{ bone: "stake", at: [0, 0, 0], half: [0.1, 0.1] }],
	mouth: { bone: "head", at: [-0.34, 2.46, 0], dir: [-1, 0, 0] },
};
const POLE = 0x4a3d2e;
const COAT = 0x1b1d20;
const SACK = 0xa59a82;
const STRAW = 0xd8a63c;
function model(q: number): THREE.BufferGeometry {
	return shaped(`scarecrow ${q}`, () => {
		const s = new Sculpt(J);
		const rnd = rng(907);
		const fine = q >= 1;
		const g = (a: number, b: number) => (fine ? a : b);
		const w1 = (n: string): Hold => [[s.bone(n), 1]];
		const pole = (w: Hold, pts: P3[], r0: number, r1: number, hue = POLE) =>
			limb(
				s,
				w,
				pts.map((p) => V(...p)),
				(t) => mix(r0, r1, t),
				g(7, 3),
				g(8, 5),
				{
					mat: M.wood,
					hue: (t, a) =>
						hex(hue).multiplyScalar(0.8 + 0.25 * Math.sin(a * 3 + t * 5)),
					bump: (t, a) =>
						1 + 0.1 * Math.sin(a * 2 + t * 6) + 0.05 * Math.sin(a * 5 - t * 9),
				},
			);
		const splinter = (
			b: string,
			at: THREE.Vector3,
			d: THREE.Vector3,
			m: number,
			l: number,
			r = 0.05,
		) => {
			for (let i = 0; i < m; i++) {
				const a = i * 2.4;
				const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
				const u = V(d.y, -d.x, 0.01).normalize();
				const v = V().crossVectors(d, u).normalize();
				s.of(M.wood, 0x8a7350).blade(
					b,
					at.clone().addScaledVector(u, x).addScaledVector(v, y),
					d
						.clone()
						.addScaledVector(u, x * 3 * (rnd() - 0.2))
						.addScaledVector(v, y * 3 * (rnd() - 0.2)),
					V(0.3, 0, 1),
					l * (0.45 + 0.8 * rnd()),
					0.045,
					0.5,
				);
			}
		};
		// ---- the pole: the lower half still in the ground, or in some ground; the
		// upper half beside it, tied on by whoever came by
		pole(
			w1("stake"),
			[
				[0.0, -0.1, 0],
				[0.02, 0.5, 0.02],
				[0.0, 1.16, 0],
			],
			0.075,
			0.062,
		);
		splinter("stake", V(0, 1.12, 0), V(0.1, 1, 0), g(7, 4), 0.36, 0.045);
		pole(
			w1("waist"),
			[
				[0.1, 0.94, 0.03],
				[0.07, 1.5, 0.01],
				[0.04, 2.28, 0],
			],
			0.052,
			0.045,
		);
		splinter(
			"waist",
			V(0.1, 0.98, 0.03),
			V(0.05, -1, 0.1),
			g(6, 3),
			0.28,
			0.035,
		);
		rope(
			s,
			"waist",
			[
				V(0.13, 1.12, 0.02),
				V(0.03, 1.14, 0.1),
				V(-0.08, 1.12, 0.0),
				V(0.03, 1.1, -0.1),
			],
			0.03,
			g(7, 4),
			true,
		);
		for (const [n, k] of SIDES) {
			pole(
				w1(`sh${n}`),
				[
					[0, BAR, 0.0],
					[0.0, BAR + 0.015, 0.4 * k],
					[0.02, BAR + 0.02, 0.74 * k],
				],
				0.042,
				0.036,
			);
			splinter(
				`sh${n}`,
				V(0.02, BAR + 0.02, 0.72 * k),
				V(0, 0.1, k),
				g(4, 2),
				0.14,
				0.02,
			);
			pole(
				w1(`el${n}`),
				[
					[0.02, BAR + 0.02, 0.7 * k],
					[0.0, BAR + 0.01, 1.0 * k],
					[-0.01, BAR, 1.34 * k],
				],
				0.036,
				0.026,
			);
		}
		for (const sg of [1, -1]) {
			limb(
				s,
				w1("bar"),
				[
					V(-0.09, BAR + 0.1 * sg, 0.09),
					V(0.0, BAR, 0.0).add(V(-0.07, 0, 0)),
					V(-0.09, BAR - 0.1 * sg, -0.09),
				],
				() => 0.018,
				g(5, 2),
				4,
				{ mat: M.fur, hue: () => hex(0x6a5a3c) },
			);
		}
		// ---- the coat, put on it back to front, and what weather has left of it
		const coat = hex(COAT);
		const worn = hex(0x33342f);
		const side = (n: "f" | "b", x: number) => {
			const C = g(14, 8);
			const R = g(11, 6);
			const w = chain(s, [`c${n}0`, `c${n}1`, `c${n}2`], 1);
			const cut = Array.from(
				{ length: C + 1 },
				(_, i) =>
					0.62 +
					0.38 * Math.abs(Math.sin(i * 2.9 + x * 20)) -
					(i % 4 === 1 ? 0.18 : 0),
			);
			const id: number[][] = [];
			for (let j = 0; j <= R; j++) {
				const v = j / R;
				id.push(
					cut.map((c, i) => {
						const u = (i / C) * 2 - 1;
						const L = 1.55 * v * c;
						const top = 1 - smooth(0, 0.3, v);
						const half =
							mix(0.33 + 0.1 * v, 0.62, smooth(0.15, 1, v)) *
							(1 + 0.05 * Math.sin(i * 2));
						const fold =
							0.055 * v * Math.sin(u * 11 + x * 9) +
							0.03 * Math.sin(u * 23) * v;
						const xx =
							x * (1 - 0.55 * u * u) * (0.55 + 0.75 * v ** 0.6) +
							fold * Math.sign(x);
						const p = V(
							xx,
							BAR + 0.06 - L - 0.05 * Math.abs(u) * top,
							u * half,
						);
						const nn = V(
							Math.sign(x),
							0.05,
							u * 0.6 + 0.6 * Math.cos(u * 11 + x * 9) * v * -0.6,
						).normalize();
						const h =
							v < 0.24
								? ([
										[s.bone("bar"), 1 - v * 4],
										[w(0)[0][0], v * 4 + 1e-3],
									] as Hold)
								: w((v - 0.24) / 0.76);
						return s.point(
							p,
							nn,
							coat
								.clone()
								.lerp(
									worn,
									0.5 * clamp(Math.sin(i * 1.7 + j * 0.9)) + 0.35 * v,
								),
							M.cloth,
							0.55 + 0.45 * clamp(0.6 + 0.5 * Math.sin(u * 11 + x * 9)),
							V(0, -1, 0),
							h,
						);
					}),
				);
			}
			for (let j = 0; j < R; j++) {
				for (let i = 0; i < C; i++) {
					if (
						fine &&
						j > 3 &&
						j < R - 1 &&
						(i * 7 + j * 13 + (n === "f" ? 3 : 0)) % 29 === 0
					) {
						continue;
					}
					s.tri(id[j][i], id[j][i + 1], id[j + 1][i + 1]).tri(
						id[j][i],
						id[j + 1][i + 1],
						id[j + 1][i],
					);
				}
			}
		};
		side("f", -0.2);
		side("b", 0.22);
		for (const [n, k] of SIDES) {
			const w = chain(s, [`sh${n}`, `el${n}`], 0.3);
			limb(
				s,
				w,
				[
					V(0, BAR + 0.0, 0.13 * k),
					V(0.0, BAR - 0.035, 0.42 * k),
					V(0.02, BAR - 0.02, 0.72 * k),
					V(0.0, BAR - 0.05, 1.1 * k),
				],
				(t) =>
					0.135 -
					0.035 * t +
					0.03 * smooth(0.8, 1, t) +
					0.012 * Math.sin(t * 30),
				g(12, 6),
				g(9, 6),
				{
					mat: M.cloth,
					hue: (t, a) =>
						coat.clone().lerp(worn, 0.4 * clamp(Math.sin(a * 2 + t * 9))),
					bump: (t, a) => 1 + 0.1 * Math.sin(a * 4 + t * 13),
				},
			);
			for (let i = 0; i < g(5, 3); i++) {
				const z = (0.3 + 0.19 * i) * k;
				const l = 0.22 + 0.34 * rnd();
				strip(
					s,
					w1(z * k < 0.72 ? `sh${n}` : `el${n}`),
					[
						V(0.02, BAR - 0.1, z),
						V(0.04, BAR - 0.1 - l * 0.5, z + 0.03),
						V(0.02, BAR - 0.1 - l, z),
					],
					(t) => 0.13 * (1 - 0.7 * t),
					V(0.2, 0, 1),
					g(3, 2),
					{
						mat: M.cloth,
						across: 1,
						hue: (t) => coat.clone().lerp(worn, t * 0.6),
					},
				);
			}
		}
		for (let i = 0; i < 4; i++) {
			s.of(M.bone, 0x7f7760).bar(
				i < 2 ? "cb0" : "cb1",
				[0.245 + 0.05 * i, 1.72 - 0.24 * i, 0.02],
				[0.262 + 0.05 * i, 1.72 - 0.24 * i, 0.02],
				0.03,
				0.026,
				g(8, 5),
			);
		}
		// ---- its hands: three sickles each. Somebody thought that would help
		for (const [n, k] of SIDES) {
			for (let i = 0; i < 3; i++) {
				const b = `s${n}${i}`;
				const f = (i - 1) * 0.42;
				const o = V(-0.05 + 0.05 * i, BAR - 0.01, 1.34 * k);
				const d = V(f * 0.55, -0.1, k).normalize();
				const L = [0.5, 0.6, 0.48][i];
				const m = g(9, 5);
				const A: THREE.Vector3[] = [];
				const B: THREE.Vector3[] = [];
				const c = new THREE.CatmullRomCurve3([
					o,
					o
						.clone()
						.addScaledVector(d, L * 0.42)
						.add(V(0, 0.09, 0)),
					o
						.clone()
						.addScaledVector(d, L * 0.86)
						.add(V(0, -0.04, 0)),
					o
						.clone()
						.addScaledVector(d, L * 0.98)
						.add(V(0, -0.34, 0)),
					o
						.clone()
						.addScaledVector(d, L * 0.66)
						.add(V(0, -0.6, 0)),
				]);
				for (let j = 0; j <= m; j++) {
					const t = j / m;
					const p = c.getPoint(t);
					const tn = c.getTangent(t);
					const inn = V()
						.crossVectors(tn, V().crossVectors(d, V(0, 1, 0)))
						.normalize();
					if (inn.dot(V(0, -0.2, 0).addScaledVector(d, -1)) < 0) {
						inn.negate();
					}
					const wd =
						0.075 * Math.sin(Math.min(1, 0.18 + t * 0.9) * 3.14) + 0.004;
					A.push(p);
					B.push(p.clone().addScaledVector(inn, wd));
				}
				const cr = V()
					.crossVectors(d, V(0, 1, 0))
					.normalize();
				for (let j = 0; j < m; j++) {
					for (const e of [1, -1]) {
						const off = (p: THREE.Vector3) =>
							p.clone().addScaledVector(cr, e * 0.01);
						s.of(M.steel, 0x6d6a63).face(
							b,
							[off(A[j]), off(A[j + 1]), B[j + 1], B[j]],
							1,
							cr.clone().multiplyScalar(e),
						);
					}
				}
				if (fine) {
					s.of(M.fur, 0x6a5a3c).bar(
						b,
						[o.x, o.y, o.z - 0.05 * k],
						[o.x + d.x * 0.07, o.y, o.z + 0.05 * k],
						0.03,
						0.028,
						6,
					);
				}
			}
		}
		// ---- the sack: two halves, sewn up the middle with rope yarn, by it
		for (const [n, k] of SIDES) {
			for (const inner of [false, true]) {
				const A = g(10, 6);
				const B = g(11, 7);
				const R = inner ? 0.185 : 0.2;
				const at = (u: number, v: number) => {
					const a = u * 3.05;
					const y = Math.cos(v * 3.14159);
					const pr = Math.sin(v * 3.14159) ** 0.72;
					const lump =
						1 +
						0.09 * Math.sin(a * 3 + v * 7 + k) +
						0.06 * Math.sin(v * 13 + a) -
						0.1 * smooth(0.72, 0.95, v) * Math.abs(Math.sin(a * 6));
					return V(
						SK[0] + 0.03 * y - Math.cos(a) * R * pr * lump * 1.08,
						SK[1] + y * (inner ? 0.24 : 0.255) - 0.02 * pr,
						Math.sin(a) * R * pr * lump * k,
					);
				};
				const id: number[][] = [];
				const w = w1(`sk${n}`);
				const e = 0.02;
				for (let i = 0; i <= A; i++) {
					id.push(
						Array.from({ length: B + 1 }, (_, j) => {
							const u = i / A;
							const v = clamp(j / B, 0.02, 0.98);
							const p = at(u, v);
							const nn = at(Math.min(1, u + e), v)
								.sub(at(Math.max(0, u - e), v))
								.cross(at(u, v + 0.015).sub(at(u, v - 0.015)))
								.normalize();
							if (nn.dot(p.clone().sub(V(...SK))) < 0) {
								nn.negate();
							}
							if (inner) {
								nn.negate();
							}
							const pucker =
								smooth(0.17, 0, u) * (0.6 + 0.4 * Math.sin(v * 44));
							return s.point(
								p,
								nn,
								inner
									? hex(0x120b07)
									: hex(SACK).multiplyScalar(
											(0.7 + 0.3 * Math.sin(v * 5 + u * 4) ** 2) *
												(1 -
													0.45 *
														smooth(
															0.2,
															0.9,
															Math.sin(u * 9 + 2 * v) * Math.sin(v * 6 + 1),
														)) *
												(1 -
													0.35 *
														smooth(
															0.3,
															0.9,
															Math.sin(v * 17 + u * 5) *
																Math.sin(u * 13 - v * 4),
														)) *
												(1 - 0.85 * pucker) *
												mix(0.55, 1, smooth(0.95, 0.6, v)),
										),
								inner ? M.pitch : M.wool,
								inner ? 0.3 : 0.9,
								V(0, 1, 0),
								w,
							);
						}),
					);
				}
				for (let i = 0; i < A; i++) {
					for (let j = 0; j < B; j++) {
						s.tri(id[i][j], id[i + 1][j], id[i + 1][j + 1]).tri(
							id[i][j],
							id[i + 1][j + 1],
							id[i][j + 1],
						);
					}
				}
				if (inner) {
					continue;
				}
				for (let i = 0; i < g(8, 5); i++) {
					const v = 0.16 + (i / g(8, 5)) * 0.66;
					const a = at(0.15, v);
					const b = at(0.0, v + 0.045);
					s.of(M.fur, 0x2a2018).bar(
						`sk${n}`,
						[a.x - 0.012, a.y, a.z],
						[b.x - 0.022, b.y, b.z - 0.034 * k],
						0.0125,
						0.0105,
						4,
					);
					s.of(M.fur, STRAW)
						.as(K.body)
						.blade(
							`sk${n}`,
							at(0.03, v + 0.02),
							V(-0.9, -0.35 + 0.5 * rnd(), -0.35 * k * rnd()),
							V(0, 1, 0),
							0.05 + 0.05 * rnd(),
							0.012,
							0.5,
						);
				}
			}
		}
		rope(
			s,
			"head",
			[
				V(0.02, 2.27, 0.0),
				V(-0.1, 2.25, 0.115),
				V(-0.23, 2.26, 0),
				V(-0.1, 2.25, -0.115),
			],
			0.026,
			g(8, 4),
			true,
		);
		for (const k of [1, -1]) {
			limb(
				s,
				w1("head"),
				[
					V(-0.22, 2.26, 0.02 * k),
					V(-0.29, 2.12, 0.05 * k),
					V(-0.28, 1.92, 0.04 * k),
				],
				(t) => 0.014 * (1 - 0.3 * t),
				4,
				4,
				{ mat: M.fur, hue: () => hex(0x6a5a3c) },
			);
		}
		// ---- the sheaf that has come up through it. Every stalk has a full ear
		/**
		 * An ear belongs to the foot of its stalk, not to where it grows from it:
		 * when the hair goes, it all goes.
		 */
		const grain = (
			b: string,
			o: THREE.Vector3,
			d: THREE.Vector3,
			at: number,
			l: number,
			wide: number,
			sd: number,
			c: THREE.Color,
		) => {
			const u = V(-1, 0, 0.3)
				.addScaledVector(d, d.x - 0.3 * d.z)
				.normalize();
			const v = V().crossVectors(d, u);
			const w = w1(b);
			s.as(K.hair, sd);
			const p = (t: number, x: number, y: number) => {
				const n = V()
					.addScaledVector(v, y > 0 ? 1 : 0.2)
					.addScaledVector(u, x * 0.6)
					.addScaledVector(d, 0.14)
					.normalize();
				return s.point(
					o
						.clone()
						.addScaledVector(d, at + l * t)
						.addScaledVector(u, x * wide)
						.addScaledVector(v, y * wide),
					n,
					c,
					M.leaf,
					t ? 0.9 : 0.5,
					d,
					w,
					1,
					at + l * t,
				);
			};
			const q = [
				p(0, 0, 0),
				p(0.38, 0.5, 0),
				p(0.38, 0, 0.5),
				p(0.38, -0.5, 0),
				p(1, 0, 0),
			];
			s.tri(q[0], q[1], q[2])
				.tri(q[0], q[2], q[3])
				.tri(q[1], q[4], q[2])
				.tri(q[2], q[4], q[3]);
		};
		const stalk = (
			b: string,
			o: THREE.Vector3,
			d: THREE.Vector3,
			l: number,
			ear: boolean,
		) => {
			const c = hex(STRAW).multiplyScalar(0.62 + 0.6 * rnd());
			const sd = rnd();
			s.as(K.hair, sd)
				.of(M.leaf, 0)
				.hued(c)
				.blade(b, o, d, V(-1, 0.2, 0.1), l, 0.02 + 0.01 * rnd(), 0.5);
			if (!ear) {
				return;
			}
			const D = d.clone().normalize();
			const c2 = c.clone().multiplyScalar(1.2);
			grain(b, o, D, l * 0.74, l * 0.34, 0.075, sd, c2);
			if (fine) {
				for (const z of [0.35, -0.35]) {
					grain(
						b,
						o,
						D.clone()
							.add(V(0, 0, z * 0.25))
							.normalize(),
						l * 0.84,
						l * 0.26,
						0.012,
						sd,
						c2,
					);
				}
			}
		};
		const m = g(74, 34);
		for (let i = 0; i < m; i++) {
			const a = i * 2.39996;
			const e = Math.sqrt((i + 0.5) / m);
			const o = V(-0.1 + Math.cos(a) * 0.09 * e, 2.68, Math.sin(a) * 0.09 * e);
			const d = V(
				Math.cos(a) * 0.95 * e ** 1.3 + 0.2,
				1 - 0.55 * e ** 2.2,
				Math.sin(a) * 1.05 * e ** 1.3,
			).normalize();
			stalk("sheaf", o, d, 0.52 + 0.3 * rnd(), i % 5 !== 0);
		}
		s.as(K.body);
		rope(
			s,
			"head",
			[
				V(-0.01, 2.72, 0),
				V(-0.1, 2.72, 0.1),
				V(-0.2, 2.72, 0),
				V(-0.1, 2.72, -0.1),
			],
			0.022,
			g(7, 4),
			true,
		);
		for (const [n, k] of SIDES) {
			for (let i = 0; i < g(16, 7); i++) {
				const a = i * 2.4;
				stalk(
					`el${n}`,
					V(Math.cos(a) * 0.06, BAR - 0.04 + Math.sin(a) * 0.06, 1.04 * k),
					V(Math.cos(a) * 0.45, Math.sin(a) * 0.45 - 0.25, k),
					0.22 + 0.16 * rnd(),
					false,
				);
			}
		}
		for (let i = 0; i < g(26, 10); i++) {
			const z = (rnd() - 0.5) * 0.7;
			const bk = i % 2;
			stalk(
				bk ? "cb1" : "cf1",
				V(bk ? 0.16 : -0.14, 1.1 + 0.12 * rnd(), z),
				V(bk ? 0.35 : -0.35, -1, z * 0.6),
				0.32 + 0.3 * rnd(),
				false,
			);
		}
		s.as(K.body);
		// what they tied to it to make a noise: tins, and one of its visitors
		for (const [z, l] of [
			[0.52, 0.42],
			[-0.46, 0.3],
			[-0.94, 0.46],
		] as const) {
			const b = Math.abs(z) < 0.72 ? (z > 0 ? "shR" : "shL") : "elL";
			limb(
				s,
				w1(b),
				[V(-0.13, BAR, z), V(-0.14, BAR - l * 0.5, z), V(-0.14, BAR - l, z)],
				() => 0.005,
				2,
				3,
				{ mat: M.leather, hue: () => hex(0x3a3024) },
			);
			s.of(M.steel, 0x7d7f7c).bar(
				b,
				[-0.14, BAR - l - 0.13, z],
				[-0.14, BAR - l, z],
				0.05,
				0.046,
				g(9, 5),
			);
		}
		return s.build();
	});
}
/**
 * How it has been standing. Turn, where its foot is, waist (roll, pitch), bar
 * roll, neck (roll, turn, pitch), and each arm: up, forward, elbow, hand.
 */
const WAS: {
	yaw: number;
	at: [number, number];
	waist: [number, number];
	bar: number;
	neck: P3;
	R: [number, number, number, number];
	L: [number, number, number, number];
}[] = [
	{
		yaw: 0.72,
		at: [0, 0],
		waist: [0.34, 0.1],
		bar: -0.1,
		neck: [0.62, 0.2, 0.2],
		R: [0.1, 0, -1.25, -0.2],
		L: [-0.05, 0.1, 0.1, 0.1],
	},
	{
		yaw: 0.5,
		at: [-0.22, 0.1],
		waist: [-0.28, 0.32],
		bar: 0.12,
		neck: [-0.85, 0, 0.05],
		R: [0.55, 0.3, 0.3, 0.2],
		L: [0.2, 0, 1.45, 0.4],
	},
	{
		yaw: 0.95,
		at: [-0.12, -0.16],
		waist: [0.1, -0.3],
		bar: -0.34,
		neck: [0.2, 0.4, 0.75],
		R: [-0.62, 0.5, -0.55, 0.6],
		L: [0.62, 0.2, -1.05, -0.3],
	},
	{
		yaw: 0.6,
		at: [-0.34, 0.05],
		waist: [-0.12, 0.62],
		bar: 0.05,
		neck: [0.45, 0, -0.55],
		R: [0.0, 0.8, 0.75, 0.3],
		L: [0.05, 0.9, 0.8, 0.2],
	},
	{
		yaw: 0.8,
		at: [-0.05, 0.2],
		waist: [0.52, -0.05],
		bar: 0.3,
		neck: [-1.25, 0, 0.1],
		R: [0.95, 0, -0.4, -0.4],
		L: [-0.55, 0.1, 0.45, 0.5],
	},
];
export class Scarecrow extends Spirit {
	private now = 0;
	private wait = 1.1;
	private foot = new Late3(520, 0.5);
	private yaw = 0.7;
	private sweep = 9;
	private was = -1;
	constructor() {
		super(J, model, SCARECROW, [0.44, 0.78, 1.16, 1.66, 3.0, 4.2], 3.3, {
			width: 2.0,
			height: 3.3,
			depth: 3.0,
		});
		this.ready();
	}
	/** Under its arm. It lifts it for you, which is the worst part. */
	protected way(how: string, s: State): Lane | null {
		return s.size >= 0 && how !== "through" && how !== "pass"
			? { z: 1.02, done: 0.6 }
			: null;
	}
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		const t = this.t;
		const { deep, ice, wet, burn, iron, loud, kind, hungry, huge, tiny, cry } =
			this.say(w);
		const still = Math.max(deep, kind, ice, iron);
		this.sweep += dt;
		if (this.passing === 2 && this.passed < dt * 2 && dt > 0) {
			this.sweep = 0;
		}
		if (hungry > 0.5 && this.sweep > 2.1) {
			this.sweep = 0;
		}
		const wind =
			smooth(0, 0.16, this.sweep) * (1 - smooth(0.24, 0.32, this.sweep));
		const cut =
			smooth(0.24, 0.32, this.sweep) * (1 - smooth(0.8, 1.5, this.sweep));
		// ---- it stands quite still. Then it is standing differently. There is no
		// moving in between that you could swear to
		const near = this.prey ? smooth(-9, -3, this.him.x) : 0;
		this.wait -= dt * (1 + 1.2 * near + 1.5 * loud);
		if (this.wait <= 0 && still < 0.5) {
			this.was = this.now;
			this.now =
				(this.now + 1 + (Math.floor(t * 7.3) % (WAS.length - 1))) % WAS.length;
			this.wait = 1.0 + 1.3 * Math.abs(Math.sin(t * 5.1));
		}
		const a = WAS[this.now];
		void this.was;
		const after = this.passing === 2 ? 1 - smooth(3.5, 4.2, this.passed) : 0;
		const over = this.passing === 1 && this.him.x > -4.5 ? 1 : 0;
		const f = this.foot.go(
			mix(a.at[0], 0, Math.max(still, over)) -
				0.5 * near * (1 - still) * (1 - over) -
				0.6 * cut * hungry,
			0,
			mix(a.at[1], 0, Math.max(still, over)) - 0.1 * over,
			dt,
		);
		const spin =
			after > 0.5
				? 2.55
				: over
					? 0.48
					: mix(mix(a.yaw, 0.25, hungry) + this.look.x * 0.5, 0.66, still);
		this.yaw += (spin - this.yaw) * (dt ? 1 - Math.exp(-dt * 26) : 1);
		p.r("root", 0, this.yaw, 0);
		p.m(
			"stake",
			f.x,
			Math.max(0, 0.05 * Math.sin(3.14 * clamp(1 - this.wait * 8))) -
				0.1 * iron -
				0.12 * this.crouch,
			f.z,
		);
		const lean = 0.16 * Math.sin(this.now * 2.1) * (1 - still);
		this.turn("waist", 0, 0, 0);
		p.r(
			"stake",
			lean + 0.05 * wet,
			0,
			0.06 + 0.1 * hungry - 0.06 * kind + 0.1 * deep,
		);
		const k = 1 - still;
		const tremble = (loud + 0.5 * cry) * 0.05 * Math.sin(t * 43);
		this.turn(
			"waist",
			a.waist[0] * k * (1 - 0.5 * loud) * (1 - 0.6 * hungry) +
				0.1 * deep +
				0.16 * iron +
				tremble -
				0.1 * over,
			0,
			a.waist[1] * k * (1 - 0.7 * loud) +
				1.05 * hungry +
				0.55 * cut * (1 - hungry) +
				0.62 * deep -
				0.24 * loud -
				0.1 * wind +
				0.45 * wet +
				0.55 * iron -
				0.25 * huge * k,
		);
		this.turn(
			"bar",
			a.bar * k * (1 - loud) - 0.18 * deep,
			0,
			0.1 * hungry + 0.15 * deep,
		);
		this.turn(
			"neck",
			a.neck[0] * k * (1 - 0.6 * loud) + 0.3 * kind + 0.35 * deep,
			a.neck[1] * k,
			a.neck[2] * k * 0.6 +
				0.5 * deep -
				1.05 * hungry -
				0.08 * loud +
				0.15 * kind +
				0.4 * wet,
		);
		this.turn(
			"head",
			a.neck[0] * 0.5 * k + 0.1 * kind + 0.03 * Math.sin(t * 0.8) * deep,
			0,
			a.neck[2] * 0.4 * k +
				0.45 * deep -
				0.45 * hungry -
				0.1 * loud +
				this.look.y * -0.3 +
				tremble,
		);
		this.turn(
			"sheaf",
			0.04 * Math.sin(t * 1.7),
			0,
			0.05 * Math.sin(t * 1.3) + 0.25 * loud * Math.sin(t * 9) * 0.3,
		);
		if (this.wear) {
			this.wear.raise = 0.1 * loud + 0.12 * hungry;
		}
		p.b("sheaf").scale.setScalar(1 + 0.2 * loud + 0.12 * hungry + 0.1 * cry);
		if (tiny) {
			p.b("head").scale.setScalar(1 + 0.3 * tiny);
		}
		if (huge) {
			p.b("head").scale.setScalar(1 - 0.1 * huge);
		}
		// ---- the seam
		const gape =
			clamp(
				0.95 * loud * (0.75 + 0.25 * Math.sin(t * 17)) +
					0.8 * hungry +
					0.45 * cry +
					0.5 * burn +
					0.35 * cut +
					0.25 * ice +
					0.015,
			) *
			(1 - deep) *
			(1 - kind);
		for (const [n, s] of SIDES) {
			this.turn(`sk${n}`, 0, s * 0.8 * gape, 0);
		}
		// ---- the arms, and what is on the ends of them. Level when it means well:
		// it has only ever stood up straight for the birds
		for (const [n, s] of SIDES) {
			const b = a[n];
			const R = n === "R";
			let up = b[0] * k;
			let fw = b[1] * k;
			let el = b[2] * k;
			let ha = b[3] * k;
			const to = (q: number, u: number, f1: number, e: number, h: number) => {
				up = mix(up, u, q);
				fw = mix(fw, f1, q);
				el = mix(el, e, q);
				ha = mix(ha, h, q);
			};
			to(loud, 0.85 + 0.15 * Math.sin(t * 11 + s), 0.1, 0.45, 0.6);
			to(
				hungry,
				0.1 + (R ? 0.7 * wind - 0.8 * cut : 0.1),
				0.75 + (R ? 0.5 * cut : 0),
				0.55,
				0.35,
			);
			to(deep, -1.18, 0, -0.3, -0.1);
			to(wet * (1 - deep), -0.75, 0, -0.55, -0.4);
			to(iron, -0.95, 0.2, -0.4, 0);
			to(ice, 0.35 * s, 0.2, 0.7, 0.2);
			to(kind, 0.02 * s, 0, 0, 0);
			if (R) {
				to(over, 0.62, 0, 0.12, 0.4);
				to(
					this.passing === 2 ? Math.max(wind, cut) : 0,
					wind ? 1.1 : -0.35,
					0.9 * cut,
					0.3,
					0.3,
				);
			}
			this.turn(`sh${n}`, -s * up, s * fw * 0.8, 0);
			this.turn(`el${n}`, -s * el, s * fw * 0.5, 0);
			this.turn(`ha${n}`, -s * ha, 0, 0);
			for (let i = 0; i < 3; i++) {
				this.turn(
					`s${n}${i}`,
					-s *
						(0.1 * loud * Math.sin(t * 23 + i) +
							0.3 * hungry * Math.sin(t * 2 + i) -
							0.4 * deep -
							0.25 * kind),
					s * (i - 1) * -(0.15 * loud + 0.2 * hungry - 0.25 * deep),
					0,
				);
			}
		}
		for (const [n, d] of [
			["f", -1],
			["b", 1],
		] as const) {
			for (let i = 0; i < 3; i++) {
				this.turn(
					`c${n}${i}`,
					0.05 * Math.sin(t * 1.3 - i * 0.8 + d) * (1 - ice),
					0,
					(0.06 * Math.sin(t * 1.6 - i * 0.9 + d) + 0.1 * d * loud) *
						(1 - ice) -
						(i ? 0 : 0.8) * (0.9 * hungry + 0.55 * deep) +
						(i ? 0 : 0.2 * d * loud),
				);
			}
		}
		if (this.wear) {
			this.wear.breath +=
				(0.5 * loud * (0.5 + 0.5 * Math.sin(t * 8)) - this.wear.breath) *
				(1 - Math.exp(-dt * 7));
			this.wear.aim(-1.1, 0.2, 0, 1.2);
			if (loud > 0.5 && this.once("noise", 0.2, dt)) {
				this.play(0.8);
			}
			if (dt > 0 && this.sweep >= 0.3 && this.sweep - dt < 0.3) {
				this.play(0.45);
			}
		}
		void slow;
	}
}
