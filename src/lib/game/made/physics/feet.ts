// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Feet that stay where they are put. A foot is either down, and then it does
 * not move, or on its way to where it will be wanted when it gets there. Before
 * a foot is lifted the weight goes over to the others: `shift` says which way,
 * and the body has to go with it. Works for two feet or four, a man or a
 * mountain.
 */
export interface Foot {
	/** Where it is, in the world. */
	x: number;
	y: number;
	z: number;
	down: boolean;
	/** 0 to 1 through the step. */
	u: number;
	/** From where, to where, how long it takes and how high. */
	fx: number;
	fy: number;
	fz: number;
	tx: number;
	tz: number;
	T: number;
	high: number;
	/** Seconds until it may lift, while the weight is moved. */
	hold: number;
	/** How long it has been down. */
	age: number;
	/** Slid since it was last put down, for measuring. */
	slid: number;
}
export const foot = (): Foot => ({
	x: 0,
	y: 0,
	z: 0,
	down: true,
	u: 1,
	fx: 0,
	fy: 0,
	fz: 0,
	tx: 0,
	tz: 0,
	T: 0.3,
	high: 0.2,
	hold: -1,
	age: 9,
	slid: 0,
});
/** Set it going. `lead` is how long the weight takes to leave it. */
export function lift(
	f: Foot,
	x: number,
	z: number,
	T: number,
	high: number,
	lead = 0,
) {
	if (!f.down) {
		f.tx = x;
		f.tz = z;
		return;
	}
	if (f.hold < 0) {
		f.hold = lead;
	}
	f.tx = x;
	f.tz = z;
	f.T = T;
	f.high = high;
}
/**
 * One foot, one moment. `floor` is the height of what it stands on. True on the
 * frame it comes down.
 */
export function plant(
	f: Foot,
	dt: number,
	floor: (x: number, z: number) => number,
): boolean {
	f.age += dt;
	if (f.down) {
		f.y = floor(f.x, f.z);
		if (f.hold < 0) {
			return false;
		}
		f.hold -= dt;
		if (f.hold >= 0) {
			return false;
		}
		f.hold = -1;
		f.down = false;
		f.u = 0;
		f.fx = f.x;
		f.fy = f.y;
		f.fz = f.z;
	}
	f.u = Math.min(1, f.u + dt / f.T);
	const u = f.u;
	/*
	 * quick off the ground, slow over the top, and down hard: it is a weight and
	 * it is falling at the end
	 */
	const q = u < 0.85 ? 0.5 - 0.5 * Math.cos((Math.PI * u) / 0.85) : 1;
	f.x = f.fx + (f.tx - f.fx) * q;
	f.z = f.fz + (f.tz - f.fz) * q;
	const g = floor(f.x, f.z);
	const base = f.fy + (floor(f.tx, f.tz) - f.fy) * q;
	f.y = Math.max(g, base + f.high * 4 * u * (1 - u) * (1.15 - 0.3 * u));
	if (u < 1) {
		return false;
	}
	f.down = true;
	f.x = f.tx;
	f.z = f.tz;
	f.y = floor(f.x, f.z);
	f.age = 0;
	f.slid = 0;
	return true;
}
