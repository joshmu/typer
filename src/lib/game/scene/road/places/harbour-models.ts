/** Shapes for the harbour: timber, boats and stone. Each function builds one prop in metres, standing on y = 0. */
import type { Model } from "../kit";

const TIMBER = 0x6d5a47;
const WET_TIMBER = 0x463a30;
const PLASTER = 0xd9cdb2;
const ROOF = 0x59615c;
const SAIL = 0xf0e6cd;
const ROCK = 0x6b6c64;
const HULL = 0x3f4c45;
/** Lamplight, for windows and lanterns and the halos round them. */
export const WARM = 0xffdc97;

/** `y` is the height of the middle of the hull. */
function hull(
	model: Model,
	length: number,
	width: number,
	height: number,
	colour: number,
	y: number,
) {
	model
		.box(length, height, width, colour, { at: [0, y, 0], top: 0x5d6d62 }, 0.22)
		.box(
			length * 0.3,
			height * 0.92,
			width * 0.72,
			colour,
			{ at: [-length * 0.56, y + 0.04, 0], rot: [0, 0, -0.16], top: 0x5d6d62 },
			0.24,
		)
		.box(
			length * 0.22,
			height * 0.95,
			width * 0.8,
			colour,
			{ at: [length * 0.52, y + 0.05, 0], rot: [0, 0, 0.12], top: 0x5d6d62 },
			0.2,
		)
		.box(
			length * 1.22,
			0.12,
			width * 1.05,
			0xcfc09c,
			{ at: [-0.05, y + height / 2, 0] },
			0.05,
		);
}

/** `variant` changes which windows are lit. */
function house(
	model: Model,
	x: number,
	width: number,
	height: number,
	colour: number,
	variant: number,
) {
	model.box(width, height, 2.4, colour, { at: [x, height / 2, 0] }, 0.05);
	for (const side of [-1, 1]) {
		model.box(
			width * 0.66,
			0.18,
			2.7,
			ROOF,
			{
				at: [x + side * width * 0.27, height + width * 0.24, 0],
				rot: [0, 0, -side * 0.78],
				top: 0x7b827a,
			},
			0.04,
		);
	}
	model.slab(width * 0.5, width * 0.42, 2.2, colour, {
		at: [x, height + width * 0.1, 0],
		rot: [0, 0, 0.785],
	});
	for (let floor = 0; floor < Math.floor(height / 1.25); floor++) {
		for (const side of [-1, 1]) {
			model.slab(
				width * 0.17,
				0.46,
				0.06,
				(floor * 3 + variant + side) % 3 ? 0x4c5450 : WARM,
				{
					at: [x + side * width * 0.22, 0.8 + floor * 1.2, 1.22],
					glow: (floor * 3 + variant + side) % 3 ? 0 : 1.6,
				},
			);
		}
	}
}

export function pile(model: Model) {
	model
		.tube(0.24, 0.21, 3.6, WET_TIMBER, { top: 0x8a765e }, 7)
		.box(0.5, 0.14, 0.5, 0x9b8a70, { at: [0, 3.62, 0] }, 0.04)
		.tube(0.285, 0.285, 0.26, 0xb7a988, { at: [0, 2.6, 0] }, 7);
}

export function jetty(model: Model) {
	for (let i = 0; i < 9; i++) {
		model.slab(0.7, 0.13, 2.4, i % 3 ? TIMBER : 0x7d6a54, {
			at: [-3.2 + i * 0.8, 1.72, 0],
		});
	}
	for (const x of [-3, 0, 3]) {
		for (const z of [-0.95, 0.95]) {
			model.tube(0.16, 0.15, 2.7, WET_TIMBER, { at: [x, 0, z] }, 6);
		}
	}
	model
		.box(0.13, 2.4, 0.13, WET_TIMBER, { at: [2.2, 2.9, 0.7] }, 0.03)
		.box(0.36, 0.44, 0.36, WARM, { at: [2.2, 3.9, 0.7], glow: 1.8 }, 0.06)
		.box(0.5, 0.1, 0.5, WET_TIMBER, { at: [2.2, 4.18, 0.7] }, 0.03)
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
}

export function boat(model: Model) {
	hull(model, 4.4, 1.7, 1, HULL, 0.45);
	model
		.box(1.3, 0.95, 1.15, PLASTER, { at: [0.95, 1.4, 0] }, 0.07)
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
}

