import type { Options } from "@/lib/game-options";
import type { Names } from "./choosing/names";
import type { Happening } from "./contract";
import { createDemonstration, type Demonstration } from "./demonstration";
import { PLACES, type PlaceId } from "./made/rules/content";
import type { HeroId } from "./made/rules/paths";
import { type Event, newSaved, type Page } from "./made/rules/ride";
import { UPGRADES } from "./made/rules/upgrades";
import { CARDS } from "./made/rules/voice";
import type { Heard } from "./made/sound/score";
import type { Choose } from "./made/stage/choose";
import { company } from "./made/stage/real";
import { type Notice, NoticeBoard } from "./notices";
import { type Pockets, pocketsOf } from "./pockets";
import type { Ended } from "./progress";
import { type RideRecord, RideRecorder } from "./recorder";
import { type LastLine, RideBrain, type RideSetup } from "./scene/ride-brain";
import { idOfRule } from "./scene/riders";
import type { World } from "./scene/world";
import { type Bus, RideSound } from "./sound/ride-sound";

/** choosing: a name is asked for. waiting: laid, and no key yet. ended: the
 * sentence is shown as one page. */
export type Phase = "choosing" | "waiting" | "riding" | "ended";

export interface Ending extends Ended {
	/** Left out when the end came as it usually does. */
	pressure?: RideSetup["pressure"];
	page: Page | null;
}

export interface Pace {
	/** Words of five letters in a minute, over the whole ride. */
	wpm: number;
	/** Right keys of a hundred. */
	accuracy: number;
}

/** What the page is told. Everything else it can ask for. */
export interface Listener {
	phase(phase: Phase): void;
	/** What to write under the names, while they are asked for. */
	asking(title: string, text: string): void;
	/** Somebody has been chosen, and goes. */
	goes(hero: HeroId): void;
	/** Written over the world for a moment, one at a time. Null when it has been
	 * read. */
	notice(notice: Notice | null): void;
	/** What the road says from here to the next choice, or what can be chosen:
	 * for whoever hears the game and doesn't see it. */
	road(words: string): void;
	/** The ride is decided. Its last page is shown a moment later. */
	ending(ending: Ending): void;
	/** The last gap, letter by letter, once the ride is over. */
	lastLine(line: LastLine): void;
	/** The last gap has been typed: this is the ride it asks for. */
	chosen(next: RideSetup): void;
	record(record: RideRecord): void;
	/** The browser took the picture away, or gave it back. */
	picture(state: "lost" | "back"): void;
}

/** Seconds of the last shot before the page comes up over it. */
const LAST_SHOT = { won: 4.4, caught: 2.7 };
/** The last word is written on the sky: how long it stands there when it is
 * whole, and how long the page waits for somebody who doesn't type it. */
const LAST_WORD = { stands: 5.4, waits: 16 };
/** Seconds after the page has come until its last words are read out. */
const READING = { won: 0.4, caught: 1.9 };
/** A breath between typing the last gap and the next ride. */
const NEXT_RIDE = 0.7;
/** How long somebody who was chosen may take to come. */
const COMING_MS = 15_000;
const LETTERS_A_WORD = 5;
/** The longest step of a frame. A slow computer plays slower, not jumpier. */
const LONGEST_STEP = 0.05;
const SHORTEST_STEP = 0.0005;
/** The extra frame drawn on a key moves the picture this much. */
const KEY_STEP = 0.004;
/** Events that reach the music by themselves. The rest come by way of the
 * picture, when they are seen. */
const ONLY_HEARD = new Set([
	"fork",
	"took",
	"move",
	"did",
	"land",
	"hop",
	"wrote",
	"quirk",
	"ground",
	"struck",
	"trait",
	"learnt",
]);

interface Later {
	at: number;
	run: () => void;
}

