// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The moon. It broke, and somebody had to put it back, at night, alone, with
 * what there was in the shed. The two halves of the face are not quite in line.
 * And nobody has said yet why it hangs so low.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { Aloft, beam, done, near } from "./bulk";
import type { Lane } from "./giant";
import { hex, mix, stone, V } from "./lay";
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

const C = V(0, 2.62, 0);
const R = 1.95;
/**
 * Which way the crack faces, which way it runs, and which way the face looks.
 */
const N = V(0.36, 0.93, 0.05).normalize();
const RUN = V()
	.crossVectors(N, V(0, 0, 1))
	.normalize();
const LOOK = V(-0.72, 0.06, 0.69).normalize();
const CHUNK: [P3, number][] = [
	[[1.35, 4.62, 0.1], 0.46],
	[[1.92, 4.26, -0.35], 0.36],
	[[1.05, 5.05, -0.3], 0.3],
	[[2.18, 4.8, 0.05], 0.22],
	[[1.62, 5.28, 0.12], 0.16],
];
const LOOSE: P3[] = [
	[-1.9, 0.75, 0.9],
	[0.9, 0.55, 1.25],
	[2.2, 0.95, 0.3],
];
const PEG: P3[] = [
	[-2.75, 0, 0.7],
	[2.65, 0, 0.75],
	[-1.9, 0, -1.9],
	[2.0, 0, -1.8],
];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "moon", at: [C.x, C.y, C.z], up: "root" },
	{ name: "top", at: [1.65, C.y - 0.55, 0], up: "moon" },
	{ name: "bot", at: [1.65, C.y - 0.65, 0], up: "moon" },
	...CHUNK.map(([p], i): Joint => ({ name: `chunk${i}`, at: p, up: "top" })),
	...LOOSE.map((p, i): Joint => ({ name: `loose${i}`, at: p, up: "root" })),
];
export const MOON: Nature = {
	noun: "moon",
	state: { size: 2, heat: -1, noise: 0, heart: 0, body: 0, water: 0 },
	kg: 210000,
	plates: 420,
	folds: 420,
	/*
	 * it has only just stopped: what it broke through on the way has frozen
	 * behind it, like the tail of a comet
	 */
	ice: {
		bare: true,
		wind: [1.0, 0.42, -0.12],
		gap: 0.082,
		long: [0.1, 0.86],
		from: (x, y, _z, nx, ny) =>
			nx * 0.9 + ny * 0.42 > 0.62 && x > -0.4 && y > 1.2,
		mound: 0.45,
		drops: 0.7,
	},
	grain: 44,
	chains: [
		{ name: "halves", joints: ["top", "bot"], stiff: 46, damp: 0.42 },
		{
			name: "pieces",
			joints: CHUNK.map((_, i) => `chunk${i}`),
			stiff: 16,
			damp: 0.3,
		},
		{ name: "hang", joints: ["moon"], stiff: 14, damp: 0.6 },
	],
	soles: [
		{ bone: "bot", at: [-0.3, C.y - R, 0.2], half: [0.6, 0.6] },
		{ bone: "bot", at: [0.4, C.y - R + 0.02, -0.2], half: [0.6, 0.6] },
	],
	mouth: { bone: "bot", at: [-1.4, 2.0, 1.3], dir: [-0.7, 0, 0.7] },
};
const PALE = 0xd9d6c8;
const SEA = 0x8d8e8c;
const DEEP = 0x2b3036;
const IRON = 0x3b3431;
interface Raw {
	solid(
		b: string,
		k: number,
		cut: boolean,
		lo: P3,
		hi: P3,
		d: (x: number, y: number, z: number) => number,
	): unknown;
}
/** How far off the crack a place is, + above it. */
const saw = (x: number) => {
	const f = x - Math.floor(x);
	return f < 0.5 ? f * 2 : 2 - f * 2;
};
const crack = (x: number, y: number, z: number) => {
	const px = x - C.x;
	const py = y - C.y;
	const pz = z - C.z;
	const t = px * RUN.x + py * RUN.y + pz * RUN.z;
	return (
		px * N.x +
		py * N.y +
		pz * N.z +
		0.3 * (saw(t * 0.62 + pz * 0.27 + 0.2) - 0.5) +
		0.16 * (saw(t * 1.7 - pz * 0.8) - 0.5) +
		0.09 * (saw(pz * 1.9 + t * 0.5) - 0.5)
	);
};
const wide = (x: number, y: number, z: number) =>
	0.04 +
	0.085 * smooth(1.4, -1.8, (x - C.x) * RUN.x + (y - C.y) * RUN.y) +
	0.02 * Math.sin(z * 5);
