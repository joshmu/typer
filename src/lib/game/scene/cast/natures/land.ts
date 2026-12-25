import * as THREE from "three";
import type { Act } from "../../../contract";
import { clamp01, smoothstep } from "../easing";
import type { Nature } from "../nature";
import { atLeastATrace, glowOf, naturalOf, spout } from "./helpers";

/** How long the loud clip of the volcano is, and how long it takes to breathe in its sleep, in seconds. */
const VOLCANO_LOUD = 80 / 30;
const VOLCANO_BREATH = 6;

export const volcano: Nature = {
	natural: naturalOf("volcano"),
	voice: 1.2,
	says: { asleep: 0.6 },
	limits: { jaw: 0.28, head: 0.55, crown: 0.5 },
	/** Asleep it blows a bubble with every breath. Loud, it goes off. Put out, all of that stops. */
	extra(pose, weights, time, actor) {
		const { asleep, loud, kind, burn, wet, ice, paper } = weights;
		const lit = glowOf(actor, pose);
		const live = lit * (1 - Math.max(ice, paper * (1 - burn)));

		const breath = (time % VOLCANO_BREATH) / VOLCANO_BREATH;
		const bubble =
			breath < 0.62
				? 0.25 +
					0.95 * smoothstep(0.02, 0.5, breath) +
					0.03 * Math.sin(time * 7)
				: 0.25 * smoothstep(0.7, 0.95, breath);
		pose.scale("bubble", atLeastATrace(asleep * live * bubble));

		const during = (act: Act, from: number, to: number) => {
			const seconds = actor.secondsInto(act);
			return seconds < 0
				? 0
				: smoothstep(from, from + 0.12, seconds) *
						(1 - smoothstep(to - 0.3, to, seconds));
		};
		const roar = (time % VOLCANO_LOUD) / VOLCANO_LOUD;
		const eruption =
			loud *
			smoothstep(0.17, 0.24, roar) *
			(1 - smoothstep(0.66, 0.84, roar)) *
			(actor.now.noise > 1 ? 1.2 : 1);
		const purr =
			kind *
			(1 - loud) *
			(1 - asleep) *
			Math.max(0, Math.sin((time * Math.PI * 2) / 1.6)) *
			0.42;
		const fountain =
			Math.max(
				eruption,
				purr,
				during("wake", 0.2, 0.95),
				during("cheer", 0.15, 1.5) * (0.6 + 0.4 * Math.sin(time * 13)),
			) * live;
		pose.scale(
			"spout",
			fountain * (0.95 + 0.1 * Math.sin(time * 21)) + 0.001,
			fountain * (1.05 + 0.1 * Math.sin(time * 17)) + 0.001,
			fountain * (0.95 + 0.1 * Math.cos(time * 19)) + 0.001,
		);

		const wake = actor.secondsInto("wake");
		const cheer = actor.secondsInto("cheer");
		const thrown =
			wake >= 0
				? wake / 0.9
				: cheer >= 0
					? (cheer % 0.78) / 0.78
					: loud > 0.3
						? (roar - 0.2) / 0.55
						: -1;
		const bombs = thrown > 0 && thrown < 1 ? live : 0;
		pose.scale(
			"bombs",
			atLeastATrace(
				bombs * (0.45 + thrown * 0.95) * (1 - smoothstep(0.85, 1, thrown)),
			),
		);
		pose.shift(
			"bombs",
			0,
			bombs * (Math.sin(thrown * Math.PI) * 0.75 - 1.0 * thrown * thrown - 0.5),
			0,
		);

		const smoke = live * (0.75 + 0.5 * loud + 0.35 * burn) * (1 - 0.35 * wet);
		for (let i = 0; i < 3; i++) {
			const share = (((time / 5.2 + i / 3) % 1) + 1) % 1;
			const puff =
				smoke *
				smoothstep(0, 0.18, share) *
				(1 - smoothstep(0.7, 1, share)) *
				(0.5 + 0.9 * share);
			pose.scale(`puff${i}`, atLeastATrace(puff));
			pose.shift(
				`puff${i}`,
				share * share * 0.7,
				-0.35 + share * 1.35 + fountain * 1.1,
				0.14 * Math.sin(i * 2.4) * share,
			);
		}
		if (lit < 1) {
			pose.scale("drool", Math.max(0.05, lit));
		}
	},
};

export const moon: Nature = {
	natural: naturalOf("moon"),
	voice: 0.5,
	limits: { jaw: 0.75, head: 0.62, horn: 0.9, chin: 0.7 },
	/** The cold it brought with it: icicles on its nose and a drift to lie in, gone as soon as it warms. */
	extra(pose, weights, _time, actor) {
		const { heat } = actor.now;
		const cold = atLeastATrace(
			actor.eased(pose, "cold", heat < 0 ? 1 : 0) * (1 - weights.burn),
		);
		pose.scale("frost", cold, cold * (heat < -1 ? 1.4 : 1), cold);
		pose.scale("drift", cold, cold, cold);
	},
};

