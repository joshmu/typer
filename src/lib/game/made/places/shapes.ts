// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What stands in the eight places. Only shapes, what they are made of, how they
 * move and how often they stand; the light is somebody else's. Sizes are
 * metres. A `Sight` stands on the land and comes by; a `Far` is too large for
 * that: it goes along with the rider, a little slower than he does, and comes
 * round again.
 */
import * as THREE from "three";
import type { Model, V3 } from "../road/kit";
import type { Sight } from "../stage/scenery";
import {
	chain,
	clamp,
	cut,
	dice,
	egg,
	lerp,
	melt,
	mix,
	noise,
	rod,
	sheet,
	skin,
	ss,
	strut,
} from "./forms";
import { sleeper } from "./sleeper";
import { MAT } from "./surface";

export interface Far {
	name: string;
	model: (m: Model) => void;
	/** From the road, with nothing said about the ground. */
	at: V3;
	/** How much of his way it goes with him: 1 is infinitely far. */
	follow: number;
	/** Where the next one is; 0 if there is only one. */
	every: number;
	yaw?: number;
	size?: number;
	shadow?: boolean;
	/** Turns about the rider instead of passing: the radius of the ring. */
	ring?: number;
	does?: 5;
}
const TAU = Math.PI * 2;
const S = (k: Omit<Sight, "z"> & { z: [number, number] }): Sight => k as Sight;

// ================================================================ the harbour
const HULL = 0x24383a;
const OXIDE = 0x5a3626;
const DECK = 0x8b9890;
/**
 * A ship, sixty metres and more from end to end, bow towards +x. It sits on y =
 * 0.
 */
export function ship(m: Model, L = 78, B = 7.5, H = 17, house = true) {
	const w = (t: number) => {
		const f = t < 0.14 ? 0.72 + 2 * t : 1;
		const b =
			t > 0.66 ? Math.max(0, 1 - ((t - 0.66) / 0.34) ** 1.9) ** 0.85 : 1;
		return B * f * b;
	};
	const deck = (t: number) =>
		H * (1 + 0.24 * ss(0.62, 1, t) + 0.05 * ss(0.2, 0, t));
	const bow = (t: number) => ss(0.66, 1, t);
	const side = (t: number, g: number): V3 => {
		const s = Math.abs(g);
		const sg = Math.sign(g);
		const x = lerp(-L / 2, L / 2, t);
		if (s < 0.34) {
			return [
				x + ss(0.13, 0, t) * H * 0.75,
				0,
				sg * w(t) * 0.8 * (s / 0.34) * (1 - 0.6 * bow(t)),
			];
		}
		const v = (s - 0.34) / 0.66;
		const flare = lerp(
			0.82 + 0.18 * Math.min(1, v * 5),
			0.18 + 0.95 * v ** 1.3,
			bow(t),
		);
		return [
			x +
				bow(t) ** 3 * v * H * 0.42 +
				ss(0.13, 0, t) * (1 - v) ** 1.6 * H * 0.75,
			v * deck(t),
			sg * (w(t) * flare + 0.12),
		];
	};
	m.of(MAT.plate).raw(
		sheet(44, 34, (u, v) => side(u, v * 2 - 1)),
		HULL,
		{
			paint: (_x, y) =>
				y < H * 0.4
					? mix(OXIDE, 0x33231d, y / H)
					: y < H * 0.425
						? 0xb9b39c
						: HULL,
			open: true,
		},
	);
	m.raw(
		sheet(
			30,
			2,
			(u, v) => {
				const p = side(u, 1);
				return [p[0], p[1] - 0.9, p[2] * (1 - 2 * v)];
			},
			true,
		),
		0x4a4a40,
		{ open: true },
	);
	m.raw(
		sheet(2, 6, (u, v) => {
			const p = side(0, 0.34 + 0.66 * v);
			return [p[0], p[1], p[2] * (1 - 2 * u)];
		}),
		HULL,
		{ open: true },
	);
	/* the anchor, still in its pipe, and the stain of it */
	for (const s of [-1, 1]) {
		m.box(
			1.5,
			0.5,
			0.5,
			0x1a1f1f,
			{ at: [L * 0.42, H * 0.86, s * 2.5], rot: [0, 0, 0.2], open: true },
			0.12,
		).box(
			0.45,
			2.4,
			0.45,
			0x1a1f1f,
			{ at: [L * 0.42, H * 0.8, s * 2.6], open: true },
			0.1,
		);
	}
	m.of(0);
	for (let i = 0; i < 26; i++) {
		const t = 0.16 + i * 0.027;
		for (const sg of [-1, 1]) {
			const p = side(t, sg * 0.9);
			m.slab(0.62, 0.62, 0.16, i % 7 === 3 ? 0xd9c48a : 0x0c1314, {
				at: [p[0], p[1], p[2] + sg * 0.02],
				glow: i % 7 === 3 ? 0.5 : 0,
			});
		}
	}
	m.of(MAT.plate).box(
		3.0,
		H * 0.52,
		0.5,
		0x3f2c24,
		{ at: [-L / 2 + H * 0.36, H * 0.24, 0], open: true },
		0.1,
	);
	m.of(MAT.iron);
	for (let i = 0; i < 4; i++) {
		const a = i * 1.571 + 0.4;
		m.box(
			0.35,
			H * 0.2,
			1.3,
			0x6b4a26,
			{
				at: [
					-L / 2 + H * 0.6,
					H * 0.2 + Math.cos(a) * H * 0.11,
					Math.sin(a) * H * 0.11,
				],
				rot: [a, 0.5, 0],
				open: true,
			},
			0.08,
		);
	}
	if (!house) {
		return;
	}
	const h = H * 1.03;
	const x = -L * 0.33;
	m.of(MAT.plate);
	for (const [y, l, d, tall] of [
		[0, 15, 11.5, 3],
		[3, 13, 10.4, 2.8],
		[5.8, 11, 9.4, 2.8],
		[8.6, 7.5, 12.5, 2.6],
	] as const) {
		m.box(
			l,
			tall,
			d,
			DECK,
			{ at: [x, h + y + tall / 2, 0], open: true, top: 0xa9b4aa },
			0.12,
		);
		m.of(0);
		for (let i = 0; i < 7; i++) {
			m.slab(1.0, 0.95, 0.12, 0x10191b, {
				at: [
					x - l / 2 + 1 + (i * (l - 2)) / 6,
					h + y + tall * 0.58,
					d / 2 + 0.03,
				],
			});
		}
		m.slab(l + 0.6, 0.16, d + 0.6, 0x5c665f, { at: [x, h + y + tall, 0] });
		m.of(MAT.plate);
	}
	m.tube(
		1.9,
		1.6,
		7.5,
		0x31403e,
		{ at: [x - 3.4, h + 9, 0], rot: [0, 0, 0.1], open: true },
		14,
	).tube(
		1.95,
		1.85,
		1.3,
		0xb5ae96,
		{ at: [x - 3.95, h + 13.6, 0], rot: [0, 0, 0.1], open: true },
		14,
	);
	m.of(MAT.iron);
	for (const [px, tall] of [
		[-6, 17],
		[15, 15],
	] as const) {
		strut(
			m,
			[px, h - 1, 0],
			[px, h + tall, 0],
			0.55,
			0.32,
			0x2a3130,
			{ open: true },
			8,
		);
		for (const s of [-1, 1]) {
			strut(
				m,
				[px, h + 1.6, s * 0.6],
				[px + 11.5, h + tall * 0.72, s * 3.4],
				0.26,
				0.18,
				0x2a3130,
				{ open: true },
			);
			strut(
				m,
				[px, h + tall * 0.96, 0],
				[px + 11.3, h + tall * 0.71, s * 3.4],
				0.05,
				0.05,
				0x1c2222,
				{ open: true },
				3,
			);
		}
		strut(
			m,
			[px, h + tall * 0.8, -3],
			[px, h + tall * 0.8, 3],
			0.2,
			0.2,
			0x2a3130,
			{ open: true },
		);
	}
	for (let i = 0; i < 16; i++) {
		const t = 0.3 + i * 0.042;
		const p = side(t, 1);
		m.slab(0.1, 1.2, 0.1, 0x6d7a72, { at: [p[0], p[1] + 0.5, p[2]] }).slab(
			L * 0.043,
			0.09,
			0.09,
			0x6d7a72,
			{ at: [p[0], p[1] + 1.05, p[2]] },
		);
	}
	m.of(0);
}
const crest = (x: number) =>
	0.62 +
	0.22 * Math.sin((x / 170) * TAU) +
	0.07 * Math.sin((x / 170) * TAU * 3 + 1.1) +
	0.03 * Math.sin((x / 170) * TAU * 7);