/** One visit to the page: rides, one after another, in the same world. */
export class Game {
	/** To read, not to change. */
	phase: Phase = "waiting";
	/** To read, not to change. */
	choose: Choose | null = null;
	private names: Names | null = null;
	/** When a name was typed whole whose rider isn't here yet. */
	private chosenAt: number | null = null;
	private later: Later[] = [];
	private next: RideSetup | null = null;
	private frame = 0;
	private last = 0;
	private paused = false;
	private lost = false;
	private held = false;
	private closed = false;
	/** Which ride was asked for last. */
	private request = 0;
	/** Seconds that a key has already moved the picture by. */
	private early = 0;
	private place = "";
	private roadNow = "";
	/** The last word, once somebody has begun to type it. */
	private sky = "";
	/** How often each word was said, of this ride. */
	private said: Record<string, number> = {};
	/** New ways to speak are explained. */
	private hasHints = true;
	/** Keys of this ride, for the corner. */
	private keys = { right: 0, wrong: 0 };
	private readonly sound = new RideSound();
	private readonly recorder = new RideRecorder();
	private readonly notices: NoticeBoard;
	private demonstration: Demonstration | null = null;

	constructor(
		readonly world: World,
		/** To read, not to change. */
		public brain: RideBrain,
		private readonly listener: Listener,
	) {
		world.canvas.addEventListener("webglcontextlost", this.onLost);
		world.canvas.addEventListener("webglcontextrestored", this.onRestored);
		world.stage.hear = (happening) => this.hear(happening);
		world.stage.acted = (blow) => this.sound.hear(blow);
		this.notices = new NoticeBoard((notice) => listener.notice(notice));
		this.take(brain);
		this.run();
	}

	/** Lays a ride and waits for its first letter. */
	async begin(setup: RideSetup) {
		if (!(await this.lay(setup))) return;
		this.enter("waiting");
		this.redraw();
		this.world.stands();
	}

	/** Lays a ride and asks who rides it. Whoever types is told to `names`. */
	async ask(setup: RideSetup, names: Names) {
		// until somebody is chosen, whoever went last time is on the road
		if (!(await this.lay(setup, names.usual.id))) return;
		// whoever is asked has keys
		this.demonstration = null;
		this.names = names;
		this.choose = this.world.ask(names, (title, text) =>
			this.listener.asking(title, text),
		);
		names.hear.add(() => this.hearName(names));
		this.sound.choosing();
		this.enter("choosing");
		this.choose.update(1 / 60);
		this.redraw();
		// whoever is being typed already comes first
		if (!names.typed) this.world.stands();
	}

	/** One letter or a space. False when there is nothing to type right now. */
	press(letter: string): boolean {
		if (this.paused || this.lost || this.next) return false;
		if (this.phase === "choosing") return false;
		if (this.isLastShot) return false;
		this.demonstration = null;
		this.wake();
		this.type(letter);
		// One more frame at once when there is time for it, so that the letter
		// answers sooner than the next screen refresh.
		if (this.world.quality.eager) {
			this.world.stage.update(KEY_STEP);
			this.early += KEY_STEP;
			this.world.draw();
		}
		return true;
	}

	/** Every letter goes through here, a person's or a script's. */
	type(letter: string) {
		if (this.phase === "waiting") this.enter("riding");
		const { stage } = this.world;
		this.recorder.key(letter, () => stage.key(letter));
		this.write();
		if (this.phase === "ended") this.showLastLine();
		else this.readOut();
		const { next } = this;
		if (next) this.after(NEXT_RIDE, () => this.listener.chosen(next));
	}

	/** Browsers allow sound after a key: call it on each. */
	wake() {
		this.sound.wake();
	}

	/** `isAway`: he is looking at something else. */
	pause(isAway = false) {
		if (!this.paused) {
			this.paused = true;
			this.standStill();
		}
		this.sound.wait(true, isAway);
	}

	resume() {
		if (!this.paused) return;
		this.paused = false;
		this.sound.wait(false);
		this.run();
	}

	/** What the player wants of all this. Seen and heard at once, also while the
	 * ride waits. `isAloud` is the site's own switch. */
	setOptions(options: Options, isAloud: boolean) {
		this.hasHints = options.words.hints;
		this.sound.set(isAloud, options.sound, options.picture.calm === "on");
		this.world.setOptions(options);
		this.redraw();
	}

