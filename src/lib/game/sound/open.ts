/** The score, and the worker that draws its sounds. Loaded by the first key that
 * is to be heard: whoever plays without sound never pays for it. */
import { Bank } from "../made/sound/bank";
import { createScore } from "../made/sound/score";
import Maker from "../made/sound/worker?worker";
import { PACKS } from "./packs";

export type Score = ReturnType<typeof createScore>;

export function openScore(manner: { calm: boolean }): Score {
	const bank = new Bank([() => new Maker()]);
	bank.files(PACKS);
	const score = createScore({
		bank,
		get calm() {
			return manner.calm;
		},
	});
	// the picture says when a blow lands
	score.acts = true;
	return score;
}
