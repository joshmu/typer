// Written by scripts/game/port. The next run writes over any change made here.
/**
 * One run, from the first sign to the last: where I am on the map, what each
 * stop does, what lies beside the road and what it costs. Plain JSON and
 * seeded, like the core. It never stops anybody. Everything here is typed on
 * the way: a thing at the end of a lane, or a word in a gap. Run past, it is
 * gone.
 */

import type { HeroId } from "../rules/paths";
import {
	hash,
	next,
	pick,
	type Seed,
	shuffle,
	seed as sow,
} from "../rules/rnd";
import { OWN } from "../rules/voice";
import {
	type Build,
	cross,
	did,
	drop,
	earn,
	has,
	newBuild,
	SPARES,
	show as showing,
	take,
} from "./build";
import { FIND_LIST, FINDS } from "./finds";
import { STARTS } from "./heroes";
import { ahead, mapFrom, SIGNS } from "./map";
import { CUTS, SIDE_LIST, SIDES, type SideId } from "./sides";
import { rulesOf } from "./tiers";
import {
	type Asking,
	FAMILY_LIST,
	type Family,
	type Fx,
	type Goods,
	type Node,
	type Rarity,
	type RogueMap,
	type StopKind,
	type Want,
} from "./types";

export interface Setup {
	seed: number;
	hero?: HeroId;
	tier?: number;
	/** Finds that may turn up. Left out: all. */
	open?: string[];
	kinds?: StopKind[];
	date?: string;
	/** Columns in each act. */
	acts?: number[];
	/**
	 * Nothing in my hands yet: the first thing I ever find is my own, on a lane.
	 */
	bare?: true;
	place(act: number, col: number, level: -1 | 0 | 1, lane: 0 | 1): string;
}
/** What an unknown can turn out to be. */
export type Turned = "" | "crowd" | "page" | "storm" | "ambush" | "attic";
/** What a stop does while I am there. */
export interface Plan {
	/** Times the end's speed. */
	heat: number;
	/**
	 * Still to be laid on the lanes beside me, in this order; whatever is left
	 * when I go comes with me to the next.
	 */
	due: Goods[][];
	/** And this, once most of the stop is behind me. */
	last: "" | "hunt" | "hill" | "editor";
	/** Commas for each clean stretch. */
	pays: number;
	/** Everything next to me burns or freezes, turn about. */
	storm: boolean;
	/** Lines so far. */
	lines: number;
}
export interface Run {
	setup: Omit<Setup, "place">;
	/**
	 * Where I really am: a door on a lane, or the way back, may lead somewhere
	 * the map did not say.
	 */
	where: string;
	hero: HeroId;
	tier: number;
	map: RogueMap;
	at: string;
	been: string[];
	r: Seed;
	build: Build;
	pool: string[];
	/** Offered lately, so it is not the same again. */
	shown: string[];
	/**
	 * What lay beside me last and was run past: it lies there once more, and then
	 * it is gone.
	 */
	missed: Goods[];
	plan: Plan;
	turned: Turned;
	/** The end came close during this stop. */
	touched: boolean;
	/**
	 * What has been laid, by its name on the lane, until it is taken or passed.
	 */
	laid: Record<string, Goods>;
	asked: Record<string, Asking>;
	log: { act: number; kind: StopKind; what: string; price: number }[];
	offered: string[];
	/** Just taken: the next road should show it, for this many lines. */
	fresh: string;
	due: number;
	/** The way off the road I am on, and how far along it. */
	side: { id: SideId; step: number } | null;
	/** Every way off the road that was there, and those I went to the end of. */
	sides: { id: SideId; done: boolean }[];
	/** Letters of the run in which there was nothing beside me but road. */
	quiet: number;
	made: number;
	spent: number;
}
const PRICE: Record<Rarity, number> = { common: 4, rare: 7, turn: 10 };
/** Every kind of stop and the first run that has it: one new idea at a time. */
export const KINDS: [StopKind, number][] = [
	["road", 1],
	["boss", 1],
	["rest", 3],
	["hunt", 3],
	["gift", 4],
	["trade", 4],
	["elder", 5],
	["unknown", 5],
];
export const kindsBy = (run: number) =>
	KINDS.filter(([, r]) => r <= run).map(([k]) => k);

