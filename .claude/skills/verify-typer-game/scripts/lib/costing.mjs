/** Speed, weight and how long a key takes, beside another build. */
import { availableParallelism, loadavg } from "node:os";
import { ask, openGame, openPage, waitForPhase } from "./browser.mjs";
import { Hands, typeUntil } from "./hands.mjs";
import { LIMITS } from "./limits.mjs";
import { FRAMES_A_SECOND, openReplay } from "./replay.mjs";

/** Screen pixels to a CSS pixel: what a good laptop has. */
const DOUBLE = 2;
/** The two builds take turns, this many seconds of the ride each. */
const TURN = 3;
/** Pictures drawn in a row, which frames, and a step so dear that it counts. */
const IN_A_ROW = { row: 8, every: 3, dearMs: 3 };
const KEYS = 120;
const KEYS_WPM = 80;

const at = (sorted, share) =>
	sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
const byNumber = (a, b) => a - b;
const round = (number, places = 1) => Number(number.toFixed(places));

/**
 * What frames cost: the step of the scene, and its picture.
 *
 * A card that gets one picture and then waits goes to sleep, and the same
 * picture takes it up to three times as long. So each is drawn several times in
 * a row, and the time shared out. Every third frame is drawn, and every one
 * whose step alone is dear. The usual ones count for the two left out as well.
 */
function timeFrames({ count, from, row, every, dearMs }) {
	const costs = [];
	let drawCalls = 0;
	const now = () => performance.now();
	for (let i = from; i < from + count; i++) {
		const began = now();
		__step();
		const step = now() - began;
		const isDear = step >= dearMs;
		if (i % every && !isDear) continue;
		__comeTrue.draw();
		__comeTrue.gpu();
		const awake = now();
		for (let k = 0; k < row; k++) __comeTrue.draw();
		__comeTrue.gpu();
		const picture = (now() - awake) / row;
		const cost = { step, picture, whole: step + picture };
		for (let k = 0; k < (isDear ? 1 : every); k++) costs.push(cost);
		drawCalls = Math.max(drawCalls, __comeTrue.info().drawCalls);
	}
	return { costs, drawCalls };
}

/** The same ride on every build, a few seconds of each in turn. */
async function costOfFrames(builds, recording, seconds) {
	const opened = [];
	try {
		for (const { url } of builds) {
			opened.push(await openReplay({ url, recording, scale: DOUBLE }));
		}
		const all = builds.map(() => ({ costs: [], drawCalls: 0 }));
		for (let second = 0; second < seconds; second += TURN) {
			for (const [i, { page }] of opened.entries()) {
				const turn = await ask(page, timeFrames, {
					...IN_A_ROW,
					count: TURN * FRAMES_A_SECOND,
					from: second * FRAMES_A_SECOND,
				});
				all[i].costs.push(...turn.costs);
				all[i].drawCalls = Math.max(all[i].drawCalls, turn.drawCalls);
			}
		}
		return all.map(({ costs, drawCalls }) => {
			const slow = (part, share = 0.99) =>
				round(at(costs.map((cost) => cost[part]).toSorted(byNumber), share));
			return {
				usualMs: slow("whole", 0.5),
				slowestMs: slow("whole"),
				stepMs: slow("step"),
				pictureMs: slow("picture"),
				drawCalls,
			};
		});
	} finally {
		for (const { close } of opened) await close();
	}
}

/** Real keys in a running game, timed from the browser's first word of each. */
async function costOfKeys({ url }, seed) {
	const { page, close } = await openGame({
		url,
		query: `seed=${seed}`,
		scale: DOUBLE,
	});
	try {
		// The page's own listener is on window as well, and was there first.
		await page.evaluate(() => {
			window.__keys = [];
			let from = 0;
			const begin = () => {
				from = performance.now();
			};
			window.addEventListener("keydown", begin, { capture: true });
			window.addEventListener("keydown", (event) => {
				const now = performance.now();
				window.__keys.push([now - from, now - event.timeStamp]);
			});
		});
		const hands = new Hands({ wpm: KEYS_WPM, seed });
		await typeUntil(page, hands, ({ view }) => view.ground >= KEYS);
		const keys = await page.evaluate(() => window.__keys);
		return {
			keyMs: round(Math.max(...keys.map(([handled]) => handled))),
			keyWithWaitMs: round(Math.max(...keys.map(([, whole]) => whole))),
		};
	} finally {
		await close();
	}
}

