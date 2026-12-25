// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What the country is made of. A place is a shape of land, a sky, and a list of
 * kinds of thing with how often and how far away they stand. Colours follow the
 * house rules: one orange (the rider's), red only for threat, blue only for
 * help. So no red roofs, and the sea is bottle green.
 */

import type { Rng } from "../../util";
import type { Model, V3 } from "./kit";
import type { Sky } from "./light";

export type PlaceId = "field" | "library" | "harbour";
/**
 * The land at a point: height, colour, and how much of each pattern shows:
 * furrows, print, water, boards.
 */
export interface Land {
	y: number;
	colour: number;
	marks: [number, number, number, number];
}
export interface Kind {
	name: string;
	model: (m: Model) => void;
	/** Metres between one and the next. */
	step: number;
	/** Nearest and farthest z from the road. */
	z: [number, number];
	size?: [number, number];
	/** Stretch in y, for variety. */
	tall?: [number, number];
	yaw?: [number, number];
	/** Stands this far above the road instead of on the land. */
	air?: [number, number];
	sink?: number;
	does?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
	speed?: number;
	shadow?: boolean;
	/** Radius of the soft dark patch under it. */
	patch?: number;
	/** Glows: offset, radius, colour, strength. */
	glow?: [V3, number, number, number][];
	floor?: number | null;
	jitter?: number;
	/** Leave some out: the share that stands. */
	chance?: number;
	/**
	 * Stands this much further out to either side than a camera that looks
	 * straight ahead can see.
	 */
	wide?: number;
	/**
	 * Moves the whole row along by this much, so that rows can be fitted into
	 * each other.
	 */
	shift?: number;
}
export interface Place {
	id: PlaceId;
	name: string;
	sky: Omit<Sky, "glow" | "glowing" | "beams" | "beam"> & Partial<Sky>;
	road: { block: number; ink: number };
	wind: number;
	land: (x: number, z: number, away: number) => Land;
	kinds: Kind[];
}

const wave = (x: number, z: number) =>
	Math.sin(x * 0.061 + z * 0.043) * 0.55 +
	Math.sin(x * 0.023 - z * 0.071 + 1.7) * 0.8 +
	Math.sin(x * 0.13 + z * 0.021 + 4) * 0.2;
const ss = (a: number, b: number, v: number) => {
	const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
	return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, k: number) => {
	const f = (s: number) =>
		Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k);
	return (f(16) << 16) | (f(8) << 8) | f(0);
};
const TAU = Math.PI * 2;

/* ---------- the field: white noon over a dead plain ---------- */
/**
 * A pine that has stood in the wind for a hundred years: a bare black mast, and
 * what needles it has left all at the top and all on one side.
 */
const tree = (m: Model) => {
	m.tube(0.16, 0.09, 5.2, 0x211f1e, { rot: [0, 0, -0.07] }, 6).tube(
		0.09,
		0.04,
		2.6,
		0x211f1e,
		{ at: [0.36, 5.1, 0], rot: [0, 0, -0.26] },
		5,
	);
	const tuft = (
		x: number,
		y: number,
		z: number,
		r: number,
		a: number,
		h = 0.3,
	) => {
		for (let i = 0; i < 13; i++) {
			const t = i * 2.4 + a;
			const d = Math.sqrt((i + 0.5) / 13) * r * 1.25;
			const cx = x + Math.cos(t) * d * 1.3;
			const cz = z + Math.sin(t) * d * 0.8;
			const cy = y - d * d * h * 0.5 + ((i * 7) % 5) * 0.045;
			const w = r * (0.42 + ((i * 3) % 4) * 0.09);
			const q = t + 0.6;
			const c = Math.cos(q);
			const s = Math.sin(q);
			m.card(
				[
					[cx - c * w * 1.5, cy - 0.1 * w, cz - s * w],
					[cx - s * w * 0.42, cy + 0.1, cz + c * w * 0.42],
					[cx + c * w * 1.6, cy - 0.16 * w, cz + s * w],
					[cx + s * w * 0.42, cy + 0.02, cz - c * w * 0.42],
				],
				0x1a2320,
				{ top: i % 3 ? 0x4d5b48 : 0x6a765a, grass: i % 2 === 0 },
			);
		}
	};
	tuft(1.25, 7.5, 0, 0.95, 0.15);
	tuft(1.95, 7.0, 0.25, 0.8, 0.5, 0.24);
	tuft(0.75, 6.95, -0.2, 0.62, 0.9, 0.28);
	tuft(1.7, 6.35, -0.1, 0.55, 0.3, 0.22);
	for (const [x, y, a, l] of [
		[0.22, 4.7, -1.0, 1.5],
		[0.1, 3.6, 1.15, 0.7],
		[0.3, 5.4, -1.2, 1.4],
		[0.06, 2.6, -1.3, 0.5],
	] as const) {
		m.tube(0.045, 0.012, l, 0x211f1e, { at: [x, y, 0], rot: [0.1, 0, a] }, 4);
	}
};
/** One mast of a line that carries nothing now. Lattice, arms, insulators. */
const mast = (m: Model) => {
	const C = 0x39424a;
	for (const [x, z] of [
		[-1, -1],
		[1, -1],
		[1, 1],
		[-1, 1],
	]) {
		m.box(
			0.16,
			17,
			0.16,
			C,
			{
				at: [x * 0.95, 8.4, z * 0.95],
				rot: [-z * 0.072, 0, x * 0.072],
				open: true,
			},
			0.02,
		);
	}
	for (let i = 0; i < 7; i++) {
		const w = 2.9 - i * 0.36;
		const y = 1.5 + i * 2.2;
		for (const s of [-1, 1]) {
			m.slab(w * 1.2, 0.09, 0.09, C, {
				at: [0, y, 0.49 * w],
				rot: [0, 0, s * 0.62],
			})
				.slab(0.09, 0.09, w * 1.2, C, {
					at: [0.49 * w * s, y, 0],
					rot: [0.62, 0, 0],
				})
				.slab(0.09, 0.09, w * 1.2, C, {
					at: [0.49 * w * s, y, 0],
					rot: [-0.62, 0, 0],
				});
		}
		m.slab(w, 0.08, 0.08, C, { at: [0, y + 1.1, 0.48 * w] });
	}
	for (const [y, w] of [
		[13.2, 8.4],
		[16.4, 6.4],
	] as const) {
		m.box(w, 0.2, 0.3, C, { at: [0, y, 0], open: true }, 0.03);
		for (const s of [-1, 1]) {
			m.slab(w * 0.42, 0.1, 0.1, C, {
				at: [s * w * 0.24, y + 0.55, 0],
				rot: [0, 0, -s * 0.26],
			}).slab(0.12, 1.1, 0.12, 0xaeb8bc, { at: [s * w * 0.48, y - 0.6, 0] });
		}
	}
};
/**
 * What is left of older sentences: letters forty metres high, cast in concrete,
 * sunk in the crop.
 */
