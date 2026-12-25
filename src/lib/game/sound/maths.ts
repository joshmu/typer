export const clamp = (value: number, low: number, high: number) =>
	Math.max(low, Math.min(high, value));

export const lerp = (from: number, to: number, share: number) =>
	from + (to - from) * share;

/** Ease towards a target by the same amount per second at any frame rate. */
export const damp = (from: number, to: number, rate: number, dt: number) =>
	lerp(from, to, 1 - Math.exp(-rate * dt));

/** Remainder that is never negative, so notes below the key note still wrap. */
export const wrap = (value: number, size: number) =>
	((value % size) + size) % size;
