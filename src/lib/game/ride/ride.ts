/** Come True without pictures. `key` and `tick` are the only ways in. `road`, `view` and the events they return are the ways out.
 *
 *   const ride = Ride.start({ seed, saved });
 *   ride.tick(0);      // the first events
 *   ride.key("o");     // one letter or a space
 *   ride.tick(dt);     // seconds, in steps of any size
 *
 * The same setup, keys and times always give the same ride. Everything about it is one plain object, `state`, which the functions in
 * this folder change: `typing.ts` for keys, `clock.ts` for time. */
import { passSteps, passTime } from "./clock";
import { friendPageOf, savedAfter } from "./keeping";
import { layNextLine } from "./laying";
import { type Piece, roadOf, type View, viewOf } from "./looking";
import {
	type Event,
	type Line,
	newRideState,
	type RideState,
} from "./ride-state";
import { resumeRide, saveRide } from "./save";
import { sentenceOf } from "./sentence";
import type { FriendPage, Page, Saved, Setup } from "./setup";
import { lettersWanted, typeKey } from "./typing";

export type { Piece, View } from "./looking";
export type { Event, Gap, Line, RideState, Stage } from "./ride-state";
export { pause, stop } from "./sentence";
export {
	type FriendPage,
	type Mode,
	newSaved,
	type Page,
	type Saved,
	type Setup,
	today,
} from "./setup";
export type { Option } from "./upgrades";

/** Every key, with the steps of time before it, and the steps after the last. */
export interface RideLog {
	keys: [steps: number, key: string][];
	steps: number;
}

export class Ride {
	/** To read, not to change. */
	readonly state: RideState;

	private constructor(state: RideState) {
		this.state = state;
	}

	static start(setup: Setup): Ride {
		const state = newRideState(setup);
		layNextLine(state, false);
		state.pending.push(
			{ kind: "scene", id: state.lines[0].scene, chapter: 0 },
			{ kind: "place", id: state.world.place },
		);
		return new Ride(state);
	}

	/** Takes up a ride from `save`. Throws if it was saved by a version with another shape. */
	static resume(text: string): Ride {
		return new Ride(resumeRide(text));
	}

	/** The same ride again, from what was typed and when. */
	static replay(
		setup: Setup,
		keys: RideLog["keys"],
		steps = 0,
	): { ride: Ride; events: Event[] } {
		const ride = Ride.start(setup);
		for (const [stepsBefore, key] of keys) {
			passSteps(ride.state, stepsBefore);
			typeKey(ride.state, key);
		}
		passSteps(ride.state, steps);
		return { ride, events: ride.takeEvents() };
	}

	/** One letter or a space. Anything longer, like "Backspace", does nothing. */
	key(key: string): Event[] {
		typeKey(this.state, key);
		return this.takeEvents();
	}

	/** Time goes by, in seconds. */
	tick(seconds: number): Event[] {
		passTime(this.state, seconds);
		return this.takeEvents();
	}

	private takeEvents(): Event[] {
		const events = this.state.pending;
		this.state.pending = [];
		return events;
	}

	/** Everything, as text, to go on with later. */
	save(): string {
		return saveRide(this.state);
	}

	/** Letters that would be right now. */
	wants(): string[] {
		return lettersWanted(this.state);
	}

	/** The road from a line on: what was typed, what is next, and what waits for a choice. */
	road(from?: number): Piece[] {
		return roadOf(this.state, from);
	}

	/** Where everything stands. A plain copy. */
	view(): View {
		return viewOf(this.state);
	}

	/** The sentence so far, a paragraph for each place. */
	sentence(upTo?: number): string[] {
		return sentenceOf(this.state, upTo);
	}

	/** Every stretch of road laid so far. */
	lines(): readonly Line[] {
		return this.state.lines;
	}

	/** The page for the book, once the ride is over. */
	page(): Page | null {
		return this.state.page;
	}

	/** The setup for the next ride, once the last gap is typed. */
	next(): Setup | null {
		return this.state.next;
	}

	/** With the setup, enough for `Ride.replay`. */
	log(): RideLog {
		return { keys: this.state.keyLog, steps: this.state.stepsSinceKey };
	}

	/** What a friend would be sent. */
	friendPage(): FriendPage {
		return friendPageOf(this.state);
	}

	/** What to keep for the next ride. */
	saved(): Saved {
		return savedAfter(this.state);
	}
}
