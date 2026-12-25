import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures/se-stub";

const typedLetters = (page: Page) =>
	page
		.getByTestId("text-display")
		.locator('[class*="text-correct"], [class*="text-error"]');
const cue = (page: Page) => page.getByTestId("focus-cue");

async function startWords(page: Page) {
	await page.goto("/");
	await page.getByRole("button", { name: "words", exact: true }).click();
	await expect(page.getByTestId("typing-test")).toBeFocused();
}

const clickEmptyPage = (page: Page) => page.mouse.click(30, 500);

test("typing works after a click on an empty part of the page", async ({
	page,
}) => {
	await startWords(page);
	await clickEmptyPage(page);
	await expect(page.getByTestId("typing-test")).not.toBeFocused();
	await expect(cue(page)).toHaveAttribute("aria-hidden", "true");

	await page.keyboard.type("x");
	await expect(typedLetters(page)).toHaveCount(1);

	await clickEmptyPage(page);
	await page.keyboard.press("Backspace");
	await expect(typedLetters(page)).toHaveCount(0);

	await clickEmptyPage(page);
	await page.keyboard.press("Escape");
	await expect(page.getByTestId("mode-selector")).not.toHaveAttribute(
		"inert",
		"",
	);
});

test("a focused control keeps its keys, and a cue says typing goes nowhere", async ({
	page,
}) => {
	await startWords(page);
	const tab = page.getByRole("button", { name: "quote", exact: true });
	await tab.focus();
	await page.keyboard.type("x");
	await expect(typedLetters(page)).toHaveCount(0);
	await expect(tab).toBeFocused();
	await expect(cue(page)).toHaveCSS("opacity", "1");
	await expect(cue(page)).toHaveText("Click here to type");

	await page.getByTestId("text-display").click();
	await expect(cue(page)).toHaveCSS("opacity", "0");
	await page.keyboard.type("x");
	await expect(typedLetters(page)).toHaveCount(1);

	// and its own keys still work
	await page.keyboard.press("Escape");
	await tab.focus();
	await page.keyboard.press("Space");
	await expect(tab).toHaveAttribute("aria-pressed", "true");
});

test("browser shortcuts and open dialogs keep their keys", async ({ page }) => {
	await startWords(page);
	await clickEmptyPage(page);
	await page.keyboard.press("Control+x");
	await expect(typedLetters(page)).toHaveCount(0);

	await page.evaluate(() => {
		const dialog = document.createElement("div");
		dialog.setAttribute("aria-modal", "true");
		document.body.append(dialog);
	});
	await page.keyboard.type("x");
	await expect(typedLetters(page)).toHaveCount(0);
});

test("the cue shows while another window has the keyboard", async ({
	page,
}) => {
	await startWords(page);
	await page.keyboard.type("x");
	const setWindowFocus = (focused: boolean) =>
		page.evaluate((on) => {
			document.hasFocus = () => on;
			window.dispatchEvent(new Event(on ? "focus" : "blur"));
		}, focused);

	await setWindowFocus(false);
	await expect(cue(page)).toHaveCSS("opacity", "1");
	await expect(cue(page)).toHaveText("Click here to keep typing");
	await setWindowFocus(true);
	await expect(cue(page)).toHaveCSS("opacity", "0");
});

test("the type link on the typing page gives the focus back to typing", async ({
	page,
}) => {
	await startWords(page);
	const link = page.getByRole("link", { name: "type", exact: true });
	await link.click();
	await expect(page.getByTestId("typing-test")).toBeFocused();
	await page.keyboard.type("x");
	await expect(typedLetters(page)).toHaveCount(1);

	// the same from the keyboard, and the header can still be reached and used
	await page.keyboard.press("Escape");
	await expect(typedLetters(page)).toHaveCount(0);
	await link.focus();
	await page.keyboard.press("Enter");
	await expect(page.getByTestId("typing-test")).toBeFocused();
	const library = page.getByRole("link", { name: "library", exact: true });
	for (let i = 0; i < 30; i++) {
		await page.keyboard.press("Shift+Tab");
		if (await library.evaluate((el) => el === document.activeElement)) break;
	}
	await expect(library).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(page).toHaveURL(/\/library$/);
});

test("the type link gives the focus back to the box for your own text", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByRole("button", { name: "custom", exact: true }).click();
	await page.getByTestId("text-input").fill("the quick");
	await page.getByRole("link", { name: "type", exact: true }).click();
	await expect(page.getByTestId("text-input")).toBeFocused();
	await expect(page.getByTestId("text-input")).toHaveValue("the quick");
});
