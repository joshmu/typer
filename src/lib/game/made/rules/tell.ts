// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Picks the words. It reads what happened off the world and says the thing that
 * mattered most.
 * Pure: the same facts, memory and seed give the same words.
 */
import { NOUNS, PLACES, type Say, WORDS, wordFor } from "./content";
import type { Game } from "./game";
import type { HeroId } from "./paths";
import { hash, int, next, pick, type Seed, shuffle } from "./rnd";
import * as V from "./voice";
import { type Ev, type Thing, trait } from "./world";

/** Lines that are about one creature and no other. */
const BY = new Set(Object.values(V.BY).flatMap((x) => Object.values(x).flat()));
/**
 * What this player has read, and when. Kept between runs, so a line comes back
 * only after its neighbours have had a turn.
 */
export interface Memory {
	tick: number;
	seen: Record<string, number>;
}
export const newMemory = (): Memory => ({ tick: 0, seen: {} });
const key = (shelf: string, raw: string) =>
	hash(`${shelf}:${raw}`).toString(36);
const keys = new Map<string, string>();
const keyOf = (shelf: string, raw: string) => {
	const k = `${shelf}:${raw}`;
	let v = keys.get(k);
	if (!v) {
		v = key(shelf, raw);
		keys.set(k, v);
	}
	return v;
};

/**
 * The most letters between two choices, the choice itself left out, and in one
 * clause. Nearly always kept: a few long ones are worth it.
 */
export const LONGEST = 56;
export const CLAUSE = 33;

const ATTRIBUTE: Record<string, string> = { asleep: "sleeping" };
const an = (s: string) => s.replace(/\ba (?=[aeiou])/g, "an ");
/** What is true of a thing that would not be true of any old one. */
export function adjective(v: Thing): string {
	if (v.who !== "thing") {
		const t = trait(v);
		return t ? wordFor(t) : "";
	}
	const now = v[v.mark];
	const base = NOUNS[v.noun][v.mark];
	return now && Math.sign(now) !== Math.sign(base)
		? wordFor([v.mark, now > 0 ? 1 : -1])
		: "";
}
export const named = (v: Thing): string => {
	const a = adjective(v);
	return a ? `${ATTRIBUTE[a] ?? a} ${v.noun}` : v.noun;
};
export const pole = (s: Say): V.Pole => `${s[0]}${s[1] > 0 ? "+" : "-"}`;
export const put = (raw: string, n: Record<string, string>) =>
	an(raw.replace(/\b[NMABWH]\b/g, (k) => n[k] ?? k));

export interface Met {
	noun: string;
	how: string;
	/** The word that is true of me as I get there. */
	me: string;
	/** What rubbed off, if anything did. */
	rubbed: string;
}
/** Everything the next sentence may be about. */
export interface Facts {
	kind: "word" | "cast" | "path" | "wall" | "layer" | "learn" | "sell" | "buy";
	/**
	 * The way I go from here, if that is news, and where I have come to, if that
	 * is.
	 */
	off?: string;
	into?: { dir: string; place: string; again: boolean };
	said: string;
	word: string;
	on: string[];
	evs: Ev[];
	turned: string;
	met: Met[];
	place: string;
	/** The word that joins this to the choice before. */
	link: string;
	/** The choice ended on the thing itself, so "which" can only mean that. */
	near: boolean;
	/** The thing is behind me and the end is coming for it. */
	behind: boolean;
	quiet: boolean;
	crossed: boolean;
	/** The end wears what it eats, and the player has been shown that. */
	rubs: boolean;
	/** Always say what rubbed off. */
	lesson: boolean;
	echo: string;
}
const SUBJECT =
	/^(the|a|an|it|they|we|my|one|now|nobody|somebody|neither|every|everybody|everyone|there|some|that|birds|moths|lights|nothing|doors|so) /;
/**
 * Whether the last thing that happened is something I did, so that "and leave
 * it" can follow.
 */
export function mine(result: string): boolean {
	let me = false;
	for (const part of result
		.replace(/^means /, "")
		.split(/ (?:and|but|so|until) /)) {
		me = part.startsWith("i ") || (me && !SUBJECT.test(`${part} `));
	}
	return me;
}
/** Nothing but movement, so that "into a wolf" can follow. */
export const moving = (result: string): boolean =>
	/^(means )?i (step|go|jump|slide|creep|walk|tear|edge|run|swim|climb|clear|pass)( right| straight| up)?( over| past| across| through)?( it| the \w+)$/.test(
		result,
	);
