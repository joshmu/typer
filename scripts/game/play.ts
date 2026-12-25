/**
 * Prints rides of Come True as text, played by a stand-in through the same `key` and `tick` as a person's hands.
 *
 *   bun scripts/game/play.ts [seed] [run] [wpm] [person] [notes|plain|book]
 *   bun scripts/game/play.ts stories [seed]
 *
 * person: planner, casual, first-timer or first-word.
 * notes:  every choice, with what was offered and what came of it. The default.
 * plain:  only the sentence, a line for each choice, with the words that were typed in capitals.
 * book:   the notes, and then the page as the book has it.
 * stories: one stand-in's first five finished rides, each begun from the last gap of the one before.
 */
import { Hands, type Person, savedByRun } from "../../src/lib/game/ride/hands";
import {
	type Event,
	type Line,
	pause,
	Ride,
	type Setup,
	stop,
} from "../../src/lib/game/ride/ride";

/** What an event did, in a few words, or "" for those that say nothing here. */
function describeEvent(event: Event): string {
	switch (event.kind) {
		case "chain":
			return event.what === "takes after"
				? `the end has eaten the ${event.b}`
				: [event.a, event.what, event.b].filter(Boolean).join(" ");
		case "met":
			return `${event.how} ${event.thing} ${event.letters > 0 ? "+" : ""}${event.letters}`;
		case "held":
			return `the ${event.thing} holds the end for ${event.letters}`;
		case "hurt":
			return "MY HAT";
		default:
			return "";
	}
}

const headOf = ({ link, result }: Line) =>
	[link, result].filter(Boolean).join(" ");

const plainLine = (line: Line) =>
	`${[headOf(line), line.setup].filter(Boolean).join(" ")} ${line.said.toUpperCase()}`;

function lineWithNotes(line: Line, notes: string[], lead: number): string {
	const head = headOf(line);
	const offered = line.gap.options
		.map(({ text, followedBy }) => (followedBy ? `${text}..` : text))
		.join("/");
	return [
		head && `${head} | `,
		`${line.setup} [${line.said.toUpperCase()}] of ${offered}`,
		notes.length ? `\n        ${notes.join("; ")}` : "",
		`  (lead ${Math.round(lead)})`,
	].join("");
}

function playOne(args: string[]) {
	const [seed = "1", run = "5", wpm = "70", person = "planner", how = "notes"] =
		args;
	const ride = Ride.start({
		seed: Number(seed),
		wpm: Number(wpm),
		saved: savedByRun(Number(run)),
	});
	const hands = new Hands(
		person as Person,
		Number(wpm),
		Number(seed),
		Number(run),
	);
	const isPlain = how === "plain";
	let scene = "";
	let printed = 0;
	let notes: string[] = [];
	const print = (line: Line) => {
		const { time, lead } = ride.view();
		if (line.scene !== scene) {
			scene = line.scene;
			console.log(
				isPlain ? "" : `\n  -- ${scene}, ${line.place}, ${Math.round(time)} s`,
			);
		}
		console.log(isPlain ? plainLine(line) : lineWithNotes(line, notes, lead));
		notes = [];
	};
	while (!ride.view().over) {
		const events = hands.go(ride);
		notes.push(...events.map(describeEvent).filter(Boolean));
		// Every line but the one the rider is on: that one has more to come.
		while (printed < ride.view().line) {
			print(ride.lines()[printed]);
			printed++;
		}
	}
	const page = ride.page();
	if (!page) {
		return;
	}
	if (page.won) {
		print(ride.lines()[printed]);
	}
	if (how === "book") {
		console.log(`\n${page.text.join("\n\n")}`);
	}
	console.log(
		`\n"${page.title}"  ${page.won ? "finished" : `caught. ${page.why}`}  ${page.seconds} s`,
	);
}

const STORIES = 5;

/** Rides that are caught are ridden again from another seed, and only counted. Nothing else is picked out. */
function playStories(firstSeed: number) {
	let setup: Setup = { seed: firstSeed, wpm: 70 };
	const seen = new Set<string>();
	console.log(
		"# Five stories\n\nOne stand-in's first five rides. Capitals are the words typed at a choice.",
	);
	for (let run = 1; run <= STORIES; run++) {
		let caught = 0;
		let ride = Ride.start(setup);
		let hands = new Hands("planner", 70, setup.seed, run, seen);
		while (ride.state.over !== "won") {
			if (ride.state.over === "lost") {
				caught++;
				setup = { ...setup, seed: setup.seed + 1 };
				ride = Ride.start(setup);
				hands = new Hands("planner", 70, setup.seed, run, seen);
			}
			hands.go(ride);
		}
		while (!ride.next() || ride.state.stage !== "done") {
			hands.go(ride);
		}
		printStory(ride, run, caught);
		setup = ride.next() as Setup;
	}
}

function printStory(ride: Ride, run: number, caught: number) {
	const page = ride.page();
	const lines = ride.lines().filter(({ scene }) => scene !== "again");
	const last = ride.lines()[lines.length];
	const paragraphs: string[] = [];
	let place = "";
	for (const line of lines) {
		if (line.place !== place) {
			place = line.place;
			paragraphs.push("");
		}
		paragraphs[paragraphs.length - 1] +=
			`${pause(line)}${line.said.toUpperCase()}${stop(line)}`;
	}
	const seconds = page?.seconds ?? 0;
	console.log(
		[
			`\n## ${run}. ${page?.title}`,
			`${caught ? `Caught first: ${caught}. ` : ""}${Math.floor(seconds / 60)} min ${seconds % 60} s, ${lines.length} choices.`,
			...paragraphs.map((text) => text.replace(/, $/, "")),
			`*${last.setup} ${last.said.toUpperCase()}*`,
		].join("\n\n"),
	);
}

const args = process.argv.slice(2);
if (args[0] === "stories") {
	playStories(Number(args[1] ?? 1));
} else {
	playOne(args);
}
