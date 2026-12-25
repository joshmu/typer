// Written by scripts/game/port. The next run writes over any change made here.
/**
 * How somebody goes along the road, as numbers. The hands decide where he has
 * to be; a body with a mass, a grip and a way of its own tries to be there, and
 * is late, or goes too far, or bobs, or swings, by what it is.
 *
 * const body = new Body(WAYS.slide, phys.ground); body.miss(); body.word(5);
 * body.key(); // what the hands did body.follow(x, y, z, dx, dz, speed);
 * body.step(dt, phys.air); // where the road has got to, which way it runs, how
 * fast; then x, y, z, roll, pitch, twist, squash, points
 *
 * It is never further from the letters than `slack`, however slippery it is.
 * The same keys give the same path at any frame rate.
 */
import type { Air } from "./air";
import { type Foot, foot, lift, plant } from "./feet";
import { dice } from "./hull";
import { G } from "./solver";
export type Touch = "foot" | "claw" | "skate" | "arm" | "wing" | "string";
export interface Nature {
	/**
	 * 1 is a man. It decides how hard the road is hit, how little the wind does,
	 * and how long everything takes.
	 */
	mass: number;
	/**
	 * How high its middle is held, how quickly that spring answers (times a
	 * second), and how soon it is quiet: 0 rings for ever, 1 does not swing.
	 * `both` if it can also be pulled down (a thing that floats), or only pushed
	 * up (a thing that stands).
	 */
	rise: number;
	hz: number;
	quiet: number;
	both: boolean;
	/**
	 * Along the road, units a second each second: what it can do to go faster,
	 * and to slow down.
	 */
	push: number;
	brake: number;
	/** How eagerly it goes to where it should be. */
	keen: number;
	/** The most it may be ahead or behind, in units. */
	slack: number;
	/**
	 * What the ground takes from it, as a share of its weight: along, and across.
	 * A skate has almost none along and a lot across.
	 */
	rub: number;
	cross: number;
	/** What the air takes, and how far the wind carries it. */
	drag: number;
	wind: number;
	/**
	 * Wings: how much its speed holds it up, and how high above the road it may
	 * go.
	 */
	lift: number;
	high: number;
	/**
	 * What one key gives it: up, and along. What a word gives it, for each
	 * letter.
	 */
	beat: number;
	stroke: number;
	word: number;
	/**
	 * How fast it loses height when nothing is typed, share a second, and the
	 * least it keeps.
	 */
	sink: number;
	least: number;
	/** How far it leans into a bend, 1 as a skater must. */
	lean: number;
	/** How much it gives when it lands: 0 iron, 1 a drop of water. */
	soft: number;
	/**
	 * What a mistake does: speed kept, thrown up or down, turned over (radians a
	 * second), out of itself for so long (seconds), and how long until it is
	 * whole.
	 */
	miss: { keep: number; up: number; turn: number; loose: number; mend: number };
	/**
	 * What it touches the world with: where, from its middle (along, up, across),
	 * and when in the stride. None at all is an empty list.
	 */
	touch: { is: Touch; at: [number, number, number]; when: number }[];
	/**
	 * One stride, at a walk and at full speed, how much of it each foot is down,
	 * and how high it is lifted.
	 */
	stride: [number, number];
	duty: number;
	step: number;
	/** Hung: how long the strings are. 0 for everybody else. */
	strings: number;
}
const base: Nature = {
	mass: 1,
	rise: 0.92,
	hz: 2.6,
	quiet: 0.7,
	both: false,
	push: 26,
	brake: 22,
	keen: 2.2,
	slack: 0.5,
	rub: 0,
	cross: 0.8,
	drag: 0.004,
	wind: 0.05,
	lift: 0,
	high: 9,
	beat: 0,
	stroke: 0,
	word: 0,
	sink: 0,
	least: 1,
	lean: 0.35,
	soft: 0.25,
	miss: { keep: 0.5, up: 0, turn: 1.5, loose: 0.3, mend: 0.5 },
	touch: [
		{ is: "foot", at: [0, 0, 0.12], when: 0 },
		{ is: "foot", at: [0, 0, -0.12], when: 0.5 },
	],
	stride: [1.3, 2.6],
	duty: 0.4,
	step: 0.2,
	strings: 0,
};
const two = (
	is: Touch,
	a: number,
	u: number,
	c: number,
	w0 = 0,
	w1 = 0.5,
): Nature["touch"] => [
	{ is, at: [a, u, c], when: w0 },
	{ is, at: [a, u, -c], when: w1 },
];
/**
 * Eight ways. Copy one and change what is different: `{ ...WAYS.slide, mass: 3
 * }`.
 */
