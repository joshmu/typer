import { nearestNote, walkChord } from "./harmony";
import type { InstrumentName } from "./instruments";
import { clamp } from "./maths";
import type { RideState } from "./ride-state";

/** One note of a small phrase, counted in notes of whatever chord is playing. */
export type Lick = [
	instrument: InstrumentName,
	steps: number,
	delay: number,
	gain: number,
];

/** Above this the struck instruments are only a click. */
export const HIGHEST_NOTE = 88;

/** The chord note in the middle of the melody's range. */
export const middleNote = ({ chord, place }: RideState) =>
	nearestNote(chord, place.tonic, place.tonic + 7);

/** Play a lick on the words fader, counted from `from`, or from the middle note. */
export function playLick(
	ride: RideState,
	[instrument, steps, delay, gain]: Lick,
	{ pan = 0, from = middleNote(ride) }: { pan?: number; from?: number } = {},
) {
	let note = walkChord(ride.chord, ride.place.tonic, from, steps);
	while (note > HIGHEST_NOTE) {
		note -= 12;
	}
	// neighbours sit on different sides, so that a run opens out
	const side = steps % 2 ? 0.18 : -0.12;
	ride.player.note(instrument, note, {
		fader: "words",
		delay,
		gain,
		pan: clamp(pan + side, -1, 1),
	});
}
