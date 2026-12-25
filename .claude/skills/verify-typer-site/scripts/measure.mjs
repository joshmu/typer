#!/usr/bin/env node
/**
 * Measures what an eye or a passing journey can't tell.
 *
 *   measure.mjs keys        time per keystroke, against one frame (16 ms)
 *   measure.mjs contrast    text on the background really painted, every theme
 *   measure.mjs shift       what moves while the fonts are slow to arrive
 *   measure.mjs downloads   what each page downloads
 *
 * Add `--url https://...` to measure a deployed site. Without it, the server
 * of `typer.mjs up --built` is measured: a dev server says nothing about speed
 * or size. Prints a table, keeps it with the numbers as evidence, and exits 1
 * if a limit is broken.
 */
import { writeFileSync } from "node:fs";
import { loadavg } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { gzipSync } from "node:zlib";
import { chromium } from "@playwright/test";
import { endRun, proof, startRun } from "./typer.mjs";

const FRAME_MS = 16;
/** WCAG AA for text, which the project holds all typing text to. */
const MIN_CONTRAST = 4.5;
/** The most a page may shift and still count as good in Core Web Vitals. */
const MAX_SHIFT = 0.1;
const PAGES = ["/", "/library", "/settings", "/about"];
const FONT_DELAY_MS = 1500;

/** Typed by hand in custom mode, so every run has the same letters. */
const passage = Array(40).fill("the quick brown fox jumps").join(" ");

const round = (n, digits = 2) => Number(n.toFixed(digits));

async function keys(browser, url) {
	const measure = async (slowdown) => {
		const page = await browser.newPage({ baseURL: url });
		await page.goto("/");
		await page.getByRole("button", { name: "custom", exact: true }).click();
		await page.getByTestId("text-input").fill(passage);
		await page.getByTestId("start-button").click();
		await page.locator('[data-testid="typing-test"]:focus').waitFor();
		const cdp = await page.context().newCDPSession(page);
		await cdp.send("Emulation.setCPUThrottlingRate", { rate: slowdown });
		await page.evaluate(() => {
			window.__keys = [];
			let start = 0;
			// First and last listener on the way: all the app's work is between
			window.addEventListener(
				"keydown",
				() => {
					start = performance.now();
				},
				true,
			);
			window.addEventListener("keydown", () => {
				window.__keys.push(performance.now() - start);
			});
		});
		for (const key of passage.slice(0, 300)) {
			await page.keyboard.press(key === " " ? "Space" : key);
		}
		const times = await page.evaluate(() => window.__keys);
		await page.close();
		const sorted = times.toSorted((a, b) => a - b);
		const at = (part) => round(sorted[Math.floor(sorted.length * part)]);
		return {
			cpu: slowdown === 1 ? "this machine" : `${slowdown} times slower`,
			first: round(times[0]),
			median: at(0.5),
			p95: at(0.95),
			max: round(sorted.at(-1)),
		};
	};
	const table = [await measure(1), await measure(4)];
	const broken = table
		.filter((row) => Math.max(row.first, row.p95) >= FRAME_MS)
		.map((row) => `over ${FRAME_MS} ms on a CPU of ${row.cpu}`);
	return { table, broken, load: loadavg().map((n) => round(n, 1)) };
}

/** Mean colour of each box in each of the pictures. */
async function readColours([pictures, boxes]) {
	const read = async (png) => {
		const picture = new Image();
		picture.src = `data:image/png;base64,${png}`;
		await picture.decode();
		const canvas = new OffscreenCanvas(picture.width, picture.height);
		const paint = canvas.getContext("2d", { willReadFrequently: true });
		paint.drawImage(picture, 0, 0);
		return boxes.map((box) => {
			const { data } = paint.getImageData(...box);
			const sum = [0, 0, 0];
			for (let i = 0; i < data.length; i++)
				if (i % 4 < 3) sum[i % 4] += data[i];
			return sum.map((n) => n / (data.length / 4));
		});
	};
	return Promise.all(pictures.map(read));
}