const FACE = new THREE.CatmullRomCurve3(
	[
		[-60, -9],
		[-70, -3.2],
		[-79, 8],
		[-83, 22],
		[-80, 36],
		[-71, 47],
		[-60, 51.5],
		[-52, 48],
		[-49.5, 43],
	].map(([z, y]) => new THREE.Vector3(0, y, z)),
);
export const wave = (x: number, v: number): V3 => {
	const p = FACE.getPoint(v);
	const k = crest(x);
	const w =
		noise(x * 0.09, v * 7) * 3.2 * ss(0, 0.3, v) +
		noise(x * 0.3, v * 16) * 1.1 * ss(0.2, 0.6, v);
	return [x, p.y * k + noise(x * 0.4, 2) * 2.2 * ss(0.8, 1, v), p.z + w - 2];
};
export const harbour: { sights: Sight[]; far: Far[] } = {
	far: [
		{
			name: "the sea, standing",
			at: [0, 0, 0],
			follow: 0.7,
			every: 170,
			model: (m) => {
				const X = 420;
				m.of(MAT.sea).raw(
					sheet(260, 34, (u, v) => {
						const x = lerp(-X, X, u);
						const k = ((((x + 85) % 170) + 170) % 170) - 85;
						const p = wave(k, v);
						return [x, p[1], p[2]];
					}),
					0x1f6460,
					{
						open: true,
						paint: (x, y, z) => {
							const k = ((((x + 85) % 170) + 170) % 170) - 85;
							const v = y / (51.5 * crest(k));
							return mix(
								mix(0x0c3035, 0x54ad9c, v),
								0xeafcf5,
								ss(
									0.84,
									1.0,
									v + (noise(x * 0.5, y * 0.3, z * 0.3) - 0.5) * 0.4,
								) * ss(-78, -66, z),
							);
						},
					},
				);
				/* the lip coming to pieces */
				m.of(0);
				const r = dice(5);
				for (let i = 0; i < 900; i++) {
					const x = lerp(-250, 250, r());
					const k = ((((x + 85) % 170) + 170) % 170) - 85;
					const p = wave(k, 0.86 + r() * 0.14);
					const s = 0.08 + r() * r() * 0.34;
					const y = p[1] + (r() - 0.35) * 2.2 - r() * r() * 9;
					const z = p[2] + r() * 3.4;
					const l = s * (3 + r() * 9);
					const e = (r() - 0.5) * s;
					m.card(
						[
							[x - s * 0.35, y, z],
							[x + s * 0.35, y + s * 0.4, z],
							[x + e, y - l, z + 0.1],
						],
						0xe8fbf4,
						{ top: 0xe8fbf4, glow: 0.12 },
					);
				}
			},
		},
		{
			name: "ship in the wall",
			at: [42, 6, -64],
			follow: 0.7,
			every: 170,
			yaw: -0.95,
			model: (m) => {
				const g: Model = m;
				ship(g, 66, 6, 13, false);
			},
		},
	],
	sights: [
		S({
			name: "stranded ship",
			step: 104,
			z: [-43, -45],
			jitter: 0.06,
			yaw: [0.34, 0.42],
			sink: 0.09,
			size: [1, 1.06],
			patch: 14,
			shadow: true,
			model: (m) => {
				ship(m, 72, 7, 13.5);
				chain(
					m.of(MAT.iron),
					[30, 11, 3.2],
					[45, -0.4, 14],
					2.2,
					1.5,
					0.17,
					0x3a332c,
					{ open: true },
				);
				m.of(MAT.plate);
				for (const [x, s] of [
					[-24, 1],
					[-6, 1],
					[12, 1],
				] as const) {
					strut(
						m,
						[x, 8, s * 6.6],
						[x - 1, -0.6, s * 12.5],
						0.5,
						0.62,
						0x4c4437,
						{ open: true },
						6,
					);
				}
			},
		}),
		S({
			name: "jetty legs",
			step: 15,
			z: [-23, -24],
			jitter: 0.04,
			sink: 0.4,
			size: [1, 1.05],
			yaw: [-0.05, 0.05],
			patch: 3,
			chance: 0.55,
			shadow: true,
			model: (m) => {
				m.of(MAT.concrete);
				for (const z of [-2, 2]) {
					m.box(
						1.5,
						15,
						1.5,
						0x56615a,
						{
							at: [0, 7.5, z],
							paint: (_x, y) =>
								y < 5.2 ? 0x2c3b34 : y < 11.5 ? 0x46544d : 0x808a82,
						},
						0.14,
					);
				}
				m.box(1.1, 1.0, 5.4, 0x6f7a72, { at: [0, 11.8, 0] }, 0.1).box(
					9.8,
					1.1,
					5.2,
					0x8a938b,
					{ at: [2.6, 15.3, 0], rot: [0, 0, 0.012], top: 0xa6aea5 },
					0.12,
				);
				m.of(MAT.iron);
				for (let i = 0; i < 17; i++) {
					m.slab(0.75, 0.07, 0.07, 0x39352e, { at: [0, 0.6 + i * 0.86, 2.95] });
				}
				for (const s of [-0.37, 0.37]) {
					m.slab(0.08, 14.6, 0.08, 0x39352e, { at: [s, 7.5, 2.95] });
				}
				for (let i = 0; i < 5; i++) {
					m.slab(0.06, 1.4 + (i % 3) * 0.9, 0.06, 0x5a3a28, {
						at: [7.7 + (i % 2) * 0.2, 14.9 - i * 0.05, -2 + i],
						rot: [0, 0, 1.2 + (i % 3) * 0.3],
					});
				}
				m.of(0);
				const r = dice(3);
				for (let i = 0; i < 26; i++) {
					m.ball(
						0.16 + r() * 0.2,
						0x9aa394,
						{
							at: [
								(r() - 0.5) * 1.5,
								r() * 5,
								(i % 2 ? 2 : -2) + 0.72 + r() * 0.1,
							],
							open: true,
						},
						0,
						0.3,
					);
				}
			},
		}),
		S({
			name: "anchor",
			step: 47,
			z: [-11, -13],
			yaw: [-0.5, 0.6],
			sink: 0.24,
			size: [1, 1.15],
			patch: 2.6,
			shadow: true,
			model: (m) => {
				const C = 0x4a4038;
				m.of(MAT.plate);
				strut(m, [0.4, 1.1, 0], [8.2, 2.6, 0], 0.62, 0.42, C, {}, 6);
				strut(m, [7.2, 2.4, -2.6], [7.2, 2.4, 2.6], 0.28, 0.28, C, {}, 6);
				let p: V3 = [0.2, 1.0, 0];
				for (let i = 1; i <= 5; i++) {
					const t = (i / 5) * 1.25;
					const q: V3 = [
						0.2 + 4.3 * (1 - Math.cos(t)),
						1.0 + 4.6 * Math.sin(t),
						0,
					];
					strut(m, p, q, 0.62 - i * 0.05, 0.57 - i * 0.05, C, {}, 6);
					p = q;
				}
				m.raw(
					cut(
						new THREE.ConeGeometry(1.5, 3.4, 4)
							.scale(0.42, 1, 1)
							.rotateZ(-0.75),
					).translate(p[0] - 0.5, p[1] - 0.7, 0),
					C,
					{ open: true },
				);
				strut(m, [0.2, 1.0, 0], [1.6, -2.2, 0], 0.6, 0.4, C, { open: true }, 6);
				m.of(MAT.iron).raw(
					new THREE.TorusGeometry(0.85, 0.2, 5, 12).translate(9.0, 2.8, 0),
					C,
					{ open: true },
				);
				chain(
					m.of(MAT.iron),
					[9.6, 2.7, 0],
					[22, 0.0, -3.5],
					0.9,
					1.05,
					0.13,
					0x3a332c,
					{ open: true },
				);
			},
		}),
		S({
			name: "bollard",
			step: 13,
			z: [-7.4, -8.6],
			size: [0.9, 1.1],
			sink: 0.1,
			patch: 1,
			chance: 0.6,
			shadow: true,
			model: (m) => {
				m.of(MAT.plate)
					.tube(0.62, 0.5, 1.7, 0x34403c, {}, 10)
					.tube(0.86, 0.8, 0.42, 0x3b4843, { at: [0, 1.6, 0] }, 10);
				m.of(MAT.cloth);
				for (let i = 0; i < 4; i++) {
					m.raw(
						new THREE.TorusGeometry(0.62, 0.11, 5, 12)
							.rotateX(Math.PI / 2)
							.translate(0, 0.5 + i * 0.2, 0),
						0x7d7660,
						{ open: true },
					);
				}
				m.of(0);
			},
		}),
		S({
			name: "stones",
			step: 5,
			z: [-9, -20],
			size: [0.4, 1.3],
			sink: 0.2,
			patch: 1.2,
			model: (m) =>
				m
					.of(MAT.concrete)
					.ball(
						1,
						0x3d4742,
						{ at: [0, 0.2, 0], scale: [1.4, 0.8, 1], top: 0x67726a },
						1,
						0.35,
					)
					.ball(0.5, 0x3d4742, { at: [1.3, 0, 0.4], top: 0x67726a }, 1, 0.3),
		}),
		S({
			name: "rain",
			step: 0.26,
			z: [7, -40],
			air: [9, 13],
			does: 6,
			speed: 26,
			floor: null,
			yaw: [0, 0.01],
			size: [0.8, 1.5],
			model: (m) =>
				m.card(
					[
						[-0.012, 0, 0],
						[0.012, 0, 0],
						[0.16, 1.2, 0],
						[0.145, 1.2, 0],
					],
					0xc8efe6,
					{ glow: 0.5 },
				),
		}),
	],
};

