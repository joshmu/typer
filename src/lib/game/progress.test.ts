import { describe, expect, it } from "vitest";
import { newSaved, type Page, type Saved } from "./made/rules/ride";
import {
	addEnded,
	addRide,
	type Ended,
	newFinds,
	newProgress,
} from "./progress";
import { RideBrain } from "./scene/ride-brain";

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

describe("addRide", () => {
	it("adds what one ride changed", () => {
		const before = saved();
		const after = saved({
			runs: 1,
			finished: 1,
			known: ["words"],
			moves: ["leap"],
			ideas: ["place:field"],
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

describe("addEnded", () => {
	const { rogue, ride } = new RideBrain({
		seed: 3,
		hero: "wizard",
		opened: { tier: 0, open: newFinds().kept.open, kinds: [] },
	});
	if (!rogue) throw new Error("no run");
	const ended = (over: Partial<Ended> = {}): Ended => ({
		won: false,
		before: saved(),
		after: saved({ runs: 1 }),
		friend: ride.friendPage(),
		hero: "wizard",
		run: rogue.run,
		said: {},
		...over,
	});

	it("opens something after every ride, and says so", () => {
		const start = newProgress();
		const { progress, news } = addEnded(start, ended());
		const { kept } = progress.finds;
		expect(kept.open.length).toBeGreaterThan(start.finds.kept.open.length);
		expect(kept.runs).toBe(1);
		expect(news).toContain("on the road now");
		expect(progress.hero).toBe("wizard");
	});

	it("is one harder after a win, and one easier after a loss", () => {
		const won = addEnded(newProgress(), ended({ won: true })).progress;
		expect(won.finds.tier).toBe(1);
		expect(addEnded(won, ended()).progress.finds.tier).toBe(0);
	});

	it("opens nothing after today's page, and forgets the ride that was chosen", () => {
		const start = { ...newProgress(), next: { seed: 1 } };
		const { progress, news } = addEnded(start, ended({ run: null }));
		expect(progress.finds).toEqual(start.finds);
		expect(news).toBe("");
		expect(progress.next).toBeUndefined();
		expect(progress.saved.runs).toBe(1);
	});
});
