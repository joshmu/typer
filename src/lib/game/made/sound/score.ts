// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The music of Come True, and when everything else sounds.
 *
 * The player is the drummer. Nothing here keeps time but the hands: every key
 * strikes something, the first letter of a word strikes the largest, the space
 * bar turns the chord.
 * - A clean run brings in one more layer at a time. A mistake takes one away. A
 * pause leaves a hole.
 * - The key note of every place is never in the player's music. It belongs to
 * the end: it comes in under everything as the end comes nearer, in four steps,
 * and when the end speaks it speaks a sentence that is over, and comes home to
 * it.
 * - His tune and the end's are the same sentence (`themes.ts`). He is given the
 * last note of it once, at "my name".
 * - A word that comes true: 0.24 s with nothing in it, then the biggest sound
 * there is, in the frame in which the picture burns.
 */

import { Band, SCORES } from "./band";
import { HEAVY, NOW, WHO } from "./bodies";
import {
	Engine,
	type Group,
	type Options,
	type Play,
	type Slot,
	type SoundOptions,
	type Voice,
} from "./engine";
import { type Ask, Foley } from "./foley";
import type { InstrumentName } from "./notes";
import { baseOf, stepOf } from "./notes";
import {
	type Axis,
	clamp,
	damp,
	type Happening,
	lerp,
	Rng,
	type Score,
} from "./outside";
import {
	above,
	along,
	BENT,
	type Chord,
	near,
	PLACES,
	type Place,
	placeOf,
	roomOf,
} from "./places";
import {
	COLOURS,
	type Colour,
	colourOf,
	HIS,
	HOME,
	ITS,
	TIME,
	TUTTI,
} from "./themes";
import { SYLLABLES, TAKES } from "./voice";

export type { Options, SoundOptions } from "./engine";

/**
 * Seconds from a word to the frame in which the light comes up behind its thing
 * (`stage/lamp.ts`). In a calm picture there is no such frame, and the sound
 * keeps its place.
 */
export const BURST = 0.24;
/**
 * From how much danger each of the four steps begins. A step is only left again
 * a little below where it began.
 */
export const STEPS = [0.15, 0.36, 0.57, 0.78];
const BACK = 0.05;
/** Clean letters it takes to bring in the next layer. */
export const LAYERS = [9, 17, 28, 44];
/**
 * Which event of the game this hears. Whatever it doesn't know it lets pass.
 */
type Loose = {
	kind: string;
	what?: string;
	how?: string;
	thing?: string;
	word?: string;
	k?: number;
	gain?: number;
	move?: string;
	hero?: string;
	place?: string;
	letters?: number;
	from?: unknown;
	to?: unknown;
	text?: string;
	n?: number;
	won?: boolean;
	id?: string;
	who?: string;
	path?: unknown;
	paths?: { place?: string }[];
	x?: number;
	far?: number;
	back?: boolean;
};
export type Heard = Happening | Loose;
interface Where {
	x: number;
	far: number;
	back?: boolean;
}
interface Someone {
	noun: string;
	size?: number;
	heat?: number;
	noise?: number;
	heart?: number;
	body?: number;
	water?: number;
}
/**
 * `view()` of the rules, or any part of it, and `ears` of the stage. Read once
 * a frame.
 */
export interface Look {
	going?: {
		move: string;
		power: number;
		risk: number;
		along?: number;
		through?: number;
		count?: number;
	} | null;
	quirk?: { place: string; power: number; risk: number; count: number } | null;
	hero?: { id: string; power: number } | null;
	/** `boss: end` and the like. */
	scene?: string;
	/** He stands before a gap and has not begun. */
	choosing?: boolean;
	ahead?: Someone[];
	behind?: Someone[];
	under?: Someone | null;
	ears?: {
		giant: (Where & { who: string; tall: number }) | null;
		end: Where | null;
		me?: Where;
	} | null;
}
export interface Settings extends Options {
	/**
	 * Two kinds of music were tried. `band`: it plays in bars, and its pulse
	 * leans towards the hands. `free`: long lines that turn when a word does, and
	 * no pulse but the hands.
	 */
	music?: "band" | "free";
	/**
	 * Two ways of being driven were tried. `hands`: the keys strike everything.
	 * `wheel`: a pulse is learnt from the hands and runs by itself.
	 */
	drive?: "hands" | "wheel";
	/**
	 * Two voices for the end were heard against each other by a listening model,
	 * in both orders. `reader`: somebody speaks, low, with his mouth nearly shut;
	 * heard as organic and menacing. `page`: lips and one low string; heard as
	 * grunting, which was silly. (A third, stone dragged on one note, was heard
	 * once, as babble, and is gone.)
	 */
	end?: "reader" | "page";
}

const WORD: Record<Axis, [plus: string, minus: string]> = {
	size: ["enormous", "tiny"],
	heat: ["burning", "frozen"],
	noise: ["loud", "asleep"],
	heart: ["kind", "hungry"],
	body: ["iron", "paper"],
	water: ["wet", "dry"],
};
/** These are not violent, and have to be heard all the same. */
const LIFT: Record<string, number> = {
	tiny: 1.25,
	asleep: 1.35,
	kind: 1.2,
	paper: 1.2,
	iron: 1.12,
	wet: 1.1,
	dry: 1.35,
	hungry: 1.1,
};
/** Links of a chain, by what they do. */
const DEED: Record<string, string> = {
	steam: "steam",
	ice: "chill",
	ash: "ash",
	mush: "mush",
	catch: "catch",
	melt: "melt",
	chill: "chill",
	wake: "wake",
	rouse: "wake",
	eat: "eat",
	shatter: "shatter",
	"takes after": "eat",
	drown: "mush",
	crack: "shatter",
	wave: "melt",
	snow: "ash",
	drift: "further",
	glad: "further",
	flees: "further",
	calm: "further",
};
/** What it is when a unit of a way goes wrong. */
const FAILS = new Set(
	"short slip clip spill sag buck gulp gasp dip bump bounce wobble fall held behind".split(
		" ",
	),
);
const BIG = new Set("short spill gasp fly wall under through".split(" "));
/** How something is met: over it, on it, by it. */
const GOES_BY = new Set(
	"pass step nip hop tiptoe squeeze ring warm".split(" "),
);
const TAKES_OF: Record<string, number> = {
	low: 5,
	mid: 6,
	hi: 6,
	edge: 4,
	fill: 3,
	top: 4,
	big: 2,
}; /** A drum is the ground being struck. Where there is less ground there is less drum, and in the air there is hardly any. */
const LEFT = "qwertasdfgzxcvb";
const GROUND: Record<string, number> = {
	glide: 0.2,
	dive: 0.32,
	swing: 0.3,
	turn: 0.55,
	swim: 0.75,
	slide: 0.45,
	climb: 0.55,
	ride: 0.7,
	leap: 0.85,
	break: 1.1,
};
/** How many there are of each thing the band strikes. */
const GEARS: Record<string, number> = {
	boom: 3,
	row: 5,
	hand: 5,
	clang: 3,
	tick: 5,
};
const DRUM = [1, 0.93, 0.79, 0.7, 0.6];
/** How strong each thing is, beside a key. */
const MIX = {
	crunch: 0.42,
	key: 0.17,
	first: 0.3,
	space: 0.3,
	clean: 0.4,
	last: 0.45,
	blow: 0.82,
	grip: 0.36,
	act: 0.52,
	near: 0.36,
	pass: 0.62,
	step: 0.66,
	stir: 0.32,
	way: 0.46,
	loop: 0.13,
	bed: 0.3,
	move: 0.24,
	seldom: 0.4,
	ui: 0.5,
	deed: 0.65,
	quirk: 0.95,
};
/** What is heard on the way into a place. */
const DOOR: Record<string, [string, number]> = {
	harbour: ["quirk harbour wave", 0.26],
	library: ["ui page", 1.4],
	circus: ["quirk circus gape", 0.4],
	winter: ["quirk winter wind", 0.55],
	mirror: ["quirk mirror fold", 0.5],
	valley: ["quirk valley answer", 0.5],
	last: ["quirk last tear", 0.45],
	field: ["quirk field wire", 0.5],
};
/**
 * The blocks of the road are larger than what was recorded: so many half tones.
 */
const DEEPER = -3.5;
const vowels = (w: string) =>
	Math.max(
		1,
		(
			w
				.toLowerCase()
				.replace(/e$/, "")
				.match(/[aeiouy]+/g) ?? []
		).length,
	);
/**
 * The word that is truest of somebody. What he is made of goes before how large
 * he is.
 */
const truest = (t: Someone | null | undefined): string => {
	if (!t) {
		return "";
	}
	for (const a of [
		"body",
		"heat",
		"water",
		"noise",
		"heart",
		"size",
	] as const) {
		const v = t[a] ?? 0;
		if (Math.abs(v) >= 1) {
			return WORD[a][v > 0 ? 0 : 1];
		}
	}
	return "";
};

export class ComeTrueScore implements Score {
	private e!: Engine;
	private f!: Foley;
	private band!: Band;
	private rng = new Rng(11);
	private place: Place = placeOf("field");
	private id = "field";
	private before = "field";
	private chord: Chord = this.place.chords[0];
	private started = false;
	private over = false;
	private won = false;
	private scene: "play" | "choose" | "read" = "play";
	private hero = "";
	private look_: Look = {};
	private opts: SoundOptions = {};
	private paused = false;
	// the hands
	private idle = 0;
	private gait = 0.17;
	private keyAt = -9;
	private word = 0;
	private words = 0;
	private i = 0;
	private open = true;
	private lastCh = "";
	private letters = 0;
	private wordFrom = 0;
	private mel = 60;
	private last = 60;
	private figure = [-1, -2, -1];
	private ringing: Voice[] = [];
	private ghosts: (Voice | null)[] = [];
	private past: number[] = [];
	private held = new Map<number, { v: Voice | null; at: number }>();
	private bent = 0;
	private quickly = 0;
	/** How many layers are in, and how many clean letters towards the next. */
	layer = 0;
	private clean = 0;
	private hole = false;
	private takes = 0;
	private line: Voice | null = null;
	// the end
	private fear = 0;
	private fearTo = 0;
	/** 0 to 4. */
	step = 0;
	private stepAt = -9;
	private spokeAt = -9;
	private heldFor = 0;
	private spoken = 0;
	private endCoat = "";
	// what is going on
	private quietTill = 0;
	private burstAt = -9;
	private saidAt = -9;
	private chained = -9;
	private greatAt = -99;
	private coat: { word: string; left: number } | null = null;
	private breath = { at: 0, stage: 0, noise: 0, v: null as Voice | null };
	private awake_ = false;
	private bite = 0;
	private reading: {
		syl: { t: number; m: number; k: number; g: number }[];
		from: number;
	} | null = null;
	private wheel = { next: 0, period: 0.17, n: 0, till: 0 };
	private waiting: { h: Heard; at: number } | null = null;
	private nearAt = 0;
	private seldomAt = 0;
	private stood = "";
	private boss = "";
	private asked = false;
	private lastWord = { text: "", n: 0, whole: false, at: 0 };
	private uiAt = -9;
	private passed = -9;
	private crawl = 0;
	/**
	 * The picture says when a blow lands (`act`). Then `met` leaves the blow to
	 * it.
	 */
	acts = false;
	constructor(private readonly o: Settings = {}) {
		this.opts = o.sound ?? {};
	}

