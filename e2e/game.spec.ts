import type { Page } from "@playwright/test";
import {
	beCaught,
	expectPhase,
	expectPicture,
	inspect,
	openQuestion,
	openRide,
	PATIENCE,
	skip,
	typeUntil,
} from "./fixtures/come-true";
import { expect, test } from "./fixtures/se-stub";

/** What a screen reader is told. */
const heard = (page: Page) => page.getByTestId("game-heard");

test.describe("who rides", () => {
	test.setTimeout(4 * PATIENCE);

	test("a name is typed before there is a picture, and that one goes", async ({
		page,
	}) => {
		await openQuestion(page);
		const ask = page.getByTestId("game-ask");
		await expect(ask).toContainText("Type a name.");
		await expect(heard(page)).toContainText("Vellum, Toll");
		// a wrong letter changes nothing, and another first letter changes the mind
		await page.keyboard.type("xvto");
		await expect(ask).toContainText("carry the bell");
		await page.keyboard.type("ll");

		await expectPhase(page, "waiting");
		await expect(ask).toBeHidden();
		await expect(page.locator("canvas")).toBeVisible();
		await typeUntil(page, (now) => now.phase === "riding");
		await expect(page.locator("header")).toHaveCSS("opacity", "0");

		// and next time Enter is enough
		await page.reload();
		await expectPhase(page, "choosing");
		await expect(heard(page)).toContainText("Enter takes Toll");
		await expectPicture(page);
		await page.keyboard.press("Enter");
		await expectPhase(page, "waiting");
	});

	test("the book is read at the front door, and its letters are nobody's name", async ({
		page,
	}) => {
		await openQuestion(page);
		await expectPicture(page);
		await page.getByTestId("game-book").click();
		const book = page.getByRole("dialog", { name: "the book" });
		await expect(book).toContainText("Nothing in it yet");
		await page.keyboard.press("t");
		await page.keyboard.press("Escape");
		await expect(book).toBeHidden();
		await expect(page.getByTestId("game-book")).toBeFocused();
		await expect(page.getByTestId("game-ask")).toContainText("Type a name.");
	});
});

test.describe("a ride", () => {
	test.setTimeout(4 * PATIENCE);

	test("goes on after a wrong key, and waits for nobody", async ({ page }) => {
		await openRide(page);
		await typeUntil(page, (now) => now.view.ground > 5);
		const before = await inspect(page);
		await expect(heard(page)).not.toBeEmpty();
		const wrong = ["q", "z", "x"].find((l) => !before.wants.includes(l));
		await page.keyboard.press(wrong as string);
		const slipped = await inspect(page);
		expect(slipped.view.streak).toBe(0);
		expect(slipped.view.ground).toBe(before.view.ground);
		await typeUntil(page, (now) => now.view.ground > before.view.ground + 5);
	});

	test("that is caught ends in a page, whose last gap begins the next", async ({
		page,
	}) => {
		await openRide(page);
		await beCaught(page);
		await expectPhase(page, "ended");
		await expect(page.getByTestId("game-why")).not.toBeEmpty();
		await expect(page.getByTestId("game-news")).toContainText(
			"on the road now",
		);
		await expect(heard(page)).toContainText("The end caught you.");
		await expect(page.locator("header")).toHaveCSS("opacity", "1");

		const first = (await inspect(page)).view.run;
		await typeUntil(page, (now) => now.view.run > first);
		await expectPhase(page, "waiting");
		await expect(page.getByTestId("game-ended")).toBeHidden();

		// it is in the book, still there after a reload
		await page.goto("/game?testMode=1");
		await expectPicture(page);
		await page.getByTestId("game-book").click();
		await expect(page.getByTestId("game-page-text")).not.toBeEmpty();
	});

	test("waits at Esc with its map, and goes on with the next letter", async ({
		page,
	}) => {
		await openRide(page);
		await typeUntil(page, (now) => now.view.ground > 3);
		await page.keyboard.press("Escape");
		const waits = page.getByRole("dialog", { name: "the ride waits" });
		await expect(waits).toBeVisible();
		await expect(waits.getByTestId("game-map")).toBeVisible();
		await expect(waits.getByRole("button", { name: "Ride on" })).toBeFocused();
		await expect(page.locator("header")).toHaveCSS("opacity", "1");
		const { time } = (await inspect(page)).view;
		await page.waitForTimeout(500);
		expect((await inspect(page)).view.time).toBe(time);

		const { ground } = (await inspect(page)).view;
		await typeUntil(page, (now) => now.view.ground === ground + 1);
		await expect(waits).toBeHidden();

		await page.keyboard.press("Escape");
		await page.getByTestId("game-leave").click();
		await expect(page).toHaveURL(/\/$/);
		await expect(page.getByTestId("typing-test")).toBeVisible();

		// coming back is the same world, and it asks again
		await page.getByRole("link", { name: "come true" }).click();
		await expectPicture(page);
		await expectPhase(page, "choosing");
		await expect(page.locator("canvas")).toHaveCount(1);
	});

	test("waits when its tab is hidden", async ({ page }) => {
		await openRide(page);
		await typeUntil(page, (now) => now.view.ground > 3);
		await page.evaluate(() => {
			Object.defineProperty(document, "hidden", {
				configurable: true,
				get: () => true,
			});
			document.dispatchEvent(new Event("visibilitychange"));
		});
		await expect(page.getByTestId("game-paused")).toBeVisible();
	});

	test("with nobody behind is never caught, and that is remembered", async ({
		page,
	}) => {
		await openQuestion(page);
		await expectPicture(page);
		await page.getByTestId("game-quiet").click();
		await expect(page.getByTestId("game-quiet")).toHaveText(
			"nobody is behind you",
		);
		await openRide(page);
		await typeUntil(page, (now) => now.view.ground > 3);
		await skip(page, 120);
		const { view } = await inspect(page);
		expect(view.danger).toBe(0);
		expect(view.over).toBe("");
	});

	test("waits while the picture is lost, and follows the window", async ({
		page,
	}) => {
		await openRide(page);
		await typeUntil(page, (now) => now.view.ground > 3);
		await page.evaluate(() => {
			const gl = document.querySelector("canvas")?.getContext("webgl2");
			const loss = gl?.getExtension("WEBGL_lose_context");
			loss?.loseContext();
			(window as Window & { __giveBack?: () => void }).__giveBack = () =>
				loss?.restoreContext();
		});
		await expect(page.getByTestId("game-lost")).toBeVisible();
		await page.evaluate(() =>
			(window as Window & { __giveBack?: () => void }).__giveBack?.(),
		);
		await expect(page.getByTestId("game-lost")).toBeHidden({
			timeout: PATIENCE,
		});
		await page.setViewportSize({ width: 720, height: 320 });
		const shape = () =>
			page.locator("canvas").evaluate((canvas) => {
				const { width, height } = canvas as HTMLCanvasElement;
				return width / height;
			});
		await expect.poll(shape).toBeCloseTo(720 / 320, 1);
		const { ground } = (await inspect(page)).view;
		await typeUntil(page, (now) => now.view.ground > ground + 3);
	});
});

