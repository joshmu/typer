// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What is left when a run is over, won or lost: something new to meet, never
 * something that makes me stronger. And the ways to give somebody else the same
 * run.
 */
import type { HeroId } from "../rules/paths";
import { hash, int, seed as sow } from "../rules/rnd";
import { FIND_LIST, FINDS } from "./finds";
import { HERO_LIST, STARTS } from "./heroes";
import { KINDS, kindsBy, type Run } from "./run";
import { TIERS } from "./tiers";
import { type Deed, FAMILY_LIST, type Family, type StopKind } from "./types";

export interface Kept {
	runs: number;
	wins: number;
	/** Hardest tier that is open. */
	tier: number;
	/** Finds that may turn up. */
	open: string[];
	/** Second words for old ones. */
	words: string[];
	/** Finds I have held, ever: the rest are shapes in the book. */
	held: string[];
	sentences: string[];
}
/**
 * Families turn up one at a time: what my hands do anyway first (long words,
 * changing lane), then what I say, then who comes along, then rhythm, then the
 * end itself.
 */
const FROM: [Family, number][] = [
	["long", 2],
	["lanes", 2],
	["weather", 3],
	["herd", 4],
	["beat", 5],
	["brink", 6],
];
const known = (run: number) => FROM.filter(([, r]) => r <= run).map(([f]) => f);
/**
 * Four plain finds of a family that has just turned up. In the second run there
 * are eight finds in the world, so the same ones come back and can be learnt.
 */
const FIRST = 4;
/**
 * How many more after each of the first runs, whatever happened: the world must
 * be large before it is known.
 */
const EARLY = 6;
const order = (f: Family) => {
	const xs = FIND_LIST.filter((x) => FINDS[x].family === f);
	const rank = (x: string) =>
		FINDS[x].rarity === "common"
			? 0
			: FINDS[x].curse
				? 2
				: FINDS[x].rarity === "rare"
					? 1
					: 3;
	return [...xs].sort((a, b) => rank(a) - rank(b));
};
export const newKept = (): Kept => ({
	runs: 0,
	wins: 0,
	tier: 0,
	open: known(2).flatMap((f) => order(f).slice(0, FIRST)),
	words: [],
	held: [],
	sentences: [],
});
/**
 * A longer way to say each of the twelve. Same meaning, same first letter, more
 * road: so it is a new choice for hands, not a new rule.
 */
export const LONGER: Record<string, string> = {
	enormous: "elephantine",
	tiny: "trifling",
	burning: "blistering",
	frozen: "frostbitten",
	wet: "waterlogged",
	dry: "desiccated",
	loud: "loudmouthed",
	asleep: "anaesthetised",
	kind: "kindhearted",
	hungry: "halfstarved",
	iron: "ironclad",
	paper: "paperthin",
};
const DEED_OF: Record<Family, Deed[]> = {
	long: ["long"],
	beat: ["beat"],
	weather: ["fire", "frost"],
	herd: ["friend"],
	lanes: ["hop", "leap"],
	brink: ["dare", "near"],
};
/**
 * How often a run usually does these, so that none is ahead only because it is
 * common.
 */
