// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Lanes: two or three sentences side by side, cut into short clauses. What a
 * clause is worth is read off who stands on it and what is true of me, by the
 * same rules as anybody on the road. So there is nothing here about which lane
 * is good. That depends on who I have become.
 */

import { clause, empty, large, SCENERY } from "./clauses";
import { type PlaceId, type Say, WORD_LIST, WORDS, wordFor } from "./content";
import type { Game } from "./game";
import type { Goods } from "./layer";
import { giant, partOf, RHYTHM, whole } from "./pace";
import type { Cell, CellKind, Lane, Lanes } from "./paths";
import { mirrored, Q } from "./quirks";
import { int, next, pick, type Seed, shuffle } from "./rnd";
import { who } from "./roads";
import { adjective } from "./tell";
import { meet, obey, settle, type Thing, tell, thing } from "./world";

/** A cell, and the thing itself, which the pictures do not need. */
export interface CellX extends Cell {
	thing?: Thing;
	/** What brushing past was worth when it was laid. */
	was: number;
	/**
	 * I go by this part of it because the lane does, not because of who I am:
	 * `how` stays as it is.
	 */
	chosen?: true;
}
export interface LaneX extends Lane {
	cells: CellX[];
}
export interface LanesX extends Lanes {
	lanes: LaneX[];
	/** Columns behind me. */
	done: number;
}
/** Letters of lead. */
export const LANE = {
	/**
	 * Passing somebody on a lane is a brush, not a meeting. What it costs is less
	 * than what it would.
	 */
	brush: 0.42,
	hurts: 0.26,
	most: 3.2,
	least: -4,
	/** For each letter a clause is shorter than the others beside it. */
	short: 0.22,
	hop: -0.7,
	arm: -5,
	hole: -2.5,
	/** The end has to look for the door. */
	door: 4,
};

/**
 * What a part of a giant is worth, by the one word that is true of all of it.
 * Asleep, its jaw is a short cut; frozen, its back is a slide.
 */
export const WAYS = {
	asleep: 2,
	hungry: -2.8,
	jaw: -1.2,
	paper: 2.2,
	kind: 2,
	frozen: 2,
	burning: -2.4,
	high: -1.4,
	back: 0.8,
	loud: -1.4,
};

/** Before something to keep. */
const GIFTS = ["for", "with"];
/**
 * Another way of putting it begins with the same letter, so that which of these
 * can lie beside what does not change.
 */
const LIGHTS = [
	"after a small light",
	"beside a small light",
	"toward a small light",
];
const AGAIN: Record<string, string[]> = {
	"after a small light": [
		"after the only light here",
		"all the way to a light",
		"at the edge of a light",
	],
	"beside a small light": [
		"by a light somebody left",
		"by the only light here",
		"beside my own small light",
	],
	"toward a small light": [
		"to where the light is",
		"toward the last light",
		"to a light left on for me",
	],
	"down where the road was": [
		"down what is left of the road",
		"down a hole and up again",
	],
	"into a hole and out": ["into a gap in the road", "in where the road stops"],
	"through the floor and back": [
		"through the road and back",
		"through the paper and back",
	],
};
const DOORS: Record<PlaceId, string> = {
	field: "through a gap in the straw to the",
	library: "up the shelves to the",
	harbour: "under the keel to the",
	winter: "through the ice to the",
	nursery: "under the eyelid to the",
	circus: "down the throat to the",
	valley: "after the echo to the",
	mirror: "through the glass to the",
	last: "out to the",
};
const ARMS = [
	"under the arm of the end",
	"between two fingers of the end",
	"over the hand of the end",
];
const HOLES = [
	"down where the road was",
	"into a hole and out",
	"through the floor and back",
];

