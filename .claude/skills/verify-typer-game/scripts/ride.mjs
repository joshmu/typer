#!/usr/bin/env node
/**
 * Rides Come True with real keys, by hands that type like a person's, and keeps
 * the ride so that it can be played again exactly.
 *
 *   ride.mjs                          seed 7 at 70 words a minute, to the end
 *   ride.mjs --wpm 40 --seed 3        other hands on another road
 *   ride.mjs --for 60                 leave after 60 seconds of riding
 *   ride.mjs --hands-off 30           stop typing after 30 seconds, and wait to
 *                                     be caught
 *   ride.mjs --choose wet             take that word whenever it is on offer;
 *                                     also first, last or any
 *   ride.mjs --replay ride.json       play a kept ride again, and say whether it
 *                                     came out the same
 *
 *   --calm         the system asks for less motion
 *   --out DIR      where the evidence goes, instead of the proof folder
 *   --url URL      a server other than this checkout's
 *
 * It writes ride-<seed>-<wpm>.json and two pictures, with -for-60 or
 * -hands-off-30 in their names if you asked for that. It prints what happened as
 * JSON, and exits 1 if the game or the replay went wrong, or if the game's own
 * count or clock can't be right.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { loadavg } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { proof } from "../../verify-typer-site/scripts/typer.mjs";
import {
	checkoutAfter,
	inspect,
	openGame,
	rendererOf,
	rowsOf,
	run,
	serverFor,
	waitForPhase,
} from "./lib/browser.mjs";
import { Hands, typeUntil } from "./lib/hands.mjs";
import {
	FRAMES_A_SECOND,
	framesOf,
	openReplay,
	outcomeOf,
	readRecording,
	record,
	stepTo,
} from "./lib/replay.mjs";

/** Nobody has been seen to ride for longer than this. */
const LONGEST_RIDE = 15 * 60;

const LETTERS_A_WORD = 5;
/** The clocks are read a moment apart, and the game's own may fall behind on a
 * busy machine, but it can't be ahead. */
const CLOCK_SLACK = 1.03;

/** What the game says against what was done to it. */
function disagreements({ ground, time }, { right, slips, typedFor }) {
	// A letter that is typed past isn't ridden, and two that were swapped are
	// both forgiven, so each slip can move the count by a few.
	const isFar = Math.abs(ground - right) > 3 * slips + 2;
	const isAhead = time > typedFor * CLOCK_SLACK + 0.5;
	return [
		isFar && `${right} right keys were pressed, the game counts ${ground}`,
		isAhead && `${typedFor} s went by, the game's clock says ${time}`,
	].filter(Boolean);
}

/**
 * Plays one ride from the front door. Gives back the recording and what
 * happened; `watch` is called with the page once it is open.
 */
export async function playRide({
	url,
	commit = "unknown",
	uncommitted,
	seed = 7,
	wpm = 70,
	choose = "any",
	seconds = LONGEST_RIDE,
	handsOff = Number.POSITIVE_INFINITY,
	calm = false,
	folder,
	name = "ride",
}) {
	const opened = await openGame({ url, query: `seed=${seed}`, calm });
	const { page, errors } = opened;
	try {
		const shot = (name) =>
			folder && page.screenshot({ path: join(folder, `${name}.png`) });
		const hands = new Hands({ wpm, seed, choose });
		await shot(`${name}-door`);
		const load = loadavg()[0];
		const from = performance.now();
		const last = await typeUntil(
			page,
			hands,
			({ phase, view }) =>
				phase === "ended" || view.time >= Math.min(seconds, handsOff),
		);
		const typedFor = (performance.now() - from) / 1000;
		if (last.phase !== "ended" && handsOff < seconds) {
			await waitForPhase(page, "ended");
		}
		const now = await inspect(page);
		await shot(`${name}-last`);
		const { view } = now;
		const { right, slips } = hands;
		const recording = await record(page, {
			commit,
			uncommitted,
			seed,
			wpm,
			choose,
		});
		return {
			recording,
			report: {
				commit,
				uncommitted,
				seed,
				wantedWpm: wpm,
				// counted and timed here, and not taken from the game
				counted: {
					rightKeys: right,
					wrongKeys: slips,
					seconds: Math.round(typedFor),
					wpm: Math.round(((right / typedFor) * 60) / LETTERS_A_WORD),
				},
				game: {
					letters: view.ground,
					seconds: Math.round(view.time),
					wpm: Math.round(view.wpm),
				},
				place: view.place,
				phase: now.phase,
				outcome: view.over || "still riding",
				hat: view.hat,
				why: view.why,
				renderer: await rendererOf(page),
				quality: now.quality,
				load: [load, loadavg()[0]].map((x) => Number(x.toFixed(1))),
				ridesKept: (await rowsOf(page, "rideRecords")).length,
				pagesInTheBook:
					(await rowsOf(page, "rideProgress"))[0]?.saved.book.length ?? 0,
				errors: [
					...errors,
					...disagreements(last.view, { right, slips, typedFor }),
				],
			},
		};
	} finally {
		await opened.close();
	}
}

/** Plays a recording to its last frame. Gives back how it came out. */
export async function replayRide({ url, recording }) {
	const opened = await openReplay({ url, recording });
	try {
		await stepTo(opened.page, framesOf(recording));
		return outcomeOf(await inspect(opened.page));
	} finally {
		await opened.close();
	}
}

export const isSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function main() {
	const { values } = parseArgs({
		options: {
			wpm: { type: "string", default: "70" },
			seed: { type: "string", default: "7" },
			for: { type: "string" },
			"hands-off": { type: "string" },
			choose: { type: "string", default: "any" },
			replay: { type: "string" },
			calm: { type: "boolean", default: false },
			out: { type: "string" },
			url: { type: "string" },
		},
	});
	const server = serverFor(values.url);
	const { url, commit, uncommitted } = server;
	if (values.replay) {
		const recording = readRecording(values.replay);
		const outcome = await replayRide({ url, recording });
		const same = isSame(outcome, recording.outcome);
		const seconds = Math.round(framesOf(recording) / FRAMES_A_SECOND);
		console.log(JSON.stringify({ same, seconds, outcome }, null, 2));
		if (!same) {
			console.error("the same keys gave another ride");
			process.exitCode = 1;
		}
		return;
	}

	const folder = values.out ?? proof("ride");
	mkdirSync(folder, { recursive: true });
	const seed = Number(values.seed);
	const wpm = Number(values.wpm);
	// a short ride must not take the place of a whole one
	const name = [
		`ride-${seed}-${wpm}`,
		values.for && `for-${values.for}`,
		values["hands-off"] && `hands-off-${values["hands-off"]}`,
	]
		.filter(Boolean)
		.join("-");
	const { recording, report } = await playRide({
		url,
		commit,
		uncommitted,
		seed,
		wpm,
		choose: values.choose,
		seconds: values.for ? Number(values.for) : undefined,
		handsOff: values["hands-off"] ? Number(values["hands-off"]) : undefined,
		calm: values.calm,
		folder,
		name,
	});
	const { changed } = checkoutAfter(server);
	if (changed) report.errors.push(changed);
	const file = join(folder, `${name}.json`);
	writeFileSync(file, JSON.stringify(recording));
	writeFileSync(
		join(folder, `${name}-report.json`),
		JSON.stringify(report, null, 2),
	);
	console.log(JSON.stringify({ ...report, recording: file }, null, 2));
	if (report.errors.length) process.exitCode = 1;
}

if (process.argv[1] === import.meta.filename) {
	run(main);
}