/**
 * Two thirds of what is open is out there in any one run, so two runs with the
 * same taste still find different things.
 */
export function poolOf(seed: number, open: string[]): string[] {
	const r = sow(hash(`${seed} pool`));
	return FAMILY_LIST.flatMap((f) => {
		const xs = shuffle(
			r,
			open.filter((x) => FINDS[x].family === f),
		);
		return xs.slice(0, Math.max(5, Math.ceil(xs.length * 0.64)));
	});
}

export function start(s: Setup): Run {
	const { place, ...setup } = s;
	const hero = s.hero ?? "juno";
	const tier = s.tier ?? 0;
	const kinds = s.kinds ?? KINDS.map(([k]) => k);
	const map = mapFrom(s.seed, {
		place,
		kinds,
		...(s.acts ? { acts: s.acts } : {}),
	});
	const build = newBuild();
	if (!s.bare) {
		take(build, STARTS[hero].find);
	}
	if (rulesOf(tier).bareheaded) {
		build.hat = false;
	}
	build.price = rulesOf(tier).hat;
	const run: Run = {
		setup,
		where: "field",
		hero,
		tier,
		map,
		at: map.start,
		been: [map.start],
		r: sow(hash(`${s.seed} rogue`)),
		build,
		pool: poolOf(s.seed, s.open ?? FIND_LIST),
		shown: [],
		missed: [],
		plan: { heat: 1, due: [], last: "", pays: 1, storm: false, lines: 0 },
		turned: "",
		touched: false,
		laid: {},
		asked: {},
		log: [],
		offered: [],
		fresh: s.bare ? "" : STARTS[hero].find,
		due: 2,
		side: null,
		sides: [],
		quiet: 0,
		made: 0,
		spent: 0,
	};
	run.plan.due = [two(run, "common", 0, "common", 0)];
	return run;
}
export const here = (run: Run): Node => run.map.nodes[run.at];
/** The roads from here, as their signs say it. */
export interface Sign {
	to: string;
	kind: StopKind;
	says: string;
	place: string;
	smells: Family;
	/** What can be seen behind it. */
	then: StopKind[];
}
export function signs(run: Run): Sign[] {
	const far = rulesOf(run.tier).sight > 1;
	return here(run).to.map((x) => {
		const n = run.map.nodes[x];
		return {
			to: x,
			kind: n.kind,
			says: SIGNS[n.kind],
			place: n.place,
			smells: n.smells,
			then: far
				? [...new Set((ahead(run.map, x, 1)[0] ?? []).map((y) => y.kind))]
				: [],
		};
	});
}

/** How much a family is mine: what I hold of it, and who I am. */
export const leaning = (run: Run, f: Family): number =>
	run.build.finds.filter((h) => FINDS[h.id].family === f).length +
	(STARTS[run.hero].leans.includes(f) ? 1 : 0);
/**
 * `n` finds of a rarity, no two of a family. One is likely to suit what I have,
 * one is likely to be what lies about here. `letters`: first letters that are
 * gone.
 */
