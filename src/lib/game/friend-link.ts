import type { State } from "./contract";
import { NOUNS, WORD_LIST } from "./made/rules/content";
import type { FriendPage } from "./made/rules/ride";
import { type Thing, thing } from "./made/rules/world";

/** A link carries at most this many of each, whatever somebody writes in it. */
const MOST_THINGS = 2;
const MOST_WORDS = 5;
const AXES = ["size", "heat", "water", "noise", "heart", "body"] as const;

/**
 * A page for a friend as a short text for an address: who waits in it, each as
 * its six numbers and which of them changed last, and the words the end will
 * use: "wolf.0.2.0.0.-1.0.1~iron". Solid ice has one more number, the body it
 * had before it froze.
 */
export function writeFriendPage(page: FriendPage): string {
	const things = page.things
		.slice(-MOST_THINGS)
		.map((t) =>
			[
				t.noun,
				...AXES.map((axis) => t[axis]),
				AXES.indexOf(t.mark as (typeof AXES)[number]),
				...(t.thaws === undefined ? [] : [t.thaws]),
			].join("."),
		);
	return [...things, ...page.words.slice(-MOST_WORDS)].join("~");
}

/**
 * Reads one back, or null. It comes from outside, so nothing is trusted: only
 * known things and words, and numbers that a thing can have.
 */
export function readFriendPage(text: string): FriendPage | null {
	const things: Thing[] = [];
	const words: string[] = [];
	for (const part of text.split("~").slice(0, MOST_THINGS + MOST_WORDS)) {
		const [name, ...numbers] = part.split(".");
		if (!numbers.length) {
			if (WORD_LIST.includes(name) && !words.includes(name)) words.push(name);
			continue;
		}
		if (!Object.hasOwn(NOUNS, name) || NOUNS[name].fixed) continue;
		if (things.length >= MOST_THINGS || things.some((t) => t.noun === name)) {
			continue;
		}
		const state = readState(numbers.slice(0, AXES.length));
		const mark = AXES[Number(numbers[AXES.length])];
		const thaws = numbers.at(AXES.length + 1);
		if (!state || !mark || (thaws && !isPossible(thaws, "body"))) continue;
		things.push({
			...thing(name),
			...state,
			mark,
			...(thaws ? { thaws: Number(thaws) } : {}),
		});
	}
	return things.length ? { things, words } : null;
}

function readState(numbers: string[]): State | null {
	if (numbers.length !== AXES.length) return null;
	if (!numbers.every((text, i) => isPossible(text, AXES[i]))) return null;
	const [size, heat, water, noise, heart, body] = numbers.map(Number);
	return { size, heat, water, noise, heart, body };
}

function isPossible(text: string, axis: keyof State): boolean {
	const value = Number(text);
	const most = axis === "size" ? 3 : 2;
	return /^-?\d$/.test(text) && value >= -2 && value <= most;
}
