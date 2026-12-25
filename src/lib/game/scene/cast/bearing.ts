import type { Poser } from "./pose";
import { frozenness, type Mood, type Weights } from "./weights";

/** How a body carries itself whatever it is: what every wolf, church and kettle does alike when a word is said of it. */

/** Said twice, a mood goes further than its own clip does. */
export function exaggerate(
	pose: Poser,
	weights: Weights,
	moods: Record<Mood, number>,
	time: number,
) {
	for (const mood of ["loud", "kind", "hungry"] as const) {
		const more = weights[`${mood}2`] * moods[mood];
		if (more > 0.01) {
			pose.layAct(mood, time, 0.4 * more);
		}
	}
	const eats = weights.hungry2 * moods.hungry;
	if (eats > 0.01) {
		pose.scale("head", 1 + 0.26 * eats);
		pose.scale("fangs", 1, 1 + 0.5 * eats, 1);
		pose.scale("lowfangs", 1, 1 + 0.5 * eats, 1);
	}
	const roars = weights.loud2 * moods.loud;
	if (roars > 0.01) {
		pose.scale("head", 1 + 0.2 * roars);
	}
}

/** A small thing is all head, and a vast one all shoulder. */
export function proportion(pose: Poser, weights: Weights) {
	pose.scale("head", 1 + 0.34 * weights.tiny - 0.2 * weights.huge);
	pose.scale("chest", 1, 1 + 0.1 * weights.huge, 1 + 0.14 * weights.huge);
}

/** What a word does to the outline of all of it. `beat` is how far it swells with a shout. */
export function bulk(
	weights: Weights,
	beat: number,
): [along: number, up: number, across: number] {
	const slump = weights.asleep2 * (1 - weights.ice);
	return [
		1 + 0.07 * slump + 0.09 * weights.iron2 + 0.03 * beat - 0.05 * weights.dry2,
		1 - 0.14 * slump - 0.04 * weights.iron2 + 0.09 * beat - 0.04 * weights.dry2,
		(1 +
			0.09 * slump +
			0.16 * weights.iron2 +
			0.05 * beat -
			0.05 * weights.dry2) *
			(1 - 0.3 * weights.paper) *
			(1 - 0.42 * weights.paper2),
	];
}

/** Trembling in ice, dancing on fire, a card in a draught, and the weight of iron. `own` sets one body apart from the next, 0 to 1. */
export function fidget(
	pose: Poser,
	weights: Weights,
	time: number,
	size: number,
	own: number,
) {
	const ice = frozenness(weights);
	if (ice > 0.01) {
		const creak = Math.max(0, Math.sin(time * 1.7 + own * 6) - 0.55) * 2;
		pose.shift(
			"body",
			Math.sin(time * 61) * 0.004 * ice,
			0,
			Math.sin(time * 47) * 0.005 * ice * (0.4 + creak),
		);
		pose.turn("body", 0, 0, Math.sin(time * 53) * 0.006 * ice * creak);
	}
	if (weights.burn > 0.01 && weights.iron < 0.5) {
		pose.shift(
			"body",
			Math.sin(time * 31) * 0.006 * weights.burn,
			Math.abs(Math.sin(time * 8.5)) *
				0.05 *
				weights.burn *
				(1 - weights.asleep) *
				(1 - ice),
			0,
		);
	}
	if (weights.paper > 0.01) {
		const gust = Math.max(0, Math.sin(time * 0.9 + own * 6)) ** 3;
		pose.turn(
			"root",
			(Math.sin(time * 7) * 0.035 * gust * weights.paper) /
				Math.max(1, size ** 1.5),
			0,
			Math.sin(time * 1.3) * 0.008 * weights.paper,
		);
	}
	if (weights.iron > 0.01) {
		pose.scale(
			"body",
			1 + 0.02 * weights.iron,
			1 - 0.03 * weights.iron,
			1 + 0.05 * weights.iron,
		);
	}
}
