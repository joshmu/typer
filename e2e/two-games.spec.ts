import type { Page } from "@playwright/test";
import { expectPicture, PATIENCE, withoutPainting } from "./fixtures/come-true";
import { expect, test } from "./fixtures/se-stub";

const OF_COME_TRUE = /\/lib\/game\/|\/components\/game\/|three/;
const OF_HORDE = /\/horde\/|babylon/;

const surface = (page: Page) =>
	page.evaluate(() => document.documentElement.dataset.surface);

function pathsAsked(page: Page) {
	const asked: string[] = [];
	page.on("request", (request) => asked.push(new URL(request.url()).pathname));
	return (what: RegExp) => asked.filter((path) => what.test(path));
}

test("Horde loads nothing of Come True", async ({ page }) => {
	const asked = pathsAsked(page);
	await page.goto("/horde");
	await expect(page.getByText("Loading arena")).toBeHidden();
	await page.waitForLoadState("networkidle");
	expect(asked(OF_HORDE).length).toBeGreaterThan(0);
	expect(asked(OF_COME_TRUE)).toEqual([]);
});

test("Come True loads nothing of Horde", async ({ page }) => {
	test.setTimeout(PATIENCE);
	const asked = pathsAsked(page);
	await withoutPainting(page);
	await page.goto("/game?testMode=1");
	await expectPicture(page);
	expect(asked(OF_COME_TRUE).length).toBeGreaterThan(0);
	expect(asked(OF_HORDE)).toEqual([]);
});

test("the header goes from one game to the other and back", async ({
	page,
}) => {
	test.setTimeout(PATIENCE);
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text());
	});
	const link = (name: string) => page.getByRole("link", { name });
	const shell = page.getByTestId("game-shell");
	await withoutPainting(page);
	await page.goto("/horde");
	for (let time = 0; time < 2; time++) {
		await expect(page.getByRole("heading", { name: "Horde" })).toBeVisible();
		await expect(shell).toHaveCount(1);
		expect(await surface(page)).toBe("game");

		await link("come true").click();
		await expect(page).toHaveURL(/\/game$/);
		await expect(shell).toHaveAttribute("data-phase", "choosing");
		await expect(shell).toHaveCount(1);
		expect(await surface(page)).toBe("game");

		await link("horde").click();
		await expect(page).toHaveURL(/\/horde$/);
	}
	await expect(page.getByRole("heading", { name: "Horde" })).toBeVisible();
	expect(errors).toEqual([]);
});

test("after a click on the header, Enter takes the name that is offered", async ({
	page,
}) => {
	test.setTimeout(PATIENCE);
	const shell = page.getByTestId("game-shell");
	await withoutPainting(page);
	await page.goto("/horde");
	await page.getByRole("link", { name: "come true" }).click();
	await expect(shell).toHaveAttribute("data-phase", "choosing");
	await page.keyboard.press("Enter");
	await expect(shell).not.toHaveAttribute("data-phase", "choosing");
	await expect(page).toHaveURL(/\/game$/);
});
