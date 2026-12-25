/** What happens when the rider gets to a thing: first its fire, then its temper, then the ground it makes. */

import { PASSING, REACTING } from "./tuning";
import {
	ALL_TAUGHT,
	force,
	type Reaction,
	type Thing,
	trait,
	type Untaught,
	wear,
} from "./world";

export type How =
	| "gone"
	| "through"
	| "slide"
	| "swim"
	| "climb"
	| "ladder"
	| "step"
	| "pass"
	| "carry"
	| "bite"
	| "nip"
	| "share"
	| "tooth"
	| "ring"
	| "tiptoe"
	| "singe"
	| "warm"
	| "ash"
	| "mush"
	| "ice"
	| "steam";

/** The path the road can take past a body. The same four as `Body.path` in the contract. */
export type Path = "over" | "through" | "under" | "along";

export interface Part {
	how: How;
	letters: number;
}
export interface Meeting {
	/** Everything that happens, in order. */
	parts: Part[];
	/** The one that matters most. */
	how: How;
	way: Path;
	/** Lead won or lost by all of it. */
	letters: number;
	/** What the word it left on me did with the one I had on. */
	reactions: Reaction[];
}

const isHeavy = (it: Thing) => it.size + Math.max(0, it.body) >= 1;

/** What the rider finds when he gets there. */
interface Sight {
	it: Thing;
	me: Thing;
	/** How much bigger it is than me. */
	bigger: number;
	/** Whether it is awake enough to have a temper. */
	stirs: boolean;
}
interface WayPast {
	id: How;
	says: string;
	when(sight: Sight): boolean;
	letters(sight: Sight): number;
}
const uphill = (sight: Sight) => Math.max(0, sight.bigger);

/** Each group is one question: is it on fire, what mood is it in, is it loud, and what is the ground like? In each, the first answer that applies happens. */
const QUESTIONS: WayPast[][] = [
	[
		{
			id: "warm",
			says: "wet, frozen or iron, you do not burn",
			when: ({ it, me }) =>
				it.heat > 0 && (me.water > 0 || me.heat < 0 || me.body > 0),
			letters: () => PASSING.warm,
		},
		{
			id: "singe",
			says: "fire singes you",
			when: ({ it }) => it.heat > 0,
			letters: ({ it }) => PASSING.singe + PASSING.singeMore * it.heat,
		},
	],
	[
		{
			id: "tooth",
			says: "hungry things break a tooth on iron",
			when: ({ it, me, stirs }) => stirs && it.heart < 0 && me.body > 0,
			letters: () => 0,
		},
		{
			id: "share",
			says: "a kind rider shares with the hungry",
			when: ({ it, me, stirs }) => stirs && it.heart < 0 && me.heart > 0,
			letters: () => PASSING.share,
		},
		{
			id: "nip",
			says: "small hungry things only nip",
			when: ({ it, stirs, bigger }) => stirs && it.heart < 0 && bigger < 0,
			letters: () => PASSING.nip,
		},
		{
			id: "bite",
			says: "hungry things bite",
			when: ({ it, stirs }) => stirs && it.heart < 0,
			letters: ({ it }) => PASSING.bite - PASSING.biteMore * it.heart,
		},
	],
	[
		{
			id: "ring",
			says: "loud things tell the end where you are",
			when: ({ it, stirs }) => stirs && it.noise > 0,
			letters: ({ it }) => PASSING.ring + PASSING.ringMore * it.noise,
		},
	],
	[
		{
			id: "carry",
			says: "a kind thing carries you, unless you are heavy",
			when: ({ it, me, stirs }) => stirs && it.heart > 0 && !isHeavy(me),
			letters: ({ it }) => PASSING.carry * it.heart,
		},
		{
			id: "through",
			says: "you walk through paper",
			when: ({ it }) => it.body < 0,
			letters: () => PASSING.through,
		},
		{
			id: "slide",
			says: "you slide over ice",
			when: ({ it }) => it.heat < 0,
			letters: (sight) => PASSING.slide + PASSING.slideMore * uphill(sight),
		},
		{
			id: "tiptoe",
			says: "you creep round sleepers, however big",
			when: ({ it, me }) => it.noise < 0 && me.noise <= 0,
			letters: () => PASSING.tiptoe,
		},
		{
			id: "swim",
			says: "anything wet has to be swum",
			when: ({ it, bigger }) => it.water > 0 && bigger >= 0,
			letters: (sight) => PASSING.swim + PASSING.swimMore * uphill(sight),
		},
		{
			id: "ladder",
			says: "big iron has rungs",
			when: ({ it, bigger }) => bigger > 0 && it.body > 0,
			letters: ({ bigger }) => PASSING.ladder + PASSING.ladderMore * bigger,
		},
		{
			id: "climb",
			says: "you climb whatever is bigger than you",
			when: ({ bigger }) => bigger > 0,
			letters: ({ bigger }) => PASSING.climb + PASSING.climbMore * bigger,
		},
		{
			id: "step",
			says: "you hop over anything smaller",
			when: ({ bigger }) => bigger < 0,
			letters: () => PASSING.step,
		},
		{
			id: "pass",
			says: "you squeeze past your equals",
			when: () => true,
			letters: () => PASSING.pass,
		},
	],
];

/** Every rule of meeting, in words. */
export const MEETING: { id: string; says: string }[] = [
	...QUESTIONS.flat(),
	{ id: "still", says: "ice and sleep hold a temper still" },
	{ id: "rub", says: "you wear the last word that touched you" },
];

/** Whether the road goes over, through or round, from how I get past. A bite or a burn happens on the way over, so ask `Meeting.way` when it matters. */
export function wayOf(how: string): Path {
	switch (how) {
		case "through":
			return "through";
		case "tiptoe":
		case "pass":
		case "gone":
			return "along";
		default:
			return "over";
	}
}

/** Works out the meeting, then leaves the thing's word on the rider. */
export function meet(
	it: Thing,
	me: Thing,
	untaught: Untaught = ALL_TAUGHT,
): Meeting {
	if (it.gone) {
		return {
			parts: [{ how: "gone", letters: 0 }],
			how: "gone",
			way: "along",
			letters: 0,
			reactions: [],
		};
	}
	const sight: Sight = {
		it,
		me,
		bigger: Math.min(3, it.size - me.size),
		stirs: it.heat >= 0 && (it.noise >= 0 || me.noise > 0),
	};
	const parts: Part[] = [];
	for (const answers of QUESTIONS) {
		const answer = answers.find(
			(way) => !untaught.includes(way.id) && way.when(sight),
		);
		if (answer) {
			parts.push({ how: answer.id, letters: answer.letters(sight) });
		}
	}
	const ground = parts[parts.length - 1].how;
	const reactions = untaught.includes("rub")
		? []
		: wear(me, trait(it), untaught, { times: force(it) });
	for (const { id } of reactions) {
		parts.push({ how: id as How, letters: REACTING[id] ?? 0 });
	}
	const heaviest = parts.reduce((a, b) =>
		Math.abs(b.letters) > Math.abs(a.letters) ? b : a,
	);
	const sum = parts.reduce((total, part) => total + part.letters, 0);
	return {
		parts,
		how: heaviest.how,
		way: wayOf(ground),
		letters: Math.max(PASSING.worst, sum),
		reactions,
	};
}
