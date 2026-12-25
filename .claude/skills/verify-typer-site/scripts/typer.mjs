#!/usr/bin/env node
/**
 * Starts, checks and stops one Typer server for this checkout, for the
 * verification skills. Run it from anywhere; it works on the checkout it is in.
 *
 *   typer.mjs up [--port N] [--built] [--as NAME]   start, wait until typing works
 *   typer.mjs doctor                    is that server worth driving? read-only
 *   typer.mjs down [--as NAME] [--force]   stop it; the evidence stays
 *   typer.mjs proof <feature>           make and print the evidence folder
 *
 * A server belongs to the NAME it was started with, or without one to the
 * terminal, or else to a name that `up` makes up and prints. `down` stops
 * somebody else's only with --force.
 *
 * `up`, `doctor` and `down` print JSON; `proof` prints a path. A failure says
 * what is wrong on stderr and exits 1.
 */
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import {
	closeSync,
	existsSync,
	fstatSync,
	mkdirSync,
	mkdtempSync,
	openSync,
	readFileSync,
	realpathSync,
	rmSync,
	statSync,
	writeSync,
} from "node:fs";
import { createServer } from "node:net";
import { homedir, tmpdir, userInfo } from "node:os";
import { basename, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

/** The checkout this script belongs to. */
export const ROOT = realpathSync(
	fileURLToPath(new URL("../../../../", import.meta.url)),
).replace(/\/$/, "");

const HOST = "127.0.0.1";
const VITE = join(ROOT, "node_modules/vite/bin/vite.js");
const NAME = `typer-verify-${basename(ROOT)}-${createHash("sha256").update(ROOT).digest("hex").slice(0, 8)}`;
const STATE = join(tmpdir(), `${NAME}.json`);

/** All that the site is made from. Its tests are left out. */
const SOURCES = [
	...["package.json", "pnpm-lock.yaml", "vite.config.ts", "tsconfig.json"],
	...["index.html", "public", "src"],
];
const isTest = (path) => /\.test\.tsx?$/.test(path);

const git = (...args) =>
	execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();

/** Output of a command that may fail, such as `ps` for a pid that is gone. */
function ask(command, ...args) {
	try {
		return execFileSync(command, args, {
			encoding: "utf8",
			stdio: ["ignore", "pipe", "ignore"],
		}).trim();
	} catch {
		return "";
	}
}

/** When a process started. With the pid it names one process for good. */
const startedAt = (pid) => ask("ps", "-o", "lstart=", "-p", String(pid));
const isAlive = (one) =>
	Boolean(one?.pid) && startedAt(one.pid) === one.started;

const digest = (lines) =>
	createHash("sha256").update(lines.join("\n")).digest("hex").slice(0, 16);

/** The site's sources in this checkout, as they are now. */
function sourceFiles() {
	const listed = git("ls-files", "-co", "--exclude-standard", "--", ...SOURCES);
	return listed
		.split("\n")
		.filter((path) => !isTest(path) && existsSync(join(ROOT, path)))
		.toSorted()
		.map((path) => ({ path, touched: statSync(join(ROOT, path)).ctimeMs }));
}

/**
 * Names the state of the sources. An edit that is taken back leaves another
 * mark: the server may have read the file in between.
 */
const sourceMark = () =>
	digest(sourceFiles().map(({ path, touched }) => `${path} ${touched}`));

/**
 * Names the content of the site's sources, in a commit or as they are here.
 * Equal names mean equal files.
 */
export function sourcesOf(commit) {
	if (commit) {
		const tree = git("ls-tree", "-r", commit, "--", ...SOURCES).split("\n");
		const files = tree.map((line) => line.match(/ (\w+)\t(.+)$/).slice(1));
		return digest(
			files
				.filter(([, path]) => !isTest(path))
				.map(([hash, path]) => `${path} ${hash}`)
				.toSorted(),
		);
	}
	const paths = sourceFiles().map(({ path }) => path);
	const hashes = git("hash-object", "--", ...paths).split("\n");
	return digest(paths.map((path, i) => `${path} ${hashes[i]}`).toSorted());
}

/** Says which sources changed since `up` read them; empty if none did. */
function changedSources(state) {
	if (state.mark === sourceMark()) return "";
	const since = Date.parse(state.at);
	const changed = sourceFiles().filter(({ touched }) => touched > since);
	const names = changed.slice(0, 3).map(({ path }) => path);
	const what = names.join(", ") || "some are gone";
	const up = state.mode === "built" ? "up --built" : "up";
	return `the sources have changed since \`up\` (${what}), and the server may still serve the old ones; run down, then ${up}`;
}

const checkout = () => ({
	commit: git("rev-parse", "HEAD"),
	uncommitted: git("--no-optional-locks", "status", "--porcelain") !== "",
});

/** What `up` wrote about its server, or null. */
export function readState() {
	try {
		return JSON.parse(readFileSync(STATE, "utf8"));
	} catch (error) {
		if (error.code === "ENOENT") return null;
		throw error;
	}
}

/** Who started a server, and when, for a person to read. */
const whose = ({ as, by, at }) =>
	`started by ${by} as "${as}" at ${new Date(at).toLocaleString("sv")}`;

/** The name to go by: the one given, or the terminal, or none. */
function ownName(given) {
	const terminal = ask("ps", "-o", "tty=", "-p", String(process.pid));
	return given ?? (/\d/.test(terminal) ? terminal : null);
}

/** The server of this checkout, up and usable. Throws if there is none. */
export function runningServer() {
	const state = readState();
	if (!state) {
		throw new Error("nothing is up for this checkout; run typer.mjs up");
	}
	if (!state.ready) {
		throw new Error(
			isAlive(state.starter)
				? "the server is still starting; wait for typer.mjs up to end"
				: "`up` was cut short; run typer.mjs down, then up",
		);
	}
	if (!isAlive(state.server)) {
		throw new Error("the server is gone; run typer.mjs down, then up");
	}
	return state;
}

/**
 * The server that a run is about to drive, with the commit checked out now.
 * Throws if there is none, or if it may not serve what the files say.
 */
export function startRun() {
	const state = runningServer();
	const changed = changedSources(state);
	if (changed) throw new Error(changed);
	return { ...state, ...checkout() };
}

/** What changed under a run since `startRun`, for its report. */
export function endRun(run) {
	const { commit, uncommitted } = checkout();
	const changed = changedSources(run);
	return {
		commit: run.commit,
		uncommitted: run.uncommitted,
		...(commit !== run.commit && { commitAtTheEnd: commit }),
		...(uncommitted !== run.uncommitted && {
			uncommittedAtTheEnd: uncommitted,
		}),
		...(changed && { changed }),
	};
}

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** Port `wanted`, or any free one for 0. */
function freePort(wanted) {
	return new Promise((found, failed) => {
		const server = createServer();
		server.once("error", () =>
			failed(new Error(`port ${wanted} is taken; leave --port out`)),
		);
		server.listen(wanted, HOST, () => {
			const { port } = server.address();
			server.close(() => found(port));
		});
	});
}

/**
 * Opens the typing view in a fresh browser profile and types its first letter.
 * Throws unless that letter is marked as typed correctly.
 */
async function typeOneKey(url, timeout) {
	const { chromium } = await import("@playwright/test");
	// `up` cleans up by itself when it is interrupted
	const browser = await chromium.launch({
		handleSIGINT: false,
		handleSIGTERM: false,
		handleSIGHUP: false,
	});
	try {
		const page = await browser.newPage();
		page.setDefaultTimeout(timeout);
		await page.goto(url);
		await page.locator('[data-testid="typing-test"]:focus').waitFor();
		const letter = page.locator('[data-word-active="true"] > span').first();
		await page.keyboard.press((await letter.textContent()) ?? "");
		await page
			.locator('[data-testid="text-display"] .text-correct')
			.first()
			.waitFor();
	} finally {
		await browser.close();
	}
}

/** Stops a process that leads a group of its own, and its children. */
async function stop(leader) {
	if (!isAlive(leader)) return false;
	process.kill(-leader.pid, "SIGTERM");
	for (let i = 0; i < 50 && isAlive(leader); i++) await pause(100);
	if (isAlive(leader)) process.kill(-leader.pid, "SIGKILL");
	return true;
}

/** Deletes the state file, unless another `up` has made a new one since. */
function removeState(inode) {
	const now = statSync(STATE, { throwIfNoEntry: false });
	if (now?.ino === inode) rmSync(STATE);
}

/** Why the server ended by itself, in plain words if the reason is known. */
function whyItEnded(log) {
	const other = log.match(
		/another Vite (\w+) process for this project(?: at (\S+))? \(PID (\d+)\)/,
	);
	if (!other) return `the server stopped by itself\n${log.slice(-2000)}`;
	const [, kind, url, pid] = other;
	return [
		`somebody's \`pnpm ${kind}\` already runs in this checkout: pid ${pid}${url ? `, ${url}` : ""}, since ${startedAt(pid)}. This script didn't start it.`,
		`Vite allows only one ${kind} server per checkout. Leave that one alone unless it is yours.`,
		`Use \`${kind === "dev" ? "up --built" : "up"}\`, or a worktree of your own.`,
	].join("\n");
}

async function up({ port: wanted, built, as }) {
	if (!existsSync(VITE)) throw new Error("no node_modules; run pnpm install");
	const before = statSync(STATE, { throwIfNoEntry: false })?.ino;
	const running = readState();
	if (isAlive(running?.server) || isAlive(running?.starter)) {
		throw new Error(
			`already up for this checkout at ${running.url ?? "(starting)"}, ${whose(running)}; run doctor to check it, or down first`,
		);
	}
	if (running) {
		removeState(before);
		rmSync(running.scratch, { recursive: true, force: true });
	}

	// "wx" fails if another `up` got here first. From here on the state is
	// written through this handle, so it can never land in a later file.
	const handle = openSync(STATE, "wx");
	const { ino } = fstatSync(handle);
	const scratch = mkdtempSync(join(tmpdir(), `${NAME}-`));
	const session = process.env.CLAUDE_CODE_SESSION_ID;
	const state = {
		as: ownName(as) ?? randomBytes(3).toString("hex"),
		by: userInfo().username + (session ? `, session ${session}` : ""),
		at: new Date().toISOString(),
		starter: { pid: process.pid, started: startedAt(process.pid) },
		scratch,
		checkout: ROOT,
		mode: built ? "built" : "dev",
	};
	const save = (more) => {
		Object.assign(state, more);
		writeSync(handle, JSON.stringify(state, null, 2), 0);
	};
	save();

	// Ends when `down` takes the state file away, or on Ctrl+C
	let watch;
	const interrupted = new Promise((_, reject) => {
		watch = setInterval(() => {
			if (statSync(STATE, { throwIfNoEntry: false })?.ino !== ino) {
				reject(new Error("`down` was called meanwhile"));
			}
		}, 200);
		for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
			process.once(signal, () => reject(new Error(`stopped by ${signal}`)));
		}
	});
	interrupted.catch(() => {});
	const unlessInterrupted = (work) => Promise.race([work, interrupted]);

	const logFile = join(scratch, "log");
	const log = openSync(logFile, "a");
	const vite = (...args) => {
		const child = spawn(process.execPath, [VITE, ...args], {
			cwd: ROOT,
			detached: true,
			stdio: ["ignore", log, log],
		});
		return { pid: child.pid, started: startedAt(child.pid), child };
	};
	let build;
	let server;
	try {
		save({ mark: sourceMark(), sources: sourcesOf(), ...checkout() });
		const out = join(scratch, "build");
		if (built) {
			build = vite("build", "--outDir", out, "--emptyOutDir");
			const code = await unlessInterrupted(
				new Promise((done) => build.child.once("close", done)),
			);
			if (code !== 0) {
				throw new Error(
					`the build failed\n${readFileSync(logFile, "utf8").slice(-2000)}`,
				);
			}
			if (changedSources(state)) {
				throw new Error("the sources changed during the build; run up again");
			}
		}
		const port = await freePort(wanted ? Number(wanted) : 0);
		const { child, ...ids } = vite(
			...(built ? ["preview", "--outDir", out] : []),
			...["--host", HOST, "--port", String(port), "--strictPort"],
		);
		server = ids;
		child.unref();
		save({ url: `http://${HOST}:${port}`, port, server, log: logFile });

		const deadline = Date.now() + 120_000;
		while (!(await fetch(state.url).catch(() => null))?.ok) {
			if (!isAlive(server)) {
				throw new Error(whyItEnded(readFileSync(logFile, "utf8")));
			}
			if (Date.now() > deadline) throw new Error("no answer in two minutes");
			await unlessInterrupted(pause(250));
		}
		await unlessInterrupted(typeOneKey(state.url, 120_000));
		save({ ready: true });
		return { ...state, stop: `typer.mjs down --as ${state.as}` };
	} catch (cause) {
		await stop(build);
		await stop(server);
		removeState(ino);
		rmSync(scratch, { recursive: true, force: true });
		throw new Error(`did not start: ${cause.message}`);
	} finally {
		clearInterval(watch);
		closeSync(handle);
	}
}

