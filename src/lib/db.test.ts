import "fake-indexeddb/auto";
import Dexie, { liveQuery } from "dexie";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type GameRun, openDatabase, TyperDB, type TypingResult } from "./db";
import type { RideRecord } from "./game/recorder";

function createResult(overrides?: Partial<TypingResult>): TypingResult {
	return {
		mode: "custom",
		wpm: 80,
		rawWpm: 90,
		accuracy: 95,
		consistency: 85,
		duration: 30,
		charCount: 400,
		errorCount: 20,
		timestamp: Date.now(),
		textHash: "abc123",
		...overrides,
	};
}

describe("TyperDB", () => {
	let db: TyperDB;

	beforeEach(() => {
		db = new TyperDB(`TestDB_${Date.now()}`);
	});

	afterEach(async () => {
		db.close();
		await db.delete();
	});

	it("adds and retrieves a typing result", async () => {
		const result = createResult({ wpm: 100, accuracy: 98 });
		const id = await db.results.add(result);

		expect(id).toBeGreaterThan(0);

		const retrieved = await db.results.get(id);
		expect(retrieved).toMatchObject({ wpm: 100, accuracy: 98 });
	});

	it("queries results by mode", async () => {
		await db.results.bulkAdd([
			createResult({ mode: "time", wpm: 80 }),
			createResult({ mode: "time", wpm: 120 }),
			createResult({ mode: "words", wpm: 90 }),
		]);

		const timeResults = await db.results.where("mode").equals("time").toArray();

		expect(timeResults).toHaveLength(2);
	});

	it("queries by compound index [mode+wpm]", async () => {
		await db.results.bulkAdd([
			createResult({ mode: "time", wpm: 80 }),
			createResult({ mode: "time", wpm: 120 }),
			createResult({ mode: "words", wpm: 90 }),
		]);

		const fast = await db.results
			.where("[mode+wpm]")
			.between(["time", 100], ["time", Dexie.maxKey])
			.toArray();

		expect(fast).toHaveLength(1);
		expect(fast[0].wpm).toBe(120);
	});

	it("orders results by timestamp", async () => {
		await db.results.bulkAdd([
			createResult({ timestamp: 3000, wpm: 60 }),
			createResult({ timestamp: 1000, wpm: 80 }),
			createResult({ timestamp: 2000, wpm: 100 }),
		]);

		const ordered = await db.results.orderBy("timestamp").toArray();
		expect(ordered.map((r) => r.wpm)).toEqual([80, 100, 60]);
	});

	it("stores and retrieves bookTitle for book mode results", async () => {
		const result = createResult({
			mode: "book",
			bookTitle: "The Great Gatsby",
			wpm: 85,
		});
		const id = await db.results.add(result);
		const retrieved = await db.results.get(id);

		expect(retrieved?.bookTitle).toBe("The Great Gatsby");
		expect(retrieved?.mode).toBe("book");
	});

	it("leaves bookTitle undefined for non-book results", async () => {
		const result = createResult({ mode: "time", wpm: 100 });
		const id = await db.results.add(result);
		const retrieved = await db.results.get(id);

		expect(retrieved?.bookTitle).toBeUndefined();
	});

	it("emits updates via liveQuery", async () => {
		const emissions: TypingResult[][] = [];

		const observable = liveQuery(() => db.results.toArray());
		const subscription = observable.subscribe({
			next: (results) => emissions.push([...results]),
		});

		await vi.waitFor(() => expect(emissions.length).toBeGreaterThan(0));

		await db.results.add(createResult({ wpm: 150 }));

		await vi.waitFor(() => expect(emissions.at(-1)).toHaveLength(1));

		subscription.unsubscribe();

		expect(emissions.length).toBeGreaterThanOrEqual(2);
		expect(emissions[0]).toHaveLength(0);
		expect(emissions[emissions.length - 1]).toHaveLength(1);
		expect(emissions[emissions.length - 1][0].wpm).toBe(150);
	});

	it("orders results by wpm via index (personal best without mode)", async () => {
		await db.results.bulkAdd([
			createResult({ wpm: 80 }),
			createResult({ wpm: 120 }),
			createResult({ wpm: 90 }),
		]);

		const best = await db.results.orderBy("wpm").reverse().first();
		expect(best?.wpm).toBe(120);
	});
});

function createGameRun(overrides?: Partial<GameRun>): GameRun {
	return {
		score: 1000,
		wave: 3,
		kills: 40,
		wpm: 55,
		accuracy: 92,
		durationSeconds: 120,
		seed: 42,
		timestamp: Date.now(),
		...overrides,
	};
}

