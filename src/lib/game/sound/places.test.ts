import { describe, expect, it } from "vitest";
import { placeOf } from "./places";

const KNOWN = [
	"field",
	"library",
	"harbour",
	"winter",
	"nursery",
	"circus",
	"last",
	"kitchen",
	"hotel",
];

describe("places", () => {
	it.each(KNOWN)("%s has a whole tune in both verses", (id) => {
		const { bridge, figures, scale, verse } = placeOf(id);
		expect(scale).toHaveLength(7);
		for (const { chords, tune } of [verse, bridge]) {
			expect(chords).toHaveLength(8);
			expect(tune).toHaveLength(16);
		}
		for (const figure of figures) {
			expect(figure).toHaveLength(7);
		}
	});

	it("gives an unknown place a borrowed mood, always the same one", () => {
		expect(placeOf("attic")).toEqual(placeOf("attic"));
		expect(placeOf("attic").verse.tune).toHaveLength(16);
		expect(placeOf("attic")).not.toEqual(placeOf("cellar"));
	});
});
