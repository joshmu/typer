// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The map of a run: three acts, each with a shape of its own, closed by a boss.
 * Columns, levels and ids are the core's (`col:level:lane`), so it can be laid
 * over roads.ts. Up, down, on and to the side lead from stop to stop. A shape
 * is a set of stops that are not there, and roads that do not exist: that is
 * what makes two acts different to plan.
 */

import {
	hash,
	next,
	pick,
	type Seed,
	shuffle,
	seed as sow,
} from "../rules/rnd";
import {
	FAMILY_LIST,
	type Family,
	type Node,
	type RogueMap,
	type StopKind,
} from "./types";

export const id = (col: number, level: number, lane: number) =>
	`${col}:${level}:${lane}`;
/**
 * Columns of stops in each act, before its boss, once everything is known.
 * Early runs and slow hands have fewer: `shapeOf` in core/teach.ts.
 */
export const ACTS = [3, 3, 3];
export const BOSSES = ["hill", "editor", "end"] as const;
type Spot = [level: -1 | 0 | 1, lane: 0 | 1];
const UP: Spot = [1, 0];
const MID: Spot = [0, 0];
const LOW: Spot = [-1, 0];
const OFF: Spot = [0, 1];
/** Which spots a column has, by how far through the act it is. */
const SHAPES: Record<
	string,
	{
		says: string;
		at(k: number, n: number): Spot[];
		/** Roads that are not there. */
		no?(a: Spot, b: Spot): boolean;
	}
> = {
	braid: {
		says: "roads that cross all the way",
		at: () => [UP, MID, LOW, OFF],
	},
	two: {
		says: "a high road and a low road, and no way over",
		at: (k) => (k === 0 ? [UP, LOW, OFF] : [UP, LOW]),
		no: (a, b) => a[0] * b[0] < 0,
	},
	waist: {
		says: "everybody goes through one gate",
		at: (k, n) =>
			k === Math.floor(n / 2)
				? [MID]
				: k === 0
					? [UP, MID, LOW]
					: [UP, LOW, OFF],
	},
	hills: {
		says: "a climb, with something at the top",
		at: (k) => (k === 0 ? [MID, OFF, LOW] : [UP, MID, OFF]),
	},
	cellar: {
		says: "a way down, and a long way back up",
		at: (k) => (k === 0 ? [MID, UP, OFF] : [LOW, MID, OFF]),
	},
};
const same = (a: Spot, b: Spot) => a[0] === b[0] && a[1] === b[1];
/** The core's directions: one level at a time, or off to the side and back. */
const leads = (a: Spot, b: Spot): boolean =>
	a[1] === 1 || b[1] === 1 || Math.abs(a[0] - b[0]) <= 1;

export interface Where {
	/** The core says which place a spot is. */
	place(act: number, col: number, level: -1 | 0 | 1, lane: 0 | 1): string;
	/** Opened doors and stops. */
	kinds: StopKind[];
	acts?: number[];
	/** What the rider leans towards. */
	leans?: Family;
}
/** How often each kind comes, before the rules below. */
const OFTEN: [StopKind, number][] = [
	["road", 0.24],
	["hunt", 0.17],
	["gift", 0.14],
	["trade", 0.12],
	["unknown", 0.14],
	["rest", 0.1],
];
function roll(r: Seed, kinds: StopKind[], not: StopKind[]): StopKind {
	const xs = OFTEN.filter(([k]) => kinds.includes(k) && !not.includes(k));
	let t = next(r) * xs.reduce((s, x) => s + x[1], 0);
	for (const [k, p] of xs) {
		t -= p;
		if (t < 0) {
			return k;
		}
	}
	return "road";
}

