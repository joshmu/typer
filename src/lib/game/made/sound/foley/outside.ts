// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The only two things this folder takes from outside it. In `one/sound` these
 * paths are "../../../core/util" and "../contract".
 */

export type { Axis, Happening, Score, State } from "../../../contract";
export { clamp, damp, lerp, Rng } from "../../../util";
