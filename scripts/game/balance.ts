/**
 * Measures the balance of Come True with stand-in riders. Run after any change to `tuning.ts`, `run-shape.ts` or the words.
 *
 *   bun scripts/game/balance.ts <what> [args]
 *
 *   text [rides] [wpm] [person]            how long lines, clauses and rides are
 *   win [person] [wpm] [rides] [seed]      how often somebody who knows every rule gets to the last page, and what caught the rest
 *   life [wpm] [people] [seed]             somebody new, ride after ride: when they first win
 *   danger [person] [wpm] [rides]          how near the end is, place by place
 *   words [rides]                          how many of the words offered change nothing, and which are best
 *   speed [rides]                          what happens when the game is told the wrong typing speed, or none
 *   passages [seed] [how many]             seven lines from the middle of a ride, to be read cold
 *   taught [people]                        in which ride somebody new first sees each rule happen
 *
 * HEAT=0.95 before any of them makes the end that much slower, to try things out.
 */
import { WORDS } from "../../src/lib/game/ride/content";
import { outlook, outlookAfter } from "../../src/lib/game/ride/dealing";
import {
	Hands,
	type Person,
	rideWith,
	ruleShownBy,
	savedByRun,
} from "../../src/lib/game/ride/hands";
import {
	type Event,
	newSaved,
	pause,
	type Ride,
	type Setup,
	stop,
} from "../../src/lib/game/ride/ride";
import { BLOCKS } from "../../src/lib/game/ride/run-shape";

/** Any run from here on has every rule in it. */
const KNOWS_EVERYTHING = 6;

type Watch = (events: Event[], ride: Ride) => void;

/** One ride by somebody who knows every rule, unless `setup` says otherwise. */
const rideOnce = (
	person: Person,
	wpm: number,
	seed: number,
	setup: Partial<Setup> = {},
	watch?: Watch,
) =>
	rideWith(
		new Hands(person, wpm, seed),
		{ seed, wpm, saved: savedByRun(KNOWS_EVERYTHING), ...setup },
		watch,
	);

// ------------------------------------------------------------------ numbers

const range = (count: number, from = 1) =>
	Array.from({ length: count }, (_, i) => from + i);
const mean = (values: number[]) =>
	values.reduce((sum, value) => sum + value, 0) / values.length;
const percentile = (values: number[], part: number) =>
	[...values].sort((a, b) => a - b)[
		Math.min(values.length - 1, Math.floor(values.length * part))
	];
const percent = (part: number) => `${Math.round(100 * part)}%`;
const countOf = <T>(values: T[], test: (value: T) => boolean) =>
	values.filter(test).length;

function print(name: string, values: number[], digits = 1) {
	const at = (part: number) => percentile(values, part).toFixed(digits);
	console.log(
		`${name.padEnd(44)} mean ${mean(values).toFixed(digits)}  p5 ${at(0.05)}  median ${at(0.5)}  p95 ${at(0.95)}  max ${at(1)}  (${values.length})`,
	);
}

/** Counts by name, the most frequent first. */
class Tally {
	private readonly counts = new Map<string, number>();
	add(name: string) {
		this.counts.set(name, (this.counts.get(name) ?? 0) + 1);
	}
	mostFirst(): [name: string, count: number][] {
		return [...this.counts].sort((a, b) => b[1] - a[1]);
	}
}

// ------------------------------------------------------------------ what can be measured

function text(rides = "40", wpm = "70", person = "casual") {
	const lettersPerSecond = Number(wpm) / 12;
	const lines: number[] = [];
	const clauses: number[] = [];
	const secondsAChoice: number[] = [];
	const secondsAhead: number[] = [];
	const secondsARide: number[] = [];
	let results = 0;
	let repeated = 0;
	for (const seed of range(Number(rides))) {
		const ride = rideOnce(person as Person, Number(wpm), seed, {
			saved: savedByRun(1 + (seed % 6)),
			quiet: seed % 2 === 0,
		});
		secondsARide.push(ride.view().time);
		const told = new Set<string>();
		let saidBefore = 0;
		for (const line of ride.lines()) {
			if (line.scene === "again" || !line.said) {
				continue;
			}
			const head = [line.link, line.result].filter(Boolean).join(" ");
			const length = [head, line.setup].filter(Boolean).join(" ").length;
			lines.push(length);
			clauses.push(line.setup.length);
			secondsAChoice.push((length + line.said.length + 2) / lettersPerSecond);
			if (line.n) {
				secondsAhead.push((length + saidBefore) / lettersPerSecond);
			}
			saidBefore = line.said.length;
			if (line.result) {
				clauses.push(head.length);
				results++;
				repeated += told.has(line.result) ? 1 : 0;
				told.add(line.result);
			}
		}
	}
	print("letters between two choices", lines);
	print("letters in a clause", clauses);
	print(`seconds of typing for a choice at ${wpm} wpm`, secondsAChoice);
	print("seconds from one choice to the next options", secondsAhead);
	print("seconds in a ride", secondsARide, 0);
	console.log(`results said twice in one ride: ${repeated} of ${results}`);
}

