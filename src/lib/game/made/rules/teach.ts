// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What a player meets, and when. One new idea at a time: an idea waits for its
 * run, for the ideas it leans on, and for the last new one to have sunk in.
 * Nothing here is ever shown. It only holds things back, so the road itself is
 * the lesson. TEACH.md says why each is where it is.
 */

import { PLACE_LIST } from "./content";
import { MOVE_LIST, MOVES } from "./paths";
import { type Block, LESSONS, SCENES } from "./scenes";
import { UP_LIST, UPGRADES } from "./upgrades";

export interface Idea {
	/** The first run that may have it. */
	run: number;
	/** Not before these. */
	needs?: string[];
}
const of = (run: number, ...needs: string[]): Idea => ({
	run,
	...(needs.length ? { needs } : {}),
});
/**
 * Every idea, by name. `kind:id`, so whoever draws or measures can look it up.
 */
export const IDEAS: Record<string, Idea> = {
	// what is laid beside me
	lane: of(1),
	"cell:door": of(3, "lane"),
	"cell:arm": of(3, "lane"),
	"cell:hole": of(4, "lane"),
	"cell:light": of(4, "lane"),
	// what may be said, and of what
	"word:under": of(3, "move:climb"),
	"word:place": of(5),
	// what only one place does. The first visit is for looking
	"law:library": of(2, "lane", "place:library"),
	"law:winter": of(2, "place:winter"),
	"law:field": of(2, "lane"),
	"law:nursery": of(3, "place:nursery"),
	"law:circus": of(3, "place:circus"),
	"law:harbour": of(3, "lane", "place:harbour"),
	"law:valley": of(4, "place:valley"),
	"law:mirror": of(5, "lane", "place:mirror"),
	"law:last": of(4, "place:last"),
	// ways off the road
	"off:short": of(4),
	"off:through": of(4),
	"off:secret": of(4, "cell:light"),
	"off:close": of(5),
	// the roguelike: something to find, something to spend, somewhere to stop
	find: of(2, "lane"),
	comma: of(2),
	price: of(3, "find", "comma"),
	"stop:rest": of(3, "comma"),
	"stop:hunt": of(3),
	"rest:more": of(4, "stop:rest"),
	"stop:gift": of(4, "find"),
	"stop:trade": of(4, "find"),
	"stop:elder": of(5, "price"),
	"stop:unknown": of(5),
	"side:red": of(4, "find"),
	"side:loop": of(5, "find"),
	"side:cut": of(5, "find"),
	"side:dark": of(5),
	"side:cold": of(6, "side:red"),
};
for (const m of MOVE_LIST) {
	if (m !== "run") {
		IDEAS[`move:${m}`] = of(MOVES[m].run);
	}
}
for (const p of PLACE_LIST) {
	IDEAS[`place:${p}`] = of(p === "valley" ? 3 : p === "mirror" ? 4 : 1);
}
/** Runs that are not those of the scene itself. */
const SCENE: Record<string, number> = {
	casting: 3,
	"looking glass": 3,
	weather: 3,
	queue: 4,
	roundabout: 4,
	passenger: 5,
	letter: 5,
	delivery: 5,
	"red ink": 5,
	"two at once": 5,
	shop: 6,
	"in the valley": 4,
	"in the mirror": 5,
};
for (const x of SCENES) {
	if (x.run > 1 || SCENE[x.id]) {
		IDEAS[`scene:${x.id}`] = of(SCENE[x.id] ?? x.run);
	}
}
const LESSON: Record<string, number> = {
	eating: 2,
	"hard frost": 4,
	breaking: 5,
	"eating the end": 5,
};
for (const x of LESSONS) {
	IDEAS[`lesson:${x.id}`] = of(LESSON[x.id] ?? x.run);
}
for (const u of UP_LIST) {
	IDEAS[`say:${u}`] = of(UPGRADES[u].run + 3);
}
export const ideasBefore = (run: number): string[] =>
	Object.keys(IDEAS).filter((k) => IDEAS[k].run < run);
/** Seconds of typing between one new idea and the next, by run. */
export const GAP = [45, 42, 38, 37, 37, 20];
export const gap = (run: number): number => GAP[Math.min(run, GAP.length) - 1];

/**
 * How many forks an act has, and seconds of typing on each path and on the
 * plain road before the first. A path is about a minute with its fork and its
 * opening: one giant, a breath, lanes. In seconds, so a minute has the same
 * shape at every speed. A line is as many letters for everybody and so more
 * seconds for slow hands, and bosses are made of lines: that is why they have a
 * path or two fewer.
 */
export interface Shape {
	acts: number[];
	path: number;
	road: number[];
}
export function shapeOf(run: number, wpm = 70): Shape {
	if (run === 1) {
		return {
			acts: [1, 1, 1],
			path: wpm < 58 ? 24 : 52,
			road: wpm < 58 ? [20, 4, 0] : [34, 18, 10],
		};
	}
	const plain = [0, 0, 0];
	if (run === 2) {
		return { acts: [2, 2, 2], path: wpm < 58 ? 14 : 38, road: plain };
	}
	if (run < 6) {
		return {
			acts: wpm >= 58 ? [2, 3, 2] : run < 4 ? [2, 2, 2] : [2, 2, 1],
			path: wpm < 58 ? 6 : wpm < 85 ? 28 : 34,
			road: plain,
		};
	}
	return {
		acts: wpm < 58 ? [2, 2, 2] : wpm < 85 ? [2, 3, 2] : [2, 3, 3],
		path: wpm < 58 ? 8 : 36,
		road: plain,
	};
}
/**
 * The end's speed in each act, from its first path to its boss, against my own.
 */
export interface Press {
	page: number;
	from: number[];
	to: number[];
	fork: number;
}
/**
 * The core's chapters that each column of an act belongs to: a place lasts two
 * stops. In the first two runs an act is one chapter, and so one place.
 */
export const chapterOf = (run: number, act: number, k: number): number =>
	run < 3
		? [1, 2, 4][act]
		: [
				[1, 1, 1],
				[2, 2, 3],
				[4, 4, 4],
			][act][Math.max(0, Math.min(2, k))];
/** A whole run as blocks. Each act starts easy and closes in. */
export function blocksFor(run: number, press: Press, wpm = 70): Block[] {
	const s = shapeOf(run, wpm);
	const out: Block[] = [{ kind: "page", chapter: 0, heat: press.page }];
	s.acts.forEach((n, a) => {
		// in run one the plain road comes first: somebody beside me, before
		// anywhere to go
		if (run === 1 && s.road[a]) {
			out.push({
				kind: "road",
				chapter: chapterOf(run, a, 0),
				letters: 0,
				secs: s.road[a],
				heat: press.from[a] * press.fork,
			});
		}
		for (let k = 0; k < n; k++) {
			const heat = press.from[a] + ((press.to[a] - press.from[a]) * k) / n;
			const chapter = chapterOf(run, a, k);
			out.push(
				{
					kind: "fork",
					chapter,
					heat: heat * press.fork,
					...(k === 0 ? { rest: true as const } : {}),
				},
				{ kind: "path", chapter, letters: 0, secs: s.path, heat },
			);
			if (k === 0 && a < 2 && (run > 1 || a === 1)) {
				out.push({ kind: "lesson", chapter, heat });
			}
		}
		out.push({
			kind: "boss",
			boss: (["hill", "editor", "end"] as const)[a],
			chapter: a === 2 ? 5 : chapterOf(run, a, n - 1),
			heat: press.to[a],
		});
	});
	return out;
}
