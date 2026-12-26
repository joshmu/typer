// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The shape of a run, as data: scenes, lessons, bosses, pressure, and what a
 * run can open.
 * A scene is a list of beats. A beat is one stretch of road and one gap.
 * Between the word before and this gap the rider may get to things (`meet`),
 * and things may turn up (`brings`, in the order they are reached). Nothing
 * here knows a rule.
 */
import type { State } from "../../contract";
import type { PlaceId } from "./content";
import type { SetupId } from "./voice";

/**
 * Someone in a scene. N, M and K are cast from the place. "back" is the thing
 * just passed. "mail" was written about before.
 */
export type Who =
	| "N"
	| "M"
	| "K"
	| "bridge"
	| "hill"
	| "editor"
	| "back"
	| "mail"
	| "end"
	| "me"
	| /** What I am going along. */ "under"
	| /** The place itself. */ "place";
export type GapKind =
	| "word"
	| "cast"
	| "path"
	| "wall"
	| /** Somebody built on top of this asks. */ "layer"
	| "learn"
	| "sell"
	| "buy"
	| "ending"
	| "again";
export interface Beat {
	set: SetupId;
	/** Exact words, for page one. */
	line?: string;
	/** And what comes of each word there. */
	then?: {
		link: string;
		says: Record<string, string>;
		/**
		 * How I must get past it for those words to be true. If I do not, tell.ts
		 * finds others.
		 */
		how?: Record<string, string>;
	};
	on: Who[];
	gap?: GapKind;
	meet?: Who[];
	/** Goes behind me without being met. */
	pass?: Who[];
	brings?: Who[];
	/** They come in front of this one. */
	before?: Who;
	/** The end holds the pen: the words are ones it would like. */
	red?: true;
	/** Whatever is said does not stick. */
	undone?: true;
	/** Written about, not here. */
	far?: true;
	/** The road bends back: the last thing passed is ahead again. */
	loop?: true;
	/** The end finishes its mouthful first. */
	feed?: true;
	/** Only these words, and only these parts. */
	words?: string[];
	cast?: Partial<Record<Who, string>>;
	/** They arrive like this. */
	made?: Partial<Record<Who, Partial<State>>>;
	/** N is an old friend, if there is one. */
	old?: true;
	/** And there was one. */
	known?: true;
	/** The end is a long way off. */
	rest?: true;
	/** I am on this one while I say it, so I go the way it is. */
	rides?: true;
	/** I am off the path. */
	lands?: true;
	/** Out onto the last page. */
	out?: true;
	/**
	 * Hands under 58 words a minute go without it: for them a line is thirteen
	 * seconds, and a boss should not be a third of the run.
	 */
	long?: true;
	/** What a `layer` gap offers. */
	gives?: string[];
	/** And its name, for whoever asked. */
	asks?: string;
}
export interface Scene {
	id: string;
	/** First run and first chapter it can turn up in. */
	run: number;
	from: number;
	only?: PlaceId;
	needs?: "back" | "mail" | "friend";
	reads: string;
	decides: string;
	sees: string;
	beats: Beat[];
}