	/** A little of one part of the sound, for whoever is changing it. */
	sample(bus: Bus) {
		this.sound.sample(bus);
	}

	/** Rides by itself until a key is pressed, for a device without keys. */
	demonstrate() {
		this.demonstration = createDemonstration();
	}

	/** What can be typed now: the road up to the next choice, or its words. */
	ahead(): string {
		const { options, textAhead } = this.brain;
		return options.length ? options.join(" or ") : textAhead;
	}

	/** Where I am, what is ahead and what I carry. */
	pockets(): Pockets | null {
		const { rogue } = this.brain;
		return rogue && pocketsOf(rogue);
	}

	/** How fast and how well this ride is typed. */
	pace(): Pace {
		const { right, wrong } = this.keys;
		const minutes = this.brain.ride.view().time / 60;
		return {
			wpm: Math.round(right / LETTERS_A_WORD / (minutes || 1)),
			accuracy: Math.round((100 * right) / Math.max(1, right + wrong)),
		};
	}

	resize() {
		this.world.fit();
		this.redraw();
	}

	/** Gives the clock to whoever calls `move`, for good: for tests. */
	hold() {
		this.held = true;
		cancelAnimationFrame(this.frame);
	}

	/** Leaves the page. The world is kept, so coming back is immediate. */
	close() {
		if (this.closed) return;
		this.closed = true;
		this.request++;
		this.leave();
		this.stopAsking();
		cancelAnimationFrame(this.frame);
		this.paused = true;
		const { canvas, stage } = this.world;
		canvas.removeEventListener("webglcontextlost", this.onLost);
		canvas.removeEventListener("webglcontextrestored", this.onRestored);
		stage.hear = () => {};
		stage.acted = () => {};
		canvas.remove();
		this.sound.close();
	}

	/** Keeps what was typed of a ride that is given up. */
	leave() {
		const record = this.recorder.end("left");
		if (record) this.listener.record(record);
	}

	/** Time goes by. Nothing is drawn. */
	move(seconds: number) {
		// The camera works out speeds, so a step must take some time.
		if (seconds < SHORTEST_STEP) return;
		if (this.phase === "choosing") return this.moveQuestion(seconds);
		const { stage } = this.world;
		if (this.demonstration) this.demonstrateFor(seconds);
		// a key may have been drawn already, and that was a part of this time
		const early = Math.min(this.early, seconds - SHORTEST_STEP);
		this.early -= early;
		stage.update(seconds - early);
		// whoever was chosen is still on the way over to the road
		if (this.choose && !this.choose.after(seconds)) this.choose = null;
		this.notices.tick(seconds, this.brain.rogue, stage.priced);
		const shot = stage.director.id;
		this.recorder.look(shot === "choice" || shot === "fork");
		const due = this.later.filter(({ at }) => at <= stage.clock);
		if (!due.length) return;
		this.later = this.later.filter(({ at }) => at > stage.clock);
		for (const { run } of due) run();
	}

	/** False when another ride was asked for before whoever rides this one had
	 * come, or the page was left. */
	private async lay(
		setup: RideSetup,
		rider = idOfRule(setup.hero),
	): Promise<boolean> {
		const request = ++this.request;
		this.leave();
		this.stopAsking();
		const told = this.world.takeLaid(this.brain, rider);
		await this.world.ride(rider);
		if (request !== this.request) return false;
		const brain = told ? this.brain : new RideBrain(setup, this.brain.stays);
		this.later = [];
		this.next = null;
		this.place = "";
		this.notices.clear();
		if (told) for (const happening of told) this.hear(happening);
		else this.world.stage.start(brain);
		this.take(brain);
		this.world.invite(brain.company);
		this.sound.restart(setup.hero ?? "", brain.view().place);
		return true;
	}

	/** It is decided, and there is nothing to type until the page has come. */
	private get isLastShot() {
		const { over } = this.world.stage.view;
		return !!over && this.phase !== "ended" && !this.brain.finishing;
	}

	private get runNumber() {
		return (this.brain.setup.saved?.runs ?? 0) + 1;
	}

