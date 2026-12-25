import { CHOICES, type Options } from "@/lib/game-options";

/** Who has to understand a line. The page itself does what it can alone, and
 * the others are parts of the game. */
export type Part = "page" | "scene" | "score" | "rules";

/**
 * Parts of the game that know the options. A line whose part doesn't is not
 * shown, so that nobody turns something that does nothing. lines.test.ts says
 * when one of these is no longer true.
 */
export const READY: Record<Part, boolean> = {
	page: true,
	scene: false,
	score: false,
	rules: false,
};

export type PageId = keyof Options;

interface Common {
	/** Typed to get there, so no two lines or pages are called the same. */
	name: string;
	/** What it does, in a few words. */
	says: string;
	part: Part;
}
export type Line = Common &
	(
		| {
				kind: "level";
				key: string;
				sample?: "music" | "keys" | "world" | "air";
		  }
		| {
				kind: "choice";
				key: string;
				/** What each choice is called, in the order of CHOICES. */
				called: readonly string[];
		  }
		| { kind: "switch"; key: string }
	);

export const PAGES: { id: PageId; lines: Line[] }[] = [
	{
		id: "sound",
		lines: [
			{
				name: "loudness",
				says: "of all of it",
				kind: "level",
				key: "all",
				part: "page",
			},
			{
				name: "music",
				says: "what the band plays",
				kind: "level",
				key: "music",
				sample: "music",
				part: "score",
			},
			{
				name: "keys",
				says: "each letter as it is typed",
				kind: "level",
				key: "keys",
				sample: "keys",
				part: "score",
			},
			{
				name: "creatures",
				says: "whoever stands there, and every blow",
				kind: "level",
				key: "world",
				sample: "world",
				part: "score",
			},
			{
				name: "air",
				says: "wind, water and the rest of a place",
				kind: "level",
				key: "air",
				sample: "air",
				part: "score",
			},
			{
				name: "night",
				says: "nothing very loud, and little of the lowest",
				kind: "switch",
				key: "night",
				part: "score",
			},
			{
				name: "both ears",
				says: "hear the same",
				kind: "switch",
				key: "mono",
				part: "score",
			},
			{
				name: "go on",
				says: "sounding when another tab is in front",
				kind: "switch",
				key: "away",
				part: "score",
			},
		],
	},
	{
		id: "picture",
		lines: [
			{
				name: "quality",
				says: "auto measures this computer, the others stay as they are",
				kind: "choice",
				key: "quality",
				called: CHOICES.quality,
				part: "page",
			},
			{
				name: "shake",
				says: "how much the camera feels a blow",
				kind: "level",
				key: "shake",
				part: "scene",
			},
			{
				name: "flashes",
				says: "soft lets light rise slowly",
				kind: "choice",
				key: "flashes",
				called: CHOICES.flashes,
				part: "scene",
			},
			{
				name: "less motion",
				says: "the camera keeps still, or does as the system is set",
				kind: "choice",
				key: "calm",
				called: ["as the system", "on", "off"],
				part: "scene",
			},
			{
				name: "wind lines",
				says: "streaks in the air at speed",
				kind: "switch",
				key: "speedLines",
				part: "scene",
			},
		],
	},
	{
		id: "words",
		lines: [
			{
				name: "larger",
				says: "letters, and a camera that comes nearer",
				kind: "choice",
				key: "size",
				called: ["as they are", "larger", "largest"],
				part: "scene",
			},
			{
				name: "next letter",
				says: "its colour, and of the rider's own cloth",
				kind: "choice",
				key: "mark",
				called: CHOICES.mark,
				part: "scene",
			},
			{
				name: "clean",
				says: "letters without wear, as clear as they can be",
				kind: "switch",
				key: "plain",
				part: "scene",
			},
			{
				name: "hints",
				says: "a new way to speak is explained once",
				kind: "switch",
				key: "hints",
				part: "page",
			},
		],
	},
	{
		id: "play",
		lines: [
			{
				name: "the end",
				says: "how fast it comes. This changes who wins, and the last page says so",
				kind: "choice",
				key: "pressure",
				called: CHOICES.pressure,
				part: "rules",
			},
			{
				name: "lanes",
				says: "fewer is never more than one beside mine",
				kind: "choice",
				key: "lanes",
				called: CHOICES.lanes,
				part: "rules",
			},
			{
				name: "speed",
				says: "words a minute and accuracy, small, in a corner",
				kind: "switch",
				key: "wpm",
				part: "page",
			},
			{
				name: "wait for me",
				says: "when I look at something else",
				kind: "switch",
				key: "pauseAway",
				part: "page",
			},
		],
	},
];

/** The site's own switch stands first on the page about sound. */
export const ALOUD = "aloud";
export const RESET = "as it was";
/** Lines that can be shown now. */
export const linesOf = (id: PageId) =>
	(PAGES.find((page) => page.id === id)?.lines ?? []).filter(
		({ part }) => READY[part],
	);
