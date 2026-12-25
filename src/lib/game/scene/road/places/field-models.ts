/** Shapes for the field: late sun over barley. Each function builds one prop in metres, standing on y = 0. */
import type { Model, V3 } from "../kit";
import { FULL_TURN } from "./land-maths";

const BARK = 0x54402f;
const LEAF = 0x5f6b3c;
const SUNLIT_LEAF = 0x98964e;
const GOLD = 0xcfa253;
const STRAW = 0xe0bd76;
const LIME = 0xe6dcc4;
const SLATE = 0x5d5a58;
const PLANK = 0x8a6d4c;

export function tree(model: Model) {
	model
		.tube(0.24, 0.15, 2.4, BARK, {}, 6)
		.tube(0.1, 0.05, 1.1, BARK, { at: [0.08, 1.7, 0], rot: [0, 0, -0.8] }, 5);
	for (const [x, y, z, radius, detail] of [
		[0, 3.5, -0.1, 1.45, 2],
		[1.05, 3, 0.45, 0.95, 2],
		[-1, 2.95, 0.4, 0.95, 2],
		[0.2, 4.55, -0.05, 0.95, 2],
		[-0.25, 3.05, 1, 0.75, 1],
		[0.95, 3.95, 0.3, 0.7, 1],
		[-0.85, 4, 0.35, 0.72, 1],
	] as const) {
		model.ball(
			radius,
			0x57633a,
			{
				at: [x, y, z],
				top: 0xa3a154,
				scale: [1, 0.86, 1],
				move: { kind: "sway", amount: 0.018, pivot: [0, 0, 0] },
			},
			detail,
			0.12,
		);
	}
}

export function barley(model: Model) {
	for (let i = 0; i < 7; i++) {
		const x = (i - 3) * 0.17;
		const z = (((i * 5) % 7) - 3) * 0.09;
		const height = 0.95 + ((i * 3) % 4) * 0.12;
		const move = {
			kind: "sway",
			amount: 0.09,
			pivot: [x, 0, z] as V3,
		} as const;
		model.card(
			[
				[x - 0.03, 0, z],
				[x + 0.03, 0, z],
				[x + 0.02, height, z],
			],
			0xb08a42,
			{ top: GOLD, grass: true, move },
		);
		model.card(
			[
				[x - 0.06, height - 0.05, z],
				[x + 0.05, height - 0.07, z],
				[x + 0.08, height + 0.2, z],
				[x + 0.04, height + 0.42, z],
				[x - 0.05, height + 0.18, z],
			],
			0xd9ab58,
			{ top: 0xf0d08c, grass: true, move },
		);
	}
}

export function distantBarley(model: Model) {
	for (let i = 0; i < 6; i++) {
		const x = (i - 2.5) * 0.24;
		const z = (((i * 3) % 5) - 2) * 0.12;
		const height = 0.9 + ((i * 3) % 4) * 0.12;
		const move = {
			kind: "sway",
			amount: 0.08,
			pivot: [x, 0, z] as V3,
		} as const;
		model.card(
			[
				[x - 0.04, 0, z],
				[x + 0.04, 0, z],
				[x + 0.085, height, z],
				[x + 0.04, height + 0.3, z],
				[x - 0.045, height, z],
			],
			0xb08a42,
			{ top: 0xf0d08c, grass: true, move },
		);
	}
}

export function tuft(model: Model) {
	for (let i = 0; i < 8; i++) {
		const angle = i * 0.8;
		const x = Math.sin(angle) * 0.12;
		const z = Math.cos(angle) * 0.12;
		model.card(
			[
				[x - 0.05, 0, z],
				[x + 0.05, 0, z],
				[x * 4.2, 0.7 + (i % 3) * 0.18, z * 3],
			],
			0x6d6b38,
			{
				top: 0xb5a75e,
				grass: true,
				move: { kind: "sway", amount: 0.1, pivot: [x, 0, z] },
			},
		);
	}
}

export function daisies(model: Model) {
	for (let i = 0; i < 4; i++) {
		const x = Math.sin(i * 2.1) * 0.4;
		const z = Math.cos(i * 2.6) * 0.3;
		const height = 0.5 + i * 0.09;
		model.card(
			[
				[x - 0.02, 0, z],
				[x + 0.02, 0, z],
				[x, height, z],
			],
			0x66683a,
			{
				grass: true,
				move: { kind: "sway", amount: 0.12, pivot: [x, 0, z] },
			},
		);
		model
			.ball(
				0.12,
				0xf4ecd8,
				{
					at: [x, height, z],
					scale: [1, 0.35, 1],
					open: true,
					move: { kind: "sway", amount: 0.12, pivot: [x, 0, z] },
				},
				0,
			)
			.ball(
				0.055,
				GOLD,
				{
					at: [x, height + 0.04, z],
					open: true,
					move: { kind: "sway", amount: 0.12, pivot: [x, 0, z] },
				},
				0,
			);
	}
}

