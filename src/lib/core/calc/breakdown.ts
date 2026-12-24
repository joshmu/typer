import type { TypingState } from "../types";

export interface CharBreakdown {
	correct: number;
	incorrect: number;
	/** Letters an early Space skipped. */
	missed: number;
	/** Letters typed where a space belongs and left there. */
	extra: number;
	/** The four counts above, not untyped text ahead. */
	total: number;
}

export function calculateCharBreakdown({
	words,
}: Pick<TypingState, "words">): CharBreakdown {
	let correct = 0;
	let incorrect = 0;
	let missed = 0;
	let extra = 0;

	for (const word of words) {
		extra += word.extra;
		for (const char of word.characters) {
			switch (char.status) {
				case "correct":
					correct++;
					break;
				case "incorrect":
					incorrect++;
					break;
				case "missed":
					missed++;
					break;
			}
		}
	}

	return {
		correct,
		incorrect,
		missed,
		extra,
		total: correct + incorrect + missed + extra,
	};
}