// ================================================================ the valley
let archG: THREE.BufferGeometry | null = null;
export const arch = () =>
	(archG ??= skin(
		(x, y, z) => {
			const b = noise(x * 0.02 + 3, y * 0.42, z * 0.05);
			const rough =
				(noise(x * 0.12, y * 0.1, z * 0.2) - 0.5) * 6 + (b - 0.5) * 2.6;
			const r = Math.hypot(x, y * 0.94);
			const ring =
				y > 0
					? Math.abs(r - 22.5) - 4.8 - ss(10, 26, y) * 1.4
					: Math.abs(Math.abs(x) - 22.5 - y * 0.05) - 4.8 + y * 0.05;
			const d = Math.max(ring, Math.abs(z) - 5.2 - noise(y * 0.3, 7) * 1.2);
			return (d + rough * 0.42) * 0.8;
		},
		[-40, -86, -9],
		[40, 34, 9],
		1.55,
	));
const archModel = (tint: number, bell: boolean) => (m: Model) => {
	m.of(MAT.strata).raw(arch().clone(), tint, {
		open: true,
		paint: (_x, y, _z, up) =>
			mix(tint, 0x9fb05a, clamp(up * 0.5 + (y + 20) / 160)),
	});
	/* what hangs from it */
	m.of(0);
	const r = dice(9);
	for (let i = 0; i < 34; i++) {
		const a = (r() - 0.5) * 2.5;
		const x = Math.sin(a) * 17.6;
		const y = Math.cos(a) * 18.6;
		const l = 2.5 + r() * 9;
		const z = (r() - 0.5) * 8;
		m.card(
			[
				[x - 0.16, y + 0.6, z],
				[x + 0.16, y + 0.6, z],
				[x + 0.09, y - l, z + 0.2],
				[x - 0.03, y - l, z + 0.2],
			],
			0x4c6322,
			{ top: 0x2f3d18, move: { kind: "sway", amount: 0.02, pivot: [x, y, z] } },
		);
	}
	if (!bell) {
		return;
	}
	const by = 5.5;
	const prof = [
		[0.2, 9.6],
		[1.4, 9.4],
		[2.3, 8.6],
		[2.6, 6.6],
		[3.0, 3.8],
		[3.9, 1.3],
		[4.5, 0],
		[4.15, 0.05],
		[3.6, 1.4],
		[2.7, 3.8],
	].map(([a, y]) => new THREE.Vector2(a, y));
	const g = new THREE.LatheGeometry(prof, 26);
	g.deleteAttribute("uv");
	const mv = { kind: "sway", amount: 0.006, pivot: [0, 20, 0] as V3 } as const;
	m.of(MAT.iron).raw(g.translate(0, by, 0), 0x8a6a34, { open: true, move: mv });
	m.of(MAT.iron);
	for (const y of [1.4, 6.9]) {
		m.raw(
			new THREE.TorusGeometry(y < 3 ? 3.86 : 2.62, 0.16, 5, 26)
				.rotateX(Math.PI / 2)
				.translate(0, by + y, 0),
			0x6d7a4c,
			{ open: true, move: mv },
		);
	}
	m.box(
		5.6,
		1.2,
		1.4,
		0x3b3a26,
		{ at: [0, by + 10.4, 0], open: true, move: mv },
		0.15,
	);
	m.ball(1.0, 0x2f2f20, { at: [0.4, by - 0.4, 0], open: true, move: mv }, 1);
	for (const s of [-1, 1]) {
		chain(
			m,
			[s * 1.8, by + 10.8, 0],
			[s * 3.4, 20.4, 0],
			0,
			1.1,
			0.15,
			0x33301f,
			{ open: true },
		);
	}
	m.of(0);
};
const cliff = (m: Model) => {
	const P = 142;
	m.of(MAT.strata).raw(
		sheet(150, 54, (u, v) => {
			const x = lerp(-1.6 * P, 1.6 * P, u);
			const y = lerp(-90, 138, v);
			const t = (x / P) * TAU;
			const c = Math.cos(t);
			const n = Math.sin(t);
			const bed = noise(5, y * 0.19) * 5.5;
			const rib = noise(c * 2.6 + 9, y * 0.02, n * 2.6) * 10;
			return [
				x,
				y,
				noise(c * 1.2 + 40, y * 0.045, n * 1.2 + 7) * 16 + bed + rib - 14,
			];
		}),
		0x5b6b38,
		{
			open: true,
			paint: (_x, y, _z, up) =>
				mix(mix(0x4d5a30, 0x7d8a4a, (y + 60) / 140), 0x8fa648, clamp(up * 1.4)),
		},
	);
	m.of(MAT.fall);
	for (const o of [-142, 0, 142]) {
		for (const [x0, w, y0] of [
			[-31, 2.6, 60],
			[-27.4, 1.1, 44],
			[22, 3.6, 78],
			[49, 1.2, 32],
		] as const) {
			const x = x0 + o;
			m.raw(
				sheet(3, 24, (u, v) => [
					x + (u - 0.5) * w * (0.7 + 1.1 * v),
					lerp(y0, -90, v),
					9 + v * 5 + Math.sin(u * 3) * 0.6,
				]),
				0xdfe8b8,
				{ open: true },
			);
		}
	}
	m.of(0);
};
export const valley: { sights: Sight[]; far: Far[] } = {
	far: [
		{
			name: "the other side",
			at: [0, 0, -180],
			/* behind the light, and not across it */
			size: 1.5,
			follow: 0,
			every: 213,
			model: cliff,
		},
	],
	sights: [
		S({
			name: "arch and bell",
			step: 55,
			z: [-45, -45],
			jitter: 0,
			air: [-3, -3],
			floor: null,
			yaw: [0, 0.01],
			size: [0.8, 0.8],
			wide: 1.3,
			model: archModel(0x2f3a1e, true),
		}),
		S({
			name: "arch again",
			step: 55,
			z: [-66, -66],
			jitter: 0,
			air: [-3, -3],
			floor: null,
			yaw: [0, 0.01],
			size: [0.8, 0.8],
			wide: 1.3,
			model: archModel(0x46532c, false),
		}),
		S({
			name: "and again",
			step: 55,
			z: [-88, -88],
			jitter: 0,
			air: [-3, -3],
			floor: null,
			yaw: [0, 0.01],
			size: [0.8, 0.8],
			wide: 1.3,
			model: archModel(0x5e6e3a, false),
		}),
		S({
			name: "pier",
			step: 9,
			z: [0, 0],
			jitter: 0,
			air: [-1.55, -1.55],
			floor: null,
			size: [1, 1],
			yaw: [0, 0.01],
			model: (m) => {
				m.of(MAT.strata).raw(
					new THREE.CylinderGeometry(0.95, 2.6, 74, 9, 20).translate(
						0,
						-37.6,
						0,
					),
					0x4a5530,
					{ open: true },
				);
				m.tube(1.5, 1.7, 0.9, 0x6c7743, { at: [0, -1.4, 0], open: true }, 9);
				m.of(0);
			},
		}),
		S({
			name: "needle",
			step: 21,
			z: [-15, -33],
			air: [-10, -4],
			floor: null,
			size: [0.8, 1.6],
			tall: [1, 1],
			model: (m) => {
				m.of(MAT.strata).raw(
					skin(
						(x, y, z) =>
							Math.hypot(
								x + (noise(y * 0.1, 2) - 0.5) * 3,
								z + (noise(y * 0.1, 8) - 0.5) * 2,
							) -
							(1.6 +
								ss(-4, -60, y) * 3.4 +
								(noise(2, y * 0.6) - 0.5) * 1.5 +
								(noise(x * 0.5, y * 0.3, z * 0.5) - 0.5) * 1.6) *
								ss(1.5, -1.5, y),
						[-7, -62, -7],
						[7, 2, 7],
						1.3,
					),
					0x4a5530,
					{
						open: true,
						paint: (_x, _y, _z, up) => mix(0x47522c, 0x92a94a, clamp(up * 1.2)),
					},
				);
				m.of(0);
				for (let i = 0; i < 9; i++) {
					const a = i * 2.4;
					const p: V3 = [Math.sin(a) * 1.0, 0.4, Math.cos(a) * 1.0];
					m.card(
						[
							[p[0] - 0.1, 0, p[2]],
							[p[0] + 0.1, 0, p[2]],
							[p[0] * 1.9, 1.3 + (i % 3) * 0.3, p[2] * 1.7],
						],
						0x55691f,
						{
							top: 0xa9bf52,
							grass: true,
							move: { kind: "sway", amount: 0.12, pivot: p },
						},
					);
				}
			},
		}),
		S({
			name: "swifts",
			step: 2.6,
			z: [-8, -46],
			air: [-9, 12],
			does: 2,
			speed: 1.7,
			floor: null,
			size: [0.5, 0.8],
			model: (m) => {
				m.box(0.5, 0.1, 0.1, 0xf0f4d8, {}, 0.04);
				for (const s of [-1, 1]) {
					m.card(
						[
							[-0.1, 0.02, 0],
							[0.14, 0.02, 0],
							[0.42, 0.05, s * 0.85],
						],
						0xf0f4d8,
						{ move: { kind: "flap", amount: 0.7, pivot: [0, 0, 0] } },
					);
				}
			},
		}),
		S({
			name: "updraught",
			step: 0.75,
			z: [-3, -30],
			air: [-11, -3],
			does: 7,
			speed: 3.4,
			floor: null,
			size: [0.6, 1.4],
			model: (m) =>
				m.card(
					[
						[-0.07, 0, 0],
						[0, -0.05, 0.02],
						[0.09, 0, 0],
						[0, 0.05, -0.02],
					],
					0xe8f0b4,
					{ glow: 0.5 },
				),
		}),
	],
};

