// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The little world behind Come True. Everything on the road, the rider and the
 * end are six numbers each. A word moves one number. Then the rules below run
 * over everything that touches, until nothing changes. Pure and deterministic:
 * no clock, no randomness, plain JSON state. Rules are data, so the table a
 * person reads is the code that runs.
 */
import type { Axis, State } from "../../contract";
import { AXES, NOUNS, PLACES, type PlaceId, type Say } from "./content";
import type { MoveId } from "./paths";
import { WAY } from "./paths";

export interface Thing extends State {
	noun: string;
	who: "thing" | "end" | "me" | "place";
	/** The last axis to change. This is what rubs off. */
	mark: Axis;
	/** How it left the world, or "". */
	gone: string;
	/** Where on the road it was met, in letters. */
	at: number;
	/** Said for good: what rubs off stays on. */
	stays?: boolean;
	/** What a rider goes back to when nothing is on him. */
	base?: State;
	/**
	 * A long stretch of road lies before it: it does not touch the thing behind.
	 */
	apart?: true;
	/**
	 * What its body was before it froze solid. Ice is only hard while it is ice.
	 */
	thaws?: number;
	/**
	 * The number I last put a word on. What I say is truer than what merely is.
	 */
	told?: Axis;
	/** It has found what it wants. */
	glad?: true;
	/** Places only: the number that is its law, and what has happened to it. */
	law?: Axis | "";
	marks?: string[];
}
export function thing(noun: string): Thing {
	const { size, heat, water, noise, heart, body, mark } = NOUNS[noun];
	return {
		noun,
		who: "thing",
		size,
		heat,
		water,
		noise,
		heart,
		body,
		mark,
		gone: "",
		at: 0,
	};
}
const PLAIN: State = {
	size: 0,
	heat: 0,
	water: 0,
	noise: 0,
	heart: 0,
	body: 0,
};
export const newEnd = (): Thing => ({
	...PLAIN,
	noun: "end",
	who: "end",
	size: 2,
	heart: -1,
	mark: "heart",
	gone: "",
	at: 0,
});
/**
 * A rider is only different numbers, so riding as a lantern is a new game and
 * no new rule.
 */
export const newMe = (as?: string): Thing => {
	const base = as && NOUNS[as] ? pick(NOUNS[as]) : PLAIN;
	return {
		...base,
		noun: "me",
		who: "me",
		mark: as && NOUNS[as] ? NOUNS[as].mark : "size",
		gone: "",
		at: 0,
		...(as ? { base } : {}),
	};
};
const pick = ({ size, heat, water, noise, heart, body }: State): State => ({
	size: Math.max(-1, Math.min(1, size)),
	heat: Math.sign(heat),
	water: Math.sign(water),
	noise: Math.sign(noise),
	heart: Math.sign(heart),
	body: Math.sign(body),
});
const BASE = { end: { ...PLAIN, size: 2, heart: -1 }, me: PLAIN };
/** A place, before anything has happened to it. */
export const ground = (id: PlaceId): Thing => ({
	...PLAIN,
	...PLACES[id].state,
	noun: id,
	who: "place",
	mark: PLACES[id].law ?? "size",
	gone: "",
	at: 0,
	law: PLACES[id].law ?? "",
	marks: [],
});
/**
 * The one rule behind every path: what is truest of a thing is how you go by
 * it.
 */
export function wayBy(v: Thing): MoveId {
	const at = (x: Axis) => WAY[`${x}${v[x] > 0 ? "+" : "-"}`];
	if (v.who === "place" && !v.law) {
		return v.size > 0 ? "climb" : "run";
	}
	if (v[v.mark]) {
		return at(v.mark);
	}
	const most = [...AXES].sort((a, b) => Math.abs(v[b]) - Math.abs(v[a]))[0];
	return v[most] ? at(most) : "run";
}
/**
 * Everything that comes to a place becomes what the place is, unless I have
 * said otherwise of it.
 */
