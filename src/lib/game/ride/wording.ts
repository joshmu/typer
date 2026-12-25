/** Small pieces of language: names for things as they are now, and what the shape of a clause allows next to it. */
import { NOUNS, wordFor } from "./content";
import { type Thing, trait } from "./world";
import type { World } from "./world-state";

/** The most letters between two choices, the choice itself left out, and in one clause. Nearly always kept: a few long ones are worth it. */
export const LONGEST_LINE = 56;
export const LONGEST_CLAUSE = 33;

const withAn = (text: string) => text.replace(/\ba (?=[aeiou])/g, "an ");

/** Words that change in front of a noun. */
const ATTRIBUTIVE: Record<string, string> = { asleep: "sleeping" };
const beforeNoun = (word: string) => ATTRIBUTIVE[word] ?? word;

/** What is true of a thing that would not be true of any old one, or "". */
export function adjective(of: Thing): string {
	if (of.who !== "thing") {
		const worn = trait(of);
		return worn ? wordFor(worn) : "";
	}
	const now = of[of.mark];
	const ordinarily = NOUNS[of.noun][of.mark];
	return now && Math.sign(now) !== Math.sign(ordinarily)
		? wordFor([of.mark, now > 0 ? 1 : -1])
		: "";
}

/** "frozen wolf", or only "wolf". */
export function nameOf(it: Thing): string {
	const word = adjective(it);
	return word ? `${beforeNoun(word)} ${it.noun}` : it.noun;
}

/** Puts names in a line of `voice.ts`, where N, M, A, B and W stand for them. */
export const fillIn = (line: string, names: Record<string, string>): string =>
	withAn(line.replace(/\b[NMABW]\b/g, (letter) => names[letter] ?? letter));

/** Words that start a new subject, so that what follows is not something I did. */
const SUBJECT =
	/^(the|a|an|it|they|we|my|nobody|everybody|everyone|there|some|that|birds|moths|dogs|windows|so) /;

/** Whether the last thing that happened is something I did, so that "and leave it" can follow. */
export function endsWithMyDoing(result: string): boolean {
	let mine = false;
	const clauses = result.replace(/^means /, "").split(/ (?:and|but|so|until) /);
	for (const clause of clauses) {
		mine = clause.startsWith("i ") || (mine && !SUBJECT.test(`${clause} `));
	}
	return mine;
}

/** Whether it is nothing but movement, so that "into a wolf" can follow. */
export const isPlainMovement = (result: string): boolean =>
	/^(means )?i (hop|step|leap|slide|skate|tiptoe|creep|walk|rip|edge|squeeze)( right)? (over|past|across|through)( it| the \w+)?$/.test(
		result,
	);

/** Whether a setup ends on the thing itself, as "a N that is" and "i leave the N" do, so that "which" can follow. */
export const endsOnTheThing = (setup: string): boolean =>
	/( that is|(leave|leaving|call|calling)( it| the \w+| behind me)?)$/.test(
		setup,
	);

/** Being so is not an event, and "until" wants an event. */
export const isStateOfAffairs = (result: string): boolean =>
	/^(so much|i knew|the view|nobody|the \w+|it|my \w+|there) (is|has|comes|gets|was|will|cannot|would|never|needs|takes) /.test(
		result,
	);

/** The name a story gets in the book: what the end was, and what I was, when it stopped. */
export function titleOf(world: World, won: boolean, lastMet: string): string {
	const endWord = adjective(world.end);
	const myWord = adjective(world.me);
	const end = endWord
		? withAn(`a ${beforeNoun(endWord)} end`)
		: "the usual end";
	return won
		? `${end}${myWord ? `, and i was ${myWord}` : ""}`
		: `caught by ${end}${lastMet ? `, just after the ${lastMet}` : ""}`;
}