// ================================================================ the nursery
const SKIN = 0xb9b7c4;
/**
 * Cloth round an arm: it gathers at the wrist, hangs off the bone, and goes
 * down out of sight.
 */
const sleeve = () => {
	const g = new THREE.CylinderGeometry(1, 1, 1, 40, 26, true);
	const p = g.getAttribute("position");
	{
		/* the ring runs the other way round once it lies along the arm */
		const ix = g.index as THREE.BufferAttribute;
		for (let i = 0; i < ix.count; i += 3) {
			const b = ix.getX(i + 1);
			ix.setX(i + 1, ix.getX(i + 2));
			ix.setX(i + 2, b);
		}
	}
	for (let i = 0; i < p.count; i++) {
		const a = Math.atan2(p.getZ(i), p.getX(i));
		const t = 0.5 - p.getY(i);
		const fold =
			Math.sin(t * 24 + Math.sin(a * 2 + 1) * 1.3 + a) * 0.2 * (1 - t * 0.5) +
			Math.sin(a * 5 + t * 7) * 0.13 * t;
		const r = 2.55 + 1.7 * ss(0, 0.5, t) + fold;
		p.setXYZ(
			i,
			-10 - 17 * t,
			0.7 - 11 * t * t - 1.2 * t + Math.cos(a) * r * (1 - 0.1 * t),
			0.8 + 1.2 * t + Math.sin(a) * r * 1.05,
		);
	}
	g.computeVertexNormals();
	return g;
};
let handG: THREE.BufferGeometry | null = null;
/**
 * A hand let go of in sleep, palm up, fingers half closed. Seven metres to the
 * knuckles.
 */
export const hand = () =>
	(handG ??= skin(
		melt([
			[egg([0, 1.2, 0], [3.6, 1.5, 3.1]), 0.5],
			[rod([-3, 1, 0], [-10, 0.4, 0.8], 1.7, 2.2), 1.6],
			[rod([-10, 0.4, 0.8], [-18, -4.5, 1.6], 2.2, 2.6), 1.0],
			[egg([-1.2, 1.7, 2.4], [2.2, 1.2, 1.3]), 0.9],
			[egg([0.4, 3.0, 0], [2.0, 0.9, 1.7]), 0.9, true],
			...[-2.35, -0.8, 0.8, 2.3].flatMap((z, i) => {
				const l = [2.0, 2.5, 2.4, 1.9][i];
				const c = [1.05, 0.9, 0.75, 0.6][i];
				const a: V3 = [3.0, 1.5, z];
				const b: V3 = [
					3.0 + l * Math.cos(c * 0.55),
					1.5 + l * Math.sin(c * 0.55),
					z * 1.12,
				];
				const d: V3 = [
					b[0] + l * 0.62 * Math.cos(c * 1.7),
					b[1] + l * 0.62 * Math.sin(c * 1.7),
					z * 1.12,
				];
				const e: V3 = [
					d[0] + l * 0.42 * Math.cos(c * 2.9),
					d[1] + l * 0.42 * Math.sin(c * 2.9),
					z * 1.08,
				];
				return [
					[rod(a, b, 0.82, 0.72), 0.55],
					[rod(b, d, 0.72, 0.64), 0.2],
					[rod(d, e, 0.64, 0.52), 0.18],
				] as [(x: number, y: number, z: number) => number, number][];
			}),
			[rod([-1.4, 1.7, 2.9], [0.6, 2.6, 5.0], 1.0, 0.82), 0.7],
			[rod([0.6, 2.6, 5.0], [2.3, 3.5, 5.1], 0.8, 0.6), 0.2],
		]),
		[-19, -2, -4.5],
		[8, 6.4, 7],
		0.3,
	));
const cover = (m: Model, len: number) => {
	/* the blanket, drawn up to the neck */
	m.of(MAT.cloth).raw(
		sheet(
			60,
			40,
			(u, v) => {
				const t = u * len;
				const a = lerp(-Math.PI / 2 - 0.35, Math.PI / 2 + 0.35, v);
				const body =
					9.5 +
					6.5 * ss(0, 12, t) +
					1.6 * Math.exp(-(((t - 13) / 7) ** 2)) -
					9 * ss(20, len, t);
				const wide = 11 + 10 * ss(0, 9, t) - 7 * ss(24, len, t);
				const f =
					(1 - Math.abs(Math.sin(t * 0.3 + Math.sin(v * 6) * 1.3 + v * 6))) **
						2.5 *
						1.5 *
						ss(0, 6, t) +
					(1 - Math.abs(Math.sin(v * 15 + Math.sin(t * 0.09 + v * 3) * 2.2))) **
						2.2 *
						1.5;
				const hem = Math.exp(-((t / 1.6) ** 2)) * 0.9;
				const r = 1 + hem * 0.07;
				return [
					31 + t - (1 - u) * 2.4 * Math.cos(a) ** 2,
					Math.max(
						-2,
						(Math.cos(a) * body +
							f *
								Math.max(0.15, Math.cos(a)) *
								(1 - 0.86 * Math.max(0, Math.cos(a)) ** 3)) *
							r,
					),
					Math.sin(a) * wide * r,
				];
			},
			true,
		),
		0x3f4180,
		{
			open: true,
			paint: (x, y) => (x < 33.5 ? 0xa9abd8 : mix(0x2c2d58, 0x565a9c, y / 17)),
		},
	);
	/* stitches */
	m.of(MAT.cloth);
	for (let i = 0; i < 15; i++) {
		const a = -1.25 + i * 0.18;
		m.box(
			2.1,
			0.34,
			0.42,
			0xc9cbea,
			{
				at: [
					34.6 - 2.4 * Math.cos(a) ** 2 + 1,
					Math.cos(a) * 11.9 + 0.35,
					Math.sin(a) * 14.2,
				],
				rot: [-a * 0.9, 0.25, 0.42],
				open: true,
			},
			0.12,
		);
	}
	m.of(0);
};
const lying = (m: Model) => {
	sleeper(m, SKIN);
	cover(m, 27);
};
export const nursery: { sights: Sight[]; far: Far[] } = {
	far: [],
	sights: [
		S({
			name: "sleeper",
			step: 98,
			z: [-62, -62],
			jitter: 0,
			sink: 0,
			air: [-14, -14],
			floor: null,
			yaw: [-0.08, -0.07],
			size: [1.95, 1.95],
			wide: 1.6,
			does: 5,
			model:
				lying /* no shadow: it lies far outside the box the sun draws them in */,
		}),
		S({
			name: "hand",
			step: 59,
			z: [-19, -20],
			jitter: 0.12,
			yaw: [-0.5, -0.2],
			sink: 0.35,
			size: [1.0, 1.2],
			patch: 6,
			shadow: true,
			model: (m) => {
				m.of(MAT.plaster).raw(hand().clone(), SKIN, {
					open: true,
					paint: (_x, y) => mix(0x8a8aa0, 0xc8c7d2, y / 5),
				});
				/* a cuff */
				m.of(MAT.cloth).raw(
					new THREE.TorusGeometry(2.5, 0.75, 7, 18)
						.rotateY(Math.PI / 2)
						.scale(1, 0.95, 1.05)
						.translate(-10, 0.8, 0.8),
					0x8f91c6,
					{ open: true },
				);
				/* a sleeve, pushed up, and gone under the blanket */
				m.raw(sleeve(), 0x6d6fa6, {
					open: true,
					paint: (_x, y) => mix(0x3c3d66, 0x7c7eb4, (y + 6) / 9),
				});
				m.of(0);
			},
		}),
		S({
			name: "great stitch",
			step: 3.4,
			z: [-7.2, -7.3],
			jitter: 0.05,
			sink: 0.12,
			size: [0.9, 1.1],
			yaw: [0.5, 0.65],
			patch: 0.9,
			shadow: true,
			model: (m) => {
				m.of(MAT.cloth).raw(
					new THREE.TorusGeometry(1.15, 0.17, 6, 14, Math.PI).scale(1, 0.5, 1),
					0xaeb0de,
					{ open: true },
				);
				m.of(0);
			},
		}),
		S({
			name: "needle",
			step: 83,
			z: [-12, -13],
			jitter: 0.2,
			sink: 0.5,
			yaw: [-0.2, 0.2],
			size: [1, 1],
			patch: 0.8,
			shadow: true,
			model: (m) => {
				m.of(MAT.iron);
				strut(
					m,
					[-1.6, 0, 0],
					[2.4, 12.6, -1],
					0.1,
					0.28,
					0x9a9cc4,
					{ open: true },
					8,
					false,
				);
				m.raw(
					new THREE.TorusGeometry(0.34, 0.1, 6, 12)
						.scale(0.9, 2.4, 1)
						.rotateZ(-0.3)
						.translate(2.7, 13.4, -1.06),
					0x9a9cc4,
					{ open: true },
				);
				m.of(MAT.cloth);
				let p: V3 = [2.7, 13.5, -1];
				for (let i = 1; i <= 14; i++) {
					const t = i / 14;
					const q: V3 = [
						2.7 + t * 13,
						13.5 * (1 - t) ** 1.8 + Math.sin(t * 9) * 0.3,
						-1 - Math.sin(t * 5) * 1.6,
					];
					strut(m, p, q, 0.11, 0.11, 0xb9bbe6, { open: true }, 5, false);
					p = q;
				}
				m.of(0);
			},
		}),
		S({
			name: "falling dust",
			step: 0.8,
			z: [4, -34],
			air: [8, 13],
			does: 6,
			speed: 0.55,
			floor: null,
			size: [0.5, 1.3],
			model: (m) => {
				m.card(
					[
						[-0.035, 0, 0],
						[0, -0.03, 0],
						[0.035, 0, 0],
						[0, 0.03, 0],
					],
					0xd6daff,
					{ glow: 0.3 },
				);
				m.card(
					[
						[0, 0, -0.035],
						[0, -0.03, 0],
						[0, 0, 0.035],
						[0, 0.03, 0],
					],
					0xd6daff,
					{ glow: 0.3 },
				);
			},
		}),
	],
};