export function obey(p: Thing, v: Thing, off: Off = NONE): void {
	const x = p.law;
	if (!x || !p[x] || v.told === x || (off.includes("law") && p.told !== x)) {
		return;
	}
	const k = Math.sign(p[x]);
	if (x === "size") {
		v.size = k > 0 ? Math.max(2, v.size) : Math.min(-1, v.size);
	} else {
		v[x] = Math.sign(v[x]) === k ? v[x] : k;
	}
	if (x === "body") {
		delete v.thaws;
	} else if (x === "heat") {
		thaw(v);
	}
	v.mark = x;
}
/**
 * Somebody as they will be when they get here: for a picture that must stand
 * them in the road before they arrive.
 */
export function asItComes(noun: string, p: Thing): Thing {
	const v = thing(noun);
	if (!NOUNS[noun].fixed) {
		obey(p, v);
	}
	return v;
}
const baseOf = (v: Thing): State => v.base ?? BASE[v.who as "me" | "end"];
/**
 * Rules not met yet are simply not true yet. The names in `off` are skipped
 * everywhere below.
 */
export type Off = readonly string[];
const NONE: Off = [];

/** Ice that has melted gives back the body it had. */
function thaw(v: Thing): true {
	if (v.heat >= 0 && v.thaws !== undefined) {
		v.body = v.thaws;
		delete v.thaws;
	}
	return true;
}
/**
 * Make a word true of a thing. Saying it again makes it truer. Returns false if
 * it was already as true as can be.
 */
export function tell(v: Thing, [axis, dir]: Say): boolean {
	const was = v[axis];
	if (axis === "size") {
		v.size =
			dir > 0
				? Math.min(3, Math.max(was + 2, 2))
				: Math.max(-2, Math.min(was - 2, -1));
	} else {
		v[axis] = Math.sign(was) === dir ? dir * 2 : dir;
	}
	if (axis === "body") {
		delete v.thaws;
	} else if (axis === "heat") {
		thaw(v);
	}
	v.mark = axis;
	return v[axis] !== was;
}
/**
 * What a thing would leave on whoever meets it: the last thing that became true
 * of it.
 */
export function trait(v: Thing): Say | null {
	const k = v[v.mark] - (v.who === "thing" ? 0 : baseOf(v)[v.mark]);
	return k ? [v.mark, k > 0 ? 1 : -1] : null;
}

/** How true that is: 1, or 2 if it was said twice. */
export const force = (v: Thing) =>
	Math.min(2, Math.max(1, Math.abs(v[v.mark])));

export interface Rule {
	id: string;
	says: string;
	/** Within one thing. */
	self?: (a: Thing) => boolean;
	/** a does it to its neighbour b. */
	touch?: (a: Thing, b: Thing) => boolean;
}
const set = (v: Thing, axis: Axis, k: number) => {
	v[axis] = k;
	v.mark = axis;
	if (v.told === axis) {
		delete v.told;
	}
	return true;
};
/** Back to what the rider or the end is with nothing on it. */
const plain = (v: Thing) => {
	Object.assign(v, baseOf(v));
	delete v.thaws;
};
/** Freezing solid makes anything as hard as iron, until it thaws. */
function harden(v: Thing): true {
	if (v.body < 1) {
		v.thaws = v.body;
		v.body = 1;
	}
	return true;
}
/**
 * Things leave the world. The end and the rider only lose whatever word was on
 * them, and pay for it in letters.
 */
function lose(v: Thing, how: string): true {
	if (v.who === "thing") {
		v.gone = how;
	} else {
		plain(v);
	}
	return true;
}
const awake = (v: Thing) => v.noise >= 0 && v.heat >= 0;
/**
 * In order. The first that applies happens, and then everything is looked at
 * again.
 */
