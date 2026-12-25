// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Two tunes, and they are the same sentence.
 *
 * **His** has five notes: up a long way, down a step, down again, and then
 * home. Until "my name" he is never given the fifth: he leaves by the fourth
 * and the music goes on.
 * **The end's** has three: his second and his third, and then home. So whenever
 * it speaks it finishes what he was saying, and it is always right.
 *
 * Written as half tones above a place's key note, in the scale of that place.
 * 12 is home. In the mirror it runs from its end to its beginning.
 */
import type { InstrumentName } from "./notes";
export const HIS: Record<string, readonly [number, number, number, number]> = {
	field: [7, 15, 14, 10],
	library: [7, 15, 14, 10],
	harbour: [7, 15, 13, 10],
	valley: [7, 16, 14, 9],
	nursery: [7, 15, 14, 10],
	circus: [7, 15, 14, 11],
	winter: [7, 17, 14, 10],
	mirror: [11, 14, 16, 7],
	last: [7, 15, 13, 10],
};
export const HOME = 12;
export const ITS = (place: string): readonly [number, number, number] => {
	const t = HIS[place] ?? HIS.field;
	return place === "mirror" ? [16, 14, 12] : [t[1], t[2], HOME];
};
/**
 * How long each note waits for the next, in beats: a short breath, and then he
 * leans on the high one.
 */
export const TIME = [0.75, 1.75, 0.75, 2.25] as const;

/**
 * Who travels has a colour of his own, plays it at his own pace, and ornaments
 * it in his own way. `at` is how many half tones his instrument lies from where
 * the tune is written.
 */
export interface Colour {
	on: InstrumentName;
	at: number;
	/** Seconds a beat, when nobody is typing. */
	beat: number;
	g: number;
	/** Seconds a note may last. */
	len: number;
	/**
	 * What he does to it: `grace` a quick note before, `twice` each struck again
	 * softly, `fifth` a drone under it, `run` filled in, in a hurry.
	 */
	way?: "grace" | "twice" | "fifth" | "run";
}
export const COLOURS: Record<string, Colour> = {
	vellum: { on: "vellum", at: 0, beat: 0.42, g: 0.5, len: 1.6 },
	toll: { on: "toll", at: 0, beat: 0.52, g: 0.42, len: 2.2 },
	juno: { on: "juno", at: -12, beat: 0.3, g: 0.52, len: 0.9, way: "grace" },
	benthe: { on: "benthe", at: 0, beat: 0.56, g: 0.46, len: 1.8 },
	holt: { on: "holt", at: -12, beat: 0.24, g: 0.5, len: 0.6, way: "run" },
	crake: { on: "crake", at: 0, beat: 0.44, g: 0.38, len: 1.2, way: "fifth" },
	pavane: { on: "pavane", at: 0, beat: 0.36, g: 0.46, len: 1.4, way: "twice" },
	nobody: { on: "nobody", at: 0, beat: 0.4, g: 0.42, len: 1, way: "twice" },
	atrament: {
		on: "atrament",
		at: -12,
		beat: 0.46,
		g: 0.5,
		len: 1.4,
		way: "grace",
	},
	ione: { on: "ione", at: 0, beat: 0.5, g: 0.46, len: 1.7 },
};
export const colourOf = (hero: string): Colour =>
	COLOURS[hero] ?? COLOURS.vellum;

/**
 * What the players do in the frame a word comes true. The notes are found in
 * the chord the word bends to, upwards from `low`, `n` of them.
 */
export interface Tutti {
	on: InstrumentName;
	low: number;
	n: number;
	g: number;
	at?: number;
}
export const TUTTI: Record<string, readonly Tutti[]> = {
	enormous: [
		{ on: "braam", low: 24, n: 1, g: 0.62 },
		{ on: "braam", low: 36, n: 1, g: 0.34 },
		{ on: "choir", low: 43, n: 1, g: 0.2, at: 0.5 },
	],
	tiny: [
		{ on: "metal", low: 79, n: 2, g: 0.3 },
		{ on: "glass", low: 76, n: 1, g: 0.2 },
	],
	burning: [
		{ on: "braam", low: 31, n: 1, g: 0.5 },
		{ on: "metal", low: 62, n: 2, g: 0.3 },
	],
	frozen: [
		{ on: "metal", low: 70, n: 2, g: 0.42 },
		{ on: "bell", low: 49, n: 1, g: 0.3 },
	],
	loud: [{ on: "braam", low: 33, n: 2, g: 0.34 }],
	asleep: [
		{ on: "bell", low: 38, n: 1, g: 0.5 },
		{ on: "cello", low: 38, n: 1, g: 0.3 },
		{ on: "sub", low: 28, n: 1, g: 0.4 },
	],
	kind: [
		{ on: "cello", low: 43, n: 2, g: 0.3 },
		{ on: "choir", low: 50, n: 1, g: 0.24 },
		{ on: "sub", low: 28, n: 1, g: 0.4 },
	],
	hungry: [
		{ on: "spicc", low: 31, n: 1, g: 0.8 },
		{ on: "spicc", low: 30, n: 1, g: 0.8, at: 0.13 },
		{ on: "braam", low: 28, n: 1, g: 0.32, at: 0.26 },
	],
	iron: [
		{ on: "anvil", low: 50, n: 2, g: 0.24 },
		{ on: "braam", low: 28, n: 1, g: 0.5 },
	],
	paper: [
		{ on: "spicc", low: 33, n: 1, g: 0.6 },
		{ on: "metal", low: 62, n: 2, g: 0.26 },
	],
	wet: [
		{ on: "cello", low: 33, n: 1, g: 0.5 },
		{ on: "sub", low: 26, n: 1, g: 0.5 },
	],
	dry: [
		{ on: "spicc", low: 33, n: 1, g: 0.7 },
		{ on: "spicc", low: 36, n: 1, g: 0.5, at: 0.09 },
		{ on: "cello", low: 40, n: 1, g: 0.26 },
	],
};
