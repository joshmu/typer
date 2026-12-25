// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Somebody asleep. Lying on his back with the crown at x = 0 and the chin at
 * 30, front towards +y, then turned towards the reader by `TURN`. One unit is a
 * metre and a half in the world. Kept apart because it is the one thing in the
 * place: proportions are a real head's (eyes half way, nose a quarter further,
 * mouth at 24 of 30), and it is fine where it matters.
 */
import * as THREE from "three";
import type { Model, V3 } from "../road/kit";
import {
	dice,
	egg,
	lerp,
	melt,
	mix,
	noise,
	rod,
	skin,
	ss,
	strut,
} from "./forms";
import { MAT } from "./surface";

export const TURN = 0.5;
/**
 * The middle of an eye, its half axes; the mouth and a nostril. For whoever
 * opens them.
 */
export const EYE_AT: V3 = [15.1, 10.9, 4.2];
export const EYE_R: V3 = [2.35, 2.45, 2.7];
export const MOUTH: V3 = [24.4, 15.8, 0.2];
export const NOSTRIL: V3 = [22.2, 16.2, 0.9];
type Part = [(x: number, y: number, z: number) => number, number, boolean?];
/** The same on both sides. */
const both = (f: (s: 1 | -1) => Part[]): Part[] => [...f(1), ...f(-1)];
const tube = (p: V3[], r: number, k: number, off = false): Part[] =>
	p.slice(1).map((b, i) => [rod(p[i], b, r), k, off]);
