/** Says what came of the last choice, in one clause. It reads what happened off the world and says the thing that mattered most. */
import { type Say, WORDS } from "./content";
import { nextInt } from "./random";
import type { Names, Teller } from "./teller";
import * as voice from "./voice";
import { fillIn, isStateOfAffairs, LONGEST_CLAUSE } from "./wording";
import type { Reaction } from "./world";

/** How I got past one thing. */
export interface Encounter {
	noun: string;
	how: string;
	/** The word on me that made it go that way, or "". */
	myWord: string;
	/** The word that rubbed off, or "". */
	rubbedOff: string;
}

/** Everything the clause may be about. */
export interface Facts {
	/** What the last gap asked for. */
	kind: "word" | "cast" | "place" | "learn" | "sell" | "buy";
	/** What was typed there. For `learn`, the id of the upgrade. */
	said: string;
	/** The word that came true, or "". */
	word: string;
	/** Who it was said of. */
	on: string[];
	reactions: Reaction[];
	/** What an upgrade did that no word says: itself, become, like or swap. */
	turned: string;
	/** What I met since. */
	met: Encounter[];
	/** The word that joins this to the choice before. */
	link: string;
	/** The choice ended on the thing itself, so "which" can only mean that. */
	isNear: boolean;
	/** The thing is behind me, and the end is coming for it. */
	isInTheWay: boolean;
	quiet: boolean;
	/** The word did not stick. */
	crossedOut: boolean;
	/** The end wears what it eats, and the player has been shown that. */
	endTakesAfterFood: boolean;
	/** This is the lesson on what rubs off, so always say it. */
	mustSayRubbedOff: boolean;
	/** Who the word was also said of, by the law of the valley, or "". */
	echo: string;
}

/** What every part below needs to pick a line. */
interface Telling {
	teller: Teller;
	facts: Facts;
	max: number;
	/** The one thing the clause is about, which can be called "it", or "". */
	noun: string;
	shape: (line: string) => string;
	prefers: (line: string) => boolean;
}

export function tellResult(teller: Teller, facts: Facts, max: number): string {
	const noun = nounOf(facts);
	const telling: Telling = {
		teller,
		facts,
		max,
		noun,
		shape: (line) => afterLink(line, facts, noun),
		prefers: (line) => suitsLink(line, facts.link),
	};
	const { kind, said } = facts;
	switch (kind) {
		case "place":
			return tell(telling, "law", voice.LAW[said]);
		case "learn":
			return tell(
				telling,
				"learnt",
				voice.LEARNT[said as keyof typeof voice.LEARNT],
			);
		case "cast":
			return tell(telling, "in", voice.NOUN_IN, { N: said });
		case "sell":
			return tell(telling, "sold", voice.SOLD, { W: said });
		case "buy":
			return tell(telling, "bought", voice.BOUGHT, { W: said });
		case "word":
			return tellWord(telling);
	}
}

/** The first of these that applies is what mattered most. */
function tellWord(telling: Telling): string {
	const { teller, facts, noun, shape, prefers } = telling;
	if (facts.crossedOut) {
		return teller.from(
			"crossed",
			voice.CROSSED,
			{ N: noun },
			{ max: 20, shape, prefers },
		) as string;
	}
	const encounter =
		facts.met.find((met) => facts.on.includes(met.noun)) ??
		facts.met[facts.met.length - 1];
	return (
		tellSelfReaction(telling) ??
		tellChain(telling, encounter) ??
		(encounter && tellEncounter(telling, encounter)) ??
		tellTurned(telling) ??
		tellPlainWord(telling)
	);
}

// ------------------------------------------------------------------ fitting a line to its place

function nounOf({ kind, said, on }: Facts): string {
	if (kind === "cast") {
		return said;
	}
	return kind === "word" && on.length === 1 && on[0] !== "me" ? on[0] : "";
}

