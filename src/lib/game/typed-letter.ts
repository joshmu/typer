/** The parts of a KeyboardEvent this needs, so it can be tested without one. */
export interface KeyPress {
	key: string;
	code: string;
	repeat: boolean;
	ctrlKey: boolean;
	metaKey: boolean;
	altKey: boolean;
}

/** The browser's own, as ctrl and 0 is, or a letter of another kind. */
export const isShortcut = (
	press: Pick<KeyPress, "ctrlKey" | "metaKey" | "altKey">,
) => press.ctrlKey || press.metaKey || press.altKey;

/**
 * The letter a key press means to the road: "a" to "z", a space, or null.
 * The character wins, so Dvorak and AZERTY type what their keys say. A layout
 * with no Latin letters (Greek, Cyrillic, or an input method that hides the
 * character) falls back to where the key sits on the board.
 */
export function typedLetter(press: KeyPress): string | null {
	if (press.repeat || isShortcut(press)) return null;
	if (press.key === " ") return " ";
	const letter = press.key.toLowerCase();
	if (/^[a-z]$/.test(letter)) return letter;
	const hidden = press.key === "Process" || press.key === "Unidentified";
	const otherAlphabet = /^\p{L}$/u.test(press.key) && !isLatin(press.key);
	if (!hidden && !otherAlphabet) return null;
	return /^Key([A-Z])$/.exec(press.code)?.[1].toLowerCase() ?? null;
}

function isLatin(character: string): boolean {
	return /^\p{Script=Latin}$/u.test(character);
}
