import * as THREE from "three";
import type { State } from "../../contract";
import type { Actor } from "./actor";
import { bulk, exaggerate, proportion } from "./bearing";
import type { Clearance } from "./clearance";
import type { Baked } from "./format";
import type { Hearing } from "./hearing";
import type { How } from "./nature";
import { Poser } from "./pose";
import { Ridge, upperOf } from "./ridge";
import {
	type Curve,
	roadAlong,
	roadOver,
	roadThroughDoor,
	roadThroughPaper,
} from "./roads";
import {
	EXAGGERATED_AT,
	frozenness,
	HELD_AT,
	type Mood,
	moodShares,
	stuffOf,
	thirstOf,
	weigh,
} from "./weights";

/** Half the width of the road, in world units. */
const HALF_ROAD = 0.55;
/** How many moments of a mood are looked at. */
const MOMENTS = 10;

/** For each file, one more set of bones to try out poses on. */
const rehearsals = new WeakMap<Baked, { pose: Poser; whole: THREE.Group }>();
function rehearsalOf(baked: Baked) {
	let rehearsal = rehearsals.get(baked);
	if (!rehearsal) {
		const pose = new Poser(baked);
		const whole = new THREE.Group();
		whole.add(...pose.roots);
		rehearsal = { pose, whole };
		rehearsals.set(baked, rehearsal);
	}
	return rehearsal;
}

/** Finds the road past one body, for any state it might be in, before it is in it. */
export class Way {
	private readonly known = new Map<string, Curve | null>();

	constructor(
		private readonly actor: Actor,
		private readonly hearing: Hearing,
		private readonly clearance: Clearance,
	) {}

	forget() {
		this.known.clear();
	}

	find(state: State, how: How): Curve | null {
		const way = how === "along" && this.actor.nature.crosses ? "over" : how;
		const key = `${way}|${Object.values(state).join()}`;
		let road = this.known.get(key);
		if (road === undefined) {
			road = this.lay(state, way);
			this.known.set(key, road);
		}
		return road;
	}

	private unitIn(state: State) {
		const { b, fit } = this.actor;
		return this.hearing.sizeIn(state, fit) * b.scale;
	}

	private lay(state: State, how: How): Curve | null {
		const { b, nature } = this.actor;
		const unit = this.unitIn(state);
		if (how === "over") {
			return roadOver(this.outline(state), unit);
		}
		if (how === "along") {
			return roadAlong(this.outline(state), b, unit);
		}
		if (how === "under") {
			return null;
		}
		const { natural, door } = nature;
		const isPaper = state.body < Math.min(0, natural.body);
		if (!door) {
			return isPaper ? roadThroughPaper(this.outline(state)) : null;
		}
		const isShut =
			state.size < door.least || state.heat < Math.min(0, natural.heat);
		return isShut && !isPaper ? null : roadThroughDoor(door, b.turn, unit);
	}

	/**
	 * How high the body reaches along the road, read off the very skin it would be wearing in this state, posed as it would be, at several
	 * moments of its mood. In world units.
	 */
	private outline(state: State) {
		const { actor, hearing } = this;
		const { b, nature } = actor;
		const weights = weigh(hearing.asSeen(state), nature.natural);
		const isFrozen = frozenness(weights) > 0.5;
		const isStill = isFrozen || weights.paper > 0.5;
		const moods = moodShares(weights, nature, thirstOf(weights, nature));
		const names = Object.keys(moods) as Mood[];
		const strongest = names.reduce((best, mood) =>
			moods[mood] > moods[best] ? mood : best,
		);
		const clip = b.clips[strongest];
		const loop = (clip?.frames ?? 15) / (clip?.fps ?? 15);

		const { pose, whole } = rehearsalOf(b);
		const unit = this.unitIn(state);
		const [along, up, across] = bulk(weights, weights.loud2);
		whole.rotation.y = b.turn;
		whole.scale.set(unit * along, unit * up, unit * across);

		const room = Math.max(HALF_ROAD, (nature.sweep ?? 0) * unit);
		const ridge = new Ridge(b, room);
		const uppers = [
			upperOf(b.skins[stuffOf(weights)].geometry),
			...(isFrozen ? [upperOf(b.ice)] : []),
		];
		const look = (time: number) => {
			pose.reset();
			for (const mood of names) {
				pose.addMood(mood, isStill ? (HELD_AT[mood] ?? 0) : time, moods[mood]);
			}
			pose.closeMoods();
			exaggerate(pose, weights, moods, isStill ? EXAGGERATED_AT : time);
			proportion(pose, weights);
			if (weights.iron > 0.01) {
				pose.scale("body", 1.02, 0.97, 1.05);
			}
			nature.extra?.(pose, weights, 0, actor);
			pose.holdLimits(nature.limits);
			pose.commit();
			whole.updateMatrixWorld(true);
			if (this.clearance.liftNow(pose, whole.matrixWorld)) {
				whole.updateMatrixWorld(true);
			}
			ridge.take(pose);
			for (const upper of uppers) {
				ridge.cover(upper);
			}
		};
		hearing.pretend(state, () => {
			for (let i = 0; i < (isStill ? 1 : MOMENTS); i++) {
				look(((i * 0.618) % 1) * loop * 2);
			}
		});
		return ridge.line;
	}
}
