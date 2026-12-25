/** What the six later places have that nowhere else has: for each a landmark, something small that is alive, something near the reader's feet and a horizon of its own.
 * And what the field turns into further on: a village, then a wood. All from road's kit, so each kind is one draw however many stand. */
import type { Model, V3 } from "../road/kit";
import type { Kind } from "../road/places";

/** A kind that only stands on part of the country: from, to, and how long until it comes round again. */
export interface Sight extends Kind {
	along?: [from: number, to: number, every: number];
}
const TAU = Math.PI * 2;
const ring = (n: number, f: (a: number, i: number) => void) => {
	for (let i = 0; i < n; i++) {
		f((i / n) * TAU, i);
	}
};
/** Blades that sway, for whatever grows near the reader. */
const blades = (
	m: Model,
	n: number,
	low: number,
	high: number,
	tall: number,
	wide: number,
	grass = true,
) => {
	for (let i = 0; i < n; i++) {
		const a = i * 2.4;
		const x = Math.sin(a) * 0.13;
		const z = Math.cos(a) * 0.13;
		m.card(
			[
				[x - wide, 0, z],
				[x + wide, 0, z],
				[x * 4.4, tall * (0.75 + (i % 3) * 0.2), z * 3.2],
			],
			low,
			{
				top: high,
				grass,
				move: { kind: "sway", amount: 0.1, pivot: [x, 0, z] },
			},
		);
	}
};

// ---------------------------------------------------------------- the field, further on
export const field: Sight[] = [
	{
		name: "cottage",
		along: [105, 235, 390],
		step: 8.5,
		z: [-27, -40],
		size: [1.5, 2],
		yaw: [-0.5, 0.5],
		sink: 0.2,
		patch: 3.2,
		shadow: true,
		glow: [[[-0.8, 1.1, 1.3], 1.3, 0xffd08a, 0.5]],
		model: (m) => {
			m.box(3.4, 1.9, 2.4, 0xe6dcc4, { at: [0, 0.95, 0], top: 0xf4ecd8 }, 0.06);
			for (const s of [-1, 1]) {
				m.box(
					3.9,
					0.2,
					1.95,
					0x8d7a56,
					{ at: [0, 2.5, s * 0.72], rot: [s * 0.78, 0, 0], top: 0xb59d6c },
					0.05,
				);
			}
			m.box(0.5, 1.1, 0.5, 0x9c8f7c, { at: [1.1, 3.1, -0.3] }, 0.05).box(
				0.62,
				1.15,
				0.1,
				0x5b4431,
				{ at: [0.35, 0.58, 1.22] },
				0.03,
			);
			for (const x of [-0.85, 1.2]) {
				m.box(
					0.55,
					0.55,
					0.1,
					0xffdf9e,
					{ at: [x, 1.1, 1.22], glow: 1.3 },
					0.03,
				);
			}
		},
	},
	{
		name: "steeple",
		along: [165, 172, 390],
		step: 7,
		jitter: 0,
		z: [-43, -44],
		size: [2.3, 2.3],
		yaw: [0.2, 0.2],
		patch: 3,
		model: (m) => {
			m.box(1.9, 5.2, 1.9, 0xcbbd9e, { at: [0, 2.6, 0], top: 0xe9dfc6 }, 0.08)
				.tube(
					1.5,
					0.04,
					4.2,
					0x6f675c,
					{ at: [0, 5.1, 0], rot: [0, 0.78, 0], top: 0x958b7b },
					4,
				)
				.box(4.2, 2.4, 2.2, 0xcbbd9e, { at: [2.6, 1.2, 0] }, 0.06);
			for (const s of [-1, 1]) {
				m.box(
					4.4,
					0.2,
					1.7,
					0x6f675c,
					{ at: [2.7, 2.9, s * 0.62], rot: [s * 0.8, 0, 0], top: 0x8b8172 },
					0.05,
				);
			}
			m.box(0.7, 1.1, 0.1, 0x4a4038, { at: [0, 4.1, 0.96] }, 0.03).ball(
				0.34,
				0xcfa253,
				{ at: [0, 4.05, 1], glow: 0.3 },
				1,
			);
		},
	},
	{
		name: "deep wood",
		along: [240, 385, 390],
		step: 3.1,
		z: [-15, -31],
		size: [1.3, 2.1],
		tall: [1, 1.45],
		patch: 2,
		model: (m) => {
			m.tube(0.24, 0.14, 2.6, 0x4b3a2c, {}, 5);
			for (const [y, r, c, t] of [
				[2.2, 1.35, 0x47552f, 0x76813f],
				[3.5, 1.1, 0x4e5c33, 0x8a9146],
				[4.6, 0.7, 0x57633a, 0xa3a154],
			] as const) {
				m.ball(
					r,
					c,
					{
						at: [0, y, 0],
						top: t,
						scale: [1, 0.85, 1],
						move: { kind: "sway", amount: 0.014, pivot: [0, 0, 0] },
					},
					1,
					0.16,
				);
			}
		},
	},
	{
		name: "cows",
		step: 24,
		z: [-11, -19],
		size: [0.95, 1.15],
		patch: 1.5,
		shadow: true,
		chance: 0.75,
		model: (m) => {
			m.box(1.9, 1, 0.95, 0xf0e8d6, { at: [0, 1.15, 0] }, 0.32).box(
				0.7,
				0.62,
				0.98,
				0x4f3f34,
				{ at: [0.35, 1.3, 0] },
				0.2,
			);
			for (const x of [-0.65, 0.65]) {
				for (const z of [-0.28, 0.28]) {
					m.box(0.2, 0.8, 0.2, 0xe6dcc6, { at: [x, 0.4, z] }, 0.05);
				}
			}
			m.box(
				0.72,
				0.55,
				0.55,
				0x4f3f34,
				{
					at: [-1.25, 0.95, 0.1],
					rot: [0, 0, 0.45],
					move: { kind: "sway", amount: 0.03, pivot: [-0.8, 1.4, 0] },
				},
				0.14,
			)
				.box(
					0.3,
					0.34,
					0.5,
					0xd9b8a4,
					{ at: [-1.55, 0.72, 0.1], rot: [0, 0, 0.45] },
					0.1,
				)
				.card(
					[
						[0.95, 1.5, 0],
						[1.02, 1.5, 0],
						[1.2, 0.6, 0.05],
					],
					0x4f3f34,
					{ move: { kind: "sway", amount: 0.2, pivot: [0.95, 1.5, 0] } },
				);
		},
	},
];

