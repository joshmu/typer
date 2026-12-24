import type { TestMode } from "../types";

/**
 * The least a words or quote test must cover to stand as a best. Under it WPM
 * is noise: a 21-character quote is a one-second burst. Set just below the
 * shortest ten-word test, so every words test still counts. A time test has no
 * floor: it runs its full length, so few characters mean slow, not noise.
 */
export const MIN_BEST_CHARS = 30;

/**
 * The least accuracy, in percent, for a best. WPM counts only characters left
 * correct, but mashing keys through a short text can still score high, and a
 * run with over a quarter of its keys wrong is not a speed anyone typed at.
 */
export const MIN_BEST_ACCURACY = 75;

/** Why a run never counts as a best: left idle, too short, or too many misses. */
export type UncountedReason = "afk" | "short" | "inaccurate";

/**
 * Whether a run is barred from being a best, now or as an earlier result. It
 * is judged from the stored record, so old results follow the same rule.
 */
export function uncountedReason(run: {
	mode: string;
	afk?: boolean;
	charCount: number;
	accuracy: number;
}): UncountedReason | null {
	if (run.afk) return "afk";
	if (run.mode !== "time" && run.charCount < MIN_BEST_CHARS) return "short";
	if (run.accuracy < MIN_BEST_ACCURACY) return "inaccurate";
	return null;
}

/** How a result stands against the best earlier result in its mode. */
export type PersonalBestOutcome =
	| { kind: "new"; delta: number; previous: number }
	| { kind: "held"; best: number }
	| { kind: "first" }
	| { kind: "uncounted"; reason: UncountedReason }
	| { kind: "none" };

export function comparePersonalBest(
	wpm: number,
	previousBest: number | null,
	uncounted: UncountedReason | null,
): PersonalBestOutcome {
	if (uncounted) return { kind: "uncounted", reason: uncounted };
	if (previousBest === null)
		return wpm > 0 ? { kind: "first" } : { kind: "none" };
	if (wpm > previousBest) {
		return { kind: "new", delta: wpm - previousBest, previous: previousBest };
	}
	return { kind: "held", best: previousBest };
}

/** Which earlier results a test's best is compared with. */
export interface BestScope {
	mode: string;
	/** Time tests: the test length in seconds. */
	duration?: number;
	/** Words tests: the word count; quotes: the length. */
	option?: string;
}

/** The results a test competes with, or null for modes with no best. */
export function bestScope(mode: TestMode): BestScope | null {
	switch (mode.type) {
		case "time":
			return { mode: "time", duration: mode.seconds };
		case "words":
			return { mode: "words", option: String(mode.count) };
		case "quote":
			return { mode: "quote", option: mode.length };
		default:
			return null;
	}
}
