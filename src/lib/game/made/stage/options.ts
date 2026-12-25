// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What somebody may set for himself (`briefs/release/SETTINGS.md`). The page
 * keeps it and hands it over whole, `stage.options(o)`; unknown or missing
 * values are the ordinary ones. Sound is the score's and `pressure` the core's:
 * they pass through here unread.
 */
import * as THREE from "three";
export interface Options {
	sound: {
		all: number;
		music: number;
		keys: number;
		world: number;
		air: number;
		night: boolean;
		mono: boolean;
		away: boolean;
	};
	picture: {
		quality: "auto" | "low" | "medium" | "high";
		shake: number;
		flashes: "full" | "soft";
		calm: "system" | "on" | "off";
		speedLines: boolean;
	};
	words: {
		size: 1 | 1.15 | 1.3;
		blocks: "road" | "stone" | "iron";
		face: "game" | "clear";
		mark: "orange" | "blue" | "white";
		plain: boolean;
		hints: boolean;
	};
	play: {
		pressure: "gentle" | "even" | "fierce";
		lanes: "all" | "fewer";
		wpm: boolean;
		pauseAway: boolean;
	};
}
export type Some<T> = {
	[K in keyof T]?: T[K] extends object ? Some<T[K]> : T[K];
};
/** What the scene itself reads. */
export interface Seen {
	quality: Options["picture"]["quality"];
	shake: number;
	soft: boolean;
	calm: boolean;
	lines: boolean;
	size: number;
	blocks: Options["words"]["blocks"];
	face: Options["words"]["face"];
	mark: Options["words"]["mark"];
	plain: boolean;
	hints: boolean;
	fewer: boolean;
}
const one = <T>(v: unknown, of: readonly T[], or: T): T =>
	of.includes(v as T) ? (v as T) : or;
const flag = (v: unknown, or: boolean) => (typeof v === "boolean" ? v : or);
export function read(o: Some<Options> = {}, still = false): Seen {
	const p = o.picture ?? {};
	const w = o.words ?? {};
	const calm = one(p.calm, ["system", "on", "off"] as const, "system");
	const shake = Number(p.shake ?? 1);
	return {
		quality: one(p.quality, ["auto", "low", "medium", "high"] as const, "auto"),
		shake: Number.isFinite(shake) ? Math.max(0, Math.min(1, shake)) : 1,
		soft: p.flashes === "soft",
		calm: calm === "system" ? still : calm === "on",
		lines: flag(p.speedLines, true),
		size: one(w.size, [1, 1.15, 1.3] as const, 1),
		blocks: one(w.blocks, ["road", "stone", "iron"] as const, "road"),
		face: one(w.face, ["game", "clear"] as const, "game"),
		mark: one(w.mark, ["orange", "blue", "white"] as const, "orange"),
		plain: flag(w.plain, false),
		hints: flag(w.hints, true),
		fewer: o.play?.lanes === "fewer",
	};
}
/**
 * The next letter and his cloth, and what the first letter of either of several
 * wears beside it.
 */
export const MARKS = {
	orange: { next: 0xff7a1a, either: 0xf7f9f7 },
	blue: { next: 0x2f9bff, either: 0xf7f9f7 },
	white: { next: 0xffffff, either: 0x8ea3ad },
} as const;
/**
 * His cloth, for everybody who is drawn as a rider is: a colour, and whether it
 * is used.
 */
export const CLOTH = { value: new THREE.Vector4(1, 0.1, 0.01, 0) };
