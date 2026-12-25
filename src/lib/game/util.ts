export const clamp = (value: number, min: number, max: number) =>
	Math.max(min, Math.min(max, value));

export const lerp = (from: number, to: number, k: number) =>
	from + (to - from) * k;

/** Smoothing towards a target that does not depend on the frame rate. */
export const damp = (from: number, to: number, rate: number, dt: number) =>
	lerp(from, to, 1 - Math.exp(-rate * dt));

/** Seeded random numbers (mulberry32). The same seed always gives the same row. */
export class Rng {
	private state: number;

	constructor(readonly seed: number) {
		this.state = seed >>> 0;
	}

	/** 0 up to, but not including, 1. */
	next(): number {
		this.state = (this.state + 0x6d2b79f5) >>> 0;
		let mixed = this.state;
		mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
		mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
	}

	/** 0 up to, but not including, `count`, in whole numbers. */
	int(count: number) {
		return Math.floor(this.next() * count);
	}

	range(from: number, to: number) {
		return from + this.next() * (to - from);
	}
}
