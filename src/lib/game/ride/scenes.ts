/** The scenes a ride is made of, its bosses, and what a ride can open for later. */
import type { Beat } from "./beats";
import type { PlaceId } from "./content";

export { LESSONS, type Lesson, TAUGHT } from "./lessons";
export { UNLOCKS, type Unlock } from "./unlocks";

export interface Scene {
	id: string;
	/** The first run it can turn up in. */
	run: number;
	/** The first chapter it can turn up in. */
	from: number;
	/** Only in this place. */
	only?: PlaceId;
	/** Only if there is something behind me, a letter on its way, or somebody I left standing. */
	needs?: "back" | "mail" | "friend";
	beats: Beat[];
}

export const SCENES: Scene[] = [
	// "i meet a wolf that is ..." I decide what it is when I get there, then what I leave for the end.
	// Seen: the road goes over, through or along it.
	{
		id: "meeting",
		run: 1,
		from: 0,
		beats: [
			{ setup: "arrive", brings: ["N"], on: ["N"] },
			{ meet: ["N"], setup: "leave", on: ["N"] },
		],
	},
	// "next to a kettle a ghost is ..." I decide which of two touching things to use on the other.
	// Seen: one changes the other before I arrive.
	{
		id: "neighbours",
		run: 1,
		from: 1,
		beats: [
			{ setup: "pair", brings: ["N", "M"], on: ["N"] },
			{ meet: ["N"], setup: "next", on: ["M"] },
			{ meet: ["M"], setup: "end", on: ["end"] },
		],
	},
	// "on a bridge a whale is ..." I decide how I get past, then what bridge the end has to cross.
	// Seen: the bridge sags, holds or goes.
	{
		id: "bridge",
		run: 1,
		from: 1,
		beats: [
			{ setup: "bridge.on", brings: ["N", "bridge"], on: ["N"] },
			{ meet: ["N"], pass: ["bridge"], setup: "bridge.end", on: ["bridge"] },
		],
	},
	// "the curtain opens on a ..." I decide who turns up, beside what I left behind.
	// Seen: three shadows, and one steps out.
	{
		id: "casting",
		run: 1,
		from: 2,
		beats: [
			{ setup: "cast.who", on: [], gap: "cast" },
			{ setup: "cast.mood", brings: ["N"], on: ["N"] },
			{ meet: ["N"], setup: "leave", on: ["N"] },
		],
	},
	// "my old friend the goose is ..." I decide what to do with something I changed long ago.
	// Seen: it is exactly as I left it.
	{
		id: "old friend",
		run: 1,
		from: 1,
		needs: "friend",
		beats: [
			{ setup: "friend", brings: ["N"], oldFriend: true, on: ["N"] },
			{ meet: ["N"], setup: "leave", on: ["N"] },
		],
	},
	// "in a puddle i see i am ..." I decide what I am, before I know what is coming.
	// Seen: the rider changes, and so does the next meeting.
	{
		id: "looking glass",
		run: 2,
		from: 1,
		beats: [
			{ setup: "me", on: ["me"] },
			{ setup: "arrive", brings: ["N"], on: ["N"] },
			{ meet: ["N"], setup: "leave", on: ["N"] },
		],
	},
	// "a bell rings and we are all ..." I decide one word for everyone at once: them, me and the end.
	// Seen: the whole picture changes.
	{
		id: "weather",
		run: 2,
		from: 1,
		beats: [
			{ setup: "pair", brings: ["N", "M"], on: ["N"] },
			{ setup: "sky.all", on: ["N", "M", "end", "me"] },
			{ meet: ["N"], setup: "next", on: ["M"] },
			{ meet: ["M"], setup: "leave", on: ["M"] },
		],
	},
	// "behind them both a bee is ..." I decide where to start a chain of three.
	// Seen: dominoes, towards me or away.
	{
		id: "queue",
		run: 2,
		from: 2,
		beats: [
			{ setup: "queue.first", brings: ["N", "M"], on: ["N"] },
			{ setup: "queue.last", brings: ["K"], on: ["K"] },
			{ meet: ["N"], setup: "next", on: ["M"] },
			{ meet: ["M"], setup: "next", on: ["K"] },
			{ meet: ["K"], setup: "leave", on: ["K"] },
		],
	},
	// "the road loops back to a wolf that is ..." I decide how to get past what I built to stop the end.
	// Seen: the road bends right round and what was behind is ahead.
	{
		id: "roundabout",
		run: 2,
		from: 2,
		needs: "back",
		beats: [
			{ setup: "round.again", loopsBack: true, on: ["back"] },
			{ meet: ["back"], setup: "leave", on: ["back"] },
		],
	},
	// "i carry a goose that is ..." I decide a word for something that touches all I touch.
	// Seen: it rides behind me and reacts to whatever we pass.
	{
		id: "passenger",
		run: 3,
		from: 1,
		beats: [
			{ setup: "rider.on", brings: ["N"], on: ["N"] },
			{ setup: "arrive", brings: ["M"], before: "N", on: ["M"] },
			{ meet: ["M"], pass: ["N"], setup: "rider.off", on: ["N"] },
		],
	},
	// "i write home that a moon is ..." I decide a word for something I meet two scenes from now.
	// Seen: a tiny far thing changes on the horizon.
	{
		id: "letter",
		run: 3,
		from: 1,
		beats: [
			{ setup: "letter.send", brings: ["mail"], on: ["mail"] },
			{ setup: "arrive", brings: ["N"], on: ["N"] },
			{ meet: ["N"], setup: "leave", on: ["N"] },
		],
	},
	// "the moon i wrote about is ..." I decide whether to stand by what I wrote.
	// Seen: it arrives as written.
	{
		id: "delivery",
		run: 3,
		from: 1,
		needs: "mail",
		beats: [
			{ setup: "letter.come", brings: ["mail"], on: ["mail"] },
			{ meet: ["mail"], setup: "end", on: ["end"] },
		],
	},
	// "the end writes that a wolf is ..." I decide which of the end's own words does least harm.
	// Seen: red letters, the end leaning in with a pen.
	{
		id: "red ink",
		run: 3,
		from: 2,
		beats: [
			{ setup: "red.it", brings: ["N"], on: ["N"], red: true },
			{ meet: ["N"], setup: "leave", on: ["N"] },
			{ setup: "red.me", on: ["me"], red: true },
			{ setup: "arrive", brings: ["M"], on: ["M"] },
			{ meet: ["M"], setup: "end", on: ["end"] },
		],
	},
	// "a bee and a whale are both ..." I decide one word that suits two things.
	// Seen: both change together.
	{
		id: "two at once",
		run: 4,
		from: 1,
		beats: [
			{ setup: "both", brings: ["N", "M"], on: ["N", "M"] },
			{ meet: ["N"], setup: "next", on: ["M"] },
			{ meet: ["M"], setup: "end", on: ["end"] },
		],
	},
	// "i sell a word so nothing is ..." I decide a word I never get again, for one that is in every gap until the next place.
	// Seen: everything that was that word stops being it.
	{
		id: "shop",
		run: 4,
		from: 2,
		beats: [
			{ setup: "shop.sell", on: [], gap: "sell" },
			{ setup: "shop.buy", on: [], gap: "buy" },
		],
	},
	// "in the mirror a bear is ..." I decide the word that is the wrong way round.
	// Seen: the word lands and its opposite happens.
	{
		id: "in the mirror",
		run: 3,
		from: 1,
		only: "mirror",
		beats: [
			{ setup: "mirror.it", brings: ["N"], on: ["N"] },
			{ meet: ["N"], setup: "leave", on: ["N"] },
		],
	},
	// "i tell a church that a bee is ..." I decide one word for this and for whatever is next.
	// Seen: the word bounces off the hill onto the next thing.
	{
		id: "in the valley",
		run: 2,
		from: 1,
		only: "valley",
		beats: [
			{ setup: "valley.it", brings: ["N", "M"], on: ["N"] },
			{ meet: ["N"], setup: "next", on: ["M"] },
			{ meet: ["M"], setup: "leave", on: ["M"] },
		],
	},
];
/** The way into a place: where to go, a new way to speak, and the first thing there. The end takes the long way round, so this is the rest. */
export const FORK: Beat[] = [
	{ setup: "fork.to", on: [], gap: "place", rest: true },
	{ setup: "learn.to", on: [], gap: "learn", rest: true },
	{ setup: "arrive", brings: ["N"], on: ["N"] },
	{ meet: ["N"], setup: "leave", on: ["N"] },
];

