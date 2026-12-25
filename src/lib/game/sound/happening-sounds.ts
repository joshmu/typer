/** What is heard when something happens, in key with whatever is playing. */
import type { Axis } from "../contract";
import { chainSound, meetingSound, WORD_SOUNDS } from "./happening-tables";
import { type Direction, darken, nearestNote } from "./harmony";
import { type Lick, middleNote, playLick } from "./lick";
import { clamp } from "./maths";
import type { Mixer } from "./mixer";
import type { RideState } from "./ride-state";

/** Keys for which a true word goes on colouring the player's hands, and the end's voice. */
const COAT_KEYS = 26;
const END_COAT_KEYS = 60;

/** Links of a chain are heard one by one, however fast they come. */
const SECONDS_BETWEEN_LINKS = 0.17;
/** Links that would come later than this are left out. */
const LONGEST_CHAIN_WAIT = 2.5;

export class HappeningSounds {
	private lastLinkAt = -9;

	constructor(
		private readonly ride: RideState,
		private readonly mixer: Mixer,
	) {}

	/** A word that moves nothing. */
	plainWord() {
		const { ride } = this;
		ride.player.texture("swish", { fader: "words", gain: 0.25 });
		playLick(ride, ["harp", 0, 0, 0.14]);
		playLick(ride, ["harp", 2, 0.08, 0.12]);
	}

	/** A word comes true. What is said of the end comes from behind, lower and further off. */
	trueWord(axis: Axis, direction: Direction, of: string) {
		const { ride } = this;
		const sound = WORD_SOUNDS[axis][direction];
		const ofTheEnd = /\bend\b/.test(of);
		const ofThePlayer = of === "me" || of === "i";
		if (ofTheEnd) {
			ride.endCoat = { axis, direction, keysLeft: END_COAT_KEYS };
		} else {
			ride.coat = { axis, direction, keysLeft: COAT_KEYS };
		}
		ride.player.texture(sound.texture, {
			fader: "words",
			gain: sound.gain * (ofTheEnd ? 0.85 : 1),
			rate: ofTheEnd ? 0.76 : ofThePlayer ? 1.06 : 1,
			pan: ofTheEnd ? -0.6 : ofThePlayer ? 0 : 0.22,
		});
		for (const lick of sound.licks) {
			playLick(ride, lick, {
				pan: ofTheEnd ? -0.5 : 0.1,
				from: ofTheEnd ? middleNote(ride) - 12 : undefined,
			});
		}
		this.mixer.duck("music", 0.4, sound.stepBack, 0.8);
	}

	/** One thing changes another. Each link lands a chord note higher than the one before. */
	chain(what: string, depth: number) {
		const { ride, mixer } = this;
		const at = Math.max(mixer.now, this.lastLinkAt + SECONDS_BETWEEN_LINKS);
		if (at > mixer.now + LONGEST_CHAIN_WAIT) {
			return;
		}
		this.lastLinkAt = at;
		const delay = at - mixer.now;
		const link = clamp(Math.round(depth), 1, 9);
		const { texture, gain } = chainSound(what);
		ride.player.texture(texture, {
			fader: "words",
			delay,
			gain: gain * Math.min(1.25, 0.8 + link * 0.08),
			rate: 1 + 0.045 * (link - 1),
			pan: link % 2 ? 0.25 : -0.05,
		});
		const from = nearestNote(
			ride.chord,
			ride.place.tonic,
			middleNote(ride) - 5,
		);
		const louder = link * 0.012;
		playLick(ride, ["marimba", link - 1, delay, 0.2 + louder], { from });
		playLick(ride, ["glass", link, delay + 0.07, 0.13 + louder], { from });
		if (link >= 3) {
			playLick(ride, ["horn", link - 3, delay, 0.09 + louder], { from });
			ride.player.texture("drum", {
				fader: "words",
				delay,
				gain: 0.2 + 0.05 * link,
			});
		}
		mixer.duck("music", 0.5, delay + 0.4, 0.7);
	}

