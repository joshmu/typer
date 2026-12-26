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

		this.version(6).stores({
			results: "++id, timestamp, mode, wpm, [mode+wpm]",
			bookProgress: "++id, &bookId, lastAccessedAt",
			cachedBooks: "&bookId, cachedAt",
			// Horde: runs by score for the best one, by time for the latest.
			gameRuns: "++id, timestamp, score, wave",
			// Come True: one row of progress, and the last few rides key by key.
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

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

const lateOpens = new Set<() => void>();

/**
 * Run `fn` when the database opens after failing at first. A query made in
 * between has already fallen back, and Dexie won't run it again by itself.
 */
export function onLateOpen(fn: () => void): () => void {
	lateOpens.add(fn);
	return () => lateOpens.delete(fn);
}

/**
 * Open the database, trying again after each wait. Most failures pass: a busy
 * disk, a full one, a browser still starting. It never deletes anything, since
 * a database that won't open now may hold everything the person has typed.
 * Until it opens, queries fall back (safe-query.ts) and the results screen
 * says the result wasn't saved. Resolves to whether it opened.
 */
export async function openDatabase(
	database: TyperDB,
	waits: readonly number[] = [300, 1000, 3000, 10_000],
): Promise<boolean> {
	for (let attempt = 0; ; attempt++) {
		try {
			await database.open();
			if (attempt > 0) for (const fn of [...lateOpens]) fn();
			return true;
		} catch (cause) {
			if (attempt >= waits.length) {
				console.error(
					new DatabaseError("TyperDB failed to open; nothing was deleted", {
						cause,
					}),
				);
				return false;
			}
			await wait(waits[attempt]);
		}
	}
}

void openDatabase(db);
