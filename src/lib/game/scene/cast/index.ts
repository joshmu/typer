/**
 * The cast: every body in the game, modelled, skinned and animated. Nothing is fetched until it is asked for.
 *
 *   const who = needs(run);
 *   await load(who.now, { budget: 50 });
 *   await warm(renderer, scene, camera);                                 // before the first key
 *   load(who.later).then(() => warm(renderer, scene, camera));           // while playing: a few milliseconds of any frame
 *   makeBody("wolf");                                                    // once it is loaded
 *   drop(["wolf"]);                                                      // when its place is left behind
 *
 * How to add or change one is in docs/game-models.md.
 */
export { Actor } from "./actor";
export { forgetCard, warm } from "./card";
export { End } from "./end/end";
export { drop, everyone, load, loaded, makeBody, stats } from "./library";
export type { Layer, Nature } from "./nature";
export { CAST } from "./natures";
export { needs } from "./needs";
export { OPTIONS } from "./options";
export { Rider } from "./rider/rider";
export type { Mode } from "./rider/strides";
export { sizeOf } from "./size";
