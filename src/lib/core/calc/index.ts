export { calculateAccuracy } from "./accuracy";
export { AFK_WINDOW_MS, isAfk } from "./afk";
export type { CharBreakdown } from "./breakdown";
export { calculateCharBreakdown } from "./breakdown";
export { calculateConsistency } from "./consistency";
export type {
	BestScope,
	PersonalBestOutcome,
	UncountedReason,
} from "./personal-best";
export {
	bestScope,
	comparePersonalBest,
	MIN_BEST_ACCURACY,
	MIN_BEST_CHARS,
	uncountedReason,
} from "./personal-best";
export type { PerSecondActivity } from "./snapshots";
export {
	collectPerSecondActivity,
	collectPerSecondWPM,
	MAX_SAMPLES,
	perSecondConsistency,
	sampleSeconds,
	trimIdleTail,
} from "./snapshots";
export { calculateRawWPM, calculateWPM, isLiveWpmReady } from "./wpm";
