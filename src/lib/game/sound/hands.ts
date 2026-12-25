import type { Axis } from "../contract";
import type { Chaser } from "./chaser";
import {
	bassNote,
	chordOn,
	type Direction,
	darken,
	heldNotes,
	nearestNote,
	scaleNote,
	walkChord,
	wordChord,
} from "./harmony";
import { HIGHEST_NOTE, middleNote } from "./lick";
import { clamp } from "./maths";
import type { Voice } from "./player";
import type { RideState } from "./ride-state";
import { SeededRandom } from "./seeded-random";
import { TOUCHES, type Touch } from "./touches";

const LEFT_HAND_LETTERS = "qwertasdfgzxcvb";

/** Words that a true word's chord stays for. */
const WORDS_BENT = 3;
/** The accompaniment comes in one by one, this many words into the ride. */
const BASS_FROM_WORD = 3;
const PAD_FROM_WORD = 7;
const TWIN_FROM_WORD = 14;
/** Good keys in a row before the player is flying, and before the harp joins too. */
const FLYING = 24;
const SOARING = 80;

/**
 * The player's hands. Every word plays the next note of the place's tune, and
 * the letters inside it run around that note. The space bar is the left hand:
 * it plays the bass and turns the chord. So there is no beat to be late for.
 */
export class Hands {
	private readonly random = new SeededRandom(11);
	/** Words typed in this place, and in the whole ride. */
	private wordInPlace = 0;
	private wordInRide = 0;
	/** Letters of this word that came after its first. */
	private letter = 0;
	private atWordStart = true;
	/** Times round the tune. */
	private round = 0;
	/** Words for which a true word's chord still stays. */
	private bentFor = 0;
	private melodyNote: number;
	private lastNote: number;
	private lastLetter = "";
	private figure: number[] = [];
	private keysSinceWord = 0;
	private streak = 0;
	private dark = false;
	private resting = false;
	private ringing: (Voice | null)[] = [];
	private pads = new Map<number, { voice: Voice | null; startedAt: number }>();

	constructor(
		private readonly ride: RideState,
		private readonly chaser: Chaser,
	) {
		this.melodyNote = this.lastNote = ride.place.tonic + 7;
	}

	/** The tune starts again in a new place. */
	enterPlace() {
		this.wordInPlace = 0;
		this.round = 0;
		this.bentFor = 0;
		this.atWordStart = true;
		this.pads.clear();
		this.melodyNote = this.lastNote = middleNote(this.ride);
	}

	slip() {
		this.streak = 0;
	}

	/** A true word bends the harmony. */
	bend(axis: Axis, direction: Direction) {
		this.ride.chord = wordChord(this.ride.place, axis, direction);
		this.bentFor = WORDS_BENT;
		this.playBass(0.42);
		this.playPad(true);
	}

	/** `gap` is the seconds since the key before. */
	key(streak: number, letter: string | undefined, gap: number) {
		this.streak = streak;
		this.keysSinceWord++;
		if (letter === " ") {
			this.ride.player.texture("step", {
				fader: "keys",
				gain: 0.17,
				rate: this.random.range(0.78, 0.86),
			});
			this.nextWord();
			this.lastLetter = letter;
			return;
		}
		if (
			letter === undefined &&
			!this.atWordStart &&
			this.soundsLikeAWord(gap)
		) {
			this.nextWord();
		}
		if (this.atWordStart) {
			this.firstLetter(letter);
		} else {
			this.innerLetter(letter);
		}
		this.lastLetter = letter ?? "";
	}

	/**
	 * After a long rest the chord is opened once more, so that silence sounds
	 * like waiting and not like a fault.
	 */
	advance() {
		const { ride } = this;
		if (ride.idle <= 2.6) {
			this.resting = false;
			return;
		}
		if (this.resting) {
			return;
		}
		this.resting = true;
		if (this.wordInRide > PAD_FROM_WORD && ride.fear < 0.5) {
			const { tonic, twin } = ride.place;
			this.pads.clear();
			this.playPad(true);
			ride.player.note(twin, nearestNote(ride.chord, tonic, tonic + 14), {
				gain: 0.08,
				pan: 0.3,
			});
		}
	}

