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
	/** The new game, before the first letter of a first ride: three.js (150),
	 * the stage with its light, places, physics, rules and first rider (350), and
	 * a worker's share of it (190), which shapes the bodies. */
	"new: first ride": 750 * KB,
	/** The same with every creature and rider, each fetched when it is needed. */
	"new: everything": 1.6 * KB * KB,
};
const SHELL = "index.html";
const GAME = "src/lib/game/index.ts";
/** The game that takes its place, on /game?testMode=1&new until then. */
const NEW_GAME = "src/lib/come-true/index.ts";
const NEW_TESTING = "src/lib/come-true/testing/handle.ts";
/** What Vite calls the worker that shapes bodies. */
const NEW_WORKER = /^_worker_assets\/maker-/;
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

/** A chunk, what it imports, and what it may load later. */
function allOf(entry, seen) {
	if (!manifest[entry] || seen.has(entry)) return seen;
	seen.add(entry);
	const { imports = [], dynamicImports = [] } = manifest[entry];
	for (const next of [...imports, ...dynamicImports]) allOf(next, seen);
	return seen;
}

/**
 * Files of the worker: `now` with what it always needs, or everything. The
 * manifest says nothing of what a worker imports, so this reads its files.
 */
function workerFiles(which, file = workerEntry(), seen = new Set()) {
	if (seen.has(file)) return seen;
	seen.add(file);
	const code = readFileSync(join(DIST, file), "utf8");
	for (const [, name] of code.matchAll(/["'`]\.\/([\w-]+\.js)["'`]/g)) {
		const isBody = /^[a-z]+-/.test(name) && creatures.has(name.split("-")[0]);
		if (which === "now" && isBody) continue;
		workerFiles(which, `assets/${name}`, seen);
	}
	return seen;
}

function workerEntry() {
	const entry = Object.keys(manifest).find((name) => NEW_WORKER.test(name));
	if (!entry) throw new Error("the worker that shapes bodies is gone");
	return manifest[entry].file;
}

function without(chunks, ...others) {
	const known = new Set(others.flatMap((other) => [...other]));
	return new Set([...chunks].filter((chunk) => !known.has(chunk)));
}

const gzippedFiles = (files) =>
	[...files].reduce(
		(sum, file) => sum + gzipSync(readFileSync(join(DIST, file))).length,
		0,
	);
const gzipped = (chunks) =>
	gzippedFiles([...chunks].map((chunk) => manifest[chunk].file));

const shell = chunksOf(SHELL);
const page = chunksOf(PAGE);
const home = chunksOf("src/routes/Home.tsx");
const gameOnly = without(chunksOf(GAME), shell, page);
const bodies = join(DIST, "game", "cast");
const newGame = without(chunksOf(NEW_GAME), shell, page);
const newEverything = without(
	allOf(NEW_GAME, new Set([...shell, ...page])),
	shell,
	page,
);
/** Whoever is a chunk of its own in the new game's bodies. */
const creatures = new Set(
	[...newEverything]
		.filter((name) => name.includes("/made/bodies/"))
		.map((name) => manifest[name].name),
);

const sizes = {
	home: gzipped(new Set([...shell, ...home])),
	game: gzipped(gameOnly),
	page: gzipped(without(page, shell, home)),
	bodies: readdirSync(bodies).reduce(
		(sum, file) => sum + statSync(join(bodies, file)).size,
		0,
	),
	"new: first ride": gzipped(newGame) + gzippedFiles(workerFiles("now")),
	"new: everything":
		gzipped(newEverything) + gzippedFiles(workerFiles("everything")),
};

const problems = [];
for (const [name, limit] of Object.entries(LIMITS)) {
	const size = sizes[name];
	const over = size > limit;
	console.log(
		`${name.padEnd(17)}${(size / KB).toFixed(0).padStart(6)} KB of ${(limit / KB).toFixed(0)} KB${over ? "  OVER" : ""}`,
	);
	if (over) problems.push(`${name} is over its limit`);
}
for (const entry of [SHELL, PAGE, ...OTHER_PAGES]) {
	const leaked = [...chunksOf(entry)].filter(
		(chunk) => gameOnly.has(chunk) || newGame.has(chunk),
	);
	if (leaked.length) problems.push(`${entry} loads ${leaked.join(", ")}`);
}
for (const testing of [TESTING, NEW_TESTING]) {
	for (const entry of [GAME, NEW_GAME, PAGE]) {
		if (chunksOf(entry).has(testing))
			problems.push(`${entry} loads ${testing}`);
	}
	if (!manifest[testing]?.isDynamicEntry) {
		problems.push(`${testing} is not a chunk of its own any more`);
	}
}
if (problems.length) {
	console.error(problems.join("\n"));
	process.exit(1);
}