	// ---- who

	private moveQuestion(seconds: number) {
		const { choose, names } = this;
		if (!choose || !names) return;
		choose.update(seconds);
		if (!names.who) return;
		const { id, rule } = names.who;
		if (!choose.ready) {
			if (!names.done) return;
			this.chosenAt ??= performance.now();
			if (performance.now() - this.chosenAt > COMING_MS) this.goWithout(rule);
			return;
		}
		this.names = null;
		this.brain.become(rule as HeroId);
		this.world.chosen(id);
		choose.go();
		this.sound.chosen(rule);
		this.listener.goes(rule as HeroId);
		// begun again, now that it is known whose ride it is
		this.recorder.begin(this.brain, this.runNumber, this.world.quality.level);
		this.enter("waiting");
		this.world.stands();
	}

	/** Whoever was chosen doesn't come over by himself, so the ride begins where
	 * the road does, on his rules, with whoever is here to be seen. */
	private goWithout(rule: string) {
		const hero = rule as HeroId;
		this.listener.goes(hero);
		void this.begin({ ...this.brain.setup, hero });
	}

	private hearName(names: Names) {
		if (names === this.names && names.who) {
			this.sound.named(names.who.id, names.typed);
		}
	}

	private stopAsking() {
		this.chosenAt = null;
		this.choose?.leave();
		this.choose = null;
		this.names = null;
	}

	// ---- the ride

	private take(brain: RideBrain) {
		this.brain = brain;
		this.said = {};
		this.keys = { right: 0, wrong: 0 };
		this.recorder.begin(brain, this.runNumber, this.world.quality.level);
		brain.told = (event) => this.listen(brain, event);
		this.roadNow = "";
		this.readOut();
	}

	/** Every event of the ride, at once. */
	private listen(brain: RideBrain, event: Event) {
		const { ride } = brain;
		const record = this.recorder.hear(event);
		if (ONLY_HEARD.has(event.kind)) this.sound.hear(event as Heard);
		switch (event.kind) {
			case "key":
				this.keys[event.good ? "right" : "wrong"]++;
				break;
			case "said":
				if (event.axis) {
					this.said[event.word] = (this.said[event.word] ?? 0) + 1;
				}
				break;
			case "idea":
				this.world.stage.idea(event.id, event.line);
				break;
			case "learnt": {
				const { say, text } = UPGRADES[event.up];
				if (this.hasHints) this.notices.say(say, text);
				break;
			}
			case "over":
				this.listener.ending(this.endingOf(brain, event.won));
				break;
			case "again":
				this.next = { ...event.setup, hero: brain.setup.hero };
				break;
		}
		const next = company(ride, event);
		if (next) this.world.invite(next.fetch);
		if (record) this.listener.record(record);
	}

	private endingOf({ ride, rogue, setup }: RideBrain, won: boolean): Ending {
		const { said } = this;
		return {
			won,
			page: ride.page(),
			before: setup.saved ?? newSaved(),
			after: ride.saved(),
			friend: ride.friendPage(),
			hero: setup.hero,
			// today's page is the same for everybody, so it opens nothing
			run: setup.mode === "daily" ? null : (rogue?.run ?? null),
			said,
			pressure: setup.pressure,
		};
	}

	/** The last word of a ride that got away is written on the sky. */
	private write() {
		const { finale } = this.world.stage;
		const { lastWord } = this.brain;
		if (!finale) return;
		if (lastWord) {
			this.sky = lastWord.text;
			finale.said(lastWord.text, lastWord.typed);
			this.sound.wrote(lastWord.text, lastWord.typed);
		} else if (this.sky) {
			finale.said(this.sky, this.sky.length);
			this.sound.wrote(this.sky, this.sky.length);
		}
	}

	private showLastLine() {
		this.listener.lastLine(this.brain.lastLine());
	}

