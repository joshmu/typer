// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Which words a gap offers. One that helps, one that hurts, and one in between,
 * so that reading them always matters.
 */
import { NOUNS, type Say, WORD_LIST, WORDS } from "./content";
import { ahead, clone, find, type Game, lead, stale, step } from "./game";
import { pick, type Seed, shuffle } from "./rnd";
import {
	chew,
	devours,
	force,
	haste,
	meet,
	NUM,
	stuns,
	trait,
	wear,
} from "./world";

/**
 * How a position looks to someone who knows every rule: letters won and lost on
 * the way through what is there.
 */
export function outlook(g: Game): number {
	const N = NUM;
	const me = { ...g.me };
	let v = Math.min(g.cap, lead(g)) + g.stun;
	let keep = g.meKeeps;
	const off = g.off;
	for (const t of ahead(g)) {
		const was = { ...me };
		const m = meet(t, me, off);
		v += m.letters;
		if (keep && !m.evs.length) {
			keep--;
			Object.assign(me, was);
		} else {
			keep = t.stays ? 1 : 0;
		}
	}
	const end = { ...g.end };
	let w = 1;
	v += (1 - haste(end)) * 60;
	let keeps = g.endKeeps;
	const wears = !off.includes("after");
	g.row.forEach((t, i) => {
		if (NOUNS[t.noun].leaves) {
			return;
		}
		if (!off.includes("eaten") && devours(t, end)) {
			v += w * N.sBurst;
			wear(end, null);
			w *= 0.8;
			return;
		}
		v += w * chew(t, end, off) * (i === 0 && g.met ? 1 - g.eaten : 1);
		if (!wears) {
			return;
		}
		const was = { ...end };
		const evs = wear(end, trait(t), off, false, force(t));
		v += w * stuns(evs);
		if (keeps && !evs.length) {
			keeps--;
			Object.assign(end, was);
		} else {
			keeps = t.stays ? 1 : 0;
		}
		v += w * (1 - haste(end)) * 60;
		w *= 0.8;
	});
	return v;
}
export const after = (g: Game, on: string[], say: Say, times = 1): number => {
	const c = clone(g);
	step(c, { do: "say", hits: on.map((to) => ({ to, say, times })) });
	return outlook(c);
};

export interface Ask {
	on: string[];
	n: number;
	/** The end picks these. */
	red?: string[] | true;
	/** Good words offered lately. */
	bests: string[];
	/** Nothing said here sticks. */
	undone?: boolean;
}
export function deal(
	g: Game,
	a: Ask,
	r: Seed,
): { words: string[]; best: string } {
	const vs = a.on.map((k) => find(g, k));
	const news = shuffle(r, WORD_LIST).filter(
		(w) => !g.sold.includes(w) && vs.some((v) => v && !stale(v, w)),
	);
	if (a.undone) {
		return { words: news.slice(0, a.n), best: "" };
	}
	const now = outlook(g);
	const every = news.map((w) => ({ w, v: after(g, a.on, WORDS[w]) }));
	const felt = every.filter((o) => Math.abs(o.v - now) > 0.75);
	const all = (felt.length >= a.n ? felt : every).sort((x, y) => y.v - x.v);
	if (a.red) {
		const mine =
			a.red === true
				? all
				: [...all.filter((o) => (a.red as string[]).includes(o.w)), ...all];
		const low = shuffle(
			r,
			a.red === true ? all.slice(-5) : mine.slice(0, a.n),
		).slice(0, a.n);
		return { words: low.map((o) => o.w), best: "" };
	}
	const top = all.slice(0, 5);
	const fresh = top.filter((o) => !a.bests.includes(o.w));
	const good = pick(r, fresh.length ? fresh : top);
	const rest = all.filter((o) => o !== good);
	if (!rest.length) {
		return { words: good ? [good.w] : [], best: good?.w ?? "" };
	}
	const bad = pick(r, rest.slice(-4));
	const mid = rest.filter((o) => o !== bad);
	const out = [good, bad];
	if (a.n > 2) {
		for (const o of shuffle(r, mid).slice(0, a.n - 2)) {
			out.push(o);
		}
	}
	return { words: shuffle(r, out).map((o) => o.w), best: good.w };
}
