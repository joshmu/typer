import { describe, expect, it } from "vitest";
import { addRide, PROGRESS_VERSION, readProgress } from "./progress";
import { newSaved, type Page, type Saved } from "./ride/ride";

const page = (over: Partial<Page> = {}): Page => ({
	title: "a wolf, and i got away",
	text: ["there is a wolf"],
	won: true,
	why: "",
	seed: 1,
	seconds: 90,
	...over,
});
const saved = (over: Partial<Saved> = {}): Saved => ({
	...newSaved(),
	...over,
});

describe("readProgress", () => {
	const row = { id: "come-true", version: PROGRESS_VERSION, saved: saved() };

	it("reads a row this build wrote", () => {
		expect(readProgress(row)).toBe(row);
	});

	it("reads nothing out of a missing, newer or broken row", () => {
		expect(readProgress(undefined)).toBeNull();
		expect(readProgress({ ...row, version: PROGRESS_VERSION + 1 })).toBeNull();
		expect(readProgress({ ...row, saved: undefined })).toBeNull();
	});
});

describe("addRide", () => {
	it("adds what one ride changed", () => {
		const before = saved();
		const after = saved({
			runs: 1,
			finished: 1,
			known: ["words"],
			unlocks: ["short"],
			places: ["harbour"],
			book: [page()],
		});
		expect(addRide(before, before, after)).toEqual(after);
	});

	it("keeps what another tab finished meanwhile", () => {
		const before = saved({ runs: 1, book: [page()] });
		const elsewhere = saved({
			runs: 2,
			unlocks: ["ghost"],
			book: [page(), page({ seed: 2 })],
		});
		const after = saved({
			runs: 2,
			unlocks: ["whale"],
			book: [page(), page({ seed: 3 })],
		});
		const both = addRide(elsewhere, before, after);
		expect(both.runs).toBe(3);
		expect(both.unlocks).toEqual(["ghost", "whale"]);
		expect(both.book.map((p) => p.seed)).toEqual([1, 2, 3]);
	});

	it("does not forget anything when an old page is ridden again", () => {
		const now = saved({
			runs: 9,
			known: ["words", "ice"],
			memory: { tick: 500, seen: { hop: 480 } },
			book: [page(), page({ seed: 2 })],
		});
		const after = saved({
			runs: 1,
			known: ["words"],
			memory: { tick: 40, seen: { hop: 12 } },
			book: [page({ seconds: 70 })],
		});
		const all = addRide(now, saved(), after);
		expect(all.runs).toBe(10);
		expect(all.known).toEqual(["words", "ice"]);
		expect(all.memory.tick).toBe(500);
		expect(all.book).toHaveLength(3);
	});

	it("puts today's page in the book only the first time it is finished", () => {
		const date = "2026-12-25";
		const won = page({ date });
		const caught = page({ date, won: false });
		const start = saved();
		const ride = (stored: Saved, entry: Page) =>
			addRide(stored, start, saved({ runs: 1, book: [entry] }));
		const second = ride(ride(start, caught), won);
		expect(second.book).toEqual([caught, won]);
		expect(ride(second, won).book).toHaveLength(2);
	});
});
