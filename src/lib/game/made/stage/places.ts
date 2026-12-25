// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Nine places. What each is made of lives in `../places/`: `plan.ts` light and
 * colours, `land.ts` the lie of the land, `shapes.ts` what stands in it,
 * `surface.ts` and `ground.ts` what it is like up close. This file only joins
 * them. The library is in `library/`.
 */

import type * as THREE from "three";
import * as LAND from "../places/land";
import { SURF } from "../places/plan";
import * as W from "../places/shapes";
import { Model, type Part } from "../road/kit";
import type { Sky } from "../road/light";
import { type Place as Built, PLACES as MADE } from "../road/places";
import { shaped } from "../road/shaped";
import { hallShapes } from "./library/hall";
import { HALL } from "./library/shelves";
import { DEEP } from "./library/viaduct";
import { LOOK } from "./look";
import type { Sight } from "./scenery";

type Kind = Sight;

export interface Place extends Omit<Built, "id" | "kinds"> {
	id: string;
	kinds: Kind[];
	/** What the light turns into further through the ride. */
	later?: Sky[];
	/** The light while its doors are still ahead. */
	before?: Sky;
	/**
	 * There is no ground here: the road runs over a drop, on a viaduct, and it is
	 * entered by doors.
	 */
	hall?: boolean;
	surf: number;
	/** Too large to come and go: it travels with the rider. */
	far: W.Far[];
	/** How much the ground comes up to meet the road. */
	rise: number;
	/**
	 * What comes up under somebody who stands here is a stack of rock, not a
	 * mound.
	 */
	steep?: boolean;
	/** How much further down the camera looks here, radians. */
	look: number;
	/** What stands for it at a fork, and how high it is drawn. */
	mark: { model: (m: Model) => void; high: number; base?: number };
}
type Tint = (colour: number, top: boolean) => number;
/**
 * The same shape in other colours. Shapes are built by calling a model, so the
 * colours can be changed on their way in.
 */
export function dyed<K extends { model: (m: Model) => void }>(
	k: K,
	tint: Tint,
	more: Partial<K> = {},
): K {
	const at: Record<string, number> = {
		box: 3,
		slab: 3,
		tube: 3,
		ball: 1,
		card: 1,
		raw: 1,
	};
	return {
		...k,
		...more,
		model: (m: Model) => {
			const p: Model = new Proxy(m, {
				get: (o, n: string) => {
					const f = (o as unknown as Record<string, unknown>)[n];
					if (typeof f !== "function") {
						return f;
					}
					const i = at[n];
					return (...a: unknown[]) => {
						if (i !== undefined) {
							a[i] = tint(a[i] as number, false);
							const part = a[i + 1] as Part | undefined;
							if (part?.top !== undefined) {
								a[i + 1] = { ...part, top: tint(part.top, true) };
							}
						}
						if (n === "add") {
							(a[0] as (m: Model) => void)(p);
							return p;
						}
						const r = (f as (...x: unknown[]) => unknown).apply(o, a);
						return r === o ? p : r;
					};
				},
			});
			k.model(p);
		},
	};
}
const sight = (l: Kind[], n: string) =>
	(l.find((k) => k.name === n) as Kind).model;
const far = (l: W.Far[], n: string) =>
	(l.find((k) => k.name === n) as W.Far).model;
