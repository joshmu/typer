/** Who turns up. Everything must arrive in peace: whatever happens next should be the player's doing. */
import type { Beat, Who } from "./beats";
import { CASTS, cast } from "./content";
import { applyMove, type Move } from "./moves";
import { nextFloat, type Random, shuffle } from "./random";
import type { Plan, RideState } from "./ride-state";
import { LESSONS } from "./scenes";
import { type Thing, thing } from "./world";
import { cloneWorld, type World } from "./world-state";

type Arrival = Extract<Move, { do: "arrive" }>;

/** One time in five, somebody who is not from round here. */
const STRANGERS = 0.2;

/** The noun that plays a part, or the part itself: "end" is always the end. */
export const playerOf = (plan: Plan, who: Who): string =>
	plan.names[who] ?? who;

/** Casts one part of a beat, and says how it comes into the road. */
export function castPart(
	ride: RideState,
	beat: Beat,
	who: Who,
	trial: World,
	random: Random,
): Move {
	const { plan } = ride;
	const before = beat.before && playerOf(plan, beat.before);
	const where = before ? { before } : {};
	if (who === "bridge" || who === "hill" || who === "editor") {
		plan.names[who] = who;
		const as = { ...thing(who), apart: true as const };
		return {
			do: "arrive",
			noun: who,
			...(who === "bridge" ? {} : { as }),
			...where,
		};
	}
	if (who === "mail" && trial.mail) {
		plan.names.mail = trial.mail.noun;
		plan.mailWrittenAt = 0;
		return {
			do: "arrive",
			noun: trial.mail.noun,
			as: { ...trial.mail },
		};
	}
	const named = beat.cast?.[who];
	if (named) {
		return castByName(plan, beat, who, named, trial);
	}
	if (beat.oldFriend && who === "N") {
		const friend = castFriend(plan, trial);
		if (friend) {
			beat.friendFound = true;
			return friend;
		}
	}
	if (beat.setup === "friend") {
		beat.setup = "arrive";
	}
	return castAnybody(ride, beat, who, where, trial, random);
}

function castByName(
	plan: Plan,
	beat: Beat,
	who: Who,
	noun: string,
	trial: World,
): Arrival {
	plan.friends = plan.friends.filter((friend) => friend.noun !== noun);
	plan.names[who] = noun;
	plan.recentNouns.push(noun);
	if (plan.scene === "casting") {
		const arrival: Arrival = { do: "arrive", noun };
		return isPeaceful(trial, arrival) ? arrival : { ...arrival, apart: true };
	}
	const isFirst = who === beat.brings?.[0];
	return {
		do: "arrive",
		noun,
		as: {
			...thing(noun),
			...beat.arrivesAs?.[who],
			...(isFirst ? { apart: true as const } : {}),
		},
	};
}

/** Somebody I left standing, as I left them. One who would start something comes only if there is nobody else. */
function castFriend(plan: Plan, trial: World): Arrival | null {
	const present = nounsPresent(plan, trial);
	const free = plan.friends.filter((friend) => !present.includes(friend.noun));
	for (const friend of free) {
		const { noun } = friend;
		const peaceful = isPeaceful(trial, { do: "arrive", noun, as: friend });
		if (!peaceful && free.length > 1) {
			continue;
		}
		plan.friends = plan.friends.filter((other) => other !== friend);
		plan.names.N = noun;
		const as: Thing = { ...friend, apart: peaceful ? undefined : true };
		return { do: "arrive", noun, as };
	}
	return null;
}

function castAnybody(
	ride: RideState,
	beat: Beat,
	who: Who,
	where: { before?: string },
	trial: World,
	random: Random,
): Move {
	const { plan } = ride;
	const { likely, everybody } = candidates(ride, trial, random);
	/** In random order, those not seen lately first. */
	const inOrder = (nouns: string[]) =>
		shuffle(random, nouns).sort(
			(a, b) =>
				plan.recentNouns.lastIndexOf(a) - plan.recentNouns.lastIndexOf(b),
		);
	const give = (noun: string) => {
		plan.names[who] = noun;
		plan.recentNouns.push(noun);
	};
	if (who === "mail") {
		const [noun] = inOrder(likely);
		give(noun);
		plan.mailWrittenAt = plan.scenesPlayed.length;
		return { do: "write", noun };
	}
	const brings = beat.brings ?? [];
	const bridgesAfter = brings
		.slice(brings.indexOf(who) + 1)
		.filter((other) => other === "bridge");
	// The end may have eaten what is behind me before this one gets here, so nothing may hang on the two of them touching.
	const mayStandApart = !beat.before && brings[0] === who;
	let survives = "";
	for (const alone of mayStandApart ? [{}, { apart: true as const }] : [{}]) {
		for (const noun of new Set([...inOrder(likely), ...inOrder(everybody)])) {
			const arrival: Arrival = { do: "arrive", noun, ...alone, ...where };
			const result = tryArrival(trial, arrival, bridgesAfter);
			if (result.peaceful) {
				give(noun);
				return arrival;
			}
			if (!mayStandApart && !survives && result.oneMore) {
				survives = noun;
			}
		}
	}
	const noun = survives || inOrder(everybody)[0];
	give(noun);
	return {
		do: "arrive",
		noun,
		...(survives ? {} : { apart: true as const }),
		...where,
	};
}

/** `likely` are those at home here, except that now and then it is everybody. */
function candidates(
	ride: RideState,
	trial: World,
	random: Random,
): { likely: string[]; everybody: string[] } {
	const { plan, run, place } = ride;
	const present = nounsPresent(plan, trial);
	const kept = nounsOfLessonsToCome(ride);
	const free = cast(run).filter(
		(noun) => !present.includes(noun) && !kept.includes(noun),
	);
	const notFriends = free.filter(
		(noun) => !plan.friends.some((friend) => friend.noun === noun),
	);
	const everybody = notFriends.length > 3 ? notFriends : free;
	const locals = CASTS[place].filter((noun) => everybody.includes(noun));
	const isLocal = locals.length > 2 && nextFloat(random) > STRANGERS;
	return { likely: isLocal ? locals : everybody, everybody };
}

const nounsPresent = (plan: Plan, trial: World): string[] => [
	...trial.things.map((it) => it.noun),
	...Object.values(plan.names),
	trial.mail?.noun ?? "",
];

/** Whoever a lesson still to come in this run will need. */
export const nounsOfLessonsToCome = ({ run, known }: RideState): string[] =>
	LESSONS.filter(
		(lesson) =>
			lesson.run <= run && lesson.at > 0 && !known.includes(lesson.id),
	).flatMap((lesson) =>
		lesson.beats.flatMap((beat) => Object.values(beat.cast ?? {})),
	);

/** Whether nothing happens when it gets here. */
export const isPeaceful = (trial: World, arrival: Arrival): boolean =>
	!applyMove(cloneWorld(trial), arrival).reactions.length;

function tryArrival(
	trial: World,
	arrival: Arrival,
	after: Who[],
): { peaceful: boolean; oneMore: boolean } {
	const copy = cloneWorld(trial);
	let reactions = applyMove(copy, arrival).reactions.length;
	for (const noun of after) {
		reactions += applyMove(copy, { do: "arrive", noun }).reactions.length;
	}
	return {
		peaceful: reactions === 0,
		oneMore: copy.things.length === trial.things.length + 1,
	};
}