const solid = melt([
	[egg([11, 3.2, 0], [14.2, 12.0, 10.4]), 1],
	[egg([15.2, 6.4, 0], [12.2, 8.2, 8.7]), 3.0],
	...both((s): Part[] => [
		[rod([12.5, 13.5, 1.0 * s], [11.9, 12.6, 5.0 * s], 1.1, 1.0), 1.5],
		[rod([11.9, 12.6, 5.0 * s], [13.4, 9.9, 7.9 * s], 0.95, 0.8), 1.4],
		[egg([18.2, 9.9, 6.0 * s], [3.2, 2.8, 2.5]), 2.4],
		[egg([22.4, 8.6, 4.6 * s], [4.2, 4.0, 3.2]), 2.4],
		[rod([16.5, 2.5, 8.7 * s], [24.2, 4.0, 7.1 * s], 1.9), 2.2],
		[rod([24.2, 4.0, 7.1 * s], [28.8, 10.6, 1.8 * s], 1.9, 1.8), 2.2],
		[egg([10.5, 9.6, 10.6 * s], [3.6, 3.6, 1.9]), 2.4, true],
	]),
	[egg([24.2, 11.0, 0], [3.2, 3.5, 3.7]), 1.6],
	[egg([28.4, 12.2, 0], [1.9, 2.3, 2.3]), 1.4],
	...both((s): Part[] => [
		[egg([14.9, 14.7, 4.25 * s], [2.4, 2.4, 3.1]), 1.2, true],
		[egg([15.1, 10.9, 4.2 * s], [2.35, 2.45, 2.7]), 0.35],
	]),
	// nose
	[rod([13.6, 13.2, 0], [18.8, 15.9, 0], 0.85, 1.05), 1.0],
	[egg([20.3, 16.3, 0], [1.45, 1.4, 1.2]), 0.9],
	...both((s): Part[] => [
		[rod([15.4, 12.4, 1.2 * s], [20.0, 13.6, 1.6 * s], 0.7, 0.95), 1.1],
		[egg([20.7, 14.7, 1.45 * s], [1.15, 1.1, 0.7]), 0.85],
		[egg([21.95, 15.2, 0.85 * s], [0.55, 0.95, 0.4]), 0.18, true],
	]),
	// mouth
	...both((s): Part[] => [
		[rod([23.55, 14.35, 0.35 * s], [24.15, 13.1, 2.7 * s], 0.72, 0.25), 0.3],
		[rod([25.15, 14.2, 0], [24.65, 13.0, 2.5 * s], 0.8, 0.3), 0.32],
	]),
	[egg([26.7, 14.9, 0], [0.7, 1.0, 2.0]), 0.8, true],
	...both((s): Part[] => [
		[egg([16.8, 2.4, 10.3 * s], [3.0, 2.0, 0.75]), 0.6],
		[egg([16.4, 2.7, 11.1 * s], [2.2, 1.25, 0.62]), 0.3, true],
		[egg([16.0, 3.1, 10.8 * s], [1.2, 0.35, 0.5]), 0.25],
	]),
	[rod([25, 0, 0], [46, -2, 0], 6.2, 7.6), 2.4],
]);
/** How far forward the face comes there. */
const front = (x: number, z: number, o = 0): V3 => {
	let y = 20;
	while (y > -2 && solid(x, y, z) > 0.02) {
		y -= Math.max(0.02, solid(x, y, z) * 0.6);
	}
	return [x, y + o, z];
};
/** The line where the lids meet, t from the nose outwards. */
const slit = (t: number): [number, number] => [
	16.55 - 0.86 * ((t - 0.5) * 2) ** 2,
	lerp(1.9, 6.6, t),
];
let made: THREE.BufferGeometry | null = null;
const head = () => {
	if (made) {
		return made;
	}
	const on = (l: [number, number][], s: number) =>
		l.map(([x, z]) => front(x, z * s));
	const lid = Array.from({ length: 8 }, (_, i) => slit(i / 7));
	const fold = lid.map(
		([x, z], i) =>
			[
				x - 2.6 * Math.sin(Math.PI * (0.12 + (0.76 * i) / 7)) - 0.35,
				z * 1.02,
			] as [number, number],
	);
	return (made = skin(
		melt([
			[solid, 1],
			...both((s) => [
				...tube(on(lid, s), 0.15, 0.1, true),
				...tube(on(fold, s), 0.13, 0.3, true),
				...tube(
					on(
						[
							[21.2, 2.7],
							[22.6, 3.4],
							[24.0, 3.9],
						],
						s,
					),
					0.2,
					0.9,
					true,
				),
				...tube(
					on(
						[
							[24.42, 0],
							[24.5, 0.9],
							[24.4, 1.9],
							[24.25, 2.8],
						],
						s,
					),
					0.2,
					0.12,
					true,
				),
				[egg(front(24.2, 3.2 * s), [0.4, 0.5, 0.35]), 0.5, true] as Part,
			]),
			...tube([front(22.4, 0), front(23.0, 0)], 0.22, 0.3, true),
		]),
		[-4, -4, -12.6],
		[42, 18.4, 12.6],
		0.58,
	).rotateX(TURN));
};
const co = Math.cos(TURN);
const si = Math.sin(TURN);
const at = (x: number, y: number, z: number): V3 => [
	x,
	y * co - z * si,
	y * si + z * co,
];
/** A hair as thick as an arm. */
const hair = (
	m: Model,
	p: V3[],
	r: number,
	c: number,
	seg = 3,
	root = false,
) => {
	for (let i = 1; i < p.length; i++) {
		const th = (q: number) =>
			0.14 + 0.86 * Math.min(1, q * 3.2 + (root ? 1 : 0)) * (1 - q ** 2.2);
		strut(
			m,
			at(...p[i - 1]),
			at(...p[i]),
			r * th((i - 1) / (p.length - 1)),
			r * th(i / (p.length - 1)),
			c,
			{ open: true },
			seg,
			false,
		);
	}
};
export const sleeper = (m: Model, tint: number) => {
	m.of(MAT.plaster).raw(head().clone(), tint, {
		open: true,
		paint: (x, y, z) => {
			/*
			 * blood is nearer the surface at the lids, the nose, the lips and the
			 * ears
			 */
			const Y = y * co + z * si;
			const Z = -y * si + z * co;
			const lip =
				ss(
					1.25,
					0.95,
					Math.hypot(
						(x - 24.35) / (1.75 - 0.42 * Math.abs(Z)),
						Math.max(0, Math.abs(Z) - 2.0) * 2,
					),
				) * ss(12.4, 13.0, Y);
			const lid = ss(3.3, 1.8, Math.hypot(x - 15.4, (Math.abs(Z) - 4.2) * 0.8));
			const tip = ss(3.2, 1.0, Math.hypot(x - 20.6, Y - 16.6, Z * 0.8));
			return mix(
				mix(mix(tint, 0xb58f98, lid * 0.5), 0xc4a09e, tip * 0.35),
				0x8f7480,
				lip * 0.62,
			);
		},
	});
	m.of(0);
	const r = dice(3);
	const D = 0x17141c;
	for (const s of [1, -1]) {
		for (let i = 0; i < 29; i++) {
			const t = (i + 0.5) / 29;
			const [x, z] = slit(t);
			const [, y] = front(x, z * s);
			const l =
				(0.9 + 1.2 * Math.sin(Math.PI * (0.1 + 0.78 * t))) * (0.85 + r() * 0.3);
			const f = (t - 0.35) * 1.0 + (r() - 0.5) * 0.18;
			hair(
				m,
				[0, 0.33, 0.66, 1].map(
					(q): V3 => [
						x + l * q * 0.7,
						y + 0.02 + l * (0.7 * q - 0.35 * (1 - q) * q),
						(z + f * q * l) * s,
					],
				),
				0.065,
				D,
				3,
				true,
			);
		}
		for (let i = 0; i < 120; i++) {
			const t = r();
			const z = lerp(1.7, 7.4, t);
			const w = 0.4 * Math.sin(Math.PI * (0.2 + 0.76 * t)) + 0.1;
			const x =
				11.75 -
				1.0 * Math.sin(Math.PI * Math.min(1, t * 0.72)) +
				0.9 * t +
				(r() - 0.5) * 2 * w;
			const l = 0.55 + r() * 0.35;
			const [, y] = front(x, z * s);
			const e = front(x - l * (0.75 - 0.95 * t), (z + l * 0.85) * s, 0.05);
			hair(
				m,
				[
					[x, y - 0.03, z * s],
					[(x + e[0]) / 2 - 0.1, (y + e[1]) / 2 + 0.09, (z + l * 0.5) * s],
					e,
				],
				0.034,
				D,
			);
		}
	}
	/* and hair, drawn back over the crown and down on to the pillow */
	for (let i = 0; i < 180; i++) {
		const a = lerp(-1.6, 1.6, (i + r()) / 180);
		const x0 = 3.6 + 1.9 * Math.abs(a) ** 1.5 + r() * 1.4;
		const R = (x: number, o: number): V3 => {
			let d = 14;
			while (
				d > 0.5 &&
				solid(x, 3.2 + Math.cos(a) * d, Math.sin(a) * d) > 0.02
			) {
				d -= Math.max(
					0.02,
					solid(x, 3.2 + Math.cos(a) * d, Math.sin(a) * d) * 0.5,
				);
			}
			return [x, 3.2 + Math.cos(a) * (d + o), Math.sin(a) * (d + o)];
		};
		const wob = (noise(i * 0.31, 2) - 0.5) * 2;
		const p: V3[] = [
			R(x0, -0.05),
			R(x0 - 1.6, 0.3),
			R(Math.max(-1.6, x0 - 4.6), 0.35 + r() * 0.35),
		];
		const e = p[2];
		p.push(
			[e[0] - 2.4, e[1] - 2.2 + wob, e[2] * 1.08 + wob],
			[e[0] - 3.6 - r() * 2, e[1] - 6.5, e[2] * 1.25 + wob * 2.5],
		);
		hair(m, p, 0.24 + r() * 0.16, mix(D, 0x2c2733, r()), 4);
	}
};
