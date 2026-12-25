// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What typing is, for each way of going. One small table of laws over the same
 * few facts: which letter, how long it took, whether the word is clean, how
 * long the word is. Pure: it is told about keys and says what came of them.
 * Every number is measured against the rider's own hands, never against a fixed
 * speed, so a move is as hard at 40 words a minute as at 110.
 */
import {
	type Dir,
	MOVES,
	type MoveId,
	type Unit,
	type What,
	type Who,
} from "./paths";
import type { Thing } from "./world";

/**
 * Where I am in a move. Plain numbers, so a ride can be saved in the middle.
 */
export interface Go {
	move: MoveId;
	dir: Dir;
	hand: -1 | 1;
	by: Who | null;
	power: number;
	risk: number;
	count: number;
	/**
	 * The word I am in: its letters, its seconds, and whether there is a mistake
	 * in it.
	 */
	n: number;
	secs: number;
	bad: boolean;
	/** Seconds a letter: my usual, when I set off, and this move's own beat. */
	usual: number;
	beat: number;
	/** How uneven my hands usually are. */
	uneven: number;
	/**
	 * swing: seconds a letter in the first word of three. turn: letters and
	 * seconds of this line.
	 */
	first: number;
	letters: number;
	time: number;
	/** What I ride: how fast it goes, and how it takes a mistake. */
	gait: number;
	temper: number;
	/** The hands began this word cold, after reading a choice. */
	cold: boolean;
	/**
	 * slide: clean letters in a row. leap: I may jump over the next little word.
	 * swing: when I took hold of this rope, or -1.
	 */
	clean: number;
	carry: boolean;
	rope: number;
}
export interface Did {
	what: What;
	word: string;
	k: number;
	gain: number;
}
type Law = {
	/** A right letter. `dt` is null when there was something to read first. */
	letter?(g: Go, dt: number | null): Did[];
	slip?(g: Go): Did[];
	word?(g: Go, w: string, per: number): Did[];
	space?(g: Go, breath: boolean): Did[];
	line?(g: Go): Did[];
	land?(g: Go): Did[];
	pair?(g: Go, long: boolean): Did[];
};

/**
 * Every number a designer may turn here. Letters of lead, unless it says
 * otherwise.
 */
export const GO = {
	/**
	 * How fast the end comes on each road, for hands as good as they usually are:
	 * what a move gives on average, this takes back.
	 */
	pace: {
		run: 1,
		leap: 1.06,
		climb: 0.97,
		dive: 1.08,
		slide: 1.24,
		swing: 1.04,
		ride: 1.13,
		swim: 0.97,
		balance: 1.05,
		glide: 1.03,
		break: 1,
		turn: 1,
	} as Record<MoveId, number>,
	/**
	 * Heavy goes down well and up badly, light the other way round: this much of
	 * its speed for each step of weight.
	 */
	tilt: 0.06,
	leapFrom: 3,
	leap: 0.3,
	leapMost: 2,
	short: -2.5,
	/** A run-up from this many letters, over a word of at most so many. */
	runUp: 6,
	little: 4,
	far: 1,
	hold: 0.06,
	slip: -3,
	top: 0.12,
	topMost: 2.5,
	ring: 1.5,
	ringLess: 0.03,
	ringLeast: 0.9,
	coat: 1.25,
	coatFrom: 6,
	thread: 0.55,
	clip: -0.8,
	tumble: 0.8,
	speed: 0.05,
	/** Clean letters until the spaces go by themselves, and the little words. */
	spaces: 8,
	words: 20,
	small: 3,
	stops: 2.6,
	friction: 0.55,
	/**
	 * Seconds from taking a rope to the top of the swing: the same for everybody,
	 * so the word has to suit the hands.
	 */
	top_: 1.5,
	fly: 6.5,
	sagAt: 0.35,
	push: -1.2,
	gait: 0.13,
	buck: -1.4,
	air: 0.02,
	mouthful: 0.2,
	gulp: 0.08,
	breath: 1.4,
	held: 2.2,
	gasp: -5,
	sink: 0.018,
	lift: 1.7,
	shorts: 0.14,
	carry: 0.95,
	longs: 0.45,
	dip: 0.6,
	bump: -1.5,
	high: 6,
	force: 0.74,
	throughs: 4,
	wallLong: 0.35,
	bounce: -4,
	knew: 1.6,
	under: 10,
};
const did = (what: What, word = "", k = 1, gain = 0): Did[] => [
	{ what, word, k: Math.max(0, Math.min(1, k)), gain },
];
const weight = (v: Thing, usual = 0) =>
	Math.max(-2, Math.min(2, v.size - usual + v.body));
