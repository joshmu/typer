import {
	info,
	inspect,
	openRide,
	PATIENCE,
	typeUntil,
	withoutPainting,
} from "./fixtures/come-true";
import { expect, test } from "./fixtures/se-stub";

// a second try would hide a fault, and these are long
test.describe.configure({ retries: 0 });

/** Letters looked at closely, once the ride has got going. */
const KEYS = 60;
/** The letter itself, the next one to light, and a little room. */
const LETTERS_FOR_A_KEY = 12;
/** A choice also lays the stretch after it: two clauses and three options. */
const LETTERS_FOR_A_CHOICE = 160;
const MOST_DRAW_CALLS = 220;
const MOST_NEW_BODIES = 6;
const GEOMETRIES_FOR_A_BODY = 8;
/** Generous: this catches a key that hangs, not one that is slow. */
const SLOWEST_KEY_MS = 1500;

declare global {
	interface Window {
		__work?: { letters: number; shaders: number };
	}
}

/**
 * How fast a key is depends on the machine, and how much it does doesn't. So
 * this counts the work: letters touched, things made for the graphics card,
 * shaders built and draw calls.
 */
test("a key does a small, steady amount of work", async ({ page }) => {
	test.setTimeout(4 * PATIENCE);
	await withoutPainting(page);
	await page.addInitScript(() => {
		window.__work = { letters: 0, shaders: 0 };
		const link = WebGL2RenderingContext.prototype.linkProgram;
		WebGL2RenderingContext.prototype.linkProgram = function (program) {
			if (window.__work) window.__work.shaders++;
			return link.call(this, program);
		};
	});
	await openRide(page);
	await typeUntil(page, (now) => now.view.ground > 20);
	// what the first picture could do without still comes at the start
	await page.evaluate(() => window.__comeTrue?.game.world.settled());
	await page.evaluate(() => {
		const road = window.__comeTrue?.game.world.stage.road;
		if (!road) throw new Error("no road");
		for (const change of ["add", "set", "remove"] as const) {
			const does = road[change].bind(road) as (...args: unknown[]) => unknown;
			Object.assign(road, {
				[change]: (...args: unknown[]) => {
					if (window.__work) window.__work.letters++;
					return does(...args);
				},
			});
		}
	});
	const start = await info(page);
	expect(await page.evaluate(() => window.__work?.shaders)).toBeGreaterThan(0);
	const most = { letter: 0, choice: 0 };

	for (let typed = 0; typed < KEYS; typed++) {
		const { wants } = await inspect(page);
		const work = await page.evaluate((letter) => {
			const count = window.__work;
			const game = window.__comeTrue?.game;
			if (!count || !game) throw new Error("nothing to count with");
			count.letters = 0;
			count.shaders = 0;
			const from = performance.now();
			game.press(letter);
			return { ...count, ms: performance.now() - from };
		}, wants[0]);
		const kind = wants.length > 1 ? "choice" : "letter";
		most[kind] = Math.max(most[kind], work.letters);
		expect(work.ms).toBeLessThan(SLOWEST_KEY_MS);
		// whoever is still on the way has theirs built between keys
		expect(work.shaders).toBe(0);
	}

	const end = await info(page);
	expect(end.drawCalls).toBeLessThanOrEqual(MOST_DRAW_CALLS);
	// Bodies walk in while this runs. Each brings a texture, for its bones, and at
	// most one kind of material that nobody had before.
	expect(end.programs - start.programs).toBeLessThanOrEqual(MOST_NEW_BODIES);
	expect(end.textures - start.textures).toBeLessThanOrEqual(MOST_NEW_BODIES);
	expect(end.geometries - start.geometries).toBeLessThanOrEqual(
		MOST_NEW_BODIES * GEOMETRIES_FOR_A_BODY,
	);
	// a count of nothing would be under any limit
	expect(most.letter).toBeGreaterThan(0);
	expect(most.choice).toBeGreaterThan(0);
	expect(end.drawCalls).toBeGreaterThan(0);
	expect(most.letter).toBeLessThanOrEqual(LETTERS_FOR_A_KEY);
	expect(most.choice).toBeLessThanOrEqual(LETTERS_FOR_A_CHOICE);
	console.log("letters touched at most:", JSON.stringify(most));
});