/** Whether the page on that port is built from this checkout's files. */
async function servesThisCheckout(state) {
	if (state.mode === "built") {
		const page = await fetch(state.url).then((r) => r.text());
		return (
			page === readFileSync(join(state.scratch, "build/index.html"), "utf8")
		);
	}
	// Vite refuses files outside the checkout it serves
	const own = await fetch(`${state.url}/@fs${ROOT}/package.json?raw`);
	return own.ok;
}

async function doctor() {
	const state = readState();
	if (!state) throw new Error("nothing is up for this checkout; run up");
	const { pid } = state.server ?? {};
	const problems = [];
	const check = async (problem, passes) => {
		try {
			if (await passes()) return;
			problems.push(problem);
		} catch (cause) {
			problems.push(`${problem}: ${cause.message.split("\n")[0]}`);
		}
	};

	if (!state.ready) problems.push("`up` has not ended, or was cut short");
	await check(`pid ${pid} is gone, or is another program now`, () =>
		isAlive(state.server),
	);
	await check(`port ${state.port} is not held by pid ${pid}`, () =>
		ask("lsof", "-nP", `-iTCP:${state.port}`, "-sTCP:LISTEN", "-t")
			.split("\n")
			.includes(String(pid)),
	);
	await check("the page does not come from this checkout", () =>
		servesThisCheckout(state),
	);
	const changed = changedSources(state);
	if (changed) problems.push(changed);
	await check("the typing view does not answer a key", async () => {
		await typeOneKey(state.url, 30_000);
		return true;
	});
	return { ok: problems.length === 0, problems, ...state, ...checkout() };
}

