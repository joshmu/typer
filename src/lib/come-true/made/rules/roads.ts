// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Where you can go. A run is a map of columns; each has a place up in the
 * hills, one on the plain, one down by the water and one off to the side. Up,
 * down, on and side lead between them, so roads part and meet again by
 * themselves. What the roads are made of is read off whatever is standing
 * around.
 */

import {
	CASTS,
	cast,
	NOUNS,
	PLACE_LIST,
	PLACES,
	type PlaceId,
	type Say,
	WORDS,
} from "./content";
import type { Game } from "./game";
import { GO, gaitOf, paceOn } from "./going";
import { giant, goBy } from "./pace";
import {
	type Dir,
	type Level,
	MOVE_LIST,
	MOVES,
	type MoveId,
	type Path,
	type RunMap,
	type Stop,
	WAY,
	type Who,
} from "./paths";
import { hash, next, type Seed, shuffle, seed as sow } from "./rnd";
import { IDEAS } from "./teach";
import { adjective } from "./tell";
import { settle, type Thing, tell, thing } from "./world";

export interface Node {
	col: number;
	level: Level;
	lane: 0 | 1;
}
export const nodeId = (n: Node) => `${n.col}:${n.level}:${n.lane}`;
/** What the map of this run needs to know. */
export interface Lay {
	seed: number;
	run: number;
	/** From the last gap of the run before. */
	first?: PlaceId;
}
/**
 * The same corner of the same chapter is always the same place, whichever way
 * you come to it.
 */
export function placeAt(m: Lay, chapter: number, n: Node): PlaceId {
	/*
	 * one place an act while there is so much else to learn, and the first is the
	 * field
	 */
	if (chapter === 0 || (m.run === 1 && chapter === 1)) {
		return "field";
	}
	if (m.run < 3) {
		const xs = shuffle(
			sow(hash(`${m.seed} places`)),
			PLACE_LIST.filter(
				(p) => p !== "last" && p !== "field" && IDEAS[`place:${p}`].run < 2,
			),
		);
		return chapter === 1 && m.first && xs.includes(m.first)
			? m.first
			: xs[chapter % xs.length];
	}
	const r = sow(hash(`${m.seed} places`));
	const of = (l: Level) =>
		shuffle(
			r,
			PLACE_LIST.filter(
				(p) =>
					p !== "last" &&
					PLACES[p].level === l &&
					IDEAS[`place:${p}`].run <= m.run,
			),
		);
	const high = of(1);
	const low = of(-1);
	const mid = of(0);
	/* the run starts in the field, so that is not where it goes next */
	if (mid[0] === "field") {
		mid.reverse();
	}
	if (mid[2] === "field") {
		[mid[2], mid[3]] = [mid[3], mid[2]];
	}
	if (
		m.first &&
		chapter === 1 &&
		PLACES[m.first].level === n.level &&
		!n.lane
	) {
		return m.first;
	}
	const at = (xs: PlaceId[], k: number) => xs[(chapter - 1 + k) % xs.length];
	return n.lane
		? at(mid, 2)
		: n.level > 0
			? at(high, 0)
			: n.level < 0
				? at(low, 0)
				: at(mid, 0);
}
/** Who lives at a stop, likeliest first. */
export const locals = (m: Lay, place: PlaceId, n: Node): string[] => {
	const r = sow(hash(`${m.seed} ${nodeId(n)}`));
	const all = cast(m.run);
	const near = shuffle(
		r,
		CASTS[place].filter((k) => all.includes(k)),
	);
	return [
		...near,
		...shuffle(
			r,
			all.filter((k) => !near.includes(k)),
		),
	];
};
export const towards = (n: Node, d: Dir): Node => ({
	col: n.col + (d === "back" ? 0 : 1),
	level:
		d === "up"
			? (Math.min(1, n.level + 1) as Level)
			: d === "down"
				? (Math.max(-1, n.level - 1) as Level)
				: d === "side"
					? 0
					: n.level,
	lane: d === "side" ? (n.lane ? 0 : 1) : d === "on" ? n.lane : 0,
});

export const who = (v: Thing, word = adjective(v)): Who => {
	const { size, heat, noise, heart, body, water } = v;
	return {
		noun: v.noun,
		word,
		state: { size, heat, noise, heart, body, water },
	};
};
export interface Ask {
	lay: Lay;
	node: Node;
	chapter: number;
	/** The chapter the road leads into. */
	to: number;
	g: Game;
	/** Moves gone lately, oldest first. */
	lately: MoveId[];
	/** Nobody who is around already, or is promised to a lesson. */
	taken: string[];
	/** How many ways. */
	n: number;
	/** May I turn back here? */
	back: Node | null;
	/** The ways of going I have met. */
	can: MoveId[];
	/** The one I have not, if there is time for it now: it is always there. */
	teach?: MoveId;
	/** How near the end is, and how many small lights I have. */
	lead: number;
	lights: number;
	/** Whether this way off the road may be there. */
	hidden(off: NonNullable<Path["off"]>): boolean;
	/** Whether there is a road between two stops at all. */
	may?: (from: string, to: string) => boolean;
}
export interface Way extends Path {
	node: Node;
	under: Thing | null;
}

