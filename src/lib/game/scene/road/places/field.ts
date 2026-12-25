import {
	barley,
	barn,
	cloud,
	daisies,
	distantBarley,
	fence,
	haystack,
	poplar,
	ridge,
	rooks,
	scarecrow,
	seeds,
	stones,
	tree,
	tuft,
	windmill,
	woodland,
} from "./field-models";
import { mixColour, rollingGround, smoothstep } from "./land-maths";
import type { Place } from "./place";

/** Late sun over barley, with a windmill far off. */
export const field: Place = {
	id: "field",
	name: "the field",
	wind: 1,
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
		const far = smoothstep(6, 70, Math.abs(away));
		const ground = rollingGround(x, z);
		const y =
			-3.3 +
			ground * (0.5 + far * 5.2) +
			far * 3.4 -
			smoothstep(2, 12, away) * 1.2 +
			Math.max(0, Math.sin(z * 0.19 + Math.sin(x * 0.03) * 1.4)) * far * 1.6;
		// Long strips of standing crop, furrowed, with cut ones between them, and a trodden path under the road.
		const strip = Math.sin(z * 0.115 + Math.sin(x * 0.021) * 2.2 + 0.7);
		const cut = Math.sin(x * 0.055 + Math.floor((z + 200) / 17) * 2.1);
		const standing = strip > 0.15;
		const crop = standing
			? cut > 0.3
				? 0x8d8a4a
				: 0xd0a659
			: cut > -0.2
				? 0xc3a468
				: 0x77793f;
		const path = smoothstep(3.4, 1.6, Math.abs(away));
		return {
			y,
			colour: mixColour(crop, 0xa88a5c, path),
			marks: [standing && path < 0.5 ? 1 : 0.35 * (1 - path), 0, 0, 0],
		};
	},
	kinds: [
		{
			name: "barley",
			step: 0.2,
			z: [-3.4, -8.7],
			size: [0.8, 1.2],
			yaw: [-0.5, 0.5],
			model: barley,
		},
		{
			name: "barley far",
			step: 0.36,
			z: [-9.6, -20],
			size: [0.8, 1.15],
			yaw: [-0.5, 0.5],
			model: distantBarley,
		},
		{
			name: "tuft",
			step: 1.5,
			z: [3.2, 8.5],
			size: [0.7, 1.4],
			model: tuft,
		},
		{
			name: "daisies",
			step: 2.6,
			z: [2.6, 7.5],
			size: [0.8, 1.2],
			model: daisies,
		},
		{
			name: "stones",
			step: 5.5,
			z: [2.8, 6.5],
			size: [0.5, 1.1],
			patch: 0.9,
			shadow: true,
			model: stones,
		},
		{
			name: "tree",
			step: 11,
			z: [-10, -21],
			size: [1, 1.45],
			patch: 2,
			shadow: true,
			model: tree,
		},
		{
			name: "wood",
			step: 4.6,
			z: [-34, -62],
			size: [1.5, 2.4],
			tall: [0.85, 1.25],
			patch: 2.4,
			model: woodland,
		},
		{
			name: "poplar",
			step: 6.5,
			z: [-44, -56],
			size: [1.7, 2.5],
			patch: 1.2,
			model: poplar,
		},
		{
			name: "fence",
			step: 4.4,
			z: [-9.2, -9.3],
			yaw: [-0.05, 0.05],
			patch: 1.6,
			jitter: 0,
			chance: 0.72,
			shadow: true,
			model: fence,
		},
		{
			name: "haystack",
			step: 13,
			z: [-12, -27],
			size: [0.9, 1.4],
			patch: 2.1,
			shadow: true,
			model: haystack,
		},
		{
			name: "barn",
			step: 58,
			sink: 0.2,
			z: [-29, -36],
			size: [1.7, 2],
			yaw: [-0.5, 0.3],
			patch: 4.5,
			shadow: true,
			glow: [[[1, 1.2, 1.7], 1.6, 0xffd08a, 0.5]],
			model: barn,
		},
		{
			name: "scarecrow",
			step: 47,
			z: [-7.4, -8],
			size: [1.2, 1.3],
			patch: 0.8,
			shadow: true,
			yaw: [-0.2, 0.3],
			model: scarecrow,
		},
		{
			name: "windmill",
			step: 118,
			sink: 0.35,
			z: [-42, -46],
			size: [2.5, 2.7],
			yaw: [0.2, 0.45],
			patch: 2.2,
			jitter: 0.12,
			shadow: false,
			glow: [[[0.1, 1.2, 1.25], 0.8, 0xffd08a, 0.55]],
			model: windmill,
		},
		{
			name: "ridge",
			step: 30,
			z: [-112, -124],
			size: [1, 1.6],
			yaw: [-0.3, 0.3],
			sink: 3,
			model: ridge,
		},
		{
			name: "cloud",
			step: 27,
			z: [-88, -112],
			size: [2.2, 3.6],
			air: [25, 36],
			does: 1,
			speed: 0.12,
			floor: null,
			yaw: [-0.2, 0.2],
			model: cloud,
		},
		{
			name: "rooks",
			step: 7,
			z: [-16, -34],
			air: [6.5, 12],
			does: 2,
			speed: 0.8,
			floor: null,
			size: [0.8, 1.15],
			model: rooks,
		},
		{
			name: "seeds",
			step: 1.7,
			z: [-5, -16],
			air: [0.6, 5],
			does: 3,
			speed: 0.55,
			floor: null,
			size: [0.7, 1.3],
			model: seeds,
		},
	],
};