	// ---------------------------------------------------------------- from
	// outside
	/**
	 * The speed is only a first guess: from the first word on the hands say it
	 * themselves.
	 */
	start(ctx: BaseAudioContext, bpm = 96): void {
		if (this.started) {
			this.e?.stop();
		}
		this.e = new Engine(ctx, { ...this.o, sound: this.opts });
		this.started = true;
		this.over = this.won = this.paused = false;
		this.scene = "play";
		this.rng = new Rng(11);
		this.f = new Foley(this.e, new Rng(23));
		this.band = new Band(
			this.e,
			new Rng(31),
			(n, m, o) => this.note(n, m, o),
			GEARS,
		);
		this.idle = 0;
		this.gait = clamp(60 / Math.max(30, bpm) / 4, 0.1, 0.32);
		this.keyAt =
			this.stepAt =
			this.spokeAt =
			this.burstAt =
			this.saidAt =
			this.chained =
			this.uiAt =
			this.passed =
				-9;
		this.greatAt = -99;
		this.word =
			this.words =
			this.i =
			this.letters =
			this.layer =
			this.clean =
			this.step =
			this.spoken =
			this.bent =
			this.bite =
			this.takes =
			this.quickly =
				0;
		this.fear =
			this.fearTo =
			this.heldFor =
			this.quietTill =
			this.nearAt =
			this.seldomAt =
				0;
		this.open = true;
		this.hole = this.awake_ = this.asked = false;
		this.lastCh = this.stood = this.boss = "";
		this.past = [];
		this.ringing = [];
		this.tails = [];
		this.ghosts = [];
		this.held.clear();
		this.coat = null;
		this.endCoat = "";
		this.reading = null;
		this.later = [];
		this.look_ = {};
		this.line = null;
		this.lastWord = { text: "", n: 0, whole: false, at: 0 };
		this.breath = { at: 0.4, stage: 0, noise: 0, v: null };
		this.id = "";
		this.enter("field", true);
		if (!(ctx instanceof OfflineAudioContext)) {
			const c = ctx as AudioContext;
			const go = () => {
				if (c.state !== "running" || !this.started) {
					return;
				}
				c.removeEventListener("statechange", go);
				const w = this.waiting;
				this.waiting = null;
				if (w && performance.now() - w.at < 250) {
					this.hear(w.h);
				}
			};
			c.addEventListener("statechange", go);
			if (typeof document !== "undefined" && !this.watching) {
				this.watching = true;
				document.addEventListener("visibilitychange", () => this.seen());
			}
		}
	}
	private watching = false;
	private vol = 1;
	private seen() {
		if (this.started) {
			this.e.volume(document.hidden && !this.opts.away ? 0 : this.vol);
		}
	}
	stop(): void {
		if (!this.started) {
			return;
		}
		this.started = false;
		this.e.stop();
	}
	volume(v: number) {
		this.vol = v;
		if (this.started) {
			this.e.volume(v);
		}
	}
	/**
	 * What stands in the settings (`briefs/release/SETTINGS.md`). Heard at once,
	 * also while the ride stands still.
	 */
	options(o: SoundOptions) {
		this.opts = { ...o };
		if (this.started) {
			this.e.options(this.opts);
		}
	}
	/** A short example of what a slider moves. */
	sample(what: Group): void {
		if (!this.started || !this.e.awake) {
			return;
		}
		const now = this.e.now;
		if (now - this.uiAt < 0.12) {
			return;
		}
		this.uiAt = now;
		const p = this.place;
		if (what === "music") {
			this.e.hush("tutti", 0.1);
			this.sing(colourOf(this.hero), 0.03, { n: 2, beat: 0.2, bus: "tutti" });
			[0, 1, 2].forEach((i) => {
				this.note(
					"metal",
					along(
						p.chords[0],
						p.tonic,
						near(p.chords[0], p.tonic, p.tonic - 5),
						i,
					),
					{ bus: "tutti", gain: 0.16, len: 1, pan: i - 1 },
				);
			});
			this.e.play(`gear ${this.id} boom 0`, { bus: "drums", gain: 0.8 });
		} else if (what === "keys") {
			for (let i = 0; i < 4; i++) {
				this.f.play(
					`key ${this.id} ${i === 0 ? "first" : i % 2 ? "left" : "right"}`,
					{ gain: MIX.key, when: i * 0.13 },
				);
			}
		} else if (what === "world") {
			this.f.play("step large", { gain: MIX.step, distance: 5, pan: 0.4 });
			this.f.play("word iron coat", {
				gain: 0.6,
				distance: 5,
				pan: 0.4,
				when: 0.1,
			});
		} else {
			const s = this.f.like(`air ${this.id} seldom`)[0];
			if (s) {
				this.f.play(s.name, { gain: MIX.seldom * 1.4, distance: 4, pan: 0.5 });
			} else {
				this.f.play(`air ${this.id} bed`, { gain: 0.6, len: 1.2, up: 0.2 });
			}
		}
	}
	get stats() {
		return {
			...this.e.stats,
			...this.e.bank.stats,
			waiting: this.e.bank.waiting,
		};
	}
	/** 0 safe, 1 caught. */
	danger(k: number): void {
		this.fearTo = clamp(k, 0, 1);
	}
	/**
	 * What the rules say about how I am going, once a frame. All of it may be
	 * left out.
	 */
	look(v: Look): void {
		this.look_ = v;
		if (this.started) {
			for (const t of v.ahead ?? []) {
				if (!this.told.has(t.noun)) {
					this.told.add(t.noun);
					void this.e.bank.pack(`beast ${NOW[t.noun] ?? t.noun}`);
				}
			}
		}
		if (v.hero && !this.named) {
			this.hero = WHO[v.hero.id] ?? v.hero.id;
		}
	}
	private named = false;
	/** Whom we have heard of. */
	private told = new Set<string>();
	/** Who travels: a rider's name, or what the rules call him. */
	who(id: string): void {
		this.named = !!id;
		this.hero = WHO[id] ?? id;
		if (this.started) {
			this.f.want([`ride ${this.hero} stir`, `ride ${this.hero} turn`]);
			const c = colourOf(this.hero);
			this.band.colour = c;
			void this.e.bank.pack(`hero ${c.on}`);
			this.e.bank.want(
				this.notesOf(
					c.on,
					this.place.tonic + c.at + 7,
					this.place.tonic + c.at + 17,
				),
			);
		}
	}
	/** Everything stands still. The place goes on breathing, a long way off. */
	pause(on: boolean): void {
		if (!this.started || on === this.paused) {
			return;
		}
		this.paused = on;
		this.f.play(on ? "ui pause" : "ui on", { gain: MIX.ui });
		if (on) {
			this.e.set("music", 0.25, 0.4);
			this.e.set("low", 0, 0.3);
			this.e.set("body", 0.5, 0.4);
			this.e.cover(700, 0.2);
		} else {
			this.e.set("music", 1, 0.3);
			this.e.set("low", 1, 0.3);
			this.e.set("body", 1, 0.2);
			this.e.cover(this.lidOf(), 0.1);
		}
	}
	/**
	 * Small things that are touched: `look choose back pause on page find comma
	 * spend trade unlock fork took map wrote`.
	 */
	ui(what: string, gain = 1): void {
		if (!this.started) {
			return;
		}
		this.f.play(`ui ${what}`, { gain: MIX.ui * gain });
		if (what === "unlock") {
			this.sing(colourOf(this.hero), 0.25, { n: 4 });
		}
		if (what === "find") {
			this.rise(3, 0.12);
		}
	}

	advance(dt: number): void {
		if (!this.started) {
			return;
		}
		this.idle += dt;
		const e = this.e;
		e.bank.pump();
		e.tick();
		const now = e.now;
		if (!e.roomed) {
			e.enter(this.id, this.place.wet, this.place.echo ?? 0);
		}
		if (this.later.length) {
			this.catchUp(now);
		}
		this.fear = damp(
			this.fear,
			this.over ? 0 : this.fearTo,
			this.fearTo > this.fear ? 4 : 2.2,
			dt,
		);
		if (!this.paused) {
			this.heldFor = Math.max(0, this.heldFor - dt);
		}
		if (this.reading) {
			this.read_(now);
			return;
		}
		if (this.over || this.scene === "choose") {
			this.air(now);
			return;
		}
		this.air(now);
		if (this.paused) {
			return;
		}
		this.stepping(now);
		this.travel();
		this.stands(now);
		this.bossed(now);
		if (this.id === "nursery") {
			this.sleeper(now, dt);
		}
		if (this.o.drive === "wheel") {
			this.turning(now);
		}
		if (this.beats) {
			this.band.advance(dt, {
				cps: 1 / this.gait,
				idle: this.idle,
				level: this.layer,
				step: this.heldFor > 0 ? 0 : this.step,
				quiet: this.quietBand,
				hold: !!this.look_.choosing && this.idle > 0.25,
			});
		}
		// before a choice, and in a pause: the music steps out of the way, and
		// whatever is there can be heard
		const asked = !!this.look_.choosing;
		if (asked !== this.asked) {
			this.asked = asked;
			if (asked && now > this.quietTill && this.words > 1) {
				e.set("music", 0.4, 0.5);
				e.set("low", 0.4, 0.5);
			} else if (!asked && !this.hole) {
				e.set("music", 1, 0.4);
				e.set("low", 1, 0.3);
			}
		}
		const long = Math.max(0.5, this.gait * 2.6);
		if (!this.hole && this.idle > long && this.words > 0) {
			this.hole = true;
			if (!this.beats) {
				e.set("music", 0.3, 0.8);
			}
			e.fade(this.line, 0.5);
		}
		if (now > this.quietTill) {
			this.speaks(now);
		}
	}

	hear(h: Heard): void {
		if (!this.started) {
			return;
		}
		if (!this.e.awake) {
			if (h.kind === "key") {
				this.waiting = { h, at: performance.now() };
			} else if (h.kind === "place") {
				this.enter((h as { id: string }).id);
			}
			return;
		}
		if (h.kind === "over") {
			if (!this.over) {
				this.over = true;
				this.coat = null;
				this.won = !!(h as { won: boolean }).won;
				if (this.won) {
					this.win();
				} else {
					this.lose();
				}
			}
			return;
		}
		const x = h as Loose;
		if (h.kind === "key") {
			const k = h as Extract<Happening, { kind: "key" }>;
			if (this.over || this.scene !== "play") {
				this.tap(k.good);
				return;
			}
			if (k.good) {
				this.good(k.ch);
			} else {
				this.wrong();
			}
			return;
		}
		if (h.kind === "last") {
			this.lastly(x.text ?? "", x.n ?? 0);
			return;
		}
		if (h.kind === "read") {
			this.read(x.text ?? "", !!x.won);
			return;
		}
		if (h.kind === "choose") {
			this.choosing(x.who ?? x.id ?? "", x.n);
			return;
		}
		if (h.kind === "ui") {
			this.ui(x.what ?? "look");
			return;
		}
		if (this.over) {
			return;
		}
		switch (h.kind) {
			case "said": {
				const s = h as Extract<Happening, { kind: "said" }>;
				this.said(s.axis, s.dir, s.of);
				break;
			}
			case "chain": {
				const s = h as Extract<Happening, { kind: "chain" }>;
				this.link(s.what, s.depth, s.a === "end" || s.b === "end", s.a);
				break;
			}
			case "met": {
				const s = h as Extract<Happening, { kind: "met" }>;
				this.met(s.how, s.thing, s.letters);
				break;
			}
			case "held":
				this.holds((h as { letters: number }).letters);
				break;
			case "place":
				this.enter((h as { id: string }).id);
				break;
			case "hurt":
				this.hurt();
				break;
			case "act":
				this.lands(x);
				break;
			case "did":
				this.did(
					x.move ?? this.look_.going?.move ?? "run",
					x.what ?? "",
					x.k ?? 0.5,
					x.gain ?? 0,
				);
				break;
			case "move":
				if (x.move !== "run") {
					this.f.play(this.hero ? `ride ${this.hero} turn` : "way leap do", {
						gain: MIX.way,
					});
					this.wantWay(x.move ?? "");
				}
				break;
			case "land":
				this.f.play(`way ${this.look_.going?.move ?? "leap"} land`, {
					gain: MIX.way * 1.2,
				});
				this.e.play(`gear ${this.id} boom 2`, { bus: "drums", gain: 0.6 });
				break;
			case "hop": {
				const far = Number(x.to) - Number(x.from);
				this.f.play("lane hop", {
					gain: MIX.way,
					pan: clamp(far * 0.4, -0.6, 0.6),
				});
				if (this.hero) {
					this.f.play(`ride ${this.hero} turn`, {
						gain: 0.35,
						pan: clamp(far * 0.3, -0.5, 0.5),
						when: 0.05,
					});
				}
				break;
			}
			case "fork": {
				for (const q of x.paths ?? []) {
					if (q.place) {
						this.expect(q.place);
					}
				}
				this.f.play("ui fork", { gain: MIX.ui * 0.35, pitch: -3 });
				const m = near(this.chord, this.place.tonic, this.place.tonic + 7);
				[0, 2, 4].forEach((n, i) => {
					this.note("metal", along(this.chord, this.place.tonic, m, n), {
						gain: 0.05,
						in: 0.02 + i * 0.12,
						pan: (i - 1) * 0.8,
						len: 1.8,
						up: 0.3,
					});
				});
				break;
			}
			case "took":
				this.f.play("ui took", { gain: MIX.ui * 0.22, pitch: -5 });
				this.e.play(`gear ${this.id} boom 2`, { bus: "drums", gain: 0.6 });
				break;
			case "wrote":
				this.f.play("ui wrote", { gain: MIX.ui * 0.2, pitch: -4 });
				break;
			case "ground":
				this.f.play("deed further", { gain: 0.3, pitch: -4, distance: 6 });
				break;
			case "struck":
				this.f.play("deed shut", {
					gain: 0.4,
					pitch: 5,
					pan: 0.3,
					distance: 3,
				});
				break;
			case "quirk":
				this.quirk(x.what ?? "", x.k ?? 0.5);
				break;
			case "trait":
				if (x.what === "lost" || x.what === "saved") {
					this.stir(1.4);
				}
				break;
			case "learnt":
				this.rise(3, 0.16);
				break;
		}
	}