export function offer(
	run: Run,
	rarity: Rarity | "curse",
	n: number,
	not: string[] = [],
	letters?: Set<string>,
	lean = 0.7,
): string[] {
	const out: string[] = [];
	const open = run.setup.open ?? FIND_LIST;
	const free = (x: string) =>
		!has(run.build, x) &&
		!run.laid[x] &&
		!run.plan.due.some((g) => g.some((y) => y.id === x)) &&
		!not.includes(x) &&
		!out.includes(x) &&
		!letters?.has(plainName(x)[0]);
	const fits = (x: string) =>
		rarity === "curse"
			? !!FINDS[x].curse
			: FINDS[x].rarity === rarity && !FINDS[x].curse;
	// this often the first of them is of the family I lean on most, so that
	// leaning gets somewhere
	const top = [...FAMILY_LIST].sort(
		(a, b) => leaning(run, b) - leaning(run, a),
	)[0];
	const sure = next(run.r) < lean;
	for (let k = 0; k < n; k++) {
		const used = new Set(
			[...out, ...(lean < 1 ? not : [])].map((x) => FINDS[x].family),
		);
		let xs = run.pool.filter(
			(x) => free(x) && fits(x) && !used.has(FINDS[x].family),
		);
		if (!k && sure && rarity !== "curse") {
			const mine = xs.filter((x) => FINDS[x].family === top);
			if (mine.length) {
				xs = mine;
			}
		}
		if (!xs.length) {
			xs = open.filter((x) => free(x) && fits(x));
		}
		if (!xs.length) {
			xs = run.pool.filter((x) => free(x) && !FINDS[x].curse);
		}
		if (!xs.length) {
			break;
		}
		const w = xs.map((x) => {
			const f = FINDS[x].family;
			return (
				(1 +
					1.3 * Math.min(4, leaning(run, f)) +
					(here(run).smells === f ? 1.5 : 0)) *
				(FINDS[x].home ? (FINDS[x].home === run.where ? 7 : 0.4) : 1) *
				(run.shown.includes(x) ? 0.25 : 1)
			);
		});
		let t = next(run.r) * w.reduce((a, b) => a + b, 0);
		let i = 0;
		while (i < xs.length - 1 && (t -= w[i]) > 0) {
			i++;
		}
		out.push(xs[i]);
		letters?.add(plainName(xs[i])[0]);
	}
	run.shown = [...run.shown, ...out].slice(-12);
	return out;
}
export const plainName = (id: string) =>
	FINDS[id].name.replace(
		/^(a jar of|a string of|a blade of|a leap of|half a|an|a|the) /,
		"",
	);
const COMMAS = [
	"a fistful of commas",
	"some loose commas",
	"commas nobody used",
];
const priced = (run: Run, price: number) =>
	price ? price + rulesOf(run.tier).price : 0;
const commas = (run: Run, n: number): Goods => ({
	kind: "commas",
	n,
	text: pick(run.r, COMMAS),
	price: 0,
});
/** Commas, if there is nothing left to find. */
const find = (run: Run, id: string | undefined, price: number): Goods => {
	if (!id) {
		return commas(run, 3);
	}
	run.offered.push(id);
	return { kind: "find", id, text: FINDS[id].name, price: priced(run, price) };
};
const spare = (text: string, n = 2): Goods => ({
	kind: "spare",
	n,
	text,
	price: 0,
});
/**
 * Two things side by side. The first is whatever lies about; the second, if it
 * costs something, is more likely to suit me. That is what the commas are for.
 */
function two(
	run: Run,
	a: Rarity | "curse",
	pa: number,
	b: Rarity,
	pb: number,
): Goods[] {
	const [x] = offer(run, a, 1, [], undefined, pb ? 0.35 : 0.7);
	const [y] = offer(run, b, 1, x ? [x] : [], undefined, pb ? 1 : 0.5);
	return [find(run, x, pa), find(run, y, pb)];
}

