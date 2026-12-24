import { expect, test } from "./fixtures/se-stub";

test("the page has an icon and a description to share", async ({ page }) => {
	await page.goto("/");
	const description = await page
		.locator('meta[name="description"]')
		.getAttribute("content");
	expect(description?.length).toBeGreaterThan(50);
	expect(description?.length).toBeLessThanOrEqual(160);
	await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
		"content",
		description ?? "",
	);
	await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
		"content",
		/Typer/,
	);

	for (const [selector, type] of [
		['link[rel="icon"]', "image/svg+xml"],
		['link[rel="apple-touch-icon"]', "image/png"],
		['meta[property="og:image"]', "image/png"],
	] as const) {
		const el = page.locator(selector);
		const target =
			(await el.getAttribute("href")) ?? (await el.getAttribute("content"));
		// og:image must be absolute, so read its path on this server.
		const response = await page.request.get(
			new URL(target ?? "", "https://typer.joshmu.dev").pathname,
		);
		expect(response.headers()["content-type"], selector).toContain(type);
	}
});

test("fonts come from this site, in the weights the design uses", async ({
	page,
}) => {
	const elsewhere: string[] = [];
	page.on("request", (request) => {
		if (/fonts\.(googleapis|gstatic)\.com/.test(request.url())) {
			elsewhere.push(request.url());
		}
	});
	await page.goto("/");
	await expect(page.getByTestId("typing-test")).toBeVisible();
	const loaded = await page.evaluate(async () => {
		const faces = await Promise.all(
			[
				'400 16px "Roboto Mono"',
				'700 16px "Roboto Mono"',
				"500 16px Urbanist",
				"700 16px Urbanist",
			].map((font) => document.fonts.load(font)),
		);
		return faces.map((f) => f[0] && `${f[0].family} ${f[0].weight}`);
	});
	expect(loaded.map((name) => name?.replaceAll('"', ""))).toEqual([
		"Roboto Mono 400 500",
		"Roboto Mono 700",
		"Urbanist 400 500",
		"Urbanist 700",
	]);
	expect(elsewhere).toEqual([]);
});
