import { clamp01, smoothstep } from "../easing";
import type { Nature } from "../nature";
import { atLeastATrace, glowOf, naturalOf } from "./helpers";

export const church: Nature = {
	natural: naturalOf("church"),
	voice: 0.9,
	says: { loud: 0.45, hungry: 2.4, asleep: 6 },
	limits: { tower: 0.24, head: 0.2, hat: 0.5, tip: 0.6 },
	/** In at the mouth, along the nave and out at the back, on the axis of the building. */
	door: {
		path: [
			[-1.5, 0, 0],
			[-0.98, 0.02, 0],
			[-0.5, 0.03, 0],
			[0.4, 0.02, 0],
			[1.2, 0.02, 0],
			[1.65, 0, 0],
		],
		wide: 0.6,
		high: 0.9,
		least: 2,
	},
	/** Asleep, its doors are shut and an act barely moves them, but whoever goes in has to fit: they are pushed wide for that long. */
	extra(pose, weights, _time, actor) {
		const met = actor.secondsInto("met");
		if (met >= 0) {
			const pushed =
				smoothstep(0, 0.16, met) * (1 - smoothstep(0.68, 0.95, met));
			const open = weights.asleep * (1 - weights.ice) * pushed;
			pose.turn("doorL", 0, 1.48 * open, 0);
			pose.turn("doorR", 0, -1.36 * open, 0);
		}
	},
};

/** How long its idle clip is, in seconds. Its wheels beat four times in it. */
const TRAIN_LOOP = 64 / 30;

export const train: Nature = {
	natural: naturalOf("train"),
	voice: 0.6,
	says: { loud: 0.45 },
	limits: { jaw: 0.62, head: 0.5, funnel: 0.7, stack: 0.9, roof: 0.3 },
	clear: ["head"],
	/** Smoke on every beat while there is a fire in it, and steam from the whistle when it is louder than it already was. */
	extra(pose, weights, time, actor) {
		const { asleep, loud, burn, wet, ice, paper } = weights;
		const wake = actor.secondsInto("wake");
		const cheer = actor.secondsInto("cheer");
		const isBusy = actor.secondsInto("strain") >= 0 || cheer >= 0 || wake >= 0;
		const isShouting = actor.now.noise > 1;
		const lit = glowOf(actor, pose);
		const moving = 1 - Math.max(ice, paper * (1 - burn));
		const size =
			(0.62 + 0.45 * loud * (1 - asleep) + 0.3 * burn) *
			(1 - 0.35 * asleep) *
			(1 - 0.4 * wet);
		for (let i = 0; i < 3; i++) {
			const beats = (time / TRAIN_LOOP) * 4;
			const share = ((((beats - 0.18 - i) / 3) % 1) + 1) % 1;
			const puff =
				lit *
				moving *
				size *
				(isBusy ? 1.25 : 1) *
				smoothstep(0, 0.14, share) *
				(1 - smoothstep(0.66, 1, share)) *
				(0.55 + 0.95 * share);
			pose.scale(`puff${i}`, atLeastATrace(puff));
			pose.shift(
				`puff${i}`,
				share * share * 0.9,
				-0.34 + share * 1.25,
				0.12 * Math.sin(i * 2.4) * share,
			);
		}

		const nowAndThen = time % 8.5;
		const hoot = isShouting
			? 0.75 + 0.35 * Math.sin(time * 9)
			: nowAndThen < 1.1
				? Math.sin((nowAndThen / 1.1) * Math.PI) * 0.7
				: 0;
		const whistle =
			Math.max(
				wake >= 0 ? 1 - smoothstep(0.6, 0.9, wake) : 0,
				cheer >= 0
					? smoothstep(0.15, 0.25, cheer) * (1 - smoothstep(1.2, 1.5, cheer))
					: 0,
				loud * hoot,
			) *
			moving *
			(1 - asleep);
		pose.scale(
			"jet",
			atLeastATrace(whistle * 0.8),
			atLeastATrace(whistle * (1 + 0.1 * Math.sin(time * 41))),
			atLeastATrace(whistle * 0.8),
		);
		pose.scale("glow", atLeastATrace(lit * (1 - 0.6 * asleep) * moving));
		if (isShouting) {
			pose.scale("stack", 1.1, 1.14, 1.1);
		}
	},
};