export const RULES: Rule[] = [
	{
		id: "steam",
		says: "fire and water put each other out in steam",
		self: (a) =>
			a.heat > 0 &&
			a.water > 0 &&
			set(a, "water", a.water - 1) &&
			set(a, "heat", 0),
		touch: (a, b) =>
			a.heat > 0 &&
			b.water > 0 &&
			set(a, "heat", 0) &&
			set(b, "water", b.water - 1),
	},
	{
		id: "catch",
		says: "fire spreads to paper, iron and anything dry",
		touch: (a, b) =>
			a.heat > 0 &&
			b.heat === 0 &&
			(b.body !== 0 || b.water < 0) &&
			set(b, "heat", 1),
	},
	{
		id: "melt",
		says: "fire turns ice to water",
		touch: (a, b) =>
			a.heat > 0 &&
			b.heat < 0 &&
			set(b, "heat", 0) &&
			thaw(b) &&
			set(b, "water", 1),
	},
	{
		id: "chill",
		says: "frost freezes a wet neighbour; solid ice keeps still",
		touch: (a, b) =>
			a.heat === -1 && b.heat === 0 && b.water > 0 && set(b, "heat", -1),
	},
	{
		id: "ice",
		says: "wet and frozen sets as hard as iron",
		self: (a) =>
			a.heat < 0 &&
			a.water > 0 &&
			set(a, "water", 0) &&
			harden(a) &&
			set(a, "heat", -2),
	},
	{
		id: "ash",
		says: "burning paper is gone",
		self: (a) => a.heat > 0 && a.body < 0 && lose(a, "ash"),
	},
	{
		id: "mush",
		says: "wet paper is gone",
		self: (a) => a.water > 0 && a.body < 0 && lose(a, "mush"),
	},
	{
		id: "wake",
		says: "loud wakes sleepers, and sleepers wake up hungry",
		touch: (a, b) =>
			a.noise > 0 &&
			b.noise < 0 &&
			set(b, "noise", 0) &&
			(b.heart > 0 || set(b, "heart", -1)),
	},
	{
		id: "shatter",
		says: "loud shatters solid ice",
		touch: (a, b) => a.noise > 0 && b.heat <= -2 && lose(b, "shattered"),
	},
	{
		id: "calm",
		says: "kind calms the hungry next door",
		touch: (a, b) => a.heart > 0 && b.heart < 0 && set(b, "heart", 0),
	},
	{
		id: "eat",
		says: "hungry eats anything smaller, and takes after it",
		touch: (a, b) => devours(a, b) && eat(a, b),
	},
];
/** True of neighbours, and of the end when it gets there. */
export const devours = (a: Thing, b: Thing) =>
	a.heart < 0 && awake(a) && b.size < a.size && b.body <= 0;
function eat(a: Thing, b: Thing): true {
	const t = trait(b);
	a.heart++;
	a.size = Math.min(3, a.size + 1);
	a.mark = "size";
	b.gone = "eaten";
	if (t && t[0] !== "size") {
		tell(a, t);
	}
	return true;
}

/** How true a number is of something. A word makes it truer. */
const truth = (v: Thing, x: Axis) => Math.abs(v[x]) + (v.told === x ? 1 : 0);
/**
 * The truer one wins, and at a tie the place does. So the place wins against
 * anybody as they come, and loses to what I say.
 */
const beats = (v: Thing, x: Axis, p: Thing, y: Axis) =>
	truth(v, x) > truth(p, y);
const mark = (p: Thing, m: string) => {
	if (!p.marks?.includes(m)) {
		p.marks = [...(p.marks ?? []), m];
	}
};
const has = (v: Thing, s?: Say) =>
	!!s && Math.sign(v[s[0]]) === s[1] && v[s[0]] !== 0;
/** A place that has lost its number has lost its law. */
const change = (p: Thing, x: Axis, k: number, m?: string) => {
	p[x] = k;
	if (p.told === x) {
		delete p.told;
	}
	if (k) {
		p.law = x;
		p.mark = x;
	} else if (p.law === x) {
		p.law = "";
	}
	if (m) {
		mark(p, m);
	}
	return true;
};
/**
 * What a place and somebody in it do to each other. In order, like the rules
 * above, and they run until nothing changes. `1` when the thing does it to the
 * place, `-1` when the place does it to the thing. `row` is everyone else
 * there, for the four that happen to everybody at once.
 */
