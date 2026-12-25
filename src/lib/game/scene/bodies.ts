/** What the scene may ask of a body, whoever made it. */
import type * as THREE from "three";
import type { Act, Body, State } from "../contract";

/** `said` is the number a word was just said about, so that somebody who is
 * already at its limit can still show that he heard. */
export type Told = Body & {
	set(state: State, snap?: boolean, said?: keyof State): void;
};

/** Where the road is at `s`, written into `out`. Gives back its heading. */
export type Along = (s: number, out: THREE.Vector3) => number;

/** A light that somebody carries. */
export interface Lantern {
	/** In the world. */
	at: THREE.Vector3;
	hue: THREE.Color;
	/** How strong, 0 to 1 and a little over. */
	k: number;
	/** How far the air glows, and how far the light reaches, in metres. */
	big: number;
	reach: number;
}

/** How a rider gets along the stretch of road he is on. */
export type Mode =
	| "run"
	| "tiptoe"
	| "climb"
	| "slide"
	| "swim"
	| "ride"
	| "leap"
	| "dive"
	| "swing"
	| "balance"
	| "glide"
	| "break";

/** Whoever the player is: a body that is also told how he is getting along. */
export interface Rider extends Told {
	/** World units a second. */
	speed: number;
	mode: Mode;
	/** Lean into a bend. */
	bank: number;
	/** Where he is in his stride: a foot lands at 0 and at 0.5. */
	readonly stride: number;
	hop(seconds?: number): void;
	/** A wrong key. He never stops. */
	stumble(): void;
	/** What the end takes off him, while he has it. */
	readonly hat: THREE.Object3D | null;
	/** 0 to 1, how far he looks round at the end. */
	back?: number;
	/** Pitch of the road that his body does not already have. */
	slope?: number;
	blast?: number;

	// All of this may be left out. Without it he stands on the letter that was
	// typed last, and is leant and hopped for.

	/** Each key, as it is pressed. Whoever has this does his own hopping. */
	tap?(good: boolean, letter: string, streak?: number): void;
	/** He leans and lags by himself: his root stays upright on the road. */
	readonly upright?: boolean;
	/** How far past the typing he may go just now. Set for him. */
	room?: number;
	/** How far ahead of the typing his body is, below 0 behind it. His shadow and
	 * his light go there. */
	o?: number;
	/** Height of the road so far ahead, in the world. Set for him. */
	land?: ((ahead: number) => number) | null;
	/** Throws sparks: from where, which way, how many, what colour. Set for him. */
	spark?: (
		at: THREE.Vector3,
		way: THREE.Vector3,
		count: number,
		hue: number,
	) => void;
	/** Comes down hard. Set for him. */
	stamp?: (at: THREE.Vector3, force: number) => void;
	/** Lines drawn in the world, which need the size of the picture. */
	readonly threads?: { uniforms: { uRes: { value: THREE.Vector2 } } };
	/** Whoever he passes, by noun. Set for him. */
	touched?: string;
	readonly lamp?: Lantern | null;
}

export type EndAct = "swallow" | "stagger" | "win" | Act;

/** The end: the full stop with arms that comes along the road behind him. */
export interface Chaser {
	readonly root: THREE.Object3D;
	/** The middle of its face, in the world. */
	readonly head: THREE.Vector3;
	/** One unit of its own shape in the world, as it is drawn now. It is about
	 * two of them tall. */
	readonly scale: number;
	/** From its middle to its front hand, along the road. */
	readonly arm: number;
	/** The place it is holding on to, while something is in its way. */
	grip: THREE.Vector3 | null;
	/** It stops and listens. */
	hushed: boolean;
	/** 1 a long way back: it lies low and looks up now and then. */
	lurk: number;
	/** The heading that runs left to right across the picture. */
	face: number;
	/** Called with the place on the road where a hand lands. */
	slam: (s: number, at: THREE.Vector3) => void;
	/** Asked where the middle of the nearest letter is, so that hands land on
	 * letters. */
	letterAt: (s: number) => number;
	/** And asked how high the road lies there, or null where there is none: no
	 * hand comes down below it. */
	lid: (x: number, z: number) => number | null;
	/** Takes a letter off the road and eats it: `take` on every frame with where
	 * the hand is, `gone` when it is swallowed. False if its hands are full. */
	grab(
		at: THREE.Vector3,
		take: (hand: THREE.Vector3) => void,
		gone: () => void,
	): boolean;
	set(state: State, snap?: boolean, said?: keyof State): void;
	act(what: EndAct): void;
	reset(s?: number): void;
	/** `s` is where its front hand is on the road, `prey` who it wants, `near` 0
	 * far off and 1 on his heels. */
	update(
		dt: number,
		along: Along,
		s: number,
		prey: THREE.Vector3,
		near: number,
	): void;
}
