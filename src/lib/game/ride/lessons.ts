/** The pages that show rules nobody would guess. Such a rule is not true until the beat that shows it, on a page where the end cannot win
 * or a scene of its own, so none can decide an early loss. The other rules are common sense, and true from the first key. */
import type { Beat } from "./beats";

export interface Lesson {
	id: string;
	/** The first run it can come in. */
	run: number;
	/** 0 is page one of the run. Otherwise the first chapter it can come in. */
	at: number;
	/** Ids of rules, which become true with it. */
	rules: string[];
	/** The same in words. */
	shows: string;
	beats: Beat[];
}

export const LESSONS: Lesson[] = [
	{
		id: "page one",
		run: 1,
		at: 0,
		rules: [],
		shows:
			"typing is riding; what I type comes true; the end is a thing too; what I leave is in its way; fire melts and burns",
		beats: [
			{
				setup: "arrive",
				line: "one fine day i meet a N that is",
				brings: ["N"],
				cast: { N: "wolf" },
				on: ["N"],
				words: ["tiny", "enormous"],
				outcome: {
					link: "so",
					says: {
						tiny: "i hop right over it",
						enormous: "i climb it and fall",
					},
					how: { tiny: "step", enormous: "climb" },
				},
			},
			{
				meet: ["N"],
				setup: "arrive",
				line: "into a N that is",
				brings: ["M"],
				cast: { M: "river" },
				on: ["M"],
				words: ["frozen", "kind"],
				outcome: {
					link: "which",
					says: { frozen: "i skate over", kind: "carries me" },
					how: { frozen: "slide", kind: "carry" },
				},
			},
			{
				meet: ["M"],
				setup: "end",
				line: "but behind me something huge is",
				on: ["end"],
				words: ["asleep", "hungry"],
				outcome: {
					link: "and",
					says: {
						asleep: "that is the end snoring",
						hungry: "that is the end running",
					},
				},
			},
			{
				setup: "arrive",
				line: "in my way a N is",
				brings: ["N"],
				cast: { N: "piano" },
				on: ["N"],
				words: ["paper", "loud"],
				outcome: {
					link: "so",
					says: {
						paper: "i walk through it",
						loud: "i climb it and the end hears",
					},
					how: { paper: "through", loud: "climb" },
				},
			},
			{
				meet: ["N"],
				setup: "leave",
				line: "and i leave the N",
				on: ["N"],
				words: ["enormous", "tiny"],
				outcome: {
					link: "and",
					says: {
						enormous: "the end walks into it",
						tiny: "the end eats it by mistake",
					},
				},
			},
			{
				setup: "pair",
				line: "by a hot M a N is",
				brings: ["N", "M"],
				cast: { N: "goose", M: "kettle" },
				on: ["N"],
				words: ["paper", "frozen"],
				outcome: {
					link: "until",
					says: { paper: "it burns to ash", frozen: "the kettle thaws it out" },
				},
			},
			{
				meet: ["N"],
				setup: "next",
				line: "and the N is",
				on: ["M"],
				words: ["wet", "burning"],
				outcome: {
					link: "so",
					says: { wet: "i hop over it", burning: "it burns my hand" },
					how: { wet: "step", burning: "singe" },
				},
			},
			{
				meet: ["M"],
				setup: "end",
				line: "but the end is",
				on: ["end"],
				words: ["frozen", "burning"],
				outcome: {
					link: "and",
					says: {
						frozen: "it stops to find a glove",
						burning: "it runs even faster",
					},
				},
			},
			{
				setup: "arrive",
				line: "a N snores in my way and is",
				brings: ["N"],
				cast: { N: "bear" },
				on: ["N"],
				words: ["loud", "tiny"],
				outcome: {
					link: "so",
					says: {
						loud: "it bites me as i climb it",
						tiny: "i tuck it in and creep off",
					},
					how: { loud: "climb", tiny: "tiptoe" },
				},
			},
			{
				meet: ["N"],
				setup: "leave",
				line: "and i leave the N",
				on: ["N"],
				words: ["iron", "paper"],
				outcome: {
					link: "until",
					says: {
						iron: "the end breaks a tooth",
						paper: "the end reads it and eats it",
					},
				},
			},
		],
	},
	{
		id: "waking",
		run: 1,
		at: 1,
		rules: ["wake"],
		shows: "loud wakes sleepers, and they wake up hungry",
		beats: [
			{
				setup: "arrive",
				line: "a M wakes a hungry N that is",
				brings: ["N", "M"],
				cast: { N: "bear", M: "goose" },
				on: ["N"],
			},
			{ meet: ["N"], setup: "next", on: ["M"] },
			{ meet: ["M"], setup: "end", on: ["end"] },
		],
	},
	{
		id: "eating",
		run: 1,
		at: 2,
		rules: ["eat"],
		shows: "hungry eats anything smaller, and takes after it",
		beats: [
			{
				setup: "arrive",
				line: "a N eats a M and is",
				brings: ["N", "M"],
				cast: { N: "wolf", M: "snail" },
				on: ["N"],
			},
			{ meet: ["N"], setup: "leave", on: ["N"] },
		],
	},
	{
		id: "rubbing off",
		run: 2,
		at: 0,
		rules: ["rub", "tooth", "share", "warm", "ladder"],
		shows:
			"the last word that touched me is true of me, and changes the next meeting",
		beats: [
			{
				setup: "arrive",
				line: "things rub off on me and a N is",
				brings: ["N"],
				cast: { N: "piano" },
				on: ["N"],
				words: ["iron", "kind"],
			},
			{
				meet: ["N"],
				setup: "arrive",
				brings: ["M"],
				cast: { M: "wolf" },
				on: ["M"],
				words: ["loud", "burning"],
			},
			{ meet: ["M"], setup: "me", on: ["me"], words: ["wet", "paper"] },
			{
				setup: "arrive",
				brings: ["N"],
				cast: { N: "kettle" },
				on: ["N"],
				words: ["loud", "enormous"],
			},
			{ meet: ["N"], setup: "leave", on: ["N"], words: ["enormous", "tiny"] },
			{ setup: "end", on: ["end"], words: ["asleep", "hungry"] },
		],
	},
	{
		id: "you are what you eat",
		run: 3,
		at: 0,
		rules: ["after", "grip", "react"],
		shows:
			"the end wears the last thing it ate, and that can be used against it",
		beats: [
			{
				setup: "arrive",
				brings: ["N"],
				cast: { N: "whale" },
				on: ["N"],
				words: ["frozen", "kind"],
			},
			{ meet: ["N"], setup: "leave", on: ["N"], words: ["asleep", "burning"] },
			{
				setup: "end",
				endFinishesFirst: true,
				line: "the end is what it eats and is",
				on: ["end"],
				words: ["paper", "iron"],
			},
			{
				setup: "arrive",
				brings: ["N"],
				cast: { N: "kettle" },
				on: ["N"],
				words: ["kind", "wet"],
			},
			{ meet: ["N"], setup: "leave", on: ["N"], words: ["burning", "tiny"] },
			{
				setup: "end",
				endFinishesFirst: true,
				on: ["end"],
				words: ["wet", "burning", "asleep"],
			},
		],
	},
	{
		id: "hard frost",
		run: 3,
		at: 1,
		rules: ["chill", "ice"],
		shows:
			"frost spreads to anything wet, and wet things freeze as hard as iron",
		beats: [
			{
				setup: "arrive",
				line: "a M freezes a N and it is",
				brings: ["N", "M"],
				cast: { N: "river", M: "snowman" },
				on: ["N"],
			},
			{ meet: ["N"], setup: "next", on: ["M"] },
			{ meet: ["M"], setup: "end", on: ["end"] },
		],
	},
	{
		id: "breaking",
		run: 4,
		at: 0,
		rules: ["shatter"],
		shows: "loud breaks solid ice",
		beats: [
			{
				setup: "arrive",
				line: "a N shatters an ice M and is",
				brings: ["M", "N"],
				cast: { N: "goose", M: "snowman" },
				arrivesAs: { M: { heat: -2, body: 1 } },
				on: ["N"],
				words: ["iron", "asleep"],
			},
			{
				meet: ["N"],
				setup: "arrive",
				brings: ["K"],
				cast: { K: "whale" },
				on: ["K"],
				words: ["frozen", "burning"],
			},
			{ meet: ["K"], setup: "leave", on: ["K"], words: ["enormous", "wet"] },
			{
				setup: "arrive",
				brings: ["N"],
				cast: { N: "moose" },
				on: ["N"],
				words: ["tiny", "kind"],
			},
			{ meet: ["N"], setup: "end", on: ["end"], words: ["asleep", "hungry"] },
		],
	},
	{
		id: "eating the end",
		run: 4,
		at: 1,
		rules: ["eaten"],
		shows: "a hungry thing bigger than the end eats it",
		beats: [
			{
				setup: "arrive",
				line: "a N could eat a small end and is",
				brings: ["N"],
				cast: { N: "whale" },
				on: ["N"],
				words: ["hungry", "asleep"],
			},
			{
				meet: ["N"],
				setup: "end",
				line: "behind me the end is",
				on: ["end"],
				words: ["tiny", "iron", "loud"],
			},
		],
	},
];
/** Every rule that has a lesson. */
export const TAUGHT: string[] = LESSONS.flatMap((lesson) => lesson.rules);