export const WAYS = {
	/** Two feet, as Juno. */
	run: base,
	/**
	 * Skates: great momentum, leans into bends, cannot stop short. A mistake
	 * grinds.
	 */
	slide: {
		...base,
		mass: 2.6,
		rise: 1.15,
		hz: 3.4,
		quiet: 0.55,
		push: 5.5,
		brake: 2.6,
		keen: 0.75,
		slack: 1.5,
		rub: 0.02,
		cross: 1.1,
		drag: 0.01,
		wind: 0.01,
		stroke: 0.16,
		lean: 1,
		soft: 0.1,
		miss: { keep: 0.62, up: 0.6, turn: 2.6, loose: 0.55, mend: 1.1 },
		touch: [...two("skate", 0.12, 0, 0.17, 0, 0.5)],
		stride: [2.6, 5.5],
		duty: 0.8,
		step: 0.05,
	},
	/** Sits in the air. Words hold it up, a pause lets it sink. */
	float: {
		...base,
		mass: 0.5,
		rise: 1.55,
		hz: 0.62,
		quiet: 0.24,
		both: true,
		push: 7,
		brake: 5,
		keen: 0.8,
		slack: 1.1,
		drag: 0.05,
		wind: 0.42,
		word: 0.09,
		beat: 0.02,
		sink: 0.42,
		least: 0.34,
		lean: 0.55,
		soft: 0.6,
		miss: { keep: 0.7, up: -2.6, turn: 2.2, loose: 0.7, mend: 1.6 },
		touch: [],
	},
	/** Empty armour. Every landing bends the road; a mistake takes it apart. */
	heavy: {
		...base,
		mass: 5.5,
		rise: 1.05,
		hz: 2.0,
		quiet: 0.42,
		push: 9,
		brake: 11,
		keen: 1.4,
		slack: 0.7,
		wind: 0,
		lean: 0.2,
		soft: 0.05,
		miss: { keep: 0.35, up: -0.6, turn: 0.8, loose: 0.8, mend: 1.4 },
		stride: [1.2, 2.1],
		duty: 0.52,
		step: 0.26,
		touch: two("foot", 0, 0, 0.24),
	},
	/** Hung from above. The feet hardly touch. Strings break one by one. */
	hung: {
		...base,
		mass: 0.6,
		rise: 0.98,
		hz: 1.4,
		quiet: 0.3,
		both: true,
		push: 12,
		brake: 12,
		keen: 1.5,
		slack: 0.9,
		drag: 0.02,
		wind: 0.2,
		stroke: 0.34,
		lean: 0.5,
		soft: 0.2,
		miss: { keep: 0.8, up: -0.9, turn: 3.2, loose: 0.6, mend: 2.6 },
		touch: [
			...two("foot", 0, 0, 0.1),
			{ is: "string", at: [0.05, 0.75, 0], when: 0 },
			{ is: "string", at: [0, 0.45, 0.24], when: 0 },
			{ is: "string", at: [0, 0.45, -0.24], when: 0 },
			{ is: "string", at: [-0.05, -0.2, 0.12], when: 0 },
			{ is: "string", at: [-0.05, -0.2, -0.12], when: 0 },
		],
		stride: [1.7, 3.2],
		duty: 0.16,
		step: 0.3,
		strings: 6.5,
	},
	/**
	 * Four feet, a back that bends, claws that brake. Trots when slow and bounds
	 * when fast.
	 */
	four: {
		...base,
		mass: 0.7,
		rise: 0.62,
		hz: 2.4,
		quiet: 0.5,
		push: 34,
		brake: 30,
		keen: 2.6,
		slack: 0.6,
		cross: 1.2,
		stroke: 0.05,
		lean: 0.75,
		soft: 0.45,
		miss: { keep: 0.45, up: 0.9, turn: -3.0, loose: 0.35, mend: 0.5 },
		touch: [
			...two("claw", 0.42, 0, 0.12, 0.5, 0),
			...two("claw", -0.42, 0, 0.13, 0, 0.5),
		],
		stride: [1.3, 4.2],
		duty: 0.36,
		step: 0.24,
	},
	/**
	 * Wings. A key is a beat, a long word is a long glide; it is bad at stopping.
	 */
	glide: {
		...base,
		mass: 0.55,
		rise: 0.6,
		hz: 1.7,
		quiet: 0.5,
		push: 10,
		brake: 3.4,
		keen: 0.9,
		slack: 1.4,
		drag: 0.035,
		wind: 0.3,
		lift: 0.34,
		high: 2.4,
		beat: 1.25,
		stroke: 0.18,
		lean: 0.9,
		soft: 0.35,
		miss: { keep: 0.6, up: -1.5, turn: 2.4, loose: 0.6, mend: 0.9 },
		touch: [...two("claw", 0.02, 0, 0.09), ...two("wing", 0, 0.35, 0.5)],
		stride: [0.7, 1.5],
		duty: 0.3,
		step: 0.18,
	},
	/**
	 * A drop of something. Pours, stretches, splashes, and is as wide as it is
	 * short.
	 */
	flow: {
		...base,
		mass: 0.9,
		rise: 0.34,
		hz: 1.5,
		quiet: 0.2,
		push: 16,
		brake: 7,
		keen: 1.3,
		slack: 0.9,
		rub: 0.05,
		cross: 0.4,
		drag: 0.012,
		wind: 0.02,
		stroke: 0.1,
		lean: 0.2,
		soft: 1,
		miss: { keep: 0.4, up: 2.2, turn: 0, loose: 0.5, mend: 0.9 },
		touch: [],
	},
	/**
	 * Swims in the air. Its arms take hold, pull, and let go; between them it has
	 * no weight.
	 */
	hover: {
		...base,
		mass: 1.2,
		rise: 1.35,
		hz: 0.85,
		quiet: 0.45,
		both: true,
		push: 15,
		brake: 4.5,
		keen: 0.95,
		slack: 1.3,
		drag: 0.11,
		wind: 0.15,
		word: 0.03,
		stroke: 0,
		sink: 0.12,
		least: 0.7,
		lean: 0.8,
		soft: 0.6,
		miss: { keep: 0.75, up: 0.7, turn: 4.2, loose: 0.9, mend: 1.8 },
		touch: [
			...two("arm", 0.55, -0.35, 0.4, 0, 0.5),
			...two("arm", 0.35, -0.55, 0.22, 0.25, 0.75),
		],
		stride: [2.4, 4.6],
		duty: 0.42,
		step: 0.85,
	},
} satisfies Record<string, Nature>;
/**
 * One of the things it touches the world with. `down` is holding or standing;
 * `load` 0 to 1 of its weight; a skate that is down goes along, everything else
 * stays where it is.
 */
