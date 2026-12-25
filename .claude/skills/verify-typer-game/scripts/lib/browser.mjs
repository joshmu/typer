/** Opens the running game in a browser of its own, with nothing kept from before. */
import { chromium } from "@playwright/test";
import { endRun, startRun } from "../../../verify-typer-site/scripts/typer.mjs";

/** The size every number in this skill is measured at. */
export const SIZE = { width: 1440, height: 900 };
/** Fetching bodies and building shaders takes a while on a busy machine. */
const PATIENCE = 120_000;

/** With the graphics card, without one, and with no WebGL at all. */
const DRAWN_BY = {
	card: [
		...(process.platform === "darwin" ? ["--use-angle=metal"] : []),
		"--enable-gpu",
		"--ignore-gpu-blocklist",
	],
	software: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
	nothing: ["--disable-3d-apis"],
};

/** Seconds in which the page has to have done what it was asked to. */
const ANSWERS = 90;

/** Fails when it takes longer than that: a page that is stuck never says so. */
export function within(seconds, work) {
	let timer;
	const late = new Promise((_, fail) => {
		const why = `the page has not answered for ${seconds} seconds: it hangs`;
		timer = setTimeout(() => fail(new Error(why)), seconds * 1000);
	});
	return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/** Like `page.evaluate`, for work that may never end. */
export const ask = (page, work, argument) =>
	within(ANSWERS, page.evaluate(work, argument));

/** Runs a script to its end, and ends even if a browser is stuck and won't go. */
export const run = (main) =>
	main()
		.catch((error) => {
			console.error(error.message);
			process.exitCode = 1;
		})
		.finally(() => process.exit());

/** The server that `typer.mjs up` started for this checkout, or `url`. Throws
 * when a source has changed since `up`, as it may still serve the old one. */
export const serverFor = (url) =>
	url ? { url: url.replace(/\/$/, ""), mode: "unknown" } : startRun();

/** What a report says of the checkout, once the run on that server is over.
 * With `changed` in it, what was seen is not what the files say now. */
export const checkoutAfter = (server) =>
	server.mark ? endRun(server) : { commit: "unknown" };

/** Another build, given as `name=address`. */
export function readNamed(text) {
	if (!text) return null;
	const [, name, url] = /^([^=]+)=(https?:.+)$/.exec(text) ?? [];
	if (!url)
		throw new Error(`${text} is not a name and an address: old=http://…`);
	return { name, url: url.replace(/\/$/, "") };
}

/**
 * Opens a page in a fresh profile and gives back the page, what went wrong in
 * it so far, and how to close it.
 *
 *   drawnBy  "card", "software" or "nothing"
 *   scale    screen pixels to a CSS pixel
 *   calm     the system asks for less motion
 *   touch    a phone: no keyboard, no mouse
 */
export async function openPage({
	drawnBy = "card",
	size = SIZE,
	scale = 1,
	calm = false,
	touch = false,
} = {}) {
	const browser = await chromium.launch({
		channel: "chromium",
		args: [
			...DRAWN_BY[drawnBy],
			"--autoplay-policy=user-gesture-required",
			"--mute-audio",
		],
	});
	const context = await browser.newContext({
		viewport: touch ? { width: 390, height: 780 } : size,
		deviceScaleFactor: scale,
		reducedMotion: calm ? "reduce" : "no-preference",
		...(touch ? { hasTouch: true, isMobile: true } : {}),
	});
	const page = await context.newPage();
	page.setDefaultTimeout(PATIENCE);
	page.on("crash", () => errors.push("the page crashed"));
	const errors = [];
	page.on("pageerror", (error) => errors.push(String(error)));
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text());
	});
	// a browser with a page that hangs takes a while to go, and may not say so
	const close = () => within(20, browser.close()).catch(() => {});
	return { page, context, errors, close };
}

export const waitForPhase = (page, phase) =>
	page
		.locator(`[data-testid="game-shell"][data-phase="${phase}"]`)
		.waitFor({ timeout: PATIENCE });

/** More of the address for every script: a rider and a place, such as
 * `COME_TRUE='rider=toll&place=harbour'`. */
const EXTRA = process.env.COME_TRUE ?? "";

/** The game with its test handle. */
export const gameAt = (url, query) =>
	[`${url}/game?testMode=1`, query, EXTRA].filter(Boolean).join("&");

/** What the game waits for at first: a ride with a seed asks nobody who rides. */
export const doorOf = (query) =>
	/seed=/.test(query) && !/choose/.test(query) ? "waiting" : "choosing";

/** Opens /game with the test handle and waits until a key would begin a ride,
 * or, without a seed, until a name can be typed over the picture. */
export async function openGame({ url, query = "seed=7", ...how }) {
	const opened = await openPage(how);
	try {
		await opened.page.goto(gameAt(url, query));
		await waitForPhase(opened.page, doorOf(query));
		await opened.page.waitForFunction(() => window.__comeTrue);
		return opened;
	} catch (error) {
		await opened.close();
		throw error;
	}
}

/** What is drawing the picture, so that a number can say what it was made on. */
export const rendererOf = (page) =>
	ask(page, () => {
		const gl = document.createElement("canvas").getContext("webgl2");
		const info = gl?.getExtension("WEBGL_debug_renderer_info");
		return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unknown";
	});

export const inspect = (page) => ask(page, () => __comeTrue.inspect());

/**
 * Makes this browser that of somebody who has ridden so many times: the row that
 * a first visit wrote, with another count in it. Most of the game is for people
 * who have been here before, and riding there takes an hour.
 */
export function makeRegular(page, runs) {
	return ask(
		page,
		(runs) =>
			new Promise((resolve, reject) => {
				const open = indexedDB.open("TyperDB");
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const db = open.result;
					const change = db.transaction("rideProgress", "readwrite");
					const table = change.objectStore("rideProgress");
					const row = table.get("come-true");
					row.onsuccess = () => {
						const { result } = row;
						result.saved.runs = runs;
						result.finds.kept.runs = runs;
						table.put(result);
					};
					change.oncomplete = () => resolve();
					change.onerror = () => reject(change.error);
					db.close();
				};
			}),
		runs,
	);
}

/** Every row of one table of the site's database, read and not changed. */
export function rowsOf(page, table) {
	return ask(
		page,
		(table) =>
			new Promise((resolve, reject) => {
				const open = indexedDB.open("TyperDB");
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const db = open.result;
					const all = db.transaction(table).objectStore(table).getAll();
					all.onsuccess = () => resolve(all.result);
					all.onerror = () => reject(all.error);
					db.close();
				};
			}),
		table,
	);
}
