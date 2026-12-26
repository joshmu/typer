// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The editor. Far off he is a gravestone with nothing written on it, on a mound
 * of torn paper. He gets up while you ride at him: he is on his knees, as large
 * as a church, and the stone is his face. It turns round. With one hand he
 * reads along the line, with a finger that is too long; in the other, between
 * finger and thumb, he holds up a word that was yours. What he wears are the
 * lines he has taken out.
 */
import * as THREE from "three";
import type { Act, State } from "../../contract";
import { shaped } from "../road/shaped";
import { beam, cord, done, net } from "./bulk";
import { Giant, type Lane } from "./giant";
import { heavyMaterial } from "./heavy";
import { hex, mix, V } from "./lay";
import {
	clamp,
	type Joint,
	K,
	M,
	type P3,
	Puppet,
	rng,
	Sculpt,
	smooth,
} from "./sculpt";
import type { Nature, Weights } from "./states";

const HIPS = V(2.3, 2.3, 0);
const CHEST = V(2.2, 3.7, 0);
const N0 = V(0.8, 6.7, 0);
const N1 = V(-0.55, 8.1, 0);
const FACE = V(-1.75, 8.0, 0);
const AR = V(1.1, 6.2, 1.35);
const FR = V(-1.5, 4.9, 2.2);
const HR = V(-3.5, 2.7, 1.6);
const F0 = V(-4.0, 2.35, 1.5);
const F1 = V(-5.3, 1.95, 1.35);
const TIP = V(-6.3, 0.02, 1.2);
const AL = V(1.1, 6.3, -1.35);
const FL = V(0.5, 9.2, -2.1);
const HL = V(-1.7, 11.2, -1.5);
const PINCH = V(-3.05, 10.95, -1.35);
/**
 * Where bunches of strips are sewn on, how many, how long, how far they stand
 * off.
 */
const TRAIN: [string, THREE.Vector3, string, number, number][] = [
	["tr0", V(1.7, 7.5, 0), "chest", 40, 4.6],
	["tr1", V(2.9, 6.9, 0), "chest", 54, 6.2],
	["tr2", V(3.7, 5.6, 0), "chest", 54, 5.2],
	["tr3", V(3.9, 4.0, 0), "hips", 44, 3.9],
	["tr4", V(3.4, 2.6, 0.9), "hips", 30, 2.6],
	["sl0", V(0.0, 5.7, 1.75), "armR", 24, 3.1],
	["sl1", V(-2.3, 3.9, 1.95), "foreR", 15, 1.9],
	["sl2", V(0.8, 7.8, -1.7), "armL", 22, 3.4],
	["sl3", V(-0.7, 10.3, -1.8), "foreL", 14, 2.0],
];
const at = (v: THREE.Vector3): P3 => [v.x, v.y, v.z];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "hips", at: at(HIPS), up: "root" },
	{ name: "chest", at: at(CHEST), up: "hips" },
	{ name: "neck0", at: at(N0), up: "chest" },
	{ name: "neck1", at: at(N1), up: "neck0" },
	{ name: "slab", at: at(FACE), up: "neck1" },
	{ name: "chip", at: [FACE.x, FACE.y + 1.6, FACE.z + 0.9], up: "slab" },
	{ name: "armR", at: at(AR), up: "chest" },
	{ name: "foreR", at: at(FR), up: "armR" },
	{ name: "handR", at: at(HR), up: "foreR" },
	{ name: "f0", at: at(F0), up: "handR" },
	{ name: "f1", at: at(F1), up: "f0" },
	{ name: "armL", at: at(AL), up: "chest" },
	{ name: "foreL", at: at(FL), up: "armL" },
	{ name: "handL", at: at(HL), up: "foreL" },
	...TRAIN.map(([name, p, up]): Joint => ({ name, at: at(p), up })),
];
export const EDITOR: Nature = {
	noun: "editor",
	state: { size: 1, heat: 0, noise: 1, heart: -2, body: -1, water: 0 },
	kg: 21000,
	plates: 380,
	folds: 1000,
	chains: [
		...TRAIN.map(([name], i) => ({
			name: `lines ${i}`,
			joints: [name],
			stiff: 12 + i * 1.7,
			damp: 0.26,
		})),
		{ name: "chip", joints: ["chip"], stiff: 40, damp: 0.18 },
	],
	soles: [
		{ bone: "root", at: [0.4, 0, 1.0], half: [1.2, 0.7] },
		{ bone: "root", at: [0.6, 0, -1.0], half: [1.2, 0.7] },
		{ bone: "root", at: [3.6, 0, 0], half: [1.2, 1.4] },
	],
	mouth: {
		bone: "slab",
		at: [FACE.x - 0.4, FACE.y - 1.2, 0],
		dir: [-1, -0.2, 0],
	},
	ice: {
		bare: true,
		wind: [0.4, 0.7, -0.5],
		gap: 0.1,
		long: [0.05, 0.26],
		from: (x, _y, _z, nx, ny) => x > 0.4 && (nx > 0.2 || ny > 0.4),
		mound: 0.7,
	},
	fire: { scale: 0.7, many: 1.2, from: (x) => x > 0 },
};
const SKIN = 0x15171b;
const PAGE = 0xcfc9b8;
const STONE = 0xf4efe0;
const RED = 0xa5142b;
/**
 * The stone: what is left of a tall slab, seen flat. y up, z across; in three
 * pieces, and light comes through between them.
 */
