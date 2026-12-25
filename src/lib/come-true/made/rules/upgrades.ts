// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Sixteen ways to change what can be typed. None adds a number to a number:
 * each opens sentences that were not there before. They work on two places in
 * the road. A HEAD stands where the words stand. A TAIL goes on after a word
 * instead of riding on. No word starts with n, r, j, s, q or o, so heads can
 * always be told apart from words by one letter.
 */
import { NOUNS, type Say, WORD_LIST, WORDS, wordFor } from "./content";

/** One thing a sentence does. `to` is a noun, "end" or "me". */
export type Hit =
	| {
			to: string;
			say: Say;
			/** Said twice, it is truer. */
			times: number;
			/** Outlasts the next thing to rub off. */
			stays?: boolean;
	  }
	| { to: string; become: string }
	| { to: string; like: string }
	| { to: string; swap: string }
	| { hush: string };
export type UpId =
	| "not"
	| "again"
	| "both"
	| "me"
	| "pocket"
	| "borrow"
	| "rhyme"
	| "like"
	| "swap"
	| "aside"
	| "hush"
	| "alike"
	| "small"
	| "long"
	| "clean"
	| "stay";
export interface Upgrade {
	/** How it is said in the road, after "from now on i may". */
	say: string;
	/** One line of plain help. */
	text: string;
	/** What the player types. */
	shows: string;
	/** The run it is first offered in. */
	run: number;
}
export const UPGRADES: Record<UpId, Upgrade> = {
	not: {
		say: "say not",
		text: "Type not before a word. It comes true the other way round.",
		shows: "the whale is not wet",
		run: 1,
	},
	again: {
		say: "repeat myself",
		text: "Type a word a second time and it is twice as true.",
		shows: "the whale is wet wet",
		run: 1,
	},
	both: {
		say: "speak for two",
		text: "Go on, and it is true of the next thing too.",
		shows: "the whale is wet so is the hornet",
		run: 1,
	},
	pocket: {
		say: "keep a word",
		text: "The last word you used is always on offer again.",
		shows: "wet, and later wet",
		run: 1,
	},
	clean: {
		say: "earn a fourth word",
		text: "No wrong key since the last gap, and you are offered one more word.",
		shows: "four words instead of three",
		run: 1,
	},
	long: {
		say: "use long words",
		text: "The end has to read it too. Every letter past the fourth holds it still.",
		shows: "the whale is enormous",
		run: 1,
	},
	me: {
		say: "include myself",
		text: "Go on, and it is true of you too.",
		shows: "the whale is iron as am i",
		run: 2,
	},
	small: {
		say: "use two small words",
		text: "After a word of four letters or fewer, say another.",
		shows: "the whale is tiny yet wet",
		run: 2,
	},
	stay: {
		say: "mean it for good",
		text: "Say for good, and it outlasts whatever rubs off next.",
		shows: "the end is frozen for good",
		run: 2,
	},
	alike: {
		say: "alliterate",
		text: "A word that starts like its thing always fits, and is twice as true.",
		shows: "the whale is wet",
		run: 3,
	},
	borrow: {
		say: "borrow a letter",
		text: "Any word that starts with a letter in its name will fit.",
		shows: "a lantern may be loud, asleep, tiny or enormous",
		run: 3,
	},
	hush: {
		say: "leave it be",
		text: "Say a thing is quite itself. The next word is twice as true and stays.",
		shows: "the whale is quite itself",
		run: 3,
	},
	aside: {
		say: "change the subject",
		text: "Say your word of the next thing instead.",
		shows: "the whale is okay but the hornet is wet",
		run: 3,
	},
	rhyme: {
		say: "see through masks",
		text: "Say what a thing really is, and it becomes that.",
		shows: "the whale is really a slime",
		run: 4,
	},
	like: {
		say: "just compare things",
		text: "Say it is like another thing, and it is, in every way.",
		shows: "the whale is just like the hornet",
		run: 4,
	},
	swap: {
		say: "trade places",
		text: "Say it swapped with another thing. They trade places on the road.",
		shows: "the whale is swapped with the hornet",
		run: 4,
	},
};
export const UP_LIST = Object.keys(UPGRADES) as UpId[];

/**
 * One thing the rider may type next. Choosing it does `hits` at once; `then` is
 * what may follow it.
 */
export interface Option {
	text: string;
	/** The word it makes true, if it is one. */
	word?: string;
	up?: UpId;
	hits: Hit[];
	then?: Option[];
	/** The end stands still this many letters while it reads. */
	holds?: number;
}
export interface Gap {
	on: string[];
	words: string[];
	ups: readonly UpId[];
	/** The thing after this one on the road. */
	next: string | null;
	/** Everyone else on the road. */
	others: string[];
	/** And of those, the ones it is not like already. */
	likes: string[];
	/** Everyone in the world, so a rhyme never makes a second one. */
	taken: string[];
	pocket: string;
	hushed: boolean;
	/** Words that would be no news of the first thing. */
	stale: string[];
	staleNext: string[];
	sold: string[];
	bought: string;
}

const flip = ([a, d]: Say): Say => [a, -d as 1 | -1];
/**
 * Everything that fits this gap. The plain words come first, in the order they
 * were dealt.
 */
