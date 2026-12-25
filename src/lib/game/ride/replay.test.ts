import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { Hands, type Person, rideWith, savedByRun } from "./hands";
import { type Event, Ride, type Setup } from "./ride";

/**
 * Whole rides by stand-ins with known hands. Any change to what the rules do,
 * what the road says or when the end comes changes a hash here.
 *
 * When that is what you meant to do, record them again, and look at the diff:
 * `won` and `keys` say how much changed.
 *
 *   RECORD_FIXTURE=1 pnpm test:run src/lib/game/ride/replay.test.ts
 *   pnpm biome format --write src/lib/game/ride/__fixtures__
 */
const FIXTURE = join(
	process.cwd(),
	"src/lib/game/ride/__fixtures__/golden-rides.json",
);

interface GoldenRide {
	person: Person;
	wpm: number;
	/** Which ride of this player it is, which sets the lessons they know. */
	run: number;
	setup: Setup;
	expected?: Expected;
}
interface Expected {
	won: boolean;
	keys: number;
	events: string;
	views: string;
	sentence: string;
}

/** The same text whatever order the keys were added in. */
const canonical = (value: unknown): string =>
	JSON.stringify(value, (_, inner) =>
		inner && typeof inner === "object" && !Array.isArray(inner)
			? Object.fromEntries(
					Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : 1)),
				)
			: inner,
	);

function createDigest() {
	const digest = createHash("sha256");
	return {
		add: (value: unknown) => {
			digest.update(`${canonical(value)}\n`);
		},
		read: () => digest.digest("hex").slice(0, 16),
	};
}

/** Every event and view up to the last letter of the last gap. */
function play({ person, wpm, run, setup }: GoldenRide): Expected {
	const events = createDigest();
	const views = createDigest();
	const sentence = createDigest();
	const hands = new Hands(person, wpm, setup.seed, run);
	const ride = Ride.start({ saved: savedByRun(run), ...setup });
	while (ride.state.stage !== "done") {
		events.add(hands.go(ride));
		views.add(ride.view());
	}
	sentence.add(ride.sentence());
	sentence.add(ride.page());
	return {
		won: ride.state.over === "won",
		keys: ride.log().keys.length,
		events: events.read(),
		views: views.read(),
		sentence: sentence.read(),
	};
}

const golden: GoldenRide[] = JSON.parse(readFileSync(FIXTURE, "utf8"));

const nameOf = ({ person, wpm, run, setup }: GoldenRide) => {
	const { saved: _, page, ...rest } = setup;
	const extras = Object.keys({ ...rest, ...(page ? { page } : {}) })
		.filter((key) => key !== "seed" && key !== "wpm")
		.map((key) => (key === "mode" ? setup.mode : key));
	return `${person} at ${wpm} words a minute, run ${run}, seed ${setup.seed}${extras.length ? ` (${extras.join(", ")})` : ""}`;
};

describe("golden rides", () => {
	for (const ride of golden) {
		it(nameOf(ride), () => {
			const played = play(ride);
			if (process.env.RECORD_FIXTURE) {
				ride.expected = played;
			} else {
				expect(played).toEqual(ride.expected);
			}
		}, 20_000);
	}

	it("[record] writes them again", () => {
		if (process.env.RECORD_FIXTURE) {
			writeFileSync(FIXTURE, `${JSON.stringify(golden, null, "\t")}\n`);
		}
	});

	it("has wins and losses in it", () => {
		expect(new Set(golden.map(({ expected }) => expected?.won)).size).toBe(2);
	});
});

const seeds = Array.from({ length: 6 }, (_, i) => i + 1);

describe("replay", () => {
	it.each(seeds)(
		"gives the same ride again, event by event (seed %i)",
		(seed) => {
			const setup: Setup = { seed, wpm: 70, saved: savedByRun(1 + seed) };
			const events: Event[] = [];
			const ride = rideWith(new Hands("casual", 70, seed), setup, (more) =>
				events.push(...more),
			);
			const { keys, steps } = JSON.parse(JSON.stringify(ride.log()));
			const again = Ride.replay(setup, keys, steps);
			expect(again.events).toEqual(events);
			// The part of a step that is owed is not in the log, and no event depends on it.
			expect({ ...again.ride.state, timeOwed: 0 }).toEqual({
				...ride.state,
				timeOwed: 0,
			});
		},
	);
});
