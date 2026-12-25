/**
 * Fails when the site's downloads outgrow their limits, or when a page other
 * than /game would load any of the game, or a player the test handle. Run after
 * a build:
 *
 *   pnpm build && pnpm check:budgets
 *
 * Sizes are gzipped, which is close to what the host sends. A limit is there to
 * be noticed: raise it in the same commit as whatever needs the room.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const DIST = "dist";
const KB = 1024;
const LIMITS = {
	/** What "/" loads before anybody types. */
	home: 90 * KB,
	/** The game's own code with three.js, on top of what every page has. */
	game: 330 * KB,
	/** The page around it. */
	page: 15 * KB,
	/** Every body. A first ride fetches a small part: see cast/files.test.ts. */
	bodies: 4.8 * KB * KB,
};
const SHELL = "index.html";
const GAME = "src/lib/game/index.ts";
const PAGE = "src/routes/Game.tsx";
/** Only with ?testMode=1, so no player pays for it. */
const TESTING = "src/lib/game/testing/handle.ts";
const OTHER_PAGES = ["Home", "About", "Settings", "Library", "NotFound"].map(
	(name) => `src/routes/${name}.tsx`,
);

const manifest = JSON.parse(
	readFileSync(join(DIST, ".vite", "manifest.json"), "utf8"),
);

/** A chunk and everything it imports at once, but not what it loads later. */
function chunksOf(entry, seen = new Set()) {
	if (!manifest[entry]) {
		throw new Error(`${entry} is not a chunk of its own any more`);
	}
	if (seen.has(entry)) return seen;
	seen.add(entry);
	for (const next of manifest[entry].imports ?? []) chunksOf(next, seen);
	return seen;
}

function without(chunks, ...others) {
	const known = new Set(others.flatMap((other) => [...other]));
	return new Set([...chunks].filter((chunk) => !known.has(chunk)));
}

function gzipped(chunks) {
	const files = [...chunks].map((chunk) => manifest[chunk].file);
	return files.reduce(
		(sum, file) => sum + gzipSync(readFileSync(join(DIST, file))).length,
		0,
	);
}

const shell = chunksOf(SHELL);
const page = chunksOf(PAGE);
const home = chunksOf("src/routes/Home.tsx");
const gameOnly = without(chunksOf(GAME), shell, page);
const bodies = join(DIST, "game", "cast");

const sizes = {
	home: gzipped(new Set([...shell, ...home])),
	game: gzipped(gameOnly),
	page: gzipped(without(page, shell, home)),
	bodies: readdirSync(bodies).reduce(
		(sum, file) => sum + statSync(join(bodies, file)).size,
		0,
	),
};

const problems = [];
for (const [name, limit] of Object.entries(LIMITS)) {
	const size = sizes[name];
	const over = size > limit;
	console.log(
		`${name.padEnd(8)}${(size / KB).toFixed(0).padStart(6)} KB of ${(limit / KB).toFixed(0)} KB${over ? "  OVER" : ""}`,
	);
	if (over) problems.push(`${name} is over its limit`);
}
for (const entry of [SHELL, PAGE, ...OTHER_PAGES]) {
	const leaked = [...chunksOf(entry)].filter((chunk) => gameOnly.has(chunk));
	if (leaked.length) problems.push(`${entry} loads ${leaked.join(", ")}`);
}
for (const entry of [GAME, PAGE]) {
	if (chunksOf(entry).has(TESTING)) problems.push(`${entry} loads ${TESTING}`);
}
if (!manifest[TESTING]?.isDynamicEntry) {
	problems.push(`${TESTING} is not a chunk of its own any more`);
}
if (problems.length) {
	console.error(problems.join("\n"));
	process.exit(1);
}
