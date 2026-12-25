import { describe, expect, it } from "vitest";
import { Hands, rideWith } from "./hands";
import { newSaved, Ride, type Setup, today } from "./ride";
import { UNLOCKS } from "./scenes";
import { quietSetup, range, wander } from "./test-support";

const rideAs = (person: "casual" | "planner", setup: Setup) =>
	rideWith(new Hands(person, 70, setup.seed), { wpm: 70, ...setup });

describe("between rides", () => {
	it("keeps every sentence in the book, finished or not", () => {
		let saved = newSaved();
		for (const seed of range(4, 0)) {
			saved = rideAs("casual", { seed, saved }).saved();
		}
		expect(saved.book.length).toBe(4);
		expect(saved.runs).toBe(4);
		expect(saved.unlocks).toContain("today");
	});

	it("lets every unlock be earned", () => {
		const earned = new Set<string>();
		let saved = newSaved();
		for (let seed = 0; seed < 400 && earned.size < UNLOCKS.length; seed++) {
			// The book is left out: it only grows, and earns nothing.
			const setup = { seed, saved: { ...saved, book: [] } };
			saved = rideAs("planner", setup).saved();
			for (const id of saved.unlocks) {
				earned.add(id);
			}
		}
		expect([...earned].sort()).toEqual(UNLOCKS.map(({ id }) => id).sort());
	}, 120_000);

	it("begins the next ride from the last gap, and keeps what it says it keeps", () => {
		let kept = 0;
		for (const seed of range(60)) {
			const ride = wander(quietSetup(seed));
			const { said } = ride.lines()[ride.lines().length - 1];
			const next = ride.next() as Setup;
			if (said.startsWith("keep")) {
				kept++;
				expect(next.keep?.noun).toBe(said.split(" ")[2]);
			}
			expect(Ride.start(next).lines().length).toBe(1);
		}
		expect(kept).toBeGreaterThan(5);
	}, 20_000);

	it("tells everyone the same page today, whatever they have read", () => {
		const setup = today("2026-12-25", 70);
		const mine = Ride.start(setup);
		const theirs = Ride.start({
			...setup,
			saved: rideAs("casual", { seed: 9 }).saved(),
		});
		for (let i = 0; i < 3000 && !mine.state.over; i++) {
			const [key] = mine.wants();
			mine.key(key);
			theirs.key(key);
		}
		expect(mine.sentence()).toEqual(theirs.sentence());
	});
});
