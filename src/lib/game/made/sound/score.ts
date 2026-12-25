// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The music of Come True.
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
 * - A word that comes true: 0.24 s with nothing in it, then the biggest sound
 * there is, in the frame in which the picture burns.
 */

import { HEAVY, NOW, WHO } from "./bodies";
import { Engine, type Options, type Slot, type Voice } from "./engine";
import type { InstrumentName } from "./notes";
import { stepOf } from "./notes";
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
	type Place,
	placeOf,
	roomOf,
} from "./places";
import { SYLLABLES, TAKES } from "./voice";

export type { Options } from "./engine";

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
export const LAYERS = [12, 20, 34, 60];
/**
 * Which event of the game this hears. Everything the old score heard, and what
 * `play/paths.ts` added. Whatever it doesn't know it lets pass.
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
	won?: boolean;
	id?: string;
	who?: string;
	path?: unknown;
	paths?: { place?: string }[];
};
export type Heard = Happening | Loose;
/** `view()` of the rules, or any part of it. Read once a frame. */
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
}
export interface Settings extends Options {
	/**
	 * Two ways of being driven were tried. `hands`: the keys strike everything.
	 * `wheel`: a pulse is learnt from the hands and runs by itself.
	 */
	drive?: "hands" | "wheel";
	/**
	 * Two voices for the end were tried. `reader`: somebody comes to the end of a
	 * sentence. `dot`: only the full stop, in perfect time.
	 */
	end?: "reader" | "dot";
}

