import type { Page } from "@playwright/test";
import { WHO } from "../src/lib/game/made/stage/who";
import { newProgress } from "../src/lib/game/progress";
import type { Recording } from "../src/lib/game/testing/contract";
import {
	expectPhase,
	expectPicture,
	hurry,
	inspect,
	openQuestion,
	openRide,
	PATIENCE,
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
		// real keys come in a heap where frames are slow, faster than any hands,
		// and then the camera can't keep up: these come as a person's would
		await hurry(page, 26, 0.13);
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

/** What a player reads his next letters at, as tall as an x at 1440 by 900. The
 * names on the old road behind are far off, and are smaller. Whether they stand
 * out can't be told here, where the picture is as coarse as it can be: the skill
 * verify-typer-game does that. */
const NAMES = {
	size: { width: 1440, height: 900 },
	px: { near: 22, far: 18 },
};

/** Of the names that can be typed, those on the old road stood behind its
 * blocks for half a day, and nothing said so. */
test.describe("the names of those who may ride", () => {
	test.setTimeout(3 * PATIENCE);

	const cases: [who: string, unlocks: string[]][] = [
		["whoever comes for the first time", []],
		["whoever has won them all", WHO.map(({ rule }) => `hero:${rule}`)],
	];
	for (const [who, unlocks] of cases) {
		test(`can all be read by ${who}`, async ({ page }) => {
			await withoutPainting(page);
			await openQuestion(page);
			await page.setViewportSize(NAMES.size);
			if (unlocks.length) {
				await keepProgress(page, unlocks);
				await page.reload();
				await expectPhase(page, "choosing");
			}
			await expectPicture(page);
			const letters = await page.evaluate(() => {
				window.__paintAgain?.();
				return window.__comeTrue?.sample().options ?? [];
			});
			const open = WHO.filter(
				({ won, rule }) => !won || unlocks.includes(`hero:${rule}`),
			);
			const names = open.map(({ id }) => id);
			expect(letters.map(({ letter }) => letter).join("")).toBe(names.join(""));
			const near = names.slice(0, 3).join("").length;
			for (const [i, letter] of letters.entries()) {
				const { px } = NAMES;
				const what = `letter ${i + 1}, ${letter.letter}`;
				expect(letter, what).toMatchObject({ onScreen: true, covered: false });
				expect(letter.px, what).toBeGreaterThan(i < near ? px.near : px.far);
			}
		});
	}
});

/** Leaves what somebody has who has opened all of this. */
function keepProgress(page: Page, unlocks: readonly string[]) {
	const progress = newProgress();
	progress.saved.unlocks = [...unlocks];
	return page.evaluate(
		(row) =>
			new Promise<void>((resolve, reject) => {
				const open = indexedDB.open("TyperDB");
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const change = open.result.transaction("rideProgress", "readwrite");
					change.objectStore("rideProgress").put(row);
					change.oncomplete = () => {
						open.result.close();
						resolve();
					};
					change.onerror = () => reject(change.error);
				};
			}),
		progress,
	);
}
