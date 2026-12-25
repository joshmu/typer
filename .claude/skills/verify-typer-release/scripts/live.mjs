#!/usr/bin/env node
/**
 * Says whether a commit is the one that the live site serves. It only reads.
 *
 *   live.mjs             is the head of main live?
 *   live.mjs <commit>    is this commit live?
 *
 * Needs `gh`, logged in, and a build of that commit served by
 * `typer.mjs up --built`, to compare file by file with what is live. Prints
 * JSON, keeps it as evidence, and exits 1 unless everything agrees.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
	proof,
	ROOT,
	readState,
	SOURCES,
} from "../../verify-typer-site/scripts/typer.mjs";

const SITE = "https://typer.joshmu.dev";

const run = (command, ...args) =>
	execFileSync(command, args, {
		cwd: ROOT,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	}).trim();
const github = (path) =>
	JSON.parse(run("gh", "api", `repos/{owner}/{repo}/${path}`));

/** Whether the site's sources are the same in a commit and another, or here. */
function sameSources(commit, other) {
	try {
		const commits = other ? [commit, other] : [commit];
		run("git", "diff", "--quiet", ...commits, "--", ...SOURCES);
	} catch (error) {
		if (error.status === 1) return false;
		throw new Error(`git doesn't know ${commit}; run git fetch origin`);
	}
	if (other) return true;
	return !run("git", "ls-files", "-o", "--exclude-standard", "--", ...SOURCES);
}

async function read(url) {
	const answer = await fetch(url, { cache: "no-store" });
	if (!answer.ok) throw new Error(`${url} answered ${answer.status}`);
	return Buffer.from(await answer.arrayBuffer());
}

/** The page and every file it names, live and in the local build. */
async function compareFiles(local) {
	const page = await read(SITE);
	const named = String(page).match(/\/assets\/[^"]+/g) ?? [];
	const files = [];
	for (const path of ["/", ...new Set(named)]) {
		const [live, built] = await Promise.all([
			read(SITE + path),
			read(local + path),
		]);
		files.push({ path, same: live.equals(built) });
	}
	return files;
}

const problems = [];
const commit = github(`commits/${process.argv[2] ?? "main"}`).sha;

const status = github(`commits/${commit}/status`).statuses.find(
	({ context }) => context === "Vercel",
);
if (status?.state !== "success") {
	problems.push(
		`the Vercel status of this commit is ${status?.state ?? "missing"}`,
	);
}

const [newest, previous] = github(
	"deployments?environment=Production&per_page=2",
);
if (newest.sha !== commit) {
	problems.push(`the newest production deployment is of ${newest.sha}`);
}

const server = readState();
let files = null;
if (server?.mode !== "built") {
	problems.push("no build to compare with; run typer.mjs up --built");
} else if (!sameSources(commit)) {
	problems.push("the site's sources in this checkout are not that commit's");
} else {
	files = await compareFiles(server.url);
	const other = files.filter(({ same }) => !same).map(({ path }) => path);
	if (other.length > 0) {
		problems.push(`live differs from a build of this commit: ${other}`);
	}
}

const address = (deployment) =>
	github(`deployments/${deployment.id}/statuses`)[0]?.environment_url;
const report = {
	live: problems.length === 0,
	problems,
	site: SITE,
	at: new Date().toISOString(),
	commit,
	status: status && { state: status.state, at: status.created_at },
	files,
	previous: {
		commit: previous.sha,
		// If so, the files alone can't tell the two commits apart
		sameSources: sameSources(commit, previous.sha),
		rollback: `vercel rollback ${address(previous)} --scope joshmu`,
	},
};
const text = JSON.stringify(report, null, 2);
console.log(text);
writeFileSync(join(proof("live-commit"), `${commit.slice(0, 7)}.json`), text);
if (problems.length > 0) process.exitCode = 1;
