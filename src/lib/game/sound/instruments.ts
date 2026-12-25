/**
 * The instruments. Each is drawn once for every few semitones and bent to the
 * notes between, which is far less to draw and cannot be heard.
 */
import { clamp } from "./maths";
import { SeededRandom } from "./seeded-random";
import {
	addNoise,
	addRing,
	evenOut,
	heldTone,
	noteHz,
	pluckedString,
	type Samples,
} from "./waveforms";

type Make = (sampleRate: number, hz: number, random: SeededRandom) => Samples;

interface Instrument {
	/** Semitones between the notes that are drawn. */
	step: number;
	/** Low instruments don't need every sample: 2 draws half of them. */
	slow?: number;
	make: Make;
}

/** Something struck: a few dying sines and the tick of the hammer. */
function struck(
	partials: [ratio: number, amp: number, decay: number][],
	seconds: number,
	tick: number,
	tickHz: number,
): Make {
	return (sampleRate, hz, random) => {
		const samples = new Float32Array(Math.floor(seconds * sampleRate));
		const clip = { samples, sampleRate };
		const longerWhenLow = clamp((400 / hz) ** 0.35, 0.6, 1.5);
		for (const [ratio, amp, decay] of partials) {
			addRing(clip, { hz: hz * ratio, amp, decay: decay * longerWhenLow });
		}
		addNoise(clip, random, {
			seconds: 0.014,
			hz: () => tickHz,
			q: 1,
			amp: (progress) => tick * (1 - progress),
		});
		return samples;
	};
}

/** Harmonics shaped like an open mouth: a hump at each of `humps`, in hertz. */
const mouth = (hz: number, humps: number[], count = 24) =>
	Array.from({ length: count }, (_, i) => {
		const harmonicHz = hz * (i + 1);
		return (
			(1 / (i + 1) ** 0.6) *
			(0.12 +
				humps.reduce(
					(sum, hump) =>
						sum + Math.exp(-(((harmonicHz - hump) / (hump * 0.22)) ** 2)),
					0,
				))
		);
	});

const sawtooth = (count: number, softness: number) =>
	Array.from({ length: count }, (_, i) => 1 / (i + 1) ** softness);

/** Full for the first `hold` seconds, then dying away. */
const holdThenFade = (hold: number, decay: number) => (time: number) =>
	Math.exp(-Math.max(0, time - hold) / decay);

const heldChord = holdThenFade(1.1, 1.1);