// ================================================================ the circus
export const fang = (
	m: Model,
	h: number,
	r: number,
	bend: number,
	down: boolean,
	at: V3,
	c0: number,
	c1: number,
	seed: number,
) => {
	const s = down ? -1 : 1;
	m.of(MAT.bone).raw(
		sheet(
			12,
			12,
			(u, v) => {
				const a = u * TAU;
				const k =
					(1 - v) ** 0.72 * r * (1 + 0.1 * Math.sin(v * 9 + seed)) + 0.03;
				const n = 1 + 0.12 * Math.cos(a * 5 + seed);
				return [
					at[0] + Math.cos(a) * k * n + bend * v * v,
					at[1] + s * v * h,
					at[2] + Math.sin(a) * k * n * 0.8 * s + v * v * h * 0.1,
				];
			},
			true,
		),
		c0,
		{
			open: true,
			paint: (_x, y) => mix(c0, c1, clamp((s * (y - at[1])) / h) ** 1.5),
		},
	);
	m.of(0);
};
export const circus: { sights: Sight[]; far: Far[] } = {
	far: [
		{
			name: "the ring",
			at: [0, 0, 14],
			follow: 1,
			every: 0,
			ring: 112,
			model: (m) => {
				const step = TAU / 72;
				for (let s = -21; s <= 21; s++) {
					const id = ((s % 6) + 6) % 6;
					const a = s * step;
					const c = Math.cos(a);
					const n = Math.sin(a);
					const put = (
						r: number,
						y: number,
						w: number,
						h: number,
						d: number,
						col: number,
						off = 0,
						glow = 0,
						tilt = 0,
					) =>
						m.slab(w, h, d, col, {
							at: [n * r + c * off, y, -c * r + n * off],
							rot: [tilt, -a, 0],
							glow,
							mat: glow ? 0 : MAT.iron,
						});
					for (let t = 0; t < 6; t++) {
						const R = 104 + t * 9;
						const y = -9 + t * 9.2;
						const gone = (id === 2 && t > 3) || (id === 5 && t === 5);
						if (gone) {
							put(R, y + 1.6, 6.4, 3.2, 3, 0x160a0e, 0, 0, 0.3);
							continue;
						}
						const w = R * step;
						put(
							R + 2.6,
							y + 4.2,
							w,
							8.4,
							0.6,
							t < 1 ? 0xd2481a : t < 2 ? 0x7a2420 : 0x471a20,
							0,
							t < 1 ? 0.62 : t < 2 ? 0.34 : 0.2,
						);
						{
							put(R, y + 3.6, w * 0.3, 7.2, 3.6, 0x190b10, 0);
							const hw = w * 0.36;
							const D: V3 = [n * (R - 1.75), 0, -c * (R - 1.75)];
							const seg = 5;
							for (const sd of [-1, 1]) {
								for (let i = 0; i < seg; i++) {
									const a0 = (i / seg) * Math.PI * 0.5;
									const a1 = ((i + 1) / seg) * Math.PI * 0.5;
									const P = (q: number, h: number): V3 => [
										D[0] + c * q,
										y + h,
										D[2] + n * q,
									];
									const x0 = w / 2 - hw * Math.cos(a0) * 1;
									const x1 = w / 2 - hw * Math.cos(a1);
									const y0 = 4.2 + 2.9 * Math.sin(a0);
									const y1 = 4.2 + 2.9 * Math.sin(a1);
									m.card(
										[
											P(sd * x0, y0),
											P(sd * x1, y1),
											P(sd * x1, 7.4),
											P(sd * x0, 7.4),
										],
										0x190b10,
										{ mat: MAT.iron },
									);
								}
							}
							if (id === 1 || id === 4) {
								for (let i = 0; i < 4; i++) {
									put(
										R - 1,
										y + 3.2,
										0.24,
										6.6,
										0.24,
										0x1d0e0a,
										w * (0.26 + i * 0.16),
									);
								}
							}
						}
						put(R, y + 7.7, w * 1.02, 1.8, 3.8, 0x1f0d13);
						put(R - 3.4, y + 8.9, w * 1.03, 0.7, 7, 0x241016);
						if (t % 2) {
							for (const q of [-1, 1]) {
								put(
									R - 6.2,
									y + 10.8,
									0.9,
									3.6,
									0.9,
									0x1d0e0a,
									q * w * 0.25,
									0,
									-0.35,
								);
							}
						}
					}
				}
			},
		},
	],
	sights: [
		S({
			name: "teeth below",
			does: 11,
			wide: 1.7,
			step: 8.2,
			z: [-46, -48],
			jitter: 0.14,
			air: [-17, -15],
			floor: null,
			yaw: [-0.25, 0.25],
			size: [0.85, 1.25],
			tall: [0.85, 1.15],
			model: (m) => {
				fang(m, 17, 3.5, 1.5, false, [0, 0, 0], 0x140a07, 0x7a4a2c, 1);
				fang(m, 9.5, 2.1, -0.9, false, [4.1, 0, 1.6], 0x140a07, 0x6a3e24, 4);
			},
		}),
		S({
			name: "teeth above",
			does: 10,
			wide: 2.4,
			step: 8.6,
			z: [-50, -52],
			jitter: 0.12,
			air: [29, 32],
			floor: null,
			yaw: [-0.2, 0.2],
			size: [0.9, 1.2],
			tall: [0.85, 1.2],
			model: (m) => {
				fang(m, 17, 3.3, -1.2, true, [0, 0, 0], 0x120806, 0x8a5430, 2);
				fang(m, 10, 2.0, 0.8, true, [4.3, 0, 1], 0x120806, 0x70411f, 5);
			},
		}),
		S({
			name: "the lip",
			does: 10,
			wide: 2.7,
			step: 17,
			z: [-52, -52],
			jitter: 0,
			air: [30, 30],
			floor: null,
			yaw: [0, 0.01],
			size: [1, 1],
			model: (m) => {
				m.of(MAT.iron).raw(
					sheet(10, 7, (u, v) => {
						const x = lerp(-9, 9, u);
						const e = Math.sin(((u * 2) % 1) * Math.PI) * 0;
						return [
							x,
							v < 0.5
								? -2.6 + v * 3 + e + noise(x * 0.35, 4) * 0
								: lerp(-1.1, 34, (v - 0.5) * 2),
							3.4 * Math.sin(Math.min(1, v * 2) * Math.PI) + 1.4,
						];
					}),
					0x3a1218,
					{ open: true },
				);
				for (const x of [-4.25, 4.25]) {
					m.box(
						1.0,
						34,
						1.4,
						0x2c0d13,
						{ at: [x, 15.5, 2.6], open: true },
						0.2,
					);
				}
				m.of(0);
			},
		}),
		S({
			name: "cage",
			step: 31,
			z: [-15, -18],
			jitter: 0.2,
			air: [4.6, 7.4],
			floor: null,
			yaw: [0.2, 0.7],
			size: [1, 1.15],
			shadow: true,
			model: (m) => {
				const mv = {
					kind: "sway",
					amount: 0.012,
					pivot: [0, 30, 0] as V3,
				} as const;
				m.of(MAT.iron);
				const w = 2.3;
				const C = 0x35201a;
				for (const y of [0, 5.6]) {
					for (const s of [-1, 1]) {
						m.box(
							w * 2 + 0.4,
							0.42,
							0.42,
							C,
							{ at: [0, y, s * w], move: mv, open: true },
							0.06,
						).box(
							0.42,
							0.42,
							w * 2 + 0.4,
							C,
							{ at: [s * w, y, 0], move: mv, open: true },
							0.06,
						);
					}
				}
				m.box(
					w * 2,
					0.2,
					w * 2,
					0x24140f,
					{ at: [0, 0, 0], move: mv, open: true },
					0.04,
				);
				for (let i = 0; i < 7; i++) {
					const x = -w + (i * w * 2) / 6;
					for (const s of [-1, 1]) {
						if (s > 0 && (i === 3 || i === 4)) {
							/* these two were pushed out from inside */
							const o = i === 3 ? -0.95 : 0.85;
							strut(m, [x, 0, w], [x + o, 2.6, w + 1.1], 0.1, 0.1, C, {
								open: true,
								move: mv,
							});
							strut(
								m,
								[x + o, 2.6, w + 1.1],
								[x + o * 0.35, 5.6, w],
								0.1,
								0.1,
								C,
								{ open: true, move: mv },
							);
						} else {
							strut(m, [x, 0, s * w], [x, 5.6, s * w], 0.1, 0.1, C, {
								open: true,
								move: mv,
							});
						}
						strut(m, [s * w, 0, x], [s * w, 5.6, x], 0.1, 0.1, C, {
							open: true,
							move: mv,
						});
					}
				}
				for (const [x, z] of [
					[-w, -w],
					[w, -w],
					[w, w],
					[-w, w],
				]) {
					strut(m, [x, 5.6, z], [0, 8.4, 0], 0.13, 0.13, C, {
						open: true,
						move: mv,
					});
				}
				chain(m, [0, 8.4, 0], [0, 32, 0], 0, 0.9, 0.12, 0x3a241b, {
					open: true,
					move: mv,
				});
				m.of(0);
			},
		}),
		S({
			name: "banner pole",
			step: 14,
			z: [-7.6, -8.8],
			sink: 0.2,
			yaw: [-0.2, 0.3],
			size: [0.95, 1.2],
			patch: 0.8,
			shadow: true,
			chance: 0.75,
			model: (m) => {
				m.of(MAT.iron);
				strut(
					m,
					[0, 0, 0],
					[0.35, 7.4, -0.3],
					0.2,
					0.09,
					0x2a1812,
					{ open: true },
					6,
				);
				strut(
					m,
					[-0.1, 6.6, -0.26],
					[2.5, 6.9, -0.2],
					0.07,
					0.05,
					0x2a1812,
					{ open: true },
					5,
				);
				for (let i = 0; i < 3; i++) {
					m.box(
						0.9,
						0.5,
						0.7,
						0x2a1812,
						{
							at: [Math.sin(i * 2.1) * 0.55, 0.15, Math.cos(i * 2.1) * 0.5],
							rot: [0.2 * i, i, 0.3],
						},
						0.1,
					);
				}
				m.of(MAT.cloth);
				const N = 5;
				for (let i = 0; i < N; i++) {
					const a = 0.4 + (i / N) * 2;
					const b = 0.4 + ((i + 1) / N) * 2;
					const y = 6.75;
					const l = 3.3 - ((i * 7) % 4) * 0.55;
					m.card(
						[
							[a, y, -0.2],
							[b, y, -0.2],
							[b + 0.05, y - l * 0.5, -0.1],
							[b - 0.1, y - l, 0.1],
							[a + 0.12, y - l * 0.88, 0.1],
							[a, y - l * 0.5, -0.1],
						],
						0x6b2415,
						{
							top: 0x9a4423,
							move: { kind: "sway", amount: -0.05, pivot: [a, y, 0] },
						},
					);
				}
				m.of(0);
			},
		}),
		S({
			name: "slag",
			step: 4.4,
			z: [-6.6, -10.5],
			size: [0.5, 1.4],
			sink: 0.2,
			patch: 1.2,
			shadow: true,
			model: (m) =>
				m
					.of(MAT.iron)
					.ball(
						1,
						0x2c1a14,
						{ at: [0, 0.2, 0], scale: [1.5, 0.8, 1], top: 0x4a2a1e },
						1,
						0.45,
					)
					.ball(0.5, 0x2c1a14, { at: [1.4, 0.1, 0.5], top: 0x4a2a1e }, 0, 0.4),
		}),
		S({
			name: "embers",
			step: 0.62,
			z: [-9, -42],
			air: [-13, 2],
			does: 7,
			speed: 3.6,
			floor: null,
			size: [0.6, 1.6],
			model: (m) => {
				m.card(
					[
						[-0.05, 0, 0],
						[0, -0.05, 0],
						[0.05, 0, 0],
						[0, 0.05, 0],
					],
					0xffb050,
					{ glow: 3 },
				);
				m.card(
					[
						[0, 0, -0.05],
						[0, -0.05, 0],
						[0, 0, 0.05],
						[0, 0.05, 0],
					],
					0xffb050,
					{ glow: 3 },
				);
			},
		}),
	],
};

