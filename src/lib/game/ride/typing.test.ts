import { describe, expect, it } from "vitest";
import { type Event, Ride } from "./ride";
import { quietSetup, range, wander } from "./test-support";

function start() {
	const ride = Ride.start({ seed: 1, wpm: 70 });
	const type = (text: string) => [...text].flatMap((key) => ride.key(key));
	return { ride, type };
}
const slipsIn = (events: Event[]) =>
	events.filter((event) => event.kind === "key" && !event.good).length;

describe("typing", () => {
	it("begins with the first page as written", () => {
		const { ride } = start();
		expect(ride.road()[0].text).toBe("one fine day i meet a wolf that is");
	});

	it("forgives a missing space and a doubled space", () => {
		const { ride, type } = start();
		expect(slipsIn(type("onefine  day i meet a wolf that istiny"))).toBe(0);
		expect(ride.lines()[0].said).toBe("tiny");
	});

	it("takes one letter for each wrong key, and lets the hands go straight on", () => {
		const { ride, type } = start();
		expect(slipsIn(type("one fimw day "))).toBe(2);
		expect(slipsIn(type("i meet a wolf that is t"))).toBe(0);
		expect(ride.lines()[0].said).toBe("tiny");
	});

	it("marks the letter that was passed over", () => {
		const { ride, type } = start();
		expect(slipsIn(type("one fibe day i"))).toBe(1);
		expect(ride.lines()[0].missed).toEqual([6]);
	});

	it.each([
		["a letter left out", "one fne day i m"],
		["two letters the wrong way round", "one fnie day i m"],
		["a wrong letter put right by hand", "one fxine day i m"],
	])("takes one letter for %s", (_, text) => {
		expect(slipsIn(start().type(text))).toBe(1);
	});

	it("ignores backspace", () => {
		const { ride } = start();
		ride.tick(0);
		expect(ride.key("Backspace")).toEqual([]);
	});

	it("never guesses a choice", () => {
		const { ride, type } = start();
		type("one fine day i meet a wolf that is ");
		ride.key("z");
		expect(ride.lines()[0].said).toBe("");
		ride.key("e");
		expect(ride.lines()[0].said).toBe("enormous");
	});

	it("tells every way on apart by one letter", () => {
		for (const seed of range(120)) {
			wander(quietSetup(seed), (ride) => {
				const wanted = ride.wants();
				if (new Set(wanted).size !== wanted.length) {
					throw new Error(`Seed ${seed}: ${wanted} at "${ride.sentence()}"`);
				}
			});
		}
	}, 30_000);
});
