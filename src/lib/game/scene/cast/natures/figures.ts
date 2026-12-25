import { smoothstep } from "../easing";
import type { Nature } from "../nature";
import { OPTIONS } from "../options";
import type { Weights } from "../weights";
import { atLeastATrace, naturalOf } from "./helpers";

/** What is on its head comes off for the nightcap. */
const bareHead = (weights: Weights) =>
	atLeastATrace(1 - smoothstep(0.2, 0.7, OPTIONS.dress ? weights.asleep : 0));

export const ghost: Nature = {
	natural: naturalOf("ghost"),
	voice: 0.3,
	limits: { head: 0.7, halfR: 0.95, halfL: 0.95 },
	clear: ["neck"],
	/** It parts down the middle: in under its chin and out behind. */
	door: {
		path: [
			[-1.0, 0, 0],
			[-0.62, 0.02, 0],
			[-0.2, 0.03, 0],
			[0.3, 0.03, 0],
			[0.8, 0.02, 0],
			[1.15, 0, 0],
		],
		wide: 0.5,
		high: 0.95,
		least: 0,
	},
	/**
	 * Asleep, wet or iron it opens less and hangs lower, but whoever goes in has to fit, so it is held up and open for as long as that
	 * takes.
	 */
	extra(pose, weights, _time, actor) {
		const { asleep, iron, wet, ice } = weights;
		pose.scale("peak", bareHead(weights));
		const met = pose === actor.pose ? actor.secondsInto("met") : -1;
		if (met < 0) {
			return;
		}
		const held =
			smoothstep(0, 0.18, met) * (1 - smoothstep(0.66, 0.95, met)) * (1 - ice);
		const open = held * Math.max(asleep, 0.4 * iron);
		pose.turn("halfR", 0.42 * open, 0, 0);
		pose.turn("halfL", -0.42 * open, 0, 0);
		pose.turn("train", 0, 0, 0.8 * open);
		pose.shift("body", 0, held * (0.34 * asleep + 0.16 * iron + 0.14 * wet), 0);
	},
};

export const snowman: Nature = {
	natural: naturalOf("snowman"),
	voice: 0.6,
	says: { kind: 0.45 },
	limits: { nose2: 0.9, nose3: 1.1, head: 0.8 },
	/** Its own cold is what holds it up. Warmer than that and it sags, nose first; and the pan comes off for the night. */
	extra(pose, weights, time, actor) {
		pose.scale("pan", bareHead(weights));
		const isFirm =
			actor.now.heat < 0 || weights.iron > 0.5 || weights.paper > 0.5;
		const sag = isFirm || pose !== actor.pose ? 0 : 1 - weights.ice;
		if (!sag) {
			return;
		}
		const breath = 1 + 0.02 * Math.sin(time * 2.1);
		pose.scale("low", 1 + 0.1 * sag, 1 - 0.15 * sag * breath, 1 + 0.1 * sag);
		pose.turn("mid", 0.09 * sag, 0, 0.05 * sag);
		pose.turn("head", 0.1 * sag, 0, 0.1 * sag);
		pose.turn("nose", 0, 0, 0.22 * sag);
		pose.turn("nose2", 0, 0, 0.42 * sag);
		pose.turn("nose3", 0, 0, 0.5 * sag);
		pose.turn("pan", 0.18 * sag, 0, 0.12 * sag);
		pose.turn("armR", 0.35 * sag, 0, 0);
		pose.turn("armL", -0.35 * sag, 0, 0);
	},
};

export const editor: Nature = {
	natural: naturalOf("editor"),
	voice: 0.4,
	says: { hungry: 0.4 },
	limits: { head: 0.9 },
};
