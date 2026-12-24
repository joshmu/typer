import { createSignal } from "solid-js";

/** Module-level signal for immersive typing focus mode */
export const [isTypingActive, setTypingActive] = createSignal(false);

let onEscape: (() => void) | null = null;

/** Registers what Esc does in the mounted test; returns the unregister. */
export function bindEscape(run: () => void): () => void {
	onEscape = run;
	return () => {
		if (onEscape === run) onEscape = null;
	};
}

/** Restarts or finishes the running test, as its Esc key does. */
export function escapeRun(): void {
	onEscape?.();
}
