import { describe, expect, it } from "vitest";
import {
	bassNote,
	type Chord,
	chordOn,
	darken,
	heldNotes,
	nearestNote,
	scaleNote,
	walkChord,
	wordChord,
} from "./harmony";
import { placeOf } from "./places";

const G = 67;
const MAJOR: Chord = { notes: [0, 4, 7], bass: 0 };

describe("harmony", () => {
	it("counts scale steps below and above the key note", () => {
		const field = placeOf("field");
		expect([-1, 0, 2, 7].map((step) => scaleNote(field, step))).toEqual([
			-1, 0, 4, 12,
		]);
	});

	it("builds a chord on a step of the scale", () => {
		expect(chordOn(placeOf("field"), 4)).toEqual({
			notes: [7, 11, 2],
			bass: 7,
		});
	});

	it("finds the nearest chord note, the lower of two as near", () => {
		expect(nearestNote(MAJOR, G, G + 1)).toBe(G);
		expect(nearestNote(MAJOR, G, G + 3)).toBe(G + 4);
		expect(nearestNote(MAJOR, G, G + 2)).toBe(G);
	});

	it("walks a chord up and down", () => {
		expect(walkChord(MAJOR, G, G, 3)).toBe(G + 12);
		expect(walkChord(MAJOR, G, G, -1)).toBe(G - 5);
		expect(walkChord(MAJOR, G, G, 0)).toBe(G);
	});

	it("sinks major notes under threat and leaves the rest", () => {
		expect([0, 4, 7, 9, 11, 16].map(darken)).toEqual([0, 3, 7, 8, 10, 15]);
	});

	it("keeps the bass and the held notes in their octaves", () => {
		for (let bass = 0; bass < 12; bass++) {
			const chord = { notes: [bass, (bass + 4) % 12, (bass + 7) % 12], bass };
			for (const fifth of [true, false]) {
				expect(bassNote(chord, G, fifth)).toBeGreaterThanOrEqual(34);
				expect(bassNote(chord, G, fifth)).toBeLessThan(46);
			}
			const held = heldNotes(chord, G);
			expect(held).toEqual([...held].sort((a, b) => a - b));
			expect(held[0]).toBeGreaterThanOrEqual(50);
			expect(held[2]).toBeLessThan(62);
		}
	});

	it("lands a word on another chord in a minor place", () => {
		const major = wordChord(placeOf("field"), "heat", 1);
		const minor = wordChord(placeOf("winter"), "heat", 1);
		expect(major).toEqual({ notes: [2, 6, 9], bass: 2 });
		expect(minor).toEqual({ notes: [5, 9, 0], bass: 5 });
	});
});
