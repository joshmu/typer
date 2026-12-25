// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What one place may say about its own light, camera and feeling. See
 * README.md.
 */
import type * as THREE from "three";
import type { Shot } from "../camera";
import type { Fuel } from "../lamp";
import type { Stage, Thing } from "../stage";

/**
 * All numbers, so that one place can ease into the next. Set back to `REST`
 * before every frame. Colours are three numbers; light that falls on things is
 * linear, light in the air is as seen on the screen.
 */
export const REST = {
	/** What is left of the day. */
	sun: 1,
	fill: 1,
	mist: 1,
	sky: 1,
	/**
	 * How dark it is for things that glow of themselves: at 1 they show only what
	 * a lamp shows.
	 */
	dark: 0,
	/** The mist, nearer or further. */
	near: 1,
	far: 1,
	/**
	 * The bank of lit air behind the giant: how strong, how large, how much of
	 * what is painted there shines through it, how much of the sky a big word
	 * takes.
	 */
	bank: 1,
	big: 1,
	keep: 0,
	took: 1,
	/** The whole sky in the word's colour, and for as long as this says so. */
	skyK: 0,
	/** The low light, the rider's patch, the end's red disc. */
	low: 1,
	patch: 1,
	red: 1,
	/**
	 * The bank again, further off: how strong the first and the second, how far
	 * apart in metres, how far to the side.
	 */
	echo1: 0,
	echo2: 0,
	echoGap: 18,
	echoSide: 6,
	/** The bank again in the water, in another colour. */
	twin: 0,
	twinR: 1,
	twinG: 1,
	twinB: 1,
	/** The light round the full stop. */
	corona: 0.25,
	coronaR: 0.97,
	coronaG: 0.94,
	coronaB: 0.87,
	/**
	 * What answers a word: how much, its colour, how far the ring has run.
	 * `ansAt` says from where.
	 */
	ansK: 0,
	ansR: 1,
	ansG: 1,
	ansB: 1,
	ansGo: 999,
	/**
	 * From under the ground: how much, its colour, how many metres up it reaches.
	 */
	upK: 0,
	upR: 1,
	upG: 0.5,
	upB: 0.2,
	upTo: 14,
	/** The place's own bright air and the air below the road take this colour. */
	airK: 0,
	airR: 1,
	airG: 1,
	airB: 1,
	/**
	 * How much light bodies take: low, and a giant stays a black shape even with
	 * a lamp in front of him.
	 */
	body: 1,
	/** All the lamps together. */
	lampK: 0,
	/**
	 * The colour of the light on things, mixed in by `tintK`; the colour in the
	 * shadows, mixed in by `shadeK`.
	 */
	tintK: 0,
	tintR: 1,
	tintG: 1,
	tintB: 1,
	shadeK: 0,
	shadeR: 0.4,
	shadeG: 0.5,
	shadeB: 0.7,
};
export type Mood = typeof REST;

export interface World {
	stage: Stage;
	clock: number;
	calm: boolean;
	/**
	 * The last word that came true. `t` is its age, `live` as long as it burns,
	 * `fresh` for its first seconds.
	 */
	word: {
		axis: string;
		dir: number;
		t: number;
		live: boolean;
		fresh: boolean;
		of: Thing | "end" | null;
		hue: THREE.Color;
		core: THREE.Color;
		/** The colour it is on its way to. */
		to: THREE.Color;
		n: number;
	};
	/** Where the rider is, where the word's bank stands and how large it is. */
	me: THREE.Vector3;
	at: THREE.Vector3;
	size: number;
	/** Away from the reader, and to the right of the picture, on the ground. */
	n: THREE.Vector3;
	r: THREE.Vector3;
	/**
	 * Letters a second, and how much noise he has made lately, 0 to 1: mistakes,
	 * and speed.
	 */
	pace: number;
	noise: number;
	/** What is asleep here has woken. */
	woke: boolean;
	/**
	 * This is the room under the shaft (the move `hush`), not the road through
	 * the nursery.
	 */
	room: boolean;
	/** The end: where, how large, how many metres behind. */
	end: THREE.Vector3;
	endK: number;
	lead: number;
	lamps: Lamps;
	/** From where the answer runs. */
	ansAt: THREE.Vector3;
	/** Where the ground is, for the light from under it. */
	floor: number;
	/** Put the bank somewhere else than behind the giant: null leaves it. */
	bankAt: { at: THREE.Vector3; size: number; behind: number } | null;
	/** Where the light on things comes from, if not from the bank. */
	sunFrom: THREE.Vector3 | null;
	/** A lamp that throws growing shadows. */
	shade: {
		at: THREE.Vector3;
		to: THREE.Vector3;
		fov: number;
		far: number;
	} | null;
	/** Whether that lamp is lamp 0 (true) or the sun. */
	shadeLamp: boolean;
	/**
	 * The sea wall, the shelves, anything too large to come and go: drawn this
	 * much higher.
	 */
	tall: number;
	/** Beat of the place, 0 open to 1 shut. */
	bite: number;
}
export interface Lamps {
	readonly n: number;
	put(
		i: number,
		x: number,
		y: number,
		z: number,
		reach: number,
		colour: THREE.Color,
		k: number,
	): void;
	off(i: number): void;
	at(i: number): THREE.Vector3;
	k(i: number): number;
}
export interface Flavour {
	id: string;
	fuel?(f: Fuel, axis: string, dir: number): Partial<Fuel>;
	frame(w: World, m: Mood, dt: number): void;
	said?(w: World): void;
	key?(w: World, good: boolean): void;
	over?(w: World, won: boolean): void;
	camera?(shot: Shot, w: World, view: number): Shot;
	views?: string[];
	make?(stage: Stage): THREE.Object3D;
	reset?(): void;
}
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const ease = (a: number, b: number, x: number) => {
	const k = clamp((x - a) / (b - a));
	return k * k * (3 - 2 * k);
};
/**
 * Up at once at `at`, and away again in `s` seconds. In calm it comes as slowly
 * as it goes.
 */
export const flash = (t: number, at: number, s: number, calm: boolean) =>
	calm
		? ease(at, at + 0.7, t) * (1 - ease(at + 0.7, at + 0.7 + s * 2, t))
		: t < at
			? 0
			: ease(at, at + 0.035, t) * Math.exp(-(t - at) / s);
