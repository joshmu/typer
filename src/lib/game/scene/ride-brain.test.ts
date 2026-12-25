import { describe, expect, it } from "vitest";
import { freshRide } from "../choices";
import { RideBrain } from "./ride-brain";

const STEP = 0.13;
const LETTERS = 3000;

const begin = (seed: number) =>
	new RideBrain({ ...freshRide({ seed, quiet: true }), hero: "wizard" });

/** Rides, and looks before every letter. Changes over whenever that is
 * possible, so that every kind of road is seen. */
function rideAndLook(brain: RideBrain, look: () => void) {
	for (let typed = 0; typed < LETTERS; typed++) {
		brain.tick(STEP);
		const wants = brain.wants();
		if (!wants.length || brain.ride.s.over) return;
		look();
		brain.key(wants.at(-1) ?? "");
	}
}

describe("RideBrain", () => {
	it.each([1, 7, 23])("says the text that is to be typed, seed %i", (seed) => {
		const brain = begin(seed);
		const seen = { lanes: 0, choices: 0 };
		rideAndLook(brain, () => {
			const wants = brain.wants();
			if (brain.options.length) {
				seen.choices++;
				// after a word there can be more to say, or the road goes on
				const said = [...brain.options, brain.textAhead];
				const letters = said.map(([letter]) => letter);
				expect(letters).toEqual(expect.arrayContaining(wants));
				return;
			}
			if (brain.view().over) return;
			if (brain.ride.view().lane) seen.lanes++;
			expect(wants).toContain(brain.textAhead[0] ?? " ");
		});
		expect(seen.lanes).toBeGreaterThan(20);
		expect(seen.choices).toBeGreaterThan(10);
	});

	it("says what is on the lanes beside, by the letters that go over to them", () => {
		const brain = begin(7);
		let changes = 0;
		rideAndLook(brain, () => {
			const [mine, ...others] = brain.wants();
			if (brain.options.length || !others.length || !brain.ride.view().lane) {
				return;
			}
			changes++;
			expect(brain.textAhead[0]).toBe(mine);
			expect(brain.beside.map(([letter]) => letter)).toEqual(others);
		});
		expect(changes).toBeGreaterThan(3);
	});
});
