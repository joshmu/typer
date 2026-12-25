// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The samurai. He was told to guard a castle, and when there was nothing left
 * of it but himself he put it on. The roofs are his armour, the walls are his
 * ribs, and there are people living in him: they light the lamps at dusk, hang
 * out the washing, and do not know that he is only asleep.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { Giant, type Lane } from "./giant";
import { aim, cloth, eave, hex, horn, mix, stone, V } from "./lay";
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

const UP = 0.52;
const SH: P3 = [0.02, 2.46, 0.74];
const GUARD: P3 = [-1.05, 2.02 + UP * 0.8, 0];
const POLE = V(0.46, 2.05, -0.2);
const HD = 0.12;
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "hips", at: [0, 1.42 + UP, 0], up: "root" },
	{ name: "chest", at: [0, 1.62 + UP, 0], up: "hips" },
	{ name: "head", at: [-0.05, 2.7 + UP + HD, 0], up: "chest" },
	{ name: "sword", at: GUARD, up: "root" },
	{ name: "pole", at: [POLE.x, POLE.y + UP, POLE.z], up: "chest" },
	{ name: "flag0", at: [0.7, 4.55 + UP, -0.2], up: "pole" },
	{ name: "flag1", at: [0.72, 3.95 + UP, -0.2], up: "flag0" },
	{ name: "flag2", at: [0.74, 3.35 + UP, -0.2], up: "flag1" },
	{ name: "skirtF", at: [-0.34, 1.52 + UP, 0], up: "hips" },
	{ name: "skirtB", at: [0.34, 1.52 + UP, 0], up: "hips" },
	{ name: "skirtR", at: [0, 1.52 + UP, 0.42], up: "hips" },
	{ name: "skirtL", at: [0, 1.52 + UP, -0.42], up: "hips" },
	...(["R", "L"] as const).flatMap((n): Joint[] => {
		const k = n === "R" ? 1 : -1;
		return [
			{ name: `arm${n}`, at: [SH[0], SH[1] + UP, SH[2] * k], up: "chest" },
			{ name: `sode${n}`, at: [SH[0], 2.66 + UP, 0.52 * k], up: "chest" },
			{ name: `fore${n}`, at: [0.14, 1.9 + UP, 1.02 * k], up: `arm${n}` },
			{ name: `hand${n}`, at: [-0.48, 1.84 + UP, 0.76 * k], up: `fore${n}` },
			{ name: `thigh${n}`, at: [0.0, 1.36 + UP, 0.27 * k], up: "hips" },
			{ name: `shin${n}`, at: [-0.12, 0.98, 0.42 * k], up: `thigh${n}` },
			{ name: `foot${n}`, at: [0.02, 0.2, 0.44 * k], up: `shin${n}` },
		];
	}),
];
export const SAMURAI: Nature = {
	noun: "samurai",
	state: { size: 1, heat: 0, noise: -1, heart: 0, body: 1, water: 0 },
	kg: 6400,
	plates: 340,
	folds: 900,
	chains: [
		{
			name: "flag",
			joints: ["flag0", "flag1", "flag2"],
			stiff: 34,
			damp: 0.32,
		},
		{ name: "pole", joints: ["pole"], stiff: 190, damp: 0.22 },
		{ name: "shoulder roof right", joints: ["sodeR"], stiff: 120, damp: 0.45 },
		{ name: "shoulder roof left", joints: ["sodeL"], stiff: 120, damp: 0.45 },
		...["F", "B", "R", "L"].map((n) => ({
			name: `skirt ${n}`,
			joints: [`skirt${n}`],
			stiff: 90,
			damp: 0.4,
		})),
		{ name: "head", joints: ["head"], stiff: 80, damp: 0.7 },
	],
	soles: [
		{ bone: "footR", at: [-0.08, 0, 0.44], half: [0.34, 0.2] },
		{ bone: "footL", at: [-0.08, 0, -0.44], half: [0.34, 0.2] },
	],
	mouth: { bone: "head", at: [-0.4, 2.78 + UP + HD, 0], dir: [-1, 0, 0] },
};
const TIMBER = 0x2c221b;
const POST = 0x3a2c21;
const PLASTER = 0x5d5f5c;
const GLOW = 0xffad52;
const BLADE = 0x9aa3a8;
const IRON = 0x2b3035;
const CORD = 0x33425a;
function model(): THREE.BufferGeometry {
	return shaped("samurai", () => {
		const s = new Sculpt(J);
		const rnd = rng(97);
		/**
		 * Four walls of a storey: posts, beams, plaster, and paper windows with a
		 * lattice in front and, sometimes, a light on.
		 */
		const storey = (
			bone: string,
			hx: number,
			hz: number,
			y0: number,
			y1: number,
			front: number,
			side: number,
			lit: number,
		) => {
			const h = y1 - y0;
			const m = (y0 + y1) / 2;
			s.of(M.pitch, 0x060606).block(
				bone,
				[0, m, 0],
				[hx * 1.86, h * 0.98, hz * 1.86],
				[0, 0, 0],
				0.004,
			);
			for (const [ox, oz, w, off, n] of [
				[-1, 0, hz, hx, front],
				[1, 0, hz, hx, front],
				[0, 1, hx, hz, side],
				[0, -1, hx, hz, side],
			] as const) {
				const yaw = Math.atan2(-oz, ox) + Math.PI;
				const at = (u: number, y: number, o: number): P3 => [
					ox * (off + o) + (ox ? 0 : u),
					y,
					oz * (off + o) + (ox ? u : 0),
				];
				const bl = (
					u: number,
					y: number,
					o: number,
					wide: number,
					tall: number,
					deep: number,
					ch = 0.004,
				) =>
					s.block(
						bone,
						at(u, y, o),
						ox ? [deep, tall, wide] : [wide, tall, deep],
						[0, 0, 0],
						ch,
					);
				/* a slat in front of a window: nobody sees its back */
				const lat = (
					u: number,
					y: number,
					o: number,
					wide: number,
					tall: number,
				) => {
					const n = V(ox, 0, oz);
					const p = (a: number, b: number, d: number) =>
						V(...at(u + a * wide * 0.5, y + b * tall * 0.5, o - d));
					s.face(
						bone,
						[p(-1, -1, 0), p(1, -1, 0), p(1, 1, 0), p(-1, 1, 0)],
						1,
						n,
					);
					if (tall > wide) {
						for (const e of [1, -1]) {
							s.face(
								bone,
								[p(e, -1, 0), p(e, 1, 0), p(e, 1, 0.012), p(e, -1, 0.012)],
								1,
								V(ox ? 0 : e, 0, ox ? e : 0),
							);
						}
					} else {
						s.face(
							bone,
							[p(-1, -1, 0), p(1, -1, 0), p(1, -1, 0.012), p(-1, -1, 0.012)],
							1,
							V(0, -1, 0),
						);
					}
				};
				void yaw;
				const bw = (w * 2) / n;
				s.of(M.wood, POST);
				for (let i = 0; i <= n; i++) {
					bl(-w + i * bw, m, 0.006, 0.05, h, 0.055);
				}
				for (const y of [y0 + 0.022, y1 - 0.022]) {
					bl(0, y, 0.016, w * 2 + 0.07, 0.044, 0.06);
				}
				if (h > 0.34) {
					bl(0, y0 + h * 0.3, 0.012, w * 2, 0.026, 0.045);
				}
				for (let i = 0; i < n; i++) {
					const u = -w + (i + 0.5) * bw;
					const inner = bw - 0.055;
					const win = rnd() < 0.74;
					const lo = h > 0.34 ? y0 + h * 0.33 : y0 + 0.05;
					const hi = y1 - 0.05;
					if (win) {
						s.as(K.body, clamp(0.1 + rnd() * 0.95 - lit * 0.2, 0.05, 0.95))
							.of(M.lamp, GLOW)
							.hued(hex(GLOW).multiplyScalar(0.75 + 0.45 * rnd()));
						const p = at(u, (lo + hi) / 2, -0.012);
						s.block(
							bone,
							p,
							ox ? [0.004, hi - lo, inner] : [inner, hi - lo, 0.004],
							[0, 0, 0],
							0,
						);
						s.as(K.body).of(M.wood, TIMBER);
						const V0 = Math.max(3, Math.round(inner / 0.045));
						for (let q = 1; q < V0; q++) {
							lat(
								u - inner / 2 + (inner * q) / V0,
								(lo + hi) / 2,
								0.006,
								0.01,
								hi - lo,
							);
						}
						for (const f of [0.33, 0.66]) {
							lat(u, mix(lo, hi, f), 0.007, inner, 0.01);
						}
					} else {
						s.of(M.concrete, PLASTER);
						bl(u, (lo + hi) / 2, -0.006, inner, hi - lo, 0.012, 0);
					}
					if (h > 0.34) {
						s.of(M.wood, TIMBER);
						for (let q = 0; q < 4; q++) {
							bl(
								u - inner / 2 + (inner * (q + 0.5)) / 4,
								y0 + h * 0.17,
								-0.002,
								inner / 4 - 0.006,
								h * 0.24,
								0.016,
								0.003,
							);
						}
					}
				}
			}
		};
		/** A whole roof, four ways down. */
		const roof = (
			bone: string,
			y: number,
			ix: number,
			iz: number,
			ox: number,
			oz: number,
			drop: number,
			lift: number,
			ribs = 9,
		) => {
			for (const d of [
				[-1, 0, 0],
				[1, 0, 0],
			] as const) {
				eave(s, bone, [0, y, 0], d, [iz, ix], [oz, ox], drop, { lift, ribs });
			}
			for (const d of [
				[0, 0, 1],
				[0, 0, -1],
			] as const) {
				eave(s, bone, [0, y, 0], d, [ix, iz], [ox, oz], drop, {
					lift,
					ribs: Math.max(5, Math.round((ribs * ox) / oz)),
				});
			}
		};
		// ---- the trunk: two floors and the yoke of the roof over them
		s.shift(0, UP);
		storey("hips", 0.29, 0.34, 1.34, 1.56, 3, 2, 0);
		storey("chest", 0.3, 0.37, 1.56, 1.92, 4, 3, 0.1);
		roof("chest", 2.06, 0.36, 0.44, 0.54, 0.62, 0.15, 0.08, 11);
		storey("chest", 0.41, 0.58, 2.0, 2.5, 6, 3, 0.4);
		roof("chest", 2.68, 0.2, 0.26, 0.52, 0.74, 0.19, 0.07, 13);
		s.of(M.wood, POST);
		for (let i = 0; i < 11; i++) {
			const z = -0.56 + i * 0.112;
			s.block("chest", [-0.55, 2.0, z], [0.018, 0.11, 0.018], [0, 0, 0], 0.003);
		}
		s.block(
			"chest",
			[-0.55, 2.06, 0],
			[0.024, 0.018, 1.18],
			[0, 0, 0],
			0.004,
		).block("chest", [-0.55, 2.015, 0], [0.014, 0.012, 1.16], [0, 0, 0], 0.003);
		// ---- the skirt: two roofs to a side, hung from cords
		for (const [b, d, w, o] of [
			["skirtF", [-1, 0, 0], 0.42, 0.31],
			["skirtB", [1, 0, 0], 0.42, 0.31],
			["skirtR", [0, 0, 1], 0.33, 0.41],
			["skirtL", [0, 0, -1], 0.33, 0.41],
		] as const) {
			eave(s, b, [0, 1.555, 0], d, [w, o], [w + 0.13, o + 0.2], 0.26, {
				lift: 0.1,
				ribs: 9,
			});
			eave(
				s,
				b,
				[0, 1.335, 0],
				d,
				[w + 0.09, o + 0.13],
				[w + 0.24, o + 0.36],
				0.3,
				{ lift: 0.15, ribs: 11 },
			);
			s.of(M.cloth, CORD);
			for (const u of [-0.7, -0.25, 0.25, 0.7]) {
				const x = d[0] ? d[0] * (o + 0.21) : u * w;
				const z = d[0] ? u * w : d[2] * (o + 0.21);
				s.bar(
					b,
					[x, 1.31, z],
					[x + d[0] * 0.02, 1.16, z + d[2] * 0.02],
					0.012,
					0.012,
					5,
				);
			}
		}
		// ---- shoulders: three roofs down each side, and a ridge pole that ends in
		// a hook
		s.both((k, n) => {
			const b = `sode${n}`;
			eave(s, b, [0, 2.76, 0], [0, 0, k], [0.28, 0.44], [0.42, 0.98], 0.15, {
				lift: 0.16,
				ribs: 9,
			});
			eave(s, b, [0, 2.62, 0], [0, 0, k], [0.36, 0.86], [0.5, 1.24], 0.25, {
				lift: 0.2,
				ribs: 11,
			});
			eave(s, b, [0, 2.38, 0], [0, 0, k], [0.4, 1.1], [0.55, 1.42], 0.3, {
				lift: 0.24,
				ribs: 11,
			});
			s.of(M.tile, 0x23292e).bar(
				b,
				[-0.34, 2.775, 0.44 * k],
				[0.34, 2.775, 0.44 * k],
				0.055,
				0.055,
				8,
			);
			for (const e of [1, -1]) {
				s.of(M.tile, 0x3c444a);
				horn(
					s,
					b,
					[
						V(0.32 * e, 2.775, 0.44 * k),
						V(0.44 * e, 2.82, 0.46 * k),
						V(0.5 * e, 2.94, 0.48 * k),
						V(0.45 * e, 3.05, 0.5 * k),
					],
					0.06,
					0.01,
					{ rings: 5, n: 12, seg: 7 },
				);
			}
			// ---- arms: beams, bound with iron; hands like the jaws of a vice
			s.of(M.wood, POST);
			const A = V(SH[0], SH[1], SH[2] * k);
			const F = V(0.14, 1.9, 1.02 * k);
			const H = V(-0.48, 1.84, 0.76 * k);
			const bar = (
				bone: string,
				a: THREE.Vector3,
				z: THREE.Vector3,
				r: number,
				r1: number,
				seg = 8,
			) =>
				s.bar(
					bone,
					a.toArray() as never as P3,
					z.toArray() as never as P3,
					r,
					r1,
					seg,
				);
			bar(`arm${n}`, A, F, 0.135, 0.12);
			s.of(M.iron, IRON);
			for (const t of [0.35, 0.6, 0.85]) {
				const p = A.clone().lerp(F, t);
				const q = A.clone().lerp(F, t + 0.09);
				bar(`arm${n}`, p, q, 0.15, 0.146);
			}
			s.of(M.iron, 0x3a4147).bar(
				`fore${n}`,
				[0.14, 1.9, 0.9 * k],
				[0.14, 1.9, 1.15 * k],
				0.135,
				0.135,
				10,
			);
			s.of(M.wood, POST);
			bar(`fore${n}`, F, H, 0.125, 0.11);
			const d = H.clone().sub(F).normalize();
			s.of(M.iron, IRON);
			for (const t of [0.3, 0.52, 0.74, 0.92]) {
				const p = F.clone().lerp(H, t);
				bar(
					`fore${n}`,
					p,
					p.clone().addScaledVector(d, 0.055),
					0.16 - t * 0.02,
					0.152 - t * 0.02,
				);
			}
			const h = `hand${n}`;
			s.of(M.iron, 0x343b41);
			s.block(h, [H.x + 0.105, H.y, H.z], [0.1, 0.27, 0.22], [0, 0, 0], 0.03);
			for (let i = 0; i < 4; i++) {
				const y = H.y + 0.095 - i * 0.064;
				for (const [ax, az, yaw] of [
					[0.02, 0.115, 0.5],
					[-0.085, 0.08, -0.75],
					[-0.105, -0.025, -1.75],
				] as const) {
					s.block(
						h,
						[H.x + ax, y, H.z + az * k],
						[0.115, 0.056, 0.05],
						[0, yaw * k, 0],
						0.014,
					);
				}
			}
			s.block(
				h,
				[H.x - 0.01, H.y + 0.12, H.z - 0.11 * k],
				[0.15, 0.06, 0.055],
				[0, 0.35 * k, -0.2],
				0.014,
			);
		});
		// ---- the head. Under the eaves it is dark, and in the dark somebody is
		// awake or nobody is
		s.shift(0, UP + HD);
		s.of(M.iron, 0x23282d).bar(
			"head",
			[0.02, 2.5, 0],
			[0, 2.74, 0],
			0.15,
			0.14,
			10,
		);
		s.of(M.pitch, 0x040404).block(
			"head",
			[0.0, 2.86, 0],
			[0.46, 0.4, 0.44],
			[0, 0, 0],
			0.05,
		);
		s.of(M.iron, IRON)
			.block(
				"head",
				[-0.215, 2.715, 0],
				[0.1, 0.16, 0.36],
				[0, 0, 0.22],
				0.03,
				[0.8, 1],
			)
			.block("head", [-0.27, 2.665, 0], [0.12, 0.07, 0.24], [0, 0, 0.3], 0.02);
		for (let i = 0; i < 7; i++) {
			s.of(M.iron, 0x454d54).block(
				"head",
				[-0.272, 2.755, -0.12 + i * 0.04],
				[0.02, 0.105, 0.016],
				[0, 0, 0.18],
				0.004,
			);
		}
		s.of(M.iron, IRON)
			.block("head", [-0.262, 2.925, 0], [0.05, 0.03, 0.42], [0, 0, 0], 0.008)
			.block(
				"head",
				[-0.27, 2.845, 0],
				[0.045, 0.12, 0.03],
				[0, 0, 0.05],
				0.008,
			);
		s.both((k) => {
			s.of(M.iron, 0x3a4147).block(
				"head",
				[-0.235, 2.8, 0.155 * k],
				[0.05, 0.13, 0.12],
				[0.28 * k, 0.5 * k, 0],
				0.012,
			);
			s.as(K.body, 0.58)
				.of(M.lamp, 0xffd08a)
				.face(
					"head",
					[
						V(-0.252, 2.905, 0.03 * k),
						V(-0.246, 2.912, 0.15 * k),
						V(-0.25, 2.872, 0.158 * k),
						V(-0.258, 2.852, 0.05 * k),
					],
					2.2,
					V(-1, 0, 0),
				);
			s.as(K.body).of(M.iron, 0x20252a);
			for (const z of [0.075, 0.115]) {
				s.block(
					"head",
					[-0.262, 2.885, z * k],
					[0.01, 0.06, 0.01],
					[0, 0, 0],
					0,
				);
			}
		});
		roof("head", 3.13, 0.2, 0.22, 0.52, 0.56, 0.18, 0.15, 11);
		storey("head", 0.21, 0.24, 3.05, 3.23, 3, 3, 0);
		{
			const y = 3.44;
			for (const d of [-1, 1]) {
				eave(
					s,
					"head",
					[0, y, 0],
					[d, 0, 0],
					[0.24, 0.015],
					[0.4, 0.38],
					0.23,
					{ lift: 0.14, ribs: 9 },
				);
			}
			for (const d of [-1, 1]) {
				eave(
					s,
					"head",
					[0, y, 0],
					[0, 0, d],
					[0.015, 0.24],
					[0.38, 0.4],
					0.23,
					{ lift: 0.14, ribs: 9 },
				);
			}
			s.of(M.tile, 0x23292e)
				.bar("head", [0, y + 0.02, -0.27], [0, y + 0.02, 0.27], 0.05, 0.05, 8)
				.block("head", [0, y + 0.065, 0], [0.05, 0.05, 0.48], [0, 0, 0], 0.01);
			s.both((k) => {
				s.of(M.steel, 0x8b7a4c);
				horn(
					s,
					"head",
					[
						V(-0.02, y, 0.25 * k),
						V(-0.1, y + 0.12, 0.42 * k),
						V(-0.16, y + 0.4, 0.56 * k),
						V(-0.1, y + 0.74, 0.55 * k),
						V(0.02, y + 1.0, 0.4 * k),
					],
					0.075,
					0.008,
					{ rings: 1, n: 22, seg: 6, deep: 0 },
				);
			});
		}
		s.of(M.steel, 0x8b7a4c);
		s.blade(
			"head",
			V(-0.34, 3.1, 0),
			V(-0.42, 1, 0),
			V(-1, 0, 0),
			0.86,
			0.13,
			0.25,
		).blade(
			"head",
			V(-0.34, 3.1, 0),
			V(-0.42, 1, 0),
			V(1, 0, 0),
			0.86,
			0.13,
			0.25,
		);
		s.of(M.steel, 0x6a5c38).bar(
			"head",
			[-0.36, 3.12, 0],
			[-0.42, 3.17, 0],
			0.1,
			0.08,
			10,
		);
		s.shift(0, UP);
		// little bells at the corners of the lowest eaves, a lamp under the chin of
		// the house
		for (const [b, x, y, z] of [
			["chest", -0.53, 1.95, 0.61],
			["chest", -0.53, 1.95, -0.61],
			["chest", 0.53, 1.95, 0.61],
			["head", -0.51, 3.18, 0.55],
			["head", -0.51, 3.18, -0.55],
		] as const) {
			s.of(M.iron, 0x20252a).bar(
				b,
				[x, y, z],
				[x, y - 0.06, z],
				0.004,
				0.004,
				4,
			);
			s.of(M.brass, 0x7a6433).bar(
				b,
				[x, y - 0.12, z],
				[x, y - 0.055, z],
				0.03,
				0.016,
				8,
			);
		}
		s.of(M.wood, TIMBER)
			.bar("chest", [-0.62, 1.86, 0.3], [-0.62, 1.78, 0.3], 0.004, 0.004, 4)
			.bar("chest", [-0.62, 1.79, 0.3], [-0.62, 1.77, 0.3], 0.04, 0.05, 8);
		s.as(K.body, 0.02)
			.of(M.lamp, 0xff8a3a)
			.bar("chest", [-0.62, 1.64, 0.3], [-0.62, 1.77, 0.3], 0.046, 0.05, 8);
		s.as(K.body);
		// ---- legs: a wall of fitted stone from the ground to the knee, and over
		// it whatever a man wears
		s.shift(0, 0);
		s.both((k, n) => {
			s.of(M.cloth, 0x131923)
				.rod(
					`thigh${n}`,
					[0.0, 1.92, 0.25 * k],
					[-0.1, 1.06, 0.42 * k],
					0.27,
					0.31,
					0.06,
				)
				.rod(
					`shin${n}`,
					[-0.12, 1.02, 0.42 * k],
					[-0.08, 0.84, 0.43 * k],
					0.29,
					0.21,
					0.05,
				);
			for (let i = 0; i < 7; i++) {
				const a = -1.4 + i * 0.47;
				s.rod(
					`thigh${n}`,
					[Math.cos(a) * -0.2, 1.8, (0.27 + Math.sin(a) * 0.2) * k],
					[-0.1 - Math.cos(a) * 0.3, 0.98, (0.42 + Math.sin(a) * 0.3) * k],
					0.02,
					0.055,
					0.05,
				);
			}
		});
		s.skin(0.044, () => V(0.05, -1, 0).normalize(), 0.008, 0.05);
		s.both((k, n) => {
			eave(
				s,
				`shin${n}`,
				[-0.12, 1.12, 0.42 * k],
				[-1, 0, 0],
				[0.18, 0.16],
				[0.27, 0.42],
				0.2,
				{ lift: 0.12, ribs: 7 },
			);
			for (let r = 0; r < 7; r++) {
				const y = 0.13 + r * 0.105;
				const w = mix(0.255, 0.175, r / 6);
				const c = mix(0.0, -0.06, r / 6);
				const N = 9;
				for (let i = 0; i < N; i++) {
					const a = ((i + (r % 2) * 0.5) / N) * Math.PI * 2;
					const x = c + Math.cos(a) * w * 1.08;
					const z = 0.44 * k + Math.sin(a) * w;
					s.of(M.rock, 0).hued(
						hex(0x64676a).multiplyScalar(0.55 + 0.55 * rnd()),
					);
					s.part("stone", `shin${n}`, 2500, () =>
						stone(
							s,
							`shin${n}`,
							[x, y, z],
							[0.13, 0.122 + 0.02 * rnd(), 0.76 * w],
							[0, -a, 0.12],
							rnd,
							0.16,
						),
					);
				}
			}
			s.of(M.rock, 0x4d5052).bar(
				`shin${n}`,
				[0.0, 0.08, 0.44 * k],
				[-0.06, 0.86, 0.44 * k],
				0.21,
				0.14,
				9,
			);
			s.of(M.rock, 0x565a5c);
			s.block(
				`foot${n}`,
				[0.02, 0.07, 0.44 * k],
				[0.64, 0.14, 0.52],
				[0, 0, 0],
				0.03,
			).block(
				`foot${n}`,
				[-0.1, 0.165, 0.44 * k],
				[0.44, 0.09, 0.4],
				[0, 0, 0.12],
				0.03,
			);
			for (let t = 0; t < 3; t++) {
				s.block(
					`foot${n}`,
					[-0.4, 0.055, (0.44 + (t - 1) * 0.155) * k],
					[0.2, 0.11, 0.14],
					[0, 0, 0.1],
					0.03,
					[0.8, 0.9],
				);
			}
			s.of(M.iron, IRON).bar(
				`foot${n}`,
				[0.02, 0.135, 0.44 * k],
				[0.02, 0.165, 0.44 * k],
				0.28,
				0.28,
				10,
			);
		});
		// a ladder, for whoever lives here
		s.of(M.wood, 0x4a3826);
		for (const z of [0.62, 0.74]) {
			s.bar("thighR", [-0.2, 1.8, z - 0.12], [-0.34, 1.06, z], 0.012, 0.012, 5);
		}
		for (let i = 0; i < 8; i++) {
			const q = i / 8;
			s.bar(
				"thighR",
				[-0.21 - q * 0.13, 1.74 - q * 0.7, 0.51 + q * 0.11],
				[-0.21 - q * 0.13, 1.74 - q * 0.7, 0.63 + q * 0.11],
				0.009,
				0.009,
				4,
			);
		}
		// ---- the sword: as long as he is, and most of what is wrong with it is
		// notches
		const G = V(...GUARD);
		const N = 26;
		const LONG = 3.05;
		const bow = (t: number) => 0.2 * t * t;
		const sec = (t: number) => {
			const w =
				mix(0.155, 0.105, t) * (t > 0.94 ? Math.max(0.02, (1 - t) / 0.06) : 1);
			const th = mix(0.034, 0.022, t);
			const c = G.clone().add(V(bow(t), -LONG * t, 0));
			const nick =
				Math.max(0, Math.sin(t * 57) * Math.sin(t * 23 + 2) - 0.62) * 0.09;
			return [
				c.clone().add(V(-w + nick, 0, 0)),
				c.clone().add(V(-w * 0.25, 0, th)),
				c.clone().add(V(w * 0.72, 0, th)),
				c.clone().add(V(w * 0.95, 0, 0)),
				c.clone().add(V(w * 0.72, 0, -th)),
				c.clone().add(V(-w * 0.25, 0, -th)),
			];
		};
		for (let i = 0; i < N; i++) {
			const a = sec(i / N);
			const b = sec((i + 1) / N);
			const m = G.clone().add(
				V(bow((i + 0.5) / N), -LONG * ((i + 0.5) / N), 0),
			);
			for (let q = 0; q < 6; q++) {
				const j = (q + 1) % 6;
				s.of(
					M.steel,
					q === 0 || q === 5 ? 0xc3cdd2 : q === 2 || q === 3 ? 0x4c555b : BLADE,
				);
				const o = V().addVectors(a[q], b[j]).multiplyScalar(0.5).sub(m);
				s.face("sword", [a[q], a[j], b[j], b[q]], 1, o);
			}
		}
		s.of(M.iron, 0x30363b)
			.block(
				"sword",
				[G.x + 0.01, G.y, 0],
				[0.44, 0.045, 0.36],
				[0, 0, 0],
				0.012,
			)
			.block("sword", [G.x, G.y - 0.05, 0], [0.27, 0.06, 0.09], [0, 0, 0], 0.01)
			.block("sword", [G.x, G.y + 0.04, 0], [0.2, 0.05, 0.14], [0, 0, 0], 0.01);
		for (const [x, z] of [
			[1, 1],
			[1, -1],
			[-1, 1],
			[-1, -1],
		] as const) {
			s.block(
				"sword",
				[G.x + 0.01 + x * 0.22, G.y, z * 0.18],
				[0.07, 0.055, 0.07],
				[0, 0.78, 0],
				0.01,
			);
		}
		s.of(M.leather, 0x11161c).bar(
			"sword",
			[G.x, G.y + 0.05, 0],
			[G.x + 0.04, G.y + 1.02, 0],
			0.062,
			0.056,
			8,
		);
		s.of(M.cloth, 0x47597a);
		for (let i = 0; i < 12; i++) {
			const y = G.y + 0.12 + i * 0.075;
			const x = G.x + 0.04 * ((y - G.y) / 1.02);
			for (const e of [1, -1]) {
				s.block(
					"sword",
					[x, y, 0],
					[0.138, 0.024, 0.132],
					[0.42 * e, 0, 0.42 * e],
					0.006,
				);
			}
		}
		s.of(M.steel, 0x8b7a4c).bar(
			"sword",
			[G.x + 0.04, G.y + 1.01, 0],
			[G.x + 0.043, G.y + 1.08, 0],
			0.072,
			0.06,
			8,
		);
		// ---- on his back: a pole, a long flag that has been in all of it, and
		// somebody's washing
		s.shift(0, UP)
			.of(M.wood, TIMBER)
			.bar("pole", [POLE.x, 1.92, POLE.z], [0.62, 4.66, POLE.z], 0.034, 0.02, 7)
			.bar("pole", [0.58, 4.58, POLE.z], [1.2, 4.52, POLE.z], 0.018, 0.014, 6);
		s.of(M.steel, 0x8b7a4c).blade(
			"pole",
			V(0.62, 4.64, POLE.z),
			V(0.06, 1, 0),
			V(1, 0, 0),
			0.24,
			0.07,
			0.4,
		);
		const rows = Array.from({ length: 15 }, (_, i) => {
			const t = i / 14;
			const y = 4.53 - t * 1.75;
			const hold: [string, number][] =
				t < 0.33
					? [
							["flag0", 1 - t * 1.5],
							["flag1", t * 1.5],
						]
					: t < 0.67
						? [
								["flag1", 1 - (t - 0.33) * 1.5],
								["flag2", (t - 0.33) * 1.5],
							]
						: [["flag2", 1]];
			const c = 8;
			return {
				hold,
				pts: Array.from({ length: c + 1 }, (_, j) => {
					const u = j / c;
					const rag =
						t > 0.8
							? 0.1 * Math.sin(u * 17 + 1) * (t - 0.8) * 5 +
								(u > 0.6 ? (t - 0.8) * 0.9 : 0)
							: 0;
					return V(
						0.61 + 0.02 * t + u * 0.56 * (1 - 0.1 * t),
						y + rag - 0.06 * u,
						POLE.z + 0.035 * Math.sin(u * 7 + t * 5) + 0.02 * Math.sin(t * 13),
					);
				}),
			};
		});
		s.of(M.cloth, 0x1a2740);
		cloth(s, rows);
		{
			/* a mark on it: a roof over a line */
			s.of(M.cloth, 0xb9b09a);
			for (const e of [1, -1]) {
				for (const [a, b, c, d] of [
					[-0.17, 3.86, 0.02, 4.06],
					[0.17, 3.86, -0.02, 4.06],
					[-0.13, 3.74, 0.13, 3.74],
				] as const) {
					const o = V(0.9, 0, POLE.z + 0.055 * e);
					const p = o.clone().add(V(a, b, 0));
					const q = o.clone().add(V(c, d, 0));
					const u = V(0, 0.055, 0);
					s.face(
						"flag1",
						[p, q, q.clone().add(u), p.clone().add(u)],
						1,
						V(0, 0, e),
					);
				}
			}
		}
		s.of(M.pitch, 0x111111).bar(
			"pole",
			[0.55, 3.3, POLE.z],
			[0.42, 2.78, 0.62],
			0.004,
			0.004,
			4,
		);
		for (let i = 0; i < 5; i++) {
			const t = 0.18 + i * 0.16;
			const a = V(0.55, 3.3, POLE.z).lerp(V(0.42, 2.78, 0.62), t);
			const b = V(0.55, 3.3, POLE.z).lerp(V(0.42, 2.78, 0.62), t + 0.11);
			const l = 0.1 + 0.07 * rnd();
			s.of(M.cloth, [0xb8b09c, 0x7f8a92, 0x9a7a66, 0xc2bda9, 0x66708a][i]);
			cloth(s, [
				{ pts: [a, b], hold: [["pole", 1]] },
				{
					pts: [
						a.clone().add(V(0.02, -l, 0)),
						b.clone().add(V(0.02, -l * 0.94, 0.01)),
					],
					hold: [["pole", 1]],
				},
			]);
		}
		s.shift(0, 0);
		return s.build(33000);
	});
}
const D = V();
const E = V();
const G = V();
const T = V();
const PO = V();
const BD = V();
const BE = V();
const Q = new THREE.Quaternion();
const Q1 = new THREE.Quaternion();
/**
 * Where the guard is, which way the blade goes, and which way its edge looks.
 */
