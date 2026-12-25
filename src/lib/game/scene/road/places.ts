/** What the country is made of. Orange belongs to the rider, red to threats and blue to help, so no prop may use them:
 * there are no red roofs, and the sea is bottle green.
 *
 * The order of `kinds` in a place is part of its seed. Moving a row moves every prop in the country. */
import { field } from "./places/field";
import { harbour } from "./places/harbour";
import { library } from "./places/library";
import type { Place, PlaceId } from "./places/place";

export type { Kind, Land, Place, PlaceId } from "./places/place";
export { type Spot, spot } from "./places/spot";

export const PLACES: Record<PlaceId, Place> = { field, library, harbour };