// ---------------------------------------------------------------- the winter
export const winter: Sight[] = [
	{
		name: "snow house",
		step: 58,
		z: [-16, -18],
		size: [1.6, 1.8],
		yaw: [-0.5, -0.2],
		jitter: 0.15,
		patch: 4.2,
		shadow: true,
		glow: [
			[[1.05, 0.75, 2.55], 2.1, 0xffc878, 0.8],
			[[-1.2, 1.5, 1.9], 0.9, 0xffc878, 0.6],
		],
		model: (m) => {
			m.ball(
				2.6,
				0xc9d7e2,
				{ at: [0, 0, 0], scale: [1, 0.92, 1], top: 0xffffff },
				3,
			);
			for (const [y, r] of [
				[0.7, 2.56],
				[1.4, 2.24],
				[1.95, 1.62],
			] as const) {
				ring(14, (a, i) => {
					if (i % 2) {
						m.box(
							0.06,
							0.62,
							0.1,
							0x9fb4c6,
							{
								at: [
									Math.sin(a + y) * r * 0.99,
									y - 0.3,
									Math.cos(a + y) * r * 0.99,
								],
								rot: [0, a + y, 0],
								open: true,
							},
							0.02,
						);
					}
				});
			}
			m.tube(
				1,
				1,
				1.6,
				0xdbe6ee,
				{ at: [1.05, 0.55, 1.2], rot: [Math.PI / 2, 0, 0], top: 0xffffff },
				12,
			)
				.ball(
					0.72,
					0xffd08a,
					{ at: [1.05, 0.5, 2.75], scale: [1, 1, 0.18], glow: 1.5, open: true },
					2,
				)
				.box(
					0.5,
					0.5,
					0.12,
					0xffd894,
					{ at: [-1.2, 1.5, 1.95], rot: [-0.5, -0.5, 0], glow: 1.5 },
					0.04,
				)
				.tube(
					0.3,
					0.26,
					1,
					0x6b6f78,
					{ at: [-0.7, 2.1, -0.4], top: 0xf4f8fa },
					8,
				);
			for (const x of [-0.25, 0.25]) {
				m.box(
					0.12,
					2.3,
					0.08,
					0x8a6d4c,
					{ at: [2.7 + x, 1.1, 1.6], rot: [0.1, 0, x * 0.3] },
					0.03,
				);
			}
		},
	},
	{
		name: "penguins",
		step: 12.5,
		z: [-5.8, -8.4],
		size: [0.8, 1],
		patch: 1.2,
		shadow: true,
		yaw: [-0.5, 0.6],
		model: (m) => {
			for (const [x, z, s, i] of [
				[-0.75, 0, 1, 0],
				[0.1, 0.35, 0.82, 1],
				[0.85, -0.1, 1.08, 2],
			] as const) {
				const move = {
					kind: "sway",
					amount: 0.05 + i * 0.012,
					pivot: [x, 0, z] as V3,
				} as const;
				m.ball(
					0.42 * s,
					0x2b323c,
					{ at: [x, 0.55 * s, z], scale: [0.9, 1.35, 0.85], move },
					2,
				)
					.ball(
						0.36 * s,
						0xf6f4ec,
						{
							at: [x - 0.04, 0.5 * s, z + 0.12 * s],
							scale: [0.85, 1.25, 0.8],
							open: true,
							move,
						},
						2,
					)
					.ball(0.27 * s, 0x2b323c, { at: [x, 1.18 * s, z], move }, 1)
					.box(
						0.12,
						0.09,
						0.3 * s,
						0xe0a040,
						{ at: [x - 0.03, 1.15 * s, z + 0.3 * s], move },
						0.03,
					);
				for (const q of [-1, 1]) {
					m.box(
						0.1,
						0.6 * s,
						0.26,
						0x2b323c,
						{ at: [x + q * 0.4 * s, 0.6 * s, z], rot: [0, 0, q * 0.25], move },
						0.04,
					).box(
						0.2,
						0.08,
						0.3,
						0xe0a040,
						{ at: [x + q * 0.15, 0.04, z + 0.12] },
						0.03,
					);
				}
			}
		},
	},
	{
		name: "frosted grass",
		step: 1.5,
		z: [3, 8.2],
		size: [0.7, 1.35],
		model: (m) => {
			blades(m, 7, 0x9fb2bf, 0xffffff, 0.75, 0.05);
			m.ball(
				0.3,
				0xe9f0f4,
				{
					at: [0.1, 0.02, 0.1],
					scale: [1.7, 0.45, 1.2],
					top: 0xffffff,
					open: true,
				},
				1,
			);
		},
	},
	{
		name: "snow peaks",
		step: 19,
		z: [-84, -112],
		size: [1, 1.9],
		yaw: [0, TAU],
		sink: 3,
		model: (m) => {
			m.tube(13, 5.2, 11, 0x74889c, { top: 0x93a7b8 }, 7)
				.tube(
					5.6,
					0.2,
					9.5,
					0xeaf1f6,
					{ at: [0, 10.3, 0], rot: [0, 0.3, 0], top: 0xffffff },
					7,
				)
				.tube(7.5, 0.4, 8, 0x7d91a4, { at: [9, 0, 2], top: 0xf4f8fb }, 6);
		},
	},
];

