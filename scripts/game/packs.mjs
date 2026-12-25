#!/usr/bin/env node
/**
 * Prepares the recorded sounds of Come True for the place they are served from.
 * They are not kept in git.
 *
 *   node scripts/game/packs.mjs <folder with index.json and the mp3s> <out>
 *
 * Writes src/lib/game/sound/packs.json, which says where in which file each
 * sound lies, and puts the files into <out>, each with a part of its hash in its
 * name. So a file never changes once it is there, and an old build goes on
 * finding its own.
 *
 * Then somebody who may puts <out> into the store that is named in
 * src/lib/game/sound/store.ts, before the build that asks for them goes out,
 * each file with the content type audio/mpeg. A longer time in a cache than the
 * host's default of four hours would do no harm, since a name never means
 * anything else, but nothing depends on it. It would belong on the files and not
 * in vercel.json, where it would also hold for a file that is missing.
 */
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const INDEX = resolve(
	import.meta.dirname,
	"../../src/lib/game/sound/packs.json",
);
const [from, out] = process.argv.slice(2);
if (!from || !out) {
	console.error("say where the sounds are, and where to put them");
	process.exit(1);
}

const hashed = (file, bytes) => {
	const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 10);
	return file.replace(/\.mp3$/, `.${hash}.mp3`);
};

mkdirSync(out, { recursive: true });
const parts = JSON.parse(readFileSync(join(from, "index.json"), "utf8"));
let sum = 0;
for (const pack of Object.values(parts).flat()) {
	const bytes = readFileSync(join(from, pack.file));
	const name = hashed(pack.file, bytes);
	copyFileSync(join(from, pack.file), join(out, name));
	pack.file = name;
	pack.bytes = bytes.length;
	sum += bytes.length;
}
writeFileSync(INDEX, `${JSON.stringify(parts)}\n`);
console.log(`${(sum / 1024 / 1024).toFixed(1)} MB in ${out}`);
