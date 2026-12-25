/** The places of the ride: each has its key, its tune and its band. Data only. */
import { hashOf } from "./hash";
import type { InstrumentName } from "./instruments";

/** Two words to a chord, one melody note to a word. Numbers are steps of the place's scale, 0 is home. */
export interface Verse {
	chords: number[];
	tune: number[];
}

export interface Place {
	/** Key note of the melody, as MIDI. */
	tonic: number;
	/** Semitones above the key note. */
	scale: number[];
	major: boolean;
	/** The tune, and the other verse, heard third in every four. */
	verse: Verse;
	bridge: Verse;
	/** Under the player's hands. */
	lead: InstrumentName;
	leadGain: number;
	/** Joins in when the player is flying. */
	twin: InstrumentName;
	bass: InstrumentName;
	pad: InstrumentName;
	/** How the letters inside a word move around its melody note, in chord notes. */
	figures: number[][];
	wind: Wind;
	/** How much of the room is heard. */
	reverb: number;
}

/** The air of a place: filtered noise that breathes slowly. */
export interface Wind {
	hz: number;
	/** How narrow the noise is. */
	q: number;
	gain: number;
	/** Seconds to a breath. */
	breath: number;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];

// how a word runs around its note
const ROLL = [
	[-1, -2, -1, -3, -2, -1, 0],
	[-2, -1, -3, -1, -2, 0, 1],
	[-1, -3, -2, -1, 0, -1, 1],
];
const FALL = [
	[-1, -2, -3, -2, -1, -2, 0],
	[1, -1, -2, -3, -1, 0, 1],
];
const RISE = [
	[-3, -2, -1, 1, 2, 1, -1],
	[-2, -1, 1, -1, 1, 2, 1],
	[-3, -1, -2, 1, -1, 1, 2],
];
const HOP = [
	[-2, -1, -2, 0, -2, -1, -2],
	[-1, -3, -1, -2, 1, -1, -2],
];