	// ---------------------------------------------------------------- the hands
	/**
	 * Something close is played if the very sound has not been made yet: a key
	 * waits for nothing.
	 */
	private note(name: InstrumentName, midi: number, o: Play = {}) {
		const st = stepOf(name);
		let base = baseOf(name, midi);
		const b = this.e.bank;
		if (!b.has(`note ${name} ${base}`)) {
			for (const d of [st, -st, 2 * st, -2 * st, 3 * st, -3 * st]) {
				if (b.has(`note ${name} ${base + d}`)) {
					b.want([`note ${name} ${base}`], true);
					base += d;
					break;
				}
			}
		}
		return this.e.play(`note ${name} ${base}`, {
			...o,
			midi,
			rate: 2 ** ((midi - base) / 12) * (o.rate ?? 1),
		});
	}
	private notesOf(n: InstrumentName, lo: number, hi: number) {
		const a = new Set<string>();
		for (let m = lo; m <= hi; m++) {
			a.add(`note ${n} ${baseOf(n, m)}`);
		}
		return [...a];
	}
	private drum(which: string, gain: number, o: Play = {}) {
		const n = TAKES_OF[which] ?? 1;
		const k = this.rng.int(n);
		const b = this.e.bank;
		const deep = which === "low" || which === "big";
		/*
		 * the largest are low enough: any further and nobody hears them, or hears
		 * them late
		 */
		const rate =
			(deep ? 1 - (1 - DRUM[this.step]) * 0.5 : DRUM[this.step]) *
			this.rng.range(0.97, 1.03);
		const ground = GROUND[this.look_.going?.move ?? "run"] ?? 1;
		let name = `kit ${this.id} ${which} ${k}`;
		if (!b.has(name)) {
			for (let i = 1; i < n; i++) {
				if (b.has(`kit ${this.id} ${which} ${(k + i) % n}`)) {
					name = `kit ${this.id} ${which} ${(k + i) % n}`;
					break;
				}
			}
			if (!b.has(name) && b.has(`kit ${this.before} ${which} 0`)) {
				name = `kit ${this.before} ${which} 0`;
			}
		}
		return this.e.play(name, {
			bus: "drums",
			gain:
				gain *
				this.place.mix.drum *
				(which === "edge" ? Math.max(0.75, ground) : ground),
			rate,
			...o,
		});
	}
	/**
	 * Every key brings down what is left of the one before it, more so the faster
	 * he is; but the first eighth of a second of a stone is the stone, and is
	 * never touched. Three tails, and no more.
	 */
	private after_(v: Voice | null) {
		const { rush } = this;
		for (const x of this.tails) {
			this.e.lower(x, lerp(0.6, 0.4, rush), 0.12, lerp(0.2, 0.14, rush));
		}
		if (v) {
			this.tails.push(v);
		}
		while (this.tails.length > 3) {
			const x = this.tails.shift() as Voice;
			if (this.e.now > x.from + 0.125) {
				this.e.fade(x, 0.08);
			} else {
				this.e.fade(x, 0.08, x.from + 0.125);
			}
		}
	}
	private tails: Voice[] = [];
	/** What the road says to the hand. */
	private road(touch: string, o: Ask) {
		/* or something else, if he has said so in the settings */
		const h = this.opts.hand;
		if (h && h !== "road") {
			const n = `hand ${h} ${touch === "last" ? "first" : touch}`;
			if (this.f.has(n) && this.e.bank.reals(n)) {
				return this.f.play(n, { ...o, bus: "keys" });
			}
			void this.e.bank.pack(`hand ${h}`);
		}
		/* just over the border: the road I came on, until this one can be heard */
		const at =
			[this.id, this.before, "field"].find((id) =>
				this.f.any(`key ${id} ${touch}`),
			) ?? this.id;
		return this.f.play(`key ${at} ${touch}`, o);
	}

	/**
	 * What breaks under it: the length of a step on rubble. It was missing from
	 * everything that is only struck.
	 */
	private crunch(
		gain: number,
		o: {
			pan: number;
			room: number;
			len?: number;
			up?: number;
			rate?: number;
			top?: number;
		},
	) {
		if (this.quiet || (this.opts.hand && this.opts.hand !== "road")) {
			return;
		}
		const may = [0, 1, 2, 3, 4, 5, 6, 7].filter(
			(x) => !this.lately.includes(x),
		);
		const k = may[this.rng.int(may.length)];
		this.lately = [...this.lately.slice(-5), k];
		const n = `stroke crunch ${this.id} ${k}`;
		if (this.e.bank.here(n)) {
			this.e.play(n, {
				bus: "keys",
				gain,
				...o,
				rate: (o.rate ?? 1) * this.rng.range(0.86, 1.04),
			});
		}
	}
	/**
	 * Every letter is a block of its own size, always the same one, and no blow
	 * on it is like another: half tones.
	 */
	private size(ch: string | undefined) {
		const own = ch ? (((ch.charCodeAt(0) * 37) % 11) / 10) * 3.4 - 1.7 : 0;
		return own + this.rng.range(-1.3, 1.3);
	}
	/**
	 * How much the place says back to a key: hardly anything on open ground, a
	 * great deal under a roof.
	 */
	private get roomy() {
		return (
			(
				{
					field: 0.7,
					library: 0.8,
					harbour: 0.75,
					valley: 0.9,
					nursery: 0.6,
					circus: 0.8,
					winter: 0.2,
					mirror: 0.8,
					last: 0.8,
				} as Record<string, number>
			)[this.id] ?? 1
		);
	}
	private lately: number[] = [];
	private good(ch?: string) {
		const e = this.e;
		const now = e.now;
		const gap = now - this.keyAt;
		this.keyAt = now;
		this.idle = 0;
		if (gap > 0.03 && gap < 0.7) {
			this.gait = lerp(this.gait, gap, 0.1);
		}
		if (this.hole) {
			this.hole = false;
			if (!this.asked) {
				e.set("music", 1, 0.25);
			}
		}
		for (const g of this.ghosts) {
			e.unsay(g);
		}
		this.ghosts = [];
		if (++this.clean >= (LAYERS[this.layer] ?? 1e9)) {
			this.clean = 0;
			this.layer++;
			this.entrance();
		}
		if (this.coat && --this.coat.left <= 0) {
			this.coat = null;
		}
		if (ch === " ") {
			this.space(gap);
			this.lastCh = ch;
			return;
		}
		if (
			ch === undefined &&
			!this.open &&
			((gap > this.gait * 1.4 && this.i > 2) || this.i > 8)
		) {
			this.space(gap);
		}
		const side = ch ? (LEFT.includes(ch) ? -1 : 1) : this.i % 2 ? 1 : -1;
		if (this.open) {
			this.first(ch, side);
		} else {
			this.inner(ch, side);
		}
		this.lastCh = ch ?? "";
	}
	/** The band begins again here. */
	private quietBand = 0;
	private get beats() {
		return this.o.music !== "free";
	}
	private get quiet() {
		return this.id === "nursery";
	}
	/**
	 * Faster hands strike lighter, as hands do, and so that nine a second don't
	 * become a wall.
	 */
	private get light() {
		return clamp((this.gait / 0.17) ** 0.45, 0.68, 1.12);
	}
	/**
	 * How fast he is, 0 to 1. At speed the keys get shorter, quieter and drier:
	 * more of them, and no more sound.
	 */
	private get rush() {
		return clamp((0.185 - this.gait) / 0.085, 0, 1);
	}
	/** The first letter of a word: the big drum, and the tune. */
	private first(ch: string | undefined, side: number) {
		const p = this.place;
		const t = p.tonic;
		const now = this.e.now;
		this.open = false;
		this.i = 0;
		this.letters++;
		this.wordFrom = now;
		const round = this.words >> 4;
		const tune = p.tune[round % p.tune.length];
		let m = t + tune[this.word % 16];
		if (this.bent > 0) {
			m = near(this.chord, t, m);
		}
		this.mel = m;
		this.figure = p.figures[(this.words * 5 + round) % p.figures.length];
		this.past.push(m);
		if (this.past.length > 24) {
			this.past.shift();
		}
		const { quiet } = this;
		const loud = now > this.quietTill;
		this.after_(
			this.road("first", {
				gain: MIX.first,
				pan: side * 0.08,
				pitch: DEEPER * 0.8 + this.size(ch) * 0.6,
				up: 0.0015,
				top: 4800,
				room: this.roomy,
				deep: lerp(1, 0.6, this.rush),
			}),
		);
		this.crunch(MIX.crunch * 0.42 * this.rng.range(0.85, 1.15), {
			pan: side * 0.1,
			room: this.roomy,
		});
		this.grip(1, side);
		if (this.beats) {
			this.band.word(now);
		} else {
			this.freely(m, loud);
		}
		// nearer: its note is under every second word, then under every one; and
		// nearest of all its own three notes go by under his
		if (
			!this.beats &&
			this.step >= 1 &&
			!quiet &&
			loud &&
			this.heldFor <= 0 &&
			(this.step >= 2 || this.word % 2 === 0)
		) {
			this.note("under", above(28, t), {
				bus: "low",
				gain: [0, 0.3, 0.42, 0.48, 0.52][this.step],
				len: 0.6,
			});
		}
	}
	/** The rest of the word runs round the tune, one drum for each hand. */
	private inner(ch: string | undefined, side: number) {
		const p = this.place;
		const s = this.figure[this.i % 7];
		this.i++;
		this.letters++;
		let m = near(this.chord, p.tonic, this.mel);
		if (ch && ch === this.lastCh) {
			m = this.last;
		} else {
			m = along(this.chord, p.tonic, m, s);
			if (m < p.tonic - 9) {
				m = along(this.chord, p.tonic, m + 12, -1);
			}
			if (m === this.last) {
				m = along(this.chord, p.tonic, m, s > 0 ? -1 : 1);
			}
		}
		const { quiet, light } = this;
		const fast = this.gait < 0.135;
		/*
		 * a soft and a hard one never follow by a rule: hands lean on some letters
		 * and pass over others
		 */
		const { rush } = this;
		/*
		 * the hands are free, and exact; the pulse only picks out of them what it
		 * can use. What falls on it is struck, what falls beside it is touched: so
		 * that typing is a rhythm and not a rattle
		 */
		const on = this.beats ? this.band.near(this.e.now) : 0.5;
		const hit = this.rng.range(0.85, 1.08) * lerp(1, 0.62, rush);
		const pan = side * 0.14;
		const strike = clamp((on - 0.35) / 0.5, 0, 1);
		const room = this.roomy * lerp(1, 0.7, rush);
		const size = this.size(ch);
		const v = this.rng.range(0.7, 1.41);
		/* struck softer it is also duller, and so it is when the hands are fast */
		const top = lerp(
			1800,
			4600,
			clamp(strike * 0.5 + (v - 0.7) * 0.7 - rush * 0.25, 0, 1),
		);
		/*
		 * the weight belongs to the first letter of a word, and beats once for
		 * each: inside a word the block has none, and is touched rather than struck
		 */
		const g = hit * v * lerp(0.7, 1, strike);
		this.after_(
			this.road(side < 0 ? "left" : "right", {
				gain: MIX.key * 1.25 * g,
				pan,
				pitch: DEEPER + size,
				room,
				top,
				thin: lerp(1, 4, rush),
			}),
		);
		this.crunch(MIX.crunch * 0.15 * g, {
			pan: pan * 2,
			room,
			top: top * 1.2,
			rate: 2 ** (size / 12),
			up: 0.002,
		});
		if (on < 0.2 && this.quiet) {
			this.road("clean", { gain: MIX.clean * hit, pan: pan * 2, room: 0.5 });
		}
		void light;
		void fast;
		this.grip(0.6, side);
		this.last = m;
		void quiet;
	}
	/** What the last word left on the road, and on his fingers. */
	private grip(force: number, side: number) {
		if (this.coat && (force === 1 || this.i % 2 === 1)) {
			this.f.play(`word ${this.coat.word} grip`, {
				gain:
					MIX.grip *
					clamp(this.coat.left / 10, 0.4, 1) *
					(this.quiet ? 0.5 : 1),
				pan: side * 0.3,
			});
		}
	}
	/**
	 * The other music: nothing keeps time. A chord is turned with every fourth
	 * word, a large skin goes with every second, and his tune takes a word for
	 * each note.
	 */
	private freely(m: number, loud: boolean) {
		const p = this.place;
		if (this.quiet || !loud) {
			return;
		}
		const w = this.word % 4;
		const e = this.e;
		if (this.word % 2 === 0) {
			e.play(`gear ${this.id} boom ${this.rng.int(3)}`, {
				bus: "drums",
				gain: 0.7 + 0.08 * this.layer,
			});
		} else if (this.layer >= 1) {
			e.play(
				`gear ${this.id} ${this.layer >= 2 ? "clang" : "row"} ${this.rng.int(3)}`,
				{ bus: "drums", gain: 0.36 + 0.06 * this.layer },
			);
		}
		if (w === 0) {
			this.chord = p.chords[(this.word >> 2) % p.chords.length];
			for (const [, h] of this.held) {
				e.fade(h.v, 1.2);
			}
			this.held.clear();
			const long = this.gait * 26;
			[1, 2, 3].forEach((k, i) => {
				const n = above(
					55 + i * 5,
					p.tonic + (this.chord.pcs[k] ?? this.chord.pcs[1]),
				);
				this.held.set(n, {
					v: this.note("metal", n, {
						gain: 0.13 + 0.015 * this.layer,
						up: 0.3,
						len: long,
						pan: i * 0.7 - 0.7,
					}),
					at: e.now,
				});
			});
			const root = above(31, p.tonic + this.chord.bass);
			this.held.set(root, {
				v: this.note("growl", root, {
					gain: 0.2 + 0.04 * this.layer,
					len: Math.min(3.2, long),
				}),
				at: e.now,
			});
			this.note("sub", root - 7 > 24 ? root - 12 : root, {
				bus: "deep",
				gain: 0.4,
			});
		}
		if (this.layer >= 2 && this.word % 16 >= 8 && w < 4 && this.word % 8 < 4) {
			const c = colourOf(this.hero);
			this.note(c.on, p.tonic + HIS[this.id][w] + c.at, {
				gain: c.g * 0.5,
				len: Math.min(c.len, this.gait * 9),
				room: 0.95,
				pan: 0.12,
			});
		}
		void m;
	}
	/** The space bar: the left hand turns the chord, the word is closed. */
	private space(gap: number) {
		const p = this.place;
		const now = this.e.now;
		const long = this.i + 1;
		const quick = long >= 4 && (now - this.wordFrom) / long < this.gait * 0.97;
		this.open = true;
		this.word++;
		this.words++;
		const { quiet } = this;
		void gap;
		this.road("space", {
			gain: MIX.space * lerp(0.7, 0.5, this.rush),
			pitch: DEEPER * 0.6 + this.rng.range(-1.5, 1.5),
			up: 0.002,
			room: this.roomy,
			top: 3200,
			thin: 2,
		});
		if (this.bent > 0) {
			this.bent--;
		}
		void long;
		void quick;
		void now;
		void p;
		if (this.words % 2 === 0) {
			this.stir(quiet ? 0.6 : 1);
		}
		if (this.id === "circus") {
			this.bite = (this.bite + 1) % 9;
			const side = this.words % 2 ? 0.6 : -0.6;
			if (this.bite === 0) {
				if (this.look_.quirk?.place !== "circus") {
					this.f.play("quirk circus jaw", {
						gain: MIX.quirk * 0.32,
						distance: 6,
						pan: side,
					});
				}
			} else if (this.bite === 5) {
				this.f.play("quirk circus gape", {
					gain: MIX.quirk * 0.14,
					distance: 7,
					pan: -side,
				});
			}
		}
	}
	/**
	 * One more has come in: the row runs up to it, and it is there on the next
	 * one.
	 */
	private entrance() {
		/* the band hears of it by itself */
	}
	/**
	 * Something went well: one breath of his own colour, a long way up and far
	 * off.
	 */
	private rise(n: number, gain: number) {
		if (this.quiet) {
			return;
		}
		const p = this.place;
		const c = colourOf(this.hero);
		this.note(
			c.on,
			near(this.chord, p.tonic, p.tonic + 14 + (n > 3 ? 5 : 0)) + c.at,
			{
				bus: "tutti",
				gain: gain * 1.4,
				in: 0.05,
				len: 0.6,
				pan: 0.4,
				room: 1,
				far: 3,
			},
		);
	}
	/**
	 * A wrong letter: the block doesn't give, and something that was there is
	 * gone.
	 */
	private wrong() {
		const e = this.e;
		this.keyAt = e.now;
		this.idle = 0;
		this.clean = 0;
		const had = this.layer;
		if (this.layer > 0) {
			this.layer--;
		}
		for (const g of this.ghosts) {
			e.unsay(g);
		}
		this.ghosts = [];
		this.road("wrong", { gain: this.quiet ? 0.9 : MIX.key * 1.25 });
		if (this.quiet) {
			this.f.play("way ride fail", { gain: 0.22, pan: 0.4, distance: 3 });
			this.disturb(0.34);
			return;
		}
		e.hush("drums", 0.05);
		e.fade(this.line, 0.08);
		if (had >= 1) {
			for (const [, h] of this.held) {
				e.fade(h.v, 0.12);
			}
			this.held.clear();
		}
		e.duck("music", 0.25, 0.14, 0.7);
		this.stir(1.1, -3);
	}
	/** A key where there is no music to play: the last page, the choosing. */
	private tap(good: boolean) {
		this.f.play(good ? "ui on" : "key field wrong", {
			gain: good ? MIX.ui * 0.8 : 0.5,
			bus: "keys",
		});
	}
	private stir(gain: number, pitch = 0) {
		if (this.hero) {
			this.f.play(`ride ${this.hero} stir`, {
				gain: MIX.stir * 0.5 * gain,
				pitch: pitch - 3,
				pan: 0.05,
			});
		}
	}
	/**
	 * His tune, by itself, in somebody's colour. `n` of its notes; the fifth is
	 * home.
	 */
	private sing(
		c: Colour,
		at: number,
		o: {
			n?: number;
			beat?: number;
			g?: number;
			bus?: "music" | "tutti" | "words";
			root?: number;
			from?: number;
			cut?: number;
		} = {},
	) {
		const t = o.root ?? this.place.tonic;
		const id = this.id === "" ? "field" : this.id;
		const list = [...HIS[id], HOME].slice(
			o.from ?? 0,
			(o.from ?? 0) + (o.n ?? 4),
		);
		const beat = o.beat ?? c.beat;
		const g = c.g * (o.g ?? 1);
		const bus = o.bus ?? "music";
		let when = at;
		list.forEach((n, i) => {
			const m = t + c.at + n;
			const long = (TIME[(o.from ?? 0) + i] ?? 4) * beat;
			const last = i === list.length - 1;
			const len = last && o.cut ? o.cut : Math.min(c.len, long + c.len * 0.4);
			const go = (k: number, gain: number, d = 0, l = len) =>
				this.cue(when + d, (w) => {
					this.note(c.on, m + k, { bus, in: w, gain, len: l, pan: 0.12 });
				});
			if (c.way === "grace") {
				go(-2, g * 0.5, -0.07, 0.09);
			}
			go(0, g * (i === 1 ? 1.12 : 1));
			if (c.way === "twice" && !o.cut) {
				go(0, g * 0.4, long * 0.5, len * 0.6);
			}
			if (c.way === "fifth" && i === 0) {
				this.cue(when, (w) => {
					this.note(c.on, t + c.at - 5, {
						bus,
						in: w,
						gain: g * 0.4,
						len: 2.2,
						pan: -0.2,
					});
				});
			}
			if (c.way === "run" && i < list.length - 1) {
				go(list[i + 1] > n ? 2 : -2, g * 0.6, long * 0.55, 0.2);
			}
			when += long;
		});
		return when;
	}