/** What it is to brush past somebody, being who I am. Changes nothing. */
export function brush(
	t: Thing,
	me: Thing,
	off: readonly string[],
): { how: string; gain: number } {
	const m = meet({ ...t }, { ...me }, off);
	return {
		how: m.how,
		gain: Math.max(
			LANE.least,
			Math.min(
				LANE.most,
				m.letters * (m.letters > 0 ? LANE.brush : LANE.hurts),
			),
		),
	};
}
export interface Ask {
	g: Game;
	place: PlaceId;
	cols: number;
	n: number;
	cast: string[];
	/**
	 * Who I last said a word to: it does to whoever is beside it what it would to
	 * any neighbour.
	 */
	said: Thing | null;
	gifts?: Goods[];
	/**
	 * What a hop costs, times this, and what brushing past somebody costs and
	 * brings.
	 */
	hurts?: number;
	helps?: number;
	door?: PlaceId;
	/** What going through it is worth. */
	doorway?: number;
	arm?: boolean;
	hole?: boolean;
	/** Somebody like this, please. */
	wants?: string[];
	/** Clauses that have been on the road in this run. */
	seen?: string[];
	/** The last lane is a reflection. */
	mirror?: boolean;
	/** A small light lies on the worst of them. */
	light?: boolean;
	/**
	 * The first of its kind: the arm or the hole is not on the lane I am in, so
	 * it is seen before it can hurt.
	 */
	shown?: boolean;
	/** The first lanes there are: the one beside me is better than mine. */
	first?: boolean;
}