/** I am on my way there. Safe to say twice. */
export function enter(
	run: Run,
	to: string,
	seen?: { place: string; level: -1 | 0 | 1 },
): void {
	if (run.at === to) {
		return;
	}
	const from = here(run);
	if (from.boss === "editor") {
		for (const h of run.build.finds) {
			if (h.crossed) {
				cross(run.build, h.id, false);
			}
		}
	}
	// the core may know a corner that the map does not
	if (!run.map.nodes[to]) {
		run.map.nodes[to] = {
			id: to,
			col: from.col + 1,
			level: seen?.level ?? 0,
			lane: 0,
			act: from.act,
			kind: run.map.off[to] ?? "road",
			place: seen?.place ?? from.place,
			to: from.to.flatMap((x) => run.map.nodes[x]?.to ?? []),
			smells: from.smells,
		};
	}
	run.at = to;
	run.been.push(to);
	if (here(run).place) {
		run.where = here(run).place;
	}
	run.touched = false;
	run.asked = {};
	run.laid = Object.fromEntries(Object.entries(run.laid).slice(-2));
	run.build.herd = Math.max(0, run.build.herd - 1);
	const n = here(run);
	const T = rulesOf(run.tier);
	const old = run.plan.due.slice(0, 2);
	const p: Plan = {
		heat: 1,
		due: old,
		last: "",
		pays: 1,
		storm: false,
		lines: 0,
	};
	run.plan = p;
	run.turned =
		n.kind === "unknown"
			? pick(run.r, ["crowd", "page", "storm", "ambush", "attic"] as const)
			: "";
	const b = run.build;
	const ask = (
		id: string,
		line: string,
		gives: Goods[],
		says: Record<string, string> = {},
	) => {
		run.asked[id] = { id, line, gives, says };
	};
	switch (n.kind) {
		case "road":
			p.due.push(
				next(run.r) < 0.45
					? two(run, "common", 0, "rare", PRICE.rare)
					: two(run, "common", 0, "common", PRICE.common),
			);
			break;
		// it is worth it only if the end never got near
		case "hunt":
			p.heat = 1.05;
			p.pays = 2;
			p.last = "hunt";
			break;
		case "gift": {
			const [x] = offer(run, "curse", 1);
			p.due.push([find(run, x, 0), commas(run, 4)]);
			break;
		}
		// mine for yours: what I give is the thing that has done least
		case "trade": {
			const mine = b.finds
				.filter((h) => h.id !== STARTS[run.hero].find && !FINDS[h.id].curse)
				.sort((a, c) => a.fired - c.fired)[0];
			if (!mine) {
				p.due.push(two(run, "common", 0, "common", 0));
				break;
			}
			const L = new Set(["l"]);
			const gets = offer(run, "rare", 2, [], L);
			ask("trade", `i swap my ${plainName(mine.id)} for a`, [
				...gets.map(
					(x): Goods => ({
						...find(run, x, 0),
						text: plainName(x),
						gives: mine.id,
					}),
				),
				{ kind: "nothing", text: "look", price: 0 },
			]);
			break;
		}
		// everything on the bench is good, and the end gets up. The way off it is a
		// word as well
		case "rest":
			p.heat = 1.08;
			ask(
				"rest",
				"somebody left a fire burning and i take",
				[
					b.hat
						? spare("its heat")
						: {
								kind: "hat",
								text: `my ${OWN[run.hero].takes} back`,
								price: priced(run, 6),
							},
					{ ...commas(run, 3), text: "commas" },
					{ kind: "leave", text: "no chances", price: 0 },
				],
				{
					"its heat": "nobody comes back for it",
					"no chances": "i do not sit down",
				},
			);
			ask(
				"rest more",
				"and then i take",
				[
					spare("a breath", 3),
					{ ...commas(run, 4), text: "more commas" },
					{ kind: "leave", text: "the road", price: 0 },
				],
				{},
			);
			break;
		case "elder": {
			const L = new Set(["y"]);
			const [x] = offer(run, "turn", 1, [], L);
			const [y] = offer(run, "rare", 1, x ? [x] : [], L);
			ask("elder", "somebody very old will part with a", [
				{
					...find(run, x, PRICE.turn),
					...(x ? { text: plainName(x) } : { text: "comma" }),
				},
				{
					...find(run, y, 4),
					...(y ? { text: plainName(y) } : { text: "handful of commas" }),
				},
				{ ...commas(run, 2), text: "year" },
			]);
			break;
		}
		case "unknown":
			if (run.turned === "crowd") {
				p.due.push([
					{ kind: "friend", n: 1, text: "a kind stranger", price: 0 },
					{
						kind: "friend",
						n: 2,
						text: "two kind strangers",
						price: priced(run, 2),
					},
				]);
			} else if (run.turned === "page") {
				p.due.push([commas(run, 4), spare("a clean sheet", 3)]);
			} else if (run.turned === "storm") {
				p.storm = true;
				p.due.push(two(run, "common", 0, "common", PRICE.common));
			} else if (run.turned === "ambush") {
				p.heat = 1.06;
				p.pays = 2;
				p.due.push([commas(run, 3), find(run, offer(run, "common", 1)[0], 0)]);
			} else {
				p.due.push(
					two(run, "common", 1, "common", 1),
					two(run, "common", 1, "common", 1),
				);
			}
			break;
		case "boss":
			if (n.boss === "hill") {
				p.last = "hill";
			}
			if (n.boss === "editor") {
				p.last = "editor"; // it strikes out what I lean on most, so a build needs a second leg
				for (const h of [...b.finds]
					.sort((x, y) => y.fired - x.fired)
					.slice(0, T.strikes)) {
					cross(b, h.id, true);
				}
			}
	}
}
/**
 * Three small lights lead somewhere: the core gives a rest and a way to speak,
 * and this layer something rare.
 */