async function down({ as, force }) {
	const inode = statSync(STATE, { throwIfNoEntry: false })?.ino;
	const state = readState();
	if (!state) return { stopped: false, pid: null };
	const starting = !state.ready && isAlive(state.starter);
	const runs = starting || isAlive(state.server);
	if (runs && !force && ownName(as) !== state.as) {
		throw new Error(
			[
				`not stopped: this server was ${whose(state)}.`,
				`If that was you, run: typer.mjs down --as ${state.as}`,
				"If it was somebody else, leave it to them; down --force stops it anyway.",
			].join("\n"),
		);
	}
	// A starting `up` sees that its file is gone, and stops what it started
	removeState(inode);
	for (let i = 0; i < 150 && starting && isAlive(state.starter); i++) {
		await pause(100);
	}
	await stop(state.server);
	rmSync(state.scratch, { recursive: true, force: true });
	return { stopped: runs, pid: state.server?.pid ?? null };
}

/**
 * Makes the evidence folder of a feature: under $TYPER_PROOF, or by default
 * under a folder named after the branch. Never in the checkout, which may be
 * deleted with its worktree.
 */
export function proof(feature) {
	if (!/^[a-z0-9][a-z0-9-]*$/.test(feature ?? "")) {
		throw new Error("name the feature in lower case, as in: proof typing");
	}
	const branch = git("branch", "--show-current") || git("rev-parse", "HEAD");
	const base = process.env.TYPER_PROOF
		? resolve(process.env.TYPER_PROOF)
		: join(
				homedir(),
				"code/artifacts/recordings",
				branch.replaceAll(/[^A-Za-z0-9]+/g, "-"),
			);
	if (!relative(ROOT, base).startsWith("..")) {
		throw new Error("TYPER_PROOF is inside the checkout; choose another place");
	}
	const folder = join(base, feature);
	mkdirSync(folder, { recursive: true });
	return folder;
}

async function main() {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: {
			port: { type: "string" },
			built: { type: "boolean" },
			as: { type: "string" },
			force: { type: "boolean" },
		},
	});
	const [command, feature] = positionals;
	if (command === "proof") return console.log(proof(feature));
	const run = { up, doctor, down }[command];
	if (!run) throw new Error("usage: typer.mjs up | doctor | down | proof");
	const report = await run(values);
	console.log(JSON.stringify(report, null, 2));
	if (report.ok === false) {
		console.error(report.problems.join("\n"));
		process.exitCode = 1;
	}
}

if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
	main().catch((error) => {
		console.error(error.message);
		// Not only the code: an interrupted `up` may still hold a browser open
		process.exit(1);
	});
}
