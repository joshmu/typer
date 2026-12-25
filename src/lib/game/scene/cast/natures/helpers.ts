import type { State } from "../../../contract";
import { NOUNS } from "../../../ride/content";
import type { Actor } from "../actor";
import type { Poser } from "../pose";
import { frozenness, type Weights } from "../weights";

/** What a thing is before any word is said of it, from the game's own table. */
export function naturalOf(noun: string): State {
	const { size, heat, noise, heart, body, water } = NOUNS[noun];
	return { size, heat, noise, heart, body, water };
}

/** 1 for something hot by nature until it is put out, and then slowly 0. */
export const glowOf = (actor: Actor, pose: Poser) =>
	actor.eased(pose, "lit", actor.now.heat > 0 ? 1 : 0);

/** Something scaled to nothing is still there: a scale of exactly 0 cannot be drawn. */
export const atLeastATrace = (size: number) => Math.max(0.001, size);

/**
 * Everything vast is given a broader, deeper chest, and front legs hang on the chest. Undoes it for them, or their paws would go
 * through the ground.
 */
export function keepLegsTheirSize(pose: Poser, weights: Weights) {
	if (weights.huge > 0.01) {
		for (const joint of ["fupL", "fupR", "armL", "armR"]) {
			pose.scale(
				joint,
				1,
				1 / (1 + 0.1 * weights.huge),
				1 / (1 + 0.14 * weights.huge),
			);
		}
	}
}

/** Ice holds joints still, whatever else the body feels: from `free` radians in the open to only `slack` in the ice. */
export function stiffenInIce(
	pose: Poser,
	weights: Weights,
	joints: string[],
	free: number,
	slack: number,
) {
	const ice = frozenness(weights);
	if (ice > 0.02) {
		for (const joint of joints) {
			pose.limit(joint, free * (1 - ice) + slack);
		}
	}
}

/** A burst that rises quickly, stays up, and dies away: 0 to 1 over a share from 0 to 1 of its time. */
export const spout = (share: number) =>
	share < 1
		? Math.sin((Math.min(1, share * 5) * Math.PI) / 2) *
			(1 - Math.max(0, (share - 0.55) / 0.45) ** 2)
		: 0;
