/** Picks the words. A `Teller` speaks for one stretch of road, and remembers what it used so that nothing is told twice too soon.
 * The same facts, memory and seed give the same words. */
import { lineKey, type Memory } from "./memory";
import { nextFloat, pick, type Random, shuffle } from "./random";
import * as voice from "./voice";
import { fillIn } from "./wording";

export type Names = Record<string, string>;

export interface Limits {
	/** The most letters. Without it, one of the shortest lines is picked. */
	max?: number;
	/** The last change to a line before its length is measured. */
	shape?: (line: string) => string;
	/** Kept to if any line fits it. */
	prefers?: (line: string) => boolean;
}

interface Candidate {
	key: string;
	text: string;
	/** The tick it was last read at, or -1. */
	readAt: number;
	/** The next turn of a joke that has begun, or a line about the hat, which gets told while it is news. */
	due: boolean;
}

/** How `voice.ts` marks its lines, and what stands between the turns of a joke there. */
const MARKS = "+-~^";
const TURN = " > ";

/** A line read within this many others is too fresh to hear again. */
const STILL_FRESH = 120;
/** The next turn of a joke waits for at least this many other lines. */
const JOKE_RESTS = 10;
/** Letters over the limit that are better than saying something twice. */
const RATHER_LONGER = 5;
const MUCH_LONGER = 7;

export class Teller {
	/** Keys of the lines picked. They count as read only once the rider gets there. */
	readonly used: string[] = [];
	/** The clause before this one is something I did, so lines marked ~ fit. */
	afterMyDoing = false;
	/** The clause before this one is plain movement, so lines marked ^ fit. */
	afterMovement = false;
	/** How often each line was told in this ride. */
	private readonly told = new Map<string, number>();

	constructor(
		readonly random: Random,
		private readonly memory: Memory,
		/** The last few links. */
		private readonly recentLinks: readonly string[] = [],
		/** The key of every line used in this ride. */
		usedBefore: readonly string[] = [],
		private readonly hasHat = true,
	) {
		for (const key of usedBefore) {
			this.told.set(key, (this.told.get(key) ?? 0) + 1);
		}
	}

	/** One line of a shelf, near enough the one read longest ago. Null if none is short enough. */
	from(
		shelf: string,
		lines: readonly string[],
		names: Names = {},
		{ max, shape = (line) => line, prefers }: Limits = {},
	): string | null {
		const candidates = this.candidates(shelf, lines, names, shape);
		const limit =
			max ?? 4 + Math.min(...candidates.map(({ text }) => text.length));
		const upTo = (length: number) =>
			candidates.filter(({ text }) => text.length <= length);
		const short = upTo(limit);
		if (!short.length) {
			return null;
		}
		const due = upTo(limit + MUCH_LONGER).filter(
			(line) => line.due && line.readAt < this.memory.tick - JOKE_RESTS,
		);
		const unread = (from: Candidate[]) => from.filter(this.isUnread);
		const untold = (from: Candidate[]) => from.filter(this.isUntold);
		// Rather a longer line than the same one twice in one story, or night after night.
		let fitting =
			[
				unread(short),
				unread(upTo(limit + RATHER_LONGER)),
				unread(upTo(limit + MUCH_LONGER)),
				untold(upTo(limit + RATHER_LONGER)),
				untold(candidates),
			].find((from) => from.length) ?? short;
		if (prefers) {
			const preferred = fitting.filter(({ text }) => prefers(text));
			if (preferred.length) {
				fitting = preferred;
			}
		}
		const isAllJokes = lines.every((line) => line.includes(TURN));
		if (due.length && (isAllJokes || nextFloat(this.random) < 0.5)) {
			return this.use(pick(this.random, due));
		}
		return this.use(this.oneOfTheOldest(fitting));
	}

	/** For shelves where every line will do, however long. */
	any(shelf: string, lines: readonly string[], names?: Names): string {
		return this.from(shelf, lines, names, { max: 99 }) as string;
	}

	private candidates(
		shelf: string,
		lines: readonly string[],
		names: Names,
		shape: (line: string) => string,
	): Candidate[] {
		const candidates: Candidate[] = [];
		for (const line of lines) {
			const mark = MARKS.includes(line[0]) ? line[0] : "";
			if (!this.fitsMark(mark)) {
				continue;
			}
			const key = lineKey(shelf, line);
			const turns = (mark ? line.slice(1) : line).split(TURN);
			const isJoke = turns.length > 1;
			const timesTold = this.told.get(key) ?? 0;
			if (isJoke && timesTold >= turns.length) {
				continue;
			}
			const turn = turns[Math.min(timesTold, turns.length - 1)];
			const isAboutHat = mark === "-" || mark === "+";
			candidates.push({
				key,
				text: shape(fillIn(turn, names)),
				readAt: this.used.includes(key)
					? Number.POSITIVE_INFINITY
					: (this.memory.seen[key] ?? -1),
				due: isJoke ? timesTold > 0 : isAboutHat && !timesTold,
			});
		}
		return candidates;
	}

