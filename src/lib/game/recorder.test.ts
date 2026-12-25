import { describe, expect, it } from "vitest";
import { newSaved, Ride } from "./made/rules/ride";
import { type RideRecord, RideRecorder } from "./recorder";
import { RideBrain } from "./scene/ride-brain";

const KEY_SECONDS = 0.2;

/** Types a ride with steady hands and a recorder watching. */
function watched(seed = 7) {
	let now = 0;
	const recorder = new RideRecorder(() => now * 1000);
	const saved = { ...newSaved(), runs: 1, book: [] };
	const brain = new RideBrain({ seed, wpm: 60, saved });
	let kept: RideRecord | null = null;
	brain.told = (event) => {
		kept = recorder.hear(event) ?? kept;
	};
	recorder.begin(brain, 2, "high");
	const press = (letter: string) => {
		now += KEY_SECONDS;
		brain.tick(KEY_SECONDS);
		recorder.look(brain.wants().length > 1);
		recorder.key(letter, () => brain.key(letter));
	};
	return { recorder, brain, press, kept: () => kept };
}

describe("RideRecorder", () => {
	it("writes down enough to play the ride again exactly", () => {
		const { recorder, brain, press } = watched();
		for (let i = 0; i < 400; i++) press(brain.wants()[0]);
		const record = recorder.end("left");
		if (!record) throw new Error("nothing kept");

		const { ride } = Ride.replay(
			record.setup,
			record.log.keys,
			record.log.steps,
		);
		expect(ride.sentence()).toEqual(brain.ride.sentence());
		expect(record.sentence).toBe(brain.ride.sentence().join("\n\n"));
		expect(record.choices.length).toBeGreaterThan(5);
		expect(record.ended?.how).toBe("left");
	});

	it("tells a wrong key from a right one, and forgets a doubled space", () => {
		const { recorder, brain, press } = watched();
		while (brain.wants()[0] !== " ") press(brain.wants()[0]);
		press(" ");
		press(" ");
		const right = brain.wants()[0];
		press(right === "q" ? "z" : "q");
		press(right);
		for (let i = 0; i < 5; i++) press(brain.wants()[0]);
		const record = recorder.end("left");
		expect(record?.mistakes).toHaveLength(1);
		expect(record?.mistakes[0].wanted).toBe(right);
		const letters = record?.keys.map(([, letter]) => letter).join("");
		expect(letters).not.toContain("  ");
	});

	it("notes how long a choice took and what was on offer", () => {
		const { recorder, brain, press } = watched();
		while (brain.wants().length < 2) press(brain.wants()[0]);
		press(brain.wants()[1]);
		for (let i = 0; i < 5; i++) press(brain.wants()[0]);
		const [choice] = recorder.end("left")?.choices ?? [];
		expect(choice.options.length).toBeGreaterThan(1);
		expect(choice.options).toContain(choice.said);
		expect(choice.paused).toBeCloseTo(KEY_SECONDS, 3);
	});

	it("keeps nothing of somebody who only looked in", () => {
		const { recorder, brain, press } = watched();
		press(brain.wants()[0]);
		expect(recorder.end("left")).toBeNull();
	});

	it("ends a ride once, and leaves the book out of it", () => {
		const { recorder, brain, press, kept } = watched();
		// Nobody is caught on page one, nor while the road turns off to a place.
		while (!brain.ride.view().chapter) press(brain.wants()[0]);
		while (!brain.view().over) {
			for (let i = 0; i < 20; i++) press(brain.wants()[0]);
			brain.tick(60);
		}
		expect(brain.view().over).toBe("lost");
		expect(kept()?.ended?.how).toBe("caught");
		expect(recorder.end("left")).toBeNull();
		expect(kept()?.setup.saved?.book).toEqual([]);
	});
});