export const river: Nature = {
	natural: naturalOf("river"),
	crosses: true,
	parches: true,
	voice: 0.5,
	limits: { neck: 0.75, head: 0.6, quiff0: 0.8, quiff1: 1, quiff2: 1 },
	clear: ["neck"],
	/**
	 * Full by nature. Dry, there is a trickle left down the middle of its bed and the wave can hardly hold itself up. A second telling of
	 * wet brings it over the banks.
	 */
	extra(pose, weights, _time, actor) {
		const low = actor.eased(pose, "low", clamp01((2 - actor.now.water) / 3));
		const flood = weights.wet2;
		pose.scale(
			"level",
			1 - 0.58 * low + 0.03 * weights.wet + 0.15 * flood,
			1 - 0.4 * low + 0.12 * weights.wet + 0.16 * flood,
			1 - 0.06 * low + 0.05 * flood,
		);
		pose.scale(
			"swell",
			1 + 0.5 * low + 0.06 * flood,
			1 + 0.1 * low + 0.1 * flood,
			1 - 0.22 * low + 0.08 * flood,
		);
		pose.turn("quiff1", 0, 0, 0.5 * low);
		pose.turn("tail0", 0, 0.5 * low, 0);
	},
};

export const tree: Nature = {
	natural: naturalOf("tree"),
	voice: 0.45,
	limits: {
		waist: 0.6,
		head: 0.55,
		crown: 0.6,
		nose0: 0.7,
		armL: 1.5,
		armR: 1.5,
		foreL: 1.9,
		foreR: 1.9,
	},
	clear: ["head"],
	/** When it is kind it has a pear for you. Dry, its hair thins. */
	extra(pose, weights, _time, actor) {
		const { hungry, loud, kind, dry } = weights;
		const eat = actor.secondsInto("eat");
		const busy = Math.max(
			eat,
			actor.secondsInto("strain"),
			actor.secondsInto("cheer"),
		);
		if (busy >= 0) {
			// its mood has the mouth open already: an act opens it no further
			const shuts =
				eat >= 0 ? smoothstep(0.5, 0.62, busy) : smoothstep(1.2, 1.5, busy);
			pose.scale(
				"mouth",
				1,
				1 -
					0.68 *
						Math.max(hungry, loud) *
						smoothstep(0.08, 0.3, busy) *
						(1 - shuts),
			);
		}
		pose.scale("gift", atLeastATrace(kind * (1 - hungry)));
		if (dry > 0.01) {
			for (const clump of ["front", "back", "near", "far"]) {
				pose.scale(clump, 1 - 0.4 * dry, 1 - 0.3 * dry, 1 - 0.4 * dry);
			}
		}
	},
};

export const nettle: Nature = {
	natural: naturalOf("nettle"),
	voice: 0.6,
	limits: { jaw: 1.0, head: 0.95, s0: 0.6, s1: 0.6, s2: 0.7, s3: 0.7 },
};

/** The hinge of the hill's near eyelid, which is not on any of the three axes. */
const LID_HINGE = new THREE.Vector3(0.913, 0, 0.408);
const aboutLidHinge = (angle: number): [number, number, number] => {
	const turn = new THREE.Quaternion().setFromAxisAngle(LID_HINGE, angle);
	const { x, y, z } = new THREE.Euler().setFromQuaternion(turn);
	return [x, y, z];
};

export const hill: Nature = {
	natural: naturalOf("hill"),
	crosses: true,
	voice: 0.3,
	limits: {
		head: 0.32,
		tail0: 0.3,
		tail1: 0.45,
		tail2: 0.9,
		finL: 0.6,
		finR: 0.6,
	},
	/**
	 * Hungry in its sleep, it opens one eye, the near one. It blows when it sings, wakes or is pleased, and when it is wet. Dry, its trees
	 * are sticks. Awake, the banks that hid its sides drop into the ground.
	 */
	extra(pose, weights, time, actor) {
		const { asleep, hungry, dry, ice, paper, burn, loud, kind, wet } = weights;
		const peek = asleep * hungry;
		if (peek > 0.01) {
			pose.turn("lidL", ...aboutLidHinge(-0.75 * peek));
			pose.turn("cheekL", ...aboutLidHinge(0.4 * peek));
			pose.scale("pupilL", 1, 1, 1 + 0.75 * peek);
		}
		for (let i = 0; i < 4; i++) {
			pose.scale(`tree${i}`, 1 - 0.8 * dry);
		}
		pose.shift("bank", 0, -1.1 * (1 - asleep ** 0.45), 0);

		const quiet = Math.max(ice, paper, burn, hungry);
		const act = Math.max(actor.secondsInto("wake"), actor.secondsInto("cheer"));
		const isBlowing = Math.max(loud, kind, wet) > 0.5;
		const blow = act >= 0 ? act / 0.95 : isBlowing ? (time % 5) / 1.6 : 1;
		const jet = spout(blow) * (1 - quiet);
		const width = jet * (0.85 + 0.12 * Math.sin(time * 23)) + 0.001;
		pose.scale("spout", width, jet * 1.05 + 0.001, width);
		pose.scale(
			"drops",
			blow > 0.12 && blow < 1 ? atLeastATrace(jet * (0.6 + blow)) : 0.001,
		);
		pose.shift(
			"drops",
			0,
			blow < 1 ? 0.25 * Math.sin(blow * Math.PI) - blow * 0.3 : 0,
			0,
		);
	},
};
