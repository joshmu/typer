#!/usr/bin/env node
/**
 * Brings the game from its draft into this repo, and can do it again whenever
 * the draft has changed.
 *
 *   port.mjs <draft>                 write what has changed
 *   port.mjs <draft> --check         only say what would change
 *   port.mjs <draft> --map           where every file of the draft goes
 *   port.mjs <draft> --diff <file>   what has changed in a file of the draft
 *                                    since it was taken by hand
 *   port.mjs <draft> --settle <file> the file here has those changes now
 *
 * <draft> is the folder where all parts of the game stand joined. The draft is
 * only read.
 *
 * It starts at the files here that are written by hand, and brings whatever
 * they import from made/, and what that needs in turn. So to bring one more
 * creature, import it. A made file that nobody asks for any more is removed.
 *
 * What it writes is the same program as the draft: it is compared, statement by
 * statement, before it is written. brought.json keeps the git id of each file as
 * it was written, so that nobody's change to one is ever lost: a made file that
 * is not as it was left stops the run. road/faces holds the shapes of the letters,
 * which the draft keeps as data. rides.json keeps how some rides went in
 * the draft, and a test rides them again here.
 *
 * The plan is in plan.mjs, and the reasons in docs/tech-decisions.md, 14.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { FACES, writeFaces } from "./faces.mjs";
import * as plan from "./plan.mjs";
import { RIDES, writeRides } from "./rides.mjs";
import { firstDifference } from "./same.mjs";
import { layShaders } from "./shader.mjs";
import {
	nodesOf,
	parse,
	reword,
	splice,
	spread,
	wrapComments,
} from "./spread.mjs";

const { HOME, MADE } = plan;
const ROOT = resolve(import.meta.dirname, "../../..");
const NOTES = join(import.meta.dirname, "brought.json");
const HEAD =
	"// Written by scripts/game/port. The next run writes over any change made here.\n";

const read = (file) => readFileSync(file, "utf8");
const here = (path) => join(ROOT, path);
/** The name git has for a file with this in it. */
export const idOf = (text) =>
	createHash("sha1")
		.update(`blob ${Buffer.byteLength(text)}\0${text}`)
		.digest("hex");

