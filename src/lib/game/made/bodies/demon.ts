// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The demon. Somebody carved it a kinder face, tied the face on, and it went to
 * sleep. That was a long time ago. People still bring candles, because the rope
 * is old, and because under the mask it is smiling.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { Giant, type Lane } from "./giant";
import { hex, horn, mix, rope, V } from "./lay";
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

const HEAD: P3 = [-0.62, 2.46, 0];
const HINGE: P3 = [-0.52, 3.02, 0];
const SH: P3 = [0.06, 2.34, 0.88];
const EL: P3 = [0.1, 1.98, 1.84];
const WR: P3 = [-0.66, 1.86, 2.44];
const FZ = [-0.215, -0.075, 0.07, 0.205];
const FL = [0.3, 0.34, 0.34, 0.28];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "hips", at: [0.42, 0.7, 0], up: "root" },
	{ name: "belly", at: [0.4, 1.15, 0], up: "hips" },
	{ name: "chest", at: [0.24, 1.7, 0], up: "belly" },
	{ name: "neck", at: [-0.28, 2.36, 0], up: "chest" },
	{ name: "head", at: HEAD, up: "neck" },
	{ name: "jaw", at: [-0.6, 2.3, 0], up: "head" },
	{ name: "mask", at: HINGE, up: "head" },
	...[0, 1, 2].map(
		(i): Joint => ({
			name: `tag${i}`,
			at: [
				[-0.72, 1.62, 0.3],
				[-0.74, 1.62, -0.06],
				[-0.66, 1.64, 0.66],
			][i] as never as P3,
			up: "chest",
		}),
	),
	...(["R", "L"] as const).flatMap((n): Joint[] => {
		const k = n === "R" ? 1 : -1;
		return [
			{ name: `arm${n}`, at: [SH[0], SH[1], SH[2] * k], up: "chest" },
			{ name: `fore${n}`, at: [EL[0], EL[1], EL[2] * k], up: `arm${n}` },
			{ name: `hand${n}`, at: [WR[0], WR[1], WR[2] * k], up: `fore${n}` },
			...FZ.flatMap((z, i): Joint[] => [
				{
					name: `f${i}${n}`,
					at: [
						WR[0] - 0.4 + Math.abs(i - 1.5) * 0.03,
						WR[1] - 0.02,
						(WR[2] + z) * k,
					],
					up: `hand${n}`,
				},
				{
					name: `g${i}${n}`,
					at: [
						WR[0] - 0.4 - FL[i] + Math.abs(i - 1.5) * 0.03,
						WR[1] - 0.02,
						(WR[2] + z * 1.18) * k,
					],
					up: `f${i}${n}`,
				},
			]),
			{
				name: `th${n}`,
				at: [WR[0] - 0.12, WR[1] - 0.04, (WR[2] - 0.24) * k],
				up: `hand${n}`,
			},
			{
				name: `tg${n}`,
				at: [WR[0] - 0.3, WR[1] - 0.07, (WR[2] - 0.42) * k],
				up: `th${n}`,
			},
			{ name: `leg${n}`, at: [0.38, 0.66, 0.42 * k], up: "hips" },
			{ name: `knee${n}`, at: [-0.42, 0.72, 0.86 * k], up: `leg${n}` },
			{ name: `foot${n}`, at: [-0.06, 0.16, 0.5 * k], up: `knee${n}` },
		];
	}),
];
export const DEMON: Nature = {
	noun: "demon",
	state: { size: 1, heat: 0, noise: -1, heart: -1, body: 0, water: 0 },
	kg: 3900,
	plates: 320,
	folds: 700,
	/*
	 * the mask is what it is known by: it turns to iron, and is not covered with
	 * it
	 */
	bare: ["mask"],
	chains: [
		{ name: "back", joints: ["neck", "head"], stiff: 80, damp: 0.7 },
		{ name: "jaw", joints: ["jaw"], stiff: 420, damp: 0.6 },
		{ name: "mask", joints: ["mask"], stiff: 130, damp: 0.38 },
		...[0, 1, 2].map((i) => ({
			name: `paper ${i}`,
			joints: [`tag${i}`],
			stiff: 40,
			damp: 0.2,
		})),
		...["R", "L"].flatMap((n) =>
			[0, 1, 2, 3].map((i) => ({
				name: `finger ${i}${n}`,
				joints: [`f${i}${n}`, `g${i}${n}`],
				stiff: 150,
				damp: 0.6,
			})),
		),
	],
	soles: [
		{ bone: "footR", at: [-0.2, 0, 0.55], half: [0.3, 0.18] },
		{ bone: "footL", at: [-0.2, 0, -0.55], half: [0.3, 0.18] },
		{
			bone: "handR",
			at: [WR[0] - 0.42, WR[1] - 0.16, WR[2]],
			half: [0.36, 0.32],
		},
		{
			bone: "handL",
			at: [WR[0] - 0.42, WR[1] - 0.16, -WR[2]],
			half: [0.36, 0.32],
		},
	],
	mouth: { bone: "head", at: [-1.1, 2.28, 0], dir: [-1, 0, 0] },
};
const HIDE = 0x262a33;
const PALE = 0x3a3f49;
const CLAW = 0x8f8672;
const CHALK = 0xcfc8b6;
const HORN = 0x55483a;
const ROPE = 0x9a8a63;
const TOOTH = 0xd9cfae;
function model(): THREE.BufferGeometry {
	return shaped("demon", () => {
		const s = new Sculpt(J);
		const rnd = rng(131);
		// ---- the body: a boulder with arms. All of it is in the shoulders
		s.of(M.horn, HIDE)
			.egg("hips", [0.46, 0.68, 0], [0.62, 0.5, 0.66], [0, 0, 0], 0.25)
			.egg("belly", [0.24, 1.18, 0], [0.7, 0.62, 0.74], [0, 0, -0.2], 0.25)
			.egg("chest", [0.1, 2.0, 0], [0.74, 0.7, 0.94], [0, 0, 0.45], 0.25)
			.egg("chest", [0.42, 2.12, 0], [0.62, 0.62, 0.72], [0, 0, 0], 0.25)
			.rod("neck", [-0.1, 2.36, 0], [-0.52, 2.44, 0], 0.42, 0.33, 0.2);
		s.both((k, n) => {
			s.egg(
				"chest",
				[-0.3, 1.92, 0.36 * k],
				[0.36, 0.34, 0.42],
				[0, 0.3 * k, 0.4],
				0.12,
			)
				.egg(
					`arm${n}`,
					[SH[0], SH[1] + 0.02, (SH[2] + 0.04) * k],
					[0.44, 0.42, 0.38],
					[0, 0, 0],
					0.18,
				)
				.rod(`arm${n}`, SHk(SH, k), SHk(EL, k), 0.33, 0.27, 0.12)
				.egg(
					`arm${n}`,
					[0.02, 2.16, 1.32 * k],
					[0.25, 0.25, 0.36],
					[0, 0, 0],
					0.1,
				)
				.rod(`fore${n}`, SHk(EL, k), SHk(WR, k), 0.29, 0.19, 0.1)
				.egg(
					`fore${n}`,
					[-0.08, 1.99, 1.98 * k],
					[0.34, 0.26, 0.25],
					[0, 0.6 * k, 0],
					0.12,
				);
			s.rod(
				`leg${n}`,
				[0.38, 0.66, 0.42 * k],
				[-0.42, 0.72, 0.86 * k],
				0.44,
				0.33,
				0.15,
			)
				.rod(
					`knee${n}`,
					[-0.42, 0.7, 0.86 * k],
					[-0.06, 0.18, 0.5 * k],
					0.32,
					0.2,
					0.1,
				)
				.egg(
					`foot${n}`,
					[-0.24, 0.12, 0.52 * k],
					[0.36, 0.12, 0.2],
					[0, 0, 0],
					0.08,
				);
			for (let t = 0; t < 4; t++) {
				s.rod(
					`foot${n}`,
					[-0.44, 0.11, (0.4 + t * 0.085) * k],
					[-0.62 + Math.abs(t - 1.2) * 0.04, 0.075, (0.38 + t * 0.1) * k],
					0.068,
					0.058,
					0.04,
				);
			}
		});
		s.skin(
			0.058,
			(_p, n) => {
				const f = V(0.1, -1, 0);
				f.addScaledVector(n, -f.dot(n));
				return f.lengthSq() < 0.01 ? V(1, 0, 0) : f.normalize();
			},
			0.012,
			0.16,
		);
		// ---- hands. Each finger is as long as you are
		s.both((k, n) => {
			const h = `hand${n}`;
			const w = V(WR[0], WR[1], WR[2] * k);
			s.rod(
				h,
				[w.x + 0.05, w.y, w.z],
				[w.x - 0.1, w.y, w.z],
				0.17,
				0.16,
				0.08,
			).slab(
				h,
				[w.x - 0.24, w.y, w.z],
				[0.23, 0.095, 0.27],
				[0, 0, 0.05],
				0.08,
				0.08,
			);
			FZ.forEach((z, i) => {
				const a = J[s.bone(`f${i}${n}`)].at;
				const b = J[s.bone(`g${i}${n}`)].at;
				const e: P3 = [
					b[0] - FL[i] * 0.72,
					b[1] - 0.02,
					(WR[2] + z * 1.32) * k,
				];
				s.rod(
					h,
					[w.x - 0.18, w.y + 0.03, w.z + z * 0.7 * k],
					a,
					0.085,
					0.095,
					0.05,
				)
					.rod(`f${i}${n}`, a, b, 0.088, 0.074, 0.035)
					.egg(
						`f${i}${n}`,
						[a[0], a[1] + 0.03, a[2]],
						[0.105, 0.095, 0.092],
						[0, 0, 0],
						0.03,
					)
					.egg(
						`g${i}${n}`,
						[b[0], b[1] + 0.012, b[2]],
						[0.084, 0.08, 0.078],
						[0, 0, 0],
						0.03,
					)
					.rod(`g${i}${n}`, b, e, 0.07, 0.05, 0.03);
			});
			const a = J[s.bone(`th${n}`)].at;
			const b = J[s.bone(`tg${n}`)].at;
			s.rod(`th${n}`, a, b, 0.115, 0.085, 0.06).rod(
				`tg${n}`,
				b,
				[b[0] - 0.2, b[1] - 0.02, b[2] - 0.1 * k],
				0.08,
				0.055,
				0.03,
			);
		});
		s.skin(0.045, () => V(-1, 0, 0), 0.006, 0.04);
		s.both((k, n) => {
			s.of(M.horn, CLAW);
			FZ.forEach((z, i) => {
				const b = J[s.bone(`g${i}${n}`)].at;
				const e = V(b[0] - FL[i] * 0.7, b[1] + 0.01, (WR[2] + z * 1.32) * k);
				horn(
					s,
					`g${i}${n}`,
					[
						e,
						e.clone().add(V(-0.12, 0.02, z * 0.1 * k)),
						e.clone().add(V(-0.25, -0.03, z * 0.2 * k)),
						e.clone().add(V(-0.33, -0.13, z * 0.22 * k)),
					],
					0.056,
					0.005,
					{ rings: 4, n: 12, seg: 7 },
				);
			});
			const b = J[s.bone(`tg${n}`)].at;
			const e = V(b[0] - 0.18, b[1], b[2] - 0.09 * k);
			horn(
				s,
				`tg${n}`,
				[
					e,
					e.clone().add(V(-0.13, 0.01, -0.05 * k)),
					e.clone().add(V(-0.26, -0.09, -0.08 * k)),
				],
				0.055,
				0.005,
				{ rings: 4, n: 10, seg: 7 },
			);
			for (let t = 0; t < 4; t++) {
				const q = V(
					-0.64 + Math.abs(t - 1.2) * 0.04,
					0.075,
					(0.375 + t * 0.105) * k,
				);
				horn(
					s,
					`foot${n}`,
					[
						q,
						q.clone().add(V(-0.1, 0.01, 0)),
						q.clone().add(V(-0.17, -0.06, 0)),
					],
					0.045,
					0.005,
					{ rings: 3, n: 7, seg: 6 },
				);
			}
		});
		// scars across the forearms where something was tied, once
		// ---- the head it was given one mask for: no nose, too many eyes, and a
		// mouth that goes most of the way round
		s.of(M.horn, 0x1d2028)
			.egg("head", [-0.66, 2.54, 0], [0.46, 0.44, 0.42], [0, 0, 0.15], 0.1)
			.egg("head", [-0.94, 2.62, 0], [0.24, 0.2, 0.3], [0, 0, 0.2], 0.08)
			.egg("head", [-0.88, 2.44, 0], [0.3, 0.16, 0.32], [0, 0, 0], 0.08);
		s.both((k) => {
			s.rod(
				"head",
				[-1.1, 2.68, 0.06 * k],
				[-0.82, 2.84, 0.34 * k],
				0.06,
				0.07,
				0.05,
			);
			for (const [x, y, z, r] of [
				[-1.1, 2.61, 0.14, 0.05],
				[-1.02, 2.7, 0.235, 0.042],
				[-1.05, 2.53, 0.225, 0.034],
			] as const) {
				s.egg(
					"head",
					[x, y, z * k],
					[r * 1.3, r * 0.7, r * 1.3],
					[0, 0.6 * k, 0.3],
					0.02,
					true,
				);
			}
		});
		s.egg("head", [-0.9, 2.27, 0], [0.36, 0.1, 0.34], [0, 0, 0.05], 0.03, true);
		s.skin(0.04, () => V(1, 0, 0), 0.006, 0.03);
		s.of(M.horn, 0x1d2028);
		const U: P3[] = [
			[-0.52, 2.28, 0.36],
			[-0.82, 2.17, 0.35],
			[-1.04, 2.12, 0.22],
			[-1.12, 2.11, 0.0],
		];
		for (let i = 0; i < 3; i++) {
			for (const k of [1, -1]) {
				s.rod(
					"jaw",
					[U[i][0], U[i][1], U[i][2] * k],
					[U[i + 1][0], U[i + 1][1], U[i + 1][2] * k],
					0.105,
					0.105,
					0.05,
				);
			}
		}
		s.egg("jaw", [-0.78, 2.1, 0], [0.34, 0.08, 0.32], [0, 0, -0.1], 0.06).egg(
			"jaw",
			[-1.08, 2.05, 0],
			[0.13, 0.12, 0.2],
			[0, 0, 0],
			0.06,
		);
		s.skin(0.04, () => V(1, 0, 0), 0.006, 0.03);
		{
			const arch = new THREE.CatmullRomCurve3([
				V(-0.6, 0, 0.375),
				V(-0.86, 0, 0.345),
				V(-1.06, 0, 0.215),
				V(-1.15, 0, 0),
				V(-1.06, 0, -0.215),
				V(-0.86, 0, -0.345),
				V(-0.6, 0, -0.375),
			]);
			const N = 26;
			s.of(M.bone, TOOTH);
			for (let i = 0; i < N; i++) {
				const t = (i + 0.5) / N;
				const p = arch.getPointAt(t);
				const d = arch.getTangentAt(t);
				const o = V(d.z, 0, -d.x).normalize();
				if (o.dot(V(p.x + 0.6, 0, p.z)) < 0) {
					o.negate();
				}
				const fang = i === 8 || i === 17 ? 1 : 0;
				const l = 0.115 + 0.04 * rnd() + fang * 0.1;
				const c = p.clone().add(V(0, 2.385 - l * 0.5, 0));
				const yaw = -Math.atan2(d.z, d.x);
				s.hued(hex(TOOTH).multiplyScalar(0.62 + 0.45 * rnd()));
				if (fang) {
					s.blade(
						"head",
						p.clone().add(V(0, 2.4, 0)),
						V(0, -1, 0).addScaledVector(o, 0.12),
						o,
						0.26,
						0.1,
						0.5,
					);
				} else {
					s.block(
						"head",
						[c.x, c.y, c.z],
						[0.07, l, 0.06],
						[0, yaw, (rnd() - 0.5) * 0.16],
						0.018,
						[1.15, 1.1],
					);
				}
				if (i > 0 && i < N - 1) {
					const u = 0.1 + 0.04 * rnd();
					const q = p.clone().add(V(0.03, 2.185 + u * 0.4, 0));
					const tusk = i === 6 || i === 19;
					if (tusk) {
						horn(
							s,
							"jaw",
							[
								V(q.x - 0.02, 2.17, q.z * 1.06),
								V(q.x - 0.08, 2.3, q.z * 1.16),
								V(q.x - 0.06, 2.46, q.z * 1.22),
								V(q.x + 0.02, 2.58, q.z * 1.2),
							],
							0.062,
							0.008,
							{ rings: 3, n: 12, seg: 7 },
						);
					} else {
						s.block(
							"jaw",
							[q.x, q.y, q.z],
							[0.066, u, 0.056],
							[0, yaw, (rnd() - 0.5) * 0.16],
							0.016,
							[0.85, 0.85],
						);
					}
					s.of(M.bone, TOOTH);
				}
			}
			s.of(M.leather, 0x2c1214)
				.block("jaw", [-0.8, 2.19, 0], [0.5, 0.05, 0.36], [0, 0, 0.05], 0.03)
				.block("head", [-0.8, 2.32, 0], [0.5, 0.03, 0.46], [0, 0, 0], 0.02);
		}
		s.both((k) => {
			let q = 0;
			for (const [x, y, z, r] of [
				[-1.135, 2.612, 0.142, 0.03],
				[-1.058, 2.703, 0.245, 0.024],
				[-1.085, 2.532, 0.235, 0.019],
			] as const) {
				s.as(K.body, 0.5 + 0.1 * q++).of(M.lamp, 0xfff2c0);
				const c = V(x, y, z * k);
				const o = V(-0.85, 0.1, 0.5 * k).normalize();
				const a = V(0.5 * k, 0, 0.85).normalize();
				const u = V(0, 1, 0);
				s.face(
					"head",
					[0, 1, 2, 3, 4, 5].map((i) =>
						c
							.clone()
							.addScaledVector(a, Math.cos(i * 1.047) * r * 1.5)
							.addScaledVector(u, Math.sin(i * 1.047) * r),
					),
					2.6,
					o,
				);
			}
			s.as(K.body);
		});
		// ---- the mask: one piece of cypress, thick as a door. Its eyes are shut
		// and always were
		s.of(M.mask, CHALK)
			.egg("mask", [-0.72, 2.44, 0], [0.58, 0.86, 0.66], [0, 0, 0.06], 0.05)
			.egg("mask", [-0.62, 2.42, 0], [0.56, 0.8, 0.6], [0, 0, 0.06], 0.03, true)
			.slab(
				"mask",
				[-0.02, 2.4, 0],
				[0.62, 1.4, 1.2],
				[0, 0, 0.1],
				0.02,
				0.03,
				true,
			);
		s.both((k) => {
			s.rod(
				"mask",
				[-1.31, 2.7, 0.05 * k],
				[-1.06, 2.96, 0.48 * k],
				0.085,
				0.105,
				0.05,
			)
				.egg(
					"mask",
					[-1.17, 2.6, 0.27 * k],
					[0.1, 0.1, 0.17],
					[0, 0.45 * k, 0],
					0.05,
				)
				.rod(
					"mask",
					[-1.27, 2.525, 0.11 * k],
					[-1.09, 2.6, 0.45 * k],
					0.02,
					0.018,
					0.012,
					true,
				)
				.egg(
					"mask",
					[-1.13, 2.29, 0.32 * k],
					[0.13, 0.17, 0.15],
					[0, 0.4 * k, 0],
					0.08,
				)
				.rod(
					"mask",
					[-1.3, 2.33, 0.1 * k],
					[-1.12, 2.02, 0.36 * k],
					0.03,
					0.034,
					0.03,
					true,
				)
				.egg(
					"mask",
					[-1.33, 2.36, 0.055 * k],
					[0.06, 0.055, 0.06],
					[0, 0, 0],
					0.04,
				);
			for (let i = 0; i < 3; i++) {
				s.rod(
					"mask",
					[-1.24 + i * 0.012, 2.9 + i * 0.075, 0.03 * k],
					[-1.02 + i * 0.03, 3.07 + i * 0.06, 0.32 * k],
					0.013,
					0.012,
					0.015,
					true,
				);
			}
		});
		s.rod("mask", [-1.26, 2.8, 0], [-1.37, 2.36, 0], 0.06, 0.09, 0.06)
			.egg("mask", [-1.22, 2.06, 0], [0.1, 0.075, 0.28], [0, 0, 0], 0.05)
			.rod(
				"mask",
				[-1.31, 2.075, -0.22],
				[-1.31, 2.075, 0.22],
				0.026,
				0.026,
				0.012,
				true,
			)
			.egg("mask", [-1.12, 1.8, 0], [0.12, 0.12, 0.2], [0, 0, 0], 0.08);
		s.skin(0.034, () => V(0, 1, 0), 0.004, 0.03);
		const ink = hex(0x2a1a16);
		const rust = hex(0x5a1f14);
		s.paint((p, _n, c) => {
			if (p.x > -0.8 || p.y < 1.6 || c.r < 0.35) {
				return;
			}
			const z = Math.abs(p.z);
			const lid =
				Math.exp(-(((p.y - 2.525 - (z - 0.11) * 0.22) / 0.04) ** 4)) *
				smooth(0.07, 0.1, z) *
				smooth(0.54, 0.46, z);
			c.lerp(ink, lid);
			const brow =
				Math.exp(-(((p.y - 2.76 - z * 0.62) / (0.045 + 0.05 * z)) ** 4)) *
				smooth(0.03, 0.06, z) *
				smooth(0.5, 0.46, z);
			c.lerp(ink, brow * 0.96);
			const bag =
				Math.exp(-(((p.y - 2.44 + (z - 0.27) ** 2 * 1.6) / 0.014) ** 2)) *
				smooth(0.12, 0.18, z) *
				smooth(0.44, 0.38, z);
			c.lerp(ink, bag * 0.6);
			const lip =
				Math.exp(-(((p.y - 2.075) / 0.045) ** 2)) *
				smooth(0.3, 0.22, z) *
				smooth(-1.16, -1.22, p.x);
			c.lerp(rust, lip * 0.85);
			const mark =
				Math.exp(-(((z - 0.3) / 0.03) ** 2)) *
				smooth(2.48, 2.4, p.y) *
				smooth(1.95, 2.05, p.y);
			c.lerp(rust, mark * 0.8);
		});
		s.of(M.bone, 0xbba566);
		s.both((k) => {
			s.blade(
				"mask",
				V(-1.29, 2.07, 0.165 * k),
				V(-0.1, 1, 0.1 * k),
				V(-1, 0, 0),
				0.19,
				0.075,
				0.5,
			).blade(
				"mask",
				V(-1.3, 2.08, 0.085 * k),
				V(-0.05, -1, 0),
				V(-1, 0, 0),
				0.09,
				0.05,
				0.5,
			);
		});
		// horns through the wood. One came off in an argument, and has been capped
		s.of(M.horn, HORN);
		const HR = [
			V(-0.98, 3.02, 0.36),
			V(-1.12, 3.32, 0.62),
			V(-1.2, 3.74, 0.78),
			V(-1.04, 4.18, 0.74),
			V(-0.76, 4.52, 0.56),
		];
		horn(s, "mask", HR, 0.175, 0.012, { rings: 15, n: 40, seg: 11, pow: 0.9 });
		horn(
			s,
			"mask",
			HR.slice(0, 3).map((p) => V(p.x, p.y, -p.z)),
			0.165,
			0.11,
			{ rings: 7, n: 18, seg: 11 },
		);
		s.of(M.iron, 0x3a3f44)
			.bar("mask", [-1.2, 3.7, -0.775], [-1.215, 3.8, -0.79], 0.135, 0.12, 11)
			.bar("mask", [-1.215, 3.8, -0.79], [-1.22, 3.84, -0.795], 0.07, 0.04, 8);
		s.of(M.steel, 0x8b7a4c);
		for (const [t, r] of [
			[0.3, 0.16],
			[0.36, 0.15],
			[0.62, 0.105],
		] as const) {
			const c = new THREE.CatmullRomCurve3(HR);
			const p = c.getPoint(t);
			const d = c.getTangent(t).multiplyScalar(0.028);
			s.bar(
				"mask",
				[p.x - d.x, p.y - d.y, p.z - d.z],
				[p.x + d.x, p.y + d.y, p.z + d.z],
				r,
				r * 0.98,
				12,
				0.8,
			);
		}
		// iron staples where it split, and was mended
		s.of(M.iron, 0x33383d);
		for (let i = 0; i < 4; i++) {
			s.block(
				"mask",
				[-1.235 + i * 0.045, 2.96 + i * 0.085, -0.13 - i * 0.02],
				[0.03, 0.022, 0.16],
				[0.35, 0, 0.3],
				0.006,
			);
		}
		// ---- hair, down its back like something poured
		{
			const top = [
				...s.spots((p, n) => {
					const q = { p, n };
					return (
						(q.p.x > -0.62 &&
							q.p.y > 2.2 &&
							q.n.y > -0.2 &&
							Math.abs(q.p.z) < 0.8 &&
							q.p.x < 1.1) ||
						(q.p.x > 0.4 &&
							q.p.y > 1.3 &&
							q.n.x > 0.15 &&
							Math.abs(q.p.z) < 0.74)
					);
				}),
			];
			for (let i = top.length - 1; i > 0; i--) {
				const j = Math.floor(rnd() * (i + 1));
				[top[i], top[j]] = [top[j], top[i]];
			}
			let third = 0;
			const grid = new Set<string>();
			for (const q of top) {
				if (q.c.r > 0.3) {
					continue;
				}
				const key = `${Math.round(q.p.x / 0.066)},${Math.round(q.p.y / 0.066)},${Math.round(q.p.z / 0.066)}`;
				if (grid.has(key)) {
					continue;
				}
				grid.add(key);
				const d = V(0.85, -0.45, q.p.z * 0.3);
				if (q.p.x > 0.55) {
					d.set(0.18, -1, q.p.z * 0.2);
				}
				d.addScaledVector(q.n, 0.3 + 0.35 * rnd());
				s.of(M.fur, 0)
					.hued(hex(0x14161b).multiplyScalar(0.7 + 1.1 * rnd()))
					.as(K.hair, rnd());
				s.whole = third++ % 2 === 0;
				s.blade(
					"chest",
					q.p,
					d,
					q.n,
					0.3 + 0.42 * rnd(),
					0.075 + 0.04 * rnd(),
					0.22,
					q.w,
				);
			}
			s.as(K.body);
		}
		// ---- the rope, thick as a man, and the paper in it that says stay
		const belt = (
			y: number,
			rx: number,
			rz: number,
			cx: number,
			drop: number,
			r: number,
			turns: number,
			b: string,
			b2: string,
		) => {
			const l = Array.from({ length: 18 }, (_, i) => {
				const a = (i / 18) * Math.PI * 2;
				return V(
					cx - Math.cos(a) * rx,
					y - drop * Math.cos(a),
					Math.sin(a) * rz,
				);
			});
			s.of(M.wood, ROPE);
			rope(
				s,
				[
					[b, 0.6],
					[b2, 0.4],
				],
				l,
				r,
				turns,
				true,
			);
		};
		belt(1.62, 0.8, 0.9, 0.1, 0.1, 0.115, 13, "chest", "belly");
		belt(1.44, 0.8, 0.86, 0.12, 0.06, 0.075, 18, "belly", "chest");
		s.of(M.wood, ROPE);
		for (const z of [0.12]) {
			rope(
				s,
				"chest",
				[
					V(-0.8, 1.55, z),
					V(-0.86, 1.36, z + 0.02),
					V(-0.8, 1.12, z + 0.05),
					V(-0.72, 0.92, z + 0.04),
				],
				0.085,
				4,
			);
			for (let i = 0; i < 14; i++) {
				const a = i * 0.45;
				s.blade(
					"chest",
					V(-0.72 + Math.cos(a) * 0.03, 0.94, z + 0.04 + Math.sin(a) * 0.03),
					V(Math.cos(a) * 0.3, -1, Math.sin(a) * 0.3),
					V(1, 0, 0),
					0.24 + 0.1 * rnd(),
					0.05,
					0.3,
				);
			}
		}
		[
			[-0.72, 1.56, 0.3],
			[-0.74, 1.56, -0.06],
			[-0.62, 1.58, 0.66],
		].forEach(([x, y, z], i) => {
			s.of(M.leaf, 0xd8d3c2);
			let p = V(x - 0.1, y - 0.04, z);
			const o = V(-1, 0, i === 2 ? 0.7 : 0).normalize();
			const a = V(-o.z, 0, o.x);
			for (let f = 0; f < 4; f++) {
				const q = p
					.clone()
					.addScaledVector(a, f % 2 ? -0.09 : 0.09)
					.add(V(0, -0.135, 0));
				const w = a.clone().multiplyScalar(0.075);
				s.hued(hex(0xd8d3c2).multiplyScalar(f % 2 ? 0.7 : 0.95)).face(
					`tag${i}`,
					[
						p.clone().sub(w),
						p.clone().add(w),
						q.clone().add(w),
						q.clone().sub(w),
					],
					1,
					o,
				);
				p = q;
			}
		});
		// ---- candles, on every ledge it has, and years of wax. Some of them are
		// lit
		const candle = (
			b: string,
			x: number,
			y: number,
			z: number,
			h: number,
			on: number,
		) => {
			s.of(M.bone, 0xb9ad90).bar(
				b,
				[x, y - 0.03, z],
				[x + 0.004, y + h, z],
				0.036,
				0.03,
				8,
			);
			for (let i = 0; i < 6; i++) {
				const a = i * 1.05 + rnd();
				s.blade(
					b,
					V(x + Math.cos(a) * 0.03, y + h * 0.55, z + Math.sin(a) * 0.03),
					V(Math.cos(a) * 0.35, -1, Math.sin(a) * 0.35),
					V(Math.cos(a), 0, Math.sin(a)),
					h * 0.7 + 0.06 + 0.08 * rnd(),
					0.035,
					0.6,
				);
			}
			s.as(K.body, on).of(M.lamp, 0xffc060);
			for (let i = 0; i < 3; i++) {
				const a = i * 2.1;
				s.blade(
					b,
					V(x, y + h + 0.004, z),
					V(0.05, 1, 0),
					V(Math.cos(a), 0, Math.sin(a)),
					0.085,
					0.034,
					0.9,
				);
			}
			s.as(K.body);
		};
		for (const [b, x, y, z, h, on] of [
			["armR", 0.02, 2.74, 0.94, 0.13, 0.05],
			["armR", 0.17, 2.73, 1.02, 0.08, 0.1],
			["armR", -0.1, 2.71, 1.05, 0.06, 0.3],
			["armL", 0.05, 2.74, -0.96, 0.1, 0.1],
			["armL", -0.1, 2.72, -1.04, 0.15, 0.2],
			["kneeR", -0.42, 0.98, 0.84, 0.12, 0.05],
			["kneeR", -0.3, 0.98, 0.94, 0.07, 0.15],
			["kneeL", -0.44, 0.98, -0.86, 0.09, 0.1],
			["root", -1.12, 0.03, 0.52, 0.2, 0.05],
			["root", -1.24, 0.03, 0.4, 0.12, 0.05],
			["root", -1.02, 0.03, 0.3, 0.15, 0.2],
			["root", -1.2, 0.03, 0.66, 0.08, 0.1],
			["root", -0.92, 0.03, 0.1, 0.1, 0.05],
			["root", -1.3, 0.03, 0.2, 0.06, 0.12],
		] as const) {
			candle(b, x, y, z, h, on);
		}
		s.of(M.brass, 0x6f5a30)
			.bar("root", [-1.1, 0.0, -0.05], [-1.1, 0.05, -0.05], 0.05, 0.1, 10)
			.bar("root", [-1.34, 0.0, 0.5], [-1.34, 0.04, 0.5], 0.04, 0.085, 10);
		return s.build(34500);
	});
}
const SHk = (p: P3, k: number): P3 => [p[0], p[1], p[2] * k];
/**
 * Where a hand goes, how it is turned (x: rolled, y: across, z: tipped down),
 * and how far its fingers are shut and spread.
 */