const PLACES: Record<string, Place> = {
	field: {
		tonic: 67,
		scale: MAJOR,
		major: true,
		lead: "marimba",
		leadGain: 1,
		twin: "ocarina",
		bass: "upright",
		pad: "reeds",
		figures: ROLL,
		wind: { hz: 620, q: 0.6, gain: 0.02, breath: 7 },
		reverb: 0.16,
		verse: {
			chords: [0, 5, 3, 4, 0, 2, 3, 0],
			tune: [4, 2, 5, 4, 3, 5, 4, 1, 2, 4, 6, 4, 5, 3, 2, 0],
		},
		bridge: {
			chords: [3, 0, 1, 4, 3, 0, 1, 4],
			tune: [5, 7, 7, 4, 5, 3, 4, 6, 7, 5, 4, 2, 3, 1, 1, 4],
		},
	},
	library: {
		tonic: 65,
		scale: DORIAN,
		major: false,
		lead: "felt",
		leadGain: 0.84,
		twin: "box",
		bass: "round",
		pad: "bowed",
		figures: FALL,
		wind: { hz: 300, q: 0.8, gain: 0.012, breath: 11 },
		reverb: 0.3,
		verse: {
			chords: [0, 3, 0, 6, 2, 3, 4, 0],
			tune: [4, 7, 7, 5, 4, 2, 3, 1, 2, 4, 5, 3, 4, 1, 2, 0],
		},
		bridge: {
			chords: [5, 2, 3, 0, 5, 6, 4, 4],
			tune: [7, 5, 6, 4, 5, 3, 4, 2, 7, 9, 8, 6, 6, 4, 3, 1],
		},
	},
	harbour: {
		tonic: 70,
		scale: MIXOLYDIAN,
		major: true,
		lead: "steel",
		leadGain: 0.92,
		twin: "harp",
		bass: "round",
		pad: "organ",
		figures: HOP,
		wind: { hz: 430, q: 0.7, gain: 0.045, breath: 4.6 },
		reverb: 0.2,
		verse: {
			chords: [0, 6, 3, 0, 0, 6, 3, 4],
			tune: [0, 2, 3, 1, 0, 2, 4, 2, 0, 2, 3, 1, 5, 3, 1, -1],
		},
		bridge: {
			chords: [3, 0, 6, 3, 5, 3, 4, 0],
			tune: [3, 5, 4, 2, 3, 1, 2, 0, 2, 4, 5, 3, 1, 3, 2, 0],
		},
	},
	winter: {
		tonic: 66,
		scale: MINOR,
		major: false,
		lead: "glass",
		leadGain: 0.74,
		twin: "harp",
		bass: "round",
		pad: "ice",
		figures: RISE,
		wind: { hz: 980, q: 1.6, gain: 0.02, breath: 9 },
		reverb: 0.4,
		verse: {
			chords: [0, 5, 2, 6, 0, 5, 3, 4],
			tune: [2, 4, 5, 2, 4, 2, 1, 3, 4, 7, 5, 7, 3, 5, 4, 1],
		},
		bridge: {
			chords: [5, 6, 0, 2, 5, 6, 4, 0],
			tune: [5, 7, 6, 8, 7, 4, 6, 4, 5, 4, 3, 1, 1, 3, 2, 0],
		},
	},
	nursery: {
		tonic: 72,
		scale: MAJOR,
		major: true,
		lead: "box",
		leadGain: 0.76,
		twin: "ocarina",
		bass: "round",
		pad: "hum",
		figures: FALL,
		wind: { hz: 240, q: 0.7, gain: 0.014, breath: 6 },
		reverb: 0.3,
		verse: {
			chords: [0, 0, 4, 4, 1, 4, 0, 0],
			tune: [2, 4, 4, 2, 1, 4, 3, 1, 1, 3, 4, 1, 2, 1, 0, -1],
		},
		bridge: {
			chords: [3, 0, 4, 0, 3, 0, 4, 0],
			tune: [5, 3, 4, 2, 3, 1, 2, 4, 5, 7, 4, 2, 3, 1, 0, 0],
		},
	},
	circus: {
		tonic: 69,
		scale: HARMONIC_MINOR,
		major: false,
		lead: "toy",
		leadGain: 1.04,
		twin: "ocarina",
		bass: "tuba",
		pad: "organ",
		figures: HOP,
		wind: { hz: 520, q: 0.6, gain: 0.012, breath: 5 },
		reverb: 0.18,
		verse: {
			chords: [0, 0, 4, 4, 4, 4, 0, 0],
			tune: [0, 2, 4, 2, 3, 1, 4, 1, 1, 3, 6, 4, 4, 2, 0, 0],
		},
		bridge: {
			chords: [3, 0, 4, 0, 5, 3, 4, 4],
			tune: [3, 5, 4, 2, 3, 1, 2, 4, 5, 7, 5, 3, 4, 3, 1, -1],
		},
	},
	last: {
		tonic: 62,
		scale: MINOR,
		major: false,
		lead: "felt",
		leadGain: 0.86,
		twin: "horn",
		bass: "upright",
		pad: "hum",
		figures: RISE,
		wind: { hz: 200, q: 0.7, gain: 0.03, breath: 8 },
		reverb: 0.36,
		verse: {
			chords: [0, 0, 5, 5, 3, 3, 4, 4],
			tune: [7, 4, 6, 4, 5, 4, 7, 5, 5, 3, 7, 5, 6, 4, 8, 6],
		},
		bridge: {
			chords: [5, 6, 0, 0, 5, 6, 4, 4],
			tune: [7, 9, 8, 6, 7, 9, 4, 7, 5, 7, 8, 6, 8, 6, 4, 6],
		},
	},
	// moods to borrow, for places that have no tune of their own yet
	kitchen: {
		tonic: 69,
		scale: LYDIAN,
		major: true,
		lead: "kalimba",
		leadGain: 0.95,
		twin: "ocarina",
		bass: "upright",
		pad: "reeds",
		figures: ROLL,
		wind: { hz: 350, q: 0.7, gain: 0.016, breath: 5 },
		reverb: 0.16,
		verse: {
			chords: [0, 1, 0, 1, 5, 1, 4, 0],
			tune: [0, 2, 3, 1, 2, 4, 3, 1, 0, 2, 1, 3, 1, -1, 0, 0],
		},
		bridge: {
			chords: [4, 1, 0, 5, 4, 1, 4, 0],
			tune: [1, 4, 3, 1, 2, 0, 0, 2, 4, 1, 3, 1, 1, -1, 0, 0],
		},
	},
	hotel: {
		tonic: 68,
		scale: DORIAN,
		major: false,
		lead: "kalimba",
		leadGain: 0.84,
		twin: "glass",
		bass: "round",
		pad: "bowed",
		figures: HOP,
		wind: { hz: 270, q: 0.8, gain: 0.014, breath: 10 },
		reverb: 0.34,
		verse: {
			chords: [0, 3, 0, 3, 5, 6, 0, 0],
			tune: [4, 2, 3, 5, 4, 2, 3, 0, 5, 4, 3, 1, 2, 1, 0, 0],
		},
		bridge: {
			chords: [2, 3, 2, 3, 5, 6, 4, 4],
			tune: [4, 6, 5, 3, 4, 2, 3, 5, 5, 7, 6, 3, 4, 3, 1, 1],
		},
	},
};

const MOODS_TO_BORROW = ["kitchen", "hotel", "harbour", "library"];

/** The music of a place. One without its own borrows a mood in another key, always the same for the same name. */
export function placeOf(id: string): Place {
	const known = PLACES[id];
	if (known) {
		return known;
	}
	const hash = hashOf(id);
	const mood = PLACES[MOODS_TO_BORROW[hash % MOODS_TO_BORROW.length]];
	return { ...mood, tonic: 64 + ((hash >> 3) % 7) };
}
