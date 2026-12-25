import {
	boat,
	buoy,
	cloudBank,
	crane,
	gulls,
	jetty,
	lighthouse,
	pile,
	rocks,
	rowingBoat,
	spray,
	town,
	WARM,
} from "./harbour-models";
import { mixColour, smoothstep } from "./land-maths";
import type { Place } from "./place";

/** Dawn mist over bottle green water. */
export const harbour: Place = {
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
	/** Sandbars that rise out of flat water, and a shore far behind. The water line is y = -3.6. */
	land(x, z, away) {
		const sandbars =
			Math.sin(x * 0.047 + 0.6) * 0.8 +
			Math.sin(x * 0.11 + z * 0.16) * 0.5 +
			Math.sin(z * 0.23 - x * 0.02 + 2) * 0.7;
		const near =
			smoothstep(2, 6, Math.abs(away)) * smoothstep(30, 16, Math.abs(away));
		const shore = smoothstep(-52, -72, z);
		const sand =
			-4.6 +
			(sandbars - 0.55) * 1.7 * near +
			shore * 6.5 +
			smoothstep(-72, -110, z) * 9 * (0.6 + 0.4 * Math.sin(x * 0.045));
		const wet = smoothstep(0.2, -0.15, sand + 3.6);
		const y = Math.max(sand, -3.62);
		return {
			y,
			colour:
				wet > 0.5
					? away < 0
						? 0x496a5f
						: 0x3d5a52
					: shore > 0.5
						? mixColour(0x8d8a6c, 0x6b7a5e, smoothstep(0.6, 1, shore))
						: mixColour(0x8f8264, 0xc2b28a, smoothstep(-3.6, -2.8, sand)),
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
			model: pile,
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
			model: jetty,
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
			model: boat,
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
			model: rowingBoat,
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
			model: buoy,
		},
		{
			name: "rocks",
			step: 7.5,
			z: [-6.5, -13],
			size: [0.7, 1.5],
			sink: 0.15,
			patch: 1.7,
			shadow: true,
			model: rocks,
		},
		{
			name: "spray",
			step: 1.25,
			z: [-6.5, -12],
			does: 4,
			speed: 1.6,
			floor: null,
			size: [0.6, 1.4],
			model: spray,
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
			model: crane,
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
			model: town,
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
			model: lighthouse,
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
			model: gulls,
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
			model: cloudBank,
		},
	],
};
