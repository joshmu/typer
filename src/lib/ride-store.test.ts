import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TyperDB } from "./db";
import { newProgress, type RideProgress } from "./game/progress";
import type { RideRecord } from "./game/recorder";
import { createRideStore, RECORDS_KEPT } from "./ride-store";

const oneMoreRun = (was: RideProgress | null): RideProgress => {
	const { saved, ...rest } = was ?? newProgress();
	return { ...rest, saved: { ...saved, runs: saved.runs + 1 } };
};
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
		const store = createRideStore(database);
		expect(await store.progress()).toBeNull();
		await store.change(oneMoreRun);

		const next = createRideStore(database);
		expect((await next.progress())?.saved.runs).toBe(1);
		expect(next.keeping()).toBe(true);
	});

	it("adds up rides from two open tabs", async () => {
		const one = createRideStore(database);
		const two = createRideStore(database);
		await Promise.all([one.progress(), two.progress()]);
		await one.change(oneMoreRun);
		expect((await two.change(oneMoreRun)).saved.runs).toBe(2);
	});

	it("keeps the newest rides, once each", async () => {
		const store = createRideStore(database);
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
		const store = createRideStore(database);
		expect(await store.progress()).toBeNull();
		expect(store.keeping()).toBe(false);

		await store.change(oneMoreRun);
		await store.change(oneMoreRun);
		await store.record(record(minute(1)));
		expect((await store.progress())?.saved.runs).toBe(2);
		expect(await store.records()).toHaveLength(1);
	});

	it("saves again after one refusal, with all that happened meanwhile", async () => {
		vi.spyOn(console, "warn").mockImplementation(() => {});
		const store = createRideStore(database);
		await store.progress();
		await store.change(oneMoreRun);
		const refusal = vi
			.spyOn(database, "transaction")
			.mockImplementation((() => Promise.reject(new Error("busy"))) as never);
		await store.change(oneMoreRun);
		await store.record(record(minute(1)));
		expect(store.keeping()).toBe(false);
		refusal.mockRestore();
		await store.change(oneMoreRun);
		await store.record(record(minute(2)));
		expect(store.keeping()).toBe(true);

		const next = createRideStore(database);
		expect((await next.progress())?.saved.runs).toBe(3);
		expect((await next.records()).map(({ began }) => began)).toEqual([
			minute(1),
			minute(2),
		]);
	});

	it("never writes over what it could not read", async () => {
		vi.spyOn(console, "warn").mockImplementation(() => {});
		const before = createRideStore(database);
		for (let ride = 0; ride < 5; ride++) await before.change(oneMoreRun);

		const refuse = () => Promise.reject(new Error("busy"));
		const reading = vi
			.spyOn(database.rideProgress, "get")
			.mockImplementation(refuse as never);
		const store = createRideStore(database);
		expect(await store.progress()).toBeNull();
		await store.change(oneMoreRun);
		reading.mockRestore();
		// a ride that is kept says nothing about the progress
		await store.record(record(minute(1)));
		expect(store.keeping()).toBe(false);
		expect((await store.change(oneMoreRun)).saved.runs).toBe(7);
		expect(store.keeping()).toBe(true);
	});

	it("doesn't wait for storage that never answers", async () => {
		vi.useFakeTimers();
		vi.spyOn(console, "warn").mockImplementation(() => {});
		const never = () => new Promise(() => {});
		vi.spyOn(database.rideProgress, "get").mockImplementation(never as never);
		const store = createRideStore(database);
		const progress = store.progress();
		await vi.advanceTimersByTimeAsync(10_000);
		vi.useRealTimers();
		expect(await progress).toBeNull();
		expect(store.keeping()).toBe(false);
	});
});
