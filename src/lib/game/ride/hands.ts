/** Stand-ins with human hands: for tests, for balancing, and for showing a ride on the page. They see the road and nothing else, and they
 * type through `key` and `tick` like anyone. They show whether choices matter and whether a pace is fair. They say nothing about fun. */
import type { Say } from "./content";
import { outlook } from "./dealing";
import { chew, haste } from "./holding";
import { meet } from "./meeting";
import { applyMove } from "./moves";
import { createRandom, hash, nextFloat, type Random } from "./random";
import {
	type Event,
	newSaved,
	type Option,
	Ride,
	type Saved,
	type Setup,
} from "./ride";
import { LESSONS, TAUGHT } from "./scenes";
import type { Hit } from "./upgrades";
import { tell, wear } from "./world";
import { cloneWorld, findThing, landsAs, type World } from "./world-state";

/** A planner knows every rule and thinks ahead. A casual rider looks at one thing at a time. A first-timer does too, and counts only on
 * rules already seen. A first-word types whatever stands first. */
export type Person = "first-timer" | "casual" | "planner" | "first-word";

interface Habits {
	/** Seconds of reading and deciding before the first letter of a word, on top of typing. */
	reads: number;
	/** Chance of a wrong key. */
	slips: number;
	/** How uneven the keys are: spread of the log of the time between two. */
	sway: number;
	/** Seconds lost to a wrong key. */
	stumble: number;
}
const HABITS: Record<Person, Habits> = {
	"first-timer": { reads: 0.95, slips: 0.05, sway: 0.42, stumble: 0.35 },
	casual: { reads: 0.6, slips: 0.035, sway: 0.36, stumble: 0.25 },
	planner: { reads: 0.7, slips: 0.02, sway: 0.3, stumble: 0.2 },
	"first-word": { reads: 0.25, slips: 0.035, sway: 0.36, stumble: 0.25 },
};

/** Seconds a letter at one word a minute, a word being five letters. */
const SECONDS_AT_ONE_WPM = 12;
/** Spaces take a little longer than letters. Together they average 1. */
const SPACE_TAKES = 1.12;
const LETTER_TAKES = 0.976;
/** Seconds to notice that a word may go on. */
const LOOKS_FURTHER = 0.15;
const LIKELY_SLIPS = "etaoinshr";

/** Letters that the end's speed is worth. The same as in `dealing.ts`. */
const LETTERS_AT_SPEED = 60;

/** The id of the rule that an event shows, or "". */
export function ruleShownBy(event: Event): string {
	if (event.kind === "met") {
		return event.how;
	}
	if (event.kind !== "chain") {
		return "";
	}
	return event.what === "eat" && event.b === "end" ? "eaten" : event.what;
}

export class Hands {
	private readonly habits: Habits;
	private readonly random: Random;
	private hasSlipped = false;

	constructor(
		readonly person: Person,
		readonly wpm: number,
		seed: number,
		/** How many rides this one makes, counted from 1. First-timers get quicker and surer. */
		readonly run = 1,
		/** Everything this person has seen happen. */
		readonly seen: Set<string> = new Set(),
	) {
		this.habits = HABITS[person];
		this.random = createRandom(hash(`${person} ${wpm} ${seed}`));
	}

	/** One key: waits as long as a person would, then types it. */
	go(ride: Ride): Event[] {
		const { stage } = ride.state;
		const wanted = ride.wants();
		let wait = this.secondsBefore(wanted[0]);
		let key = wanted[0];
		if (stage === "gap") {
			key = this.chooseOption(ride).text[0];
			wait += this.secondsReading();
		} else if (stage === "branch") {
			const { options } = ride.state;
			const further = this.chooseFurther(ride, options);
			key = further ? further.text[0] : wanted[wanted.length - 1];
			wait += options.length ? LOOKS_FURTHER : 0;
		}
		wait += this.hasSlipped ? this.habits.stumble : 0;
		const slip = this.slip();
		this.hasSlipped = slip !== null;
		if (slip && !wanted.includes(slip)) {
			key = slip;
		}
		const events = ride.tick(wait);
		if (ride.state.stage !== "done") {
			events.push(...ride.key(key));
		}
		this.watch(events);
		return events;
	}

	private watch(events: Event[]) {
		for (const event of events) {
			if (event.kind === "chain") {
				this.seen.add(event.what);
			} else if (event.kind === "met") {
				this.seen.add(event.how);
			}
		}
	}

	// ------------------------------------------------------------------ fingers

	/** Its average is what the typing speed says, before any reading. */
	private secondsBefore(key: string): number {
		const { sway } = this.habits;
		const average = SECONDS_AT_ONE_WPM / this.wpm;
		return (
			average *
			(key === " " ? SPACE_TAKES : LETTER_TAKES) *
			Math.exp(this.normal() * sway - (sway * sway) / 2)
		);
	}

	private secondsReading(): number {
		const learning =
			this.person === "first-timer" ? Math.max(0.65, 1.1 - this.run * 0.1) : 1;
		return this.habits.reads * learning * Math.exp(this.normal() * 0.35 - 0.06);
	}