export interface Point extends Foot {
	is: Touch;
	load: number;
	whole: number;
}
const h = 1 / 240;
const W = { x: 0, y: 0, z: 0 };
const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export class Body {
	x = 0;
	y = 0;
	z = 0;
	vx = 0;
	vy = 0;
	vz = 0;
	/** Into a bend or over; nose up or down; turned about itself. */
	roll = 0;
	pitch = 0;
	twist = 0;
	private vr = 0;
	private vp = 0;
	private vt = 0;
	/**
	 * 1 as it is; less, flat and wide; more, tall. Draw it `1 / sqrt(squash)`
	 * wide.
	 */
	squash = 1;
	private vs = 0;
	/** 0 round, up to about 1: how far it is drawn out along the way it goes. */
	stretch = 0;
	/** What holds it up, 0 to 1: words fill it, a pause empties it. */
	breath = 1;
	/** 1 whole, 0 in pieces, mending. */
	whole = 1;
	/** How hard it is grinding, 0 to 1: sparks, dust, spray. */
	grind = 0;
	readonly points: Point[];
	/** How far the strings have swung. */
	readonly hook = { x: 0, y: 0, z: 0 };
	private hv = 0;
	private ph = 0;
	private acc = 0;
	private loose = 9;
	private rnd = dice(3);
	private begun = false;
	private tx = 0;
	private ty = 0;
	private tz = 0;
	private dx = 1;
	private dz = 0;
	private pace = 0;
	private ax = 0;
	private az = 0;
	private cutAt = 0;
	/** The farthest a foot that was down has moved, for measuring. */
	slid = 0;
	/**
	 * Told when something comes down: which, how hard (1 is a man running). For
	 * `deck.knock`, dust, sound.
	 */
	landed: (p: Point, n: number) => void = () => {};
	/** Told when a string breaks. */
	snapped: (p: Point) => void = () => {};
	constructor(
		public is: Nature,
		private road: (x: number, z: number) => number,
	) {
		this.points = is.touch.map((t) => ({
			...foot(),
			is: t.is,
			load: 0,
			whole: 1,
		}));
	}
	at(x: number, y: number, z: number) {
		this.x = this.tx = x;
		this.y = y + this.is.rise;
		this.ty = y;
		this.z = this.tz = z;
		this.begun = false;
		return this;
	}
	/**
	 * Where the letters have got to, which way the road runs there, and how fast
	 * they are going.
	 */
	follow(
		x: number,
		y: number,
		z: number,
		dx: number,
		dz: number,
		speed: number,
	) {
		const l = Math.hypot(dx, dz) || 1;
		this.tx = x;
		this.ty = y;
		this.tz = z;
		this.dx = dx / l;
		this.dz = dz / l;
		this.pace = speed;
	}
	/** One key, right. */
	key() {
		const s = this.is;
		const k = this.whole;
		this.vy += s.beat * k * (this.y - this.ty > s.high ? 0 : 1);
		this.vx += this.dx * s.stroke * k;
		this.vz += this.dz * s.stroke * k;
		this.breath = Math.min(1, this.breath + s.word);
	}
	/** A word is finished. */
	word(letters: number) {
		const s = this.is;
		this.breath = Math.min(1, this.breath + s.word * letters * 0.5);
		if (s.strings || s.touch.some((t) => t.is === "arm")) {
			const k = 0.1 * Math.min(9, letters) * this.whole;
			this.vx += this.dx * k;
			this.vz += this.dz * k;
		}
	}
	/** One key, wrong. */
	miss() {
		const m = this.is.miss;
		this.vx *= m.keep;
		this.vz *= m.keep;
		this.vy += m.up;
		const s = this.rnd() < 0.5 ? -1 : 1;
		this.vr += m.turn * s;
		this.vp += Math.abs(m.turn) * 0.5;
		if (this.is.touch.some((t) => t.is === "arm")) {
			this.vt += m.turn * s * 1.3;
		}
		if (this.is.soft > 0.9) {
			this.vs -= 7;
		}
		this.loose = 0;
		this.whole = 0;
		this.grind = 1;
		this.breath *= 0.6;
		for (const p of this.points) {
			if (p.is === "string" && p.whole >= 1) {
				p.whole = 0;
				this.snapped(p);
				break;
			}
		}
	}
	get speed() {
		return Math.hypot(this.vx, this.vz);
	}
	/** Ahead of the letters, or behind. */
	get off() {
		return (this.x - this.tx) * this.dx + (this.z - this.tz) * this.dz;
	}
	step(dt: number, air: Air | null = null) {
		if (!this.begun) {
			this.begun = true;
			this.hook.x = this.x;
			this.hook.z = this.z;
			this.points.forEach((p, i) => {
				const a = this.is.touch[i].at;
				this.place(p, a, 0);
				p.down = p.is !== "string" && p.is !== "wing";
				p.hold = -1;
				p.y = this.road(p.x, p.z);
			});
		}
		this.acc += Math.min(dt, 0.1);
		if (air) {
			air.at(this.x, this.y, this.z, W);
		} else {
			W.x = W.y = W.z = 0;
		}
		while (this.acc >= h - 1e-9) {
			this.acc -= h;
			this.one();
		}
		this.touch(dt);
	}
	private place(p: Foot, a: readonly number[], along: number) {
		p.x = this.x + this.dx * (a[0] + along) - this.dz * a[2];
		p.z = this.z + this.dz * (a[0] + along) + this.dx * a[2];
	}
	private one() {
		const s = this.is;
		const { dx, dz } = this;
		this.loose += h;
		const lost = this.loose < s.miss.loose;
		this.whole = Math.min(1, this.whole + h / s.miss.mend);
		this.grind *= 1 - 3.2 * h;
		for (const p of this.points) {
			if (p.is === "string") {
				p.whole = Math.min(1, p.whole + h / (s.miss.mend * 3));
			}
		}
		// along and across the road
		const ox = this.x - this.tx;
		const oz = this.z - this.tz;
		const off = ox * dx + oz * dz;
		const side = -ox * dz + oz * dx;
		const v = this.vx * dx + this.vz * dz;
		const u = -this.vx * dz + this.vz * dx;
		const ground = this.road(this.x, this.z);
		const hi = this.y - ground;
		const up = hi < s.rise * 1.12 + 0.05;
		const w = s.keen * 6.283;
		let a = -w * w * off + 2 * 0.8 * w * (this.pace - v);
		const can = lost ? 0.15 : 1;
		a = clamp(a, -s.brake * (0.35 + 0.65 * can), s.push * can);
		/* however slippery, it does not leave the letters */
		const far = Math.abs(off) - s.slack;
		if (far > 0) {
			a -=
				Math.sign(off) *
				(far * 90 + Math.max(0, Math.sign(off) * (v - this.pace)) * 14);
		}
		if (up && v > 0.05) {
			a -= (s.rub + (lost && !s.both ? 0.25 : 0)) * G;
		}
		const n = 1 + 1.1 * w * h;
		let b = -w * w * 1.4 * side - 2.2 * w * u;
		const hold = (0.25 + s.cross) * G * 1.6;
		b = clamp(b, -hold - Math.abs(side) * 60, hold + Math.abs(side) * 60) / n;
		const rx = this.vx - W.x * s.wind;
		const rz = this.vz - W.z * s.wind;
		const k = s.drag * Math.hypot(rx, rz);
		this.vx += (a * dx - b * dz - rx * k + W.x * s.wind * 0.6) * h;
		this.vz += (a * dz + b * dx - rz * k + W.z * s.wind * 0.6) * h;
		this.ax += (a - this.ax) * 9 * h;
		this.az += (b + v * v * this.bend - this.az) * 9 * h;
		// up and down: a spring to the road that pushes, or one that holds
		if (s.sink) {
			this.breath = Math.max(s.least, this.breath - s.sink * h * this.breath);
		}
		const rest = s.rise * (s.sink ? this.breath : 1);
		const wy = s.hz * 6.283;
		let f =
			wy * wy * (rest - hi) + G - 2 * s.quiet * wy * (this.vy - this.slope * v);
		if (!s.both && f < 0) {
			f = 0;
		}
		if (s.lift && hi > s.rise) {
			f = 0;
			const L = s.lift * v * v * (lost ? 0.2 : 1);
			this.vy += Math.min(L, G * 1.05) * h;
			this.vy -= this.vy * Math.abs(this.vy) * 0.1 * h;
			if (hi > s.high) {
				this.vy -= (hi - s.high) * 22 * h;
			}
		} else if (!s.both && hi > s.rise * 1.25) {
			f = 0;
		}
		const was = this.vy;
		this.vy += (f - G + (s.both ? W.y * s.wind : 0)) * h;
		this.x += this.vx * h;
		this.z += this.vz * h;
		this.y += this.vy * h;
		if (hi < 0.12 * s.rise + 0.03 && this.vy < 0) {
			this.y = Math.max(this.y, ground + 0.12 * s.rise);
			this.vy *= -0.15;
		}
		// it gives: what comes up from the road goes through it, and it stays as
		// big as it was
		this.vs +=
			((1 - this.squash) * 260 * (1.15 - s.soft * 0.75) -
				this.vs * (26 - 20 * s.soft) +
				(this.vy - was - 0) * -9 * s.soft) *
			h;
		this.squash = clamp(this.squash + this.vs * h, 0.35, 1.9);
		this.stretch += (clamp(v * 0.11 * s.soft, 0, 1) - this.stretch) * 5 * h;
		// lean, nose, twist: each a joint with a spring; let go of for a moment by
		// a mistake
		const slack = lost ? 0.12 : 1;
		const toR = clamp(-Math.atan(this.az / G) * s.lean, -0.85, 0.85);
		const toP = clamp(
			(this.ax / G) * (s.strings ? 0 : 0.2) * (s.both ? 1.7 : 1),
			-0.5,
			0.5,
		);
		this.vr +=
			((toR - this.roll) * 90 * slack - this.vr * (s.both ? 5 : 11)) * h;
		this.roll += this.vr * h;
		this.vp +=
			((toP - this.pitch) * 80 * slack - this.vp * (s.both ? 5 : 10)) * h;
		this.pitch += this.vp * h;
		this.vt += (-this.twist * 22 * slack - this.vt * 2.6) * h;
		this.twist += this.vt * h;
		// hung: the hand above goes along with the letters, and the body swings
		// under it
		if (s.strings) {
			const q = this.hook;
			const hx = this.tx + dx * this.hv;
			this.hv += (this.pace * 0.1 - this.hv) * 3 * h;
			q.x += (hx - q.x) * 7 * h;
			q.z += (this.tz - q.z) * 7 * h;
			q.y = this.ty + s.rise + s.strings;
			const lx = this.x - q.x;
			const lz = this.z - q.z;
			const g = G / s.strings;
			this.vx -= lx * g * h;
			this.vz -= lz * g * h;
			const cut = this.points.reduce(
				(m, p, i) =>
					m +
					(p.is === "string" && p.whole < 1
						? Math.sign(s.touch[i].at[2] || 1) * (1 - p.whole)
						: 0),
				0,
			);
			this.vr += cut * 9 * h;
			this.pitch +=
				(Math.atan2(lx * dx + lz * dz, s.strings) * 1.5 - this.pitch) * 3 * h;
		}
	}
	/**
	 * How much the road bends here, one over how wide the bend is; how steep it
	 * goes up.
	 */
	bend = 0;
	slope = 0;
	private touch(dt: number) {
		const s = this.is;
		const v = Math.max(0, this.vx * this.dx + this.vz * this.dz);
		const fast = clamp((v - 1) / 6);
		const long = s.stride[0] + (s.stride[1] - s.stride[0]) * fast;
		const rate = v > 0.2 ? v / long : 0;
		const was = this.ph;
		this.ph += rate * dt;
		const T = rate ? clamp((1 - s.duty) / rate, 0.08, 0.6) : 0.3;
		const air = this.y - this.road(this.x, this.z) > s.rise * 1.3 && !s.both;
		const n = this.points.length;
		let on = 0;
		for (let i = 0; i < n; i++) {
			const p = this.points[i];
			const t = s.touch[i];
			if (t.is === "string") {
				this.place(p, t.at, 0);
				p.y = this.y + t.at[1];
				p.down = p.whole >= 1;
				continue;
			}
			if (t.is === "wing") {
				this.place(p, t.at, 0);
				p.y = this.y + t.at[1] + clamp(-this.vy * 0.16, -0.5, 0.6);
				p.down = false;
				continue;
			}
			if (t.is === "skate") {
				/* it goes along, and each pushes out in turn */
				const q = Math.sin((this.ph + t.when) * 6.283);
				this.place(
					p,
					[t.at[0] + 0.16 * q, 0, t.at[2] * (1 + 0.55 * Math.max(0, q) * fast)],
					0,
				);
				p.y = this.road(p.x, p.z);
				const d = !air;
				if (d && !p.down) {
					this.landed(p, Math.min(3, Math.abs(this.vy) * 0.3 * s.mass));
				}
				p.down = d;
				p.load = d
					? 0.5 + 0.4 * Math.sign(t.at[2]) * clamp(this.roll * 1.4, -1, 1)
					: 0;
				continue;
			}
			/* bounding: at speed the pairs come together */
			const w =
				n === 4 && t.is === "claw"
					? (t.at[0] > 0 ? 0.42 : 0) +
						t.when * (1 - fast) * 0.9 +
						(t.at[2] > 0 ? 0.07 : 0)
					: t.when;
			const ph = this.ph + w;
			const turn = Math.floor(ph) !== Math.floor(was + w);
			const half = Math.min(
				long * s.duty * 0.5,
				t.is === "arm" ? 1.3 : 0.62 * s.rise + 0.1,
			);
			const px = p.x;
			const pz = p.z;
			const down = p.down;
			if (air && t.is !== "arm") {
				p.down = false;
				p.hold = -1;
				p.age = 0;
				this.place(p, t.at, -0.15);
				p.fx = p.x;
				p.fz = p.z;
				p.y = p.fy = this.y - s.rise * 0.8;
				p.u = 0.5;
				p.T = 0.2;
				const l = this.soon(p, t.at, half, 0.1);
				p.tx = l[0];
				p.tz = l[1];
				continue;
			}
			const behind =
				(this.x - p.x) * this.dx + (this.z - p.z) * this.dz + t.at[0];
			if (
				p.down &&
				(turn ||
					behind > half * 1.9 + 0.12 ||
					(rate === 0 &&
						Math.abs(behind) > 0.16 + half * 0.4 &&
						!this.points.some((q) => q !== p && !q.down && q.is === p.is)))
			) {
				const l = this.soon(p, t.at, rate ? half : 0, T);
				lift(p, l[0], l[1], T, s.step * (0.6 + 0.5 * fast));
			} else if (!p.down) {
				const l = this.soon(p, t.at, rate ? half : 0, p.T * (1 - p.u));
				const k = p.u < 0.75 ? 1 : 0;
				p.tx += (l[0] - p.tx) * k;
				p.tz += (l[1] - p.tz) * k;
			}
			if (plant(p, dt, this.road)) {
				this.landed(p, (0.35 + 0.65 * fast) * s.mass * (n > 2 ? 0.6 : 1));
				if (t.is === "arm") {
					this.vx += this.dx * 0.35;
					this.vz += this.dz * 0.35;
				} else if (rate) {
					/* it comes down onto its feet, and goes up off them */
					this.vy -=
						(0.3 + 0.75 * fast) *
						(0.6 + 0.25 * Math.min(4, s.mass)) *
						(s.strings ? 0.3 : 1);
					this.vp += n > 2 ? -Math.sign(t.at[0]) * 1.5 * fast : 0.25;
					this.vr +=
						Math.sign(t.at[2]) * 0.12 * Math.min(4, s.mass) * (1 - fast * 0.5);
				}
			} else if (down && p.down) {
				this.slid = Math.max(this.slid, Math.hypot(p.x - px, p.z - pz) * 100);
			}
			if (p.down) {
				on++;
			}
			p.load = p.down ? 1 : 0;
		}
		if (on) {
			for (const p of this.points) {
				if (p.load === 1) {
					p.load = 1 / on;
				}
			}
		}
	}
	private out: [number, number] = [0, 0];
	/** Where a foot will be wanted when it gets there. */
	private soon(_p: Foot, a: readonly number[], reach: number, T: number) {
		const l = reach + (this.vx * this.dx + this.vz * this.dz) * T + a[0];
		this.out[0] = this.x + this.dx * l - this.dz * a[2];
		this.out[1] = this.z + this.dz * l + this.dx * a[2];
		return this.out;
	}
}
/**
 * Beads for a thing that pours: the first is the body, the rest come after it,
 * down over edges and along the ground, each as thick as what is left for it.
 */