export interface PlaceRule {
	id: string;
	/** The first run in which it is true. */
	run: number;
	says: string;
	act(p: Thing, v: Thing, row: Thing[]): 1 | -1 | 0;
}
const said = (v: Thing, ...xs: Axis[]) => !!v.told && xs.includes(v.told);
const yes = (_: unknown): 1 => 1;
const no = (_: unknown): -1 => -1;
export const PLACE_RULES: PlaceRule[] = [
	{
		id: "steam",
		run: 2,
		says: "fire dries a wet place, or the wet place puts it out",
		act: (p, v) =>
			v.heat > 0 && p.water > 0
				? beats(v, "heat", p, "water")
					? yes(change(p, "water", 0))
					: no(set(v, "heat", 0))
				: p.heat > 0 && v.water > 0
					? no(set(v, "water", 0))
					: 0,
	},
	{
		id: "melt",
		run: 2,
		says: "fire thaws a cold place, or the cold place puts it out",
		act: (p, v, row) =>
			v.heat > 0 && p.heat < 0
				? beats(v, "heat", p, "heat")
					? yes(
							row.forEach((x) => {
								if (x.heat < 0 && !said(x, "heat")) {
									x.heat = 0;
									thaw(x);
								}
							}) ??
								(change(p, "heat", 0, "thawed") && change(p, "water", 1)),
						)
					: no(set(v, "heat", 0))
				: p.heat > 0 && v.heat < 0 && !said(v, "heat")
					? no(set(v, "heat", 0) && thaw(v) && set(v, "water", 1))
					: 0,
	},
	{
		id: "catch",
		run: 2,
		says: "fire takes hold of a paper or dry place, and the place passes it round",
		act: (p, v) =>
			v.heat > 0 &&
			!p.heat &&
			(p.body < 0 || p.water < 0) &&
			!p.marks?.includes("burnt") &&
			beats(v, "heat", p, p.body < 0 ? "body" : "water")
				? yes((p.heat = 1))
				: p.heat > 0 && v.heat === 0 && (v.body !== 0 || v.water < 0)
					? no(set(v, "heat", 1))
					: 0,
	},
	{
		id: "chill",
		run: 3,
		says: "a cold place freezes what is wet to the ground, and what I freeze freezes a wet place",
		act: (p, v) =>
			v.heat < 0 && p.water > 0 && beats(v, "heat", p, "water")
				? yes(change(p, "water", 0) && change(p, "heat", -1))
				: p.heat < 0 && v.water > 0 && v.heat === 0
					? no(set(v, "heat", -1))
					: 0,
	},
	{
		id: "wake",
		run: 3,
		says: "loud wakes a sleeping place, or is hushed by it",
		act: (p, v, row) => {
			if (!(v.noise > 0 && p.noise < 0)) {
				return 0;
			}
			if (!beats(v, "noise", p, "noise")) {
				return no(set(v, "noise", 0));
			}
			for (const x of row) {
				if (x.noise < 0 && !said(x, "noise")) {
					set(x, "noise", 0);
					if (x.heart <= 0) {
						set(x, "heart", -1);
					}
				}
			}
			return yes(change(p, "noise", 0, "awake"));
		},
	},
	{
		id: "crack",
		run: 3,
		says: "what I make heavy goes through ice and paper, and leaves a hole",
		act: (p, v) =>
			said(v, "size", "body") &&
			v.size + Math.max(0, v.body) >= 2 &&
			v.heat <= 0 &&
			(p.heat < 0 || p.body < 0)
				? yes(lose(v, "sunk") && (mark(p, "hole") ?? true))
				: 0,
	},
	{
		id: "wave",
		run: 4,
		says: "what I make enormous in a wet place makes a wave",
		act: (p, v, row) => {
			if (
				!(
					said(v, "size") &&
					v.size >= 2 &&
					p.water > 0 &&
					!p.marks?.includes("flooded")
				)
			) {
				return 0;
			}
			mark(p, "flooded");
			for (const x of row) {
				if (x !== v && x.water <= 0) {
					set(x, "water", 1);
				}
			}
			return 1;
		},
	},
	{
		id: "snow",
		run: 4,
		says: "what I make loud in a high or frozen place brings the snow down",
		act: (p, v, row) => {
			if (
				!(
					said(v, "noise") &&
					v.noise > 0 &&
					(p.size > 0 || p.heat < 0) &&
					!p.marks?.includes("snowed")
				)
			) {
				return 0;
			}
			mark(p, "snowed");
			for (const x of row) {
				if (x !== v && x.heat === 0) {
					set(x, "heat", -1);
				}
			}
			return 1;
		},
	},
	{
		id: "drift",
		run: 5,
		says: "what I put to sleep in a wet place floats off, unless it is heavy",
		act: (p, v) =>
			said(v, "noise") && v.noise < 0 && p.water > 0 && !heavy(v)
				? no(lose(v, "drifted"))
				: 0,
	},
	{
		id: "calm",
		run: 4,
		says: "what I make kind calms a hungry place",
		act: (p, v, row) => {
			if (!(said(v, "heart") && v.heart > 0 && p.heart < 0)) {
				return 0;
			}
			for (const x of row) {
				if (x.heart < 0 && !said(x, "heart")) {
					set(x, "heart", 0);
				}
			}
			return yes(change(p, "heart", 0));
		},
	},
	{
		id: "flees",
		run: 5,
		says: "whoever finds here what it cannot stand is off",
		act: (p, v) =>
			has(p, NOUNS[v.noun]?.fears) &&
			!v.told &&
			p.told === NOUNS[v.noun].fears?.[0]
				? no(lose(v, "fled"))
				: 0,
	},
	{
		id: "glad",
		run: 2,
		says: "whoever finds here what it wants is kinder for it",
		act: (p, v) =>
			has(p, NOUNS[v.noun]?.wants) && !v.glad && !v.told
				? no(Object.assign(v, { glad: true, heart: Math.min(1, v.heart + 1) }))
				: 0,
	},
];
/** A fire in a place burns out, once everybody has had their share. */
const burnt = (p: Thing) => {
	change(p, "heat", 0);
	if (p.body < 0) {
		change(p, "body", 0);
	}
	if (p.water < 0) {
		change(p, "water", 0);
	}
	mark(p, "burnt");
};

