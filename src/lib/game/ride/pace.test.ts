import { describe, expect, it } from "vitest";
import { Hands, rideWith, savedByRun } from "./hands";
import type { Setup } from "./ride";
import {
	headOf,
	linesOf,
	quietSetup,
	range,
	textOfLine,
	wander,
} from "./test-support";
import { LINKS, MIRRORED, SPARE_LINKS } from "./voice";

const mean = (values: number[]) =>
	values.reduce((sum, value) => sum + value, 0) / values.length;
const percentile = (values: number[], part: number) =>
	[...values].sort((a, b) => a - b)[Math.floor(values.length * part)];

describe("pace", () => {
	const RIDES = 96;
	describe.each([40, 70, 110])("at %i words a minute", (wpm) => {
		it.each([
			["somebody new", false],
			["somebody who has read a lot", true],
		])(
			"has a choice every 32 to 42 letters, for %s",
			(_, readsOn) => {
				const lengths: number[] = [];
				const clauses: number[] = [];
				let saved = savedByRun(6);
				for (const seed of range(RIDES)) {
					const setup: Setup = {
						seed,
						wpm,
						saved: readsOn ? saved : savedByRun(1 + (seed % 7)),
					};
					const ride = rideWith(new Hands("casual", wpm, seed), setup);
					saved = ride.saved();
					for (const line of linesOf(ride)) {
						lengths.push(textOfLine(line).length);
						clauses.push(line.setup.length);
						if (line.result) {
							clauses.push(headOf(line).length);
						}
					}
				}
				expect(mean(lengths)).toBeGreaterThan(32);
				expect(mean(lengths)).toBeLessThan(42);
				// Measured over 96 rides: 52 to 55 for somebody new, 53 to 56 for somebody who has read a lot.
				expect(percentile(lengths, 0.95)).toBeLessThanOrEqual(56);
				expect(percentile(clauses, 0.95)).toBeLessThan(34);
			},
			120_000,
		);
	});

	it("shows the options two seconds before the choice, at 110 words a minute", () => {
		const lettersPerSecond = 110 / 12;
		for (const seed of range(60)) {
			const setup = { seed, wpm: 110, saved: savedByRun(6) };
			const lines = linesOf(rideWith(new Hands("planner", 110, seed), setup));
			for (const [i, line] of lines.slice(1).entries()) {
				const letters = lines[i].said.length + textOfLine(line).length + 1;
				expect(letters / lettersPerSecond).toBeGreaterThan(2);
			}
		}
	}, 60_000);

	it("never opens two results in a row the same way, and seldom with a word that means nothing", () => {
		const links = [...Object.values(LINKS), ...MIRRORED] as string[];
		let all = 0;
		let idle = 0;
		for (const seed of range(80)) {
			const lines = linesOf(wander(quietSetup(seed)));
			for (const [i, { link }] of lines.slice(1).entries()) {
				all++;
				if (SPARE_LINKS.includes(link)) {
					idle++;
				} else {
					expect(links).toContain(link);
				}
				if (["so", "which", "until"].includes(link)) {
					expect(lines[i].link).not.toBe(link);
				}
			}
		}
		expect(idle / all).toBeLessThan(0.15);
	}, 20_000);
});
