import { describe, expect, it } from "vitest";
import { DEFAULT_OPTIONS, optionsFrom } from "./game-options";

describe("optionsFrom", () => {
	it("gives the defaults where nothing was kept", () => {
		for (const nothing of [undefined, null, "loud", [], { sound: 3 }]) {
			expect(optionsFrom(nothing)).toEqual(DEFAULT_OPTIONS);
		}
	});

	it("keeps what makes sense, and only that", () => {
		const { sound, words, play } = optionsFrom({
			sound: { all: 0.3, music: 7, night: "yes", thunder: true },
			words: { size: 1.3, mark: "green" },
			play: { pressure: "gentle" },
		});
		expect(sound).toEqual({ ...DEFAULT_OPTIONS.sound, all: 0.3 });
		expect(words).toEqual({ ...DEFAULT_OPTIONS.words, size: 1.3 });
		expect(play.pressure).toBe("gentle");
	});
});
