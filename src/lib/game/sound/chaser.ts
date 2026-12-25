import type { InstrumentName } from "./instruments";
import { clamp, lerp } from "./maths";
import type { Coat, RideState } from "./ride-state";

/** The voice of the end, which a word can turn to ice or to iron. */
function voiceOf(coat: Coat | null): InstrumentName {
	if (coat?.axis === "heat" && coat.direction < 0) {
		return "ice";
	}
	if (coat?.axis === "body" && coat.direction > 0) {
		return "anvil";
	}
	return "maw";
}

/** How much louder or softer a word has made it. */
function strengthOf(coat: Coat | null): number {
	if (coat?.axis === "noise") {
		return coat.direction > 0 ? 1.4 : 0.5;
	}
	return coat?.axis === "size" && coat.direction < 0 ? 0.6 : 1;
}

/**
 * The end sings the player's own tune back as a round, low and backwards. The
 * nearer it is, the fewer words it is behind.
 */
export class Chaser {
	/** How much of the melody it has eaten. */
	private eaten = 0;
	private hungryFor = 0;

	constructor(private readonly ride: RideState) {}

	/** The player has played one more melody note. */
	follow() {
		const { fear, heldFor, melody } = this.ride;
		if (fear < 0.12 || heldFor > 0) {
			this.eaten = Math.max(this.eaten, melody.length - 10);
			return;
		}
		const reach = melody.length - this.wordsBehind();
		if (reach <= this.eaten) {
			return;
		}
		this.eaten = Math.max(this.eaten + 1, reach);
		this.swallow();
		this.hungryFor = 0;
	}

	/** If the player stops, the end does not. */
	advance(dt: number) {
		const { fear, heldFor, idle, keyGap, melody } = this.ride;
		if (idle <= 0.7 || fear <= 0.15 || heldFor > 0) {
			return;
		}
		this.hungryFor += dt;
		if (
			this.hungryFor > clamp(keyGap * 5, 0.5, 1.1) &&
			this.eaten < melody.length
		) {
			this.hungryFor = 0;
			this.eaten++;
			this.swallow();
		}
	}

	private wordsBehind() {
		const near = clamp((this.ride.fear - 0.15) / 0.75, 0, 1);
		return Math.max(1, Math.round(lerp(9, 1, near)));
	}

	private swallow() {
		const { endCoat, fear, melody, player } = this.ride;
		const eatenNote = melody[this.eaten - 1];
		if (eatenNote === undefined) {
			return;
		}
		let low = eatenNote - 12;
		while (low > 59) {
			low -= 12;
		}
		const near = clamp((fear - 0.1) / 0.9, 0, 1);
		const voice = voiceOf(endCoat);
		// so close that it drags the tune flat
		const flat = fear > 0.8 ? 1 : 0;
		player.note(voice, low - flat, {
			fader: "end",
			gain: lerp(0.17, 0.52, near) * strengthOf(endCoat),
			pan: lerp(-0.7, -0.15, near),
			length: voice === "maw" ? undefined : 0.8,
		});
	}
}