const poles = (move: MoveId): string[] =>
	Object.keys(WORDS).filter(
		(w) => WAY[`${WORDS[w][0]}${WORDS[w][1] > 0 ? "+" : "-"}`] === move,
	);
/**
 * The ways on from here: never two in one direction. What I said to somebody
 * comes first, then whatever stands at the far end.
 */
export function ways(a: Ask, r: Seed): Way[] {
	const { g, node, lay } = a;
	const can = MOVE_LIST.filter(
		(m) => (a.can.includes(m) || m === a.teach || m === "run") && m !== "turn",
	);
	const out: Way[] = [];
	const used = new Set<string>(a.taken);
	const mine = g.row
		.slice(0, g.met)
		.filter(
			(v) =>
				v.told &&
				v[v.told] &&
				!NOUNS[v.noun].fixed &&
				can.includes(goBy(v)) &&
				goBy(v) !== "run",
		)
		.reverse();
	let dirs = (["up", "down", "side", "on"] as Dir[]).filter(
		(d) =>
			can.some((m) => MOVES[m].dir === d) &&
			!(d === "up" && node.level > 0) &&
			!(d === "down" && node.level < 0),
	);
	if (a.may) {
		const open = dirs.filter((d) =>
			a.may?.(nodeId(node), nodeId(towards(node, d))),
		);
		if (open.length) {
			dirs = open;
		}
	}
	const first = [
		a.teach && MOVES[a.teach].dir,
		...mine.map((v) => MOVES[goBy(v)].dir),
	].filter((d): d is Dir => !!d && dirs.includes(d));
	dirs = [...new Set([...first.slice(0, 2), ...shuffle(r, dirs)])];
	if (
		a.back &&
		(a.teach === "turn" || (a.can.includes("turn") && next(r) < 0.45))
	) {
		dirs = ["back", ...dirs];
	}
	for (const dir of dirs) {
		if (out.length >= a.n) {
			break;
		}
		if (dir === "back" && a.back) {
			const place = placeAt(lay, a.chapter, a.back);
			out.push({
				id: "",
				move: "turn",
				dir,
				hand: 1,
				text: MOVES.turn.says,
				by: null,
				mine: false,
				to: nodeId(a.back),
				place,
				level: a.back.level,
				waits: "end",
				end: paceOn("turn", g.me, g.end),
				node: a.back,
				under: null,
			});
			continue;
		}
		const to = towards(node, dir);
		const place = placeAt(lay, a.to, to);
		const near_ = locals(lay, place, to);
		const home =
			near_.filter((k) => !used.has(k)).length > 1
				? near_
				: [...near_, ...cast(lay.run + 2).filter((k) => !near_.includes(k))];
		const hand = hash(`${lay.seed}${nodeId(to)}`) % 2 ? 1 : -1;
		let under: Thing | null = null;
		let own = false;
		let word = "";
		const v =
			a.teach && MOVES[a.teach].dir === dir
				? undefined
				: mine.find(
						(x) =>
							MOVES[goBy(x)].dir === dir &&
							!out.some((p) => p.by?.noun === x.noun),
					);
		if (v) {
			under = { ...v };
			own = true;
			word = adjective(v);
		} else {
			const age = (m: MoveId) => a.lately.lastIndexOf(m);
			const all = shuffle(
				r,
				can.filter((m) => MOVES[m].dir === dir && (m !== "run" || lay.run < 5)),
			).sort((x, y) => age(x) - age(y));
			const move = a.teach && all.includes(a.teach) ? a.teach : all[0];
			const near = home.filter((k) => !used.has(k));
			const free = [
				...near,
				...home.filter(
					(k) =>
						used.has(k) &&
						!out.some((p) => p.by?.noun === k) &&
						!g.row.some((v) => v.noun === k),
				),
			];
			const itself = free.find((k) => {
				const x = thing(k);
				return goBy(x) === move;
			});
			// somebody who is like that already, two times in three; otherwise
			// somebody who has had a word said about it
			if (itself && (free.indexOf(itself) < 4 || next(r) < 0.66)) {
				under = thing(itself);
			} else {
				for (const k of free) {
					const w = shuffle(r, poles(move))[0];
					const x = thing(k);
					if (!w) {
						break;
					}
					tell(x, WORDS[w] as Say);
					if (goBy(x) !== move || settle([{ ...x }]).length) {
						continue;
					}
					under = x;
					word = w;
					break;
				}
			}
		}
		if (!under) {
			continue;
		}
		used.add(under.noun);
		const move = goBy(under);
		if (!can.includes(move)) {
			continue;
		}
		/* something huge, seen from far off */
		const waits =
			home.slice(0, 9).find((k) => !used.has(k) && giant(thing(k))) ??
			home.find((k) => !used.has(k)) ??
			"";
		out.push({
			id: "",
			move,
			dir: MOVES[move].dir,
			hand,
			text: `${MOVES[move].says} ${[word === "asleep" ? "sleeping" : word, under.noun].filter(Boolean).join(" ")}`,
			by: who(under, word),
			mine: own,
			to: nodeId(to),
			place,
			level: to.level,
			waits,
			end:
				paceOn(move, g.me, g.end) *
				(move === "ride" ? 1 - GO.gait * gaitOf(under) : 1),
			node: to,
			under,
		});
	}
	// there is always more road
	if (
		out.length < 2 &&
		!out.some((p) => p.dir === "on") &&
		(!out.length || !a.may || a.may(nodeId(node), nodeId(towards(node, "on"))))
	) {
		const to = towards(node, "on");
		const place = placeAt(lay, a.to, to);
		out.push({
			id: "",
			move: "run",
			dir: "on",
			hand: 1,
			text: "press on",
			by: null,
			mine: false,
			to: nodeId(to),
			place,
			level: to.level,
			waits: locals(lay, place, to).find((k) => !used.has(k)) ?? "",
			end: paceOn("run", g.me, g.end),
			node: to,
			under: null,
		});
	}
	if (out.length < 2 && a.may) {
		return ways({ ...a, may: undefined }, r);
	}
	const off = hidden(a, out);
	if (off) {
		out.push(off);
	}
	return shuffle(r, out);
}
/**
 * One way off the road, if something true right now opens it. The rarest first.
 */