export function heads(g: Gap): Option[] {
	const has = (u: UpId) => g.ups.includes(u);
	const who = g.on[0];
	const thing =
		who !== "end" && who !== "me" && who !== "place" && g.on.length === 1;
	const words = g.words.map((w) => ({ w, up: undefined as UpId | undefined }));
	const more = (w: string, up?: UpId) => {
		if (
			!words.some((x) => x.w === w) &&
			!g.stale.includes(w) &&
			!g.sold.includes(w)
		) {
			words.push({ w, up });
		}
	};
	if (g.bought) {
		more(g.bought);
	}
	if (has("pocket") && g.pocket) {
		more(g.pocket, "pocket");
	}
	if (thing && has("alike")) {
		for (const w of WORD_LIST) {
			if (w[0] === who[0]) {
				more(w, "alike");
			}
		}
	}
	if (thing && has("borrow")) {
		for (const w of WORD_LIST) {
			if (who.includes(w[0])) {
				more(w, "borrow");
			}
		}
	}
	const say = (w: string, on: string[], turn = false, up?: UpId): Option => {
		const s = turn ? flip(WORDS[w]) : WORDS[w];
		const twice =
			g.hushed || (has("alike") && thing && on === g.on && w[0] === who[0]);
		const used = up ?? (twice && !g.hushed ? "alike" : undefined);
		return {
			text: w,
			word: wordFor(s),
			...(used ? { up: used } : {}),
			hits: on.map((to) => ({
				to,
				say: s,
				times: twice ? 2 : 1,
				...(g.hushed ? { stays: true } : {}),
			})),
			...(has("long") && w.length > 4 ? { holds: 2 * (w.length - 4) } : {}),
		};
	};
	const out = words.map((x) => say(x.w, g.on, false, x.up));
	if (has("not")) {
		const some = words.filter(
			(x) => !g.stale.includes(wordFor(flip(WORDS[x.w]))),
		);
		if (some.length) {
			out.push({
				text: "not",
				up: "not",
				hits: [],
				then: some.map((x) => say(x.w, g.on, true)),
			});
		}
	}
	if (!thing) {
		return out;
	}
	const rhyme = NOUNS[who]?.rhyme;
	if (has("rhyme") && rhyme && !g.taken.includes(rhyme)) {
		out.push({
			text: `really a ${rhyme}`,
			up: "rhyme",
			hits: [{ to: who, become: rhyme }],
		});
	}
	if (has("like") && g.likes.length) {
		out.push({
			text: "just like the",
			up: "like",
			hits: [],
			then: apart(g.likes).map((t) => ({
				text: t,
				up: "like",
				hits: [{ to: who, like: t }],
			})),
		});
	}
	if (has("swap") && g.others.length) {
		out.push({
			text: "swapped with the",
			up: "swap",
			hits: [],
			then: apart(g.others).map((t) => ({
				text: t,
				up: "swap",
				hits: [{ to: who, swap: t }],
			})),
		});
	}
	if (has("hush") && !g.hushed) {
		out.push({ text: "quite itself", up: "hush", hits: [{ hush: who }] });
	}
	const next = g.next;
	if (has("aside") && next) {
		const ws = g.words.filter((w) => !g.staleNext.includes(w));
		if (ws.length) {
			out.push({
				text: `okay but the ${next} is`,
				up: "aside",
				hits: [],
				then: ws.map((w) => say(w, [next])),
			});
		}
	}
	return out;
}
/** Ways to go on after a word. Each may be used once in a gap. */
export function tails(
	g: Gap,
	said: { word: string; typed: string; on: string[]; used: UpId[] },
): Option[] {
	const can = (u: UpId) => g.ups.includes(u) && !said.used.includes(u);
	const s = WORDS[said.word];
	const out: Option[] = [];
	if (!s) {
		return out;
	}
	const hit = (to: string): Hit => ({ to, say: s, times: 1 });
	if (can("again") && !said.used.includes("alike") && !g.hushed) {
		out.push({
			text: said.typed,
			word: said.word,
			up: "again",
			hits: said.on.map(hit),
		});
	}
	if (can("both") && g.next && !said.on.includes(g.next)) {
		out.push({
			text: `so is the ${g.next}`,
			word: said.word,
			up: "both",
			hits: [hit(g.next)],
		});
	}
	if (can("me") && !said.on.includes("me")) {
		out.push({ text: "as am i", word: said.word, up: "me", hits: [hit("me")] });
	}
	if (can("stay") && !g.hushed) {
		out.push({
			text: "for good",
			word: said.word,
			up: "stay",
			hits: said.on.map((to) => ({ to, say: s, times: 0, stays: true })),
		});
	}
	if (can("small") && said.typed.length <= 4) {
		const ws = g.words.filter((w) => w !== said.typed && WORDS[w][0] !== s[0]);
		if (ws.length) {
			out.push({
				text: "yet",
				up: "small",
				hits: [],
				then: ws.map((w) => ({
					text: w,
					word: w,
					up: "small",
					hits: said.on.map((to) => ({ to, say: WORDS[w], times: 1 })),
				})),
			});
		}
	}
	return out.filter(
		(o, i) => out.findIndex((x) => x.text[0] === o.text[0]) === i,
	);
}
/** One letter tells them apart. */
const apart = (xs: string[]) =>
	xs.filter((x, i) => xs.findIndex((y) => y[0] === x[0]) === i);
