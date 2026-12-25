/** Everything a player may type in a gap, given the words dealt and the upgrades learnt. Upgrades work in two places in the road:
 * a first option stands where the words stand, and a further option goes on after a word instead of riding on.
 * No word starts with n, r, j, s, q or o, so one letter always tells an upgrade's first option from a word. */
import { AXES, NOUNS, type Say, WORD_LIST, WORDS, wordFor } from "./content";
import type { Hit, Option, UpId } from "./upgrades";
import { findThing, opposite, staleWords, type World } from "./world-state";

/** All that the options depend on. */
export interface Question {
	/** Who the word will be said of. */
	on: string[];
	/** The words dealt. */
	words: string[];
	upgrades: readonly UpId[];
	/** The thing after this one on the road. */
	next: string | null;
	/** Everyone else on the road. */
	others: string[];
	/** Of those, the ones it is not like already. */
	unlike: string[];
	/** Everyone in the world, so that a rhyme never makes a second one. */
	taken: string[];
	lastWord: string;
	nextWordIsStrong: boolean;
	/** Words that would be no news of the first thing. */
	stale: string[];
	staleOfNext: string[];
	sold: string[];
	bought: string;
}

export function questionOf(
	world: World,
	on: string[],
	words: string[],
	friends: readonly { noun: string }[],
): Question {
	const { things } = world;
	const main = on[0];
	const index = things.findIndex((it) => it.noun === main);
	const beside =
		index < 0 ? undefined : (things[index + 1] ?? things[index - 1]);
	const next =
		beside && !on.includes(beside.noun) && beside.noun !== "editor"
			? beside.noun
			: null;
	const others = things.filter((it) => !on.includes(it.noun));
	const mainThing = findThing(world, main);
	return {
		on,
		words,
		upgrades: world.upgrades,
		next,
		others: others.map((it) => it.noun),
		unlike: others
			.filter((it) => AXES.some((axis) => it[axis] !== mainThing?.[axis]))
			.map((it) => it.noun),
		taken: [
			...things.map((it) => it.noun),
			world.mail?.noun ?? "",
			...friends.map((friend) => friend.noun),
		],
		lastWord: world.lastWord,
		nextWordIsStrong: world.nextWordIsStrong,
		stale: staleWords(world, main),
		staleOfNext: next ? staleWords(world, next) : [],
		sold: world.soldWords,
		bought: world.boughtWord,
	};
}

/** One letter tells them apart: the first of each letter is kept. */
export const distinctByLetter = (texts: string[]): string[] =>
	texts.filter(
		(text, i) => texts.findIndex((other) => other[0] === text[0]) === i,
	);

/** Whether the question is about one ordinary thing, not me, the end or several at once. */
const isAboutOneThing = ({ on }: Question): boolean =>
	on.length === 1 && on[0] !== "end" && on[0] !== "me";

interface Offered {
	word: string;
	/** The upgrade that added it to those dealt. */
	up?: UpId;
}

function offeredWords(question: Question): Offered[] {
	const { on, upgrades, lastWord, bought, stale, sold } = question;
	const offered: Offered[] = question.words.map((word) => ({ word }));
	const add = (word: string, up?: UpId) => {
		const isThere = offered.some((other) => other.word === word);
		if (!isThere && !stale.includes(word) && !sold.includes(word)) {
			offered.push({ word, up });
		}
	};
	if (bought) {
		add(bought);
	}
	if (upgrades.includes("pocket") && lastWord) {
		add(lastWord, "pocket");
	}
	if (isAboutOneThing(question)) {
		const noun = on[0];
		if (upgrades.includes("alike")) {
			for (const word of WORD_LIST.filter((w) => w[0] === noun[0])) {
				add(word, "alike");
			}
		}
		if (upgrades.includes("borrow")) {
			for (const word of WORD_LIST.filter((w) => noun.includes(w[0]))) {
				add(word, "borrow");
			}
		}
	}
	return offered;
}

function wordOption(
	question: Question,
	word: string,
	on: string[],
	{ negated = false, up }: { negated?: boolean; up?: UpId } = {},
): Option {
	const { nextWordIsStrong, upgrades } = question;
	const say: Say = negated ? opposite(WORDS[word]) : WORDS[word];
	const alliterates =
		upgrades.includes("alike") &&
		isAboutOneThing(question) &&
		on === question.on &&
		word[0] === question.on[0][0];
	const credited =
		up ?? (alliterates && !nextWordIsStrong ? "alike" : undefined);
	return {
		text: word,
		word: wordFor(say),
		...(credited ? { up: credited } : {}),
		hits: on.map((to) => ({
			to,
			say,
			times: nextWordIsStrong || alliterates ? 2 : 1,
			...(nextWordIsStrong ? { stays: true } : {}),
		})),
		...(upgrades.includes("long") && word.length > 4
			? { holds: 2 * (word.length - 4) }
			: {}),
	};
}

