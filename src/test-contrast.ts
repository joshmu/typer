import { readFileSync } from "node:fs";
import { join } from "node:path";
import { contrastRatio, mixHex } from "@/lib/contrast";
import type { Theme } from "@/lib/themes";

/** Text colour utility to the theme colour it paints. */
const TEXT_ROLES = {
	text: "text",
	"text-sub": "textSub",
	"text-pending": "textPending",
	primary: "primaryText",
	"on-primary": "onPrimary",
	error: "error",
	warning: "warning",
} as const satisfies Record<string, keyof Theme>;

/** How much of the paper grain covers a letter where it is thickest, measured. */
const GRAIN_COVER = 0.075;

/** Lamplight's page where its pool of light is brightest, as app.css paints it. */
function lampPool(t: Theme): string {
	const css = readFileSync(
		join(import.meta.dirname, "styles/app.css"),
		"utf-8",
	);
	const pool = css.match(
		/the pool of light[\s\S]*?var\(--primary\) ([\d.]+)%, transparent/,
	)?.[1];
	const grain = css.match(
		/paper grain:[\s\S]*?values='0 0 0 0 (\S+) 0 0 0 0 (\S+) 0 0 0 0 (\S+) /,
	);
	if (!pool || !grain) throw new Error("app.css has no pool of light to read");
	// An SVG filter's colours are linear light, so they paint lighter than they read
	const fibre = grain.slice(1, 4).map((linear) =>
		Math.round(255 * (1.055 * Number(linear) ** (1 / 2.4) - 0.055))
			.toString(16)
			.padStart(2, "0"),
	);
	const lit = mixHex(t.primary, t.bg, Number(pool) / 100);
	return mixHex(`#${fibre.join("")}`, lit, GRAIN_COVER);
}

/** The page as text really sits on it: Lamplight's pool lights its middle. */
export function pageSurfaces(t: Theme): string[] {
	return t.name === "lamplight" ? [t.bg, lampPool(t)] : [t.bg];
}

function textRole(el: Element | null) {
	for (let e = el; e; e = e.parentElement) {
		for (const name of e.classList) {
			const [, role, alpha] = name.match(/^text-([a-z-]+)(?:\/(\d+))?$/) ?? [];
			if (role in TEXT_ROLES) {
				const key = TEXT_ROLES[role as keyof typeof TEXT_ROLES];
				return { name, key, alpha: alpha ? Number(alpha) / 100 : 1 };
			}
		}
	}
	return { name: "inherited", key: "text" as const, alpha: 1 };
}

/**
 * The rendered text that falls below WCAG AA (4.5:1) in a theme, judged from
 * its colour utility on the lowest-contrast of `surfaces`. A faded colour
 * counts as painted. Icons (role="img") are not text.
 */
export function unreadableText(
	root: Element,
	theme: Theme,
	surfaces: string[],
): string[] {
	const found: string[] = [];
	for (const el of root.querySelectorAll("*")) {
		const text = [...el.childNodes]
			.filter((n) => n.nodeType === Node.TEXT_NODE)
			.map((n) => n.textContent)
			.join("")
			.trim();
		if (!text || el.closest('[role="img"], .sr-only')) continue;
		const { name, key, alpha } = textRole(el);
		const under = key === "onPrimary" ? [theme.primary] : surfaces;
		const ratio = Math.min(
			...under.map((bg) => contrastRatio(mixHex(theme[key], bg, alpha), bg)),
		);
		if (ratio < 4.5) found.push(`"${text}" ${name} ${ratio.toFixed(2)}:1`);
	}
	return found;
}
