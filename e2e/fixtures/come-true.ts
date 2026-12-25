import type { Page } from "@playwright/test";
import "../../src/lib/game/testing/contract";
import { expect } from "./se-stub";

declare global {
	interface Window {
		__paintAgain?: () => void;
	}
}

/** Opening the game without a graphics card takes half a minute on a fast
 * machine, and a good deal more on a shared one. */
export const PATIENCE = 150_000;

/** Small, so that a machine drawing in software keeps up. */
const SMALL = { width: 640, height: 400 };

/**
 * The game does all it does and nothing is painted: for tests of the rules, the
 * page and what is kept. Without a graphics card, as on a CI machine, painting
 * is most of the time and says nothing about these. `__paintAgain` is for
 * the moment that is looked at.
 */
export function withoutPainting(page: Page) {
	return page.addInitScript(() => {
		const paints = [
			"drawArrays",
			"drawArraysInstanced",
			"drawElements",
			"drawElementsInstanced",
			"drawRangeElements",
		] as const;
		const gl = WebGL2RenderingContext.prototype;
		const real = paints.map((name) => [name, gl[name]] as const);
		for (const name of paints) gl[name] = () => {};
		window.__paintAgain = () => Object.assign(gl, Object.fromEntries(real));
	});
}

/** Opens a ride of its own, where nobody is asked who rides. */
export async function openRide(page: Page, query = "seed=7") {
	await page.setViewportSize(SMALL);
	await page.goto(`/game?testMode=1&${query}`);
	await expectPhase(page, "waiting");
}

/** Opens the page as a player does, at the question who rides. */
export async function openQuestion(page: Page) {
	await page.setViewportSize(SMALL);
	await page.goto("/game?testMode=1");
	await expectPhase(page, "choosing");
}

/** Until the picture is there, and the test handle with it. */
export async function expectPicture(page: Page) {
	await expect(page.getByTestId("game-shell")).toHaveAttribute(
		"data-picture",
		"here",
		{ timeout: PATIENCE },
	);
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

/** Rides this many letters on without drawing one of them, `seconds` apart on the
 * ride's own clock. The letters go in where a key's would. */
export function hurry(page: Page, letters: number, seconds = 0.1) {
	return page.evaluate(
		([count, seconds]) => {
			const handle = window.__comeTrue;
			if (!handle) throw new Error("the game is not open");
			for (let typed = 0; typed < count; typed++) {
				const { wants, view } = handle.inspect();
				if (view.over || !wants.length) return;
				handle.game.type(wants[0]);
				handle.game.move(seconds);
			}
		},
		[letters, seconds] as const,
	);
}

/**
 * Rides past page one, where nobody is caught, and stops typing until the end
 * has caught up twice: the first time it only takes the hat. Nobody is caught
 * either while the road turns off to a new place, so this rides on a little
 * between tries.
 */
export async function beCaught(page: Page) {
	while ((await inspect(page)).view.chapter === 0) await hurry(page, 50);
	for (let tries = 0; tries < 20; tries++) {
		await skip(page, 60);
		if ((await inspect(page)).view.over) return;
		await hurry(page, 15);
	}
	throw new Error("the end never caught up");
}