	/**
	 * The other idea for the drive: a pulse learnt from the hands. It runs on by
	 * itself for a beat or two when they stop.
	 */
	private turning(now: number) {
		const w = this.wheel;
		if (this.idle > this.gait * 4 || this.words < 1 || this.quiet) {
			w.next = 0;
			return;
		}
		w.period = lerp(w.period, this.gait, 0.06);
		if (!w.next) {
			w.next = this.keyAt + w.period;
			w.n = 1;
		}
		const off = this.keyAt - w.next;
		const near_ = off - Math.round(off / w.period) * w.period;
		if (now - this.keyAt < 0.02) {
			w.next += near_ * 0.25;
		}
		while (w.next < now + 0.03) {
			const at = Math.max(0, w.next - now);
			const b = w.n % 8;
			if (b === 0 || b === 3) {
				this.drum("low", 0.6, { in: at });
			} else if (b === 4) {
				this.drum("edge", 0.42, { in: at });
			} else {
				this.drum(b % 2 ? "mid" : "hi", 0.24 + 0.05 * this.layer, { in: at });
			}
			if (this.layer >= 1 && b % 2) {
				this.drum("top", 0.14, { in: at });
			}
			w.n++;
			w.next += w.period;
		}
	}

	// ---------------------------------------------------------------- the end
	private lidOf() {
		const s = this.heldFor > 0 || this.awake_ ? 0 : this.step;
		return Math.min(
			this.place.cover ?? 18000,
			[18000, 13000, 10000, 7500, 5500][s],
		);
	}
	/**
	 * Four steps, and each changes something that can be named: a floor, a deeper
	 * drum, low strings, the lid coming down.
	 */
	private stepping(now: number) {
		let to = this.step;
		while (to < 4 && this.fear > STEPS[to]) {
			to++;
		}
		while (to > 0 && this.fear < STEPS[to - 1] - BACK) {
			to--;
		}
		const { quiet } = this;
		if (to !== this.step && now - this.stepAt > 0.7) {
			const up = to > this.step;
			this.step = to;
			this.stepAt = now;
			if (!quiet && now > this.quietTill && this.words > 1) {
				if (up) {
					this.e.play("deed nearer", {
						bus: "low",
						gain: 0.3 + 0.1 * to,
						rate: [1, 1, 0.89, 0.79, 0.7][to],
						pan: -0.3,
					});
				} else {
					this.f.play("deed further", { gain: 0.3, pan: -0.5, distance: 4 });
				}
			}
			if (!up && this.step < 3) {
				this.e.hush("low", 0.3);
				this.e.hush("end", 0.3);
			}
		}
		const s = this.heldFor > 0 || this.awake_ ? 0 : this.step;
		const grow = s ? clamp((this.fear - STEPS[s - 1]) / 0.2, 0, 1) : 0;
		const root = above(26, this.place.tonic);
		this.e.loop("drone", "loop floor", {
			bus: "low",
			gain:
				(quiet ? 0.1 : 1) *
				[0, 0.16, 0.24, 0.32, 0.46][s] *
				(0.8 + 0.2 * grow) *
				(now < this.quietTill - 0.6 ? 0 : 1),
			f: [90, 240, 300, 420, 800][s],
			q: 0.5,
			rate: 2 ** ((root - 33) / 12),
			tau: 0.3,
		});
		this.e.cover(this.lidOf());
		this.e.gloves([20000, 15000, 11000, 8000, 6000][s]);
	}
	/**
	 * It says the end of a sentence: seldom from far away, and at every other
	 * word from close by. In a pause it says the end of yours.
	 */
	private speaks(now: number) {
		if (this.heldFor > 0 || this.step < 1 || this.words < 2) {
			return;
		}
		const gap = [99, 9, 6, 4, 2.4][this.step];
		const wait = now - this.spokeAt;
		const pause =
			this.hole && this.idle > Math.max(0.55, this.gait * 2.8) && wait > 3;
		const between = !this.hole && this.open && wait > gap;
		if (!pause && !between) {
			return;
		}
		this.say(this.step, pause ? 1.25 : 1);
	}
	/**
	 * Where it is: behind, and to the left, unless the picture says otherwise.
	 */
	private get side() {
		const w = this.look_.ears?.end;
		return w
			? clamp((w.back ? Math.sign(w.x || -1) * 0.5 : w.x) * 0.8, -0.85, 0.85)
			: lerp(-0.65, -0.1, (this.step - 1) / 3);
	}
	private endName(step: number, take: number) {
		const [b, c] = ITS(this.id);
		return `end ${above(40, this.place.tonic)} ${step} ${take} ${b - HOME}-${c - HOME}${this.o.end === "page" ? "" : " reader"}`;
	}
	private say(
		step: number,
		loud = 1,
		o: { in?: number; bus?: "end" | "words"; take?: number } = {},
	) {
		const now = this.e.now;
		const at = o.in ?? 0;
		this.spokeAt = now + at;
		const home = above(40, this.place.tonic);
		const take = o.take ?? this.spoken++ % TAKES;
		const small =
			this.endCoat === "tiny" ? 1.5 : this.endCoat === "enormous" ? 0.75 : 1;
		const soft =
			this.endCoat === "asleep" ? 0.5 : this.endCoat === "loud" ? 1.4 : 1;
		const g0 =
			[0, 0.34, 0.5, 0.72, 0.95][step] * loud * soft * (this.quiet ? 0.5 : 1);
		const bus = o.bus ?? "end";
		const v = this.e.play(this.endName(step, take), {
			bus,
			in: o.in,
			gain: g0 * (this.o.end === "page" ? 1 : 1.55),
			pan: this.side,
			room: [0, 0.9, 0.6, 0.35, 0.2][step],
			rate: small,
			midi: home,
		});
		this.e.bank.want([0, 1].map((t) => this.endName(Math.min(4, step + 1), t)));
		/*
		 * where it comes home, men who have stopped singing hold the note, a long
		 * way under it
		 */
		if (v && step >= 2 && !this.quiet) {
			this.note("choir", home, {
				bus: o.bus ?? "end",
				in: Math.max(0, v.to - now - 1.5),
				gain: [0, 0, 0.12, 0.2, 0.3][step] * loud * soft,
				len: 1 + 0.2 * step,
				pan: this.side * 0.5,
				room: 1.2,
				far: 3,
				up: 0.12,
			});
		}
		// everything steps aside for it, and after a full stop there is nothing:
		// the room is shut, and opens again for whatever comes next
		if (v && step >= 2) {
			const long = v.to - now - at - 0.7;
			const k = [1, 1, 0.6, 0.42, 0.34][step];
			for (const b of ["drums", "music", "air"] as const) {
				this.e.duck(b, k, long, 0.5, now + at);
			}
			this.e.gate(v.to - 0.66, 0.34);
		}
	}