export function secret(run: Run): void {
	run.plan.due.unshift([
		find(run, offer(run, "rare", 1)[0], 0),
		commas(run, 3),
	]);
}
/**
 * What a stop owes at its end: said when the last of it is laid, or at the
 * first line after it.
 */
export function finish(run: Run): void {
	const p = run.plan;
	const what = p.last;
	p.last = "";
	if (what === "hunt") {
		p.due.push(
			run.touched
				? [commas(run, 2), spare("a second wind", 1)]
				: [find(run, offer(run, "rare", 1)[0], 0), commas(run, 5)],
		);
	} else if (what === "hill") {
		p.due.push(two(run, "rare", 0, "rare", 4));
	} else if (what === "editor") {
		p.due.push(two(run, "turn", 0, "turn", 6));
	}
}
export const AGAIN = { on: true };
/** What there is room for, for somebody who does not know everything yet. */
export interface Known {
	price: boolean;
	side(id: SideId): boolean;
	/**
	 * It is high time for a way off the road: it goes before whatever else would
	 * lie there.
	 */
	due?: boolean;
	/** Only one thing can lie there. */
	room?: 1;
}
const ALL: Known = { price: true, side: () => true };
/** My own first find, until I have picked it up. */
export function first(run: Run): Goods[] {
	const g: Goods = {
		kind: "find",
		id: STARTS[run.hero].find,
		text: FINDS[STARTS[run.hero].find].name,
		price: 0,
	};
	run.laid[g.id as string] = g;
	return [g];
}
/**
 * How often a way off the road lies beside a thing to be had, rather than
 * alone.
 */
export const BESIDE = { n: 0.9 };
/**
 * The next line has lanes beside it: what lies there. `end`: most of the stop
 * is behind me.
 */
export function goods(run: Run, end: boolean, known = ALL): Goods[] {
	if (end && run.plan.last) {
		finish(run);
	}
	/*
	 * halfway along a way off the road, its next step comes before anything else:
	 * what is due waits a line
	 */
	if (run.side?.step) {
		const s = aside(run, 1, known);
		if (s) {
			run.laid[s.id as string] = s;
			return [s];
		}
	}
	const again = run.missed;
	run.missed = [];
	const due = again.length ? again : (run.plan.due.shift() ?? []);
	const g = due
		.map((x) => (x.id && has(run.build, x.id) ? commas(run, 2) : x))
		.filter((x, i, a) => a.findIndex((y) => y.text === x.text) === i);
	if (!known.price) {
		if (g.length > 1 && g.some((x) => x.price)) {
			g.splice(0, 2, g.find((x) => !x.price) ?? g[0]);
		}
		g.forEach((x, i) => {
			if (x.price) {
				g[i] = { ...x, price: 0 };
			}
		});
	}
	/* where there is room for one, the other waits for the next line */
	if (known.room && g.length > 1) {
		run.plan.due.unshift(g.splice(1));
	}
	for (const x of g) {
		run.laid[x.id ?? x.text] = x;
	}
	if (AGAIN.on && !again.length) {
		run.missed = g.filter((x) => x.kind === "find");
	}
	if (known.room ? !g.length || known.due : g.length < 2 || known.due) {
		const s = aside(run, g.length ? BESIDE.n : 1, known);
		if (s && g.length > (known.room ? 0 : 1)) {
			run.missed = g.splice(known.room ? 0 : 1);
		}
		if (s) {
			g.push(s);
			run.laid[s.id as string] = s;
		}
	}
	return g;
}
/** What was offered and left, newest first. */
const left = (run: Run) =>
	[...new Set([...run.offered].reverse())]
		.filter((x) => !has(run.build, x) && !run.laid[x])
		.slice(0, 4);