export function makeLanes(a: Ask, r: Seed): LanesX {
	const { g } = a;
	const off = g.off;
	const nouns = shuffle(r, a.cast);
	/* whoever has not been about lately, first */
	const been = (n: string) =>
		(a.seen ?? []).reduce((k, x) => k + (x.split(" ").includes(n) ? 1 : 0), 0);
	const times = Object.fromEntries(nouns.map((n) => [n, been(n)]));
	nouns.sort((x, y) => times[x] - times[y]);
	let k = 0;
	/**
	 * Somebody of this size, with something true of them, who is still there when
	 * they get here.
	 */
	const law = g.spot.law
		? wordFor([g.spot.law, (g.spot[g.spot.law] as number) > 0 ? 1 : -1])
		: "";
	const lawful = !!g.spot.law && !!g.spot[g.spot.law];
	const somebody = (col: number, big: boolean, like?: string): Thing | null => {
		const all = nouns.filter((n) => giant(thing(n)) === big);
		if (!all.length) {
			return null;
		}
		const v = thing(all[k++ % all.length]);
		if (like) {
			tell(v, WORDS[like] as Say);
		} else if (next(r) < 0.6) {
			const w = pick(
				r,
				WORD_LIST.filter(
					(x) => x !== "dry" && x !== "enormous" && !(big && x === "tiny"),
				),
			);
			tell(v, WORDS[w] as Say);
		} else {
			obey(g.spot, v, off);
		}
		if (settle([v], off).length && v.gone) {
			return null;
		}
		if (col === 0 && a.said) {
			settle([{ ...a.said, apart: undefined }, v], off);
			if (v.gone) {
				return null;
			}
		}
		return giant(v) === big ? v : null;
	};
	const cell = (
		v: Thing,
		how: string,
		gain: number,
		was: number,
		own: boolean,
	): CellX => {
		const w = adjective(v);
		/* what everybody here is needs no saying twice */
		return {
			text: w && !(w === law && lawful) ? w : "",
			kind: "thing",
			who: who(v, w),
			...(whole(v)
				? { stands: "whole" as const }
				: { stands: "part" as const, part: partOf(how) }),
			how,
			gain,
			was,
			thing: v,
			...(own ? {} : { chosen: true as const }),
		};
	};
	/**
	 * The ways past one giant, each by another part of it: what the rules say,
	 * and what anybody could work out from the word that is true of it.
	 */
	const past = (v: Thing): CellX[] => {
		const b = brush(v, g.me, off);
		const awake = v.noise >= 0;
		const out = [cell(v, b.how, b.gain, b.gain, true)];
		const add = (how: string, gain: number) => {
			if (!out.some((x) => x.how === how || x.part === partOf(how))) {
				out.push(cell(v, how, gain * RHYTHM.worth, b.gain, false));
			}
		};
		add(
			"bite",
			!awake
				? WAYS.asleep
				: v.heart < 0
					? WAYS.hungry
					: v.heart > 0
						? 0.4
						: WAYS.jaw,
		);
		add(
			v.body < 0 ? "through" : v.heat < 0 ? "slide" : "climb",
			v.body < 0
				? WAYS.paper
				: v.heart > 0
					? WAYS.kind
					: v.heat < 0
						? WAYS.frozen
						: v.heat > 0
							? WAYS.burning
							: v.size > 1
								? WAYS.high
								: WAYS.back,
		);
		add("pass", v.noise > 0 ? WAYS.loud : 0.2);
		return out;
	};
	const scenery = (): CellX => ({
		text: pick(r, SCENERY[a.place]),
		kind: "plain",
		who: null,
		how: "plain",
		gain: 0,
		was: 0,
	});
	const special = (
		kind: CellKind,
		text: string,
		gain: number,
		more: Partial<CellX> = {},
	): CellX => ({ text, kind, who: null, how: kind, gain, was: 0, ...more });
	const sides = pick(
		r,
		a.n > 2
			? ([
					["left", "mid", "right"],
					["above", "mid", "below"],
					["left", "mid", "below"],
					["above", "mid", "right"],
				] as Lane["side"][][])
			: a.mirror
				? /* the last one is the reflection, and it is never mine */ ([
						["mid", "right"],
						["mid", "below"],
					] as Lane["side"][][])
				: ([
						["mid", "right"],
						["left", "mid"],
						["above", "mid"],
						["mid", "below"],
					] as Lane["side"][][]),
	);
	const mine = sides.indexOf("mid");
	const lanes: LaneX[] = sides.map((side) => ({ side, cells: [] }));
	const others = shuffle(
		r,
		lanes.map((_, i) => i).filter((i) => i !== mine),
	);
	const gifts = (a.gifts ?? []).slice(0, others.length);
	const kept = gifts.map((_, i) => others[i]);
	const out = a.door ? (others[kept.length] ?? -1) : -1;
	const free = () =>
		lanes.map((_, i) => i).filter((i) => !kept.includes(i) && i !== out);
	const not = (i: number) => !(a.shown && i === mine);
	const gone = a.hole && free().some(not) ? pick(r, free().filter(not)) : -1;
	const arm =
		a.arm && free().some((i) => i !== gone && not(i))
			? pick(
					r,
					free().filter((i) => i !== gone && not(i)),
				)
			: -1;
	const armAt = a.arm ? 1 + int(r, a.cols - 1) : 99;
	/*
	 * one giant for the whole line, and a clause or two of it: between them the
	 * place itself, or one small one in reach. Never two small ones in a row
	 */
	let it: Thing | null = null;
	const big_ = Array.from({ length: a.cols }, () => true);
	if (!a.wants?.length || a.cols > 1) {
		const small = a.wants?.length ? 1 + int(r, a.cols - 1) : int(r, a.cols + 1);
		if (small < a.cols && !a.first) {
			big_[small] = false;
		}
	}
	for (let c = 0; c < a.cols; c++) {
		// one that is good for me as I am, one that is fair and one that is not,
		// and never in the same order
		const pool: CellX[] = [];
		const like = c === 0 ? a.wants?.[0] : undefined;
		if (big_[c]) {
			for (let i = 0; i < 8 && !it; i++) {
				it = somebody(c, true, like);
			}
			if (it) {
				pool.push(...past(it));
			}
		} else {
			for (let i = 0; i < 8 && !pool.length; i++) {
				const v = somebody(c, false, like);
				if (v) {
					const b = brush(v, g.me, off);
					pool.push(cell(v, b.how, b.gain, b.gain, true));
				}
			}
		}
		while (pool.length < a.n + 1) {
			pool.push(scenery());
		}
		pool.sort((x, y) => y.gain - x.gain);
		const at = (f: number) =>
			pool.splice(
				Math.min(pool.length - 1, Math.floor(f * pool.length)),
				1,
			)[0] ?? scenery();
		const three = a.first
			? [at(0), scenery()]
			: a.n > 2
				? [
						at(0.12 * next(r) * 2),
						at(0.4 + 0.2 * next(r)),
						at(0.75 + 0.24 * next(r)),
					]
				: [at(0.4 * next(r)), at(0.55 + 0.44 * next(r))];
		if (
			c === 0 &&
			a.wants?.length &&
			!three.some((x) => x.who?.word === a.wants?.[0])
		) {
			const k = pool.findIndex((x) => x.who?.word === a.wants?.[0]);
			if (k >= 0) {
				three[0] = pool[k];
			}
		}
		const row = shuffle(r, three);
		if (a.first && row[mine] === three[0]) {
			const i = row.indexOf(three[1]);
			[row[i], row[mine]] = [row[mine], row[i]];
		}
		// what is worth having lies behind something that is not; what gives way
		// was the easy way until then
		if (kept.length && c === a.cols - 2) {
			const i = row.indexOf(three[three.length - 1]);
			[row[i], row[kept[0]]] = [row[kept[0]], row[i]];
		}
		if (gone >= 0 && c < a.cols - 1) {
			const i = row.indexOf(three[0]);
			[row[i], row[gone]] = [row[gone], row[i]];
		}
		if (c === a.cols - 1) {
			gifts.forEach((x, i) => {
				row[kept[i]] = special(
					"gift",
					x.whole
						? x.text
						: `${GIFTS.find((p) => !gifts.some((y, k) => k !== i && (y.whole ? y.text[0] === p[0] : k < i && GIFTS[k][0] === p[0]))) ?? "for"} ${x.text}`,
					0,
					{ gift: x.id, ...(x.price ? { price: x.price } : {}) },
				);
			});
			if (out >= 0 && a.door) {
				row[out] = special(
					"door",
					`${DOORS[a.place]} ${a.door}`,
					a.doorway ?? 0,
					{ place: a.door },
				);
			}
			if (gone >= 0) {
				row[gone] = special("hole", pick(r, HOLES), LANE.hole);
			}
		}
		if (a.light && c === 0) {
			const i = row.indexOf(three[three.length - 1]);
			if (kept[0] !== i) {
				row[i] = special("light", pick(r, LIGHTS), -1);
			}
		}
		if (arm >= 0 && c === armAt) {
			row[arm] = special("arm", pick(r, ARMS), LANE.arm);
		}
		// a preposition each, and no two with one letter
		const used = new Set<string>(a.mirror ? ["n"] : []);
		const seen = new Set(
			[
				...(a.seen ?? []),
				...lanes.flatMap((l) =>
					l.cells.map((y) => y.text.replace(/^not /, "")),
				),
			].reverse(),
		);
		const rank = (x: CellX) =>
			["gift", "door", "arm", "hole", "light"].indexOf(x.kind);
		for (const x of row
			.filter((y) => rank(y) >= 0)
			.sort((p, q) => rank(p) - rank(q))) {
			if (seen.has(x.text)) {
				x.text = AGAIN[x.text]?.find((y) => !seen.has(y)) ?? x.text;
			}
			if (used.has(x.text[0])) {
				row[row.indexOf(x)] = scenery();
			} else {
				used.add(x.text[0]);
			}
		}
		// whoever stands there first, so that an empty lane beside somebody big can
		// be the other way past them
		const most = a.cols > 2 ? 17 : 21;
		for (const [i, x] of row.entries()) {
			if (x.kind === "thing" && x.who) {
				x.text = clause(
					{
						noun: x.who.noun,
						word: x.text,
						big: large(x.who.noun, x.who.state.size),
						how: x.how,
					},
					used,
					seen,
					most,
					c ? lanes[i].cells[c - 1].text.split(" ")[0] : "",
				);
				used.add(x.text[0]);
			}
		}
		const big =
			row.find(
				(x) =>
					x.kind === "thing" && x.who && large(x.who.noun, x.who.state.size),
			)?.who?.noun ?? null;
		for (const x of row) {
			if (x.kind === "plain") {
				x.text = empty(a.place, big, x.text, used, seen, most);
				used.add(x.text[0]);
			}
		}
		const mean = row.reduce((n, x) => n + x.text.length, 0) / row.length;
		if (!a.first) {
			for (const x of row) {
				x.gain += (mean - x.text.length) * LANE.short;
			}
		}
		if (a.mirror) {
			const x = row[row.length - 1];
			x.text = mirrored(x.text);
			x.gain += Q.cross;
		}
		row.forEach((x, i) => lanes[i].cells.push(x));
	}
	if (a.mirror) {
		lanes[lanes.length - 1].mirror = true;
	}
	return { at: 0, cols: a.cols, lanes, mine, went: [], done: 0 };
}
/** What I will have ridden, if I stay where I am from here. */
export const riding = (l: LanesX): string =>
	Array.from(
		{ length: l.cols },
		(_, c) => l.lanes[l.went[c] ?? l.mine].cells[c].text,
	).join(" ");
/** Where a column begins, in letters into the line. */
export const colAt = (l: LanesX, c: number): number => {
	let at = l.at;
	for (let k = 0; k < c; k++) {
		at += l.lanes[l.went[k] ?? l.mine].cells[k].text.length + 1;
	}
	return at;
};
export const plainCell = ({
	thing: _,
	was: __,
	chosen: ___,
	...c
}: CellX): Cell => c;
export const plainLanes = (l: LanesX): Lanes => ({
	at: l.at,
	cols: l.cols,
	mine: l.mine,
	went: [...l.went],
	lanes: l.lanes.map((x) => ({
		side: x.side,
		...(x.mirror ? { mirror: true as const } : {}),
		cells: x.cells.map(plainCell),
	})),
});