	// ---------------------------------------------------------------- what
	// happens
	private heavy(noun: string) {
		const t = NOW[noun] ?? noun;
		return HEAVY[t] ?? 0;
	}
	/** Where somebody is, as far as the picture says. */
	private whereIs(noun: string): { pan: number; distance: number } {
		const g = this.look_.ears?.giant;
		if (g && (g.who === noun || !noun)) {
			return {
				pan: clamp(g.x * 0.75, -0.9, 0.9),
				distance: clamp(g.far / 3, 1, 24),
			};
		}
		return { pan: 0.35, distance: 4 };
	}
	private someone(noun: string): Someone | undefined {
		const l = this.look_;
		return [
			...(l.ahead ?? []),
			...(l.under ? [l.under] : []),
			...(l.behind ?? []),
		].find((t) => t.noun === noun);
	}
	/**
	 * A breath with nothing in it, then the word. The keys go on: they are the
	 * player's.
	 */
	private said(axis: Axis | null, dir: 1 | -1, of: string) {
		const e = this.e;
		const now = e.now;
		if (!axis) {
			this.rise(3, 0.14);
			return;
		}
		const word = WORD[axis][dir > 0 ? 0 : 1];
		const end = /\bend\b/.test(of);
		const me = of === "me" || of === "i";
		const thing = NOW[of] ?? of;
		const again = now - this.saidAt < 0.6;
		this.saidAt = now;
		const at = again ? Math.max(BURST, this.burstAt - now + 0.3) : BURST;
		this.burstAt = now + at;
		const g = this.look_.ears?.giant;
		const tall = g && (g.who === of || g.who === thing) ? g.tall : 0;
		// one moment in every minute is the great one: somebody huge, and it has
		// been a while. It is louder, lower, and the quiet after it is longer
		const w = Math.max(this.heavy(of), clamp(tall / 9, 0, 1), end ? 0.8 : 0);
		const great = !again && w >= 0.7 && now - this.greatAt > 38;
		if (great) {
			this.greatAt = now;
		}
		const size = (0.6 + 0.26 * w + (great ? 0.08 : 0)) * (this.quiet ? 0.5 : 1);
		const more = great ? 1 : 0.55;
		const long = great ? 2.1 : 1;
		this.quietTill = now + at + long;
		this.bent = 3;
		this.chord = BENT[word];
		if (end) {
			this.endCoat = word;
		} else {
			this.coat = { word, left: 26 };
		}
		this.e.bank.want(
			[0, 1].map((k) => `f|word ${word} grip|${k}|all`),
			true,
		);
		this.f.want(
			[
				`word ${word} grip`,
				`word ${word} coat`,
				...(this.heavy(of) > 0 ? [`beast ${thing} act`] : []),
			],
			true,
		);
		/* the block breaks, and is not allowed to finish */
		this.road("last", { gain: MIX.last, len: again ? undefined : 0.06 });
		for (const v of this.ringing) {
			e.fade(v, 0.05);
		}
		this.ringing = [];
		for (const [, h] of this.held) {
			e.fade(h.v, 0.06);
		}
		this.held.clear();
		for (const q of this.ghosts) {
			e.unsay(q);
		}
		this.ghosts = [];
		this.line = null;
		const rest = great ? SCORES[this.id].bar : SCORES[this.id].bar >> 1;
		this.quietBand = now + at - 0.02;
		if (this.beats) {
			this.band.chord = this.chord;
			this.band.land(now + at, rest, great ? 3 : 1);
		}
		if (!again) {
			e.duck("keys", 0.09, at - 0.075, 0.01, now + 0.06);
			for (const b of [
				"drums",
				"music",
				"low",
				"air",
				"end",
				"body",
				"deep",
			] as const) {
				e.duck(b, 0, at - 0.012, 0.008);
			}
			e.gate(now + 0.03, at - 0.045);
		}
		for (const [b, to, s, back] of [
			["drums", 0.4, 0.3, 0.6],
			["music", 0.06, long * 0.7, 1.6],
			["low", 0.1, long * 0.8, 1.2],
			["air", 0.12, long * 0.5, 2.2],
			["end", 0.15, 0.9, 1.2],
			["body", 0.35, 0.45, 1],
			["keys", 0.45, 0.45, 0.9],
		] as const) {
			e.duck(b, to, s, back, now + at);
		}
		// the larger it is, the lower: by up to a third of an octave, and fitted to
		// the place
		const root = this.place.tonic + 7;
		let up = ((root - 38 + 6 + 1200) % 12) - 6;
		if (Math.abs(up) > 3) {
			const other = ((up + 7 + 6) % 12) - 6;
			if (Math.abs(other) < Math.abs(up)) {
				up = other;
			}
		}
		const calm = this.o.calm ? 0.62 : 1;
		const where = end
			? { pan: this.side * 0.6, distance: 1.6 }
			: { pan: 0, distance: 1 };
		const v = this.f.play(`word ${word} blow`, {
			...where,
			when: at,
			gain: MIX.blow * size * (LIFT[word] ?? 1) * calm * (again ? 0.6 : 1),
			pitch:
				clamp(up * 0.4, -1.2, 1.2) - (great ? 2.5 : 1.5 * w) + (me ? 1 : 0),
			room: 0.75,
			top: 4500,
			deep: 0.6 + 0.2 * w,
		});
		if (!v) {
			e.play(`hit ${word}`, {
				bus: "words",
				in: at,
				gain: 0.45 * calm * size,
				rate: 2 ** (up / 12),
			});
		}
		/*
		 * below everything the floor goes, and it is made here and not in any file;
		 * then the country answers, further off each time; then what was thrown up
		 * comes down
		 */
		if (!me) {
			e.play("gear field drop 0", {
				bus: "deep",
				in: at,
				gain: (great ? 0.95 : 0.4 + 0.3 * w) * calm,
				rate: great ? 0.92 : 1,
			});
		}
		const far_ = `stroke far ${this.takes % 2}`;
		const fall = `stroke fall ${this.takes++ % 3}`;
		const open = this.place.wet > 0 && !this.quiet;
		if (open) {
			const real = e.bank.here(far_);
			if (real && (great || w > 0.6)) {
				e.play(far_, {
					bus: "words",
					in: at + 0.42,
					gain: (0.42 + 0.5 * w) * size * more * calm,
					rate: this.rng.range(0.9, 1),
					room: 0.5,
					up: 0.05,
					pan: -0.3,
				});
			}
			for (const [d, far, pan, g] of [
				[0.37, 7, -0.85, 0.6],
				[0.83, 13, 0.9, 0.5],
				[1.46, 22, -0.6, 0.4],
			] as const) {
				this.f.play(`word ${word} blow`, {
					when: at + d,
					distance: far,
					pan,
					gain: MIX.blow * size * calm * g,
					pitch: -2,
					room: 0.9,
					deep: 0,
					take: this.takes % 2,
				});
			}
		}
		if ((w > 0.3 || great) && !["kind", "asleep", "tiny"].includes(word)) {
			if (e.bank.here(fall)) {
				e.play(fall, {
					bus: "words",
					in: at + 0.2,
					gain: (0.5 + 0.5 * w) * more * calm,
					len: great ? undefined : 2.2,
					room: 0.8,
					rate: 1.02 - 0.12 * w,
					pan: 0.15,
				});
			} else {
				e.play(`gear ${this.quiet ? "last" : "field"} fall ${this.takes % 3}`, {
					bus: "words",
					in: at + 0.12,
					gain: (0.5 + 0.55 * w) * calm,
					room: 0.6,
				});
			}
		}
		for (const q of TUTTI[word]) {
			let m = near(this.chord, this.place.tonic, q.low);
			for (let i = 0; i < q.n; i++) {
				this.note(q.on, m, {
					bus: "tutti",
					in: at + (q.at ?? 0) + i * 0.004,
					gain:
						0.62 *
						q.g *
						calm *
						(again ? 0.4 : great ? 1.15 : 0.55 + 0.3 * w) *
						(this.quiet ? 0.7 : 1),
					pan: q.n > 1 ? (i / (q.n - 1) - 0.5) * 1.1 : 0,
					room: 1,
				});
				m = along(this.chord, this.place.tonic, m, 1);
			}
		}
		if (great) {
			e.play("gear last boom 0", {
				bus: "tutti",
				in: at,
				gain: 0.9 * calm,
				rate: 0.86,
				room: 1,
			});
		} else {
			e.play(`gear ${this.quiet ? "last" : this.id} boom 1`, {
				bus: "tutti",
				in: at,
				gain: (0.35 + 0.25 * w) * calm,
				room: 0.9,
			});
		}
		// and he answers, in what he is now made of
		if (this.heavy(of) > 0 && !again) {
			const p = this.whereIs(of);
			this.f.play(`beast ${thing} act`, {
				...p,
				when: at + 0.62,
				gain:
					MIX.act * 0.7 * ({ asleep: 0.5, loud: 1.4, tiny: 0.6 }[word] ?? 1),
				pitch: { enormous: -5, tiny: 8, asleep: -3, frozen: 1 }[word] ?? 0,
			});
			this.f.play(`word ${word} coat`, { ...p, when: at + 0.8, gain: 0.8 });
		}
		if (end) {
			e.hush("end", 0.05);
			this.spokeAt = now + 1.2;
		}
		if (this.quiet) {
			this.disturb(word === "loud" ? 0.5 : word === "asleep" ? -0.6 : 0.12);
		}
		this.nearAt = now + 3.2;
	}
	/**
	 * One thing leads to another, each when the picture shows it, and each a step
	 * lower and heavier than the one before.
	 */
	private link(what: string, depth: number, end: boolean, a: string) {
		const now = this.e.now;
		const at = Math.max(
			Math.min(2.4, 0.18 + 0.42 * depth),
			this.chained - now + 0.12,
		);
		this.chained = now + at;
		const d = clamp(Math.round(depth), 1, 8);
		const p = this.place;
		this.f.play(`deed ${DEED[what] ?? "further"}`, {
			when: at,
			gain: MIX.deed * (0.72 + 0.07 * d),
			pitch: -0.8 * (d - 1),
			pan: d % 2 ? 0.3 : -0.25,
			distance: a === "end" ? 3 : 1.6,
		});
		this.e.play(`gear ${this.id} ${d > 1 ? "boom" : "row"} 0`, {
			bus: "tutti",
			in: at,
			gain: 0.45 + 0.09 * d,
			rate: 1.05 - 0.05 * d,
		});
		if (!this.quiet) {
			this.note("cable", near(this.chord, p.tonic, 40 - 2 * d), {
				bus: "tutti",
				in: at,
				gain: 0.18 + 0.03 * d,
			});
		}
		if (end && what === "eat") {
			this.say(3, 1.1, { in: at + 0.5, bus: "words", take: 1 });
		}
	}
	/**
	 * A blow lands in the picture, in this frame: whose, with what, how hard,
	 * where.
	 */
	private lands(x: Loose) {
		const who = x.who ?? x.thing ?? "";
		const t = NOW[who] ?? who;
		const k = clamp(x.k ?? 0.8, 0, 1);
		const w = HEAVY[t] ?? 0.3;
		const place =
			x.far !== undefined
				? {
						pan: clamp((x.x ?? 0) * 0.75, -0.9, 0.9),
						distance: clamp(x.far / 3, 0.8, 24),
					}
				: this.whereIs(who);
		const now = this.e.now;
		const what = x.what ?? "";
		if (who === "end") {
			/*
			 * it comes after me on its hands, one every half second, all the time:
			 * far away hardly more than the ground knows, and close by the ground is
			 * all there is
			 */
			const great = k > 0.9;
			this.crawl++;
			if (!great && (this.quiet || (this.step === 0 && this.crawl % 2))) {
				return;
			}
			this.f.play(great ? "step huge" : "step large", {
				...place,
				bus: great ? "body" : "end",
				gain:
					MIX.step *
					(great ? 0.9 : [0.16, 0.24, 0.34, 0.5, 0.7][this.step] * (0.5 + k)),
				pitch: -3 + this.rng.range(-1, 0.6),
				deep: great ? 1 : [0.2, 0.5, 0.8, 1, 1.2][this.step],
			});
			if (great) {
				this.say(Math.max(2, this.step), 0.9, { in: 0.25 });
			}
			return;
		}
		if (what === "foot" || what === "fall") {
			const s = w >= 0.75 ? "huge" : w >= 0.4 ? "large" : "small";
			this.f.play(`step ${s}`, {
				...place,
				gain: MIX.step * (0.45 + 0.65 * k) * (what === "fall" ? 1.3 : 1),
				pitch: this.rng.range(-0.7, 0.7),
			});
			if (what === "fall") {
				this.f.play(`beast ${t} act`, { ...place, gain: MIX.act * 0.4 });
			}
		} else if (what === "roar") {
			if (this.f.has(`beast ${t} roar`)) {
				this.f.play(`beast ${t} roar`, {
					...place,
					gain: MIX.act * (0.6 + 0.5 * k),
				});
			} else {
				this.f.play(`beast ${t} act`, {
					...place,
					gain: MIX.act * 0.7,
					pitch: -4,
				});
			}
		} else {
			this.f.play(`beast ${t} act`, {
				...place,
				gain: MIX.act * (0.5 + 0.6 * k),
			});
		}
		const c = truest(this.someone(who));
		if (c && c !== "enormous") {
			this.f.play(`word ${c} coat`, {
				...place,
				gain: 0.55 * (0.5 + 0.5 * k),
				when: 0.03,
			});
		}
		if (w >= 0.6 && now > this.quietTill) {
			this.e.duck("music", 1 - 0.75 * w * k, 0.16, 0.7);
			this.e.duck("drums", 1 - 0.4 * w * k, 0.1, 0.5);
			this.e.duck("air", 1 - 0.6 * w * k, 0.2, 1);
		}
	}
	/** Somebody huge is in the picture. He breathes, from where he stands. */
	private stands(now: number) {
		const g = this.look_.ears?.giant;
		const who = g ? (NOW[g.who] ?? g.who) : "";
		if (who !== this.stood) {
			this.stood = who;
			if (who) {
				this.f.want(
					[`beast ${who} near`, `beast ${who} act`, `beast ${who} pass`],
					true,
				);
				this.nearAt = Math.max(this.nearAt, now + 0.5);
			}
		}
		if (!g || now < this.nearAt || now < this.quietTill) {
			return;
		}
		const e = this.f.entry(`beast ${who} near`);
		if (!e || !this.e.bank.ready(`f|beast ${who} near|0|all`)) {
			this.nearAt = now + 0.4;
			return;
		}
		const p = this.whereIs(g.who);
		this.f.play(`beast ${who} near`, {
			...p,
			gain:
				MIX.near * (this.asked || this.hole ? 1.5 : 1) * (this.quiet ? 0.7 : 1),
			pitch: g.tall > 8 ? -2 : 0,
			up: 0.15,
		});
		const c = truest(this.someone(g.who));
		if (c) {
			this.f.play(`word ${c} coat`, {
				...p,
				gain: 0.35,
				when: e.seconds * 0.4,
			});
		}
		this.nearAt = now + e.seconds + this.rng.range(0.7, 2.6);
	}
	private met(how: string, thing: string, letters: number) {
		this.coat = null;
		const t = NOW[thing] ?? thing;
		const now = this.e.now;
		if (thing === "end") {
			this.f.play("way turn do", { gain: MIX.way * 1.3 });
			return;
		}
		const by = GOES_BY.has(how) || letters <= 0;
		const w = this.heavy(thing);
		// I go by him, or he by me: from right to left, and his voice bends as he
		// passes
		if (now - this.passed > 1.2 && this.f.has(`beast ${t} pass`)) {
			this.passed = now;
			const over = clamp(0.8 + w * 0.9, 0.8, 1.7);
			this.f.play(`beast ${t} pass`, {
				gain: MIX.pass * (by ? 1 : 0.8),
				pan: 0.85,
				by: { to: -0.9, over, bend: 0.05 + 0.04 * (1 - w) },
				distance: by ? 1.4 : 2,
			});
		}
		if (!this.acts && letters < -4) {
			this.lands({ kind: "act", who: thing, what: "hand", k: 0.9 });
		}
		const p = this.place;
		if (letters > 0) {
			this.rise(clamp(Math.ceil(letters / 3) + 1, 2, 4), 0.14);
		} else if (letters < 0 && !this.quiet) {
			const m = near(this.chord, p.tonic, p.tonic - 8);
			[0, -1, -2].forEach((n, i) => {
				this.note("cable", along(this.chord, p.tonic, m - 12, n), {
					gain: 0.3,
					in: 0.05 + i * 0.1,
				});
			});
		}
	}
	private holds(letters: number) {
		this.heldFor = clamp(letters * Math.max(0.12, this.gait), 0.8, 5);
		this.e.hush("end", 0.08);
		this.e.hush("low", 0.2);
		this.f.play("deed held", {
			gain: MIX.deed * 0.28,
			pitch: -5,
			when: 0.05,
			pan: -0.5,
			distance: 2.4,
		});
		if (this.heldFor > 2.6) {
			this.f.play("deed held", {
				gain: MIX.deed * 0.2,
				when: 2.2,
				pan: -0.5,
				pitch: -6,
				distance: 3,
				len: this.heldFor - 2.1,
			});
		}
	}
	/**
	 * It has something of mine. Everything drops out, and in the hole it finishes
	 * the sentence, close by, quite kindly.
	 */
	private hurt() {
		const e = this.e;
		const now = e.now;
		this.layer = 0;
		this.clean = 0;
		this.quietTill = now + 2.4;
		for (const b of ["drums", "music", "low", "air", "body", "end"] as const) {
			e.duck(b, 0, 1.5, 1.6);
		}
		e.duck("keys", 0.3, 1.1, 1);
		for (const v of this.ringing) {
			e.fade(v, 0.04);
		}
		this.ringing = [];
		e.hush("drums", 0.03);
		e.hush("music", 0.05);
		e.hush("low", 0.03);
		e.hush("end", 0.03);
		this.held.clear();
		e.gate(now, 0.12);
		this.f.play("deed grab", { bus: "words", gain: 1.1 });
		this.note("growl", above(29, this.place.tonic) + 1, {
			bus: "tutti",
			gain: 0.5,
			len: 0.3,
		});
		this.band.stop();
		this.say(3, 1.8, { in: 0.6, bus: "words", take: 1 });
	}
	private did(move: string, what: string, k: number, gain: number) {
		const way = move === "balance" ? "run" : move;
		const big = BIG.has(what);
		if (what === "through") {
			this.f.play("way break wall", { gain: 1.1 });
		} else if (FAILS.has(what) && gain <= 0.5) {
			this.f.play(`way ${way} fail`, { gain: MIX.way * (big ? 0.7 : 0.55) });
		} else {
			this.f.play(`way ${way} do`, {
				gain:
					MIX.way *
					0.45 *
					(0.55 + 0.45 * k) *
					(what === "far" || what === "fly" ? 1.4 : 1) *
					(this.quiet ? 0.5 : 1),
				pitch: way === "slide" || way === "dive" ? 3 * (k - 0.5) : 0,
			});
		}
		if (what === "far" || what === "fly" || what === "top") {
			if (this.hero) {
				this.f.play(`ride ${this.hero} turn`, { gain: 0.5 });
			}
			if (!this.quiet) {
				this.rise(3, 0.12);
			}
		}
		if (big && gain < 0) {
			this.e.duck("music", 0.3, 0.2, 0.7);
		}
	}
	private quirk(what: string, k: number) {
		const q = (name: string, o: Ask) =>
			this.f.play(`quirk ${name}`, {
				distance: 2,
				...o,
				gain: MIX.quirk * (o.gain ?? 1),
			});
		switch (what) {
			case "tip":
				q("library shelf", { pan: -0.4 });
				this.e.duck("music", 0.4, 0.4, 0.8);
				break;
			case "flood":
				q("harbour wave", { pitch: -2, by: { to: -0.8, over: 2 }, pan: 0.8 });
				break;
			case "dry":
				q("harbour wave", { gain: 0.5, pitch: 3 });
				break;
			case "rise": /* one of these comes with every word: the rain and the swell follow the height by themselves, in `air` */
			case "ebb":
				break;
			case "echo": {
				const c = colourOf(this.hero);
				for (let i = 0; i < 3; i++) {
					this.note(
						c.on,
						near(this.chord, this.place.tonic, this.mel) +
							c.at -
							(i > 1 ? 12 : 0),
						{
							bus: "body",
							gain: c.g * 0.6 * 0.6 ** i,
							in: 0.24 + i * 0.29,
							pan: [-0.8, 0.85, -0.4][i],
							far: 2 + i * 3,
							len: c.len,
						},
					);
				}
				q("valley answer", { gain: 0.6, distance: 8 });
				break;
			}
			case "stir":
				this.disturb(Math.max(0.05, k * 0.3));
				break;
			case "settle":
				this.breath.noise = Math.max(0, this.breath.noise - 0.1);
				break;
			case "wake":
				this.wake();
				break;
			case "between":
				q("circus jaw", { gain: 0.6, distance: 3 });
				break;
			case "bite":
				q("circus jaw", { distance: 1 });
				this.e.duck("music", 0.3, 0.15, 0.6);
				break;
			case "carried":
			case "glide":
				q("winter wind", { gain: 0.3 + 0.4 * k });
				break;
			case "stop":
				this.f.play("way slide fail", { gain: MIX.way * 1.2 });
				break;
			case "cross":
				q("mirror fold", {});
				break;
			case "tear":
				q("last tear", { pan: -0.4 });
				break;
			case "open":
				break;
		}
	}
	/**
	 * Somebody who has a chapter to himself. He brings the drums with him, and
	 * his tune is ours, from below.
	 */
	private bossed(now: number) {
		const s = this.look_.scene ?? "";
		const b = s.startsWith("boss") ? s : "";
		if (b === this.boss) {
			return;
		}
		this.boss = b;
		if (!b || this.quiet) {
			return;
		}
		const p = this.place;
		const its = b.includes("end");
		this.layer = Math.max(this.layer, 2);
		this.band.land(now + 0.05);
		const list = its
			? [...ITS(this.id)]
			: HIS[this.id].map((n) => near(p.chords[0], 0, 14 - n));
		const beat = 0.34;
		let at = Math.max(0.05, this.quietTill - now + 0.1);
		list.forEach((n, i) => {
			this.cue(at, (w) => {
				const m =
					above(its ? 28 : 31, p.tonic) +
					((n + 24) % 12) +
					(n >= 12 && !its ? 12 : 0);
				this.note("growl", m, { bus: "tutti", in: w, gain: 0.46 });
				this.note("metal", m + 24, { bus: "tutti", in: w, gain: 0.26 });
				this.e.play(`gear ${this.id} boom 0`, {
					in: w,
					bus: "tutti",
					gain: 0.9,
				});
			});
			at += (its ? 2.2 : (TIME[i] ?? 1)) * beat;
		});
	}

