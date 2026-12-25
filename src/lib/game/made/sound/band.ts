// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The band. It plays in bars, and its pulse is its own: it only leans towards
 * whoever is typing, over some seconds, and never jumps. The keys are free
 * above it, exact, as the loudest and nearest thing that is struck.
 * - How much of it plays is how well he is typing: `level` 0 to 4. How dark it
 * plays is how near the end is: `step` 0 to 4.
 * - When a word comes true the band stops dead, and **the word is the one of
 * the next bar**. So everything great in this game falls on the beat, whoever
 * types it and whenever.
 * - When the hands stop, it plays to the end of the beat and is gone. When they
 * begin again it comes in with them. Notes are worked out a little ahead of
 * time and can be taken back.
 */
import type { Engine, Play, Voice } from "./engine";
import type { InstrumentName } from "./notes";
import { clamp, damp, lerp, Rng } from "./outside";
import { above, type Chord, near, type Place } from "./places";
import { HIS, ITS } from "./themes";

/**
 * One line for each thing that is struck, a sign for each step, 1 to 9 how
 * hard, two bars of it or more; a dot is nothing.
 */
export interface Score {
	/** Steps in a bar, and how many of them make a beat. */
	bar: number;
	beat: number;
	/** This many beats a minute at 70 words a minute. */
	pace: number;
	boom: string[];
	row: string[];
	hand: string[];
	clang: string[];
	tick: string[];
	/**
	 * The two with the low strings. A letter is a step of the chord: `a` the
	 * lowest, `b` the next; large is held longer.
	 */
	low: string[];
	/** Bars a chord lasts. */
	turn: number;
	/** How late the second of every pair comes. */
	swing?: number;
}
const S = (x: Score) => x;
export const SCORES: Record<string, Score> = {
	/** Open ground, at a gallop. */
	field: S({
		bar: 16,
		beat: 4,
		pace: 118,
		turn: 2,
		boom: ["9.....6...7.....", "9.....6...7...5."],
		row: ["....6..4....7..4", "....6..4..5.7.54"],
		hand: ["..2..23...2..23.", "..2..23..32.2323"],
		clang: ["....8.......8...", "....8.......8..5"],
		tick: ["3.2.4.2.3.2.4.2.", "3.2.4.2.3.2.4.23"],
		low: ["A.aaA.aaA.aaA.aa", "A.aaA.aaA.aaC.bb"],
	}),
	/** Slow, in threes: something with robes. */
	library: S({
		bar: 12,
		beat: 3,
		pace: 92,
		turn: 2,
		boom: ["9.....6.....", "9.....6..5.."],
		row: ["...5.4...5..", "...5.4...545"],
		hand: [".2...2.2...2", ".2...2.23.32"],
		clang: ["......8.....", "......8....5"],
		tick: ["2.22.22.22.2", "2.22.22.22.2"],
		low: ["A..a.aB..a..", "A..a.aB..bcb"],
	}),
	/** Half as many blows, twice as heavy. */
	harbour: S({
		bar: 16,
		beat: 4,
		pace: 104,
		turn: 2,
		boom: ["9..5......7.....", "9..5......7..6.."],
		row: ["....5.4..4..6..4", "....5.4..4..6.45"],
		hand: ["..3..23.3.2..23.", "..3..23.3.23.232"],
		clang: ["........9.......", "........9.....4."],
		tick: ["..3..3..3..3.3..", "..3..3..3..3.3.3"],
		low: ["A..a..A...a.A...", "A..a..A...B.C..."],
	}),
	/** Five, as somebody walks who has time. */
	valley: S({
		bar: 10,
		beat: 2,
		pace: 100,
		turn: 2,
		boom: ["9.....6...", "9.....6..5"],
		row: ["...5....4.", "...5...454"],
		hand: [".2..2..2..", ".2..2..2.2"],
		clang: ["....7.....", "....7....."],
		tick: ["2..2..2.2.", "2..2..2.2."],
		low: ["A..a..B...", "A..a..B.a."],
	}),
	/** One heart. */
	nursery: S({
		bar: 8,
		beat: 4,
		pace: 56,
		turn: 4,
		boom: ["4.2.....", "4.2....."],
		row: ["........"],
		hand: ["........"],
		clang: ["........"],
		tick: ["........"],
		low: ["........"],
	}),
	/** Three, and the second and the third have teeth. */
	circus: S({
		bar: 12,
		beat: 4,
		pace: 152,
		turn: 4,
		boom: ["9...........", "9.........5."],
		row: ["......4...4.", "..4...4.5.45"],
		hand: ["..2...2.2.2.", "..2.2.2.2.22"],
		clang: ["....6...7...", "....6...7..."],
		tick: ["2..22..22..2", "2..22..22.22"],
		low: ["A...a.b.a.b.", "A...a.b.c.b."],
	}),
	/** A long way between steps. */
	winter: S({
		bar: 16,
		beat: 4,
		pace: 84,
		turn: 2,
		boom: ["9.........4.....", "9.........4.5..."],
		row: ["............4...", "............4.4."],
		hand: ["...2.......2..2.", "...2.......2..2."],
		clang: ["........6.......", "........6......."],
		tick: ["2...2...2...2...", "2...2...2...2.2."],
		low: ["A.......a...A...", "A.......a...B..."],
	}),
	/** Seven: one is always missing. */
	mirror: S({
		bar: 14,
		beat: 2,
		pace: 132,
		turn: 2,
		boom: ["9.....7.......", "9.....7...5..."],
		row: ["...4....5...4.", "...4....5.4.45"],
		hand: [".2..2.2..2..2.", ".2..2.2..2.222"],
		clang: ["....7.......7.", "....7.......7."],
		tick: ["3.2.3.2.3.2.3.", "3.2.3.2.3.2.32"],
		low: ["A.a.b.A.a.c.a.", "A.a.b.A.a.c.b."],
	}),
	/** Everything, and all of it low. */
	last: S({
		bar: 16,
		beat: 4,
		pace: 126,
		turn: 2,
		boom: ["9..6..7...9..6..", "9..6..7...9.6.65"],
		row: ["....7...4...7.44", "....7..44.4.7575"],
		hand: ["2.22..2.2.22..2.", "2.22..2.2.22.222"],
		clang: ["....8.......9...", "....8.......9..6"],
		tick: ["3232323232323232", "3232323232323232"],
		low: ["aaAaaaAaaaAaaaAa", "aaAaaaAaaaAaBbCc"],
	}),
};
/** How strong each of them is at each level of the run. */
const LEVEL: Record<string, readonly number[]> = {
	boom: [1, 1.05, 1.1, 1.15, 1.2],
	low: [0.6, 0.8, 0.9, 1, 1.05],
	row: [0.8, 0.9, 1, 1.05, 1.15],
	clang: [0.75, 0.85, 0.95, 1, 1.1],
	tick: [0.5, 0.6, 0.7, 0.8, 0.9],
	hand: [0.6, 0.7, 0.8, 0.9, 1],
};
const G = {
	boom: 0.88,
	row: 0.78,
	hand: 0.54,
	clang: 0.46,
	tick: 0.1,
	low: 0.27,
	sub: 0.15,
	held: 0.1,
	line: 0.22,
};
/**
 * What was cut from real iron, stone and skin (`made/`), laid over what is
 * drawn: which, how many of it there are, how far it is moved for this place,
 * in half tones, and how strong. The drawn one gives the first instant and the
 * weight under it.
 */