/** Says "it" where that is clear. After "which" the clause leaves the thing out: "the river is frozen which | i skate over". */
function afterLink(line: string, facts: Facts, noun: string): string {
	const text = noun
		? line.replace(new RegExp(`\\bthe ${noun}\\b`, "g"), "it")
		: line;
	if (facts.link !== "which") {
		return text;
	}
	if (!facts.isNear || !noun) {
		return `means ${text}`;
	}
	if (text.startsWith("it ")) {
		return text.slice("it ".length);
	}
	const endsOnIt = / it$/.test(text) && !/ (and|so|but) /.test(text);
	const rest = endsOnIt ? text.slice(0, -" it".length) : "";
	return rest && !rest.includes(" it ") ? rest : `means ${text}`;
}

function suitsLink(line: string, link: string): boolean {
	switch (link) {
		case "which":
			return !line.startsWith("means ");
		case "until":
			return !isStateOfAffairs(line);
		case "so":
			return !line.includes(" so ");
		case "and":
			return !line.includes(" and ");
		default:
			return true;
	}
}

/** A line of this shelf, short enough if there is one. */
function tell(
	{ teller, max, shape, prefers }: Telling,
	shelf: string,
	lines: readonly string[],
	names: Names = {},
): string {
	return (teller.from(shelf, lines, names, { max, shape, prefers }) ??
		teller.from(shelf, lines, names, { shape, prefers })) as string;
}

// ------------------------------------------------------------------ what happened

/** The word met the one that was there before, on me or on the end. */
function tellSelfReaction(telling: Telling): string | null {
	const { reactions, on } = telling.facts;
	const reaction = reactions.find(
		({ a }) => a.who !== "thing" && on[0] === a.who,
	);
	if (!reaction) {
		return null;
	}
	const { id, a } = reaction;
	const lines = (a.who === "end" ? voice.END_REACTS : voice.ME_REACTS)[id];
	return lines ? tell(telling, `self.${a.who}.${id}`, lines) : null;
}

/** Things did something to each other, and then perhaps I got past one of them. */
function tellChain(
	telling: Telling,
	encounter: Encounter | undefined,
): string | null {
	const { facts, max, noun, shape } = telling;
	const { echo, link } = facts;
	const chain = facts.reactions.filter(
		({ a, b }) => a.who === "thing" && b?.who !== "end",
	);
	if (!chain.length) {
		return null;
	}
	const echoed = echo && chain.find(({ a, b }) => !b && a.noun === echo);
	if (echoed) {
		return shape(
			`the echo hits the ${echo} and ${voice.CHAIN_BRIEFLY[echoed.id]}`,
		);
	}
	const clause = tellReactions(telling, chain);
	if (!encounter || encounter.how === "gone" || link === "which") {
		return clause;
	}
	const briefly = voice.MEET_BRIEFLY[encounter.how];
	const andThen =
		encounter.noun === noun
			? briefly
			: briefly.replace(/\bit\b/, `the ${encounter.noun}`);
	const both = `${clause} and ${andThen}`;
	return both.length <= max + 4 ? both : clause;
}

/** How much a reader wants to know of each reaction. */
const WEIGHT: Record<string, number> = {
	eat: 5,
	ash: 5,
	mush: 5,
	shatter: 5,
	wake: 3,
	ice: 3,
	melt: 2,
	steam: 2,
	catch: 2,
	chill: 2,
	calm: 2,
};
const weightOf = ({ id }: Reaction) => WEIGHT[id] ?? 1;

