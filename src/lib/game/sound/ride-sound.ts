import type { Options } from "@/lib/game-options";
import { Pockets } from "../made/sound/pockets";
import type { Heard, Look } from "../made/sound/score";
import type { Score } from "./open";

const TEMPO = 96;
/** The score fades and never cuts, so the context waits that long, or it
 * clicks. */
const QUIET_MS = 100;
const ENDED_MS = 300;
/** The code of the sound didn't come. It isn't asked for at each key. */
const ASKED_AGAIN_MS = 10_000;

type Scene = "choosing" | "riding";
type Carried = Parameters<Pockets["look"]>[0];

export type Bus = "music" | "keys" | "world" | "air";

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
	/** Softer blows, and nothing that shakes the floor. The score looks at this
	 * whenever it plays, so it can change. */
	private readonly manner = { calm: false };
	private waiting = false;
	/** Somebody is looking at something else, and wants to hear nothing. */
	private isAlone = false;
	private readonly pockets = new Pockets((what, gain) =>
		this.score?.ui(what, gain),
	);
	/** An example that was asked for before there was a score. */
	private asked: Bus | null = null;
	private rider = "";
	private place = "field";
	private scene: Scene = "riding";
	private making: ReturnType<typeof setTimeout> | undefined;
	private suspending: ReturnType<typeof setTimeout> | undefined;
	private notBefore = 0;

	/** Whether there is any sound, and how it is mixed. */
	set(isOn: boolean, options: Options["sound"], isCalm = false) {
		this.isOn = isOn;
		this.options = options;
		this.manner.calm = isCalm;
		this.tune();
		this.settle();
	}

	/** Plays a little of one part, also while the ride waits. */
	sample(bus: Bus) {
		this.wake();
		if (this.score) this.score.sample(bus);
		else this.asked = bus;
	}

	private tune() {
		const { score, options } = this;
		if (!score || !options) return;
		score.options(options);
		score.volume(this.isOn ? 1 : 0);
	}

	/** Call on a key. What it makes is made after the key has been answered. */
	wake() {
		if (!this.isOn) return;
		if (this.context) {
			if (this.context.state === "suspended") this.settle();
			return;
		}
		if (performance.now() < this.notBefore) return;
		this.making ??= setTimeout(() => void this.make());
	}

	/** The question who is asked. */
	choosing() {
		this.scene = "choosing";
		this.score?.choose();
	}

	/** A name is being typed: whose, and how many letters of it. */
	named(who: string, typed: number) {
		this.score?.hear({ kind: "choose", who, n: typed });
	}

	/** The last word, as it is written on the sky, letter by letter. */
	wrote(text: string, typed: number) {
		this.score?.hear({ kind: "last", text, n: typed });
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

	/** Once a frame, also while the ride waits. `danger` is 0 (safe) to 1
	 * (caught), and `run` has what he carries. */
	advance(seconds: number, danger: number, look: Look, run: Carried) {
		if (!this.score) return;
		this.score.danger(danger);
		this.score.look(look);
		this.pockets.look(run);
		this.score.advance(seconds);
	}

	/** Reads the last words of a ride out, in its own way. */
	read(text: string, won: boolean) {
		this.score?.read(text, won);
	}

	/** The ride waits, and so does its music. The place goes on breathing a long
	 * way off, unless he is looking at something else and wants quiet then. */
	wait(on: boolean, isAway = false) {
		this.waiting = on;
		this.isAlone = on && isAway && !this.options?.away;
		this.score?.pause(on);
		this.settle();
	}

	close() {
		clearTimeout(this.making);
		clearTimeout(this.suspending);
		const { context } = this;
		this.score?.stop();
		this.score?.end();
		this.score = null;
		this.context = null;
		if (context) setTimeout(() => void context.close(), ENDED_MS);
	}

	private async make() {
		let context: AudioContext | undefined;
		try {
			context = new AudioContext({ latencyHint: "interactive" });
			this.context = context;
			const { openScore } = await import("./open");
			// the page may have been left meanwhile
			if (this.context !== context) return;
			this.score = openScore(this.manner);
			this.start();
			this.settle();
			if (this.waiting) this.score.pause(true);
			if (this.asked) this.score.sample(this.asked);
			this.asked = null;
		} catch (error) {
			// the page may have been left meanwhile, and that has closed it
			if (this.context !== (context ?? null)) return;
			console.warn("Come True has no sound for now:", error);
			this.score?.end();
			this.score = null;
			this.context = null;
			void context?.close();
			this.notBefore = performance.now() + ASKED_AGAIN_MS;
		} finally {
			this.making = undefined;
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
		if (this.isOn && !this.isAlone) void context.resume();
		else {
			this.suspending = setTimeout(() => void context.suspend(), QUIET_MS);
		}
	}
}