	/** Without letters to go by, words are guessed from the hands' own pauses. */
	private soundsLikeAWord(gap: number) {
		const paused = gap > this.ride.keyGap * 1.4 && this.keysSinceWord >= 3;
		return paused || this.keysSinceWord >= 8;
	}

	private nextWord() {
		this.atWordStart = true;
		this.wordInPlace++;
		this.wordInRide++;
		this.keysSinceWord = 0;
		if (this.bentFor > 0) {
			this.bentFor--;
			if (this.wordInRide % 2 === 0) {
				this.playBass(0.3, true);
			}
			return;
		}
		if (this.wordInPlace % 2 === 0) {
			this.turnChord();
			this.playBass(0.4);
			this.playPad(false);
		} else {
			this.playBass(0.26, true);
		}
	}

	private get verse() {
		const { place } = this.ride;
		return this.round % 4 === 2 ? place.bridge : place.verse;
	}

	private turnChord() {
		const { ride } = this;
		const index = (this.wordInPlace >> 1) % 8;
		if (this.wordInPlace > 0 && this.wordInPlace % 16 === 0) {
			this.round++;
		}
		// two thresholds, so that fear near one of them doesn't flicker
		this.dark = this.dark ? ride.fear > 0.35 : ride.fear > 0.6;
		const chord = chordOn(ride.place, this.verse.chords[index]);
		ride.chord = this.dark
			? { notes: chord.notes.map(darken), bass: chord.bass }
			: chord;
	}

	/** The next note of the tune, as the harmony has it now. */
	private nextTuneNote(): number {
		const { chord, place } = this.ride;
		const { tune } = this.verse;
		const index = this.wordInPlace % 16;
		let step = tune[index];
		// second time round, the tune leans a little
		if (this.round % 4 === 1 && index >= 4 && index < 12 && index % 2 === 1) {
			step += tune[index] > tune[index - 1] ? 1 : -1;
		}
		let note = place.tonic + scaleNote(place, step);
		if (this.dark) {
			note = place.tonic + darken(note - place.tonic);
		}
		if (this.bentFor > 0) {
			note = nearestNote(chord, place.tonic, note);
		}
		return note;
	}

	/** The first letter of a word plays the tune. */
	private firstLetter(letter?: string) {
		const { ride } = this;
		const { player } = ride;
		const { figures, twin } = ride.place;
		this.atWordStart = false;
		this.letter = 0;
		const note = this.nextTuneNote();
		this.melodyNote = note;
		this.figure = figures[(this.round * 5 + this.wordInPlace) % figures.length];
		ride.melody.push(note);
		this.strike(note, 1, letter);
		this.chaser.follow();
		if (this.wordInRide >= TWIN_FROM_WORD && this.streak >= FLYING) {
			player.note(twin, note + 12 > 86 ? note : note + 12, {
				gain: 0.12 * clamp((this.streak - 16) / 40, 0.4, 1),
				pan: 0.3,
			});
		}
		if (ride.fear > 0.35 && ride.heldFor <= 0) {
			player.texture("drum", {
				gain: 0.34 * clamp((ride.fear - 0.3) / 0.6, 0, 1),
				rate: 0.95 + 0.1 * (this.wordInPlace % 2),
			});
		}
	}

	/** The rest of the word runs around the tune in chord notes. */
	private innerLetter(letter?: string) {
		const { ride } = this;
		const { player } = ride;
		const { tonic } = ride.place;
		const steps = this.figure[this.letter % 7];
		this.letter++;
		// a double letter is a double note
		const repeated = !!letter && letter === this.lastLetter;
		const note = repeated ? this.lastNote : this.figureNote(steps);
		this.strike(note, 0.6 + 0.1 * Math.min(1, this.letter / 6), letter);
		if (this.streak >= SOARING && this.letter === 2) {
			player.note(
				"harp",
				nearestNote(ride.chord, tonic, this.melodyNote - 12),
				{
					gain: 0.13,
					pan: -0.3,
				},
			);
		}
		if (ride.fear > 0.62 && this.letter === 2 && ride.heldFor <= 0) {
			player.texture("brush", { gain: 0.09 * ride.fear });
		}
	}

