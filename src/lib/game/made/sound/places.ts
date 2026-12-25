// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The nine places as music: what is under the hands, what the left hand plays,
 * and the tune.
 * The first four words of every place are his tune (`themes.ts`), in that
 * place's own scale. One rule holds everywhere: **the key note is the end's.**
 * The player's tune, chords and bass go all round it and never touch it. So the
 * nearer the end, the more the music has a floor, and coming home is being
 * caught.
 */
import type { InstrumentName } from "./notes";
/** Half tones above the key note, never 0. `bass` is one of them. */
export interface Chord {
	bass: number;
	pcs: number[];
}
export interface Place {
	/** The note that is never played, as MIDI. */
	tonic: number;
	chords: Chord[];
	/** One note a word, in half tones above the key note. */
	tune: number[][];
	/** How the letters inside a word go round its note, in chord notes. */
	figures: number[][];
	lead: InstrumentName;
	bass: InstrumentName;
	pad: InstrumentName;
	/** Gains, so that every place is as loud as the next. */
	mix: {
		lead: number;
		drum: number;
		bass: number;
		pad: number;
		air: number;
		all: number;
	};
	wet: number;
	echo?: number;
	/** The top of the drums and the music here, in Hz. */
	cover?: number;
	/** Seconds a key may ring. */
	ring: number;
}
const c = (s: string): Chord => {
	const pcs = s.split(" ").map(Number);
	return { bass: pcs[0], pcs };
};
const all = (s: string) => s.split(",").map((x) => c(x.trim()));
const ROLL = [
	[-1, -2, -1, -3, -2, -1, 1],
	[-2, -1, -3, -1, -2, 1, -1],
];
const FALL = [
	[-1, -2, -3, -2, -1, -2, 1],
	[1, -1, -2, -3, -1, 1, 2],
];
const RISE = [
	[-3, -2, -1, 1, 2, 1, -1],
	[-2, -1, 1, -1, 1, 2, 1],
];
const HOP = [
	[-2, 1, -2, 1, -2, -1, -2],
	[-1, -3, 1, -2, 1, -1, -2],
];
const STILL = [[-1, 1, -1, 1, -1, 1, -1]];
const FOLD = [
	[1, 2, 3, 2, 1, -1, -2],
	[-1, -2, -3, -2, -1, 1, 2],
];
export const PLACES: Record<string, Place> = {
	/** G minor with no G. Open strings, wide steps. */
	field: {
		tonic: 55,
		chords: all(
			"3 7 10 2, 10 2 5 7, 3 7 10 2, 5 8 3 7, 8 3 7 10, 8 3 7 10, 7 10 2 5, 10 2 5 7",
		),
		tune: [
			[7, 15, 14, 10, 7, 5, 2, 3, 7, 10, 14, 10, 8, 7, 5, 10],
			[15, 14, 10, 14, 8, 10, 7, 5, 3, 7, 10, 8, 7, 5, 2, 5],
		],
		figures: ROLL,
		lead: "wire",
		bass: "post",
		pad: "bowed",
		mix: {
			lead: 0.51,
			drum: 0.6,
			bass: 0.36,
			pad: 0.11,
			air: 0.705,
			all: 1.12,
		},
		wet: 0.3,
		ring: 0.6,
	},
	/** D dorian, in slow parallel fourths. */
	library: {
		tonic: 62,
		chords: all(
			"3 7 10 2, 10 2 5 9, 7 10 2 5, 3 7 10 2, 5 9 3 7, 2 5 9 7, 10 2 5 9, 7 10 2 5",
		),
		tune: [
			[7, 15, 14, 10, 5, 7, 3, 2, 5, 9, 12 + 2, 10, 9, 5, 7, 2],
			[14, 10, 12 + 3, 14, 9, 10, 7, 5, 3, 5, 9, 7, 5, 3, 2, -2],
		],
		figures: FALL,
		lead: "pipe",
		bass: "pedal",
		pad: "organ",
		mix: { lead: 0.42, drum: 0.784, bass: 0.34, pad: 0.12, air: 0.9, all: 1.0 },
		wet: 0.42,
		ring: 0.5,
	},
	/** B flat, with the half step above it always there. */
	harbour: {
		tonic: 58,
		chords: all(
			"3 7 10 1, 10 1 5 7, 10 1 5 8, 8 1 3 7, 5 8 1 3, 3 7 10 1, 1 5 8 10, 10 1 5 7",
		),
		tune: [
			[7, 15, 13, 10, 3, 5, 10, 8, 5, 8, 13, 10, 8, 5, 3, 1],
			[13, 10, 8, 10, 5, 8, 3, 5, 1, 3, 8, 5, 3, 1, -2, 1],
		],
		figures: HOP,
		lead: "hull",
		bass: "fog",
		pad: "reeds",
		mix: {
			lead: 0.48,
			drum: 0.655,
			bass: 0.32,
			pad: 0.1,
			air: 0.825,
			all: 0.87,
		},
		wet: 0.36,
		ring: 0.45,
	},
	/** E, five notes, far apart. */
	valley: {
		tonic: 64,
		chords: all(
			"7 2 9 4, 7 2 9 4, 2 9 4 7, 9 4 7 2, 4 7 2 9, 4 7 2 9, 2 9 4 7, 7 2 9 4",
		),
		tune: [
			[7, 16, 14, 9, 2, 4, 7, 2, 9, 14, 9, 7, 4, 7, 2, 4],
			[14, 9, 16, 14, 7, 9, 4, 2, 4, 7, 9, 4, 2, 4, -3, 2],
		],
		figures: RISE,
		lead: "chime",
		bass: "gong",
		pad: "hum",
		mix: { lead: 0.39, drum: 0.825, bass: 0.34, pad: 0.12, air: 0.6, all: 1.0 },
		wet: 0.34,
		echo: 0.42,
		ring: 0.75,
	},
	/** Hardly a note at all. */
	nursery: {
		tonic: 57,
		chords: all(
			"3 7 10 2, 10 2 5 7, 5 10 2, 5 10 2, 3 7 10, 3 7 10, 2 5 10, 2 5 10",
		),
		tune: [[7, 15, 14, 10, 5, 5, 7, 5, 3, 3, 7, 3, 2, 5, 2, 2]],
		figures: STILL,
		lead: "thimble",
		bass: "under",
		pad: "glow",
		mix: { lead: 0.62, drum: 0.2, bass: 0, pad: 0, air: 0.2, all: 0.9 },
		wet: 0.42,
		ring: 0.3,
	},
	/** A, and the wrong seventh. */
	circus: {
		tonic: 57,
		chords: all(
			"8 3 7 11, 7 11 2 5, 8 11 2 5, 7 11 2 5, 5 8 11 2, 8 3 7 11, 7 11 2 5, 11 2 5 8",
		),
		tune: [
			[7, 15, 14, 11, 8, 7, 5, 2, 5, 8, 11, 14, 12 + 3, 14, 11, 8],
			[14, 11, 8, 11, 7, 8, 5, 7, 3, 7, 2, 5, 3, 2, -1, 2],
		],
		figures: HOP,
		lead: "cimbalom",
		bass: "tuba",
		pad: "reeds",
		mix: {
			lead: 0.45,
			drum: 0.66,
			bass: 0.36,
			pad: 0.09,
			air: 0.756,
			all: 0.99,
		},
		wet: 0.32,
		ring: 0.3,
	},
	/** F sharp: empty fifths that never fill. */
	winter: {
		tonic: 66,
		chords: all(
			"10 5 2 7, 7 2 9 5, 2 9 7, 10 5 2, 5 10 2, 5 10 7, 2 9 7, 7 2 5",
		),
		tune: [
			[7, 17, 14, 10, 2, 7, 9, 14, 17, 14, 10, 5, 10, 14, 7, 2],
			[19, 14, 17, 10, 14, 7, 9, 2, 7, 14, 10, 17, 14, 9, 7, 2],
		],
		figures: RISE,
		lead: "shard",
		bass: "under",
		pad: "ice",
		mix: { lead: 0.54, drum: 0.99, bass: 0.4, pad: 0.05, air: 0.7, all: 1.5 },
		wet: 0,
		cover: 2600,
		ring: 0.2,
	},
	/**
	 * C with a raised fourth. The second half of the tune is the first from its
	 * end to its beginning.
	 */
	mirror: {
		tonic: 60,
		chords: all(
			"4 7 11 2, 7 11 2 6, 4 7 11 2, 9 4 7 11, 9 4 7 11, 4 7 11 2, 7 11 2 6, 2 6 9 11",
		),
		tune: [
			[11, 14, 16, 7, 6, 9, 4, 7, 7, 4, 9, 6, 7, 16, 14, 11],
			[16, 14, 11, 9, 14, 7, 11, 4, 4, 11, 7, 14, 9, 11, 14, 16],
		],
		figures: FOLD,
		lead: "twice",
		bass: "post",
		pad: "glow",
		mix: {
			lead: 0.62,
			drum: 0.828,
			bass: 0.28,
			pad: 0.16,
			air: 0.51,
			all: 0.97,
		},
		wet: 0.42,
		ring: 0.72,
	},
	/** C sharp, all of it below the middle of the keyboard. */
	last: {
		tonic: 49,
		chords: all(
			"3 7 10 1, 10 1 5 7, 5 8 1 3, 1 5 8 3, 3 7 10 1, 10 1 5 8, 8 3 7 10, 7 10 1 5",
		),
		tune: [
			[7, 15, 13, 10, 5, 3, 1, 3, 8, 10, 8, 7, 10, 13, 10, 7],
			[15, 13, 10, 8, 13, 10, 7, 8, 5, 7, 3, 5, 1, 3, -2, 1],
		],
		figures: FALL,
		lead: "grand",
		bass: "under",
		pad: "hum",
		mix: {
			lead: 0.54,
			drum: 0.409,
			bass: 0.4,
			pad: 0.13,
			air: 0.62,
			all: 0.86,
		},
		wet: 0.42,
		ring: 0.9,
	},
};
export const placeOf = (id: string): Place =>
	PLACES[id] ??
	PLACES[
		["field", "library", "harbour", "valley", "winter"][
			[...id].reduce((a, x) => (a * 31 + x.charCodeAt(0)) >>> 0, 0) % 5
		]
	];
