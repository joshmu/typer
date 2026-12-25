#!/usr/bin/env node
/**
 * Runs the steps written in a feature file against the running game, in a real
 * browser with real keys, and keeps the evidence.
 *
 *   drive.mjs pause                    every step of features/pause.md
 *   drive.mjs pause --step "Esc"       the steps whose name starts with "Esc"
 *   drive.mjs - < steps.js             steps of your own, from stdin
 *   drive.mjs <feature> --url URL      a server other than this checkout's
 *
 * A step is a bullet that opens with a bold name, with a `js` block under it.
 * These names are there for it:
 *
 *   open(query, how)     opens /game in a fresh profile and waits for its door;
 *                        gives back the page. `how` is what lib/browser.mjs
 *                        takes: { calm, touch, drawnBy, ... }. With
 *                        { door: false } it doesn't wait. With { runs: 6 } it
 *                        is the browser of somebody who has ridden six times,
 *                        and with { quiet: true } nobody is behind them.
 *   ride(until, choose)  types with real keys, at 90 words a minute, until
 *                        `until(now)` is true; gives back `now`. `choose` is
 *                        "first", "last" or a word, at every choice
 *   press(key)           one real key
 *   now()                what the test handle says: phase, wants, text, view, …
 *   seen(who)            "rider", "pursuer" or "ahead" as they are in the picture,
 *                        read from its pixels: { px, share, feet }, or null
 *   phase(name)          waits for `data-phase`
 *   rows(table)          the rows of a table in the browser's database
 *   expect               Playwright's own
 *   shot(name)           a picture, and the page as a screen reader has it
 *   note(name, value)    puts a value in the report
 *
 * It prints a line for each step and exits 1 if one failed. An error in the
 * browser's console fails its step, unless the step calls `allowErrors()`.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { expect as baseExpect } from "@playwright/test";
import { proof } from "../../verify-typer-site/scripts/typer.mjs";
import {
	ask,
	checkoutAfter,
	doorOf,
	gameAt,
	inspect,
	makeRegular,
	openGame,
	openPage,
	rowsOf,
	run,
	serverFor,
	waitForPhase,
	within,
} from "./lib/browser.mjs";
import { Hands, typeUntil } from "./lib/hands.mjs";
import { install } from "./lib/in-page.mjs";
import { FLASH, STANDS } from "./lib/limits.mjs";

const PATIENCE = 60_000;
const WPM = 90;
/** Seconds. Whoever is caught rides again and again and never gets there. */
const LONGEST_RIDE = 8 * 60;

/** The steps of a feature file: a bold bullet, then its indented js block. */
function readSteps(markdown) {
	const steps = [];
	let name = null;
	let code = null;
	for (const text of markdown.split("\n")) {
		if (code && text.trim() === "```") {
			steps.push({ name, code: code.join("\n") });
			code = null;
			name = null;
		} else if (code) {
			code.push(text);
		} else if (name && text.trim() === "```js") {
			code = [];
		} else {
			name = text.match(/^- \*\*(.+?)\.?\*\*/)?.[1] ?? name;
		}
	}
	return steps;
}

const slug = (name) =>
	name
		.toLowerCase()
		.replaceAll(/[^a-z0-9]+/g, "-")
		.replaceAll(/^-|-$/g, "");

