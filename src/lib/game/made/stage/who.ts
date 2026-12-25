// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The ten, in words: who they are to somebody who has to choose. No bodies in
 * here, so that the first page can say their names before anything else has
 * been read. `riders.ts` has the rest of them.
 */
import type { Name } from "../../choosing/names";
export interface Says extends Name {
	/** As it is written when it is written properly. */
	name: string;
}
export const WHO: Says[] = [
	{
		id: "vellum",
		rule: "wizard",
		name: "Vellum",
		hue: 0xff5c0c,
		line: "Walking was in the first chapter. I have never cared to turn back.",
		how: "Floats. Words lift him, silence lets him down.",
	},
	{
		id: "toll",
		rule: "machine",
		name: "Toll",
		hue: 0xe29a2e,
		line: "I was told to carry the bell to the town. There is no town. Nobody told me to put it down.",
		how: "Skates. Half a ton, no brakes, one hook.",
	},
	{
		id: "juno",
		rule: "juno",
		name: "Juno Adeyemi",
		hue: 0xffc400,
		line: "They said I would walk again. I had something quicker in mind.",
		how: "Runs. Nothing between her and the road.",
	},
	{
		id: "benthe",
		rule: "deep",
		name: "Benthe",
		hue: 0xff8d20,
		line: "There was one light at the bottom of the sea. I said I would bring it up.",
		how: "Swims in air. Brings her own light.",
		won: "Three times in one run, come up with air to spare.",
	},
	{
		id: "holt",
		rule: "fox",
		name: "Mrs Holt",
		hue: 0xad4116,
		line: "I was a person for eleven years. I was good at it.",
		how: "Bounds. On four legs when nobody is looking.",
	},
	{
		id: "crake",
		rule: "crow",
		name: "Crake",
		hue: 0xb9650a,
		line: "Two hundred years of bad news, and never late. Tonight it has my name on it.",
		how: "Glides. Short words beat, long words soar.",
		won: "Let go high, or carry far, three times in one run.",
	},
	{
		id: "pavane",
		rule: "puppet",
		name: "Pavane",
		hue: 0xff6a26,
		line: "I have never seen who holds the strings. Lately I think they are running too.",
		how: "Hangs. A mistake cuts a string.",
		won: "Type eighty letters without a mistake.",
	},
	{
		id: "nobody",
		rule: "armour",
		name: "Nobody",
		hue: 0xd3122a,
		line: "There is nobody in here. You can tell me anything.",
		how: "Grinds. Comes apart, and comes back.",
		won: "Ten mistakes, and still get off the hill.",
	},
	{
		id: "atrament",
		rule: "ink",
		name: "Atrament",
		hue: 0xd62a12,
		line: "I was meant to be the full stop. I ran.",
		how: "Pours. Takes the shape of what it touched.",
		won: "Go through three things in one run.",
	},
	{
		id: "ione",
		rule: "ione",
		name: "Ione Vasari",
		hue: 0xe0126e,
		line: "I stopped halfway through 'I do'. I have not stopped since.",
		how: "Strides. In that dress.",
		won: "Read to the end.",
	},
];