/** Everything that fits this gap. The plain words come first, in the order they were dealt. */
export function firstOptions(question: Question): Option[] {
	const { on, upgrades } = question;
	const offered = offeredWords(question);
	const options = offered.map(({ word, up }) =>
		wordOption(question, word, on, { up }),
	);
	if (upgrades.includes("not")) {
		const news = offered.filter(
			({ word }) => !question.stale.includes(wordFor(opposite(WORDS[word]))),
		);
		if (news.length) {
			options.push({
				text: "not",
				up: "not",
				hits: [],
				followedBy: news.map(({ word }) =>
					wordOption(question, word, on, { negated: true }),
				),
			});
		}
	}
	if (isAboutOneThing(question)) {
		options.push(...thingOptions(question));
	}
	return options;
}

/** Upgrades that only make sense of one ordinary thing. */
function thingOptions(question: Question): Option[] {
	const { upgrades, unlike, others, next } = question;
	const noun = question.on[0];
	const options: Option[] = [];
	const rhyme = NOUNS[noun]?.rhyme;
	if (upgrades.includes("rhyme") && rhyme && !question.taken.includes(rhyme)) {
		options.push({
			text: `really a ${rhyme}`,
			up: "rhyme",
			hits: [{ to: noun, become: rhyme }],
		});
	}
	const chooseThing = (
		text: string,
		up: UpId,
		nouns: string[],
		hit: (other: string) => Hit,
	) => {
		options.push({
			text,
			up,
			hits: [],
			followedBy: distinctByLetter(nouns).map((other) => ({
				text: other,
				up,
				hits: [hit(other)],
			})),
		});
	};
	if (upgrades.includes("like") && unlike.length) {
		chooseThing("just like the", "like", unlike, (like) => ({
			to: noun,
			like,
		}));
	}
	if (upgrades.includes("swap") && others.length) {
		chooseThing("swapped with the", "swap", others, (swap) => ({
			to: noun,
			swap,
		}));
	}
	if (upgrades.includes("hush") && !question.nextWordIsStrong) {
		options.push({ text: "quite itself", up: "hush", hits: [{ hush: noun }] });
	}
	if (upgrades.includes("aside") && next) {
		const words = question.words.filter(
			(word) => !question.staleOfNext.includes(word),
		);
		if (words.length) {
			options.push({
				text: `okay but the ${next} is`,
				up: "aside",
				hits: [],
				followedBy: words.map((word) => wordOption(question, word, [next])),
			});
		}
	}
	return options;
}

export interface Said {
	word: string;
	/** What was typed: the same, unless "not" came before it. */
	typed: string;
	on: string[];
	/** Upgrades already used in this gap. Each may be used once. */
	used: UpId[];
}

/** Ways to go on after a word instead of riding on. */
export function furtherOptions(question: Question, said: Said): Option[] {
	const { next, nextWordIsStrong } = question;
	const { word, typed, on, used } = said;
	const say = WORDS[word];
	if (!say) {
		return [];
	}
	const can = (up: UpId) =>
		question.upgrades.includes(up) && !used.includes(up);
	const hit = (to: string): Hit => ({ to, say, times: 1 });
	const options: Option[] = [];
	if (can("again") && !used.includes("alike") && !nextWordIsStrong) {
		options.push({ text: typed, word, up: "again", hits: on.map(hit) });
	}
	if (can("both") && next && !on.includes(next)) {
		options.push({
			text: `so is the ${next}`,
			word,
			up: "both",
			hits: [hit(next)],
		});
	}
	if (can("me") && !on.includes("me")) {
		options.push({ text: "as am i", word, up: "me", hits: [hit("me")] });
	}
	if (can("stay") && !nextWordIsStrong) {
		options.push({
			text: "for good",
			word,
			up: "stay",
			hits: on.map((to) => ({ to, say, times: 0, stays: true })),
		});
	}
	if (can("small") && typed.length <= 4) {
		const words = question.words.filter(
			(other) => other !== typed && WORDS[other][0] !== say[0],
		);
		if (words.length) {
			options.push({
				text: "yet",
				up: "small",
				hits: [],
				followedBy: words.map((other) => ({
					text: other,
					word: other,
					up: "small",
					hits: on.map((to) => ({ to, say: WORDS[other], times: 1 })),
				})),
			});
		}
	}
	return options.filter(
		(option, i) =>
			options.findIndex((other) => other.text[0] === option.text[0]) === i,
	);
}
