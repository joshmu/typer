import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures/se-stub";

/** Loads `text` as a custom test, focused and ready to type. */
async function startCustom(page: Page, text: string) {
	await page.goto("/");
	await page.getByRole("button", { name: "custom", exact: true }).click();
	await page.getByTestId("text-input").fill(text);
	await page.getByTestId("start-button").click();
	await expect(page.getByTestId("typing-test")).toBeFocused();
}

test("full typing flow: paste text → type → see results", async ({ page }) => {
	await page.goto("/");

	// Step 1: Switch to custom mode and paste text
	await page.getByRole("button", { name: "custom" }).click();
	const textInput = page.getByTestId("text-input");
	await expect(textInput).toBeVisible();
	await textInput.fill("the quick brown fox");

	// Step 2: Click Start
	const startButton = page.getByTestId("start-button");
	await startButton.click();

	// Step 3: Verify typing area is visible
	const typingTest = page.getByTestId("typing-test");
	await expect(typingTest).toBeVisible();

	// Step 4: Type the text
	await typingTest.focus();
	const textToType = "the quick brown fox";
	for (const char of textToType) {
		await page.keyboard.press(char === " " ? "Space" : char);
		// Small delay to simulate real typing
		await page.waitForTimeout(30);
	}

	// Step 5: Verify results screen appears
	await expect(page.getByText("Redo")).toBeVisible({ timeout: 5000 });
	// Results screen shows WPM label and accuracy stat
	await expect(page.getByText("wpm", { exact: true })).toBeVisible();
	await expect(page.getByText("accuracy", { exact: true })).toBeVisible();
});

test("redo button restarts the flow", async ({ page }) => {
	await page.goto("/");

	// Switch to custom mode
	await page.getByRole("button", { name: "custom" }).click();
	const textInput = page.getByTestId("text-input");
	await textInput.fill("ab");
	await page.getByTestId("start-button").click();

	const typingTest = page.getByTestId("typing-test");
	await typingTest.focus();
	await page.keyboard.press("a");
	await page.keyboard.press("b");

	// Wait for results
	const redoButton = page.getByText("Redo");
	await expect(redoButton).toBeVisible({ timeout: 5000 });

	// Click redo — should go back to text input
	await redoButton.click();
	await expect(page.getByTestId("text-input")).toBeVisible();
});

test("Tab then Enter on results restarts wherever focus is", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByRole("button", { name: "custom" }).click();
	await page.getByTestId("text-input").fill("ab");
	await page.getByTestId("start-button").click();

	const typingTest = page.getByTestId("typing-test");
	await typingTest.focus();
	await page.keyboard.type("ab");
	await expect(page.getByText("Redo")).toBeVisible({ timeout: 5000 });

	// Move the focus start point below the Redo button.
	await page.getByText("Enter", { exact: true }).click();
	await page.keyboard.press("Tab");
	await page.keyboard.press("Enter");
	await expect(page.getByTestId("text-input")).toBeVisible();
});

test("time mode ends at its limit with no further keystroke", async ({
	page,
}) => {
	await page.clock.install();
	await page.goto("/");
	await page.getByRole("button", { name: "time" }).click();

	const typingTest = page.getByTestId("typing-test");
	await expect(typingTest).toBeVisible();
	await typingTest.focus();
	await page.keyboard.type("t");

	await page.clock.fastForward(29_000);
	await expect(page.getByText("Redo")).toBeHidden();

	await page.clock.fastForward(1_000);
	await expect(page.getByText("Redo")).toBeVisible({ timeout: 5000 });
	const time = page.getByTestId("stat-time");
	await expect(time).toBeVisible();
	await expect(time).toHaveText("30s");
});

test("Tab from a focused link on results moves on as usual", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByRole("button", { name: "custom" }).click();
	await page.getByTestId("text-input").fill("ab");
	await page.getByTestId("start-button").click();
	await page.getByTestId("typing-test").focus();
	await page.keyboard.type("ab");
	const redo = page.getByRole("button", { name: "Redo" });
	await expect(redo).toBeVisible({ timeout: 5000 });

	await page.getByRole("link", { name: "type", exact: true }).focus();
	await page.keyboard.press("Tab");
	await expect(redo).not.toBeFocused();
	await expect(page.getByRole("link", { name: "library" })).toBeFocused();
});

test("time sub-options stay reachable once time text loads", async ({
	page,
}) => {
	await page.clock.install();
	await page.goto("/");
	await page.getByRole("button", { name: "time" }).click();
	await expect(page.getByTestId("typing-test")).toBeVisible();

	await page.getByRole("button", { name: "60s" }).click();
	const typingTest = page.getByTestId("typing-test");
	await expect(typingTest).toBeFocused();
	await page.keyboard.type("t");

	await page.clock.fastForward(59_000);
	await expect(page.getByText("Redo")).toBeHidden();

	await page.clock.fastForward(1_000);
	await expect(page.getByText("Redo")).toBeVisible({ timeout: 5000 });
	await expect(page.getByTestId("stat-time")).toHaveText("1:00");
});

test("words-count sub-options stay reachable once words text loads", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByRole("button", { name: "words" }).click();
	await expect(page.getByTestId("typing-test")).toBeVisible();

	await page.getByRole("button", { name: "10", exact: true }).click();
	await expect(page.getByTestId("typing-test")).toBeFocused();
	await expect(
		page.locator('[data-testid="text-display"] > div > span'),
	).toHaveCount(10);
});

test("quote-length sub-options stay reachable once quote text loads", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByRole("button", { name: "quote" }).click();
	await expect(page.getByTestId("typing-test")).toBeVisible();

	const short = page.getByRole("button", { name: "short" });
	await short.click();
	await expect(short).toHaveClass(/text-primary/);
	await expect(page.getByTestId("typing-test")).toBeFocused();
});

