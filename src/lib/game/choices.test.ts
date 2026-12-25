import { describe, expect, it } from "vitest";
import { DEFAULT_OPTIONS } from "@/lib/game-options";
import {
	chosenRide,
	freshRide,
	type Offer,
	pageAgain,
	rideFor,
	todaysRide,
} from "./choices";
import { newSaved, type Page, Ride } from "./made/rules/ride";
import { UNLOCKS } from "./made/rules/scenes";

const page: Page = {
	title: "a wolf",
	text: ["there is a wolf"],
	won: true,
	why: "",
	seed: 77,
	seconds: 60,
};
const offer = (over: Partial<Offer> = {}): Offer => ({
	saved: { ...newSaved(), runs: 5, book: [page] },
	quiet: false,
	seed: 5,
	...over,
});

describe("rides on offer", () => {
	it("every opened spine leads to a ride that starts, or to a page to send", () => {
		for (const unlock of UNLOCKS) {
			const setup = rideFor(unlock.id, offer());
			if (unlock.id === "friend") {
				expect(setup).toBeNull();
				continue;
			}
			if (!setup) throw new Error(`${unlock.id} leads nowhere`);
			expect(Ride.start(setup).road().length).toBeGreaterThan(0);
		}
	});

	it("have the settings in them, and today's page has not", () => {
		const play = {
			...DEFAULT_OPTIONS.play,
			pressure: "gentle",
			lanes: "fewer",
		} as const;
		const wished = { pressure: "gentle", lanes: "fewer" };
		expect(freshRide(offer({ play }))).toMatchObject(wished);
		expect(todaysRide(offer({ play }))).toEqual(todaysRide(offer()));
		const usual = freshRide(offer({ play: DEFAULT_OPTIONS.play }));
		expect(usual).toEqual(freshRide(offer()));
		// chosen while they were otherwise
		const next = { ...freshRide(offer({ play })), seed: 9 };
		expect(chosenRide(offer(), next)).toEqual({ ...usual, seed: 9 });
	});

	it("today's page is the same for everybody on a day", () => {
		const mine = todaysRide(offer({ seed: 1 }), new Date(2026, 11, 25, 9));
		const yours = todaysRide(
			offer({ seed: 2, saved: undefined }),
			new Date(2026, 11, 25, 23),
		);
		expect(Ride.start(mine).road()).toEqual(Ride.start(yours).road());
		expect(mine.date).toBe("2026-12-25");
	});

	it("says it differently from the same start", () => {
		const again = rideFor("retell", offer());
		expect(again?.seed).toBe(page.seed);
		expect(again?.voice).toBeDefined();
	});

	it("a quiet ride has nobody behind", () => {
		expect(freshRide(offer({ quiet: true })).quiet).toBe(true);
		expect(freshRide(offer()).quiet).toBeUndefined();
	});

	it("rides a page again from the setup it had", () => {
		const had = { seed: 77, wpm: 61, as: "lantern" };
		expect(pageAgain(offer(), page, had)).toEqual(had);
		expect(pageAgain(offer({ quiet: true }), page, had).quiet).toBe(true);
		expect(pageAgain(offer(), page).seed).toBe(77);
	});
});
