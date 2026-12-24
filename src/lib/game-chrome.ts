import { createSignal } from "solid-js";

/** True while a Horde run is live; the site header steps out of the way. */
export const [isRunLive, setRunLive] = createSignal(false);

/**
 * The theme's colours as arranged for the dark arena, as CSS variables, while
 * Horde is open. The game shell and the header floating over it both wear them.
 */
export const [arenaVars, setArenaVars] = createSignal<Record<string, string>>();
