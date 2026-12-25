#!/usr/bin/env node
/**
 * Makes a folder for people who have not seen the game, to judge it by: pictures
 * at fixed moments and at random ones, in grey and as black shapes, films, the
 * measured table and the questions. Nothing in it says who made it, which
 * version it is, what is new or what is hoped for.
 *
 *   packet.mjs 7                       this checkout's build, on seed 7
 *   packet.mjs 7 --against old=URL     two builds, as A and B in shuffled order
 *   packet.mjs 7 --ride ride.json      a ride that ride.mjs has kept, and not a
 *                                      new one
 *   packet.mjs 7 --seconds 75          how long a new ride is played for
 *
 *   --wpm 70    how fast it is typed
 *   --out DIR   where the folder goes, instead of the proof folder
 *   --url URL   a server other than this checkout's
 *
 * Prints the folder to hand over, and the key: which build is which, and the
 * ride each was made from. The key is outside the folder. Don't give it to a
 * reviewer, and don't tell them where it is. Needs ffmpeg, and takes some
 * minutes.
 */
import { execFileSync } from "node:child_process";
import { randomBytes, randomInt } from "node:crypto";
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { proof } from "../../verify-typer-site/scripts/typer.mjs";
import { film } from "./film.mjs";
import { checkoutAfter, readNamed, serverFor } from "./lib/browser.mjs";
import { partsOf } from "./lib/parts.mjs";
import { FRAMES_A_SECOND, framesOf, readRecording } from "./lib/replay.mjs";
import { takeStills } from "./lib/stills.mjs";
import { KINDS, measure, tableOf, usualParts } from "./measure.mjs";
import { isSame, playRide, replayRide } from "./ride.mjs";

const FIXED = [1, 5, 10, 20, 35, 50, 70];
const RANDOM = 8;
const FILMED = "4-12,24-30";
const QUESTIONS = fileURLToPath(
	new URL("../references/questions.md", import.meta.url),
);

/** Seconds to take pictures of: the fixed ones, and ones nobody chose. */
function momentsIn(length) {
	const last = Math.floor(length * 10) - 10;
	const random = Array.from({ length: RANDOM }, () => randomInt(20, last) / 10);
	return [...new Set([...FIXED.filter((at) => at < length), ...random])]
		.toSorted((a, b) => a - b)
		.map((second) => ({
			name: `at-${second.toFixed(1).padStart(5, "0")}s`,
			second,
		}));
}

function inGrey(folder) {
	for (const file of readdirSync(folder)) {
		if (!file.endsWith(".jpg")) continue;
		const grey = join(folder, file.replace(".jpg", "-grey.jpg"));
		execFileSync("ffmpeg", [
			...["-v", "error", "-y", "-i", join(folder, file)],
			...["-vf", "format=gray", "-q:v", "2", grey],
		]);
	}
}

/** Everything that a reviewer sees of one build. */
async function fill(folder, { server, beside, recording, moments }) {
	const { url } = server;
	console.error(`pictures and films for ${folder} ...`);
	const stills = join(folder, "stills");
	const films = join(folder, "films");
	for (const place of [stills, films]) mkdirSync(place, { recursive: true });
	await takeStills({
		url,
		recording,
		folder: stills,
		times: moments,
		shapes: true,
	});
	inGrey(stills);
	const length = framesOf(recording) / FRAMES_A_SECOND;
	const parts = partsOf(FILMED, length);
	const how = { url, recording, parts, folder: films };
	await film({ ...how, name: "ride" });
	await film({ ...how, name: "ride-less-motion", calm: true });
	const { lines } = await measure({
		server,
		beside,
		recording,
		parts: usualParts(length),
		only: KINDS,
	});
	writeFileSync(join(folder, "measured.md"), tableOf(lines));
}

/** The same ride on the second build if its rules allow that, or one of its own
 * by the same hands. */
async function rideOn(server, recording, hands) {
	const outcome = await replayRide({ url: server.url, recording }).catch(
		() => null,
	);
	if (outcome && isSame(outcome, recording.outcome)) return recording;
	return (await playRide({ ...server, ...hands })).recording;
}

async function main() {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: {
			against: { type: "string" },
			ride: { type: "string" },
			seconds: { type: "string", default: "75" },
			wpm: { type: "string", default: "70" },
			out: { type: "string" },
			url: { type: "string" },
		},
	});
	const seed = Number(positionals[0]);
	if (!Number.isInteger(seed)) throw new Error("name a seed: packet.mjs 7");
	const hands = {
		seed,
		wpm: Number(values.wpm),
		seconds: Number(values.seconds),
	};
	const server = { name: "this checkout", ...serverFor(values.url) };
	const recording = values.ride
		? readRecording(values.ride)
		: (await playRide({ ...server, ...hands })).recording;
	const builds = [{ server, recording }];
	const against = readNamed(values.against);
	if (against) {
		const other = { ...against, mode: "built" };
		const own = await rideOn(other, recording, hands);
		builds.push({ server: other, recording: own });
		if (randomInt(2)) builds.reverse();
	}

	const base = values.out ?? proof("packet");
	const id = `packet-${randomBytes(3).toString("hex")}`;
	const folder = join(base, id);
	const keys = join(base, "keys-not-for-reviewers", id);
	for (const place of [folder, keys]) mkdirSync(place, { recursive: true });
	const shortest = Math.min(
		...builds.map(({ recording }) => framesOf(recording) / FRAMES_A_SECOND),
	);
	const moments = momentsIn(shortest);
	const letters = ["A", "B"].slice(0, builds.length);
	for (const [i, letter] of letters.entries()) {
		const other = builds[1 - i]?.server;
		await fill(join(folder, letter), {
			...builds[i],
			moments,
			beside: other && { ...other, name: "the other" },
		});
	}
	copyFileSync(QUESTIONS, join(folder, "questions.md"));
	writeFileSync(
		join(folder, "play.md"),
		[
			"# Where to play",
			"",
			"Only for the player and the safety reader, and only while it is running.",
			"",
			...letters.map(
				(letter, i) => `- ${letter}: ${builds[i].server.url}/game?seed=${seed}`,
			),
			"",
		].join("\n"),
	);
	const { changed } = checkoutAfter(server);
	if (changed) throw new Error(`don't give this one away: ${changed}`);
	const which = letters.map((letter, i) => {
		const { server, recording } = builds[i];
		writeFileSync(join(keys, `${letter}-ride.json`), JSON.stringify(recording));
		const { name, url, commit } = server;
		return [letter, { name, url, commit, moments }];
	});
	writeFileSync(
		join(keys, "key.json"),
		JSON.stringify(Object.fromEntries(which), null, 2),
	);
	console.log(`give away: ${folder}`);
	console.log(`keep:      ${keys}`);
}

main().catch((error) => {
	console.error(error.message);
	process.exitCode = 1;
});