describe("TyperDB gameRuns", () => {
	let db: TyperDB;

	beforeEach(() => {
		db = new TyperDB(`TestGameDB_${Date.now()}_${Math.random()}`);
	});

	afterEach(async () => {
		db.close();
		await db.delete();
	});

	it("adds and retrieves a game run", async () => {
		const id = await db.gameRuns.add(createGameRun({ score: 2500, wave: 6 }));
		expect(id).toBeGreaterThan(0);

		const retrieved = await db.gameRuns.get(id);
		expect(retrieved).toMatchObject({ score: 2500, wave: 6 });
	});

	it("orders runs by score via index (best run)", async () => {
		await db.gameRuns.bulkAdd([
			createGameRun({ score: 800 }),
			createGameRun({ score: 3200 }),
			createGameRun({ score: 1500 }),
		]);

		const best = await db.gameRuns.orderBy("score").reverse().first();
		expect(best?.score).toBe(3200);
	});

	it("orders runs by timestamp (recent runs newest first)", async () => {
		await db.gameRuns.bulkAdd([
			createGameRun({ timestamp: 3000, score: 60 }),
			createGameRun({ timestamp: 1000, score: 80 }),
			createGameRun({ timestamp: 2000, score: 100 }),
		]);

		const recent = await db.gameRuns.orderBy("timestamp").reverse().toArray();
		expect(recent.map((r) => r.score)).toEqual([60, 100, 80]);
	});

	it("holds runs beside results", async () => {
		await db.results.add(createResult({ wpm: 111 }));
		await db.gameRuns.add(createGameRun({ score: 4200 }));

		expect(await db.results.count()).toBe(1);
		expect(await db.gameRuns.count()).toBe(1);
		const best = await db.gameRuns.orderBy("score").reverse().first();
		expect(best?.score).toBe(4200);
	});
});

describe("a database from before both games were in it", () => {
	const older = {
		"only Horde": {
			version: 4,
			tables: { gameRuns: "++id, timestamp, score, wave" },
		},
		"only Come True": {
			version: 5,
			tables: { rideProgress: "&id", rideRecords: "++id, &began" },
		},
	};

	it.each(Object.entries(older))(
		"%s: keeps it all and has room for both",
		async (_, { version, tables }) => {
			const name = `OlderDB_${version}`;
			const before = new Dexie(name);
			before.version(version).stores({
				results: "++id, timestamp, mode, wpm, [mode+wpm]",
				bookProgress: "++id, &bookId, lastAccessedAt",
				cachedBooks: "&bookId, cachedAt",
				...tables,
			});
			await before.table("results").add(createResult({ wpm: 101 }));
			const saved = version === 4 ? "gameRuns" : "rideRecords";
			await before.table(saved).add({ began: "then", score: 777 });
			before.close();

			const db = new TyperDB(name);
			expect((await db.results.toArray()).map((r) => r.wpm)).toEqual([101]);
			expect(await db.table(saved).count()).toBe(1);
			await db.gameRuns.add(createGameRun({ score: 4200 }));
			await db.rideRecords.add({ began: "now" } as RideRecord);
			expect((await db.gameRuns.orderBy("score").last())?.score).toBe(4200);
			expect(await db.rideRecords.where("began").equals("now").count()).toBe(1);
			db.close();
			await db.delete();
		},
	);
});

describe("when the database fails to open", () => {
	const failOpens = (times: number) => {
		const open = vi.spyOn(indexedDB, "open");
		for (let i = 0; i < times; i++) {
			open.mockImplementationOnce(() => {
				throw new DOMException("Not now", "InvalidStateError");
			});
		}
		return open;
	};

	beforeEach(() => {
		vi.spyOn(console, "error").mockImplementation(() => {});
	});

	afterEach(async () => {
		vi.restoreAllMocks();
		await Dexie.delete("TyperDB");
	});

	it("keeps everything saved and opens on a later try", async () => {
		const before = new TyperDB();
		await before.results.add(createResult({ wpm: 101 }));
		await before.rideRecords.add({ began: "then" } as RideRecord);
		before.close();
		const deleted = vi.spyOn(indexedDB, "deleteDatabase");

		failOpens(1);
		vi.resetModules();
		const { db } = await import("./db");

		await vi.waitFor(() => expect(db.isOpen()).toBe(true), { timeout: 3000 });
		expect((await db.results.toArray()).map((r) => r.wpm)).toEqual([101]);
		const rides = await db.rideRecords.toArray();
		expect(rides.map(({ began }) => began)).toEqual(["then"]);
		expect(deleted).not.toHaveBeenCalled();
		db.close();
	});

	it("gives up after the last try, still without deleting", async () => {
		const before = new TyperDB();
		await before.results.add(createResult({ wpm: 101 }));
		before.close();
		const deleted = vi.spyOn(indexedDB, "deleteDatabase");

		const open = failOpens(3);
		const database = new TyperDB();
		expect(await openDatabase(database, [0, 0])).toBe(false);
		expect(open).toHaveBeenCalledTimes(3);
		await expect(database.results.count()).rejects.toThrow();
		expect(deleted).not.toHaveBeenCalled();

		expect(await openDatabase(database, [])).toBe(true);
		expect(await database.results.count()).toBe(1);
		database.close();
	});
});