const PIECES: [string, [number, number][]][] = [
	[
		"slab",
		[
			[-1.42, -2.75],
			[-0.75, -2.98],
			[0.1, -2.8],
			[0.92, -3.02],
			[1.38, -2.7],
			[1.47, -1.0],
			[1.52, 0.25],
			[0.72, 0.62],
			[0.3, 0.3],
			[-0.42, 0.86],
			[-1.5, 0.62],
			[-1.46, -1.1],
		],
	],
	[
		"slab",
		[
			[-1.51, 0.74],
			[-0.4, 0.99],
			[0.2, 0.52],
			[0.34, 1.1],
			[0.1, 1.75],
			[0.44, 2.62],
			[-0.35, 2.8],
			[-1.1, 2.62],
			[-1.5, 2.02],
		],
	],
	[
		"chip",
		[
			[0.32, 0.45],
			[0.72, 0.75],
			[1.5, 0.4],
			[1.52, 1.3],
			[1.1, 1.75],
			[0.72, 2.45],
			[0.24, 1.72],
			[0.47, 1.1],
		],
	],
];
function plate(
	s: Sculpt,
	bone: string,
	p: [number, number][],
	rnd: () => number,
) {
	const T = 0.3;
	const P = p.map(
		([z, y]) =>
			[
				V(FACE.x - T, FACE.y + y, z),
				V(FACE.x + T * (0.8 + 0.5 * rnd()), FACE.y + y * 0.99, z * 0.985),
			] as const,
	);
	const mid = P.reduce((a, q) => a.add(q[0]), V()).multiplyScalar(1 / P.length);
	const back = mid.clone().setX(FACE.x + T);
	const cut = P.map(([a]) =>
		a
			.clone()
			.lerp(mid, 0.05)
			.setX(FACE.x - T - 0.07),
	);
	P.forEach(([a, b], i) => {
		const j = (i + 1) % P.length;
		const [c, d] = P[j];
		const out = V().addVectors(a, c).multiplyScalar(0.5).sub(mid).setX(0);
		s.of(M.concrete, 0)
			.hued(hex(STONE).multiplyScalar(2.6))
			.face(
				bone,
				[cut[i], cut[j], mid.clone().setX(FACE.x - T - 0.09)],
				1,
				V(-1, 0, 0),
			);
		s.hued(hex(STONE).multiplyScalar(2.8)).face(
			bone,
			[a, c, cut[j], cut[i]],
			1,
			V(-1, 0, 0).addScaledVector(out, 0.5),
		);
		s.of(M.rock, 0)
			.hued(hex(STONE).multiplyScalar(1.1))
			.face(bone, [a, b, d, c], 0.8, out);
		s.hued(hex(STONE).multiplyScalar(2.3)).face(
			bone,
			[b, d, back],
			0.8,
			V(1, 0, 0),
		);
	});
}
/**
 * A line torn out of a page, whole: as many of its letters as it had room for,
 * and both its ends ragged.
 */
