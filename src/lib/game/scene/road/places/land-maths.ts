export const FULL_TURN = Math.PI * 2;

/** Low rolling ground, about -1.5 to 1.5. */
export const rollingGround = (x: number, z: number) =>
	Math.sin(x * 0.061 + z * 0.043) * 0.55 +
	Math.sin(x * 0.023 - z * 0.071 + 1.7) * 0.8 +
	Math.sin(x * 0.13 + z * 0.021 + 4) * 0.2;

/** 0 at `from`, 1 at `to`, eased at both ends. `from` may be the larger one. */
export const smoothstep = (from: number, to: number, value: number) => {
	const k = Math.max(0, Math.min(1, (value - from) / (to - from)));
	return k * k * (3 - 2 * k);
};

/** Blend two packed colours, channel by channel, without converting to linear. */
export const mixColour = (from: number, to: number, k: number) => {
	const channel = (shift: number) =>
		Math.round(
			((from >> shift) & 255) +
				(((to >> shift) & 255) - ((from >> shift) & 255)) * k,
		);
	return (channel(16) << 16) | (channel(8) << 8) | channel(0);
};
