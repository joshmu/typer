import type { Happening } from "../contract";
import { Chaser } from "./chaser";
import { playLoss, playWin } from "./endings";
import { Hands } from "./hands";
import { HappeningSounds } from "./happening-sounds";
import { HAPPENING_TEXTURES } from "./happening-tables";
import { chordOn } from "./harmony";
import type { InstrumentName } from "./instruments";
import { clamp, damp, lerp } from "./maths";
import { Mixer } from "./mixer";
import { placeOf } from "./places";
import { Player } from "./player";
import { createRideState, type RideState } from "./ride-state";
import { Rumble } from "./rumble";
import { SoundBank } from "./sound-bank";
import type { TextureName } from "./textures";
import { Wind } from "./wind";

/** Milliseconds a frame that may go on drawing sounds, and before the first key. */
const DRAW_MS = 1.5;
const FIRST_DRAW_MS = 6;

/** Drawn three times each, because they are heard under every key. */
const GRAINS: TextureName[] = [
	"gBurning",
	"gFrozen",
	"gPaper",
	"gWet",
	"gDry",
	"gHungry",
];
const OTHER_TEXTURES: TextureName[] = [
	"fluff",
	"creak",
	"drum",
	"brush",
	"gIron",
	"gLoud",
	"gAsleep",
	"shut",
	"thud",
];
/** Notes that words, chains and meetings use in every place. */
const COMMON_NOTES: [InstrumentName, low: number, high: number][] = [
	["harp", 62, 86],
	["glass", 62, 86],
	["horn", 62, 86],
	["ocarina", 62, 86],
	["box", 62, 86],
	["round", 48, 64],
	["tuba", 44, 58],
	["brass", 60, 76],
	["anvil", 68, 80],
	["pizz", 60, 84],
	["marimba", 62, 86],
];

type Key = Extract<Happening, { kind: "key" }>;

/** The music of one ride, from its first note until it is stopped. Never used again after that. */
export class RideMusic {
	private readonly mixer: Mixer;
	private readonly bank: SoundBank;
	private readonly player: Player;
	private readonly ride: RideState;
	private readonly chaser: Chaser;
	private readonly hands: Hands;
	private readonly sounds: HappeningSounds;
	private readonly wind: Wind;
	private readonly rumble: Rumble;
	private danger = 0;
	private over = false;
	private lastKeyAt = -9;
	private slips = 0;

	constructor(ctx: BaseAudioContext, bpm: number, volume: number) {
		this.mixer = new Mixer(ctx, volume);
		this.bank = new SoundBank(ctx);
		this.player = new Player(this.mixer, this.bank);
		this.ride = createRideState(this.player, bpm);
		this.chaser = new Chaser(this.ride);
		this.hands = new Hands(this.ride, this.chaser);
		this.sounds = new HappeningSounds(this.ride, this.mixer);
		this.prepareFirstNotes();
		this.preparePlace();
		this.prepareTheRest();
		this.wind = new Wind(this.mixer);
		this.wind.blow(this.ride.place.wind);
		this.rumble = new Rumble(this.mixer);
		this.rumble.tune(this.ride.place.tonic);
	}

	setVolume(level: number) {
		this.mixer.setVolume(level);
	}

	setDanger(danger: number) {
		this.danger = clamp(danger, 0, 1);
	}

	advance(dt: number) {
		const { ride } = this;
		ride.idle += dt;
		ride.fear = damp(
			ride.fear,
			this.over ? 0 : this.danger,
			this.danger > ride.fear ? 2.6 : 1.8,
			dt,
		);
		ride.heldFor = Math.max(0, ride.heldFor - dt);
		this.bank.drawWaiting(DRAW_MS);
		this.rumble.advance(dt, ride.fear, ride.heldFor > 0 || this.over);
		if (!this.over) {
			this.chaser.advance(dt);
			this.hands.advance();
		}
	}