function strip(
	s: Sculpt,
	bone: string,
	p: THREE.Vector3,
	d: THREE.Vector3,
	w: number,
	l: number,
	rnd: () => number,
	n = 7,
) {
	const side = V()
		.crossVectors(d, V(0.3 - 0.6 * rnd(), 0, 1))
		.normalize();
	const out = V().crossVectors(side, d).normalize();
	const f = rnd() * 9;
	const seed = rnd() * 40;
	const from = s.count;
	const tone = 0.22 + 0.55 * rnd() ** 2;
	const curl = 0.5 + rnd();
	const wide = (u: number) =>
		w *
		(u > 0.8 ? 1 - 0.75 * ((u - 0.8) / 0.2) * (0.6 + 0.4 * Math.sin(f)) : 1);
	net(
		s,
		n,
		1,
		(u, v) =>
			p
				.clone()
				.addScaledVector(d, u * l)
				.addScaledVector(
					side,
					(v - 0.5) * wide(u) +
						0.13 * l * u * u * Math.sin(f) +
						0.03 * l * u * Math.sin(u * 9 + f),
				)
				.addScaledVector(out, 0.075 * l * Math.sin(u * 6 * curl + f) * u),
		{
			mat: M.paper,
			hue: () => hex(PAGE).multiplyScalar(tone),
			hold: bone,
			open: (u) => 0.45 + 0.4 * u,
		},
	);
	/* where on its page it was: the print runs along it */
	const a = s as unknown as { flow: { a: Float32Array } };
	for (let i = from, k = 0; i < s.count; i++, k++) {
		const u = Math.floor(k / 2) / n;
		const v = k % 2;
		a.flow.a[i * 3] = (seed + u * l) * 0.5;
		a.flow.a[i * 3 + 1] = (seed + v * w) * 0.5;
	}
}
function model(): THREE.BufferGeometry {
	return shaped("editor", () => {
		const s = new Sculpt(J);
		const rnd = rng(1812);
		s.as(K.body).of(M.pitch, SKIN);
		// ---- what is under it: long, starved, and bent over this for ever
		s.egg("hips", [2.7, 2.0, 0], [1.9, 1.5, 1.75])
			.rod("hips", [2.5, 2.2, 0], [2.4, 3.9, 0], 1.35, 1.05, 0.5)
			.rod("chest", [2.4, 3.9, 0], [2.3, 5.6, 0], 1.05, 1.42, 0.5)
			.egg("chest", [1.7, 6.35, 0], [1.75, 1.35, 1.75], [0, 0, 0.55], 0.5)
			.both((k) => {
				s.rod(
					"chest",
					[1.8, 6.5, 0.8 * k],
					[1.1, 6.25, 1.35 * k],
					0.85,
					0.66,
					0.4,
				);
				s.rod(
					"root",
					[2.4, 1.5, 0.9 * k],
					[-0.5, 0.75, 1.15 * k],
					1.0,
					0.72,
					0.5,
				).rod(
					"root",
					[-0.5, 0.75, 1.15 * k],
					[2.8, 0.35, 1.3 * k],
					0.62,
					0.35,
					0.3,
				);
			})
			.skin(0.24);
		/* its ribs, and a backbone sewn like the back of a book */
		for (let i = 0; i < 6; i++) {
			for (const k of [1, -1]) {
				const y = 5.9 - i * 0.44;
				const r = 1.42 - 0.07 * i;
				s.tube(
					"chest",
					[
						V(3.1, y + 0.35, 0.5 * k),
						V(2.6, y + 0.1, (r - 0.05) * k),
						V(1.7, y - 0.12, (r + 0.02) * k),
						V(1.0, y - 0.42, 0.75 * k),
					],
					[0.1, 0.13, 0.12, 0.05],
					5,
				);
			}
		}
		for (let i = 0; i < 9; i++) {
			const u = i / 8;
			const y = mix(7.35, 3.2, u);
			const x = 2.35 + 1.45 * Math.sin(u * 2.3 + 0.35) - 0.35 * u;
			s.of(M.bone, 0x4b4a44).tube(
				i < 6 ? "chest" : "hips",
				[
					V(x - 0.5, y - 0.1, 0),
					V(x + 0.1, y + 0.05, 0),
					V(x + 0.34 - 0.1 * u, y + 0.16, 0),
				],
				[0.34, 0.27, 0.1],
				6,
			);
			s.of(M.pitch, SKIN);
		}
		// ---- the neck. It goes in behind the stone, and the stone has grown over
		// it
		s.tube(
			(t) =>
				t < 0.45
					? [
							[s.bone("neck0"), 1 - t * 0.6],
							[s.bone("neck1"), t * 0.6],
						]
					: t < 0.95
						? [[s.bone("neck1"), 1]]
						: [[s.bone("slab"), 1]],
			[
				V(1.7, 6.5, 0),
				V(1.0, 7.1, 0),
				V(0.3, 7.85, 0),
				V(-0.45, 8.2, 0),
				V(-1.0, 8.15, 0),
				V(-1.42, 8.0, 0),
				V(-1.62, 7.98, 0),
			],
			[1.0, 0.72, 0.5, 0.42, 0.42, 0.48, 0.3],
			9,
		);
		for (const [n, p] of PIECES) {
			plate(s, n, p, rnd);
		}
		s.as(K.body).of(M.pitch, SKIN);
		/* what holds it: thread, across the crack */
		for (const [z, y, z1, y1] of [
			[-1.05, 0.45, -1.0, 1.15],
			[-0.2, 0.55, -0.15, 1.15],
			[0.12, 1.45, 0.62, 1.55],
			[1.05, 0.3, 1.1, 0.95],
		] as const) {
			cord(
				s,
				[
					V(FACE.x - 0.38, FACE.y + y, z),
					V(FACE.x - 0.44, FACE.y + (y + y1) / 2, (z + z1) / 2),
					V(FACE.x - 0.38, FACE.y + y1, z1),
				],
				0.035,
				"slab",
				3,
			);
		}
		/* and it has grown round the stone: it can't be taken off any more */
		s.of(M.pitch, SKIN);
		for (const [y, k, l, r] of [
			[1.35, -1, 0.75, 0.13],
			[-0.35, 1, 0.95, 0.17],
			[-0.75, -1, 1.05, 0.16],
			[-1.75, 1, 0.7, 0.13],
			[-2.05, -1, 0.6, 0.11],
		] as const) {
			const e = 1.5 + 0.03 * y;
			s.tube(
				"slab",
				[
					V(FACE.x + 0.3, FACE.y + y - 0.1, (e - 0.45) * k),
					V(FACE.x + 0.33, FACE.y + y - 0.03, (e - 0.1) * k),
					V(FACE.x - 0.12, FACE.y + y + 0.05, (e + 0.1) * k),
					V(FACE.x - 0.4, FACE.y + y + 0.02, (e - 0.12) * k),
					V(FACE.x - 0.44, FACE.y + y - 0.1, (e - l) * k),
				],
				[0.02, r * 1.1, r * 1.2, r, 0.02],
				6,
			);
		}
		// ---- the arm it reads with
		const limb = (
			names: readonly string[],
			pts: THREE.Vector3[],
			r: number[],
			seg = 8,
		) =>
			s.of(M.pitch, SKIN).tube(
				(t) => {
					const x = t * names.length;
					const i = Math.min(names.length - 1, Math.floor(x));
					const f = x - i;
					return i + 1 < names.length && f > 0.72
						? [
								[s.bone(names[i]), 1 - (f - 0.72) / 0.56],
								[s.bone(names[i + 1]), (f - 0.72) / 0.56],
							]
						: i > 0 && f < 0.28
							? [
									[s.bone(names[i]), 0.5 + f / 0.56],
									[s.bone(names[i - 1]), 0.5 - f / 0.56],
								]
							: [[s.bone(names[i]), 1]];
				},
				pts,
				r,
				seg,
			);
		const L = (a: THREE.Vector3, b: THREE.Vector3, t: number) =>
			a.clone().lerp(b, t);
		limb(
			["armR", "foreR"],
			[
				AR,
				L(AR, FR, 0.35),
				L(AR, FR, 0.7),
				FR,
				L(FR, HR, 0.3),
				L(FR, HR, 0.65),
				HR,
			],
			[0.72, 0.52, 0.36, 0.44, 0.38, 0.27, 0.23],
		);
		limb(
			["armL", "foreL"],
			[
				AL,
				L(AL, FL, 0.35),
				L(AL, FL, 0.7),
				FL,
				L(FL, HL, 0.3),
				L(FL, HL, 0.65),
				HL,
			],
			[0.72, 0.5, 0.35, 0.42, 0.36, 0.26, 0.22],
		);
		/*
		 * hands: a palm like a spade, and fingers with one joint more than they
		 * need
		 */
		const fing = (bone: string, l: THREE.Vector3[], r: number) =>
			s.tube(
				bone,
				l,
				l.map((_, i) =>
					i === l.length - 1 ? 0.012 : r * (1 - 0.16 * i) * (i % 2 ? 1.15 : 1),
				),
				6,
			);
		s.tube(
			"handR",
			[HR.clone().add(V(0.15, 0.1, 0)), L(HR, F0, 0.5), F0.clone()],
			[0.24, 0.42, 0.3],
			7,
		);
		s.tube(
			(t) => (t < 0.5 ? [[s.bone("f0"), 1]] : [[s.bone("f1"), 1]]),
			[F0, L(F0, F1, 0.5), F1, L(F1, TIP, 0.35)],
			[0.25, 0.17, 0.21, 0.155],
			7,
		);
		/* it has been in the red up to the last joint */
		s.of(M.lacquer, RED).tube(
			"f1",
			[L(F1, TIP, 0.33), L(F1, TIP, 0.62), TIP],
			[0.165, 0.13, 0.01],
			7,
		);
		s.of(M.pitch, SKIN);
		for (let i = 0; i < 4; i++) {
			const z = 1.25 + i * 0.22;
			fing(
				"handR",
				[
					V(-3.8, 2.4, z),
					V(-4.4 - 0.1 * i, 2.35 - 0.1 * i, z + 0.05),
					V(-4.55 + 0.12 * i, 1.75, z + 0.1),
					V(-4.15 + 0.16 * i, 1.35, z + 0.08),
				],
				0.15,
			);
		}
		s.tube(
			"handL",
			[
				HL.clone().add(V(0.1, -0.05, 0)),
				HL.clone().add(V(-0.35, 0.05, 0)),
				HL.clone().add(V(-0.75, 0.05, 0)),
			],
			[0.22, 0.4, 0.26],
			7,
		);
		fing(
			"handL",
			[
				V(-2.3, 11.3, -1.45),
				V(-2.95, 11.75, -1.4),
				V(-3.35, 11.45, -1.35),
				V(-3.05, 10.92, -1.35),
			],
			0.16,
		);
		fing(
			"handL",
			[V(-2.2, 11.0, -1.45), V(-2.6, 10.75, -1.4), V(-3.0, 10.95, -1.35)],
			0.17,
		);
		for (let i = 0; i < 3; i++) {
			fing(
				"handL",
				[
					V(-2.35, 11.45, -1.6 - 0.1 * i),
					V(-3.0 + 0.15 * i, 12.15 + 0.15 * i, -1.7 - 0.12 * i),
					V(-3.7 + 0.35 * i, 12.45 + 0.35 * i, -1.7 - 0.12 * i),
					V(-4.2 + 0.55 * i, 12.3 + 0.55 * i, -1.65 - 0.1 * i),
				],
				0.14,
			);
		}
		// ---- what it wears
		for (const [n, p, , many, long] of TRAIN) {
			const arm = n.startsWith("sl");
			for (let i = 0; i < many; i++) {
				const a = (i + 0.5) / many - 0.5;
				const q = arm
					? p
							.clone()
							.add(
								V(
									a * -1.5,
									a * (n === "sl2" || n === "sl3" ? 1.4 : -0.9),
									(rnd() - 0.5) * 0.4,
								),
							)
					: p
							.clone()
							.add(
								V(
									(rnd() - 0.6) * 0.8,
									(rnd() - 0.5) * 0.9,
									Math.sin(a * 3) * 1.75,
								),
							);
				const l = Math.max(0.8, long * (0.55 + 0.6 * rnd()));
				const d = V(
					arm ? 0.05 : 0.3 + 0.25 * rnd(),
					-1,
					arm ? 0 : a * 0.35,
				).normalize();
				const y = q.y + d.y * l;
				strip(
					s,
					n,
					q,
					d,
					0.1 + 0.17 * rnd(),
					y < 0.06 ? (q.y - 0.06) / -d.y : l,
					rnd,
				);
			}
		}
		/* and the heap it kneels in */
		for (let i = 0; i < 150; i++) {
			const a = rnd() * 6.283;
			const r = 0.55 + 0.6 * rnd();
			const q = V(
				1.7 + Math.cos(a) * 3.1 * r,
				0.1 + 1.5 * (1.15 - r) * rnd(),
				Math.sin(a) * 1.9 * r,
			);
			const d = V(
				Math.cos(a) + 0.8 * (rnd() - 0.5),
				0.1 * (rnd() - 0.4),
				Math.sin(a) * 0.7,
			).normalize();
			q.y = Math.max(q.y, 0.08);
			strip(s, "root", q, d, 0.12 + 0.18 * rnd(), 1.0 + 1.5 * rnd(), rnd, 3);
		}
		const g = done(s, 26000);
		/* on fire he stays one black shape in front of it: see states.ts */
		const G = g.getAttribute("grow").array as Float32Array;
		for (let i = 0; i < G.length; i += 4) {
			if (G[i] === 0) {
				G[i + 2] = 9;
			}
		}
		return g;
	});
}
/** Letters out of straight strokes, on a field two wide and four high. */
const STROKES: Record<string, [number, number, number, number][]> = {
	a: [
		[0, 0, 1, 4],
		[1, 4, 2, 0],
		[0.4, 1.5, 1.6, 1.5],
	],
	b: [
		[0, 0, 0, 4],
		[0, 4, 1.5, 3.4],
		[1.5, 3.4, 0, 2.2],
		[0, 2.2, 1.8, 1.3],
		[1.8, 1.3, 0, 0],
	],
	d: [
		[0, 0, 0, 4],
		[0, 4, 1.8, 2.8],
		[1.8, 2.8, 1.8, 1.2],
		[1.8, 1.2, 0, 0],
	],
	e: [
		[0, 0, 0, 4],
		[0, 0, 1.8, 0],
		[0, 2, 1.4, 2],
		[0, 4, 1.8, 4],
	],
	f: [
		[0, 0, 0, 4],
		[0, 4, 1.8, 4],
		[0, 2.1, 1.4, 2.1],
	],
	g: [
		[1.9, 3.5, 0, 4],
		[0, 4, 0, 0],
		[0, 0, 1.9, 0],
		[1.9, 0, 1.9, 1.8],
		[1.9, 1.8, 1, 1.8],
	],
	h: [
		[0, 0, 0, 4],
		[2, 0, 2, 4],
		[0, 2, 2, 2],
	],
	i: [[1, 0, 1, 4]],
	k: [
		[0, 0, 0, 4],
		[0, 1.8, 2, 4],
		[0.6, 2.3, 2, 0],
	],
	l: [
		[0, 0, 0, 4],
		[0, 0, 1.8, 0],
	],
	m: [
		[0, 0, 0, 4],
		[0, 4, 1, 1.8],
		[1, 1.8, 2, 4],
		[2, 4, 2, 0],
	],
	n: [
		[0, 0, 0, 4],
		[0, 4, 2, 0],
		[2, 0, 2, 4],
	],
	o: [
		[0, 0, 0, 4],
		[0, 4, 1.8, 4],
		[1.8, 4, 1.8, 0],
		[1.8, 0, 0, 0],
	],
	p: [
		[0, 0, 0, 4],
		[0, 4, 1.8, 3.6],
		[1.8, 3.6, 1.8, 2.2],
		[1.8, 2.2, 0, 1.9],
	],
	r: [
		[0, 0, 0, 4],
		[0, 4, 1.8, 3.6],
		[1.8, 3.6, 1.6, 2.2],
		[1.6, 2.2, 0, 2],
		[0.7, 2, 1.9, 0],
	],
	s: [
		[1.8, 3.8, 0, 4],
		[0, 4, 0, 2.2],
		[0, 2.2, 1.8, 1.8],
		[1.8, 1.8, 1.8, 0],
		[1.8, 0, 0, 0.2],
	],
	t: [
		[1, 0, 1, 4],
		[0, 4, 2, 4],
	],
	u: [
		[0, 4, 0, 0],
		[0, 0, 1.9, 0],
		[1.9, 0, 1.9, 4],
	],
	v: [
		[0, 4, 1, 0],
		[1, 0, 2, 4],
	],
	w: [
		[0, 4, 0.5, 0],
		[0.5, 0, 1, 3],
		[1, 3, 1.5, 0],
		[1.5, 0, 2, 4],
	],
	y: [
		[0, 4, 1, 2],
		[2, 4, 1, 2],
		[1, 2, 1, 0],
	],
};
/**
 * One word on a thread, a letter hanging by the last, and torn. It is his, so
 * it may not look like a thing to type.
 */