test("the mode selector hides once typing starts", async ({ page }) => {
	await page.goto("/");
	await page.getByRole("button", { name: "words" }).click();
	const selector = page.getByTestId("mode-selector");
	await expect(selector).toBeVisible();
	await expect(selector).not.toHaveClass(/pointer-events-none/);

	await page.getByTestId("typing-test").focus();
	await page.keyboard.type("x");
	await expect(selector).toHaveClass(/opacity-0/);
	await expect(selector).toHaveClass(/pointer-events-none/);
	await expect(selector).toHaveAttribute("inert");
});

test("the hidden mode selector is out of the tab order while typing", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByRole("button", { name: "words" }).click();
	const typingTest = page.getByTestId("typing-test");
	await expect(typingTest).toBeFocused();
	await page.keyboard.type("x");

	await page.keyboard.press("Shift+Tab");
	await expect(
		page.locator('[data-testid="mode-selector"] button:focus'),
	).toHaveCount(0);
	// the typed character is still marked, so the test was not replaced
	await expect(
		page
			.getByTestId("text-display")
			.locator('[class*="text-correct"], [class*="text-error"]'),
	).toHaveCount(1);
});

test("pasted curly quotes and dashes type with plain keys", async ({
	page,
}) => {
	await startCustom(page, "It’s “ok” — a–b…");
	await page.keyboard.type('It\'s "ok" -- a-b...');
	await expect(page.getByTestId("stat-accuracy")).toHaveText("100%");
});

const wordSpans = (page: Page) =>
	page.locator('[data-testid="text-display"] > div > span');

/** Left and top of every letter, to prove a slip moves nothing. */
const letterPositions = (page: Page) =>
	wordSpans(page).evaluateAll((words) =>
		words.flatMap((word) =>
			Array.from(word.children, (c) => {
				const el = c as HTMLElement;
				return [el.offsetLeft, el.offsetTop, el.offsetWidth];
			}),
		),
	);

for (const stopOnError of ["letter", "off"]) {
	test(`one dropped and one doubled letter cost a word each (stop on error: ${stopOnError})`, async ({
		page,
	}) => {
		await page.addInitScript((value) => {
			localStorage.setItem(
				"typer-preferences",
				JSON.stringify({ stopOnError: value }),
			);
		}, stopOnError);
		await startCustom(page, "the quick brown fox jumps");
		await page.keyboard.type("the quck brownn fox jumps");

		await expect(page.getByTestId("stat-accuracy")).toBeVisible();
		const count = (label: string) =>
			page
				.locator(".breakdown-item", { hasText: label })
				.locator(".breakdown-count");
		await expect(count("missed")).not.toHaveAttribute("data-count", "0");
		await expect(count("extra")).toHaveAttribute("data-count", "1");
		const accuracy = await page.getByTestId("stat-accuracy").textContent();
		expect(Number.parseInt(accuracy ?? "0", 10)).toBeGreaterThanOrEqual(80);
	});
}

test("skipped and extra letters show without moving the text", async ({
	page,
}) => {
	await startCustom(page, "the quick brown fox jumps");
	const before = await letterPositions(page);
	const letters = (word: number) => wordSpans(page).nth(word).locator("span");

	await page.keyboard.type("thexx");
	const space = letters(0).nth(3);
	await expect(space).toHaveClass(/char-extra/);
	await expect(wordSpans(page).nth(0)).toHaveAttribute(
		"data-word-active",
		"true",
	);

	await page.keyboard.type(" qu ");
	await expect(space).toHaveClass(/char-extra/);
	await expect(letters(1).nth(2)).toHaveClass(/char-missed/);
	await expect(letters(1).nth(4)).toHaveClass(/char-missed/);
	await expect(wordSpans(page).nth(2)).toHaveAttribute(
		"data-word-active",
		"true",
	);
	// a word that took a miss is offset while it shakes
	await expect(page.locator(".word-miss")).toHaveCount(0);
	expect(await letterPositions(page)).toEqual(before);

	// Backspace returns to where the word was left
	await page.keyboard.press("Backspace");
	await expect(letters(1).nth(2)).toHaveClass(/text-text-pending/);
	await page.keyboard.type("ick ");
	await expect(letters(1).nth(2)).toHaveClass(/text-correct/);
});

test("typing past the end of a timed test does not scroll the results", async ({
	page,
}) => {
	// short enough that the results scroll
	await page.setViewportSize({ width: 1440, height: 500 });
	await page.clock.install();
	await page.goto("/");
	await expect(page.getByTestId("typing-test")).toBeFocused();
	await page.keyboard.type("t");
	await page.clock.fastForward(30_000);
	await page.keyboard.type(" and on ");
	await expect(page.getByTestId("stat-accuracy")).toBeVisible();
	await page.keyboard.type(" and on ");
	await page.waitForTimeout(400);
	expect(await page.evaluate(() => window.scrollY)).toBe(0);

	// a keyboard user can restart straight away
	await page.keyboard.press("Tab");
	await expect(page.getByRole("button", { name: "Redo" })).toBeFocused();
	await page.keyboard.press("Space");
	await expect(page.getByTestId("typing-test")).toBeFocused();
	await page.keyboard.type("x");
	await expect(page.getByTestId("mode-selector")).toHaveAttribute("inert", "");
});

test("Space scrolls the results again a moment after the end", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1440, height: 500 });
	await startCustom(page, "ab");
	await page.keyboard.type("ab");
	await expect(page.getByTestId("stat-accuracy")).toBeVisible();
	await page.waitForTimeout(1200);
	await page.keyboard.press("Space");
	await expect
		.poll(() => page.evaluate(() => window.scrollY))
		.toBeGreaterThan(0);
});
