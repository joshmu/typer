/** Lays the next stretch of road: what it says, and what its gap offers. It is tried out on a copy of the world first, so the words are
 * true when the rider gets there. */
import { linkAfter } from "./linking";
import { wayOf } from "./meeting";
import { remember } from "./memory";
import { fillGap } from "./offers";
import { blocksOf } from "./planning";
import { createRandom, hash, type Random } from "./random";
import {
	type Gap,
	hasHat,
	type Line,
	type Mark,
	type Plan,
	type RideState,
} from "./ride-state";
import { reachMarks } from "./riding";
import { easeHeat, heatAtSpeed } from "./run-shape";
import { type Staged, stageBeat } from "./staging";
import { Teller } from "./teller";
import { cloneWorld, type World } from "./world-state";
import { writeWords } from "./writing";

/** `again`: a further option changed the world, so the line that was laid for the first one is laid once more. */
export function layNextLine(ride: RideState, again: boolean) {
	const previous = ride.lines[ride.lineIndex] as Line | undefined;
	if (again) {
		takeBackLine(ride);
	}
	ride.beforeLaying = {
		plan: copyPlan(ride.plan),
		known: [...ride.known],
		untaught: [...ride.world.untaught],
	};
	const n = ride.lines.length;
	// Each line has a seed of its own, so what is laid does not depend on how the rider got here.
	const random = createRandom(hash(`${ride.setup.seed}:${n}`));
	const trial = cloneWorld(ride.world);
	const staged = stageBeat(ride, trial, random);
	if (!staged) {
		return;
	}
	const line = writeLine(ride, n, previous, staged, trial, random);
	ride.lines.push(line);
	const { gap } = line;
	if (!staged.beat.rest) {
		ride.world.inQuestion =
			gap.on.length === 1 && gap.kind === "word" ? gap.on[0] : "";
	}
	ride.pending.push({ kind: "laid", line: n });
	if (n === 0) {
		remember(ride.memory, line.used);
		reachMarks(ride);
	}
}

function takeBackLine(ride: RideState) {
	const before = ride.beforeLaying;
	if (before) {
		ride.plan = before.plan;
		ride.known = before.known;
		ride.world.untaught = before.untaught;
		ride.lines.length = ride.lineIndex + 1;
	}
}

const copyPlan = (plan: Plan): Plan => JSON.parse(JSON.stringify(plan));

/** After every fork the end takes the long way round. */
const HEAT_AT_REST = 0.6;

function writeLine(
	ride: RideState,
	n: number,
	previous: Line | undefined,
	staged: Staged,
	trial: World,
	random: Random,
): Line {
	const { plan, setup, lines } = ride;
	const { beat, on, met, coming } = staged;
	const teller = new Teller(
		createRandom(hash(`${setup.voice ?? setup.seed}/${n}`)),
		ride.memory,
		lines.slice(-3).map((line) => line.link),
		lines.flatMap((line) => line.used),
		hasHat(ride),
	);
	const words = writeWords(ride, teller, previous, staged, trial, random);
	const gap: Gap = {
		kind: beat.gap ?? "word",
		on,
		options: [],
		...(beat.red ? { red: true } : {}),
		...(beat.undone ? { undone: true } : {}),
	};
	fillGap(ride, gap, beat, trial, random);
	const { chapter, heat } = blocksOf(ride)[plan.block];
	return {
		n,
		scene: plan.scene,
		chapter,
		place: ride.place,
		heat:
			heat *
			(beat.rest ? HEAT_AT_REST : 1) *
			easeHeat(ride.run) *
			heatAtSpeed(ride.lettersPerSecond * 12),
		...(beat.rest ? { rest: true } : {}),
		...words,
		gap,
		said: "",
		missed: [],
		marks: marksFor(words, staged),
		used: teller.used,
		next: linkAfter(ride, teller, gap, beat, words),
		coming,
		met: met.map(({ noun, how }) => ({ noun, how, way: wayOf(how) })),
		...(beat.friendFound ? { friend: true } : {}),
		...(beat.outcome ? { says: beat.outcome.says } : {}),
		...(beat.outcome?.how ? { how: beat.outcome.how } : {}),
	};
}

/** What I meet, I meet as the result says so. Whoever comes, comes with the setup. */
function marksFor(
	{ link, result }: Pick<Line, "link" | "result">,
	{ atResult, atSetup }: Staged,
): Mark[] {
	const head = [link, result].filter(Boolean).join(" ").length;
	const marks = [
		{ at: link.length + 1, moves: atResult },
		{ at: head ? head + 1 : 0, moves: atSetup },
	];
	return marks.filter(({ moves }) => moves.length);
}