// ================================================================ the winter
/** Lightning, from the cloud to the ground, and it stopped. */
export const bolt =
	(seed: number, tall: number, thick: number) => (m: Model) => {
		const r = dice(seed);
		const C = 0x3d6d92;
		const E = 0xd3e8f5;
		m.of(MAT.ice);
		const run = (
			p: V3,
			dir: number,
			len: number,
			ra: number,
			rb: number,
			up: number,
			deep: number,
		) => {
			const n = Math.max(2, Math.round(len / (tall * 0.085)));
			let a = p;
			for (let i = 0; i < n; i++) {
				const t0 = i / n;
				const t1 = (i + 1) / n;
				const l = len / n;
				const side = (i % 2 ? 1 : -1) * (0.35 + r() * 0.75) + dir;
				const b: V3 = [
					a[0] + side * l * 0.8,
					a[1] + up * l * (0.75 + r() * 0.4),
					a[2] + (r() - 0.5) * l * 0.7,
				];
				const q0 = lerp(ra, rb, t0);
				const q1 = lerp(ra, rb, t1);
				strut(
					m,
					a,
					b,
					q0,
					q1,
					deep ? mix(C, E, 0.35) : C,
					{
						open: true,
						paint: (_x, _y, _z, u) => mix(C, E, clamp(0.25 + u * 0.6)),
					},
					deep > 1 ? 4 : 5,
				);
				m.raw(
					cut(new THREE.IcosahedronGeometry(q1 * 1.12, 0)).translate(...b),
					E,
					{ open: true },
				);
				if (deep < 2 && i > 0 && r() < (deep ? 0.55 : 0.8)) {
					run(
						b,
						(r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.7),
						len * (deep ? 0.35 : 0.3 + r() * 0.2),
						q1 * 0.55,
						0.05,
						-0.75,
						deep + 1,
					);
				}
				a = b;
			}
		};
		/* grown from the ground up, but every branch points down, as it was */
		run([0, -1, 0], 0, tall, thick, thick * 0.6, 1, 0);
		/* where it struck: the splash, and it stopped too */
		for (let i = 0; i < 15; i++) {
			const a = (i / 15) * TAU + r() * 0.2;
			const l = thick * (2.4 + r() * 2.6);
			const o = 0.55 + r() * 0.35;
			const b: V3 = [
				Math.sin(a) * (thick * 1.5 + l * o),
				l * 0.95,
				Math.cos(a) * (thick * 1.5 + l * o),
			];
			strut(
				m,
				[Math.sin(a) * thick * 1.2, -0.6, Math.cos(a) * thick * 1.2],
				b,
				thick * 0.42,
				0.06,
				0x9cc4dd,
				{ open: true },
				4,
			);
			if (i % 2) {
				m.raw(
					cut(
						new THREE.IcosahedronGeometry(thick * (0.12 + r() * 0.16), 0),
					).translate(b[0] * 1.18, b[1] * 1.2, b[2] * 1.18),
					E,
					{ open: true },
				);
			}
		}
		m.of(0);
	};