export function mapFrom(seed: number, w: Where): RogueMap {
	const r = sow(hash(`${seed} map`));
	const nodes: Record<string, Node> = {};
	const off: Record<string, StopKind> = {};
	const shapes: string[] = [];
	const names = shuffle(r, Object.keys(SHAPES));
	const add = (
		name: string,
		col: number,
		[level, lane]: Spot,
		act: number,
		kind: StopKind,
		boss?: Node["boss"],
	) => {
		const n: Node = {
			id: name,
			col,
			level,
			lane,
			act,
			kind,
			place: w.place(act, col, level, lane),
			...(boss ? { boss } : {}),
			to: [],
			smells: pick(r, FAMILY_LIST),
		};
		nodes[n.id] = n;
		return n;
	};
	let col = 0;
	let gate: Node[] = [add(id(0, 0, 0), 0, MID, 0, "road")];
	const spot = (n: Node): Spot => [n.level, n.lane];
	(w.acts ?? ACTS).forEach((n, act) => {
		const shape = n < 3 ? "braid" : names[act];
		shapes.push(shape);
		const S = SHAPES[shape];
		let last = gate;
		// one elder in each act, never where every road goes, and one rest before
		// the boss
		const spots = Array.from({ length: n }, (_, k) => S.at(k, n));
		const wide = spots
			.map((s, k) => ({ s, k }))
			.filter((x) => x.s.length > 1 && (x.k > 0 || n < 2));
		const old = pick(r, wide);
		const elder =
			old.s.find((s) => s[1] === 1) ??
			pick(
				r,
				old.s
					.filter((s) => s[0] !== 0)
					.concat(old.s)
					.slice(0, 2),
			);
		const bench = pick(
			r,
			spots[n - 1].filter((s) => !(old.k === n - 1 && same(s, elder))),
		);
		spots.forEach((s, k) => {
			col++;
			const here: Node[] = [];
			const row: StopKind[] = [];
			for (const p of s) {
				const before = last.filter((q) => leads(spot(q), p)).map((q) => q.kind);
				const kind =
					k === old.k && same(p, elder) && w.kinds.includes("elder")
						? "elder"
						: k === n - 1 && same(p, bench) && w.kinds.includes("rest")
							? "rest"
							: act === 0 && k === 0 && n > 1
								? row.includes("road")
									? roll(r, w.kinds, ["hunt", "rest", "trade"])
									: "road"
								: roll(r, w.kinds, [
										...row.filter((x) => x !== "road"),
										"rest",
										...(before.length &&
										before.every((x) => x === before[0]) &&
										before[0] !== "road"
											? [before[0]]
											: []),
									]);
				row.push(kind);
				here.push(add(id(col, ...p), col, p, act, kind));
			}
			for (const p of [UP, MID, LOW, OFF]) {
				if (!s.some((q) => same(p, q))) {
					off[id(col, ...p)] = roll(r, w.kinds, ["rest"]);
				}
			}
			for (const a of last) {
				const to = here.filter(
					(b) =>
						(a.kind === "boss" || a.col === 0 || leads(spot(a), spot(b))) &&
						!S.no?.(spot(a), spot(b)),
				);
				a.to = (to.length ? to : here).map((b) => b.id);
				if (a.to.length > 3) {
					a.to = shuffle(r, a.to).slice(0, 3);
				}
			}
			// nobody is left without a way in
			for (const b of here) {
				if (!last.some((a) => a.to.includes(b.id))) {
					[...last]
						.sort(
							(a, c) =>
								Math.abs(a.level - b.level) - Math.abs(c.level - b.level) ||
								a.to.length - c.to.length,
						)[0]
						.to.push(b.id);
				}
			}
			last = here;
		});
		const boss = add(
			`boss:${BOSSES[act]}`,
			col + 0.5,
			MID,
			act,
			"boss",
			BOSSES[act],
		);
		for (const a of last) {
			a.to = [boss.id];
		}
		gate = [boss];
	});
	return { nodes, off, cols: col + 1, shapes, start: id(0, 0, 0) };
}
export const shapeSays = (s: string) => SHAPES[s].says;
/**
 * What can be seen from here: the next stops, and those after them. A few
 * steps, never the whole.
 */
export function ahead(m: RogueMap, at: string, steps = 2): Node[][] {
	const out: Node[][] = [];
	let row = [at];
	for (let k = 0; k < steps; k++) {
		row = [...new Set(row.flatMap((x) => m.nodes[x].to))];
		if (!row.length) {
			break;
		}
		out.push(row.map((x) => m.nodes[x]));
	}
	return out;
}
/** What a road sign says of a stop, run past and never stopped for. */
export const SIGNS: Record<StopKind, string> = {
	road: "open road",
	hunt: "teeth",
	gift: "a gift, and a catch",
	trade: "a masked trader",
	rest: "a small fire",
	elder: "somebody very old",
	unknown: "nobody knows",
	boss: "the end of the chapter",
};
/** How many roads lead through a map from start to end. */
export function ways(m: RogueMap): number {
	const memo: Record<string, number> = {};
	const go = (x: string): number =>
		(memo[x] ??= m.nodes[x].to.length
			? m.nodes[x].to.reduce((s, y) => s + go(y), 0)
			: 1);
	return go(m.start);
}
