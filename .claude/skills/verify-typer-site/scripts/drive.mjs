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
 *   choose(option)          clicks a mode or an option of it, such as "words" or
 *                           "25", and waits for the new text, ready to type
 *   type(keys, pause = 25)  presses the keys one by one, that many ms apart;
 *                           gives the time from the first to the last, measured
 *                           here: { least, most } in ms
 *   wpm(letters, time)      the speeds that fit such a time: { least, most }
 *   cursorAt(n)             waits until the n-th letter of the text, from 0, is
 *                           in view with the caret on it. Count n yourself
 *   rows(store)             the rows of a store in the browser's database
 *   source(path)            a file of this checkout, as text
 *   shot(name)              a screenshot and the page as a screen reader has it
 *   note(name, value)       puts a value in the report
 *
 * It prints a line per step and exits 1 if one failed. An error in the
 * browser's console fails its step. So does a change to the site's sources
 * while it runs: the steps would have seen two versions.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { expect as baseExpect, chromium } from "@playwright/test";
import { endRun, proof, ROOT, startRun } from "./typer.mjs";

const DATABASE = "TyperDB";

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

/**
 * What is wrong with the caret, or with the letter it should stand on, as
 * painted. The app's own idea of where the cursor is plays no part.
 */
function cursorFaults(index) {
	const view = document.querySelector('[data-testid="text-display"]');
	const caret = document.querySelector('[data-testid="caret"]');
	const letter = view?.querySelectorAll(":scope > div > span > span")[index];
	if (!letter || !caret) return ["there is no such letter, or no caret"];
	const faults = [];
	const l = letter.getBoundingClientRect();
	const c = caret.getBoundingClientRect();
	const v = view.getBoundingClientRect();
	const middle = [l.x + l.width / 2, l.y + l.height / 2];
	if (
		l.top < v.top - 1 ||
		l.bottom > v.bottom + 1 ||
		!document.elementsFromPoint(...middle).includes(letter)
	) {
		faults.push(`letter ${index}, "${letter.textContent}", is out of view`);
	}
	const right = Math.round(c.x - l.x);
	const below = Math.round(c.y + c.height / 2 - middle[1]);
	if (Math.abs(right) > 2 || Math.abs(below) > l.height) {
		faults.push(`the caret is off by ${right}px across and ${below}px down`);
	}
	const paint = getComputedStyle(caret);
	if (
		c.width < 1 ||
		c.height < 1 ||
		paint.visibility !== "visible" ||
		Number(paint.opacity) === 0 ||
		/[,/] ?0\)$/.test(paint.backgroundColor)
	) {
		faults.push("the caret can't be seen");
	}
	return faults;
}

/** The whole speeds that `letters` typed in some time can come to. */
function wpm(letters, { least, most }) {
	const speed = (ms) => letters / 5 / (ms / 60_000);
	return { least: Math.floor(speed(most)), most: Math.ceil(speed(least)) };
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

	const expect = baseExpect.configure({ timeout: 20_000 });
	const scope = {
		page,
		context,
		expect,
		text: () => page.getByTestId("text-display").textContent(),
		type: async (keys, delay = 25) => {
			const letters = [...keys];
			const last = letters.length > 1 ? letters.pop() : "";
			const [first = "", ...middle] = letters;
			// The app sees a key at some moment between a call and its return
			const called = performance.now();
			await page.keyboard.type(first);
			const returned = performance.now();
			await page.waitForTimeout(delay);
			await page.keyboard.type(middle.join(""), { delay });
			const calledLast = performance.now();
			await page.keyboard.type(last);
			return {
				least: calledLast - returned,
				most: performance.now() - called,
			};
		},
		choose: async (option) => {
			const old = await page.getByTestId("text-display").elementHandle();
			await page.getByRole("button", { name: option, exact: true }).click();
			await page.waitForFunction((view) => !view.isConnected, old);
			await expect(page.getByTestId("typing-test")).toBeFocused();
		},
		wpm,
		cursorAt: (index) =>
			expect
				.poll(() => page.evaluate(cursorFaults, index), { timeout: 10_000 })
				.toEqual([]),
		source: async (path) => readFileSync(join(ROOT, path), "utf8"),
		rows: (store) => page.evaluate(readRows, [DATABASE, store]),
		note: (name, value) => {
			report.notes[name] = value;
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

	const run = values.url ? null : startRun();
	const url = values.url ?? run.url;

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

	const changes = run ? endRun(run) : {};
	if (changes.commitAtTheEnd) {
		console.log(`note: the commit changed meanwhile, from ${changes.commit}`);
	}
	if (changes.changed) console.log(`FAIL ${changes.changed}`);

	const report = {
		feature: name,
		at: new Date().toISOString(),
		url,
		mode: run?.mode ?? "deployed",
		...changes,
		steps: reports,
	};
	const file = join(
		folder,
		wanted ? `report-${slug(wanted)}.json` : "report.json",
	);
	writeFileSync(file, JSON.stringify(report, null, 2));
	console.log(`evidence: ${folder}`);
	if (changes.changed || reports.some((r) => !r.ok)) process.exitCode = 1;
}

main().catch((error) => {
	console.error(error.message);
	process.exitCode = 1;
});
