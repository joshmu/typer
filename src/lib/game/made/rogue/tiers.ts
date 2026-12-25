// Written by scripts/game/port. The next run writes over any change made here.
/**
 * After a win the next run may be harder. Each tier keeps all those below it
 * and adds one thing that can be said in a line. Only the first is about speed;
 * every other takes away something I had come to count on.
 */
export interface Tier {
	line: string;
	/** Times the end's speed. */
	press?: number;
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
	{ line: "the end does not know me yet", press: 0.962 },
	{ line: "the end has learnt how fast i am", press: 1 },
	{
		line: "road signs show one stop, not two, and what it took costs fifteen commas to win back",
		sight: 1,
		hat: 15,
	},
	{ line: "the end never falls so far behind", cap: 30 },
	{ line: "a mistake costs one letter more", slip: 1 },
	{ line: "everything costs two commas more", price: 2 },
	{ line: "what hurts on a lane hurts twice as much", hurts: 2 },
	{ line: "the editor strikes out three things, not one", strikes: 3 },
	{
		line: "when it takes something of mine, it takes something i found as well",
		takes: true,
	},
	{ line: "it already has something of mine", bareheaded: true },
];
export function rulesOf(tier: number) {
	const o = {
		press: TIERS[0].press ?? 1,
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