export function rowingBoat(model: Model) {
	model
		.box(2.8, 0.55, 1.15, 0x7b6a50, { at: [0, 0.2, 0], top: 0xa08d6b }, 0.2)
		.box(2.4, 0.3, 0.82, 0x3b3128, { at: [0, 0.42, 0] }, 0.1);
	for (const x of [-0.6, 0.5]) {
		model.box(0.26, 0.08, 1, 0xb19c76, { at: [x, 0.56, 0] }, 0.03);
	}
	model.box(
		2.4,
		0.07,
		0.07,
		0xb19c76,
		{ at: [0.2, 0.7, 0.3], rot: [0, 0.35, 0.06] },
		0.02,
	);
}

export function buoy(model: Model) {
	model
		.ball(0.55, 0xc8b26a, { at: [0, 0.1, 0], top: 0xe5d694 })
		.tube(0.3, 0.1, 1.1, 0x4f5a52, { at: [0, 0.45, 0] }, 7)
		.box(0.2, 0.24, 0.2, WARM, { at: [0, 1.65, 0], glow: 1.6 }, 0.05);
}

export function rocks(model: Model) {
	model
		.ball(
			1,
			ROCK,
			{ at: [0, 0.2, 0], scale: [1.4, 0.9, 1], top: 0x9a998a },
			1,
			0.35,
		)
		.ball(0.6, ROCK, { at: [1.3, 0, 0.3], top: 0x8e8e80 }, 1, 0.35)
		.ball(0.4, 0x56594f, { at: [-1.3, 0, 0.4] }, 1, 0.3);
}

export function spray(model: Model) {
	model.ball(0.12, 0xeef1e6, { glow: 0.35 }, 0);
}

export function crane(model: Model) {
	model.box(2.2, 1, 2.2, 0x7c7766, { at: [0, 0.6, 0] }, 0.1);
	for (const x of [-0.6, 0.6]) {
		for (const z of [-0.6, 0.6]) {
			model.box(0.16, 5.2, 0.16, 0x5c5444, { at: [x, 3.6, z] }, 0.03);
		}
	}
	for (let i = 0; i < 4; i++) {
		model.slab(1.4, 0.1, 0.1, 0x5c5444, {
			at: [0, 1.8 + i * 1.2, 0.62],
			rot: [0, 0, i % 2 ? 0.7 : -0.7],
		});
	}
	model
		.box(1.7, 1.1, 1.5, 0x8d7c55, { at: [0, 6.5, 0] }, 0.08)
		.box(6, 0.2, 0.24, 0x5c5444, { at: [-3, 8, 0], rot: [0, 0, -0.42] }, 0.04)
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
}

export function town(model: Model) {
	house(model, -2.4, 1.9, 2.9, PLASTER, 0);
	house(model, -0.5, 1.7, 3.8, 0xb9a27a, 1);
	house(model, 1.3, 1.8, 2.7, 0xcfc4ac, 2);
	house(model, 3, 1.5, 3.3, 0xa7a68e, 0);
}

export function lighthouse(model: Model) {
	model.ball(
		2.1,
		ROCK,
		{ at: [0, 0.1, 0], scale: [1.5, 0.6, 1.1], top: 0x99988a },
		2,
		0.28,
	);
	for (let i = 0; i < 5; i++) {
		model.tube(
			1.02 - i * 0.09,
			0.93 - i * 0.09,
			1.1,
			i % 2 ? 0x4b5a50 : 0xeee6d2,
			{ at: [0, 0.9 + i * 1.1, 0] },
			12,
		);
	}
	model
		.tube(0.92, 0.92, 0.18, 0x4b5a50, { at: [0, 6.4, 0] }, 12)
		.tube(0.42, 0.42, 1, 0xfff1c8, { at: [0, 6.6, 0], glow: 2.4 }, 8)
		.tube(0.66, 0.05, 0.7, 0x4b5a50, { at: [0, 7.6, 0] }, 12);
	model
		.box(1.7, 1.1, 1.3, PLASTER, { at: [1.7, 1.3, 0.2] }, 0.05)
		.box(2, 0.14, 1.6, ROOF, { at: [1.7, 1.95, 0.2], rot: [0, 0, 0.1] }, 0.04);
}

export function gulls(model: Model) {
	model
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
		);
}

export function cloudBank(model: Model) {
	for (const [x, y, radius] of [
		[0, 0, 1.4],
		[2, -0.2, 1.2],
		[-2, -0.25, 1.15],
		[4, -0.4, 0.8],
		[-3.9, -0.4, 0.8],
	]) {
		model.ball(
			radius,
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
}
