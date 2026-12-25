import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures/se-stub";

/** Answers a page's code as the host does when a deploy has removed the file. */
async function removeCode(page: Page, file: RegExp, times?: number) {
	await page.route(
		file,
		(route) =>
			route.fulfill({ status: 404, contentType: "text/plain", body: "gone" }),
		{ times },
	);
}

/** Counts the times the site is loaded from scratch. */
function countLoads(page: Page) {
	const loads: string[] = [];
	page.on("request", (request) => {
		if (request.isNavigationRequest()) loads.push(request.url());
	});
	return loads;
}

test("a page whose code is gone opens by itself after one reload", async ({
	page,
}) => {
	await page.goto("/");
	await expect(page.getByTestId("typing-test")).toBeFocused();
	await removeCode(page, /routes\/Library/, 1);
	const loads = countLoads(page);
	// focus alone loads the code ahead of a click, and must not reload
	await page.getByRole("link", { name: "library", exact: true }).focus();
	await page.waitForTimeout(500);
	expect(loads).toEqual([]);
	await page.keyboard.press("Enter");
	await expect(page.getByText("Test Book").first()).toBeVisible();
	await expect(page).toHaveURL(/\/library$/);
	expect(loads).toHaveLength(1);

	await page.goBack();
	await expect(page.getByTestId("typing-test")).toBeFocused();
});

test("a page whose code stays gone is not reloaded again and again", async ({
	page,
}) => {
	await page.goto("/");
	await expect(page.getByTestId("typing-test")).toBeFocused();
	await removeCode(page, /routes\/Library/);
	const loads = countLoads(page);
	await page.getByRole("link", { name: "library", exact: true }).click();
	await expect.poll(() => loads.length).toBe(1);
	await page.waitForTimeout(2000);
	expect(loads).toHaveLength(1);

	// the rest of the site still opens
	await page.getByRole("link", { name: "Settings" }).click();
	await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
});

test("a result whose code is gone reloads only once the test is over", async ({
	page,
}) => {
	await removeCode(page, /ResultsScreen/, 1);
	await page.goto("/");
	await page.getByRole("button", { name: "custom", exact: true }).click();
	await page.getByTestId("text-input").fill("the quick");
	await page.getByTestId("start-button").click();
	await expect(page.getByTestId("typing-test")).toBeFocused();
	const loads = countLoads(page);
	await page.keyboard.type("the quic");
	await page.waitForTimeout(500);
	expect(loads).toEqual([]);
	await page.keyboard.type("k");
	await expect.poll(() => loads.length).toBe(1);
	await expect(page.getByTestId("typing-test")).toBeFocused();
});