/** The first thing that happened, and the weightiest that it led to if there is room for both. */
function tellReactions(telling: Telling, chain: Reaction[]): string {
	const { teller, max, shape, prefers } = telling;
	const [first, ...rest] = chain;
	const inFull = ({ id, a, b }: Reaction, limit: number | undefined) => {
		const limits = { max: limit, shape, prefers };
		return b
			? teller.from(
					`chain.${id}`,
					voice.CHAIN[id],
					{ A: a.noun, B: b.noun },
					limits,
				)
			: teller.from(`self.${id}`, voice.CHAIN_SELF[id], { A: a.noun }, limits);
	};
	const later = rest.length
		? rest.reduce((a, b) => (weightOf(b) >= weightOf(a) ? b : a))
		: null;
	if (later?.b) {
		const briefly = voice.CHAIN_BRIEFLY[later.id];
		const ending =
			later.id === "steam"
				? briefly
				: `the ${later.a.noun} ${fillIn(briefly, { B: later.b.noun })}`;
		// Exactly no room counts as no limit, and takes one of the shortest lines.
		const room = max - ending.length - " and ".length;
		const start = inFull(first, room || undefined);
		if (start) {
			return `${start} and ${ending}`;
		}
	}
	const main = later && weightOf(later) > weightOf(first) ? later : first;
	return (inFull(main, max) ?? inFull(main, 30) ?? inFull(main, 99)) as string;
}

/** I got to a thing, and past it. */
function tellEncounter(telling: Telling, encounter: Encounter): string {
	const { teller, facts, max, noun } = telling;
	const { how, myWord, rubbedOff } = encounter;
	const fitting = voice.MEET[how].filter(
		(line) =>
			(myWord || !/\bW\b/.test(line)) &&
			(encounter.noun === noun || /\bN\b/.test(line)),
	);
	const clause = tell(
		telling,
		`meet.${how}`,
		fitting.length ? fitting : voice.MEET.pass,
		{ N: encounter.noun, W: myWord || "ready" },
	);
	const saysRubbedOff =
		rubbedOff &&
		!/ and /.test(clause) &&
		(facts.mustSayRubbedOff || (max > 18 && nextInt(teller.random, 3) === 0));
	if (!saysRubbedOff) {
		return clause;
	}
	const hasThingAsSubject = /^(it|the|carries|bites) /.test(clause);
	const ending = teller.any(
		"rubbed",
		voice.RUBBED.filter(
			(line) => hasThingAsSubject || !line.includes("leaves"),
		),
		{ W: rubbedOff },
	);
	const room = LONGEST_CLAUSE + 6 - facts.link.length;
	return clause.length + ending.length < room ? `${clause} ${ending}` : clause;
}

/** An upgrade did something that is not a word. */
function tellTurned(telling: Telling): string | null {
	const { turned, on } = telling.facts;
	return turned
		? tell(
				telling,
				`turned.${turned}`,
				voice.TURNED[turned as keyof typeof voice.TURNED],
				{ N: on[0] },
			)
		: null;
}

const poleOf = ([axis, dir]: Say): voice.Pole =>
	`${axis}${dir > 0 ? "+" : "-"}`;

/** Nothing happened but the word itself. */
function tellPlainWord(telling: Telling): string {
	const { teller, facts, shape } = telling;
	const { on, echo } = facts;
	const say = WORDS[facts.word];
	if (!say) {
		return "nobody can say why";
	}
	const pole = poleOf(say);
	if (on.length > 1) {
		return on.includes("me")
			? tell(telling, `all.${pole}`, voice.ALL[pole])
			: tell(telling, `both.${pole}`, voice.BOTH[pole]);
	}
	if (echo && nextInt(teller.random, 2) === 0) {
		return shape(`the echo gets the ${echo} too`);
	}
	const [name, shelf] = shelfFor(facts);
	return tell(telling, `${name}.${pole}`, shelf[pole], { N: on[0] });
}

/** What a word does depends on who it was said of, and on whether the end is on its way to it. */
function shelfFor(
	facts: Facts,
): [name: string, shelf: Record<voice.Pole, string[]>] {
	const { isInTheWay, quiet, endTakesAfterFood } = facts;
	const about = facts.on[0];
	if (about === "end") {
		return ["end", voice.END];
	}
	if (about === "me") {
		return ["me", voice.ME];
	}
	if (about === "hill" && !isInTheWay) {
		return ["hill", voice.HILL];
	}
	if (!isInTheWay || quiet) {
		return ["show", voice.SHOW];
	}
	return endTakesAfterFood ? ["rubs", voice.RUBS] : ["hold", voice.HOLD];
}
