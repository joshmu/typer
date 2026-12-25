#!/usr/bin/env node
/**
 * Starts, checks and stops one Typer server for this checkout, for the
 * verification skills. Run it from anywhere; it works on the checkout it is in.
 *
 *   typer.mjs up [--port N] [--built]   start, wait until typing works
 *   typer.mjs doctor                    is that server worth driving? read-only
 *   typer.mjs down                      stop it; the evidence stays
 *   typer.mjs proof <feature>           make and print the evidence folder
 *
 * `up`, `doctor` and `down` print JSON; `proof` prints a path. A failure says
 * what is wrong on stderr and exits 1.
 */
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	openSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { homedir, tmpdir } from "node:os";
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
const LOG = join(tmpdir(), `${NAME}.log`);
const BUILD = join(tmpdir(), `${NAME}-build`);

/** Files a running server has read once, so a change to them needs a restart. */
const CONFIG = ["package.json", "pnpm-lock.yaml", "vite.config.ts"];
/** All that the built site is made from. */
export const SOURCES = [...CONFIG, "index.html", "public", "src"];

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
const isOurs = (state) =>
	Boolean(state.pid) && startedAt(state.pid) === state.started;

function fingerprint(paths) {
	const hash = createHash("sha256");
	const files = git("ls-files", "-co", "--exclude-standard", "--", ...paths);
	for (const file of files.split("\n")) {
		const path = join(ROOT, file);
		if (existsSync(path)) hash.update(file).update(readFileSync(path));
	}
	return hash.digest("hex").slice(0, 16);
}

const checkout = () => ({
	checkout: ROOT,
	commit: git("rev-parse", "HEAD"),
	uncommitted: git("--no-optional-locks", "status", "--porcelain") !== "",
});

/** What `up` wrote about the running server, or null. */
export function readState() {
	return existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : null;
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
	const browser = await chromium.launch();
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

/** Stops the server and its children: it leads a process group of its own. */
async function stop(state) {
	if (!isOurs(state)) return false;
	process.kill(-state.pid, "SIGTERM");
	for (let i = 0; i < 50 && isOurs(state); i++) await pause(100);
	if (isOurs(state)) process.kill(-state.pid, "SIGKILL");
	return true;
}

function removeScratch() {
	for (const path of [STATE, LOG, BUILD]) {
		rmSync(path, { recursive: true, force: true });
	}
}

async function up({ port: wanted, built }) {
	const running = readState();
	if (running && (isOurs(running) || startedAt(running.starter ?? 0))) {
		throw new Error(
			`already up for this checkout at ${running.url ?? "(starting)"}; run doctor to check it, or down first`,
		);
	}
	if (!existsSync(VITE)) throw new Error("no node_modules; run pnpm install");
	removeScratch();
	// "wx" fails if another `up` got here first
	writeFileSync(STATE, JSON.stringify({ starter: process.pid }), {
		flag: "wx",
	});

	let state;
	try {
		const port = await freePort(wanted ? Number(wanted) : 0);
		const log = openSync(LOG, "a");
		const mode = built ? "built" : "dev";
		const files = fingerprint(built ? SOURCES : CONFIG);
		if (built) {
			execFileSync(
				process.execPath,
				[VITE, "build", "--outDir", BUILD, "--emptyOutDir"],
				{ cwd: ROOT, stdio: ["ignore", log, log] },
			);
		}
		const server = spawn(
			process.execPath,
			[
				VITE,
				...(built ? ["preview", "--outDir", BUILD] : []),
				...["--host", HOST, "--port", String(port), "--strictPort"],
			],
			{ cwd: ROOT, detached: true, stdio: ["ignore", log, log] },
		);
		server.unref();
		state = {
			url: `http://${HOST}:${port}`,
			port,
			pid: server.pid,
			started: startedAt(server.pid),
			mode,
			...checkout(),
			files,
			log: LOG,
		};
		writeFileSync(STATE, JSON.stringify(state, null, 2));

		const deadline = Date.now() + 120_000;
		while (!(await fetch(state.url).catch(() => null))?.ok) {
			if (!isOurs(state)) throw new Error("the server stopped by itself");
			if (Date.now() > deadline) throw new Error("no answer in two minutes");
			await pause(250);
		}
		await typeOneKey(state.url, 120_000);
		return state;
	} catch (cause) {
		const log = existsSync(LOG) ? readFileSync(LOG, "utf8").slice(-2000) : "";
		if (state) await stop(state);
		removeScratch();
		throw new Error(`did not start: ${cause.message}\n${log}`);
	}
}

/** Whether the page on that port is built from this checkout's files. */
async function servesThisCheckout(state) {
	if (state.mode === "built") {
		const page = await fetch(state.url).then((r) => r.text());
		return page === readFileSync(join(BUILD, "index.html"), "utf8");
	}
	// Vite refuses files outside the checkout it serves
	const own = await fetch(`${state.url}/@fs${ROOT}/package.json?raw`);
	return own.ok;
}

async function doctor() {
	const state = readState();
	if (!state?.pid) throw new Error("nothing is up for this checkout; run up");
	const problems = [];
	const check = async (problem, passes) => {
		try {
			if (await passes()) return;
			problems.push(problem);
		} catch (cause) {
			problems.push(`${problem}: ${cause.message.split("\n")[0]}`);
		}
	};

	await check(`pid ${state.pid} is gone, or is another program now`, () =>
		isOurs(state),
	);
	await check(`port ${state.port} is not held by pid ${state.pid}`, () =>
		ask("lsof", "-nP", `-iTCP:${state.port}`, "-sTCP:LISTEN", "-t")
			.split("\n")
			.includes(String(state.pid)),
	);
	await check("the page does not come from this checkout", () =>
		servesThisCheckout(state),
	);
	await check(
		state.mode === "built"
			? "the source has changed since the build; run down, then up --built"
			: "packages or the Vite config have changed; run down, then up",
		() =>
			state.files === fingerprint(state.mode === "built" ? SOURCES : CONFIG),
	);
	await check("the typing view does not answer a key", async () => {
		await typeOneKey(state.url, 30_000);
		return true;
	});
	// A dev server follows the files, so its commit is the one checked out now.
	const commit = state.mode === "built" ? {} : checkout();
	return { ok: problems.length === 0, problems, ...state, ...commit };
}

async function down() {
	const state = readState();
	const stopped = state ? await stop(state) : false;
	removeScratch();
	return { stopped, pid: state?.pid ?? null };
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
		options: { port: { type: "string" }, built: { type: "boolean" } },
	});
	const [command, feature] = positionals;
	if (command === "proof") return console.log(proof(feature));
	const run = { up: () => up(values), doctor, down }[command];
	if (!run) throw new Error("usage: typer.mjs up | doctor | down | proof");
	const report = await run();
	console.log(JSON.stringify(report, null, 2));
	if (report.ok === false) {
		console.error(report.problems.join("\n"));
		process.exitCode = 1;
	}
}

if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
	main().catch((error) => {
		console.error(error.message);
		process.exitCode = 1;
	});
}
