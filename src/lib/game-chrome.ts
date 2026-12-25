import { createSignal } from "solid-js";

/** True while the hands are on the road; the site header steps out of the way. */
export const [isRideLive, setRideLive] = createSignal(false);

/**
 * True while Come True's world is behind the header, which then wears the
 * world's own ink instead of the theme's.
 */
export const [isOverWorld, setOverWorld] = createSignal(false);