export function stones(model: Model) {
	model
		.ball(0.55, 0x9c9080, { at: [0, 0.2, 0], scale: [1.2, 0.7, 1] }, 1, 0.3)
		.ball(0.3, 0x8c8172, { at: [0.7, 0.1, 0.25] }, 1, 0.3);
}

export function woodland(model: Model) {
	model
		.tube(0.22, 0.15, 2, BARK, {}, 5)
		.ball(
			1.5,
			0x57633a,
			{ at: [0, 3, 0], top: 0x9a9a52, scale: [1, 1.05, 1] },
			2,
			0.16,
		)
		.ball(0.95, LEAF, { at: [1.1, 2.3, 0.3], top: SUNLIT_LEAF }, 1, 0.18);
}

export function poplar(model: Model) {
	model
		.tube(0.16, 0.1, 1, BARK, {}, 5)
		.tube(
			0.35,
			0.72,
			1.9,
			0x52603a,
			{
				at: [0, 0.7, 0],
				top: 0x74783f,
				move: { kind: "sway", amount: 0.012 },
			},
			7,
		)
		.tube(
			0.72,
			0.05,
			3.1,
			0x74783f,
			{
				at: [0, 2.56, 0],
				top: 0xa7a458,
				move: { kind: "sway", amount: 0.02, pivot: [0, 0, 0] },
			},
			7,
		);
}

export function fence(model: Model) {
	for (const x of [-2.1, -0.7, 0.7]) {
		model.box(
			0.2,
			1.55,
			0.2,
			PLANK,
			{ at: [x, 0.6, 0], rot: [0, 0, x * 0.02] },
			0.04,
		);
	}
	model
		.box(
			4.4,
			0.16,
			0.09,
			PLANK,
			{ at: [0, 1.05, 0.12], rot: [0, 0, 0.015], top: 0xa98a62 },
			0.03,
		)
		.box(
			4.4,
			0.16,
			0.09,
			PLANK,
			{ at: [0, 0.55, 0.12], rot: [0, 0, -0.02] },
			0.03,
		);
}

export function haystack(model: Model) {
	model
		.tube(1.5, 1.7, 1.3, GOLD, { top: STRAW }, 12)
		.tube(1.78, 0.12, 1.5, STRAW, { at: [0, 1.2, 0], top: 0xf1d697 }, 12)
		.tube(0.05, 0.04, 1, BARK, { at: [0, 2.3, 0] }, 5);
}

export function barn(model: Model) {
	model.box(4.6, 2.5, 3, 0x9a7b56, { at: [0, 1.25, 0] });
	for (let i = 0; i < 6; i++) {
		model.box(
			0.07,
			2.3,
			0.08,
			0x7a6044,
			{ at: [-2 + i * 0.8, 1.2, 1.51] },
			0.02,
		);
	}
	for (const side of [-1, 1]) {
		model.box(
			5,
			0.22,
			2.35,
			SLATE,
			{ at: [0, 3.2, side * 0.85], rot: [side * 0.72, 0, 0], top: 0x7a736c },
			0.06,
		);
	}
	model
		.box(1.1, 1.7, 0.1, 0x4f3d2c, { at: [-0.9, 0.85, 1.54] }, 0.03)
		.box(0.6, 0.6, 0.1, 0xffdf9e, { at: [1, 1.3, 1.54], glow: 1.4 }, 0.03);
}

export function scarecrow(model: Model) {
	model
		.box(0.14, 2.3, 0.14, BARK, { at: [0, 1.1, 0] }, 0.03)
		.box(2, 0.12, 0.12, BARK, { at: [0, 1.65, 0] }, 0.03)
		.box(
			0.75,
			0.95,
			0.38,
			0x6d6a58,
			{
				at: [0, 1.35, 0],
				move: { kind: "sway", amount: 0.03, pivot: [0, 1.8, 0] },
			},
			0.12,
		)
		.box(0.5, 0.26, 0.26, 0x6d6a58, { at: [0.6, 1.64, 0] }, 0.08)
		.box(0.5, 0.26, 0.26, 0x6d6a58, { at: [-0.6, 1.64, 0] }, 0.08)
		.ball(0.29, STRAW, { at: [0, 2.1, 0] }, 1)
		.tube(
			0.5,
			0.46,
			0.07,
			0x4a3c2c,
			{ at: [0, 2.28, 0], rot: [0, 0, 0.08] },
			10,
		)
		.tube(
			0.28,
			0.2,
			0.34,
			0x4a3c2c,
			{ at: [0, 2.32, 0], rot: [0, 0, 0.08] },
			10,
		);
}

