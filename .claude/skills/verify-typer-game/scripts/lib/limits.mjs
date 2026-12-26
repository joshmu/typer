/** What the game is held to. The table in SKILL.md says why, and what each
 * number can't tell. Change both together. */
export const LIMITS = {
	/** A word that is just laid comes up from under the road, and may take so
	 * many frames to be there. It is not let off once it is a letter's turn. */
	letters: { px: 22, contrast: 4.5, comes: 12 },
	/** Of the picture, for anything that was thrown or has fallen. A slab of the
	 * road beside the rider is a hundredth. */
	loose: { share: 0.1 },
	/** Flashes in any one second, over a quarter of the picture. */
	flashes: { most: 3, share: 0.25 },
	/** Half of somebody's outline has to stand out, in nine looks out of ten. */
	stands: { outline: 0.5, looks: 0.9 },
	/**
	 * What the player sees against what was typed. The letter to type is lit when
	 * its ink or its block is this far in Lab colour from those of the two letters
	 * after it. That is so in 99 looks of 100, and in 4 or 5 of 10 when no letter
	 * is lit, because the names of things have a colour of their own, and a narrow
	 * letter shows what is behind it. The rider's feet are at that letter
	 * within so many letter heights, and for each key he goes about the width of
	 * a letter, in the world's units, over any five seconds.
	 */
	moves: { lit: 12, looks: 0.6, away: 6, perKey: [0.45, 0.9], window: 5 },
	speed: { slowestMs: 10, drawCalls: 170, pageMB: 1.6, keyMs: 16 },
	/** With a new browser and shaders that nobody has compiled. */
	cold: { asksSeconds: 0.5, readySeconds: 3, stallMs: 50 },
	/** In the world's units. A small letter is 0.525 tall, so at 22 px a
	 * hundredth of a unit is under half a pixel. */
	bodies: { slides: 0.1, sinks: 0.1, jumps: 0.5 },
};

/**
 * How a flash is told: WCAG's tenth of full brightness, and its 0.8. Cells turn
 * together when they do it within `together` frames. When the camera swings
 * past trees, cells close to each other turn both ways at once and nothing
 * flashes, so within a `region` of cells the two ways cancel out.
 */
export const FLASH = {
	across: 48,
	down: 30,
	step: 0.1,
	darkest: 0.8,
	together: 3,
	region: 6,
};

/** How two sides of an outline are told apart: either is enough. */
export const STANDS = { contrast: 1.6, colour: 22, fewestCells: 12 };
