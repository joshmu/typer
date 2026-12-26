// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The shape of a minute: something huge comes, I say a word, it lands, I go
 * over or under it; a breath; lanes with the end behind me; a fork. Every
 * number that decides the order and the length of these is here. Seconds are
 * seconds of typing, so a minute has the same shape at every speed, with fewer
 * lines in it for slow hands.
 */
import type { Cell, MoveId, Pace } from "./paths";
import { type Thing, wayBy } from "./world";

export const RHYTHM = {
	/** Seconds from one giant to the next. A boss counts as one. */
	great: 32,
	/** Seconds of single road before a choice about a giant, at least. */
	before: 7,
	/**
	 * Clauses of lanes in a row, at most: then the road is one again for a line.
	 */
	row: 3,
	/**
	 * How often lanes open in the line in which I go past a giant, once I have,
	 * from the run in `into` on. For slow hands, always.
	 */
	after: 0.8,
	/** How often there is a third lane with nothing to be had on it. */
	third: 0.3,
	/**
	 * How often a lane leads into another place, once one has: until then it is
	 * the next that can.
	 */
	door: 0.04,
	/**
	 * How often the end reaches along one of them, or one has given way, from the
	 * run in `into` on: there are more lanes there, so less often on each.
	 */
	arm: 0.18,
	hole: 0.16,
	/** Seconds of single road that end a row, from the run in `into` on. */
	apart: 5,
	/**
	 * How often a stretch of lanes has all of them, rather than one fewer. Slow
	 * hands and run one always have two.
	 */
	long: 0.45,
	/**
	 * The same from the run below on. Slow hands always have all of them there: a
	 * clause is twice as long for them.
	 */
	longer: 0.4,
	/**
	 * The first run in which lanes may run into a fork, follow a giant once he is
	 * behind me, and open a road in a place I am in already.
	 */
	into: 4,
	/** From this size on, a thing is a giant. Below 0 is smaller than I am. */
	giant: 1,
	/**
	 * Up to this size, somebody may stand whole on a lane. Anybody bigger is only
	 * there as a part.
	 */
	whole: 0,
	/**
	 * What the parts of a giant are worth on a lane, times this. The higher, the
	 * more it pays to read.
	 */
	worth: 1,
};
/**
 * Small by the numbers, and huge to look at: they live by their size until
 * somebody calls them tiny.
 */
const LOOM = ["harpy", "shark"];
export const giant = (v: Thing): boolean =>
	v.size >= RHYTHM.giant ||
	(LOOM.includes(v.noun) && v.size > -2) ||
	(!!v.apart && v.noun === "editor");
export const whole = (v: Thing): boolean =>
	v.size <= RHYTHM.whole && !(LOOM.includes(v.noun) && v.size > -2);
/**
 * Who can have a rider on their back. A hornet only once it is enormous, and
 * nobody who is tiny. The hill, the moon, a lantern or a river may be as kind
 * as they like: there is nothing to sit on, so I go past them on foot.
 */
const CARRIES = [
	"wolf",
	"boar",
	"whale",
	"dragon",
	"kite",
	"train",
	"harpy",
	"shark",
	"yeti",
	"spider",
];
export const carries = (v: Thing): boolean =>
	v.noun === "hornet" ? v.size >= 2 : CARRIES.includes(v.noun) && v.size > -2;
/**
 * The way of going that is truest of somebody, for somebody with a back or
 * without.
 */
export const goBy = (v: Thing): MoveId => {
	const m = wayBy(v);
	return m === "ride" && !carries(v) ? "run" : m;
};
/** Which part of somebody big is on the lane, from how I would get past. */
export const partOf = (how: string): NonNullable<Cell["part"]> =>
	["bite", "nip", "tooth", "ring"].includes(how)
		? "jaw"
		: ["climb", "ladder", "slide", "step", "carry", "through", "swim"].includes(
					how,
				)
			? "back"
			: ["pass"].includes(how)
				? "tail"
				: "hand";
/** Lines on which there is one road and nothing else. */
export const alone = (p: Pace): boolean => p !== "lanes";
