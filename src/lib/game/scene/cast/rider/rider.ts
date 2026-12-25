import type { Act, Body, State } from "../../../contract";
import type { Actor } from "../actor";
import { Gait } from "./gait";
import type { Mode } from "./strides";

/** Whoever is reading. The body is one of the cast (`makeBody("me")`), and this makes it go along the road. */
export class Rider implements Body {
	private readonly gait: Gait;

	constructor(readonly actor: Actor) {
		this.gait = actor.layer instanceof Gait ? actor.layer : new Gait(actor);
		actor.layer = this.gait;
	}

	get root() {
		return this.actor.root;
	}

	get bounds() {
		return this.actor.bounds;
	}

	path: Body["path"] = (state, how) => this.actor.path(state, how);

	/** World units a second along the road, already smoothed: feed it the speed of the thing you see, and not of the keys. */
	set speed(speed: number) {
		this.gait.speed = Math.max(0, speed);
	}

	get speed() {
		return this.gait.speed;
	}

	set mode(mode: Mode) {
		this.gait.mode = mode;
	}

	get mode() {
		return this.gait.mode;
	}

	/** Lean into a bend, in radians. */
	set bank(angle: number) {
		this.gait.bank = angle;
	}

	/** Where it is in its stride, 0 to 1. A foot lands at 0 and at 0.5, which is when footsteps are heard. */
	get stride() {
		return this.gait.phase;
	}

	/** Over a gap or a small thing. `seconds` in the air. The arc itself is the road's to draw. */
	hop(seconds = 0.5) {
		this.gait.hop(seconds);
	}

	/** A wrong key. It never stops: it runs on with its arms going round, and its hat catches it up. */
	stumble() {
		this.gait.stumble();
		this.actor.nudge(1.2);
	}

	set(state: State, snap?: boolean, said?: keyof State) {
		this.actor.set(state, snap, said);
	}

	act(what: Act) {
		this.actor.act(what);
	}

	update(seconds: number) {
		this.gait.step(Math.min(seconds, 0.1), this.root.position.y);
		this.actor.update(seconds);
	}

	dispose() {
		this.actor.dispose();
	}
}
