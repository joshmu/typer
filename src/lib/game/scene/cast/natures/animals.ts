import { smoothstep } from "../easing";
import type { Nature } from "../nature";
import {
	atLeastATrace,
	keepLegsTheirSize,
	naturalOf,
	spout,
	stiffenInIce,
} from "./helpers";

export const wolf: Nature = {
	natural: naturalOf("wolf"),
	voice: 0.75,
	limits: { jaw: 1.1, neck: 1.0, head: 0.9 },
	clear: ["neck", "tail0"],
	extra: keepLegsTheirSize,
};

export const whale: Nature = {
	natural: naturalOf("whale"),
	voice: 0.35,
	limits: { jaw: 0.72, head: 0.5 },
	clear: ["head", "tail0"],
	/** It blows when it sings, when it is pleased, and now and then for no reason. */
	extra(pose, weights, time, actor) {
		const isIdle = weights.loud <= 0.5 && weights.kind <= 0.5;
		const every = weights.loud > 0.5 ? 100 / 15 / 2 : isIdle ? 9 : 4;
		const cheer = actor.secondsInto("cheer");
		const met = actor.secondsInto("met");
		const blow =
			cheer >= 0
				? cheer / 1.4
				: met >= 0
					? met / 1.2
					: ((time + (isIdle ? 4 : 0)) % every) / 1.5;
		const quiet = Math.max(
			weights.ice,
			weights.paper,
			weights.burn,
			weights.asleep,
			weights.hungry,
		);
		const jet = atLeastATrace(spout(blow) * (1 - quiet));
		const width = 0.85 + 0.12 * Math.sin(time * 23);
		pose.scale(
			"spout",
			jet * width + 0.001,
			jet * (1.05 + 0.08 * Math.sin(time * 19)) + 0.001,
			jet * width + 0.001,
		);
		const fallen = blow < 1 ? blow : 0;
		pose.scale(
			"drops",
			atLeastATrace(fallen > 0.12 ? jet * (0.6 + fallen) : 0),
		);
		pose.shift(
			"drops",
			0,
			fallen > 0 ? 0.35 * Math.sin(fallen * Math.PI) - fallen * 0.5 : 0,
			0,
		);
	},
};

export const goose: Nature = {
	natural: naturalOf("goose"),
	voice: 0.25,
	sweep: 0.55,
	limits: {
		jaw: 1.05,
		neck0: 1.1,
		neck1: 0.85,
		neck2: 2.2,
		neck3: 1.3,
		head: 1.75,
		wingR: 1.9,
		wingL: 1.9,
	},
	clear: ["neck0"],
	/** Already low when it is hungry: its strike then goes along the ground and not into it. */
	extra(pose, weights, _time, actor) {
		stiffenInIce(
			pose,
			weights,
			["wingL", "wingR", "handL", "handR"],
			1.9,
			0.12,
		);
		const eat = actor.secondsInto("eat");
		if (eat >= 0) {
			const strike =
				weights.hungry *
				smoothstep(0.3, 0.5, eat) *
				(1 - smoothstep(0.72, 0.95, eat));
			pose.turn("neck0", 0, 0, -0.42 * strike);
			pose.turn("neck1", 0, 0, -0.22 * strike);
		}
	},
};

export const bear: Nature = {
	natural: naturalOf("bear"),
	voice: 0.55,
	limits: { jaw: 0.95, neck: 0.85, head: 0.9 },
	clear: ["neck"],
	extra: keepLegsTheirSize,
};

export const moose: Nature = {
	natural: naturalOf("moose"),
	voice: 0.7,
	limits: { jaw: 0.85, neck: 1.0, head: 0.8 },
	clear: ["neck"],
	/** Hungry, its face is on the ground already, so a bite goes forward and not down. */
	extra(pose, weights, _time, actor) {
		keepLegsTheirSize(pose, weights);
		const eat = actor.secondsInto("eat");
		if (eat >= 0) {
			const bite =
				weights.hungry *
				smoothstep(0.3, 0.5, eat) *
				(1 - smoothstep(0.68, 0.9, eat));
			pose.turn("neck", 0, 0, -0.7 * bite);
			pose.turn("body", 0, 0, -0.16 * bite);
		}
	},
};

export const snail: Nature = {
	natural: naturalOf("snail"),
	voice: 0.5,
	limits: {
		jaw: 1.15,
		stalk0L: 1.35,
		stalk0R: 1.35,
		stalk1L: 1.1,
		stalk1R: 1.1,
	},
};

export const bee: Nature = {
	natural: naturalOf("bee"),
	voice: 0.3,
	sweep: 0.55,
	limits: { jaw: 1.35, head: 0.8 },
	clear: ["body"],
	/**
	 * Its wings beat faster the louder it is. Sleep, water and ice stop them, and an iron bee stays on the ground and buzzes in bursts.
	 * At time 0, which is how the road asks, it holds them up.
	 */
	extra(pose, weights, time, actor) {
		const { asleep, ice, wet, paper, iron, loud } = weights;
		const isRoad = time === 0;
		const isGrounded = iron * (1 - asleep) * (1 - ice) * (1 - wet);
		pose.shift("body", 0, -0.42 * isGrounded, 0);
		const isWaking = actor.secondsInto("wake") >= 0;
		const flying = isWaking
			? 1
			: (1 - asleep) * (1 - ice) * (1 - wet) * (1 - 0.94 * paper);
		const buzz =
			iron > 0.5 && !isRoad ? (Math.sin(time * 2.4) > 0.2 ? 1 : 0.06) : 1;
		const phase = time * (58 + 14 * loud);
		const beat = (at: number) => (isRoad ? 1 : Math.sin(at));
		const front = (0.18 + 0.62 * beat(phase)) * flying * buzz;
		const hind = (0.12 + 0.5 * beat(phase - 0.7)) * flying * buzz;
		pose.turn("wingR", front, 0, 0);
		pose.turn("wingL", -front, 0, 0);
		pose.turn("hindR", hind, 0, 0);
		pose.turn("hindL", -hind, 0, 0);
		pose.shift("body", 0, Math.sin(phase * 0.5) * 0.006 * flying, 0);
	},
};

export const perch: Nature = {
	natural: naturalOf("perch"),
	voice: 0.5,
	limits: { jaw: 1.25, head: 0.75 },
	clear: ["head", "tail0"],
	extra: keepLegsTheirSize,
};