void far;
const L = LOOK.places;
const place = (
	id: string,
	name: string,
	wind: number,
	land: Built["land"],
	from: { sights: Kind[]; far: W.Far[] },
	mark: Place["mark"],
	o: Partial<Place> = {},
): Place => {
	const l = L[id];
	let s = l.sky;
	return {
		id,
		name,
		wind,
		land,
		kinds: from.sights,
		far: from.far,
		mark,
		rise: 0.5,
		look: 0,
		surf: l.surf,
		road: l.road,
		sky: l.sky,
		before: l.before && { ...l.sky, ...l.before },
		later: (l.later ?? []).map((t) => (s = { ...s, ...t })),
		...o,
	};
};
const { field, library } = MADE;
const none: W.Far[] = [];
export const PLACES: Record<string, Place> = {
	field: place(
		"field",
		field.name,
		field.wind,
		field.land,
		{ sights: field.kinds, far: none },
		{ model: sight(field.kinds, "old letter"), high: 3.4 },
		{ rise: 0.6 },
	),
	library: place(
		"library",
		library.name,
		0.35,
		() => ({ y: -DEEP, colour: 0x2a221a, marks: [0, 0, 0, 0] }),
		{ sights: HALL, far: none },
		{ model: sight(library.kinds, "shelf"), high: 2.7 },
		{ rise: 0, hall: true },
	),
	harbour: place("harbour", "the harbour", 1.4, LAND.mud, W.harbour, {
		model: (m) => W.ship(m, 40, 6, 15),
		high: 3,
	}),
	valley: place(
		"valley",
		"the valley",
		0.7,
		LAND.drop,
		W.valley,
		{ model: sight(W.valley.sights, "arch and bell"), high: 3.6, base: -12 },
		{ rise: 0, steep: true, look: 0.05 },
	),
	nursery: place("nursery", "the nursery", 0.12, LAND.folds, W.nursery, {
		model: sight(W.nursery.sights, "hand"),
		high: 2.3,
	}),
	circus: place("circus", "the circus", 1.2, LAND.pit, W.circus, {
		model: sight(W.circus.sights, "teeth below"),
		high: 3.4,
	}),
	winter: place("winter", "the winter", 0, LAND.drifts, W.winter, {
		model: sight(W.winter.sights, "small bolt"),
		high: 3.6,
	}),
	mirror: place(
		"mirror",
		"the mirror",
		0.1,
		LAND.still,
		W.mirror,
		{ model: sight(W.mirror.sights, "stairs"), high: 3.2, base: 0 },
		{ rise: 0, look: 0.06 },
	),
	last: place("last", "the last page", 0.4, LAND.page, W.last, {
		model: (m) => {
			m.ball(1.2, 0x070606, { at: [0, 1.2, 0] }, 3);
		},
		high: 2.6,
	}),
};
void SURF;
export const placeOf = (id: string): Place => PLACES[id] ?? PLACES.field;

// ---- shapes, by place and name, in the colours the look gives them. A worker
// makes them a place at a time
const inked = (id: string) => (c: number, top: boolean) =>
	LOOK.prop(c, top, id);
export const kindShape = (id: string, kind: Kind) =>
	shaped(`${id}: ${kind.name}`, () => {
		const m = new Model(kind.floor === undefined ? 0 : kind.floor);
		dyed(kind, inked(id)).model(m);
		const g = m.build();
		if (kind.name === "mast" || kind.name === "tree") {
			/* what stands tall gives in the wind and to a blow */
			const fx = g.getAttribute("fx");
			for (let i = 0; i < fx.count; i++) {
				if (fx.getX(i) === 0) {
					fx.setX(i, 6);
					fx.setY(i, kind.name === "mast" ? 1 : 0.45);
				}
			}
		}
		return g;
	});
export const farShape = (id: string, f: W.Far) =>
	shaped(`${id}, far: ${f.name}`, () => {
		const m = new Model(null);
		dyed(f, inked(id)).model(m);
		return m.build();
	});
/** What stands for the place at a fork. */
export const markShape = (id: string) =>
	shaped(`${id}, mark`, () => {
		const { mark } = PLACES[id];
		const m = new Model(0);
		dyed(mark, inked(id)).model(m);
		const g = m.build();
		if (mark.base !== undefined) {
			const p = g.getAttribute("position") as THREE.BufferAttribute;
			for (let i = 0; i < p.count; i++) {
				p.setY(i, Math.max(mark.base, p.getY(i)) - mark.base);
			}
			g.computeBoundingBox();
		}
		return g;
	});
export function placeShapes(id: string) {
	const p = PLACES[id];
	for (const k of p.kinds) {
		kindShape(id, k);
	}
	for (const f of p.far) {
		farShape(id, f);
	}
	markShape(id);
	if (p.hall) {
		hallShapes();
	}
}
