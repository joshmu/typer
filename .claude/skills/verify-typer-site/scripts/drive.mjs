#!/usr/bin/env node
/**
 * Runs the steps written in a feature file against the running app, in a real
 * browser with real keys, and keeps the evidence.
 *
 *   drive.mjs typing-test                    every step of features/typing-test.md
 *   drive.mjs typing-test --step "Zen"       the steps whose name starts with "Zen"
 *   drive.mjs path/to/feature.md             a feature file of another skill
 *   drive.mjs - < steps.js                   steps of your own, from stdin
 *   drive.mjs <feature> --url https://...    a deployed site, with nothing stubbed
 *
 * A step is a bullet that opens with a bold name, with a `js` block under it.
 * Each step gets a fresh browser profile and these names:
 *
 *   page, context, expect   Playwright's own; page.goto("/") knows the address
 *   text()                  the text in the typing view, as shown
 *   type(keys)              presses the keys one by one, as a fast typist
 *   rows(store)             the rows of a store in the browser's database
 *   oldDatabase(n, stores)  makes the database as schema version n left it;
 *                           call it before the app is opened
 *   shot(name)              a screenshot and the page as a screen reader has it
 *   note(name, value)       puts a value in the report
 *
 * It prints a line per step and exits 1 if one failed. An error in the
 * browser's console fails its step.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { expect as baseExpect, chromium } from "@playwright/test";
import { proof, ROOT, readState } from "./typer.mjs";

const DATABASE = "TyperDB";

/** The stores of each earlier schema that a person can still have. */
const OLD_SCHEMAS = {
	1: { results: ["timestamp", "mode", ["mode", "wpm"]] },
	2: {
		results: ["timestamp", "mode", ["mode", "wpm"]],
		bookProgress: ["bookId", "lastAccessedAt"],
		cachedBooks: ["cachedAt"],
	},
	3: {
		results: ["timestamp", "mode", "wpm", ["mode", "wpm"]],
		bookProgress: ["bookId", "lastAccessedAt"],
		cachedBooks: ["cachedAt"],
	},
};

/** Serves the test book of the e2e tests in place of Standard Ebooks. */
async function stubBooks(context) {
	// The fixtures are TypeScript that leaves out ".ts", which Node wants
	registerHooks({
		resolve(name, from, next) {
			const isFixture = from.parentURL?.includes("/e2e/fixtures/");
			return next(
				isFixture && name.startsWith("./") ? `${name}.ts` : name,
				from,
			);
		},
	});
	const stub = await import(join(ROOT, "e2e/fixtures/se-stub.ts"));
	await stub.stubStandardEbooks(context);
}

/** The steps of a feature file: a bold bullet, then its indented js block. */
export function readSteps(markdown) {
	const steps = [];
	let name = null;
	let code = null;
	for (const line of markdown.split("\n")) {
		if (code) {
			if (line.trim() === "```") {
				steps.push({ name, code: code.join("\n") });
				code = null;
				name = null;
			} else code.push(line);
			continue;
		}
		const bullet = line.match(/^- \*\*(.+?)\.?\*\*/);
		if (bullet) name = bullet[1];
		else if (name && line.trim() === "```js") code = [];
	}
	return steps;
}

function readRows([database, store]) {
	return new Promise((resolve, reject) => {
		const open = indexedDB.open(database);
		open.onerror = () => reject(open.error);
		open.onsuccess = () => {
			const db = open.result;
			if (!db.objectStoreNames.contains(store)) {
				db.close();
				return reject(new Error(`no store called ${store}`));
			}
			const all = db.transaction(store).objectStore(store).getAll();
			all.onsuccess = () => {
				db.close();
				resolve(all.result);
			};
		};
	});
}

function writeOldDatabase([database, version, schema, stores]) {
	return new Promise((resolve, reject) => {
		// Dexie keeps its version times ten
		const open = indexedDB.open(database, version * 10);
		open.onerror = () => reject(open.error);
		open.onupgradeneeded = () => {
			for (const [name, indexes] of Object.entries(schema)) {
				const store = open.result.createObjectStore(
					name,
					name === "cachedBooks"
						? { keyPath: "bookId" }
						: { keyPath: "id", autoIncrement: true },
				);
				for (const path of indexes) {
					store.createIndex(
						Array.isArray(path) ? `[${path.join("+")}]` : path,
						path,
						{ unique: path === "bookId" },
					);
				}
				for (const row of stores[name] ?? []) store.add(row);
			}
		};
		open.onsuccess = () => {
			open.result.close();
			resolve();
		};
	});
}

