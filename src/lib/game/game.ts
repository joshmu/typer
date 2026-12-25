import type { Happening } from "./contract";
import { createDemonstration, type Demonstration } from "./demonstration";
import { type RideRecord, RideRecorder } from "./recorder";
import { PLACES, type PlaceId } from "./ride/content";
import {
	type FriendPage,
	newSaved,
	type Page,
	type Saved,
	type Setup,
} from "./ride/ride";
import { UPGRADES } from "./ride/upgrades";
import { RideSound } from "./ride-sound";
import { companyAfter } from "./scene/company";
import { type LastLine, RideBrain } from "./scene/ride-brain";
import type { World } from "./world";

/** waiting: laid, and no key yet. ended: the sentence is shown as one page. */
export type Phase = "waiting" | "riding" | "ended";

export interface Ending {
	won: boolean;
	page: Page | null;
	/** What the ride left to keep, and what it began from. */
	before: Saved;
	after: Saved;
	friend: FriendPage;
}

export interface Caption {
	title: string;
	text: string;
}

/** What the page is told. Everything else it can ask for. */
export interface Listener {
	phase(phase: Phase): void;
	/** Written over the world for a moment: a place and its law, or a new way to
	 * speak and what it does. Null when that has been read. */
	caption(caption: Caption | null): void;
	/** The ride is decided. Its last page is shown a moment later. */
	ending(ending: Ending): void;
	/** The last gap, letter by letter, once the ride is over. */
	lastLine(line: LastLine): void;
	/** The last gap has been typed: this is the ride it asks for. */
	chosen(next: Setup): void;
	record(record: RideRecord): void;
	/** The browser took the picture away, or gave it back. */
	picture(state: "lost" | "back"): void;
}

/** Seconds of the last shot before the page comes up over it. */
const LAST_SHOT = { won: 1.9, caught: 2.7 };
const CAPTION_SHOWN = 2.6;
/** A breath between typing the last gap and the next ride. */
const NEXT_RIDE = 0.7;
/** The longest step of a frame. A slow computer plays slower, not jumpier. */
const LONGEST_STEP = 0.05;
const SHORTEST_STEP = 0.0005;
/** The extra frame drawn on a key moves the picture this much. */
const KEY_STEP = 0.004;

interface Later {
	at: number;
	run: () => void;
}

/** One visit to the page: rides, one after another, in the same world. */
export class Game {
	private brain: RideBrain;
	private setup: Setup;
	private phase: Phase = "waiting";
	private later: Later[] = [];
	private next: Setup | null = null;
	private frame = 0;
	private last = 0;
	private paused = false;
	private lost = false;
	private place = "";
	private captionNow: Caption | null = null;
	private readonly sound = new RideSound();
	private readonly recorder = new RideRecorder();
	private demonstration: Demonstration | null = null;

	constructor(
		readonly world: World,
		first: RideBrain,
		private readonly listener: Listener,
	) {
		this.brain = first;
		this.setup = first.setup;
		world.canvas.addEventListener("webglcontextlost", this.onLost);
		world.canvas.addEventListener("webglcontextrestored", this.onRestored);
		world.stage.hear = (happening) => this.hear(happening);
		this.take(first);
		this.run();
	}

	/** Lays a ride and waits for its first letter. */
	begin(setup: Setup) {
		this.leave();
		const brain = new RideBrain(setup);
		this.setup = setup;
		this.later = [];
		this.next = null;
		this.place = "";
		this.listener.caption(null);
		this.world.stage.start(brain);
		this.take(brain);
		this.world.inviteFor(this.runNumber, setup.saved?.known);
		this.sound.restart(this.world.stage.view.place);
		this.enter("waiting");
		this.redraw();
	}

	/** One letter or a space. False when there is nothing to type right now. */
	press(letter: string): boolean {
		if (this.paused || this.lost || this.next) return false;
		const { over } = this.world.stage.view;
		if (over && this.phase !== "ended" && !this.brain.finishing) return false;
		this.demonstration = null;
		this.sound.wake(this.world.stage.view.place);
		this.type(letter);
		// One more frame at once when there is time for it, so that the letter
		// answers sooner than the next screen refresh.
		if (this.world.quality.eager) {
			this.world.stage.update(KEY_STEP);
			this.world.draw();
		}
		return true;
	}

	pause() {
		if (this.paused) return;
		this.paused = true;
		cancelAnimationFrame(this.frame);
		this.sound.wait(true);
	}

	resume() {
		if (!this.paused) return;
		this.paused = false;
		this.sound.wait(false);
		this.run();
	}

	/** 0 is silent. */
	setVolume(volume: number) {
		this.sound.setVolume(volume);
	}

	/** Rides by itself until a key is pressed, for a device without keys. */
	demonstrate() {
		this.demonstration = createDemonstration();
	}

	resize() {
		this.world.fit();
		this.redraw();
	}

	/** Moves the ride on without drawing it, for tests. */
	skip(seconds: number) {
		for (let left = seconds; left > 0; left -= LONGEST_STEP) {
			this.move(Math.min(left, LONGEST_STEP));
		}
		this.redraw();
	}