export const crane: Nature = {
	natural: naturalOf("crane"),
	voice: 0.9,
	says: { asleep: 0.6 },
	limits: { jaw: 0.85, jib0: 1.0, jib1: 1.15, jib2: 1.2 },
	/** Between its legs. */
	door: {
		path: [
			[-1.3, 0, 0],
			[-0.7, 0, 0],
			[0, 0, 0],
			[0.7, 0, 0],
			[1.3, 0, 0],
		],
		wide: 0.5,
		high: 1.15,
		least: 1,
	},
};

export const balloon: Nature = {
	natural: naturalOf("balloon"),
	voice: 0.25,
	says: { kind: 0.45 },
	limits: { head: 0.6, crown: 0.8 },
	clear: ["head"],
	/** Made of iron it does not float: it sits on what is left of its basket. */
	extra(pose, weights, _time, actor) {
		const { iron, asleep, ice, wet } = weights;
		const isLeaving = actor.secondsInto("leave") >= 0;
		const sinks = iron * (1 - asleep) * (isLeaving ? 0 : 1);
		pose.shift("float", 0, -0.27 * sinks - 0.1 * ice * iron, 0);
		pose.scale("basket", 1 + 0.12 * iron, 1 - 0.3 * iron, 1 + 0.12 * iron);
		pose.shift("head", 0, -0.13 * iron, 0);
		pose.scale("lip", 1 - 0.42 * weights.hungry2);
		pose.turn("head", 0.09 * iron, 0, 0);
		pose.scale("glow", 1, 1 - wet * 0.7, 1);
	},
};

/** Where the bridge's bones stand along its back and its lip, in the file's units, and how sharply the sag curves between its ends. */
const BOARDS = [-2.7, -1.8, -0.9, 0, 0.9, 1.8, 2.7];
const LIPS = [-1.05, -0.52, 0, 0.52, 1.05];
const SAG_CURVE = 0.4909;

export const bridge: Nature = {
	natural: naturalOf("bridge"),
	crosses: true,
	voice: 0.2,
	/**
	 * It gives under what stands on it. Set `root.userData.load` from 0 to 1 and it sags in the middle by that much. Iron hardly does,
	 * and paper sags under nothing but its own weight.
	 */
	extra(pose, weights, time, actor) {
		const { iron, ice, paper, kind, asleep } = weights;
		const load = clamp01(actor.root.userData.load ?? 0);
		const strain = actor.secondsInto("strain");
		const held =
			strain < 0
				? 0
				: smoothstep(0, 0.2, strain) * (1 - smoothstep(1.3, 1.5, strain));
		const room = 1 - Math.max(0.6 * kind, 0.45 * asleep, 0.7 * held);
		const sag =
			(load *
				(1 - 0.8 * iron) *
				(1 - 0.6 * ice) *
				(1 + 0.012 * Math.sin(time * 23)) *
				0.62 +
				0.3 * paper * (1 - 0.6 * load)) *
			room;
		if (sag < 0.01) {
			return;
		}
		BOARDS.forEach((x, i) => {
			pose.shift(`d${i}`, 0, -sag * Math.cos(x * SAG_CURVE), 0);
			pose.turn(
				`d${i}`,
				0,
				0,
				Math.atan(sag * SAG_CURVE * Math.sin(x * SAG_CURVE)),
			);
		});
		LIPS.forEach((x, i) => {
			pose.shift(`l${i}`, 0, -sag * Math.cos(x * SAG_CURVE), 0);
		});
		for (const leg of "ABCD") {
			pose.scale(
				`leg${leg}`,
				1 + 0.12 * sag,
				Math.max(0.3, 1 - 0.72 * sag),
				1 + 0.12 * sag,
			);
		}
	},
};
