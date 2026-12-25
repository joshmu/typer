/** The score, and the worker that draws its sounds. Loaded by the first key that
 * is to be heard: whoever plays without sound never pays for it. */
import { Bank } from "../made/sound/bank";
import { createScore } from "../made/sound/score";
import Maker from "../made/sound/worker?worker";
import { PACKS } from "./packs";

export type Score = ReturnType<typeof openScore>;

export function openScore(manner: { calm: boolean }) {
	const makers: Worker[] = [];
	const bank = new Bank([
		() => {
			const maker = new Maker();
			makers.push(maker);
			return maker;
		},
	]);
	bank.files(PACKS);
	const score = createScore({
		bank,
		get calm() {
			return manner.calm;
		},
	});
	// the picture says when a blow lands
	score.acts = true;
	return Object.assign(score, {
		/** For good. Nobody else would ever stop the worker, and all it holds. */
		end() {
			for (const maker of makers) maker.terminate();
		},
	});
}
