import {
	beCaught,
	expectPhase,
	inspect,
	openRide,
	PATIENCE,
	skip,
	typeUntil,
} from "./fixtures/come-true";
import { expect, test } from "./fixtures/se-stub";

test.describe("Come True", () => {
	test.setTimeout(4 * PATIENCE);

	test("opens on its world with the title in it, and starts by typing", async ({
		page,
	}) => {
		await openRide(page);
		await expect(page.locator("canvas")).toBeVisible();
		const title = page.getByRole("heading", { name: "come true" });
		await expect(title).toBeVisible();
		await expect(page.locator("header")).toHaveCSS("opacity", "1");

		await typeUntil(page, (now) => now.phase === "riding");
		await expect(title).toBeHidden();
		await expect(page.locator("header")).toHaveCSS("opacity", "0");
	});

	test("page one can be typed through with real keys, mistakes and all", async ({
		page,
	}) => {
		await openRide(page);
		await typeUntil(page, (now) => now.view.ground > 5);

		const before = await inspect(page);
		const wrong = ["q", "z", "x"].find((l) => !before.wants.includes(l));
		await page.keyboard.press(wrong as string);
		const slipped = await inspect(page);
		expect(slipped.view.streak).toBe(0);
		expect(slipped.view.ground).toBe(before.view.ground);
		// and the next right letter goes straight on
		await typeUntil(page, (now) => now.view.ground > before.view.ground);

		await typeUntil(page, (now) => now.view.chapter > 0);
		const after = await inspect(page);
		expect(after.view.hat).toBe(true);
		expect(after.sentence.join(" ").length).toBeGreaterThan(100);
	});

	test("being caught ends in a page, and its last gap starts the next ride", async ({
		page,
	}) => {
		await openRide(page);
		await beCaught(page);
		await expectPhase(page, "ended");
		await expect(page.getByTestId("game-why")).not.toBeEmpty();
		await expect(page.getByRole("status")).toContainText("The end caught you.");
		await expect(page.locator("header")).toHaveCSS("opacity", "1");

		const first = (await inspect(page)).view.run;
		await typeUntil(page, (now) => now.view.run > first);
		await expectPhase(page, "waiting");
		await expect(page.getByTestId("game-ended")).toBeHidden();
		await typeUntil(page, (now) => now.phase === "riding");

		// It is in the book, still there after a reload.
		await page.reload();
		await expectPhase(page, "waiting");
		await page.getByTestId("game-book").click();
		await expect(page.getByTestId("game-page-text")).not.toBeEmpty();
	});

	test("Esc makes the ride wait, and offers the way out", async ({ page }) => {
		await openRide(page);
		await typeUntil(page, (now) => now.view.ground > 3);
		await page.keyboard.press("Escape");
		const waits = page.getByTestId("game-paused");
		await expect(waits).toBeVisible();
		await expect(page.locator("header")).toHaveCSS("opacity", "1");
		const { time } = (await inspect(page)).view;
		await page.waitForTimeout(500);
		expect((await inspect(page)).view.time).toBe(time);

		// the next letter goes on, and counts
		const { ground } = (await inspect(page)).view;
		const [letter] = (await inspect(page)).wants;
		await page.keyboard.press(letter === " " ? "Space" : letter);
		await expect(waits).toBeHidden();
		expect((await inspect(page)).view.ground).toBe(ground + 1);

		await page.keyboard.press("Escape");
		await page.getByTestId("game-leave").click();
		await expect(page).toHaveURL(/\/$/);
		await expect(page.getByTestId("typing-test")).toBeVisible();

		// coming back is the same world, ready at once
		await page.getByRole("link", { name: "come true" }).click();
		await expectPhase(page, "waiting");
		await expect(page.locator("canvas")).toHaveCount(1);
	});

	test("a hidden tab makes the ride wait", async ({ page }) => {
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

	test("the book opens and closes from the front door", async ({ page }) => {
		await openRide(page);
		await page.getByTestId("game-book").click();
		const book = page.getByRole("dialog", { name: "the book" });
		await expect(book).toContainText("Nothing in it yet");
		// letters typed at the book are not letters of the road
		await page.keyboard.press((await inspect(page)).wants[0]);
		expect((await inspect(page)).view.ground).toBe(0);
		await page.keyboard.press("Escape");
		await expect(book).toBeHidden();
		await expect(page.getByTestId("game-book")).toBeFocused();
	});

	test("quiet mode has nobody behind, and is remembered", async ({ page }) => {
		await openRide(page);
		await page.getByTestId("game-quiet").click();
		await expect(page.getByTestId("game-quiet")).toHaveText(
			"nobody is behind you",
		);
		await page.reload();
		await expectPhase(page, "waiting");
		await typeUntil(page, (now) => now.view.ground > 3);
		await skip(page, 120);
		const { view } = await inspect(page);
		expect(view.danger).toBe(0);
		expect(view.over).toBe("");
	});

	test("the ride waits while the picture is lost, and goes on after", async ({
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
		const { ground } = (await inspect(page)).view;
		await typeUntil(page, (now) => now.view.ground > ground + 3);
	});

	test("it follows the window when that changes mid-ride", async ({ page }) => {
		await openRide(page);
		await typeUntil(page, (now) => now.view.ground > 3);
		await page.setViewportSize({ width: 900, height: 400 });
		const shape = () =>
			page.locator("canvas").evaluate((canvas) => {
				const { width, height } = canvas as HTMLCanvasElement;
				return width / height;
			});
		await expect.poll(shape).toBeCloseTo(900 / 400, 1);
		await typeUntil(page, (now) => now.view.ground > 6);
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
		await page.route("**/game/cast/**", (route) => route.abort());
		await page.goto("/game");
		await expect(page.getByTestId("game-failed")).toBeVisible({
			timeout: PATIENCE,
		});
		await page.unroute("**/game/cast/**");
		await page.getByRole("button", { name: "Try again" }).click();
		await expectPhase(page, "waiting");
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
		await openRide(page);
		await expect(page.getByRole("note")).toContainText("isn't letting us save");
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
