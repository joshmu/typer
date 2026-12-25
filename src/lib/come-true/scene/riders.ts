/**
 * Who the player can be, and how each gets along. What they say and how they
 * are won is in made/stage/who.ts. Nothing else in the scene knows their names.
 * A body is code of its own, fetched when somebody asks for it. To bring one
 * in: a line in `BODIES`, a line in `GOES`, and run scripts/game/port.
 */
import type * as THREE from "three";
import type { Kind } from "../made/bodies/heroes/kind";
import type { Who } from "../made/bodies/people/who";
import { type Says, WHO } from "../made/stage/who";
import type { Rider } from "./bodies";

/** Where on the end the thing it took sits, from the hinge of its jaw. The end
 * looks along +x. */
export interface Perch {
	at: [number, number, number];
	turn: [number, number, number];
	big: number;
}

interface Body {
	/** Metres to the top of them, for a camera. */
	tall: number;
	perch: Perch;
	make(): Rider;
	/** What the end takes, as a thing of its own with its middle at 0. */
	taken(): THREE.Mesh;
}

type Going =
	| "runs"
	| "hovers"
	| "slides"
	| "swings"
	| "bounds"
	| "glides"
	| "flows"
	| "swims"
	| "grinds";

export interface RiderKind extends Says, Body {
	goes: Going;
}

async function hero(kind: Kind, tall = kind.tall): Promise<Body> {
	const { takenFrom } = await import("../made/bodies/heroes/kind");
	return {
		tall,
		perch: kind.perch,
		make: () => kind.body(),
		taken: () => takenFrom(kind),
	};
}

const CAP: Perch = {
	at: [1.12, 1.36, 0.05],
	turn: [0.12, Math.PI, 0.1],
	big: 2.1,
};

async function person(who: Who): Promise<Body> {
	const { Rider: Runner, capOf } = await import("../made/bodies/rider");
	return {
		tall: 1.95,
		perch: CAP,
		make: () => new Runner(who),
		taken: () => capOf(who),
	};
}

const BODIES: Record<string, () => Promise<Body>> = {
	vellum: async () =>
		hero((await import("../made/bodies/heroes/vellum")).vellum, 3.4),
	toll: async () => hero((await import("../made/bodies/heroes/toll")).toll),
	juno: async () =>
		person((await import("../made/bodies/people/sprinter")).sprinter),
	benthe: async () =>
		hero((await import("../made/bodies/heroes/benthe")).benthe),
	holt: async () => hero((await import("../made/bodies/heroes/holt")).holt),
	crake: async () => hero((await import("../made/bodies/heroes/crake")).crake),
	pavane: async () =>
		hero((await import("../made/bodies/heroes/pavane")).pavane),
	nobody: async () =>
		hero((await import("../made/bodies/heroes/nobody")).nobody),
	atrament: async () =>
		hero((await import("../made/bodies/heroes/atrament")).atrament),
	ione: async () => person((await import("../made/bodies/people/bride")).bride),
};

const GOES: Record<string, Going> = {
	vellum: "hovers",
	toll: "slides",
	juno: "runs",
	benthe: "swims",
	holt: "bounds",
	crake: "glides",
	pavane: "swings",
	nobody: "grinds",
	atrament: "flows",
	ione: "runs",
};

export const RIDERS: readonly string[] = WHO.map(({ id }) => id);

const here = new Map<string, RiderKind>();
/** Whoever a stage begins with when it isn't told. */
let first = RIDERS[0];

/** Has the code of a rider here. */
export async function fetchRider(id: string): Promise<RiderKind> {
	const old = here.get(id);
	if (old) return old;
	const says = WHO.find((who) => who.id === id);
	if (!says) throw new Error(`nobody is called ${id}`);
	const kind = { ...says, goes: GOES[id], ...(await BODIES[id]()) };
	here.set(id, kind);
	return kind;
}

/** The stage makes its first rider by itself, and it is this one. */
export function beginWith(id: string) {
	first = id;
}

/** Somebody who has been fetched. */
export function riderBy(id = first): RiderKind {
	const kind = here.get(id);
	if (!kind) throw new Error(`${id} has not been fetched`);
	return kind;
}

/** Whoever the rules call this, or the first of all. */
export const idOfRule = (rule?: string): string =>
	WHO.find((who) => who.rule === rule)?.id ?? RIDERS[0];
