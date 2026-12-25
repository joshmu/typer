// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Lanes: two or three sentences side by side, cut into short clauses. What a
 * clause is worth is read off who stands on it and what is true of me, by the
 * same rules as anybody on the road. So there is nothing here about which lane
 * is good. That depends on who I have become.
 */

import { type PlaceId, type Say, WORD_LIST, WORDS } from "./content";
import type { Game } from "./game";
import type { Goods } from "./layer";
import { partOf, RHYTHM, whole } from "./pace";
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
};

const PREPS: Record<string, string[]> = {
	step: ["over", "across"],
	climb: ["up", "over"],
	ladder: ["up", "over"],
	slide: ["down", "across", "along"],
	swim: ["through", "in", "across"],
	through: ["through", "into"],
	carry: ["on", "with"],
	tiptoe: ["past", "round", "behind"],
	pass: ["past", "by", "round", "beside"],
	bite: ["past", "near", "beside"],
	nip: ["over", "near"],
	singe: ["round", "by", "near"],
	ring: ["past", "under", "beside"],
	warm: ["by", "near", "round"],
	tooth: ["past", "by"],
	share: ["with", "beside"],
	plain: ["past", "under", "round", "by", "along", "over"],
	any: [
		"past",
		"near",
		"under",
		"round",
		"behind",
		"with",
		"along",
		"over",
		"down",
		"through",
		"in",
	],
};
/** Before something to keep. */
const GIFTS = ["for", "with"];
const SCENERY: Record<PlaceId, string[]> = {
	field: ["a gate", "a pond", "a hedge", "a lamp", "my aunt"],
	library: ["a desk", "a ladder", "a lamp", "a poem", "a cough"],
	harbour: ["a rope", "a net", "an anchor", "a pier", "some fog"],
	winter: ["a drift", "a fence", "a sledge", "a chimney", "my own nose"],
	nursery: ["a cot", "a drum", "a pillow", "a curtain", "a yawn"],
	circus: ["a tent", "a hoop", "a drum", "a clown", "a queue"],
	valley: ["a wall", "a bell", "a goat", "a stream", "an echo"],
	mirror: ["a frame", "a crack", "my twin", "a smile", "the back"],
	last: ["a comma", "a blot", "the margin", "a full stop", "a thumb"],
};
const LIGHTS = [
	"after a small light",
	"beside a small light",
	"near a small light",
];
const DOORS: Record<PlaceId, string> = {
	field: "over a stile to the",
	library: "up a shelf to the",
	harbour: "under the pier to the",
	winter: "through the ice to the",
	nursery: "under the bed to the",
	circus: "through the tent to the",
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
	"down a hole and out",
	"in a ditch and out",
	"through the floor and back",
];
const an = (s: string) => s.replace(/\ba (?=[aeiou])/g, "an ");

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
	arm?: boolean;
	hole?: boolean;
	/** Somebody like this, please. */
	wants?: string[];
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
	let k = 0;
	const somebody = (col: number, like?: string): CellX | null => {
		if (!nouns.length) {
			return null;
		}
		const v = thing(nouns[k++ % nouns.length]);
		if (like) {
			tell(v, WORDS[like] as Say);
		} else if (next(r) < 0.6) {
			const w = pick(
				r,
				WORD_LIST.filter((x) => x !== "dry" && x !== "enormous"),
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
		const w = adjective(v);
		const b = brush(v, g.me, off);
		return {
			text: an(`a ${w ? `${w === "asleep" ? "sleeping" : w} ` : ""}${v.noun}`),
			kind: "thing",
			who: who(v, w),
			...(whole(v)
				? { stands: "whole" as const }
				: { stands: "part" as const, part: partOf(b.how) }),
			how: b.how,
			gain: b.gain,
			was: b.gain,
			thing: v,
		};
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
	for (let c = 0; c < a.cols; c++) {
		// one that is good for me as I am, one that is fair and one that is not,
		// and never in the same order
		const pool: CellX[] = [];
		let parts = 0;
		for (let i = 0; i < 12 && pool.length < 7; i++) {
			const x = somebody(c, i === 0 && c === 0 ? a.wants?.[0] : undefined);
			if (
				!x ||
				pool.some((y) => y.who?.noun === x.who?.noun) ||
				(x.stands === "part" &&
					!(a.wants?.length && !c && !i) &&
					++parts > RHYTHM.parts)
			) {
				continue;
			}
			pool.push(x);
		}
		if (pool.length < 2) {
			pool.push(scenery());
		}
		pool.push(scenery());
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
				row[out] = special("door", `${DOORS[a.place]} ${a.door}`, 0, {
					place: a.door,
				});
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
		const used = new Set<string>();
		const rank = (x: CellX) =>
			["gift", "door", "arm", "hole", "light"].indexOf(x.kind);
		for (const x of row
			.filter((y) => rank(y) >= 0)
			.sort((p, q) => rank(p) - rank(q))) {
			if (used.has(x.text[0])) {
				row[row.indexOf(x)] = scenery();
			} else {
				used.add(x.text[0]);
			}
		}
		for (const x of row) {
			if (x.kind === "thing" || x.kind === "plain") {
				const p = [...(PREPS[x.how] ?? []), ...PREPS.any].find(
					(y) => !used.has(y[0]),
				) as string;
				used.add(p[0]);
				x.text = `${p} ${x.text}`;
			}
		}
		const mean = row.reduce((n, x) => n + x.text.length, 0) / row.length;
		for (const x of row) {
			x.gain += (mean - x.text.length) * LANE.short;
		}
		if (a.mirror) {
			const x = row[row.length - 1];
			const rest = x.text.slice(x.text.indexOf(" "));
			const free = (t: string) =>
				!row.some((y) => y !== x && y.text[0] === t[0]);
			const p = [
				x.text.split(" ")[0],
				"past",
				"over",
				"by",
				"down",
				"with",
				"through",
				"in",
			].find((y) => free(mirrored(y))) as string;
			x.text = mirrored(
				["thing", "plain"].includes(x.kind) ? p + rest : x.text,
			);
			if (!free(x.text)) {
				x.text = mirrored(`${p}${rest}`);
			}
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
export const plainCell = ({ thing: _, was: __, ...c }: CellX): Cell => c;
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