const OVER: Record<
	string,
	Partial<
		Record<
			"boom" | "row" | "clang" | "hand",
			readonly [name: string, n: number, st: number, g: number]
		>
	>
> = {
	field: {
		boom: ["odaiko", 3, 0, 1],
		clang: ["container", 3, 1, 1.1],
		row: ["taiko", 3, 0, 1],
		hand: ["hand", 5, 0, 0.9],
	},
	library: {
		boom: ["odaiko", 3, -2, 1],
		clang: ["crack", 3, 2, 1],
		row: ["taiko", 3, -3, 0.9],
	},
	harbour: {
		boom: ["tank", 3, -7, 0.8],
		clang: ["tank", 3, -3, 0.7],
		row: ["taiko", 3, -2, 0.9],
		hand: ["hand", 5, -5, 0.7],
	},
	valley: {
		boom: ["odaiko", 3, -1, 1],
		clang: ["marble", 4, -2, 1.1],
		row: ["taiko", 3, 3, 0.9],
		hand: ["marble", 4, 5, 0.5],
	},
	circus: {
		boom: ["odaiko", 3, 2, 1],
		clang: ["rail", 3, -5, 0.4],
		row: ["taiko", 3, 4, 1],
		hand: ["hand", 5, 2, 0.9],
	},
	winter: { boom: ["crack", 3, -5, 1.1], clang: ["crack", 3, 0, 1] },
	mirror: {
		boom: ["odaiko", 3, 1, 0.9],
		clang: ["glass", 2, 0, 1.1],
		row: ["taiko", 3, 2, 0.9],
		hand: ["glass", 2, 9, 0.5],
	},
	last: {
		boom: ["plate", 3, -6, 1],
		clang: ["hull", 2, 0, 1.2],
		row: ["taiko", 3, -6, 1],
		hand: ["hand", 5, -7, 0.8],
	},
};
/**
 * Under every one of the iron ones, a skin with wires that is as deep as a
 * barrel: this is what a step is taken on. How far it is moved for the place.
 */