function hidden(a: Ask, out: Way[]): Way | null {
	const { g, lay, node } = a;
	const ahead = towards(node, "on");
	/* a way off the road comes out where a road does */
	const on =
		a.may && !a.may(nodeId(node), nodeId(ahead))
			? (out.find((p) => p.dir !== "back")?.node ?? ahead)
			: ahead;
	const free = (t: string) => !out.some((p) => p.text[0] === t[0]);
	const place = placeAt(lay, a.to, on);
	const way = (
		off: Way["off"],
		move: MoveId,
		text: string,
		under: Thing | null = null,
	): Way | null =>
		free(text)
			? {
					id: "",
					move,
					dir: MOVES[move].dir,
					hand: 1,
					text,
					by: under && who(under),
					mine: false,
					off,
					to: nodeId(on),
					place,
					level: on.level,
					waits: "",
					end: paceOn(move, g.me, g.end),
					node: on,
					under,
				}
			: null;
	const mouth = g.row
		.slice(0, g.met)
		.find(
			(v) =>
				v.heart < 0 &&
				v.size >= 1 &&
				!NOUNS[v.noun].fixed &&
				!out.some((p) => p.by?.noun === v.noun),
		);
	return (
		(a.lights >= 3 && a.hidden("secret")
			? way("secret", "run", "follow the small light")
			: null) ??
		(a.lead < 11 && a.hidden("close")
			? way("close", "run", "vanish into the shadow of the end")
			: null) ??
		(mouth && a.hidden("through")
			? way("through", "dive", `enter the mouth of the ${mouth.noun}`, {
					...mouth,
				})
			: null) ??
		((g.me.size < 0 || g.me.body < 0) && a.hidden("short")
			? way("short", "run", "vanish under the door")
			: null)
	);
}

/** The run so far, for the pause and the book. */
export interface Trail {
	chapterOf: number[];
	took: { from: string; to: string; move: MoveId }[];
	left: { from: string; to: string; move: MoveId }[];
	joins: Record<number, string>;
}
export const newTrail = (): Trail => ({
	chapterOf: [0],
	took: [],
	left: [],
	joins: {},
});
export function mapOf(
	m: Lay,
	t: Trail,
	here: Node,
	cols: number,
	chapters: number[],
): RunMap {
	const been = new Set(["0:0:0", ...t.took.map((x) => x.to)]);
	const stops: Stop[] = [];
	for (let col = 0; col < cols; col++) {
		for (const [level, lane] of (col
			? [
					[1, 0],
					[0, 0],
					[-1, 0],
					[0, 1],
				]
			: [[0, 0]]) as [Level, 0 | 1][]) {
			const n: Node = { col, level, lane };
			const id = nodeId(n);
			const chapter = chapters[col] ?? 0;
			const place = placeAt(m, chapter, n);
			stops.push({
				id,
				col,
				level,
				lane,
				place,
				who: col ? locals(m, place, n)[0] : "",
				state:
					id === nodeId(here)
						? "here"
						: been.has(id)
							? "been"
							: col > here.col
								? "ahead"
								: "missed",
				...(t.joins[col] ? { joins: t.joins[col] } : {}),
			});
		}
	}
	return { stops, took: t.took, left: t.left };
}
