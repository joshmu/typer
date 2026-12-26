/** Plays a recorded ride again, one sixtieth of a second at a time. */
import { readFileSync } from "node:fs";
import { ask, inspect, openGame } from "./browser.mjs";

export const FRAMES_A_SECOND = 60;
const KIND = "come true recording";

export function readRecording(file) {
	const recording = JSON.parse(readFileSync(file, "utf8"));
	if (recording.kind !== KIND) {
		throw new Error(`${file} is not a recording made by ride.mjs`);
	}
	return recording;
}

/** The ride that is on now, with how it stands, to be written to a file. */
export async function record(page, made) {
	const { setup, keys, steps } = await ask(page, () => __comeTrue.recording());
	const outcome = outcomeOf(await inspect(page));
	return { kind: KIND, version: 1, made, outcome, setup, keys, steps };
}

/** What two plays of one recording have to agree on. */
export const outcomeOf = ({ view, sentence }) => ({
	letters: view.ground,
	chapter: view.chapter,
	place: view.place,
	hat: view.hat,
	over: view.over,
	sentence,
});

/** How many frames a recording lasts. */
export const framesOf = ({ keys, steps }) =>
	keys.reduce((sum, [before]) => sum + before, 0) + steps;

/** Opens the game in a fresh browser with this ride laid and its clock held. */
export async function openReplay({ url, recording, ...how }) {
	const opened = await openGame({ url, ...how });
	try {
		await lay(opened.page, recording);
		return opened;
	} catch (error) {
		await opened.close();
		throw error;
	}
}

async function lay(page, { setup, keys }) {
	await ask(page, ([setup, keys]) => __comeTrue.replay(setup, keys), [
		setup,
		keys,
	]);
	await ask(page, () => {
		window.__frame = 0;
		// What is written over the world moves by the browser's clock, so that
		// has to be stepped as well.
		window.__step = () => {
			__comeTrue.advance(1 / 60);
			window.__frame++;
			for (const animation of document.getAnimations()) {
				animation.pause();
				animation.currentTime = Number(animation.currentTime) + 1000 / 60;
			}
		};
	});
}

/** Steps to a frame and draws it. It can't go back. */
export async function stepTo(page, frame) {
	const at = await ask(page, () => window.__frame);
	if (frame < at) throw new Error(`frame ${frame} has gone by, this is ${at}`);
	for (let next = at; next < frame; ) {
		next = Math.min(frame, next + 120);
		await ask(
			page,
			(until) => {
				while (window.__frame < until) window.__step();
			},
			next,
		);
	}
	await ask(page, () => {
		__comeTrue.draw();
		__comeTrue.gpu();
	});
}
