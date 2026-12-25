/**
 * Recorded sounds, one file for each place and some for what every place needs
 * (store.ts says where they lie). Until a file is here,
 * and if it never comes, the game makes those sounds itself.
 * scripts/game/packs.mjs writes the index and names the files.
 */
import { within } from "@/lib/utils/deadline";
import index from "./packs.json";
import { SOUNDS } from "./store";

interface Pack {
	file: string;
	/** Samples in a second, which the places of its sounds are counted in. */
	rate: number;
	/** Seconds to a click near its start. An mp3 begins a little later in one
	 * browser than in another, and everything is counted from there. */
	tick?: number;
	bytes: number;
	sounds: Record<string, number[]>;
}

/** Seconds. The game goes on without it, so this only frees the line. */
const ARRIVES = 60;

/** The browser was asked to save data. */
const isSaving = () =>
	!!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

async function load(file: string): Promise<ArrayBuffer> {
	if (isSaving()) throw new Error("recorded sounds are left out to save data");
	const gone = new AbortController();
	const fetched = fetch(`${SOUNDS}/${file}`, {
		priority: "low",
		signal: gone.signal,
	}).then((response) => {
		const { ok, status, headers } = response;
		// a host can answer for a file that is not there with a page
		const isSound = headers.get("content-type")?.startsWith("audio/");
		if (!ok || !isSound) throw new Error(`${file} is not there: ${status}`);
		return response.arrayBuffer();
	});
	try {
		return await within(ARRIVES, fetched, file);
	} finally {
		gone.abort();
	}
}

export const PACKS = {
	index: index as unknown as Record<string, Pack[]>,
	load,
};