	/** What is there now, for tests and for looking into a slow frame. */
	inspect() {
		const { info } = this.world.renderer;
		const { stage } = this.world;
		return {
			phase: this.phase,
			wants: this.brain.wants(),
			view: this.brain.ride.view(),
			sentence: this.brain.ride.sentence(),
			letters: stage.road.size,
			bodies: stage.things.length,
			quality: this.world.quality.level,
			drawCalls: info.render.calls,
			triangles: info.render.triangles,
			geometries: info.memory.geometries,
			textures: info.memory.textures,
			programs: info.programs?.length ?? 0,
		};
	}

	/** Leaves the page. The world is kept, so coming back is immediate. */
	close() {
		this.leave();
		cancelAnimationFrame(this.frame);
		this.paused = true;
		const { canvas, stage } = this.world;
		canvas.removeEventListener("webglcontextlost", this.onLost);
		canvas.removeEventListener("webglcontextrestored", this.onRestored);
		stage.hear = () => {};
		canvas.remove();
		this.sound.close();
	}

	/** Keeps what was typed of a ride that is given up. */
	leave() {
		const record = this.recorder.end("left");
		if (record) this.listener.record(record);
	}

	private get runNumber() {
		return (this.setup.saved?.runs ?? 0) + 1;
	}

	private take(brain: RideBrain) {
		this.brain = brain;
		this.recorder.begin(brain, this.runNumber, this.world.quality.level);
		brain.onEvent = (event) => {
			const record = this.recorder.hear(event);
			if (event.kind === "over") {
				const { ride } = brain;
				this.listener.ending({
					won: event.won,
					page: ride.page(),
					before: this.setup.saved ?? newSaved(),
					after: ride.saved(),
					friend: ride.friendPage(),
				});
			}
			if (event.kind === "again") this.next = event.setup;
			if (event.kind === "learnt") {
				const { say, text } = UPGRADES[event.up];
				this.caption(say, text);
			}
			const company = companyAfter(event, brain.ride);
			if (company) this.world.receive(company);
			if (record) this.listener.record(record);
		};
	}

	private enter(phase: Phase) {
		if (this.phase === phase) return;
		this.phase = phase;
		this.listener.phase(phase);
	}

	/** Every letter goes through here, a person's or the demonstration's. */
	private type(letter: string) {
		if (this.phase === "waiting") this.enter("riding");
		this.recorder.key(letter, () => this.world.stage.key(letter));
		if (this.phase === "ended") this.showLastLine();
		const { next } = this;
		if (next) this.after(NEXT_RIDE, () => this.listener.chosen(next));
	}

	private showLastLine() {
		const line = this.brain.lastLine();
		if (line) this.listener.lastLine(line);
	}

	private hear(happening: Happening) {
		this.sound.hear(happening);
		if (happening.kind === "place") this.arrive(happening.id);
		if (happening.kind === "over") {
			this.after(happening.won ? LAST_SHOT.won : LAST_SHOT.caught, () => {
				this.enter("ended");
				this.showLastLine();
			});
		}
	}

	private arrive(id: string) {
		if (id === this.place) return;
		const first = this.place === "";
		this.place = id;
		// The title stands where the first name would.
		if (first || !(id in PLACES)) return;
		const { name, law } = PLACES[id as PlaceId];
		// The last page keeps the law of the place before it.
		this.caption(name, id === "last" ? "" : law);
	}

	private caption(title: string, text: string) {
		const caption = { title, text };
		this.captionNow = caption;
		this.listener.caption(caption);
		this.after(CAPTION_SHOWN, () => {
			if (this.captionNow === caption) this.listener.caption(null);
		});
	}

	private after(seconds: number, run: () => void) {
		this.later.push({ at: this.world.stage.clock + seconds, run });
	}

	private run() {
		if (this.paused || this.lost) return;
		this.last = performance.now();
		const tick = (now: number) => {
			this.frame = requestAnimationFrame(tick);
			const elapsed = now - this.last;
			this.last = now;
			this.world.quality.frame(elapsed);
			const seconds = Math.min(LONGEST_STEP, Math.max(0, elapsed / 1000));
			this.move(seconds);
			this.world.draw();
			this.sound.advance(seconds, this.brain.danger);
		};
		cancelAnimationFrame(this.frame);
		this.frame = requestAnimationFrame(tick);
	}

	private move(seconds: number) {
		// The camera works out speeds, so a step must take some time.
		if (seconds < SHORTEST_STEP) return;
		const { stage } = this.world;
		if (this.demonstration) this.demonstrateFor(seconds);
		stage.update(seconds);
		const shot = stage.director.id;
		this.recorder.look(shot === "choice" || shot === "fork");
		const due = this.later.filter((later) => later.at <= stage.clock);
		if (!due.length) return;
		this.later = this.later.filter((later) => later.at > stage.clock);
		for (const later of due) later.run();
	}

	private demonstrateFor(seconds: number) {
		const { over } = this.world.stage.view;
		if (this.next || (over && this.phase !== "ended" && !this.brain.finishing))
			return;
		const letter = this.demonstration?.next(seconds, this.brain);
		if (letter) this.type(letter);
	}

	private redraw() {
		if (this.lost) return;
		this.world.draw();
	}

	private onLost = (event: Event) => {
		// Without this the browser never gives the picture back.
		event.preventDefault();
		this.lost = true;
		cancelAnimationFrame(this.frame);
		this.sound.wait(true);
		this.listener.picture("lost");
	};

	private onRestored = () => {
		void this.world.restore().then(() => {
			this.lost = false;
			this.sound.wait(this.paused);
			this.listener.picture("back");
			this.run();
		});
	};
}
