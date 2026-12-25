/** Shared by the tests in this folder. */
import { savedByRun } from "./hands";
import { createRandom, nextInt } from "./random";
import { type Event, type Line, Ride, type Setup } from "./ride";

/** `count` whole numbers, from `from` up. */
export const range = (count: number, from = 1): number[] =>
	Array.from({ length: count }, (_, i) => from + i);

/** Nobody behind, so every ride gets to its last page. Seeds take turns at being each of a player's first seven rides. */
export const quietSetup = (seed: number): Setup => ({
	seed,
	wpm: 70,
	quiet: true,
	saved: savedByRun(1 + (seed % 7)),
});

const MOST_KEYS = 40_000;

/** Types anything the road allows, further options and all, in no time at all, up to the last letter of the last gap. */
export function wander(
	setup: Setup,
	watch?: (ride: Ride, events: Event[]) => void,
): Ride {
	const ride = Ride.start(setup);
	const random = createRandom(setup.seed ^ 77);
	for (let i = 0; ride.state.stage !== "done"; i++) {
		const wanted = ride.wants();
		if (!wanted.length || i > MOST_KEYS) {
			throw new Error(`Seed ${setup.seed} is stuck: ${ride.sentence()}`);
		}
		const events = ride.key(wanted[nextInt(random, wanted.length)]);
		watch?.(ride, events);
	}
	return ride;
}

/** The road, without the last gap that begins the next ride. */
export const linesOf = (ride: Ride): Line[] =>
	ride.lines().filter((line) => line.scene !== "again");

export const headOf = ({ link, result }: Line): string =>
	[link, result].filter(Boolean).join(" ");

export const textOfLine = (line: Line): string =>
	[headOf(line), line.setup].filter(Boolean).join(" ");
