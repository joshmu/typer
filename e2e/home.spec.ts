import { expect, test } from "./fixtures/se-stub";

test("homepage displays Typer heading", async ({ page }) => {
	await page.goto("/");
	await expect(page.getByRole("banner").getByText("typer")).toBeVisible();
});

test("about page is accessible", async ({ page }) => {
	await page.goto("/about");
	await expect(page.locator("text=About Typer")).toBeVisible();
});

test("the header's come true link opens the game", async ({ page }) => {
	await page.goto("/");
	await page.getByRole("link", { name: "come true" }).click();
	await expect(page).toHaveURL(/\/game$/);
	await expect(page.getByTestId("game-shell")).toBeVisible();
});

test("the header's horde link opens the game arena", async ({ page }) => {
	await page.goto("/");
	await page.getByRole("link", { name: "horde" }).click();
	await expect(page).toHaveURL(/\/horde$/);
	await expect(page.getByTestId("game-shell")).toBeVisible();
	await expect(page.locator("canvas")).toBeVisible();
});

test("the home page loads nothing of either game", async ({ page }) => {
	const asked: string[] = [];
	page.on("request", (request) => asked.push(new URL(request.url()).pathname));
	await page.goto("/");
	await expect(page.getByTestId("typing-test")).toBeVisible();
	await page.waitForLoadState("networkidle");
	expect(asked.length).toBeGreaterThan(0);
	expect(
		asked.filter((path) => /\/(game|horde)\/|three|babylon/.test(path)),
	).toEqual([]);
});

test("the header marks the current page", async ({ page }) => {
	const nav = page.getByRole("navigation", { name: "Main" });
	for (const [path, name] of [
		["/", "type"],
		["/library", "library"],
		["/horde", "horde"],
		["/game", "come true"],
		["/settings", "Settings"],
	] as const) {
		await page.goto(path);
		await expect(nav.getByRole("link", { name, exact: true })).toHaveAttribute(
			"aria-current",
			"page",
		);
		await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
	}
});

test("about moves to a footer link", async ({ page }) => {
	await page.goto("/");
	await page
		.getByRole("contentinfo")
		.getByRole("link", { name: "about" })
		.click();
	await expect(page).toHaveURL(/\/about$/);
});

test("the mode bar holds only the typing modes", async ({ page }) => {
	await page.goto("/");
	const bar = page.getByTestId("mode-selector");
	for (const name of ["time", "words", "quote", "zen", "custom"]) {
		await expect(bar.getByRole("button", { name, exact: true })).toBeVisible();
	}
	for (const name of ["book", "game"]) {
		await expect(bar.getByRole("button", { name, exact: true })).toHaveCount(0);
	}
});

test("an unknown URL says so and leads back to typing", async ({ page }) => {
	await page.goto("/no/such-page");
	await expect(
		page.getByRole("heading", { name: "There's no page here" }),
	).toBeVisible();
	await expect(page.getByRole("banner")).toBeVisible();
	await expect(
		page.getByRole("main").getByRole("link", { name: "Library" }),
	).toHaveAttribute("href", "/library");

	await page
		.getByRole("main")
		.getByRole("link", { name: "Start typing" })
		.click();
	await expect(page).toHaveURL(/\/$/);
	await expect(page.getByTestId("typing-test")).toBeFocused();
});
