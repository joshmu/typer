import { describe, expect, it } from "vitest";
import { Hands, rideWith, savedByRun } from "./hands";
import { Ride } from "./ride";
import { linesOf, quietSetup, range, wander } from "./test-support";

describe("what the road says", () => {
	it("is what then happens", () => {
		let count = 0;
		for (const seed of range(80)) {
			const said: string[] = [];
			const done: string[] = [];
			let lineIndex = -1;
			rideWith(
				new Hands("casual", 70, seed),
				{ seed, wpm: 70, saved: savedByRun(1 + (seed % 7)) },
				(events, { state }) => {
					if (state.lineIndex !== lineIndex) {
						lineIndex = state.lineIndex;
						for (const { how, noun } of state.lines[lineIndex].met) {
							if (how !== "gone") {
								said.push(`${how} ${noun}`);
							}
						}
					}
					for (const event of events) {
						if (event.kind === "met") {
							done.push(`${event.how} ${event.thing}`);
						}
					}
				},
			);
			count += done.length;
			expect(done).toEqual(said.slice(0, done.length));
		}
		expect(count).toBeGreaterThan(500);
	}, 30_000);

	it("tells page one as it was written, whichever words are typed", () => {
		const choices = 10;
		const written = choices - 1;
		const paths = 2 ** choices;
		let ordinary = 0;
		for (let path = 0; path < paths; path++) {
			const ride = Ride.start({ seed: path, wpm: 70 });
			while (ride.state.lineIndex < choices) {
				const { stage, options, lineIndex } = ride.state;
				const inOrder = options.map(({ text }) => text).sort();
				const word = inOrder[(path >> lineIndex) & 1];
				ride.key(stage === "gap" ? word[0] : ride.wants()[0]);
			}
			const lines = ride.lines();
			for (let i = 1; i <= written; i++) {
				const { says, how, said, gap } = lines[i - 1];
				const isTrue =
					!how ||
					lines[i].met.some(
						(met) => met.noun === gap.on[0] && met.how === how[said],
					);
				ordinary += isTrue ? 0 : 1;
				expect(lines[i].result === says?.[said]).toBe(isTrue);
			}
		}
		expect(ordinary / (paths * written)).toBeLessThan(0.05);
	}, 30_000);

	it("has my hat on my head until the end takes it, and not after", () => {
		let on = 0;
		let off = 0;
		for (const seed of range(150)) {
			let lostAt = Number.POSITIVE_INFINITY;
			const ride = rideWith(
				new Hands("casual", 70, seed),
				{ seed, wpm: 70, saved: savedByRun(6) },
				(events, { state }) => {
					if (events.some(({ kind }) => kind === "hurt")) {
						lostAt = Math.min(lostAt, state.lines.length);
					}
				},
			);
			for (const { n, result } of linesOf(ride)) {
				if (/^i .*((tip|hold|lift) my hat|in my hat$)/.test(result)) {
					on++;
					expect(n).toBeLessThanOrEqual(lostAt);
				}
				const isTaken = /(takes|has) my hat$/.test(result);
				if (/^(it|the end) (?!so ).*my hat/.test(result) && !isTaken) {
					off++;
					expect(n).toBeGreaterThanOrEqual(lostAt);
				}
			}
		}
		expect(on).toBeGreaterThan(0);
		expect(off).toBeGreaterThan(10);
	}, 60_000);

	it("tells a joke's turns in order, and never once too often", () => {
		const turns = [
			"i catch a bus to the",
			"the bus goes on to the",
			"the bus gets lost in the",
			"i get off and walk to the",
		];
		let whole = 0;
		for (const seed of range(60)) {
			const told = wander(quietSetup(seed))
				.lines()
				.map(({ setup }) => setup)
				.filter((setup) => turns.includes(setup));
			expect(told).toEqual(turns.slice(0, told.length));
			whole += told.length === turns.length ? 1 : 0;
		}
		expect(whole).toBeGreaterThan(4);
	}, 20_000);
});
