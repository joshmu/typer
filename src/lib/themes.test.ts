import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pageSurfaces } from "@/test-contrast";
import { contrastRatio, mixHex } from "./contrast";
import {
	DEFAULT_THEME,
	getTheme,
	type Theme,
	themeNames,
	themes,
} from "./themes";

const REQUIRED_KEYS: (keyof Theme)[] = [
	"name",
	"label",
	"bg",
	"bgSecondary",
	"text",
	"textSub",
	"textPending",
	"primary",
	"primaryText",
	"onPrimary",
	"warning",
	"error",
	"errorExtra",
	"caret",
	"correct",
];

/** Theme key to the CSS custom property applyTheme sets. */
const CSS_VARS: [keyof Theme, string][] = [
	["bg", "--bg"],
	["bgSecondary", "--bg-secondary"],
	["text", "--text"],
	["textSub", "--text-sub"],
	["textPending", "--text-pending"],
	["primary", "--primary"],
	["primaryText", "--primary-text"],
	["onPrimary", "--on-primary"],
	["warning", "--warning"],
	["error", "--error"],
	["errorExtra", "--error-extra"],
	["caret", "--caret"],
	["correct", "--correct"],
];

describe("themes", () => {
	it("has at least 10 built-in themes", () => {
		expect(themeNames.length).toBeGreaterThanOrEqual(10);
	});

	it("every theme has all required keys", () => {
		for (const name of themeNames) {
			const theme = themes[name];
			for (const key of REQUIRED_KEYS) {
				expect(theme[key], `${name} missing ${key}`).toBeDefined();
			}
		}
	});

	it("every color value is a valid hex color", () => {
		const colorKeys = REQUIRED_KEYS.filter(
			(k) => k !== "name" && k !== "label",
		);
		for (const name of themeNames) {
			const theme = themes[name];
			for (const key of colorKeys) {
				const value = theme[key as keyof Theme] as string;
				expect(value, `${name}.${key} = ${value}`).toMatch(/^#[0-9a-fA-F]{6}$/);
			}
		}
	});

	it("getTheme returns the correct theme", () => {
		const theme = getTheme("serika-dark");
		expect(theme.label).toBe("Serika Dark");
	});

	it("getTheme falls back to Lamplight for an unknown name", () => {
		expect(DEFAULT_THEME).toBe("lamplight");
		expect(getTheme("nonexistent").name).toBe("lamplight");
	});

	it("lists Lamplight first and keeps both serika themes", () => {
		expect(themeNames[0]).toBe("lamplight");
		expect(themeNames).toContain("serika-dark");
		expect(themeNames).toContain("serika-light");
	});
});

const AA = 4.5;

/** The lowest contrast of a colour over a set of surfaces. */
const worst = (fg: string, surfaces: string[]) =>
	Math.min(...surfaces.map((bg) => contrastRatio(fg, bg)));

// Settings says every theme is checked for readable contrast. This is the check.
describe.each(Object.values(themes))("$label contrast", (t) => {
	const page = pageSurfaces(t);
	const all = [...page, t.bgSecondary];
	const roles: [string, number, number][] = [
		["untyped text", worst(t.textPending, page), AA],
		["typed text", worst(t.correct, page), AA],
		["body text", worst(t.text, all), AA],
		["hint text", worst(t.textSub, all), AA],
		[
			"accent text, on its own tint too",
			worst(t.primaryText, [
				...all,
				...page.map((bg) => mixHex(t.primary, bg, 0.15)),
			]),
			AA,
		],
		[
			"wrong text, on its own wash too",
			worst(t.error, [...all, ...all.map((bg) => mixHex(t.error, bg, 0.1))]),
			AA,
		],
		["text on a primary fill", contrastRatio(t.onPrimary, t.primary), AA],
		["the caret", worst(t.caret, all), 3],
	];
	it.each(roles)("%s reads: %f is at least %f", (_role, ratio, min) => {
		expect(ratio).toBeGreaterThanOrEqual(min);
	});

	it("tells typed text from untyped by lightness alone", () => {
		expect(contrastRatio(t.correct, t.textPending)).toBeGreaterThanOrEqual(2);
	});
});

describe("Lamplight contrast", () => {
	const t = themes.lamplight;
	it.each([
		["text on bg", t.text, t.bg, 7],
		["text on bg-secondary", t.text, t.bgSecondary, 7],
		["typed text over pending text", t.correct, t.textPending, 3],
		["warning on bg", t.warning, t.bg, 4.5],
	])("%s", (_label, fg, bg, min) => {
		expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(min);
	});

	it("untyped text reads where the light is brightest, with room to spare", () => {
		expect(worst(t.textPending, pageSurfaces(t))).toBeGreaterThanOrEqual(4.6);
	});
});

describe("wrong characters", () => {
	const css = readFileSync(
		join(import.meta.dirname, "../styles/app.css"),
		"utf-8",
	);
	const rule = css.match(/\.char-wrong\s*{([^}]*)}/)?.[1] ?? "";

	it("carry a solid bar as well as a colour", () => {
		expect(rule).toMatch(/box-shadow:\s*inset 0 -2px 0 var\(--error\)/);
	});

	it("sit on the wash the contrast check assumes", () => {
		expect(rule).toContain("var(--error) 10%, transparent");
	});
});

describe("skipped letters", () => {
	const css = readFileSync(
		join(import.meta.dirname, "../styles/app.css"),
		"utf-8",
	);

	it("are not faded below the contrast check, and carry their own line", () => {
		const rule = css.match(/\.char-missed\s*{([^}]*)}/)?.[1] ?? "";
		expect(rule).toContain("text-decoration-style: dotted");
		expect(rule).not.toContain("opacity");
	});
});

describe("first paint", () => {
	const css = readFileSync(
		join(import.meta.dirname, "../styles/app.css"),
		"utf-8",
	);
	const root = css.match(/:root\s*{([^}]*)}/)?.[1] ?? "";

	it("the :root block in app.css is the default theme", () => {
		const theme = getTheme(DEFAULT_THEME);
		for (const [key, cssVar] of CSS_VARS) {
			const value = root.match(
				new RegExp(`${cssVar}:\\s*(#[0-9a-fA-F]{6})`),
			)?.[1];
			expect(value?.toLowerCase(), cssVar).toBe(
				(theme[key] as string).toLowerCase(),
			);
		}
	});
});

describe("hint text in components", () => {
	const src = join(import.meta.dirname, "..");
	const files = readdirSync(src, { recursive: true, encoding: "utf-8" }).filter(
		// The games draw over worlds of their own, not the theme background.
		(f) =>
			f.endsWith(".tsx") &&
			!f.includes(join("components", "game")) &&
			!f.includes(join("components", "horde")),
	);

	it("is never faded below the checked contrast", () => {
		const faded = files.filter((f) =>
			/text-text-(sub|pending)\/\d/.test(readFileSync(join(src, f), "utf-8")),
		);
		expect(files.length).toBeGreaterThan(20);
		expect(faded).toEqual([]);
	});
});
