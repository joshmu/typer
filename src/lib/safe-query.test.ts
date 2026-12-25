import "fake-indexeddb/auto";
import Dexie from "dexie";
import { createRoot } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { openDatabase, TyperDB } from "./db";
import { safeFrom } from "./safe-query";

afterEach(() => vi.restoreAllMocks());

it("runs a query again when the database opens on a later try", async () => {
	const name = "SafeQueryDB";
	const before = new TyperDB(name);
	await before.gameRuns.add({
		score: 777,
		wave: 3,
		kills: 40,
		wpm: 55,
		accuracy: 92,
		durationSeconds: 120,
		seed: 42,
		timestamp: 1,
	});
	before.close();

	vi.spyOn(console, "error").mockImplementation(() => {});
	const open = vi.spyOn(indexedDB, "open").mockImplementationOnce(() => {
		throw new DOMException("Not now", "InvalidStateError");
	});
	const database = new TyperDB(name);
	const opening = openDatabase(database, [400]);
	await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(1));
	await new Promise((done) => setTimeout(done, 10));

	const { runs, dispose } = createRoot((dispose) => ({
		runs: safeFrom(() => database.gameRuns.count(), -1),
		dispose,
	}));
	expect(await opening).toBe(true);
	await vi.waitFor(() => expect(runs()).toBe(1));

	dispose();
	database.close();
	await Dexie.delete(name);
});
