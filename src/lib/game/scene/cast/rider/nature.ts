import type { Nature } from "../nature";
import { dressStanding, Gait } from "./gait";

/** The rider's body, which stands and shows its moods like any other. */
export const me: Nature = {
	natural: { size: 0, heat: 0, noise: 0, heart: 0, body: 0, water: 0 },
	voice: Math.PI - 0.55,
	says: { asleep: 3 },
	extra(pose, weights, time, actor) {
		if (pose === actor.pose && actor.layer instanceof Gait) {
			actor.layer.dress(pose, weights);
		} else {
			dressStanding(pose, weights, time);
		}
	},
};
