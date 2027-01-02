import { saveCatalogue } from "./catalogue-cache";
import {
	parseBookDetail,
	parseCatalogPage,
	parseChapterList,
} from "./core/text/se-catalog-parser";
import { SE_ORIGIN } from "./core/text/se-source";
import {
	extractChapterTitle,
	extractTextFromXHTML,
} from "./core/text/xhtml-extractor";
import type { BookChapter, BookMeta, CachedBook } from "./core/types/book";
import {
	BookCacheError,
	BookNotFoundError,
	BookServiceError,
	BookUnsupportedError,
	NetworkError,
} from "./core/types/errors";
import { db } from "./db";
import { fetchWithRetry } from "./http-retry";
import {
	forgetUnsavedBook,
	getUnsavedBook,
	keepUnsavedBook,
} from "./unsaved-books";

const SE_BASE = `${SE_ORIGIN}/ebooks`;

interface FetchOptions {
	/** Operation label, used in thrown error messages */
	operation: string;
	/** When set, a 404 throws BookNotFoundError instead of BookServiceError */
	bookId?: string;
	/** Defaults to FETCH_TIMEOUT_MS. */
	timeoutMs?: number;
}

/** A request, retries included, that takes longer than this is abandoned. */
export const FETCH_TIMEOUT_MS = 8000;
/** Chapters download together, so each may queue behind the others. */
const CHAPTER_TIMEOUT_MS = 30_000;

async function fetchText(url: string, options: FetchOptions): Promise<string> {
	const controller = new AbortController();
	const timeoutMs = options.timeoutMs ?? FETCH_TIMEOUT_MS;
	const deadline = Date.now() + timeoutMs;
	let timedOut = false;
	const timer = setTimeout(() => {
		timedOut = true;
		controller.abort();
	}, timeoutMs);
	try {
		let response: Response;
		try {
			response = await fetchWithRetry(url, {
				signal: controller.signal,
				deadline,
			});
		} catch (err) {
			throw new NetworkError(
				timedOut
					? `Timed out reaching ${options.operation}`
					: `Failed to reach ${options.operation}`,
				{ cause: err, timedOut },
			);
		}
		if (!response.ok) {
			if (response.status === 404 && options.bookId) {
				throw new BookNotFoundError(options.bookId);
			}
			throw new BookServiceError(options.operation, response.status);
		}
		try {
			return await response.text();
		} catch (err) {
			throw new NetworkError(`Failed to read ${options.operation}`, {
				cause: err,
				timedOut,
			});
		}
	} finally {
		clearTimeout(timer);
	}
}

/**
 * Search Standard Ebooks catalog by query.
 */
export async function searchBooks(
	query: string,
	page = 1,
): Promise<BookMeta[]> {
	const params = new URLSearchParams({
		query,
		"per-page": "48",
		page: String(page),
	});
	const url = `${SE_BASE}?${params}`;
	const xhtml = await fetchText(url, { operation: "search catalog" });
	return parseCatalogPage(xhtml);
}

/**
 * Browse the Standard Ebooks catalog (paginated, no search query). A good
 * first page is saved so the next visit can show it at once.
 */
export async function browseCatalog(page = 1): Promise<BookMeta[]> {
	const books = await searchBooks("", page);
	if (page === 1) saveCatalogue(books);
	return books;
}

/**
 * Fetch full book metadata: the detail page and chapter list, in parallel.
 * The chapter list is optional: if it fails (other than a 404), the
 * metadata comes back with no chapters.
 */
export async function fetchBookDetail(bookId: string): Promise<BookMeta> {
	const [detail, toc] = await Promise.allSettled([
		fetchText(`${SE_BASE}/${bookId}`, {
			operation: "fetch book detail",
			bookId,
		}),
		fetchText(`${SE_BASE}/${bookId}/text`, {
			operation: "fetch chapter list",
			bookId,
		}),
	]);
	if (detail.status === "rejected") throw detail.reason;
	const meta = parseBookDetail(detail.value, bookId);
	if (toc.status === "fulfilled") {
		meta.chapters = parseChapterList(toc.value);
	} else if (toc.reason instanceof BookNotFoundError) {
		throw toc.reason;
	}
	return meta;
}