export const SCENES: Scene[] = [
	{
		id: "meeting",
		run: 1,
		from: 0,
		reads: "a wolf the end missed is",
		decides: "what it is when I get there, then what I leave for the end",
		sees: "the road goes over, through or along it",
		beats: [
			{ set: "arrive", brings: ["N"], on: ["N"] },
			{ meet: ["N"], set: "leave", on: ["N"] },
		],
	},
	{
		id: "neighbours",
		run: 1,
		from: 1,
		reads: "a lantern guards a ghost that is",
		decides: "which of two touching things to use on the other",
		sees: "one changes the other before I arrive",
		beats: [
			{ set: "pair", brings: ["N", "M"], on: ["N"] },
			{ meet: ["N"], set: "next", on: ["M"] },
			{ meet: ["M"], set: "end", on: ["end"] },
		],
	},
	{
		id: "bridge",
		run: 1,
		from: 1,
		reads: "on a bridge a whale is",
		decides: "how I get past, then what bridge the end has to cross",
		sees: "the bridge sags, holds or goes",
		beats: [
			{ set: "bridge.on", brings: ["N", "bridge"], on: ["N"] },
			{ meet: ["N"], pass: ["bridge"], set: "bridge.end", on: ["bridge"] },
		],
	},
	{
		id: "casting",
		run: 1,
		from: 2,
		reads: "out of the dark comes a",
		decides: "who turns up, beside what I left behind",
		sees: "three shadows, and one steps out",
		beats: [
			{ set: "cast.who", on: [], gap: "cast" },
			{ set: "cast.mood", brings: ["N"], on: ["N"] },
			{ meet: ["N"], set: "leave", on: ["N"] },
		],
	},
	{
		id: "old friend",
		run: 1,
		from: 1,
		needs: "friend",
		reads: "the harpy came after me and is",
		decides: "what to do with something I changed long ago",
		sees: "it is exactly as I left it",
		beats: [
			{ set: "friend", brings: ["N"], old: true, on: ["N"] },
			{ meet: ["N"], set: "leave", on: ["N"] },
		],
	},
	{
		id: "looking glass",
		run: 2,
		from: 1,
		reads: "if anyone asks i am",
		decides: "what I am, before I know what is coming",
		sees: "the rider changes, and so does the next meeting",
		beats: [
			{ set: "me", on: ["me"] },
			{ set: "arrive", brings: ["N"], on: ["N"] },
			{ meet: ["N"], set: "leave", on: ["N"] },
		],
	},
	{
		id: "weather",
		run: 2,
		from: 1,
		reads: "a bell rings and we are all",
		decides: "one word for everyone at once: them, me and the end",
		sees: "the whole picture changes",
		beats: [
			{ set: "pair", brings: ["N", "M"], on: ["N"] },
			{ set: "sky.all", on: ["N", "M", "end", "me"] },
			{ meet: ["N"], set: "next", on: ["M"] },
			{ meet: ["M"], set: "leave", on: ["M"] },
		],
	},
	{
		id: "queue",
		run: 2,
		from: 2,
		reads: "a hornet watches them both and is",
		decides: "where to start a chain of three",
		sees: "dominoes, towards me or away",
		beats: [
			{ set: "queue.first", brings: ["N", "M"], on: ["N"] },
			{ set: "queue.last", brings: ["K"], on: ["K"] },
			{ meet: ["N", "M"], set: "next", on: ["K"] },
			{ meet: ["K"], set: "leave", on: ["K"] },
		],
	},
	{
		id: "roundabout",
		run: 2,
		from: 2,
		needs: "back",
		reads: "the road bends back to a wolf that is",
		decides: "how to get past what I built to stop the end",
		sees: "the road bends right round and what was behind is ahead",
		beats: [
			{ set: "round.again", loop: true, on: ["back"] },
			{ meet: ["back"], set: "leave", on: ["back"] },
		],
	},
	{
		id: "passenger",
		run: 3,
		from: 1,
		reads: "i carry a harpy that is",
		decides: "a word for something that touches all I touch",
		sees: "it rides behind me and reacts to whatever we pass",
		beats: [
			{ set: "rider.on", brings: ["N"], on: ["N"] },
			{ set: "arrive", brings: ["M"], before: "N", on: ["M"] },
			{ meet: ["M"], pass: ["N"], set: "rider.off", on: ["N"] },
		],
	},
	{
		id: "letter",
		run: 3,
		from: 1,
		reads: "i write home that a moon is",
		decides: "a word for something I meet two scenes from now",
		sees: "a tiny far thing changes on the horizon",
		beats: [
			{ set: "letter.send", brings: ["mail"], far: true, on: ["mail"] },
			{ set: "arrive", brings: ["N"], on: ["N"] },
			{ meet: ["N"], set: "leave", on: ["N"] },
		],
	},
	{
		id: "delivery",
		run: 3,
		from: 1,
		needs: "mail",
		reads: "the moon i wrote about is",
		decides: "whether to stand by what I wrote",
		sees: "it arrives as written",
		beats: [
			{ set: "letter.come", brings: ["mail"], on: ["mail"] },
			{ meet: ["mail"], set: "end", on: ["end"] },
		],
	},
	{
		id: "red ink",
		run: 3,
		from: 2,
		reads: "the end writes that a wolf is",
		decides: "which of the end's own words does least harm",
		sees: "red letters, the end leaning in with a pen",
		beats: [
			{ set: "red.it", brings: ["N"], on: ["N"], red: true },
			{ meet: ["N"], set: "leave", on: ["N"] },
			{ set: "red.me", on: ["me"], red: true },
		],
	},
	{
		id: "two at once",
		run: 4,
		from: 1,
		reads: "a hornet and a whale are both",
		decides: "one word that suits two things",
		sees: "both change together",
		beats: [
			{ set: "both", brings: ["N", "M"], on: ["N", "M"] },
			{ meet: ["N"], set: "next", on: ["M"] },
			{ meet: ["M"], set: "end", on: ["end"] },
		],
	},
	{
		id: "shop",
		run: 4,
		from: 2,
		reads: "nothing will ever be",
		decides:
			"a word I never get again, for one that is in every gap until the next place",
		sees: "everything that was that word stops being it",
		beats: [
			{ set: "shop.sell", on: [], gap: "sell" },
			{ set: "shop.buy", on: [], gap: "buy" },
		],
	},
	{
		id: "in the mirror",
		run: 3,
		from: 1,
		only: "mirror",
		reads: "in the mirror a demon is",
		decides: "the word that is the wrong way round",
		sees: "the word lands and its opposite happens",
		beats: [
			{ set: "mirror.it", brings: ["N"], on: ["N"] },
			{ meet: ["N"], set: "leave", on: ["N"] },
		],
	},
	{
		id: "in the valley",
		run: 2,
		from: 1,
		only: "valley",
		reads: "i tell a shrine that a hornet is",
		decides: "one word for this and for whatever is next",
		sees: "the word bounces off the hill onto the next thing",
		beats: [
			{ set: "valley.it", brings: ["N", "M"], on: ["N"] },
			{ meet: ["N"], set: "next", on: ["M"] },
			{ meet: ["M"], set: "leave", on: ["M"] },
		],
	},
];
/**
 * Where the roads part. At the start of a chapter the end has taken the long
 * way round, and that is the rest.
 */
