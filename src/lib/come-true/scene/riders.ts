/** Who the player can be. Nothing else in the scene knows their names. */
import type * as THREE from "three";
import { takenFrom } from "../made/bodies/heroes/kind";
import { vellum } from "../made/bodies/heroes/vellum";
import type { Rider } from "./bodies";

/** Where on the end the thing it took sits, from the hinge of its jaw. The end
 * looks along +x. */
export interface Perch {
	at: [number, number, number];
	turn: [number, number, number];
	big: number;
}

export interface RiderKind {
	/** What is typed to choose him, in small letters. */
	id: string;
	name: string;
	/** His one strong colour, as seen on the screen. */
	hue: number;
	goes: "runs" | "hovers" | "slides" | "swings" | "bounds" | "glides" | "swims";
	/** Metres to the top of him, for a camera. */
	tall: number;
	perch?: Perch;
	make(): Rider;
	/** What the end takes, as a thing of its own with its middle at 0. */
	taken(): THREE.Mesh;
}

export const RIDERS: RiderKind[] = [
	{
		id: "vellum",
		name: "Vellum",
		hue: vellum.hue,
		goes: "hovers",
		tall: vellum.tall,
		perch: vellum.perch,
		make: () => vellum.body(),
		taken: () => takenFrom(vellum),
	},
];

/** Whoever is asked for, or the one the game begins with. */
export const riderBy = (id = ""): RiderKind =>
	RIDERS.find((rider) => rider.id === id) ?? RIDERS[0];