const HANG = 5;
function hung(word: string): Puppet["mesh"]["geometry"] {
	const s = new Sculpt(
		Array.from(
			{ length: HANG },
			(_, i): Joint => ({
				name: `h${i}`,
				at: [0, i ? -0.55 - (i - 0) * 1.05 : 0, 0],
				...(i ? { up: `h${i - 1}` } : {}),
			}),
		),
	);
	const rnd = rng(word.length * 77 + word.charCodeAt(0));
	s.as(K.body).of(M.pitch, 0x0c0d10);
	let y = -0.6;
	const H = Math.min(1.15, 6.4 / word.length);
	cord(s, [V(0, 0, 0), V(0.02, -0.35, 0), V(0.05, -0.62, 0)], 0.03, "h0", 3);
	/*
	 * the strip it was torn out on: pale, so that it can be read against a dark
	 * sky, and ragged, so that it is nothing to type
	 */
	s.of(M.concrete, 0).hued(hex(0xf4efe0).multiplyScalar(3.0));
	{
		const n = word.length * 3;
		let y0 = y + 0.22;
		let l = -0.4 * H;
		let r = 0.3 * H;
		for (let i = 0; i < n; i++) {
			const y1 = y - ((i + 1) / 3) * H - (i === n - 1 ? 0.2 : 0);
			const last = i > n - 3 ? 0.55 : 1;
			const l1 = -H * (0.5 + 0.13 * rnd()) * last;
			const r1 = H * (0.5 + 0.13 * rnd()) * (i > n - 3 ? 0.8 : 1);
			const b = `h${Math.min(HANG - 1, Math.floor(-y1 / 1.05 + 0.4))}`;
			const z = -0.05 * H;
			const q = [V(l, y0, z), V(r, y0, z), V(r1, y1, z), V(l1, y1, z)];
			s.face(b, q, 1, V(0, 0, 1));
			s.face(
				b,
				q.map((p) => p.clone().setZ(z - 0.03)),
				0.7,
				V(0, 0, -1),
			);
			y0 = y1 + 0.03;
			l = l1;
			r = r1;
		}
	}
	s.of(M.pitch, 0x0c0d10);
	[...word].forEach((ch, i) => {
		const bone = `h${Math.min(HANG - 1, Math.floor(-y / 1.05 + 0.4))}`;
		const lean = (rnd() - 0.5) * 0.42;
		const X = V(Math.cos(lean), Math.sin(lean), 0);
		const Y = V(-Math.sin(lean), Math.cos(lean), 0);
		const o = V(0.12 * (rnd() - 0.5), y - H * 0.94, 0);
		const u = (H * 0.86) / 4;
		for (const [k, [a, b, c, d]] of (STROKES[ch] ?? STROKES.i).entries()) {
			const torn = i === word.length - 1 && k > 0 ? 0.55 : 1;
			const P = o
				.clone()
				.addScaledVector(X, (a - 1) * u)
				.addScaledVector(Y, b * u);
			const Q = o
				.clone()
				.addScaledVector(X, (a + (c - a) * torn - 1) * u)
				.addScaledVector(Y, (b + (d - b) * torn) * u);
			const e = Q.clone().sub(P).normalize().multiplyScalar(0.06);
			const w = H * (0.19 + 0.05 * rnd());
			beam(
				s,
				bone,
				P.sub(e),
				Q.add(e),
				w,
				w * 0.45,
				w * (0.7 + 0.3 * rnd()),
				w * 0.4,
			);
		}
		if (i + 1 < word.length) {
			cord(
				s,
				[
					o.clone().add(V(0.1 * lean, 0.1, 0)),
					V(0.03 * Math.sin(i * 3), y - H * 1.06, 0),
				],
				0.022,
				bone,
				3,
			);
		}
		y -= H;
	});
	return s.build(0);
}