const SNARE: Record<string, number> = {
	field: 0,
	library: -4,
	harbour: -5,
	valley: -3,
	circus: 2,
	mirror: 1,
	last: -6,
};
/**
 * Where the iron ones lead they hang in the air behind everything; so many
 * times stronger there, to be as plain a beat as on open ground.
 */
const PLAIN: Record<string, number> = { harbour: 1.3 };
const AHEAD = 0.13;
export interface Hands {
	/** Letters a second. */
	cps: number;
	/** Seconds since the last. */
	idle: number;
	level: number;
	step: number;
	/** Nothing may begin before this. */
	quiet: number;
	/** A choice: only the longest things go on. */
	hold: boolean;
}

export class Band {
	private place!: Place;
	private id = "";
	private s: Score = SCORES.field;
	bpm = 104;
	/** When the next step is, and which it is since the last word. */
	private next = 0;
	private n = 0;
	private soon: { v: Voice | null; at: number }[] = [];
	private playing = false;
	private lead = 0;
	private lastStep = -1;
	private held: Voice[] = [];
	private lost = 0;
	/**
	 * After a blow it comes back piece by piece: the floor, then what is low,
	 * then everybody. So many bars until then.
	 */
	private ease = 0;
	/**
	 * How many words have come true: after every one it goes on in another way.
	 */
	private turns = 0;
	private dark = 0;
	chord: Chord = { bass: 0, pcs: [0] };
	private pull = 0;
	private missed = 0;
	/** Whose tune it is, and what plays it. */
	colour: { on: InstrumentName; at: number; g: number; len: number } = {
		on: "vellum",
		at: 0,
		g: 0.5,
		len: 1.6,
	};
	constructor(
		private e: Engine,
		private rng: Rng,
		private note: (n: InstrumentName, m: number, o: Play) => Voice | null,
		private takes: Record<string, number>,
	) {}
	/** Seconds of one step. */
	get tick() {
		return 60 / this.bpm / this.s.beat;
	}
	get running() {
		return this.playing;
	}
	get bar() {
		return Math.floor(this.n / this.s.bar);
	}
	enter(id: string, p: Place) {
		const was = this.id;
		this.id = id;
		this.place = p;
		this.s = SCORES[id] ?? SCORES.field;
		this.chord = p.chords[0];
		if (was) {
			this.take();
			this.n = 0;
			this.next = Math.max(this.next, this.e.now + 0.05);
		}
		this.bpm = this.wish(5.8);
		this.lead = 0;
	}
	/**
	 * The pace somebody wants by typing: a place has its own, and it moves by a
	 * third of what the hands do.
	 */
	private wish(cps: number) {
		return clamp(
			this.s.pace * (1 + 0.36 * Math.log2(clamp(cps, 2.4, 12) / 5.83)),
			this.s.pace * 0.74,
			this.s.pace * 1.26,
		);
	}
	/** The one is here. Whatever was going to be played before it is not. */
	land(at: number, rest = 0, ease = 0) {
		this.take();
		this.n = 0;
		this.turns++;
		this.ease = ease;
		this.next = at;
		this.lost = rest;
		this.playing = true;
		this.missed = 0;
	}
	/** Nothing any more, until the hands begin again. */
	stop(over = 0.06) {
		this.take(over);
		this.playing = false;
		this.n = 0;
	}
	/** Take back what has not begun, and let go what is held. */
	take(over = 0.06) {
		for (const x of this.soon) {
			if (x.v && x.at > this.e.now) {
				this.e.unsay(x.v);
			}
		}
		this.soon = [];
		for (const v of this.held) {
			this.e.fade(v, over);
		}
		this.held = [];
	}
	/**
	 * How near this moment is to where the band would strike, 1 on it and 0
	 * between two: half a beat apart, or a step where a beat has fewer.
	 */
	near(at: number) {
		if (!this.playing) {
			return 0.5;
		}
		const w = this.s.beat >= 4 ? 2 : 1;
		const long = this.tick * w;
		const n = this.n % w;
		const x = (((at - this.next + n * this.tick) % long) + long) % long;
		return 1 - (2 * Math.min(x, long - x)) / long;
	}
	/**
	 * A word begins. If that is nearly on a beat, the beat was there: the pulse
	 * is drawn towards it, a hair at a time.
	 */
	word(at: number) {
		if (!this.playing) {
			return;
		}
		const b = this.tick * this.s.beat;
		const phase =
			((((this.next - at) / this.tick +
				(this.s.beat - (this.n % this.s.beat))) %
				this.s.beat) +
				this.s.beat) %
			this.s.beat;
		const off =
			(phase > this.s.beat / 2 ? phase - this.s.beat : phase) * this.tick;
		if (Math.abs(off) < b * 0.24) {
			this.pull = clamp(off, -0.05, 0.05);
		}
	}
	advance(dt: number, h: Hands) {
		const now = this.e.now;
		this.soon = this.soon.filter((x) => x.at > now);
		this.held = this.held.filter((v) => v.to > now);
		this.bpm = damp(this.bpm, this.wish(h.cps) * (1 + 0.02 * h.step), 0.22, dt);
		const going = h.idle < Math.max(0.9, 3.2 / Math.max(2, h.cps));
		if (!going || h.hold) {
			this.missed += dt;
		} else {
			this.missed = 0;
		}
		if (this.missed > 0.05 && this.playing && !h.hold && this.e.now > h.quiet) {
			this.playing = false;
			for (const x of this.soon) {
				if (x.v) {
					this.e.unsay(x.v);
				}
			}
			this.soon = [];
			for (const v of this.held) {
				this.e.fade(v, 1.4);
			}
			this.held = [];
			return;
		}
		if (!this.playing) {
			if (!going || now < h.quiet) {
				return;
			}
			this.playing = true;
			/* with the hands, on the one of the bar */
			this.n = Math.ceil(this.n / this.s.bar) * this.s.bar;
			this.next = now + 0.02;
		}
		if (this.next < now - 0.3) {
			this.next = now;
		}
		while (this.next < now + AHEAD) {
			this.step_(this.n, Math.max(0, this.next - now), h);
			this.n++;
			const p = this.pull * 0.22;
			this.pull -= p;
			const sw = this.s.swing
				? (this.n % 2 ? 1 : -1) * this.s.swing * this.tick
				: 0;
			this.next += this.tick * 1 - p + sw;
		}
	}
	/**
	 * One blow of the band. What was cut from real things is played where there
	 * is any; the floor is always drawn as well, because that is where the weight
	 * comes from.
	 */
	private strike(part: string, v: number, wait: number, o: Play = {}) {
		const b = this.e.bank;
		const { mix } = this.place;
		const g =
			G[part as "boom"] *
			mix.drum *
			(PLAIN[this.id] ?? 1) *
			(1 + 0.09 * this.dark);
		const at = this.e.now + wait;
		const m = OVER[this.id]?.[part as "boom"];
		const len =
			this.tick < 0.12 && (part === "row" || part === "hand")
				? this.tick * 3.4
				: undefined;
		let real = false;
		if (m) {
			const name = `stroke ${m[0]} ${this.rng.int(m[1])}`;
			if (b.here(name)) {
				real = true;
				const y = this.e.play(name, {
					bus: "drums",
					in: wait,
					gain: g * m[3] * (v / 9) ** 1.4,
					rate: 2 ** ((m[2] + this.rng.range(-0.35, 0.35)) / 12),
					pan: part === "row" ? this.rng.range(-0.5, 0.5) : (o.pan ?? 0),
					room: part === "clang" || part === "boom" ? 1 : 0.75,
					len,
				});
				if (y) {
					this.soon.push({ v: y, at });
				}
			}
		}
		if (part === "clang" && SNARE[this.id] !== undefined) {
			const name = `stroke snare ${this.rng.int(3)}`;
			if (b.here(name)) {
				const y = this.e.play(name, {
					bus: "drums",
					in: wait,
					gain: g * 0.95 * (v / 9) ** 1.3,
					rate: 2 ** ((SNARE[this.id] + this.rng.range(-0.3, 0.3)) / 12),
					room: 1,
				});
				if (y) {
					this.soon.push({ v: y, at });
				}
			}
		}
		if (real && part !== "boom") {
			return;
		}
		const k = this.rng.int(this.takes[part] ?? 3);
		const id = b.has(`gear ${this.id} ${part} ${k}`) ? k : 0;
		const x = this.e.play(`gear ${this.id} ${part} ${id}`, {
			bus: "drums",
			in: wait,
			gain: g * (real ? 0.62 : 1) * (v / 9) ** 1.25,
			rate: this.rng.range(0.98, 1.02),
			len,
			...o,
		});
		if (x) {
			this.soon.push({ v: x, at });
		}
	}
	private step_(n: number, wait: number, h: Hands) {
		this.dark = h.step;
		const s = this.s;
		const i = n % s.bar;
		const bar = Math.floor(n / s.bar);
		const p = this.place;
		if (this.lost > 0) {
			this.lost--;
			if (this.lost > 0 && i) {
				return;
			}
		}
		const dark = h.step;
		/*
		 * the nearer the end, the more of them play, however well he types: fear
		 * drives too
		 */
		const lvl = clamp(Math.max(h.level, dark), 0, 4);
		const two = bar % 2;
		const four = bar % 4 === 3;
		const eight = bar % 8 === 7;
		const at = (l: string[], w = two) => {
			const c = (l[w % l.length] ?? "")[i];
			return c && c !== "." ? c : "";
		};
		const back = this.ease ? bar / this.ease : 1;
		if (this.ease && bar >= this.ease) {
			this.ease = 0;
		}
		/*
		 * three ways of playing the same page, four bars each: as it is written;
		 * without the small iron; and everybody, with one more row. (A fourth, only
		 * the floor and the low strings, left no beat for nine seconds and is not
		 * used.) And in every four bars it grows
		 */
		const way = [0, 3, 1, 0, 3, 0, 1, 3, 0][(this.turns + (bar >> 2)) % 9];
		const grow = lerp(0.72, 1.14, ((bar % 4) / 3) * 0.7 + (i / s.bar) * 0.3);
		const loose = () => wait + this.rng.range(0, 0.011);
		/* nobody strikes twice alike */
		const arm = () => this.rng.range(0.82, 1.1);
		if (h.hold) {
			if (i === 0 && this.id !== "nursery") {
				this.strike("boom", 4, wait);
			}
			return;
		}
		// the chord turns, and with it what is held
		if (i === 0 && bar % s.turn === 0) {
			this.chord = p.chords[Math.floor(bar / s.turn) % p.chords.length];
			this.hold(wait, h);
		}
		const b = way === 2 && i && i < s.bar * 0.7 ? "" : at(s.boom);
		if (b && this.id !== "nursery") {
			this.e.pump((0.28 * Number(b)) / 9, this.tick * s.beat * 1.6, wait);
		}
		if (b && this.id !== "") {
			this.strike(
				"boom",
				Number(b) * LEVEL.boom[lvl] * (i === 0 ? 1 : 0.9 * arm()),
				i === 0 ? wait : loose(),
			);
		}
		const quiet = this.id === "nursery";
		if (quiet) {
			return;
		}
		if (i === 0 || (i === s.bar / 2 && lvl > 2)) {
			const m = above(24, p.tonic + this.chord.bass);
			this.keep(
				this.note("sub", m, {
					bus: "deep",
					in: wait,
					gain: G.sub * (i ? 0.7 : 1),
					len: this.tick * s.bar * (lvl > 2 ? 0.45 : 0.8),
				}),
				wait,
			);
		}
		const fill =
			lvl >= 2 &&
			(eight || (four && lvl > 2)) &&
			i >= s.bar - s.beat * (eight ? 2 : 1);
		if (fill) {
			const u =
				(i - (s.bar - s.beat * (eight ? 2 : 1))) / (s.beat * (eight ? 2 : 1));
			this.strike(i % 2 && u < 0.5 ? "hand" : "row", 4 + 5 * u, loose(), {
				pan: lerp(-0.5, 0.5, u),
			});
		}
		for (const part of ["row", "hand", "clang", "tick"] as const) {
			const c = at(s[part]);
			const k = LEVEL[part][lvl];
			if (back < 1 && (part !== "clang" || back < 0.5)) {
				continue;
			}
			if (way === 2 && (part !== "clang" || bar % 4 !== 3)) {
				continue;
			}
			if (way === 1 && part === "tick") {
				continue;
			}
			/* now and then one is left out, or one put in that isn't written */
			if (!c && part === "hand" && lvl >= 2 && this.rng.next() < 0.07) {
				this.strike("hand", 1.8, loose(), { pan: this.rng.range(-0.5, 0.5) });
				continue;
			}
			if (c && part === "hand" && this.rng.next() < 0.1) {
				continue;
			}
			if (c && k && !(fill && part !== "clang")) {
				this.strike(
					part,
					Number(c) *
						k *
						arm() *
						(part === "clang" ? (way === 1 ? 1.15 : 1) : grow),
					part === "clang" ? wait : loose(),
					part === "hand"
						? { pan: i % 4 < 2 ? 0.4 : -0.4 }
						: part === "tick"
							? { pan: 0.25 }
							: {},
				);
			}
		}
		if (
			way === 3 &&
			back >= 1 &&
			lvl >= 1 &&
			at(s.hand, 1 - two) &&
			!at(s.row)
		) {
			this.strike("row", 3.2 * grow * arm(), loose(), {
				pan: i % 4 < 2 ? -0.6 : 0.6,
			});
		}
		const c = way === 1 && i % (s.beat * 2) ? "" : at(s.low);
		if (c && LEVEL.low[lvl] && back >= 0.3) {
			const long = c < "a";
			const k = "abc".indexOf(c.toLowerCase());
			const pcs = [
				this.chord.bass,
				...this.chord.pcs.filter((x) => x !== this.chord.bass),
			];
			const m = above(33, p.tonic + pcs[k % pcs.length]);
			const g =
				G.low *
				LEVEL.low[lvl] *
				(long ? 1 : 0.62) *
				arm() *
				p.mix.bass *
				2.6 *
				(dark > 2 ? 1.15 : 1);
			this.keep(
				this.note("bass", m, {
					in: wait,
					bus: "music",
					gain: g,
					len: long ? this.tick * 1.9 : this.tick * 0.95,
					room: 0.25,
				}),
				wait,
			);
			this.keep(
				this.note("spicc", m + 12, {
					in: loose(),
					bus: "music",
					gain: g * (long ? 0.6 : 0.5),
					room: 0.9,
					pan: 0.25,
				}),
				wait,
			);
		}
		// his tune: two bars for it, two without, higher the better he types
		if (lvl >= 3 || (lvl >= 2 && bar % 8 < 2)) {
			const w = bar % 4;
			const spots = [
				0,
				Math.round(s.bar * 0.38),
				s.bar,
				s.bar + Math.round(s.bar * 0.38),
			];
			const k = spots.indexOf(w * s.bar + i);
			if (k >= 0 && w < 2) {
				const m = p.tonic + HIS[this.id][k];
				const long = [0.38, 0.62, 0.38, 1.4][k] * s.bar * this.tick;
				/* the lowest string has it, and everybody can follow that */
				this.keep(
					this.note("bass", m - 24, {
						in: wait,
						bus: "music",
						gain: G.line * (lvl >= 3 ? 1.15 : 0.9),
						len: Math.min(1.45, long * 0.95),
						room: 0.45,
					}),
					wait,
				);
				/* and in the air above it, whose tune it is */
				this.keep(
					this.note(this.colour.on, m + this.colour.at, {
						in: wait + 0.004,
						bus: "music",
						gain: G.line * this.colour.g * 2.2,
						len: Math.min(this.colour.len, long + 0.3),
						pan: 0.3,
						room: 1.1,
						far: 1.2,
					}),
					wait,
				);
			}
		}
		// the end, near: under his tune its own three notes, one a bar, and it has
		// all the time in the world
		if (dark >= 3 && i === 0) {
			const m = above(26, p.tonic) - 12 + ITS(this.id)[bar % 3];
			this.keep(
				this.note("growl", m, {
					in: wait,
					bus: "low",
					gain: 0.3 + 0.08 * (dark - 3),
					len: this.tick * s.bar * 0.95,
				}),
				wait,
			);
		}
	}
	private keep(v: Voice | null, wait: number) {
		if (v) {
			this.soon.push({ v, at: this.e.now + wait });
		}
		return v;
	}
	/**
	 * The long things: steel that is bowed, and from the second level the two low
	 * strings, left to ring.
	 */
	private hold(wait: number, h: Hands) {
		const p = this.place;
		const s = this.s;
		const long = this.tick * s.bar * s.turn;
		if (this.id === "nursery") {
			return;
		}
		for (const v of this.held) {
			this.e.fade(v, 0.9);
		}
		this.held = [];
		/*
		 * a sheet of steel, bowed somewhere behind the drums: one note of the
		 * chord, and it takes its time
		 */
		if (h.level >= 2 && !this.ease) {
			const v = this.keep(
				this.note(
					"metal",
					above(52, p.tonic + this.chord.pcs[this.rng.int(2) + 1]),
					{
						in: wait,
						bus: "music",
						gain: G.held * 1.5,
						len: long,
						pan: this.rng.range(-0.8, 0.8),
						up: 0.8,
						far: 5,
						room: 1.2,
					},
				),
				wait,
			);
			if (v) {
				this.held.push(v);
			}
		}
		if (h.level >= 1 && !this.ease) {
			const v = this.keep(
				this.note("growl", above(31, p.tonic + this.chord.bass), {
					in: wait,
					bus: "music",
					gain: G.held * 1.3 * LEVEL.low[h.level],
					len: Math.min(3.2, long * 0.9),
				}),
				wait,
			);
			if (v) {
				this.held.push(v);
			}
		}
	}
}