const USUAL: Record<Family, number> = {
	long: 45,
	beat: 40,
	weather: 34,
	herd: 7,
	lanes: 60,
	brink: 14,
};
export interface Left {
	/** Finds that may turn up from now on. */
	finds: string[];
	words: string[];
	tier?: number;
	kinds: StopKind[];
	/** One line for the page. */
	line: string;
}
/** Every run leaves something, and what I did most decides what. */
export function after(
	k: Kept,
	run: Run,
	won: boolean,
	said: Record<string, number> = {},
): { kept: Kept; left: Left } {
	const did = run.build.did;
	const much = [...FAMILY_LIST].sort(
		(a, b) =>
			DEED_OF[b].reduce((n, d) => n + (did[d] ?? 0), 0) / USUAL[b] -
			DEED_OF[a].reduce((n, d) => n + (did[d] ?? 0), 0) / USUAL[a],
	);
	const acts = run.map.nodes[run.at].act;
	const early = k.runs < 7;
	const n = early ? EARLY : 1 + (acts > 0 ? 1 : 0) + (won ? 1 : 0);
	const finds: string[] = [];
	const give = (f: Family) => {
		const x = order(f).find((y) => !k.open.includes(y) && !finds.includes(y));
		if (x) {
			finds.push(x);
		}
	};
	const there = known(k.runs + 2);
	for (const f of there) {
		while (
			finds.length < n &&
			[...k.open, ...finds].filter((x) => FINDS[x].family === f).length < FIRST
		) {
			give(f);
		}
	}
	for (let i = 0; i < 9 && finds.length < n; i++) {
		for (const f of much) {
			if (finds.length < n && there.includes(f)) {
				give(f);
			}
		}
	}
	const word = Object.entries(said)
		.filter(([w, c]) => c >= 4 && LONGER[w] && !k.words.includes(w))
		.sort((a, b) => b[1] - a[1])[0]?.[0];
	const tier =
		won && run.tier === k.tier && k.tier < TIERS.length - 1
			? k.tier + 1
			: undefined;
	const kinds = KINDS.filter(([, r]) => r === k.runs + 2).map(([x]) => x);
	/*
	 * one thing is said, however many there are: the others are found by finding
	 * them
	 */
	const parts = [
		...finds
			.slice(0, k.runs ? 1 : 0)
			.map((x) => `${FINDS[x].name} is on the road now`),
		...(k.runs
			? []
			: [`${FINDS[STARTS[run.hero].find].name} is on the road now`]),
		...(word ? [`${LONGER[word]} is a word i may use now`] : []),
		...(tier ? [`and next time ${TIERS[tier].line}`] : []),
	];
	return {
		kept: {
			runs: k.runs + 1,
			wins: k.wins + (won ? 1 : 0),
			tier: tier ?? k.tier,
			open: [...k.open, ...finds],
			words: word ? [...k.words, word] : k.words,
			held: [...new Set([...k.held, ...run.build.finds.map((h) => h.id)])],
			sentences: [...k.sentences, sentence(run, won)].slice(-200),
		},
		left: {
			finds,
			words: word ? [word] : [],
			...(tier ? { tier } : {}),
			kinds,
			line: parts.join(", "),
		},
	};
}
export const nextKinds = (k: Kept) => kindsBy(k.runs + 1);

/** The run in one breath, to keep or to send. */
export function sentence(run: Run, won: boolean): string {
	const best = [...run.build.finds].sort((a, b) => b.fired - a.fired);
	const start = STARTS[run.hero].find;
	const list = best.slice(0, 3).map((h) => FINDS[h.id].name);
	const who = `${run.hero === "juno" || run.hero === "ione" ? run.hero : `the ${run.hero}`}`;
	const with_ =
		list.length > 1
			? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`
			: (list[0] ?? FINDS[start].name);
	const at = run.map.nodes[run.at];
	return `${who} ran ${run.build.finds.length ? `with ${with_}` : "alone"}, ${run.build.herd > 1 ? `in the company of ${["", "one", "two", "three", "four", "five"][run.build.herd]}, ` : ""}${run.build.hat ? "" : "with something missing, "}${won ? "and got the last word" : `and the sentence stopped at the ${at.boss ?? at.place}`}`;
}

const LETTERS = "bcdfghjkmnpqrstvwxyz";
/**
 * Seed, character and tier as a few letters without vowels, so it can be typed
 * and never spells anything.
 */
export function code(seed: number, hero: HeroId, tier: number): string {
	let n =
		BigInt(seed >>> 0) * 100n + BigInt(HERO_LIST.indexOf(hero) * 10 + tier);
	let s = "";
	const b = BigInt(LETTERS.length);
	do {
		s = LETTERS[Number(n % b)] + s;
		n /= b;
	} while (n > 0n);
	let sum = 0;
	for (const c of s) {
		sum = (sum * 7 + LETTERS.indexOf(c) + 1) % LETTERS.length;
	}
	return s + LETTERS[sum];
}
export function decode(
	s: string,
): { seed: number; hero: HeroId; tier: number } | null {
	const t = s.trim().toLowerCase();
	if (t.length < 2 || [...t].some((c) => !LETTERS.includes(c))) {
		return null;
	}
	let sum = 0;
	for (const c of t.slice(0, -1)) {
		sum = (sum * 7 + LETTERS.indexOf(c) + 1) % LETTERS.length;
	}
	if (LETTERS[sum] !== t[t.length - 1]) {
		return null;
	}
	let n = 0n;
	for (const c of t.slice(0, -1)) {
		n = n * BigInt(LETTERS.length) + BigInt(LETTERS.indexOf(c));
	}
	const low = Number(n % 100n);
	const seed = Number(n / 100n);
	return seed <= 0xffffffff && low % 10 < TIERS.length
		? { seed, hero: HERO_LIST[Math.floor(low / 10)], tier: low % 10 }
		: null;
}
/**
 * The same run for everybody on this day: road, character and tier, with
 * everything open. It opens nothing and asks nothing.
 */
export function daily(date: string): {
	seed: number;
	hero: HeroId;
	tier: number;
	open: string[];
	date: string;
} {
	const seed = hash(`the road of ${date}`);
	const r = sow(seed);
	return {
		seed,
		hero: HERO_LIST[int(r, HERO_LIST.length)],
		tier: int(r, 5),
		open: FIND_LIST,
		date,
	};
}