const slug = (name) =>
	name
		.toLowerCase()
		.replaceAll(/[^a-z0-9]+/g, "-")
		.replaceAll(/^-|-$/g, "");

async function runStep(browser, step, { url, live, folder }) {
	const context = await browser.newContext({
		baseURL: url,
		viewport: { width: 1280, height: 800 },
	});
	context.setDefaultTimeout(20_000);
	if (!live) await stubBooks(context);
	await context.tracing.start({ screenshots: true, snapshots: true });
	const page = await context.newPage();

	const id = slug(step.name);
	const report = { step: step.name, ok: true, notes: {}, consoleErrors: [] };
	page.on("console", (message) => {
		if (message.type() === "error") report.consoleErrors.push(message.text());
	});
	page.on("pageerror", (error) => report.consoleErrors.push(String(error)));

	const scope = {
		page,
		context,
		expect: baseExpect.configure({ timeout: 20_000 }),
		text: () => page.getByTestId("text-display").textContent(),
		type: (keys) => page.keyboard.type(keys, { delay: 25 }),
		rows: (store) => page.evaluate(readRows, [DATABASE, store]),
		note: (name, value) => {
			report.notes[name] = value;
		},
		oldDatabase: async (version, stores) => {
			// A picture has the site's storage without starting the app
			await page.goto("/favicon.svg");
			const schema = OLD_SCHEMAS[version];
			await page.evaluate(writeOldDatabase, [
				DATABASE,
				version,
				schema,
				stores,
			]);
		},
		shot: async (name) => {
			const file = join(folder, `${id}-${slug(name)}`);
			await page.screenshot({ path: `${file}.png` });
			writeFileSync(
				`${file}.aria.txt`,
				await page.locator("body").ariaSnapshot(),
			);
		},
	};

	try {
		const AsyncFunction = (async () => {}).constructor;
		await new AsyncFunction(...Object.keys(scope), step.code)(
			...Object.values(scope),
		);
		if (report.consoleErrors.length > 0) {
			throw new Error(`the console has errors: ${report.consoleErrors[0]}`);
		}
	} catch (error) {
		report.ok = false;
		report.error = error.message;
	}
	await scope.shot("end").catch(() => {});
	await context.tracing.stop({ path: join(folder, `${id}.trace.zip`) });
	await context.close();
	return report;
}

async function main() {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: { step: { type: "string" }, url: { type: "string" } },
	});
	const [feature] = positionals;
	if (!feature) throw new Error("name a feature, a .md file, or - for stdin");

	const server = values.url ? null : readState();
	const url = values.url ?? server?.url;
	if (!url)
		throw new Error("nothing is up for this checkout; run typer.mjs up");

	let steps;
	if (feature === "-") {
		steps = [{ name: "stdin", code: readFileSync(0, "utf8") }];
	} else {
		const file = feature.endsWith(".md")
			? feature
			: fileURLToPath(new URL(`../features/${feature}.md`, import.meta.url));
		steps = readSteps(readFileSync(file, "utf8"));
	}
	const wanted = values.step?.toLowerCase();
	if (wanted) {
		steps = steps.filter((s) => s.name.toLowerCase().startsWith(wanted));
	}
	if (steps.length === 0) throw new Error("no such step");

	const name = feature === "-" ? "by-hand" : basename(feature, ".md");
	const folder = proof(name);
	const browser = await chromium.launch();
	const reports = [];
	try {
		for (const step of steps) {
			const report = await runStep(browser, step, {
				url,
				live: Boolean(values.url),
				folder,
			});
			reports.push(report);
			console.log(`${report.ok ? "ok  " : "FAIL"} ${step.name}`);
			if (!report.ok) console.log(report.error.replaceAll(/^/gm, "       "));
		}
	} finally {
		await browser.close();
	}

	const report = {
		feature: name,
		at: new Date().toISOString(),
		url,
		mode: server?.mode ?? "deployed",
		commit: server?.commit,
		uncommitted: server?.uncommitted,
		steps: reports,
	};
	const file = join(
		folder,
		wanted ? `report-${slug(wanted)}.json` : "report.json",
	);
	writeFileSync(file, JSON.stringify(report, null, 2));
	console.log(`evidence: ${folder}`);
	if (reports.some((r) => !r.ok)) process.exitCode = 1;
}

main().catch((error) => {
	console.error(error.message);
	process.exitCode = 1;
});
