import { type Chord, chordOn } from "./harmony";
import type { InstrumentName } from "./instruments";
import { playLick } from "./lick";
import { wrap } from "./maths";
import type { Mixer } from "./mixer";
import type { RideState } from "./ride-state";

const BEAT = 0.46;
const HOME_BEAT = 4.6;

/** The last line of the tune: steps of the major scale, and the beat each falls on. */
const LAST_LINE = [
	{ step: 4, beat: 0.3 },
	{ step: 5, beat: 0.8 },
	{ step: 7, beat: 1.3 },
	{ step: 8, beat: 2.3 },
	{ step: 6, beat: 2.8 },
	{ step: 4, beat: 3.3 },
	{ step: 8, beat: 3.8 },
	{ step: 7, beat: HOME_BEAT },
];
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const FIFTH_CHORD: Chord = { notes: [7, 11, 2, 5], bass: 7 };
const MAJOR_HOME: Chord = { notes: [0, 4, 7], bass: 0 };

/** Won: the last line of the tune, slowly, all the way home. A minor place turns major for it. */
export function playWin(ride: RideState, mixer: Mixer) {
	const { place, player } = ride;
	mixer.duck("music", 0, 0.1, 0.4);
	player.hush("end", 0.1);
	player.hush("music", 0.25);
	playCadenceChord(ride, chordOn(place, 3), 0.3, 4);
	playCadenceChord(ride, FIFTH_CHORD, 2.3, 4);
	const home = place.major ? chordOn(place, 0) : MAJOR_HOME;
	playCadenceChord(ride, home, HOME_BEAT, 7);

	const play = (
		name: InstrumentName,
		midi: number,
		delay: number,
		gain: number,
	) => player.note(name, midi, { fader: "words", delay, gain });
	const pitch = (step: number) =>
		place.tonic + 12 * Math.floor(step / 7) + MAJOR_SCALE[wrap(step, 7)];
	for (const { step, beat } of LAST_LINE) {
		play(place.lead, pitch(step), beat * BEAT, 0.42);
		play("horn", pitch(step) - 12, beat * BEAT, 0.17);
		if (beat > 2) {
			const octave = step > 7 ? 0 : 12;
			play("glass", pitch(step) + octave, beat * BEAT + 0.01, 0.08);
		}
	}
	const homeAt = HOME_BEAT * BEAT;
	player.texture("drum", { fader: "words", delay: homeAt, gain: 0.7 });
	player.texture("kind", { fader: "words", delay: homeAt, gain: 0.3 });
	// two small notes, like a door being pulled to
	play("box", pitch(11), homeAt + 1.5, 0.16);
	play("box", pitch(14), homeAt + 1.5 + 0.42, 0.16);
}

function playCadenceChord(
	ride: RideState,
	chord: Chord,
	beat: number,
	harpNotes: number,
) {
	const { place, player } = ride;
	ride.chord = chord;
	player.note(place.bass, 36 + ((place.tonic + chord.bass) % 12), {
		fader: "words",
		delay: beat * BEAT,
		gain: 0.42,
	});
	for (const steps of [-4, -3, -2, -1]) {
		playLick(ride, [place.pad, steps, beat * BEAT, 0.1]);
	}
	for (let i = 0; i < harpNotes; i++) {
		playLick(ride, ["harp", i - 3, beat * BEAT + i * 0.075, 0.13]);
	}
}

/**
 * Lost: the end eats the last of the tune backwards, faster and lower, and the
 * book shuts. Then one small question.
 */
export function playLoss(ride: RideState, mixer: Mixer) {
	const { place, player } = ride;
	mixer.duck("music", 0, 6, 0.5);
	player.hush("music", 0.5);
	const eaten = ride.melody.slice(-7).reverse();
	if (eaten.length === 0) {
		eaten.push(place.tonic + 7, place.tonic + 3, place.tonic);
	}
	let delay = 0.02;
	let gap = 0.2;
	eaten.forEach((note, i) => {
		player.note("maw", note - 12 - i, {
			fader: "words",
			delay,
			gain: 0.3,
			length: gap + 0.35,
		});
		player.note(place.lead, note - i, {
			fader: "words",
			delay,
			gain: 0.2 - i * 0.015,
			rate: 1 - i * 0.02,
		});
		delay += gap;
		gap *= 0.84;
	});
	player.texture("shut", { fader: "words", delay, gain: 1 });
	player.note("tuba", 36 + (place.tonic % 12), {
		fader: "words",
		delay: delay + 0.2,
		gain: 0.3,
	});
	player.note(place.lead, place.tonic + 7, {
		fader: "words",
		delay: delay + 1.75,
		gain: 0.26,
	});
	player.note(place.lead, place.tonic + 14, {
		fader: "words",
		delay: delay + 2.15,
		gain: 0.2,
	});
}