export interface Ev {
	id: string;
	a: Thing;
	b?: Thing;
	/** How many links back to the word that started it. */
	depth: number;
}
export const MAX_CHAIN = 40;
/**
 * Let everything that touches affect everything it touches, until nothing
 * changes. `row` is in road order.
 */
export function settle(row: Thing[], off: Off = NONE, place?: Thing): Ev[] {
	const out: Ev[] = [];
	const deep = new Map<Thing, number>();
	const fired = (id: string, a: Thing, b?: Thing) => {
		const depth = 1 + Math.max(deep.get(a) ?? 0, b ? (deep.get(b) ?? 0) : 0);
		deep.set(a, depth);
		if (b) {
			deep.set(b, depth);
		}
		out.push({ id, a, b, depth });
	};
	// a place cannot be on fire and under water: whichever I said last stays
	if (place && place.heat > 0 && place.water > 0) {
		if (place.told === "water") {
			change(place, "heat", 0);
		} else {
			change(place, "water", 0);
		}
	}
	const once = () => {
		const live = row.filter((v) => !v.gone);
		if (place) {
			for (const r of PLACE_RULES) {
				if (!off.includes(`${r.id} here`) && !off.includes(r.id)) {
					for (const v of live) {
						if (NOUNS[v.noun]?.fixed) {
							continue;
						}
						const k = r.act(place, v, live);
						if (k) {
							if (k > 0) {
								fired(r.id, v, place);
							} else {
								fired(r.id, place, v);
							}
							if (k > 0) {
								for (const x of live) {
									if (!x.gone) {
										obey(place, x, off);
									}
								}
							}
							return true;
						}
					}
				}
			}
		}
		for (const r of RULES) {
			if (!off.includes(r.id)) {
				for (let i = 0; i < live.length; i++) {
					if (r.self?.(live[i])) {
						fired(r.id, live[i]);
						return true;
					}
					if (r.touch) {
						for (const j of [i - 1, i + 1]) {
							if (
								live[j] &&
								!live[Math.max(i, j)].apart &&
								r.touch(live[i], live[j])
							) {
								fired(r.id, live[i], live[j]);
								return true;
							}
						}
					}
				}
			}
		}
		if (place && place.heat > 0 && (place.body < 0 || place.water < 0)) {
			burnt(place);
			return true;
		}
		return false;
	};
	while (out.length < MAX_CHAIN && once()) {}
	return out;
}