function win(person = "casual", wpm = "70", rides = "100", from = "1") {
	const count = Number(rides);
	const ridden = range(count, Number(from)).map((seed) =>
		rideOnce(person as Person, Number(wpm), seed),
	);
	const views = ridden.map((ride) => ride.view());
	const lost = views.filter(({ over }) => over === "lost");
	const won = views.filter(({ over }) => over === "won");
	const reasons = new Tally();
	for (const { why } of lost) {
		reasons.add(
			why
				.replace(/The [a-z]+ /, "X ")
				.replace(/\d+/g, "n")
				.slice(0, 34),
		);
	}
	const lostIn = range(6, 0).map((place) =>
		countOf(lost, ({ chapter }) => chapter === place),
	);
	console.log(
		[
			`${person} ${wpm} wpm: wins ${won.length}/${count} = ${percent(won.length / count)}`,
			`hat lost ${percent(countOf(views, ({ hat }) => !hat) / count)}`,
			`caught in place ${lostIn.join(" ")}`,
			`won rides ${(mean(won.map(({ time }) => time)) / 60).toFixed(1)} min`,
			reasons
				.mostFirst()
				.slice(0, 5)
				.map(([why, times]) => `${times}x ${why}`)
				.join("; "),
		].join(" | "),
	);
}

/** Somebody new, ride after ride, keeping only what the game keeps and what they saw happen. */
function liveThrough(
	rides: number,
	wpm: number,
	seedOf: (run: number) => number,
	afterRide: (ride: Ride, run: number) => void,
	watch?: (events: Event[], ride: Ride, run: number) => void,
) {
	let saved = newSaved();
	const seen = new Set<string>();
	for (const run of range(rides)) {
		const seed = seedOf(run);
		const ride = rideWith(
			new Hands("first-timer", wpm, seed, run, seen),
			{ seed, wpm, saved },
			(events, soFar) => watch?.(events, soFar, run),
		);
		saved = ride.saved();
		afterRide(ride, run);
	}
}

function life(wpm = "70", people = "50", from = "1") {
	const RIDES = 8;
	const NEVER = 99;
	const count = Number(people);
	const winsInRun = new Array<number>(RIDES + 1).fill(0);
	const firstWins: number[] = [];
	let reachedPlaceTwo = 0;
	for (const person of range(count, Number(from))) {
		let firstWin = NEVER;
		liveThrough(
			RIDES,
			Number(wpm),
			(run) => person * 100 + run,
			(ride, run) => {
				const { over, chapter } = ride.view();
				if (over === "won") {
					winsInRun[run]++;
					firstWin = Math.min(firstWin, run);
				}
				if (run === 1 && (over === "won" || chapter >= 2)) {
					reachedPlaceTwo++;
				}
			},
		);
		firstWins.push(firstWin);
	}
	const wonBy = range(RIDES).map(
		(run) =>
			`${run}: ${percent(countOf(firstWins, (first) => first <= run) / count)}`,
	);
	console.log(
		[
			`first-timer ${wpm} wpm, ${count} people: ride 1 reaches place 2 ${percent(reachedPlaceTwo / count)}`,
			`has won by ride ${wonBy.join(", ")}`,
			`wins in each ride ${winsInRun
				.slice(1)
				.map((wins) => percent(wins / count))
				.join(" ")}`,
			`median first win: ride ${percentile(firstWins, 0.5)}`,
		].join(" | "),
	);
}

function danger(person = "casual", wpm = "70", rides = "40") {
	const HALF_OF_LONGEST = 17;
	const leads: number[][] = [];
	const closest: number[] = [];
	for (const seed of range(Number(rides))) {
		let least = Number.POSITIVE_INFINITY;
		rideOnce(person as Person, Number(wpm), seed, {}, (_, ride) => {
			const { chapter, lead } = ride.view();
			leads[chapter] ??= [];
			leads[chapter].push(lead);
			if (chapter === 1) {
				least = Math.min(least, lead);
			}
		});
		if (Number.isFinite(least)) {
			closest.push(least);
		}
	}
	print("closest it comes in place 1, letters", closest, 0);
	for (const [place, values] of leads.entries()) {
		print(`lead in place ${place}, letters`, values, 0);
	}
	for (const [place, values] of leads.entries()) {
		const near = countOf(values, (lead) => lead < HALF_OF_LONGEST);
		console.log(
			`place ${place}: the end is within half its longest lead ${percent(near / values.length)} of the time`,
		);
	}
}

