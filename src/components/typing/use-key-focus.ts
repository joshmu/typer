import { type Accessor, createSignal, onCleanup, onMount } from "solid-js";
import { isCharacterKey } from "@/lib/core/engine/process-keystroke";

const OPEN_DIALOG = 'dialog[open], [aria-modal="true"]';

/** The keys a typing test acts on, without a browser shortcut's modifiers. */
function isTypingKey(e: KeyboardEvent): boolean {
	if (e.ctrlKey || e.metaKey || e.altKey) return false;
	if (e.key === "Tab") return !e.shiftKey;
	return isCharacterKey(e.key) || e.key === "Backspace" || e.key === "Escape";
}

/** No control has the focus, as after a click on an empty part of the page. */
function focusIsFree(): boolean {
	const focused = document.activeElement;
	return !focused || focused === document.body;
}

/**
 * Keeps typing working when the typing area loses the focus to nothing: the
 * next typing key takes it back and goes to `onKey`. A focused control or an
 * open dialog keeps its keys. Returns whether typing reaches the test, so the
 * caller can say when it does not.
 */
export function useKeyFocus(
	area: () => HTMLElement | undefined,
	onKey: (e: KeyboardEvent) => void,
): Accessor<boolean> {
	const [receiving, setReceiving] = createSignal(true);

	const update = () => {
		const inArea = area()?.contains(document.activeElement) ?? false;
		setReceiving(document.hasFocus() && (inArea || focusIsFree()));
	};

	function takeBack(e: KeyboardEvent) {
		if (e.defaultPrevented || !focusIsFree() || !isTypingKey(e)) return;
		if (document.querySelector(OPEN_DIALOG)) return;
		area()?.focus({ preventScroll: true });
		onKey(e);
	}

	onMount(() => {
		update();
		window.addEventListener("keydown", takeBack);
		window.addEventListener("focus", update);
		window.addEventListener("blur", update);
		document.addEventListener("focusin", update);
		document.addEventListener("focusout", update);
	});
	onCleanup(() => {
		window.removeEventListener("keydown", takeBack);
		window.removeEventListener("focus", update);
		window.removeEventListener("blur", update);
		document.removeEventListener("focusin", update);
		document.removeEventListener("focusout", update);
	});

	return receiving;
}
