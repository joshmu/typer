import type { Recording } from "../src/lib/game/testing/contract";
import {
	inspect,
	openRide,
	PATIENCE,
	typeUntil,
	withoutPainting,
} from "./fixtures/come-true";
import { expect, test } from "./fixtures/se-stub";

// a second try would hide a fault, and these are long
test.describe.configure({ retries: 0 });

/** What the verification scripts rely on. See src/lib/game/testing/contract.ts. */
test.describe("the test handle", () => {
	test.setTimeout(3 * PATIENCE);

	test("plays a recorded ride again on a clock of its own", async ({
		page,
	}) => {
		await withoutPainting(page);
		await openRide(page);
		await typeUntil(page, (now) => now.view.ground > 25);
		const { sentence, view } = await inspect(page);
		const recording = await page.evaluate(
			() => window.__comeTrue?.recording() as Recording,
		);
		expect(recording.keys.length).toBeGreaterThan(25);

		const again = await page.evaluate(async ({ setup, keys }) => {
			const handle = window.__comeTrue;
			if (!handle) throw new Error("the game is not open");
			await handle.replay(setup, keys, "low");
			while (handle.advance(1 / 60) > 0);
			// Where frames are slow, keys come in a heap. The camera catches up.
			for (let steps = 0; steps < 60; steps++) handle.advance(1 / 60);
			window.__paintAgain?.();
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
});