export const FORK = (rest: boolean): Beat[] => [
	{
		set: rest ? "chapter" : "fork",
		on: [],
		gap: "path",
		lands: true,
		...(rest ? { rest: true as const } : {}),
	},
];
export const LEARN: Beat = { set: "learn.to", on: [], gap: "learn" };
/** A word for what I am on. It may change how I am going. */
export const UNDER: Beat = { set: "under", on: ["under"] };
/** A word for the whole place. */
export const PLACE: Beat = { set: "place", on: ["place"] };
export const WALL: Beat = { set: "wall", on: [], gap: "wall" };
/** Inside somebody, and out again. */
export const INSIDE: Beat = { set: "inside", on: ["under"] };
/** Under the end, and out on the other side of it, back among what I left. */
export const TURN: Beat[] = [
	{ set: "turn.under", on: ["end"] },
	{ set: "round.again", loop: true, on: ["back"] },
	{ meet: ["back"], set: "leave", on: ["back"] },
];

export interface Boss {
	/** For slow hands, once they know him: one neighbour, not two. */
	short?: Beat[];
	id: "hill" | "editor" | "end";
	title: string;
	test: string;
	beaten: string;
	beats: Beat[];
}
export const BOSSES: Boss[] = [
	{
		id: "hill",
		title: "The hill that is a whale",
		test: "stacking: four words on one enormous thing, reacting with each other while I stand on it",
		beaten:
			"I get off the far end, and the biggest thing in the run is now in the way of the end",
		beats: [
			{ set: "hill.one", brings: ["hill"], on: ["hill"] },
			{ set: "hill.two", on: ["hill"], rides: true },
			{ set: "hill.three", on: ["hill"], rides: true, long: true },
			{ meet: ["hill"], set: "hill.four", on: ["hill"] },
		],
	},
	{
		id: "editor",
		title: "The editor",
		test: "chains: nothing I say of it sticks, so its neighbours have to do it",
		beaten:
			"a neighbour burns, soaks, calms or eats it. Otherwise it bites on my way through",
		beats: [
			{ set: "editor.one", brings: ["editor"], on: ["editor"], undone: true },
			{ set: "editor.by", brings: ["N"], before: "editor", on: ["N"] },
			{ set: "editor.next", brings: ["M"], on: ["M"] },
			{ meet: ["N", "editor"], set: "next", on: ["M"] },
			{ meet: ["M"], set: "end", on: ["end"] },
		],
		short: [
			{ set: "editor.one", brings: ["editor"], on: ["editor"], undone: true },
			{ set: "editor.by", brings: ["N"], before: "editor", on: ["N"] },
			{ meet: ["N", "editor"], set: "end", on: ["end"] },
		],
	},
	{
		id: "end",
		title: "The end",
		test: "everything: the end is in front now, and I ride into it by the same rule as any wolf",
		beaten:
			"it is met as the last thing I made it. Tiny is a step, paper is a door, an end nobody changed bites",
		beats: [
			{ set: "last.end", on: ["end"], out: true },
			{ set: "friend", brings: ["N"], old: true, on: ["N"], long: true },
			{ meet: ["N"], set: "leave", on: ["N"], long: true },
			{ set: "me", on: ["me"] },
			{ set: "last.word", on: ["end"] },
			{ meet: ["end"], set: "last.how", on: [], gap: "ending" },
		],
	},
];

