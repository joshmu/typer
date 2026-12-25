#!/usr/bin/env node
/**
 * Says whether a commit is the one that the live site serves, and whether the
 * command that would roll it back can reach the project. It only reads.
 *
 *   live.mjs             is the head of main live?
 *   live.mjs <commit>    is this commit live?
 *
 * Needs `gh` and `vercel`, logged in, and a build of that commit served by
 * `typer.mjs up --built`, to compare file by file with what is live. Prints
 * JSON, keeps it as evidence, and exits 1 unless everything agrees.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	proof,
	ROOT,
	runningServer,
	sourcesOf,
} from "../../verify-typer-site/scripts/typer.mjs";

const SITE = "https://typer.joshmu.dev";
/** The Vercel team of the site. Its id works where its name may be refused. */
const SCOPE = "team_jeRE1OMgJlBepc8N5i9mhpnv";

const run = (command, ...args) =>
	execFileSync(command, args, {
		cwd: ROOT,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	}).trim();
const github = (path) =>
	JSON.parse(run("gh", "api", `repos/{owner}/{repo}/${path}`));

/** Names the content of a commit's sources: equal names, equal files. */
function sources(commit) {
	try {
		return sourcesOf(commit);
	} catch {
		throw new Error(`git doesn't know ${commit}; run git fetch origin`);
	}
}

/** Why a rollback to this deployment would be refused, or null. Only lists. */
function rollbackFault(deployment) {
	try {
		// Away from the checkout, whose own link to a project must not count
		const list = execFileSync(
			"vercel",
			["ls", "typer", "--environment", "production", "--scope", SCOPE],
			{
				cwd: tmpdir(),
				encoding: "utf8",
				stdio: ["ignore", "pipe", "pipe"],
				timeout: 60_000,
			},
		);
		const { host } = new URL(deployment);
		return list.includes(host) ? null : `vercel doesn't list ${host}`;
	} catch (error) {
		const said = String(error.stderr ?? "").match(/^Error.*/m)?.[0];
		return `vercel ls failed: ${said ?? error.message}`;
	}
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

let build = null;
try {
	build = runningServer();
} catch (error) {
	problems.push(`no build to compare with: ${error.message}`);
}
let files = null;
if (build && build.mode !== "built") {
	problems.push("no build to compare with; run typer.mjs down, up --built");
} else if (build && build.sources !== sources(commit)) {
	problems.push(
		"the build served here was not made from that commit's sources",
	);
} else if (build) {
	files = await compareFiles(build.url);
	const other = files.filter(({ same }) => !same).map(({ path }) => path);
	if (other.length > 0) {
		problems.push(`live differs from a build of this commit: ${other}`);
	}
}

const address = (deployment) =>
	github(`deployments/${deployment.id}/statuses`)[0]?.environment_url;
const before = address(previous);
const cannotRollBack = rollbackFault(before);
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
		sameSources: sources(commit) === sources(previous.sha),
		rollback: `vercel rollback ${before} --scope ${SCOPE}`,
		canRollBack: cannotRollBack ?? true,
	},
};
const text = JSON.stringify(report, null, 2);
console.log(text);
writeFileSync(join(proof("live-commit"), `${commit.slice(0, 7)}.json`), text);
if (problems.length > 0 || cannotRollBack) process.exitCode = 1;
