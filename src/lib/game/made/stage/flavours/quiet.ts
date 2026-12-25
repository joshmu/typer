// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What is asleep in the nursery, and how well it hears. The rule is the dark
 * room's (`moves/play/rules.ts`, `Hush`), number for number, so that the road
 * through the nursery and a room under it are one place with one sleeper. What
 * is fast is loud: noise grows by how far the last few letters are ahead of the
 * pace nobody hears, a wrong letter is a cup dropped, and silence takes it all
 * back slowly. At 1 it is awake.
 */
export interface Heard {
	/** 0 silence, 1 it is awake. */
	noise: number;
	woke: boolean;
}
export class Quiet implements Heard {
	noise = 0;
	woke = false;
	private pace = 0;
	private last = -1;
	private long = 0.2;
	private n = 0;
	private since = 0;
	/**
	 * How much slower than these hands usually go a letter has to be to be
	 * silent: 1.22 in the room, where the whole thing is not to wake it; 0.9 on
	 * the road, where only haste is heard.
	 */
	constructor(readonly strict = 1) {}
	private get calm() {
		return this.long * this.strict;
	}
	key(at: number, good: boolean) {
		if (this.woke) {
			this.last = at;
			return;
		}
		if (!good) {
			this.noise += 0.3;
			this.hear();
			return;
		}
		const d = Math.min(this.last < 0 ? this.long : at - this.last, 0.8);
		this.last = at;
		/*
		 * it takes a line to learn how these hands go; and it has been asleep a
		 * long time: the first ninety letters it does not hear
		 */
		if (d < 0.6) {
			this.long += (d - this.long) * Math.max(0.02, 1 / (++this.n + 1));
		}
		if (this.n < 90) {
			return;
		}
		this.pace = this.pace ? this.pace + (d - this.pace) * 0.22 : this.calm;
		this.noise += Math.max(0, 1 - this.pace / this.calm) * 0.34;
		this.hear();
	}
	/** As fast as these hands usually go, in seconds a letter. */
	hands(s: number) {
		this.long = s;
		this.n = 99;
	}
	private hear() {
		this.noise = Math.min(1, this.noise);
		if (this.noise >= 1 && !this.woke) {
			this.woke = true;
			this.since = 0;
		}
	}
	/**
	 * On the road it goes back to sleep, after a while. In the room it does not.
	 */
	tick(dt: number) {
		if (this.woke) {
			this.since += dt;
			if (this.strict <= 1 && this.since > 6.5) {
				this.woke = false;
				this.noise = 0.62;
				this.pace = 0;
			}
		} else {
			this.noise = Math.max(0, this.noise - dt * 0.13);
		}
	}
	reset() {
		this.noise = 0;
		this.woke = false;
		this.pace = 0;
		this.last = -1;
		this.n = 0;
		this.long = 0.2;
	}
}