const steep = (move: MoveId): number =>
	move === "glide"
		? 1
		: MOVES[move].dir === "up"
			? 1
			: MOVES[move].dir === "down" && move !== "swim"
				? -1
				: 0;
/** How fast the end comes on this road, given what is true of it and of me. */
export const paceOn = (move: MoveId, me: Thing, end: Thing): number =>
	GO.pace[move] *
	(1 - GO.tilt * steep(move) * weight(end, 2)) *
	(1 + GO.tilt * steep(move) * weight(me));
/**
 * How fast something goes with me on its back: big and hot and lively is quick,
 * cold and heavy and sleepy is slow.
 */
export const gaitOf = (v: Thing): number =>
	Math.max(
		-1,
		Math.min(
			2,
			0.4 * v.size +
				0.7 * v.heat +
				0.5 * v.noise +
				0.5 * Math.abs(v.heart) -
				0.4 * Math.max(0, v.body),
		),
	);

export function setOff(
	move: MoveId,
	by: Who | null,
	hand: -1 | 1,
	hands: { usual: number; uneven: number },
	under: Thing | null,
): Go {
	return {
		move,
		dir: MOVES[move].dir,
		hand,
		by,
		power: move === "swim" ? 1 : move === "glide" ? 0.5 : 0,
		risk: move === "turn" ? 1 : 0,
		count: move === "glide" ? 3 : 0,
		n: 0,
		secs: 0,
		bad: false,
		usual: hands.usual,
		beat: 0,
		/*
		 * part my own, part anybody's: hands that are always uneven are not let off
		 * altogether
		 */
		uneven: 0.4 * hands.uneven + 0.6 * 0.26,
		first: 0,
		letters: 0,
		time: 0,
		gait: under ? gaitOf(under) : 0.5,
		temper: under
			? Math.max(0, -under.heart) + 0.5 * Math.max(0, under.noise)
			: 0,
		cold: true,
		clean: 0,
		carry: false,
		rope: -1,
	};
}
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/**
 * A climb, a slide and a swing remember how high or how fast; the rest live
 * from word to word.
 */
