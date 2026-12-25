/** For tests only: bodies straight from the disk, with no page to fetch them. */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { type Baked, unpack } from "./format";

export const BODIES = "public/game/cast";

const known = new Map<string, Baked>();

export function readBody(noun: string): Baked {
	let baked = known.get(noun);
	if (!baked) {
		const { buffer, byteOffset, length } = gunzipSync(
			readFileSync(`${BODIES}/${noun}.body`),
		);
		const raw = buffer.slice(byteOffset, byteOffset + length) as ArrayBuffer;
		const work = unpack(raw);
		let step = work.next();
		while (!step.done) {
			step = work.next();
		}
		baked = step.value;
		known.set(noun, baked);
	}
	return baked;
}
