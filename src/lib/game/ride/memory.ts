/** What a player has read, and when. Kept between rides, so that a line comes back only after its neighbours have had a turn. */
import { hash } from "./random";

export interface Memory {
	/** Counts lines read. */
	tick: number;
	/** The tick each line was last read at, by `lineKey`. */
	seen: Record<string, number>;
}
export const newMemory = (): Memory => ({ tick: 0, seen: {} });

export function remember(memory: Memory, keys: readonly string[]) {
	for (const key of keys) {
		memory.seen[key] = memory.tick++;
	}
}

const known = new Map<string, string>();

/** A short name for a line of `voice.ts` and the shelf it stands on. Players' saved memories hold these, so rewording a line makes it a new one. */
export function lineKey(shelf: string, line: string): string {
	const id = `${shelf}:${line}`;
	let key = known.get(id);
	if (!key) {
		key = hash(id).toString(36);
		known.set(id, key);
	}
	return key;
}
