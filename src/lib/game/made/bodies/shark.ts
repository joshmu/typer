// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The shark. Nobody told it where the sea stops. The ground goes up round it
 * like water, turf and stones and all, and what runs out between its teeth is
 * the only sea for miles.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { Giant, type Lane } from "./giant";
import { cord, hex, mix, V } from "./odds";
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

const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "wake", at: [0.6, 0, 0], up: "root" },
	{ name: "wake1", at: [2.7, 0, 0], up: "root" },
	{ name: "mid", at: [1.0, 1.1, 0], up: "root" },
	{ name: "rear", at: [1.55, 1.05, 0], up: "mid" },
	{ name: "chest", at: [0.0, 1.15, 0], up: "mid" },
	{ name: "head", at: [-0.95, 1.22, 0], up: "chest" },
	{ name: "gum", at: [-1.3, 1.1, 0], up: "head" },
	{ name: "jaw", at: [-1.02, 0.98, 0], up: "head" },
	{ name: "fin", at: [0.3, 1.66, 0], up: "chest" },
	{ name: "wingR", at: [-0.42, 0.92, 0.44], up: "chest" },
	{ name: "wingL", at: [-0.42, 0.92, -0.44], up: "chest" },
	{ name: "tail0", at: [2.7, 0.1, 0], up: "root" },
	{ name: "tail1", at: [2.82, 0.62, 0], up: "tail0" },
];
export const SHARK: Nature = {
	noun: "shark",
	state: { size: -1, heat: 0, noise: 0, heart: -1, body: 0, water: 1 },
	kg: 940,
	plates: 300,
	folds: 360,
	grain: 52,
	chains: [
		{ name: "body", joints: ["chest", "head"], stiff: 130, damp: 0.6 },
		{ name: "jaws", joints: ["gum", "jaw"], stiff: 620, damp: 0.6 },
		{ name: "fins", joints: ["fin"], stiff: 220, damp: 0.4 },
		{ name: "wings", joints: ["wingR", "wingL"], stiff: 110, damp: 0.45 },
		{ name: "tail", joints: ["tail0", "tail1"], stiff: 90, damp: 0.4 },
	],
	soles: [
		{ bone: "root", at: [-0.2, 0, 0.62], half: [0.5, 0.2] },
		{ bone: "root", at: [0.9, 0, -0.62], half: [0.5, 0.2] },
		{ bone: "root", at: [2.7, 0, 0.1], half: [0.3, 0.15] },
	],
	mouth: { bone: "head", at: [-1.7, 1.0, 0], dir: [-1, 0, 0] },
};
const BACK = 0x2c353d;
const BELLY = 0xcfcabb;
const GUM = 0x5c1b20;
const TOOTH = 0xefe6cf;
const SEA = 0x3f7f88;
/**
 * A fin: a row of `[front, back]` edges from the root to the tip, thick in the
 * first third.
 */
