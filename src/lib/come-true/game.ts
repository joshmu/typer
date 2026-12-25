/** One visit to the page: rides, one after another, in the same world. */
import type { Event, Setup } from "./made/rules/ride";
import { company } from "./made/stage/real";
import { RideBrain } from "./scene/ride-brain";
import type { World } from "./scene/world";

export type { Setup } from "./made/rules/ride";

/** waiting: laid, and no key yet. ended: caught, or away. */
export type Phase = "waiting" | "riding" | "ended";

/** Seconds of the last shot before the page may come up over it. */
const LAST_SHOT = { won: 4.4, caught: 2.7 };
/** The longest step of a frame. A slow computer plays slower, not jumpier. */
const LONGEST_STEP = 0.05;
const SHORTEST_STEP = 0.0005;
/** The extra frame drawn on a key moves the picture this much. */
const KEY_STEP = 0.004;

export class Game {
	/** To read, not to change. */
	phase: Phase = "waiting";
	private frame = 0;
	private last = 0;
	private held = false;
	private endsAt = Number.POSITIVE_INFINITY;

	constructor(
		readonly world: World,
		/** To read, not to change. */
		public brain: RideBrain,
		private readonly onPhase: (phase: Phase) => void,
	) {
		this.take(brain);
		this.run();
	}

	/** Lays a ride and waits for its first letter. */
	begin(setup: Setup) {
		this.brain = new RideBrain(setup, this.brain.stays);
		this.endsAt = Number.POSITIVE_INFINITY;
		this.world.stage.start(this.brain);
		this.take(this.brain);
		this.enter("waiting");
		this.world.draw();
	}

	/** One letter or a space. False when there is nothing to type right now. */
	press(letter: string): boolean {
		const { stage, quality } = this.world;
		if (this.phase === "ended") return false;
		if (stage.view.over && !this.brain.finishing) return false;
		this.type(letter);
		// One more frame at once when there is time for it, so that the letter
		// answers sooner than the next screen refresh.
		if (quality.eager) {
			stage.update(KEY_STEP);
			this.world.draw();
		}
		return true;
	}

	/** Every letter goes through here, a person's or a script's. */
	type(letter: string) {
		if (this.phase === "waiting") this.enter("riding");
		this.world.stage.key(letter);
	}

	resize() {
		this.world.fit();
		this.world.draw();
	}

	/** Gives the clock to whoever calls `move`, for good: for tests. */
	hold() {
		this.held = true;
		cancelAnimationFrame(this.frame);
	}

	/** Time goes by. Nothing is drawn. */
	move(seconds: number) {
		// The camera works out speeds, so a step must take some time.
		if (seconds < SHORTEST_STEP) return;
		const { stage } = this.world;
		stage.update(seconds);
		if (stage.clock < this.endsAt) return;
		this.endsAt = Number.POSITIVE_INFINITY;
		this.enter("ended");
	}

	close() {
		cancelAnimationFrame(this.frame);
		this.world.canvas.remove();
	}

	private take(brain: RideBrain) {
		brain.told = (event) => this.hear(brain, event);
		this.world.invite(brain.company);
	}

	private hear(brain: RideBrain, event: Event) {
		const { stage } = this.world;
		if (event.kind === "over") {
			const { won, caught } = LAST_SHOT;
			this.endsAt = stage.clock + (event.won ? won : caught);
		}
		const next = company(brain.ride, event);
		if (next) this.world.invite(next.fetch);
	}

	private enter(phase: Phase) {
		if (this.phase === phase) return;
		this.phase = phase;
		this.onPhase(phase);
	}

	private run() {
		if (this.held) return;
		this.last = performance.now();
		const tick = (now: number) => {
			this.frame = requestAnimationFrame(tick);
			// after a stall the first frame can say a time from before it
			const elapsed = Math.max(0, now - this.last);
			this.last = Math.max(this.last, now);
			if (!document.hidden) this.world.quality.frame(elapsed);
			this.move(Math.min(LONGEST_STEP, elapsed / 1000));
			this.world.draw();
		};
		this.frame = requestAnimationFrame(tick);
	}
}