	// ---------------------------------------------------------------- where I am
	private wantWay(m: string) {
		this.f.want(
			[`way ${m} loop`, `way ${m} do`, `way ${m} fail`, `way ${m} land`],
			true,
		);
	}
	/**
	 * Get a place's sounds made before anybody is there. `soon`: somebody is. A
	 * fork does this by itself for wherever its paths lead.
	 */
	expect(id: string, soon = false): void {
		const k = this.e.bank;
		void k
			.pack("all")
			.then(() => k.pack(roomOf(id)))
			.then(() => k.rest(Object.keys(PLACES)));
		const p = placeOf(id);
		const room = roomOf(id);
		const b = this.e.bank;
		const kit = Object.entries(TAKES_OF).flatMap(([k, n]) =>
			Array.from({ length: n }, (_, i) => `kit ${room} ${k} ${i}`),
		);
		const notes = (n: InstrumentName, lo: number, hi: number) =>
			this.notesOf(n, lo, hi);
		const road = (t: string, most = 99) =>
			this.f.names(`key ${room} ${t}`, most);
		const c = colourOf(this.hero);
		const lead = notes(p.lead, p.tonic - 9, p.tonic + 21);
		const mid = Math.floor(lead.length / 2);
		const gears = Object.entries(GEARS).flatMap(([k, n]) =>
			Array.from({ length: n }, (_, i) => `gear ${room} ${k} ${i}`),
		);
		const bars = p.chords.map((x) => x.bass);
		const first = [
			...road("left", 2),
			...road("right", 2),
			...road("first", 1),
			...road("space", 2),
			...gears.filter((n) => n.endsWith(" 0")),
			...road("left"),
			...road("right"),
			...road("first"),
			...road("space"),
			...road("wrong"),
			`room ${room}`,
			...this.f.names(`air ${room} bed`),
			...gears,
			...notes("sub", 24, 36),
			...notes("bass", 33, 45),
			...notes("spicc", 45, 57),
			...notes("metal", 55, 74),
			...notes("growl", 31, 43),
			...road("last"),
			...road("clean"),
		];
		void bars;
		void kit;
		void lead;
		void mid;
		const says = [1, 2, 3, 4].flatMap((s) =>
			[0, 1].map((t) => {
				const [x, y] = ITS(room);
				return `end ${above(40, p.tonic)} ${s} ${t} ${x - HOME}-${y - HOME}${this.o.end === "page" ? "" : " reader"}`;
			}),
		);
		const then = [
			...this.f.names(`air ${room} move`),
			...notes(c.on, p.tonic + c.at + 7, p.tonic + c.at + 17),
			"loop floor",
			"deed nearer",
			...says.slice(0, 2),
			...this.f.names(DOOR[room]?.[0] ?? ""),
			...Object.values(WORD)
				.flat()
				.flatMap((w) => this.f.names(`word ${w} blow`, 1)),
			"gear last boom 0",
			"gear field drop 0",
			...notes("cello", 40, 60),
			...notes("braam", 24, 43),
			...notes("choir", 43, 55),
			"gear field fall 0",
			"gear field fall 1",
			"gear field fall 2",
			...says.slice(2),
			...notes("growl", 24, 31),
			...notes("under", 28, 40),
			...notes("anvil", 50, 58),
			...notes("glass", 74, 80),
			...(room === "nursery"
				? ["breathin", "breathout", "breathcatch"].flatMap((x) =>
						this.f.names(`air nursery ${x}`),
					)
				: []),
			...(room === "circus"
				? ["jaw", "gape"].flatMap((x) => this.f.names(`quirk circus ${x}`))
				: []),
		];
		b.want(first, soon);
		b.want(then);
		this.f.want([
			"step huge",
			"step large",
			"deed shut",
			"deed eat",
			"deed further",
			"deed held",
			"ui fork",
			"ui took",
			"ui wrote",
			"ui pause",
			"ui on",
		]);
		b.want(
			this.f
				.like(`air ${room} seldom`)
				.slice(0, 8)
				.flatMap((e) => this.f.names(e.name)),
		);
		if (soon) {
			this.e.soon(room);
		}
	}
	private enter(id: string, first = false) {
		const p = placeOf(id);
		const room = roomOf(id);
		if (room === this.id) {
			return;
		}
		const e = this.e;
		const now = e.now;
		this.before = this.id || room;
		this.id = room;
		this.place = p;
		this.coat = null;
		this.word = 0;
		this.bent = 0;
		this.bite = 0;
		this.chord = p.chords[0];
		this.mel = this.last = p.tonic + 7;
		this.awake_ = false;
		this.expect(id, true);
		if (first) {
			this.f.want(["key field wrong"], true);
			e.bank.want([0, 1, 2, 3, 4].map((k) => `say ${k}`));
		}
		const over = first ? 0.3 : 1.8;
		e.enter(room, p.wet, p.echo ?? 0, first ? 0.3 : 1.2);
		e.trim(p.mix.all);
		e.tint(room);
		for (const [, h] of this.held) {
			e.fade(h.v, first ? 0.6 : 1.4);
		}
		this.held.clear();
		this.seldomAt = now + 2.5;
		this.airOver = over;
		this.band.enter(room, p);
		if (first) {
			return;
		}
		e.fade(this.line, 0.8);
		this.line = null;
		if (this.quiet) {
			/*
			 * a tunnel of black: everything goes, and for a moment there is nothing
			 * at all, and then somebody breathes
			 */
			e.hush("drums", 0.3);
			e.hush("end", 0.4);
			e.hush("low", 0.4);
			this.quietBand = now + 2.4;
			e.duck("music", 0, 1.2, 1);
			e.duck("air", 0, 1, 1.5);
			this.f.play("deed further", { gain: 0.5, pitch: -7, room: 0.9 });
			this.breath = { at: now + 1.3, stage: 0, noise: 0, v: null };
			return;
		}
		const d = DOOR[room];
		if (d) {
			this.f.play(d[0], {
				gain: d[1],
				pan: 0.6,
				by: { to: -0.6, over: 1.6, bend: 0.01 },
			});
		}
		this.quietBand = now;
	}
	private airOver = 0.3;
	/**
	 * A place breathes: what is always there, what moves in it, and what is only
	 * heard now and then, far off.
	 */
	private air(now: number) {
		if (now < this.burstAt + 0.6 && this.airOver < 1) {
			return;
		}
		const q = this.look_.quirk;
		const p = this.place;
		let g = 1;
		let f = 16000;
		if (this.id === "harbour" && q) {
			g *= 0.7 + 0.8 * q.power;
			f = 3000 + 9000 * (1 - q.power);
		}
		if (this.id === "circus") {
			g *= 0.85 + 0.15 * (this.bite / 8);
		}
		if (this.awake_) {
			g = 0;
		}
		if (this.scene === "choose") {
			g *= 0.6;
		}
		if (this.over) {
			g *= this.won ? 0.6 : 0.3;
		}
		if (this.hole || this.asked) {
			g *= 1.35;
		}
		const over = this.airOver;
		const at = (n: string) => {
			const e = this.f.entry(n);
			return e ? `f|${n}|0|all` : null;
		};
		const bed = at(`air ${this.id} bed`);
		const lv = (n: string) => this.f.even(n);
		if (bed) {
			this.e.loop("air", bed, {
				bus: "air",
				gain: g * MIX.bed * lv(`air ${this.id} bed`) * p.mix.air,
				f,
				tau: 0.35,
				over,
			});
		} else {
			this.e.loop("air", `air ${this.id}`, {
				bus: "air",
				gain: g * 0.5 * p.mix.air,
				f,
				tau: 0.35,
				over,
			});
		}
		const move = at(`air ${this.id} move`);
		this.e.loop("move", move, {
			bus: "air",
			gain: move ? g * MIX.move * lv(`air ${this.id} move`) * p.mix.air : 0,
			f,
			tau: 0.5,
			over,
		});
		if (this.e.now > this.burstAt + 1) {
			this.airOver = 0.6;
		}
		if (now > this.seldomAt && g > 0) {
			const list = this.f.like(`air ${this.id} seldom`);
			const e = list.length ? list[this.rng.int(list.length)] : null;
			if (!e) {
				this.seldomAt = now + 9;
				return;
			}
			const [a, b] = e.every ?? [6, 14];
			this.seldomAt =
				now + this.rng.range(a, b) / Math.max(1, Math.min(3, list.length));
			const side = this.rng.range(0.3, 0.95) * (this.rng.next() < 0.5 ? -1 : 1);
			this.f.play(e.name, {
				gain: MIX.seldom * (this.scene === "choose" ? 0.7 : 1),
				pan: side,
				distance: this.rng.range(3, 14),
				room: 0.6,
			});
		}
	}
	/**
	 * The way I am going: a loop, bent by `going.power`. Under water the top of
	 * everything is gone.
	 */
	private travel() {
		const g = this.look_.going;
		const m = g?.move ?? "run";
		const k = g?.power ?? 0;
		const r = g?.risk ?? 0;
		const small = this.quiet ? 0.4 : 1;
		let sink = 20000;
		if (m === "swim") {
			sink = 620 - 280 * r;
		}
		const mine = this.f.entry(`way ${m} loop`);
		if (mine) {
			const name = `f|way ${m} loop|0|all`;
			const [lo, hi, f0, f1, r0, r1] = (
				{
					glide: [0.5, 1.1, 1200, 9000, 0.86, 1.14],
					dive: [0.6, 1.3, 1500, 14000, 0.8, 1.35],
					slide: [0.35, 0.8, 1200, 6000, 0.82, 1.25],
					swing: [0.4, 1.1, 1500, 9000, 0.88, 1.16],
					swim: [1, 1.1, 3000, 3000, 0.95, 1.02],
					climb: [0.4, 0.7, 2500, 6000, 0.95, 1.05],
					ride: [0.5, 0.95, 2500, 9000, 0.9, 1.12],
					leap: [0.3, 0.6, 2500, 8000, 0.92, 1.1],
					turn: [0.7, 1.2, 1500, 5000, 0.8, 1],
					run: [0.2, 0.55, 1500, 8000, 0.92, 1.12],
				} as Record<string, number[]>
			)[m] ?? [0.4, 0.8, 2000, 8000, 0.9, 1.1];
			const u =
				m === "run"
					? clamp((0.24 - this.gait) / 0.14, 0, 1) * (this.idle > 0.6 ? 0.3 : 1)
					: m === "turn"
						? r
						: k;
			const level = this.f.even(`way ${m} loop`);
			const hush = this.e.now < this.quietTill - 0.5 ? 0.15 : 1;
			this.e.loop("past" as Slot, name, {
				bus: "body",
				gain: MIX.loop * lerp(lo, hi, u) * level * small * hush,
				f: lerp(f0, f1, u),
				q: 0.3,
				rate: lerp(r0, r1, u),
				tau: 0.14,
				over: 0.5,
			});
			this.e.loop("string" as Slot, null);
			this.e.sink(sink);
			return;
		}
		let air = 0;
		let f = 700;
		let q = 0.8;
		let str: string | null = null;
		let sg = 0;
		let sr = 1;
		if (m === "glide") {
			air = 0.7 + 0.5 * k;
			f = 340 + 900 * k;
			q = 1.6;
		} else if (m === "dive") {
			air = 0.35 + 0.45 * k;
			f = 260 + 1700 * k;
			q = 1.1;
			str = "loop shaft";
			sg = 0.65 + 0.5 * k;
			sr = 0.75 + 0.9 * (g?.along ?? k);
		} else if (m === "slide") {
			air = 0.3 + 0.9 * k;
			f = 1000 + 1900 * k;
			q = 2.4;
		} else if (m === "swing") {
			air = 0.2 + 0.7 * k;
			f = 260 + 900 * k;
			str = "loop rope";
			sg = 0.7 + 0.5 * k;
			sr = 1.5 * (1 + 0.09 * k);
		} else if (m === "swim") {
			str = "loop deep";
			sg = 1.2;
		} else if (m === "climb") {
			air = 0.15 + 0.45 * k;
			f = 380 + 300 * k;
			q = 2;
		} else if (m === "ride") {
			air = 0.3 + 0.5 * k;
			f = 330 + 600 * k;
		} else if (m === "leap") {
			air = 0.2;
			f = 600;
		} else if (m === "turn") {
			air = 0.5 + 0.6 * r;
			f = 190;
		}
		this.e.loop("past" as Slot, air > 0 ? "loop air" : null, {
			bus: "body",
			gain: air * 0.8 * small,
			f,
			q,
			type: "bandpass",
			tau: 0.12,
		});
		this.e.loop("string" as Slot, str, {
			bus: "body",
			gain: sg * 0.6 * small,
			f: str === "loop rope" ? 700 + 1700 * k : 6000,
			rate: sr,
			tau: 0.1,
		});
		this.e.sink(sink);
	}
	/**
	 * Somebody asleep. In, and out, and a rest. Haste shortens it, a dropped cup
	 * stops it.
	 */
	private sleeper(now: number, dt: number) {
		const b = this.breath;
		if (this.awake_) {
			return;
		}
		const q = this.look_.quirk;
		b.noise =
			q && q.place === "nursery" ? q.power : Math.max(0, b.noise - dt * 0.07);
		if (now < b.at || now < this.quietTill - 0.5) {
			return;
		}
		const pitch = 5 * b.noise;
		const rate = 2 ** (pitch / 12);
		const go = (which: string, gain: number) =>
			this.f.play(`air nursery ${which}`, {
				bus: "body",
				gain,
				pitch,
				pan: 0.3,
				distance: 2,
			});
		const long = (which: string, or: number) =>
			this.f.entry(`air nursery ${which}`)?.seconds ?? or;
		if (b.stage === 0) {
			b.v = go("breathin", 0.5 + 0.3 * b.noise);
			b.at = now + (long("breathin", 1.7) + 0.05) / rate;
			b.stage = 1;
		} else {
			b.v = go("breathout", 0.55 + 0.3 * b.noise);
			b.at = now + (long("breathout", 2.3) + 0.8 - 0.7 * b.noise) / rate;
			b.stage = 0;
		}
	}
	private disturb(k: number) {
		const b = this.breath;
		const now = this.e.now;
		if (this.awake_) {
			return;
		}
		b.noise = clamp(b.noise + k, 0, 1);
		if (k < 0.2) {
			return;
		}
		if (b.noise >= 0.99 && !this.look_.quirk) {
			this.wake();
			return;
		}
		this.e.fade(b.v, 0.05);
		this.f.play("air nursery breathcatch", {
			bus: "body",
			gain: 0.8,
			pan: 0.3,
			distance: 2,
			when: 0.09,
		});
		b.stage = 1;
		b.at = now + 1.7;
	}
	/** The eye opens. Nothing makes a sound but the keys. */
	private wake() {
		this.awake_ = true;
		const e = this.e;
		this.band.stop(0.02);
		this.quietBand = e.now + 3.2;
		for (const b of [
			"body",
			"music",
			"drums",
			"end",
			"low",
			"tutti",
		] as const) {
			e.hush(b, 0.015);
		}
		e.gate(e.now, 3);
		for (const b of ["drums", "body", "air"] as const) {
			e.set(b, 0, 0.02);
		}
		e.duck("keys", 0.12, 1, 0.8);
		this.quietTill = e.now + 3;
		e.loop("air", null);
		e.loop("move", null);
		this.after(e.now + 3.2, () => {
			e.set("drums", 0.5, 0.6);
			e.set("body", 1, 0.6);
			e.set("air", 1, 2);
		});
	}
	private later: { at: number; do: () => void }[] = [];
	/** Do this then, by the sound's own clock. */
	after(at: number, f: () => void) {
		this.later.push({ at, do: f });
	}
	private catchUp(now: number) {
		for (let i = 0; i < this.later.length; i++) {
			if (this.later[i].at <= now) {
				this.later.splice(i--, 1)[0].do();
			}
		}
	}
	/**
	 * Do this `at` seconds from now. It is asked for a moment early, and told how
	 * long there still is to wait: so that no more is held than is about to
	 * sound.
	 */
	private cue(at: number, f: (wait: number) => void) {
		const then = this.e.now + at;
		if (at < 0.08) {
			f(at);
		} else {
			this.after(then - 0.06, () => {
				f(Math.max(0, then - this.e.now));
			});
		}
	}

