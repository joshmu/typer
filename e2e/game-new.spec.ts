import type { Recording } from "../src/lib/game/testing/contract";
import {
	expectPhase,
	inspect,
	openRide,
	PATIENCE,
	typeUntil,
} from "./fixtures/come-true";
import { expect, test } from "./fixtures/se-stub";

/** The new game while it is put together, on `/game?testMode=1&new`. It keeps
 * the same contract as the game that is played. */
test.describe("the new game", () => {
	test.setTimeout(4 * PATIENCE);

	test("is ridden with real keys, and plays that ride again", async ({
		page,
	}) => {
		const wrong: string[] = [];
		page.on("pageerror", (error) => wrong.push(String(error)));
		await openRide(page, "seed=7&new");
		await typeUntil(page, (now) => now.view.ground > 30);
		const { sentence, view } = await inspect(page);
		const recording = await page.evaluate(
			() => window.__comeTrue?.recording() as Recording,
		);
		expect(recording.keys.length).toBeGreaterThan(30);

		await openRide(page, "seed=7&new");
		const again = await page.evaluate(async ({ setup, keys }) => {
			const handle = window.__comeTrue;
			if (!handle) throw new Error("the game is not open");
			await handle.replay(setup, keys, "low");
			while (handle.advance(1 / 60) > 0);
			return {
				now: handle.inspect(),
				drawn: handle.draw(),
				withoutRider: handle.draw("rider"),
				letters: handle.sample().next.map(({ letter }) => letter),
				bodies: handle.bodies().map(({ who }) => who),
			};
		}, recording);
		expect(again.now.sentence).toEqual(sentence);
		expect(again.now.view.ground).toBe(view.ground);
		expect(again.drawn && again.withoutRider).toBe(true);
		// a space is wanted now, or the first of the letters that were seen
		expect([" ", again.letters[0]]).toContain(again.now.wants[0]);
		expect(again.bodies).toContain("rider");
		expect(wrong).toEqual([]);
	});

	test("is not there for players", async ({ page }) => {
		const asked: string[] = [];
		page.on("request", (request) => asked.push(request.url()));
		await page.goto("/game?seed=7&new");
		await expectPhase(page, "waiting");
		const made = asked.filter((url) => url.includes("/lib/come-true/made/"));
		expect(made).toEqual([]);
	});
});