/**
 * The rider and the end wear one word at a time: the last one to rub off. If it
 * reacts with the one before, that happens first.
 */
export function wear(
	v: Thing,
	say: Say | null,
	off: Off = NONE,
	full = false,
	times = 1,
): Ev[] {
	const base = baseOf(v);
	if (!say) {
		plain(v);
		return [];
	}
	const both = { ...v };
	if (full || say[0] !== "size") {
		tell(both, say);
	} else {
		both.size = base.size + say[1];
		both.mark = "size";
	}
	const evs =
		v.who === "end" && off.includes("react") && !full
			? []
			: settle([both], off);
	if (evs.length) {
		delete v.thaws;
		Object.assign(v, both);
		return evs.map((e) => ({ ...e, a: v }));
	}
	const k =
		say[0] === "size" || (v.who === "end" && say[0] === "heart" && say[1] < 0)
			? both[say[0]]
			: say[1] * times;
	plain(v);
	v[say[0]] = k;
	v.mark = say[0];
	return [];
}

// ---- meeting: what happens when the rider gets there. The fire, then the
// temper, then the ground.
export type How =
	| "gone"
	| "through"
	| "slide"
	| "swim"
	| "climb"
	| "ladder"
	| "step"
	| "pass"
	| "carry"
	| "bite"
	| "nip"
	| "share"
	| "tooth"
	| "ring"
	| "tiptoe"
	| "singe"
	| "warm"
	| "ash"
	| "mush"
	| "ice"
	| "steam";
export interface Part {
	how: How;
	letters: number;
}
export interface Meeting {
	/** Everything that happens, in order. */
	parts: Part[];
	/** The one that matters most. */
	how: How;
	way: "over" | "through" | "under" | "along";
	letters: number;
	evs: Ev[];
}
export const heavy = (v: Thing) => v.size + Math.max(0, v.body) >= 1;
/**
 * Every number a designer may turn. All in letters of lead, or multipliers of
 * the end's appetite and speed.
 */
export const NUM = {
	// meeting
	ash: -14,
	mush: -12,
	ice: -12,
	steam: 4,
	warm: 7,
	singe: -6,
	singeMore: -3,
	share: 5,
	bite: -8,
	biteMore: -3,
	nip: -2,
	ring: -3,
	ringMore: -2,
	carry: 7,
	through: 6,
	step: 6,
	slide: 4,
	slideBig: -4,
	tiptoe: 4,
	swim: -12,
	swimBig: -5,
	climb: -8,
	climbMore: -7,
	ladder: -1,
	ladderMore: -3,
	pass: -1,
	// chewing: letters by size, then how much each quality adds
	bulk0: 1,
	bulk1: 5,
	bulk2: 11,
	bulk3: 18,
	bulk4: 27,
	bulk5: 32,
	kIron: 0.5,
	kPaper: -0.45,
	kHungry: 0.6,
	kLoud: 0.45,
	kKind: -0.4,
	kAsleep: -0.2,
	kWet: -0.35,
	kDry: 0.4,
	// the end with a word on it: how well things hold it, how fast it comes
	gIron: 0.65,
	gPaper: 1.4,
	gBig: 0.65,
	gSmall: 1.45,
	hCold: 0.9,
	hHot: 1.13,
	hAsleep: 0.82,
	hKind: 0.8,
	hHungry: 1.08,
	hDry: 0.9,
	// the end stops to watch a chain: letters for each different thing that
	// happens
	watch: 1,
	// a hole in its way
	hole: 4,
	// the end stops dead: burnt up, gone to mush, frozen solid, steamed, eaten
	sAsh: 9,
	sMush: 9,
	sIce: 6,
	sSteam: 3,
	sBurst: 20,
};
/**
 * What a rider sees when he gets there: the thing, himself, how much bigger it
 * is, and whether its temper is up.
 */
interface Look {
	t: Thing;
	me: Thing;
	up: number;
	stirs: boolean;
}
export interface Way {
	id: How;
	says: string;
	when(l: Look): boolean;
	letters(l: Look): number;
}
const way = (
	id: How,
	says: string,
	when: Way["when"],
	letters: Way["letters"],
): Way => ({ id, says, when, letters });
const big = (l: Look) => Math.max(0, l.up);
/**
 * Three questions, in order: is it on fire, what mood is it in, and what is the
 * ground like? The first answer to each applies.
 */
