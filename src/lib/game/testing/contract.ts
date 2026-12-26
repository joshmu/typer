/**
 * What `window.__comeTrue` is on `/game?testMode=1`: all that a script needs to
 * play a ride again, step it, draw it and measure it.
 *
 * This is a contract. The verification scripts and the tests in e2e/ use these
 * and nothing else, so that the game behind them can be replaced. A new version
 * has to keep every name here and what it means. Nobody loads any of it without
 * `testMode`.
 */
import type { Game } from "../game";

/** choosing: a name is asked for, which a pinned `seed` leaves out. waiting:
 * laid, and no key yet. ended: the sentence is shown as one page. */
export type Phase = "choosing" | "waiting" | "riding" | "ended";
/** How finely the picture is drawn. */
export type Level = "high" | "middle" | "low";

/** What a ride starts from. Only the game knows what is in it. */
export interface Setup {
	seed: number;
}

/** The ride in numbers, as far as anybody outside may rely on them. */
export interface View {
	/** Seconds since the first key. */
	time: number;
	wpm: number;
	/** Letters ridden. */
	ground: number;
	place: string;
	chapter: number;
	/** Which ride of this player it is, from 1. */
	run: number;
	/** Letters between the rider and the pursuer. */
	lead: number;
	/** 0 safe, 1 caught. */
	danger: number;
	/** Right keys in a row. */
	streak: number;
	/** He can be caught once more. */
	hat: boolean;
	over: "" | "won" | "lost";
	/** What ended it, in words. */
	why: string;
	/** Who rides, as the rules call them. */
	hero: { id: string } | null;
	/** Where the road runs in lanes: the one he is in, and of how many. */
	lane: { mine: number; of: number } | null;
	/** Times he has changed lane. */
	hops: number;
	ahead: { noun: string }[];
	behind: { noun: string }[];
}

/** The three that must stand out from whatever is behind them. "ahead" is
 * whoever a word has just changed, then whoever the choice in front is about,
 * and otherwise the next one along the road. */
export type Who = "rider" | "pursuer" | "ahead";

/** A ride as it was typed. Each key has the sixtieths of a second before it. */
export interface Recording {
	setup: Setup;
	keys: [steps: number, letter: string][];
	/** Sixtieths of a second after the last key. */
	steps: number;
}

export interface Now {
	phase: Phase;
	/** Letters that would be right now. Several at a choice, one for each option. */
	wants: string[];
	/** What is still to be typed up to the next choice. Empty at a choice. */
	text: string;
	/** The words on offer. Empty when this is not a choice. */
	options: string[];
	view: View;
	/** What has been said so far, a paragraph for each place. */
	sentence: string[];
	/** Names of what he has found and still carries. */
	finds: string[];
	quality: Level;
}

/** What the last picture cost. */
export interface Cost {
	drawCalls: number;
	triangles: number;
	geometries: number;
	textures: number;
	programs: number;
}

/** One letter as it is in the picture, in CSS pixels from the top left. */
export interface LetterSeen {
	/** The same for as long as the letter lies there. */
	id: number;
	letter: string;
	/** Height of a small letter such as an x. */
	px: number;
	x: number;
	y: number;
	/** Its middle is in the picture. */
	onScreen: boolean;
	/** Something solid stands in front of most of it. */
	covered: boolean;
}

export interface Sample {
	/** Seconds since the ride was laid. */
	time: number;
	/** The camera's name for what it is doing. */
	shot: string;
	/** The next letters to type, spaces left out: seven, or fewer where the road
	 * is only laid as far as the next choice. */
	next: LetterSeen[];
	/** The plate of a space, while a space is what has to be typed. */
	space: { x: number; y: number; px: number } | null;
	/** Every letter of every option, while there is a choice in front, or of
	 * every name that can be typed, while one is asked for. */
	options: LetterSeen[] | null;
	/** Whose noun "ahead" is now, or null when nobody is near. */
	ahead: string | null;
}

/** Something loose that has come before what has to be seen, or that takes up a
 * good deal of the picture. */
export interface InTheWay {
	/** How much of the picture its outline has inside, from 0 to 1. */
	share: number;
	hidesRider: boolean;
	/** The ids of the next letters that it is before. */
	letters: number[];
}

export type Point = [x: number, y: number, z: number];

export interface Limb {
	name: string;
	/** Where the part that touches is, in the world. */
	at: Point;
	/** How high the road is there, or null when there is no road under it. */
	road: number | null;
	/** The game means it to be standing still on the road in this frame. */
	planted: boolean;
}

export interface BodyNow {
	/** "rider", "pursuer", or the noun of a thing, with a number behind it from
	 * the second of its kind on. Somebody small is there twice: far off under his
	 * own name, and "by the road". "far off" is a figure of nobody who is here. */
	who: string;
	at: Point;
	/** It is coming up from behind the land, or going down behind it, which is
	 * quicker than anybody moves. */
	isPassing?: true;
	/** Feet or hands that touch the road. Empty for a body that has none. */
	limbs: Limb[];
}

export interface TestHandle<Inside = Game> {
	// ---- a ride that somebody is typing

	inspect(): Now;
	/** What has been typed of the ride that is on now, for `replay`. */
	recording(): Recording;
	/** Moves the ride on without drawing it, then draws once. */
	skip(seconds: number): void;

	// ---- a ride that a script is stepping

	/**
	 * Lays this ride and takes the clock away from the browser: from here on
	 * time moves only through `advance`. Everybody is fetched first and chance is
	 * seeded, so the same recording always gives the same pictures.
	 */
	replay(setup: Setup, keys: Recording["keys"], level?: Level): Promise<void>;
	/** One frame's worth of time, with the keys that fall due. Draws nothing.
	 * Gives back how many keys are still to come. */
	advance(seconds: number): number;
	/** Draws. With a name, draws the same picture without them, and is false if
	 * they were not there to leave out. */
	draw(without?: Who): boolean;
	/** Waits until the graphics card has finished what it was given. */
	gpu(): void;
	info(): Cost;
	sample(): Sample;
	bodies(): BodyNow[];
	/** What has been thrown or has fallen, and is now before the rider or one of
	 * the next letters, or large in the picture. */
	inTheWay(): InTheWay[];

	/** The game itself, for tests of how this version is made. Not a part of
	 * the contract. */
	readonly game: Inside;
}

declare global {
	interface Window {
		/** Only with ?testMode=1. */
		__comeTrue?: TestHandle;
	}
}