// ---------------------------------------------------------------- the nursery
const TOY = [0xdca98f, 0x9fb79a, 0xd8c283, 0xb9a3c4, 0xe6d9c0];
export const nursery: Sight[] = [
	{
		name: "rocking horse",
		step: 52,
		z: [-15.5, -17.5],
		size: [1.5, 1.7],
		yaw: [-0.45, -0.1],
		jitter: 0.15,
		patch: 3,
		shadow: true,
		model: (m) => {
			const move = {
				kind: "sway",
				amount: 0.035,
				pivot: [0, 0, 0] as V3,
			} as const;
			for (const z of [-0.55, 0.55]) {
				for (let i = 0; i < 9; i++) {
					const a = (i / 8 - 0.5) * 1.5;
					m.box(
						0.62,
						0.16,
						0.2,
						0xb08a5a,
						{
							at: [Math.sin(a) * 2.7, 2.75 - Math.cos(a) * 2.62, z],
							rot: [0, 0, a],
							top: 0xd9b57c,
							move,
						},
						0.05,
					);
				}
				for (const x of [-0.85, 0.85]) {
					m.box(
						0.26,
						1.5,
						0.24,
						0xeadfca,
						{ at: [x, 1.05, z * 0.8], rot: [0, 0, x * 0.18], move },
						0.08,
					);
				}
			}
			m.box(
				2.4,
				1.05,
				1,
				0xf3ead7,
				{ at: [0, 2.15, 0], top: 0xfffaf0, move },
				0.36,
			)
				.box(
					0.85,
					1.7,
					0.72,
					0xf3ead7,
					{ at: [-1.25, 3, 0], rot: [0, 0, 0.45], top: 0xfffaf0, move },
					0.26,
				)
				.box(
					1.15,
					0.62,
					0.62,
					0xf3ead7,
					{ at: [-1.95, 3.65, 0], rot: [0, 0, 0.35], move },
					0.2,
				);
			for (let i = 0; i < 6; i++) {
				m.ball(
					0.27,
					0xb9826b,
					{ at: [-1.35 + i * 0.16, 4.1 - i * 0.32, 0], move },
					1,
				);
			}
			m.box(
				0.95,
				0.24,
				1.12,
				0x8f7aa6,
				{ at: [0.1, 2.72, 0], top: 0xb9a3c4, move },
				0.1,
			)
				.ball(
					0.42,
					0xb9826b,
					{ at: [1.45, 2.3, 0], scale: [0.6, 1.5, 0.6], move },
					1,
				)
				.ball(0.09, 0x2a1f24, { at: [-2.05, 3.8, 0.33], open: true, move }, 1)
				.box(
					0.1,
					0.12,
					0.66,
					0x8f7aa6,
					{ at: [-2.1, 3.62, 0], open: true, move },
					0.03,
				);
		},
	},
	{
		name: "stacking rings",
		step: 11.5,
		z: [-8, -13.5],
		size: [0.85, 1.25],
		patch: 1.6,
		shadow: true,
		model: (m) => {
			m.tube(1.35, 1.25, 0.3, 0xeadfca, {}, 14);
			for (let i = 0; i < 5; i++) {
				m.tube(
					1.14 - i * 0.18,
					1.08 - i * 0.18,
					0.46,
					TOY[i],
					{ at: [Math.sin(i * 2) * 0.05, 0.3 + i * 0.46, 0], top: 0xfff6e6 },
					14,
				);
			}
			m.ball(0.32, 0xfff0c8, { at: [0, 2.85, 0] }, 2);
		},
	},
	{
		name: "tin mice",
		step: 9.5,
		z: [-5.4, -7.4],
		size: [0.9, 1.15],
		patch: 0.7,
		shadow: true,
		yaw: [-0.6, 0.6],
		model: (m) => {
			const move = {
				kind: "sway",
				amount: 0.09,
				pivot: [0, 0, 0] as V3,
			} as const;
			m.ball(
				0.42,
				0x9a94a8,
				{ at: [0, 0.36, 0], scale: [1.45, 0.85, 0.85], top: 0xcfc9da, move },
				2,
			).ball(0.12, 0xe8b9ae, { at: [-0.62, 0.32, 0], move }, 1);
			for (const s of [-1, 1]) {
				m.ball(
					0.2,
					0xe8b9ae,
					{ at: [-0.28, 0.74, s * 0.22], scale: [0.4, 1, 1], move },
					1,
				).ball(
					0.05,
					0x2a1f24,
					{ at: [-0.5, 0.48, s * 0.2], open: true, move },
					0,
				);
			}
			m.card(
				[
					[0.5, 0.3, 0.03],
					[0.5, 0.24, -0.03],
					[1.5, 0.12, 0.2],
				],
				0xe8b9ae,
				{ move: { kind: "sway", amount: 0.4, pivot: [0.5, 0.3, 0] } },
			);
			const spin = {
				kind: "spin",
				amount: 3,
				pivot: [0.12, 1.05, 0] as V3,
			} as const;
			m.tube(0.05, 0.05, 0.4, 0xcaa35a, { at: [0.12, 0.66, 0] }, 5).box(
				0.62,
				0.26,
				0.07,
				0xe6c47a,
				{ at: [0.12, 1.05, 0], move: spin },
				0.08,
			);
		},
	},
	{
		name: "crayons",
		step: 3.6,
		z: [3.1, 7.6],
		size: [0.75, 1.15],
		patch: 0.8,
		shadow: true,
		model: (m) => {
			for (const [i, z, r] of [
				[0, 0, 0.2],
				[1, 0.5, -0.5],
			] as const) {
				const c = TOY[(i * 2 + 1) % 5];
				m.tube(
					0.16,
					0.16,
					1.5,
					c,
					{ at: [-0.6, 0.17, z], rot: [0, r, -Math.PI / 2] },
					8,
				)
					.tube(
						0.17,
						0.17,
						0.7,
						0xf6ead4,
						{
							at: [-0.25 + 0, 0.17, z - Math.sin(r) * 0.35],
							rot: [0, r, -Math.PI / 2],
						},
						8,
					)
					.tube(
						0.15,
						0.03,
						0.3,
						c,
						{
							at: [-0.6 + Math.cos(r) * 1.5, 0.17, z - Math.sin(r) * 1.5],
							rot: [0, r, -Math.PI / 2],
						},
						8,
					);
			}
			m.ball(0.2, 0xd8c283, { at: [0.5, 0.2, -0.5], top: 0xfff3cf }, 1);
		},
	},
	{
		name: "pillow hills",
		step: 17,
		z: [-46, -74],
		size: [1.1, 1.7],
		yaw: [-0.4, 0.4],
		sink: 1.5,
		model: (m) => {
			for (const [x, y, z, r, i] of [
				[0, 2, 0, 9, 0],
				[9, 1, 3, 7, 1],
				[-8, 1, 2, 7.5, 2],
				[3, 7.5, -2, 6, 3],
			] as const) {
				m.ball(
					r,
					TOY[i],
					{
						at: [x, y, z],
						scale: [1.35, 0.72, 0.85],
						top: 0xfdf0dc,
						open: true,
					},
					2,
					0.05,
				);
				for (const s of [-1, 1]) {
					m.ball(
						r * 0.16,
						0xfaf0dc,
						{ at: [x + s * r * 1.2, y + r * 0.2, z + r * 0.4], open: true },
						1,
					);
				}
			}
		},
	},
	{
		name: "night window",
		step: 64,
		z: [-88, -92],
		jitter: 0.12,
		size: [1, 1.1],
		air: [11, 13],
		floor: null,
		glow: [[[0, 6, 1], 16, 0xfff0c0, 0.4]],
		yaw: [-0.05, 0.05],
		model: (m) => {
			m.box(
				21,
				24,
				0.5,
				0x4b4a7c,
				{ at: [0, 6, -0.6], top: 0x7a78b0, glow: 0.35, open: true },
				0.1,
			)
				.ball(
					4.6,
					0xfff2cc,
					{ at: [2.2, 8, 0], scale: [1, 1, 0.08], glow: 1.3, open: true },
					3,
				)
				.ball(
					4,
					0x6563a0,
					{ at: [4.2, 9, 0.3], scale: [1, 1, 0.08], glow: 0.5, open: true },
					3,
				);
			for (const [x, y] of [
				[-6, 13],
				[-7, 5],
				[-3, 1],
				[7, 0],
				[-1, 14.5],
			]) {
				m.box(
					0.8,
					0.8,
					0.2,
					0xfff2cc,
					{ at: [x, y, 0], rot: [0, 0, 0.78], glow: 1.4, open: true },
					0.05,
				);
			}
			for (const x of [-10.8, 0, 10.8]) {
				m.box(1.1, 25, 1, 0xe9d9c0, { at: [x, 6, 0] }, 0.2);
			}
			for (const y of [-6, 6, 18]) {
				m.box(22.6, 1.1, 1, 0xe9d9c0, { at: [0, y, 0] }, 0.2);
			}
		},
	},
];

