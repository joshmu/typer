/** Shapes for the library: shelves, towers of books and lamps. Each function builds one prop in metres, standing on y = 0. */
import type { Model, V3 } from "../kit";

const MAHOGANY = 0x5e3a28;
const DARK_WOOD = 0x3f281e;
const PAGE = 0xe9dcbd;
const COVERS = [
	0x66613c, 0x4b5550, 0x8a7140, 0x5b4654, 0x7a5a3a, 0x3f4a3c, 0x9b8a62,
];
const BRASS = 0xb08d45;

/** A cover with a slightly smaller block of pages inside it, showing on three sides. */
const book = (
	model: Model,
	width: number,
	height: number,
	depth: number,
	colour: number,
	at: V3,
	yaw = 0,
) =>
	model.box(width, height, depth, colour, { at, rot: [0, yaw, 0] }, 0.04).box(
		width * 0.96,
		height * 0.7,
		depth * 0.94,
		PAGE,
		{
			at: [
				at[0] + Math.cos(yaw) * width * 0.035,
				at[1],
				at[2] - Math.sin(yaw) * width * 0.035 + 0.05,
			],
			rot: [0, yaw, 0],
		},
		0.02,
	);

/** Rows of books with a gap here and there. `plain` leaves off the cornice, for shelves too far away to show one. */
function bookcase(model: Model, rows: number, columns: number, plain: boolean) {
	const width = 6;
	const rowHeight = 2;
	const height = rows * rowHeight + 0.8;
	model
		.box(0.36, height, 1.3, MAHOGANY, { at: [-width / 2, height / 2, 0] }, 0.06)
		.box(0.36, height, 1.3, MAHOGANY, { at: [width / 2, height / 2, 0] }, 0.06)
		.slab(width, height, 0.12, 0x2a1b15, { at: [0, height / 2, -0.5] });
	if (!plain) {
		model.box(
			width + 0.9,
			0.42,
			1.6,
			MAHOGANY,
			{ at: [0, height, 0], top: 0x7d5038 },
			0.1,
		);
	}
	for (let row = 0; row <= rows; row++) {
		const y = 0.45 + row * rowHeight;
		if (row < rows || plain) {
			model.slab(width, 0.18, 1.2, 0x74492f, { at: [0, y, 0] });
		}
		if (row === rows) {
			break;
		}
		let x = -width / 2 + 0.3;
		let n = row * 3;
		while (x < width / 2 - 0.5) {
			const bookWidth = (width / columns) * (0.7 + ((n * 7) % 5) * 0.13);
			const bookHeight = 1.15 + ((n * 5) % 6) * 0.11;
			const gap = (n * 11 + row * 5) % 13 === 0;
			if (!gap && x + bookWidth < width / 2 - 0.15) {
				model.slab(
					bookWidth * 0.93,
					bookHeight,
					0.86,
					COVERS[(n * 3 + row) % 7],
					{
						at: [x + bookWidth / 2, y + 0.09 + bookHeight / 2, 0.08],
						rot: [0, 0, (n * 5) % 9 === 0 ? 0.1 : 0],
						top: n % 4 === 1 ? 0xa5915c : undefined,
					},
				);
			}
			x += bookWidth;
			n++;
		}
	}
}

export function shelf(model: Model) {
	bookcase(model, 5, 11, false);
}

export function stacks(model: Model) {
	bookcase(model, 6, 7, false);
}

export function cliffOfBooks(model: Model) {
	bookcase(model, 6, 6, true);
}

export function tallBookTower(model: Model) {
	let y = 0.05;
	for (let i = 0; i < 6; i++) {
		const height = 0.34 + ((i * 5) % 3) * 0.1;
		book(
			model,
			1.9 - (i % 3) * 0.2,
			height,
			1.35 - (i % 2) * 0.14,
			COVERS[(i * 4) % 7],
			[Math.sin(i * 1.9) * 0.14, y + height / 2, 0],
			Math.sin(i * 2.3) * 0.3,
		);
		y += height;
	}
}

