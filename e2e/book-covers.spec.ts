import { themes } from "../src/lib/themes";
import { expect, test } from "./fixtures/se-stub";

/** Real titles that stress the type: short, long, long words, hyphens. */
const BOOKS: [title: string, author: string][] = [
	["Emma", "Jane Austen"],
	["Overshadowed", "Sutton E. Griggs"],
	["Nemesis at Raynham Parva", "J. J. Connington"],
	["When We Were Very Young", "A. A. Milne"],
	["The Autobiography of a Super-Tramp", "W. H. Davies"],
	["Twenty Thousand Leagues Under the Seas", "Jules Verne"],
	["An Enquiry Concerning the Principles of Morals", "David Hume"],
	["Frankenstein", "Mary Shelley"],
	["The Hunchback of Notre-Dame", "Victor Hugo"],
	["The Emperor of Portugallia", "Selma Lagerlöf"],
	["Metamorphoses", "Ovid"],
	["The Communist Manifesto", "Karl Marx and Friedrich Engels"],
	["A Narrative of the Life and Travels of Mrs. Nancy Prince", "Nancy Prince"],
	["Uncle Silas", "Joseph Sheridan Le Fanu"],
];

// Each title three times under different ids, to reach every layout and cloth.
const catalogue = [0, 1, 2]
	.flatMap((copy) =>
		BOOKS.map(
			([title, author], i) => `
    <li typeof="schema:Book" about="/ebooks/author-${copy}/book-${i}">
      <a href="/ebooks/author-${copy}/book-${i}">
        <img src="/images/covers/book-${copy}-${i}-cover.jpg" alt="" />
        <span property="schema:name">${title}</span>
      </a>
      <p property="schema:author"><span property="schema:name">${author}</span></p>
    </li>`,
		),
	)
	.join("");

test.beforeEach(async ({ context, page }) => {
	await context.route("https://standardebooks.org/ebooks?*", (route) =>
		route.fulfill({
			status: 200,
			contentType: "application/xhtml+xml",
			headers: { "access-control-allow-origin": "*" },
			body: `<html xmlns="http://www.w3.org/1999/xhtml"><body><ol>${catalogue}</ol></body></html>`,
		}),
	);
	await page.setViewportSize({ width: 1440, height: 900 });
});

const covers = (page: import("@playwright/test").Page) =>
	page.getByTestId("book-cover");

test("the library asks Standard Ebooks for no images", async ({ page }) => {
	const images: string[] = [];
	page.on("request", (request) => {
		if (
			request.resourceType() === "image" &&
			request.url().includes("standardebooks")
		) {
			images.push(request.url());
		}
	});
	await page.goto("/library");
	await expect(covers(page)).toHaveCount(BOOKS.length * 3);
	await covers(page).first().click();
	await expect(
		page.getByRole("dialog").getByTestId("book-cover"),
	).toBeVisible();
	expect(images).toEqual([]);
});

for (const width of [1440, 390]) {
	test(`titles keep their words whole and stay on the cover at ${width}px`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 900 });
		await page.goto("/library");
		await expect(covers(page)).toHaveCount(BOOKS.length * 3);
		await page.evaluate(() => document.fonts.ready);
		const faults = await covers(page).evaluateAll((els) =>
			els.flatMap((cover) => {
				const title = cover.querySelector('[data-testid="cover-title"]');
				const author = title?.nextElementSibling;
				if (!title?.firstChild || !author) return ["no lettering"];
				const text = title.textContent ?? "";
				const found: string[] = [];
				for (const word of text.matchAll(/[^\s-]+/g)) {
					const range = document.createRange();
					range.setStart(title.firstChild, word.index);
					range.setEnd(title.firstChild, word.index + word[0].length);
					const tops = new Set(
						[...range.getClientRects()].map((r) => Math.round(r.top)),
					);
					if (tops.size > 1) found.push(`${text}: "${word[0]}" is broken`);
				}
				if (title.scrollHeight > title.clientHeight * 1.12) {
					found.push(`${text}: title is cut short`);
				}
				const box = cover.getBoundingClientRect();
				const [top, bottom] = [
					title.getBoundingClientRect().top - box.top,
					box.bottom - author.getBoundingClientRect().bottom,
				];
				if (Math.min(top, bottom) < box.width * 0.05) {
					found.push(`${text}: lettering runs off the cover`);
				}
				return found;
			}),
		);
		expect(faults).toEqual([]);
	});
}

test("cover lettering reads in every theme", async ({ page }) => {
	await page.goto("/library");
	await expect(covers(page)).toHaveCount(BOOKS.length * 3);
	for (const [name, theme] of Object.entries(themes)) {
		const worst = await covers(page).evaluateAll(
			(els, vars) => {
				const root = document.documentElement.style;
				for (const [key, value] of vars) root.setProperty(key, value);
				const ctx = document
					.createElement("canvas")
					.getContext("2d", { willReadFrequently: true });
				if (!ctx) return 0;
				const luminance = (colour: string) => {
					ctx.fillStyle = colour;
					ctx.fillRect(0, 0, 1, 1);
					const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data]
						.slice(0, 3)
						.map((v) => v / 255)
						.map((c) =>
							c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
						);
					return 0.2126 * r + 0.7152 * g + 0.0722 * b;
				};
				return Math.min(
					...els.map((el) => {
						const style = getComputedStyle(el);
						const [a, b] = [style.color, style.backgroundColor].map(luminance);
						return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
					}),
				);
			},
			[
				["--primary", theme.primary],
				["--error", theme.error],
				["--warning", theme.warning],
			],
		);
		// The sheen over the cloth takes a little off, so ask for more than 4.5.
		expect(worst, name).toBeGreaterThanOrEqual(6);
	}
});
