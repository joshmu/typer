/**
 * Generated book covers. Standard Ebooks refuses cross-site image requests,
 * so every cover is drawn here: a layout, a motif and a cloth picked from the
 * book's id, in hues taken from the active theme.
 */

export const COVER_LAYOUTS = ["frame", "band", "poster"] as const;
export type CoverLayout = (typeof COVER_LAYOUTS)[number];

export const COVER_MOTIFS = [
	"rays",
	"arches",
	"scallops",
	"pillars",
	"waves",
	"moon",
] as const;
export type CoverMotif = (typeof COVER_MOTIFS)[number];

export type CoverCloth = "deep" | "mid" | "paper";

export interface CoverDesign {
	layout: CoverLayout;
	motif: CoverMotif;
	cloth: CoverCloth;
	/** CSS colours. */
	ground: string;
	ink: string;
	art: string;
}

/** Theme accents, and two hues turned from the primary for range. */
const HUES: [cssVar: string, hue: string][] = [
	["--primary", "h"],
	["--error", "h"],
	["--warning", "h"],
	["--primary", "calc(h + 180)"],
	["--primary", "calc(h + 120)"],
];

/**
 * Each cloth sets its own lightness and takes only the hue from the theme, so
 * the title reads the same on light and dark themes. Chroma is clamped: enough
 * that no cover is grey, not so much that a row of them shouts.
 */
const CLOTHS: Record<
	CoverCloth,
	Record<"ground" | "ink" | "art", [l: number, minC: number, maxC: number]>
> = {
	deep: {
		ground: [0.31, 0.04, 0.07],
		ink: [0.95, 0.015, 0.03],
		art: [0.68, 0.08, 0.13],
	},
	mid: {
		ground: [0.42, 0.05, 0.085],
		ink: [0.97, 0.015, 0.03],
		art: [0.76, 0.07, 0.12],
	},
	paper: {
		ground: [0.87, 0.02, 0.045],
		ink: [0.27, 0.03, 0.05],
		art: [0.58, 0.09, 0.14],
	},
};
/** Dark cloths are the shelf; paper is the odd one out. */
const CLOTH_MIX: CoverCloth[] = ["deep", "mid", "deep", "paper", "mid"];

/** FNV-1a. Changing it reshuffles every reader's shelf. */
function hash(text: string): number {
	let h = 2166136261;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}

export function coverDesign(bookId: string): CoverDesign {
	let rest = hash(bookId);
	const pick = (n: number) => {
		const choice = rest % n;
		rest = Math.floor(rest / n);
		return choice;
	};
	const ground = pick(HUES.length);
	const art = (ground + 1 + pick(HUES.length - 1)) % HUES.length;
	const layout = COVER_LAYOUTS[pick(COVER_LAYOUTS.length)];
	const motif = COVER_MOTIFS[pick(COVER_MOTIFS.length)];
	const cloth = CLOTH_MIX[pick(CLOTH_MIX.length)];
	const colour = (role: "ground" | "ink" | "art", from: number) => {
		const [cssVar, hue] = HUES[from];
		const [l, min, max] = CLOTHS[cloth][role];
		return `oklch(from var(${cssVar}) ${l} clamp(${min}, c, ${max}) ${hue})`;
	};
	return {
		layout,
		motif,
		cloth,
		ground: colour("ground", ground),
		ink: colour("ink", ground),
		art: colour("art", art),
	};
}

/** The width a title may fill, in percent of the cover's width. */
export const TITLE_WIDTH = 80;
const TITLE_SIZES = [17, 15, 13.5, 12, 11, 10, 9];
/** The height a title may fill, in percent of the cover's width. */
const TITLE_HEIGHT = 62;
export const TITLE_LEADING = 1.12;
/** Widths in ems of a semibold serif: the widest words, and running text. */
const WORD_EM = 0.68;
const TEXT_EM = 0.57;

function lineCount(words: string[], perLine: number): number {
	let lines = 1;
	let used = 0;
	for (const word of words) {
		if (used > 0 && used + 1 + word.length > perLine) {
			lines++;
			used = word.length;
		} else {
			used += (used > 0 ? 1 : 0) + word.length;
		}
	}
	return lines;
}

/**
 * The title's type size in percent of the cover's width: the largest that
 * keeps the longest word whole and leaves room for the author and the art.
 */
export function coverTitleSize(title: string): number {
	const words = title.split(/\s+/).filter(Boolean);
	const longest = Math.max(
		1,
		...title.split(/[\s\-\u2013\u2014]+/).map((w) => w.length),
	);
	const fits = TITLE_SIZES.find(
		(size) =>
			longest * WORD_EM * size <= TITLE_WIDTH &&
			lineCount(words, TITLE_WIDTH / (TEXT_EM * size)) * size * TITLE_LEADING <=
				TITLE_HEIGHT,
	);
	return fits ?? TITLE_SIZES[TITLE_SIZES.length - 1];
}

/** The letter a thumbnail carries, where a title would be too small to read. */
export function coverInitial(title: string): string {
	const name = title.replace(/^(?:the|an|a)\s+(?=\S)/i, "");
	return name.match(/[\p{L}\p{N}]/u)?.[0].toUpperCase() ?? "";
}
