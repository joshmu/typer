import { smoothstep } from "../easing";
import type { Nature } from "../nature";
import { frozenness } from "../weights";
import { atLeastATrace, glowOf, naturalOf, stiffenInIce } from "./helpers";

export const piano: Nature = {
	natural: naturalOf("piano"),
	voice: 0.6,
	limits: { jaw: 0.62, head: 0.62, brow: 0.8, lid: 1.5, tail: 0.3 },
	extra(pose, weights) {
		stiffenInIce(pose, weights, ["lid"], 1.5, 0.05);
		stiffenInIce(pose, weights, ["brow", "head", "jaw", "tail"], 0.8, 0.05);
	},
};

export const kettle: Nature = {
	natural: naturalOf("kettle"),
	voice: 0.5,
	limits: { jaw: 0.95, lid: 1.2, bail: 1.5, sp0: 1.0, sp1: 1.1, sp2: 1.1 },
	/** It steams for as long as it is hot, and a shout is a jet. */
	extra(pose, weights, time, actor) {
		const { asleep, loud, burn, hungry } = weights;
		const hot = glowOf(actor, pose) * (1 - weights.ice) * (1 - weights.paper);
		const speed = 0.55 + loud * 1.6 + burn * 0.6 + hungry * 0.25;
		const size = (0.62 - asleep * 0.28 + loud * 0.5 + burn * 0.3) * hot;
		for (let i = 0; i < 4; i++) {
			const share = (time * speed + i / 4) % 1;
			const puff =
				size *
				smoothstep(0, 0.25, share) *
				(1 - smoothstep(0.6, 1, share)) *
				(0.7 + 0.9 * share);
			pose.scale(`puff${i}`, atLeastATrace(puff));
			pose.shift(
				`puff${i}`,
				-share * (0.55 + loud * 0.9),
				share * share * 0.35 + 0.03 * Math.sin(time * 3 + i),
				0.05 * Math.sin(i * 2.1 + time * 2) * share,
			);
		}
		stiffenInIce(pose, weights, ["lid"], 1.2, 0.05);
		stiffenInIce(pose, weights, ["bail"], 1.5, 0.1);
		stiffenInIce(pose, weights, ["sp0", "sp1", "sp2"], 2, 0.12);
		const ice = frozenness(weights);
		if (ice > 0.02) {
			// a hungry spout reaches out, and would stick out of the block
			pose.scale("sp2", 1 - 0.24 * hungry * ice);
		}
	},
};

export const chair: Nature = {
	natural: naturalOf("chair"),
	voice: 0.7,
	limits: { back: 1.5, head: 1.0, tip: 1.3 },
	extra(pose, weights) {
		stiffenInIce(pose, weights, ["back", "head"], 1.5, 0.06);
	},
};

export const candle: Nature = {
	natural: naturalOf("candle"),
	voice: 0.6,
	limits: { w0: 0.8, w1: 1.0, head: 1.2, maw: 0.1 },
	/** Its flame is how it feels: low when it sleeps, tall when it shouts, and out when it is no longer hot. */
	extra(pose, weights, time, actor) {
		const { asleep, loud, kind, hungry, burn, wet, ice, paper } = weights;
		const lit = glowOf(actor, pose) * (1 - ice);
		const met = actor.secondsInto("met");
		const eat = actor.secondsInto("eat");
		const wake = actor.secondsInto("wake");
		const flare =
			(met >= 0 ? -0.55 * Math.sin(Math.min(1, met / 0.7) * Math.PI) : 0) +
			(eat >= 0 ? 0.7 * Math.sin(Math.min(1, eat / 1.4) * Math.PI) : 0) +
			(wake >= 0 ? 0.8 * Math.max(0, 1 - wake * 1.6) : 0) +
			(actor.secondsInto("cheer") >= 0 ? 0.4 : 0);
		const feeling =
			1 -
			0.42 * asleep +
			0.75 * loud +
			0.22 * kind +
			0.25 * hungry +
			0.7 * burn -
			0.45 * wet * (1 - burn) +
			flare;
		const height = atLeastATrace(lit * Math.max(0.12, feeling));
		const moving = 1 - Math.max(ice, paper);
		const flicker = (much: number, speed: number) =>
			1 + much * Math.sin(time * speed + 1.3 * Math.sin(time * 5.3)) * moving;
		pose.scale(
			"flame",
			height ** 0.6 * flicker(0.07, 13),
			height * flicker(0.1, 11),
			height ** 0.6 * flicker(0.07, 9),
		);
		pose.turn(
			"flame",
			0.07 * Math.sin(time * 4.1) * moving,
			0,
			0.1 * Math.sin(time * 5.7) * moving,
		);
		stiffenInIce(pose, weights, ["w0", "w1", "head"], 1.2, 0.05);
	},
};

export const toast: Nature = {
	natural: naturalOf("toast"),
	voice: 0.45,
	limits: { b1: 0.9, head: 1.1, body: 0.9 },
	/** Fresh from the toaster until something cools it: three curls of heat, going up. */
	extra(pose, weights, time, actor) {
		const { asleep, loud, burn } = weights;
		const warm = glowOf(actor, pose) * (1 - weights.ice) * (1 - weights.paper);
		for (let i = 0; i < 3; i++) {
			const share = (time * (0.38 + 0.3 * loud + 0.2 * burn) + i / 3) % 1;
			const wisp = atLeastATrace(
				warm *
					(1 - 0.35 * asleep) *
					smoothstep(0, 0.3, share) *
					(1 - smoothstep(0.6, 1, share)) *
					(1 + 0.35 * loud),
			);
			pose.scale(`wisp${i}`, wisp, wisp * (0.7 + 0.6 * share), wisp);
			pose.shift(`wisp${i}`, 0, share * 0.42, 0);
			pose.turn(`wisp${i}`, 0, Math.sin(time * 1.7 + i * 2) * 0.7, 0);
		}
		stiffenInIce(pose, weights, ["b1", "head", "body"], 1.1, 0.05);
	},
};
