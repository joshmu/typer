import { isCharacterKey } from "@/lib/core/engine/process-keystroke";

/** How long after the end, or the last stray key, typing is still a habit. */
const STRAY_MS = 1000;

let stop: (() => void) | null = null;

/** Hands typing keys back to the page, e.g. as a new test starts. */
export function allowStrayKeys(): void {
	stop?.();
	stop = null;
}

/**
 * Swallows keys typed past the end of a test, so a Space does not scroll the
 * results. It lasts until typing pauses. Navigation keys, shortcuts and any
 * focused control are left alone; `finished` is the typing area, which keeps
 * the focus until the results replace it.
 */
export function swallowStrayKeys(finished?: HTMLElement): void {
	allowStrayKeys();
	let timer = setTimeout(allowStrayKeys, STRAY_MS);

	function onKeyDown(e: KeyboardEvent) {
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		if (!isCharacterKey(e.key) && e.key !== "Backspace") return;
		const focused = document.activeElement;
		const onControl =
			focused && focused !== document.body && !finished?.contains(focused);
		if (onControl) return;
		e.preventDefault();
		clearTimeout(timer);
		timer = setTimeout(allowStrayKeys, STRAY_MS);
	}

	window.addEventListener("keydown", onKeyDown);
	stop = () => {
		clearTimeout(timer);
		window.removeEventListener("keydown", onKeyDown);
	};
}