	private fitsMark(mark: string): boolean {
		switch (mark) {
			case "+":
				return this.hasHat;
			case "-":
				return !this.hasHat;
			case "~":
				return this.afterMyDoing;
			case "^":
				return this.afterMovement;
			default:
				return true;
		}
	}

	private isUntold = (line: Candidate): boolean =>
		!this.told.has(line.key) || line.due;

	private isUnread = (line: Candidate): boolean =>
		line.readAt < this.memory.tick - STILL_FRESH ||
		(line.readAt < 0 && this.isUntold(line)) ||
		line.due;

	private oneOfTheOldest(lines: Candidate[]): Candidate {
		const oldestFirst = shuffle(this.random, lines).sort(
			(a, b) => a.readAt - b.readAt,
		);
		const neverRead = oldestFirst.filter(({ readAt }) => readAt < 0).length;
		const oldest = oldestFirst.slice(
			0,
			neverRead || Math.max(1, Math.ceil(oldestFirst.length / 3)),
		);
		const one = pick(this.random, oldest);
		const shortestOfThree = [
			one,
			pick(this.random, oldest),
			pick(this.random, oldest),
		].sort((a, b) => a.text.length - b.text.length)[0];
		// Mostly the shortest of three: a long line is a treat.
		return oldest.length > 5 && nextFloat(this.random) < 0.75
			? shortestOfThree
			: one;
	}

	private use({ key, text }: Candidate): string {
		this.used.push(key);
		return text;
	}

	/** What will join the next stretch to this one. It is laid before the word is chosen, so it has to be true whatever is said. */
	link({
		last,
		taken,
		canBeWhich,
		canBeUntil,
	}: {
		last: string;
		/** First letters that would mean something else there. */
		taken: string;
		canBeWhich: boolean;
		canBeUntil: boolean;
	}): string {
		const fits = (link: string) => !taken.includes(link[0]) && link !== last;
		const bag = [
			...Array<string>(5).fill("so"),
			...Array<string>(2).fill("and"),
			...Array<string>(canBeWhich ? 3 : 0).fill("which"),
			...Array<string>(canBeUntil ? 3 : 0).fill("until"),
		].filter(fits);
		if (bag.length) {
			return pick(this.random, bag);
		}
		const spare = voice.SPARE_LINKS.filter(fits);
		const rested = spare.filter((link) => !this.recentLinks.includes(link));
		return pick(this.random, rested.length ? rested : spare);
	}

	/** The clause that names the next thing and ends where a word goes. `names` are ways to name it, the best first. */
	setup(
		id: voice.SetupId,
		names: Names[],
		max: number,
		link = "",
		result = "",
	): string {
		const every: readonly string[] = voice.SETUPS[id];
		const fresh = every.filter((line) => opensWell(line, link, result));
		const suited = this.suited(fresh.length ? fresh : every);
		for (const naming of names) {
			for (const lines of suited === fresh ? [fresh] : [suited, fresh]) {
				const setup = this.from(id, lines, naming, { max });
				if (setup) {
					return setup;
				}
			}
		}
		const plainest = names[names.length - 1];
		return (
			this.from(id, suited, plainest) ??
			(this.from(id, every, plainest) as string)
		);
	}

	/** Setups that go on from what I just did, more often than not. */
	private suited(setups: readonly string[]): readonly string[] {
		const goingOn = setups.filter(
			(line) =>
				(line[0] === "~" && this.afterMyDoing) ||
				(line[0] === "^" && this.afterMovement),
		);
		if (goingOn.length && nextFloat(this.random) < 0.6) {
			return goingOn;
		}
		return this.afterMyDoing
			? setups.filter((line) => !line.startsWith("and i "))
			: setups;
	}
}

/** Whether a setup can follow: no word opens two clauses in a row, and "and" does not come twice in one breath. */
function opensWell(line: string, link: string, result: string): boolean {
	const opening = line.replace(/^[~^]/, "").split(" ")[0];
	const hasAnd = link === "and" || / and /.test(result);
	return (
		opening !== link &&
		!(hasAnd && opening === "and") &&
		(result !== "" || !["and", "but", "then"].includes(opening))
	);
}
