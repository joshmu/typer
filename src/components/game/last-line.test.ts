import { describe, expect, it } from "vitest";
import { nextRideBegins } from "./last-line";

const option = (typed: string, next: string, rest: string) => ({
	typed,
	next,
	rest,
	passed: false,
});

describe("how the next ride begins, read out", () => {
	it("says the gap and its words, and the same while they are typed", () => {
		const options = [option("", "a", "gain"), option("", "s", "lower")];
		const before = { typed: "", next: "I", rest: " ride ", options };
		const said = nextRideBegins(before);
		expect(said).toContain("I ride");
		expect(said).toContain("again, or slower");
		const after = {
			typed: "I ride ",
			next: "",
			rest: "",
			options: [option("ag", "a", "in"), options[1]],
		};
		expect(nextRideBegins(after)).toBe(said);
	});

	it("says the one key that is wanted while the last word is finished", () => {
		const line = { key: "space", typed: "", next: "", rest: "", options: [] };
		expect(nextRideBegins(line)).toBe("Press space.");
		expect(nextRideBegins(undefined)).toBe("");
	});
});
