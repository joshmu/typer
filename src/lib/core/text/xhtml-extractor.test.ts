import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { extractChapterTitle, extractTextFromXHTML } from "./xhtml-extractor";

const fixturesDir = join(__dirname, "__fixtures__");

function loadFixture(name: string): string {
	return readFileSync(join(fixturesDir, name), "utf-8");
}

describe("extractTextFromXHTML", () => {
	it("extracts paragraph text from chapter XHTML", () => {
		const xhtml = loadFixture("chapter-short.xhtml");
		const text = extractTextFromXHTML(xhtml);

		expect(text).toContain(
			"In my younger and more vulnerable years my father gave me some advice",
		);
		expect(text).toContain("just remember that all the people");
	});

	it("strips HTML tags completely", () => {
		const xhtml = loadFixture("chapter-short.xhtml");
		const text = extractTextFromXHTML(xhtml);

		expect(text).not.toContain("<p>");
		expect(text).not.toContain("</p>");
		expect(text).not.toContain("<section");
		expect(text).not.toContain("<h2");
	});

	it("does not include head/metadata content", () => {
		const xhtml = loadFixture("chapter-short.xhtml");
		const text = extractTextFromXHTML(xhtml);

		expect(text).not.toContain("viewport");
		expect(text).not.toContain("stylesheet");
		expect(text).not.toContain("css");
	});

	it("normalizes smart quotes to straight quotes", () => {
		const xhtml = `<?xml version="1.0" encoding="utf-8"?>
<html xmlns="http://www.w3.org/1999/xhtml">
<body><section epub:type="chapter">
<p>\u201CHello,\u201D she said. \u201CIt\u2019s nice.\u201D</p>
</section></body></html>`;
		const text = extractTextFromXHTML(xhtml);

		expect(text).toContain('"Hello,"');
		expect(text).toContain("It's");
		expect(text).not.toContain("\u201C");
		expect(text).not.toContain("\u201D");
		expect(text).not.toContain("\u2019");
	});

	it("normalizes em dashes", () => {
		const xhtml = loadFixture("chapter-short.xhtml");
		const text = extractTextFromXHTML(xhtml);

		// The fixture has ⁠— (word joiner + em dash + word joiner)
		// Should be normalized to --
		expect(text).toContain("--");
		expect(text).not.toContain("\u2014"); // em dash
		expect(text).not.toContain("\u2060"); // word joiner
	});

	it("separates paragraphs with spaces", () => {
		const xhtml = loadFixture("chapter-short.xhtml");
		const text = extractTextFromXHTML(xhtml);

		// Paragraphs should be joined with spaces, not run together
		// "ever since." should be followed by a space and then the next paragraph
		expect(text).toMatch(/ever since\.\s+/);
	});

	it("collapses multiple whitespace into single spaces", () => {
		const xhtml = `<?xml version="1.0" encoding="utf-8"?>
<html xmlns="http://www.w3.org/1999/xhtml">
<body><section epub:type="chapter">
<p>Hello   world.    How   are   you?</p>
</section></body></html>`;
		const text = extractTextFromXHTML(xhtml);

		expect(text).toBe("Hello world. How are you?");
	});

	it("handles the full chapter fixture", () => {
		const xhtml = loadFixture("chapter.xhtml");
		const text = extractTextFromXHTML(xhtml);

		// Should have substantial content
		expect(text.length).toBeGreaterThan(1000);
		// First line of the novel
		expect(text).toContain("In my younger and more vulnerable years");
		// Should not contain any nav/header content
		expect(text).not.toContain("Standard Ebooks");
		expect(text).not.toContain("Back to ebook");
	});

	it("strips abbr tags but keeps their text content", () => {
		const xhtml = `<?xml version="1.0" encoding="utf-8"?>
<html xmlns="http://www.w3.org/1999/xhtml">
<body><section epub:type="chapter">
<p><abbr epub:type="z3998:name-title">Mr.</abbr> Gatsby was there.</p>
</section></body></html>`;
		const text = extractTextFromXHTML(xhtml);

		expect(text).toBe("Mr. Gatsby was there.");
	});

	it("returns empty string for content with no chapter section", () => {
		const xhtml = `<?xml version="1.0" encoding="utf-8"?>
<html xmlns="http://www.w3.org/1999/xhtml">
<body>
<section epub:type="colophon">
<p>This is a colophon.</p>
</section>
</body></html>`;
		const text = extractTextFromXHTML(xhtml);

		expect(text).toBe("");
	});
});

