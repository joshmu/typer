/**
 * Seeded random numbers (mulberry32). Sounds are drawn from it one sample at a
 * time, so it keeps its state in a field and allocates nothing.
 */
export class SeededRandom {
	private state: number;

	constructor(seed: number) {
		this.state = seed >>> 0;
	}

	/** 0 up to, but not including, 1. */
	next(): number {
		this.state = (this.state + 0x6d2b79f5) >>> 0;
		let t = this.state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	}

	/** A whole number from 0 up to, but not including, `count`. */
	int(count: number): number {
		return Math.floor(this.next() * count);
	}

	range(low: number, high: number): number {
		return low + this.next() * (high - low);
	}
}
