import { describe, expect, it } from "vitest";
import { Hands, rideWith, ruleShownBy, savedByRun } from "./hands";
import { newSaved, type Saved } from "./ride";
import { LESSONS, TAUGHT } from "./scenes";
import { range, wander } from "./test-support";

describe("lessons", () => {
	const firstRides: [string, Saved][] = [
		["first", newSaved()],
		["second", { ...newSaved(), runs: 1, known: ["page one"] }],
	];
	it.each(firstRides)(
		"let no rule happen before the page that shows it, in the %s ride",
		(_, saved) => {
			for (const seed of range(150)) {
				const hands = new Hands("first-timer", 70, seed, saved.runs + 1);
				rideWith(hands, { seed, wpm: 70, saved }, (events, { state }) => {
					for (const event of events) {
						const rule = ruleShownBy(event);
						if (TAUGHT.includes(rule)) {
							const isTaught = LESSONS.some(
								({ id, rules }) =>
									state.known.includes(id) && rules.includes(rule),
							);
							expect({ seed, rule, isTaught }).toEqual({
								seed,
								rule,
								isTaught: true,
							});
						}
					}
				});
			}
		},
		60_000,
	);

	it.each([1, 3, 4])(
		"show their rule whatever is typed, in ride %i",
		(run) => {
			const ruleOf: Record<string, string> = {
				waking: "wake",
				eating: "eat",
				"hard frost": "chill",
				breaking: "shatter",
			};
			for (const seed of range(80)) {
				const wanted = new Set<string>();
				const seen = new Set<string>();
				const setup = { seed, wpm: 70, quiet: true, saved: savedByRun(run) };
				wander(setup, ({ state }, events) => {
					const rule = ruleOf[state.lines[state.lineIndex].scene];
					if (rule) {
						wanted.add(rule);
						for (const event of events) {
							if (event.kind === "chain") {
								seen.add(event.what);
							}
						}
					}
				});
				expect(wanted.size).toBeGreaterThan(0);
				expect([...wanted].filter((rule) => !seen.has(rule))).toEqual([]);
			}
		},
		30_000,
	);
});