	/** The player meets a thing. The road it gave runs up, the road it took runs down. */
	meeting(how: string, letters: number) {
		const { ride } = this;
		ride.coat = null;
		const { texture, gain } = meetingSound(how);
		ride.player.texture(texture, { fader: "words", gain, pan: 0.1 });
		const count = clamp(Math.ceil(Math.abs(letters) / 3) + 1, 2, 6);
		if (how === "slide") {
			this.slideDown();
		} else if (letters > 0) {
			for (let i = 0; i < count; i++) {
				playLick(ride, ["harp", i - 1, 0.03 + i * 0.055, 0.17 - i * 0.01]);
			}
		} else if (letters < 0) {
			this.stepDown(Math.min(4, count));
		} else {
			playLick(ride, ["pizz", 0, 0.02, 0.16]);
		}
		this.meetingFlourish(how, count);
	}

	private slideDown() {
		for (let i = 0; i < 9; i++) {
			playLick(this.ride, ["harp", 5 - i, 0.02 + i * 0.045, 0.15], {
				pan: i / 9 - 0.4,
			});
		}
	}

	private stepDown(count: number) {
		const { chord, place } = this.ride;
		const from = nearestNote(chord, place.tonic, place.tonic - 8);
		for (let i = 0; i < count; i++) {
			playLick(this.ride, ["round", -i, 0.04 + i * 0.13, 0.26 - i * 0.02], {
				from,
			});
		}
	}

	private meetingFlourish(how: string, count: number) {
		const { ride } = this;
		const licks: Record<string, Lick[]> = {
			tiptoe: [0, 1, 0, 2].map((steps, i) => [
				"pizz",
				steps,
				0.1 + i * 0.13,
				0.1,
			]),
			ring: [["anvil", 1, 0.05, 0.12]],
			carry: [-3, -1, 0].map((steps) => ["horn", steps, 0.05, 0.12]),
		};
		for (const lick of licks[how] ?? []) {
			playLick(ride, lick);
		}
		if (how === "climb") {
			for (let i = 1; i < count; i++) {
				ride.player.texture("step", {
					fader: "words",
					delay: i * 0.19,
					gain: 0.45,
					rate: 1 + i * 0.06,
				});
			}
		}
	}

	/** Something strong is in the end's way: the shaking stops and wood strains. */
	held(letters: number) {
		const { ride } = this;
		const { player } = ride;
		ride.heldFor = clamp(letters * Math.max(0.12, ride.keyGap), 0.8, 5);
		player.hush("end", 0.12);
		player.texture("thud", {
			fader: "words",
			gain: 0.7,
			pan: -0.5,
			rate: 0.85,
		});
		for (let delay = 0.12, i = 0; delay < ride.heldFor; delay += 1.35, i++) {
			player.texture("creak", {
				fader: "words",
				delay,
				gain: 0.4,
				pan: -0.5,
				rate: 0.9 + i * 0.05,
				length: ride.heldFor - delay,
			});
		}
		for (const steps of [-3, -1, 1]) {
			playLick(ride, ["horn", steps, 0.08, 0.16], { pan: -0.2 });
		}
	}

	hurt(hp: number) {
		const { ride, mixer } = this;
		const { tonic } = ride.place;
		ride.player.texture("thud", { fader: "words", gain: 0.95 });
		ride.player.texture("drum", { fader: "words", gain: 0.7, delay: 0.02 });
		mixer.duck("music", 0.25, 0.7, 1.4);
		// it sinks further when there is only one life left
		const count = hp <= 1 ? 5 : 3;
		const from = darken(middleNote(ride) - tonic) + tonic - 12;
		for (let i = 0; i < count; i++) {
			ride.player.note("maw", from - i * 2, {
				fader: "words",
				delay: 0.02 + i * 0.09,
				gain: 0.2,
				length: 0.5,
			});
		}
	}

	/** A new place opens with a run up its first chord. */
	newPlace() {
		const { ride } = this;
		ride.player.texture("swish", { fader: "words", gain: 0.3, rate: 0.8 });
		for (let i = 0; i < 5; i++) {
			playLick(ride, [ride.place.lead, i - 1, 0.05 + i * 0.075, 0.2]);
		}
	}
}