const old = (m: Model) => {
	const C = 0x8f9799;
	const T = 0xc9cecb;
	const b = (w: number, h: number, x: number, y: number, r = 0) =>
		m.box(w, h, 3.4, C, { at: [x, y, 0], rot: [0, 0, r], top: T }, 0.16);
	b(3.2, 22, -4.4, 10);
	b(9, 3.2, 0, 19.4);
	b(3.2, 14, 4.4, 14);
	b(7.6, 3, 0.4, 11.4);
	m.box(
		3.0,
		4.6,
		3.2,
		C,
		{ at: [5.4, 1.2, 1], rot: [0.2, 0.4, 0.9], top: T },
		0.2,
	);
	for (let i = 0; i < 4; i++) {
		m.slab(0.12, 2.2, 0.12, 0x4a3a30, {
			at: [3.4 + i * 0.6, 6.4, 0.4 - i * 0.3],
			rot: [0.1 * i, 0, 0.25 - i * 0.16],
		});
	}
};
const old2 = (m: Model) => {
	const C = 0x8f9799;
	const T = 0xc9cecb;
	const b = (w: number, h: number, x: number, y: number, r = 0) =>
		m.box(w, h, 3.2, C, { at: [x, y, 0], rot: [0, 0, r], top: T }, 0.16);
	b(3, 30, 0, 12, 0.16);
	b(10, 3, 1.4, 17.5, 0.16);
	m.box(9, 3, 3.2, C, { at: [8.4, 1.2, 2], rot: [0, 0.5, 0.12], top: T }, 0.2);
};
const W1 = 0x85714c;
const W2 = 0xd9c08a;
const W3 = 0xf1e2bb;
const stalks = (m: Model, n: number, spread: number, tall: number) => {
	for (let i = 0; i < n; i++) {
		const x = (i - (n - 1) / 2) * spread;
		const z = (((i * 5) % 7) - 3) * 0.13;
		const h = tall * (0.86 + ((i * 3) % 4) * 0.09);
		const lean = (((i * 7) % 5) - 2) * 0.05;
		const move = {
			kind: "sway",
			amount: 0.11,
			pivot: [x, 0, z] as V3,
		} as const;
		m.card(
			[
				[x - 0.022, 0, z],
				[x + 0.022, 0, z],
				[x + lean + 0.014, h, z],
			],
			W1,
			{ top: W2, grass: true, move },
		);
		m.card(
			[
				[x + lean - 0.045, h - 0.06, z],
				[x + lean + 0.045, h - 0.06, z],
				[x + lean * 1.8 + 0.06, h + 0.24, z],
				[x + lean * 2.4 + 0.03, h + 0.5, z],
				[x + lean * 1.6 - 0.05, h + 0.2, z],
			],
			W2,
			{ top: W3, grass: true, move },
		);
	}
};
const field: Place = {
	id: "field",
	name: "the field",
	wind: 1.1,
	road: { block: 0x3d3024, ink: 0xfaf1dc },
	sky: {
		mist: 0xe3bf8c,
		top: 0x7f9b9c,
		near: 42,
		far: 128,
		sun: 0xffd9a0,
		sunPower: 3.1,
		above: 0xd8dfdc,
		below: 0x7a5a38,
		fill: 1.25,
		disc: 1,
		roof: 0,
	},
	land(x, z, away) {
		const far = ss(10, 90, Math.abs(away));
		const w = wave(x * 0.6, z * 0.6);
		const y =
			-3.4 + w * (0.25 + far * 3.4) - far * 2.4 + ss(70, 120, -away) * 9;
		const strip = Math.sin(z * 0.075 + Math.sin(x * 0.011) * 2.2 + 0.7);
		const cut = Math.sin(x * 0.035 + Math.floor((z + 200) / 24) * 2.1);
		const crop =
			strip > 0.05
				? cut > 0.45
					? 0xb9a878
					: 0xdcc389
				: cut > 0.1
					? 0xcfba86
					: 0x9d9a7c;
		const path = ss(3.2, 1.7, Math.abs(away));
		return {
			y,
			colour: mix(crop, 0xb9b3a2, path),
			marks: [path < 0.5 ? 1 : 0.2 * (1 - path), 0, 0, 0],
		};
	},
	kinds: [
		{
			name: "barley",
			step: 0.16,
			z: [-3.2, -9.5],
			size: [0.95, 1.35],
			yaw: [-0.5, 0.5],
			model: (m) => stalks(m, 8, 0.16, 1.15),
		},
		{
			name: "barley far",
			step: 0.24,
			z: [-9.5, -26],
			size: [1, 1.5],
			yaw: [-0.5, 0.5],
			model: (m) => {
				for (let i = 0; i < 8; i++) {
					const x = (i - 3.5) * 0.27;
					const z = (((i * 3) % 5) - 2) * 0.2;
					const h = 1.05 + ((i * 3) % 4) * 0.12;
					const move = {
						kind: "sway",
						amount: 0.09,
						pivot: [x, 0, z] as V3,
					} as const;
					m.card(
						[
							[x - 0.05, 0, z],
							[x + 0.05, 0, z],
							[x + 0.09, h, z],
							[x + 0.05, h + 0.34, z],
							[x - 0.05, h, z],
						],
						W1,
						{ top: W3, grass: true, move },
					);
				}
			},
		},
		{
			name: "tuft",
			step: 0.24,
			z: [5, 11],
			size: [0.7, 0.98],
			yaw: [-0.5, 0.5],
			model: (m) => stalks(m, 7, 0.17, 0.95),
		},
		{
			name: "stones",
			step: 7.5,
			z: [2.6, 5.5],
			size: [0.6, 1.3],
			patch: 0.9,
			shadow: true,
			model: (m) =>
				m
					.box(
						1.1,
						0.5,
						0.8,
						0x9ea3a2,
						{ at: [0, 0.12, 0], rot: [0.12, 0.4, 0.2], top: 0xd5d8d3 },
						0.07,
					)
					.box(
						0.5,
						0.36,
						0.5,
						0x8b9191,
						{ at: [0.95, 0.06, 0.25], rot: [0.3, 1, 0.1], top: 0xc4c8c4 },
						0.06,
					)
					.slab(0.03, 0.8, 0.03, 0x5a4034, {
						at: [-0.3, 0.5, 0],
						rot: [0.2, 0, 0.5],
					})
					.slab(0.03, 0.7, 0.03, 0x5a4034, {
						at: [-0.1, 0.5, 0.1],
						rot: [-0.2, 0, 0.8],
					}),
		},
		{
			name: "tree",
			step: 23,
			z: [-21, -46],
			size: [1.5, 2.3],
			tall: [0.9, 1.2],
			patch: 1.6,
			shadow: true,
			model: tree,
		},
		{
			name: "wood",
			sink: 1.1,
			step: 4.4,
			z: [-74, -100],
			size: [1.1, 2.1],
			tall: [0.8, 1.35],
			model: (m) => {
				for (const [x, z, h, r] of [
					[0, 0, 6.4, 0.55],
					[1.1, 0.5, 4.6, 0.5],
					[-0.9, 0.3, 5.2, 0.42],
					[0.5, -0.6, 7.4, 0.4],
				] as const) {
					m.tube(
						r,
						0.03,
						h,
						0x222c2a,
						{
							at: [x, 0.3, z],
							rot: [0.02 * x, 0, -0.03 * z - 0.02],
							top: 0x3f4c44,
						},
						5,
					).ball(
						r * 1.25,
						0x222c2a,
						{ at: [x + 0.15, h * 0.3, z], scale: [1, 1.8, 1], top: 0x3f4c44 },
						1,
						0.7,
					);
				}
			},
		},
		{
			name: "poplar",
			step: 27,
			z: [-56, -72],
			size: [1.0, 1.5],
			patch: 1.2,
			chance: 0.8,
			model: (m) => {
				for (let i = 0; i < 5; i++) {
					const x = (i - 2) * 1.5;
					const h = 6.5 + ((i * 7) % 4) * 0.9;
					m.tube(0.1, 0.03, h, 0x1f2222, { at: [x, 0, (i % 2) * 0.4] }, 4).ball(
						0.5,
						0x20292a,
						{
							at: [x, h * 0.62, (i % 2) * 0.4],
							scale: [0.75, h * 0.72, 0.75],
							top: 0x4a5648,
						},
						2,
						0.5,
					);
				}
			},
		},
		{
			name: "barn",
			step: 41,
			sink: 0.2,
			z: [-58, -84],
			size: [1.15, 1.5],
			yaw: [-0.5, 0.3],
			patch: 4,
			model: (m) => {
				m.box(5.6, 2.6, 3.4, 0xc9cbc4, { at: [0, 1.3, 0] }, 0.04);
				for (const s of [-1, 1]) {
					m.box(
						6,
						0.16,
						2.6,
						0x3b434a,
						{ at: [0, 3.35, s * 0.95], rot: [s * 0.72, 0, 0], top: 0x59636b },
						0.03,
					);
				}
				m.box(0.5, 1.6, 0.5, 0x8d8f8a, { at: [1.6, 4.3, 0] }, 0.04)
					.slab(0.9, 1.5, 0.06, 0x23282c, { at: [-1.4, 0.8, 1.72] })
					.slab(0.6, 0.7, 0.06, 0x23282c, { at: [0.4, 1.4, 1.72] })
					.slab(0.6, 0.7, 0.06, 0x23282c, { at: [1.6, 1.4, 1.72] })
					.box(
						3,
						1.9,
						2.6,
						0xb7bab4,
						{ at: [4.4, 0.95, 0.4], top: 0xcfd1ca },
						0.04,
					);
			},
		},
		{
			name: "mast",
			step: 34,
			z: [-50, -51],
			jitter: 0,
			size: [1.5, 1.5],
			yaw: [0.0, 0.01],
			patch: 2,
			model: mast,
		},
		{
			name: "wires",
			step: 34,
			z: [-50.4, -50.5],
			jitter: 0,
			size: [1.5, 1.5],
			yaw: [0, 0.01],
			model: (m) => {
				for (const [y, z] of [
					[12.0, 0],
					[15.2, 0],
				] as const) {
					for (let i = 0; i < 6; i++) {
						const a = -11.33 + i * 3.777;
						const sag = (x: number) => 2.6 * ((x / 11.33) ** 2 - 1);
						const x0 = a;
						const x1 = a + 3.777;
						const y0 = y + sag(x0);
						const y1 = y + sag(x1);
						m.slab(Math.hypot(x1 - x0, y1 - y0), 0.05, 0.05, 0x39424a, {
							at: [(x0 + x1) / 2 + 11.33, (y0 + y1) / 2, z],
							rot: [0, 0, Math.atan2(y1 - y0, x1 - x0)],
						});
					}
				}
			},
		},
		{
			name: "old letter",
			step: 74,
			z: [-88, -100],
			size: [1.25, 1.7],
			yaw: [-0.45, 0.3],
			sink: 2.4,
			patch: 6,
			model: old,
		},
		{
			name: "older letter",
			step: 97,
			z: [-104, -116],
			size: [1.4, 1.9],
			yaw: [-0.3, 0.5],
			sink: 3,
			patch: 6,
			model: old2,
		},
		{
			name: "windmill",
			step: 131,
			sink: 0.35,
			z: [-112, -118],
			size: [4.4, 5],
			yaw: [0.2, 0.45],
			jitter: 0.12,
			shadow: false,
			model: (m) => {
				m.tube(0.28, 0.16, 8.6, 0xdfe3e2, { top: 0xf6f8f7 }, 10)
					.box(1.1, 0.36, 0.36, 0xd3d8d8, { at: [0, 8.7, 0.2] }, 0.08)
					.ball(0.24, 0xd3d8d8, { at: [0, 8.7, 0.62] });
				for (let i = 0; i < 3; i++) {
					const a = (i * TAU) / 3;
					const p: V3 = [0, 8.7, 0.62];
					const c = Math.cos(a);
					const s = Math.sin(a);
					m.box(
						0.26,
						5.2,
						0.05,
						0xe6eaea,
						{
							at: [-s * 2.6, 8.7 + c * 2.6, 0.62],
							rot: [0, 0, a],
							open: true,
							move: { kind: "spin", amount: 0.28, pivot: p },
						},
						0.02,
					);
				}
			},
		},
		{
			name: "ridge",
			step: 34,
			z: [-118, -124],
			size: [1.2, 2],
			yaw: [-0.3, 0.3],
			sink: 3,
			model: (m) =>
				m.ball(
					20,
					0x9aa6a8,
					{ scale: [1.9, 0.42, 0.6], top: 0xc6ccc6, open: true },
					2,
					0.2,
				),
		},
		{
			name: "rooks",
			step: 3.2,
			z: [-20, -62],
			air: [6, 26],
			does: 2,
			speed: 1,
			floor: null,
			size: [0.5, 0.75],
			model: (m) =>
				m
					.box(0.62, 0.13, 0.13, 0x15181b, {}, 0.05)
					.card(
						[
							[-0.16, 0.03, 0],
							[0.2, 0.03, 0],
							[0.14, 0.05, 0.95],
						],
						0x15181b,
						{ move: { kind: "flap", amount: 1, pivot: [0, 0, 0] } },
					)
					.card(
						[
							[-0.16, 0.03, 0],
							[0.2, 0.03, 0],
							[0.14, 0.05, -0.95],
						],
						0x15181b,
						{ move: { kind: "flap", amount: 1, pivot: [0, 0, 0] } },
					),
		},
		{
			name: "seeds",
			step: 1.3,
			z: [-4, -16],
			air: [0.2, 6],
			does: 3,
			speed: 0.8,
			floor: null,
			size: [0.6, 1.1],
			model: (m) =>
				m
					.card(
						[
							[-0.04, 0, 0],
							[0.04, 0, 0],
							[0.01, 0.13, 0],
						],
						0xf8ecca,
						{ glow: 0.5 },
					)
					.card(
						[
							[0, 0, -0.04],
							[0, 0, 0.04],
							[0.01, 0.13, 0],
						],
						0xf8ecca,
						{ glow: 0.5 },
					),
		},
	],
};