/** All that a first visit downloads, as a player without the test handle. */
async function weightOf({ url }) {
	const { page, context, close } = await openPage();
	try {
		const network = await context.newCDPSession(page);
		await network.send("Network.enable");
		let bytes = 0;
		network.on("Network.loadingFinished", ({ encodedDataLength }) => {
			bytes += encodedDataLength;
		});
		const asked = [];
		page.on("request", (request) => asked.push(request.url()));
		await page.goto(`${url}/game?seed=7`);
		await waitForPhase(page, "waiting");
		// whoever is met later is still being fetched
		await page.waitForLoadState("networkidle");
		return {
			pageMB: round(bytes / 1e6),
			hasHandle: await page.evaluate(() => "__comeTrue" in window),
			requests: asked.length,
		};
	} finally {
		await close();
	}
}

/** Why a time measured now can't be settled, whichever way it comes out. */
export function doubtsAbout({ server, beside, loads }) {
	const cores = availableParallelism();
	const load = Math.max(...loads);
	return [
		load > cores && `load ${round(load)} on ${cores} cores`,
		!beside && "no other build beside it",
		server.mode !== "built" && "not a production build",
	].filter(Boolean);
}

/**
 * Costs of a build, beside those of a named other one in the same minutes.
 */
export async function judgeCosts({ server, beside, recording, seconds, seed }) {
	const builds = [server, ...(beside ? [beside] : [])];
	const loads = [loadavg()[0]];
	const frames = await costOfFrames(builds, recording, seconds);
	const keys = [];
	for (const build of builds) keys.push(await costOfKeys(build, seed));
	loads.push(loadavg()[0]);
	const weight = await weightOf(server);

	const doubts = doubtsAbout({ server, beside, loads });
	const { slowestMs, drawCalls, pageMB, keyMs } = LIMITS.speed;
	const other = (pick) =>
		beside ? `${beside.name}: ${pick(frames[1], keys[1])}` : "";

	const timed = (id, what, limit, value, note) => ({
		id,
		what,
		limit: `${limit} ms`,
		value: `${value} ms`,
		verdict: doubts.length ? "not settled" : value < limit ? "holds" : "fails",
		at: [],
		note: [note, ...doubts].filter(Boolean).join("; "),
	});
	const counted = (id, what, limit, value, note, isBad = value >= limit) => ({
		id,
		what,
		limit: `${limit}`,
		value,
		verdict: isBad ? "fails" : "holds",
		at: [],
		note,
	});
	return [
		timed(
			"frame",
			"the slowest frame in a hundred, at double resolution",
			slowestMs,
			frames[0].slowestMs,
			[
				`step ${frames[0].stepMs} ms, picture ${frames[0].pictureMs} ms`,
				other(({ slowestMs }) => `${slowestMs} ms`),
			]
				.filter(Boolean)
				.join("; "),
		),
		timed(
			"key",
			"the slowest key is dealt with",
			keyMs,
			keys[0].keyMs,
			[
				`${keys[0].keyWithWaitMs} ms with the wait before it`,
				other((_, { keyMs }) => `${keyMs} ms`),
			]
				.filter(Boolean)
				.join("; "),
		),
		counted(
			"draw-calls",
			"draw calls in the busiest frame",
			drawCalls,
			frames[0].drawCalls,
			other(({ drawCalls }) => drawCalls),
		),
		counted(
			"page-weight",
			"MB downloaded by a first visit",
			pageMB,
			weight.pageMB,
			`${weight.requests} requests; a local server doesn't compress`,
		),
		counted(
			"no-handle",
			"the test handle is only there with testMode",
			"absent",
			weight.hasHandle ? "there" : "absent",
			"",
			weight.hasHandle,
		),
	];
}
