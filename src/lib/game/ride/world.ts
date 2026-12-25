/** What a thing is, and what things do to each other. Everything on the road, the rider and the end are six numbers each.
 * A word moves one number. Then the rules below run over everything that touches, until nothing changes.
 * Rules are data, so the table a person reads is the code that runs. */
import type { Axis, State } from "../contract";
import { NOUNS, type Say } from "./content";

export interface Thing extends State {
	noun: string;
	who: "thing" | "end" | "me";
	/** The last axis to change. This is what rubs off. */
	mark: Axis;
	/** How it left the world, or "". */
	gone: string;
	/** Where on the road it was met, in letters. */
	at: number;
	/** Said for good: what rubs off stays on. */
	stays?: boolean;
	/** What a rider goes back to when no word is on him. */
	base?: State;
	/** A long stretch of road lies before it, so it does not touch the thing behind. */
	apart?: true;
	/** What its body was before it froze solid. Ice is only hard while it is ice. */
	thaws?: number;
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
const PLAIN_END: State = { ...PLAIN, size: 2, heart: -1 };

export const newEnd = (): Thing => ({
	...PLAIN_END,
	noun: "end",
	who: "end",
	mark: "heart",
	gone: "",
	at: 0,
});

/** A rider is only different numbers, so riding as a kettle is a new game and no new rule. */
export const newMe = (as?: string): Thing => {
	const noun = as ? NOUNS[as] : undefined;
	const base = noun ? riderLike(noun) : PLAIN;
	return {
		...base,
		noun: "me",
		who: "me",
		mark: noun ? noun.mark : "size",
		gone: "",
		at: 0,
		...(as ? { base } : {}),
	};
};

/** Its qualities, each at most 1 either way: a rider as big as a whale would step over everything. */
const riderLike = ({
	size,
	heat,
	water,
	noise,
	heart,
	body,
}: State): State => ({
	size: Math.max(-1, Math.min(1, size)),
	heat: Math.sign(heat),
	water: Math.sign(water),
	noise: Math.sign(noise),
	heart: Math.sign(heart),
	body: Math.sign(body),
});

/** What the rider or the end is with no word on it. */
const baseOf = (wearer: Thing): State =>
	wearer.base ?? (wearer.who === "end" ? PLAIN_END : PLAIN);

/** Ids of rules the player has not been shown yet. They are not true yet, and are skipped everywhere. */
export type Untaught = readonly string[];
export const ALL_TAUGHT: Untaught = [];

/** Freezing solid makes anything as hard as iron, until it thaws. */
function harden(it: Thing) {
	if (it.body < 1) {
		it.thaws = it.body;
		it.body = 1;
	}
}

/** Ice that has melted gives back the body it had. */
function thaw(it: Thing) {
	if (it.heat >= 0 && it.thaws !== undefined) {
		it.body = it.thaws;
		delete it.thaws;
	}
}

/** Back to what the rider or the end is with no word on it. */
function takeOff(wearer: Thing) {
	Object.assign(wearer, baseOf(wearer));
	delete wearer.thaws;
}

/** Make a word true of a thing. Saying it again makes it truer. Returns false if it was already as true as can be. */
export function tell(target: Thing, [axis, dir]: Say): boolean {
	const was = target[axis];
	if (axis === "size") {
		target.size =
			dir > 0
				? Math.min(3, Math.max(was + 2, 2))
				: Math.max(-2, Math.min(was - 2, -1));
	} else {
		target[axis] = Math.sign(was) === dir ? dir * 2 : dir;
	}
	if (axis === "body") {
		// Said of ice, it is true of what is under the ice too.
		delete target.thaws;
	} else if (axis === "heat") {
		thaw(target);
	}
	target.mark = axis;
	return target[axis] !== was;
}

/** What it would leave on whoever meets it: the last thing that became true of it. */
export function trait(of: Thing): Say | null {
	const ordinary = of.who === "thing" ? 0 : baseOf(of)[of.mark];
	const amount = of[of.mark] - ordinary;
	return amount ? [of.mark, amount > 0 ? 1 : -1] : null;
}

/** How true that is: 1, or 2 if it was said twice. */
export const force = (of: Thing): number =>
	Math.min(2, Math.max(1, Math.abs(of[of.mark])));

export const isAwake = (it: Thing): boolean => it.noise >= 0 && it.heat >= 0;

/** Whether a would eat b. True of neighbours, and of the end when it gets there. */
export const devours = (a: Thing, b: Thing): boolean =>
	a.heart < 0 && isAwake(a) && b.size < a.size && b.body <= 0;

// ------------------------------------------------------------------ the rules

export interface Rule {
	id: string;
	says: string;
	/** Within one thing. */
	alone?: { when(it: Thing): boolean; does(it: Thing): void };
	/** What a does to its neighbour b. */
	touching?: {
		when(a: Thing, b: Thing): boolean;
		does(a: Thing, b: Thing): void;
	};
}

const change = (it: Thing, axis: Axis, value: number) => {
	it[axis] = value;
	it.mark = axis;
};

/** Things leave the world. The end and the rider only lose the word that was on them, and pay for it in letters. */
function destroy(it: Thing, how: string) {
	if (it.who === "thing") {
		it.gone = how;
	} else {
		takeOff(it);
	}
}

/** In order. The first that applies happens, and then everything is looked at again. */
export const RULES: Rule[] = [
	{
		id: "steam",
		says: "fire and water put each other out in steam",
		alone: {
			when: (it) => it.heat > 0 && it.water > 0,
			does: (it) => {
				change(it, "water", it.water - 1);
				change(it, "heat", 0);
			},
		},
		touching: {
			when: (a, b) => a.heat > 0 && b.water > 0,
			does: (a, b) => {
				change(a, "heat", 0);
				change(b, "water", b.water - 1);
			},
		},
	},
	{
		id: "catch",
		says: "fire spreads to paper, iron and anything dry",
		touching: {
			when: (a, b) =>
				a.heat > 0 && b.heat === 0 && (b.body !== 0 || b.water < 0),
			does: (_, b) => change(b, "heat", 1),
		},
	},
	{
		id: "melt",
		says: "fire turns ice to water",
		touching: {
			when: (a, b) => a.heat > 0 && b.heat < 0,
			does: (_, b) => {
				change(b, "heat", 0);
				thaw(b);
				change(b, "water", 1);
			},
		},
	},
	{
		id: "chill",
		says: "frost freezes a wet neighbour; solid ice keeps still",
		touching: {
			when: (a, b) => a.heat === -1 && b.heat === 0 && b.water > 0,
			does: (_, b) => change(b, "heat", -1),
		},
	},
	{
		id: "ice",
		says: "wet and frozen sets as hard as iron",
		alone: {
			when: (it) => it.heat < 0 && it.water > 0,
			does: (it) => {
				change(it, "water", 0);
				harden(it);
				change(it, "heat", -2);
			},
		},
	},
	{
		id: "ash",
		says: "burning paper is gone",
		alone: {
			when: (it) => it.heat > 0 && it.body < 0,
			does: (it) => destroy(it, "ash"),
		},
	},
	{
		id: "mush",
		says: "wet paper is gone",
		alone: {
			when: (it) => it.water > 0 && it.body < 0,
			does: (it) => destroy(it, "mush"),
		},
	},
	{
		id: "wake",
		says: "loud wakes sleepers, and sleepers wake up hungry",
		touching: {
			when: (a, b) => a.noise > 0 && b.noise < 0,
			does: (_, b) => {
				change(b, "noise", 0);
				if (b.heart <= 0) {
					change(b, "heart", -1);
				}
			},
		},
	},
	{
		id: "shatter",
		says: "loud shatters solid ice",
		touching: {
			when: (a, b) => a.noise > 0 && b.heat <= -2,
			does: (_, b) => destroy(b, "shattered"),
		},
	},
	{
		id: "calm",
		says: "kind calms the hungry next door",
		touching: {
			when: (a, b) => a.heart > 0 && b.heart < 0,
			does: (_, b) => change(b, "heart", 0),
		},
	},
	{
		id: "eat",
		says: "hungry eats anything smaller, and takes after it",
		touching: {
			when: devours,
			does: (a, b) => {
				const taste = trait(b);
				a.heart++;
				a.size = Math.min(3, a.size + 1);
				a.mark = "size";
				b.gone = "eaten";
				if (taste && taste[0] !== "size") {
					tell(a, taste);
				}
			},
		},
	},
];

/** One rule happening: a did it to b, or to itself. */
export interface Reaction {
	id: string;
	a: Thing;
	b?: Thing;
	/** How many links back to the word that started it. */
	depth: number;
}

/** No chain found in play is this long. It stops a new rule that never settles from hanging the page. */
const LONGEST_CHAIN = 40;

/** Let everything that touches affect everything it touches, until nothing changes. `row` is in road order. */
export function settle(
	row: Thing[],
	untaught: Untaught = ALL_TAUGHT,
): Reaction[] {
	const reactions: Reaction[] = [];
	const depths = new Map<Thing, number>();
	while (reactions.length < LONGEST_CHAIN) {
		const happened = reactOnce(row, untaught);
		if (!happened) {
			break;
		}
		const { id, a, b } = happened;
		const depth =
			1 + Math.max(depths.get(a) ?? 0, b ? (depths.get(b) ?? 0) : 0);
		depths.set(a, depth);
		if (b) {
			depths.set(b, depth);
		}
		reactions.push({ id, a, b, depth });
	}
	return reactions;
}

function reactOnce(
	row: Thing[],
	untaught: Untaught,
): Omit<Reaction, "depth"> | null {
	const here = row.filter((it) => !it.gone);
	for (const { id, alone, touching } of RULES) {
		if (untaught.includes(id)) {
			continue;
		}
		for (let i = 0; i < here.length; i++) {
			const a = here[i];
			if (alone?.when(a)) {
				alone.does(a);
				return { id, a };
			}
			for (const j of touching ? [i - 1, i + 1] : []) {
				const b = here[j];
				if (b && !here[Math.max(i, j)].apart && touching?.when(a, b)) {
					touching.does(a, b);
					return { id, a, b };
				}
			}
		}
	}
	return null;
}

// ------------------------------------------------------------------ wearing a word

export interface Wearing {
	/** Said outright, not rubbed off. A size that rubs off is only one step. */
	outright?: boolean;
	/** How many times it was said. */
	times?: number;
}

/** The rider and the end wear one word at a time: the last one to touch them. If it reacts with the one before, that happens first. */
export function wear(
	wearer: Thing,
	word: Say | null,
	untaught: Untaught = ALL_TAUGHT,
	{ outright = false, times = 1 }: Wearing = {},
): Reaction[] {
	if (!word) {
		takeOff(wearer);
		return [];
	}
	const [axis, dir] = word;
	const wearingBoth = { ...wearer };
	if (outright || axis !== "size") {
		tell(wearingBoth, word);
	} else {
		wearingBoth.size = baseOf(wearer).size + dir;
		wearingBoth.mark = "size";
	}
	const isEnd = wearer.who === "end";
	const reacts = outright || !isEnd || !untaught.includes("react");
	const reactions = reacts ? settle([wearingBoth], untaught) : [];
	if (reactions.length) {
		delete wearer.thaws;
		Object.assign(wearer, wearingBoth);
		return reactions.map((reaction) => ({ ...reaction, a: wearer }));
	}
	// Size has steps of its own, and the end is hungry to begin with: both count from what was there.
	const adds = axis === "size" || (isEnd && axis === "heart" && dir < 0);
	const value = adds ? wearingBoth[axis] : dir * times;
	takeOff(wearer);
	change(wearer, axis, value);
	return [];
}
