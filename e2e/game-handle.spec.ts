import type { Recording } from "../src/lib/come-true/testing/contract";
import {
	expectPhase,
	inspect,
	openRide,
	PATIENCE,
	typeUntil,
} from "./fixtures/come-true";
import { expect, test } from "./fixtures/se-stub";

/** What the verification scripts rely on. See src/lib/come-true/testing/contract.ts. */
test.describe("the test handle", () => {
	test.setTimeout(4 * PATIENCE);

	test("plays a recorded ride again on a clock of its own", async ({
		page,
	}) => {
		await openRide(page);
		await typeUntil(page, (now) => now.view.ground > 25);
		const { sentence, view } = await inspect(page);
		const recording = await page.evaluate(
			() => window.__comeTrue?.recording() as Recording,
		);
		expect(recording.keys.length).toBeGreaterThan(25);

		await openRide(page);
		const again = await page.evaluate(async ({ setup, keys }) => {
			const handle = window.__comeTrue;
			if (!handle) throw new Error("the game is not open");
			await handle.replay(setup, keys, "low");
			while (handle.advance(1 / 60) > 0);
			const drawn = handle.draw();
			const withoutRider = handle.draw("rider");
			handle.gpu();
			return {
				now: handle.inspect(),
				sample: handle.sample(),
				bodies: handle.bodies(),
				cost: handle.info(),
				drawn,
				withoutRider,
			};
		}, recording);

		expect(again.now.sentence).toEqual(sentence);
		expect(again.now.view.ground).toBe(view.ground);
		expect(again.now.phase).toBe("riding");
		expect(again.drawn && again.withoutRider).toBe(true);
		expect(again.cost.drawCalls).toBeGreaterThan(0);
		// a space is wanted now, or the first of the letters that were seen
		const { next } = again.sample;
		expect([" ", next[0].letter]).toContain(again.now.wants[0]);
		for (const letter of next) {
			expect(letter).toMatchObject({ onScreen: true, covered: false });
		}
		const bodies = again.bodies.map(({ who }) => who);
		expect(bodies).toContain("rider");

		// nothing moves unless it is told to
		await page.waitForTimeout(300);
		expect((await inspect(page)).view.time).toBe(again.now.view.time);
	});

	test("is not there, and is not fetched, without testMode", async ({
		page,
	}) => {
		const asked: string[] = [];
		page.on("request", (request) => asked.push(request.url()));
		await page.goto("/game?seed=7");
		await expectPhase(page, "waiting");
		expect(asked.some((url) => url.includes("/lib/come-true/"))).toBe(true);
		expect(asked.filter((url) => url.includes("testing/"))).toEqual([]);
		expect(await page.evaluate(() => typeof window.__comeTrue)).toBe(
			"undefined",
		);
	});
});
