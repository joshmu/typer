/**
 * Fails when the site's downloads outgrow their limits, when a page would load
 * a game that is not its own (Come True is at /game, Horde at /horde), or a
 * player the test handle. Run after a build:
 *
 *   pnpm build && pnpm check:budgets
 *
 * Sizes are gzipped, which is close to what the host sends. A limit is there to
 * be noticed: raise it in the same commit as whatever needs the room.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const DIST = "dist";
const KB = 1024;
const LIMITS = {
	/** What "/" loads before anybody types. */
	home: 90 * KB,
	/** The page around it, with the letters and names that it asks who rides
	 * with, before any of the game is there. */
	page: 20 * KB,
	/** The game, before the first letter of a first ride: three.js, the stage
	 * with its light, places, physics and rules, the heaviest of those who can be
	 * chosen, and a worker's share of all that, which shapes the bodies. The other
	 * riders come while the names are asked for, and nobody waits for them. */
	"first ride": 750 * KB,
	/** The same with every creature and rider, each fetched when it is needed. */
	everything: 1.6 * KB * KB,
	/** All the code of Horde: its page, Babylon.js, and the shaders and words
	 * that come later. Its pictures are files of their own. */
	horde: 610 * KB,
};
/** Recorded sounds, which come beside a ride and are never waited for: they
 * begin once there is something to type, for whoever plays with sound. */
const SOUND_LIMITS = {
	/** What every place needs, the first place, and whoever rides. */
	"first sounds": 500 * KB,
	/** The most that any other place adds. */
	"a place's sounds": 700 * KB,
	"every sound": 6 * KB * KB,
};
const SOUNDS = "src/lib/game/sound/packs.json";
const SHELL = "index.html";
const GAME = "src/lib/game/index.ts";
/** What Vite calls the worker that shapes bodies. */
const NEW_WORKER = /^_worker_assets\/maker-/;
const PAGE = "src/routes/Game.tsx";
/** Whoever can be chosen on a first visit. */
const FIRST_RIDERS = [
	"heroes/vellum",
	"heroes/toll",
	"heroes/holt",
	"people/sprinter",
].map((name) => `src/lib/game/made/bodies/${name}.ts`);
/** What makes a person run. */
const RUNNER = "src/lib/game/made/bodies/rider.ts";
/** Only with ?testMode=1, so no player pays for it. */
const TESTING = "src/lib/game/testing/handle.ts";
const HORDE = "src/lib/horde/render/loop.ts";
const HORDE_PAGE = "src/routes/Horde.tsx";
/** What each engine leaves in its code, however it is cut up. */
const THREE = "__THREE__";
const BABYLON = "BJS - ";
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
 * Files of the worker, without the bodies that are not wanted. The manifest
 * says nothing of what a worker imports, so this reads its files.
 */
function workerFiles(isWanted, file = workerEntry(), seen = new Set()) {
	if (seen.has(file)) return seen;
	seen.add(file);
	const code = readFileSync(join(DIST, file), "utf8");
	for (const [, name] of code.matchAll(/["'`]\.\/([\w-]+\.js)["'`]/g)) {
		const [body] = name.split("-");
		if (bodies.has(body) && !isWanted(body)) continue;
		workerFiles(isWanted, `assets/${name}`, seen);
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
const game = without(chunksOf(GAME), shell, page);
const everything = without(
	allOf(GAME, new Set([...shell, ...page])),
	shell,
	page,
);
const horde = without(allOf(HORDE_PAGE, allOf(HORDE, new Set(shell))), shell);
const isBody = (chunk) => chunk.includes("/made/bodies/");
const namesOf = (chunks) =>
	new Set([...chunks].filter(isBody).map((chunk) => manifest[chunk].name));
/** Whoever is a chunk of its own. */
const bodies = namesOf(everything);

/** All that a ride with this one needs, in the page and in the worker. */
function rideWith(rider) {
	const needed = [rider, RUNNER].filter((chunk) => manifest[chunk]);
	const chunks = without(
		needed.reduce((seen, chunk) => chunksOf(chunk, seen), new Set(game)),
		shell,
		page,
	);
	const here = namesOf(chunks);
	return gzipped(chunks) + gzippedFiles(workerFiles((body) => here.has(body)));
}

const sizes = {
	home: gzipped(new Set([...shell, ...home])),
	page: gzipped(without(page, shell, home)),
	"first ride": Math.max(...FIRST_RIDERS.map(rideWith)),
	everything: gzipped(everything) + gzippedFiles(workerFiles(() => true)),
	horde: gzipped(horde),
};

const packs = Object.entries(JSON.parse(readFileSync(SOUNDS, "utf8")));
const heard = new Map(
	packs.map(([name, files]) => [
		name,
		files.reduce((sum, { bytes }) => sum + bytes, 0),
	]),
);
const everySound = [...heard.values()].reduce((sum, bytes) => sum + bytes, 0);
const heardOf = (names) =>
	Math.max(0, ...names.map((name) => heard.get(name) ?? 0));
const riders = [...heard.keys()].filter((name) => name.startsWith("hero "));
const soundSizes = {
	"first sounds": heardOf(["all"]) + heardOf(["field"]) + heardOf(riders),
	"a place's sounds": Math.max(
		0,
		...[...heard].filter(([name]) => name !== "all").map(([, bytes]) => bytes),
	),
	"every sound": everySound,
};

const problems = [];
const limits = { ...LIMITS, ...SOUND_LIMITS };
Object.assign(sizes, soundSizes);
for (const [name, limit] of Object.entries(limits)) {
	const size = sizes[name];
	const over = size > limit;
	console.log(
		`${name.padEnd(17)}${(size / KB).toFixed(0).padStart(6)} KB of ${(limit / KB).toFixed(0)} KB${over ? "  OVER" : ""}`,
	);
	if (over) problems.push(`${name} is over its limit`);
}
for (const rider of FIRST_RIDERS) {
	if (!manifest[rider]) problems.push(`${rider} is not a chunk of its own`);
}
for (const entry of [SHELL, PAGE, HORDE_PAGE, ...OTHER_PAGES]) {
	const leaked = [...chunksOf(entry)].filter(
		(chunk) => game.has(chunk) || chunk === HORDE,
	);
	if (leaked.length) problems.push(`${entry} loads ${leaked.join(", ")}`);
}
const has = (mark) => (chunk) =>
	readFileSync(join(DIST, manifest[chunk].file), "utf8").includes(mark);
for (const [who, chunks, engine, mark] of [
	["Come True", [...page, ...everything], "Babylon.js", BABYLON],
	["Horde", [...horde], "three.js", THREE],
	...[SHELL, HORDE_PAGE, ...OTHER_PAGES].map((entry) => [
		entry,
		[...chunksOf(entry)],
		"Babylon.js",
		BABYLON,
	]),
]) {
	if (chunks.some(has(mark))) problems.push(`${who} loads ${engine}`);
}
// a small part of an engine may not carry its mark
const site = OTHER_PAGES.reduce(
	(seen, name) => allOf(name, seen),
	new Set(shell),
);
const shared = without([...page, ...everything], shell, site);
const both = [...shared].filter((chunk) => horde.has(chunk));
if (both.length) problems.push(`both games load ${both.join(", ")}`);
// so that a mark that has changed doesn't pass for an engine that is not there
if (![...horde].some(has(BABYLON)) || ![...everything].some(has(THREE))) {
	problems.push("the engines can't be told apart any more");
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
