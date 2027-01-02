import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	loadAverageWpm,
	loadBookPercents,
	loadResumableBook,
	rewindFinishedBook,
} from "./book-progress";
import { openBookReader } from "./core/engine/book-reader";
import type { BookProgress, CachedBook } from "./core/types/book";
import { TyperDB, type TypingResult } from "./db";
import { keepUnsavedBook } from "./unsaved-books";

function makeBook(bookId: string, chapterWords: number[]): CachedBook {
	const chapters = chapterWords.map((count, index) => ({
		index,
		title: `Chapter ${index + 1}`,
		text: Array.from({ length: count }, (_, i) => `w${i}`).join(" "),
		wordCount: count,
	}));
	return {
		bookId,
		meta: {
			id: bookId,
			title: bookId,
			author: "Author",
			description: "",
			language: "en",
			wordCount: 12_345,
			coverUrl: "",
			coverHeroUrl: "",
			chapters: chapters.map((c) => `chapter-${c.index + 1}`),
			datePublished: "",
			dateModified: "",
		},
		chapters,
		cachedAt: 0,
	};
}

function makeProgress(
	book: CachedBook,
	overrides: Partial<BookProgress>,
): BookProgress {
	return {
		bookId: book.bookId,
		chapterIndex: 0,
		wordOffset: 0,
		completedChapters: [],
		totalCharsTyped: 0,
		totalTimeMs: 0,
		averageWpm: 0,
		sessionCount: 1,
		lastAccessedAt: 0,
		startedAt: 0,
		bookMeta: book.meta,
		...overrides,
	};
}

describe("loadBookPercents", () => {
	let db: TyperDB;

	beforeEach(() => {
		db = new TyperDB(`BookPercents_${Date.now()}_${Math.random()}`);
	});

	afterEach(async () => {
		db.close();
		await db.delete();
	});

	it("reports each book's reader percent, not characters typed", async () => {
		const book = makeBook("a/one", [40, 60]);
		const progress = makeProgress(book, {
			chapterIndex: 1,
			wordOffset: 10,
			totalCharsTyped: 90_000,
		});
		await db.cachedBooks.put(book);
		await db.bookProgress.add(progress);

		const percents = await loadBookPercents(db);

		expect(percents["a/one"]).toBe(50);
		expect(percents["a/one"]).toBe(openBookReader(book, progress).percent);
	});

	it("leaves out books whose text is not cached", async () => {
		const book = makeBook("a/two", [10]);
		await db.bookProgress.add(makeProgress(book, { wordOffset: 5 }));

		expect(await loadBookPercents(db)).toEqual({});
	});
});

function result(wpm: number, timestamp: number): TypingResult {
	return {
		mode: "time",
		wpm,
		rawWpm: wpm,
		accuracy: 100,
		consistency: 100,
		duration: 30,
		charCount: 100,
		errorCount: 0,
		timestamp,
		textHash: "",
	};
}

describe("loadAverageWpm", () => {
	let db: TyperDB;

	beforeEach(() => {
		db = new TyperDB(`AverageWpm_${Date.now()}_${Math.random()}`);
	});

	afterEach(async () => {
		db.close();
		await db.delete();
	});

	it("is null with no results", async () => {
		expect(await loadAverageWpm(db)).toBeNull();
	});

	it("averages the most recent results", async () => {
		await db.results.bulkAdd([result(10, 1), result(60, 2), result(80, 3)]);

		expect(await loadAverageWpm(db, 2)).toBe(70);
	});

	it("leaves out AFK runs, which do not use up the limit", async () => {
		await db.results.bulkAdd([
			result(60, 1),
			result(80, 2),
			{ ...result(5, 3), afk: true },
		]);

		expect(await loadAverageWpm(db, 2)).toBe(70);
	});

	it("ignores zero-WPM results", async () => {
		await db.results.bulkAdd([result(0, 1), result(50, 2)]);

		expect(await loadAverageWpm(db)).toBe(50);
	});
});

