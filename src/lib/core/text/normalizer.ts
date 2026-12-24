import type { CharacterState, WordState } from "../types";

/**
 * Swap typographic characters no plain key types for the ones that do: curly
 * quotes, dashes (an em dash becomes --) and ellipses. Invisible characters
 * (soft hyphens, zero-width spaces, word joiners) are dropped.
 */
function toPlainKeys(text: string): string {
	return text
		.replace(/[\u201C-\u201F]/g, '"')
		.replace(/[\u2018-\u201B]/g, "'")
		.replace(/\u2014/g, "--")
		.replace(/[\u2010\u2011\u2013]/g, "-")
		.replace(/\u2026/g, "...")
		.replace(/[\u00AD\u200B\u2060\uFEFF]/g, "");
}

/**
 * Normalize raw text for typing, pasted or from a book: plain-key characters,
 * whitespace (non-breaking included) collapsed and trimmed, and optionally
 * truncated at a word boundary.
 */
export function normalizeText(text: string, maxLength?: number): string {
	let result = toPlainKeys(text).replace(/\s+/g, " ").trim();

	if (maxLength !== undefined && result.length > maxLength) {
		const truncated = result.slice(0, maxLength);
		// If we cut mid-word, find the last word boundary
		if (result[maxLength] !== " " && result[maxLength] !== undefined) {
			const lastSpace = truncated.lastIndexOf(" ");
			result = lastSpace > 0 ? truncated.slice(0, lastSpace) : truncated;
		} else {
			result = truncated;
		}
	}

	return result;
}

/**
 * Split text into WordState array.
 * Non-last words include a trailing space character.
 */
export function textToWords(text: string): WordState[] {
	if (text === "") return [];

	const words = text.split(" ");
	return words.map((word, i) => {
		const isLast = i === words.length - 1;
		const wordText = isLast ? word : `${word} `;
		return {
			characters: textToCharacters(wordText),
			extra: 0,
			isActive: false,
		};
	});
}

/**
 * Convert text into a flat array of pending CharacterStates.
 */
export function textToCharacters(text: string): CharacterState[] {
	return [...text].map((ch) => ({
		expected: ch,
		typed: null,
		status: "pending" as const,
		timestamp: null,
		mistakeCount: 0,
	}));
}