	/** What happened, when it is seen to happen. */
	private hear(happening: Happening) {
		this.sound.hear(happening);
		if (happening.kind === "place") this.arrive(happening.id);
		if (happening.kind !== "over") return;
		const { won } = happening;
		if (won && this.world.stage.finale) this.waitForLastWord();
		else {
			this.after(won ? LAST_SHOT.won : LAST_SHOT.caught, () => this.end(won));
		}
	}

	private waitForLastWord() {
		const { finale } = this.world.stage;
		if (!finale) return this.end(true);
		const { whole, age } = finale;
		const isRead = whole > LAST_WORD.stands;
		if (isRead || (whole < 0 && age > LAST_WORD.waits)) return this.end(true);
		this.after(0, () => this.waitForLastWord());
	}

	private end(won: boolean) {
		this.sky = "";
		this.enter("ended");
		this.showLastLine();
		const { ride } = this.brain;
		const text = ride.page()?.text ?? ride.sentence();
		this.after(won ? READING.won : READING.caught, () =>
			this.sound.read(text.at(-1) ?? "", won),
		);
	}

	private arrive(id: string) {
		if (id === this.place) return;
		this.place = id;
		if (id in PLACES) {
			const { name } = PLACES[id as PlaceId];
			const { stage } = this.world;
			this.notices.sayWhen(() => stage.quiet, name, CARDS[id]);
		}
	}

	/** Says the road once for each stretch of it, and not at every letter. */
	private readOut() {
		const { options, textAhead } = this.brain;
		const words = options.length ? options.join(", ") : textAhead.trim();
		if (!words || this.roadNow.endsWith(words)) return;
		this.roadNow = words;
		const { beside } = this.brain;
		const lanes = beside.length ? `. Beside it: ${beside.join("; ")}` : "";
		this.listener.road(words + lanes);
	}

	private after(seconds: number, run: () => void) {
		this.later.push({ at: this.world.stage.clock + seconds, run });
	}

	private demonstrateFor(seconds: number) {
		if (this.next || this.isLastShot) return;
		const letter = this.demonstration?.next(seconds, this.brain);
		if (letter) this.type(letter);
	}

	// ---- the picture

	private enter(phase: Phase) {
		if (this.phase === phase) return;
		this.phase = phase;
		this.listener.phase(phase);
	}

	private run() {
		if (this.closed || this.paused || this.lost || this.held) return;
		this.last = performance.now();
		const tick = (now: number) => {
			this.frame = requestAnimationFrame(tick);
			// after a stall the first frame can say a time from before it
			const elapsed = Math.max(0, now - this.last);
			this.last = Math.max(this.last, now);
			const seconds = Math.min(LONGEST_STEP, elapsed / 1000);
			this.world.paced(elapsed);
			this.move(seconds);
			this.world.drawInTime();
			this.playOn(seconds);
		};
		cancelAnimationFrame(this.frame);
		this.frame = requestAnimationFrame(tick);
	}

	private playOn(seconds: number) {
		const { ride, danger, rogue } = this.brain;
		const { ears } = this.world.stage;
		this.sound.advance(seconds, danger, { ...ride.view(), ears }, rogue);
	}

	/** Nothing moves, and the picture stays. */
	private standStill() {
		this.last = performance.now();
		const look = (now: number) => {
			this.frame = requestAnimationFrame(look);
			if (!this.lost) this.world.mend();
			const elapsed = Math.max(0, now - this.last);
			this.last = Math.max(this.last, now);
			this.playOn(Math.min(LONGEST_STEP, elapsed / 1000));
		};
		cancelAnimationFrame(this.frame);
		this.frame = requestAnimationFrame(look);
	}

	private redraw() {
		if (!this.lost) this.world.draw();
	}

	private onLost = (event: globalThis.Event) => {
		// Without this the browser never gives the picture back.
		event.preventDefault();
		this.lost = true;
		cancelAnimationFrame(this.frame);
		this.sound.wait(true, true);
		this.listener.picture("lost");
	};

	private onRestored = () => {
		const back = () => {
			this.lost = false;
			this.sound.wait(this.paused);
			this.listener.picture("back");
			this.run();
		};
		// when it fails the page goes on offering to open everything again
		this.world.restore().then(back, console.warn);
	};
}
