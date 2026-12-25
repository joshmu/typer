import { clamp } from "../util";

export const clamp01 = (value: number) => clamp(value, 0, 1);

/** 0 before `from`, 1 after `to`, and an even curve between them. */
export const smoothstep = (from: number, to: number, value: number) => {
	const k = clamp01((value - from) / (to - from));
	return k * k * (3 - 2 * k);
};
