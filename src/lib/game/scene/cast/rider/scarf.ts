import { clamp01, smoothstep } from "../easing";
import { OPTIONS } from "../options";
import type { Poser } from "../pose";
import type { Weights } from "../weights";

export interface Air {
	/** Seconds, for the waving. */
	time: number;
	/** 0: the scarf hangs down the rider's back. 1: it is straight out behind. */
	wind: number;
	/** How far it is behind the rider's rise and fall. */
	lag: number;
	/** 0 standing, 1 going. */
	going: number;
}

export const STILL_AIR: Omit<Air, "time"> = { wind: 0, lag: 0, going: 0 };

/** How far each of its five joints hangs down, in radians, from the neck to the tip. */
const HANG = [0.62, 0.4, 0.06, 0.06, -0.1];

/** The hat makes room for a nightcap, and the scarf flies. */
export function wearHatAndScarf(
	pose: Poser,
	weights: Weights,
	{ time, wind, lag, going }: Air,
) {
	const cap = OPTIONS.dress ? weights.asleep : 0;
	const bare = Math.max(0.001, 1 - smoothstep(0.2, 0.7, cap));
	pose.scale("hat", bare);
	pose.scale("tuft", bare);

	const { ice, iron, wet, paper, burn, loud, asleep } = weights;
	const soaked = wet * (1 - ice);
	const stiff = Math.max(ice, 0.85 * iron);
	const flying = clamp01(
		wind * (1 - 0.55 * soaked) * (1 - 0.35 * iron) +
			ice * 0.8 +
			burn * 0.2 +
			loud * 0.12,
	);
	const hanging = 1 - flying;
	const moving = time * (1 - ice);
	const speed = (4 + 9 * wind) * (1 + 0.5 * paper);
	const wave = (0.05 + 0.2 * wind) * (1 - stiff) * (1 - 0.6 * soaked);
	const isSitting = asleep * (1 - going);
	HANG.forEach((hang, i) => {
		const isFirst = i === 0;
		const upDown = Math.sin(moving * speed - i * 1.05);
		const sideways = Math.sin(moving * speed * 0.61 - i * 0.8 + 1);
		pose.turn(
			`tail${i}`,
			0.25 * wave * sideways,
			(0.6 + 0.3 * i) * wave * sideways + (isFirst ? 0.25 * hanging : 0),
			-hang * hanging * (1 - 0.3 * isSitting) +
				(0.7 + 0.25 * i) * wave * upDown +
				lag * (isFirst ? 0.5 : 0.22) * (1 - stiff) -
				(isFirst ? 0.62 : 0.05) * wind * going * (1 - ice) -
				soaked * wind * 0.1,
		);
	});
}