const stopped = (m: Model) => {
	const D = 0x2c3a44;
	m.of(MAT.ice)
		.box(0.7, 0.17, 0.17, D, {}, 0.06)
		.box(0.22, 0.11, 0.11, D, { at: [-0.42, 0.05, 0] }, 0.04)
		.card(
			[
				[0.3, 0, -0.05],
				[0.3, 0, 0.05],
				[0.66, 0.02, 0.13],
				[0.66, 0.02, -0.13],
			],
			D,
		);
	for (const s of [-1, 1]) {
		m.card(
			[
				[-0.24, 0.05, s * 0.06],
				[0.16, 0.05, s * 0.06],
				[0.1, 0.3, s * 0.62],
				[-0.28, 0.3, s * 0.6],
			],
			D,
			{ top: 0x46565f },
		);
		m.card(
			[
				[-0.28, 0.3, s * 0.6],
				[0.1, 0.3, s * 0.62],
				[0.34, 0.16, s * 1.42],
			],
			D,
			{ top: 0x46565f },
		);
		for (let i = 0; i < 5; i++) {
			const t = 0.12 + i * 0.2;
			m.card(
				[
					[-0.02, 0.05 + 0.25 * t - 0.01, s * (0.06 + t * 0.55) - 0.03],
					[-0.02, 0.05 + 0.25 * t - 0.01, s * (0.06 + t * 0.55) + 0.03],
					[-0.02, -0.12 - ((i * 7) % 3) * 0.12, s * (0.06 + t * 0.55)],
				],
				0xcfe8f5,
			);
		}
	}
	m.box(0.5, 0.05, 0.13, 0xf4fbff, { at: [0.02, 0.1, 0] }, 0.02);
	m.of(0);
};
export const winter: { sights: Sight[]; far: Far[] } = {
	far: [],
	sights: [
		S({
			name: "bolt",
			step: 47,
			z: [-44, -56],
			jitter: 0.18,
			sink: 0.2,
			size: [0.95, 1.1],
			yaw: [-0.4, 0.4],
			patch: 7,
			shadow: true,
			model: bolt(11, 78, 2.0),
		}),
		S({
			name: "far bolt",
			step: 41,
			z: [-84, -104],
			jitter: 0.3,
			sink: 0.3,
			size: [1.1, 1.5],
			yaw: [0, TAU],
			model: bolt(29, 74, 1.7),
		}),
		S({
			name: "small bolt",
			step: 39,
			z: [-15, -21],
			jitter: 0.25,
			sink: 0.1,
			size: [0.8, 1.1],
			yaw: [0, TAU],
			patch: 2,
			shadow: true,
			model: bolt(47, 17, 0.5),
		}),
		S({
			name: "lip of a drift",
			step: 12.5,
			z: [-9.5, -26],
			jitter: 0.35,
			sink: 0.5,
			size: [0.8, 1.9],
			yaw: [-0.35, 0.35],
			shadow: true,
			model: (m) => {
				m.of(MAT.ice).raw(
					sheet(22, 11, (u, v) => {
						const x = lerp(-5.5, 5.5, u);
						const e = Math.sin(Math.PI * u) ** 0.8;
						const a = v * 3.0;
						const r = 1.9 * e * (1 + 0.12 * Math.sin(u * 13)) + 0.02;
						return [
							x + Math.sin(a) * 0.5,
							r * (1.05 - Math.cos(a)) * (1 - 0.18 * v),
							-r * Math.sin(a) * 0.9 + v * v * r * 1.35,
						];
					}),
					0xc6ddeb,
					{ open: true, paint: (_x, y) => mix(0x9fc3da, 0xf4fafd, y / 2.6) },
				);
				m.raw(
					sheet(22, 3, (u, v) => {
						const x = lerp(-5.5, 5.5, u);
						const e = Math.sin(Math.PI * u) ** 0.8;
						return [x, 0.4 * e * (1 - v), -0.2 - v * 3.4 * e];
					}),
					0xeaf3f9,
					{ open: true },
				);
				m.of(0);
			},
		}),
		S({
			name: "birds, stopped",
			step: 5.2,
			z: [-9, -40],
			air: [4, 17],
			floor: null,
			size: [0.9, 1.5],
			yaw: [0.8, 2.3],
			model: stopped,
		}),
		S({
			name: "hanging snow",
			step: 0.17,
			z: [6, -34],
			air: [-2, 12],
			floor: null,
			size: [0.6, 2.2],
			model: (m) => {
				m.card(
					[
						[-0.03, 0, 0],
						[0, -0.035, 0],
						[0.03, 0, 0],
						[0, 0.035, 0],
					],
					0x9db9cb,
					{ top: 0xffffff },
				);
				m.card(
					[
						[0, 0, -0.03],
						[0, -0.035, 0],
						[0, 0, 0.03],
						[0, 0.035, 0],
					],
					0x9db9cb,
					{ top: 0xffffff },
				);
			},
		}),
	],
};

// ================================================================ the mirror
/**
 * Upside down: everything a model says is said again below the water. y = 0 is
 * the water.
 */
const twin = (f: (m: Model, k: 1 | -1) => void) => (m: Model) => {
	f(m, 1);
	f(m, -1);
};
/**
 * A flight of steps out of the water that stops at nothing. Under the water it
 * goes on down, twice as far, to a door that is open.
 */
export const stairs = (m: Model, k: 1 | -1) => {
	const n = k > 0 ? 15 : 30;
	const T = k > 0 ? 0xf6ddd4 : 0xb27d8c;
	const C = k > 0 ? 0xc58f94 : 0x7a4257;
	m.of(MAT.salt);
	for (let i = 0; i < n; i++) {
		const w = 3.4 - i * 0.03;
		m.box(
			1.05,
			0.3,
			w,
			C,
			{
				at: [i * 0.86, k * (0.35 + i * 0.78), 0],
				open: true,
				top: k > 0 ? T : C,
				paint: (_x, _y, _z, up) => (up > 0.4 ? T : C),
			},
			0.05,
		);
		if (i < n - (k > 0 ? 1 : 0)) {
			m.box(
				0.22,
				0.85,
				0.42,
				C,
				{ at: [i * 0.86 + 0.38, k * (0.35 + i * 0.78 + 0.42), 0], open: true },
				0.04,
			);
		}
		if (i % 5 === 1 && i < 15) {
			m.box(
				0.34,
				0.35 + i * 0.78,
				0.5,
				C,
				{ at: [i * 0.86, (k * (0.35 + i * 0.78)) / 2, 0], open: true },
				0.05,
			);
		}
	}
	m.of(0);
	if (k < 0) {
		const x = n * 0.86 + 0.9;
		const y = -(0.35 + n * 0.78);
		m.slab(2.6, 5.4, 0.3, 0xfff6e8, { at: [x, y + 2.4 - 5.2, 0], glow: 0.7 });
		for (const s of [-1, 1]) {
			m.box(
				0.5,
				6.2,
				0.9,
				0x5a2a40,
				{ at: [x + s * 1.55, y - 2.8, 0], open: true },
				0.06,
			);
		}
		m.box(3.8, 0.55, 0.9, 0x5a2a40, { at: [x, y - 5.7, 0], open: true }, 0.06);
	}
};
const poles = (m: Model, k: 1 | -1) => {
	m.of(MAT.salt);
	for (const [x, z, h, l] of [
		[0, 0, 7.5, 0.05],
		[3.1, 1.2, 6.2, -0.09],
		[7.4, -0.6, 7.9, 0.02],
	] as const) {
		strut(
			m,
			[x, 0, z],
			[x + l * h, k * h, z],
			0.13,
			0.08,
			k > 0 ? 0x9a5d6c : 0x7c4258,
			{ open: true },
			6,
			false,
		);
	}
	m.of(0);
};
let somebody: THREE.BufferGeometry | null = null;
/**
 * Somebody standing with his arms at his sides, twenty eight metres, in a coat
 * to the knee, looking at whoever goes by. He is only ever built the wrong way
 * up.
 */