function fin(
	s: Sculpt,
	bone: string,
	rows: [THREE.Vector3, THREE.Vector3][],
	out: THREE.Vector3,
	thick: number,
	hue: (t: number) => THREE.Color,
) {
	const N = rows.length - 1;
	const mid = rows.map(([a, b], i) => a.clone().lerp(b, 0.34));
	const w = (i: number) => thick * (1 - (i / N) * 0.86);
	for (let i = 0; i < N; i++) {
		for (const k of [1, -1]) {
			const o = out.clone().multiplyScalar(k);
			const m0 = mid[i].clone().addScaledVector(o, w(i));
			const m1 = mid[i + 1].clone().addScaledVector(o, w(i + 1));
			s.hued(hue((i + 0.5) / N));
			s.face(
				bone,
				[rows[i][0], m0, m1, rows[i + 1][0]],
				0.95,
				o
					.clone()
					.add(rows[i][0].clone().sub(mid[i]).normalize().multiplyScalar(0.35)),
			);
			s.face(bone, [m0, rows[i][1], rows[i + 1][1], m1], 0.95, o);
		}
	}
}
function model(): THREE.BufferGeometry {
	return shaped("shark", () => {
		const s = new Sculpt(J);
		const rnd = rng(41);
		// ---- one long muscle. What is behind the fourth rib nobody has seen, it
		// is under the field
		s.of(M.cloth, BACK)
			.egg("chest", [-0.02, 1.16, 0], [1.2, 0.6, 0.52], [0, 0, -0.03], 0.2)
			.egg("mid", [0.95, 1.1, 0], [0.95, 0.52, 0.42], [0, 0, 0], 0.2)
			.rod("rear", [1.55, 1.05, 0], [2.1, 0.98, 0], 0.36, 0.24, 0.2)
			.egg("head", [-1.08, 1.26, 0], [0.72, 0.42, 0.45], [0, 0, -0.06], 0.16);
		// a brow, a socket under it, and gills that were cut and not grown
		s.rod("head", [-1.4, 1.4, 0], [-1.86, 1.46, 0], 0.24, 0.12, 0.12);
		s.both((k) => {
			s.rod(
				"head",
				[-1.74, 1.43, 0.11 * k],
				[-1.05, 1.58, 0.33 * k],
				0.055,
				0.1,
				0.07,
			).egg(
				"head",
				[-1.46, 1.375, 0.36 * k],
				[0.12, 0.05, 0.075],
				[0, 0.25 * k, -0.24],
				0.03,
				true,
			);
			for (let i = 0; i < 5; i++) {
				s.rod(
					"chest",
					[-0.6 + i * 0.105, 1.42 - i * 0.012, 0.52 * k],
					[-0.66 + i * 0.105, 0.98 + i * 0.012, 0.54 * k],
					0.034,
					0.034,
					0.02,
					true,
				);
			}
		});
		s.egg(
			"head",
			[-1.52, 0.93, 0],
			[0.7, 0.27, 0.36],
			[0, 0, 0.16],
			0.05,
			true,
		);
		s.skin(0.08, () => V(1, 0, 0), 0.006, 0.09, 0.12);
		const pale = hex(BELLY);
		const dark = hex(BACK);
		const gum = hex(GUM);
		s.paint((p, n, c) => {
			const inside =
				p.x < -0.9 &&
				((p.x + 1.52) / 0.76) ** 2 +
					((p.y - 0.93) / 0.33) ** 2 +
					(p.z / 0.4) ** 2 <
					1.1;
			if (inside) {
				c.copy(gum).multiplyScalar(0.4);
				return;
			}
			const line =
				1.1 + 0.04 * Math.sin(p.x * 7) + (p.x < -1.1 ? (-1.1 - p.x) * 0.22 : 0);
			c.copy(dark).lerp(pale, smooth(line + 0.05, line - 0.05, p.y));
			c.multiplyScalar(1 - 0.45 * smooth(0.5, 1, n.y));
		});
		// what it has instead of a nose: a saw, on edge, for going through whatever
		// is in front of it
		const blade = (t: number, e: number, z: number) =>
			V(
				mix(-1.72, -3.02, t),
				mix(1.47, 1.66, t) +
					e * mix(0.15, 0.062, t) -
					0.05 * Math.sin(Math.PI * t),
				z,
			);
		s.of(M.iron, 0x8c887c);
		for (let i = 0; i < 5; i++) {
			const a = i / 5;
			const b = (i + 1) / 5;
			for (const k of [1, -1]) {
				for (const e of [1, -1]) {
					s.face(
						"head",
						[
							blade(a, 0, 0.055 * k * (1 - a * 0.5)),
							blade(b, 0, 0.055 * k * (1 - b * 0.5)),
							blade(b, e, 0.012 * k),
							blade(a, e, 0.012 * k),
						],
						1,
						V(0, 0.25 * e, k),
					);
				}
			}
		}
		s.face(
			"head",
			[
				blade(1, 1, 0.012),
				blade(1, -1, 0.012),
				blade(1, -1, -0.012),
				blade(1, 1, -0.012),
			],
			1,
			V(-1, 0, 0),
		);
		s.of(M.bone, 0xd8ccb0);
		for (let i = 0; i < 10; i++) {
			for (const e of [1, -1]) {
				if ((i === 3 && e > 0) || (i === 7 && e < 0)) {
					continue;
				}
				const t = 0.1 + i * 0.094;
				s.blade(
					"head",
					blade(t, e * 0.8, 0),
					V(-0.55, e, 0),
					V(0, 0, 1),
					(0.23 - 0.1 * t) * (0.85 + 0.3 * rnd()),
					0.085,
					0.35,
				);
			}
		}
		// the jaws are not fastened to anything it minds losing
		const ring = (y0: number, y1: number, w: number): THREE.Vector3[] => [
			V(-1.0, y1, w),
			V(-1.4, mix(y1, y0, 0.6), w * 0.98),
			V(-1.74, y0, w * 0.6),
			V(-1.84, y0, 0),
			V(-1.74, y0, -w * 0.6),
			V(-1.4, mix(y1, y0, 0.6), -w * 0.98),
			V(-1.0, y1, -w),
		];
		const U = ring(1.17, 0.98, 0.345);
		const D = ring(0.7, 0.9, 0.335);
		s.of(M.leather, 0x35161a);
		cord(s, "gum", U, (t) => 0.062 + 0.02 * Math.sin(Math.PI * t), 12, 6);
		cord(
			s,
			"gum",
			U.map((p) => V(p.x * 0.88 - 0.12, p.y + 0.05, p.z * 0.6)),
			0.1,
			8,
			5,
		);
		s.of(M.cloth, 0x9a958a);
		cord(
			s,
			"jaw",
			D.map((p) => p.clone().add(V(0.02, -0.055, 0))),
			(t) => 0.07 + 0.035 * Math.sin(Math.PI * t),
			12,
			6,
		);
		s.of(M.leather, 0x35161a);
		cord(
			s,
			"jaw",
			D.map((p) => V(p.x * 0.92 - 0.06, p.y - 0.01, p.z * 0.8)),
			0.07,
			8,
			5,
		);
		s.face(
			"jaw",
			D.map((p) => p.clone().add(V(0, -0.03, 0))),
			0.4,
			V(0, 1, 0),
		);
		s.of(M.cloth, 0x9a958a).face(
			"jaw",
			D.map((p) => p.clone().add(V(0.02, -0.12, 0))),
			0.7,
			V(0, -1, 0),
		);
		// ---- teeth, three rows of them, because it does not count
		const teeth = (l: THREE.Vector3[], bone: string, up: number) => {
			const c = new THREE.CatmullRomCurve3(l);
			s.of(M.bone, TOOTH);
			for (let r = 0; r < 3; r++) {
				const N = 17 - r * 3;
				for (let i = 0; i < N; i++) {
					const t = (i + 0.5 + 0.25 * (r % 2)) / N;
					if (t > 1) {
						continue;
					}
					const p = c.getPoint(t);
					const d = c.getTangent(t);
					const o = V(d.z, 0, -d.x).normalize();
					if (o.dot(V(p.x + 1.1, 0, p.z)) < 0) {
						o.negate();
					}
					const front = 1 - Math.abs(t - 0.5) * 1.3;
					const lean = 0.42 - r * 0.5 + 0.2 * (rnd() - 0.5);
					s.hued(hex(TOOTH).multiplyScalar(0.7 + 0.4 * rnd() - r * 0.12)).blade(
						bone,
						p
							.clone()
							.addScaledVector(o, 0.035 - r * 0.05)
							.add(V(0, up * 0.035, 0)),
						V(0, up, 0).addScaledVector(o, lean),
						o,
						(0.1 + 0.21 * front) * (0.65 + 0.6 * rnd()) * (1 - r * 0.15),
						0.058 + 0.022 * front,
						0.45,
					);
				}
			}
		};
		teeth(U, "gum", -1);
		teeth(D, "jaw", 1);
		// the eye: a slit under the bone, and no more in it than there has to be
		s.of(M.bone, 0xd9e6c8);
		s.both((k) => {
			const c = V(-1.475, 1.365, 0.372 * k);
			const o = V(-0.3, -0.1, k).normalize();
			const a = V(0.95, 0.24, 0.27 * k).normalize();
			const b = V(0, 1, 0);
			s.face(
				"head",
				[
					c.clone().addScaledVector(a, -0.07),
					c.clone().addScaledVector(a, -0.01).addScaledVector(b, 0.013),
					c.clone().addScaledVector(a, 0.055).addScaledVector(b, 0.01),
					c.clone().addScaledVector(b, -0.022),
				],
				6,
				o,
			);
		});
		// plates down its back and along its side, and what has settled on them
		s.of(M.bone, 0x4b545a);
		for (let i = 0; i < 13; i++) {
			const x = -0.95 + i * 0.2;
			if (x > -0.42 && x < 0.72) {
				continue;
			}
			const y =
				1.62 -
				0.1 * Math.max(0, x - 0.5) ** 2 -
				0.05 * Math.max(0, -x - 0.5) +
				(x < -0.5 ? 0.05 : 0);
			s.blade(
				x < -0.8 ? "head" : x < 0.6 ? "chest" : "mid",
				V(x, y - 0.03, 0),
				V(1, 0.75, 0),
				V(-1, 1, 0),
				0.24,
				0.15,
				0.45,
			);
		}
		s.both((k) => {
			for (let i = 0; i < 9; i++) {
				const x = -0.12 + i * 0.19;
				const z = 0.52 - 0.1 * Math.max(0, x) ** 2 * 0.9;
				s.blade(
					x < 0.6 ? "chest" : "mid",
					V(x, 1.2, (z - 0.02) * k),
					V(1, 0.05, 0.42 * k),
					V(0, 0.2, k),
					0.21,
					0.13,
					0.4,
				);
			}
		});
		{
			const l = [...s.spots()].filter(
				(q) =>
					q.p.x > -1.3 &&
					q.p.x < 1.6 &&
					q.p.y > 1.15 &&
					Math.abs(q.p.z) > 0.1 &&
					q.c.r < 0.12,
			);
			s.of(M.bone, 0xa7a491);
			for (let i = 0; i < 26 && l.length; i++) {
				const q = l[Math.floor(rnd() * l.length)];
				for (let g = 0; g < 2; g++) {
					const o = q.p
						.clone()
						.add(V((rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.08, 0));
					s.hued(hex(0xa7a491).multiplyScalar(0.5 + 0.6 * rnd())).blade(
						"chest",
						o.addScaledVector(q.n, -0.012),
						q.n,
						V(1, 0, 0),
						0.045 + 0.02 * rnd(),
						0.075,
						0.6,
						q.w,
					);
				}
			}
		}
		// ---- fins: a scythe with two bites out of it, two wings, and a tail that
		// stands up by itself, further back than you thought
		const slate = (t: number) => hex(BACK).multiplyScalar(0.92 - 0.35 * t);
		s.of(M.leather, BACK);
		const z0 = V(0, 0, 1);
		{
			const n = 9;
			const rows = Array.from(
				{ length: n },
				(_, i): [THREE.Vector3, THREE.Vector3] => {
					const t = i / (n - 1);
					const y = mix(1.52, 2.98, t);
					const f = mix(-0.42, 0.98, t ** 0.95) - 0.16 * Math.sin(Math.PI * t);
					const b =
						mix(0.86, 1.12, t ** 1.5) -
						0.2 * Math.sin(Math.PI * t) -
						(i === 3 ? 0.13 : i === 6 ? 0.1 : 0);
					return [V(f, y, 0), V(Math.max(b, f + 0.012), y - 0.02, 0)];
				},
			);
			fin(s, "fin", rows, z0, 0.075, slate);
		}
		s.both((k, n) => {
			const o = V(0.05, 1, 0.42 * k).normalize();
			const rows = Array.from(
				{ length: 7 },
				(_, i): [THREE.Vector3, THREE.Vector3] => {
					const t = i / 6;
					const f = V(
						mix(-0.62, 0.52, t ** 0.85),
						mix(0.96, 0.4, t),
						mix(0.36, 1.5, t) * k,
					);
					const b = V(
						mix(0.1, 0.62, t) -
							0.16 * Math.sin(Math.PI * t) -
							(i === 4 ? 0.06 : 0),
						mix(0.92, 0.38, t),
						mix(0.34, 1.44, t) * k,
					);
					return [f, b];
				},
			);
			fin(s, `wing${n}`, rows, o, 0.055, slate);
		});
		{
			const rows = Array.from(
				{ length: 9 },
				(_, i): [THREE.Vector3, THREE.Vector3] => {
					const t = i / 8;
					const y = mix(-0.12, 2.2, t);
					return [
						V(2.4 + 1.15 * t ** 1.5 - 0.1 * Math.sin(Math.PI * t), y, 0),
						V(
							Math.max(
								3.22 -
									0.22 * Math.sin(Math.PI * Math.min(1, t * 1.25)) +
									0.44 * t ** 2 -
									(i === 4 ? 0.1 : 0),
								2.425 + 1.15 * t ** 1.5 - 0.1 * Math.sin(Math.PI * t),
							),
							y - 0.03,
							0,
						),
					];
				},
			);
			fin(s, "tail1", rows, z0, 0.1, slate);
		}
		// ---- the splash. It is made of field
		const clod = (
			bone: string,
			x: number,
			z: number,
			out: THREE.Vector3,
			tall: number,
			wide: number,
		) => {
			const o = out.clone().setY(0).normalize();
			const a = V(-o.z, 0, o.x);
			const base = V(x, -0.1, z);
			const curl = 0.2 + 0.35 * rnd();
			const at = (t: number, u: number, d: number) =>
				base
					.clone()
					.addScaledVector(a, u * wide * 0.5 * (1 - 0.62 * t * t))
					.addScaledVector(o, tall * (0.42 * t + curl * t * t) + d)
					.add(V(0, tall * (t - 0.18 * t * t * (1 + curl)), 0));
			const T = [0, 0.55, 1];
			const j = [0, (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.5];
			const th = [0.16, 0.11, 0.03].map((v) => v * wide * 1.5);
			s.of(M.earth, 0xffffff);
			for (let i = 0; i < 2; i++) {
				const P = (u: number, d: number, q: number) =>
					at(T[q], u + j[q] * (u > 0 ? 1 : 0.4), d);
				const [A, B, C, D0] = [
					P(-1, 0, i),
					P(1, 0, i),
					P(1, 0, i + 1),
					P(-1, 0, i + 1),
				];
				const [a0, b0, c0, d0] = [
					P(-0.86, th[i], i),
					P(0.86, th[i], i),
					P(0.86, th[i + 1], i + 1),
					P(-0.86, th[i + 1], i + 1),
				];
				const inn = o
					.clone()
					.multiplyScalar(-1)
					.add(V(0, 0.6, 0));
				s.face(bone, [A, B, C, D0], 1, inn);
				s.face(bone, [a0, b0, c0, d0], 0.45, inn.clone().negate());
				s.face(bone, [A, D0, d0, a0], 0.4, a.clone().negate());
				s.face(bone, [B, C, c0, b0], 0.4, a);
				if (i === 1) {
					s.face(bone, [D0, C, c0, d0], 0.5, V(0, 1, 0));
				}
			}
			for (let i = 0; i < 2; i++) {
				const u = rnd() * 1.4 - 0.7;
				s.as(K.hair, rnd())
					.of(M.leaf, 0x4a4f2c)
					.blade(
						bone,
						at(0.92, u, 0),
						o.clone().add(V((rnd() - 0.5) * 0.8, 1.1, (rnd() - 0.5) * 0.8)),
						o,
						0.15 + 0.14 * rnd(),
						0.035,
						0.4,
					);
			}
			s.as(K.body);
		};
		for (let i = 0; i < 17; i++) {
			const a = (i / 17) * Math.PI * 2 + 0.25 * rnd();
			const c = Math.cos(a);
			const q = Math.sin(a);
			const front = smooth(0.2, -1, c);
			s.part("clod", "wake", 1500, () =>
				clod(
					"wake",
					0.42 + c * 0.98,
					q * 0.62,
					V(c * 1.1, 0, q),
					(0.42 + 0.34 * front + 0.26 * rnd()) * (i % 3 === 0 ? 1.55 : 1.05),
					0.44 + 0.12 * rnd(),
				),
			);
		}
		for (let i = 0; i < 9; i++) {
			const a = (i / 9) * Math.PI * 2;
			const c = Math.cos(a);
			const q = Math.sin(a);
			clod(
				"wake1",
				2.78 + c * 0.4,
				q * 0.22,
				V(c, 0, q * 1.3),
				0.24 + 0.2 * rnd(),
				0.27,
			);
		}
		for (let i = 0; i < 5; i++) {
			for (const k of [1, -1]) {
				clod(
					i < 3 ? "wake" : "wake1",
					1.45 + i * 0.22,
					(0.4 - 0.035 * i) * k,
					V(0.4, 0, k),
					0.2 + 0.1 * rnd(),
					0.28,
				);
			}
		}
		// ---- the sea, what is left of it
		s.of(M.water, SEA);
		for (let i = 0; i < 11; i++) {
			const t = (i + 0.5) / 11;
			const p = new THREE.CatmullRomCurve3(D).getPoint(t);
			const l = 0.24 + 0.36 * rnd();
			const e = p.clone().add(V(0.02, -0.02, 0));
			cord(
				s,
				"jaw",
				[e, e.clone().add(V(0.02, -l * 0.5, 0)), e.clone().add(V(0.05, -l, 0))],
				(q) =>
					0.022 * (1 - q) +
					0.008 +
					0.018 * Math.exp(-(((q - 0.8) / 0.15) ** 2)),
				4,
				3,
			);
		}
		s.both((k) => {
			for (let i = 0; i < 5; i++) {
				const e = V(-0.655 + i * 0.105, 1.0, 0.5 * k);
				cord(
					s,
					"chest",
					[
						e,
						e.clone().add(V(0.05, -0.16, 0.0)),
						e.clone().add(V(0.12, -0.3 - 0.12 * rnd(), -0.05 * k)),
					],
					(q) => 0.02 * (1 - q) + 0.005,
					3,
					3,
				);
			}
		});
		return s.build(7600);
	});
}
export class Shark extends Giant {
	private q = { x: 0, y: 0, z: 0, pitch: 0, roll: 0, out: 0, open: 0, tail: 0 };
	private bite = 9;
	private went = 0;
	constructor() {
		super(J, model(), SHARK, [0.42, 0.9, 1.35, 2.2, 4.7, 5.7], 2.4, {
			width: 5.4,
			height: 2.9,
			depth: 2.6,
		});
		this.ready();
	}
	get reaching() {
		return 0.3 * this.k * (this.k < 3 ? 1 : 0);
	}
	/** Past its teeth; and when he has gone by, it comes after where he was. */
	protected way(how: string, s: State): Lane | null {
		return (how === "swim" || how === "tiptoe" || how === "climb") &&
			s.size > -1
			? { z: 1.45, done: 0.4 }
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
				? smooth(0, 0.18, this.at) *
					(1 - smooth(0.6, 1.3, this.at)) *
					(1 - deep)
				: 0;
		this.bite += dt;
		if (hungry > 0.5 && this.bite > 1.7) {
			this.bite = 0;
		}
		if (this.passing === 2 && this.went !== 2) {
			this.bite = 0;
		}
		this.went = this.passing;
		const lunge =
			this.bite < 1.3
				? smooth(0, 0.16, this.bite) * (1 - smooth(0.4, 1.1, this.bite))
				: 0;
		const after = this.passing === 2 ? lunge : 0;
		const still = 1 - Math.max(iron, 0.8 * deep);
		const swell = Math.sin(t * 1.15);
		const to = {
			x: -0.1 - 0.3 * hungry - 0.12 * huge + 0.2 * loud + 0.1 * kind,
			y:
				0.12 * swell * still -
				0.66 * deep -
				0.24 * iron -
				0.12 * kind +
				0.12 * hungry +
				0.62 * loud +
				0.34 * huge +
				0.26 * burn +
				0.3 * ice +
				0.06 * wet -
				0.5 * this.crouch,
			z: 0,
			pitch:
				-0.42 -
				0.07 * swell * still +
				0.42 * deep -
				0.2 * hungry -
				0.62 * loud -
				0.12 * huge -
				0.42 * burn -
				0.3 * ice -
				0.36 * iron +
				0.22 * kind +
				0.1 * wet,
			roll: -1.3 * kind,
			out: Math.max(0.55 * hungry, 0.45 * loud, 0.7 * ice, 0.4 * burn),
			open:
				clamp(
					0.34 +
						0.05 * swell +
						0.42 * hungry +
						0.55 * loud +
						0.35 * burn +
						0.45 * ice +
						0.3 * huge +
						0.4 * cry -
						0.4 * kind +
						0.12 * wet,
					0.02,
					1,
				) *
				(1 - deep),
			tail: 0,
		};
		const q = this.q;
		const e = dt ? 1 - Math.exp(-dt * 5.5 * slow ** 0.5) : 1;
		for (const n in q) {
			q[n as "x"] += (to[n as "x"] - q[n as "x"]) * e;
		}
		const swim = t * 2.3;
		const s = (1 - Math.max(iron, 0.7 * deep, 0.7 * kind)) * (1 + 0.5 * burn);
		p.r("root", 0, 0.44 - 0.12 * huge, 0);
		p.m("mid", q.x - 0.55 * lunge, q.y - 0.4 + 0.22 * lunge, 0.55 * after).r(
			"mid",
			q.roll + 0.05 * Math.sin(swim * 0.5),
			0.1 * Math.sin(swim) * s - 0.35 * after,
			q.pitch - 0.16 * lunge,
		);
		this.turn(
			"chest",
			0,
			0.1 * Math.sin(swim - 0.7) * s + this.look.x * 0.18 * (1 - deep),
			0.08 + 0.05 * swell - 0.14 * loud + 0.1 * deep + 0.02 * iron,
		);
		this.turn(
			"head",
			0.05 * Math.sin(t * 0.8),
			0.1 * Math.sin(swim - 1.4) * s +
				this.look.x * 0.4 * (1 - deep) * (1 - kind),
			0.14 - 0.1 * loud - 0.05 * hungry - 0.18 * cry + 0.06 * wet - 0.12 * ice,
		);
		p.r(
			"rear",
			0,
			-0.2 * Math.sin(swim + 0.7) * s,
			-0.75 * Math.max(0, -q.pitch),
		);
		if (tiny) {
			p.b("head").scale.setScalar(1 + 0.35 * tiny);
		}
		const chew = clamp(
			q.open +
				0.45 * lunge -
				(this.bite > 0.2 && this.bite < 0.45 ? 0.9 * hungry + 0.6 * after : 0),
			0.0,
			1.05,
		);
		this.turn("jaw", 0, 0, chew * 0.85);
		const out = q.out * 0.6 + 0.55 * lunge;
		p.m("gum", -0.26 * out, -0.05 * out, 0).m(
			"jaw",
			-0.2 * out,
			-0.02 * out,
			0,
		);
		this.turn("gum", 0, 0, -0.1 * chew + 0.18 * out);
		this.turn(
			"fin",
			0.06 * Math.sin(swim - 0.4) * s,
			0,
			0.1 * loud - 0.12 * lunge,
		);
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			this.turn(
				`wing${n}`,
				k *
					(0.1 * Math.sin(t * 1.4 + k) * s -
						0.55 * loud -
						0.35 * burn -
						0.35 * ice +
						0.25 * wet -
						0.25 * hungry +
						0.4 * deep),
				0.15 * k * hungry,
				0,
			);
		}
		this.turn(
			"tail0",
			0.05 * Math.sin(swim),
			-0.52 + 0.3 * Math.sin(swim + 1.2) * s,
			0.1 * lunge - 0.05 * iron,
		);
		this.turn(
			"tail1",
			0,
			0.26 * Math.sin(swim + 0.4) * s,
			-0.1 * loud + 0.35 * iron + 0.12 * deep + 0.25 * kind,
		);
		p.m(
			"tail0",
			0.2 * loud - 0.25 * hungry * lunge,
			-0.75 * deep +
				0.1 * Math.sin(t * 1.15 - 1) * still -
				0.4 * loud -
				0.3 * iron,
			0.1 * Math.sin(swim + 1.6) * s,
		);
		p.m(
			"wake",
			q.x * 0.6 - 0.3 * lunge,
			0.05 * swell * still - 0.26 * deep,
			0.3 * after,
		);
		p.b("wake").scale.set(
			1 + 0.1 * lunge,
			1 + 0.35 * lunge + 0.25 * loud - 0.35 * deep,
			1 + 0.1 * lunge,
		);
		p.m("wake1", 0, -0.06 * deep, 0.1 * Math.sin(swim + 1.6) * s);
		if (this.wear) {
			this.wear.breath +=
				(0.8 * loud * (0.5 + 0.5 * Math.sin(t * 3)) +
					0.5 * cry +
					0.5 * lunge * hungry -
					this.wear.breath) *
				(1 - Math.exp(-dt * 8));
			this.wear.aim(-1.0, 0.1 + 0.6 * loud, 0, 1.1);
			if (
				loud > 0.5 &&
				this.since.noise !== undefined &&
				this.since.noise > 0.35 &&
				this.since.noise - dt / slow <= 0.35
			) {
				this.play(1);
				this.stamp(0.5, 0, 0);
			}
		}
	}
}
