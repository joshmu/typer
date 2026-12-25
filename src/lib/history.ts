import { bestScope, isAfk } from "./core/calc";
import type { CompletedTestPayload } from "./core/engine/complete-test";
import { simpleHash } from "./core/text/hash";
import type { TypingState } from "./core/types";
import type { BookProgress } from "./core/types/book";
import { DatabaseError } from "./core/types/errors";
import { db, type TyperDB, type TypingResult } from "./db";

/** The stored record for a completed test. */
export function toTypingResult(
	state: TypingState,
	{ result, charCount, errorCount }: CompletedTestPayload,
	bookTitle: string | undefined,
	now: number,
): TypingResult {
	const option = bestScope(state.mode)?.option;
	return {
		mode: state.mode.type,
		wpm: result.wpm,
		rawWpm: result.rawWpm,
		accuracy: result.accuracy,
		consistency: result.consistency,
		duration: Math.floor(result.elapsed / 1000),
		charCount,
		errorCount,
		timestamp: now,
		textHash: simpleHash(state.text),
		bookTitle: state.mode.type === "book" ? bookTitle : undefined,
		...(isAfk(state) && { afk: true }),
		...(option !== undefined && { option }),
	};
}

type Place = Pick<BookProgress, "chapterIndex" | "wordOffset">;
const isBehind = (a: Place, b: Place) =>
	a.chapterIndex === b.chapterIndex
		? a.wordOffset < b.wordOffset
		: a.chapterIndex < b.chapterIndex;

/**
 * Each book has one progress record. A reading that began at another time than
 * the stored one never saw it: the book was opened while the database was
 * closed, or in another tab. It may not take the reader back.
 */
async function putProgress(
	progress: Omit<BookProgress, "id">,
	database: TyperDB,
): Promise<void> {
	const existing = await database.bookProgress
		.where("bookId")
		.equals(progress.bookId)
		.first();
	if (
		existing &&
		existing.startedAt !== progress.startedAt &&
		isBehind(progress, existing)
	)
		return;
	await database.bookProgress.put({ ...progress, id: existing?.id });
}

/** Save a reader's place in a book without a result. */
export async function saveBookProgress(
	progress: Omit<BookProgress, "id">,
	database: TyperDB = db,
): Promise<void> {
	try {
		await database.transaction("rw", database.bookProgress, () =>
			putProgress(progress, database),
		);
	} catch (err) {
		throw new DatabaseError("Failed to save the book progress", { cause: err });
	}
}

/**
 * Record a completed test and, in book mode, the Book reader's committed
 * progress, in one transaction: both land or neither does.
 */
export async function recordCompletion(
	result: Omit<TypingResult, "id">,
	progress?: Omit<BookProgress, "id">,
	database: TyperDB = db,
): Promise<void> {
	try {
		await database.transaction(
			"rw",
			database.results,
			database.bookProgress,
			async () => {
				await database.results.add(result);
				if (progress) await putProgress(progress, database);
			},
		);
	} catch (err) {
		throw new DatabaseError("Failed to record the completed test", {
			cause: err,
		});
	}
}