/**
 * Rules that nobody would guess. They are not true until the beat that shows
 * them, on a page where the end cannot win. The other rules are common sense,
 * true from the first key.
 */
export interface Lesson {
	id: string;
	/** From this run on, */
	run: number;
	/** in this chapter. */
	at: number;
	rules: string[];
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
				set: "arrive",
				line: "the end is coming and in my way a N is",
				brings: ["N"],
				cast: { N: "wolf" },
				on: ["N"],
				words: ["tiny", "enormous"],
				then: {
					link: "so",
					says: {
						tiny: "i step over it and slip",
						enormous: "i climb its back and jump",
					},
					how: { tiny: "step", enormous: "climb" },
				},
			},
			{
				meet: ["N"],
				set: "arrive",
				line: "into a N that is",
				brings: ["M"],
				cast: { M: "river" },
				on: ["M"],
				words: ["frozen", "kind"],
				then: {
					link: "which",
					says: { frozen: "i cross on my back", kind: "carries me over" },
					how: { frozen: "slide", kind: "carry" },
				},
			},
			{
				meet: ["M"],
				set: "end",
				line: "but behind me the end is",
				on: ["end"],
				words: ["asleep", "hungry"],
				then: {
					link: "and",
					says: {
						asleep: "it follows me in its sleep",
						hungry: "it eats the road i came by",
					},
				},
			},
			{
				set: "arrive",
				line: "a N the war forgot is",
				brings: ["N"],
				cast: { N: "mech" },
				on: ["N"],
				words: ["paper", "loud"],
				then: {
					link: "so",
					says: {
						paper: "i go through it like bad news",
						loud: "i climb it and the end looks up",
					},
					how: { paper: "through", loud: "climb" },
				},
			},
			{
				meet: ["N"],
				set: "leave",
				line: "and i leave the N",
				on: ["N"],
				words: ["enormous", "tiny"],
				then: {
					link: "and",
					says: {
						enormous: "the end walks into it",
						tiny: "the end does not even chew",
					},
				},
			},
			{
				set: "pair",
				line: "beside a lit M a N is",
				brings: ["N", "M"],
				cast: { N: "harpy", M: "lantern" },
				on: ["N"],
				words: ["paper", "frozen"],
				then: {
					link: "until",
					says: {
						paper: "it burns to the last word",
						frozen: "the lantern thaws it out",
					},
				},
			},
			{
				meet: ["N"],
				set: "next",
				line: "and the N is",
				on: ["M"],
				words: ["wet", "burning"],
				then: {
					link: "so",
					says: {
						wet: "i step over it in the dark",
						burning: "it burns me as i go by",
					},
					how: { wet: "step", burning: "singe" },
				},
			},
			{
				meet: ["M"],
				set: "end",
				line: "but the end is",
				on: ["end"],
				words: ["frozen", "burning"],
				then: {
					link: "and",
					says: {
						frozen: "it stops between two steps",
						burning: "it lights the road for us both",
					},
				},
			},
			{
				set: "arrive",
				line: "a N asleep on the road is",
				brings: ["N"],
				cast: { N: "demon" },
				on: ["N"],
				words: ["loud", "tiny"],
				then: {
					link: "so",
					says: {
						loud: "it wakes and i go up its arm",
						tiny: "i do not breathe",
					},
					how: { loud: "climb", tiny: "tiptoe" },
				},
			},
			{
				meet: ["N"],
				set: "leave",
				line: "and i leave the N",
				on: ["N"],
				words: ["iron", "paper"],
				then: {
					link: "until",
					says: {
						iron: "the end breaks a tooth on it",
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
				set: "arrive",
				line: "a M wakes a hungry N that is",
				brings: ["N", "M"],
				cast: { N: "demon", M: "harpy" },
				on: ["N"],
			},
			{ meet: ["N"], set: "next", on: ["M"] },
			{ meet: ["M"], set: "end", on: ["end"] },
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
				set: "arrive",
				line: "a N swallows a M and is",
				brings: ["N", "M"],
				cast: { N: "wolf", M: "slime" },
				on: ["N"],
			},
			{ meet: ["N"], set: "leave", on: ["N"] },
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
				set: "arrive",
				line: "what touches me stays and a N is",
				brings: ["N"],
				cast: { N: "mech" },
				on: ["N"],
				words: ["iron", "kind"],
			},
			{
				meet: ["N"],
				set: "arrive",
				brings: ["M"],
				cast: { M: "wolf" },
				on: ["M"],
				words: ["loud", "burning"],
			},
			{ meet: ["M"], set: "me", on: ["me"], words: ["wet", "paper"] },
			{
				set: "arrive",
				brings: ["N"],
				cast: { N: "lantern" },
				on: ["N"],
				words: ["loud", "enormous"],
			},
			{ meet: ["N"], set: "leave", on: ["N"], words: ["enormous", "tiny"] },
			{ set: "end", on: ["end"], words: ["asleep", "hungry"] },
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
				set: "arrive",
				brings: ["N"],
				cast: { N: "whale" },
				on: ["N"],
				words: ["frozen", "kind"],
			},
			{ meet: ["N"], set: "leave", on: ["N"], words: ["asleep", "burning"] },
			{
				set: "end",
				feed: true,
				line: "the end is what it ate and is",
				on: ["end"],
				words: ["paper", "iron"],
			},
			{
				set: "arrive",
				brings: ["N"],
				cast: { N: "lantern" },
				on: ["N"],
				words: ["kind", "wet"],
			},
			{ meet: ["N"], set: "leave", on: ["N"], words: ["burning", "tiny"] },
			{
				set: "end",
				feed: true,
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
				set: "arrive",
				line: "a M looks at a N and it is",
				brings: ["N", "M"],
				cast: { N: "river", M: "yeti" },
				on: ["N"],
			},
			{ meet: ["N"], set: "next", on: ["M"] },
			{ meet: ["M"], set: "end", on: ["end"] },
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
				set: "arrive",
				line: "a N breaks a M and is",
				brings: ["M", "N"],
				cast: { N: "harpy", M: "yeti" },
				made: { M: { heat: -2, body: 1 } },
				on: ["N"],
				words: ["iron", "asleep"],
			},
			{
				meet: ["N"],
				set: "arrive",
				brings: ["K"],
				cast: { K: "whale" },
				on: ["K"],
				words: ["frozen", "burning"],
			},
			{ meet: ["K"], set: "leave", on: ["K"], words: ["enormous", "wet"] },
			{
				set: "arrive",
				brings: ["N"],
				cast: { N: "boar" },
				on: ["N"],
				words: ["tiny", "kind"],
			},
			{ meet: ["N"], set: "end", on: ["end"], words: ["asleep", "hungry"] },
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
				set: "arrive",
				line: "a N could eat a small end and is",
				brings: ["N"],
				cast: { N: "whale" },
				on: ["N"],
				words: ["hungry", "asleep"],
			},
			{
				meet: ["N"],
				set: "end",
				line: "behind me the end is",
				on: ["end"],
				words: ["tiny", "iron", "loud"],
			},
		],
	},
];
export const TAUGHT: string[] = LESSONS.flatMap((l) => l.rules);