const detailLoads = new Map<string, Promise<BookMeta>>();

/**
 * Full metadata for one book: the cached copy when the book is cached,
 * otherwise one fetch per session. A failed load is forgotten so it can retry.
 */
export function loadBookDetail(bookId: string): Promise<BookMeta> {
	const pending = detailLoads.get(bookId);
	if (pending) return pending;
	const load = (async () => {
		const cached = await getCachedBook(bookId);
		return cached ? cached.meta : fetchBookDetail(bookId);
	})();
	detailLoads.set(bookId, load);
	// A failed load, or one missing its chapter list, is retried next time.
	load.then(
		(meta) => {
			if (meta.chapters.length === 0) detailLoads.delete(bookId);
		},
		() => detailLoads.delete(bookId),
	);
	return load;
}

/**
 * Fetch and parse a single chapter from Standard Ebooks.
 */
export async function fetchChapter(
	bookId: string,
	chapterFile: string,
	chapterIndex: number,
): Promise<BookChapter> {
	const url = `${SE_BASE}/${bookId}/text/${chapterFile}`;
	const xhtml = await fetchText(url, {
		operation: "fetch chapter",
		bookId,
		timeoutMs: CHAPTER_TIMEOUT_MS,
	});

	const text = extractTextFromXHTML(xhtml);
	const title = extractChapterTitle(xhtml);
	const wordCount = text.split(/\s+/).filter(Boolean).length;

	return { index: chapterIndex, title, text, wordCount };
}

const hasText = (chapter: BookChapter): boolean => chapter.wordCount > 0;

/**
 * Fetch all chapters of a book and cache in IndexedDB. Pages with nothing to
 * type (prefaces, part titles) are left out, and a book with no others throws
 * BookUnsupportedError.
 */
export async function fetchAndCacheBook(bookId: string): Promise<CachedBook> {
	const cached = await getCachedBook(bookId);
	if (cached?.chapters.some(hasText)) return cached;

	const meta = await loadBookDetail(bookId);
	if (meta.chapters.length === 0) {
		// The chapter list failed earlier, or had nothing to type. Ask again:
		// a failure throws its own (retryable) error, an empty list is final.
		const toc = await fetchText(`${SE_BASE}/${bookId}/text`, {
			operation: "fetch chapter list",
			bookId,
		});
		meta.chapters = parseChapterList(toc);
		if (meta.chapters.length === 0) throw new BookUnsupportedError(bookId);
	}

	const pages = await Promise.all(
		meta.chapters.map((file, index) => fetchChapter(bookId, file, index)),
	);
	const typed = pages.filter(hasText);
	if (typed.length === 0) throw new BookUnsupportedError(bookId);

	const cachedBook: CachedBook = {
		bookId,
		meta: { ...meta, chapters: typed.map((page) => meta.chapters[page.index]) },
		chapters: typed.map((page, index) => ({ ...page, index })),
		cachedAt: Date.now(),
	};
	// The next look at its details reads the chapter list kept here.
	detailLoads.delete(bookId);

	try {
		await db.cachedBooks.put(cachedBook);
		forgetUnsavedBook(bookId);
	} catch (err) {
		// Caching is non-fatal: the book is kept in memory for this session, so
		// it still opens, and a typed error goes to log handlers.
		keepUnsavedBook(cachedBook);
		console.error(
			new BookCacheError(`Failed to cache book ${bookId}`, { cause: err }),
		);
	}

	return cachedBook;
}

/**
 * Get a cached book from IndexedDB, or this session's copy of one it failed
 * to store.
 */
export async function getCachedBook(
	bookId: string,
): Promise<CachedBook | null> {
	try {
		const cached = await db.cachedBooks.get(bookId);
		return cached ?? getUnsavedBook(bookId) ?? null;
	} catch (err) {
		console.error(
			new BookCacheError(`Failed to read cached book ${bookId}`, {
				cause: err,
			}),
		);
		return getUnsavedBook(bookId) ?? null;
	}
}
