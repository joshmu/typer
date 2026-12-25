// Written by scripts/game/port. The next run writes over any change made here.
/**
 * After a win the next run may be harder. Each tier keeps all those below it
 * and adds one thing that can be said in a line. Only the first is about speed;
 * every other takes away something I had come to count on.
 */
type Three = [slow: number, usual: number, quick: number];
export interface Tier {
	line: string;
	/**
	 * Times the end's speed, at 40, 70 and 110 words a minute: what forgives
	 * quick hands does not forgive slow ones as much.
	 */
	press?: Three;
	/** Commas that buy a hat. */
	hat?: number;
	/** Letters a mistake costs, on top. */
	slip?: number;
	/** The longest lead that can be kept. */
	cap?: number;
	/** Added to every price. */
	price?: number;
	/** Finds the editor strikes out. */
	strikes?: number;
	/** Times what hurts on a lane. */
	hurts?: number;
	/** It takes a find when it takes my hat. */
	takes?: true;
	/** I set off without a hat. */
	bareheaded?: true;
	/** Stops seen ahead. */
	sight?: number;
}
export const TIERS: Tier[] = [
	{ line: "the end does not know me yet", press: [0.98, 0.96, 0.966] },
	{ line: "the end has learnt how fast i am", press: [1, 1, 0.996] },
	{
		line: "road signs show one stop, not two, and what it took costs fifteen commas to win back",
		sight: 1,
		hat: 15,
	},
	{ line: "the end never falls so far behind", cap: 31 },
	{ line: "a mistake costs more", slip: 0.7 },
	{ line: "everything costs two commas more", price: 2 },
	{ line: "what hurts on a lane hurts three times as much", hurts: 3 },
	{ line: "the editor strikes out four things, not one", strikes: 4 },
	{
		line: "when it takes something of mine, it takes something i found as well",
		takes: true,
	},
	{ line: "it already has something of mine", bareheaded: true },
];
export function rulesOf(tier: number) {
	const o = {
		press: TIERS[0].press as Three,
		hat: 10,
		slip: 0,
		cap: 34,
		price: 0,
		strikes: 1,
		hurts: tier > 0 ? 1 : (TIERS[0].hurts ?? 1),
		takes: false,
		bareheaded: false,
		sight: 2,
	};
	for (const t of TIERS.slice(1, tier + 1)) {
		for (const [k, v] of Object.entries(t)) {
			if (k !== "line") {
				(o as Record<string, unknown>)[k] = v;
			}
		}
	}
	return o;
}