/*
 * ---------- the library: a canyon of shelves at night, on ground made of open
 * pages ----------
 */
const MAHOG = 0x5e3a28;
const DARKW = 0x3f281e;
const PAGE = 0xe9dcbd;
const COVERS = [
	0x66613c, 0x4b5550, 0x8a7140, 0x5b4654, 0x7a5a3a, 0x3f4a3c, 0x9b8a62,
];
const BRASS = 0xb08d45;
const book = (
	m: Model,
	w: number,
	h: number,
	d: number,
	c: number,
	at: V3,
	yaw = 0,
) =>
	m.box(w, h, d, c, { at, rot: [0, yaw, 0] }, 0.04).box(
		w * 0.96,
		h * 0.7,
		d * 0.94,
		PAGE,
		{
			at: [
				at[0] + Math.cos(yaw) * w * 0.035,
				at[1],
				at[2] - Math.sin(yaw) * w * 0.035 + 0.05,
			],
			rot: [0, yaw, 0],
		},
		0.02,
	);
const shelf = (m: Model, rows: number, cols: number, plain: boolean) => {
	const w = 6;
	const rh = 2;
	const h = rows * rh + 0.8;
	m.box(0.36, h, 1.3, MAHOG, { at: [-w / 2, h / 2, 0] }, 0.06)
		.box(0.36, h, 1.3, MAHOG, { at: [w / 2, h / 2, 0] }, 0.06)
		.slab(w, h, 0.12, 0x2a1b15, { at: [0, h / 2, -0.5] });
	if (!plain) {
		m.box(w + 0.9, 0.42, 1.6, MAHOG, { at: [0, h, 0], top: 0x7d5038 }, 0.1);
	}
	for (let r = 0; r <= rows; r++) {
		const y = 0.45 + r * rh;
		if (r < rows || plain) {
			m.slab(w, 0.18, 1.2, 0x74492f, { at: [0, y, 0] });
		}
		if (r === rows) {
			break;
		}
		let x = -w / 2 + 0.3;
		let i = r * 3;
		while (x < w / 2 - 0.5) {
			const bw = (w / cols) * (0.7 + ((i * 7) % 5) * 0.13);
			const bh = 1.15 + ((i * 5) % 6) * 0.11;
			const gap = (i * 11 + r * 5) % 13 === 0;
			if (!gap && x + bw < w / 2 - 0.15) {
				m.slab(bw * 0.93, bh, 0.86, COVERS[(i * 3 + r) % 7], {
					at: [x + bw / 2, y + 0.09 + bh / 2, 0.08],
					rot: [0, 0, (i * 5) % 9 === 0 ? 0.1 : 0],
					top: i % 4 === 1 ? 0xa5915c : undefined,
				});
			}
			x += bw;
			i++;
		}
	}
};
const library: Place = {
	id: "library",
	name: "the library",
	wind: 0.5,
	road: { block: 0x332420, ink: 0xfbf0d6 },
	sky: {
		mist: 0x644831,
		top: 0x1d1514,
		near: 38,
		far: 122,
		sun: 0xffcf92,
		sunPower: 2.5,
		above: 0xb89a7a,
		below: 0x5a3c26,
		fill: 1.25,
		disc: 0,
		roof: 1,
	},
	land(x, z, away) {
		const w = 26;
		const u = (((x + 9 + Math.floor((z + 300) / 21) * 11) % w) + w) % w;
		const k = Math.abs(u / w - 0.5) * 2;
		const v = (((z + 300) % 21) + 21) % 21;
		const edge = ss(0, 0.7, v) * ss(21, 20.3, v);
		const page = (Math.sqrt(1 - (1 - k) ** 2.2) * (1 - k * 0.45) + 0.1) * edge;
		const far = ss(8, 40, Math.abs(away));
		const y = -4.4 + page * (1 + far * 1.9) - ss(3, 10, away) * 0.6 + far * 0.8;
		return {
			y,
			colour: edge < 0.5 ? 0x5a4230 : mix(0x9a835e, 0xd9c79f, ss(0.02, 0.4, k)),
			marks: [
				0,
				edge > 0.9 && k > 0.12 && k < 0.88 && v > 2.4 && v < 18.6 ? 1 : 0,
				0,
				0,
			],
		};
	},
	kinds: [
		{
			name: "shelf",
			step: 7.6,
			z: [-15, -17.5],
			size: [1, 1.22],
			tall: [0.9, 1.25],
			yaw: [-0.12, 0.12],
			patch: 4,
			shadow: true,
			jitter: 0.1,
			model: (m) => shelf(m, 5, 11, false),
		},
		{
			name: "stacks",
			step: 10.5,
			z: [-33, -42],
			size: [2.3, 3],
			tall: [0.9, 1.3],
			yaw: [-0.16, 0.16],
			patch: 3,
			jitter: 0.2,
			model: (m) => shelf(m, 6, 7, false),
		},
		{
			name: "cliff of books",
			step: 30,
			z: [-72, -86],
			size: [6.5, 8],
			yaw: [-0.1, 0.1],
			jitter: 0.2,
			model: (m) => shelf(m, 6, 6, true),
		},
		{
			name: "tower",
			step: 8.2,
			z: [-7.5, -11.5],
			size: [0.8, 1.25],
			patch: 1.5,
			shadow: true,
			model: (m) => {
				let y = 0.05;
				for (let i = 0; i < 6; i++) {
					const h = 0.34 + ((i * 5) % 3) * 0.1;
					book(
						m,
						1.9 - (i % 3) * 0.2,
						h,
						1.35 - (i % 2) * 0.14,
						COVERS[(i * 4) % 7],
						[Math.sin(i * 1.9) * 0.14, y + h / 2, 0],
						Math.sin(i * 2.3) * 0.3,
					);
					y += h;
				}
			},
		},
		{
			name: "small tower",
			step: 5.6,
			z: [3.6, 8],
			size: [0.55, 0.95],
			patch: 1.5,
			shadow: true,
			model: (m) => {
				let y = 0.02;
				for (let i = 0; i < 3; i++) {
					const h = 0.36 + (i % 2) * 0.12;
					book(
						m,
						1.9 - i * 0.2,
						h,
						1.35,
						COVERS[(i * 3 + 2) % 7],
						[Math.sin(i * 2.9) * 0.12, y + h / 2, 0],
						Math.sin(i * 1.7 + 1) * 0.35,
					);
					y += h;
				}
			},
		},
		{
			name: "ladder",
			step: 23,
			z: [-13.2, -13.8],
			size: [1.1, 1.3],
			shadow: true,
			patch: 0.8,
			model: (m) => {
				for (const x of [-0.45, 0.45]) {
					m.box(
						0.13,
						8.4,
						0.13,
						BRASS,
						{ at: [x, 4.1, -0.9], rot: [-0.2, 0, 0] },
						0.03,
					);
				}
				for (let i = 0; i < 9; i++) {
					m.slab(0.9, 0.09, 0.13, 0x9a7a44, {
						at: [0, 0.7 + i * 0.88, -0.2 - i * 0.18],
					});
				}
			},
		},
		{
			name: "lamp",
			step: 12.5,
			z: [-6.6, -9.5],
			air: [6.2, 8.2],
			size: [0.95, 1.15],
			does: 0,
			floor: null,
			glow: [
				[[0, 0.1, 0], 3.4, 0xffc477, 0.62],
				[[0, 0, 0], 1, 0xffe9bd, 0.7],
			],
			model: (m) =>
				m
					.tube(0.025, 0.025, 22, 0x2a2018, { at: [0, 0.7, 0] }, 4)
					.tube(
						0.95,
						0.24,
						0.6,
						0x3f5a48,
						{ at: [0, 0.18, 0], top: 0x587a62 },
						12,
					)
					.tube(0.16, 0.12, 0.2, BRASS, { at: [0, 0.72, 0] }, 8)
					.ball(0.32, 0xffe6b0, { at: [0, 0.14, 0], glow: 2.6 }),
		},
		{
			name: "far lamp",
			step: 9.5,
			z: [-26, -48],
			air: [7, 19],
			size: [1, 1.5],
			floor: null,
			glow: [[[0, 0, 0], 2.6, 0xffbf70, 0.42]],
			model: (m) =>
				m
					.tube(0.03, 0.03, 26, 0x2a2018, { at: [0, 0.4, 0] }, 3)
					.tube(0.7, 0.2, 0.44, 0x3f5a48, { at: [0, 0.1, 0] }, 7)
					.ball(0.28, 0xffe6b0, { at: [0, 0.06, 0], glow: 2.4 }, 0),
		},
		{
			name: "ink",
			step: 27,
			z: [-6.4, -7.4],
			size: [1, 1.2],
			patch: 1.1,
			shadow: true,
			model: (m) =>
				m
					.box(1.5, 0.9, 1.5, 0x3c4a4a, { at: [0, 0.45, 0] }, 0.22)
					.tube(0.42, 0.36, 0.35, 0x2b3434, { at: [0, 0.88, 0] }, 10)
					.card(
						[
							[0.1, 0.9, 0],
							[0.32, 1.7, 0.02],
							[1.5, 3.9, 0.05],
							[0.62, 2.7, 0],
						],
						PAGE,
						{
							top: 0xfff7e0,
							move: { kind: "sway", amount: 0.02, pivot: [0.1, 0.9, 0] },
						},
					),
		},
		{
			name: "candle",
			step: 9,
			z: [-6.2, -7.2],
			size: [0.8, 1.1],
			patch: 0.6,
			glow: [[[0, 1.32, 0], 1.7, 0xffc070, 0.55]],
			model: (m) =>
				m
					.tube(0.42, 0.36, 0.12, BRASS, {}, 9)
					.tube(0.16, 0.14, 0.95, 0xf1e6cd, { at: [0, 0.1, 0] }, 7)
					.ball(
						0.09,
						0xfff1c4,
						{ at: [0, 1.22, 0], scale: [1, 2, 1], glow: 3 },
						0,
					),
		},
		{
			name: "globe",
			step: 104,
			z: [-12.2, -12.8],
			size: [1.5, 1.6],
			patch: 1.5,
			jitter: 0.1,
			shadow: true,
			yaw: [-0.2, 0.2],
			model: (m) => {
				m.tube(1.1, 0.85, 0.3, DARKW, {}, 12)
					.tube(0.24, 0.3, 1.4, BRASS, { at: [0, 0.25, 0] }, 8)
					.ball(
						1.75,
						0x6c7466,
						{
							at: [0, 3.3, 0],
							top: 0x8f957c,
							move: { kind: "beam", amount: 0.12, pivot: [0, 3.3, 0] },
						},
						2,
					);
				for (const [a, b, s] of [
					[0.4, 0.3, 0.8],
					[2, 0.1, 1],
					[3.6, 0.5, 0.7],
					[5, -0.3, 0.9],
					[1.2, -0.6, 0.6],
					[2.9, -0.5, 0.7],
				]) {
					m.ball(
						0.75 * s,
						0xd8cda4,
						{
							at: [
								Math.sin(a) * Math.cos(b) * 1.3,
								3.3 + Math.sin(b) * 1.3,
								Math.cos(a) * Math.cos(b) * 1.3,
							],
							open: true,
							move: { kind: "beam", amount: 0.12, pivot: [0, 3.3, 0] },
						},
						1,
						0.25,
					);
				}
				for (let i = 0; i < 14; i++) {
					const a = -0.3 + (i / 13) * 3.5;
					m.box(
						0.13,
						0.52,
						0.2,
						BRASS,
						{
							at: [Math.sin(a) * 2.05, 3.3 - Math.cos(a) * 2.05, 0],
							rot: [0, 0, a + 1.57],
						},
						0.03,
					);
				}
			},
		},
		{
			name: "pages",
			step: 2.3,
			z: [-7, -23],
			air: [2.4, 9.5],
			does: 3,
			speed: 0.8,
			floor: null,
			size: [0.75, 1.3],
			yaw: [0, TAU],
			model: (m) => {
				for (const s of [-1, 1]) {
					m.card(
						[
							[0, 0, -0.32],
							[0, 0, 0.32],
							[s * 0.42, 0.1, 0.32],
							[s * 0.42, 0.1, -0.32],
						],
						0xf1e7cc,
						{
							glow: 0.12,
							move: { kind: "curl", amount: 0.7, pivot: [0, 0, 0] },
						},
					);
				}
			},
		},
		{
			name: "motes",
			step: 1.2,
			z: [-5, -15],
			air: [0.5, 6],
			does: 3,
			speed: 0.28,
			floor: null,
			size: [0.6, 1.2],
			model: (m) =>
				m
					.card(
						[
							[-0.035, 0, 0],
							[0.035, 0, 0],
							[0, 0.07, 0],
						],
						0xffdf9e,
						{ glow: 1.8 },
					)
					.card(
						[
							[0, 0, -0.035],
							[0, 0, 0.035],
							[0, 0.07, 0],
						],
						0xffdf9e,
						{ glow: 1.8 },
					),
		},
	],
};