const A = V();
const B = V();
const C = V();
const P = V();
const Q = new THREE.Quaternion();
const Q1 = new THREE.Quaternion();
const E = new THREE.Euler();
const ZA = V(0, 0, 1);
const bump = (t: number, a: number, b: number, c: number, d: number) =>
	smooth(a, b, t) * (1 - smooth(c, d, t));
export class Editor extends Giant {
	/** Seconds since he began to get up; before that, less than nothing. */
	private woke = 99;
	private deed = 9;
	private marks = 0;
	/** What hangs from his hand, and which word that is. */
	private hang2: Puppet | null = null;
	private word = "";
	private take = "";
	private sway = V();
	private swayV = V();
	private was = V();
	private first = true;
	constructor() {
		super(J, model(), EDITOR, [0.34, 0.52, 0.74, 1.0, 1.25, 1.4], 9.6, {
			width: 7,
			height: 9.6,
			depth: 4,
		});
		this.ready();
		this.woke = -1;
		this.holds("alive");
	}
	get vastAt() {
		return 1e9;
	}
	protected way(_how: string, _s: State): Lane | null {
		return null;
	}
	/** The word he holds up: the last that came true. */
	holds(word: string) {
		if (!word || word === this.word) {
			return;
		}
		this.word = word;
		this.hang2?.dispose();
		const g = hung(word);
		const p = new Puppet(
			Array.from(
				{ length: HANG },
				(_, i): Joint => ({
					name: `h${i}`,
					at: [0, i ? -0.55 - i * 1.05 : 0, 0],
					...(i ? { up: `h${i - 1}` } : {}),
				}),
			),
			g,
			heavyMaterial(this.skin),
		);
		this.hang2 = p;
		p.mesh.frustumCulled = false;
		this.root.add(p.mesh);
		this.first = true;
	}
	/**
	 * Somebody has said something about him. He puts a line through it, and it is
	 * the next thing he holds up.
	 */
	strikes(word: string) {
		this.deed = 0;
		this.marks &= 1;
		this.take = word;
	}
	act(what: Act) {
		super.act(what);
		if (what === "wake" && this.woke < 0) {
			this.woke = 0;
		}
	}
	/** Since he began to go down into the ground, to be somewhere else. */
	private down = -1;
	get going() {
		return this.down >= 0;
	}
	goes() {
		if (this.down < 0) {
			this.down = 0;
			this.stamp(0.8, 0, 0);
		}
		if (this.down < 0.85) {
			return false;
		}
		this.down = -1;
		this.woke = -1;
		this.marks = 0;
		return true;
	}
	/**
	 * How far he is up, in the seconds it takes: down is the same way back, and
	 * quicker.
	 */
	private get high() {
		return this.woke < 0
			? 0
			: this.down < 0
				? this.woke
				: Math.min(this.woke, 2.75) * (1 - smooth(0, 0.6, this.down));
	}
	/** Where the red is, in the world. */
	tip(out: THREE.Vector3) {
		return this.p.b("f1").localToWorld(out.copy(TIP).sub(F1));
	}
	/**
	 * 0 to 1: how quiet everything else should be, while the stone turns round.
	 */
	get hush() {
		const k = this.woke;
		return k < 0 || this.down >= 0 ? 0 : 0.8 * bump(k, 0.9, 1.4, 2.5, 3.2);
	}
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		if (dt) {
			if (this.woke >= 0) {
				this.woke = Math.min(
					99,
					this.woke + dt / slow ** 0.5 / Math.max(0.05, this.wear?.alive ?? 1),
				);
			}
			this.deed = Math.min(9, this.deed + dt / slow ** 0.5);
		}
		if (this.down >= 0) {
			this.down += dt / slow ** 0.5;
		}
		p.mesh.position.y = -6.3 * this.k * smooth(0.28, 0.82, this.down);
		const t = this.t;
		const k = this.high;
		const c = (v: number) => clamp(v);
		const ice = c(w.ice);
		const iron = c(w.iron);
		const asleep = c(w.asleep);
		const kind = c(w.kind);
		const wet = c(w.wet);
		const go = (1 - ice) * (1 - 0.7 * iron);
		// ---- he gets up: first the stone tips, then the back, then the hand with
		// the word, and last the stone turns round
		const up =
			(0.45 * smooth(0.35, 1.05, k) + 0.55 * smooth(0.9, 1.75, k)) *
			(1 - 0.72 * asleep);
		const lift = smooth(0.05, 1.45, k) * (1 - 0.55 * asleep);
		const raise = smooth(1.05, 2.05, k) * (1 - 0.8 * asleep) * (1 - 0.35 * wet);
		const reach = smooth(1.2, 1.85, k);
		const turned = smooth(1.75, 2.75, k) * (1 - 0.7 * asleep);
		const shake = bump(k, 0, 0.1, 1.2, 1.7) * go;
		const breath = Math.sin(t * 0.9) * go;
		const d = this.deed;
		const wind = d < 9 ? smooth(0, 0.42, d) * (1 - smooth(0.46, 0.76, d)) : 0;
		const cut = d < 9 ? smooth(0.46, 0.78, d) * (1 - smooth(1.15, 1.9, d)) : 0;
		p.b("hips").position.y += mix(-1.75, 0, up);
		p.b("hips").quaternion.setFromAxisAngle(
			ZA,
			mix(0.3, 0.02, up) + 0.012 * breath,
		);
		p.b("chest").quaternion.setFromAxisAngle(
			ZA,
			mix(1.12, 0.1, up) -
				0.16 * wind +
				0.3 * cut +
				0.02 * breath +
				shake * 0.012 * Math.sin(k * 47),
		);
		for (const n of ["hips", "chest"]) {
			p.b(n).updateMatrix();
		}
		// ---- the stone, wherever the back is: it is put somewhere and the neck
		// has to follow
		{
			const h = c((9 - this.him.x) / 22);
			void h;
			const yaw =
				mix(-1.62, clamp(0.72 + 0.42 * this.look.x * go, 0.3, 1.3), turned) +
				0.05 * Math.sin(t * 0.7) * go;
			const pitch =
				mix(0.06, 0.2 - 0.35 * this.look.y * go, lift) +
				0.16 * cut -
				0.1 * wind +
				0.15 * kind;
			const roll =
				mix(0.09, 0.03 + 0.05 * Math.sin(t * 0.5), lift) +
				0.13 * kind +
				shake * 0.02 * Math.sin(k * 31);
			A.set(
				mix(-2.55, FACE.x - 0.35 - 0.5 * cut + 0.3 * wind, lift),
				mix(2.45, FACE.y - 0.15 + 0.08 * breath - 0.5 * asleep, lift) +
					0.6 * bump(k, 0.3, 0.9, 1.1, 1.7),
				0.15,
			);
			p.reach("neck0", "neck1", "slab", A, B.set(0.4, 1, 0).normalize(), 1.35);
			Q.copy(p.b("hips").quaternion).multiply(p.b("chest").quaternion).invert();
			E.set(-roll, yaw, pitch, "YZX");
			Q1.setFromEuler(E);
			p.b("slab").quaternion.multiply(Q).multiply(Q1);
		}
		// ---- the hand that reads: it goes along the line, back, and along the
		// next
		const hold = (n: string, turn: THREE.Quaternion) => {
			Q.copy(p.b("hips").quaternion).multiply(p.b("chest").quaternion).invert();
			p.b(n).quaternion.multiply(Q).multiply(turn);
		};
		{
			const line = (t * 0.16) % 1;
			const read =
				go *
				reach *
				(1 - wind) *
				(1 - cut) *
				(line < 0.8 ? line / 0.8 : 1 - smooth(0.8, 1, line)) *
				1.7;
			const tap =
				line > 0.8 ? 0.35 * Math.sin(((line - 0.8) / 0.2) * Math.PI) * go : 0;
			A.set(
				mix(-0.4, HR.x - 0.55 + read, reach),
				mix(0.75, HR.y - 0.05 + tap, reach),
				mix(1.5, HR.z, reach),
			);
			A.x += 1.5 * wind - 0.9 * cut;
			A.y += 3.4 * wind + 0.15 * cut + 1.3 * bump(k, 1.2, 1.5, 1.6, 1.85);
			A.z += 0.5 * wind;
			p.reach(
				"armR",
				"foreR",
				"handR",
				A,
				B.set(0.25, 1, 0.75).normalize(),
				1.25,
			);
			E.set(0, 0, 0.75 * wind * -1 + 0.06 * Math.sin(t * 2.1) * go * reach);
			hold("handR", Q1.setFromEuler(E));
			p.b("f0").quaternion.setFromAxisAngle(
				ZA,
				-0.55 * wind +
					0.25 * cut +
					0.06 * Math.sin(t * 3.1) * go +
					1.2 * (1 - reach),
			);
			p.b("f1").quaternion.setFromAxisAngle(
				ZA,
				-0.75 * wind + 0.2 * cut + 0.9 * (1 - reach),
			);
		}
		// ---- and the one that holds something up to the light
		{
			A.set(
				mix(-0.2, -3.25 + 0.12 * Math.sin(t * 0.8) * go, raise),
				mix(0.9, 10.2 + 0.14 * Math.sin(t * 1.1) * go - 0.6 * cut, raise),
				mix(-1.5, HL.z, raise),
			);
			p.reach(
				"armL",
				"foreL",
				"handL",
				A,
				B.set(0.8, 0.7, -0.6).normalize(),
				1.25,
			);
			E.set(
				0,
				0.1 * Math.sin(t * 0.6) * go,
				0.1 * Math.sin(t * 0.9) * go + 0.9 * (1 - raise),
			);
			hold("handL", Q1.setFromEuler(E));
		}
		for (const [i, [n]] of TRAIN.entries()) {
			const s = Math.sin(t * (0.9 + 0.07 * i) + i * 1.3) * go;
			const back =
				n.startsWith("tr0") || n.startsWith("tr1") || n.startsWith("tr2");
			/* they hang down, whatever they are sewn to does */
			const lean = back
				? mix(-1.15, -0.1, up) + 0.16 * wind - 0.18 * cut
				: n === "tr3" || n === "tr4"
					? mix(-0.45, 0, up)
					: 0;
			const scale =
				n === "sl0" || n === "sl1"
					? 0.3 + 0.7 * reach
					: n === "sl2" || n === "sl3"
						? 0.15 + 0.85 * raise
						: back
							? mix(0.62, 1, up)
							: mix(0.75, 1, up);
			p.b(n).scale.set(1, scale, 1);
			if (!n.startsWith("sl")) {
				this.turn(n, 0.05 * s, 0, lean + 0.05 * s + 0.03 * wet);
			} else {
				/* straight down, whichever way the arm goes */
				this.turn(n, 0, 0, 0.07 * s);
			}
		}
		this.turn(
			"chip",
			0.03 * Math.sin(t * 2.3) * go + 0.05 * shake * Math.sin(k * 23),
			0.06 * Math.sin(t * 0.7) * go,
			-0.05 - 0.1 * cut,
		);
		if (dt) {
			for (const [i, a, n] of [
				[0, 0.35, 0.5],
				[2, 1.8, 0.8],
			] as const) {
				if (k > a && !(this.marks & (1 << i))) {
					this.marks |= 1 << i;
					if (this.woke < 90 && this.down < 0) {
						const x = i ? -5.5 : -2.4;
						this.stamp(n, x * this.k, 1.2 * this.k);
					}
				}
			}
		}
		if (this.wear) {
			this.wear.breath +=
				(0.35 * bump(k, 0.4, 0.7, 1.6, 2.4) - this.wear.breath) *
				(1 - Math.exp(-dt * 5));
		}
		if (this.take && d > 1.0 && d < 9) {
			this.holds(this.take);
			this.take = "";
		}
	}
	update(dt: number) {
		super.update(dt);
		/*
		 * sleeves: they were sewn to an arm that has turned, and hang all the same
		 */
		const h = this.hang2;
		if (!h) {
			return;
		}
		const p = this.p;
		const hand = p.b("handL");
		hand.updateWorldMatrix(true, false);
		P.copy(PINCH).sub(HL);
		hand.localToWorld(P);
		this.root.updateWorldMatrix(true, false);
		this.root.worldToLocal(P);
		const k = this.k;
		h.mesh.position.copy(P);
		const show = smooth(1.15, 1.75, this.high);
		const s = p.mesh.scale.x;
		h.mesh.scale.setScalar(Math.max(0.0001, s * show));
		h.mesh.visible = show > 0.01;
		/* it swings after the hand */
		if (this.first || dt === 0) {
			this.was.copy(P);
			this.first = false;
		}
		C.copy(P)
			.sub(this.was)
			.multiplyScalar(dt > 0 ? 1 / dt : 0)
			.clampLength(0, 9);
		this.was.copy(P);
		const n = Math.max(1, Math.ceil(dt / 0.01));
		for (let i = 0; i < n; i++) {
			const q = dt / n;
			this.swayV.x +=
				(-9 * (this.sway.x - (0.05 * C.x) / Math.max(0.3, k)) -
					1.3 * this.swayV.x) *
				q;
			this.sway.x += this.swayV.x * q;
		}
		h.zero();
		for (let i = 0; i < HANG; i++) {
			h.r(
				`h${i}`,
				0.05 * Math.sin(this.t * 1.1 + i),
				0.045 * Math.sin(this.t * 0.5 + i * 0.6),
				clamp(-this.sway.x * (i ? 0.45 : 1), -0.6, 0.6) +
					0.025 * Math.sin(this.t * 1.7 + i),
			);
		}
	}
	dispose() {
		this.hang2?.dispose();
		super.dispose();
	}
}
