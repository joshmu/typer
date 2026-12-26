// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The tree. There was a gate here with a wall on each side of it, and somebody
 * planted a tree to mind it. The wall went, and whatever was behind it. The
 * tree has not been told. It has everybody's keys.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { beam, cord, done, near, net, slack } from "./bulk";
import { Giant, type Lane } from "./giant";
import { hex, mix, moss, stone, V } from "./lay";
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

const EYE: P3 = [-0.74, 2.62, 0.0];
const SH: P3 = [0.02, 3.05, 0.92];
const EL: P3 = [-0.22, 2.42, 2.12];
const WR: P3 = [-1.3, 1.62, 2.72];
const ARCH = 1.42;
const HALF = 0.66;
const TW = [-0.42, -0.14, 0.16, 0.46];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "trunk", at: [0.1, 0.9, 0], up: "root" },
	{ name: "head", at: [0.12, 2.5, 0], up: "trunk" },
	{ name: "lidU", at: EYE, up: "head" },
	{ name: "lidD", at: EYE, up: "head" },
	{ name: "gate", at: [-0.12, 1.0, 0], up: "trunk" },
	{ name: "crownF", at: [-0.1, 3.5, 0.1], up: "head" },
	{ name: "crownB", at: [0.4, 3.5, -0.2], up: "head" },
	{ name: "keysF", at: [-0.9, 4.0, 0.3], up: "crownF" },
	{ name: "keysB", at: [1.2, 3.9, -0.1], up: "crownB" },
	...(["R", "L"] as const).flatMap((n): Joint[] => {
		const k = n === "R" ? 1 : -1;
		return [
			{ name: `arm${n}`, at: [SH[0], SH[1], SH[2] * k], up: "head" },
			{ name: `fore${n}`, at: [EL[0], EL[1], EL[2] * k], up: `arm${n}` },
			{ name: `hand${n}`, at: [WR[0], WR[1], WR[2] * k], up: `fore${n}` },
			...TW.flatMap((z, i): Joint[] => [
				{
					name: `t${i}${n}`,
					at: [WR[0] - 0.22, WR[1] - 0.02, (WR[2] + z * 0.5) * k],
					up: `hand${n}`,
				},
				{
					name: `u${i}${n}`,
					at: [
						WR[0] - 0.66 + Math.abs(i - 1.5) * 0.06,
						WR[1] - 0.06,
						(WR[2] + z * 1.0) * k,
					],
					up: `t${i}${n}`,
				},
			]),
			{
				name: `key${n}`,
				at: [EL[0] - 0.42, EL[1] - 0.26, (EL[2] + 0.2) * k],
				up: `fore${n}`,
			},
		];
	}),
];
export const TREE: Nature = {
	noun: "tree",
	state: { size: 1, heat: 0, noise: 0, heart: 1, body: 0, water: -1 },
	kg: 21000,
	plates: 460,
	folds: 800,
	/*
	 * a tree in an ice storm: every branch has its own icicles, and you still see
	 * whose arms they are
	 */
	ice: {
		bare: true,
		wind: [0.7, 0.5, -0.1],
		gap: 0.085,
		long: [0.035, 0.17],
		from: (_x, y, _z, _a, ny) => ny > 0.35 && y > 2.6,
		mound: 0.8,
		drops: 1.7,
	},
	grain: 50,
	chains: [
		{ name: "trunk", joints: ["trunk", "head"], stiff: 46, damp: 0.8 },
		{ name: "gate", joints: ["gate"], stiff: 160, damp: 0.5 },
		{ name: "eye", joints: ["lidU", "lidD"], stiff: 200, damp: 0.9 },
		{ name: "crown front", joints: ["crownF", "keysF"], stiff: 28, damp: 0.24 },
		{ name: "crown back", joints: ["crownB", "keysB"], stiff: 24, damp: 0.24 },
		...["R", "L"].flatMap((n) => [
			{ name: `keys ${n}`, joints: [`key${n}`], stiff: 12, damp: 0.12 },
			...[0, 1, 2, 3].map((i) => ({
				name: `twig ${i}${n}`,
				joints: [`t${i}${n}`, `u${i}${n}`],
				stiff: 90,
				damp: 0.5,
			})),
		]),
	],
	soles: [
		{ bone: "root", at: [-0.1, 0, 1.15], half: [0.62, 0.55] },
		{ bone: "root", at: [-0.1, 0, -1.15], half: [0.62, 0.55] },
	],
	mouth: { bone: "trunk", at: [-0.75, 0.85, 0], dir: [-1, 0.1, 0] },
};
const BARK = 0x3a3027;
const DARK = 0x1c1712;
const STONE = 0x8d8574;
const IRON = 0x33383b;
const LEAF = 0x39421f;
const RUST = 0x7a3d1c;
function key(
	s: Sculpt,
	bone: string,
	at: THREE.Vector3,
	l: number,
	yaw: number,
	hue: number,
	r0: () => number,
) {
	const c = Math.cos(yaw);
	const n = Math.sin(yaw);
	const P = (x: number, y: number) => V(at.x + x * c, at.y + y, at.z + x * n);
	const R = l * 0.2;
	s.of(M.brass, hue);
	const pts = Array.from({ length: 11 }, (_, i) => {
		const a = (i / 10) * Math.PI * 2;
		return P(Math.cos(a) * R, -R - Math.sin(a + 1.57) * R * 1.05 - 0.01);
	});
	s.tube(
		bone,
		pts,
		pts.map(() => l * 0.036),
		5,
	);
	beam(s, bone, P(0, -R * 2), P(0, -l), l * 0.075);
	beam(s, bone, P(0, -R * 2.2), P(0, -R * 2.6), l * 0.15);
	const t = r0() < 0.5 ? 1 : -1;
	for (const [y, w] of [
		[0.97, 0.24],
		[0.83, 0.18],
		[0.72, 0.12],
	] as const) {
		beam(s, bone, P(0, -l * y), P(w * l * t, -l * y), l * 0.085, l * 0.05);
	}
}
function model(): THREE.BufferGeometry {
	return shaped("tree", () => {
		const s = new Sculpt(J);
		const rnd = rng(277);
		// ---- the wood: two legs, a chest over a gate, a head that is mostly brow
		s.of(M.cloth, BARK);
		s.both((k, n) => {
			s.rod(
				"root",
				[0.05, 0.05, 1.22 * k],
				[0.06, 0.8, 1.06 * k],
				0.46,
				0.36,
				0.3,
			).rod(
				"trunk",
				[0.06, 0.7, 1.06 * k],
				[0.1, 1.75, 0.98 * k],
				0.37,
				0.44,
				0.3,
			);
			for (const [a, l, r] of [
				[-0.25, 1.25, 0.2],
				[0.55, 1.1, 0.17],
				[1.25, 1.0, 0.16],
				[2.1, 1.0, 0.17],
				[2.9, 0.9, 0.15],
				[-1.0, 0.62, 0.13],
			] as const) {
				const d = [-Math.cos(a), Math.sin(a) * k];
				const q = (t: number, y: number, w = 0): P3 => [
					0.05 + d[0] * l * t - d[1] * w,
					y,
					1.22 * k + d[1] * l * t + d[0] * w,
				];
				s.rod("root", q(0.1, 0.42), q(0.48, 0.13, 0.06), r * 1.35, r, 0.14)
					.rod(
						"root",
						q(0.48, 0.13, 0.06),
						q(0.85, 0.05, -0.05),
						r,
						r * 0.55,
						0.05,
					)
					.rod(
						"root",
						q(0.85, 0.05, -0.05),
						q(1.12, -0.04, 0.03),
						r * 0.55,
						r * 0.22,
						0.04,
					);
			}
			s.egg("head", [0.05, 2.95, 0.8 * k], [0.44, 0.42, 0.44], [0, 0, 0], 0.25)
				.rod(
					`arm${n}`,
					[SH[0], SH[1], SH[2] * k],
					[EL[0], EL[1], EL[2] * k],
					0.3,
					0.2,
					0.16,
				)
				.rod(
					`fore${n}`,
					[EL[0], EL[1], EL[2] * k],
					[WR[0], WR[1], WR[2] * k],
					0.205,
					0.125,
					0.08,
				)
				.egg(
					`fore${n}`,
					[EL[0] - 0.02, EL[1] - 0.02, EL[2] * k],
					[0.25, 0.26, 0.25],
					[0, 0, 0],
					0.08,
				)
				.rod(
					`arm${n}`,
					[-0.05, 2.74, 1.5 * k],
					[0.2, 2.32, 1.68 * k],
					0.12,
					0.05,
					0.08,
				);
		});
		s.egg("trunk", [0.12, 1.98, 0], [0.56, 0.44, 1.1], [0, 0, 0], 0.28)
			.egg("head", [0.12, 2.6, 0], [0.66, 0.62, 0.86], [0, 0, 0], 0.3)
			.egg("head", [0.2, 3.22, 0], [0.46, 0.5, 0.56], [0, 0, 0], 0.25)
			.rod("head", [-0.74, 3.02, -0.4], [-0.66, 2.98, 0.02], 0.15, 0.17, 0.12)
			.rod("head", [-0.66, 2.98, 0.02], [-0.6, 3.16, 0.46], 0.17, 0.13, 0.12)
			.rod("head", [-0.62, 2.28, -0.34], [-0.62, 2.28, 0.34], 0.15, 0.14, 0.15)
			.rod("head", [-0.5, 2.35, 0.36], [-0.4, 2.95, 0.52], 0.13, 0.13, 0.12)
			.rod("head", [-0.5, 2.35, -0.36], [-0.44, 2.95, -0.52], 0.13, 0.14, 0.12)
			.egg(
				"head",
				[EYE[0] - 0.1, EYE[1], 0],
				[0.4, 0.315, 0.4],
				[0, 0, 0],
				0.07,
				true,
			)
			.slab(
				"trunk",
				[0, ARCH * 0.5 - 0.3, 0],
				[1.4, ARCH * 0.5 + 0.3, HALF - 0.02],
				[0, 0, 0],
				0.02,
				0.06,
				true,
			)
			.egg(
				"trunk",
				[0, ARCH, 0],
				[3.0, HALF * 0.86, HALF - 0.02],
				[0, 0, 0],
				0.06,
				true,
			);
		const ridges = (x: number, y: number, z: number) => {
			const w =
				0.9 * Math.sin(y * 2.3 + x * 2) + 0.5 * Math.sin(y * 5.1 + z * 3);
			return (
				0.055 * Math.abs(Math.sin(x * 9 + w)) * 1.1 +
				0.055 * Math.abs(Math.sin(z * 9.5 + w * 1.3 + x * 4)) -
				0.06 +
				0.02 * Math.sin(y * 4.2 + z * 5) * Math.sin(x * 6)
			);
		};
		s.skin(
			0.092,
			(_p, n) => {
				const f = V(0, 1, 0);
				f.addScaledVector(n, -f.dot(n));
				return f.lengthSq() < 0.02 ? V(1, 0, 0) : f.normalize();
			},
			ridges,
			0.18,
			0.2,
		);
		s.paint((p, _n, c) => {
			const rg = ridges(p.x, p.y, p.z);
			c.lerp(hex(0x6a5a48), 0.55 * smooth(-0.005, -0.05, rg))
				.lerp(hex(0x0e0b08), 0.75 * smooth(0.004, 0.04, rg))
				.lerp(
					hex(0x3c4424),
					0.35 *
						smooth(
							0.55,
							0.75,
							0.5 +
								0.5 * Math.sin(p.x * 3 + p.y * 2.3) * Math.sin(p.z * 2.7 + p.y),
						),
				);
			c.lerp(hex(DARK), 0.5 * smooth(0.9, 0.0, p.y));
			const d = Math.hypot(p.y - EYE[1], p.z);
			if (p.x < -0.3) {
				c.lerp(hex(0x0c0907), smooth(0.44, 0.26, d) * 0.9);
			}
		});
		moss(
			s,
			(p, n) =>
				p.y < 3.5 && n.y > 0.45 && p.y > 0.2 && Math.abs(p.z) > 0.7
					? 0.3
					: n.y < -0.45 && p.y > 1.5 && Math.abs(p.z) > 0.9
						? 0.4
						: 0,
			0.2,
			rnd,
			0x4b5526,
		);
		// ---- the eye in the knot of it: lids of wood, and behind them something
		// that was let in once
		{
			const E = V(...EYE).add(V(0.1, 0, 0));
			s.of(M.pitch, 0x0a0806).lathe(
				"head",
				[E.x, E.y, 0],
				[
					[0.0, -0.26],
					[0.13, -0.2],
					[0.17, 0.0],
					[0.13, 0.2],
					[0.0, 0.26],
				],
				14,
			);
			const ring = (r: number, x: number, n = 18, sq = 1) =>
				Array.from({ length: n }, (_, i) => {
					const a = (i / n) * Math.PI * 2;
					return V(E.x - x, E.y + Math.sin(a) * r, Math.cos(a) * r * sq);
				});
			const disc = (
				r0: number,
				r1: number,
				x0: number,
				x1: number,
				h: number,
				seed: number,
				sq = 1,
			) => {
				s.as(K.body, seed).of(M.lamp, h);
				const A = ring(r0, x0, 18, sq);
				const B = ring(r1, x1, 18, sq);
				for (let i = 0; i < 18; i++) {
					s.face(
						"head",
						[A[i], A[(i + 1) % 18], B[(i + 1) % 18], B[i]],
						1.35,
						V(-1, 0, 0),
					);
				}
			};
			disc(0.2, 0.15, 0.195, 0.232, 0x7a2c06, 0.1);
			disc(0.15, 0.1, 0.232, 0.256, 0xd8700f, 0.12);
			disc(0.1, 0.001, 0.256, 0.262, 0xffb63c, 0.14);
			s.as(K.body).of(M.pitch, 0x040302);
			s.face(
				"head",
				[
					V(E.x - 0.27, E.y + 0.17, 0.004),
					V(E.x - 0.285, E.y + 0.06, 0.03),
					V(E.x - 0.285, E.y - 0.06, 0.03),
					V(E.x - 0.27, E.y - 0.17, 0.004),
					V(E.x - 0.27, E.y - 0.17, -0.004),
					V(E.x - 0.285, E.y - 0.06, -0.03),
					V(E.x - 0.285, E.y + 0.06, -0.03),
					V(E.x - 0.27, E.y + 0.17, -0.004),
				],
				1,
				V(-1, 0, 0),
			);
			for (const [b, q] of [
				["lidU", 1],
				["lidD", -1],
			] as const) {
				net(
					s,
					8,
					14,
					(u, v) => {
						const a = (v * 2 - 1) * 1.62;
						const e = mix(0.02, 1.52, u) * q;
						const r =
							0.325 +
							0.022 * Math.abs(Math.sin(v * 21)) +
							0.05 * near(u, 0.06, 0.12);
						return V(
							E.x - r * Math.cos(a) * Math.cos(e),
							E.y + r * Math.sin(e) * 0.98,
							r * Math.sin(a) * Math.cos(e * 0.92),
						);
					},
					{
						mat: M.wood,
						hue: (u) => hex(BARK).multiplyScalar(1.15 - 0.4 * u),
						hold: b,
						open: (u) => 0.95 - 0.3 * u,
						grain: "v",
					},
				);
			}
		}
		// ---- the gate. It was here first
		{
			const blk = (y: number, z: number, h: number, w: number, r: number) => {
				s.of(M.concrete, 0)
					.hued(hex(STONE).multiplyScalar(0.72 + 0.45 * rnd()))
					.block(
						"trunk",
						[-0.1 + (rnd() - 0.5) * 0.03, y, z],
						[0.92 + 0.06 * rnd(), h, w],
						[r, 0, 0],
						0.028,
					);
			};
			for (const k of [1, -1]) {
				for (let i = 0; i < 4; i++) {
					blk(
						0.18 + i * 0.335,
						(HALF + 0.045 + 0.02 * (i % 2)) * k,
						0.325,
						0.27 + 0.05 * (i % 2),
						0,
					);
				}
			}
			for (let i = 0; i < 9; i++) {
				const a = ((i + 0.5) / 9) * Math.PI;
				const r = HALF + 0.055;
				blk(
					ARCH - 0.04 + Math.sin(a) * r * 0.9,
					Math.cos(a) * r,
					0.27 + (i === 4 ? 0.1 : 0),
					0.245,
					Math.PI / 2 - a,
				);
			}
			s.of(M.concrete, 0x6c6558).block(
				"trunk",
				[-0.6, ARCH + HALF * 0.86 + 0.04, 0],
				[0.14, 0.34, 0.24],
				[0, 0, 0.1],
				0.03,
				[0.9, 1.3],
			);
			for (let i = 0; i < 7; i++) {
				const z = -0.54 + i * 0.18;
				const h0 = 0.04;
				s.of(M.iron, IRON);
				beam(s, "gate", V(-0.12, h0 + 0.24, z), V(-0.12, 2.0, z), 0.058);
				s.blade(
					"gate",
					V(-0.12, h0 + 0.28, z),
					V(0, -1, 0),
					V(-1, 0, 0),
					0.36,
					0.1,
					0.7,
				);
			}
			for (const y of [0.42, 0.78, 1.14, 1.5]) {
				beam(s, "gate", V(-0.14, y, -0.62), V(-0.14, y, 0.62), 0.05, 0.075);
			}
			s.of(M.steel, 0x5a6064);
			for (const y of [0.42, 0.78, 1.14, 1.5]) {
				for (let i = 0; i < 7; i += 2) {
					s.block(
						"gate",
						[-0.175, y, -0.54 + i * 0.18],
						[0.03, 0.05, 0.05],
						[0, 0, 0],
						0.01,
					);
				}
			}
		}
		// ---- hands, all twig
		s.both((k, n) => {
			TW.forEach((z, i) => {
				const a = J[s.bone(`t${i}${n}`)].at;
				const b = J[s.bone(`u${i}${n}`)].at;
				const A = V(...a);
				const B = V(...b);
				const o = V(WR[0] + 0.06, WR[1], WR[2] * k);
				s.of(M.wood, BARK);
				const e = B.clone().add(
					V(-0.4 + Math.abs(i - 1.5) * 0.05, -0.16, z * 0.55 * k),
				);
				s.tube(
					(t) =>
						t < 0.34
							? [[s.bone(`hand${n}`), 1]]
							: t < 0.62
								? [[s.bone(`t${i}${n}`), 1]]
								: [[s.bone(`u${i}${n}`), 1]],
					[
						o,
						A,
						A.clone()
							.lerp(B, 0.5)
							.add(V(0, 0.05, 0)),
						B,
						B.clone()
							.lerp(e, 0.55)
							.add(V(0, 0.035, 0)),
						e,
					],
					[0.105, 0.08, 0.062, 0.056, 0.036, 0.006],
					6,
				);
				const side = (
					p: THREE.Vector3,
					d: THREE.Vector3,
					l: number,
					b0: string,
				) => {
					s.blade(b0, p, d, V(0, 1, 0), l, 0.045, 0.5);
				};
				side(
					A.clone().lerp(B, 0.6),
					V(-0.6, 0.4, 0.7 * k * (i % 2 ? 1 : -1)),
					0.26,
					`t${i}${n}`,
				);
				side(
					B.clone().lerp(e, 0.4),
					V(-0.7, 0.35, -0.6 * k * (i % 2 ? 1 : -1)),
					0.2,
					`u${i}${n}`,
				);
			});
		});
		// ---- the crown: boughs that fork twice, bent by one wind for four hundred
		// years, and leaves in what is left of them
		const tips: { p: THREE.Vector3; d: THREE.Vector3; b: string }[] = [];
		const grow = (
			b: string,
			p: THREE.Vector3,
			d: THREE.Vector3,
			l: number,
			r: number,
			deep: number,
		) => {
			const pts = [p.clone()];
			const rs = [r];
			const q = p.clone();
			const h = d.clone().normalize();
			const n = 5;
			for (let i = 1; i <= n; i++) {
				h.add(
					V(
						0.075,
						0.03 + 0.07 * Math.sin(i * 2.1 + p.z * 9),
						(rnd() - 0.5) * 0.42,
					),
				).normalize();
				q.addScaledVector(h, l / n);
				pts.push(q.clone());
				rs.push(r * (1 - (i / n) * (deep ? 0.52 : 0.88)));
			}
			s.of(M.wood, BARK).tube(b, pts, rs, deep > 1 ? 7 : deep ? 5 : 4);
			if (!deep) {
				tips.push({ p: q.clone(), d: h.clone(), b });
				return;
			}
			tips.push({ p: pts[3].clone(), d: h.clone(), b });
			const f = deep > 1 ? 3 : 3;
			for (let i = 0; i < f; i++) {
				const a = (i / f) * 6.283 + rnd() * 1.5;
				const s1 = V(Math.cos(a), 0.25, Math.sin(a));
				grow(
					b,
					pts[i === 0 ? 3 : n],
					h.clone().multiplyScalar(0.75).addScaledVector(s1, 0.72),
					l * (0.6 + 0.15 * rnd()),
					rs[n] * 0.92,
					deep - 1,
				);
			}
		};
		grow("crownF", V(-0.06, 3.42, 0.22), V(-0.85, 0.75, 0.55), 1.1, 0.17, 2);
		grow("crownF", V(0.1, 3.5, -0.26), V(-0.45, 0.95, -0.75), 1.0, 0.15, 2);
		grow("crownB", V(0.38, 3.52, 0.12), V(0.55, 1.0, 0.35), 1.1, 0.18, 2);
		grow("crownB", V(0.46, 3.36, -0.16), V(0.95, 0.6, -0.45), 1.05, 0.15, 2);
		grow("armR", V(0.1, 3.1, 1.3), V(0.25, 0.9, 0.6), 0.7, 0.1, 1);
		grow("armL", V(0.1, 3.1, -1.3), V(0.25, 0.9, -0.6), 0.75, 0.1, 1);
		for (const q of tips) {
			const n = 12;
			for (let i = 0; i < n; i++) {
				const a = rnd() * 6.283;
				const r = 0.36 * Math.sqrt(rnd());
				const p = q.p
					.clone()
					.add(
						V(
							Math.cos(a) * r * 1.25 + 0.06,
							(rnd() - 0.35) * 0.16 - r * 0.22,
							Math.sin(a) * r,
						),
					);
				const d = V(
					Math.cos(a) * 0.8 + 0.5,
					-0.3 + 0.5 * (rnd() - 0.5),
					Math.sin(a) * 0.8,
				);
				s.of(M.leaf, 0)
					.hued(
						hex(LEAF)
							.lerp(hex(RUST), rnd() < 0.16 ? 0.7 : 0.12 * rnd())
							.multiplyScalar(0.55 + 0.9 * rnd()),
					)
					.as(K.hair, rnd())
					.blade(
						q.b,
						p,
						d,
						V(0, 1, 0),
						0.2 + 0.17 * rnd(),
						0.115 + 0.05 * rnd(),
						0.22,
					);
			}
		}
		s.as(K.body);
		// ---- keys. One for everybody who asked it to keep something
		const hung = tips.filter((q) => q.p.y > 3.6 && q.b.startsWith("crown"));
		let c = 0;
		for (const [i, l] of [
			[2, 0.62],
			[6, 0.44],
			[9, 0.7],
			[13, 0.4],
			[17, 0.55],
			[22, 0.66],
			[27, 0.42],
			[31, 0.52],
			[35, 0.6],
		] as const) {
			const q = hung[i % hung.length];
			const kb = q.b === "crownF" ? "keysF" : "keysB";
			const drop = 0.35 + 0.55 * rnd();
			const e = q.p.clone().add(V(0, -drop, 0));
			s.of(M.wood, 0x6b5d44);
			cord(
				s,
				[q.p, q.p.clone().lerp(e, 0.5), e],
				0.012,
				(t) => [
					[q.b, 1 - t + 0.0001],
					[kb, t + 0.0001],
				],
				3,
			);
			key(
				s,
				kb,
				e,
				l,
				0.5 + 0.7 * rnd() + (c % 3) * 0.5,
				c % 3 ? 0x8a6a2c : 0x54483a,
				rnd,
			);
			c++;
		}
		s.both((k, n) => {
			for (const [x, z, l, d] of [
				[-0.42, 0.2, 0.62, 0.42],
				[-0.66, 0.3, 0.42, 0.62],
				[-0.15, 0.1, 0.5, 0.75],
			] as const) {
				const p = V(EL[0] + x, EL[1] - 0.2 + x * 0.35, (EL[2] + z) * k);
				const e = p.clone().add(V(0, -d, 0));
				s.of(M.wood, 0x6b5d44);
				cord(s, [p, p.clone().lerp(e, 0.5), e], 0.012, `key${n}`, 3);
				key(
					s,
					`key${n}`,
					e,
					l,
					0.6 + rnd(),
					rnd() < 0.6 ? 0x8a6a2c : 0x54483a,
					rnd,
				);
			}
		});
		// a chain round it, from when they tried to move the gate; what grows on
		// it; what has fallen on the ground
		{
			const pts: THREE.Vector3[] = [];
			for (let i = 0; i <= 26; i++) {
				const a = -2.0 + (i / 26) * 4.0;
				pts.push(
					V(
						0.1 - Math.cos(a) * 0.78,
						2.12 - 0.1 * Math.sin(a * 2) - 0.1 * Math.cos(a),
						Math.sin(a) * 1.28,
					),
				);
			}
			s.of(M.iron, 0x40382f);
			for (let i = 0; i < 26; i++) {
				beam(
					s,
					"trunk",
					pts[i],
					pts[i].clone().lerp(pts[i + 1], 1.2),
					i % 2 ? 0.095 : 0.03,
					i % 2 ? 0.03 : 0.095,
				);
			}
		}
		for (let i = 0; i < 9; i++) {
			const a = rnd() * 6.283;
			s.of(M.rock, 0x57534a);
			stone(
				s,
				"root",
				[Math.cos(a) * 1.5, 0.02, Math.sin(a) * 2.0],
				[0.3 + 0.25 * rnd(), 0.18 + 0.14 * rnd(), 0.28 + 0.2 * rnd()],
				[rnd(), rnd() * 3, rnd()],
				rnd,
			);
		}
		return done(s, 25000);
	});
}
const T = V();
const P = V();
const D = V();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
/** Where a hand goes, how it is turned, how far it is shut. */
type Grip = [P3, P3, number];
const A: Record<string, [Grip, Grip]> = {
	rest: [
		[[-1.35, 1.3, 2.35], [0.0, 0.2, -0.5], 0.3],
		[[-1.1, 0.42, 1.75], [0, 0.2, -0.75], 0.55],
	],
	up: [
		[[-0.9, 5.2, 2.0], [0.5, 0, -1.25], -0.1],
		[[-0.4, 5.3, 1.9], [0.5, 0, -1.35], -0.1],
	],
	slam: [
		[[-2.35, 0.28, 1.45], [0, 0, 0.0], 0.1],
		[[-2.25, 0.28, 1.35], [0, 0, 0.0], 0.1],
	],
	hungry: [
		[[-2.3, 2.35, 2.35], [0.1, 0.45, -0.25], 0.1],
		[[-1.9, 0.75, 2.75], [0, 0.35, -0.2], 0.25],
	],
	kind: [
		[[-1.9, 2.55, 2.0], [0.2, 0, 0.35], 0.05],
		[[-1.55, 0.35, 1.45], [2.9, 0.2, 0.05], 0.1],
	],
	sleep: [
		[[-1.35, 0.72, 0.55], [0, 1.0, -0.6], 0.6],
		[[-1.2, 0.34, 0.7], [0, 0.9, -0.5], 0.6],
	],
	huge: [
		[[-1.2, 3.55, 3.1], [0.3, 0, -0.55], 0.0],
		[[-1.3, 2.6, 3.2], [0.2, 0, -0.35], 0.1],
	],
};
export class Tree extends Giant {
	private at0 = { R: V(), L: V() };
	private rot = { R: V(), L: V() };
	private beat0 = false;
	private teeth = false;
	constructor() {
		super(J, model(), TREE, [0.34, 0.5, 0.82, 1.62, 3.7, 4.5], 4.6, {
			width: 4.4,
			height: 4.8,
			depth: 4,
		});
		this.ready();
	}
	protected way(how: string, s: State): Lane | null {
		return how === "through" || s.size < 0 ? null : { z: 2.35, done: 0.4 };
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
		const huge = c(w.huge * 2) * (1 - loud) * (1 - hungry);
		const iron = c(w.iron);
		const tiny = c(w.tiny);
		const deep = c(w.asleep) * (1 - loud);
		const cry =
			this.act_ === "notice" || this.act_ === "become" || this.act_ === "strain"
				? smooth(0, 0.4, this.at) * (1 - smooth(1.0, 1.9, this.at))
				: 0;
		const wake = 1 - deep;
		const over = this.passing === 1 ? 1 : 0;
		{
			const f = (r: number) => (dt ? 1 - Math.exp(-dt * r) : 1);
			const b = this.passing === 2 && this.passed < 1.6 ? 1 : 0;
			this.over += (over - this.over) * f(over ? 3 : 9);
			this.after1 += (b - this.after1) * f(b ? 11 : 2);
			if (this.passing !== 2) {
				this.fell = false;
			} else if (!this.fell && this.passed > 0.28) {
				this.fell = true;
				this.play(0.9);
				this.stamp(0.9, -1.35, 2.2);
			}
		}
		const breath = Math.sin(t * 0.7);
		this.skin.uLamp.value =
			0.12 + 0.88 * smooth(0.1, 0.5, wake) * (1 - 0.6 * wet * 0.5);
		p.r("root", 0, 0.78 - 0.14 * huge, 0);
		// raised, then down on both fists: a gate that is rung with
		const cyc = (t * 0.42) % 1;
		const slam =
			loud *
			(1 - this.over) *
			smooth(0.42, 0.5, cyc) *
			(1 - smooth(0.8, 1, cyc));
		const lift = loud * (1 - slam);
		this.turn(
			"trunk",
			0.012 * Math.sin(t * 0.5),
			0,
			0.02 * breath +
				0.24 * deep +
				0.14 * wet -
				0.14 * lift +
				0.26 * slam +
				0.3 * hungry +
				0.05 * iron -
				0.06 * burn -
				0.1 * huge +
				0.05 * kind +
				0.18 * this.crouch -
				0.05 * cry,
		);
		this.turn(
			"head",
			0.03 * Math.sin(t * 0.33) + 0.05 * kind,
			this.look.x * 0.28 * wake,
			0.32 * deep +
				0.1 * wet -
				0.12 * lift +
				0.1 * slam +
				0.1 * hungry -
				0.08 * burn +
				0.14 * huge -
				0.05 * cry,
		);
		if (tiny) {
			p.b("head").scale.setScalar(1 + 0.12 * tiny);
		}
		const blink = Math.sin(t * 0.37) > 0.985 ? 1 : 0;
		const shut = c(deep + blink * wake);
		const wide = c(
			loud + 0.7 * burn + 0.8 * huge + 0.6 * cry + 0.7 * hungry + 0.6 * ice,
		);
		this.turn(
			"lidU",
			0,
			0,
			-mix(0.62 + 0.42 * wide - 0.26 * kind + 0.02 * breath, 0.0, shut),
		);
		this.turn("lidD", 0, 0, mix(0.72 + 0.35 * wide - 0.34 * kind, 0.0, shut));
		// the gate is its mouth. Down when it sleeps, up out of the way for a
		// friend, and it can bite with it
		const bite = hungry * (0.5 + 0.5 * Math.cos(t * 2.6)) ** 3;
		const open = c(
			0.5 * wake +
				0.42 * kind +
				0.35 * lift +
				0.45 * huge +
				0.4 * hungry * (1 - bite * 2.2) -
				0.5 * slam -
				0.35 * iron +
				0.25 * burn +
				0.25 * cry +
				0.3 * over,
		);
		this.turn("gate", 0, 0, 0);
		this.gate +=
			(open - this.gate) *
			(dt ? 1 - Math.exp(-dt * (open < this.gate ? 16 : 4)) : 1);
		p.m("gate", 0, this.gate * 1.02 - 0.0, 0);
		for (const [n, k] of [
			["crownF", 1],
			["crownB", -1],
		] as const) {
			this.turn(
				n,
				0.03 * Math.sin(t * 0.8 + k) + 0.06 * loud * Math.sin(t * 5 + k),
				0,
				0.03 * Math.sin(t * 0.65 + k) +
					(n === "crownF" ? 0.55 : 0.3) * deep +
					0.12 * wet -
					0.1 * lift +
					0.22 * slam,
			);
		}
		for (const [i, n] of ["keysF", "keysB"].entries()) {
			this.turn(
				n,
				0.05 * Math.sin(t * 1.3 + i * 2),
				0,
				0.06 * Math.sin(t * 1.1 + i) - 0.18 * deep - 0.15 * wet - 0.2 * slam,
			);
		}
		const S: [string, number][] = [
			["up", lift],
			["slam", slam],
			["hungry", hungry],
			["huge", Math.max(huge, over * 0.0) * (1 - kind)],
			["up", 0.55 * burn * (1 - loud) * (1 - hungry)],
			["up", 0.4 * ice * (1 - loud)],
			["kind", kind * (1 - loud) * (1 - hungry)],
			["sleep", deep],
		];
		let sum = 0;
		for (const x of S) {
			sum += x[1];
		}
		S.push(["rest", Math.max(0, 1 - sum)]);
		sum = Math.max(1, sum);
		const e =
			dt === 0 ? 1 : 1 - Math.exp(-dt * (slam > 0.3 ? 15 : 4.5) * slow ** 0.5);
		for (const [n, m] of [
			["R", 0],
			["L", 1],
		] as const) {
			T.set(0, 0, 0);
			P.set(0, 0, 0);
			let shut = 0;
			for (const [q, v] of S) {
				if (v <= 0) {
					continue;
				}
				const g = A[q][m];
				T.addScaledVector(D.set(...g[0]), v / sum);
				P.addScaledVector(D.set(...g[1]), v / sum);
				shut += (g[2] * v) / sum;
			}
			T.y += 0.05 * Math.sin(t * 0.7 + m * 2) * wake * (1 - slam);
			T.x -= hungry * 0.25 * Math.sin(t * 1.3 + m * 3);
			this.at0[n].lerp(T, e);
			this.rot[n].lerp(P, e);
			const k = m ? -1 : 1;
			for (let i = 0; i < 4; i++) {
				this.turn(
					`t${i}${n}`,
					0,
					(i - 1.5) * -0.1 * k * (1 - shut),
					shut * 0.7 + 0.04 * Math.sin(t * 1.1 + i),
				);
				this.turn(
					`u${i}${n}`,
					0,
					0,
					0.12 + shut * 1.1 + 0.05 * Math.sin(t * 1.3 + i * 1.4),
				);
			}
		}
		if (this.wear) {
			this.wear.breath +=
				(0.9 * lift +
					0.45 * hungry * (1 - bite) +
					0.3 * cry -
					this.wear.breath) *
				(1 - Math.exp(-dt * 5));
			this.wear.aim(-1.5, 0.25, 0, 0.8);
			if (slam > 0.85 && !this.beat0) {
				this.beat0 = true;
				this.play(1);
				this.stamp(0.9, -1.6, 1.2);
			}
			if (slam < 0.1) {
				this.beat0 = false;
			}
			if (bite > 0.9 && !this.teeth) {
				this.teeth = true;
				this.stamp(0.35, -0.6, 0.6);
			}
			if (bite < 0.2) {
				this.teeth = false;
			}
		}
	}
	private gate = 0.5;
	private over = 0;
	private after1 = 0;
	private fell = false;
	protected after() {
		const p = this.p;
		const root = p.b("root");
		root.updateMatrix();
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			const a = this.at0[n];
			T.set(a.x, a.y, a.z * k).applyMatrix4(root.matrix);
			if (k > 0 && this.over > 0.01) {
				T.lerp(
					P.set(-0.75, 3.05 + 0.1 * Math.sin(this.t * 1.1), 2.75),
					this.over,
				);
			}
			if (k > 0 && this.after1 > 0.01) {
				T.lerp(P.set(-1.35, 0.25, 2.2), this.after1);
			}
			p.reach(
				`arm${n}`,
				`fore${n}`,
				`hand${n}`,
				T,
				P.set(0.5, a.y > 2.6 ? 0.2 : 0.75, 0.9 * k).applyQuaternion(
					root.quaternion,
				),
				1.06,
			);
			const h = p.b(`hand${n}`);
			const r = this.rot[n];
			Q.identity();
			for (
				let o: THREE.Object3D | null = h.parent;
				o && o !== root;
				o = o.parent
			) {
				Q.premultiply(o.quaternion);
			}
			h.quaternion
				.copy(Q.invert())
				.multiply(Q.setFromEuler(E.set(r.x * k, r.y * k, r.z, "YZX")));
			/* keys hang down whatever the arm does */
			const b = p.b(`key${n}`);
			Q.identity();
			for (
				let o: THREE.Object3D | null = b.parent;
				o && o !== root;
				o = o.parent
			) {
				Q.premultiply(o.quaternion);
			}
			const own = b.quaternion.clone();
			b.quaternion.copy(Q.invert()).multiply(own);
			b.quaternion.multiply(
				Q.setFromEuler(
					E.set(
						0.05 * Math.sin(this.t * 1.2 + k),
						0,
						0.06 * Math.sin(this.t * 0.9 + k),
					),
				),
			);
		}
	}
}
void slack;