	/** The key hit by mistake, or null. It may be the right one after all. */
	private slip(): string | null {
		const learning =
			this.person === "first-timer"
				? Math.max(0.75, 1.06 - this.run * 0.06)
				: 1;
		return nextFloat(this.random) < this.habits.slips * learning
			? LIKELY_SLIPS[Math.floor(nextFloat(this.random) * LIKELY_SLIPS.length)]
			: null;
	}

	/** A number from the normal distribution. */
	private normal(): number {
		return (
			Math.sqrt(-2 * Math.log(1 - nextFloat(this.random))) *
			Math.cos(2 * Math.PI * nextFloat(this.random))
		);
	}

	// ------------------------------------------------------------------ choosing

	private chooseOption(ride: Ride): Option {
		const { options, lines, lineIndex, world } = ride.state;
		if (this.person === "first-word" || options.length < 2) {
			return options[0];
		}
		if (lines[lineIndex].gap.kind !== "word") {
			return options[Math.floor(nextFloat(this.random) * options.length)];
		}
		const asUnderstood = this.understand(world);
		const scores = options.map((option) => this.score(asUnderstood, option));
		return options[scores.indexOf(Math.max(...scores))];
	}

	/** How good an option looks, with some noise for haste and whim. */
	private score(world: World, option: Option): number {
		if (option.followedBy) {
			const best = option.followedBy.map((next) => this.score(world, next));
			return Math.max(...best) - 2;
		}
		const [first] = option.hits;
		if (!first) {
			return 0;
		}
		const noise = nextFloat(this.random);
		if (this.person === "planner") {
			return outlookAfterHits(world, option.hits) + noise * 9;
		}
		if ("say" in first) {
			const whim =
				this.person === "casual" ? 8 : Math.max(8, 20 - 2.5 * this.run);
			return glance(world, first.to, first.say) + noise * whim;
		}
		return noise * 8 - 3;
	}

	/** Whether to go on after a word, and how. Null is to ride on. */
	private chooseFurther(ride: Ride, options: Option[]): Option | null {
		if (this.person === "first-word" || !options.length) {
			return null;
		}
		if (this.person === "first-timer" && this.run < 3) {
			return nextFloat(this.random) < 0.15 ? options[0] : null;
		}
		const { world } = ride.state;
		const now = outlook(world);
		const worthIt =
			this.person === "planner" ? 2 : 5 + nextFloat(this.random) * 8;
		let best: Option | null = null;
		let bestValue = now + worthIt;
		for (const option of options) {
			for (const { hits } of option.followedBy ?? [option]) {
				const value = outlookAfterHits(world, hits);
				if (value > bestValue) {
					bestValue = value;
					best = option;
				}
			}
		}
		return best;
	}

	/** The world as this person understands it: a first-timer does not count on rules never seen. */
	private understand(world: World): World {
		if (this.person !== "first-timer") {
			return world;
		}
		const understood = cloneWorld(world);
		const unseen = [...TAUGHT, "steam", "catch"].filter(
			(rule) => !this.seen.has(rule),
		);
		understood.untaught = [...new Set([...world.untaught, ...unseen])];
		return understood;
	}
}

function outlookAfterHits(world: World, hits: Hit[]): number {
	const trial = cloneWorld(world);
	applyMove(trial, { do: "say", hits });
	return outlook(trial);
}

/** One thing at a time: how I get past it and how long it holds the end. No chains, and nothing about what comes next. */
function glance(world: World, name: string, said: Say): number {
	const { end, me, things, passed, untaught } = world;
	const now = findThing(world, name);
	if (!now || now.who === "me") {
		return 0;
	}
	const say = landsAs(world, said);
	const then = { ...now };
	if (now.who === "end") {
		wear(then, say, untaught, { outright: true });
		return (haste(now) - haste(then)) * LETTERS_AT_SPEED;
	}
	tell(then, say);
	const holdsLonger = chew(then, end, untaught) - chew(now, end, untaught);
	if (things.indexOf(now) < passed) {
		return holdsLonger;
	}
	return (
		meet(then, { ...me }, untaught).letters -
		meet(now, { ...me }, untaught).letters +
		holdsLonger / 2
	);
}

/** What somebody has kept by the time of this run, if they saw every lesson on the way. */
export const savedByRun = (run: number): Saved => ({
	...newSaved(),
	runs: run - 1,
	known: LESSONS.filter((lesson) => lesson.run < run).map(({ id }) => id),
});

/** Far more keys than any ride has. */
const MOST_KEYS = 30000;

/** A whole ride, until it is decided. `watch` sees the events of every key. */
export function rideWith(
	hands: Hands,
	setup: Setup,
	watch?: (events: Event[], ride: Ride) => void,
): Ride {
	const ride = Ride.start(setup);
	for (let i = 0; i < MOST_KEYS && !ride.state.over; i++) {
		const events = hands.go(ride);
		watch?.(events, ride);
	}
	return ride;
}