// ---------------------------------------------------------------- the circus
export const circus: Sight[] = [
	{
		name: "big wheel",
		step: 88,
		z: [-47, -51],
		size: [2.1, 2.3],
		yaw: [-0.35, 0.1],
		jitter: 0.12,
		patch: 3,
		glow: [[[0, 8.5, 0.6], 9, 0xffb870, 0.28]],
		model: (m) => {
			const c: V3 = [0, 8.4, 0];
			const move = { kind: "spin", amount: 0.22, pivot: c } as const;
			for (const s of [-1, 1]) {
				m.box(
					0.42,
					9.2,
					0.42,
					0x4d3c58,
					{ at: [s * 1.9, 4.3, 0.9], rot: [0, 0, s * 0.42] },
					0.08,
				).box(
					0.42,
					9.2,
					0.42,
					0x4d3c58,
					{ at: [s * 1.9, 4.3, -0.9], rot: [0, 0, s * 0.42] },
					0.08,
				);
			}
			ring(12, (a, i) => {
				const x = Math.sin(a);
				const y = Math.cos(a);
				m.box(
					0.14,
					7,
					0.14,
					0xb08d5a,
					{ at: [x * 3.5, 8.4 + y * 3.5, 0], rot: [0, 0, -a], move },
					0.03,
				)
					.box(
						3.72,
						0.2,
						0.3,
						0xd9b36c,
						{
							at: [
								Math.sin(a + TAU / 24) * 6.85,
								8.4 + Math.cos(a + TAU / 24) * 6.85,
								0,
							],
							rot: [0, 0, -a - TAU / 24],
							move,
						},
						0.05,
					)
					.box(
						1.1,
						0.95,
						1.1,
						i % 2 ? 0xf2e4c4 : 0x9a6f9c,
						{
							at: [x * 7.25, 8.4 + y * 7.25, 0],
							rot: [0, 0, -a],
							top: 0xfff0d0,
							move,
						},
						0.2,
					)
					.ball(
						0.2,
						0xffdf9a,
						{ at: [x * 6.4, 8.4 + y * 6.4, 0.5], glow: 2, move },
						0,
					);
			});
			m.ball(0.8, 0xffd48a, { at: c, glow: 1, move }, 1);
		},
	},
	{
		name: "wagon",
		step: 21,
		z: [-11, -14],
		size: [1, 1.2],
		yaw: [-0.3, 0.3],
		patch: 2.4,
		shadow: true,
		glow: [[[0, 1.7, 1], 1.4, 0xffc070, 0.55]],
		model: (m) => {
			m.box(4, 0.26, 1.9, 0x7a5a78, { at: [0, 0.95, 0] }, 0.06)
				.box(4.3, 0.24, 2.1, 0x9a6f9c, { at: [0, 3, 0], top: 0xc79ac6 }, 0.08)
				.box(3.8, 1.8, 0.12, 0x3a2c40, { at: [0, 2, -0.85] }, 0.02);
			for (let i = 0; i < 9; i++) {
				m.box(
					0.09,
					1.9,
					0.09,
					0xd9b36c,
					{ at: [-1.9 + i * 0.475, 2, 0.85] },
					0.02,
				);
			}
			for (const x of [-1.35, 1.35]) {
				m.tube(
					0.72,
					0.72,
					0.18,
					0xd9b36c,
					{ at: [x, 0.72, 0.95], rot: [Math.PI / 2, 0, 0] },
					14,
				)
					.tube(
						0.5,
						0.5,
						0.2,
						0x5a4460,
						{ at: [x, 0.72, 0.97], rot: [Math.PI / 2, 0, 0] },
						12,
					)
					.ball(0.15, 0xf2e4c4, { at: [x, 0.72, 1.2] }, 1);
			}
			ring(7, (_, i) => {
				m.card(
					[
						[-1.95 + i * 0.62, 2.9, 1.06],
						[-1.4 + i * 0.62, 2.9, 1.06],
						[-1.68 + i * 0.62, 2.45, 1.08],
					],
					i % 2 ? 0xf2e4c4 : 0xd9b36c,
				);
			});
			m.ball(
				0.4,
				0xffcf86,
				{ at: [0.6, 1.5, 0], glow: 0.7, scale: [1.3, 0.9, 1] },
				1,
			);
		},
	},
	{
		name: "loose balloons",
		step: 6.5,
		z: [-6, -22],
		air: [3.5, 10],
		does: 1,
		speed: 0.9,
		floor: null,
		size: [0.8, 1.2],
		model: (m) => {
			for (const [x, y, c] of [
				[0, 0, 0xd9a24a],
				[0.55, 0.45, 0xb27fae],
				[-0.45, 0.6, 0xf0e2c0],
			] as const) {
				m.ball(
					0.42,
					c,
					{ at: [x, y, 0], scale: [0.9, 1.15, 0.9], top: 0xfff2d8 },
					2,
				).card(
					[
						[x - 0.015, y - 0.45, 0],
						[x + 0.015, y - 0.45, 0],
						[0.05, -2, 0],
					],
					0xd9cdb0,
					{ move: { kind: "sway", amount: 0.06, pivot: [x, y, 0] } },
				);
			}
		},
	},
	{
		name: "tickets and grass",
		step: 1.7,
		z: [2.9, 8],
		size: [0.8, 1.2],
		model: (m) => {
			blades(m, 5, 0x5a4a48, 0x9a7d6a, 0.5, 0.05);
			for (let i = 0; i < 3; i++) {
				m.card(
					[
						[-0.2, 0.05, -0.1],
						[0.2, 0.05, -0.1],
						[0.2, 0.09, 0.1],
						[-0.2, 0.05, 0.1],
					].map(
						([x, y, z]) =>
							[
								x * Math.cos(i * 2) -
									z * Math.sin(i * 2) +
									Math.sin(i * 2.2) * 0.7,
								y,
								x * Math.sin(i * 2) +
									z * Math.cos(i * 2) +
									Math.cos(i * 3) * 0.5,
							] as V3,
					),
					i % 2 ? 0xf2e4c4 : 0xd9a24a,
				);
			}
		},
	},
	{
		name: "far tents",
		step: 13,
		z: [-66, -88],
		size: [2, 3.2],
		patch: 4,
		glow: [[[0, 1.4, 3], 2.4, 0xffb870, 0.4]],
		model: (m) => {
			const n = 10;
			for (let i = 0; i < n; i++) {
				const a = (i / n) * TAU;
				const b = ((i + 1) / n) * TAU;
				const c = i % 2 ? 0xb39ab0 : 0x5e4568;
				const p = (r: number, y: number, q: number): V3 => [
					Math.sin(q) * r,
					y,
					Math.cos(q) * r,
				];
				m.card(
					[p(3.2, 0, a), p(3.2, 0, b), p(3.4, 2.2, b), p(3.4, 2.2, a)],
					0x4a3854,
				);
				m.card(
					[p(3.6, 2.1, a), p(3.6, 2.1, b), p(0.05, 5.6, b), p(0.05, 5.6, a)],
					c,
					{ top: 0xd9b9c8 },
				);
			}
			m.card(
				[
					[0, 6.5, 0],
					[0, 5.9, 0],
					[0.9, 6.2, 0],
				],
				0xf0c060,
				{ move: { kind: "sway", amount: 0.15, pivot: [0, 6.2, 0] } },
			).card(
				[
					[-0.06, 5.4, 0],
					[0.06, 5.4, 0],
					[0.06, 6.6, 0],
					[-0.06, 6.6, 0],
				],
				0xd9b36c,
			);
		},
	},
];

