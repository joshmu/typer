import Dexie, { type Table } from "dexie";
import type { BookProgress, CachedBook } from "./core/types/book";
import { DatabaseError } from "./core/types/errors";
import type { RideProgress } from "./game/progress";
import type { RideRecord } from "./game/recorder";

export interface TypingResult {
	id?: number;
	mode: string;
	wpm: number;
	rawWpm: number;
	accuracy: number;
	consistency: number;
	duration: number;
	charCount: number;
	errorCount: number;
	timestamp: number;
	textHash: string;
	bookTitle?: string;
	/** A time test left running with no input; never a personal best. */
	afk?: boolean;
	/** Words tests: the word count; quotes: the length. Keys the best. */
	option?: string;
}

/**
 * A run of Horde, the game that was at /game before Come True. Nothing writes
 * or reads these now. They belong to the people who played them, so the table
 * stays: leaving it out of the schema would delete it.
 */
export interface GameRun {
	id?: number;
	score: number;
	wave: number;
	kills: number;
	wpm: number;
	accuracy: number;
	durationSeconds: number;
	seed: number;
	timestamp: number;
}

export class TyperDB extends Dexie {
	results!: Table<TypingResult, number>;
	bookProgress!: Table<BookProgress, number>;
	cachedBooks!: Table<CachedBook, string>;
	gameRuns!: Table<GameRun, number>;
	rideProgress!: Table<RideProgress, string>;
	rideRecords!: Table<RideRecord & { id?: number }, number>;

	constructor(name = "TyperDB") {
		super(name);

		this.version(1).stores({
			results: "++id, timestamp, mode, [mode+wpm]",
		});

		this.version(2).stores({
			results: "++id, timestamp, mode, [mode+wpm]",
			bookProgress: "++id, &bookId, lastAccessedAt",
			cachedBooks: "&bookId, cachedAt",
		});

		// v3: plain wpm index, for ordering results by wpm across modes.
		this.version(3).stores({
			results: "++id, timestamp, mode, wpm, [mode+wpm]",
		});

		// v4: Horde run history — score indexed for best-run lookup, timestamp
		// for recent-runs ordering. Existing tables carry forward unchanged.
		this.version(4).stores({
			gameRuns: "++id, timestamp, score, wave",
		});

		// v5: Come True. One row of progress, and the last few rides key by key.
		this.version(5).stores({
			rideProgress: "&id",
			rideRecords: "++id, &began",
		});
	}
}

export const db = new TyperDB();

// Warn if another tab blocks the upgrade
db.on("blocked", () => {
	console.warn(
		"TyperDB upgrade blocked by another tab. Close other tabs and reload.",
	);
});

// Attempt to open with error recovery — delete corrupted DB and reload
db.open().catch(async (err) => {
	console.error(new DatabaseError("TyperDB failed to open", { cause: err }));
	try {
		await Dexie.delete("TyperDB");
		window.location.reload();
	} catch (deleteErr) {
		console.error(
			new DatabaseError("Failed to recover TyperDB", { cause: deleteErr }),
		);
	}
});
