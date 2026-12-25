import { CHOICES, type Options } from "@/lib/game-options";

/**
 * What the draft of the game doesn't know yet. These lines are not shown, so
 * that nobody turns something that does nothing. lines.test.ts says when one of
 * them is known. To leave out one choice of several, take it out of CHOICES.
 */
export const WAITING: ReadonlySet<string> = new Set([
	...["music", "keys", "world", "air", "hand", "night", "mono", "away"],
	...["blocks", "face"],
	"pressure",
]);

export type PageId = keyof Options;

type Sample = "music" | "keys" | "world" | "air";

interface Common {
	/** Typed to get there, so no two lines or pages are called the same. */
	name: string;
	/** What it does, in a few words. */
	says: string;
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
				/** Each is set in the stones it stands for. */
				isMaterial?: true;
				sample?: Sample;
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
			},
			{
				name: "music",
				says: "what the band plays",
				kind: "level",
				key: "music",
				sample: "music",
			},
			{
				name: "keys",
				says: "each letter as it is typed",
				kind: "level",
				key: "keys",
				sample: "keys",
			},
			{
				name: "creatures",
				says: "whoever stands there, and every blow",
				kind: "level",
				key: "world",
				sample: "world",
			},
			{
				name: "air",
				says: "wind, water and the rest of a place",
				kind: "level",
				key: "air",
				sample: "air",
			},
			{
				name: "under my hands",
				says: "broken road, struck iron, or soft for a long evening",
				kind: "choice",
				key: "hand",
				called: CHOICES.hand,
				sample: "keys",
			},
			{
				name: "night",
				says: "nothing very loud, and little of the lowest",
				kind: "switch",
				key: "night",
			},
			{
				name: "both ears",
				says: "hear the same",
				kind: "switch",
				key: "mono",
			},
			{
				name: "go on",
				says: "sounding when another tab is in front",
				kind: "switch",
				key: "away",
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
			},
			{
				name: "shake",
				says: "how much the camera feels a blow",
				kind: "level",
				key: "shake",
			},
			{
				name: "flashes",
				says: "soft lets light rise slowly",
				kind: "choice",
				key: "flashes",
				called: CHOICES.flashes,
			},
			{
				name: "less motion",
				says: "the camera keeps still, or does as the system is set",
				kind: "choice",
				key: "calm",
				called: ["as the system", "on", "off"],
			},
			{
				name: "wind lines",
				says: "streaks in the air at speed",
				kind: "switch",
				key: "speedLines",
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
			},
			{
				name: "made of",
				says: "torn road, split stone or cast iron",
				kind: "choice",
				key: "blocks",
				called: CHOICES.blocks,
				isMaterial: true,
			},
			{
				name: "shape",
				says: "the game's own heavy one, or a wide and open one",
				kind: "choice",
				key: "face",
				called: CHOICES.face,
			},
			{
				name: "next letter",
				says: "its colour, and of the rider's own cloth",
				kind: "choice",
				key: "mark",
				called: CHOICES.mark,
			},
			{
				name: "clean",
				says: "letters without wear, as clear as they can be",
				kind: "switch",
				key: "plain",
			},
			{
				name: "hints",
				says: "a new way to speak is explained once",
				kind: "switch",
				key: "hints",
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
			},
			{
				name: "lanes",
				says: "fewer is never more than one beside mine",
				kind: "choice",
				key: "lanes",
				called: CHOICES.lanes,
			},
			{
				name: "speed",
				says: "words a minute and accuracy, small, in a corner",
				kind: "switch",
				key: "wpm",
			},
			{
				name: "wait for me",
				says: "when I look at something else",
				kind: "switch",
				key: "pauseAway",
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
		({ key }) => !WAITING.has(key),
	);