function contrastOf(a, b) {
	const luminance = (rgb) => {
		const [red, green, blue] = rgb.map((n) => {
			const c = n / 255;
			return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
	};
	const [light, dark] = [luminance(a), luminance(b)].toSorted((x, y) => y - x);
	return (light + 0.05) / (dark + 0.05);
}

async function contrast(browser, url, folder) {
	const page = await browser.newPage({
		baseURL: url,
		viewport: { width: 1280, height: 800 },
	});
	await page.goto("/settings");
	const tiles = page.locator("[data-theme-grid] button");
	await tiles.first().waitFor();
	const table = [];
	for (let i = 0; i < (await tiles.count()); i++) {
		const theme = await tiles.nth(i).getAttribute("aria-label");
		await tiles.nth(i).click();
		await page.getByRole("link", { name: "type", exact: true }).click();
		await page.getByRole("button", { name: "custom", exact: true }).click();
		await page.getByTestId("text-input").fill(passage);
		await page.getByTestId("start-button").click();
		await page.locator('[data-testid="typing-test"]:focus').waitFor();
		// Two letters right, the third wrong, and the rest to come
		const display = page.getByTestId("text-display");
		await page.keyboard.type("thx");
		await display.locator(".char-wrong").waitFor();
		await page.mouse.move(5, 795);
		await page.waitForTimeout(600);
		await display.screenshot({ path: join(folder, `${theme}.png`) });

		const samples = await display.evaluate((view) => {
			const roles = {
				upcoming: ".text-text-pending",
				typed: ".text-correct",
				wrong: ".char-wrong",
			};
			const frame = view.getBoundingClientRect();
			return Object.entries(roles).flatMap(([role, selector]) =>
				[...view.querySelectorAll(selector)].flatMap((letter) => {
					const r = letter.getBoundingClientRect();
					if (r.width < 4 || r.bottom > frame.bottom) return [];
					// Well inside the letter's box, clear of its edges and any underline
					const box = [
						r.x + 2,
						r.y + r.height * 0.2,
						r.width - 4,
						r.height * 0.5,
					];
					return { role, box: box.map(Math.round) };
				}),
			);
		});
		// Both colours as painted, with all that lies over and under them: once
		// with no letters, once with each letter's box filled in its colour
		const painted = async (css) => {
			const style = await page.addStyleTag({
				content: `[data-testid="caret"] { visibility: hidden !important }
					[data-testid="text-display"] span span { ${css} }`,
			});
			const png = await page.screenshot();
			await style.evaluate((element) => element.remove());
			return png.toString("base64");
		};
		const [under, text] = await page.evaluate(readColours, [
			[
				await painted("color: transparent !important"),
				await painted("background: currentColor !important"),
			],
			samples.map(({ box }) => box),
		]);

		const row = { theme };
		samples.forEach(({ role }, n) => {
			const ratio = round(contrastOf(text[n], under[n]));
			row[role] = Math.min(row[role] ?? 21, ratio);
		});
		table.push(row);
		await page.getByRole("link", { name: "Settings" }).click();
		await tiles.first().waitFor();
	}
	await page.close();
	const broken = table.flatMap(({ theme, ...roles }) =>
		["upcoming", "typed", "wrong"]
			.filter((role) => !(roles[role] >= MIN_CONTRAST))
			.map((role) => `${theme}: ${role} text at ${roles[role]} to 1`),
	);
	return { table, broken };
}

async function shift(browser, url) {
	const table = [];
	const moved = {};
	for (const path of PAGES) {
		const page = await browser.newPage({ baseURL: url });
		let fonts = 0;
		await page.route("**/*.woff2", async (route) => {
			fonts++;
			await new Promise((done) => setTimeout(done, FONT_DELAY_MS));
			await route.continue();
		});
		await page.addInitScript(() => {
			window.__shifts = [];
			new PerformanceObserver((list) => {
				for (const entry of list.getEntries()) {
					const parts = entry.sources.map(
						({ node, previousRect, currentRect }) => ({
							text: node?.textContent?.trim().slice(0, 40) ?? "",
							from: [previousRect.x, previousRect.y, previousRect.width],
							to: [currentRect.x, currentRect.y, currentRect.width],
						}),
					);
					window.__shifts.push({
						value: entry.value,
						at: entry.startTime,
						parts,
					});
				}
			}).observe({ type: "layout-shift", buffered: true });
		});
		await page.goto(path);
		await page.waitForTimeout(FONT_DELAY_MS + 1500);
		await page.evaluate(() => document.fonts.ready);
		await page.waitForTimeout(300);
		const shifts = await page.evaluate(() => window.__shifts);
		await page.close();
		moved[path] = shifts;
		table.push({
			page: path,
			shift: round(
				shifts.reduce((sum, s) => sum + s.value, 0),
				4,
			),
			times: shifts.length,
			"slow fonts": fonts,
		});
	}
	const broken = table
		.filter((row) => row.shift > MAX_SHIFT)
		.map((row) => `${row.page} shifts by ${row.shift}`);
	return { table, broken, moved };
}

async function downloads(browser, url) {
	const table = [];
	const files = {};
	for (const path of PAGES) {
		const page = await browser.newPage({ baseURL: url });
		const answers = [];
		page.on("response", (response) => {
			const from = new URL(response.url());
			if (from.origin === new URL(url).origin) {
				answers.push(
					response.body().then((body) => ({ from, response, body })),
				);
			}
		});
		await page.goto(path, { waitUntil: "networkidle" });
		const sizes = (await Promise.all(answers)).map(
			({ from, response, body }) => {
				const type = response.headers()["content-type"] ?? "";
				// Fonts and pictures are compressed already
				const packed = /font|image\/(?!svg)/.test(type) ? body : gzipSync(body);
				const kind =
					["javascript", "css", "font", "html"].find((k) => type.includes(k)) ??
					"other";
				return { file: from.pathname, kind, kb: packed.length / 1024 };
			},
		);
		await page.close();
		files[path] = sizes
			.toSorted((a, b) => b.kb - a.kb)
			.map((s) => ({ ...s, kb: round(s.kb, 1) }));
		const total = (kind) =>
			round(
				sizes
					.filter((s) => !kind || s.kind === kind)
					.reduce((sum, s) => sum + s.kb, 0),
				1,
			);
		table.push({
			page: path,
			files: sizes.length,
			"js KB": total("javascript"),
			"css KB": total("css"),
			"fonts KB": total("font"),
			"all KB": total(),
		});
	}
	return { table, broken: [], files };
}

const MEASURES = { keys, contrast, shift, downloads };

async function main() {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: { url: { type: "string" } },
	});
	const [name] = positionals;
	const measure = MEASURES[name];
	if (!measure) {
		throw new Error(`usage: measure.mjs ${Object.keys(MEASURES).join(" | ")}`);
	}
	const run = values.url ? null : startRun();
	if (run && run.mode !== "built") {
		throw new Error("measure the built app: typer.mjs down, then up --built");
	}
	const url = values.url ?? run.url;
	const folder = proof(`measure-${name}`);
	const browser = await chromium.launch();
	let result;
	try {
		result = await measure(browser, url, folder);
	} finally {
		await browser.close();
	}
	const changes = run ? endRun(run) : {};
	if (changes.changed) result.broken.push(changes.changed);
	console.table(result.table);
	for (const line of result.broken) console.log(`FAIL ${line}`);
	const file = join(folder, "report.json");
	const at = new Date().toISOString();
	writeFileSync(
		file,
		JSON.stringify({ measure: name, at, url, ...changes, ...result }, null, 2),
	);
	console.log(`evidence: ${folder}`);
	if (result.broken.length > 0) process.exitCode = 1;
}

main().catch((error) => {
	console.error(error.message);
	process.exitCode = 1;
});
