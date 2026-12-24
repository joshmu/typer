import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures/se-stub";

const typedLetters = (page: Page) =>
	page
		.getByTestId("text-display")
		.locator('[class*="text-correct"], [class*="text-error"]');

/** Opens a mode from the bar and starts typing in it. */
async function startRun(page: Page, mode: string) {
	await page.goto("/");
	await page.getByRole("button", { name: mode, exact: true }).click();
	if (mode === "custom") {
		await page.getByTestId("text-input").fill("the quick brown fox");
		await page.getByTestId("start-button").click();
	}
	await expect(page.getByTestId("typing-test")).toBeFocused();
	await page.keyboard.type("x");
	await expect(page.getByTestId("mode-selector")).toHaveAttribute("inert", "");
}

async function openBook(page: Page) {
	await page.goto("/library");
	await page.getByText("Test Book").first().click();
	await page.getByRole("button", { name: /start reading/i }).click();
	await expect(page.getByTestId("typing-test")).toBeFocused();
}

async function expectRestarted(page: Page, mode: string) {
	await expect(page.getByTestId("mode-selector")).not.toHaveAttribute(
		"inert",
		"",
	);
	// custom starts over from its text, as Redo on the results does
	if (mode === "custom") {
		await expect(page.getByTestId("text-input")).toBeFocused();
	} else {
		await expect(page.getByTestId("typing-test")).toBeFocused();
		await expect(typedLetters(page)).toHaveCount(0);
	}
}

/** Rows in an IndexedDB store. */
const countRows = (page: Page, store: string) =>
	page.evaluate(
		(name) =>
			new Promise<number>((resolve, reject) => {
				const open = indexedDB.open("TyperDB");
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const rows = open.result.transaction(name).objectStore(name).count();
					rows.onsuccess = () => {
						open.result.close();
						resolve(rows.result);
					};
				};
			}),
		store,
	);

for (const mode of ["time", "words", "quote", "custom"]) {
	test(`Esc and Tab then Enter restart a ${mode} run without saving it`, async ({
		page,
	}) => {
		await startRun(page, mode);
		await expect(page.getByTestId("run-hint")).toHaveText(/^Esc to (re)?start/);
		await page.keyboard.press("Escape");
		await expectRestarted(page, mode);

		await startRun(page, mode);
		await page.keyboard.press("Tab");
		await expect(page.getByTestId("run-hint")).toHaveText(
			/^Enter to (re)?start/,
		);
		await page.keyboard.press("Enter");
		await expectRestarted(page, mode);
		expect(await countRows(page, "results")).toBe(0);
	});
}

test("Enter alone, or Tab with typing after it, does not restart", async ({
	page,
}) => {
	await startRun(page, "words");
	await page.keyboard.press("Enter");
	await page.keyboard.press("Tab");
	await page.keyboard.type("x");
	await page.keyboard.press("Enter");
	await expect(page.getByTestId("mode-selector")).toHaveAttribute("inert", "");
	await expect(typedLetters(page)).not.toHaveCount(0);
});

test("Esc still finishes a zen run", async ({ page }) => {
	await startRun(page, "zen");
	await expect(page.getByTestId("run-hint")).toHaveText("Esc to finish");
	await page.keyboard.press("Escape");
	await expect(page.getByTestId("stat-accuracy")).toBeVisible();
});

test("nav links leave a run, which is not saved", async ({ page }) => {
	await startRun(page, "time");
	await page.getByRole("link", { name: "library", exact: true }).click();
	await expect(page).toHaveURL(/\/library$/);
	expect(await countRows(page, "results")).toBe(0);
});

test("the type link restarts the run on the page it is already on", async ({
	page,
}) => {
	await startRun(page, "time");
	await page.getByRole("link", { name: "type", exact: true }).click();
	await expectRestarted(page, "time");
	await page.keyboard.type("x");
	await expect(typedLetters(page)).toHaveCount(1);
});

test("leaving a book by a nav link keeps the reader's place", async ({
	page,
}) => {
	await openBook(page);
	const words = ((await page.getByTestId("text-display").textContent()) ?? "")
		.trim()
		.split(/\s+/);
	await page.keyboard.type(`${words[0]} ${words[1]} ${words[2].slice(0, 1)}`);
	await page.getByRole("link", { name: "Settings" }).click();
	await expect(page).toHaveURL(/\/settings$/);
	await expect.poll(() => countRows(page, "bookProgress")).toBe(1);
	expect(await countRows(page, "results")).toBe(0);

	await page.goto("/");
	await expect(page.getByTestId("book-header")).toContainText("Test Book");
	await expect(page.getByTestId("text-display")).toHaveText(
		new RegExp(`^${words[2]} `),
	);
});
