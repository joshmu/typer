/** Fills a gap: what may be typed there. The words themselves are chosen in `dealing.ts`, and what upgrades add is in `options.ts`. */
import type { Beat } from "./beats";
import { isPeaceful, nounsOfLessonsToCome } from "./casting";
import { cast, NOUNS, PLACE_LIST, PLACES, WORD_LIST, WORDS } from "./content";
import { dealWords } from "./dealing";
import { distinctByLetter, firstOptions, questionOf } from "./options";
import { type Random, shuffle } from "./random";
import { type Gap, hasHat, type RideState } from "./ride-state";
import { type Option, UP_LIST, UPGRADES } from "./upgrades";
import { ENDINGS } from "./voice";
import { thingsBehind, type World } from "./world-state";

/** A choice that is only a name: what it does depends on the kind of gap. */
const plain = (text: string): Option => ({ text, hits: [] });

/** `trial` is the world as it will be when the rider gets to the gap. */
export function fillGap(
	ride: RideState,
	gap: Gap,
	beat: Beat,
	trial: World,
	random: Random,
) {
	switch (gap.kind) {
		case "word":
			offerWords(ride, gap, beat, trial, random);
			break;
		case "cast":
			gap.options = nounsToCast(ride, trial, random).map(plain);
			break;
		case "place":
			gap.options = placesToGo(ride, random).map(plain);
			break;
		case "learn":
			gap.options = upgradesToLearn(ride, trial, random).map(plain);
			break;
		case "sell":
		case "buy":
			gap.options = shuffle(random, WORD_LIST)
				.filter((word) => !trial.soldWords.includes(word))
				.slice(0, 3)
				.map(plain);
			break;
		case "ending":
			gap.options = shuffle(
				random,
				ENDINGS.filter((ending) => ending !== "my hat back" || !hasHat(ride)),
			).map(plain);
			break;
		case "again":
			gap.options = waysToGoOn(ride, trial, random).map(plain);
			break;
	}
}

function offerWords(
	ride: RideState,
	gap: Gap,
	beat: Beat,
	trial: World,
	random: Random,
) {
	const { plan, setup } = ride;
	const isUnsold = (word: string) => !trial.soldWords.includes(word);
	const written = beat.words?.filter(isUnsold) ?? [];
	let words: string[];
	if (written.length) {
		words = shuffle(random, written);
	} else {
		const red = beat.red ? (setup.page?.words ?? true) : undefined;
		const deal = dealWords(
			trial,
			{
				on: gap.on,
				count: wordCount(ride, beat, trial),
				recentBest: plan.bestWords.slice(-3),
				red,
				undone: beat.undone,
			},
			random,
		);
		words = deal.words;
		if (deal.best) {
			plan.bestWords.push(deal.best);
		}
	}
	if (setup.mode === "blank" && !beat.red && !beat.words) {
		gap.blank = true;
		words = WORD_LIST.filter(isUnsold);
	}
	if (beat.red || beat.undone) {
		// No upgrade works on the end's own words, or on what will be crossed out.
		gap.options = words.map((word) => ({
			text: word,
			word,
			hits: gap.on.map((to) => ({ to, say: WORDS[word], times: 1 })),
		}));
	} else {
		gap.options = firstOptions(questionOf(trial, gap.on, words, plan.friends));
	}
}

function wordCount({ run, plan }: RideState, beat: Beat, trial: World): number {
	const hasEarnedOne =
		trial.upgrades.includes("clean") && trial.slipsSinceGap === 0 && !beat.red;
	const isVeryFirstPage = run === 1 && plan.block === 0;
	return (hasEarnedOne ? 4 : 3) - (isVeryFirstPage ? 1 : 0);
}

function nounsToCast(ride: RideState, trial: World, random: Random): string[] {
	const { plan, run } = ride;
	const taken = [
		...trial.things.map((it) => it.noun),
		...plan.friends.map((friend) => friend.noun),
		trial.mail?.noun,
		...nounsOfLessonsToCome(ride),
		...plan.recentNouns.slice(-3),
	];
	const free = shuffle(
		random,
		cast(run).filter((noun) => !taken.includes(noun)),
	);
	const peaceful = free.filter((noun) =>
		isPeaceful(trial, { do: "arrive", noun }),
	);
	return distinctByLetter([...peaceful, ...free]).slice(0, 3);
}

/** Places not seen in the ride before come first, and the one asked for before them all. */
function placesToGo({ setup, run, places }: RideState, random: Random) {
	const seen = setup.mode === "daily" ? [] : (setup.saved?.places ?? []);
	const open = shuffle(random, PLACE_LIST)
		.filter(
			(place) =>
				place !== "last" &&
				place !== "field" &&
				PLACES[place].run <= run &&
				!places.includes(place),
		)
		.sort((a, b) => Number(seen.includes(a)) - Number(seen.includes(b)));
	const { first } = setup;
	const inOrder = first && open.includes(first) ? [first, ...open] : open;
	return distinctByLetter(inOrder).slice(0, 2);
}

function upgradesToLearn({ run }: RideState, trial: World, random: Random) {
	const open = UP_LIST.filter(
		(id) => UPGRADES[id].run <= run && !trial.upgrades.includes(id),
	);
	return distinctByLetter(
		shuffle(random, open).map((id) => UPGRADES[id].say),
	).slice(0, 3);
}

/** The last gap of all: how the next ride begins. */
function waysToGoOn(
	{ plan, run, places }: RideState,
	world: World,
	random: Random,
): string[] {
	const keep = [...thingsBehind(world), ...plan.friends]
		.filter((it) => !NOUNS[it.noun].fixed)
		.pop();
	const go = shuffle(random, PLACE_LIST).find(
		(place) =>
			place !== "last" &&
			place !== "field" &&
			PLACES[place].run <= run + 1 &&
			!places.includes(place),
	);
	return [
		...(keep ? [`keep the ${keep.noun}`] : []),
		...(go ? [`go to the ${go}`] : []),
		"start again",
	];
}