type Hold3 = [g: P3, blade: P3, edge: P3];
const HOLD: Record<string, Hold3> = {
	sleep: [GUARD, [0, -1, 0], [-1, 0, 0]],
	up: [
		[-1.05, 2.12, 0.1],
		[-0.78, 0.62, 0.1],
		[-0.6, -0.8, 0],
	],
	loud: [
		[-0.2, 4.45, 0.1],
		[0.82, 0.56, -0.12],
		[-0.5, 0.8, 0],
	],
	cut: [
		[-1.35, 1.95, 0.05],
		[-0.9, -0.42, 0],
		[-0.3, -0.9, 0],
	],
	hungry: [
		[0.62, 1.62, 0.62],
		[0.97, 0.02, 0.24],
		[0, -1, 0.2],
	],
	kind: [
		[-1.0, 0.17, 0.1],
		[-1, -0.012, 0.0],
		[0, 0, 1],
	],
	huge: [
		[-1.05, 2.05, 0.32],
		[-0.8, -0.6, 0.05],
		[0.3, 0.9, 0],
	],
	ice: [
		[-0.85, 3.35, 0.35],
		[-0.42, 0.9, 0.1],
		[-0.9, -0.4, 0],
	],
	burn: [
		[-0.6, 3.7, 0.65],
		[0.3, 0.95, 0.12],
		[-1, 0.2, 0],
	],
};
/** Where the sword lies while somebody runs up it. */
const BRIDGE = [V(-1.3, 1.92, 1.22), V(-0.86, -0.5, 0)];
export class Samurai extends Giant {
	private g = V(...GUARD);
	private b = V(0, -1, 0);
	private e = V(-1, 0, 0);
	private down = 0;
	private cut = 0;
	private last = 0;
	private off = 0;
	constructor() {
		super(J, model(), SAMURAI, [0.32, 0.5, 0.8, 1.65, 4.1, 4.9], 4.6, {
			width: 3,
			height: 4.6,
			depth: 2.6,
		});
		this.ready();
	}
	private rest = 0;
	protected way(how: string, s: State): Lane | null {
		return how === "climb" && s.noise > 0
			? {
					z: 0.92,
					up: [
						[-5.3, 0],
						[-4.35, 0.8],
						[-1.6, 2.45],
						[0.5, 2.62],
						[2.9, 0],
					],
					done: 0.9,
				}
			: null;
	}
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
		const huge = c(w.huge * 2);
		const iron = c(w.iron);
		const tiny = c(w.tiny);
		const thin = c(w.paper);
		const breath = Math.sin(t * 1.1);
		const wake =
			c(Math.max(this.up, loud, hungry, burn, ice, 0.8 * huge, 0.5 * kind)) *
			(1 - deep);
		const cry =
			this.act_ === "notice" || this.act_ === "become" || this.act_ === "strain"
				? smooth(0, 0.3, this.at) * (1 - smooth(0.9, 1.7, this.at))
				: 0;
		this.skin.uLamp.value = clamp(
			0.34 +
				0.6 * wake +
				0.2 * loud -
				0.36 * deep -
				0.35 * wet -
				0.12 * kind +
				0.03 * Math.sin(t * 0.7),
		);
		// ---- the sword goes first and he follows it
		const S: [string, number][] = [
			["loud", loud],
			["hungry", hungry * (1 - loud)],
			["kind", kind * (1 - loud)],
			["ice", ice],
			["burn", burn * (1 - loud) * (1 - hungry) * (1 - kind)],
			[
				"huge",
				Math.max(huge, 0.9 * iron) *
					(1 - loud) *
					(1 - hungry) *
					(1 - kind) *
					(1 - ice),
			],
		];
		let sum = 0;
		for (const x of S) {
			sum += x[1];
		}
		S.push(["up", Math.max(0, Math.max(wake, thin) - sum) * (1 - wet)]);
		sum = 0;
		for (const x of S) {
			sum += x[1];
		}
		S.push(["sleep", Math.max(0, 1 - sum)]);
		sum = Math.max(1, sum);
		T.set(0, 0, 0);
		BD.set(0, 0, 0);
		BE.set(0, 0, 0);
		for (const [n, q] of S) {
			if (q <= 0) {
				continue;
			}
			const h = HOLD[n];
			T.addScaledVector(D.set(...h[0]), q / sum);
			BD.addScaledVector(D.set(...h[1]), q);
			BE.addScaledVector(D.set(...h[2]), q);
		}
		// told to be loud, he brings it down on the ground, and again
		/* once somebody is on it, it stays where it fell */
		const on =
			this.passing === 1
				? Math.min(0.8, 0.3 + this.passed * 0.5)
				: this.passing === 2 && this.passed < 0.6
					? 0.8 + this.passed * 0.33
					: -1;
		this.rest +=
			((on >= 0.55 ? 1 : 0) - this.rest) * (dt ? 1 - Math.exp(-dt * 12) : 1);
		const rest = this.rest;
		const beat = loud > 0.5 ? (on >= 0 ? on : (this.t * 0.62) % 1) : 0;
		const down =
			loud > 0.5 ? smooth(0.62, 0.7, beat) * (1 - smooth(0.86, 1, beat)) : 0;
		this.cut = down;
		if (dt > 0 && loud > 0.6 && beat >= 0.685 && this.last < 0.685) {
			this.play(1);
			this.stamp(0.7, -2.6, 0.2);
		}
		this.last = beat;
		if (down > 0) {
			const h = HOLD.cut;
			T.lerp(D.set(...h[0]).lerp(BRIDGE[0], rest), down);
			BD.normalize().lerp(D.set(...h[1]).lerp(BRIDGE[1], rest), down);
			if (down < 0.9) {
				BD.add(D.set(-0.35, 0.8, 0).multiplyScalar(Math.sin(Math.PI * down)));
			}
			BE.lerp(D.set(...h[2]), down);
		}
		BD.normalize();
		const k =
			dt === 0 ? 1 : 1 - Math.exp(-dt * (down > 0 ? 40 : 6.5) * slow ** 0.5);
		this.g.lerp(T, k);
		this.b.lerp(BD, k).normalize();
		this.e.lerp(BE.normalize(), k).normalize();
		// ---- how low he is, and how he leans
		const crouch =
			0.4 * hungry +
			0.72 * kind +
			0.14 * down +
			0.12 * wake * (1 - loud) +
			0.22 * this.crouch +
			0.1 * wet +
			0.08 * iron +
			0.1 * huge +
			0.42 * deep;
		this.down = crouch;
		this.off = hungry;
		p.r(
			"root",
			0,
			0.6 +
				0.1 * this.look.x * wake -
				0.26 * huge -
				0.3 * hungry -
				0.1 * kind -
				0.6 * rest,
			0,
		);
		p.m(
			"hips",
			-0.1 * hungry - 0.18 * down + 0.05 * kind,
			-crouch * 1.3 + 0.01 * breath,
			0,
		).r(
			"hips",
			0,
			0.25 * hungry - 0.1 * loud * (1 - down),
			0.05 * wake + 0.26 * hungry + 0.1 * kind,
		);
		p.r(
			"chest",
			0,
			0.38 * hungry - 0.14 * wake * (1 - loud),
			0.1 * (1 - wake) +
				0.02 * breath +
				0.1 * wake +
				0.18 * hungry +
				0.26 * kind -
				0.24 * loud * (1 - down) +
				0.34 * down +
				0.26 * wet -
				0.12 * burn -
				0.12 * ice -
				0.06 * cry,
		);
		const sw = 1 + 0.01 * breath;
		p.b("chest").scale.set(sw, 1, sw);
		this.turn(
			"head",
			0.02 * Math.sin(t * 0.6),
			this.look.x * 0.5 * wake - 0.3 * hungry,
			(0.42 + 0.3 * deep) * (1 - wake) -
				0.1 * wake -
				0.05 * loud * (1 - down) +
				0.36 * kind +
				0.3 * wet -
				0.34 * hungry -
				0.18 * huge -
				0.3 * down -
				this.look.y * 0.4 * wake +
				0.12 * huge * wake,
		);
		if (tiny) {
			p.b("head").scale.setScalar(1 + 0.42 * tiny);
		}
		if (huge) {
			p.b("head").scale.setScalar(1 - 0.1 * huge);
		}
		// ---- everything hung on him arrives late
		const up = Math.max(loud * (1 - down), 0.7 * burn, 0.55 * ice);
		for (const [n, q] of [
			["R", 1],
			["L", -1],
		] as const) {
			this.turn(
				`sode${n}`,
				-q *
					(0.05 +
						0.72 * up +
						0.16 * wake -
						0.05 * wet +
						0.05 * breath * 0.3 +
						0.08 * cry),
				0,
				0.24 * hungry - 0.3 * down,
			);
		}
		const fl =
			0.1 * wake + 0.42 * hungry + 0.55 * kind + 0.25 * down + 0.12 * loud;
		this.turn("skirtF", 0, 0, -0.1 - fl * 1.1);
		this.turn("skirtB", 0, 0, 0.1 + fl * 0.55);
		this.turn("skirtR", -0.1 - fl * 0.55, 0, 0);
		this.turn("skirtL", 0.1 + fl * 0.55, 0, 0);
		this.turn(
			"pole",
			0.02 * Math.sin(t * 0.8),
			0,
			-0.05 - 0.14 * hungry - 0.1 * wake - 0.2 * down + 0.25 * kind,
		);
		const gust = 0.12 * Math.sin(t * 1.3) + 0.08 * Math.sin(t * 2.1 + 1);
		for (let i = 0; i < 3; i++) {
			this.turn(
				`flag${i}`,
				(0.1 + 0.08 * i) * Math.sin(t * 1.7 - i * 1.1) * (1 - 0.8 * wet),
				0,
				(0.1 +
					gust * (0.6 + 0.4 * i) +
					0.45 * wake * (i ? 0.5 : 1) +
					0.3 * loud +
					0.35 * burn) *
					(1 - 0.85 * wet) *
					(1 - iron * 0.5),
			);
		}
		if (this.wear) {
			this.wear.breath +=
				(0.8 * loud * (1 - down) * smooth(0.1, 0.4, beat) +
					0.3 * cry +
					0.35 * hungry -
					this.wear.breath) *
				(1 - Math.exp(-dt * 6));
			this.wear.aim(-1.1, 0.25, 0.1, 0.9);
		}
	}
	protected after() {
		const p = this.p;
		const { g, b, e } = this;
		const d = this.down;
		const kneel = this.wear ? clamp(this.wear.w.kind) : 0;
		const low = this.off;
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			const fwd = n === "R" ? 1 : -1;
			const x =
				0.02 -
				(0.4 + 0.4 * d * (low > 0.2 ? 1.8 : 0.9)) * fwd * (1 - kneel) +
				kneel * (n === "R" ? -0.72 : 0.62);
			T.set(
				x,
				0.2 + (n === "L" ? 0.02 * kneel : 0),
				(0.7 + 0.14 * d * (1 - kneel) + 0.1 * low) * k,
			);
			p.reach(
				`thigh${n}`,
				`shin${n}`,
				`foot${n}`,
				T,
				PO.set(-1, 0.05, (0.35 + 0.3 * d) * k),
				1.1,
			);
			if (n === "L" && kneel > 0.01) {
				/*
				 * that knee is on the ground, and the foot behind it is up on its toes
				 */
				p.b("footL").rotateZ(1.05 * kneel);
			} else {
				const f = p.b(`foot${n}`);
				Q.identity();
				for (
					let o: THREE.Object3D | null = f.parent;
					o && o !== p.b("root");
					o = o.parent
				) {
					Q.premultiply(o.quaternion);
				}
				f.quaternion.copy(Q.invert());
			}
		}
		{
			const kn = this.lowest(["shinR", "shinL", "footR", "footL"]);
			p.b("hips").position.y -= Math.min(0, kn);
		}
		// the sword, where it has been put, and then both hands to it
		aim(p, "sword", "root", g, b, e, DOWN, 1, EDGE);
		const S = p.b("sword");
		const one = this.wear ? Math.max(clamp(this.wear.w.burn), kneel) : 0;
		for (const [n, k, at] of [
			["R", 1, 0.2],
			["L", -1, 0.62],
		] as const) {
			D.copy(g).addScaledVector(b, -at);
			if (n === "L" && one > 0.01) {
				E.set(-0.7, 2.05, -0.8).lerp(T.set(-0.95, 0.42, -0.55), kneel);
				D.lerp(E, one);
			}
			p.b("root").updateMatrix();
			D.applyMatrix4(p.b("root").matrix);
			PO.set(0.35, -0.9, 0.55 * k).applyQuaternion(p.b("root").quaternion);
			p.reach(`arm${n}`, `fore${n}`, `hand${n}`, D, PO, 1.35);
			const h = p.b(`hand${n}`);
			Q.identity();
			for (
				let o: THREE.Object3D | null = h.parent;
				o && o !== p.b("root");
				o = o.parent
			) {
				Q.premultiply(o.quaternion);
			}
			Q1.copy(Q).invert().multiply(S.quaternion);
			if (n === "L" && one > 0.5) {
				Q1.identity();
			}
			h.quaternion.copy(Q1);
		}
	}
}
const DOWN = V(0, -1, 0);
const EDGE = V(-1, 0, 0);
