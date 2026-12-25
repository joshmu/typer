// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The whale. A fleet went after it, once, and nobody told it that it had been
 * killed. It took the sea up with it when it left, and that is still coming
 * down. The boats are still tied on. In one of them there is a light.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import {
	Aloft,
	beam,
	cord,
	curve,
	done,
	type Held,
	line,
	near,
	net,
	slack,
} from "./bulk";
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

/** Its outline from the side, and how broad it is, along x. */
const TOP = curve([
	[-4.75, 2.16],
	[-4.45, 2.62],
	[-3.7, 3.16],
	[-2.7, 3.5],
	[-1.5, 3.74],
	[-0.2, 3.8],
	[1.1, 3.62],
	[2.3, 3.28],
	[3.3, 3.08],
	[4.3, 3.02],
]);
const LOW = curve([
	[-4.75, 2.06],
	[-4.45, 2.3],
	[-3.7, 2.62],
	[-2.7, 2.66],
	[-1.9, 2.2],
	[-1.1, 1.74],
	[0.0, 1.6],
	[1.1, 1.9],
	[2.3, 2.46],
	[3.3, 2.76],
	[4.3, 2.9],
]);
const WIDE = curve([
	[-4.75, 0.05],
	[-4.45, 0.2],
	[-3.7, 0.36],
	[-2.7, 0.6],
	[-1.9, 0.92],
	[-1.0, 1.12],
	[0.0, 1.14],
	[1.1, 0.92],
	[2.3, 0.52],
	[3.3, 0.21],
	[4.3, 0.07],
]);
const LIP = curve([
	[-4.95, 1.98],
	[-4.5, 2.24],
	[-3.7, 2.92],
	[-2.8, 3.02],
	[-2.0, 2.5],
	[-1.5, 2.24],
	[-0.8, 2.12],
]);
const BAG = curve([
	[-4.95, 1.9],
	[-4.5, 1.46],
	[-3.7, 1.02],
	[-2.7, 0.9],
	[-1.8, 1.08],
	[-0.8, 1.66],
]);
const BAGW = curve([
	[-4.95, 0.04],
	[-4.5, 0.52],
	[-3.7, 0.94],
	[-2.7, 1.17],
	[-1.8, 1.2],
	[-0.8, 1.02],
]);
/** A place on its side: x, and how far round from the top, + to the reader. */
const on = (x: number, a: number, off = 0) => {
	const t = TOP(x);
	const l = LOW(x);
	const w = WIDE(x) + off;
	const c = (t + l) / 2;
	const h = (t - l) / 2 + off;
	return V(x, c + h * Math.cos(a), w * Math.sin(a));
};
const LINES: { x: number; a: number; to: P3; yaw: number }[] = [
	{ x: -0.95, a: 1.45, to: [-1.05, 0.62, 0.62], yaw: 0.22 },
	{ x: 0.75, a: 1.5, to: [0.8, 0.98, 0.42], yaw: -0.3 },
	{ x: 2.15, a: -1.1, to: [2.2, 1.16, -0.65], yaw: 0.5 },
];
const DROPS = 6;
const FALL = 3.1;
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "mid", at: [0, 2.7, 0], up: "root" },
	{ name: "head", at: [-1.5, 2.8, 0], up: "mid" },
	{ name: "jaw", at: [-1.35, 2.22, 0], up: "head" },
	{ name: "tail0", at: [1.3, 2.8, 0], up: "mid" },
	{ name: "tail1", at: [2.3, 2.88, 0], up: "tail0" },
	{ name: "tail2", at: [3.2, 2.93, 0], up: "tail1" },
	{ name: "fluke", at: [4.05, 2.96, 0], up: "tail2" },
	{ name: "mast0", at: [-0.25, 3.72, 0], up: "mid" },
	{ name: "mast1", at: [1.05, 3.55, 0], up: "mid" },
	...(["R", "L"] as const).flatMap((n): Joint[] => {
		const k = n === "R" ? 1 : -1;
		return [
			{ name: `fin${n}`, at: [-1.0, 2.0, 1.0 * k], up: "mid" },
			{ name: `tip${n}`, at: [-0.45, 1.62, 1.95 * k], up: `fin${n}` },
		];
	}),
	...LINES.flatMap((l, i): Joint[] => {
		const p = on(l.x, l.a);
		return [
			{
				name: `line${i}`,
				at: [p.x, p.y, p.z],
				up: l.x > 1.4 ? "tail0" : "mid",
			},
			{
				name: `boat${i}`,
				at: [l.to[0], l.to[1] + 0.75, l.to[2]],
				up: `line${i}`,
			},
		];
	}),
	{ name: "chain", at: [3.0, 2.72, 0], up: "tail1" },
	{ name: "anchor", at: [3.05, 1.1, 0], up: "chain" },
	...Array.from(
		{ length: DROPS },
		(_, i): Joint => ({ name: `rain${i}`, at: [0, 0, 0], up: "root" }),
	),
];
export const WHALE: Nature = {
	noun: "whale",
	state: { size: 2, heat: 0, noise: 0, heart: 0, body: 0, water: 1 },
	kg: 62000,
	plates: 420,
	folds: 800,
	grain: 50,
	chains: [
		{ name: "back", joints: ["head", "jaw"], stiff: 34, damp: 0.8 },
		{
			name: "tail",
			joints: ["tail0", "tail1", "tail2", "fluke"],
			stiff: 26,
			damp: 0.75,
		},
		...LINES.map((_, i) => ({
			name: `boat ${i}`,
			joints: [`line${i}`, `boat${i}`],
			stiff: 9 + i * 2,
			damp: 0.14,
		})),
		{ name: "anchor", joints: ["chain", "anchor"], stiff: 7, damp: 0.12 },
		{ name: "masts", joints: ["mast0", "mast1"], stiff: 90, damp: 0.25 },
		...["R", "L"].map((n) => ({
			name: `fin ${n}`,
			joints: [`fin${n}`, `tip${n}`],
			stiff: 22,
			damp: 0.7,
		})),
	],
	soles: [
		{ bone: "mid", at: [-0.7, 1.62, 0.3], half: [0.8, 0.5] },
		{ bone: "tail0", at: [1.5, 2.05, -0.2], half: [0.6, 0.4] },
	],
	mouth: { bone: "head", at: [-4.5, 2.2, 0], dir: [-1, 0.1, 0] },
};
const BACK = 0x20262e;
const SIDE = 0x353d47;
const PALE = 0x8f9690;
const SCAR = 0xa9ada4;
const CRUST = 0xa39c84;
const WOOD = 0x5a4a38;
const SAIL = 0xb9ae93;
const ROPE = 0x7d7053;
/** Who holds a slice of it. */
const HOLD: [number, string][] = [
	[-2.0, "head"],
	[-0.4, "mid"],
	[1.75, "tail0"],
	[2.75, "tail1"],
	[3.6, "tail2"],
	[4.25, "fluke"],
];
const held = (x: number): Held => {
	if (x <= HOLD[0][0]) {
		return [["head", 1]];
	}
	for (let i = 1; i < HOLD.length; i++) {
		if (x <= HOLD[i][0]) {
			const f = smooth(HOLD[i - 1][0], HOLD[i][0], x);
			return [
				[HOLD[i - 1][1], 1 - f + 0.0001],
				[HOLD[i][1], f + 0.0001],
			];
		}
	}
	return [["fluke", 1]];
};
function model(): THREE.BufferGeometry {
	return shaped("whale", () => {
		const s = new Sculpt(J);
		const rnd = rng(733);
		const cuts = Array.from({ length: 15 }, () => ({
			x: -3 + 6.2 * rnd(),
			a: (0.4 + 1.5 * rnd()) * (rnd() < 0.7 ? 1 : -1),
			l: 0.25 + 0.55 * rnd(),
			t: -0.9 + 1.8 * rnd(),
		}));
		const groove = (a: number) => Math.abs(Math.sin(a * 13));
		/**
		 * What it looks like there: black above, pale below, and a long life in
		 * between.
		 */
		const skin = (x: number, a: number, belly: number) => {
			const A = Math.abs(a);
			const c = hex(BACK).lerp(
				hex(SIDE),
				smooth(0.9, 1.6, A + 0.12 * Math.sin(x * 3 + a * 2)),
			);
			c.lerp(
				hex(PALE),
				smooth(
					1.75,
					2.25,
					A + 0.22 * Math.sin(x * 2.1 + 1) + 0.1 * Math.sin(x * 7 + a * 5),
				) * belly,
			);
			for (const q of cuts) {
				const dx = x - q.x;
				const da = (a - q.a) * 1.0;
				const u = dx * Math.cos(q.t) + da * Math.sin(q.t);
				const v = -dx * Math.sin(q.t) + da * Math.cos(q.t);
				if (Math.abs(u) < q.l) {
					c.lerp(
						hex(SCAR),
						0.75 *
							near(v, 0.03 * Math.sin(u * 9), 0.03 * (1.2 - Math.abs(u) / q.l)),
					);
				}
			}
			return c;
		};
		// ---- the back, and the upper half of the head, in one sweep
		s.as(K.body);
		const XS = (u: number) => mix(-4.75, 4.3, u ** 0.94);
		net(
			s,
			52,
			36,
			(u, v) => {
				const x = XS(u);
				const a = (v * 2 - 1) * Math.PI;
				const p = on(x, a);
				const b =
					smooth(1.8, 2.3, Math.abs(a)) *
					smooth(-2.2, -1.2, x) *
					smooth(1.6, 0.4, x);
				p.y += 0.055 * b * (1 - groove(a));
				const crest = near(a, 0, 0.35);
				p.y +=
					0.05 * crest * smooth(0.6, 1.6, x) * (0.5 + 0.5 * Math.sin(x * 9));
				/* knuckles down its spine */
				const pit = 0.05 * Math.sin(x * 1.7 + a * 2.1) * Math.sin(x * 2.9 - a);
				p.addScaledVector(
					V(0, Math.cos(a), Math.sin(a)),
					pit * smooth(4, 2, Math.abs(x)),
				);
				return p;
			},
			{
				mat: M.pitch,
				round: true,
				hue: (u, v) => {
					const x = XS(u);
					const a = (v * 2 - 1) * Math.PI;
					const c = skin(x, a, smooth(-2.0, -1.2, x));
					const b =
						smooth(1.8, 2.3, Math.abs(a)) *
						smooth(-2.2, -1.2, x) *
						smooth(1.6, 0.4, x);
					return c.multiplyScalar(
						1 - 0.6 * b * (1 - smooth(0.0, 0.5, groove(a))),
					);
				},
				hold: (_u, _v, p) => held(p.x),
				open: (_u, _v, p) => 1 - 0.55 * smooth(3.0, 1.7, p.y),
			},
		);
		// ---- the lower jaw: a boat in itself, and its throat is folded like a
		// sail
		const jaw = (u: number, v: number, k = 1, lift = 0) => {
			const x = mix(-4.95, -0.75, u ** 0.9);
			const f = (v * 2 - 1) * Math.PI * 0.5;
			const l = LIP(x);
			const b = BAG(x) + lift;
			const w = BAGW(x) * k;
			const g =
				0.08 *
				(1 - groove(f * 1.15)) ** 1.5 *
				smooth(1.45, 1.1, Math.abs(f)) *
				k;
			const c = Math.cos(f) ** 0.72;
			return V(
				x + (1 - k) * 0.15,
				l - (l - b) * c + g,
				(w - g) *
					Math.sin(f) ** 1 *
					(1 - 0.12 * smooth(1.2, 1.57, Math.abs(f))),
			);
		};
		const jh = (x: number): Held => {
			const f = smooth(-1.9, -0.95, x);
			return [
				["jaw", 1 - f + 0.0001],
				["mid", f * 0.6 + 0.0001],
				["head", f * 0.4],
			];
		};
		net(s, 24, 74, (u, v) => jaw(u, v), {
			mat: M.cloth,
			hue: (u, v, p) => {
				const f = (v * 2 - 1) * Math.PI * 0.5;
				const c = hex(PALE)
					.lerp(
						hex(SIDE),
						smooth(0.75, 1.15, Math.abs(f) + 0.12 * Math.sin(p.x * 3)),
					)
					.lerp(hex(BACK), smooth(1.25, 1.5, Math.abs(f)));
				return c.multiplyScalar(
					(1 -
						0.72 *
							(1 - smooth(0.1, 0.75, groove(f * 1.15))) *
							smooth(1.45, 1.1, Math.abs(f))) *
						(0.85 + 0.15 * Math.sin(u * 40)),
				);
			},
			hold: (_u, _v, p) => jh(p.x),
			open: (_u, v) =>
				0.55 + 0.45 * smooth(0.3, 1.2, Math.abs(v * 2 - 1) * 1.57),
		});
		net(
			s,
			12,
			14,
			(u, v) => {
				const p = jaw(0.02 + u * 0.93, v, 0.9, 0.1);
				p.y -= 0.03;
				return p;
			},
			{
				mat: M.leather,
				hue: (u) => hex(0x4a1418).lerp(hex(0x0b0405), smooth(0.3, 0.9, u)),
				hold: (_u, _v, p) => jh(p.x),
				open: (u) => 1 - 0.8 * u,
				inside: true,
			},
		);
		net(
			s,
			9,
			6,
			(u, v) =>
				V(
					mix(-4.3, -1.5, u),
					mix(1.72, 1.55, u) +
						0.16 * Math.cos((v * 2 - 1) * 1.5) +
						0.05 * Math.sin(u * 7),
					(v * 2 - 1) * mix(0.18, 0.62, u),
				),
			{
				mat: M.leather,
				hue: 0x5a2226,
				hold: (_u, _v, p) => jh(p.x),
				open: 0.5,
			},
		);
		// the lip, an edge as thick as an arm
		for (const k of [1, -1]) {
			const pts: THREE.Vector3[] = [];
			const r: number[] = [];
			for (let i = 0; i <= 18; i++) {
				const u = i / 18;
				const p = jaw(u, k > 0 ? 1 : 0);
				pts.push(p);
				r.push(
					0.05 + 0.055 * Math.sin(Math.PI * u) + 0.012 * Math.sin(i * 2.3),
				);
			}
			s.of(M.pitch, 0x262c34).tube(
				(t) =>
					jh(mix(-4.95, -0.75, t ** 0.9)).map(
						([n, w]) => [s.bone(n), w] as [number, number],
					),
				pts,
				r,
				7,
			);
		}
		// the curtain it eats through
		for (const k of [1, -1]) {
			for (let i = 0; i < 34; i++) {
				const x = mix(-4.35, -2.0, i / 33);
				const q = on(x, 2.42 * k);
				const l =
					0.22 + 1.02 * Math.sin(Math.PI * clamp((x + 4.55) / 2.9)) ** 0.8;
				s.of(M.bone, 0)
					.hued(hex(0x6f6a50).lerp(hex(0x24261f), 0.25 + 0.6 * rnd()))
					.blade(
						"head",
						q.clone().add(V(0, 0.05, 0)),
						V(0.1, -1, 0.05 * k),
						V(-0.55, 0, k),
						l * (0.9 + 0.12 * rnd()),
						0.105,
						0.12,
					);
			}
		}
		// ---- crusts: on the snout, over the eyes, along the lip. No two whales
		// have the same
		const crust = (
			b: string,
			p: THREE.Vector3,
			n: THREE.Vector3,
			r: number,
		) => {
			const h = r * (0.7 + 0.5 * rnd());
			const e = p.clone().addScaledVector(n, h);
			const o = p.clone().addScaledVector(n, -0.02);
			s.of(M.bone, 0)
				.hued(hex(CRUST).multiplyScalar(0.55 + 0.6 * rnd()))
				.bar(b, [o.x, o.y, o.z], [e.x, e.y, e.z], r, r * 0.5, 6);
		};
		const spray = (x: number, a: number, w: number, n: number, r: number) => {
			for (let i = 0; i < n; i++) {
				const t = rnd() * 6.283;
				const q = Math.sqrt(rnd()) * w;
				const p = on(x + Math.cos(t) * q, a + Math.sin(t) * q * 0.9);
				const c = on(p.x, 0).lerp(on(p.x, Math.PI), 0.5);
				crust(
					held(p.x)[0][1] > 0.5 ? held(p.x)[0][0] : held(p.x)[1][0],
					p,
					p.clone().sub(c).normalize(),
					r * (0.5 + 0.8 * rnd()),
				);
			}
		};
		spray(-4.35, 0, 0.3, 26, 0.075);
		spray(-3.5, 0.1, 0.22, 14, 0.06);
		for (const k of [1, -1]) {
			spray(-2.25, 1.02 * k, 0.24, 12, 0.055);
			spray(-0.2, 2.0 * k, 0.5, 14, 0.045);
		}
		for (let i = 0; i < 16; i++) {
			const p = jaw(0.1 + 0.3 * rnd(), rnd() < 0.7 ? 0.97 : 0.03);
			crust(
				"jaw",
				p,
				V(-0.2, 0.3, Math.sign(p.z)).normalize(),
				0.05 + 0.03 * rnd(),
			);
		}
		// ---- one eye a side, small, and it has seen you
		for (const k of [1, -1]) {
			const p = on(-1.86, 1.72 * k, 0.0);
			const o = V(-0.35, 0.05, k).normalize();
			const a = V(k, 0, 0.35).normalize();
			const y = V(0, 1, 0);
			for (let i = 0; i < 3; i++) {
				const r = [0.155, 0.125, 0.215][i];
				const pts = Array.from({ length: 11 }, (_, j) => {
					const t = Math.PI * (j / 10);
					return p
						.clone()
						.addScaledVector(a, Math.cos(t) * r * 1.35)
						.addScaledVector(
							y,
							(i === 1 ? -1 : 1) * Math.sin(t) * r * (i === 1 ? 0.42 : 0.5),
						)
						.addScaledVector(o, 0.02);
				});
				s.of(M.pitch, [0x0e1115, 0x2b323a, 0x232a31][i]).tube(
					"head",
					pts,
					pts.map(
						(_, j) =>
							0.022 + 0.034 * Math.sin(Math.PI * (j / 10)) * [1.5, 0.7, 1.1][i],
					),
					6,
				);
			}
			s.of(M.pitch, 0x040506).face(
				"head",
				Array.from({ length: 12 }, (_, i) =>
					p
						.clone()
						.addScaledVector(o, 0.012)
						.addScaledVector(a, Math.cos(i * 0.524) * 0.21)
						.addScaledVector(y, Math.sin(i * 0.524) * 0.1),
				),
				0.3,
				o,
			);
			s.as(K.body, 0.3)
				.of(M.lamp, 0xd59a3c)
				.face(
					"head",
					Array.from({ length: 10 }, (_, i) =>
						p
							.clone()
							.addScaledVector(o, 0.024)
							.addScaledVector(a, Math.cos(i * 0.628) * 0.092)
							.addScaledVector(y, Math.sin(i * 0.628) * 0.046 - 0.004),
					),
					1.5,
					o,
				);
			s.as(K.body)
				.of(M.pitch, 0x020202)
				.face(
					"head",
					Array.from({ length: 8 }, (_, i) =>
						p
							.clone()
							.addScaledVector(o, 0.032)
							.addScaledVector(a, Math.cos(i * 0.785) * 0.064 - 0.008)
							.addScaledVector(y, Math.sin(i * 0.785) * 0.017 - 0.004),
					),
					1,
					o,
				);
		}
		// ---- arms that were hands once, as long as a mast, knobbed along the
		// front
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			const A = V(-1.0, 2.02, 0.95 * k);
			const D = V(0.42, -0.42, 1.0 * k).normalize();
			const C = V(1, 0.12, -0.42 * k).normalize();
			const N = V().crossVectors(D, C).normalize();
			const L = 2.45;
			for (const q of [1, -1]) {
				net(
					s,
					14,
					7,
					(u, v) => {
						const w = 0.52 * (1 - 0.72 * u ** 1.6) * (u > 0.93 ? 0.55 : 1);
						const lead = 0.05 * Math.abs(Math.sin(u * 17)) * (1 - v) ** 3;
						const th =
							0.11 * (1 - 0.7 * u) * Math.sin(Math.PI * Math.sqrt(v)) ** 0.8;
						return A.clone()
							.addScaledVector(D, L * u - 0.12)
							.addScaledVector(C, (v - 0.34) * w + 0.42 * u * u - lead)
							.addScaledVector(N, th * q);
					},
					{
						mat: M.pitch,
						hue: (u, v) =>
							hex(q * k > 0 ? PALE : SIDE).lerp(
								hex(BACK),
								q * k > 0 ? 0.35 + 0.3 * Math.sin(u * 11 + v * 5) : 0.6,
							),
						hold: (u) => {
							const f = smooth(0.3, 0.62, u);
							return [
								[`fin${n}`, 1 - f + 0.0001],
								[`tip${n}`, f + 0.0001],
							];
						},
						open: 0.9,
						inside: false,
					},
				);
			}
			for (let i = 0; i < 6; i++) {
				crust(
					i < 3 ? `fin${n}` : `tip${n}`,
					A.clone()
						.addScaledVector(D, L * (0.14 + i * 0.15))
						.addScaledVector(C, -0.2 + 0.42 * (0.14 + i * 0.15) ** 2),
					C.clone().negate(),
					0.045,
				);
			}
		}
		// ---- the flukes
		for (const k of [1, -1]) {
			for (const q of [1, -1]) {
				net(
					s,
					12,
					7,
					(u, v) => {
						const z = 1.62 * u;
						const lead = 4.08 + 0.62 * u + 0.55 * u ** 2.6;
						const back =
							4.62 +
							0.34 * Math.sin(u * 2.6) +
							0.7 * u ** 3 -
							0.18 * near(u, 0, 0.12) +
							0.035 * Math.sin(u * 29) * u;
						const x = mix(lead, Math.max(lead + 0.01, back), v);
						return V(
							x,
							2.96 +
								0.1 * u * u +
								0.085 * (1 - u * 0.85) * Math.sin(Math.PI * Math.sqrt(v)) * q,
							z * k,
						);
					},
					{
						mat: M.pitch,
						hue: (u, v) =>
							q > 0
								? hex(BACK)
								: hex(PALE).lerp(
										hex(BACK),
										0.25 + 0.5 * smooth(0.5, 1, v) + 0.2 * Math.sin(u * 15),
									),
						hold: "fluke",
						open: 1,
					},
				);
			}
		}
		// ---- what they threw at it
		const stuck = (x: number, a: number, d: THREE.Vector3, l: number) => {
			const p = on(x, a);
			const b = x > 1.3 ? "tail0" : "mid";
			const e = p.clone().addScaledVector(d.normalize(), l);
			s.of(M.wood, WOOD);
			beam(
				s,
				b,
				p.clone().addScaledVector(d, -0.08),
				e,
				0.042,
				0.042,
				0.034,
				0.034,
			);
			s.of(M.iron, 0x4d4f4e);
			beam(
				s,
				b,
				p.clone().addScaledVector(d, -0.05),
				p.clone().addScaledVector(d, l * 0.34),
				0.054,
				0.03,
			);
			return e;
		};
		const ends = [
			[-1.15, 0.34, 1.05, -0.3],
			[-0.85, -0.35, 0.9, 0.12],
			[-0.7, 0.85, 0.85, -0.55],
			[0.25, 0.52, 1.1, 0.35],
			[0.45, -0.2, 1.0, -0.15],
			[0.72, 0.95, 0.8, 0.1],
			[1.45, 0.18, 1.05, 0.55],
			[1.62, 0.62, 0.7, 0.25],
			[2.05, -0.15, 0.75, 0.6],
			[-1.75, 0.3, 0.8, -0.5],
		].map(([x, a, l, t]) => stuck(x, a, V(t, 1, Math.sin(a) * 1.3 + 0.1), l));
		s.of(M.wood, ROPE);
		for (const [i, j, g] of [
			[0, 1, 0.25],
			[2, 3, 0.35],
			[3, 6, 0.4],
			[4, 1, 0.3],
			[5, 7, 0.22],
		] as const) {
			cord(
				s,
				slack(ends[i], ends[j], g, 7),
				0.013,
				(t) => [
					["mid", 1 - t * (j > 5 ? 1 : 0) + 0.0001],
					["tail0", t * (j > 5 ? 1 : 0) + 0.0001],
				],
				3,
			);
		}
		// two masts, up to the partners in it, with what is left of the sails
		for (const [b, x, h, lean, wide] of [
			["mast0", -0.25, 2.25, 0.2, 1.0],
			["mast1", 1.05, 1.55, 0.42, 0.72],
		] as const) {
			const p = on(x, 0);
			const d = V(lean, 1, b === "mast0" ? 0.1 : -0.14).normalize();
			const at = (t: number) => p.clone().addScaledVector(d, h * t);
			s.of(M.wood, WOOD).tube(
				b,
				[at(-0.1), at(0.3), at(0.7), at(1)],
				[0.085, 0.075, 0.058, b === "mast1" ? 0.052 : 0.028],
				7,
			);
			if (b === "mast1") {
				for (let i = 0; i < 5; i++) {
					s.blade(
						b,
						at(0.98),
						V(Math.cos(i * 1.3) * 0.25 + lean, 1, Math.sin(i * 1.3) * 0.25),
						V(Math.cos(i * 1.3), 0, Math.sin(i * 1.3)),
						0.14 + 0.14 * rnd(),
						0.05,
						0.4,
					);
				}
			}
			s.of(M.iron, 0x35393b).bar(
				b,
				[p.x - d.x * 0.03, p.y, p.z],
				[p.x + d.x * 0.09, p.y + 0.09, p.z + d.z * 0.09],
				0.13,
				0.11,
				8,
			);
			const X = V(1, -0.12 - lean * 0.3, 0.55).normalize();
			const y0 = at(0.86);
			const y1 = at(0.4);
			s.of(M.wood, WOOD);
			beam(
				s,
				b,
				y0.clone().addScaledVector(X, -wide * 0.62),
				y0.clone().addScaledVector(X, wide * 0.62),
				0.05,
			);
			s.of(M.cloth, SAIL);
			net(
				s,
				9,
				10,
				(u, v) => {
					const l = (v - 0.5) * wide * 1.12 * (1 + 0.12 * u);
					const rag = 0.8 + 0.2 * Math.sin(v * 23) * Math.sin(v * 7 + 1);
					const q = y0
						.clone()
						.lerp(y1, u * rag)
						.addScaledVector(X, l);
					q.add(
						V(-0.1, 0, 0.35).multiplyScalar(Math.sin(Math.PI * u * 0.8) * 0.75),
					);
					return q;
				},
				{
					mat: M.cloth,
					grain: "u",
					hue: (u, v) =>
						hex(SAIL).multiplyScalar(
							0.55 + 0.45 * (1 - u) + 0.1 * Math.sin(v * 30),
						),
					hold: b,
					open: 1,
					skip: (u, v) =>
						near(u, 0.62, 0.13) * near(v, 0.3, 0.1) > 0.45 ||
						near(u, 0.35, 0.1) * near(v, 0.74, 0.09) > 0.45 ||
						(u > 0.84 && Math.sin(v * 41) > 0.1) ||
						(v > 0.86 && u > 0.55),
				},
			);
			s.of(M.wood, ROPE);
			for (const [tx, ta] of [
				[-0.9, 0.7],
				[0.75, 0.6],
				[-0.7, -0.8],
				[0.8, -0.7],
			] as const) {
				const q = on(x + tx * (b === "mast1" ? 0.75 : 1.15), ta);
				cord(
					s,
					[
						at(0.88),
						at(0.88)
							.lerp(q, 0.5)
							.add(V(0, -0.03, 0)),
						q,
					],
					0.012,
					(t) => [
						[b, 1 - t + 0.0001],
						[q.x > 1.3 ? "tail0" : "mid", t + 0.0001],
					],
					3,
				);
			}
		}
		// ---- the boats it never noticed. Hung by the harpoon lines, with their
		// oars still in them
		LINES.forEach((l, i) => {
			const b = `boat${i}`;
			const p = on(l.x, l.a);
			const c = V(...l.to);
			const Y = l.yaw;
			const R = (x: number, y: number, z: number) =>
				V(
					c.x + x * Math.cos(Y) + z * Math.sin(Y),
					c.y + y,
					c.z - x * Math.sin(Y) + z * Math.cos(Y),
				);
			const LEN = 0.82;
			const H = 0.26;
			const hull = (u: number, v: number, k = 1) => {
				const x = (u * 2 - 1) * LEN;
				const e = Math.abs(u * 2 - 1);
				const w = 0.27 * Math.sqrt(Math.max(0, 1 - e ** 2.6)) * k;
				const f = (v * 2 - 1) * 1.45;
				const sheer = 0.15 * e ** 2.4;
				return R(
					x * (1 + 0.05 * Math.sin(f) ** 2),
					sheer +
						H * (1 - Math.cos(f)) * 0.95 * (1 - 0.35 * e ** 4) -
						H * 0.5 +
						(1 - k) * 0.3,
					w * Math.sin(f),
				);
			};
			net(s, 12, 10, (u, v) => hull(u, v), {
				mat: M.wood,
				hue: (_u, v) =>
					hex(WOOD).multiplyScalar(
						(0.75 + 0.35 * ((v * 10) % 2 < 1 ? 1 : 0.55)) *
							(i === 1 ? 0.8 : 1.1),
					),
				hold: b,
				open: 1,
				skip: (u, v) =>
					i === 1 && near(u, 0.33, 0.1) * near(v, 0.72, 0.14) > 0.5,
			});
			net(s, 8, 6, (u, v) => hull(0.03 + u * 0.94, v, 0.86), {
				mat: M.wood,
				hue: 0x2b221a,
				hold: b,
				open: 0.4,
				inside: true,
			});
			s.of(M.wood, WOOD);
			for (const x of [-0.35, 0.02, 0.38]) {
				beam(s, b, R(x, 0.05, -0.23), R(x, 0.05, 0.23), 0.1, 0.02);
			}
			for (const [x, z, d] of i === 1
				? [[0.1, 0.2, 0.9]]
				: [
						[-0.1, 0.2, 0.5],
						[0.2, -0.2, -0.4],
						[0.3, 0.2, 0.75],
					]) {
				beam(s, b, R(x, 0.2, z * 0.6), R(x + d, -0.42, z * 3.0), 0.028);
				beam(
					s,
					b,
					R(x + d * 0.82, -0.31, z * 2.6),
					R(x + d * 1.08, -0.47, z * 3.25),
					0.1,
					0.015,
				);
			}
			const top = R(0, 0.75, 0);
			s.of(M.wood, ROPE);
			cord(
				s,
				slack(p, top, 0.02, 5),
				0.02,
				(t) => [
					[`line${i}`, 1 - t + 0.0001],
					[b, t + 0.0001],
				],
				4,
			);
			for (const x of [-LEN * 0.92, LEN * 0.92]) {
				cord(s, [top, R(x, 0.14, 0)], 0.015, b, 3);
			}
			if (i === 0) {
				const q = R(-0.72, 0.42, 0);
				s.of(M.iron, 0x2f3334);
				beam(s, b, R(-0.8, 0.1, 0), R(-0.8, 0.62, 0), 0.026);
				beam(s, b, R(-0.81, 0.61, 0), R(-0.66, 0.61, 0), 0.02);
				s.bar(
					b,
					[q.x, q.y + 0.1, q.z],
					[q.x, q.y + 0.16, q.z],
					0.075,
					0.02,
					6,
				).bar(b, [q.x, q.y - 0.1, q.z], [q.x, q.y - 0.07, q.z], 0.07, 0.07, 6);
				s.as(K.body, 0.02)
					.of(M.lamp, 0xffb04a)
					.bar(
						b,
						[q.x, q.y - 0.07, q.z],
						[q.x, q.y + 0.1, q.z],
						0.055,
						0.05,
						6,
					);
				s.as(K.body);
			}
		});
		// an anchor that has not held for years
		{
			const a = V(3.05, 0.55, 0);
			s.of(M.iron, 0x3a3e40);
			beam(
				s,
				"anchor",
				a.clone().add(V(0, 0.52, 0)),
				a.clone().add(V(0, -0.22, 0)),
				0.075,
				0.055,
			);
			beam(
				s,
				"anchor",
				a.clone().add(V(-0.24, 0.42, 0)),
				a.clone().add(V(0.24, 0.42, 0)),
				0.05,
			);
			const arc = Array.from({ length: 9 }, (_, i) => {
				const t = -1.15 + (2.3 * i) / 8;
				return a.clone().add(V(Math.sin(t) * 0.4, 0.2 - Math.cos(t) * 0.42, 0));
			});
			s.tube(
				"anchor",
				arc,
				arc.map((_, i) => 0.052 - (0.028 * Math.abs(i - 4)) / 4),
				5,
			);
			for (const e of [0, 8]) {
				s.blade(
					"anchor",
					arc[e],
					V(e ? -0.2 : 0.2, 0.9, 0).add(V(e ? 0.5 : -0.5, 0, 0)),
					V(e ? -1 : 1, 0.3, 0),
					0.22,
					0.2,
					0.2,
				);
			}
			const P0 = V(3.0, 2.72, 0);
			const P1 = a.clone().add(V(0, 0.55, 0));
			for (let i = 0; i < 13; i++) {
				const q0 = P0.clone().lerp(P1, i / 13);
				const q1 = P0.clone().lerp(P1, (i + 1.25) / 13);
				beam(
					s,
					i < 7 ? "chain" : "anchor",
					q0,
					q1,
					i % 2 ? 0.07 : 0.022,
					i % 2 ? 0.022 : 0.07,
				);
			}
		}
		// ---- and the sea it took with it. Streaks that fall for ever: each lot
		// begins again inside the whale, where nobody sees
		for (let i = 0; i < DROPS; i++) {
			for (let q = 0; q < 34; q++) {
				const x = -2.6 + 5.6 * rnd();
				const z = (rnd() * 2 - 1) * 0.85 * (1 - (0.25 * Math.abs(x)) / 3);
				const y = rnd() * (FALL / DROPS) * 1.15;
				const l = 0.16 + 0.26 * rnd();
				const w = 0.0055 + 0.006 * rnd();
				s.as(K.hair, 0.9)
					.of(M.water, 0x9fb6c0)
					.face(
						`rain${i}`,
						[
							V(x - w, y, z),
							V(x + w, y, z),
							V(x + w * 0.5 - 0.015, y - l, z),
							V(x - w * 0.5 - 0.015, y - l, z),
						],
						1,
						V(0, 0, 1),
					);
			}
		}
		s.as(K.body);
		return done(s, 24000);
	});
}
export class Whale extends Aloft {
	private tip = 0;
	private slapped = false;
	constructor() {
		super(J, model(), WHALE, [0.4, 0.6, 0.95, 1.55, 2.75, 3.9], 4.6, {
			width: 9,
			height: 5.4,
			depth: 2.4,
		});
		this.ready();
	}
	protected way(how: string, s: State): Lane | null {
		return s.heart > 0 && how === "carry"
			? {
					z: 0.35,
					up: [
						[-5.6, 0],
						[-3.0, 1.35],
						[-1.0, 2.35],
						[1.6, 2.2],
						[3.4, 1.2],
						[5.4, 0],
					],
					done: 1.2,
				}
			: s.body < 0 || s.size < 0
				? null
				: { z: 1.72, done: 0.6 };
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
		const huge = c(w.huge * 2);
		const iron = c(w.iron);
		const tiny = c(w.tiny);
		const deep = c(w.asleep) * (1 - loud);
		const cry =
			this.act_ === "notice" || this.act_ === "become" || this.act_ === "strain"
				? smooth(0, 0.6, this.at) * (1 - smooth(1.2, 2.4, this.at))
				: 0;
		const over = this.passing === 1 ? 1 : 0;
		void wet;
		const swell = Math.sin(t * 0.55);
		const q = 1 - deep;
		this.skin.uLamp.value = mix(1, 0.1, deep) * (1 - 0.3 * kind);
		/*
		 * asleep it hangs in the air on end, as they do in the sea, with its tail
		 * just off the ground
		 */
		const gulp = hungry * (0.5 + 0.5 * Math.sin(t * 1.0));
		const tip =
			-1.36 * deep -
			0.56 * loud +
			(0.2 + 0.1 * gulp) * hungry -
			0.16 * ice -
			0.14 * burn +
			0.02 * swell * q +
			0.05 * iron -
			0.1 * cry * q;
		this.tip = tip;
		const y =
			0.22 +
			0.09 * swell * (1 - iron) +
			2.25 * deep +
			0.55 * loud -
			0.42 * hungry -
			0.22 * gulp -
			0.95 * kind -
			0.8 * ice -
			1.55 * iron +
			0.35 * huge +
			0.2 * over * (1 - kind) +
			0.25 * burn -
			0.35 * this.crouch +
			0.25 * tiny;
		p.m("mid", -0.45 * hungry - 0.35 * gulp, y, 0);
		p.r(
			"mid",
			0.05 * Math.sin(t * 0.4) * q + 0.16 * deep,
			0.03 * Math.sin(t * 0.3),
			tip,
		);
		const look = this.look.x * q;
		const up = -this.look.y * q;
		this.turn(
			"head",
			0,
			look * 0.22,
			-0.05 +
				0.03 * Math.sin(t * 0.55 - 0.6) * q -
				0.3 * loud -
				(0.3 + 0.16 * gulp) * hungry +
				0.1 * kind +
				up * 0.1 -
				0.12 * burn -
				0.1 * ice +
				0.1 * deep,
		);
		this.turn(
			"jaw",
			0,
			0,
			clamp(
				0.1 +
					0.03 * swell * q +
					0.86 * loud * (0.8 + 0.2 * Math.sin(t * 2.2)) +
					(0.7 + 0.35 * gulp) * hungry +
					0.3 * burn +
					0.34 * ice +
					0.22 * huge * (1 - kind) +
					0.2 * cry -
					0.08 * kind -
					0.08 * deep,
				0.01,
				1.2,
			),
		);
		// the tail beats, slowly, from the hips back; and it is always a little on
		// its side, so that the flukes are seen
		const slap = loud * Math.max(0, Math.sin(t * 1.3)) ** 6;
		for (let i = 0; i < 4; i++) {
			this.turn(
				["tail0", "tail1", "tail2", "fluke"][i],
				i === 3 ? 0.55 - 0.3 * deep : 0.1,
				0.04 * Math.sin(t * 0.4 - i * 0.5),
				0.05 +
					0.055 *
						(i + 1) *
						Math.sin(t * 0.85 - i * 0.75) *
						q *
						(1 - 0.7 * iron) +
					[0.02, 0.08, 0.14, 0.12][i] * (1 - loud) * (1 - kind) * q +
					0.2 * loud * (i < 2 ? 1 : 0.4) -
					0.55 * slap -
					0.1 * kind +
					[0.1, 0.24, 0.5, 0.62][i] * deep -
					0.1 * hungry -
					0.12 * iron,
			);
		}
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			this.turn(
				`fin${n}`,
				k *
					(0.12 * Math.sin(t * 0.7 + k) * q +
						0.55 * loud * -1 -
						0.4 * hungry -
						0.35 * huge +
						0.75 * deep +
						0.3 * iron +
						0.25 * kind -
						0.35 * burn),
				k * (0.05 - 0.25 * hungry - 0.6 * deep),
				0.1 * Math.sin(t * 0.7) * q - 0.35 * hungry,
			);
			this.turn(
				`tip${n}`,
				k *
					(0.12 * Math.sin(t * 0.7 - 0.8 + k) * q -
						0.3 * loud -
						0.2 * huge +
						0.25 * deep),
				0,
				0,
			);
		}
		// whatever hangs from it hangs straight down, late
		LINES.forEach((_, i) => {
			this.turn(
				`line${i}`,
				0.05 * Math.sin(t * 0.9 + i * 2),
				0,
				-tip +
					0.07 * Math.sin(t * 0.8 + i * 1.7) +
					0.3 * loud * Math.sin(t * 2.3 + i),
			);
			this.turn(
				`boat${i}`,
				0.05 * Math.sin(t * 1.1 + i),
				0.12 * Math.sin(t * 0.5 + i * 2),
				0.05 * Math.sin(t * 0.9 + i),
			);
		});
		LINES.forEach((l, i) => {
			const under = 0.17 - l.to[1] - y;
			if (under > 0) {
				p.m(`boat${i}`, 0, under, 0.35 * under * Math.sign(l.to[2]));
			}
		});
		if (0.12 - y > 0.34 && deep < 0.5) {
			p.m("anchor", 0, -y - 0.2, 0);
		}
		{
			let z = tip;
			for (const n of ["tail0", "tail1"]) {
				z += p.b(n).rotation.z;
			}
			this.turn(
				"chain",
				0,
				0,
				-z * 1 - (deep ? 0.32 * deep : 0) + 0.1 * Math.sin(t * 0.7),
			);
			this.turn(
				"anchor",
				0,
				0.2 * Math.sin(t * 0.4),
				0.08 * Math.sin(t * 0.7 - 0.9),
			);
		}
		for (const [i, n] of ["mast0", "mast1"].entries()) {
			this.turn(
				n,
				0.015 * Math.sin(t * 1.2 + i),
				0,
				0.02 * Math.sin(t * 0.9 + i) + 0.1 * loud * Math.sin(t * 5 + i),
			);
		}
		// the rain: one lot after another, from inside it to under the ground
		const T = t * 0.95;
		for (let i = 0; i < DROPS; i++) {
			const f = (T + i / DROPS) % 1;
			const b = p.b(`rain${i}`);
			b.position.set(
				0.1 * (1 - f),
				y + 2.55 - f * FALL * 1.05 - Math.max(0, y) * f,
				0,
			);
			b.scale.set(1 - 0.45 * deep, 1, 1);
			if (iron > 0.5 || burn > 0.6) {
				b.position.y = -4;
			}
		}
		if (this.wear) {
			this.wear.breath +=
				(0.95 * loud * (0.5 + 0.5 * Math.sin(t * 1.6)) +
					0.35 * hungry +
					0.3 * cry -
					this.wear.breath) *
				(1 - Math.exp(-dt * 4));
			this.wear.aim(-1.6, 0.35 + 0.4 * loud, 0, 0.7);
			if (slap < 0.1) {
				this.slapped = false;
			} else if (!this.slapped && slap > 0.8) {
				this.slapped = true;
				this.play(0.7);
			}
			if (
				loud > 0.5 &&
				this.since.noise !== undefined &&
				this.since.noise > 0.8 &&
				this.since.noise - dt / slow <= 0.8
			) {
				this.play(1);
			}
		}
	}
}
void line;
