import type { Model, V3 } from "../kit";
import type { Sky } from "../light";

export type PlaceId = "field" | "library" | "harbour";

/** The land at a point. */
export interface Land {
	y: number;
	colour: number;
	/** How much of each pattern shows, 0 to 1: furrows, print, water, ice. */
	marks: [number, number, number, number];
}

/** One kind of prop: its shape, how often it comes and where it stands. */
export interface Kind {
	name: string;
	model: (model: Model) => void;
	/** Metres along the road between one and the next. */
	step: number;
	/** Nearest and farthest z from the road. */
	z: [number, number];
	size?: [number, number];
	/** Stretch in y, for variety. */
	tall?: [number, number];
	yaw?: [number, number];
	/** Height above the road, for things that do not stand on the land. */
	air?: [number, number];
	/** How far it is set into the ground. A kind with a `sink` may also stand in water. */
	sink?: number;
	/** How the whole thing moves: 0 stands, 1 floats on water, 2 flies in a wide ring, 3 drifts like a page or a seed, 4 hops like spray. */
	does?: 0 | 1 | 2 | 3 | 4;
	speed?: number;
	shadow?: boolean;
	/** Radius of the soft dark patch under it. */
	patch?: number;
	/** Halos: offset, radius, colour, strength. */
	glow?: [V3, number, number, number][];
	/** Where the ground is for the baked shading. Left out it is 0, null is for things in the air. */
	floor?: number | null;
	/** How far it may stray along the road from its place in the row, as a share of `step`. */
	jitter?: number;
	/** The share that stands. The rest are left out. */
	chance?: number;
}

/** A shape of land, a sky, and the kinds of prop that stand in it. */
export interface Place {
	id: PlaceId;
	name: string;
	sky: Sky;
	road: { block: number; ink: number };
	wind: number;
	/** `away` is the signed distance from the road, positive on the camera's side. */
	land: (x: number, z: number, away: number) => Land;
	kinds: Kind[];
}
