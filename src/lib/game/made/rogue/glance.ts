// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What of all that the finds do may be shown. Late in a run one word can set
 * off fifteen answers, and nobody can read fifteen things in a fifth of a
 * second. So a word shows three at most, the ones that matter most, and
 * everything else is one number to be felt as one thing.
 */
import { FINDS } from "./finds";
import type { Told } from "./layer";

/** Things shown for one word. */
export const MOST = 3;
export interface Shown {
	/**
	 * At most three for one word, the first the most important. The same find
	 * doing the same thing twice is one, with the sum.
	 */
	top: Told[];
	/**
	 * The rest: how many there were, and what they came to together, in letters
	 * of lead.
	 */
	rest: { n: number; letters: number };
}
/** What it came to in letters. */
export const letters = (t: Told): number =>
	t.do === "hold" || t.do === "push" || t.do === "pause"
		? t.n
		: t.do === "write"
			? 4 * t.n
			: t.do === "slow"
				? 2700 * t.n
				: 0;
/** `news`: this find has not been seen working before. */
function weight(t: Told, news: boolean): number {
	const own = {
		caught: 200,
		hat: 190,
		taken: 180,
		struck: 170,
		pause: 60,
		lunge: 60,
		write: 24,
		slow: 14,
		twice: 9,
		friend: 8,
		sky: 6,
		safe: 5,
		spare: 3,
		comma: 3,
		deed: 0.5,
		hold: 0,
		push: 0,
	}[t.do];
	return (
		own +
		Math.abs(letters(t)) +
		(news && t.by && t.do !== "deed" ? 40 : 0) +
		(t.by && FINDS[t.by]?.rarity === "turn" ? 4 : 0)
	);
}
/** Something that must be seen, whatever else goes on. */
const must = (t: Told) => weight(t, false) >= 100;
/** Plain data: it is saved with the rest. */
export interface Glance {
	/** Not looked at yet, each with the word it came from. */
	wait: { t: Told; w: number }[];
	word: number;
	/**
	 * The last word is over: whatever comes now still belongs to it, and nothing
	 * more will.
	 */
	over: boolean;
	left: number;
	at: number;
	seen: string[];
}
export const newGlance = (): Glance => ({
	wait: [],
	word: 0,
	over: false,
	left: MOST,
	at: 0,
	seen: [],
});
/** A good key. The first letter after a space begins the next word. */
export function key(g: Glance, space: boolean): void {
	if (space) {
		g.over = true;
	} else if (g.over) {
		g.over = false;
		g.word++;
	}
}
export function add(g: Glance, t: Told): void {
	g.wait.push({ t: { ...t }, w: g.word });
}
/**
 * Everything since it was last asked, sorted into what to show and what to
 * feel.
 */
export function look(g: Glance): Shown {
	const out: Shown = { top: [], rest: { n: 0, letters: 0 } };
	const all = g.wait;
	g.wait = [];
	for (const w of [...new Set(all.map((x) => x.w))]) {
		if (w !== g.at) {
			g.at = w;
			g.left = MOST;
		}
		const one: Told[] = [];
		for (const { t } of all.filter((x) => x.w === w)) {
			const same =
				"n" in t && t.do !== "caught"
					? one.find((x) => x.do === t.do && x.by === t.by)
					: undefined;
			if (same && "n" in same && "n" in t) {
				same.n += t.n;
			} else {
				one.push(t);
			}
		}
		// in the middle of a word the last place is kept, in case something greater
		// comes at its end
		const done = w < g.word || g.over;
		const sorted = one
			.map((t, i) => ({ t, i, v: weight(t, !!t.by && !g.seen.includes(t.by)) }))
			.sort((a, b) => b.v - a.v || a.i - b.i);
		for (const { t } of sorted) {
			if (g.left > (done || must(t) ? 0 : 1)) {
				g.left--;
				out.top.push(t);
				if (t.by && !g.seen.includes(t.by)) {
					g.seen.push(t.by);
				}
			} else {
				out.rest.n++;
				out.rest.letters += letters(t);
			}
		}
	}
	return out;
}
