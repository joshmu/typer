import "fake-indexeddb/auto";
import Dexie from "dexie";
import { createRoot } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import type { RideRecord } from "./come-true/recorder";
import { openDatabase, TyperDB } from "./db";
import { safeFrom } from "./safe-query";

afterEach(() => vi.restoreAllMocks());

it("runs a query again when the database opens on a later try", async () => {
	const name = "SafeQueryDB";
	const before = new TyperDB(name);
	await before.rideRecords.add({ began: "then" } as RideRecord);
	before.close();

	vi.spyOn(console, "error").mockImplementation(() => {});
	const open = vi.spyOn(indexedDB, "open").mockImplementationOnce(() => {
		throw new DOMException("Not now", "InvalidStateError");
	});
	const database = new TyperDB(name);
	const opening = openDatabase(database, [400]);
	await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(1));
	await new Promise((done) => setTimeout(done, 10));

	const { rides, dispose } = createRoot((dispose) => ({
		rides: safeFrom(() => database.rideRecords.count(), -1),
		dispose,
	}));
	expect(await opening).toBe(true);
	await vi.waitFor(() => expect(rides()).toBe(1));

	dispose();
	database.close();
	await Dexie.delete(name);
});