export function filesIn(folder) {
	return readdirSync(folder, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map(({ parentPath, name }) => relative(folder, join(parentPath, name)))
		.sort();
}

// ---- names

/** Where a made file goes, from the root of the repo. */
export function madePath(file) {
	const renamed = plan.RENAMED[file];
	const folder = Object.keys(plan.FOLDERS)
		.filter((name) => file.startsWith(`${name}/`))
		.sort((a, b) => b.length - a.length)[0];
	if (!renamed && !folder) throw new Error(`plan.mjs has no place for ${file}`);
	const path = renamed ?? `${plan.FOLDERS[folder]}${file.slice(folder.length)}`;
	return join(MADE, path);
}

const isLeftOut = (file) =>
	Object.keys(plan.LEFT_OUT).some((name) =>
		name.endsWith("/") ? file.startsWith(name) : file === name,
	);

/** The file of the draft that an import in another means. */
function resolveIn(draft, from, path) {
	const [bare] = path.split("?");
	const target = join(draft, dirname(from), bare);
	const found = [target, `${target}.ts`, join(target, "index.ts")].find(
		(file) => existsSync(file) && statSync(file).isFile(),
	);
	if (!found) throw new Error(`${from} imports ${path}, which is not there`);
	return relative(draft, found);
}

/** Every import, export-from and import() of a file, as [node, path]. */
function* importsOf(name, text) {
	for (const [node] of nodesOf(parse(name, text).program)) {
		const { source } = node;
		const isImport =
			source?.type === "Literal" && /^(Import|Export)/.test(node.type);
		if (isImport && source.value.startsWith(".")) yield source;
	}
}

// ---- one file

const FILE_NAME = /(?<=`(?:\.\.\/)*)[\w/-]+(?:\/|\.ts)(?=`)/g;

/** Names of files and folders in a comment, as they are here. */
function inOurWords(comment) {
	for (const [was, is] of plan.REWORDED) comment = comment.replace(was, is);
	return comment.replace(FILE_NAME, (name) => {
		const taken = plan.BY_HAND[name];
		if (taken) return taken;
		const [folder, ...rest] = name.split("/");
		const now = rest.length && plan.FOLDERS[folder];
		return now ? [now, ...rest].join("/") : name;
	});
}

const { in: ASKING, from: ANSWERING, classes: CLASSES } = plan.ASKED_AFTER;
const names = Object.keys(CLASSES).join("|");
const ITS_IMPORT = new RegExp(
	String.raw`import \{ (?:${names}) \} from "[^"]+";`,
	"g",
);
const ASKED = new RegExp(String.raw`([\w.?]+) instanceof (${names})\b`, "g");

/** `body instanceof Hill` becomes `isHill(body)`, and nothing of the hill has to
 * be there to ask. Where a class is used for anything else, its name is missing
 * now, and typecheck says so. */
export function askedAfter(file, text) {
	if (!file.startsWith(ASKING) || !text.match(ASKED)) return text;
	const used = new Set();
	const asked = text.replace(ASKED, (_, who, name) => {
		used.add(CLASSES[name]);
		return `${CLASSES[name]}(${who})`;
	});
	const path = relative(dirname(file), ANSWERING).replace(/\.ts$/, "");
	const imported = `import { ${[...used].sort().join(", ")} } from "./${path}";`;
	let isThere = false;
	return asked.replace(ITS_IMPORT, () => {
		if (isThere) return "";
		isThere = true;
		return imported;
	});
}

function edited(file, text) {
	for (const [was, is] of plan.EDITS[file] ?? []) {
		if (text.split(was).length !== 2) {
			throw new Error(`An edit in plan.mjs no longer fits ${file}:\n${was}`);
		}
		text = text.replace(was, () => is);
	}
	return askedAfter(file, text)
		.replaceAll("\u200b", "")
		.replace(
			/Number\(new URLSearchParams\(location\.search\)\.get\("\w+"\) \?\? ([\d.]+)\)/g,
			"$1",
		);
}

/** The draft's text with the names of this repo in it, and what it imports. */
function renamed(draft, file) {
	const text = edited(file, read(join(draft, file)));
	const made = madePath(file);
	const needs = [];
	const changes = [];
	for (const { value, start, end } of importsOf(file, text)) {
		const target = resolveIn(draft, file, value);
		const taken = plan.BY_HAND[target];
		if (!taken) needs.push(target);
		const goesTo = taken ? join(HOME, taken) : madePath(target);
		const path = relative(dirname(made), goesTo).replace(/\.ts$/, "");
		changes.push([
			start,
			end,
			`"${path.startsWith(".") ? path : `./${path}`}"`,
		]);
	}
	return { text: reword(file, splice(text, changes), inOurWords), needs };
}

/** What a made file is, said at its top or right after its imports, or an error
 * that nobody has said it. */
function checkTop(file, text) {
	if (/^\s*(import [^\n]*\s+)*(\/\*|\/\/)/.test(text)) return;
	throw new Error(`${file} doesn't say at its top what it is`);
}

const biome = (folder, ...args) =>
	execFileSync(
		here("node_modules/.bin/biome"),
		[...args, "--vcs-enabled=false", "--colors=off"],
		{ cwd: folder, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
	);

/** Spreads the files of a folder out as this repo writes its own. */
function layOut(folder, files) {
	writeFileSync(join(folder, "biome.json"), read(here("biome.json")));
	const each = (change) => {
		for (const file of files) {
			const path = join(folder, file);
			writeFileSync(path, change(file, read(path)));
		}
	};
	const format = () => biome(folder, "format", "--write", ".");
	each(spread);
	biome(
		folder,
		...["check", "--write", "--unsafe", "."],
		...["useBlockStatements", "useSingleVarDeclarator"].map(
			(rule) => `--only=style/${rule}`,
		),
	);
	format();
	each(layShaders);
	format();
	// once more, now that the code around the shaders stands where it will
	each(layShaders);
	each(wrapComments);
	biome(folder, "check", "--write", "--linter-enabled=false", ".");
}

// ---- the run

/** Everything the files written by hand ask for, as the draft has it. */
function wanted(draft) {
	const byMade = new Map(
		filesIn(draft)
			.filter((file) => /\.ts$/.test(file) && !plan.BY_HAND[file])
			.filter((file) => !isLeftOut(file))
			.map((file) => [madePath(file), file]),
	);
	const asked = [];
	for (const file of filesIn(here(HOME))) {
		if (!/\.ts$/.test(file) || file.startsWith("made/")) continue;
		for (const { value } of importsOf(file, read(here(join(HOME, file))))) {
			const target = join(HOME, dirname(file), value.split("?")[0]);
			if (!target.startsWith(`${MADE}/`)) continue;
			const source = byMade.get(`${target}.ts`);
			if (!source)
				throw new Error(`${file} asks for ${value}: not in the draft`);
			asked.push(source);
		}
	}
	const files = new Map();
	while (asked.length) {
		const file = asked.pop();
		if (files.has(file)) continue;
		if (isLeftOut(file)) throw new Error(`${file} is left out, but needed`);
		const { text, needs } = renamed(draft, file);
		checkTop(file, text);
		files.set(file, text);
		asked.push(...needs);
	}
	return files;
}

/** The files, laid out and compared, by where they go. */
async function make(files) {
	const folder = mkdtempSync(join(tmpdir(), "typer-port-"));
	try {
		const names = [];
		for (const [file, text] of files) {
			const name = relative(MADE, madePath(file));
			mkdirSync(dirname(join(folder, name)), { recursive: true });
			writeFileSync(join(folder, name), HEAD + text);
			names.push(name);
		}
		layOut(folder, names);
		const made = new Map();
		for (const [file, text] of files) {
			const path = madePath(file);
			const laid = read(join(folder, relative(MADE, path)));
			const apart = await firstDifference(basename(file), text, laid);
			if (apart) {
				throw new Error(
					`${file} would not be the same program:\n${JSON.stringify(apart, null, 1)}`,
				);
			}
			made.set(path, laid);
		}
		return made;
	} finally {
		rmSync(folder, { recursive: true });
	}
}

const notes = existsSync(NOTES)
	? JSON.parse(read(NOTES))
	: { made: {}, byHand: {} };

/** A made file that is not as the last run left it holds somebody's work. */
function refuseTouched() {
	const touched = Object.entries(notes.made)
		.filter(([path]) => existsSync(here(path)))
		.filter(([path, id]) => idOf(read(here(path))) !== id);
	if (!touched.length) return;
	const names = touched.map(([path]) => path).join("\n");
	throw new Error(
		`Somebody has changed these by hand. Change the draft, or take them over in plan.mjs:\n${names}`,
	);
}

const kb = (letters) => `${(letters / 1024).toFixed(1)} KB`;

const sortedEntries = (map) =>
	Object.fromEntries([...map].sort(([a], [b]) => (a < b ? -1 : 1)));

function write(made) {
	const changed = [];
	for (const [path, text] of made) {
		if (existsSync(here(path)) && read(here(path)) === text) continue;
		changed.push(path);
		mkdirSync(dirname(here(path)), { recursive: true });
		writeFileSync(here(path), text);
	}
	const gone = Object.keys(notes.made).filter((path) => !made.has(path));
	for (const path of gone) rmSync(here(path), { force: true });
	notes.made = sortedEntries(
		[...made].map(([path, text]) => [path, idOf(text)]),
	);
	return { changed, gone };
}

function saveNotes() {
	writeFileSync(NOTES, `${JSON.stringify(notes, null, "\t")}\n`);
	biome(ROOT, "format", "--write", NOTES);
}

const git = (args, input) =>
	execFileSync("git", args, { cwd: ROOT, encoding: "utf8", input });

/** Keeps a file of the draft in git, laid out as if it were made, so that a
 * later `--diff` can say what has changed in it. Gives back its git id. */
function keep(draft, file) {
	const folder = mkdtempSync(join(tmpdir(), "typer-port-"));
	try {
		const name = basename(file);
		writeFileSync(join(folder, name), read(join(draft, file)));
		if (name.endsWith(".ts")) layOut(folder, [name]);
		const text = read(join(folder, name));
		return git(["hash-object", "-w", "--stdin"], text).trim();
	} finally {
		rmSync(folder, { recursive: true });
	}
}

const sourceId = (draft, file) => idOf(read(join(draft, file)));

const settle = (draft, file) => {
	notes.byHand[file] = {
		source: sourceId(draft, file),
		laidOut: keep(draft, file),
	};
};

/** Files taken by hand whose source is not what it was when they were taken. */
function movedOn(draft) {
	for (const file of Object.keys(notes.byHand)) {
		if (!plan.BY_HAND[file]) delete notes.byHand[file];
	}
	return Object.keys(plan.BY_HAND).filter((file) => {
		if (!notes.byHand[file]) settle(draft, file);
		return notes.byHand[file].source !== sourceId(draft, file);
	});
}

/** What becomes of a file of the draft. */
function fateOf(file, files) {
	if (plan.BY_HAND[file]) return "by hand";
	if (isLeftOut(file)) return "left out";
	const part = plan.TO_TAKE.find(({ files }) => files.includes(file));
	const now = files.has(file) ? "made" : "not asked for";
	return part ? `${now}, to take: ${part.part}` : now;
}

function map(draft, files) {
	const fates = Map.groupBy(
		filesIn(draft).filter((file) => /\.ts$/.test(file)),
		(file) => fateOf(file, files),
	);
	for (const [fate, members] of [...fates].toSorted()) {
		const sizes = members.map((file) => read(join(draft, file)).length);
		const sum = sizes.reduce((a, b) => a + b, 0);
		console.log(`${fate}: ${members.length} files, ${kb(sum)}`);
		members.forEach((file, i) => {
			console.log(`${kb(sizes[i]).padStart(10)}  ${file}`);
		});
	}
}

async function main() {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: {
			check: { type: "boolean" },
			map: { type: "boolean" },
			diff: { type: "string" },
			settle: { type: "string" },
		},
	});
	if (positionals.length !== 1) throw new Error("say where the draft is");
	const draft = resolve(positionals[0]);
	const files = wanted(draft);
	if (values.map) return map(draft, files);
	if (values.diff) {
		const { laidOut } = notes.byHand[values.diff];
		console.log(git(["diff", laidOut, keep(draft, values.diff)]));
		return;
	}
	if (values.settle) {
		settle(draft, values.settle);
		return saveNotes();
	}
	const moved = movedOn(draft);
	refuseTouched();
	const made = await make(files);
	if (values.check) {
		const stale = [...made]
			.filter(([path, text]) => idOf(text) !== notes.made[path])
			.map(([path]) => path);
		console.log(JSON.stringify({ stale, moved }, null, 2));
		process.exitCode = stale.length || moved.length ? 1 : 0;
		return;
	}
	const { changed, gone } = write(made);
	saveNotes();
	writeFaces(draft);
	biome(ROOT, "format", "--write", ...FACES);
	await writeRides(draft);
	biome(ROOT, "format", "--write", RIDES);
	console.log(
		JSON.stringify({ made: made.size, changed, gone, moved }, null, 2),
	);
}

if (import.meta.main) {
	main().catch((error) => {
		console.error(error.message);
		process.exit(1);
	});
}