export const LAWS: Record<MoveId, Law> = {
	run: {},
	leap: {
		letter: (g) => {
			g.power = clamp(g.n / 9);
			return [];
		},
		slip: (g) => {
			g.risk = 1;
			return [];
		},
		space: (g) => {
			g.risk = 0;
			g.power = 0;
			return [];
		},
		word: (g, w) => {
			g.count++;
			g.carry = !g.bad && w.length >= GO.runUp;
			if (g.bad) {
				return did("short", w, 0.1, GO.short);
			}
			return did(
				"over",
				w,
				w.length / 9,
				clamp((w.length - GO.leapFrom) * GO.leap, 0, GO.leapMost),
			);
		},
	},
	climb: {
		word: (g, w) => {
			if (g.bad) {
				return [];
			}
			g.count++;
			g.power = clamp(g.count / 24);
			g.risk = 0;
			return did("hold", w, g.power, GO.hold);
		},
		slip: (g) => {
			const once = !g.bad;
			g.risk = 1;
			if (!once) {
				return [];
			}
			g.count = Math.max(0, g.count - 1);
			g.power = clamp(g.count / 24);
			return did("slip", "", g.power, GO.slip);
		},
		land: (g) =>
			did("top", "", g.power, Math.min(GO.topMost, g.count * GO.top)),
	},
	dive: {
		slip: () => did("thread", "", 0.2, GO.tumble),
		// each ring closes a little sooner than the one before. The time is my own
		// usual time for a word that long
		letter: (g) => {
			const late = g.secs / Math.max(1e-6, ringTime(g, g.n));
			g.risk = g.cold ? 0 : clamp(late - 0.6, 0, 1);
			return [];
		},
		word: (g, w) => {
			const cold = g.cold;
			g.power = clamp(0.25 + g.count * 0.03);
			if (cold) {
				g.count++;
				return did("thread", w, 0.5, 0);
			}
			const spare = 1 - g.secs / ringTime(g, w.length);
			if (w.length >= GO.coatFrom) {
				g.count = Math.max(0, g.count - 3);
			} else {
				g.count++;
			}
			return spare >= 0
				? did(
						"thread",
						w,
						0.3 + spare,
						GO.thread * (0.6 + 2 * Math.min(0.5, spare)),
					)
				: did("clip", w, 0.1, GO.clip);
		},
	},
	slide: {
		letter: (g, dt) => {
			if (dt !== null && dt > GO.stops * g.usual) {
				g.power *= GO.friction;
				g.risk = 1;
			} else {
				g.risk = clamp(g.risk - 0.2);
			}
			g.clean++;
			g.power = clamp(g.power + GO.speed);
			return [];
		},
		slip: (g) => {
			const was = g.power;
			g.power = 0;
			g.clean = 0;
			return was > 0.1 ? did("spill", "", was, 0) : [];
		},
		word: (g, w) => {
			if (!g.bad) {
				g.count++;
			}
			return did("faster", w, g.power, 0);
		},
	},
	swing: {
		letter: (g) => {
			g.power = clamp(g.n / 5);
			return [];
		},
		word: (g, w) => {
			g.count++;
			return did("push", w, 0.5, 0);
		},
	},
	ride: {
		letter: (g) => {
			g.power = clamp((g.gait + 1) / 3);
			g.risk = clamp(g.risk - 0.1);
			return [];
		},
		word: (g, w) => {
			g.count++;
			return did("stride", w, g.power, 0);
		},
		slip: (g) => {
			g.risk = clamp(0.4 + g.temper / 2);
			return did("buck", "", g.risk, g.temper ? GO.buck * g.temper : 1);
		},
	},
	swim: {
		letter: (g) => {
			g.power = clamp(g.power - GO.air);
			g.risk = clamp(1 - g.power * 2);
			if (g.power > 0) {
				return [];
			}
			g.power = 0.5;
			g.risk = 1;
			return did("gasp", "", 0, GO.gasp);
		},
		word: (g, w) => {
			g.count++;
			return did("stroke", w, g.power, 0);
		},
		slip: (g) => {
			g.power = clamp(g.power - GO.mouthful);
			return did("gulp", "", g.power, 0);
		},
		space: (g, breath) => {
			if (!breath) {
				g.power = clamp(g.power - GO.gulp);
				return did("gulp", "", g.power, 0);
			}
			const left = g.power;
			g.power = 1;
			g.risk = 0;
			g.count = 0;
			return did("breath", "", left, GO.breath * left);
		},
	},
	balance: {},
	glide: {
		letter: (g) => {
			g.power = clamp((g.power * GO.high - GO.sink) / GO.high);
			return height(g);
		},
		word: (g, w) => {
			const h = g.power * GO.high;
			if (w.length <= 3) {
				g.power = clamp((h + GO.shorts) / GO.high);
				return [];
			}
			if (w.length < 6) {
				return [];
			}
			const far = GO.longs * Math.min(1, h / 3) * (w.length - 4);
			g.power = clamp((h - 0.7) / GO.high);
			return [...did("carry", w, g.power, far), ...height(g)];
		},
		pair: (g, long) => {
			const h = g.power * GO.high;
			if (long) {
				g.power = clamp((h - 2.4) / GO.high);
				return [
					...did("carry", "", h / GO.high, h < 1 ? GO.bump : GO.carry * h),
					...height(g),
				];
			}
			g.power = clamp((h + GO.lift) / GO.high);
			return did("lift", "", g.power, 0);
		},
		slip: (g) => {
			g.power = clamp(g.power - GO.dip / GO.high);
			return did("dip", "", g.power, 0);
		},
	},
	break: {},
	turn: {},
};
const ringTime = (g: Go, n: number) =>
	g.usual *
		n *
		Math.max(GO.ringLeast, GO.ring - g.count * GO.ringLess) *
		(n >= GO.coatFrom ? GO.coat : 1) +
	g.usual * 0.5;