/** The length of an instrument's name seeds its noise: a rename can change how it sounds. */
const INSTRUMENTS = {
	// struck and plucked: these are the player's hands
	marimba: {
		step: 4,
		make: struck(
			[
				[1, 1, 0.3],
				[3.93, 0.2, 0.07],
				[9.3, 0.05, 0.025],
			],
			1.1,
			1.1,
			1300,
		),
	},
	felt: {
		step: 4,
		make: struck(
			[
				[1, 1, 0.42],
				[2.002, 0.36, 0.28],
				[3.006, 0.16, 0.18],
				[4.015, 0.08, 0.11],
				[5.03, 0.04, 0.08],
			],
			1.5,
			0.9,
			1000,
		),
	},
	kalimba: {
		step: 4,
		make: struck(
			[
				[1, 1, 0.42],
				[2, 0.1, 0.2],
				[5.42, 0.12, 0.05],
				[8.1, 0.04, 0.03],
			],
			1.4,
			0.8,
			1600,
		),
	},
	glass: {
		step: 4,
		make: struck(
			[
				[1, 1, 0.6],
				[2.01, 0.22, 0.4],
				[2.76, 0.16, 0.26],
				[4.07, 0.07, 0.12],
			],
			1.8,
			0.45,
			2300,
		),
	},
	box: {
		step: 4,
		make: struck(
			[
				[1, 1, 0.5],
				[3, 0.1, 0.16],
				[6.27, 0.09, 0.05],
			],
			1.5,
			0.6,
			2200,
		),
	},
	toy: {
		step: 4,
		make: struck(
			[
				[1, 1, 0.3],
				[2.71, 0.34, 0.16],
				[5.15, 0.12, 0.07],
			],
			1,
			0.8,
			1700,
		),
	},
	steel: {
		step: 4,
		make: struck(
			[
				[1, 1, 0.34],
				[2, 0.42, 0.26],
				[3.01, 0.16, 0.13],
				[4.1, 0.06, 0.08],
			],
			1.2,
			0.8,
			1500,
		),
	},
	anvil: {
		step: 4,
		make: struck(
			[
				[1, 0.8, 0.34],
				[1.51, 0.5, 0.4],
				[2.13, 0.45, 0.28],
				[2.97, 0.28, 0.2],
				[4.1, 0.14, 0.12],
			],
			1.3,
			0.8,
			1900,
		),
	},
	pizz: {
		step: 4,
		make: (sampleRate, hz, random) =>
			pluckedString(sampleRate, random, {
				hz,
				seconds: 0.7,
				pluck: 0.35,
				sustain: 0.55,
			}),
	},
	harp: {
		step: 4,
		make: (sampleRate, hz, random) =>
			pluckedString(sampleRate, random, {
				hz,
				seconds: 1.8,
				pluck: 0.28,
				sustain: 2,
			}),
	},

	// low
	upright: {
		step: 5,
		slow: 2,
		make: (sampleRate, hz, random) => {
			const samples = pluckedString(sampleRate, random, {
				hz,
				seconds: 1.1,
				pluck: 0.5,
				sustain: 1.3,
			});
			const clip = { samples, sampleRate };
			addRing(clip, { hz, amp: 0.35, decay: 0.3 });
			addRing(clip, { hz: hz * 2, amp: 0.2, decay: 0.2 });
			return samples;
		},
	},
	tuba: {
		step: 5,
		slow: 2,
		make: (sampleRate, hz) =>
			heldTone(sampleRate, {
				hz,
				seconds: 0.6,
				harmonics: [1, 0.8, 0.55, 0.3, 0.16, 0.08],
				attack: 0.025,
				envelope: (time) => Math.exp(-time / 0.28),
			}),
	},
	round: {
		step: 5,
		slow: 2,
		make: (sampleRate, hz) =>
			heldTone(sampleRate, {
				hz,
				seconds: 1.2,
				harmonics: [1, 0.45, 0.2, 0.1, 0.05],
				attack: 0.012,
				envelope: (time) => Math.exp(-time / 0.42),
			}),
	},

	// blown
	ocarina: {
		step: 4,
		make: (sampleRate, hz, random) => {
			const samples = heldTone(sampleRate, {
				hz,
				seconds: 0.95,
				harmonics: [1, 0.12, 0.09, 0.03],
				attack: 0.045,
				vibrato: 0.006,
				envelope: holdThenFade(0.25, 0.3),
			});
			addNoise({ samples, sampleRate }, random, {
				seconds: 0.5,
				hz: () => hz * 2,
				q: 3,
				amp: (progress) => 0.1 * (1 - progress),
			});
			return samples;
		},
	},
	horn: {
		step: 4,
		make: (sampleRate, hz) =>
			heldTone(sampleRate, {
				hz,
				seconds: 1.5,
				harmonics: [1, 0.62, 0.42, 0.24, 0.14, 0.07, 0.04],
				attack: 0.07,
				vibrato: 0.003,
				envelope: holdThenFade(0.45, 0.4),
			}),
	},
	brass: {
		step: 4,
		make: (sampleRate, hz) =>
			heldTone(sampleRate, {
				hz,
				seconds: 0.7,
				harmonics: [0.8, 1, 0.9, 0.75, 0.6, 0.42, 0.3, 0.2, 0.13, 0.08],
				attack: 0.018,
				vibrato: 0.004,
				brightest: 4200,
				envelope: (time) =>
					(time < 0.06 ? 1.25 : 1) * Math.exp(-Math.max(0, time - 0.22) / 0.16),
			}),
	},
	/** The end's voice. It swells and then shuts, like a note played backwards. */
	maw: {
		step: 4,
		slow: 2,
		make: (sampleRate, hz) =>
			heldTone(sampleRate, {
				hz,
				seconds: 0.85,
				harmonics: mouth(hz, [330, 640]),
				attack: 0.01,
				detune: 0.009,
				brightest: 2600,
				envelope: (time) =>
					time < 0.72
						? 0.12 + 0.88 * (time / 0.72) ** 1.7
						: Math.exp(-(time - 0.72) / 0.03),
			}),
	},

	// held chords
	reeds: {
		step: 5,
		slow: 2,
		make: (sampleRate, hz) =>
			heldTone(sampleRate, {
				hz,
				seconds: 4,
				harmonics: [1, 0.3, 0.42, 0.1, 0.2, 0.05, 0.08],
				attack: 0.22,
				detune: 0.003,
				brightest: 3500,
				envelope: heldChord,
			}),
	},
	hum: {
		step: 5,
		slow: 2,
		make: (sampleRate, hz) =>
			heldTone(sampleRate, {
				hz,
				seconds: 4,
				harmonics: mouth(hz, [380, 820], 10),
				attack: 0.35,
				vibrato: 0.004,
				detune: 0.004,
				brightest: 2400,
				envelope: heldChord,
			}),
	},
	bowed: {
		step: 5,
		slow: 2,
		make: (sampleRate, hz) =>
			heldTone(sampleRate, {
				hz,
				seconds: 4,
				harmonics: sawtooth(9, 1.5),
				attack: 0.3,
				vibrato: 0.003,
				detune: 0.004,
				brightest: 3000,
				envelope: heldChord,
			}),
	},
	ice: {
		step: 5,
		slow: 2,
		make: (sampleRate, hz) =>
			heldTone(sampleRate, {
				hz,
				seconds: 4,
				harmonics: [1, 0.05, 0.28, 0, 0.09],
				attack: 0.5,
				detune: 0.005,
				brightest: 3000,
				envelope: heldChord,
			}),
	},
	organ: {
		step: 5,
		slow: 2,
		make: (sampleRate, hz) =>
			heldTone(sampleRate, {
				hz,
				seconds: 4,
				harmonics: [1, 0.7, 0.3, 0.42, 0.05, 0.12],
				attack: 0.08,
				vibrato: 0.006,
				detune: 0.007,
				brightest: 3200,
				envelope: heldChord,
			}),
	},
} satisfies Record<string, Instrument>;

export type InstrumentName = keyof typeof INSTRUMENTS;

export const INSTRUMENT_NAMES = Object.keys(INSTRUMENTS) as InstrumentName[];

/** Semitones between the drawn notes of an instrument. */
export const noteStep = (name: InstrumentName) => INSTRUMENTS[name].step;

export function makeNote(
	name: InstrumentName,
	midi: number,
	sampleRate: number,
): { samples: Samples; sampleRate: number } {
	const instrument: Instrument = INSTRUMENTS[name];
	const ownRate = sampleRate / (instrument.slow ?? 1);
	const random = new SeededRandom(midi * 31 + name.length);
	const samples = instrument.make(ownRate, noteHz(midi), random);
	return { samples: evenOut(samples, ownRate), sampleRate: ownRate };
}