async function runStep({ name, code }, { url, folder }) {
	const id = slug(name);
	const report = { step: name, ok: true, notes: {}, errors: [] };
	let opened;
	let hands;
	let errorsMatter = true;
	const page = () => {
		if (!opened) throw new Error("call open() first");
		return opened.page;
	};
	const scope = {
		open: async (
			query = "seed=7",
			{ door = true, runs, quiet, ...how } = {},
		) => {
			await opened?.close();
			opened = null;
			hands = new Hands({ wpm: WPM, seed: 7 });
			if (runs || quiet) {
				opened = await openGame({ url, query: "seed=7&choose", ...how });
				if (quiet) await opened.page.getByTestId("game-quiet").click();
				await waitForPhase(opened.page, "choosing");
				await opened.page.keyboard.type("toll", { delay: 80 });
				await waitForPhase(opened.page, "waiting");
				await baseExpect
					.poll(async () => (await rowsOf(opened.page, "rideProgress")).length)
					.toBe(1);
				if (runs) await makeRegular(opened.page, runs);
				await opened.page.goto(gameAt(url, query));
				await waitForPhase(opened.page, doorOf(query));
				await opened.page.waitForFunction(() => window.__comeTrue);
			} else if (door) {
				opened = await openGame({ url, query, ...how });
			} else {
				opened = await openPage(how);
				await opened.page.goto(gameAt(url, query));
			}
			return opened.page;
		},
		ride: (until, choose = "any") => {
			hands.choose = choose;
			return within(LONGEST_RIDE, typeUntil(page(), hands, until));
		},
		press: (key) => page().keyboard.press(key === " " ? "Space" : key),
		now: () => inspect(page()),
		seen: async (who) => {
			const isReady = await ask(page(), () => Boolean(window.__look));
			if (!isReady) {
				await ask(page(), install, { flash: FLASH, stands: STANDS });
			}
			return ask(
				page(),
				(who) => {
					__comeTrue.draw();
					__look.read();
					return __look.outline(who);
				},
				who,
			);
		},
		phase: (wanted) => waitForPhase(page(), wanted),
		rows: (table) => rowsOf(page(), table),
		expect: baseExpect.configure({ timeout: PATIENCE }),
		shot: async (label) => {
			const file = join(folder, `${id}-${slug(label)}`);
			await page().screenshot({ path: `${file}.png` });
			const body = page().locator("body");
			writeFileSync(`${file}.aria.txt`, await body.ariaSnapshot());
		},
		note: (label, value) => {
			report.notes[label] = value;
		},
		allowErrors: () => {
			errorsMatter = false;
		},
	};
	try {
		const AsyncFunction = (async () => {}).constructor;
		const step = new AsyncFunction(...Object.keys(scope), code);
		await step(...Object.values(scope));
		report.errors = opened?.errors ?? [];
		if (errorsMatter && report.errors.length) {
			throw new Error(`the console has errors: ${report.errors[0]}`);
		}
	} catch (error) {
		report.ok = false;
		report.error = error.message;
		await scope.shot("failed").catch(() => {});
	} finally {
		await opened?.close();
	}
	return report;
}

async function main() {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: { step: { type: "string" }, url: { type: "string" } },
	});
	const [feature] = positionals;
	if (!feature) throw new Error("name a feature, or - for steps from stdin");
	const server = serverFor(values.url);
	const file = new URL(`../features/${feature}.md`, import.meta.url);
	const all =
		feature === "-"
			? [{ name: "by hand", code: readFileSync(0, "utf8") }]
			: readSteps(readFileSync(fileURLToPath(file), "utf8"));
	const wanted = values.step?.toLowerCase() ?? "";
	const steps = all.filter(({ name }) => name.toLowerCase().startsWith(wanted));
	if (!steps.length) throw new Error("no such step");

	const folder = proof(feature === "-" ? "by-hand" : `game-${feature}`);
	const reports = [];
	for (const step of steps) {
		const report = await runStep(step, { url: server.url, folder });
		reports.push(report);
		console.log(`${report.ok ? "ok  " : "FAIL"} ${step.name}`);
		if (!report.ok) console.log(report.error.replaceAll(/^/gm, "       "));
	}
	const name = wanted ? `report-${slug(wanted)}.json` : "report.json";
	const at = new Date().toISOString();
	const checkout = checkoutAfter(server);
	writeFileSync(
		join(folder, name),
		JSON.stringify(
			{ feature, at, ...checkout, mode: server.mode, steps: reports },
			null,
			2,
		),
	);
	console.log(`evidence: ${folder}`);
	if (checkout.changed) console.log(`FAIL ${checkout.changed}`);
	if (checkout.changed || reports.some(({ ok }) => !ok)) process.exitCode = 1;
}

run(main);
