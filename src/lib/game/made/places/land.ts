// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The lie of the land in each place: height, colour, and how much of it is
 * furrow, print, water, ice. `away` is how far from the road, + towards the
 * reader. Shapes only.
 */
import type { Land } from "../road/places";
import { clamp, mix, noise, ss } from "./forms";
export type Lay = (x: number, z: number, away: number) => Land;
const L = (y: number, colour: number, wet = 0, ice = 0): Land => ({
	y,
	colour,
	marks: [0, 0, wet, ice],
});

/**
 * The sea has gone out from under it. Ribs of mud, and long pools between them
 * that still hold the sky. Rises to the foot of the wall of water.
 */
export const mud: Lay = (x, z, away) => {
	const m = Math.abs(away);
	const rib =
		noise(x * 0.045 + z * 0.02, z * 0.13) * 1.5 +
		noise(x * 0.2, z * 0.4) * 0.35;
	const y = -3.9 + rib * ss(1.5, 7, m) - ss(-40, -66, z) * 1.6;
	const wet = ss(-3.3, -3.48, y) * ss(2.5, 5, m);
	return L(
		Math.max(y, -3.62),
		mix(mix(0x34423d, 0x64705f, rib - 0.4), 0x274a4a, wet),
		wet,
	);
};
/**
 * Nothing. The floor is seventy metres down, in the mist, and there is no
 * reason to think that is the floor.
 */
export const drop: Lay = (x, z) =>
	L(-76 + noise(x * 0.05, z * 0.05) * 8, 0x8d9c5c);
/** Folds, all pulled one way, over something that is lying down. */
export const folds: Lay = (x, z, away) => {
	const m = Math.abs(away);
	const u = x * 0.1 + z * 0.17 + noise(x * 0.03, z * 0.05) * 3;
	const f = 1 - Math.abs(Math.sin(u));
	const v =
		1 - Math.abs(Math.sin(u * 0.43 + 1.3 + noise(x * 0.02, z * 0.02, 4) * 2));
	const amp = 0.35 + ss(3, 12, m) * 1.1 + ss(14, 50, -away) * 2.4;
	const y =
		-3.7 + (f * f * 0.75 + v * v * 0.9) * amp + noise(x * 0.4, z * 0.4) * 0.1;
	return L(y, mix(0x34365c, 0x74789e, clamp(f * f * 0.7 + v * 0.35)));
};
/** A ring of slag to ride on, and then the hole. */
export const pit: Lay = (x, z, away) => {
	const edge = -10.5 + (noise(x * 0.12, 3) - 0.5) * 4;
	const down = ss(edge, edge - 3.2, away) * ss(-60, -52, z);
	const crag = noise(x * 0.3, z * 0.3) * 0.8 + noise(x * 0.9, z * 0.9) * 0.25;
	const y =
		-3.7 +
		crag * ss(1.5, 5, Math.abs(away)) +
		ss(edge + 3, edge + 0.4, away) * 0.7 -
		down * (12.6 + crag);
	return L(y, mix(0x3a2620, 0x1c1210, noise(x * 0.17, z * 0.17, 2)));
};
/** Drifts with one sharp lip each, and blue ice where the wind has been. */
export const drifts: Lay = (x, z, away) => {
	const m = Math.abs(away);
	const u = x * 0.055 - z * 0.03 + noise(x * 0.02, z * 0.05) * 2.2;
	const q = u - Math.floor(u);
	const saw = q < 0.8 ? (q / 0.8) ** 2 : 1 - (q - 0.8) / 0.2;
	const far = ss(6, 40, m);
	const y =
		-3.75 +
		saw * (0.55 + far * 1.5) * ss(2, 7, m) +
		noise(x * 0.05, z * 0.08, 5) * far * 3;
	const ice =
		ss(0.3, 0.12, saw) *
		ss(2.4, 5, m) *
		ss(0.45, 0.6, noise(x * 0.05, z * 0.09, 9));
	return L(y, mix(0xf4f8fb, 0xcfdfeb, saw < 0.3 ? 0.25 : 0), ice, ice);
};
/**
 * Water one finger deep, without an edge. Only where somebody stands is there a
 * floor to stand on.
 */
export const still: Lay = (x, z, away) => {
	const m = Math.abs(away);
	const pan = noise(x * 0.09, z * 0.16, 3);
	const dry = ss(0.72, 0.8, pan) * ss(40, 20, m) * 0;
	return L(-3.6, 0x4a3340, 1 - dry, 0);
};
/** Black glass, dead level, and then no more of it. */
export const page: Lay = (x, z, away) => {
	const m = Math.abs(away);
	const end =
		-66 + (noise(x * 0.06, 2) - 0.5) * 16 + (noise(x * 0.5, 8) - 0.5) * 2.4;
	const gone = ss(end + 1.2, end - 1.2, z);
	return L(
		-3.7 + noise(x * 0.06, z * 0.06) * 0.5 * ss(3, 9, m) - gone * 90,
		0x2b2826,
	);
};
