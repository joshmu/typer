import type { Happening } from "./contract";
import { createScore } from "./sound/score";

const TEMPO = 96;
/** The score fades and never cuts, so the context waits that long, or it clicks. */
const QUIET_MS = 100;
const ENDED_MS = 300;

/**
 * The score and the audio it plays through. Browsers only allow sound after a
 * key, and nobody is asked for sound that is off, so the context is made by the
 * first key typed with the volume up.
 */
export class RideSound {
	private readonly score = createScore();
	private context: AudioContext | null = null;
	private volume = 0;
	private waiting = false;
	private suspending: ReturnType<typeof setTimeout> | undefined;

	/** 0 is silent. */
	setVolume(volume: number) {
		this.volume = volume;
		this.score.volume(volume);
		this.settle();
	}

	/** Call on a key. `place` is where the ride is now. */
	wake(place: string) {
		if (this.volume <= 0) return;
		if (this.context) {
			if (this.context.state === "suspended") this.settle();
			return;
		}
		try {
			this.context = new AudioContext({ latencyHint: "interactive" });
			this.restart(place);
		} catch (error) {
			console.warn("Come True has no sound here:", error);
			this.context = null;
			this.volume = 0;
		}
	}

	/** The music of a ride from its beginning. */
	restart(place: string) {
		if (!this.context) return;
		this.score.start(this.context, TEMPO);
		this.score.hear({ kind: "place", id: place });
	}

	hear(happening: Happening) {
		if (this.context) this.score.hear(happening);
	}

	/** `danger` is 0 (safe) to 1 (caught). */
	advance(seconds: number, danger: number) {
		if (!this.context) return;
		this.score.danger(danger);
		this.score.advance(seconds);
	}

	/** The ride waits, and so does its music. */
	wait(on: boolean) {
		this.waiting = on;
		this.settle();
	}

	close() {
		clearTimeout(this.suspending);
		this.score.stop();
		const { context } = this;
		this.context = null;
		if (context) setTimeout(() => void context.close(), ENDED_MS);
	}

	private settle() {
		const { context } = this;
		clearTimeout(this.suspending);
		if (!context) return;
		if (this.volume > 0 && !this.waiting) void context.resume();
		else {
			this.suspending = setTimeout(() => void context.suspend(), QUIET_MS);
		}
	}
}