export class Pour {
	readonly p: Float64Array;
	readonly v: Float64Array;
	readonly r: Float64Array;
	constructor(
		readonly n = 9,
		readonly size = 0.42,
		readonly gap = 0.2,
	) {
		this.p = new Float64Array(n * 3);
		this.v = new Float64Array(n * 3);
		this.r = new Float64Array(n).fill(size);
	}
	at(x: number, y: number, z: number) {
		for (let i = 0; i < this.n; i++) {
			this.p[i * 3] = x - i * 0.03;
			this.p[i * 3 + 1] = y;
			this.p[i * 3 + 2] = z;
		}
		this.v.fill(0);
		return this;
	}
	step(
		dt: number,
		x: number,
		y: number,
		z: number,
		road: (x: number, z: number) => number,
	) {
		const { p, v, r, n } = this;
		const m = 3;
		const e = dt / m;
		for (let s = 0; s < m; s++) {
			p[0] += (x - p[0]) / (m - s);
			p[1] += (y - p[1]) / (m - s);
			p[2] += (z - p[2]) / (m - s);
			for (let i = 1; i < n; i++) {
				const o = i * 3;
				const q = o - 3;
				v[o + 1] -= G * e;
				const k = Math.exp(-3.2 * e);
				let nx = p[o] + v[o] * k * e;
				let ny = p[o + 1] + v[o + 1] * k * e;
				let nz = p[o + 2] + v[o + 2] * k * e;
				const dx = nx - p[q];
				const dy = ny - p[q + 1];
				const dz = nz - p[q + 2];
				const l = Math.hypot(dx, dy, dz) + 1e-9;
				/* drawn after the one before, never pushed */
				const t = this.gap * (1 + 0.5 * (i / n));
				if (l > t) {
					const c = 1 - t / l;
					const g = Math.min(1, 0.35 + (l - t) * 1.2);
					nx -= dx * c * g;
					ny -= dy * c * g;
					nz -= dz * c * g;
				}
				const f = road(nx, nz) + r[i] * 0.62;
				if (ny < f) {
					ny = f;
					nx += (p[o] - nx) * 0.02;
					nz += (p[o + 2] - nz) * 0.02;
				}
				v[o] = (nx - p[o]) / e;
				v[o + 1] = (ny - p[o + 1]) / e;
				v[o + 2] = (nz - p[o + 2]) / e;
				p[o] = nx;
				p[o + 1] = ny;
				p[o + 2] = nz;
			}
		}
		/* as much of it as there was: longer is thinner */
		let len = 0;
		for (let i = 1; i < n; i++) {
			len += Math.hypot(
				p[i * 3] - p[i * 3 - 3],
				p[i * 3 + 1] - p[i * 3 - 2],
				p[i * 3 + 2] - p[i * 3 - 1],
			);
		}
		const thick =
			this.size * Math.sqrt((1.33 * this.size) / (1.33 * this.size + len));
		for (let i = 0; i < n; i++) {
			const to = thick * (i ? 1.25 - 0.95 * (i / n) : 1.35);
			r[i] += (to - r[i]) * Math.min(1, dt * 9);
		}
	}
	/** How much there is of it, for measuring. */
	get much() {
		const { p, r, n } = this;
		let a = 4.19 * r[0] ** 3 * 0.5;
		for (let i = 1; i < n; i++) {
			a +=
				3.14 *
				((r[i] + r[i - 1]) / 2) ** 2 *
				Math.hypot(
					p[i * 3] - p[i * 3 - 3],
					p[i * 3 + 1] - p[i * 3 - 2],
					p[i * 3 + 2] - p[i * 3 - 1],
				);
		}
		return a;
	}
}
