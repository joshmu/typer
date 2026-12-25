// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Something that hangs from a body by a joint with a muscle in it: a tail, a
 * jaw, an ear, a hanging head. It wants to be where it is told, but it has
 * mass, so it is late, and when what holds it jerks, it goes on. `kick` is that
 * jerk: how hard the joint it hangs from is being pushed, across it, divided by
 * how long it is.
 */
export class Lag {
	a = 0;
	v = 0;
	step(
		dt: number,
		to: number,
		kick: number,
		hz: number,
		damp = 0.22,
		lo = -9,
		hi = 9,
	) {
		const w = hz * 6.283;
		const n = Math.max(1, Math.ceil(dt * 120));
		const h = dt / n;
		for (let i = 0; i < n; i++) {
			this.v += ((to - this.a) * w * w - this.v * 2 * damp * w - kick) * h;
			this.a += this.v * h;
			if (this.a < lo) {
				this.a = lo;
				if (this.v < 0) {
					this.v *= -0.25;
				}
			} else if (this.a > hi) {
				this.a = hi;
				if (this.v > 0) {
					this.v *= -0.25;
				}
			}
		}
		return this.a;
	}
	snap(a: number) {
		this.a = a;
		this.v = 0;
	}
}
/**
 * How fast a point's speed is changing, from where it is each frame. Smoothed
 * over about three frames, and never wild.
 */
export class Jerk {
	x = 0;
	y = 0;
	z = 0;
	private p = [0, 0, 0];
	private v = [0, 0, 0];
	private n = 0;
	feel(dt: number, x: number, y: number, z: number, most = 60) {
		if (dt <= 0) {
			return this;
		}
		const q = [x, y, z];
		const k = 1 - Math.exp(-dt * 22);
		const a = [this.x, this.y, this.z];
		for (let i = 0; i < 3; i++) {
			const v = this.n ? (q[i] - this.p[i]) / dt : 0;
			const w = this.n > 1 ? (v - this.v[i]) / dt : 0;
			a[i] += (Math.max(-most, Math.min(most, w)) - a[i]) * k;
			this.p[i] = q[i];
			this.v[i] = v;
		}
		[this.x, this.y, this.z] = a;
		this.n++;
		return this;
	}
	reset() {
		this.n = 0;
		this.x = this.y = this.z = 0;
	}
}
