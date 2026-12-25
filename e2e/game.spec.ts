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
	withoutPainting,
} from "./fixtures/come-true";
import { expect, test } from "./fixtures/se-stub";

// a second try would hide a fault, and these are long
test.describe.configure({ retries: 0 });

declare global {
	interface Window {
		__giveBack?: () => void;
	}
}

/** What a screen reader is told. */
const heard = (page: Page) => page.getByTestId("game-heard");

function setHidden(page: Page, hidden: boolean) {
	return page.evaluate((value) => {
		Object.defineProperty(document, "hidden", {
			configurable: true,
			get: () => value,
		});
		document.dispatchEvent(new Event("visibilitychange"));
	}, hidden);
}

/** As a browser does that is short of memory. `__giveBack` ends it. */
function losePicture(page: Page) {
	return page.evaluate(() => {
		const gl = document.querySelector("canvas")?.getContext("webgl2");
		const loss = gl?.getExtension("WEBGL_lose_context");
		loss?.loseContext();
		window.__giveBack = () => loss?.restoreContext();
	});
}

/*
 * Opening the game takes a while, so each of these is a whole visit and not one
 * thing. Only the one that loses the picture has one painted: with no graphics
 * card that costs most of a minute.
 */
test.describe("a visit", () => {
	test.setTimeout(5 * PATIENCE);

	test("a name is typed before there is a picture, that one rides, and is offered again", async ({
		page,
	}) => {
		await withoutPainting(page);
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

		await page.reload();
		await expectPhase(page, "choosing");
		await expect(heard(page)).toContainText("Enter takes Toll");
		await expectPicture(page);

		// the letters of whoever reads the book are nobody's name
		await page.getByTestId("game-book").click();
		const book = page.getByRole("dialog", { name: "the book" });
		await expect(book).toContainText("Nothing in it yet");
		await page.keyboard.press("t");
		await page.keyboard.press("Escape");
		await expect(book).toBeHidden();
		await expect(page.getByTestId("game-book")).toBeFocused();
		await expect(ask).toContainText("Type a name.");

		// with nobody behind, nobody is caught
		const quiet = page.getByTestId("game-quiet");
		await quiet.click();
		await expect(quiet).toHaveText("nobody is behind you");
		await quiet.blur();
		await page.keyboard.press("Enter");
		await expectPhase(page, "waiting");
		await typeUntil(page, (now) => now.view.ground > 3);
		await skip(page, 120);
		const { view } = await inspect(page);
		expect(view.danger).toBe(0);
		expect(view.over).toBe("");
	});

	test("a ride goes on after a wrong key, a pause, a hidden tab and a lost picture", async ({
		page,
	}) => {
		// the browser stands still while a picture is painted without a card
		const eventually = expect.configure({ timeout: PATIENCE });
		await openRide(page);
		await typeUntil(page, (now) => now.view.ground > 5);
		const before = await inspect(page);
		await eventually(heard(page)).not.toBeEmpty();
		const wrong = ["q", "z", "x"].find((l) => !before.wants.includes(l));
		await page.keyboard.press(wrong as string);
		const slipped = await inspect(page);
		expect(slipped.view.streak).toBe(0);
		expect(slipped.view.ground).toBe(before.view.ground);

		// Esc: everything stands still, and the next letter rides on
		await page.keyboard.press("Escape");
		const waits = page.getByRole("dialog", { name: "the ride waits" });
		await eventually(waits).toBeVisible();
		await eventually(waits.getByTestId("game-map")).toBeVisible();
		await eventually(
			waits.getByRole("button", { name: "Ride on" }),
		).toBeFocused();
		await eventually(page.locator("header")).toHaveCSS("opacity", "1");
		const { time, ground } = (await inspect(page)).view;
		await page.waitForTimeout(500);
		expect((await inspect(page)).view.time).toBe(time);
		await typeUntil(page, (now) => now.view.ground === ground + 1);
		await eventually(waits).toBeHidden();

		await setHidden(page, true);
		await eventually(page.getByTestId("game-paused")).toBeVisible();
		await setHidden(page, false);
		await typeUntil(page, (now) => now.view.ground === ground + 2);
		await eventually(page.getByTestId("game-paused")).toBeHidden();

		await losePicture(page);
		await eventually(page.getByTestId("game-lost")).toBeVisible();
		await page.evaluate(() => window.__giveBack?.());
		await eventually(page.getByTestId("game-lost")).toBeHidden();
		await page.setViewportSize({ width: 720, height: 320 });
		const shape = () =>
			page.locator("canvas").evaluate((canvas) => {
				const { width, height } = canvas as HTMLCanvasElement;
				return width / height;
			});
		await eventually.poll(shape).toBeCloseTo(720 / 320, 1);
		await typeUntil(page, (now) => now.view.ground > ground + 5);

		// coming back is the same world, and it asks again
		await page.keyboard.press("Escape");
		await page.getByTestId("game-leave").click();
		await eventually(page).toHaveURL(/\/$/);
		await eventually(page.getByTestId("typing-test")).toBeVisible();
		await page.getByRole("link", { name: "come true" }).click();
		await expectPicture(page);
		await expectPhase(page, "choosing");
		await eventually(page.locator("canvas")).toHaveCount(1);
	});

	test("whoever is caught gets a page, whose last gap begins the next, and it is kept", async ({
		page,
	}) => {
		await withoutPainting(page);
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

		await page.goto("/game?testMode=1");
		await expectPicture(page);
		await page.getByTestId("game-book").click();
		await expect(page.getByTestId("game-page-text")).not.toBeEmpty();
	});
});