function model(): THREE.BufferGeometry {
	return shaped("moon", () => {
		const s = new Sculpt(J);
		const rnd = rng(1069);
		const raw = s as unknown as Raw;
		// ---- the ground it is made of, and everything that has hit it
		const pits: { d: THREE.Vector3; a: number; h: number }[] = [];
		for (let i = 0; i < 46; i++) {
			const y = 1 - (2 * (i + 0.5)) / 46;
			const r = Math.sqrt(1 - y * y);
			const a = i * 2.39996 + rnd() * 0.5;
			const d = V(Math.cos(a) * r, y, Math.sin(a) * r);
			const big = i % 6 === 0;
			const off = d.angleTo(LOOK);
			pits.push({
				d,
				a: (big ? 0.3 : 0.09 + 0.12 * rnd()) * (off < 0.75 ? 0.62 : 1),
				h: big ? 0.13 : 0.06,
			});
		}
		pits.push({
			d: V()
				.copy(LOOK)
				.applyAxisAngle(V(0, 1, 0), -0.36)
				.add(V(0, 0.32, 0))
				.normalize(),
			a: 0.27,
			h: 0.24,
		});
		const box: [P3, P3] = [
			[C.x - R - 0.3, C.y - R - 0.3, C.z - R - 0.3],
			[C.x + R + 0.3, C.y + R + 0.3, C.z + R + 0.3],
		];
		const ball = (x: number, y: number, z: number) => {
			const px = x - C.x;
			const py = y - C.y;
			const pz = z - C.z;
			const r = Math.sqrt(px * px + py * py + pz * pz) || 1e-6;
			if (r < R - 0.55 || r > R + 0.55) {
				return r - R;
			}
			let h = 0;
			if (r > 1.3) {
				const ux = px / r;
				const uy = py / r;
				const uz = pz / r;
				for (const q of pits) {
					const c = ux * q.d.x + uy * q.d.y + uz * q.d.z;
					if (c < 0.86) {
						continue;
					}
					const t = Math.sqrt(2 * (1 - c)) / q.a;
					if (t < 1.6) {
						h +=
							t < 1 ? q.h * (t * t * 1.35 - 1) : (q.h * 0.35 * (1.6 - t)) / 0.6;
					}
				}
				h +=
					0.025 *
					Math.sin(ux * 7 + 1) *
					Math.sin(uy * 8) *
					Math.sin(uz * 7 + 2);
			}
			return r - (R + h);
		};
		/**
		 * A place on the face: so far to its left, so far up, so far out. `half`:
		 * the lower one was put back a little round.
		 */
		const SIDE = V(0, 1, 0).cross(LOOK).normalize();
		const UPF = V().crossVectors(LOOK, SIDE);
		const at = (a: number, b: number, o: number, half = 0): P3 => {
			const c = Math.cos(half * -0.3);
			const n = Math.sin(half * -0.3);
			const a1 = a * c - b * n + half * 0.17;
			const b1 = a * n + b * c - half * 0.02;
			const d = V()
				.copy(LOOK)
				.multiplyScalar(Math.cos(a1) * Math.cos(b1))
				.addScaledVector(SIDE, Math.sin(a1) * Math.cos(b1))
				.addScaledVector(UPF, Math.sin(b1));
			return [C.x + d.x * (R + o), C.y + d.y * (R + o), C.z + d.z * (R + o)];
		};
		const half = (b: "top" | "bot", up: 1 | -1) => {
			s.of(M.cloth, PALE);
			raw.solid(b, 0.02, false, box[0], box[1], ball);
			const h = b === "bot" ? 1 : 0;
			const K1 = 0.16;
			if (b === "top") {
				s.rod(b, at(-0.1, 0.27, 0.02), at(-0.36, 0.36, 0.05), 0.12, 0.15, K1)
					.rod(b, at(-0.36, 0.36, 0.05), at(-0.6, 0.24, -0.06), 0.15, 0.1, K1)
					.rod(b, at(0.1, 0.27, 0.02), at(0.36, 0.4, 0.05), 0.12, 0.15, K1)
					.rod(b, at(0.36, 0.4, 0.05), at(0.62, 0.28, -0.06), 0.15, 0.1, K1)
					.rod(b, at(0, 0.36, -0.04), at(0, -0.02, 0.14), 0.12, 0.17, K1);
				/* one eye is shut, and where the other was there is a hole */
				s.egg(b, at(0.32, 0.17, -0.1), [0.24, 0.2, 0.27], [0, 0, 0], 0.08)
					.rod(
						b,
						at(0.13, 0.085, 0.11),
						at(0.33, 0.055, 0.155),
						0.034,
						0.04,
						0.05,
						true,
					)
					.rod(
						b,
						at(0.33, 0.055, 0.155),
						at(0.51, 0.11, 0.09),
						0.04,
						0.028,
						0.05,
						true,
					);
				for (let i = 0; i < 2; i++) {
					s.rod(
						b,
						at(-0.26, 0.6 + i * 0.1, 0.015),
						at(0.24, 0.62 + i * 0.09, 0.015),
						0.02,
						0.02,
						0.06,
						true,
					);
				}
			} else {
				s.rod(b, at(0, 0.1, 0.1, h), at(0, -0.13, 0.27, h), 0.16, 0.2, K1)
					.egg(b, at(-0.1, -0.14, 0.1, h), [0.13, 0.11, 0.13], [0, 0, 0], 0.08)
					.egg(b, at(0.1, -0.14, 0.1, h), [0.13, 0.11, 0.13], [0, 0, 0], 0.08)
					.rod(
						b,
						at(-0.4, -0.02, 0.0, h),
						at(-0.42, -0.3, -0.02, h),
						0.17,
						0.15,
						0.24,
					)
					.rod(
						b,
						at(0.4, -0.02, 0.0, h),
						at(0.42, -0.3, -0.02, h),
						0.17,
						0.15,
						0.24,
					);
				/* a mouth pressed shut */
				s.rod(
					b,
					at(-0.24, -0.35, 0.01, h),
					at(0, -0.31, 0.11, h),
					0.075,
					0.1,
					0.08,
				)
					.rod(
						b,
						at(0, -0.31, 0.11, h),
						at(0.24, -0.35, 0.01, h),
						0.1,
						0.075,
						0.08,
					)
					.rod(
						b,
						at(-0.18, -0.45, 0.03, h),
						at(0.18, -0.45, 0.03, h),
						0.1,
						0.1,
						0.08,
					)
					.rod(
						b,
						at(-0.27, -0.405, 0.07, h),
						at(0, -0.375, 0.2, h),
						0.034,
						0.042,
						0.05,
						true,
					)
					.rod(
						b,
						at(0, -0.375, 0.2, h),
						at(0.27, -0.405, 0.07, h),
						0.042,
						0.034,
						0.05,
						true,
					)
					.egg(b, at(0, -0.66, 0.01, h), [0.26, 0.19, 0.26], [0, 0, 0], K1)
					.rod(
						b,
						at(-0.2, -0.17, 0.09, h),
						at(-0.31, -0.37, 0.05, h),
						0.022,
						0.022,
						0.08,
						true,
					)
					.rod(
						b,
						at(0.2, -0.17, 0.09, h),
						at(0.31, -0.37, 0.05, h),
						0.022,
						0.022,
						0.08,
						true,
					);
			}
			raw.solid(
				b,
				0.012,
				true,
				[box[0][0] - 1, box[0][1] - 1, box[0][2] - 1],
				[box[1][0] + 1, box[1][1] + 1, box[1][2] + 1],
				(x, y, z) => {
					const f = ((x - C.x) * N.x + (y - C.y) * N.y + (z - C.z) * N.z) * up;
					return f > 0.75
						? 0.5
						: f < -0.75
							? -0.5
							: (crack(x, y, z) * up - wide(x, y, z)) * 0.8;
				},
			);
			/* hollow, or near enough: the light has to be somewhere */
			s.egg(b, [C.x, C.y, C.z], [1.12, 1.12, 1.12], [0, 0, 0], 0.05, true);
			if (up > 0) {
				s.egg(
					b,
					[1.62, 4.55, -0.05],
					[0.8, 0.78, 0.95],
					[0, 0, 0.2],
					0.03,
					true,
				).egg(b, [1.05, 4.95, -0.3], [0.52, 0.45, 0.6], [0, 0, 0], 0.03, true);
			}
			s.skin(0.076, () => V(0, 1, 0), 0, 0.05, 0.2);
		};
		half("top", 1);
		half("bot", -1);
		const lines: [THREE.Vector3, THREE.Vector3, number][] = (
			[
				[[0.13, 0.085, 0.11], [0.33, 0.055, 0.155], 0.05, 0],
				[[0.33, 0.055, 0.155], [0.51, 0.11, 0.09], 0.045, 0],
				[[-0.27, -0.405, 0.07], [0, -0.375, 0.2], 0.05, 1],
				[[0, -0.375, 0.2], [0.27, -0.405, 0.07], 0.05, 1],
				[[0.1, 0.21, 0.02], [0.36, 0.31, 0.03], 0.05, 0],
				[[-0.1, 0.21, 0.02], [-0.36, 0.28, 0.03], 0.05, 0],
				[[0.13, -0.19, 0.05], [0.3, -0.36, 0.05], 0.04, 1],
				[[-0.13, -0.19, 0.05], [-0.3, -0.36, 0.05], 0.04, 1],
			] as const
		).map(([a, b, r, h]) => [
			V(...at(...(a as unknown as [number, number, number]), h)),
			V(...at(...(b as unknown as [number, number, number]), h)),
			r,
		]);
		const ab = V();
		const ap = V();
		const inked = (p: THREE.Vector3) => {
			let k = 0;
			for (const [a, b, r] of lines) {
				ab.subVectors(b, a);
				ap.subVectors(p, a);
				const t = clamp(ap.dot(ab) / ab.lengthSq());
				const d2 = ap.addScaledVector(ab, -t).lengthSq();
				if (d2 < r * r * 6) {
					k = Math.max(k, Math.min(1, 1.6 * Math.exp(-d2 / (r * r * 1.7))));
				}
			}
			return k;
		};
		s.paint((p, n, c) => {
			const x = p.x - C.x;
			const y = p.y - C.y;
			const z = p.z - C.z;
			const r = Math.sqrt(x * x + y * y + z * z);
			if (r > 2.4) {
				return;
			}
			if (
				r < R - 0.42 ||
				((n.x * x + n.y * y + n.z * z) / r < 0.25 && r < R - 0.1)
			) {
				c.copy(hex(DEEP)).lerp(hex(0x7fb9d6), 0.55 * smooth(1.75, 1.2, r));
				return;
			}
			const sea = smooth(
				0.52,
				0.62,
				0.5 +
					0.3 * Math.sin(x * 1.7 + 2) * Math.sin(y * 1.9 + 0.6) +
					0.26 * Math.sin(z * 2.3 + x * 1.2) +
					0.08 * Math.sin(y * 7 + z * 5),
			);
			c.lerp(hex(SEA), sea * 0.66);
			c.multiplyScalar(0.92 + 0.1 * Math.sin(x * 11 + y * 7) * Math.sin(z * 9));
			c.lerp(hex(DEEP), 0.92 * inked(p));
			c.lerp(
				hex(DEEP),
				0.6 * smooth(0.14, 0.02, Math.abs(crack(p.x, p.y, p.z))),
			);
		});
		// ---- the light that was in it, and still is
		{
			s.as(K.body, 0.12);
			const L: [number, number][] = [
				[0, -0.62],
				[0.34, -0.52],
				[0.6, -0.2],
				[0.62, 0.18],
				[0.38, 0.5],
				[0, 0.62],
			];
			s.of(M.lamp, 0xa9dcf2).lathe("moon", [C.x - 0.1, C.y, C.z], L, 12, {
				wob: 0.09,
			});
			const f = V(...at(-0.3, 0.13, -0.24));
			s.as(K.body, 0.55).of(M.lamp, 0xcdeeff);
			const o = f.clone().sub(C).normalize();
			const a = V(0, 1, 0).cross(o).normalize();
			const b = V().crossVectors(o, a);
			s.face(
				"top",
				Array.from({ length: 10 }, (_, i) =>
					f
						.clone()
						.addScaledVector(a, Math.cos(i * 0.628) * 0.085)
						.addScaledVector(b, Math.sin(i * 0.628) * 0.085),
				),
				1.6,
				o,
			);
			s.as(K.body);
		}
		// ---- the pieces that were left over
		for (const [i, [p, r]] of CHUNK.entries()) {
			s.of(M.cloth, i % 2 ? 0x908c80 : PALE);
			stone(
				s,
				`chunk${i}`,
				p,
				[r * 1.7, r * 1.2, r * 1.4],
				[rnd() * 3, rnd() * 3, rnd()],
				rnd,
				0.5,
			);
			stone(
				s,
				`chunk${i}`,
				[p[0] + r * 0.25, p[1] - r * 0.2, p[2] + r * 0.1],
				[r * 1.2, r * 1.3, r * 1.1],
				[rnd() * 3, rnd() * 3, rnd()],
				rnd,
				0.5,
			);
		}
		// ---- the mending. Staples over the crack, nails wherever a nail would
		// hold
		const on = (d: THREE.Vector3) => {
			const q = d.clone().normalize();
			const P = C.clone().addScaledVector(
				q,
				R - ball(C.x + q.x * R, C.y + q.y * R, C.z + q.z * R),
			);
			return P;
		};
		const seam = (a: number) => {
			/* where the crack comes out, going round */
			const e = RUN.clone()
				.multiplyScalar(Math.cos(a))
				.addScaledVector(V().crossVectors(RUN, N), Math.sin(a));
			let lo = -0.6;
			let hi = 0.6;
			for (let i = 0; i < 22; i++) {
				const m = (lo + hi) / 2;
				const q = e
					.clone()
					.addScaledVector(N, m)
					.normalize()
					.multiplyScalar(R)
					.add(C);
				if (crack(q.x, q.y, q.z) > 0) {
					hi = m;
				} else {
					lo = m;
				}
			}
			return e.addScaledVector(N, (lo + hi) / 2).normalize();
		};
		for (const [i, a] of [
			0.12, 0.52, 0.86, 1.28, 1.7, 2.1, 2.62, -0.35, -1.0, -1.9,
		].entries()) {
			const d = seam(a);
			const w = 0.16 + 0.05 * rnd();
			const tilt = (rnd() - 0.5) * 0.1;
			const sd = V().crossVectors(d, N).normalize();
			const u = on(d.clone().addScaledVector(N, w).addScaledVector(sd, tilt));
			const l = on(d.clone().addScaledVector(N, -w).addScaledVector(sd, -tilt));
			const o = d.clone();
			s.of(M.iron, i % 3 ? IRON : 0x5a3a28);
			const U = u.clone().addScaledVector(o, 0.1);
			const L1 = l.clone().addScaledVector(o, 0.1);
			s.tube(
				(t) => {
					const f = smooth(0.25, 0.75, t);
					return [
						[s.bone("top"), 1 - f + 0.0001],
						[s.bone("bot"), f + 0.0001],
					];
				},
				[
					u.clone().addScaledVector(o, -0.1),
					U,
					U.clone().lerp(L1, 0.5).addScaledVector(o, 0.015),
					L1,
					l.clone().addScaledVector(o, -0.1),
				],
				[0.036, 0.046, 0.046, 0.046, 0.036],
				5,
				true,
			);
		}
		const nail = (
			b: string,
			d: THREE.Vector3,
			lean: THREE.Vector3,
			l: number,
			r: number,
		) => {
			const p = on(d);
			const e = p.clone().addScaledVector(d.clone().add(lean).normalize(), l);
			const q = e.clone().sub(p).normalize();
			s.of(M.iron, IRON).bar(
				b,
				[p.x - q.x * 0.1, p.y - q.y * 0.1, p.z - q.z * 0.1],
				[e.x, e.y, e.z],
				r,
				r,
				6,
			);
			s.of(M.iron, 0x6a4a34).bar(
				b,
				[e.x, e.y, e.z],
				[e.x + q.x * r * 1.0, e.y + q.y * r * 1.0, e.z + q.z * r * 1.0],
				r * 2.7,
				r * 2.3,
				8,
			);
		};
		for (const [x, y, z, l, r] of [
			[-0.55, 0.85, 0.35, 0.42, 0.04],
			[-0.25, 1, 0.1, 0.58, 0.046],
			[0.1, 1, 0.42, 0.34, 0.036],
			[-0.9, 0.62, 0.1, 0.5, 0.042],
			[0.95, 0.1, 0.45, 0.46, 0.042],
			[0.72, -0.35, 0.72, 0.3, 0.036],
			[-0.98, -0.18, 0.1, 0.44, 0.042],
			[0.85, -0.55, 0.1, 0.5, 0.044],
			[0.25, 0.6, 0.8, 0.26, 0.034],
			[-0.6, -0.72, 0.4, 0.36, 0.04],
		] as const) {
			const d = V(x, y, z).normalize();
			const w = C.clone().addScaledVector(d, R);
			nail(
				crack(w.x, w.y, w.z) > 0 ? "top" : "bot",
				d,
				V((rnd() - 0.5) * 0.35, (rnd() - 0.5) * 0.35, (rnd() - 0.5) * 0.35),
				l,
				r,
			);
		}
		// ---- four chains, to four pegs, so that it stays down
		for (const [i, g] of PEG.entries()) {
			const d = V(g[0] * 0.55, -1.05, g[2] * 0.75).normalize();
			const p = on(d);
			const e = V(g[0], 0.3, g[2]);
			s.of(M.iron, IRON);
			{
				const o = d.clone();
				const a = V(0, 1, 0).cross(o).normalize();
				const b = V().crossVectors(o, a);
				const l = Array.from({ length: 9 }, (_, q) =>
					p
						.clone()
						.addScaledVector(o, 0.05)
						.addScaledVector(a, Math.cos(q * 0.785) * 0.13)
						.addScaledVector(b, Math.sin(q * 0.785) * 0.13),
				);
				s.tube(
					"bot",
					l,
					l.map(() => 0.034),
					5,
				);
				s.bar(
					"bot",
					[p.x - o.x * 0.05, p.y - o.y * 0.05, p.z - o.z * 0.05],
					[p.x + o.x * 0.05, p.y + o.y * 0.05, p.z + o.z * 0.05],
					0.2,
					0.18,
					8,
				);
			}
			const n = 12;
			for (let q = 0; q < n; q++) {
				const t0 = q / n;
				const t1 = (q + 1.28) / n;
				const a = p.clone().lerp(e, t0);
				const b = p.clone().lerp(e, Math.min(1, t1));
				const w = (t: number): [number, number][] => [
					[s.bone("bot"), 1 - t + 0.0001],
					[s.bone("root"), t + 0.0001],
				];
				const dir = b.clone().sub(a).normalize();
				const x = V(0, 1, 0).cross(dir).normalize();
				const y = V().crossVectors(dir, x);
				const u = q % 2 ? x : y;
				s.of(M.iron, q % 3 ? IRON : 0x574237);
				for (const k of [1, -1]) {
					const m = a
						.clone()
						.lerp(b, 0.5)
						.addScaledVector(u, 0.062 * k);
					s.tube(
						(t) => w(mix(t0, Math.min(1, t1), t)),
						[a, m, b],
						[0.022, 0.026, 0.022],
						4,
					);
				}
			}
			s.of(M.iron, 0x55463a);
			const lean = V(g[0], 0, g[2]).normalize().multiplyScalar(0.45);
			s.bar(
				"root",
				[g[0] - lean.x * 0.2, -0.2, g[2] - lean.z * 0.2],
				[g[0] + lean.x * 0.3, 0.5, g[2] + lean.z * 0.3],
				0.055,
				0.075,
				7,
			).bar(
				"root",
				[g[0] + lean.x * 0.3, 0.5, g[2] + lean.z * 0.3],
				[g[0] + lean.x * 0.36, 0.56, g[2] + lean.z * 0.36],
				0.125,
				0.11,
				8,
			);
			s.of(M.concrete, 0x6a655a);
			for (let q = 0; q < 4; q++) {
				stone(
					s,
					"root",
					[g[0] + (rnd() - 0.5) * 0.6, 0.02, g[2] + (rnd() - 0.5) * 0.6],
					[0.22 + 0.2 * rnd(), 0.16, 0.24],
					[rnd(), rnd() * 3, rnd()],
					rnd,
					0.4,
				);
			}
			void i;
		}
		// ---- it is near enough that small things have stopped being sure which
		// way is down
		for (const [i, c] of LOOSE.entries()) {
			const b = `loose${i}`;
			for (let q = 0; q < 6; q++) {
				const p: P3 = [
					c[0] + (rnd() - 0.5) * 1.1,
					c[1] + (rnd() - 0.5) * 0.7,
					c[2] + (rnd() - 0.5) * 0.7,
				];
				const r = 0.05 + 0.1 * rnd();
				s.of(M.concrete, 0x77705f);
				stone(
					s,
					b,
					p,
					[r * 1.6, r, r * 1.3],
					[rnd() * 3, rnd() * 3, rnd()],
					rnd,
					0.4,
				);
			}
			s.of(M.wood, 0x4b3c2c);
			if (i === 0) {
				beam(
					s,
					b,
					V(c[0] - 0.3, c[1] + 0.1, c[2]),
					V(c[0] + 0.35, c[1] + 0.32, c[2] + 0.1),
					0.07,
				);
				beam(
					s,
					b,
					V(c[0] - 0.1, c[1] - 0.12, c[2]),
					V(c[0] - 0.02, c[1] + 0.48, c[2] + 0.02),
					0.075,
				);
			}
			if (i === 1) {
				beam(
					s,
					b,
					V(c[0] - 0.25, c[1], c[2] + 0.1),
					V(c[0] + 0.25, c[1] + 0.14, c[2] + 0.1),
					0.24,
					0.035,
				);
				for (const x of [-0.2, 0.2]) {
					beam(
						s,
						b,
						V(c[0] + x, c[1] - 0.02 + x * 0.28, c[2] + 0.1),
						V(c[0] + x + 0.06, c[1] - 0.24 + x * 0.28, c[2] + 0.1),
						0.035,
					);
				}
			}
		}
		void near;
		return done(s, 26000);
	});
}
export class Moon extends Aloft {
	private bit = false;
	private lift = 0;
	constructor() {
		super(J, model(), MOON, [0.3, 0.46, 0.76, 1.3, 2.25, 3.4], 4.7, {
			width: 5.6,
			height: 5.4,
			depth: 4.2,
		});
		this.ready();
	}
	protected way(how: string, s: State): Lane | null {
		return s.body < 0 || s.size < 0 || how === "through"
			? null
			: { z: 1.42, done: 0.4 };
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
		const huge = c(w.huge * 2) * (1 - loud);
		const iron = c(w.iron);
		const deep = c(w.asleep) * (1 - loud);
		const cry =
			this.act_ === "notice" || this.act_ === "become" || this.act_ === "strain"
				? smooth(0, 0.4, this.at) * (1 - smooth(0.9, 1.8, this.at))
				: 0;
		const wake = 1 - deep;
		{
			const to = this.passing === 1 ? 1 : 0;
			this.lift += (to - this.lift) * (dt ? 1 - Math.exp(-dt * 2.4) : 1);
		}
		const bob = Math.sin(t * 0.5);
		const bite = hungry * smooth(-0.2, 0.9, Math.cos(t * 1.7));
		this.skin.uLamp.value =
			0.3 +
			0.7 * Math.max(loud, hungry, 0.8 * huge, 0.7 * burn, cry) * wake -
			0.3 * deep;
		const y =
			0.09 * bob * wake -
			0.6 * deep -
			0.3 * kind -
			0.34 * hungry * (1 - 0.3 * bite) -
			0.64 * iron -
			0.3 * ice +
			0.42 * loud +
			0.4 * this.lift +
			0.25 * huge -
			0.18 * wet -
			0.25 * this.crouch;
		p.m("moon", -0.22 * hungry * (1 - bite) - 0.05 * deep, y, 0);
		this.turn(
			"moon",
			0.05 * Math.sin(t * 0.37) * wake + 0.1 * deep,
			this.look.x * 0.3 * wake - 0.12 * kind + 0.35 * deep,
			0.05 * Math.sin(t * 0.43) * wake +
				0.24 * hungry -
				0.3 * deep +
				0.12 * kind -
				0.1 * loud +
				0.08 * huge,
		);
		// it opens along the crack, on the side that is not nailed so well
		const open = clamp(
			0.06 * wake +
				0.012 * bob * wake +
				0.42 * loud * (0.86 + 0.14 * Math.sin(t * 5.3)) +
				0.4 * hungry * (1 - bite) +
				0.16 * huge +
				0.2 * burn +
				0.16 * cry -
				0.09 * kind,
			-0.03,
			0.6,
		);
		this.turn("top", 0.06 * loud, 0, -open * 0.62);
		this.turn("bot", -0.04 * loud, 0, open * 0.55);
		p.m("top", 0, 0.16 * loud + 0.05 * open, 0);
		CHUNK.forEach((_, i) => {
			const a = 0.05 + 0.03 * i;
			const out =
				0.34 * loud +
				0.1 * huge +
				0.16 * cry -
				0.16 * kind -
				0.22 * deep -
				0.6 * iron;
			p.m(
				`chunk${i}`,
				(0.4 + 0.25 * i) * out + a * Math.sin(t * 0.6 + i * 1.9) * wake,
				(0.7 + 0.15 * i) * out + a * Math.sin(t * 0.47 + i * 2.7) * wake,
				0.4 * out * (i % 2 ? -1 : 1),
			);
			this.turn(
				`chunk${i}`,
				0.25 * Math.sin(t * 0.31 + i),
				0.4 * Math.sin(t * 0.23 + i * 2),
				0.25 * Math.sin(t * 0.37 + i * 1.3),
			);
		});
		LOOSE.forEach((q, i) => {
			const down = Math.max(deep, iron, 0.6 * kind);
			p.m(
				`loose${i}`,
				0.05 * Math.sin(t * 0.4 + i),
				(0.16 * Math.sin(t * 0.52 + i * 2.2) + 0.3 * (loud + huge) + 0.15) *
					(1 - down) -
					(q[1] - 0.22) * down,
				0,
			).r(
				`loose${i}`,
				0.25 * Math.sin(t * 0.33 + i) * (1 - down),
				0.3 * Math.sin(t * 0.21 + i),
				0.25 * Math.sin(t * 0.27 + i * 2) * (1 - down),
			);
		});
		if (this.wear) {
			this.wear.breath +=
				(0.75 * loud * (0.5 + 0.5 * Math.sin(t * 2.3)) +
					0.4 * hungry * (1 - bite) +
					0.2 * cry -
					this.wear.breath) *
				(1 - Math.exp(-dt * 5));
			this.wear.aim(-1.0, 0.1, 1.0, 0.7);
			if (bite > 0.9 && !this.bit) {
				this.bit = true;
				this.play(0.6);
			}
			if (bite < 0.3) {
				this.bit = false;
			}
			if (
				loud > 0.5 &&
				this.since.noise !== undefined &&
				this.since.noise > 0.6 &&
				this.since.noise - dt / slow <= 0.6
			) {
				this.play(1);
				this.stamp(0.8, 0, 0.6);
			}
		}
	}
}