const figure = () =>
	(somebody ??= skin(
		melt([
			[egg([0, 43.2, 0], [2.15, 2.9, 2.5]), 0.25],
			[rod([0, 38.6, 0], [0, 41, 0.2], 1.15, 1.0), 0.5],
			[rod([-4.9, 36.8, 0], [4.9, 36.8, 0], 1.55, 1.55), 1.0],
			[rod([-1.6, 35, 0], [-1.0, 26, 0], 3.4, 2.4), 1.2],
			[rod([1.6, 35, 0], [1.0, 26, 0], 3.4, 2.4), 1.2],
			[rod([-0.8, 26, 0], [-1.7, 15.4, 0], 2.7, 3.2), 1.2],
			[rod([0.8, 26, 0], [1.7, 15.4, 0], 2.7, 3.2), 1.2],
			[egg([0, 12.6, 0], [6.4, 2.6, 5]), 0.3, true],
			[rod([-6.2, 36.2, 0], [-7.6, 27.6, 0.3], 1.25, 0.95), 0.5],
			[rod([-7.6, 27.6, 0.3], [-7.4, 20.2, 1.2], 0.95, 0.65), 0.3],
			[rod([6.2, 36.2, 0], [7.6, 27.6, 0.3], 1.25, 0.95), 0.5],
			[rod([7.6, 27.6, 0.3], [7.4, 20.2, 1.2], 0.95, 0.65), 0.3],
			[egg([-7.35, 18.6, 1.4], [0.6, 1.7, 0.9]), 0.2],
			[egg([7.35, 18.6, 1.4], [0.6, 1.7, 0.9]), 0.2],
			[rod([-1.9, 18, 0], [-2.0, 1.4, 0], 1.35, 0.85), 0.2],
			[rod([1.9, 18, 0], [2.0, 1.4, 0], 1.35, 0.85), 0.2],
			[rod([-2.0, 0.6, -0.4], [-2.6, 0.6, 2.0], 0.75, 0.6), 0.3],
			[rod([2.0, 0.6, -0.4], [2.6, 0.6, 2.0], 0.75, 0.6), 0.3],
		]),
		[-10, -1, -7],
		[10, 47, 7],
		0.6,
	));
const ring = (m: Model, r: number, w: number, c: number, y: number) =>
	m.raw(
		sheet(
			30,
			1,
			(u, v) => [
				Math.cos(u * TAU) * (r + v * w),
				y,
				Math.sin(u * TAU) * (r + v * w) * 0.92,
			],
			true,
		),
		c,
		{ open: true, glow: 0.4 },
	);
export const mirror: { sights: Sight[]; far: Far[] } = {
	far: [
		{
			name: "somebody",
			at: [34, -3.6, -112],
			follow: 0.72,
			every: 120,
			size: 0.62,
			model: (m) => {
				const g = figure().clone();
				g.scale(1, -1, 1);
				const i = g.index as THREE.BufferAttribute;
				for (let k = 0; k < i.count; k += 3) {
					const a = i.getX(k);
					i.setX(k, i.getX(k + 1));
					i.setX(k + 1, a);
				}
				m.of(MAT.plaster).raw(g, 0x4a1f36, {
					open: true,
					paint: (_x, y) => mix(0x54263c, 0x2a1020, -y / 46),
				});
				m.of(0);
				/* and all there is of him up here */
				for (const x of [-2, 2]) {
					ring(
						ring(m, 3.2, 0.5, 0xfff4ee, 0.05),
						5.4,
						0.35,
						0xfff0ea,
						0.05,
					).raw(
						sheet(
							18,
							1,
							(u, v) => [
								x + Math.cos(u * TAU) * (1.3 + v * 0.3),
								0.06,
								Math.sin(u * TAU) * (1.9 + v * 0.3),
							],
							true,
						),
						0xffffff,
						{ open: true, glow: 0.6 },
					);
				}
			},
		},
	],
	sights: [
		S({
			name: "stairs",
			step: 41,
			z: [-24, -52],
			jitter: 0.3,
			air: [-3.6, -3.6],
			floor: null,
			size: [0.9, 1.3],
			yaw: [-0.45, 0.45],
			model: twin(stairs),
		}),
		S({
			name: "poles",
			step: 26,
			z: [-14, -90],
			jitter: 0.45,
			air: [-3.6, -3.6],
			floor: null,
			size: [0.9, 1.4],
			chance: 0.8,
			yaw: [-0.5, 0.5],
			model: twin(poles),
		}),
		S({
			name: "rings",
			step: 9,
			z: [-6, -40],
			jitter: 0.45,
			air: [-3.57, -3.57],
			floor: null,
			does: 9,
			speed: 0.7,
			size: [1.2, 2.6],
			model: (m) => {
				ring(m, 1.6, 0.07, 0xffffff, 0);
				ring(m, 1.1, 0.05, 0xffffff, 0);
			},
		}),
		S({
			name: "birds below",
			step: 7,
			z: [-24, -60],
			air: [-20, -9],
			does: 2,
			speed: 0.6,
			floor: null,
			size: [0.9, 1.3],
			model: (m) => {
				m.box(0.7, 0.14, 0.14, 0x8a4a5e, {}, 0.05);
				for (const s of [-1, 1]) {
					m.card(
						[
							[-0.14, 0, 0],
							[0.2, 0, 0],
							[0.14, -0.08, s * 1.05],
						],
						0x8a4a5e,
						{ move: { kind: "flap", amount: 0.6, pivot: [0, 0, 0] } },
					);
				}
			},
		}),
	],
};

// ================================================================ the last
// page
const slabRoad = (m: Model, n: number, seed: number) => {
	const r = dice(seed);
	const C = 0x4a4641;
	const T = 0x948c7e;
	m.of(MAT.concrete);
	for (let i = 0; i < n; i++) {
		const x = i * 4.4;
		const last = i >= n - 2;
		const y = 9.5 - (last ? (i - n + 3) ** 2 * 1.5 : 0);
		m.box(
			4.0,
			1.1,
			6.4,
			C,
			{
				at: [x, y, (r() - 0.5) * 0.3],
				rot: [
					(r() - 0.5) * 0.05 + (last ? 0.25 : 0),
					0,
					last ? -0.28 * (i - n + 3) : (r() - 0.5) * 0.03,
				],
				top: T,
				open: true,
			},
			0.14,
		);
		if (i % 2 === 0 && i < n - 1) {
			m.box(1.5, 11, 3.6, 0x3b3733, { at: [x, 3.8, 0], open: true }, 0.18).box(
				3.0,
				0.9,
				5.4,
				0x3b3733,
				{ at: [x, 8.6, 0], open: true },
				0.12,
			);
		}
	}
	const x = (n - 1) * 4.4 + 2;
	m.of(MAT.iron);
	for (let i = 0; i < 9; i++) {
		strut(
			m,
			[x - 0.4, 4.3 + (i % 3) * 0.3, -2.6 + i * 0.66],
			[x + 1.4 + r() * 1.6, 2.6 + r() * 1.4, -2.7 + i * 0.68],
			0.07,
			0.05,
			0x2a2521,
			{ open: true },
			4,
		);
	}
	m.of(MAT.concrete);
	for (let i = 0; i < 4; i++) {
		m.box(
			1.6 + r() * 2,
			1,
			2 + r() * 2,
			C,
			{
				at: [x + r() * 6, 0.3, (r() - 0.5) * 7],
				rot: [r() * 0.6, r() * 3, r() * 0.6],
				top: T,
			},
			0.12,
		);
	}
	m.of(0);
};
export const last: { sights: Sight[]; far: Far[] } = {
	far: [
		{
			name: "the full stop",
			/*
			 * at the left, where the end always is: whoever is spoken of has the
			 * other side
			 */
			at: [-62, 22, -196],
			size: 0.6,
			follow: 1,
			every: 0,
			model: (m) => {
				m.of(MAT.ink).raw(new THREE.SphereGeometry(40, 64, 40), 0x050404, {
					open: true,
				});
				m.of(0);
			},
		},
	],
	sights: [
		S({
			name: "sentence that stopped",
			step: 58,
			z: [-24, -31],
			jitter: 0.14,
			sink: 0.4,
			size: [0.95, 1.1],
			yaw: [0.55, 0.85],
			patch: 0,
			shadow: true,
			model: (m) => slabRoad(m, 7, 4),
		}),
		S({
			name: "another",
			step: 43,
			z: [-44, -58],
			jitter: 0.3,
			sink: 0.4,
			size: [1, 1.5],
			yaw: [0.9, 1.5],
			model: (m) => slabRoad(m, 5, 12),
		}),
		S({
			name: "drawn letters",
			step: 1.5,
			z: [-6, -26],
			air: [-1.5, 9],
			does: 8,
			speed: 5.5,
			floor: null,
			size: [0.5, 1.5],
			model: (m) => {
				m.of(MAT.concrete)
					.box(0.62, 0.9, 0.12, 0xb9ae9a, { top: 0xe9dfca }, 0.03)
					.slab(0.34, 0.12, 0.14, 0x17120f, { at: [0, 0.16, 0] })
					.slab(0.12, 0.5, 0.14, 0x17120f, { at: [-0.12, -0.02, 0] });
				m.of(0);
			},
		}),
		S({
			name: "rubble",
			step: 5.2,
			z: [-6.4, -13],
			sink: 0.15,
			size: [0.4, 1.2],
			patch: 1,
			shadow: true,
			model: (m) =>
				m
					.of(MAT.concrete)
					.box(
						1.6,
						0.7,
						1.1,
						0x4a4641,
						{ at: [0, 0.25, 0], rot: [0.2, 0.3, 0.16], top: 0x9a9182 },
						0.08,
					)
					.box(
						0.7,
						0.5,
						0.6,
						0x4a4641,
						{ at: [1.2, 0.15, 0.4], rot: [0.4, 1, 0.2], top: 0x9a9182 },
						0.06,
					),
		}),
	],
};
