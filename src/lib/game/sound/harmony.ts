/** How the music moves: chords, the notes around them, and what a true word does to them. Pure functions. */
import type { Axis } from "../contract";
import { wrap } from "./maths";
import type { Place } from "./places";

/** Semitones above the place's key note, 0 to 11. */
export interface Chord {
	notes: number[];
	bass: number;
}

/** Which way a word pushed its axis. */
export type Direction = 1 | -1;

/** Something for each end of each axis. */
export type ByPole<T> = Record<Axis, Record<Direction, T>>;

/** A step of the place's scale, as semitones above its key note. */
export const scaleNote = (place: Place, step: number) =>
	12 * Math.floor(step / 7) + place.scale[wrap(step, 7)];

export function chordOn(place: Place, step: number): Chord {
	return {
		notes: [0, 2, 4].map((third) => wrap(scaleNote(place, step + third), 12)),
		bass: wrap(scaleNote(place, step), 12),
	};
}

/** The chord a true word lands on, in a major place and in a minor one. */
const WORD_CHORDS: ByPole<{ major: number[]; minor: number[] }> = {
	size: {
		1: { major: [8, 0, 3], minor: [10, 2, 5] },
		[-1]: { major: [4, 7, 11], minor: [3, 7, 0] },
	},
	heat: {
		1: { major: [2, 6, 9], minor: [5, 9, 0] },
		[-1]: { major: [0, 3, 7, 2], minor: [0, 2, 7] },
	},
	noise: {
		1: { major: [7, 11, 2, 5], minor: [7, 11, 2, 5] },
		[-1]: { major: [5, 9, 0, 4], minor: [8, 0, 3, 7] },
	},
	heart: {
		1: { major: [5, 9, 0, 7], minor: [3, 7, 10] },
		[-1]: { major: [1, 5, 8], minor: [1, 5, 8] },
	},
	body: {
		1: { major: [10, 2, 5], minor: [0, 7] },
		[-1]: { major: [0, 2, 7], minor: [5, 7, 0] },
	},
	water: {
		1: { major: [9, 0, 4, 11], minor: [5, 8, 0, 7] },
		[-1]: { major: [7, 10, 2], minor: [7, 10, 2] },
	},
};

export function wordChord(
	place: Place,
	axis: Axis,
	direction: Direction,
): Chord {
	const chords = WORD_CHORDS[axis][direction];
	const notes = place.major ? chords.major : chords.minor;
	return { notes, bass: notes[0] };
}

/** The same music under threat: the third, sixth and seventh sink from major to minor. */
export function darken(semitones: number): number {
	const note = wrap(semitones, 12);
	return note === 4 || note === 9 || note === 11 ? semitones - 1 : semitones;
}

const isIn = (chord: Chord, tonic: number, midi: number) =>
	chord.notes.includes(wrap(midi - tonic, 12));

/** The note of a chord nearest to `midi`, the lower of two that are as near. */
export function nearestNote(chord: Chord, tonic: number, midi: number): number {
	for (let away = 0; away < 12; away++) {
		for (const candidate of [midi - away, midi + away]) {
			if (isIn(chord, tonic, candidate)) {
				return candidate;
			}
		}
	}
	return midi;
}

/** Walk `steps` chord notes up or down from `midi`, which need not be one itself. */
export function walkChord(
	chord: Chord,
	tonic: number,
	midi: number,
	steps: number,
): number {
	const direction = Math.sign(steps);
	let note = midi;
	let left = Math.abs(steps);
	while (left > 0) {
		note += direction;
		if (isIn(chord, tonic, note)) {
			left--;
		}
	}
	return note;
}

/** Lowest pitch at or above `lowest` for a note of the key. */
const raiseFrom = (lowest: number, tonic: number, note: number) =>
	lowest + wrap(tonic + note - lowest, 12);

const LOWEST_BASS = 34;
const LOWEST_PAD = 50;

/** The bass note of a chord, or its fifth, on a low string. */
export const bassNote = (chord: Chord, tonic: number, fifth: boolean) =>
	raiseFrom(
		LOWEST_BASS,
		tonic,
		fifth ? (chord.notes[2] ?? chord.notes[1]) : chord.bass,
	);

/** The chord as held notes, between about C3 and C4, lowest first. */
export const heldNotes = (chord: Chord, tonic: number): number[] =>
	chord.notes
		.map((note) => raiseFrom(LOWEST_PAD, tonic, note))
		.sort((a, b) => a - b);
