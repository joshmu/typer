/**
 * Recorded sounds. They are too large for git, so they come from a store, one
 * file for each place and one for what every place needs. Until a file is here,
 * and if it never comes, the game makes those sounds itself.
 * scripts/game/packs.mjs writes the index and names the files.
 */
import { within } from "@/lib/utils/deadline";
import index from "./packs.json";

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

/** Another address for trying files before they are in the store. */
const STORE: string =
	import.meta.env.VITE_GAME_SOUNDS ??
	"https://assets.joshmu.dev/sites/typer/sounds";
/** Seconds. The game goes on without it, so this only frees the line. */
const ARRIVES = 60;

/** The browser was asked to save data. */
const isSaving = () =>
	!!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

async function load(file: string): Promise<ArrayBuffer> {
	if (isSaving()) throw new Error("recorded sounds are left out to save data");
	const gone = new AbortController();
	const fetched = fetch(`${STORE}/${file}`, {
		credentials: "omit",
		priority: "low",
		signal: gone.signal,
	}).then((response) => {
		if (!response.ok) throw new Error(`${file}: ${response.status}`);
		return response.arrayBuffer();
	});
	try {
		return await within(ARRIVES, fetched, file);
	} finally {
		gone.abort();
	}
}

export const PACKS = { index: index as Record<string, Pack[]>, load };
