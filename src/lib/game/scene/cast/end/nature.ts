import type { Nature } from "../nature";
import { Hunger } from "./hunger";

/** The body of the end, which sits and shows its moods like any other. */
export const end: Nature = {
	natural: { size: 2, heat: 0, noise: 0, heart: -1, body: 0, water: 0 },
	voice: Math.PI - 0.6,
	says: { asleep: 4, loud: 1.2, wet: 0.8, hungry: 0.35 },
	limits: { crown: 1.32, jaw: 0.62 },
	extra(pose, weights, _time, actor) {
		if (pose === actor.pose && actor.layer instanceof Hunger) {
			actor.layer.express(pose, weights);
		}
	},
};