const WAYS: Way[][] = [
	[
		way(
			"warm",
			"wet, frozen or iron, you do not burn",
			({ t, me }) => t.heat > 0 && (me.water > 0 || me.heat < 0 || me.body > 0),
			() => NUM.warm,
		),
		way(
			"singe",
			"fire singes you",
			({ t }) => t.heat > 0,
			({ t }) => NUM.singe + NUM.singeMore * t.heat,
		),
	],
	[
		way(
			"tooth",
			"hungry things break a tooth on iron",
			({ t, me, stirs }) => stirs && t.heart < 0 && me.body > 0,
			() => 0,
		),
		way(
			"share",
			"a kind rider shares with the hungry",
			({ t, me, stirs }) => stirs && t.heart < 0 && me.heart > 0,
			() => NUM.share,
		),
		way(
			"nip",
			"small hungry things only nip",
			({ t, stirs, up }) => stirs && t.heart < 0 && up < 0,
			() => NUM.nip,
		),
		way(
			"bite",
			"hungry things bite",
			({ t, stirs }) => stirs && t.heart < 0,
			({ t }) => NUM.bite - NUM.biteMore * t.heart,
		),
	],
	[
		way(
			"ring",
			"loud things tell the end where you are",
			({ t, stirs }) => stirs && t.noise > 0,
			({ t }) => NUM.ring + NUM.ringMore * t.noise,
		),
	],
	[
		way(
			"carry",
			"a kind thing carries you, unless you are heavy",
			({ t, me, stirs }) => stirs && t.heart > 0 && !heavy(me),
			({ t }) => NUM.carry * t.heart,
		),
		way(
			"through",
			"you walk through paper",
			({ t }) => t.body < 0,
			() => NUM.through,
		),
		way(
			"slide",
			"you slide over ice",
			({ t }) => t.heat < 0,
			(l) => NUM.slide + NUM.slideBig * big(l),
		),
		way(
			"tiptoe",
			"you creep round sleepers, however big",
			({ t, me }) => t.noise < 0 && me.noise <= 0,
			() => NUM.tiptoe,
		),
		way(
			"swim",
			"anything wet has to be swum",
			({ t, up }) => t.water > 0 && up >= 0,
			(l) => NUM.swim + NUM.swimBig * big(l),
		),
		way(
			"ladder",
			"big iron has rungs",
			({ t, up }) => up > 0 && t.body > 0,
			({ up }) => NUM.ladder + NUM.ladderMore * up,
		),
		way(
			"climb",
			"you climb whatever is bigger than you",
			({ up }) => up > 0,
			({ up }) => NUM.climb + NUM.climbMore * up,
		),
		way(
			"step",
			"you hop over anything smaller",
			({ up }) => up < 0,
			() => NUM.step,
		),
		way(
			"pass",
			"you squeeze past your equals",
			() => true,
			() => NUM.pass,
		),
	],
];
export const MEETING: { id: string; says: string }[] = [
	...WAYS.flat(),
	{ id: "still", says: "ice and sleep hold a temper still" },
	{ id: "rub", says: "you wear the last word that touched you" },
];
/**
 * Whether the road goes over, through or round, from how I get past. A bite or
 * a burn happens on the way, so ask `Meeting.way` when it matters.
 */
export const wayOf = (how: string): Meeting["way"] =>
	how === "through"
		? "through"
		: how === "tiptoe" || how === "pass" || how === "gone"
			? "along"
			: "over";