// ---------------------------------------------------------------- the valley
export const valley: Sight[] = [
	{
		name: "echo bell",
		step: 60,
		z: [-15.5, -17.5],
		size: [1.35, 1.5],
		yaw: [-0.35, -0.05],
		jitter: 0.12,
		patch: 3.4,
		shadow: true,
		model: (m) => {
			for (const s of [-1, 1]) {
				m.ball(
					1.05,
					0x6f7a72,
					{ at: [s * 2.5, 1.2, 0], scale: [0.8, 1.6, 0.8], top: 0x9dab98 },
					2,
					0.16,
				).ball(
					0.95,
					0x78837a,
					{ at: [s * 2.4, 3.6, 0], scale: [0.85, 1.55, 0.8], top: 0xb3bfae },
					2,
					0.16,
				);
			}
			m.box(
				7.2,
				1,
				1.5,
				0x7d8a80,
				{ at: [0, 5.35, 0], rot: [0, 0, 0.05], top: 0xc0cbb6 },
				0.32,
			);
			const move = {
				kind: "sway",
				amount: 0.12,
				pivot: [0, 4.9, 0] as V3,
			} as const;
			m.tube(
				1.25,
				0.62,
				1.7,
				0xb08d45,
				{ at: [0, 2.5, 0], top: 0xe2c67c, move },
				14,
			)
				.tube(1.38, 1.3, 0.22, 0xd2ae62, { at: [0, 2.4, 0], move }, 14)
				.ball(0.62, 0xb08d45, { at: [0, 4.2, 0], top: 0xe2c67c, move }, 2)
				.ball(0.28, 0x6d5426, { at: [0, 2.3, 0], move }, 1)
				.box(0.14, 0.9, 0.14, 0x54402f, { at: [0, 4.85, 0] }, 0.03);
		},
	},
	{
		name: "goats",
		step: 11,
		z: [-6, -11],
		size: [0.8, 1.05],
		patch: 0.9,
		shadow: true,
		yaw: [-0.7, 0.7],
		model: (m) => {
			m.box(
				1.15,
				0.66,
				0.56,
				0xeee7d8,
				{ at: [0, 0.86, 0], top: 0xfffaf0 },
				0.22,
			);
			for (const x of [-0.4, 0.4]) {
				for (const z of [-0.17, 0.17]) {
					m.box(0.12, 0.62, 0.12, 0xb9ac98, { at: [x, 0.3, z] }, 0.03);
				}
			}
			const move = {
				kind: "sway",
				amount: 0.06,
				pivot: [-0.4, 0.9, 0] as V3,
			} as const;
			m.box(
				0.36,
				0.55,
				0.32,
				0xeee7d8,
				{ at: [-0.6, 1.25, 0], rot: [0, 0, 0.3], move },
				0.1,
			)
				.box(
					0.48,
					0.3,
					0.3,
					0xf6f0e2,
					{ at: [-0.82, 1.52, 0], rot: [0, 0, 0.25], move },
					0.09,
				)
				.card(
					[
						[-0.95, 1.38, 0.06],
						[-0.95, 1.38, -0.06],
						[-0.92, 1.05, 0],
					],
					0xd9ccb4,
					{ move },
				);
			for (const s of [-1, 1]) {
				m.box(
					0.09,
					0.42,
					0.09,
					0x6b5a48,
					{ at: [-0.6, 1.82, s * 0.1], rot: [s * 0.15, 0, -0.55], move },
					0.03,
				);
			}
			m.ball(0.12, 0xeee7d8, { at: [0.62, 1.12, 0] }, 0);
		},
	},
	{
		name: "ferns",
		step: 1.55,
		z: [2.9, 8.2],
		size: [0.8, 1.5],
		model: (m) => blades(m, 9, 0x3f5f45, 0x9dbd7a, 0.85, 0.07),
	},
	{
		name: "waterfall",
		step: 63,
		z: [-35, -36.5],
		size: [1.2, 1.4],
		yaw: [0, 0.01],
		jitter: 0.1,
		sink: 1,
		glow: [[[0, 1.5, 2], 5, 0xf2fbf2, 0.35]],
		model: (m) => {
			for (let i = 0; i < 7; i++) {
				const x = (i - 3) * 0.55;
				const h = 15 - Math.abs(i - 3) * 0.7;
				m.card(
					[
						[x - 0.34, 0, 0.2 * (i % 2)],
						[x + 0.34, 0, 0.2 * (i % 2)],
						[x + 0.26, h, -1.6],
						[x - 0.26, h, -1.6],
					],
					0xdcece6,
					{
						top: 0xf8fffb,
						glow: 0.3,
						move: { kind: "sway", amount: 0.006, pivot: [x, h, 0] },
					},
				);
			}
			for (const [x, y, r] of [
				[-2.6, 6, 3.6],
				[2.8, 5, 3.4],
				[-3.2, 12, 2.8],
				[3.3, 12, 2.6],
			]) {
				m.ball(
					r,
					0x5d6f66,
					{ at: [x * 1.25, y, -1.5], scale: [0.7, 1.3, 0.6], top: 0x94aa92 },
					2,
					0.28,
				);
			}
			ring(7, (a) => {
				m.ball(
					0.75,
					0xf4fbf6,
					{
						at: [Math.sin(a) * 2.2, 0.5, Math.cos(a) * 1 + 0.8],
						glow: 0.3,
						open: true,
					},
					1,
				);
			});
		},
	},
];

