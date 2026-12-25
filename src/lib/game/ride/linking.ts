/** Chooses the word that will join the next line to this one. */
import type { Beat } from "./beats";
import { PLACES } from "./content";
import type { Gap, Line, RideState } from "./ride-state";
import type { Teller } from "./teller";
import * as voice from "./voice";
import { endsOnTheThing } from "./wording";
import type { World } from "./world-state";

/** The link after a gap is fixed before the word is chosen, so that the eye can read on. It never starts like anything that could be typed instead. */
export function linkAfter(
	ride: RideState,
	teller: Teller,
	gap: Gap,
	beat: Beat,
	{ link, setup }: Pick<Line, "link" | "setup">,
): string {
	if (beat.outcome) {
		return beat.outcome.link === link ? voice.LINKS.and : beat.outcome.link;
	}
	switch (gap.kind) {
		case "place":
			return voice.LINKS.where;
		case "learn":
			return voice.LINKS.because;
		case "cast":
		case "sell":
		case "buy":
			return gap.undone ? voice.LINKS.but : voice.LINKS.and;
		case "ending":
		case "again":
			return "";
	}
	if (gap.undone) {
		return voice.LINKS.but;
	}
	const taken = lettersThatGoOn(ride.world.upgrades, gap);
	if (PLACES[ride.world.place].flip) {
		return (
			voice.MIRRORED.find((words) => !taken.includes(words[0])) ?? "or rather"
		);
	}
	const isAboutOneThing =
		gap.on.length === 1 && gap.on[0] !== "end" && gap.on[0] !== "me";
	return teller.link({
		last: link,
		taken,
		canBeWhich: isAboutOneThing && endsOnTheThing(setup),
		canBeUntil:
			isAboutOneThing &&
			!ride.setup.quiet &&
			["leave", "bridge.end", "hill.four"].includes(beat.setup),
	});
}

/** First letters of the ways to go on after a word. See `furtherOptions`. */
function lettersThatGoOn(
	upgrades: World["upgrades"],
	{ options }: Gap,
): string {
	const words = options
		.flatMap((option) => option.followedBy ?? [option])
		.filter((option) => option.word);
	return [
		...(upgrades.includes("again") ? words.map(({ text }) => text[0]) : []),
		upgrades.includes("both") ? "s" : "",
		upgrades.includes("me") ? "a" : "",
		upgrades.includes("stay") ? "f" : "",
		upgrades.includes("small") ? "y" : "",
	].join("");
}