describe("pages not marked as chapters", () => {
	/** A page as the site serves it: its own links around the book's text. */
	const page = (matter: string, content: string) =>
		`<html><body><header><nav><ul><li><a href="/">Standard Ebooks</a></li></ul></nav><p>Site notice</p></header><main epub:type="${matter} z3998:fiction">${content}</main><footer><ul><li><a href="next">Next</a></li></ul></footer></body></html>`;

	it("reads a book split into parts, with every division inside them", () => {
		const xhtml = page(
			"bodymatter",
			`<section id="book-1" epub:type="part">
				<h2>
					<span epub:type="se:label">Book</span>
					<span epub:type="z3998:ordinal z3998:roman">I</span>
				</h2>
				<section id="part-1-1" epub:type="division"><h3>1</h3><p>The good is one thing.</p></section>
				<section id="part-1-2" epub:type="division"><h3>2</h3><p>The pleasant is another.</p></section>
			</section>`,
		);
		expect(extractTextFromXHTML(xhtml)).toBe(
			"The good is one thing. The pleasant is another.",
		);
		expect(extractChapterTitle(xhtml)).toBe("Book I");
	});

	it("reads a short story", () => {
		const xhtml = page(
			"bodymatter",
			`<article id="the-stolen-bacillus" epub:type="se:short-story"><h2 epub:type="title">The Stolen Bacillus</h2><p>\u201CThis again,\u201D said he.</p></article>`,
		);
		expect(extractTextFromXHTML(xhtml)).toBe('"This again," said he.');
		expect(extractChapterTitle(xhtml)).toBe("The Stolen Bacillus");
	});

	it("reads every poem on a page", () => {
		const xhtml = page(
			"bodymatter",
			`<article epub:type="z3998:poem"><h2>I</h2><p><span>I thought once how</span><br/>
			<span>Theocritus had sung</span></p></article>
			<article epub:type="z3998:poem"><h2>II</h2><p><span>But only three</span></p></article>`,
		);
		expect(extractTextFromXHTML(xhtml)).toBe(
			"I thought once how Theocritus had sung But only three",
		);
	});

	it("ends the title of a part before its first sentence", () => {
		const xhtml = page(
			"bodymatter",
			`<section epub:type="part"><hgroup><h2>Part I</h2><p epub:type="title">Esther Happy</p></hgroup><p>In 1824.</p></section>`,
		);
		expect(extractTextFromXHTML(xhtml)).toBe("Esther Happy. In 1824.");
	});

	it("leaves out prefaces and other front and back matter", () => {
		for (const matter of ["frontmatter", "backmatter"]) {
			const xhtml = page(
				matter,
				`<section epub:type="preface"><h2>Preface</h2><p>A note.</p></section>`,
			);
			expect(extractTextFromXHTML(xhtml)).toBe("");
		}
	});
});

describe("chapter headings in the typed text", () => {
	const chapter = (heading: string, body = "<p>Alice was beginning.</p>") =>
		`<section id="chapter-1" epub:type="chapter">${heading}${body}</section>`;
	const words = (text: string) => text.split(/\s+/).filter(Boolean);

	it("ends the chapter title before the first sentence", () => {
		const xhtml = chapter(
			'<hgroup><h2 epub:type="ordinal">I</h2><p epub:type="title">Down the Rabbit-Hole</p></hgroup>',
		);
		expect(extractTextFromXHTML(xhtml)).toBe(
			"Down the Rabbit-Hole. Alice was beginning.",
		);
	});

	it("keeps every word at its offset, so saved positions still hold", () => {
		// The words as extracted before titles were set apart.
		const before = words("Down the Rabbit-Hole Alice was beginning.");
		const after = words(
			extractTextFromXHTML(
				chapter("<hgroup><h2>I</h2><p>Down the Rabbit-Hole</p></hgroup>"),
			),
		);
		expect(after).toHaveLength(before.length);
		expect(after.slice(3)).toEqual(before.slice(3));
	});

	it("leaves a title that already ends in punctuation alone", () => {
		for (const [title, typed] of [
			["Who Stole the Tarts?", "Who Stole the Tarts?"],
			["\u201CWho Goes There?\u201D", '"Who Goes There?"'],
			["In Which We Begin\u2026", "In Which We Begin..."],
		]) {
			expect(
				extractTextFromXHTML(
					chapter(`<hgroup><h2>I</h2><p>${title}</p></hgroup>`),
				),
			).toBe(`${typed} Alice was beginning.`);
		}
	});

	it("ends each line of a title with several", () => {
		const xhtml = chapter(
			"<hgroup><h2>II</h2><p>The Pool of Tears</p><p>A <i>Short</i> Account</p></hgroup>",
		);
		expect(extractTextFromXHTML(xhtml)).toBe(
			"The Pool of Tears. A Short Account. Alice was beginning.",
		);
	});

	it("ends only the title in a header that also holds an epigraph", () => {
		const xhtml = chapter(
			`<header>
				<hgroup><h2>II</h2><p epub:type="title">The Pool of Tears</p></hgroup>
				<p epub:type="se:bridgehead">In which she grows</p>
				<blockquote epub:type="epigraph z3998:verse">
					<p><span>How doth the little crocodile</span><br/>
					<span>Improve his shining tail</span></p>
					<p>\u22ee</p>
				</blockquote>
			</header>`,
		);
		expect(extractTextFromXHTML(xhtml)).toBe(
			"The Pool of Tears. In which she grows How doth the little crocodile Improve his shining tail \u22ee Alice was beginning.",
		);
	});

	it("leaves body paragraphs as they are", () => {
		const xhtml = chapter("<h2>I</h2>", "<p>One</p><p>two</p>");
		expect(extractTextFromXHTML(xhtml)).toBe("One two");
	});
});

describe("extractChapterTitle", () => {
	it("extracts the chapter title from XHTML", () => {
		const xhtml = loadFixture("chapter-short.xhtml");
		const title = extractChapterTitle(xhtml);

		expect(title).toBe("I");
	});

	it("extracts title from h2 element", () => {
		const xhtml = `<?xml version="1.0" encoding="utf-8"?>
<html xmlns="http://www.w3.org/1999/xhtml">
<body><section epub:type="chapter">
<h2>Chapter One: The Beginning</h2>
<p>Text here.</p>
</section></body></html>`;
		const title = extractChapterTitle(xhtml);

		expect(title).toBe("Chapter One: The Beginning");
	});

	it("returns a default when no title found", () => {
		const xhtml = `<?xml version="1.0" encoding="utf-8"?>
<html xmlns="http://www.w3.org/1999/xhtml">
<body><section epub:type="chapter">
<p>No title here.</p>
</section></body></html>`;
		const title = extractChapterTitle(xhtml);

		expect(title).toBe("Untitled Chapter");
	});
});