// ---------------------------------------------------------------- the mirror
export const mirror: Sight[] = [
	{
		name: "great mirror",
		step: 72,
		z: [-25, -28],
		size: [2.3, 2.6],
		yaw: [-0.35, 0.05],
		jitter: 0.12,
		sink: 0,
		patch: 3,
		glow: [[[0, 3.6, 0.6], 5, 0xfff2ff, 0.45]],
		model: (m) => {
			m.box(
				4.4,
				7.4,
				0.5,
				0xb39a6a,
				{ at: [0, 3.7, 0], top: 0xe6d5a4 },
				0.2,
			).box(
				3.6,
				6.6,
				0.56,
				0xa9a6d0,
				{ at: [0, 3.7, 0], top: 0xffeaf0, glow: 0.45, open: true },
				0.12,
			);
			for (const s of [-1, 1]) {
				m.ball(0.5, 0xd9c184, { at: [s * 2.2, 7.3, 0] }, 2).ball(
					0.42,
					0xd9c184,
					{ at: [s * 2.2, 0.2, 0] },
					2,
				);
			}
			m.ball(0.85, 0xe6d5a4, { at: [0, 7.7, 0], scale: [1.5, 0.8, 0.5] }, 2);
			for (const [x, y, l, r] of [
				[-0.7, 5.2, 2.1, 0.75],
				[-0.2, 4.7, 1.2, 0.75],
			]) {
				m.box(
					0.12,
					l,
					0.05,
					0xffffff,
					{ at: [x, y, 0.31], rot: [0, 0, -r], glow: 1, open: true },
					0.02,
				);
			}
			m.ball(
				0.6,
				0xfff6e2,
				{ at: [0.8, 2.6, 0.3], scale: [1, 1, 0.06], glow: 1.2, open: true },
				2,
			);
		},
	},
	{
		name: "paper boats",
		step: 7.5,
		z: [-6.2, -13],
		size: [0.85, 1.2],
		does: 1,
		speed: 0.8,
		patch: 1,
		shadow: true,
		model: (m) => {
			for (const s of [-1, 1]) {
				m.card(
					[
						[-0.95, 0.5, 0],
						[0.95, 0.5, 0],
						[0.6, 0, s * 0.34],
						[-0.6, 0, s * 0.34],
					],
					0xe9e2ea,
					{ top: 0xffffff },
				).card(
					[
						[-0.45, 0.45, s * 0.1],
						[0.45, 0.45, s * 0.1],
						[0, 1.25, 0],
					],
					0xfffaf6,
					{ top: 0xffffff },
				);
			}
			m.ball(0.05, 0x9a90a8, { at: [0, 1.25, 0] }, 0);
		},
	},
	{
		name: "splinters",
		step: 2.3,
		z: [3, 8.4],
		size: [0.7, 1.4],
		sink: 0,
		model: (m) => {
			for (let i = 0; i < 4; i++) {
				const x = Math.sin(i * 2.3) * 0.7;
				const z = Math.cos(i * 2.9) * 0.5;
				m.card(
					[
						[x - 0.16, 0, z],
						[x + 0.2, 0, z + 0.08],
						[x + 0.05, 0.6 + (i % 3) * 0.28, z - 0.05],
					],
					0xbdb9dc,
					{ top: 0xffffff, glow: 0.25 },
				);
			}
		},
	},
	{
		name: "hanging town",
		step: 8.5,
		z: [-50, -56],
		air: [17.5, 19],
		size: [1.35, 1.7],
		yaw: [-0.1, 0.1],
		jitter: 0.12,
		floor: null,
		glow: [[[0, -3, 1.5], 2.4, 0xffe3c0, 0.3]],
		model: (m) => {
			for (const [x, w, h, c] of [
				[-2.4, 1.9, 3.4, 0xb9b0c8],
				[-0.4, 1.7, 5, 0xa69dbb],
				[1.5, 1.9, 3, 0xc9c0d2],
				[3.3, 1.5, 4.2, 0x9f97b6],
			] as const) {
				m.box(w, h, 2.2, 0xd9d2e0, { at: [x, -h / 2, 0], top: c }, 0.05);
				for (const s of [-1, 1]) {
					m.box(
						w * 0.68,
						0.2,
						2.4,
						0x7f789a,
						{ at: [x + s * w * 0.27, -h - w * 0.24, 0], rot: [0, 0, s * 0.78] },
						0.04,
					);
				}
				for (let y = 1; y < h - 0.4; y += 1.1) {
					m.box(
						0.42,
						0.5,
						0.1,
						0xffe6b8,
						{ at: [x + (y % 2 ? -0.3 : 0.3), -y, 1.12], glow: 1.1, open: true },
						0.03,
					);
				}
			}
			m.box(11, 0.5, 4, 0x8f88a8, { at: [0.4, 0.2, 0] }, 0.1);
		},
	},
];