/** Reads both, then leaves the thing's word on the rider. */
export function meet(t: Thing, me: Thing, off: Off = NONE): Meeting {
	if (t.gone) {
		return {
			parts: [{ how: "gone", letters: 0 }],
			how: "gone",
			way: "along",
			letters: 0,
			evs: [],
		};
	}
	const l: Look = {
		t,
		me,
		up: Math.min(3, t.size - me.size),
		stirs: t.heat >= 0 && (t.noise >= 0 || me.noise > 0),
	};
	const parts: Part[] = [];
	for (const group of WAYS) {
		const w = group.find((x) => !off.includes(x.id) && x.when(l));
		if (w) {
			parts.push({ how: w.id, letters: w.letters(l) });
		}
	}
	const ground = parts[parts.length - 1].how;
	const evs = off.includes("rub")
		? []
		: wear(me, trait(t), off, false, force(t));
	for (const e of evs) {
		parts.push({ how: e.id as How, letters: NUM[e.id as "ash"] ?? 0 });
	}
	return {
		parts,
		how: parts.reduce((a, b) =>
			Math.abs(b.letters) > Math.abs(a.letters) ? b : a,
		).how,
		way:
			ground === "through"
				? "through"
				: ground === "tiptoe" || ground === "pass"
					? "along"
					: "over",
		letters: Math.max(
			-20,
			parts.reduce((s, p) => s + p.letters, 0),
		),
		evs,
	};
}

// ---- holding: how long the end chews, and what it is afterwards
export const HOLDING: { id: string; says: string }[] = [
	{ id: "bulk", says: "the bigger it is, the longer it holds" },
	{ id: "hard", says: "iron, hunger, noise and dust chew slowly" },
	{ id: "soft", says: "paper, kindness, sleep and water go down easily" },
	{ id: "after", says: "the end wears the word it last ate" },
	{ id: "react", says: "that word reacts with the next one" },
	{ id: "slow", says: "cold, sleepy, kind or dry, it comes slower" },
	{ id: "fast", says: "burning or hungrier, it comes faster" },
	{
		id: "grip",
		says: "paper or tiny it is easily held, iron or enormous it is not",
	},
	{ id: "eaten", says: "a hungry thing bigger than the end eats it" },
	{ id: "watch", says: "it stops to watch each new kind of reaction" },
];
/**
 * Letters of lead a thing buys when the end reaches it. What goes down hard
 * makes the end stronger; what goes down easily makes it weaker.
 */
export function chew(t: Thing, end: Thing, off: Off = NONE): number {
	if (t.gone) {
		return 0;
	}
	const N = NUM;
	const up = awake(t);
	const k =
		1 +
		(t.body > 0 ? N.kIron : -N.kPaper) * t.body +
		(up
			? Math.max(0, -t.heart) * N.kHungry + Math.max(0, t.noise) * N.kLoud
			: 0) +
		Math.max(0, t.heart) * N.kKind +
		Math.max(0, -t.noise) * N.kAsleep +
		(t.water > 0 ? N.kWet : t.water < 0 ? N.kDry : 0);
	return (
		[N.bulk0, N.bulk1, N.bulk2, N.bulk3, N.bulk4, N.bulk5][t.size + 2] *
		Math.max(0.2, k) *
		(off.includes("grip") ? 1 : grip(end))
	);
}
/** How well anything can hold it. */
export const grip = (e: Thing) =>
	(e.body > 0 ? NUM.gIron : e.body < 0 ? NUM.gPaper : 1) *
	(e.size > 2 ? NUM.gBig : e.size < 2 ? NUM.gSmall : 1);
/** How fast it comes, from the word on it. */
export const haste = (e: Thing) => {
	const N = NUM;
	const f = (k: number, up: number, down: number) =>
		k > 0 ? up ** k : k < 0 ? down ** -k : 1;
	return (
		f(e.heat, N.hHot, N.hCold) *
		f(e.noise, 1, N.hAsleep) *
		f(e.heart > 0 ? e.heart : e.heart + 1, N.hKind, N.hHungry) *
		f(e.water, 1, N.hDry)
	);
};
/**
 * Letters the end stands still to watch a chain: only for reactions it has not
 * just seen.
 */
export const watches = (evs: { id: string }[]) =>
	new Set(evs.map((e) => e.id)).size * NUM.watch;
/** Letters the end stands still when what it wears reacts with what it ate. */
export function stuns(evs: Ev[]): number {
	let n = 0;
	for (const e of evs) {
		n +=
			{ ash: NUM.sAsh, mush: NUM.sMush, ice: NUM.sIce, steam: NUM.sSteam }[
				e.id
			] ?? 0;
	}
	return n;
}