const WORD: Record<Axis, [plus: string, minus: string]> = {
	size: ["enormous", "tiny"],
	heat: ["burning", "frozen"],
	noise: ["loud", "asleep"],
	heart: ["kind", "hungry"],
	body: ["iron", "paper"],
	water: ["wet", "dry"],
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
/** What a move sounds like when a word of it is done. */
const DID: Record<string, string> = {
	over: "slab",
	far: "leap",
	short: "short",
	hold: "hold",
	slip: "slip",
	top: "top",
	thread: "thread",
	clip: "clip",
	faster: "carve",
	spill: "spill",
	push: "push",
	fly: "fly",
	sag: "sag",
	stride: "stride",
	buck: "buck",
	stroke: "stroke",
	breath: "breath",
	gulp: "stroke",
	gasp: "gasp",
	lift: "gust",
	carry: "gust",
	dip: "dip",
	bump: "slab",
	through: "wall",
	bounce: "bounce",
	under: "under",
	knew: "knew",
};
/** How something is met, when there is more to it than its own blow. */
const MET: Record<string, string> = {
	slide: "carve",
	climb: "top",
	ladder: "hold",
	swim: "stroke",
	through: "tear",
	carry: "stride",
	step: "hop",
	nip: "hop",
	squeeze: "hold",
	pass: "hop",
	tiptoe: "hold",
};
const TAKES_OF: Record<string, number> = {
	low: 3,
	mid: 4,
	hi: 4,
	edge: 3,
	fill: 2,
	top: 3,
	big: 1,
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
const DRUM = [1, 0.93, 0.79, 0.7, 0.6];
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

export class ComeTrueScore implements Score {
	private e!: Engine;
	private rng = new Rng(11);
	private place: Place = placeOf("field");
	private id = "field";
	private before = "field";
	private chord: Chord = this.place.chords[0];
	private started = false;
	private over = false;
	private scene: "play" | "choose" | "read" = "play";
	private hero = "";
	private look_: Look = {};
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
	private beat = 0;
	/** How many layers are in, and how many clean letters towards the next. */
	layer = 0;
	private clean = 0;
	private hole = false;
	private takes = 0;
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
	private coat: { word: string; left: number } | null = null;
	private ticking = 0;
	// what is going on
	private quietTill = 0;
	private burstAt = -9;
	private saidAt = -9;
	private chained = -9;
	private breath = { at: 0, stage: 0, noise: 0, v: null as Voice | null };
	private awake_ = false;
	private bite = 0;
	private reading: {
		syl: { t: number; m: number; k: number; g: number; rate: number }[];
		from: number;
	} | null = null;
	private wheel = { next: 0, period: 0.17, n: 0, till: 0 };
	private waiting: { h: Heard; at: number } | null = null;
	/**
	 * Set this if the picture says when a blow lands (`act`). Then `met` leaves
	 * the blow to it.
	 */
	acts = false;
	constructor(private readonly o: Settings = {}) {}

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
		this.e = new Engine(ctx, this.o);
		this.started = true;
		this.over = false;
		this.scene = "play";
		this.rng = new Rng(11);
		this.idle = 0;
		this.gait = clamp(60 / Math.max(30, bpm) / 4, 0.1, 0.32);
		this.keyAt =
			this.stepAt =
			this.spokeAt =
			this.burstAt =
			this.saidAt =
			this.chained =
				-9;
		this.word =
			this.words =
			this.i =
			this.letters =
			this.layer =
			this.clean =
			this.step =
			this.spoken =
			this.bent =
			this.beat =
			this.bite =
			this.takes =
				0;
		this.fear = this.fearTo = this.heldFor = this.quietTill = 0;
		this.open = true;
		this.hole = this.awake_ = false;
		this.lastCh = "";
		this.past = [];
		this.ringing = [];
		this.ghosts = [];
		this.held.clear();
		this.coat = null;
		this.endCoat = "";
		this.reading = null;
		this.later = [];
		this.look_ = {};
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
		if (this.started) {
			this.e.volume(v);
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
		if (v.hero) {
			this.hero = WHO[v.hero.id] ?? v.hero.id;
		}
	}
	/** Who travels: a rider's name, or what the rules call him. */
	who(id: string): void {
		this.hero = WHO[id] ?? id;
		if (this.started) {
			this.e.bank.want([0, 1, 2].map((t) => `hero ${this.hero} ${t}`));
		}
	}

	advance(dt: number): void {
		if (!this.started) {
			return;
		}
		this.idle += dt;
		const e = this.e;
		e.bank.pump();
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
		this.heldFor = Math.max(0, this.heldFor - dt);
		if (this.reading) {
			this.read_(now);
			return;
		}
		if (this.over || this.scene === "choose") {
			this.air();
			return;
		}
		this.stepping(now);
		this.air();
		this.travel();
		if (this.id === "nursery") {
			this.sleeper(now, dt);
		}
		if (this.o.drive === "wheel") {
			this.turning(now);
		}
		// a pause: the music steps out of the way, and whatever is behind can be
		// heard
		const long = Math.max(0.5, this.gait * 2.6);
		if (!this.hole && this.idle > long && this.words > 0) {
			this.hole = true;
			e.set("music", 0.3, 0.35);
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
				if ((h as { won: boolean }).won) {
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
		if (h.kind === "read") {
			this.read(x.text ?? "", !!x.won);
			return;
		}
		if (h.kind === "choose") {
			this.choosing(x.who ?? x.id ?? "");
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
				this.link(s.what, s.depth, s.a === "end" || s.b === "end");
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
				this.act(x.who ?? x.thing ?? "", x.what ?? "");
				break;
			case "did":
				this.did(x.what ?? "", x.k ?? 0.5, x.gain ?? 0);
				break;
			case "move":
				if (x.move !== "run") {
					this.body("move leap 0", 0.24, { rate: 0.8 });
				}
				break;
			case "land":
				this.body("move slab 1", 0.5, { rate: 0.72 });
				this.e.play(`kit ${this.kit} big 0`, { bus: "drums", gain: 0.4 });
				break;
			case "hop": {
				const far = Number(x.to) - Number(x.from);
				this.body(`move hop ${this.takes++ % 2}`, 0.34, {
					pan: clamp(far * 0.4, -0.6, 0.6),
				});
				break;
			}
			case "fork": {
				for (const q of x.paths ?? []) {
					if (q.place) {
						this.expect(q.place);
					}
				}
				const m = near(this.chord, this.place.tonic, this.place.tonic + 7);
				[0, 2, 4].forEach((n, i) => {
					this.note(
						this.place.lead,
						along(this.chord, this.place.tonic, m, n),
						{
							bus: "music",
							gain: 0.12,
							in: 0.02 + i * 0.09,
							pan: (i - 1) * 0.6,
						},
					);
				});
				break;
			}
			case "took":
				this.e.play(`kit ${this.kit} big 0`, { bus: "drums", gain: 0.36 });
				break;
			case "wrote":
				for (let i = 0; i < Math.min(5, x.letters ?? 2); i++) {
					this.e.play(`kit ${this.kit} top ${i % 2}`, {
						bus: "drums",
						gain: 0.13,
						in: i * 0.028,
					});
				}
				break;
			case "ground":
				this.body("deed turn", 0.3, { rate: 0.8 });
				break;
			case "struck":
				this.e.play("deed shut", {
					bus: "end",
					gain: 0.25,
					rate: 1.3,
					pan: 0.3,
				});
				break;
			case "quirk":
				this.quirk(x.what ?? "", x.k ?? 0.5);
				break;
			case "trait":
				if (x.what === "lost" || x.what === "saved") {
					this.traveller(0.4);
				}
				break;
			case "learnt":
				this.rise(3, 0.16);
				break;
		}
	}

	// ---------------------------------------------------------------- the hands
	private get kit() {
		return this.id;
	}
	/**
	 * Something close is played if the very sound has not been made yet: a key
	 * waits for nothing.
	 */
	private note(
		name: InstrumentName,
		midi: number,
		o: Parameters<Engine["play"]>[1] = {},
	) {
		const st = stepOf(name);
		let base = Math.round(midi / st) * st;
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
	private drum(
		which: string,
		gain: number,
		o: Parameters<Engine["play"]>[1] = {},
	) {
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
		let name = `kit ${this.kit} ${which} ${k}`;
		if (!b.has(name)) {
			for (let i = 1; i < n; i++) {
				if (b.has(`kit ${this.kit} ${which} ${(k + i) % n}`)) {
					name = `kit ${this.kit} ${which} ${(k + i) % n}`;
					break;
				}
			}
			if (!b.has(name) && b.has(`kit ${this.before} ${which} 0`)) {
				name = `kit ${this.before} ${which} 0`;
			}
		}
		return this.e.play(name, {
			bus: "drums",
			must: which !== "big",
			gain:
				gain *
				this.place.mix.drum *
				this.place.mix.all *
				(which === "edge" ? Math.max(0.75, ground) : ground),
			rate,
			...o,
		});
	}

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
			e.set("music", 1, 0.12);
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
	/** The first letter of a word: the big drum, and the tune. */
	private first(ch: string | undefined, side: number) {
		const p = this.place;
		const t = p.tonic;
		this.open = false;
		this.i = 0;
		this.letters++;
		this.wordFrom = this.e.now;
		const tune = p.tune[(this.words >> 4) % p.tune.length];
		let m = t + tune[this.word % 16];
		if (this.bent > 0) {
			m = near(this.chord, t, m);
		}
		this.mel = m;
		this.figure =
			p.figures[(this.words * 5 + (this.words >> 4)) % p.figures.length];
		this.past.push(m);
		if (this.past.length > 24) {
			this.past.shift();
		}
		this.strike(m, 1, side, ch);
		const quiet = this.id === "nursery";
		if (this.o.drive !== "wheel" || quiet) {
			this.drum("low", 0.7 + 0.06 * this.layer);
			if (this.layer >= 2 && !quiet) {
				this.e.play(`kit ${this.kit} fill 0`, {
					bus: "drums",
					gain: 0.2 * p.mix.drum * p.mix.all,
					rate: DRUM[this.step] * 0.75,
				});
			}
		}
		// nearer: its note is under every second word, then under every one
		if (
			this.step >= 1 &&
			!quiet &&
			this.heldFor <= 0 &&
			(this.step >= 2 || this.word % 2 === 0)
		) {
			this.note("under", above(28, t), {
				bus: "end",
				gain: [0, 0.3, 0.42, 0.48, 0.52][this.step],
				len: 0.5,
			});
		}
		if (this.step >= 4 && !quiet) {
			this.e.play(`kit ${this.kit} big 0`, {
				bus: "drums",
				gain: 0.3 * p.mix.drum,
				rate: 0.9,
				len: 0.4,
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
		this.strike(m, 0.56 + 0.12 * (this.i % 2 === 0 ? 1 : 0), side, ch);
		if (this.o.drive === "wheel" && this.id !== "nursery") {
			return;
		}
		const quiet = this.id === "nursery";
		const g = [0.42, 0.52, 0.6, 0.66, 0.72][this.layer];
		const accent = this.layer >= 2 && this.i % 3 === 0 ? 1.45 : 1;
		this.drum(side < 0 ? "mid" : "hi", g * accent, { pan: side * 0.22 });
		if (this.layer >= 1 && this.i % 2 === 1 && !quiet && this.step < 2) {
			this.drum("top", 0.17 + 0.04 * this.layer, { pan: 0.3 });
		}
		// thicker as it comes: low strings on the key note, on every second letter,
		// then on every one
		if (
			this.step >= 3 &&
			!quiet &&
			this.heldFor <= 0 &&
			(this.step === 4 || this.i % 2 === 1)
		) {
			this.note(
				"chug",
				above(33, p.tonic) + (this.step === 4 && this.i % 4 === 3 ? 1 : 0),
				{ bus: "end", gain: this.step === 4 ? 0.5 : 0.44, pan: -0.15 },
			);
		}
		// slow hands: the stick bounces once, half way to where the next key will
		// be. If the key comes first the bounce is taken back
		if (this.gait > 0.19 && !quiet) {
			this.ghosts.push(
				this.drum(side < 0 ? "hi" : "mid", 0.16 + 0.03 * this.layer, {
					in: this.gait * 0.5,
					pan: -side * 0.3,
				}),
			);
		}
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
		const quiet = this.id === "nursery";
		void gap;
		if (this.bent > 0) {
			this.bent--;
		} else if (this.word % 2 === 0) {
			this.chord = p.chords[(this.word >> 1) % p.chords.length];
			if (!quiet) {
				this.pad();
			}
		}
		if (this.words > 1 && p.mix.bass) {
			this.note(
				p.bass,
				above(
					34,
					p.tonic + (this.word % 2 ? this.chord.pcs[1] : this.chord.bass),
				),
				{
					gain: (this.word % 2 ? 0.7 : 1) * p.mix.bass * p.mix.all,
					len: Math.max(0.35, this.gait * 7),
				},
			);
		}
		if (this.o.drive !== "wheel" || quiet) {
			this.drum("edge", quiet ? 0.5 : 0.46 + 0.06 * this.layer, { pan: -0.12 });
			if (quick && !quiet) {
				for (let i = 1; i <= 2; i++) {
					this.ghosts.push(
						this.drum("fill", (0.3 + 0.05 * this.layer) * (0.8 + i * 0.1), {
							in: this.gait * 0.36 * i,
							pan: 0.2 - 0.2 * i,
						}),
					);
				}
			}
		}
		if (this.words % 2 === 0) {
			this.traveller(quiet ? 0.1 : 0.17);
		}
		if (this.layer >= 4 && this.words % 4 === 0 && !quiet) {
			this.drum("big", 0.3);
		}
		if (this.id === "circus") {
			this.bite = (this.bite + 1) % 4;
			if (this.bite === 0) {
				if (this.look_.quirk?.place !== "circus") {
					this.body("move jaw 0", 0.5);
				}
			} else if (this.bite === 2) {
				this.body("move gape 0", 0.2);
			}
		}
	}
	private strike(m: number, force: number, side: number, ch?: string) {
		const p = this.place;
		const e = this.e;
		const fast = clamp((this.gait / 0.16) ** 0.35, 0.78, 1.1);
		const gain =
			p.mix.lead *
			p.mix.all *
			force *
			fast *
			(this.step >= 4 ? 1.2 : 1) *
			(1 +
				0.6 * Math.max(0, 1 - (GROUND[this.look_.going?.move ?? "run"] ?? 1))) *
			this.rng.range(0.92, 1.08);
		/* where there is no drum the note carries the key by itself */
		let name = p.lead;
		const st = stepOf(name);
		const near_ = Math.round(m / st) * st;
		if (
			![0, st, -st, 2 * st, -2 * st, 3 * st, -3 * st].some((d) =>
				e.bank.has(`note ${p.lead} ${near_ + d}`),
			)
		) {
			name = placeOf(this.before).lead;
		}
		/* just arrived, and nothing here has been made yet */
		if (this.coat?.word === "frozen" && p.lead !== "thimble") {
			name = "shard";
		}
		let hi = m;
		while (hi > 86) {
			hi -= 12;
		}
		if (this.coat?.word === "enormous" || this.step >= 4) {
			hi -= 12;
		}
		while (hi < 52) {
			hi += 12;
		}
		if (this.coat?.word === "tiny") {
			hi += hi > 74 ? 0 : 12;
		}
		const v = this.note(name, hi, {
			bus: "keys",
			must: true,
			gain,
			pan: side * 0.14,
			len: Math.min(p.ring, Math.max(0.16, this.gait * 3.4)),
		});
		if (v) {
			this.ringing.push(v);
		}
		this.last = m;
		while (this.ringing.length > (this.gait < 0.13 ? 3 : 4)) {
			e.fade(this.ringing.shift() ?? null, 0.06);
		}
		if (this.coat && (force === 1 || this.i % 2 === 1)) {
			e.play(`grain ${this.coat.word} ${this.rng.int(3)}`, {
				bus: "keys",
				gain:
					0.2 *
					clamp(this.coat.left / 10, 0.4, 1) *
					p.mix.all *
					(this.id === "nursery" ? 0.4 : 1),
				pan: side * 0.3,
				rate: this.rng.range(0.94, 1.06),
			});
		}
		void ch;
		// the nail on the key. As the end comes near and everything sinks, this is
		// what stays sharp under the hands
		if (this.step >= 3 || this.id === "nursery") {
			e.play(`deed ink ${this.i % 4}`, {
				bus: "keys",
				must: true,
				gain: this.id === "nursery" ? 0.07 : 0.17,
				rate: this.rng.range(0.9, 1.1),
			});
		}
		if (this.id === "mirror" && force === 1 && this.layer >= 1) {
			this.note("twice", near(this.chord, p.tonic, 2 * (p.tonic + 7) - m), {
				bus: "keys",
				gain: gain * 0.4,
				pan: -side * 0.5,
			});
		}
	}
	/** Held notes that stay where they can. */
	private pad() {
		const p = this.place;
		if (!p.mix.pad || this.layer < 1 || this.step >= 4) {
			return;
		}
		const t = this.e.now;
		const want = this.chord.pcs
			.slice(0, 3)
			.map((pc) => above(p.tonic > 60 ? 50 : 48, p.tonic + pc));
		for (const [m, h] of this.held) {
			if (!want.includes(m) || t - h.at > 2.6) {
				this.e.fade(h.v, 0.4);
				this.held.delete(m);
			}
		}
		want.forEach((m, i) => {
			if (!this.held.has(m)) {
				this.held.set(m, {
					v: this.note(p.pad, m, {
						gain: p.mix.pad * p.mix.all * (0.8 + 0.1 * this.layer),
						pan: (i - 1) * 0.4,
						len: 3,
					}),
					at: t,
				});
			}
		});
	}
	/** One more has come in. */
	private entrance() {
		if (this.id === "nursery") {
			return;
		}
		this.drum("big", 0.34 + 0.05 * this.layer);
		this.rise(2 + this.layer, 0.1);
	}
	private rise(n: number, gain: number) {
		const p = this.place;
		let m = near(this.chord, p.tonic, p.tonic + 7);
		for (let i = 0; i < n; i++) {
			this.note(p.lead, m, {
				bus: "music",
				gain,
				in: 0.05 + i * 0.05,
				len: 0.25,
			});
			m = along(this.chord, p.tonic, m, 1);
		}
	}
	/** A wrong letter: low, dry, and something that was there is gone. */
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
		if (this.id === "nursery") {
			e.play("deed fluff 0", { bus: "keys", must: true, gain: 0.5 });
			e.play("move clip 0", { bus: "body", gain: 0.22, rate: 1.5, pan: 0.4 });
			this.disturb(0.34);
			return;
		}
		e.play(`deed fluff ${this.takes++ % 3}`, {
			bus: "keys",
			must: true,
			gain: 0.6,
		});
		e.hush("drums", 0.05);
		if (had >= 1) {
			for (const [, h] of this.held) {
				e.fade(h.v, 0.12);
			}
			this.held.clear();
		}
		e.duck("music", 0.35, 0.12, 0.6);
		this.traveller(0.2, 0.8);
	}
	/** A key where there is no music to play: the last page, the choosing. */
	private tap(good: boolean) {
		this.e.play(good ? `deed ink ${this.takes++ % 4}` : "deed fluff 0", {
			bus: "keys",
			must: true,
			gain: good ? 0.26 : 0.4,
			rate: this.rng.range(0.94, 1.06),
		});
		if (good && this.scene === "choose") {
			this.note("felt", [55, 58, 62, 65, 67, 70][this.rng.int(6)], {
				bus: "keys",
				must: true,
				gain: 0.16,
				len: 0.5,
			});
		}
	}
	private body(
		name: string,
		gain: number,
		o: Parameters<Engine["play"]>[1] = {},
	) {
		return this.e.play(name, {
			bus: "body",
			gain: gain * (this.id === "nursery" ? 0.35 : 1),
			...o,
		});
	}
	private traveller(gain: number, rate = 1) {
		if (this.hero) {
			this.body(`hero ${this.hero} ${this.takes++ % 3}`, gain, {
				rate: rate * this.rng.range(0.95, 1.05),
				pan: 0.05,
			});
		}
	}

	/**
	 * The other idea for the drive: a pulse learnt from the hands. It runs on by
	 * itself for a beat or two when they stop.
	 */
	private turning(now: number) {
		const w = this.wheel;
		if (this.idle > this.gait * 4 || this.words < 1 || this.id === "nursery") {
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
		const quiet = this.id === "nursery";
		if (to !== this.step && now - this.stepAt > 0.7) {
			const up = to > this.step;
			this.step = to;
			this.stepAt = now;
			if (!quiet && now > this.quietTill && this.words > 1) {
				if (up) {
					this.e.play("deed nearer", {
						bus: "end",
						gain: 0.3 + 0.09 * to,
						rate: [1, 1, 0.89, 0.79, 0.7][to],
					});
				} else {
					this.e.play("deed further", {
						bus: "end",
						gain: 0.2,
						rate: 1 + 0.1 * (4 - to),
					});
				}
			}
			if (!up && this.step < 3) {
				this.e.hush("end", 0.3);
			}
		}
		const s = this.heldFor > 0 || this.awake_ ? 0 : this.step;
		const grow = s ? clamp((this.fear - STEPS[s - 1]) / 0.2, 0, 1) : 0;
		const root = above(26, this.place.tonic);
		this.e.loop("drone", "loop rope", {
			bus: "end",
			gain:
				(quiet ? 0.09 : 1) *
				[0, 0.13, 0.19, 0.26, 0.42][s] *
				(0.8 + 0.2 * grow),
			f: [90, 240, 260, 330, 560][s],
			q: 0.7,
			rate: 2 ** ((root - 45) / 12),
			tau: 0.3,
		});
		this.e.cover(
			Math.min(this.place.cover ?? 18000, [18000, 10000, 5000, 2600, 1300][s]),
		);
		this.e.gloves([20000, 13000, 9000, 6500, 4600][s]);
	}
	/**
	 * It says the end of a sentence: seldom from far away, and at every other
	 * word from close by. In a pause it says the end of yours.
	 */
	private speaks(now: number) {
		if (this.heldFor > 0 || this.step < 1 || this.words < 2) {
			return;
		}
		const gap = [99, 8, 5, 3, 1.7][this.step];
		const wait = now - this.spokeAt;
		const near_ = this.step;
		if (this.o.end === "dot") {
			const beat = [9, 1.9, 1.3, 0.85, 0.5][near_];
			if (now >= this.ticking) {
				this.ticking = (this.ticking < now - beat ? now : this.ticking) + beat;
				this.e.play(`dot ${near_}`, {
					bus: "end",
					gain: [0, 0.3, 0.42, 0.55, 0.7][near_],
					pan: lerp(-0.6, 0, near_ / 4),
				});
				this.e.gate(now + 0.03, 0.09);
			}
			return;
		}
		const pause =
			this.hole && this.idle > Math.max(0.55, this.gait * 2.8) && wait > 2.4;
		const between = !this.hole && this.open && wait > gap;
		if (!pause && !between) {
			return;
		}
		this.say(near_, pause ? 1.25 : 1);
	}
	private say(
		step: number,
		loud = 1,
		o: { in?: number; bus?: "end" | "words"; take?: number } = {},
	) {
		const now = this.e.now;
		this.spokeAt = now;
		const home = above(40, this.place.tonic);
		const take = o.take ?? this.spoken++ % TAKES;
		const small =
			this.endCoat === "tiny" ? 1.5 : this.endCoat === "enormous" ? 0.75 : 1;
		const soft =
			this.endCoat === "asleep" ? 0.5 : this.endCoat === "loud" ? 1.3 : 1;
		const name = `end ${home} ${step} ${take}`;
		const v = this.e.play(name, {
			bus: o.bus ?? "end",
			in: o.in,
			gain:
				[0, 0.3, 0.42, 0.54, 0.66][step] *
				loud *
				soft *
				(this.id === "nursery" ? 0.36 : 1),
			pan: lerp(-0.65, 0, (step - 1) / 3),
			rate: small,
			midi: home,
		});
		this.e.bank.want(
			[0, 1].map((t) => `end ${home} ${Math.min(4, step + 1)} ${t}`),
		);
		// after a full stop there is nothing: the room is shut, and opens again for
		// whatever comes next
		if (v && step >= 2) {
			this.e.gate(v.to - 0.3, 0.3);
		}
	}

	// ---------------------------------------------------------------- what
	// happens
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
		const place = of === "place";
		const thing = NOW[of] ?? of;
		const again = now - this.saidAt < 0.6;
		this.saidAt = now;
		const at = again ? Math.max(BURST, this.burstAt - now + 0.3) : BURST;
		this.burstAt = now + at;
		this.quietTill = now + at + 1.1;
		this.bent = 3;
		this.chord = BENT[word];
		if (end) {
			this.endCoat = word;
		} else {
			this.coat = { word, left: 26 };
		}
		e.bank.want(
			[
				...(HEAVY[thing] === undefined ? [] : [`beast ${thing}`]),
				...[0, 1, 2].map((t) => `grain ${word} ${t}`),
			],
			true,
		);
		const calm = this.id === "nursery" ? 0.42 : 1;
		for (const v of this.ringing) {
			e.fade(v, 0.05);
		}
		this.ringing = [];
		for (const [, h] of this.held) {
			e.fade(h.v, 0.06);
		}
		this.held.clear();
		for (const g of this.ghosts) {
			e.unsay(g);
		}
		this.ghosts = [];
		if (!again) {
			for (const b of ["drums", "music", "end", "body"] as const) {
				e.duck(b, 0, at - 0.012, 0.012);
			}
			e.gate(now, at - 0.01);
		}
		for (const [b, to, s, back] of [
			["drums", 0.42, 0.5, 1],
			["music", 0.2, 0.9, 1.4],
			["end", 0.15, 0.9, 1.2],
			["keys", 0.6, 0.35, 0.8],
		] as const) {
			e.duck(b, to, s, back, now + at);
		}
		const root = this.place.tonic + 7;
		let up = ((root - 38 + 6 + 1200) % 12) - 6;
		if (Math.abs(up) > 3) {
			const other = ((up + 7 + 6) % 12) - 6;
			if (Math.abs(other) < Math.abs(up)) {
				up = other;
			}
		}
		const rate = 2 ** (up / 12) * (end ? 0.8 : me ? 1.06 : 1);
		const back = this.id === "mirror" ? " back" : "";
		e.play(`hit ${word}${back}`, {
			bus: "words",
			in: at,
			gain:
				calm *
				(again ? 0.7 : 1) *
				(end ? 0.9 : 1) *
				(word === "hungry" ? 1.25 : 1),
			rate,
			pan: end ? -0.35 : 0,
		});
		if (HEAVY[thing] !== undefined && !again) {
			this.act(thing, "answers", {
				in: at + 0.55,
				rate: { enormous: 0.7, tiny: 1.6, asleep: 0.84, frozen: 1.1 }[word],
				gain: 0.34 * ({ asleep: 0.5, loud: 1.4, tiny: 0.6 }[word] ?? 1),
			});
		}
		if (end) {
			e.hush("end", 0.05);
			this.spokeAt = now + 1.2;
		}
		if (this.id === "nursery") {
			this.disturb(word === "loud" ? 0.5 : word === "asleep" ? -0.6 : 0.12);
		}
		void place;
	}
	/**
	 * One thing leads to another, each when the picture shows it, and each a step
	 * lower and heavier than the one before.
	 */
	private link(what: string, depth: number, end: boolean) {
		const now = this.e.now;
		const at = Math.max(
			Math.min(2.4, 0.18 + 0.42 * depth),
			this.chained - now + 0.12,
		);
		this.chained = now + at;
		const d = clamp(Math.round(depth), 1, 8);
		this.body(
			`deed ${DEED[what] ?? "further"}`,
			Math.min(0.72, 0.42 + 0.05 * d),
			{ in: at, rate: 1.06 - 0.05 * d, pan: d % 2 ? 0.25 : -0.2 },
		);
		this.e.play(`kit ${this.kit} low 0`, {
			bus: "words",
			in: at,
			gain: (0.3 + 0.06 * d) * (this.id === "nursery" ? 0.2 : 1),
			rate: 1.05 - 0.06 * d,
		});
		const p = this.place;
		this.note(
			p.lead,
			along(this.chord, p.tonic, near(this.chord, p.tonic, p.tonic - 3), d),
			{ bus: "words", in: at, gain: 0.26, len: 0.5 },
		);
		if (end && what === "eat") {
			this.say(3, 1.1, { in: at + 0.5, bus: "words", take: 1 });
		}
	}
	/**
	 * Something with weight has done something. `what` may be anything the
	 * picture has a word for.
	 */
	private act(
		who: string,
		what: string,
		o: { in?: number; rate?: number; gain?: number } = {},
	) {
		const t = NOW[who] ?? who;
		const w = HEAVY[t];
		if (w === undefined) {
			return;
		}
		const at = o.in ?? 0;
		this.body(`beast ${t}`, o.gain ?? 0.46 + 0.4 * w, {
			in: at,
			rate: o.rate ?? 1,
		});
		if (w >= 0.6 && what !== "answers") {
			this.e.duck("music", 1 - 0.7 * w, 0.18, 0.7, this.e.now + at);
			this.e.duck("drums", 1 - 0.45 * w, 0.12, 0.5, this.e.now + at);
		}
	}
	private met(how: string, thing: string, letters: number) {
		this.coat = null;
		const move = MET[how];
		if (thing === "end") {
			this.body("move under 0", 0.6);
			return;
		}
		if (move) {
			this.body(`move ${move} 0`, 0.42);
		}
		if (!this.acts && (!move || letters < -4)) {
			this.act(thing, how, { in: move ? 0.09 : 0 });
		}
		const p = this.place;
		const t = p.tonic;
		if (letters > 0) {
			this.rise(clamp(Math.ceil(letters / 3) + 1, 2, 4), 0.16);
		} else if (letters < 0) {
			const m = near(this.chord, t, t - 8);
			[0, -1, -2].forEach((n, i) => {
				this.note("under", along(this.chord, t, m, n), {
					bus: "body",
					gain: 0.3,
					in: 0.05 + i * 0.09,
					len: 0.3,
				});
			});
		}
	}
	private holds(letters: number) {
		this.heldFor = clamp(letters * Math.max(0.12, this.gait), 0.8, 5);
		this.e.hush("end", 0.08);
		this.body("deed creak", 0.36, { in: 0.1, pan: -0.5, len: this.heldFor });
		this.body("move bounce 0", 0.5, { pan: -0.4 });
		if (this.heldFor > 2.2) {
			this.body("deed creak", 0.32, {
				in: 1.9,
				pan: -0.5,
				rate: 0.88,
				len: this.heldFor - 1.9,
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
		this.quietTill = now + 2;
		for (const b of ["drums", "music", "body", "end"] as const) {
			e.duck(b, 0, 1.25, 1.4);
		}
		e.duck("keys", 0.3, 1.1, 1);
		for (const v of this.ringing) {
			e.fade(v, 0.04);
		}
		this.ringing = [];
		e.hush("drums", 0.03);
		e.hush("music", 0.05);
		e.hush("end", 0.03);
		this.held.clear();
		e.gate(now, 0.12);
		e.play("deed shut", { bus: "words", gain: 0.8, rate: 1.25 });
		this.say(3, 1.9, { in: 0.46, bus: "words", take: 1 });
	}
	private did(what: string, k: number, gain: number) {
		const m = DID[what];
		if (!m) {
			return;
		}
		const big = ["wall", "under", "spill", "gasp", "short", "fly"].includes(m);
		this.body(`move ${m} ${this.takes++ % 2}`, big ? 0.85 : 0.5 + 0.25 * k, {
			rate:
				m === "hold"
					? 1 + 0.25 * k
					: m === "carve" || m === "thread"
						? 0.85 + 0.35 * k
						: this.rng.range(0.94, 1.06),
		});
		if (big && gain < 0) {
			this.e.duck("music", 0.3, 0.2, 0.7);
		}
	}
	private quirk(what: string, k: number) {
		switch (what) {
			case "tip":
				this.body("move shelf", 0.62, { pan: -0.3 });
				break;
			case "flood":
				this.body("move wave", 0.7, { rate: 0.85 });
				break;
			case "dry":
				this.body("move wave", 0.4, { rate: 1.3 });
				break;
			case "rise": /* one of these comes with every word: the rain and the swell follow the height by themselves, in `air` */
			case "ebb":
				break;
			case "echo":
				for (let i = 0; i < 3; i++) {
					this.note("horn", near(this.chord, this.place.tonic, this.mel - 12), {
						bus: "body",
						gain: 0.3 * 0.55 ** i,
						in: 0.1 + i * 0.72,
						pan: [-0.2, 0.6, -0.7][i],
					});
				}
				break;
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
				this.body("move jaw 0", 0.5);
				break;
			case "bite":
				this.body("move jaw 0", 0.8);
				this.e.duck("music", 0.3, 0.15, 0.6);
				break;
			case "carried":
			case "glide":
				this.body("move carve 0", 0.2 + 0.24 * k, { rate: 0.8 });
				break;
			case "stop":
				this.body("move spill 0", 0.6);
				break;
			case "cross":
				this.body("deed turn", 0.4, { rate: 1.3 });
				break;
			case "tear":
				this.body("move tear", 0.66, { pan: -0.4 });
				break;
			case "open":
				break;
		}
	}

	// ---------------------------------------------------------------- where I am
	/**
	 * Get a place's sounds made before anybody is there. `soon`: somebody is. A
	 * fork does this by itself for wherever its paths lead.
	 */
	expect(id: string, soon = false): void {
		const p = placeOf(id);
		const room = roomOf(id);
		const b = this.e.bank;
		const kit = Object.entries(TAKES_OF).flatMap(([k, n]) =>
			Array.from({ length: n }, (_, i) => `kit ${room} ${k} ${i}`),
		);
		const notes = (n: InstrumentName, lo: number, hi: number) => {
			const st = stepOf(n);
			const a: string[] = [];
			for (let m = Math.round(lo / st) * st; m <= hi + st / 2; m += st) {
				a.push(`note ${n} ${m}`);
			}
			return a;
		};
		const home = above(40, p.tonic);
		const back = room === "mirror" ? " back" : "";
		const first = [
			...kit.filter((n) => /(low|mid|hi|edge) 0$/.test(n)),
			...notes(p.lead, p.tonic - 9, p.tonic + 21),
			`room ${room}`,
			`air ${room}`,
			...kit,
			...notes(p.bass, 34, 46),
			...notes(p.pad, 48, 62),
			...notes("under", 28, 46),
			...notes("chug", 33, 45),
		];
		const then = [
			"loop rope",
			"deed nearer",
			"deed further",
			...[1, 2, 3, 4].flatMap((s) =>
				[0, 1].map((t) => `end ${home} ${s} ${t}`),
			),
			...({
				nursery: ["breath in", "breath out", "breath catch"],
				circus: ["move jaw 0", "move gape 0"],
				library: ["move shelf"],
				harbour: ["move wave"],
				last: ["move tear"],
			}[room as "last"] ?? []),
			...Object.values(WORD)
				.flat()
				.map((w) => `hit ${w}${back}`),
		];
		b.want(first, soon);
		b.want(then);
	}
	private enter(id: string, first = false) {
		const p = placeOf(id);
		const room = roomOf(id);
		if (room === this.id) {
			return;
		}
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
			this.e.bank.want([
				"deed fluff 0",
				...[0, 1, 2, 3].map((t) => `deed ink ${t}`),
				"deed shut",
				"loop air",
				"deed turn",
				...[
					"thread",
					"carve",
					"slab",
					"hold",
					"stroke",
					"gust",
					"stride",
					"push",
					"top",
					"leap",
					"hop",
				].map((m) => `move ${m} 0`),
				"deed fluff 1",
				"deed fluff 2",
				"deed creak",
				"move bounce 0",
			]);
		}
		this.e.enter(room, p.wet, p.echo ?? 0);
		for (const [, h] of this.held) {
			this.e.fade(h.v, 0.6);
		}
		this.held.clear();
		if (first) {
			return;
		}
		if (this.id === "nursery") {
			this.e.hush("drums", 0.4);
			this.e.hush("end", 0.6);
			this.breath = { at: this.e.now + 0.6, stage: 0, noise: 0, v: null };
			return;
		}
		this.e.play("deed turn", { bus: "body", gain: 0.3 });
		this.drum("big", 0.6, { in: 0.05 });
	}
	private air() {
		const q = this.look_.quirk;
		const p = this.place;
		let g = p.mix.air * p.mix.all;
		let f = 12000;
		if (this.id === "harbour" && q) {
			g *= 0.7 + 0.8 * q.power;
			f = 2500 + 8000 * (1 - q.power);
		}
		if (this.id === "circus") {
			g *= 0.85 + 0.15 * (this.bite / 3);
		}
		if (this.awake_) {
			g = 0;
		}
		if (this.over || this.scene === "read") {
			g *= 0.35;
		}
		if (this.e.now < this.burstAt + 1) {
			return;
		}
		this.e.loop("air", `air ${this.id}`, { gain: g, f, tau: 0.3 });
	}
	/**
	 * The way I am going: two loops, bent by `going.power`. Under water the top
	 * of everything is gone.
	 */
	private travel() {
		const g = this.look_.going;
		const m = g?.move ?? "run";
		const k = g?.power ?? 0;
		const r = g?.risk ?? 0;
		let air = 0;
		let f = 700;
		let q = 0.8;
		let str: string | null = null;
		let sg = 0;
		let sr = 1;
		let sink = 20000;
		const small = this.id === "nursery" ? 0.35 : 1;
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
			sink = 620 - 280 * r;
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
			gain: air * 1.1 * small,
			f,
			q,
			type: "bandpass",
			tau: 0.12,
		});
		this.e.loop("string" as Slot, str, {
			bus: "body",
			gain: sg * 0.9 * small,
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
		const rate = 1 + 0.55 * b.noise;
		if (b.stage === 0) {
			b.v = this.e.play("breath in", {
				bus: "body",
				gain: 0.15 + 0.1 * b.noise,
				rate,
				pan: 0.25,
			});
			b.at = now + 1.75 / rate;
			b.stage = 1;
		} else {
			b.v = this.e.play("breath out", {
				bus: "body",
				gain: 0.18 + 0.1 * b.noise,
				rate,
				pan: 0.25,
			});
			b.at = now + (3.1 - 0.7 * b.noise) / rate;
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
		this.e.play("breath catch", {
			bus: "body",
			gain: 0.3,
			pan: 0.25,
			in: 0.09,
		});
		b.stage = 1;
		b.at = now + 1.5;
	}
	/** The eye opens. Nothing makes a sound but the keys. */
	private wake() {
		this.awake_ = true;
		const e = this.e;
		for (const b of ["body", "music", "drums", "end"] as const) {
			e.hush(b, 0.015);
		}
		e.gate(e.now, 3);
		e.set("drums", 0, 0.02);
		e.set("body", 0, 0.02);
		e.duck("keys", 0.12, 1, 0.8);
		this.quietTill = e.now + 3;
		e.loop("air", null);
		this.after(e.now + 3.2, () => {
			e.set("drums", 0.5, 0.6);
			e.set("body", 1, 0.6);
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

	// ---------------------------------------------------------------- before and
	// after
	/**
	 * The choosing: a wide, dark chord, and each of the ten says who he is as he
	 * is looked at.
	 */
	choose(): void {
		this.scene = "choose";
		if (!this.started) {
			return;
		}
		this.e.set("music", 1, 0.3);
		this.e.loop("drone", "loop rope", {
			bus: "music",
			gain: 0.05,
			f: 240,
			rate: 2 ** (-14 / 12),
			tau: 0.8,
		});
		[46, 53, 57, 62].forEach((m, i) => {
			this.note("glow", m, { gain: 0.12, in: i * 0.3, pan: i / 2 - 0.75 });
		});
	}
	private choosing(who: string) {
		if (this.scene !== "choose") {
			this.choose();
		}
		const id = WHO[who] ?? who;
		this.hero = id;
		const n = Math.max(
			0,
			[
				"vellum",
				"toll",
				"juno",
				"benthe",
				"holt",
				"crake",
				"pavane",
				"nobody",
				"atrament",
				"ione",
			].indexOf(id),
		);
		const root = [46, 41, 48, 39, 44, 51, 53, 42, 37, 49][n];
		this.e.hush("music", 0.5);
		this.e.play(`hero ${id} 0`, { bus: "body", gain: 0.6 });
		this.e.play(`hero ${id} 1`, { bus: "body", gain: 0.34, in: 0.5 });
		[0, 7, 14, 17].forEach((k, i) => {
			this.note("glow", root + k, {
				gain: 0.13,
				in: 0.05 + i * 0.07,
				pan: i / 2 - 0.75,
			});
		});
		this.e.play("kit field low 0", { bus: "drums", gain: 0.34, rate: 0.8 });
	}
	/** He is chosen, and the road begins. */
	begin(): void {
		this.scene = "play";
		if (!this.started) {
			return;
		}
		this.e.loop("drone", null);
		this.e.hush("music", 0.4);
		this.drum("big", 0.8);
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
	/**
	 * Away, in the middle of a sentence. It builds to where the last chord should
	 * be, and it isn't there.
	 */
	private win() {
		const e = this.e;
		const p = this.place;
		const t = p.tonic;
		const kit = this.id === "nursery" ? "last" : this.id;
		e.hush("end", 0.05);
		e.loop("drone", null);
		e.loop("past", null);
		e.loop("string", null);
		for (const b of ["music", "drums", "body"] as const) {
			e.hush(b, 0.1);
		}
		this.held.clear();
		e.cover(p.cover ?? 18000);
		e.gloves(20000);
		e.sink(20000);
		this.step = 0;
		const beat = 0.42;
		const drum = (k: string, wait: number, g: number) =>
			e.play(`kit ${kit} ${k} 0`, {
				bus: "drums",
				in: wait,
				gain: g * p.mix.drum * p.mix.all,
			});
		[4, 5, 6, 7].forEach((c, b) => {
			const ch = p.chords[c];
			const at = b * beat * 2;
			this.cue(at, (w) => {
				drum("big", w, 0.6 + b * 0.08);
				this.note(p.bass, above(34, t + ch.bass), {
					bus: "words",
					in: w,
					gain: 0.4,
					len: beat * 1.8,
				});
				ch.pcs.slice(0, 3).forEach((pc, i) => {
					this.note("horn", above(50, t + pc), {
						bus: "words",
						in: w,
						gain: 0.2 + b * 0.02,
						pan: i / 2 - 0.5,
						len: beat * 1.8,
					});
				});
			});
			this.cue(at + beat, (w) => {
				drum("low", w, 0.55);
			});
			this.cue(at + beat * 1.5, (w) => {
				drum("edge", w, 0.5);
			});
			let m = near(ch, t, t + 2 + b * 3);
			for (let i = 0; i < 6; i++) {
				const n = Math.min(86, m);
				this.cue(at + (i * beat) / 3, (w) => {
					this.note(p.lead, n, {
						bus: "keys",
						in: w,
						gain: p.mix.lead * p.mix.all * (0.6 + b * 0.08),
						len: 0.26,
					});
				});
				m = along(ch, t, m, 1);
			}
		});
		// the last chord of all leans forward, and is cut off as it leans
		const at = 8 * beat;
		const ch = p.chords[7];
		this.cue(at, (w) => {
			drum("big", w, 1);
			ch.pcs.slice(0, 4).forEach((pc, i) => {
				this.note("horn", above(53, t + pc), {
					bus: "words",
					in: w,
					gain: 0.26,
					pan: i / 2 - 0.75,
					len: 0.62,
				});
			});
			this.note(p.lead, near(ch, t, t + 14), {
				bus: "keys",
				in: w,
				gain: p.mix.lead * p.mix.all,
				len: 0.62,
			});
			e.gate(e.now + w + 0.72, 0.5);
		});
		if (this.hero) {
			for (let i = 0; i < 5; i++) {
				this.cue(at + 1.1 + i * 0.4, (w) => {
					e.play(`hero ${this.hero} ${i % 3}`, {
						bus: "body",
						in: w,
						gain: 0.3 * 0.72 ** i,
						pan: 0.2 + i * 0.15,
					});
				});
			}
		}
	}
	/**
	 * It is over. For the first time the tune is let down to the key note, and it
	 * is the most restful sound in the game.
	 */
	private lose() {
		const e = this.e;
		const p = this.place;
		const t = p.tonic;
		for (const b of ["drums", "music", "end", "body", "keys"] as const) {
			e.hush(b, 0.05);
		}
		e.duck("drums", 0, 8, 0.1);
		this.held.clear();
		e.loop("drone", null);
		e.loop("past", null);
		e.loop("string", null);
		e.sink(20000);
		e.gloves(20000);
		e.cover(18000);
		const tail = this.past.slice(-4);
		while (tail.length < 4) {
			tail.unshift(t + 7);
		}
		let at = 0.5;
		let gap = 0.34;
		const fall = [
			...tail.map((m) => {
				let x = m;
				while (x > t + 12) {
					x -= 12;
				}
				return x;
			}),
			t + 2,
		];
		const soft: InstrumentName = p.lead === "thimble" ? "felt" : p.lead;
		for (const m of fall) {
			this.cue(at, (w) => {
				this.note(soft, m, { bus: "words", in: w, gain: 0.44, len: 1.2 });
			});
			at += gap;
			gap *= 1.16;
		}
		this.cue(at - 0.24, (w) => {
			this.say(3, 1.8, { in: w, bus: "words", take: 0 });
		});
		this.cue(at, (w) => {
			for (const [k, g] of [
				[0, 0.3],
				[7, 0.2],
				[12, 0.18],
				[16, 0.1],
			] as const) {
				this.note("hum", above(43, t) + k, {
					bus: "words",
					in: w,
					gain: g,
					pan: k / 16 - 0.5,
				});
			}
			this.note(soft, t, { bus: "words", in: w, gain: 0.5 });
			this.note("under", above(28, t), { bus: "words", in: w, gain: 0.55 });
		});
		this.cue(at + 1.1, (w) => {
			e.play("deed shut", { bus: "words", in: w, gain: 0.8, rate: 0.9 });
		});
	}
	/**
	 * The sentence read back, by the only one who ever reads them to the end. If
	 * I got away he comes to where it breaks off, and waits, with his voice still
	 * up.
	 */
	read(text: string, won: boolean): void {
		this.over = true;
		this.scene = "read";
		if (!this.started) {
			return;
		}
		const home = above(40, this.place.tonic);
		let t = 0.3;
		const syl: { t: number; m: number; k: number; g: number; rate: number }[] =
			[];
		const words = text.trim().split(/\s+/).slice(-40);
		let since = 0;
		words.forEach((w, i) => {
			const n = vowels(w);
			const stop = /[,.]$/.test(w);
			const left = words.length - i;
			for (let k = 0; k < n; k++) {
				const down = 6 - Math.min(5, since * 0.45);
				const last = left === 1 && k === n - 1;
				const up = last
					? won
						? 7
						: 0
					: left === 1
						? won
							? 5
							: 2
						: down + (k === 0 && w.length > 3 ? 1.5 : 0);
				const s = (last ? 0.42 : 0.17) + (w.length / n > 4 ? 0.03 : 0);
				syl.push({
					t,
					m: home + up,
					k: (w.charCodeAt(k % w.length) + k) % 4,
					g: last ? 1 : k === 0 && w.length > 3 ? 0.95 : 0.72,
					rate: last ? 0.8 : 1.25,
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
		this.e.bank.want(
			SYLLABLES.map((_, i) => `say ${i}`),
			true,
		);
	}
	private read_(now: number) {
		const r = this.reading;
		if (!r) {
			return;
		}
		this.air();
		while (r.syl.length && now >= r.from + r.syl[0].t - 0.02) {
			const s = r.syl.shift() as (typeof r.syl)[number];
			this.e.play(`say ${s.k}`, {
				bus: "words",
				must: true,
				in: Math.max(0, r.from + s.t - now),
				gain: 0.62 * s.g,
				rate: 2 ** ((s.m - 45) / 12),
				midi: Math.round(s.m),
				len: 0.36 / s.rate,
			});
		}
		if (!r.syl.length) {
			this.reading = null;
		}
	}
}
export const createScore = (o?: Settings) => new ComeTrueScore(o);
