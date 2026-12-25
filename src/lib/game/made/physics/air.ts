// Written by scripts/game/port. The next run writes over any change made here.
/**
 * One wind and one shock wave for everything light: wheat, cables, dust, paper,
 * birds, cloth. Ask `at` how fast the air is moving somewhere. A blow is a
 * front that travels out at C. Behind it the air first rushes away and then is
 * sucked part of the way back, as after a real blast, so things lean out, and
 * return, near ones first.
 */
export const C = 34;
export interface Blow {
	x: number;
	y: number;
	z: number;
	t: number;
	n: number;
}
/**
 * The wind on its own, the same for the graphics card (`WIND`) as for the
 * solver: gusts are fronts that cross the country at the speed of the wind.
 * Gives how strong it is here, about 0.2 to 1.9.
 */
export const gust = (x: number, z: number, t: number) =>
	1 +
	0.55 *
		Math.sin(
			x * 0.21 + z * 0.07 + t * 1.05 + 1.1 * Math.sin(z * 0.11 - t * 0.23),
		) +
	0.3 * Math.sin(x * 0.53 - z * 0.31 + t * 2.3);
export const WIND = /* glsl */ `
	float gustAt( vec2 q, float t ) {
		return 1.0 + 0.55 * sin( q.x * 0.21 + q.y * 0.07 + t * 1.05 + 1.1 * sin( q.y * 0.11 - t * 0.23 ) ) + 0.3 * sin( q.x * 0.53 - q.y * 0.31 + t * 2.3 );
	}
`;
export class Air {
	/**
	 * How hard it blows on an ordinary day here, units a second, and which way.
	 */
	speed = 1.5;
	dx = -0.93;
	dz = 0.36;
	t = 0;
	readonly blows: Blow[] = Array.from({ length: 4 }, () => ({
		x: 0,
		y: 0,
		z: 0,
		t: 99,
		n: 0,
	}));
	private next = 0;
	blow(x: number, y: number, z: number, n: number) {
		const b = this.blows[this.next];
		this.next = (this.next + 1) % 4;
		b.x = x;
		b.y = y;
		b.z = z;
		b.t = 0;
		b.n = n;
	}
	/** Strength of one blow at a distance, now: + pushes away, - draws back. */
	static pulse(b: Blow, d: number) {
		const T = 0.16 + d * 0.011;
		const q = (b.t - d / C) / T;
		if (q <= 0 || q > 4.5) {
			return 0;
		}
		return (b.n * (1 - q) * Math.exp(-0.95 * q)) / (1 + d * 0.085);
	}
	/**
	 * When a blow gets here, and how strong it is by then. Null while it has not.
	 * For things that ring after it, like a pylon.
	 */
	at(
		x: number,
		y: number,
		z: number,
		out: { x: number; y: number; z: number },
	) {
		const g = this.speed * gust(x, z, this.t);
		out.x = this.dx * g;
		out.z = this.dz * g;
		out.y = 0.18 * this.speed * Math.sin(x * 0.4 + this.t * 1.7 + z * 0.6);
		for (let i = 0; i < 4; i++) {
			const b = this.blows[i];
			if (b.t > 6) {
				continue;
			}
			const ax = x - b.x;
			const ay = y - b.y;
			const az = z - b.z;
			const d = Math.sqrt(ax * ax + ay * ay + az * az) + 0.01;
			const p = Air.pulse(b, d);
			if (p) {
				const k = (p * 24) / d;
				out.x += ax * k;
				out.y += (ay * 0.6 + d * 0.12) * k;
				out.z += az * k;
			}
		}
		return out;
	}
	step(h: number) {
		this.t += h;
		for (let i = 0; i < 4; i++) {
			this.blows[i].t += h;
		}
	}
	clear() {
		this.t = 0;
		for (const b of this.blows) {
			b.t = 99;
			b.n = 0;
		}
	}
}
