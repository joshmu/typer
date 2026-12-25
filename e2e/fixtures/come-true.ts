import type { Page } from "@playwright/test";
import "../../src/lib/game/testing/contract";
import { expect } from "./se-stub";

/** Drawing without a graphics card takes a while, on a busy machine a long while. */
export const PATIENCE = 90_000;

/** Opens the game small, so that a machine drawing in software keeps up. */
export async function openRide(page: Page, query = "seed=7") {
	await page.setViewportSize({ width: 720, height: 450 });
	await page.goto(`/game?testMode=1&${query}`);
	await expectPhase(page, "waiting");
}

export async function expectPhase(page: Page, phase: string) {
	await expect(page.getByTestId("game-shell")).toHaveAttribute(
		"data-phase",
		phase,
		{ timeout: PATIENCE },
	);
}

export function inspect(page: Page) {
	return page.evaluate(() => {
		if (!window.__comeTrue) throw new Error("the game is not open");
		return window.__comeTrue.inspect();
	});
}

/** What the last picture cost. */
export function info(page: Page) {
	return page.evaluate(() => {
		if (!window.__comeTrue) throw new Error("the game is not open");
		return window.__comeTrue.info();
	});
}

export function skip(page: Page, seconds: number) {
	return page.evaluate((s) => window.__comeTrue?.skip(s), seconds);
}

/** Types what the road wants with real keys until `done` says so. */
export async function typeUntil(
	page: Page,
	done: (now: Awaited<ReturnType<typeof inspect>>) => boolean,
	most = 1500,
) {
	for (let typed = 0; typed < most; typed++) {
		const now = await inspect(page);
		if (done(now)) return typed;
		const [letter] = now.wants;
		// A breath between the last gap and the next ride.
		if (letter === undefined) {
			await page.waitForTimeout(100);
			continue;
		}
		await page.keyboard.press(letter === " " ? "Space" : letter);
	}
	throw new Error(`still not there after ${most} letters`);
}

/**
 * Stops typing until the end has caught up twice: the first time it only takes
 * the hat. Nobody is caught on page one, nor while the road turns off to a new
 * place, so this rides on a little between tries.
 */
export async function beCaught(page: Page) {
	await typeUntil(page, (now) => now.view.chapter > 0);
	for (let tries = 0; tries < 20; tries++) {
		await skip(page, 60);
		const { view } = await inspect(page);
		if (view.over) return;
		await typeUntil(page, (now) => now.view.ground > view.ground + 15);
	}
	throw new Error("the end never caught up");
}