export function smallBookTower(model: Model) {
	let y = 0.02;
	for (let i = 0; i < 3; i++) {
		const height = 0.36 + (i % 2) * 0.12;
		book(
			model,
			1.9 - i * 0.2,
			height,
			1.35,
			COVERS[(i * 3 + 2) % 7],
			[Math.sin(i * 2.9) * 0.12, y + height / 2, 0],
			Math.sin(i * 1.7 + 1) * 0.35,
		);
		y += height;
	}
}

export function ladder(model: Model) {
	for (const x of [-0.45, 0.45]) {
		model.box(
			0.13,
			8.4,
			0.13,
			BRASS,
			{ at: [x, 4.1, -0.9], rot: [-0.2, 0, 0] },
			0.03,
		);
	}
	for (let i = 0; i < 9; i++) {
		model.slab(0.9, 0.09, 0.13, 0x9a7a44, {
			at: [0, 0.7 + i * 0.88, -0.2 - i * 0.18],
		});
	}
}

export function lamp(model: Model) {
	model
		.tube(0.025, 0.025, 22, 0x2a2018, { at: [0, 0.7, 0] }, 4)
		.tube(0.95, 0.24, 0.6, 0x3f5a48, { at: [0, 0.18, 0], top: 0x587a62 }, 12)
		.tube(0.16, 0.12, 0.2, BRASS, { at: [0, 0.72, 0] }, 8)
		.ball(0.32, 0xffe6b0, { at: [0, 0.14, 0], glow: 2.6 });
}

export function farLamp(model: Model) {
	model
		.tube(0.03, 0.03, 26, 0x2a2018, { at: [0, 0.4, 0] }, 3)
		.tube(0.7, 0.2, 0.44, 0x3f5a48, { at: [0, 0.1, 0] }, 7)
		.ball(0.28, 0xffe6b0, { at: [0, 0.06, 0], glow: 2.4 }, 0);
}

export function ink(model: Model) {
	model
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
		);
}

export function candle(model: Model) {
	model
		.tube(0.42, 0.36, 0.12, BRASS, {}, 9)
		.tube(0.16, 0.14, 0.95, 0xf1e6cd, { at: [0, 0.1, 0] }, 7)
		.ball(0.09, 0xfff1c4, { at: [0, 1.22, 0], scale: [1, 2, 1], glow: 3 }, 0);
}

export function globe(model: Model) {
	model
		.tube(1.1, 0.85, 0.3, DARK_WOOD, {}, 12)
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
	for (const [angle, latitude, size] of [
		[0.4, 0.3, 0.8],
		[2, 0.1, 1],
		[3.6, 0.5, 0.7],
		[5, -0.3, 0.9],
		[1.2, -0.6, 0.6],
		[2.9, -0.5, 0.7],
	]) {
		model.ball(
			0.75 * size,
			0xd8cda4,
			{
				at: [
					Math.sin(angle) * Math.cos(latitude) * 1.3,
					3.3 + Math.sin(latitude) * 1.3,
					Math.cos(angle) * Math.cos(latitude) * 1.3,
				],
				open: true,
				move: { kind: "beam", amount: 0.12, pivot: [0, 3.3, 0] },
			},
			1,
			0.25,
		);
	}
	for (let i = 0; i < 14; i++) {
		const angle = -0.3 + (i / 13) * 3.5;
		model.box(
			0.13,
			0.52,
			0.2,
			BRASS,
			{
				at: [Math.sin(angle) * 2.05, 3.3 - Math.cos(angle) * 2.05, 0],
				rot: [0, 0, angle + 1.57],
			},
			0.03,
		);
	}
}

export function pages(model: Model) {
	for (const side of [-1, 1]) {
		model.card(
			[
				[0, 0, -0.32],
				[0, 0, 0.32],
				[side * 0.42, 0.1, 0.32],
				[side * 0.42, 0.1, -0.32],
			],
			0xf1e7cc,
			{
				glow: 0.12,
				move: { kind: "curl", amount: 0.7, pivot: [0, 0, 0] },
			},
		);
	}
}

export function motes(model: Model) {
	model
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
		);
}