// ---------------------------------------------------------------- the last page
export const last: Sight[] = [
	{
		name: "inkwell",
		step: 56,
		z: [-16.5, -19],
		size: [1.35, 1.5],
		yaw: [-0.3, 0.3],
		jitter: 0.12,
		patch: 3.4,
		shadow: true,
		glow: [[[0.2, 1.5, 2], 2.6, 0xff9a5a, 0.3]],
		model: (m) => {
			m.box(4, 2.5, 4, 0x2b2430, { at: [0, 1.25, 0], top: 0x5a4a5c }, 0.55)
				.tube(1.2, 1.05, 0.8, 0x2b2430, { at: [0, 2.4, 0], top: 0x6a5868 }, 14)
				.tube(1, 1, 0.08, 0x0c090c, { at: [0, 3.18, 0] }, 14)
				.box(2.6, 1.2, 0.1, 0xe9d3a8, { at: [0, 1.25, 2.03] }, 0.04)
				.ball(0.42, 0x1d1714, { at: [0, 1.25, 2.1], scale: [1, 1, 0.2] }, 2);
			const move = {
				kind: "sway",
				amount: 0.01,
				pivot: [0.2, 3, 0] as V3,
			} as const;
			m.card(
				[
					[0.1, 2.9, 0],
					[0.3, 2.9, 0],
					[4.4, 10.4, 0.2],
					[4.1, 10.6, 0.2],
				],
				0xf0e2c0,
				{ move },
			);
			for (let i = 0; i < 12; i++) {
				const k = 0.3 + i * 0.058;
				const x = 0.2 + k * 4.2;
				const y = 2.9 + k * 7.6;
				for (const s of [-1, 1]) {
					m.card(
						[
							[x, y, 0],
							[x + 0.28, y + 0.5, 0],
							[
								x + s * (0.7 + Math.sin(i * 0.28) * 0.9) - 0.2,
								y + s * -0.35 + 0.9,
								0.16,
							],
						],
						0xd9b48c,
						{ top: 0xf6e6c6, move },
					);
				}
			}
		},
	},
	{
		name: "blown letters",
		step: 2.1,
		z: [-8.5, -21],
		air: [0.8, 8.5],
		does: 3,
		speed: 0.75,
		floor: null,
		size: [0.8, 1.35],
		model: (m) => {
			m.box(0.42, 0.5, 0.16, 0x2a1f1d, { top: 0x5a423a }, 0.05)
				.box(
					0.07,
					0.3,
					0.02,
					0xffd9a6,
					{ at: [-0.08, 0, 0.09], glow: 0.9, open: true },
					0.01,
				)
				.box(
					0.22,
					0.07,
					0.02,
					0xffd9a6,
					{ at: [0, 0.08, 0.09], glow: 0.9, open: true },
					0.01,
				)
				.box(
					0.07,
					0.16,
					0.02,
					0xffd9a6,
					{ at: [0.08, -0.05, 0.09], glow: 0.9, open: true },
					0.01,
				);
		},
	},
	{
		name: "scraps",
		step: 1.5,
		z: [2.9, 8],
		size: [0.8, 1.3],
		model: (m) => {
			for (let i = 0; i < 4; i++) {
				const x = Math.sin(i * 2.3) * 0.75;
				const z = Math.cos(i * 2.9) * 0.5;
				const a = i * 1.7;
				const p = (r: number, q: number, y: number): V3 => [
					x + Math.cos(a + q) * r,
					y,
					z + Math.sin(a + q) * r,
				];
				m.card(
					[
						p(0.34, 0, 0.04),
						p(0.3, 1.5, 0.1),
						p(0.36, 3, 0.22),
						p(0.28, 4.6, 0.05),
					],
					0xa98768,
					{
						top: 0xf0dcb4,
						move: { kind: "sway", amount: 0.12, pivot: [x, 0, z] },
					},
				);
			}
			blades(m, 3, 0x2c2024, 0x6a4a40, 0.6, 0.04);
		},
	},
	{
		name: "burning edge",
		step: 15,
		z: [-74, -92],
		size: [1, 1.6],
		yaw: [-0.25, 0.25],
		sink: 2,
		glow: [[[0, 15, 1], 9, 0xff8a3a, 0.42]],
		model: (m) => {
			for (let i = 0; i < 9; i++) {
				const x = (i - 4) * 2;
				const h = 13 + Math.sin(i * 2.3) * 3.4 + Math.sin(i * 5.1) * 1.4;
				const h2 =
					13 + Math.sin((i + 1) * 2.3) * 3.4 + Math.sin((i + 1) * 5.1) * 1.4;
				m.card(
					[
						[x, 0, 0],
						[x + 2.02, 0, 0],
						[x + 2.02, h2, 0.6],
						[x, h, 0.6],
					],
					0x7a5a48,
					{ top: 0xc89a6c },
				).card(
					[
						[x, h - 0.7, 0.7],
						[x + 2.02, h2 - 0.7, 0.7],
						[x + 2.02, h2 + 0.5, 0.75],
						[x, h + 0.5, 0.75],
					],
					0x1a1012,
					{ top: 0xff9c42, glow: 0.9 },
				);
			}
			for (let i = 0; i < 6; i++) {
				m.box(
					12 - ((i * 7) % 5),
					0.34,
					0.1,
					0x4a342c,
					{ at: [(i % 2) - 1, 2.5 + i * 1.5, 0.62] },
					0.02,
				);
			}
		},
	},
];