interface Beating {
	chapter: number;
	/** Speed of the end against my own. */
	heat: number;
}
export type Block = Beating &
	(
		| {
				/** One path, from a fork to the next. */
				kind: "path";
				/** Letters, for a typist of 70 words a minute. */
				letters: number;
				/** Or seconds of typing, the same for everybody. */
				secs?: number;
				/** A new way to speak is on it. */
				learn?: true;
		  }
		| {
				/** Plain road, going nowhere in particular. */
				kind: "road";
				letters: number;
				secs?: number;
		  }
		| { kind: "page" | "lesson" }
		| {
				kind: "fork";
				/** The first of a chapter: the end is a long way back. */
				rest?: true;
		  }
		| { kind: "boss"; boss: Boss["id"] }
	);
/**
 * A sawtooth: each chapter starts easy and closes in. A chapter is two or three
 * paths, and all of them come out at its end.
 */
export const BLOCKS: Block[] = [
	{ kind: "page", chapter: 0, heat: 0.869 },
	{ kind: "fork", chapter: 1, heat: 0.935, rest: true },
	{ kind: "path", chapter: 1, letters: 120, heat: 0.975, learn: true },
	{ kind: "lesson", chapter: 1, heat: 1.009 },
	{ kind: "fork", chapter: 1, heat: 0.994 },
	{ kind: "path", chapter: 1, letters: 85, heat: 1.065 },
	{ kind: "boss", boss: "hill", chapter: 1, heat: 1.056 },
	{ kind: "fork", chapter: 2, heat: 0.971, rest: true },
	{ kind: "path", chapter: 2, letters: 120, heat: 1.031, learn: true },
	{ kind: "lesson", chapter: 2, heat: 1.056 },
	{ kind: "fork", chapter: 2, heat: 1.031 },
	{ kind: "path", chapter: 2, letters: 85, heat: 1.106 },
	{ kind: "fork", chapter: 3, heat: 1.009, rest: true },
	{ kind: "path", chapter: 3, letters: 120, heat: 1.05, learn: true },
	{ kind: "fork", chapter: 3, heat: 1.05 },
	{ kind: "path", chapter: 3, letters: 85, heat: 1.132 },
	{ kind: "boss", boss: "editor", chapter: 3, heat: 1.085 },
	{ kind: "fork", chapter: 4, heat: 1.038, rest: true },
	{ kind: "path", chapter: 4, letters: 120, heat: 1.125, learn: true },
	{ kind: "fork", chapter: 4, heat: 1.078 },
	{ kind: "path", chapter: 4, letters: 85, heat: 1.179 },
	{ kind: "boss", boss: "end", chapter: 5, heat: 1.159 },
];
/**
 * For hands under 52 words a minute: two chapters are one path shorter, so that
 * a run is as many minutes for them.
 */
