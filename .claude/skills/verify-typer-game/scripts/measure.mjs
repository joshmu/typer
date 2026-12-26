#!/usr/bin/env node
/**
 * Holds a recorded ride to the limits in SKILL.md, and prints the table.
 *
 *   measure.mjs ride.json                      the first minute and the last 12 s
 *   measure.mjs ride.json --parts 0-20,41-60   these seconds instead
 *   measure.mjs ride.json --beside old=http://127.0.0.1:4000
 *                                              time it beside another build
 *   measure.mjs ride.json --only letters,bodies
 *                                              some of: letters, moves,
 *                                              outlines, flashes, bodies,
 *                                              same, speed, cold
 *
 *   --out DIR   where the evidence goes, instead of the proof folder
 *   --url URL   a server other than this checkout's
 *
 * Writes measured.json, measured.md and a still of the worst moment of every
 * line that fails. Exits 1 if a line fails, and 2 if none does but something
 * could not be settled. All of it takes about five minutes, and twice that with
 * another build beside it.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { loadavg } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { proof } from "../../verify-typer-site/scripts/typer.mjs";
import { checkoutAfter, readNamed, run, serverFor } from "./lib/browser.mjs";
import { judgeCold } from "./lib/cold.mjs";
import { doubtsAbout, judgeCosts } from "./lib/costing.mjs";
import {
	judgeBodies,
	judgeFlashes,
	judgeLetters,
	judgeLoose,
	judgeMoves,
	judgeOutlines,
	lookAt,
} from "./lib/looking.mjs";
import { partsOf } from "./lib/parts.mjs";
import { FRAMES_A_SECOND, framesOf, readRecording } from "./lib/replay.mjs";
import { takeStills } from "./lib/stills.mjs";
import { isSame, replayRide } from "./ride.mjs";

export const KINDS = [
	"letters",
	"moves",
	"outlines",
	"flashes",
	"bodies",
	"same",
	"speed",
	"cold",
];
const FIRST = 60;
const LAST = 12;

/** The first minute, and the end if that is not in it. */
export function usualParts(length) {
	const last = Math.max(FIRST, length - LAST);
	return partsOf(`0-${FIRST},${last}-${Math.max(length, last + 1)}`, length);
}

async function judgeSame(url, recording) {
	const first = await replayRide({ url, recording });
	const second = await replayRide({ url, recording });
	const agrees = isSame(first, second);
	const asRecorded = isSame(first, recording.outcome);
	// the first page is laid without chance, so that far it proves nothing
	const isPageOne = first.chapter === 0;
	return {
		id: "same-ride",
		what: "the same seed and keys give the same ride",
		limit: "the same twice, and as recorded",
		value: `${agrees ? "same" : "different"} twice, ${asRecorded ? "same" : "different"} as recorded`,
		verdict:
			agrees && asRecorded ? (isPageOne ? "not settled" : "holds") : "fails",
		at: [],
		note: `${recording.keys.length} keys${isPageOne ? "; never left page one, where there is no chance; ride for longer" : ""}`,
	};
}

/** Everything in the table for one ride on one build. */
export async function measure({ server, beside, recording, parts, only }) {
	const { url } = server;
	const wants = (...kinds) => kinds.some((kind) => only.includes(kind));
	const lines = [];
	const errors = [];
	const say = (what) => console.error(`${what} ...`);
	if (wants("letters", "moves", "outlines", "flashes", "bodies")) {
		say("looking at every frame");
		const seen = await lookAt({ url, recording, parts });
		errors.push(...seen.errors);
		if (wants("letters")) {
			lines.push(...judgeLetters(seen), ...judgeLoose(seen));
		}
		if (wants("moves")) lines.push(...judgeMoves(seen, recording));
		if (wants("outlines")) lines.push(...judgeOutlines(seen.looks));
		if (wants("flashes")) {
			say("looking again, with less motion");
			const how = { url, recording, parts, calm: true, whole: false };
			const calm = await lookAt(how);
			lines.push(...judgeFlashes(seen.flips, calm.flips));
		}
		if (wants("bodies")) lines.push(...judgeBodies(seen.bodies));
	}
	if (wants("same")) {
		say("playing it twice");
		lines.push(await judgeSame(url, recording));
	}
	if (wants("speed")) {
		say("timing frames and keys");
		const length = framesOf(recording) / FRAMES_A_SECOND;
		const seconds = Math.min(FIRST, Math.floor(length));
		const { seed = 7 } = recording.made ?? {};
		lines.push(
			...(await judgeCosts({ server, beside, recording, seconds, seed })),
		);
	}
	if (wants("cold")) {
		say("visiting for the first time, five times");
		const before = loadavg()[0];
		const doubt = () =>
			doubtsAbout({ server, beside, loads: [before, loadavg()[0]] });
		lines.push(...(await judgeCold({ server, beside, doubt })));
	}
	return { lines, errors };
}

const FEW = 6;
export function tableOf(lines) {
	const rows = lines.map(({ what, limit, value, verdict, at, note }) => {
		const more = at.length > FEW ? ` and ${at.length - FEW} more` : "";
		const when = at.length ? `${at.slice(0, FEW).join(", ")}${more}` : "";
		return `| ${what} | ${limit} | ${value ?? "none"} | ${verdict} | ${when} | ${note} |`;
	});
	return [
		"| What | Limit | Measured | | Seconds | Note |",
		"| --- | --- | --- | --- | --- | --- |",
		...rows,
		"",
	].join("\n");
}

async function main() {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: {
			parts: { type: "string" },
			beside: { type: "string" },
			only: { type: "string", default: KINDS.join(",") },
			out: { type: "string" },
			url: { type: "string" },
		},
	});
	if (!positionals[0]) throw new Error("name a recording made by ride.mjs");
	const only = values.only.split(",");
	const unknown = only.find((kind) => !KINDS.includes(kind));
	if (unknown) throw new Error(`${unknown} is not one of ${KINDS.join(", ")}`);
	const server = serverFor(values.url);
	const recording = readRecording(positionals[0]);
	const length = framesOf(recording) / FRAMES_A_SECOND;
	const parts = values.parts
		? partsOf(values.parts, length)
		: usualParts(length);
	const folder = values.out ?? proof("measure");
	mkdirSync(folder, { recursive: true });

	const { lines, errors } = await measure({
		server,
		beside: readNamed(values.beside),
		recording,
		parts,
		only,
	});
	const failed = lines.filter(({ verdict }) => verdict === "fails");
	const stills = await takeStills({
		url: server.url,
		recording,
		folder,
		times: failed.flatMap(({ id, at, worst }) =>
			at.length ? [{ name: `fails-${id}`, second: worst }] : [],
		),
	});
	const checkout = checkoutAfter(server);
	if (checkout.changed) errors.push(checkout.changed);
	writeFileSync(
		join(folder, "measured.json"),
		JSON.stringify(
			{ ...checkout, mode: server.mode, parts, lines, errors, stills },
			null,
			2,
		),
	);
	const table = tableOf(lines);
	writeFileSync(join(folder, "measured.md"), table);
	console.log(table);
	for (const still of stills) console.log(still);
	for (const error of errors) console.error("wrong:", error);
	const unsettled = lines.some(({ verdict }) => verdict === "not settled");
	process.exitCode = failed.length || errors.length ? 1 : unsettled ? 2 : 0;
}

if (process.argv[1] === import.meta.filename) {
	run(main);
}
