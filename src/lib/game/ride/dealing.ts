/** Which words a gap offers: one that helps, one that hurts, and one in between, so that reading them always matters. */
import { NOUNS, type Say, WORD_LIST, WORDS } from "./content";
import { chew, haste, stuns } from "./holding";
import { meet } from "./meeting";
import { applyMove } from "./moves";
import { pick, type Random, shuffle } from "./random";
import { SWALLOWED } from "./tuning";
import { devours, force, trait, wear } from "./world";
import {
	cloneWorld,
	findThing,
	isStale,
	leadOf,
	thingsAhead,
	type World,
} from "./world-state";

/** Letters that the end's speed is worth: roughly how long it wears one word. */
const LETTERS_AT_SPEED = 60;
/** Each thing further along the road is less likely to matter before the ride ends. */
const FURTHER_ALONG = 0.8;

/** How a position looks to someone who knows every rule: letters won and lost on the way through what is there. */
export function outlook(world: World): number {
	const start = Math.min(world.maxLead, leadOf(world)) + world.endStandsStill;
	return addWhatHoldsTheEnd(world, addWhatIMeet(world, start));
}

function addWhatIMeet(world: World, start: number): number {
	const { untaught } = world;
	const me = { ...world.me };
	let value = start;
	let outlasts = world.myWordOutlasts;
	for (const it of thingsAhead(world)) {
		const before = { ...me };
		const meeting = meet(it, me, untaught);
		value += meeting.letters;
		if (outlasts && !meeting.reactions.length) {
			outlasts--;
			Object.assign(me, before);
		} else {
			outlasts = it.stays ? 1 : 0;
		}
	}
	return value;
}

function addWhatHoldsTheEnd(world: World, start: number): number {
	const { untaught } = world;
	const end = { ...world.end };
	const takesAfterFood = !untaught.includes("after");
	let value = start + (1 - haste(end)) * LETTERS_AT_SPEED;
	let weight = 1;
	let outlasts = world.endWordOutlasts;
	for (const [i, it] of world.things.entries()) {
		if (NOUNS[it.noun].leaves) {
			continue;
		}
		if (!untaught.includes("eaten") && devours(it, end)) {
			value += weight * SWALLOWED;
			wear(end, null);
			weight *= FURTHER_ALONG;
			continue;
		}
		const uneaten = i === 0 && world.passed ? 1 - world.eaten : 1;
		value += weight * chew(it, end, untaught) * uneaten;
		if (!takesAfterFood) {
			continue;
		}
		const before = { ...end };
		const reactions = wear(end, trait(it), untaught, { times: force(it) });
		value += weight * stuns(reactions);
		if (outlasts && !reactions.length) {
			outlasts--;
			Object.assign(end, before);
		} else {
			outlasts = it.stays ? 1 : 0;
		}
		value += weight * (1 - haste(end)) * LETTERS_AT_SPEED;
		weight *= FURTHER_ALONG;
	}
	return value;
}

/** How it would look once this was said. */
export function outlookAfter(world: World, on: string[], say: Say): number {
	const trial = cloneWorld(world);
	applyMove(trial, {
		do: "say",
		hits: on.map((to) => ({ to, say, times: 1 })),
	});
	return outlook(trial);
}

export interface DealRequest {
	/** Who the word will be said of. */
	on: string[];
	/** How many words. */
	count: number;
	/** The end picks these: words it would like, or a friend's own words. */
	red?: string[] | true;
	/** Good words offered lately, to be offered something else. */
	recentBest: string[];
	/** Nothing said here sticks, so any words will do. */
	undone?: boolean;
}
export interface Deal {
	words: string[];
	/** The one that helps, or "". */
	best: string;
}
interface Valued {
	word: string;
	value: number;
}

/** A word that changes the outlook by less than this many letters is not felt. */
const FELT = 0.75;
/** The good word is one of this many best, the bad one of this many worst. */
const GOOD_ENOUGH = 5;
const BAD_ENOUGH = 4;
/** The end's own words are drawn from this many worst. */
const RED_ENOUGH = 5;

export function dealWords(
	world: World,
	request: DealRequest,
	random: Random,
): Deal {
	const { on, count } = request;
	const targets = on.map((name) => findThing(world, name));
	const news = shuffle(random, WORD_LIST).filter(
		(word) =>
			!world.soldWords.includes(word) &&
			targets.some((target) => target && !isStale(target, word)),
	);
	if (request.undone) {
		return { words: news.slice(0, count), best: "" };
	}
	const now = outlook(world);
	const every = news.map((word) => ({
		word,
		value: outlookAfter(world, on, WORDS[word]),
	}));
	const felt = every.filter(({ value }) => Math.abs(value - now) > FELT);
	const bestFirst = (felt.length >= count ? felt : every).sort(
		(a, b) => b.value - a.value,
	);
	return request.red
		? dealRed(bestFirst, request.red, count, random)
		: dealPlain(bestFirst, request, random);
}

function dealRed(
	bestFirst: Valued[],
	red: string[] | true,
	count: number,
	random: Random,
): Deal {
	const from =
		red === true
			? bestFirst.slice(-RED_ENOUGH)
			: [
					...bestFirst.filter(({ word }) => red.includes(word)),
					...bestFirst,
				].slice(0, count);
	const chosen = shuffle(random, from).slice(0, count);
	return { words: chosen.map(({ word }) => word), best: "" };
}

function dealPlain(
	bestFirst: Valued[],
	{ count, recentBest }: DealRequest,
	random: Random,
): Deal {
	const top = bestFirst.slice(0, GOOD_ENOUGH);
	const fresh = top.filter(({ word }) => !recentBest.includes(word));
	const good = pick(random, fresh.length ? fresh : top);
	const rest = bestFirst.filter((other) => other !== good);
	if (!rest.length) {
		return { words: good ? [good.word] : [], best: good?.word ?? "" };
	}
	const bad = pick(random, rest.slice(-BAD_ENOUGH));
	const dealt = [good, bad];
	if (count > 2) {
		const between = rest.filter((other) => other !== bad);
		dealt.push(...shuffle(random, between).slice(0, count - 2));
	}
	return {
		words: shuffle(random, dealt).map(({ word }) => word),
		best: good.word,
	};
}