export const SLOW: Block[] = BLOCKS.filter((_, i) => {
	const cut = BLOCKS.flatMap((b, k) =>
		b.kind === "fork" && !b.rest && (b.chapter === 2 || b.chapter === 4)
			? [k, k + 1]
			: [],
	);
	return !cut.includes(i);
});
/** One chapter, straight to the last page. */
export const SHORT: Block[] = [
	BLOCKS[0],
	{ kind: "fork", chapter: 2, heat: 0.928, rest: true },
	{ kind: "path", chapter: 2, letters: 120, heat: 1.023, learn: true },
	{ kind: "fork", chapter: 3, heat: 1.023 },
	{ kind: "path", chapter: 3, letters: 110, heat: 1.048 },
	{ kind: "boss", boss: "end", chapter: 5, heat: 1.057 },
];
/**
 * Slow hands get fewer scenes between the fixed parts, so a run is about as
 * many minutes for everyone.
 */
export const letters = (n: number, wpm: number) =>
	n * Math.min(2, Math.max(0.15, 1 + (wpm - 70) / (wpm < 70 ? 38.5 : 45)));
/**
 * A run of slow hands is fewer letters, and so fewer chances to be caught. This
 * makes up for it.
 */
export const even = (wpm: number) =>
	1 + Math.max(-60, Math.min(40, 70 - wpm)) * (wpm > 70 ? 0.0007 : 0.0014);