/* ---------- the harbour: dawn mist, bottle green water ---------- */
const TIMBER = 0x6d5a47;
const WETW = 0x463a30;
const PLASTER = 0xd9cdb2;
const ROOF = 0x59615c;
const SAIL = 0xf0e6cd;
const ROCK = 0x6b6c64;
const HULL = 0x3f4c45;
const WARM = 0xffdc97;
const hull = (
	m: Model,
	l: number,
	w: number,
	h: number,
	c: number,
	y: number,
) => {
	m.box(l, h, w, c, { at: [0, y, 0], top: 0x5d6d62 }, 0.22)
		.box(
			l * 0.3,
			h * 0.92,
			w * 0.72,
			c,
			{ at: [-l * 0.56, y + 0.04, 0], rot: [0, 0, -0.16], top: 0x5d6d62 },
			0.24,
		)
		.box(
			l * 0.22,
			h * 0.95,
			w * 0.8,
			c,
			{ at: [l * 0.52, y + 0.05, 0], rot: [0, 0, 0.12], top: 0x5d6d62 },
			0.2,
		)
		.box(
			l * 1.22,
			0.12,
			w * 1.05,
			0xcfc09c,
			{ at: [-0.05, y + h / 2, 0] },
			0.05,
		);
};
const house = (
	m: Model,
	x: number,
	w: number,
	h: number,
	c: number,
	i: number,
) => {
	m.box(w, h, 2.4, c, { at: [x, h / 2, 0] }, 0.05);
	for (const s of [-1, 1]) {
		m.box(
			w * 0.66,
			0.18,
			2.7,
			ROOF,
			{
				at: [x + s * w * 0.27, h + w * 0.24, 0],
				rot: [0, 0, -s * 0.78],
				top: 0x7b827a,
			},
			0.04,
		);
	}
	m.slab(w * 0.5, w * 0.42, 2.2, c, {
		at: [x, h + w * 0.1, 0],
		rot: [0, 0, 0.785],
		scale: [1, 1, 1],
	});
	for (let y = 0; y < Math.floor(h / 1.25); y++) {
		for (const s of [-1, 1]) {
			m.slab(w * 0.17, 0.46, 0.06, (y * 3 + i + s) % 3 ? 0x4c5450 : WARM, {
				at: [x + s * w * 0.22, 0.8 + y * 1.2, 1.22],
				glow: (y * 3 + i + s) % 3 ? 0 : 1.6,
			});
		}
	}
};
const harbour: Place = {
	id: "harbour",
	name: "the harbour",
	wind: 1.3,
	road: { block: 0x2f332f, ink: 0xf6f1df },
	sky: {
		mist: 0xc6c6b4,
		top: 0x7a9694,
		near: 36,
		far: 122,
		sun: 0xffe3bd,
		sunPower: 2.7,
		above: 0xcfdcd6,
		below: 0x4d5a50,
		fill: 1.35,
		disc: 0.85,
		roof: 0,
	},
	land(x, z, away) {
		const bar =
			Math.sin(x * 0.047 + 0.6) * 0.8 +
			Math.sin(x * 0.11 + z * 0.16) * 0.5 +
			Math.sin(z * 0.23 - x * 0.02 + 2) * 0.7;
		const near = ss(2, 6, Math.abs(away)) * ss(30, 16, Math.abs(away));
		const shore = ss(-52, -72, z);
		const sand =
			-4.6 +
			(bar - 0.55) * 1.7 * near +
			shore * 6.5 +
			ss(-72, -110, z) * 9 * (0.6 + 0.4 * Math.sin(x * 0.045));
		const wet = ss(0.2, -0.15, sand + 3.6);
		const y = Math.max(sand, -3.62);
		return {
			y,
			colour:
				wet > 0.5
					? away < 0
						? 0x496a5f
						: 0x3d5a52
					: shore > 0.5
						? mix(0x8d8a6c, 0x6b7a5e, ss(0.6, 1, shore))
						: mix(0x8f8264, 0xc2b28a, ss(-3.6, -2.8, sand)),
			marks: [0, 0, wet, 0],
		};
	},
	kinds: [
		{
			name: "piles",
			step: 3.4,
			z: [-4.6, -6.4],
			size: [0.85, 1.15],
			tall: [0.7, 1.35],
			sink: 1,
			patch: 0.7,
			shadow: true,
			model: (m) =>
				m
					.tube(0.24, 0.21, 3.6, WETW, { top: 0x8a765e }, 7)
					.box(0.5, 0.14, 0.5, 0x9b8a70, { at: [0, 3.62, 0] }, 0.04)
					.tube(0.285, 0.285, 0.26, 0xb7a988, { at: [0, 2.6, 0] }, 7),
		},
		{
			name: "jetty",
			step: 15,
			z: [-10.5, -11.5],
			sink: 0.5,
			patch: 3.4,
			shadow: true,
			jitter: 0.12,
			yaw: [-0.06, 0.06],
			glow: [[[2.2, 3.9, 0.7], 2.1, WARM, 0.6]],
			model: (m) => {
				for (let i = 0; i < 9; i++) {
					m.slab(0.7, 0.13, 2.4, i % 3 ? TIMBER : 0x7d6a54, {
						at: [-3.2 + i * 0.8, 1.72, 0],
						open: false,
					});
				}
				for (const x of [-3, 0, 3]) {
					for (const z of [-0.95, 0.95]) {
						m.tube(0.16, 0.15, 2.7, WETW, { at: [x, 0, z] }, 6);
					}
				}
				m.box(0.13, 2.4, 0.13, WETW, { at: [2.2, 2.9, 0.7] }, 0.03)
					.box(0.36, 0.44, 0.36, WARM, { at: [2.2, 3.9, 0.7], glow: 1.8 }, 0.06)
					.box(0.5, 0.1, 0.5, WETW, { at: [2.2, 4.18, 0.7] }, 0.03)
					.box(
						0.9,
						0.8,
						0.9,
						0x9a8058,
						{ at: [-2.2, 2.2, -0.2], rot: [0, 0.3, 0] },
						0.06,
					)
					.box(
						0.7,
						0.6,
						0.7,
						0x8a7350,
						{ at: [-1.2, 2.1, 0.25], rot: [0, -0.2, 0] },
						0.05,
					)
					.tube(0.4, 0.4, 0.9, 0x76614a, { at: [-0.1, 1.78, -0.5] }, 9);
			},
		},
		{
			name: "boat",
			step: 14,
			z: [-14, -23],
			size: [1, 1.35],
			yaw: [-0.5, 0.5],
			does: 1,
			sink: 0.1,
			patch: 3,
			shadow: true,
			model: (m) => {
				hull(m, 4.4, 1.7, 1, HULL, 0.45);
				m.box(1.3, 0.95, 1.15, PLASTER, { at: [0.95, 1.4, 0] }, 0.07)
					.box(1.6, 0.14, 1.4, ROOF, { at: [0.95, 1.94, 0] }, 0.05)
					.slab(0.5, 0.36, 1.2, 0x4c5450, { at: [0.75, 1.52, 0] })
					.tube(0.09, 0.06, 4.6, TIMBER, { at: [-0.5, 0.9, 0] }, 6)
					.card(
						[
							[-0.42, 1.5, 0],
							[-0.42, 5.2, 0],
							[1.9, 2.3, 0.35],
						],
						SAIL,
						{
							top: 0xfff8e6,
							move: { kind: "sway", amount: 0.012, pivot: [0, 0, 0] },
						},
					)
					.card(
						[
							[-0.62, 1.5, 0],
							[-0.62, 4.6, 0],
							[-2.5, 1.3, 0.2],
						],
						0xe2d6b8,
						{
							top: 0xf6ecd2,
							move: { kind: "sway", amount: 0.012, pivot: [0, 0, 0] },
						},
					);
			},
		},
		{
			name: "rowing boat",
			step: 19,
			z: [5.4, 8.2],
			size: [0.9, 1.05],
			yaw: [-0.6, 0.6],
			does: 1,
			patch: 1.9,
			shadow: true,
			model: (m) => {
				m.box(
					2.8,
					0.55,
					1.15,
					0x7b6a50,
					{ at: [0, 0.2, 0], top: 0xa08d6b },
					0.2,
				).box(2.4, 0.3, 0.82, 0x3b3128, { at: [0, 0.42, 0] }, 0.1);
				for (const x of [-0.6, 0.5]) {
					m.box(0.26, 0.08, 1, 0xb19c76, { at: [x, 0.56, 0] }, 0.03);
				}
				m.box(
					2.4,
					0.07,
					0.07,
					0xb19c76,
					{ at: [0.2, 0.7, 0.3], rot: [0, 0.35, 0.06] },
					0.02,
				);
			},
		},
		{
			name: "buoy",
			step: 17,
			z: [3.8, 6.5],
			size: [0.8, 1],
			does: 1,
			speed: 1.5,
			patch: 0.8,
			shadow: true,
			model: (m) =>
				m
					.ball(0.55, 0xc8b26a, { at: [0, 0.1, 0], top: 0xe5d694 })
					.tube(0.3, 0.1, 1.1, 0x4f5a52, { at: [0, 0.45, 0] }, 7)
					.box(0.2, 0.24, 0.2, WARM, { at: [0, 1.65, 0], glow: 1.6 }, 0.05),
		},
		{
			name: "rocks",
			step: 7.5,
			z: [-6.5, -13],
			size: [0.7, 1.5],
			sink: 0.15,
			patch: 1.7,
			shadow: true,
			model: (m) =>
				m
					.ball(
						1,
						ROCK,
						{ at: [0, 0.2, 0], scale: [1.4, 0.9, 1], top: 0x9a998a },
						1,
						0.35,
					)
					.ball(0.6, ROCK, { at: [1.3, 0, 0.3], top: 0x8e8e80 }, 1, 0.35)
					.ball(0.4, 0x56594f, { at: [-1.3, 0, 0.4] }, 1, 0.3),
		},
		{
			name: "spray",
			step: 1.25,
			z: [-6.5, -12],
			does: 4,
			speed: 1.6,
			floor: null,
			size: [0.6, 1.4],
			model: (m) => m.ball(0.12, 0xeef1e6, { glow: 0.35 }, 0),
		},
		{
			name: "crane",
			step: 41,
			z: [-27, -31],
			size: [1.7, 2.1],
			yaw: [-0.5, 0.4],
			patch: 1.6,
			sink: 0.6,
			shadow: false,
			model: (m) => {
				m.box(2.2, 1, 2.2, 0x7c7766, { at: [0, 0.6, 0] }, 0.1);
				for (const x of [-0.6, 0.6]) {
					for (const z of [-0.6, 0.6]) {
						m.box(0.16, 5.2, 0.16, 0x5c5444, { at: [x, 3.6, z] }, 0.03);
					}
				}
				for (let i = 0; i < 4; i++) {
					m.slab(1.4, 0.1, 0.1, 0x5c5444, {
						at: [0, 1.8 + i * 1.2, 0.62],
						rot: [0, 0, i % 2 ? 0.7 : -0.7],
					});
				}
				m.box(1.7, 1.1, 1.5, 0x8d7c55, { at: [0, 6.5, 0] }, 0.08)
					.box(
						6,
						0.2,
						0.24,
						0x5c5444,
						{ at: [-3, 8, 0], rot: [0, 0, -0.42] },
						0.04,
					)
					.slab(0.04, 4.6, 0.04, 0x2f2a24, { at: [-5.6, 6.9, 0] })
					.box(
						0.9,
						0.7,
						0.9,
						0x9a8058,
						{
							at: [-5.6, 4.5, 0],
							move: { kind: "sway", amount: 0.03, pivot: [-5.6, 9, 0] },
						},
						0.05,
					);
			},
		},
		{
			name: "town",
			step: 10.5,
			z: [-61, -66],
			size: [1.75, 2.2],
			yaw: [-0.08, 0.08],
			sink: 0.5,
			jitter: 0.1,
			patch: 4,
			glow: [[[0.5, 1.6, 1.6], 2, WARM, 0.32]],
			model: (m) => {
				house(m, -2.4, 1.9, 2.9, PLASTER, 0);
				house(m, -0.5, 1.7, 3.8, 0xb9a27a, 1);
				house(m, 1.3, 1.8, 2.7, 0xcfc4ac, 2);
				house(m, 3, 1.5, 3.3, 0xa7a68e, 0);
			},
		},
		{
			name: "lighthouse",
			step: 112,
			z: [-39, -42],
			size: [2.4, 2.6],
			patch: 3,
			jitter: 0.1,
			sink: 1.2,
			shadow: false,
			glow: [
				[[0, 7.15, 0], 4.2, 0xffe2a4, 0.75],
				[[0, 7.15, 0], 1.3, 0xfff6dc, 0.9],
			],
			model: (m) => {
				m.ball(
					2.1,
					ROCK,
					{ at: [0, 0.1, 0], scale: [1.5, 0.6, 1.1], top: 0x99988a },
					2,
					0.28,
				);
				for (let i = 0; i < 5; i++) {
					m.tube(
						1.02 - i * 0.09,
						0.93 - i * 0.09,
						1.1,
						i % 2 ? 0x4b5a50 : 0xeee6d2,
						{ at: [0, 0.9 + i * 1.1, 0] },
						12,
					);
				}
				m.tube(0.92, 0.92, 0.18, 0x4b5a50, { at: [0, 6.4, 0] }, 12)
					.tube(0.42, 0.42, 1, 0xfff1c8, { at: [0, 6.6, 0], glow: 2.4 }, 8)
					.tube(0.66, 0.05, 0.7, 0x4b5a50, { at: [0, 7.6, 0] }, 12);
				m.box(1.7, 1.1, 1.3, PLASTER, { at: [1.7, 1.3, 0.2] }, 0.05).box(
					2,
					0.14,
					1.6,
					ROOF,
					{ at: [1.7, 1.95, 0.2], rot: [0, 0, 0.1] },
					0.04,
				);
			},
		},
		{
			name: "gulls",
			step: 6,
			z: [-9, -26],
			air: [4.2, 10],
			does: 2,
			speed: 0.75,
			floor: null,
			size: [0.9, 1.3],
			model: (m) =>
				m
					.box(0.72, 0.2, 0.2, 0xf5f0e2, {}, 0.08)
					.box(0.16, 0.07, 0.07, 0xd8b45a, { at: [-0.42, 0, 0] }, 0.02)
					.card(
						[
							[-0.15, 0.04, 0],
							[0.2, 0.04, 0],
							[0.16, 0.06, 0.95],
							[-0.02, 0.06, 0.95],
						],
						0xf5f0e2,
						{ move: { kind: "flap", amount: 0.8, pivot: [0, 0, 0] } },
					)
					.card(
						[
							[-0.15, 0.04, 0],
							[0.2, 0.04, 0],
							[0.16, 0.06, -0.95],
							[-0.02, 0.06, -0.95],
						],
						0xf5f0e2,
						{ move: { kind: "flap", amount: 0.8, pivot: [0, 0, 0] } },
					),
		},
		{
			name: "cloud bank",
			step: 33,
			z: [-100, -118],
			size: [4, 6],
			air: [14, 24],
			does: 1,
			speed: 0.1,
			floor: null,
			yaw: [-0.1, 0.1],
			model: (m) => {
				for (const [x, y, r] of [
					[0, 0, 1.4],
					[2, -0.2, 1.2],
					[-2, -0.25, 1.15],
					[4, -0.4, 0.8],
					[-3.9, -0.4, 0.8],
				]) {
					m.ball(
						r,
						0xcfcfbe,
						{
							at: [x, y, 0],
							scale: [1.4, 0.42, 0.6],
							top: 0xf4eedc,
							glow: 0.25,
						},
						1,
						0.06,
					);
				}
			},
		},
	],
};
export const PLACES: Record<PlaceId, Place> = { field, library, harbour };
/**
 * A thing's spot along the road and away from it, from its number alone, so the
 * same seed always grows the same country.
 */
export interface Spot {
	x: number;
	z: number;
	size: number;
	tall: number;
	yaw: number;
	air: number;
	own: number;
	here: boolean;
}
export function spot(k: Kind, n: number, r: Rng): Spot {
	const j = k.jitter ?? 0.42;
	const range = (a: [number, number] | undefined, d: number) =>
		a ? r.range(a[0], a[1]) : d;
	return {
		x: (n + (r.next() - 0.5) * 2 * j) * k.step + (k.shift ?? 0),
		z: range(k.z, 0),
		size: range(k.size, 1),
		tall: range(k.tall, 1),
		yaw: range(k.yaw, r.next() * TAU),
		air: range(k.air, 0),
		own: r.next(),
		here: r.next() < (k.chance ?? 1),
	};
}