function words(rides = "60") {
	const NOTHING = 0.01;
	const best = new Tally();
	const spreads: number[] = [];
	let offered = 0;
	let silent = 0;
	for (const seed of range(Number(rides))) {
		let measured = -1;
		rideOnce("casual", 70, seed, {}, (_, { state }) => {
			const { stage, lineIndex, lines, world } = state;
			if (stage !== "gap" || lineIndex === measured) {
				return;
			}
			measured = lineIndex;
			const { gap } = lines[lineIndex];
			const plain = gap.options.filter(({ word, up }) => word && !up);
			if (gap.kind !== "word" || gap.undone || plain.length < 2) {
				return;
			}
			const now = outlook(world);
			const values = plain
				.map((option) => ({
					word: option.text,
					value: outlookAfter(world, gap.on, WORDS[option.text]),
				}))
				.sort((a, b) => b.value - a.value);
			offered += values.length;
			silent += countOf(values, ({ value }) => Math.abs(value - now) < NOTHING);
			best.add(values[0].word);
			spreads.push(values[0].value - values[values.length - 1].value);
		});
	}
	const favourites = best
		.mostFirst()
		.map(([word, times]) => `${word} ${percent(times / spreads.length)}`);
	console.log(
		`${spreads.length} gaps, ${offered} words offered: ${percent(silent / offered)} change nothing. Best word: ${favourites.join(", ")}`,
	);
	print("letters between the best and worst word", spreads);
}

function speed(rides = "100") {
	const count = Number(rides);
	for (const told of [55, 70, 85, undefined]) {
		const wins = countOf(
			range(count),
			(seed) =>
				rideOnce("casual", 70, seed, { wpm: told }).view().over === "won",
		);
		console.log(
			`types at 70, the game was told ${told ?? "nothing"}: casual wins ${percent(wins / count)}`,
		);
	}
}

function passages(from = "1", count = "12") {
	const LINES = 7;
	for (const seed of range(Number(count), Number(from))) {
		const run = 1 + (seed % 7);
		const lines = rideOnce(seed % 3 ? "casual" : "planner", 70, seed, {
			saved: savedByRun(run),
		})
			.lines()
			.filter(({ scene, said }) => scene !== "again" && said);
		const start = Math.max(
			0,
			Math.min(lines.length - LINES, (seed * 37) % lines.length),
		);
		const passage = lines
			.slice(start, start + LINES)
			.map((line) => `${pause(line)}${line.said.toUpperCase()}${stop(line)}`)
			.join("")
			.replace(/,? $/, "");
		console.log(
			`\n**${seed}**, run ${run}, ${lines[start].place}. ${passage}.`,
		);
	}
}

function taught(people = "60") {
	const RIDES = 6;
	const count = Number(people);
	const rules = new Map<string, { firstRuns: number[]; scenes: Tally }>();
	for (const person of range(count)) {
		const seen = new Set<string>();
		liveThrough(
			RIDES,
			70,
			(run) => person * 100 + run,
			() => {},
			(events, { state }, run) => {
				for (const rule of events.map(ruleShownBy)) {
					if (!rule || seen.has(rule)) {
						continue;
					}
					seen.add(rule);
					const found = rules.get(rule) ?? {
						firstRuns: [],
						scenes: new Tally(),
					};
					rules.set(rule, found);
					found.firstRuns.push(run);
					found.scenes.add(state.lines[state.lineIndex].scene);
				}
			},
		);
	}
	const rows = [...rules]
		.map(([rule, { firstRuns, scenes }]) => ({
			rule,
			sawIt: firstRuns.length,
			usualRun: percentile(firstRuns, 0.5),
			scene: scenes.mostFirst()[0][0],
		}))
		.sort((a, b) => a.usualRun - b.usualRun || b.sawIt - a.sawIt);
	for (const { rule, sawIt, usualRun, scene } of rows) {
		console.log(
			`${rule.padEnd(12)} seen by ${percent(sawIt / count).padStart(4)}, usually first in ride ${usualRun}, most often in "${scene}"`,
		);
	}
}

const MEASURES: Record<string, (...args: string[]) => void> = {
	text,
	win,
	life,
	danger,
	words,
	speed,
	passages,
	taught,
};

const [what = "", ...args] = process.argv.slice(2);
const measure = MEASURES[what];
if (!measure) {
	console.error(`Say what to measure: ${Object.keys(MEASURES).join(", ")}.`);
	process.exit(1);
}
for (const block of BLOCKS) {
	block.heat *= Number(process.env.HEAT ?? 1);
}
measure(...args);