	// ---------------------------------------------------------------- before and
	// after
	/**
	 * The choosing: a wide, dark chord on the open road, and whoever is looked at
	 * says who he is with the same four notes.
	 */
	choose(): void {
		this.scene = "choose";
		if (!this.started) {
			return;
		}
		this.e.set("music", 1, 0.3);
		this.f.want([
			"ui look",
			"ui choose",
			"ui on",
			...Object.keys(COLOURS)
				.slice(0, 4)
				.map((h) => `ride ${h} hello`),
		]);
		for (const h of Object.keys(COLOURS)) {
			const c = COLOURS[h];
			this.e.bank.want(this.notesOf(c.on, 62 + c.at, 70 + c.at));
		}
		const chord = () => {
			if (this.scene !== "choose" || !this.started) {
				return;
			}
			[43, 50, 58, 62, 65].forEach((m, i) => {
				this.note(i === 0 ? "growl" : "metal", m, {
					gain: i ? 0.1 : 0.1,
					in: i * 0.35,
					pan: i * 0.4 - 0.8,
					up: 0.8,
				});
			});
			this.after(this.e.now + 5.2, chord);
		};
		chord();
	}
	/**
	 * Looked at, or `n` letters of his name are typed: each letter is one note of
	 * the tune.
	 */
	private choosing(who: string, n?: number) {
		if (!who) {
			return;
		}
		if (this.scene !== "choose") {
			this.choose();
		}
		const id = WHO[who] ?? who;
		const c = colourOf(id);
		if (n !== undefined && n > 0) {
			this.hero = id;
			const at = Math.min(4, n) - 1;
			this.f.play("key field left", { gain: 0.6 });
			if (n <= 4) {
				this.note(c.on, 55 + HIS.field[at] + c.at, {
					bus: "tutti",
					gain: c.g * 0.9,
					len: c.len,
				});
			} else {
				this.note(c.on, 55 + HIS.field[(n - 1) % 4] + c.at - 12, {
					bus: "tutti",
					gain: c.g * 0.5,
					len: 0.5,
				});
			}
			return;
		}
		this.hero = id;
		void this.e.bank.pack(`hero ${c.on}`);
		this.later = this.later.filter((l) => l.at > this.e.now + 60);
		this.e.hush("tutti", 0.3);
		this.after(this.e.now + 5.2, () => {
			if (this.scene === "choose") {
				this.choose();
			}
		});
		this.f.play("ui look", { gain: MIX.ui });
		this.f.play(`ride ${id} hello`, { gain: 0.9, room: 0.5 });
		this.sing(c, 0.35, { n: 4, bus: "tutti", root: 55 });
		this.e.play("gear field boom 1", { bus: "tutti", gain: 0.4 });
	}
	/** He is chosen, and the road begins: up the long way, and gone. */
	begin(): void {
		const was = this.scene;
		this.scene = "play";
		if (!this.started) {
			return;
		}
		this.e.loop("drone", null);
		this.later = [];
		this.e.hush("music", 0.5);
		this.f.play("ui choose", { gain: MIX.ui });
		if (was === "choose") {
			this.e.play("gear field boom 0", { bus: "tutti", in: 0.26, gain: 1.1 });
			const c = colourOf(this.hero);
			this.note(c.on, 55 + 7 + c.at, { bus: "tutti", gain: c.g, len: 0.3 });
			this.note(c.on, 55 + 15 + c.at, {
				bus: "tutti",
				in: 0.26,
				gain: c.g * 1.1,
				len: c.len,
			});
			[43, 51, 58, 62].forEach((m, i) => {
				this.note(i ? "metal" : "growl", m - (i ? 0 : 12), {
					bus: "tutti",
					in: 0.26,
					gain: 0.3,
					len: 2.2,
					pan: i * 0.5 - 0.75,
				});
			});
		}
	}
	/**
	 * Away, in the middle of a sentence. Everything that drove him is gone at
	 * once. What is left is wide, and waits for his last word.
	 */
	private win() {
		const e = this.e;
		const p = this.place;
		for (const b of ["end", "low", "music", "drums", "body"] as const) {
			e.hush(b, 0.25);
		}
		this.band.stop(0.3);
		e.loop("drone", null);
		e.loop("past", null);
		e.loop("string", null);
		this.held.clear();
		e.cover(18000, 0.5);
		e.gloves(20000);
		e.sink(20000);
		this.step = 0;
		this.later = [];
		this.lastWord.at = e.now;
		this.f.play("deed further", { gain: 0.8, room: 1, pitch: -3 });
		const t = p.tonic;
		const wait = p.chords[1];
		const hold = (k: number) => {
			if (!this.started || !this.won || this.lastWord.whole || k > 6) {
				return;
			}
			wait.pcs.slice(0, 4).forEach((pc, i) => {
				this.note("metal", above(48 + i * 5, t + pc), {
					gain: 0.16,
					in: i * 0.12,
					up: 0.9,
					pan: i * 0.5 - 0.75,
				});
			});
			this.after(e.now + 3.4, () => {
				hold(k + 1);
			});
		};
		this.after(e.now + 0.35, () => {
			e.set("music", 1, 0.2);
			hold(0);
		});
		/*
		 * nobody types, or nobody tells: then he says it himself, all but the last
		 * of it
		 */
		this.after(e.now + 6, () => {
			if (!this.lastWord.n) {
				this.sing(colourOf(this.hero), 0.05, { n: 4, bus: "words" });
			}
		});
	}
	/**
	 * The last word, written on the sky letter by letter. Every letter has its
	 * note. Only "my name" has enough of them, and the right to the last.
	 */
	private lastly(text: string, n: number) {
		const l = this.lastWord;
		if (!this.started || n <= l.n || l.whole) {
			return;
		}
		const mine = text === "my name";
		const c = colourOf(this.hero);
		const p = this.place;
		const e = this.e;
		l.text = text;
		const his = HIS[this.id];
		const map = mine
			? [0, 1, -1, 2, 3, -1, 4]
			: [...text].map((ch, i) => (ch === " " ? -1 : Math.min(3, i)));
		for (let i = l.n; i < n; i++) {
			const k = map[i] ?? 3;
			this.f.play("key last left", { gain: 0.5, room: 0.8 });
			if (k < 0 || k > 3) {
				continue;
			}
			this.note(c.on, p.tonic + his[k] + c.at, {
				bus: "words",
				gain: c.g * 1.1,
				len: c.len * 1.3,
				room: 0.9,
			});
			this.note("metal", p.tonic + his[k], {
				bus: "tutti",
				gain: 0.2 + 0.03 * k,
				len: 2.4,
				room: 0.8,
			});
			if (mine) {
				this.note("growl", above(28, p.tonic + his[k]), {
					bus: "tutti",
					gain: 0.2 + 0.08 * k,
					len: 1.8,
				});
				e.play(`gear ${this.quiet ? "last" : this.id} boom ${k % 3}`, {
					bus: "tutti",
					gain: 0.5 + 0.15 * k,
				});
			}
		}
		l.n = n;
		if (n < text.length) {
			return;
		}
		l.whole = true;
		this.later = [];
		if (mine) {
			/* home. It was the end's note all along; now it is his */
			const t = p.tonic;
			e.hush("music", 0.3);
			e.play("gear last boom 0", { bus: "tutti", gain: 1.2, room: 1 });
			this.note("sub", above(24, t), { bus: "deep", gain: 0.6 });
			this.f.play("ui unlock", { gain: 0.5 });
			this.note(c.on, t + HOME + c.at, {
				bus: "words",
				gain: c.g * 1.3,
				len: 3,
				room: 1,
			});
			[
				t - 24 > 30 ? t - 24 : t - 12,
				t - 12,
				t - 5,
				t + 4 - (his[1] === 16 ? 0 : 0),
				t + 7,
				t + 12,
			].forEach((m, i) => {
				this.note(i < 2 ? "growl" : "metal", m, {
					bus: "tutti",
					gain: [0.34, 0.26, 0.2, 0.2, 0.18, 0.18][i],
					pan: i * 0.3 - 0.75,
					room: 1,
				});
			});
			const rest = (k: number, g: number) => {
				if (!this.started || k > 2) {
					return;
				}
				[t - 12, t - 5, t, t + 4].forEach((m, i) => {
					this.note("metal", m, {
						bus: "tutti",
						gain: g * 1.5,
						up: 0.9,
						pan: i * 0.5 - 0.75,
						room: 1,
					});
				});
				this.after(e.now + 3.2, () => {
					rest(k + 1, g * 0.62);
				});
			};
			this.after(e.now + 1.4, () => {
				rest(0, 0.16);
			});
			this.after(e.now + 3.4, () => {
				this.sing(c, 0, { n: 5, g: 0.45, bus: "words" });
			});
		} else {
			/* it goes on leaning forward, and is not there */
			this.after(e.now + 0.9, () => {
				this.e.hush("music", 0.6);
				this.stir(1.6);
			});
		}
	}
	/** It is over. He begins his sentence; the end says the rest of it. */
	private lose() {
		const e = this.e;
		const p = this.place;
		const t = p.tonic;
		for (const b of [
			"drums",
			"music",
			"low",
			"end",
			"body",
			"keys",
			"tutti",
		] as const) {
			e.hush(b, 0.05);
		}
		this.band.stop();
		e.duck("drums", 0, 9, 0.1);
		this.held.clear();
		e.loop("drone", null);
		e.loop("past", null);
		e.loop("string", null);
		e.sink(20000);
		e.gloves(20000);
		e.cover(18000);
		e.gate(e.now + 0.02, 0.25);
		this.later = [];
		const c = colourOf(this.hero);
		this.f.play("deed grab", { bus: "words", gain: 0.9 });
		/* his first three notes, slower, and the third is cut off in the middle */
		const beat = Math.max(0.42, c.beat * 1.1);
		const cut = this.sing({ ...c, way: undefined }, 0.95, {
			n: 3,
			beat,
			bus: "words",
			g: 1.1,
			cut: 0.2,
		});
		const at = cut - TIME[2] * beat + 0.75;
		const home = above(40, t);
		this.cue(at - 0.2, (w) => {
			this.say(4, 1.9, { in: w, bus: "words", take: 0 });
		});
		const land = at + 0.02;
		this.cue(land, (w) => {
			this.note("under", above(28, t), { bus: "tutti", in: w, gain: 0.6 });
			for (const [k, g] of [
				[0, 0.3],
				[7, 0.18],
				[12, 0.16],
			] as const) {
				this.note("metal", home + k, {
					bus: "tutti",
					in: w,
					gain: g,
					pan: k / 12 - 0.5,
					room: 1,
				});
			}
		});
		this.cue(land + 1.5, (w) => {
			this.f.play("deed shut", { bus: "words", when: w, gain: 1.2, room: 0.8 });
		});
	}
	/**
	 * The sentence read back, by the only one who ever reads them to the end:
	 * lips, and one low string. If I got away he comes to where it breaks off,
	 * and waits, with his voice still up.
	 */
	read(text: string, won: boolean): void {
		this.over = true;
		this.scene = "read";
		if (!this.started) {
			return;
		}
		this.f.play("ui page", { gain: MIX.ui * 1.3 });
		const home = above(40, this.place.tonic);
		const [b, c] = ITS(this.id).map((n) => n - HOME);
		let t = 0.5;
		const syl: { t: number; m: number; k: number; g: number }[] = [];
		const words = text.trim().split(/\s+/).slice(-40);
		let since = 0;
		words.forEach((w, i) => {
			const n = vowels(w);
			const stop = /[,.]$/.test(w);
			const left = words.length - i;
			for (let k = 0; k < n; k++) {
				const down = 7 - Math.min(5, since * 0.45);
				const last = left === 1 && k === n - 1;
				const up = last
					? won
						? 7
						: 0
					: left === 1
						? won
							? 5
							: c
						: left === 2 && k === n - 1 && !won
							? b
							: down + (k === 0 && w.length > 3 ? 1.5 : 0);
				const s = (last ? 0.5 : 0.18) + (w.length / n > 4 ? 0.03 : 0);
				syl.push({
					t,
					m: home + up,
					k: last ? 2 : (w.charCodeAt(k % w.length) + k) % 4,
					g: last ? 1 : k === 0 && w.length > 3 ? 0.95 : 0.72,
				});
				t += s;
			}
			since++;
			t += 0.045;
			if (stop) {
				t += 0.32;
				since = 0;
			}
		});
		this.reading = { syl, from: this.e.now };
		this.e.bank.want([...SYLLABLES.map((_, i) => `say ${i}`), "talk 45"], true);
	}
	private read_(now: number) {
		const r = this.reading;
		if (!r) {
			return;
		}
		this.air(now);
		while (r.syl.length && now >= r.from + r.syl[0].t - 0.02) {
			const s = r.syl.shift() as (typeof r.syl)[number];
			const wait = Math.max(0, r.from + s.t - now);
			const next = r.syl[0];
			const len = next ? next.t - s.t + 0.04 : 0.6;
			this.e.play(`say ${s.k}`, {
				bus: "words",
				must: true,
				in: wait,
				gain: 0.5 * s.g,
				rate: this.rng.range(0.94, 1.06),
				len,
				room: 0.3,
			});
			this.e.play("talk 45", {
				bus: "words",
				must: true,
				in: wait,
				gain: 0.34 * s.g,
				rate: 2 ** ((s.m - 45) / 12),
				midi: Math.round(s.m),
				len,
				room: 0.3,
			});
		}
		if (!r.syl.length) {
			this.reading = null;
		}
	}
}
export const createScore = (o?: Settings) => new ComeTrueScore(o);
