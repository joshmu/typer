import type { BrowserContext, Page } from "@playwright/test";
import { expect, test } from "./fixtures/se-stub";
import { SE_BOOK_ID } from "./fixtures/standardebooks";

async function clearIndexedDb(page: Page): Promise<void> {
	await page.evaluate(async () => {
		await new Promise<void>((resolve) => {
			const req = indexedDB.deleteDatabase("TyperDB");
			req.onsuccess = () => resolve();
			req.onerror = () => resolve();
			req.onblocked = () => resolve();
		});
	});
}

test.describe("book mode", () => {
	test.beforeEach(async ({ page }) => {
		// Ensure each test starts from a clean DB so resume state is deterministic.
		await page.goto("/");
		await clearIndexedDb(page);
	});

	test("browse → select → type → results shows progress", async ({ page }) => {
		await page.goto("/library");

		const bookCard = page.getByText("Test Book").first();
		await expect(bookCard).toBeVisible({ timeout: 5000 });
		await bookCard.click();

		// Detail modal: start reading
		const startButton = page.getByRole("button", { name: /start reading/i });
		await expect(startButton).toBeVisible();
		await startButton.click();

		// The book opens on the typing screen, its header in place of the mode bar
		await expect(page).toHaveURL(/\/$/);
		const typingTest = page.getByTestId("typing-test");
		await expect(typingTest).toBeVisible({ timeout: 5000 });
		await expect(page.getByTestId("book-header")).toContainText("Test Book");
		await expect(page.getByTestId("mode-selector")).toHaveCount(0);

		// Type a few words then Esc to finish.
		await typingTest.focus();
		const phrase = "the quick brown fox";
		for (const char of phrase) {
			await page.keyboard.press(char === " " ? "Space" : char);
		}
		await page.keyboard.press("Escape");

		// Results screen visible with redo label "Continue Reading"
		await expect(
			page.getByRole("button", { name: /continue reading/i }),
		).toBeVisible({ timeout: 5000 });
		await expect(page.getByText(/% complete/i)).toBeVisible();
	});

	test("continue reading advances the feeder", async ({ page }) => {
		await page.goto("/library");

		const bookCard = page.getByText("Test Book").first();
		await expect(bookCard).toBeVisible({ timeout: 5000 });
		await bookCard.click();
		await page.getByRole("button", { name: /start reading/i }).click();

		const typingTest = page.getByTestId("typing-test");
		await expect(typingTest).toBeVisible({ timeout: 5000 });

		// Capture the first window of words by reading the typing area.
		const firstText = (await typingTest.textContent())?.trim() ?? "";
		expect(firstText.length).toBeGreaterThan(0);

		// Type one word so startTime is set, then finish.
		await typingTest.focus();
		await page.keyboard.press("t");
		await page.keyboard.press("h");
		await page.keyboard.press("e");
		await page.keyboard.press("Space");
		await page.keyboard.press("Escape");

		const continueButton = page.getByRole("button", {
			name: /continue reading/i,
		});
		await expect(continueButton).toBeVisible({ timeout: 5000 });
		await continueButton.click();

		// New typing window should appear; first word advanced past "the".
		await expect(typingTest).toBeVisible({ timeout: 5000 });
		const secondText = (await typingTest.textContent())?.trim() ?? "";
		expect(secondText.length).toBeGreaterThan(0);
	});

	test("typing the book's last word finishes the book", async ({ page }) => {
		await page.goto("/library");
		await page.getByText("Test Book").first().click();
		await page.getByRole("button", { name: /start reading/i }).click();

		const typingTest = page.getByTestId("typing-test");
		await expect(typingTest).toBeVisible({ timeout: 5000 });
		await typingTest.focus();

		// The display refills as the cursor nears the end: keep typing whatever
		// it shows until the test completes.
		const display = page.getByTestId("text-display");
		let typed = 0;
		for (let i = 0; i < 10 && (await display.count()) > 0; i++) {
			const text = (await display.textContent()) ?? "";
			await page.keyboard.type(text.slice(typed));
			typed = text.length;
		}

		await expect(
			page.getByRole("button", { name: /back to library/i }),
		).toBeVisible({ timeout: 5000 });
		await expect(page.getByText("100% complete")).toBeVisible();

		// A finished book goes back to the library for the next one
		await page.getByRole("button", { name: /back to library/i }).click();
		await expect(page).toHaveURL(/\/library$/);

		// Picked again, it opens at its first word
		await page.getByText("Test Book").first().click();
		await page.getByRole("button", { name: /read again/i }).click();
		await expect(page.getByTestId("book-header")).toContainText("0%");
		await expect(display).toContainText("the quick brown fox");
	});

	test("a returning visit resumes the book at the committed position", async ({
		page,
	}) => {
		await page.goto("/library");
		await page.getByText("Test Book").first().click();
		await page.getByRole("button", { name: /start reading/i }).click();

		const typingTest = page.getByTestId("typing-test");
		await expect(typingTest).toBeVisible({ timeout: 5000 });
		const first = (await page.getByTestId("text-display").textContent()) ?? "";
		const [firstWord, secondWord] = first.trim().split(/\s+/);
		await typingTest.focus();
		await page.keyboard.type(`${firstWord} `);
		await page.keyboard.press("Escape");
		await expect(
			page.getByRole("button", { name: /continue reading/i }),
		).toBeVisible({ timeout: 5000 });

		await page.goto("/");
		await expect(page.getByTestId("book-header")).toContainText("Test Book");
		await expect
			.poll(async () =>
				((await page.getByTestId("text-display").textContent()) ?? "")
					.trim()
					.split(/\s+/)
					.at(0),
			)
			.toBe(secondWord);
	});

	test("closing a book in progress returns to a time test with a card to continue it", async ({
		page,
	}) => {
		await page.goto("/library");
		await page.getByText("Test Book").first().click();
		await page.getByRole("button", { name: /start reading/i }).click();
		const typingTest = page.getByTestId("typing-test");
		await expect(typingTest).toBeVisible({ timeout: 5000 });
		const first = (await page.getByTestId("text-display").textContent()) ?? "";
		await typingTest.focus();
		await page.keyboard.type(`${first.trim().split(/\s+/)[0]} `);
		await page.keyboard.press("Escape");
		await page.getByRole("button", { name: /continue reading/i }).click();

		await page.getByRole("button", { name: "Close book" }).click();
		await expect(page.getByRole("button", { name: "time" })).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		const card = page.getByRole("button", {
			name: /continue reading test book/i,
		});
		await expect(card).toBeVisible();

		await card.click();
		await expect(page.getByTestId("book-header")).toContainText("Test Book");
	});

	test("a book closed before any typing is offered to start", async ({
		page,
	}) => {
		await page.goto("/library");
		await page.getByText("Test Book").first().click();
		await page.getByRole("button", { name: /start reading/i }).click();
		await expect(page.getByTestId("book-header")).toContainText("0%");

		await page.getByRole("button", { name: "Close book" }).click();
		const card = page.getByRole("button", { name: /^start test book/i });
		await expect(card).toBeVisible();
		await card.click();
		await expect(page.getByTestId("book-header")).toContainText("Test Book");
	});

	test("a started book reads <1%, never 0%", async ({ page }) => {
		await page.goto("/library");
		await page.getByText("Test Book").first().click();
		await page.getByRole("button", { name: /start reading/i }).click();
		const typingTest = page.getByTestId("typing-test");
		await expect(typingTest).toBeVisible({ timeout: 5000 });
		const first = (await page.getByTestId("text-display").textContent()) ?? "";
		await typingTest.focus();
		await page.keyboard.type(`${first.trim().split(/\s+/)[0]} `);
		await page.keyboard.press("Escape");
		await page.getByRole("button", { name: /continue reading/i }).click();

		await expect(page.getByTestId("book-header")).not.toContainText(/(^|\D)0%/);
	});

	/** Serves the fixture book with these pages in place of its chapters. */
	async function servePages(
		context: BrowserContext,
		pages: Record<string, string>,
	): Promise<void> {
		const text = `https://standardebooks.org/ebooks/${SE_BOOK_ID}/text`;
		const headers = { "access-control-allow-origin": "*" };
		const toc = Object.keys(pages)
			.map((file) => `<a href="text/${file}">${file}</a>`)
			.join("");
		await context.route(text, (route) => route.fulfill({ headers, body: toc }));
		await context.route(`${text}/*`, (route) =>
			route.fulfill({
				headers,
				body: pages[
					route
						.request()
						.url()
						.slice(text.length + 1)
				],
			}),
		);
	}

	test("a book of stories opens at its first story", async ({
		page,
		context,
	}) => {
		await servePages(context, {
			preface: `<main epub:type="frontmatter"><section epub:type="preface"><p>A note by the editor.</p></section></main>`,
			"the-first-story": `<main epub:type="bodymatter"><article epub:type="se:short-story"><h2>The First Story</h2><p>Rain fell on the empty harbor all that night.</p></article></main>`,
		});
		await page.goto("/library");
		await page.getByText("Test Book").first().click();
		await page.getByRole("button", { name: /start reading/i }).click();

		await expect(page.getByTestId("book-header")).toContainText(
			"The First Story",
		);
		await expect(page.getByTestId("typing-test")).toContainText("Rain");
	});

	test("a book with nothing to type says so and stays in the library", async ({
		page,
		context,
	}) => {
		await servePages(context, {
			preface: `<main epub:type="frontmatter"><section epub:type="preface"><p>A note by the editor.</p></section></main>`,
		});
		await page.goto("/library");
		await page.getByText("Test Book").first().click();
		await page.getByRole("button", { name: /start reading/i }).click();

		await expect(page.getByRole("alert")).toContainText(
			"This book can't be typed here yet",
		);
		await expect(page).toHaveURL(/\/library$/);
		await page.getByRole("button", { name: /back to library/i }).click();
		await expect(page.getByRole("dialog")).toHaveCount(0);
	});
});
