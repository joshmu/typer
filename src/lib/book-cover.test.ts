import { describe, expect, it } from "vitest";
import {
	coverDesign,
	coverInitial,
	coverTitleSize,
	TITLE_WIDTH,
} from "./book-cover";

const ids = Array.from({ length: 240 }, (_, i) => `author-${i % 40}/book-${i}`);

describe("coverDesign", () => {
	it("gives a book the same cover every time, across releases", () => {
		const { layout, motif, cloth } = coverDesign("jane-austen/emma");
		expect({ layout, motif, cloth }).toEqual({
			layout: "poster",
			motif: "waves",
			cloth: "paper",
		});
	});

	it("takes every colour from the theme's accents", () => {
		for (const id of ids) {
			const { ground, ink, art } = coverDesign(id);
			for (const colour of [ground, ink, art]) {
				expect(colour).toMatch(
					/^oklch\(from var\(--(primary|error|warning)\) /,
				);
			}
		}
	});

	it("draws the art in a second hue, so it stands off the cloth", () => {
		const hue = (colour: string) =>
			colour
				.match(/var\((--\w+)\).*? (h|calc\(h[^)]*\))\)$/)
				?.slice(1)
				.join();
		for (const id of ids) {
			const { ground, art } = coverDesign(id);
			expect(hue(art), id).toBeTruthy();
			expect(hue(art), id).not.toBe(hue(ground));
		}
	});

	it("spreads books over many different covers", () => {
		const designs = ids.map((id) => coverDesign(id));
		expect(new Set(designs.map((d) => d.layout)).size).toBe(3);
		expect(new Set(designs.map((d) => d.motif)).size).toBe(6);
		expect(new Set(designs.map((d) => d.cloth)).size).toBe(3);
		expect(
			new Set(designs.map((d) => `${d.layout} ${d.motif} ${d.ground}`)).size,
		).toBeGreaterThan(120);
	});
});

describe("coverTitleSize", () => {
	const longestWord = (title: string) =>
		Math.max(...title.split(/[\s-]+/).map((w) => w.length));

	it("fits the longest word on one line", () => {
		for (const title of [
			"Overshadowed",
			"Frankenstein",
			"Uncle Tom's Cabin",
			"The Metamorphosis",
			"Twenty Thousand Leagues Under the Seas",
		]) {
			// A bold serif letter averages a little over half an em.
			expect(coverTitleSize(title) * 0.54 * longestWord(title)).toBeLessThan(
				TITLE_WIDTH,
			);
		}
	});

	it("sets short titles large and long ones smaller, within limits", () => {
		const short = coverTitleSize("Emma");
		const long = coverTitleSize(
			"A Narrative of the Life and Travels of Mrs. Nancy Prince, Written by Herself",
		);
		expect(short).toBeGreaterThan(long * 1.5);
		// 9% of the narrowest cover (104px) is still over 9px.
		expect(long).toBeGreaterThanOrEqual(9);
	});
});

describe("coverInitial", () => {
	it("skips a leading article", () => {
		expect(coverInitial("The Great Gatsby")).toBe("G");
		expect(coverInitial("A Fighting Man of Mars")).toBe("F");
		expect(coverInitial("An Enquiry")).toBe("E");
		expect(coverInitial("Emma")).toBe("E");
	});

	it("skips opening punctuation and copes with odd titles", () => {
		expect(coverInitial("“Captains Courageous”")).toBe("C");
		expect(coverInitial("Émile")).toBe("É");
		expect(coverInitial("The")).toBe("T");
		expect(coverInitial("")).toBe("");
	});
});
