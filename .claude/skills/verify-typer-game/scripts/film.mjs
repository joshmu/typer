#!/usr/bin/env node
/**
 * Films a recorded ride on a stepped clock, so that every frame is there however
 * busy the machine is: 60 frames a second, and the same frames at a quarter of
 * the speed.
 *
 *   film.mjs ride.json                     seconds 4 to 12
 *   film.mjs ride.json --parts 4-12,30-36  these seconds, joined
 *   film.mjs ride.json --stills 3,8.5,20   pictures of these seconds, no film
 *   film.mjs ride.json --calm              as somebody sees it who asked for
 *                                          less motion
 *
 *   --name NAME  what to call the files, instead of "film"
 *   --out DIR    where they go, instead of the proof folder
 *   --url URL    a server other than this checkout's
 *
 * Needs ffmpeg. Prints the files it wrote. A second of film takes a few seconds
 * to make.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { proof } from "../../verify-typer-site/scripts/typer.mjs";
import { checkoutAfter, serverFor } from "./lib/browser.mjs";
import { partsOf } from "./lib/parts.mjs";
import {
	FRAMES_A_SECOND,
	framesOf,
	openReplay,
	readRecording,
	stepTo,
} from "./lib/replay.mjs";
import { takeStills } from "./lib/stills.mjs";

/** Pages that film at once, each a stretch of its own. */
const CAMERAS = 3;
const QUARTER = 4;

/** The frames of all parts, shared out so that every camera has one stretch. */
function shotsOf(parts) {
	const shots = [];
	let number = 0;
	for (const [from, to] of parts) {
		const first = Math.round(from * FRAMES_A_SECOND);
		const count = Math.round(to * FRAMES_A_SECOND) - first;
		const each = Math.ceil(count / CAMERAS);
		for (let done = 0; done < count; done += each) {
			const frames = Math.min(each, count - done);
			shots.push({ first: first + done, frames, number: number + done });
		}
		number += count;
	}
	return shots;
}

async function shoot({ url, recording, calm, folder }, shots) {
	for (let shot = shots.shift(); shot; shot = shots.shift()) {
		const { page, close } = await openReplay({ url, recording, calm });
		try {
			for (let i = 0; i < shot.frames; i++) {
				await stepTo(page, shot.first + i);
				const name = String(shot.number + i).padStart(5, "0");
				await page.screenshot({
					path: join(folder, `${name}.jpg`),
					type: "jpeg",
					quality: 92,
				});
			}
		} finally {
			await close();
		}
	}
}

function develop(frames, file, slower) {
	execFileSync("ffmpeg", [
		...["-v", "error", "-y"],
		...["-framerate", String(FRAMES_A_SECOND / slower)],
		...["-i", join(frames, "%05d.jpg")],
		...["-r", String(FRAMES_A_SECOND), "-c:v", "libx264", "-crf", "21"],
		...["-pix_fmt", "yuv420p", "-movflags", "+faststart"],
		// says nothing of when, or by what, it was made
		...["-map_metadata", "-1", file],
	]);
}

/** Makes `<name>.mp4` and `<name>-quarter-speed.mp4`. Gives back both. */
export async function film({ url, recording, parts, calm, folder, name }) {
	const frames = mkdtempSync(join(tmpdir(), "come-true-film-"));
	try {
		const shots = shotsOf(parts);
		const how = { url, recording, calm, folder: frames };
		await Promise.all(Array.from({ length: CAMERAS }, () => shoot(how, shots)));
		return [
			[`${name}.mp4`, 1],
			[`${name}-quarter-speed.mp4`, QUARTER],
		].map(([file, slower]) => {
			develop(frames, join(folder, file), slower);
			return join(folder, file);
		});
	} finally {
		rmSync(frames, { recursive: true, force: true });
	}
}

/** Fails when the sources changed while the pictures were taken. */
function complain(server) {
	const { changed } = checkoutAfter(server);
	if (changed) throw new Error(changed);
}

async function main() {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: {
			parts: { type: "string", default: "4-12" },
			stills: { type: "string" },
			calm: { type: "boolean", default: false },
			name: { type: "string", default: "film" },
			out: { type: "string" },
			url: { type: "string" },
		},
	});
	if (!positionals[0]) throw new Error("name a recording made by ride.mjs");
	const server = serverFor(values.url);
	const { url } = server;
	const recording = readRecording(positionals[0]);
	const { name, calm } = values;
	const folder = values.out ?? proof("film");
	mkdirSync(folder, { recursive: true });
	if (values.stills) {
		const times = values.stills
			.split(",")
			.map((second) => ({ name: `${name}-${second}s`, second: +second }));
		const files = await takeStills({ url, recording, folder, times, calm });
		console.log(files.join("\n"));
		return complain(server);
	}
	const length = framesOf(recording) / FRAMES_A_SECOND;
	const parts = partsOf(values.parts, length);
	if (!parts.length) throw new Error(`the ride lasts ${length} seconds`);
	const files = await film({ url, recording, parts, calm, folder, name });
	console.log(files.join("\n"));
	complain(server);
}

if (process.argv[1] === import.meta.filename) {
	main().catch((error) => {
		console.error(error.message);
		process.exitCode = 1;
	});
}