function height(g: Go): Did[] {
	g.count = Math.round(g.power * GO.high);
	g.risk = clamp(1 - g.power * 3);
	if (g.power > 0) {
		return [];
	}
	g.power = 1 / GO.high;
	return did("bump", "", 0, GO.bump);
}

/** A right letter that is not a space. */
export function letter(g: Go, dt: number | null): Did[] {
	if (g.n === 0) {
		g.cold = dt === null;
	}
	g.n++;
	if (dt !== null) {
		g.secs += dt;
		g.time += dt;
		g.letters++;
	}
	return LAWS[g.move].letter?.(g, dt) ?? [];
}
/** A wrong key. */
export function slip(g: Go, dt: number | null): Did[] {
	if (dt !== null) {
		g.secs += dt;
		g.time += dt;
	}
	const out = LAWS[g.move].slip?.(g) ?? [];
	g.bad = true;
	return out;
}
/** The last letter of a word. */
export function word(g: Go, w: string): Did[] {
	const out = g.n
		? (LAWS[g.move].word?.(
				g,
				w,
				Math.max(1e-6, g.secs) / Math.max(1, g.n - (g.cold ? 1 : 0)),
			) ?? [])
		: [];
	g.n = 0;
	g.secs = 0;
	g.bad = false;
	return out;
}
/**
 * The space bar. The time it takes belongs to the word it opens, except where
 * every word is a jump.
 */
export function space(g: Go, breath: boolean, dt: number | null): Did[] {
	if (dt !== null) {
		g.time += dt;
		if (g.move !== "swing") {
			g.secs += dt;
		}
	}
	return LAWS[g.move].space?.(g, breath) ?? [];
}
/**
 * Letting go of a rope: `at` is 1 at the top. The first rope of all is only a
 * hold.
 */
export function letGo(g: Go, w: string, at: number, bad: boolean): Did[] {
	const k =
		clamp(at < 0.25 ? 0.05 : 1 - ((at - 1) / (at < 1 ? 0.6 : 0.55)) ** 2) *
		(bad ? 0.6 : 1);
	g.count++;
	g.power = k;
	return did(k > GO.sagAt ? "fly" : "sag", w, k, (k - 0.2) * GO.fly + GO.push);
}
/** Past a breath without taking it. */
export const hold = (g: Go): Did[] =>
	did("held", "", g.power, GO.held * g.power);
export const line = (g: Go): Did[] => LAWS[g.move].line?.(g) ?? [];
export const land = (g: Go): Did[] => LAWS[g.move].land?.(g) ?? [];
export const pair = (g: Go, long: boolean): Did[] =>
	LAWS[g.move].pair?.(g, long) ?? [];
/**
 * One hard word against a wall. `per` is seconds a letter over the whole word,
 * mistakes and all.
 */
export function wall(g: Go, w: string, per: number, bad: boolean): Did[] {
	const k = (g.usual / per) * (0.75 + w.length * 0.02) * (bad ? 0.75 : 1);
	g.count++;
	return k >= GO.force
		? did("through", w, k / 1.4, GO.throughs + (w.length - 8) * GO.wallLong)
		: did("bounce", w, k / 2, GO.bounce);
}

/**
 * What each word of a line is, while I go that way. `breaths` are the ends of
 * clauses, in letters.
 */
export function unitsOf(move: MoveId, text: string, breaths: number[]): Unit[] {
	const kind = MOVES[move].unit;
	const out: Unit[] = [];
	let at = 0;
	let i = 0;
	for (const w of text.trimEnd().split(" ")) {
		if (w) {
			out.push({
				kind: move === "break" ? "none" : kind,
				at,
				n: w.length,
				i,
				...(move === "swim" && breaths.includes(at + w.length)
					? { breath: true as const }
					: {}),
			});
		}
		at += w.length + 1;
		i++;
	}
	return out;
}