export interface Boss {
	id: "hill" | "editor" | "end";
	beats: Beat[];
}
export const BOSSES: Boss[] = [
	// The hill that is a whale. It tests stacking: four words on one enormous thing, reacting with each other while I stand on it.
	// I get off the far end, and the biggest thing in the run is now in the way of the end.
	{
		id: "hill",
		beats: [
			{ setup: "hill.one", brings: ["hill"], on: ["hill"] },
			{ setup: "hill.two", on: ["hill"] },
			{ setup: "hill.three", on: ["hill"] },
			{ meet: ["hill"], setup: "hill.four", on: ["hill"] },
		],
	},
	// The editor. It tests chains: nothing I say of it sticks, so its neighbours have to do it.
	// A neighbour burns, soaks, calms or eats it. Otherwise it bites on my way through.
	{
		id: "editor",
		beats: [
			{ setup: "editor.one", brings: ["editor"], on: ["editor"], undone: true },
			{ setup: "editor.by", brings: ["N"], before: "editor", on: ["N"] },
			{ setup: "editor.next", brings: ["M"], on: ["M"] },
			{ meet: ["N", "editor"], setup: "next", on: ["M"] },
			{ meet: ["M"], setup: "end", on: ["end"] },
		],
	},
	// The end. It tests everything: the end is in front now, and I ride into it by the same rule as any wolf.
	// It is met as the last thing I made it. Tiny is a hop, paper is a door, an end nobody changed bites.
	{
		id: "end",
		beats: [
			{ setup: "last.end", on: ["end"] },
			{ setup: "red.me", on: ["me"], red: true },
			{ setup: "friend", brings: ["N"], oldFriend: true, on: ["N"] },
			{ meet: ["N"], setup: "leave", on: ["N"] },
			{ setup: "me", on: ["me"] },
			{ setup: "last.word", on: ["end"] },
			{ meet: ["end"], setup: "last.how", on: [], gap: "ending" },
		],
	},
];
