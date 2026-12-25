import type { Options } from "@/lib/game-options";
import type { Heard, Look } from "../made/sound/score";
import type { Score } from "./open";

const TEMPO = 96;
/** The score fades and never cuts, so the context waits that long, or it
 * clicks. */
const QUIET_MS = 100;
const ENDED_MS = 300;

type Scene = "choosing" | "riding";

export type Bus = "music" | "keys" | "world" | "air";
/** What a score may understand of the options. Not every one does. */
interface Tunable {
	options?(sound: Options["sound"]): void;
	sample?(bus: Bus): void;
}
/** Half on the control is half as loud to the ear: a third of the swing. */
const BY_EAR = 1.66;
/** Seconds that an example sounds while the ride waits. */
const SAMPLE_MS = 2500;

/**
 * The score and the audio it plays through. Browsers only allow sound after a
 * key, and nobody is asked for sound that is off. So nothing is made, not even
 * the worker that draws the sounds, before the first key with the volume up.
 */
export class RideSound {
	private score: Score | null = null;
	private context: AudioContext | null = null;
	private isOn = false;
	private options: Options["sound"] | null = null;
	private waiting = false;
	/** Until when an example may sound though the ride waits. */
	private sampling = 0;
	/** An example that was asked for before there was a score. */
	private asked: Bus | null = null;
	private rider = "";
	private place = "field";
	private scene: Scene = "riding";
	private making: ReturnType<typeof setTimeout> | undefined;
	private suspending: ReturnType<typeof setTimeout> | undefined;

	/** Whether there is any sound, and how it is mixed. */
	set(isOn: boolean, options: Options["sound"]) {
		this.isOn = isOn;
		this.options = options;
		this.tune();
		this.settle();
	}

	/** Plays a little of one part, also while the ride waits. */
	sample(bus: Bus) {
		this.wake();
		this.sampling = performance.now() + SAMPLE_MS;
		this.settle();
		if (this.score) this.play(bus);
		else this.asked = bus;
	}

	private play(bus: Bus) {
		(this.score as (Score & Tunable) | null)?.sample?.(bus);
	}

	private tune() {
		const { score, options } = this;
		if (!score || !options) return;
		const tunable = score as Score & Tunable;
		tunable.options?.(options);
		// a score that knows the options takes the loudness from them
		const loudness = "options" in score ? 1 : options.all ** BY_EAR;
		score.volume(this.isOn ? loudness : 0);
	}

	/** Call on a key. What it makes is made after the key has been answered. */
	wake() {
		if (!this.isOn) return;
		if (this.context) {
			if (this.context.state === "suspended") this.settle();
			return;
		}
		this.making ??= setTimeout(() => void this.make());
	}

	/** The question who is asked. */
	choosing() {
		this.scene = "choosing";
		this.score?.choose();
	}

	/** Somebody goes: `rider` is what the rules call them. */
	chosen(rider: string) {
		this.rider = rider;
		this.scene = "riding";
		this.score?.who(rider);
		this.score?.begin();
	}

	/** The music of a ride from its beginning. */
	restart(rider: string, place: string) {
		this.rider = rider;
		this.place = place;
		this.scene = "riding";
		this.score?.stop();
		this.start();
	}

	hear(heard: Heard) {
		if (heard.kind === "place" && heard.id) this.place = heard.id;
		this.score?.hear(heard);
	}

	/** `danger` is 0 (safe) to 1 (caught). */
	advance(seconds: number, danger: number, look: Look) {
		if (!this.score) return;
		this.score.danger(danger);
		this.score.look(look);
		this.score.advance(seconds);
	}

	/** Reads the last words of a ride out, in its own way. */
	read(text: string, won: boolean) {
		this.score?.read(text, won);
	}

	/** The ride waits, and so does its music. */
	wait(on: boolean) {
		this.waiting = on;
		this.settle();
	}

	close() {
		clearTimeout(this.making);
		clearTimeout(this.suspending);
		this.score?.stop();
		const { context } = this;
		this.score = null;
		this.context = null;
		if (context) setTimeout(() => void context.close(), ENDED_MS);
	}

	private async make() {
		try {
			const context = new AudioContext({ latencyHint: "interactive" });
			this.context = context;
			const { openScore } = await import("./open");
			// the page may have been left meanwhile
			if (this.context !== context) return;
			this.score = openScore();
			this.start();
			this.settle();
			if (this.asked) this.play(this.asked);
			this.asked = null;
		} catch (error) {
			console.warn("Come True has no sound here:", error);
			this.score = null;
			this.context = null;
			this.isOn = false;
		}
	}

	private start() {
		const { score, context } = this;
		if (!score || !context) return;
		score.start(context, TEMPO);
		this.tune();
		if (this.rider) score.who(this.rider);
		score.hear({ kind: "place", id: this.place });
		if (this.scene === "choosing") score.choose();
	}

	private settle() {
		const { context } = this;
		clearTimeout(this.suspending);
		if (!context) return;
		const left = this.sampling - performance.now();
		const isHeard = this.isOn && (!this.waiting || left > 0);
		if (isHeard) void context.resume();
		if (this.isOn && !this.waiting) return;
		this.suspending = setTimeout(
			() => void context.suspend(),
			isHeard ? left : QUIET_MS,
		);
	}
}