	hear(happening: Happening) {
		if (this.over) {
			return;
		}
		switch (happening.kind) {
			case "key":
				this.key(happening);
				break;
			case "said":
				if (happening.axis) {
					this.hands.bend(happening.axis, happening.dir);
					this.sounds.trueWord(happening.axis, happening.dir, happening.of);
				} else {
					this.sounds.plainWord();
				}
				break;
			case "chain":
				this.sounds.chain(happening.what, happening.depth);
				break;
			case "met":
				this.sounds.meeting(happening.how, happening.letters);
				break;
			case "held":
				this.sounds.held(happening.letters);
				break;
			case "place":
				this.enterPlace(happening.id);
				break;
			case "hurt":
				this.sounds.hurt(happening.hp);
				break;
			case "over":
				this.end(happening.won);
				break;
		}
	}

	/** Fades out in a moment. Everything it was playing with is let go. */
	stop() {
		this.player.stop();
		this.wind.stop();
		this.rumble.stop();
		this.mixer.close();
	}

	private key({ good, streak, ch }: Key) {
		const { ride } = this;
		const { now } = this.mixer;
		const gap = now - this.lastKeyAt;
		this.lastKeyAt = now;
		ride.idle = 0;
		if (gap > 0.03 && gap < 0.8) {
			ride.keyGap = lerp(ride.keyGap, gap, 0.12);
		}
		if (!good) {
			this.wrongKey();
			return;
		}
		this.hands.key(streak, ch, gap);
		if (ride.coat && --ride.coat.keysLeft <= 0) {
			ride.coat = null;
		}
		if (ride.endCoat && --ride.endCoat.keysLeft <= 0) {
			ride.endCoat = null;
		}
	}

	private wrongKey() {
		this.player.texture("fluff", {
			fader: "keys",
			gain: 0.62,
			rate: 1 + (this.slips++ % 3) * 0.05,
		});
		this.mixer.duck("music", 0.45, 0.16, 0.5);
		this.hands.slip();
	}

	private enterPlace(id: string) {
		const { ride } = this;
		if (id === ride.placeId) {
			return;
		}
		ride.placeId = id;
		ride.place = placeOf(id);
		ride.coat = null;
		this.preparePlace();
		ride.chord = chordOn(ride.place, ride.place.verse.chords[0]);
		this.sounds.newPlace();
		this.wind.blow(ride.place.wind);
		this.hands.enterPlace();
		this.rumble.tune(ride.place.tonic);
	}

	private end(won: boolean) {
		this.over = true;
		this.ride.coat = null;
		if (won) {
			playWin(this.ride, this.mixer);
		} else {
			playLoss(this.ride, this.mixer);
		}
	}

	/** The player's own notes come before anything else: the first key is about to land. */
	private prepareFirstNotes() {
		const { lead, tonic } = this.ride.place;
		this.bank.wantNotes(lead, tonic - 8, tonic + 16, true);
		this.bank.drawWaiting(FIRST_DRAW_MS);
	}

	private preparePlace() {
		const { bass, lead, pad, reverb, tonic, twin } = this.ride.place;
		this.bank.wantNotes(lead, tonic - 10, tonic + 17, true);
		this.bank.wantNotes(bass, 33, 50);
		this.bank.wantNotes(pad, 48, 66);
		this.bank.wantNotes(twin, tonic + 4, 86);
		this.bank.wantNotes("maw", 40, 60);
		this.mixer.setReverb(reverb);
	}

	private prepareTheRest() {
		for (const texture of HAPPENING_TEXTURES) {
			this.bank.wantTexture(texture);
		}
		for (const texture of GRAINS) {
			this.bank.wantTexture(texture, 3);
		}
		for (const texture of OTHER_TEXTURES) {
			this.bank.wantTexture(texture);
		}
		for (const [name, low, high] of COMMON_NOTES) {
			this.bank.wantNotes(name, low, high);
		}
	}
}