/** One thing in five is not from round here. */
export const STRANGERS = 0.2;

/**
 * Opened by doing something in a sentence once. None makes the rider stronger.
 */
export interface Unlock {
	id: string;
	opens: string;
	/** What has to happen in a run. */
	by: string;
	/** On the empty spine in the book. */
	hint: string;
}
export const UNLOCKS: Unlock[] = [
	{
		id: "today",
		opens: "Today's page: one road for everyone",
		by: "run three times",
		hint: "everybody runs this one",
	},
	{
		id: "retell",
		opens:
			"Say it differently: the same things in the same places, in other words",
		by: "finish two runs",
		hint: "you could have said it another way",
	},
	{
		id: "blank",
		opens:
			"Your own words: no words are offered, and any of the twelve will do",
		by: "say ten different words in one run",
		hint: "a page that asks you nothing",
	},
	{
		id: "lantern",
		opens: "Ride as a lantern: small, hot and iron",
		by: "be burning when a run changes place",
		hint: "told by something that burns",
	},
	{
		id: "ghost",
		opens: "Ride as a ghost: you are paper",
		by: "go through three things in one run",
		hint: "told by something you can see through",
	},
	{
		id: "whale",
		opens: "Ride as a whale: big and wet",
		by: "step over a whale",
		hint: "told by something very large",
	},
	{
		id: "yeti",
		opens: "Ride as a yeti: kind and frozen",
		by: "thaw a yeti, and meet it",
		hint: "told by something that has waited in the cold",
	},
	{
		id: "liar",
		opens:
			"The liar's version: the mirror's law, from the first word to the last",
		by: "leave the mirror with a long lead",
		hint: "not one word of this is true",
	},
	{
		id: "short",
		opens: "A short story: one place, then the last page",
		by: "get off the hill",
		hint: "it does not have long",
	},
	{
		id: "friend",
		opens:
			"A page for a friend: my old friends wait in it, and my words are the red ink",
		by: "have an old friend turn up on the last page",
		hint: "somebody you know has the red pen",
	},
];
