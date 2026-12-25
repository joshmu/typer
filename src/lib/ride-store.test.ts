import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TyperDB } from "./db";
import { PROGRESS_VERSION } from "./game/progress";
import type { RideRecord } from "./game/recorder";
import { newSaved, type Saved } from "./game/ride/ride";
import { createRideStore, RECORDS_KEPT } from "./ride-store";

const savedAfter = (runs: number): Saved => ({ ...newSaved(), runs });
const record = (began: string): RideRecord =>
	({ began, seed: 1, sentence: "" }) as RideRecord;
const minute = (n: number) =>
	new Date(Date.UTC(2026, 0, 1, 0, n)).toISOString();

describe("ride store", () => {
	let database: TyperDB;
	beforeEach(() => {
		database = new TyperDB(`Rides_${Math.random()}`);
	});
	afterEach(async () => {
		vi.restoreAllMocks();
		database.close();
		await database.delete();
	});

	it("starts with nothing, and remembers a ride for the next visit", async () => {
		const store = createRideStore(newSaved, database);
		expect(await store.progress()).toBeNull();
		await store.finish({ before: newSaved(), after: savedAfter(1) });

		const next = createRideStore(newSaved, database);
		expect((await next.progress())?.saved.runs).toBe(1);
		expect(next.keeping()).toBe(true);
	});

	it("holds the chosen ride until a ride has ended", async () => {
		const store = createRideStore(newSaved, database);
		await store.setNext({ seed: 7 });
		expect((await store.progress())?.next).toEqual({ seed: 7 });
		await store.finish({ before: newSaved(), after: savedAfter(1) });
		expect((await store.progress())?.next).toBeUndefined();
	});

	it("adds up rides from two open tabs", async () => {
		const one = createRideStore(newSaved, database);
		const two = createRideStore(newSaved, database);
		await Promise.all([one.progress(), two.progress()]);
		await one.finish({ before: newSaved(), after: savedAfter(1) });
		const all = await two.finish({ before: newSaved(), after: savedAfter(1) });
		expect(all.saved.runs).toBe(2);
	});

	it("leaves the row of a newer build alone", async () => {
		const row = { id: "come-true", version: PROGRESS_VERSION + 1, other: 1 };
		await database.table("rideProgress").put(row);
		const store = createRideStore(newSaved, database);
		expect(await store.progress()).toBeNull();
		const now = await store.finish({
			before: newSaved(),
			after: savedAfter(1),
		});
		expect(now.saved.runs).toBe(1);
		expect(await database.table("rideProgress").get("come-true")).toEqual(row);
	});

	it("keeps the newest rides, once each", async () => {
		const store = createRideStore(newSaved, database);
		for (let n = 0; n < RECORDS_KEPT + 3; n++) {
			await store.record(record(minute(n)));
		}
		await store.record({ ...record(minute(20)), sentence: "longer now" });
		const records = await store.records();
		expect(records).toHaveLength(RECORDS_KEPT);
		expect(records[0].began).toBe(minute(3));
		expect(records.find((r) => r.began === minute(20))?.sentence).toBe(
			"longer now",
		);
	});

	it("plays on from memory where storage is blocked, and says so", async () => {
		vi.spyOn(console, "warn").mockImplementation(() => {});
		const refuse = () => Promise.reject(new Error("blocked"));
		vi.spyOn(database.rideProgress, "get").mockImplementation(refuse as never);
		vi.spyOn(database, "transaction").mockImplementation(refuse as never);
		const store = createRideStore(newSaved, database);
		expect(await store.progress()).toBeNull();
		expect(store.keeping()).toBe(false);

		await store.finish({ before: newSaved(), after: savedAfter(1) });
		await store.finish({ before: savedAfter(1), after: savedAfter(2) });
		await store.record(record(minute(1)));
		expect((await store.progress())?.saved.runs).toBe(2);
		expect(await store.records()).toHaveLength(1);
	});
});
