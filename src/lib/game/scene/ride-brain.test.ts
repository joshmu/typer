import { describe, expect, it } from "vitest";
import { newSaved } from "../ride/ride";
import { LESSONS } from "../ride/scenes";
import { companyAfter } from "./company";
import { RideBrain } from "./ride-brain";

const RUN = 6;
const saved = {
	...newSaved(),
	runs: RUN - 1,
	known: LESSONS.filter((lesson) => lesson.run < RUN).map(({ id }) => id),
};

/** Rides on, taking each option in turn, and looks at every step. */
function ride(brain: RideBrain, keys: number, look: () => void) {
	for (let i = 0; i < keys && brain.wants().length; i++) {
		const wants = brain.wants();
		brain.tick(0.1);
		brain.key(wants[i % wants.length]);
		look();
	}
}

describe("RideBrain", () => {
	it("shows the sentence the ride tells, letter for letter", () => {
		const brain = new RideBrain({ seed: 3, wpm: 90, saved });
		const shown = new Map<string, string>();
		ride(brain, 1500, () => {
			for (const piece of brain.road()) {
				if (piece.ridden > piece.text.length) shown.set(piece.id, piece.text);
			}
		});
		const told = brain.ride.sentence().join(" ").replaceAll(",", "");
		const road = [...shown.values()].filter(Boolean).join(" ");
		expect(road.length).toBeGreaterThan(1000);
		expect(told.startsWith(road)).toBe(true);
	});

	it("keeps the same object for a piece as long as it is on the road", () => {
		const brain = new RideBrain({ seed: 4, wpm: 90, saved });
		let before = new Map(brain.road().map((piece) => [piece.id, piece]));
		ride(brain, 600, () => {
			for (const piece of brain.road()) {
				expect(before.get(piece.id) ?? piece).toBe(piece);
			}
			before = new Map(brain.road().map((piece) => [piece.id, piece]));
		});
	});

	it("draws the last gap letter by letter", () => {
		const brain = new RideBrain({ seed: 5, wpm: 90, saved });
		while (!brain.view().over) {
			for (let i = 0; i < 20; i++) brain.key(brain.wants()[0]);
			brain.tick(60);
		}
		const [first] = brain.wants();
		const start = brain.lastLine();
		expect(start.next).toBe(first);
		expect(start.options.length).toBeGreaterThan(0);
		while (brain.wants().length === 1) brain.key(brain.wants()[0]);
		brain.key(brain.wants()[0]);
		const { options } = brain.lastLine();
		expect(options.filter((option) => option.passed).length).toBe(
			options.length - 1,
		);
		expect(options.find((option) => !option.passed)?.typed).toHaveLength(1);
	});
});

describe("companyAfter", () => {
	it("fetches a place's folk before it is chosen, and lets the rest go after", () => {
		const brain = new RideBrain({ seed: 6, wpm: 90, saved });
		const offered = new Set<string>();
		let arrivals = 0;
		brain.onEvent = (event) => {
			const company = companyAfter(event, brain.ride);
			if (!company) return;
			if (!company.stay) for (const noun of company.fetch) offered.add(noun);
			else if (event.kind === "place" && event.id !== "field") {
				arrivals++;
				const { behind, ahead } = brain.ride.view();
				for (const { noun } of [...behind, ...ahead]) {
					expect(company.stay).toContain(noun);
				}
			}
		};
		ride(brain, 1500, () => {});
		expect(arrivals).toBeGreaterThan(0);
		expect(offered.size).toBeGreaterThan(0);
	});
});
