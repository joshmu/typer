// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The spider. A seamstress. It stands on needles, its jaws are shears, and what
 * it winds off the bobbin on its back it hangs up between its knees, line after
 * line. Nobody has read it to the end.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { Giant, type Lane } from "./giant";
import { type By, box, coat, cord, hex, level, plant, slung, V } from "./odds";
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

/**
 * Hip, knee, wrist (where the needle is set in) and point of each leg on the
 * near side, front to back.
 */
const LEG: readonly (readonly [P3, P3, P3])[] = [
	[
		[-0.4, 1.22, 0.16],
		[-1.18, 2.36, 0.72],
		[-2.02, 0, 0.92],
	],
	[
		[-0.24, 1.24, 0.2],
		[-0.6, 2.66, 1.0],
		[-0.92, 0, 1.52],
	],
	[
		[-0.06, 1.24, 0.2],
		[0.4, 2.74, 1.02],
		[0.72, 0, 1.56],
	],
	[
		[0.08, 1.22, 0.16],
		[1.3, 2.52, 0.74],
		[2.16, 0, 1.0],
	],
];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "body", at: [-0.1, 1.24, 0], up: "root" },
	{ name: "head", at: [-0.42, 1.2, 0], up: "body" },
	{ name: "shearR", at: [-0.78, 1.06, 0.02], up: "head" },
	{ name: "shearL", at: [-0.78, 1.06, -0.02], up: "head" },
	{ name: "waist", at: [0.12, 1.28, 0], up: "body" },
	{ name: "drop", at: [0.98, 1.3, 0], up: "waist" },
	...(["R", "L"] as const).flatMap((n): Joint[] => {
		const k = n === "R" ? 1 : -1;
		const z = (p: P3): P3 => [p[0], p[1], p[2] * k];
		return LEG.flatMap(([a, b, c], i): Joint[] => [
			{ name: `hip${i}${n}`, at: z(a), up: "body" },
			{ name: `knee${i}${n}`, at: z(b), up: `hip${i}${n}` },
			{ name: `tip${i}${n}`, at: z(c), up: `knee${i}${n}` },
		]);
	}),
];
export const SPIDER: Nature = {
	noun: "spider",
	state: { size: -1, heat: 0, noise: 0, heart: -1, body: 0, water: -1 },
	kg: 62,
	plates: 300,
	folds: 380,
	grain: 50,
	chains: [
		{ name: "head", joints: ["head"], stiff: 190, damp: 0.6 },
		{ name: "shears", joints: ["shearR", "shearL"], stiff: 700, damp: 0.7 },
		{ name: "bobbin", joints: ["waist", "drop"], stiff: 90, damp: 0.35 },
	],
	soles: (["R", "L"] as const).flatMap((n) =>
		[0, 1, 2, 3].map((i) => ({
			bone: `tip${i}${n}`,
			at: [LEG[i][2][0], 0, LEG[i][2][2] * (n === "R" ? 1 : -1)] as P3,
			half: [0.03, 0.03] as [number, number],
		})),
	),
	mouth: { bone: "head", at: [-0.95, 1.05, 0], dir: [-1, -0.2, 0] },
};
const SHELL = 0x17141d;
const STEEL = 0xaeb4ba;
const THREAD = 0xe9dcb8;
const WOOD = 0x6d4a2c;
const BRASS = 0xb08a45;
function model(): THREE.BufferGeometry {
	return shaped("spider", () => {
		const s = new Sculpt(J);
		const rnd = rng(8);
		// ---- a body no bigger than it needs: a fist, held up by eight threads of
		// steel
		s.of(M.pitch, 0x1b1822)
			.egg("body", [-0.14, 1.26, 0], [0.34, 0.17, 0.24], [0, 0, -0.08], 0.08)
			.egg("head", [-0.58, 1.18, 0], [0.22, 0.15, 0.17], [0, 0, 0.45], 0.05)
			.rod("body", [0.1, 1.26, 0], [0.24, 1.3, 0], 0.07, 0.06, 0.05);
		s.both((k) => {
			s.rod(
				"head",
				[-0.62, 1.12, 0.1 * k],
				[-0.8, 1.05, 0.05 * k],
				0.09,
				0.075,
				0.04,
			).rod(
				"head",
				[-0.76, 1.24, 0.05 * k],
				[-0.62, 1.22, 0.16 * k],
				0.035,
				0.045,
				0.03,
			);
		});
		s.skin(0.058, () => V(1, 0, 0), 0.004, 0.05, 0.1);
		coat(s, rnd, {
			gap: 0.4,
			wide: 0.17,
			lift: 0.7,
			lie: (p) => V(0.8, p.y > 1.2 ? 0.25 : -0.5, p.z * 1.5),
			hue: () => hex(0x1d1922),
			long: (p, n) =>
				p.x > -0.42 && n.y > -0.5 ? 0.15 : p.x < -0.6 && p.y < 1.12 ? 0.1 : 0,
		});
		s.of(M.lacquer, SHELL);
		for (let i = 0; i < 9; i++) {
			const a = (i / 8 - 0.5) * 2.0;
			s.blade(
				"body",
				V(
					0.1 - 0.36 * Math.cos(a) * 0.6,
					1.4 - 0.05 * Math.abs(a),
					Math.sin(a) * 0.19,
				),
				V(0.55, 0.9, Math.sin(a) * 0.7),
				V(-1, 0.4, 0),
				0.24 + 0.08 * Math.cos(a),
				0.055,
				0.5,
			);
		}
		// a thimble for a hood, pulled down as far as the eyes
		{
			const c = V(-0.56, 1.262, 0);
			const ax = V(-0.14, 0.95, 0).normalize();
			const p = (t: number): P3 => {
				const q = c.clone().addScaledVector(ax, t);
				return [q.x, q.y, q.z];
			};
			s.of(M.iron, 0x8f8a80).bar("head", p(0), p(0.045), 0.232, 0.232, 12, 0.8);
			let y = 0.03;
			for (const [h, a, b] of [
				[0.13, 0.208, 0.19],
				[0.1, 0.19, 0.165],
				[0.06, 0.165, 0.11],
				[0.02, 0.11, 0.05],
			] as const) {
				s.bar("head", p(y), p(y + h), a, b, 12);
				y += h;
			}
			const u = V(0, 0, 1);
			const v = V().crossVectors(ax, u);
			s.of(M.iron, 0x3a3836);
			for (let q = 0; q < 4; q++) {
				for (let i = 0; i < 12; i++) {
					const a = ((i + 0.5 * (q % 2) + 0.5) / 12) * Math.PI * 2;
					const o = V()
						.addScaledVector(u, Math.cos(a))
						.addScaledVector(v, Math.sin(a));
					const h = 0.075 + q * 0.055;
					const R =
						(0.208 - 0.018 * ((h - 0.03) / 0.13)) *
							(h > 0.16 ? 1 - (h - 0.16) * 0.5 : 1) +
						0.003;
					const m = c.clone().addScaledVector(ax, h).addScaledVector(o, R);
					const w = V().crossVectors(ax, o);
					s.face(
						"head",
						[0, 1, 2, 3].map((z) =>
							m
								.clone()
								.addScaledVector(ax, Math.cos(z * 1.571) * 0.019)
								.addScaledVector(w, Math.sin(z * 1.571) * 0.022),
						),
						0.35,
						o,
					);
				}
			}
		}
		// eight eyes under the rim of it, none of them the same size
		s.of(M.bone, 0xff9326);
		s.both((k) => {
			for (const [x, y, z, r] of [
				[-0.8, 1.205, 0.036, 0.026],
				[-0.785, 1.15, 0.082, 0.019],
				[-0.752, 1.225, 0.11, 0.015],
				[-0.722, 1.165, 0.14, 0.012],
			] as const) {
				const c = V(x, y, z * k);
				const o = V(-0.9, 0.1, z * 6 * k).normalize();
				const a = V(0, 1, 0).cross(o).normalize();
				const b = V().crossVectors(o, a);
				s.face(
					"head",
					[0, 1, 2, 3, 4, 5].map((i) =>
						c
							.clone()
							.addScaledVector(a, Math.cos(i * 1.047) * r * 1.3)
							.addScaledVector(
								b,
								Math.sin(i * 1.047) * r * 0.8 +
									Math.cos(i * 1.047) * r * 0.35 * k,
							),
					),
					7,
					o,
				);
			}
		});
		// ---- the shears. The rings are where its cheeks would be
		s.both((k, n) => {
			const b = `shear${n}`;
			const P = V(-0.78, 1.06, 0.022 * k);
			const d = V(-0.86, -0.42, 0).normalize();
			const up = V(-0.42, 0.86, 0).normalize();
			const at = (a: number, c: number, z = 0) =>
				P.clone()
					.addScaledVector(d, a)
					.addScaledVector(up, c * k)
					.add(V(0, 0, z * k));
			s.of(M.iron, STEEL);
			const e = 0.013;
			const prof: [number, number][] = [
				[-0.1, -0.035],
				[0.05, -0.05],
				[0.46, -0.03],
				[0.92, 0.03],
				[0.5, 0.062],
				[0.04, 0.052],
			];
			for (const f of [1, -1]) {
				s.face(
					b,
					prof.map(([a, c]) => at(a, c, f * e)),
					1,
					V(0, 0, f * k),
				);
			}
			for (let i = 0; i < prof.length; i++) {
				const [a, c] = prof[i];
				const [x, y] = prof[(i + 1) % prof.length];
				s.face(
					b,
					[at(a, c, e), at(x, y, e), at(x, y, -e), at(a, c, -e)],
					1,
					at((a + x) / 2, (c + y) / 2).sub(at(0.35, 0.01)),
				);
			}
			cord(
				s,
				b,
				[at(-0.06, 0), at(-0.18, 0.05, 0.03), at(-0.26, 0.13, 0.06)],
				0.026,
				2,
				4,
			);
			const ring = at(-0.33, 0.24, 0.1);
			cord(
				s,
				b,
				Array.from({ length: 9 }, (_, i) => {
					const a = (i / 8) * Math.PI * 2;
					return ring
						.clone()
						.addScaledVector(d, Math.cos(a) * 0.125)
						.addScaledVector(up, Math.sin(a) * 0.095);
				}),
				0.022,
				10,
				4,
			);
		});
		s.of(M.brass, BRASS).bar(
			"head",
			[-0.78, 1.06, -0.055],
			[-0.78, 1.06, 0.055],
			0.036,
			0.036,
			6,
		);
		// ---- eight legs: two thin bones, a brass cup, and a needle as long as you
		// are, with the thread still in its eye
		s.both((k, n) =>
			LEG.forEach(([a, b, c], i) => {
				const A = V(a[0], a[1], a[2] * k);
				const B = V(b[0], b[1], b[2] * k);
				const C = V(c[0], c[1], c[2] * k);
				const hip = `hip${i}${n}`;
				const knee = `knee${i}${n}`;
				const out = V(B.x - A.x, 0, B.z - A.z).normalize();
				s.of(M.lacquer, SHELL);
				const m = A.clone()
					.lerp(B, 0.45)
					.addScaledVector(out, -0.05)
					.add(V(0, 0.1, 0));
				cord(
					s,
					hip,
					[A, m, B],
					(t) =>
						0.058 - 0.026 * t + 0.016 * Math.exp(-(((t - 0.18) / 0.14) ** 2)),
					5,
					5,
				);
				s.blade(
					hip,
					B.clone().add(V(0, -0.03, 0)),
					V(out.x * 0.3, 1, out.z * 0.3),
					out,
					0.24,
					0.055,
					0.5,
				);
				for (let q = 1; q < 4; q++) {
					s.blade(
						hip,
						A.clone()
							.lerp(B, 0.18 + q * 0.2)
							.add(V(0, 0.05, 0)),
						V(out.x * 0.9, 0.9, out.z * 0.9),
						out,
						0.11,
						0.028,
						0.5,
					);
				}
				const W = B.clone().lerp(C, 0.36);
				const D = V().subVectors(C, B).normalize();
				cord(
					s,
					knee,
					[B, B.clone().lerp(W, 0.5).addScaledVector(out, 0.035), W],
					(t) => 0.046 - 0.014 * t,
					3,
					5,
				);
				s.of(M.brass, BRASS).bar(
					knee,
					[W.x - D.x * 0.09, W.y - D.y * 0.09, W.z - D.z * 0.09],
					[W.x + D.x * 0.05, W.y + D.y * 0.05, W.z + D.z * 0.05],
					0.046,
					0.034,
					6,
				);
				s.of(M.iron, STEEL);
				const side = V(-out.z, 0, out.x).normalize();
				const E0 = W.clone().addScaledVector(D, 0.03);
				const E1 = W.clone().addScaledVector(D, 0.34);
				for (const e of [1, -1]) {
					cord(
						s,
						knee,
						[
							E0,
							E0.clone()
								.lerp(E1, 0.5)
								.addScaledVector(side, 0.034 * e),
							E1,
						],
						0.017,
						2,
						3,
					);
				}
				s.part("needle", knee, 7800, () =>
					s.bar(
						knee,
						[E1.x - D.x * 0.02, E1.y - D.y * 0.02, E1.z - D.z * 0.02],
						[C.x, C.y, C.z],
						0.03,
						0.003,
						6,
					),
				);
				if (i !== 1) {
					s.of(M.cloth, THREAD);
					const q = E0.clone().lerp(E1, 0.5);
					cord(
						s,
						knee,
						[
							q.clone().addScaledVector(side, -0.05),
							q
								.clone()
								.addScaledVector(out, 0.07)
								.add(V(0, -0.12, 0)),
							q
								.clone()
								.addScaledVector(out, 0.1 + 0.08 * rnd())
								.add(V(0, -0.42 - 0.3 * rnd(), 0.05)),
						],
						0.011,
						3,
						3,
					);
				}
			}),
		);
		// ---- the bobbin
		{
			const c = V(0.62, 1.4, 0);
			const ax = V(0.9, 0.3, 0).normalize();
			const p = (t: number): P3 => {
				const q = c.clone().addScaledVector(ax, t);
				return [q.x, q.y, q.z];
			};
			s.of(M.concrete, WOOD);
			for (const [t, r] of [
				[-0.4, 0.27],
				[0.36, 0.33],
			] as const) {
				s.bar("waist", p(t), p(t + 0.055), r, r * 0.96, 12);
			}
			s.bar("waist", p(-0.47), p(-0.4), 0.1, 0.13, 7).bar(
				"waist",
				p(0.415),
				p(0.5),
				0.13,
				0.08,
				7,
			);
			const a = V(0, 0, 1);
			const u = V().crossVectors(ax, a);
			s.of(M.cloth, THREAD);
			const N = 13;
			const G = 11;
			for (let i = 0; i < N; i++) {
				const t0 = -0.345 + (0.705 * i) / N;
				const t1 = t0 + 0.705 / N;
				const R = (t: number) =>
					0.215 +
					0.085 * Math.sin(Math.PI * clamp((t + 0.36) / 0.74)) +
					0.012 * Math.sin(i * 2.3);
				s.hued(hex(THREAD).multiplyScalar(0.62 + 0.38 * ((i * 0.618) % 1)));
				const tm = (t0 + t1) / 2;
				const ring = (t: number, r: number, j: number) => {
					const g = ((j + 0.3 * (i % 2)) / G) * Math.PI * 2;
					return c
						.clone()
						.addScaledVector(ax, t + 0.022 * Math.sin(g * 2 + i))
						.addScaledVector(a, Math.cos(g) * r)
						.addScaledVector(u, Math.sin(g) * r);
				};
				for (let j = 0; j < G; j++) {
					const o = ring(tm, R(tm), j + 0.5).sub(c);
					o.addScaledVector(ax, -o.dot(ax));
					s.face(
						"waist",
						[
							ring(t0, R(t0) - 0.012, j),
							ring(t0, R(t0) - 0.012, j + 1),
							ring(tm, R(tm) + 0.02, j + 1),
							ring(tm, R(tm) + 0.02, j),
						],
						0.8,
						o.clone().addScaledVector(ax, -0.2),
					);
					s.face(
						"waist",
						[
							ring(tm, R(tm) + 0.02, j),
							ring(tm, R(tm) + 0.02, j + 1),
							ring(t1, R(t1) - 0.012, j + 1),
							ring(t1, R(t1) - 0.012, j),
						],
						1,
						o.clone().addScaledVector(ax, 0.2),
					);
				}
			}
			// what it has been stuck with, and has kept
			for (let i = 0; i < 9; i++) {
				const g = 0.5 + i * 0.95;
				const t = -0.26 + 0.065 * i;
				const o = V()
					.addScaledVector(a, Math.cos(g))
					.addScaledVector(u, Math.abs(Math.sin(g)) * (u.y > 0 ? 1 : -1));
				const q = c.clone().addScaledVector(ax, t);
				const d = o.clone().addScaledVector(ax, 0.55).normalize();
				const e = q
					.clone()
					.addScaledVector(o, 0.26)
					.addScaledVector(d, 0.26 + 0.1 * rnd());
				s.of(M.iron, STEEL);
				cord(
					s,
					"waist",
					[
						q.clone().addScaledVector(o, 0.24),
						q.clone().addScaledVector(o, 0.26).addScaledVector(d, 0.12),
						e,
					],
					0.009,
					1,
					3,
				);
				s.of(M.lacquer, i % 3 ? 0x2b4a4d : 0xc0a878).bar(
					"waist",
					[e.x - d.x * 0.03, e.y - d.y * 0.03, e.z - d.z * 0.03],
					[e.x + d.x * 0.03, e.y + d.y * 0.03, e.z + d.z * 0.03],
					0.034,
					0.024,
					5,
				);
			}
		}
		// ---- what it has written. The lines are strung from knee to knee on the
		// far side, and read from the road
		const kn = (i: number, n: "R" | "L", down = 0) => {
			const [, b, c] = LEG[i];
			const k = n === "R" ? 1 : -1;
			return V(b[0], b[1], b[2] * k).lerp(V(c[0], c[1], c[2] * k), down);
		};
		s.of(M.cloth, THREAD);
		for (const [i, j] of [
			[0, 1],
			[1, 2],
			[2, 3],
		] as const) {
			for (const d of [0.02, 0.16, 0.3, 0.44]) {
				slung(
					s,
					kn(i, "L", d),
					`knee${i}L`,
					kn(j, "L", d * 0.96),
					`knee${j}L`,
					0.05 + 0.06 * d,
					0.0095,
					4,
				);
			}
		}
		for (const i of [0, 1, 2, 3]) {
			slung(
				s,
				kn(i, "R", 0.0),
				`knee${i}R`,
				kn(i, "L", 0.0),
				`knee${i}L`,
				0.1,
				0.008,
				5,
			);
		}
		slung(s, kn(3, "R"), "knee3R", V(0.98, 1.52, 0), "drop", -0.02, 0.009, 4);
		slung(s, kn(3, "L"), "knee3L", V(0.98, 1.52, 0), "drop", -0.02, 0.009, 4);
		const hand = (i: number, j: number, d: number, seed: number) => {
			const A = kn(i, "L", d);
			const B = kn(j, "L", d * 0.96);
			const a = s.bone(`knee${i}L`);
			const b = s.bone(`knee${j}L`);
			const L = A.distanceTo(B);
			const X = V().subVectors(B, A).normalize();
			const r2 = rng(seed);
			const adv = 0.082;
			const N = Math.floor((L * 0.88) / adv);
			const Z = V(0, 0, 1);
			let last: [number, number] | null = null;
			for (let l = 0; l < N; l++) {
				const tall = [0.075, 0.075, 0.17, 0.08, -0.1, 0.07, 0.15][
					Math.floor(r2() * 7)
				];
				if (r2() < 0.13) {
					last = null;
					continue;
				}
				const G = 7;
				for (let q = last ? 1 : 0; q <= G; q++) {
					const f = q / G;
					const a0 = f * Math.PI * 2;
					const t = 0.06 + ((l + f) * adv) / L;
					const sag = (0.05 + 0.06 * d) * 4 * t * (1 - t);
					const y =
						(tall > 0 ? tall : -tall * -0.8) * (0.5 - 0.5 * Math.cos(a0));
					const p = A.clone()
						.lerp(B, t)
						.addScaledVector(X, 0.036 * Math.sin(a0) + 0.22 * y)
						.add(V(0, y - sag + 0.014, 0.012));
					const w: By = [
						[a, 1 - t],
						[b, t],
					];
					const id: [number, number] = [
						s.vert(p.clone().add(V(-0.01, 0.0125, 0)), Z, w, X),
						s.vert(p.clone().add(V(0.01, -0.0125, 0)), Z, w, X),
					];
					if (last) {
						s.tri(last[0], last[1], id[1]).tri(last[0], id[1], id[0]);
					}
					last = id;
				}
			}
		};
		s.hued(hex(0xfff4d6));
		let k = 1;
		for (const [i, j] of [
			[0, 1],
			[1, 2],
			[2, 3],
		] as const) {
			for (const d of [0.02, 0.16, 0.3]) {
				hand(i, j, d, k++);
			}
		}
		for (let i = 0; i < 5; i++) {
			const t = 0.15 + 0.17 * i;
			const p = kn(1, "L", 0.44).lerp(kn(2, "L", 0.44), t);
			s.as(K.hair, rnd()).hued(hex(THREAD));
			cord(
				s,
				[
					["knee1L", 1 - t],
					["knee2L", t],
				],
				[
					p,
					p.clone().add(V(0.03, -0.14, 0)),
					p.clone().add(V(0.05 * rnd(), -0.24 - 0.3 * rnd(), 0)),
				],
				0.007,
				2,
				3,
			);
		}
		s.as(K.body);
		s.of(M.cloth, THREAD);
		cord(
			s,
			"drop",
			[
				V(0.98, 1.5, 0),
				V(1.12, 1.3, 0.03),
				V(1.06, 0.98, 0.0),
				V(1.14, 0.62, 0.02),
			],
			0.01,
			5,
			3,
		);
		s.of(M.iron, STEEL).bar(
			"drop",
			[1.14, 0.66, 0.02],
			[1.16, 0.2, 0.03],
			0.017,
			0.002,
			4,
		);
		void box;
		return s.build(7200);
	});
}
const T = V();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
export class Spider extends Giant {
	private down = { h: 0, x: 0, wide: 1, high: 0, front: 0, fold: 0 };
	private stab = 9;
	private hit = 0;
	private sewn = 0;
	constructor() {
		super(J, model(), SPIDER, [0.44, 0.92, 1.45, 2.35, 4.9, 5.9], 2.8, {
			width: 4.4,
			height: 2.9,
			depth: 3.2,
		});
		this.ready();
	}
	get reaching() {
		return 0.35 * this.k * (this.k < 3 ? 1 : 0);
	}
	/**
	 * Between its stitches: straight on, with four needles coming down on either
	 * side of you.
	 */
	protected way(how: string, s: State): Lane | null {
		return how === "tiptoe" && s.size > 0
			? { z: 0, done: 2.4 }
			: how === "climb" && s.size > 0
				? { z: 0, done: 2.4 }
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
		const huge = c(w.huge);
		const tiny = c(w.tiny);
		const cry =
			this.act_ === "notice" || this.act_ === "become" || this.act_ === "strain"
				? smooth(0, 0.12, this.at) *
					(1 - smooth(0.6, 1.2, this.at)) *
					(1 - deep)
				: 0;
		this.stab += dt;
		if ((hungry > 0.5 || this.passing === 1) && this.stab > 1.35) {
			this.stab = 0;
			this.sewn++;
		}
		this.hit =
			this.stab < 1
				? smooth(0, 0.3, this.stab) * (1 - smooth(0.34, 0.42, this.stab))
				: 0;
		const d = this.down;
		const e = dt ? 1 - Math.exp(-dt * 6 * slow ** 0.5) : 1;
		const to = {
			h:
				-0.62 * deep -
				0.42 * wet -
				0.3 * iron -
				0.34 * kind +
				0.42 * loud +
				0.3 * huge +
				0.22 * burn +
				0.1 * ice -
				0.45 * this.crouch,
			x: -0.22 * hungry + 0.1 * loud,
			wide:
				1 - 0.62 * deep + 0.14 * wet + 0.16 * iron - 0.05 * loud + 0.1 * kind,
			high: loud,
			front: Math.max(loud, 0.7 * hungry, 0.9 * ice, 0.8 * burn, 0.55 * cry),
			fold: deep,
		};
		for (const n in d) {
			d[n as "h"] += (to[n as "h"] - d[n as "h"]) * e;
		}
		const bob = 0.035 * Math.sin(t * 2.1) + 0.02 * Math.sin(t * 3.7);
		p.r("root", 0, 0.46 - 0.16 * huge, 0);
		p.m(
			"body",
			d.x + 0.03 * Math.sin(t * 1.3),
			d.h + bob * (1 - deep) * (1 - iron),
			0.03 * Math.sin(t * 1.7),
		).r(
			"body",
			0.04 * Math.sin(t * 1.1),
			0,
			-0.52 * loud +
				0.24 * hungry +
				0.26 * kind +
				0.1 * wet -
				0.2 * burn -
				0.3 * ice +
				0.12 * deep,
		);
		if (tiny) {
			p.b("head").scale.setScalar(1 + 0.45 * tiny);
		}
		const y = this.look.x * (1 - deep);
		const u = -this.look.y;
		const tick = Math.sign(Math.sin(t * 1.9)) * 0.1 * (1 - deep) * (1 - kind);
		this.turn(
			"head",
			tick + 0.3 * kind,
			y * 0.8 + tick,
			0.02 -
				0.14 * loud -
				0.42 * huge +
				0.35 * deep +
				0.18 * wet +
				0.1 * kind +
				u * 0.4 -
				0.2 * cry,
		);
		const snip = Math.max(0, Math.sin(t * 4.4)) ** 3;
		const gape =
			clamp(
				0.1 +
					0.16 * snip * (1 - kind) +
					0.62 * loud * (0.8 + 0.2 * Math.sin(t * 17)) +
					0.55 * hungry * (0.35 + 0.65 * Math.max(0, Math.sin(t * 6.5))) +
					0.5 * cry +
					0.45 * ice +
					0.4 * burn -
					0.08 * kind,
				0,
				0.75,
			) *
				(1 - deep) +
			0.02;
		this.turn("shearR", 0, 0, -gape * 0.6).turn("shearL", 0, 0, gape * 0.6);
		this.turn(
			"waist",
			0,
			0.12 * Math.sin(t * 0.9),
			0.1 * Math.sin(t * 1.4) +
				0.62 * loud -
				0.12 * hungry -
				0.3 * deep -
				0.32 * wet -
				0.25 * iron +
				0.2 * huge,
		);
		this.turn(
			"drop",
			0.15 * Math.sin(t * 1.5),
			0,
			0.22 * Math.sin(t * 1.9) - 0.4 * loud + 0.3 * deep,
		);
		if (this.wear) {
			this.wear.breath +=
				(0.5 * loud * (0.5 + 0.5 * Math.sin(t * 4)) - this.wear.breath) *
				(1 - Math.exp(-dt * 9));
			this.wear.aim(-0.9, -0.1, 0, 1.4);
			if (
				loud > 0.5 &&
				this.since.noise !== undefined &&
				this.since.noise > 0.3 &&
				this.since.noise - dt / slow <= 0.3
			) {
				this.play(1);
			}
		}
		this.lift = Math.max(this.hit, 0);
		this.iron = iron;
		this.kindly += (kind - this.kindly) * e;
		this.walk = (1 - Math.max(deep, iron, ice, wet)) * (1 - 0.6 * kind);
	}
	private lift = 0;
	private iron = 0;
	private kindly = 0;
	private walk = 1;
	protected after() {
		const p = this.p;
		const d = this.down;
		const t = this.t;
		const root = p.b("root");
		LEG.forEach(([, b, c], i) => {
			for (const [n, k] of [
				["R", 1],
				["L", -1],
			] as const) {
				const s = i * 2 + (k > 0 ? 0 : 1);
				let up2 = 0;
				/* now and then one of them is put down somewhere else */
				const step = (t * 0.23 + s * 0.375) % 1;
				const up =
					step < 0.1 ? Math.sin((step / 0.1) * Math.PI) * this.walk : 0;
				T.set(
					c[0] * d.wide + (d.fold ? -0.15 * d.fold : 0),
					0.24 * up,
					c[2] * k * d.wide,
				);
				T.x +=
					0.1 *
					Math.sin(s * 2.4 + Math.floor(t * 0.23 + s * 0.375)) *
					this.walk;
				const f = i === 0 ? d.front : i === 1 ? d.high * 0.55 : 0;
				if (f > 0) {
					const w = 0.16 * Math.sin(t * 5 + s);
					T.lerp(
						P.set(
							-2.15 + 0.55 * i,
							2.15 - 0.9 * i + w + 0.9 * d.high,
							(0.95 + 0.2 * i) * k,
						),
						f,
					);
				}
				if (this.lift > 0 && (s + this.sewn) % 2 === 0) {
					T.y += 1.0 * this.lift;
				}
				if (k > 0 && this.passing) {
					/* it lifts each needle over him, and puts it down where he was */
					const o = this.him.x - (c[0] * 0.95 + c[2] * 0.3);
					const h = smooth(-2.0, -1.35, o) * (1 - smooth(0.3, 0.44, o));
					T.y += 2.05 * h;
					T.x += Math.sign(c[0]) * 1.55 * h;
					up2 = h;
				}
				if (this.kindly > 0 && i === 0 && k > 0) {
					T.lerp(P.set(-2.25, 0.55, 0.75), this.kindly);
				}
				const pole: [number, number, number] = [
					b[0] * 0.55 * (1 - 0.4 * d.fold),
					1,
					0.55 * k * (1 - 0.7 * d.fold) * (1 - 0.8 * up2),
				];
				pole[1] += up2;
				plant(
					p,
					[`hip${i}${n}`, `knee${i}${n}`, `tip${i}${n}`],
					T,
					pole,
					[0, 0, 0],
					1.12,
				);
			}
		});
		/* the needle on the end of its thread hangs, whatever the rest does */
		const o = p.b("drop");
		Q.copy(o.quaternion);
		level(o, root).quaternion.multiply(Q);
		void E;
	}
}
const P = V();
