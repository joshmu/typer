/** The score, and the worker that draws its sounds. Loaded by the first key that
 * is to be heard: whoever plays without sound never pays for it. */
import { Bank } from "../made/sound/bank";
import { createScore } from "../made/sound/score";
import Maker from "../made/sound/worker?worker";

export type Score = ReturnType<typeof createScore>;

export const openScore = (): Score =>
	createScore({ bank: new Bank([() => new Maker()]) });
