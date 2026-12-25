/**
 * node scripts/game/models/list.mjs
 *
 * Writes src/lib/game/scene/cast/files.ts from what is in public/game/cast. `build.sh` runs it last.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

const ROOT = join(import.meta.dirname, "../../..");
const BODIES = join(ROOT, "public/game/cast");
const LIST = join(ROOT, "src/lib/game/scene/cast/files.ts");

const lines = readdirSync(BODIES)
	.filter((file) => file.endsWith(".body"))
	.sort()
	.map((file) => {
		const body = readFileSync(join(BODIES, file));
		const mark = createHash("sha256").update(body).digest("hex").slice(0, 8);
		return `\t${basename(file, ".body")}: ["${mark}", ${body.length}],`;
	});

writeFileSync(
	LIST,
	`/**
 * Every body in public/game/cast. Written by scripts/game/models/list.mjs: do not change it by hand.
 * The mark is made from the file and goes in its address, so a browser may keep a body for good and still never show an old one.
 */
export const FILES: Record<string, readonly [mark: string, bytes: number]> = {
${lines.join("\n")}
};
`,
);
console.log(`files.ts lists ${lines.length} bodies`);
