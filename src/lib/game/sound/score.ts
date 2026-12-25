/**
 * The music of Come True.
 *
 * The sentence is the tune, the player is the band, and the end is the only one
 * with a mind of its own.
 * - Every word plays the next note of the place's tune (`hands.ts`).
 * - Nothing in the music starts by itself while the player is safe, so there is
 *   no beat to be late for.
 * - A word that comes true bends the harmony and coats the keys until its thing
 *   is met: frozen keys, paper keys.
 * - The end sings the player's own tune back as a round (`chaser.ts`).
 *
 * Every sound is drawn from arithmetic while the game runs: there are no files.
 */
import type { Score } from "../contract";
import { clamp } from "./maths";
import { RideMusic } from "./ride-music";

export interface GameScore extends Score {
	/**
	 * How loud everything is, 0 to 1. Kept from one ride to the next, and may be
	 * set before the first.
	 */
	volume(level: number): void;
}

export function createScore(): GameScore {
	let music: RideMusic | null = null;
	let volume = 1;

	const stop = () => {
		music?.stop();
		music = null;
	};

	return {
		start(ctx, bpm) {
			stop();
			music = new RideMusic(ctx, bpm, volume);
		},
		hear(happening) {
			music?.hear(happening);
		},
		danger(level) {
			music?.setDanger(level);
		},
		advance(dt) {
			music?.advance(dt);
		},
		stop,
		volume(level) {
			volume = clamp(level, 0, 1);
			music?.setVolume(volume);
		},
	};
}
