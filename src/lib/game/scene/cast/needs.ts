import { CASTS, cast, NOUNS, type PlaceId } from "../../ride/content";
import { LESSONS, type Lesson } from "../../ride/lessons";

/** Everybody that these lessons bring on, in order. */
const castOf = (lessons: Lesson[]) =>
	lessons.flatMap(({ beats }) =>
		beats.flatMap((beat) => Object.values(beat.cast ?? {})),
	);

/** Each name once, and none that is in `others`. */
const without = (names: string[], ...others: string[][]) =>
	[...new Set(names)].filter(
		(name) => !others.some((list) => list.includes(name)),
	);

/**
 * Who a run needs, in the order it meets them. `now`: on screen before the first key. `soon`: the rest of page one. `later`: anybody else
 * who may turn up in this run, those of its first places first.
 */
export function needs(
	run: number,
	known: readonly string[] = LESSONS.filter((lesson) => lesson.run < run).map(
		({ id }) => id,
	),
	places: readonly PlaceId[] = [],
) {
	const isNew = (lesson: Lesson) =>
		lesson.run <= run && !known.includes(lesson.id);
	const pageOne = LESSONS.find((lesson) => lesson.at === 0 && isNew(lesson));
	const first = pageOne ? castOf([pageOne]) : [];
	const now = without(["me", "end", ...first.slice(0, 1)]);
	const soon = without(first, now);

	const taught = LESSONS.filter((lesson) => lesson.at > 0 && isNew(lesson));
	const anybody = cast(run);
	const near = places.flatMap((place) =>
		CASTS[place].filter((noun) => anybody.includes(noun)),
	);
	const bosses = Object.keys(NOUNS).filter((noun) => NOUNS[noun].fixed);
	const later = without(
		[...castOf(taught), ...near, ...bosses, ...anybody],
		now,
		soon,
	);
	return { now, soon, later };
}
