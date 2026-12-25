import { describe, expect, it } from "vitest";
import { Hands, rideWith, savedByRun } from "./hands";
import { Ride } from "./ride";
import { range } from "./test-support";

describe("time", () => {
	it("gives the same ride at any frame rate", () => {
		const rideAt = (fps: number) => {
			const ride = Ride.start({ seed: 3, wpm: 60, saved: savedByRun(5) });
			for (let key = 0; key < 900 && !ride.state.over; key++) {
				for (let frame = 0; frame < fps / 5; frame++) {
					ride.tick(1 / fps);
				}
				ride.key(ride.wants()[0]);
			}
			return { ...ride.state, timeOwed: 0 };
		};
		expect(rideAt(30)).toEqual(rideAt(240));
	});

	it("brings no end when the ride is quiet", () => {
		const ride = Ride.start({ seed: 2, wpm: 70, quiet: true });
		ride.key("o");
		ride.tick(600);
		expect(ride.state.over).toBe("");
	});

	it("cannot lose page one", () => {
		const ride = Ride.start({ seed: 1, wpm: 70 });
		ride.key("o");
		ride.tick(120);
		expect(ride.state.over).toBe("");
		expect(ride.view().lead).toBeGreaterThan(5);
	});

	it("never stops a hand in the middle of a word", () => {
		const stopped = 1.5;
		for (const seed of range(40)) {
			const ride = Ride.start({ seed, wpm: 110, saved: savedByRun(6) });
			const hands = new Hands("first-word", 60, seed);
			while (!ride.state.over) {
				const wanted = ride.wants();
				const idleBefore = ride.state.idleTime;
				const events = hands.go(ride);
				const isLost = events.some(
					(event) => event.kind === "over" && !event.won,
				);
				const isTyping = idleBefore < stopped && ride.state.idleTime < stopped;
				expect(isLost && isTyping && wanted[0] !== " ").toBe(false);
			}
		}
	}, 20_000);
});

describe("being caught", () => {
	it("says why, in one sentence", () => {
		let lost = 0;
		for (const seed of range(40)) {
			const ride = rideWith(new Hands("first-word", 70, seed), {
				seed,
				wpm: 70,
				saved: savedByRun(6),
			});
			if (ride.state.over === "lost") {
				lost++;
				expect(ride.view().why).toMatch(/^[A-Z0-9][^.]+\.$/);
			}
		}
		expect(lost).toBeGreaterThan(20);
	}, 20_000);
});