test.describe("without what it needs", () => {
	test("says what to do when the browser can't draw", async ({ page }) => {
		await page.addInitScript(() => {
			HTMLCanvasElement.prototype.getContext = () => null;
		});
		await page.goto("/game");
		await expect(page.getByTestId("game-no-picture")).toContainText("WebGL 2");
		await page.getByRole("link", { name: "Type something else" }).click();
		await expect(page).toHaveURL(/\/$/);
	});

	test("offers another try when the download fails", async ({ page }) => {
		test.setTimeout(3 * PATIENCE);
		await page.route("**/come-true/index.ts*", (route) => route.abort());
		await page.goto("/game");
		await expect(page.getByTestId("game-failed")).toBeVisible({
			timeout: PATIENCE,
		});
		await page.unroute("**/come-true/index.ts*");
		await page.getByRole("button", { name: "Try again" }).click();
		await expectPicture(page);
	});

	test("plays on where storage is blocked, and says so", async ({ page }) => {
		test.setTimeout(3 * PATIENCE);
		await page.addInitScript(() => {
			const refuse = () => {
				throw new DOMException("blocked", "SecurityError");
			};
			Object.defineProperty(window, "indexedDB", { get: refuse });
			IDBFactory.prototype.open = refuse;
		});
		await openQuestion(page);
		await expectPicture(page);
		await expect(page.getByRole("note")).toContainText("isn't letting us save");
		await page.keyboard.press("Enter");
		await expectPhase(page, "waiting");
		await typeUntil(page, (now) => now.view.ground > 3);
	});
});

test.describe("on a phone", () => {
	test.use({
		viewport: { width: 390, height: 780 },
		hasTouch: true,
		isMobile: true,
	});

	test("says it needs a keyboard, and rides by itself", async ({ page }) => {
		test.setTimeout(3 * PATIENCE);
		await page.goto("/game?testMode=1&seed=7");
		await expect(page.getByText("this one needs a keyboard")).toBeVisible({
			timeout: PATIENCE,
		});
		await expect(page.getByTestId("small-screen-notice")).toHaveCount(0);
		await expect
			.poll(async () => (await inspect(page)).view.ground, {
				timeout: PATIENCE,
			})
			.toBeGreaterThan(5);
	});
});