/** A way off the road, where nothing else lies. A step missed is a way lost. */
function aside(run: Run, often: number, known: Known): Goods | null {
	if (!run.map.nodes[run.at].boss && run.side && run.side.step) {
		const s = run.side;
		run.side = null;
		return stepOf(run, s.id, s.step);
	}
	run.side = null;
	if (
		here(run).boss === "end" ||
		(next(run.r) > often * (run.quiet > 0 ? 0.62 : 0.5) && !known.due)
	) {
		run.quiet++;
		return null;
	}
	const top = [...FAMILY_LIST].sort(
		(a, b) => leaning(run, b) - leaning(run, a),
	)[0];
	const at = {
		place: run.where,
		left: left(run),
		lean: top,
		much: run.build.finds.filter((h) => FINDS[h.id].family === top).length,
	};
	const lately = run.sides.slice(-2).map((x) => x.id);
	const xs = SIDE_LIST.filter(
		(x) => !lately.includes(x) && known.side(x) && SIDES[x].when(run.build, at),
	);
	if (!xs.length) {
		return null;
	}
	let t = next(run.r) * xs.reduce((n, x) => n + SIDES[x].often, 0);
	let i = 0;
	while (i < xs.length - 1 && (t -= SIDES[xs[i]].often) > 0) {
		i++;
	}
	run.quiet = 0;
	run.sides.push({ id: xs[i], done: false });
	return stepOf(run, xs[i], 0);
}
function stepOf(run: Run, id: SideId, step: number): Goods {
	const top = [...FAMILY_LIST].sort(
		(a, b) => leaning(run, b) - leaning(run, a),
	)[0];
	const l = left(run)[0];
	const text = SIDES[id].steps[step]
		.replace("CUT", CUTS[top])
		.replace("LEFT", l ? FINDS[l].name : "nothing");
	return {
		kind: "side",
		id,
		n: step,
		text,
		price: 0,
		whole: true,
		...(id === "loop" && l ? { gives: l } : {}),
	};
}
/** One step along a way off the road, and what is at the end of it. */
function along(run: Run, g: Goods): Fx[] {
	const id = g.id as SideId;
	const s = SIDES[id];
	const b = run.build;
	const out: Fx[] = s.costs ? [{ do: "push", n: -s.costs, by: "" }] : [];
	const step = (g.n ?? 0) + 1;
	if (step < s.steps.length) {
		run.side = { id, step };
		return out;
	}
	run.side = null;
	const me = run.sides.filter((x) => x.id === id).pop();
	if (me) {
		me.done = true;
	}
	const gives = (n: number) => earn(b, n, out);
	const got = (x: string | undefined) =>
		x
			? out.push(...grab(run, { kind: "find", id: x, text: "", price: 0 }))
			: gives(4);
	if (id === "red") {
		got(offer(run, "turn", 1)[0]);
	} else if (id === "cold") {
		gives(1);
	} else if (id === "loop") {
		got(g.gives);
	} else if (id === "cut") {
		out.push({ do: "hold", n: 18, by: "" });
	} else if (!b.hat) {
		b.hat = true;
		out.push({ do: "hat", by: "" });
	} else {
		gives(6);
	}
	return out;
}
/**
 * Something for a new find to work on, on the next lanes: only what the core
 * can put there.
 */
