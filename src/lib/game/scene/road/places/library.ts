import { FULL_TURN, mixColour, smoothstep } from "./land-maths";
import {
	candle,
	cliffOfBooks,
	farLamp,
	globe,
	ink,
	ladder,
	lamp,
	motes,
	pages,
	shelf,
	smallBookTower,
	stacks,
	tallBookTower,
} from "./library-models";
import type { Place } from "./place";

/** Size of one open book on the ground, in metres. */
const BOOK_WIDTH = 26;
const BOOK_LENGTH = 21;

/** A canyon of shelves at night, on ground made of open pages. */
export const library: Place = {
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
	/** Rows of open books lying face up: every page swells from the spine and dips at the edge. */
	land(x, z, away) {
		const row = Math.floor((z + 300) / BOOK_LENGTH);
		const across =
			(((x + 9 + row * 11) % BOOK_WIDTH) + BOOK_WIDTH) % BOOK_WIDTH;
		const along = (((z + 300) % BOOK_LENGTH) + BOOK_LENGTH) % BOOK_LENGTH;
		const fromSpine = Math.abs(across / BOOK_WIDTH - 0.5) * 2;
		const onPage =
			smoothstep(0, 0.7, along) * smoothstep(BOOK_LENGTH, 20.3, along);
		const swell =
			(Math.sqrt(1 - (1 - fromSpine) ** 2.2) * (1 - fromSpine * 0.45) + 0.1) *
			onPage;
		const far = smoothstep(8, 40, Math.abs(away));
		const y =
			-4.4 +
			swell * (1 + far * 1.9) -
			smoothstep(3, 10, away) * 0.6 +
			far * 0.8;
		const printed =
			onPage > 0.9 &&
			fromSpine > 0.12 &&
			fromSpine < 0.88 &&
			along > 2.4 &&
			along < 18.6;
		return {
			y,
			colour:
				onPage < 0.5
					? 0x5a4230
					: mixColour(0x9a835e, 0xd9c79f, smoothstep(0.02, 0.4, fromSpine)),
			marks: [0, printed ? 1 : 0, 0, 0],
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
			model: shelf,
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
			model: stacks,
		},
		{
			name: "cliff of books",
			step: 30,
			z: [-72, -86],
			size: [6.5, 8],
			yaw: [-0.1, 0.1],
			jitter: 0.2,
			model: cliffOfBooks,
		},
		{
			name: "tower",
			step: 8.2,
			z: [-7.5, -11.5],
			size: [0.8, 1.25],
			patch: 1.5,
			shadow: true,
			model: tallBookTower,
		},
		{
			name: "small tower",
			step: 5.6,
			z: [3.6, 8],
			size: [0.55, 0.95],
			patch: 1.5,
			shadow: true,
			model: smallBookTower,
		},
		{
			name: "ladder",
			step: 23,
			z: [-13.2, -13.8],
			size: [1.1, 1.3],
			shadow: true,
			patch: 0.8,
			model: ladder,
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
			model: lamp,
		},
		{
			name: "far lamp",
			step: 9.5,
			z: [-26, -48],
			air: [7, 19],
			size: [1, 1.5],
			floor: null,
			glow: [[[0, 0, 0], 2.6, 0xffbf70, 0.42]],
			model: farLamp,
		},
		{
			name: "ink",
			step: 27,
			z: [-6.4, -7.4],
			size: [1, 1.2],
			patch: 1.1,
			shadow: true,
			model: ink,
		},
		{
			name: "candle",
			step: 9,
			z: [-6.2, -7.2],
			size: [0.8, 1.1],
			patch: 0.6,
			glow: [[[0, 1.32, 0], 1.7, 0xffc070, 0.55]],
			model: candle,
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
			model: globe,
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
			yaw: [0, FULL_TURN],
			model: pages,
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
			model: motes,
		},
	],
};