describe("loadResumableBook", () => {
	let db: TyperDB;

	beforeEach(() => {
		db = new TyperDB(`Resumable_${Date.now()}_${Math.random()}`);
	});

	afterEach(async () => {
		db.close();
		await db.delete();
	});

	it("keeps the reader's place when the first read finds the database closed", async () => {
		const book = makeBook("a/late", [40]);
		await db.cachedBooks.put(book);
		await db.bookProgress.add(makeProgress(book, { wordOffset: 7 }));
		vi.spyOn(console, "error").mockImplementation(() => {});
		vi.spyOn(indexedDB, "open").mockImplementationOnce(() => {
			throw new DOMException("Not now", "InvalidStateError");
		});
		const late = new TyperDB(db.name);
		await late.open().catch(() => {});

		const found = await loadResumableBook("a/late", late);

		expect(found?.progress?.wordOffset).toBe(7);
		late.close();
		vi.restoreAllMocks();
	});

	it("is null with no book in progress", async () => {
		expect(await loadResumableBook(undefined, db)).toBeNull();
	});

	it("picks the most recently read book at its committed position", async () => {
		const older = makeBook("a/older", [10]);
		const recent = makeBook("a/recent", [40, 60]);
		await db.cachedBooks.bulkPut([older, recent]);
		await db.bookProgress.bulkAdd([
			makeProgress(older, { wordOffset: 2, lastAccessedAt: 1 }),
			makeProgress(recent, {
				chapterIndex: 1,
				wordOffset: 10,
				lastAccessedAt: 2,
			}),
		]);

		const found = await loadResumableBook(undefined, db);

		expect(found?.book.bookId).toBe("a/recent");
		expect(found?.progress?.wordOffset).toBe(10);
		expect(found?.chapterIndex).toBe(1);
		expect(found?.chapterTitle).toBe("Chapter 2");
		expect(found?.percent).toBe(50);
	});

	it("skips finished books and books whose text is not cached", async () => {
		const finished = makeBook("a/finished", [10]);
		const uncached = makeBook("a/uncached", [10]);
		const open = makeBook("a/open", [10]);
		await db.cachedBooks.bulkPut([finished, open]);
		await db.bookProgress.bulkAdd([
			makeProgress(finished, { wordOffset: 10, lastAccessedAt: 3 }),
			makeProgress(uncached, { wordOffset: 1, lastAccessedAt: 2 }),
			makeProgress(open, { wordOffset: 1, lastAccessedAt: 1 }),
		]);

		expect((await loadResumableBook(undefined, db))?.book.bookId).toBe(
			"a/open",
		);
	});

	it("prefers the given book, even before any of it is typed", async () => {
		const picked = makeBook("a/picked", [10]);
		const recent = makeBook("a/recent", [10]);
		await db.cachedBooks.bulkPut([picked, recent]);
		await db.bookProgress.add(
			makeProgress(recent, { wordOffset: 1, lastAccessedAt: 5 }),
		);

		const found = await loadResumableBook("a/picked", db);

		expect(found?.book.bookId).toBe("a/picked");
		expect(found?.progress).toBeUndefined();
		expect(found?.percent).toBe(0);
	});

	it("still opens the given in-memory book when IndexedDB reads fail", async () => {
		const unsaved = makeBook("a/in-memory", [10]);
		keepUnsavedBook(unsaved);
		const down = () => Promise.reject(new Error("IndexedDB unavailable"));
		vi.spyOn(db.bookProgress, "orderBy").mockImplementation(
			() => ({ reverse: () => ({ toArray: down }) }) as never,
		);
		vi.spyOn(db.cachedBooks, "get").mockImplementation(down as never);

		const found = await loadResumableBook("a/in-memory", db);

		expect(found?.book.bookId).toBe("a/in-memory");
		expect(found?.progress).toBeUndefined();
	});

	it("falls back to the most recent book when the given one is not cached", async () => {
		const recent = makeBook("a/recent", [10]);
		await db.cachedBooks.put(recent);
		await db.bookProgress.add(
			makeProgress(recent, { wordOffset: 1, lastAccessedAt: 5 }),
		);

		expect((await loadResumableBook("a/gone", db))?.book.bookId).toBe(
			"a/recent",
		);
	});
});

describe("rewindFinishedBook", () => {
	let db: TyperDB;

	beforeEach(() => {
		db = new TyperDB(`Rewind_${Date.now()}_${Math.random()}`);
	});

	afterEach(async () => {
		db.close();
		await db.delete();
	});

	it("opens a finished book at its first word again, keeping its stats", async () => {
		const book = makeBook("a/done", [4, 6]);
		await db.cachedBooks.put(book);
		await db.bookProgress.put(
			makeProgress(book, {
				chapterIndex: 1,
				wordOffset: 6,
				completedChapters: [0],
				sessionCount: 7,
			}),
		);
		expect(await loadResumableBook("a/done", db)).toBeNull();

		await rewindFinishedBook("a/done", db);

		const again = await loadResumableBook("a/done", db);
		expect(again).toMatchObject({ chapterIndex: 0, percent: 0 });
		expect(again?.progress).toMatchObject({ wordOffset: 0, sessionCount: 7 });
	});

	it("leaves a book still being read at its place", async () => {
		const book = makeBook("a/half", [4, 6]);
		await db.cachedBooks.put(book);
		await db.bookProgress.put(
			makeProgress(book, { chapterIndex: 1, wordOffset: 2 }),
		);

		await rewindFinishedBook("a/half", db);

		expect(await db.bookProgress.get({ bookId: "a/half" })).toMatchObject({
			chapterIndex: 1,
			wordOffset: 2,
		});
	});
});