export function windmill(model: Model) {
	model
		.tube(1.55, 1.75, 0.6, 0x9c8f7c, {}, 10)
		.tube(1.42, 0.92, 4.1, LIME, { at: [0, 0.55, 0], top: 0xf6eedb }, 10)
		.tube(1.12, 1.04, 0.24, PLANK, { at: [0, 4.5, 0] }, 10)
		.tube(1.02, 0.08, 1.15, SLATE, { at: [0, 4.7, 0], top: 0x7d746b }, 10)
		.box(
			0.55,
			1,
			0.16,
			0x5b4431,
			{ at: [0, 1, 1.32], rot: [-0.12, 0, 0] },
			0.03,
		)
		.box(
			0.36,
			0.44,
			0.12,
			0xffe2a4,
			{ at: [0, 2.7, 1.13], rot: [-0.12, 0, 0], glow: 1.3 },
			0.03,
		)
		.tube(0.13, 0.13, 0.9, BARK, { at: [0, 4.9, 0.7], rot: [1.57, 0, 0] }, 7)
		.ball(0.24, BARK, {
			at: [0, 4.9, 1.62],
			move: { kind: "spin", amount: 0.55, pivot: [0, 4.9, 1.6] },
		});
	for (let i = 0; i < 4; i++) {
		const angle = (i * FULL_TURN) / 4;
		const hub: V3 = [0, 4.9, 1.6];
		const cos = Math.cos(angle);
		const sin = Math.sin(angle);
		model
			.box(
				0.12,
				3.4,
				0.1,
				BARK,
				{
					at: [-sin * 1.7, 4.9 + cos * 1.7, 1.6],
					rot: [0, 0, angle],
					open: true,
					move: { kind: "spin", amount: 0.55, pivot: hub },
				},
				0.03,
			)
			.box(
				0.72,
				2.5,
				0.05,
				0xf3e7cb,
				{
					at: [-sin * 2.05 + cos * 0.36, 4.9 + cos * 2.05 + sin * 0.36, 1.6],
					rot: [0, 0, angle],
					open: true,
					move: { kind: "spin", amount: 0.55, pivot: hub },
				},
				0.02,
			);
	}
}

export function ridge(model: Model) {
	model.ball(
		20,
		0x8f8a58,
		{ scale: [1.5, 0.6, 0.6], top: 0xb7a468, open: true },
		2,
		0.12,
	);
}

export function cloud(model: Model) {
	for (const [x, y, radius] of [
		[0, 0, 1.5],
		[1.7, -0.25, 1.15],
		[-1.75, -0.3, 1.1],
		[0.7, 0.75, 1.05],
		[-3, -0.55, 0.7],
		[3, -0.5, 0.7],
	]) {
		model.ball(
			radius,
			0xe8d3b4,
			{
				at: [x, y, 0],
				scale: [1.15, 0.72, 0.7],
				top: 0xfff4df,
				glow: 0.28,
			},
			1,
			0.08,
		);
	}
}

export function rooks(model: Model) {
	model
		.box(0.62, 0.17, 0.17, 0x2c2722, {}, 0.06)
		.card(
			[
				[-0.16, 0.03, 0],
				[0.2, 0.03, 0],
				[0.02, 0.05, 0.85],
			],
			0x2c2722,
			{ move: { kind: "flap", amount: 1, pivot: [0, 0, 0] } },
		)
		.card(
			[
				[-0.16, 0.03, 0],
				[0.2, 0.03, 0],
				[0.02, 0.05, -0.85],
			],
			0x2c2722,
			{ move: { kind: "flap", amount: 1, pivot: [0, 0, 0] } },
		);
}

export function seeds(model: Model) {
	model
		.card(
			[
				[-0.05, 0, 0],
				[0.05, 0, 0],
				[0, 0.11, 0],
			],
			0xfff0cf,
			{ glow: 0.9 },
		)
		.card(
			[
				[0, 0, -0.05],
				[0, 0, 0.05],
				[0, 0.11, 0],
			],
			0xfff0cf,
			{ glow: 0.9 },
		);
}