test("the front door says that there is sound, until somebody has answered", async ({
	page,
}) => {
	test.setTimeout(3 * PATIENCE);
	await withoutPainting(page);
	await page.goto("/game");
	const offer = page.getByTestId("game-sound-offer");
	await expect(offer).toBeVisible();
	await expect(heard(page)).toContainText("The key 0 turns the sound on");
	// it takes nothing from whoever types a name
	await page.keyboard.type("to");
	await expect(page.getByTestId("game-ask")).toContainText("no town");
	await expect(offer).toBeVisible();

	await offer.getByRole("button", { name: "No, thanks" }).click();
	await expect(offer).toBeHidden();
	await page.reload();
	await expect(page.getByTestId("game-ask")).toBeVisible();
	await expect(offer).toBeHidden();

	// switched on by the key, and off again: that is an answer too
	await page.evaluate(() => localStorage.clear());
	await page.reload();
	await expect(offer).toBeVisible();
	await page.keyboard.press("0");
	await expect(offer).toBeHidden();
	await page.keyboard.press("0");
	await expect(offer).toBeHidden();

	await page.evaluate(() => localStorage.clear());
	await page.reload();
	await offer.getByRole("button", { name: /for sound/ }).focus();
	await page.keyboard.press("Enter");
	await expect(offer).toBeHidden();
	await expectPicture(page);
	await expectPhase(page, "choosing");
	await expect(page.getByTestId("game-sound")).toHaveText("sound on");
});

test("its settings are set by typing their names, and are kept", async ({
	page,
}) => {
	test.setTimeout(PATIENCE);
	await withoutPainting(page);
	await page.goto("/settings");
	await page.getByRole("link", { name: "Open the game's settings" }).click();
	const menu = page.getByRole("dialog", { name: "settings" });
	// before there is any picture
	const aloud = menu.getByRole("switch", { name: "aloud" });
	await expect(aloud).toBeFocused();
	await page.keyboard.press("0");
	await expect(aloud).toBeChecked();
	await page.keyboard.press("ArrowDown");
	const loudness = menu.getByRole("slider", { name: "loudness" });
	await expect(loudness).toBeFocused();
	await page.keyboard.press("ArrowLeft");
	await expect(loudness).toHaveValue("0.95");

	await page.keyboard.type("playspeed");
	const speed = menu.getByRole("switch", { name: "speed" });
	await expect(speed).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(speed).toBeChecked();
	await page.keyboard.type("pictureq");
	await page.keyboard.press("Escape");
	await expect(menu).toBeVisible();
	await menu.getByRole("radio", { name: "low" }).check();
	await page.keyboard.press("Escape");
	await expect(menu).toBeHidden();

	await page.reload();
	await expect(menu).toBeVisible();
	await page.keyboard.type("picture");
	await expect(menu.getByRole("radio", { name: "low" })).toBeChecked();
	await page.keyboard.type("as it was");
	await page.keyboard.press("Enter");
	await expect(menu.getByRole("radio", { name: "auto" })).toBeChecked();
	await page.keyboard.type("play");
	await expect(speed).toBeChecked();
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

	test("offers another try when the download fails, and no player fetches the test handle", async ({
		page,
	}) => {
		test.setTimeout(3 * PATIENCE);
		await withoutPainting(page);
		const asked: string[] = [];
		page.on("request", (request) => asked.push(request.url()));
		await page.route("**/lib/game/index.ts*", (route) => route.abort());
		await page.goto("/game");
		await expect(page.getByTestId("game-failed")).toBeVisible({
			timeout: PATIENCE,
		});
		await page.unroute("**/lib/game/index.ts*");
		await page.getByRole("button", { name: "Try again" }).click();
		await expectPicture(page);
		expect(asked.some((url) => url.includes("/lib/game/"))).toBe(true);
		expect(asked.filter((url) => url.includes("testing/"))).toEqual([]);
		expect(await page.evaluate(() => typeof window.__comeTrue)).toBe(
			"undefined",
		);
	});

	test("plays on where storage is blocked, and says so", async ({ page }) => {
		test.setTimeout(3 * PATIENCE);
		await withoutPainting(page);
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
		await withoutPainting(page);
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

		// a keyboard after all: from here on nothing rides by itself
		await page.keyboard.press("o");
		await expectPhase(page, "choosing");
		await page.keyboard.press("Enter");
		await expectPhase(page, "waiting");
		await page.waitForTimeout(3000);
		expect((await inspect(page)).view.ground).toBe(0);
	});
});
