/** The numbers that decide how hard the game is. Lengths are letters of lead; the rest multiply how long the end chews or how fast it comes.
 * How fast the end is in each part of a run is in `run-shape.ts`. */

/** Letters won or lost on the way past a thing. "More" is for each step further: hotter, hungrier, bigger. */
export const PASSING = {
	step: 6,
	through: 6,
	slide: 4,
	slideMore: -4,
	tiptoe: 4,
	carry: 7,
	pass: -1,
	swim: -12,
	swimMore: -5,
	climb: -8,
	climbMore: -7,
	ladder: -1,
	ladderMore: -3,
	warm: 7,
	singe: -6,
	singeMore: -3,
	share: 5,
	bite: -8,
	biteMore: -3,
	nip: -2,
	ring: -3,
	ringMore: -2,
	/** The most that one meeting can cost, whatever happens in it. */
	worst: -20,
};

/** Letters won or lost when what I wear reacts with the next word on me. */
export const REACTING: Record<string, number> = {
	ash: -14,
	mush: -12,
	ice: -12,
	steam: 4,
};

/** How long the end chews. */
export const CHEWING = {
	/** Letters by size, from -2 to 3. */
	bySize: [1, 5, 11, 18, 27, 32],
	/** What each quality adds to 1, and the least that can be left of it. */
	iron: 0.5,
	paper: -0.45,
	hungry: 0.6,
	loud: 0.45,
	kind: -0.4,
	asleep: -0.2,
	wet: -0.35,
	dry: 0.4,
	least: 0.2,
};

/** How well anything holds the end, by the word the end wears. */
export const GRIP = { iron: 0.65, paper: 1.4, big: 0.65, small: 1.45 };

/** How fast the end comes, by the word it wears. */
export const HASTE = {
	cold: 0.9,
	hot: 1.13,
	asleep: 0.82,
	kind: 0.8,
	hungry: 1.08,
	dry: 0.9,
};

/** Letters the end stands still to watch, for each different kind of reaction. */
export const WATCHING = 1;

/** Letters the end stands still when what it wears reacts with what it ate. */
export const STUNNED: Record<string, number> = {
	ash: 9,
	mush: 9,
	ice: 6,
	steam: 3,
};

/** Letters the end stands still when a thing has eaten it. */
export const SWALLOWED = 20;