export const roomOf = (id: string): string =>
	PLACES[id]
		? id
		: (
				Object.entries(PLACES).find(([, p]) => p === placeOf(id)) as [
					string,
					Place,
				]
			)[0];
const mod = (a: number, n: number) => ((a % n) + n) % n;
/** The nearest note of a chord. */
export function near(ch: Chord, tonic: number, midi: number): number {
	for (let d = 0; d < 12; d++) {
		for (const s of [midi - d, midi + d]) {
			if (ch.pcs.includes(mod(s - tonic, 12))) {
				return s;
			}
		}
	}
	return midi;
}
/** `steps` chord notes along. */
export function along(
	ch: Chord,
	tonic: number,
	midi: number,
	steps: number,
): number {
	let m = midi;
	const way = Math.sign(steps);
	for (let n = Math.abs(steps); n > 0; ) {
		m += way;
		if (ch.pcs.includes(mod(m - tonic, 12))) {
			n--;
		}
	}
	return m;
}
/** A note of this name in the octave from `low`. */
export const above = (low: number, pitch: number) => low + mod(pitch - low, 12);
/** What a word does to the chord until its thing is met. */
export const BENT: Record<string, Chord> = {
	enormous: c("8 3 7 10"),
	tiny: c("2 7 11 6"),
	burning: c("1 5 8 11"),
	frozen: c("2 7 9"),
	loud: c("6 1 10 3"),
	asleep: c("5 8 1 3"),
	kind: c("5 9 4 7"),
	hungry: c("1 7 6 10"),
	iron: c("7 2 1 8"),
	paper: c("10 5 3 7"),
	wet: c("9 4 7 2"),
	dry: c("10 3 5 8"),
};