type Grip = [at: P3, turn: P3, shut: number, wide: number];
const A: Record<string, [R: Grip, L: Grip]> = {
	sleep: [
		[[-0.72, 0.17, 1.1], [0, 0.25, 0.04], 0.22, 0.05],
		[[-0.56, 1.06, 0.92], [0, 0.5, 0.35], 0.35, 0],
	],
	up: [
		[[-1.0, 0.17, 1.12], [0, 0.1, 0.02], 0.28, 0.12],
		[[-0.86, 0.17, 1.22], [0, 0.1, 0.02], 0.28, 0.12],
	],
	loud: [
		[[-0.85, 3.05, 1.95], [0.9, 0.1, -0.95], -0.1, 0.34],
		[[-0.55, 3.35, -0.0 + 1.95], [0.9, 0.1, -1.15], -0.05, 0.34],
	],
	hungry: [
		[[-2.05, 1.7, 0.7], [0.1, 0.1, -0.3], 0.2, 0.28],
		[[-1.05, 0.17, 1.15], [0, 0, 0.0], 0.3, 0.2],
	],
	kind: [
		[[-1.62, 0.14, 0.62], [Math.PI, 0.1, 0.02], 0.12, 0.1],
		[[-0.95, 0.17, 0.98], [0, 0.4, 0.0], 0.15, 0.05],
	],
	huge: [
		[[-1.95, 2.55, 0.8], [0, 0.05, 0.1], 0.24, 0.3],
		[[-0.85, 0.17, 1.3], [0, 0.1, 0.0], 0.28, 0.15],
	],
	ice: [
		[[-1.35, 2.5, 0.95], [0.4, 0.2, -0.85], 0.0, 0.3],
		[[-1.1, 1.9, 0.9], [0.4, 0.4, -0.6], 0.1, 0.25],
	],
	burn: [
		[[-0.8, 3.05, 0.95], [0.3, 0.5, -0.9], 0.35, 0.2],
		[[-0.9, 0.17, 1.3], [0, 0.2, 0.0], 0.4, 0.2],
	],
	wet: [
		[[-0.92, 0.17, 0.98], [0, 0.3, 0.05], 0.35, 0],
		[[-0.8, 0.17, 1.02], [0, 0.4, 0.05], 0.35, 0],
	],
};
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const T = V();
const P = V();
const D = V();
export class Demon extends Giant {
	private at0 = { R: V(), L: V() };
	private rot = { R: V(), L: V() };
	private rise0 = 0;
	private slammed = 0;
	constructor() {
		super(J, model(), DEMON, [0.34, 0.54, 0.86, 1.72, 4.3, 5.2], 3.4, {
			width: 3.2,
			height: 3.4,
			depth: 3,
		});
		this.ready();
	}
	get reaching() {
		return 0.5 * this.k * clamp(this.wear.w.kind) * (this.k < 3 ? 1 : 0);
	}
	protected way(how: string, s: State): Lane | null {
		return how === "tiptoe" && s.size > 1 && s.heart <= 0
			? { z: 1.52, done: 0.5 }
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
		const wake =
			c(Math.max(this.up, loud, hungry, burn, ice, 0.9 * huge)) *
			(1 - deep) *
			(1 - 0.9 * kind);
		const sleep = Math.sin(t * 0.85);
		const breath = Math.sin(t * (0.85 + wake));
		const cry =
			this.act_ === "notice" || this.act_ === "become" || this.act_ === "strain"
				? smooth(0, 0.35, this.at) * (1 - smooth(1.0, 1.9, this.at))
				: 0;
		this.skin.uLamp.value =
			0.24 + 0.76 * smooth(0.3, 0.6, wake) * (1 - wet * 0.5);
		const stand =
			Math.max(
				loud,
				0.75 * burn,
				0.62 * ice,
				0.35 * huge,
				0.45 * hungry,
				0.18 * wake,
			) *
			(1 - kind);
		this.rise0 = stand;
		const drop = -0.3 * this.crouch - 0.1 * iron - 0.12 * kind - 0.08 * deep;
		p.r("root", 0, 0.62 - 0.3 * hungry - 0.22 * kind - 0.25 * huge, 0);
		p.m(
			"hips",
			0.12 * stand - 0.22 * hungry + 0.1 * kind,
			0.4 * stand + drop,
			0,
		).r("hips", 0, 0, 0.1 * hungry - 0.1 * loud);
		p.r(
			"belly",
			0,
			0,
			0.05 * sleep * (1 - wake) +
				0.34 * deep +
				0.22 * hungry +
				0.3 * kind +
				0.12 * wet -
				0.15 * loud -
				0.05 * burn,
		);
		const big = 1 + 0.03 * breath + 0.05 * loud;
		p.b("chest").scale.set(big, big, 1 + 0.02 * breath);
		p.r(
			"chest",
			0,
			0.16 * hungry + 0.1 * huge,
			0.1 * (1 - wake) +
				0.34 * deep +
				0.3 * hungry +
				0.3 * kind +
				0.16 * wet -
				0.36 * loud -
				0.2 * burn -
				0.2 * ice +
				0.04 * wake -
				0.05 * cry,
		);
		if (tiny) {
			p.b("head").scale.setScalar(1 + 0.3 * tiny);
			p.b("mask").scale.setScalar(1 + 0.22 * tiny);
		}
		if (huge) {
			p.b("head").scale.setScalar(1 - 0.1 * huge);
		}
		const y = this.look.x * wake;
		const u = -this.look.y * wake;
		{
			const v = huge * (1 - loud) * (1 - hungry) * (1 - burn);
			p.m("neck", -0.16 * v, 0.62 * v, 0.1 * v);
		}
		this.turn(
			"neck",
			0.02 * Math.sin(t * 0.4),
			y * 0.3 - 0.16 * hungry,
			0.02 * (1 - wake) +
				0.18 * wet +
				0.16 * kind -
				0.2 * loud -
				0.1 * burn -
				0.05 * huge +
				u * 0.3,
		);
		this.turn(
			"head",
			0.1 * wake * Math.sin(t * 0.9) * (1 - loud) + 0.05 * sleep * (1 - wake),
			y * 0.5 - 0.2 * hungry + 0.55 * huge * (1 - loud) * (1 - hungry),
			0.06 * (1 - wake) -
				0.3 * deep +
				0.24 * wet -
				0.42 * kind -
				0.34 * loud -
				0.32 * hungry +
				0.2 * huge * (1 - loud) * (1 - hungry) +
				u * 0.5 -
				0.05 * cry,
		);
		// the mask goes up like a visor. It does not stay on for anything but sleep
		// and kindness
		/*
		 * vast, he keeps it on and looks down through it: from the ground nobody
		 * could see over it
		 */
		const peer = huge * (1 - loud) * (1 - hungry) * (1 - burn);
		const lid =
			c(Math.max(wake * 1.05, 0.1 * cry)) * (1 - kind) * (1 - 0.93 * peer);
		this.turn(
			"mask",
			0,
			0,
			-lid * (2.02 + 0.15 * loud) + 0.02 * sleep * (1 - lid),
		);
		p.m("mask", 0.34 * lid, -0.3 * lid, 0);
		this.turn(
			"jaw",
			0,
			0,
			clamp(
				wake * (0.12 + 0.03 * breath) +
					0.8 * loud * (0.85 + 0.15 * Math.sin(t * 7)) +
					0.55 * hungry * (0.7 + 0.3 * Math.sin(t * 2.1)) +
					0.45 * burn +
					0.42 * ice +
					0.25 * huge +
					0.25 * cry * wake,
				0,
				0.95,
			),
		);
		for (let i = 0; i < 3; i++) {
			this.turn(
				`tag${i}`,
				0.15 * Math.sin(t * 1.4 + i * 2) + 0.2 * loud * Math.sin(t * 9 + i),
				0,
				-0.12 - 0.3 * loud - 0.1 * Math.sin(t * 1.1 + i),
			);
		}
		// ---- the hands
		const S: [string, number][] = [
			["loud", loud],
			["hungry", hungry * (1 - loud)],
			["kind", kind * (1 - loud)],
			["ice", ice],
			["burn", burn * (1 - loud) * (1 - hungry) * (1 - kind)],
			[
				"huge",
				huge * (1 - loud) * (1 - hungry) * (1 - kind) * (1 - ice) * (1 - burn),
			],
			["wet", wet * (1 - loud) * (1 - hungry) * (1 - kind)],
		];
		let sum = 0;
		for (const x of S) {
			sum += x[1];
		}
		S.push(["up", Math.max(0, wake - sum)]);
		sum = 0;
		for (const x of S) {
			sum += x[1];
		}
		S.push(["wet", deep]);
		sum += deep;
		S.push(["sleep", Math.max(0, 1 - sum)]);
		sum = Math.max(1, sum);
		const beat = Math.sin(t * 1.1);
		const e = dt === 0 ? 1 : 1 - Math.exp(-dt * 6 * slow ** 0.5);
		for (const [n, m] of [
			["R", 0],
			["L", 1],
		] as const) {
			T.set(0, 0, 0);
			P.set(0, 0, 0);
			let shut = 0;
			let wide = 0;
			for (const [q, v] of S) {
				if (v <= 0) {
					continue;
				}
				const g = A[q][m];
				T.addScaledVector(D.set(...g[0]), v / sum);
				P.addScaledVector(D.set(...g[1]), v / sum);
				shut += (g[2] * v) / sum;
				wide += (g[3] * v) / sum;
			}
			if (T.y > 0.6) {
				T.y += 0.05 * beat * (m ? -1 : 1);
				shut += 0.06 * Math.sin(t * 1.7 + m);
			}
			T.y += hungry * (m ? 0 : 0.12 * beat);
			T.x -= hungry * (m ? 0 : 0.18 * Math.max(0, beat));
			this.at0[n].lerp(T, e);
			this.rot[n].lerp(P, e);
			for (let i = 0; i < 4; i++) {
				this.turn(
					`f${i}${n}`,
					0,
					(i - 1.5) * wide * (m ? 1 : -1) * 0.75,
					shut * 0.9 - 0.1 + 0.03 * Math.sin(t * 1.3 + i),
				);
				this.turn(`g${i}${n}`, 0, 0, 0.22 + shut * 1.2);
			}
			p.r(`th${n}`, 0, wide * (m ? -1 : 1) * 0.8, shut * 0.5).r(
				`tg${n}`,
				0,
				0,
				shut * 0.6,
			);
		}
		if (this.wear) {
			this.wear.breath +=
				(0.95 * loud * (0.5 + 0.5 * Math.sin(t * 2)) +
					0.45 * hungry +
					0.35 * cry * wake +
					0.25 * (1 - wake) * smooth(0.2, 0.9, sleep) * (1 - kind) -
					this.wear.breath) *
				(1 - Math.exp(-dt * 6));
			this.wear.aim(-1.2 - 0.5 * loud, 0.25 + 0.4 * loud, 0, 0.9);
			this.wear.raise = 0.5 * loud + 0.35 * hungry + 0.3 * burn + 0.2 * cry;
			if (
				loud > 0.5 &&
				this.since.noise !== undefined &&
				this.since.noise > 0.55 &&
				this.since.noise - dt / slow <= 0.55
			) {
				this.play(1);
				this.stamp(0.7, 0, 0);
			}
			void this.slammed;
		}
	}
	protected after() {
		const p = this.p;
		const f = this.rise0;
		const root = p.b("root");
		root.updateMatrix();
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			T.set(
				mix(-0.1, 0.1, f),
				0.16,
				mix(0.5, 0.95, smooth(0, 0.6, f)) * k,
			).applyMatrix4(root.matrix);
			p.reach(
				`leg${n}`,
				`knee${n}`,
				`foot${n}`,
				T,
				P.set(-1, 0.1, 1.5 * k).applyQuaternion(root.quaternion),
				1.2,
			);
			const b = p.b(`foot${n}`);
			up(b, root);
			b.quaternion.multiply(Q.setFromEuler(E.set(0, mix(0.9, 0.2, f) * k, 0)));
		}
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			const a = this.at0[n];
			T.set(a.x, a.y, a.z * k).applyMatrix4(root.matrix);
			p.reach(
				`arm${n}`,
				`fore${n}`,
				`hand${n}`,
				T,
				P.set(
					a.y > 2.7 ? 0.25 : 0.8,
					a.y > 1.5 ? -0.75 : 0.35,
					(a.y > 2.7 ? 1.1 : 0.75) * k,
				).applyQuaternion(root.quaternion),
				1.25,
			);
			const r = this.rot[n];
			const h = p.b(`hand${n}`);
			up(h, root);
			h.quaternion.multiply(
				Q.setFromEuler(E.set(r.x * k, r.y * k, r.z, "YZX")),
			);
		}
	}
}
/** Turned as the root is, whatever it hangs on. */
const up = (b: THREE.Object3D, root: THREE.Object3D) => {
	Q.identity();
	for (let o: THREE.Object3D | null = b.parent; o && o !== root; o = o.parent) {
		Q.premultiply(o.quaternion);
	}
	b.quaternion.copy(Q.invert());
};