/**
 * "a N that is" and "i leave the N" both end on the thing, and "which" can
 * follow.
 */
export const CLOSE =
	/( that is|(leave|leaving|call|calling)( it| the \w+| behind me)?)$/;
/** Being so is not an event, and "until" wants an event. */
const STANDS =
	/^(so much|i knew|i am|i was|the \w+|it|my \w+|there|nobody|nothing|neither) (is|has|was|will|cannot|would|never|needs|of|there|already) /;

export class Teller {
	/** Read once the rider gets there, not before. */
	used: string[] = [];
	mine = false;
	bare = false;
	private readonly own: V.Own;
	private readonly told = new Map<string, number>();
	/**
	 * `links` are the last few, `before` is every line already used in this run,
	 * and `hat` is whether I still have it.
	 */
	constructor(
		private readonly r: Seed,
		private readonly m: Memory,
		private readonly links: string[],
		before: string[] = [],
		private readonly hat = true,
		who?: HeroId | null,
	) {
		this.own = (who && V.OWN[who]) || V.NOBODY;
		for (const k of before) {
			this.told.set(k, (this.told.get(k) ?? 0) + 1);
		}
	}
	/**
	 * The one read longest ago, near enough. A joke that has begun is likelier to
	 * go on than a new one to begin. `likes` is kept to if anything fits it. With
	 * no `max`, one of the shortest.
	 */
	from(
		shelf: string,
		raws: readonly string[],
		names: Record<string, string>,
		max: number,
		shape: (s: string) => string = (s) => s,
		likes?: (s: string) => boolean,
	): string | null {
		names = { ...names, H: this.own.takes };
		const mine = this.own.says[shelf];
		if (mine) {
			raws = [...mine, ...raws];
		}
		const tick = this.m.tick;
		const every: {
			k: string;
			text: string;
			age: number;
			due: boolean;
			own?: true;
		}[] = [];
		for (const raw of raws) {
			const mark = "+-~^".includes(raw[0]) ? raw[0] : "";
			if (
				(mark === "+" && !this.hat) ||
				(mark === "-" && this.hat) ||
				(mark === "~" && !this.mine) ||
				(mark === "^" && !this.bare)
			) {
				continue;
			}
			const k = keyOf(shelf, raw);
			const turns = (mark ? raw.slice(1) : raw).split(" > ");
			const n = this.told.get(k) ?? 0;
			if (turns.length > 1 && n >= turns.length) {
				continue;
			}
			const age = this.used.includes(k)
				? Number.POSITIVE_INFINITY
				: (this.m.seen[k] ?? -1);
			every.push({
				k,
				...(mine?.includes(raw) || BY.has(raw) ? { own: true as const } : {}),
				text: shape(put(turns[Math.min(n, turns.length - 1)], names)),
				age,
				due: turns.length > 1 ? n > 0 : (mark === "-" || mark === "+") && !n,
			});
		}
		if (!max) {
			max = 4 + Math.min(...every.map((c) => c.text.length));
		}
		const short = (n: number) => every.filter((c) => c.text.length <= n);
		let all = short(max);
		if (!all.length) {
			return null;
		}
		// rather a longer one than the same one twice in one story, or night after
		// night
		const old = (xs: typeof all) =>
			xs.filter(
				(c) =>
					c.age < tick - 120 || (c.age < 0 && !this.told.has(c.k)) || c.due,
			);
		const fresh = (xs: typeof all) =>
			xs.filter((c) => !this.told.has(c.k) || c.due);
		const long = short(max + 3);
		const due = short(max + 7).filter(
			(c) => c.due && (c.age < tick - 10 || shelf === "chapter"),
		);
		all = [
			old(all),
			old(long),
			old(short(max + 6)),
			fresh(long),
			fresh(short(max + 9)),
			fresh(every),
			all,
		].find((xs) => xs.length) as typeof all;
		if (likes) {
			const some = all.filter((c) => likes(c.text));
			if (some.length) {
				all = some;
			}
		}
		// what only this one says, or can only be said of that one, more often than
		// not, and never twice in a run
		const own = short(max + 4).filter(
			(c) => c.own && !this.told.has(c.k) && !this.used.includes(c.k),
		);
		const special =
			own.length && !due.length && next(this.r) < 0.6 ? own : null;
		const take = (c: { k: string; text: string }) => {
			this.used.push(c.k);
			return c.text;
		};
		if (
			due.length &&
			(raws.every((x) => x.includes(" > ")) || next(this.r) < 0.5)
		) {
			return take(pick(this.r, due));
		}
		if (special) {
			return take(
				pick(this.r, special.sort((a, b) => a.age - b.age).slice(0, 2)),
			);
		}
		const by = shuffle(this.r, all).sort((a, b) => a.age - b.age);
		const never = by.filter((c) => c.age < 0).length;
		const some = by.slice(0, never || Math.max(1, Math.ceil(by.length / 3)));
		const a = pick(this.r, some);
		const longs = (x: { text: string }) =>
			x.text.split(" ").filter((w) => w.length > 6).length;
		const b = [
			a,
			pick(this.r, some),
			pick(this.r, some),
			pick(this.r, some),
		].sort(
			(x, y) => x.text.length - 4 * longs(x) - (y.text.length - 4 * longs(y)),
		)[0];
		// of four, the one with a word long enough to be worth something to those
		// who like them, and then the shortest
		return take(max < 90 && some.length > 4 && next(this.r) < 0.75 ? b : a);
	}
	/**
	 * What will join the next stretch to this one. It is laid before the word is
	 * chosen, so it has to be true whatever is said. `hard` are first letters
	 * that would mean something else.
	 */
	link(last: string, hard: string, near: boolean, leaves: boolean): string {
		const ok = (l: string) => !hard.includes(l[0]);
		const bag = [
			...Array<string>(5).fill("so"),
			"and",
			"and",
			...(near ? ["which", "which", "which"] : []),
			...(leaves ? ["until", "until", "until"] : []),
		].filter((l) => ok(l) && l !== last);
		if (bag.length) {
			return pick(this.r, bag);
		}
		const spare = V.SPARE.filter(
			(l) => ok(l) && l !== last && !this.links.includes(l),
		);
		return pick(
			this.r,
			spare.length ? spare : V.SPARE.filter((l) => ok(l) && l !== last),
		);
	}
	setup(
		id: V.SetupId,
		names: Record<string, string>[],
		max: number,
		link = "",
		result = "",
	): string {
		if (
			["chapter", "learn.to", "hill.one", "editor.one"].includes(id) ||
			/^last\./.test(id)
		) {
			return this.from(id, V.SETUPS[id], names[0] ?? {}, 99) as string;
		}
		const word = (x: string) => x.replace(/^[~^]/, "").split(" ")[0];
		const all = V.SETUPS[id] as readonly string[];
		const busy = link === "and" || / and /.test(result);
		const fresh = all.filter(
			(x) =>
				word(x) !== link &&
				!(busy && word(x) === "and") &&
				(result || !["and", "but", "then"].includes(word(x))),
		);
		let raws = fresh.length ? fresh : all;
		const on = raws.filter(
			(x) => (x[0] === "~" && this.mine) || (x[0] === "^" && this.bare),
		);
		if (on.length && next(this.r) < 0.6) {
			raws = on;
		} else if (this.mine) {
			raws = raws.filter((x) => !x.startsWith("and i "));
		}
		for (const n of names) {
			for (const xs of raws === fresh ? [raws] : [raws, fresh]) {
				const s = this.from(id, xs, n, max);
				if (s) {
					return s;
				}
			}
		}
		return (
			this.from(id, raws, names[names.length - 1], 0) ??
			(this.from(id, all, names[names.length - 1], 0) as string)
		);
	}
	/** One clause about what came of the last word. */
	result(f: Facts, max: number): string {
		const noun =
			f.kind === "cast"
				? f.said
				: f.kind === "word" && f.on.length === 1 && f.on[0] !== "me"
					? f.on[0] === "place"
						? f.place
						: f.on[0]
					: "";
		const it = (s: string) =>
			noun ? s.replace(new RegExp(`\\bthe ${noun}\\b`, "g"), "it") : s;
		const shape =
			f.link !== "which"
				? it
				: (s: string) => {
						const t = it(s);
						if (!f.near || !noun) {
							return `means ${t}`;
						}
						if (t.startsWith("it ")) {
							return t.slice(3);
						}
						const e =
							/ it$/.test(t) && !/ (and|so|but) /.test(t) ? t.slice(0, -3) : "";
						return e && !e.includes(" it ") ? e : `means ${t}`;
					};
		const likes = (s: string) =>
			f.link === "which"
				? !s.startsWith("means ")
				: f.link === "until"
					? !STANDS.test(s)
					: f.link === "so"
						? !s.includes(" so ")
						: f.link === "and"
							? !s.includes(" and ")
							: true;
		const say = (
			shelf: string,
			raws: readonly string[] | undefined,
			n: Record<string, string>,
			m = max,
		) => (raws ? this.from(shelf, raws, n, m, shape, likes) : null);
		const sure = (
			shelf: string,
			raws: readonly string[],
			n: Record<string, string>,
		) => (say(shelf, raws, n) ?? say(shelf, raws, n, 0)) as string;
		if (f.kind === "path") {
			const i =
				f.off && ["through", "short", "close", "secret"].includes(f.off)
					? undefined
					: f.into;
			if (i && (i.again || !V.ARRIVE[i.place]) && V.LAW[i.place]) {
				return sure("law", V.LAW[i.place], {});
			}
			if (i) {
				return (
					this.from(
						"arrive.in",
						V.ARRIVE[i.place],
						{},
						max + 14,
						shape,
						likes,
					) ?? sure("arrive.in", V.ARRIVE[i.place], {})
				);
			}
			return sure(`off.${f.off ?? "run"}`, V.OFF[f.off ?? "run"], {});
		}
		if (f.kind === "layer") {
			return sure("off.run", V.OFF.run, {});
		}
		if (f.kind === "wall") {
			return sure("walled", V.WALLED, { W: f.said });
		}
		if (f.kind === "learn") {
			return sure("learnt", V.LEARNT[f.said as keyof typeof V.LEARNT], {});
		}
		if (f.kind === "cast") {
			return sure("in", V.NOUN_IN, { N: f.said });
		}
		if (f.kind === "sell") {
			return sure("sold", V.SOLD, { W: f.said });
		}
		if (f.kind === "buy") {
			return sure("bought", V.BOUGHT, { W: f.said });
		}
		if (f.crossed) {
			return say("crossed", V.CROSSED, { N: noun }, 20) as string;
		}
		const main =
			f.met.find((m) => f.on.includes(m.noun)) ?? f.met[f.met.length - 1];
		const after = (m: Met) =>
			m.noun === noun
				? V.SHORT[m.how]
				: V.SHORT[m.how].replace(/\bit\b/, `the ${m.noun}`);
		/** Two things in one breath, if there is breath for it. */
		const two = (a: string) => {
			const b =
				main && main.how !== "gone" && f.link !== "which"
					? `${a} and ${after(main)}`
					: a;
			return b.length <= max + 4 ? b : a;
		};
		const w = WORDS[f.word];
		const p = w && pole(w);
		const chain = f.evs.filter(
			(e) =>
				e.a.who !== "end" &&
				e.a.who !== "me" &&
				e.b?.who !== "end" &&
				e.b?.who !== "me",
		);
		const self = f.evs.find((e) => e.a.who !== "thing" && f.on[0] === e.a.who);
		if (self) {
			const raws = (self.a.who === "end" ? V.END_REACTS : V.ME_REACTS)[self.id];
			if (raws) {
				return sure(`self.${self.a.who}.${self.id}`, raws, {});
			}
		}
		if (chain.length && f.echo) {
			const e = chain.find((x) => !x.b && x.a.noun === f.echo);
			if (e) {
				return shape(`the echo hits the ${f.echo} and ${V.CHAIN_SHORT[e.id]}`);
			}
		}
		if (chain.length) {
			return two(this.chain(chain, max, shape, likes));
		}
		if (main) {
			const n = { N: main.noun, W: main.me || "ready" };
			const forms = [
				...(V.BY[main.noun]?.[main.how] ?? []),
				...V.MEET[main.how],
			].filter(
				(x) =>
					(main.me || !/\bW\b/.test(x)) &&
					(main.noun === noun || /\bN\b/.test(x)),
			);
			const got =
				main.noun === "end"
					? (this.from(
							"meet.end",
							V.LAST[main.how] ?? V.LAST.pass,
							n,
							99,
							shape,
							likes,
						) as string)
					: sure(`meet.${main.how}`, forms.length ? forms : V.MEET.pass, n);
			if (
				main.rubbed &&
				!/ and /.test(got) &&
				(f.lesson || (max > 18 && int(this.r, 3) === 0))
			) {
				const rub = this.from(
					"rubbed",
					V.RUBBED.filter(
						(x) =>
							!x.includes("leaves") ||
							/^(it|the|carries|bites|burns) /.test(got),
					),
					{ W: main.rubbed },
					99,
				);
				if (rub && got.length + rub.length < CLAUSE + 6 - f.link.length) {
					return `${got} ${rub}`;
				}
			}
			return got;
		}
		if (f.turned) {
			return sure(
				`turned.${f.turned}`,
				V.TURNED[f.turned as keyof typeof V.TURNED],
				{ N: f.on[0] },
			);
		}
		if (!p) {
			return "nobody can say why";
		}
		if (f.off && f.off !== "run" && !main) {
			return sure(`off.${f.off}`, V.OFF[f.off], {});
		}
		if (f.on.length > 1) {
			return f.on.includes("me")
				? sure(`all.${p}`, V.ALL[p], {})
				: sure(`both.${p}`, V.BOTH[p], {});
		}
		const who = f.on[0];
		if (f.echo && w && int(this.r, 2) === 0) {
			return shape(`the echo gets the ${f.echo} too`);
		}
		const [name, shelf] =
			who === "place"
				? (["ground", V.GROUND] as const)
				: who === "end"
					? (["end", V.END] as const)
					: who === "me"
						? (["me", V.ME] as const)
						: who === "hill" && !f.behind
							? (["hill", V.HILL] as const)
							: f.behind && !f.quiet
								? f.rubs
									? (["rubs", V.RUBS] as const)
									: (["hold", V.HOLD] as const)
								: (["show", V.SHOW] as const);
		return sure(`${name}.${p}`, shelf[p], {
			N: who === "place" ? f.place : who,
		});
	}
	/** The first thing that happened and the last thing it led to. */
	private chain(
		evs: Ev[],
		max: number,
		shape: (s: string) => string,
		likes: (s: string) => boolean,
	): string {
		// "the lantern chills the harpy" and "the harpy freezes solid" are one
		// event to anybody watching
		const es = evs.filter(
			(e, i) =>
				!(
					e.id === "ice" &&
					evs[i - 1]?.id === "chill" &&
					evs[i - 1].b === e.a
				) || i === 0,
		);
		const first = es[0];
		const weight = (e: Ev) =>
			({
				eat: 5,
				ash: 5,
				mush: 5,
				shatter: 5,
				wake: 3,
				ice: 3,
				melt: 2,
				steam: 2,
				catch: 2,
				chill: 2,
				calm: 2,
			})[e.id] ?? 1;
		const rest = es.slice(1);
		const next = rest.length
			? rest.reduce((a, b) => (weight(b) >= weight(a) ? b : a))
			: null;
		const full = (e: Ev, m: number) => {
			const [shelf, raws, n] = e.b
				? ([
						`chain.${e.id}`,
						V.CHAIN[e.id],
						{ A: e.a.noun, B: e.b.noun },
					] as const)
				: ([`self.${e.id}`, V.CHAIN_SELF[e.id], { A: e.a.noun }] as const);
			return this.from(
				shelf,
				raws,
				n as Record<string, string>,
				m,
				shape,
				likes,
			);
		};
		if (next) {
			const tail = next.b
				? `the ${next.a.noun} ${put(V.CHAIN_SHORT[next.id], { B: next.b.noun })}`
				: next.a === (first.b ?? first.a)
					? V.CHAIN_SHORT[next.id]
					: null;
			const t = tail && (next.id === "steam" ? V.CHAIN_SHORT.steam : tail);
			if (t) {
				const a = full(first, max - t.length - 5);
				if (a) {
					return `${a} and ${t}`;
				}
			}
		}
		const one = next && weight(next) > weight(first) ? next : first;
		return full(one, max) ?? full(one, 30) ?? (full(one, 99) as string);
	}
}
export const placeName = (p: string) => PLACES[p as keyof typeof PLACES].name;

/**
 * The name a story gets in the book: what the end was, and what I was, when it
 * stopped.
 */
export function title(g: Game, won: boolean, last: string): string {
	const e = adjective(g.end);
	const m = adjective(g.me);
	const end = e ? an(`a ${ATTRIBUTE[e] ?? e} end`) : "the usual end";
	return won
		? `${end}${m ? `, and i was ${m}` : ""}`
		: `caught by ${end}${last ? `, just after the ${last}` : ""}`;
}
