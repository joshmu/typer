import { createSignal } from "solid-js";

/** Module-level signal for immersive typing focus mode */
export const [isTypingActive, setTypingActive] = createSignal(false);

let onReturn: (() => void) | null = null;

/** Registers what the type link does on the typing page; returns the unregister. */
export function bindReturn(run: () => void): () => void {
	onReturn = run;
	return () => {
		if (onReturn === run) onReturn = null;
	};
}

/**
 * Goes back to typing on the page already open: ends a running test as its
 * Esc key does, and otherwise gives the focus back to what is typed in.
 */
export function returnToTyping(): void {
	onReturn?.();
}