	/** A note of the figure: not too low, and never the one just played. */
	private figureNote(steps: number): number {
		const { chord, place } = this.ride;
		const { tonic } = place;
		const centre = nearestNote(chord, tonic, this.melodyNote);
		let note = walkChord(chord, tonic, centre, steps);
		if (note < tonic - 8) {
			note = walkChord(chord, tonic, note + 12, -1);
		}
		if (note === this.lastNote) {
			note = walkChord(chord, tonic, note, steps > 0 ? -1 : 1);
		}
		return note;
	}

	/** One key: a note, with whatever a true word has put on it. */
	private strike(note: number, force: number, letter?: string) {
		const { chord, coat, keyGap, place, player } = this.ride;
		const { random } = this;
		const touch: Touch = coat ? TOUCHES[coat.axis][coat.direction] : {};
		// fast typing is played softer, so that it stays light
		const forSpeed = clamp((keyGap / 0.16) ** 0.4, 0.72, 1.12);
		// each time round, the tune swells and falls
		const arch = 0.9 + 0.2 * Math.sin((Math.PI * (this.wordInPlace % 16)) / 15);
		const gain =
			0.5 *
			place.leadGain *
			force *
			forSpeed *
			arch *
			(touch.loudness ?? 1) *
			random.range(0.93, 1.07);
		const pan = letter
			? LEFT_HAND_LETTERS.includes(letter)
				? -0.16
				: 0.16
			: 0;
		let played = note + (touch.up ?? 0);
		while (played > HIGHEST_NOTE) {
			played -= 12;
		}
		this.ringing.push(
			player.note(touch.lead ?? place.lead, played, {
				fader: "keys",
				gain,
				pan,
			}),
		);
		this.lastNote = note;
		this.dampOldNotes();
		if (coat && touch.grain) {
			const { texture, gain: grainGain, takes } = touch.grain;
			// the coat wears off with its last eight keys
			const worn = clamp(coat.keysLeft / 8, 0.3, 1);
			player.texture(texture, {
				fader: "keys",
				gain: grainGain * worn * (0.7 + 0.3 * force),
				take: random.int(takes),
				rate: random.range(0.92, 1.1),
				pan: pan * 1.6,
			});
		}
		if (touch.second && (force === 1 || this.letter % 3 === 0)) {
			const { instrument, up, gain: share } = touch.second;
			player.note(
				instrument,
				up === undefined ? walkChord(chord, place.tonic, note, 1) : note + up,
				{ fader: "keys", gain: gain * share, length: 0.4 },
			);
		}
	}

	/** Only the last few notes ring, fewer when typing fast, so that chords don't smear. */
	private dampOldNotes() {
		const most = this.ride.keyGap < 0.13 ? 4 : 6;
		while (this.ringing.length > most) {
			this.ride.player.fade(this.ringing.shift() ?? null, 0.16);
		}
	}

	private playBass(gain: number, fifth = false) {
		if (this.wordInRide < BASS_FROM_WORD) {
			return;
		}
		const { chord, keyGap, place, player } = this.ride;
		player.note(
			place.bass,
			bassNote(chord, place.tonic, fifth && chord.notes.length > 1),
			{ gain, length: Math.max(0.5, keyGap * 9) },
		);
	}

	/** Held notes stay where they can: only the ones that change are played again. */
	private playPad(strong: boolean) {
		if (this.wordInRide < PAD_FROM_WORD && !strong) {
			return;
		}
		const { chord, fear, place, player } = this.ride;
		const { now } = player;
		const wanted = heldNotes(chord, place.tonic);
		for (const [note, { voice, startedAt }] of this.pads) {
			if (!wanted.includes(note) || now - startedAt > 2.2) {
				player.fade(voice, 0.5);
				this.pads.delete(note);
			}
		}
		wanted.forEach((note, i) => {
			if (this.pads.has(note)) {
				return;
			}
			const voice = player.note(place.pad, note, {
				gain: (strong ? 0.13 : 0.105) * (1 - 0.6 * fear),
				pan: (i - 1) * 0.25,
			});
			this.pads.set(note, { voice, startedAt: now });
		});
	}
}