export function asks(run: Run): ("fire" | "frost" | "kind")[] {
	const w = run.fresh && FINDS[run.fresh].wants;
	return w === "fire" || w === "frost" || w === "kind" ? [w] : [];
}
/** What the finds I hold would like to meet next, the newest first. */
export function wants(run: Run): Want[] {
	const w = run.build.finds.slice(-3).map((h) => FINDS[h.id].wants);
	if (!run.fresh) {
		return w;
	}
	const x = FINDS[run.fresh].wants;
	run.fresh = "";
	return [x, x, ...w];
}
/**
 * What taking something costs beyond its commas, in letters: four for each
 * comma I do not have.
 */
export const short = (run: Run, g: Goods): number =>
	4 * Math.max(0, g.price - run.build.commas);
/** It was typed, so it is mine. */
export function grab(run: Run, g: Goods): Fx[] {
	if (g.kind === "side") {
		run.log.push({
			act: here(run).act,
			kind: here(run).kind,
			what: `${g.id} ${(g.n ?? 0) + 1}`,
			price: 0,
		});
		return along(run, g);
	}
	run.missed = [];
	const b = run.build;
	const out: Fx[] = [];
	const owe = short(run, g);
	if (owe) {
		out.push({ do: "push", n: -owe, by: "" });
	}
	if (g.price) {
		const n = Math.min(b.commas, g.price);
		b.commas -= n;
		b.went.price += n;
		run.spent += n;
		if (n) {
			out.push({ do: "comma", n: -n, by: "" });
		}
	}
	const n = here(run);
	run.log.push({
		act: n.act,
		kind: n.kind,
		what: g.id ?? g.kind,
		price: g.price,
	});
	if (g.gives) {
		drop(b, g.gives);
	}
	if (g.kind === "find" && g.id) {
		if (has(b, g.id)) {
			return out;
		}
		take(b, g.id);
		run.fresh = g.id;
		run.due = 2;
		if (FINDS[g.id].wants === "the end") {
			out.push({ do: "lunge", by: g.id });
		}
		out.push(...showing(b, g.id));
	} else if (g.kind === "commas") {
		earn(b, g.n ?? 1, out);
	} else if (g.kind === "spare") {
		b.spare = Math.min(SPARES, b.spare + (g.n ?? 1));
		out.push({ do: "spare", n: g.n ?? 1, by: "" });
	} else if (g.kind === "friend") {
		for (let k = 0; k < (g.n ?? 1); k++) {
			out.push({ do: "friend", n: 1, by: "" }, ...did(b, "friend"));
		}
	} else if (g.kind === "hat") {
		b.hat = true;
		out.push({ do: "hat", by: "" });
	} else if (g.kind === "leave") {
		run.plan.heat = 1;
	}
	return out;
}
/** Another stretch is behind me. */
export function line(run: Run): Fx[] {
	const p = run.plan;
	p.lines++;
	if (run.fresh && run.due-- <= 0) {
		run.fresh = "";
	}
	const clean = !run.build.slipped;
	const out = did(run.build, "line");
	if (clean && p.pays > 1) {
		earn(run.build, p.pays - 1, out);
	}
	if (p.storm) {
		const what = p.lines % 2 ? "fire" : "frost";
		out.push({ do: "sky", what, by: "" }, ...did(run.build, what));
	}
	return out;
}
/**
 * It has my hat. On the higher tiers it has something else as well: the last
 * thing I found.
 */
export function robbed(run: Run): string {
	if (!rulesOf(run.tier).takes) {
		return "";
	}
	const h = run.build.finds[run.build.finds.length - 1];
	if (!h) {
		return "";
	}
	drop(run.build, h.id);
	return h.id;
}
