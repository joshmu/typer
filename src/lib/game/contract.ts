/** What the parts of the game agree on. Each part is built and tested alone against these. */
import type * as THREE from "three";

/** Everything in the world is these few numbers. Words move them, rules read
 * them. 0 is ordinary, and the range is -2 to 2 (size to 3). */
export interface State {
	size: number;
	heat: number;
	noise: number;
	heart: number;
	body: number;
	water: number;
}
export type Axis = keyof State;

/** Something a thing does once, after which it goes back to living in its state. */
export type Act =
	| "arrive"
	| "notice"
	| "become"
	| "met"
	| "strain"
	| "eat"
	| "wake"
	| "leave"
	| "shatter"
	| "burnUp"
	| "melt"
	| "cheer";

/** The body of one thing. Owns no rules: it shows the state it is given. */
export interface Body {
	readonly root: THREE.Object3D;
	/** Size at state.size 0, feet at y = 0, facing -X (towards the rider). */
	readonly bounds: { width: number; height: number; depth: number };
	/** Path the road can take over or through this body, in local space, from the rider's side to the far side. */
	path(
		state: State,
		how: "over" | "through" | "under" | "along",
	): THREE.Curve<THREE.Vector3> | null;
	/** Change state. Eases over about 0.35 s unless `snap`. */
	set(state: State, snap?: boolean): void;
	act(what: Act): void;
	update(dt: number): void;
	dispose(): void;
}
export type MakeBody = (noun: string) => Body;

/** One letter of road. Positions come from the staging, never from the rules. */
export interface Letter {
	ch: string;
	x: number;
	y: number;
	z: number;
	yaw: number;
	pitch: number;
	/** Lean of the letter face towards the reader, in radians. */
	tilt?: number;
	/** Bank of the road here, in radians. */
	roll?: number;
	/** How far the post under the letter reaches down. */
	post?: number;
	tone: "road" | "noun" | "choice" | "help" | "threat" | "far" | "near";
	state: "ahead" | "next" | "done" | "missed" | "crumbling";
}
/** Draws hundreds of letters in a handful of draw calls. `set` touches only that letter. */
export interface Road {
	add(l: Letter): number;
	set(id: number, change: Partial<Letter>): void;
	remove(id: number): void;
	update(dt: number): void;
	dispose(): void;
}

/** Something that happened, in order. The rules emit these; pictures and sound only listen. */
export type Happening =
	| {
			kind: "key";
			good: boolean;
			streak: number;
			/** The letter or space that was typed. */
			ch?: string;
	  }
	| { kind: "said"; word: string; axis: Axis | null; dir: 1 | -1; of: string }
	| { kind: "chain"; what: string; a: string; b?: string; depth: number }
	| { kind: "met"; how: string; thing: string; letters: number }
	| { kind: "held"; thing: string; letters: number }
	| { kind: "place"; id: string }
	| { kind: "hurt"; hp: number }
	| { kind: "over"; won: boolean };

/** Music and sound. `danger` is 0 (safe) to 1 (caught). Never blocks, never schedules in the past. */
export interface Score {
	start(ctx: BaseAudioContext, bpm: number): void;
	hear(h: Happening): void;
	danger(k: number): void;
	advance(dt: number): void;
	stop(): void;
}
