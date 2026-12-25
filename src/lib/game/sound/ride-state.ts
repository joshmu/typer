import type { Axis } from "../contract";
import { type Chord, chordOn, type Direction } from "./harmony";
import { type Place, placeOf } from "./places";
import type { Player } from "./player";

/** A true word, still colouring the keys. */
export interface Coat {
	axis: Axis;
	direction: Direction;
	keysLeft: number;
}

/** What the parts of the music know about one ride. They share one of these. */
export interface RideState {
	readonly player: Player;
	placeId: string;
	place: Place;
	chord: Chord;
	/** Danger, eased: 0 to 1. */
	fear: number;
	/** Seconds since the last key. */
	idle: number;
	/** The player's usual seconds between keys. */
	keyGap: number;
	/** Seconds that the end is still being held back. */
	heldFor: number;
	/** Melody notes that have been played, for the end to eat. */
	melody: number[];
	/** The last true word, on the player's keys and on the end's voice. */
	coat: Coat | null;
	endCoat: Coat | null;
}

export function createRideState(player: Player, bpm: number): RideState {
	const place = placeOf("field");
	return {
		player,
		placeId: "field",
		place,
		chord: chordOn(place, 0),
		fear: 0,
		idle: 0,
		keyGap: 60 / Math.max(30, bpm) / 4,
		heldFor: 0,
		melody: [],
		coat: null,
		endCoat: null,
	};
}
