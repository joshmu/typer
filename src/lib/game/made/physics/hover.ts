// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Somebody who does not touch the road. Four cushions of air under a body with
 * a mass: each pushes harder the nearer the road is to it, so uneven slabs are
 * felt and softened, a slope tips it, an edge drops that side, and it can never
 * be pressed through. It has no engine that pulls it along. It can only lean,
 * and what holds it up then also pushes it: so it leans before it goes, leans
 * back before it stops, and goes past where it meant to stop, and all of that
 * is one thing and not five animations.
 *
 * const him = new Hover((x, z) => heightOfRoad(x, z)).at(x, z); // -Infinity
 * where there is no road: that side drops him.follow(x, z, dx, dz, speed);
 * him.step(dt, air); // where the letters have got to, which way the road runs,
 * how fast him.key(); him.word(5); him.miss(); // what the hands did
 * mesh.position.set(him.x, him.y, him.z); mesh.quaternion.copy(him.turn); // y
 * is the soles of his feet wash(him, phys, water); // what the air under him
 * does to dust, wheat and water
 */
import type { Air } from "./air";
import type { Physics } from "./index";
import { Lag } from "./lag";
import { G } from "./solver";
import type { Water } from "./water";
export interface Cushion {
	/** How high the soles are at rest. */
	rise: number;
	/** How quickly the air answers: 2 is soft, 3 is firm. */
	firm: number;
	/** How soon the bobbing dies: 0.15 long, 0.5 soon. */
	quiet: number;
	/** Half the length and width of what it stands on. */
	long: number;
	wide: number;
	/** Heavier takes longer to tip and hits the air harder. */
	mass: number;
	/**
	 * How far it may lean, radians, how quickly it gets there (times a second),
	 * and whether it swings past: 0.3 loose, 0.9 tight.
	 */
	lean: number;
	hz: number;
	tight: number;
	/** How much a lean is worth. */
	power: number;
	/**
	 * How eager it is to be where the letters are, times a second, and the most
	 * it may be behind, in units (in front, a little under half).
	 */
	keen: number;
	slack: number;
	/** Drag of the air on it, and how much the wind takes it along. */
	drag: number;
	wind: number;
	/** At rest it breathes: how far, in units. */
	breath: number;
	/** How much of its height it loses when nothing is typed. */
	sink: number;
	/**
	 * A mistake: seconds without air, turned over sideways and forwards (radians
	 * a second), speed kept.
	 */
	miss: { out: number; roll: number; pitch: number; keep: number };
}
/** Ready ones. `hero` for whoever is the first choice. */
export const CUSHION = {
	hero: {
		rise: 0.38,
		firm: 2.2,
		quiet: 0.26,
		long: 0.36,
		wide: 0.24,
		mass: 1,
		lean: 0.46,
		hz: 1.75,
		tight: 0.66,
		power: 2.9,
		keen: 0.85,
		slack: 0.85,
		drag: 0.05,
		wind: 0.1,
		breath: 0.03,
		sink: 0.22,
		miss: { out: 0.15, roll: 3.0, pitch: 1.6, keep: 0.72 },
	},
	/**
	 * A tall machine: hardly notices the slabs, takes its time, goes far too far.
	 */
	heavy: {
		rise: 0.3,
		firm: 3,
		quiet: 0.4,
		long: 0.55,
		wide: 0.42,
		mass: 4,
		lean: 0.34,
		hz: 1.05,
		tight: 0.72,
		power: 2.2,
		keen: 0.6,
		slack: 1.4,
		drag: 0.02,
		wind: 0.01,
		breath: 0.012,
		sink: 0.35,
		miss: { out: 0.28, roll: 1.6, pitch: 1.4, keep: 0.8 },
	},
	/** On a page: high, slow, blown about, sinks when nobody writes. */
	page: {
		rise: 0.95,
		firm: 1.7,
		quiet: 0.17,
		long: 0.6,
		wide: 0.45,
		mass: 0.5,
		lean: 0.36,
		hz: 1.2,
		tight: 0.42,
		power: 2.6,
		keen: 0.62,
		slack: 1.2,
		drag: 0.12,
		wind: 0.42,
		breath: 0.075,
		sink: 0.55,
		miss: { out: 0.4, roll: 2.8, pitch: 1.2, keep: 0.6 },
	},
	/** On a blade: low, quick, leans like a skater. */
	blade: {
		rise: 0.16,
		firm: 3,
		quiet: 0.42,
		long: 0.45,
		wide: 0.1,
		mass: 0.9,
		lean: 0.72,
		hz: 2.6,
		tight: 0.7,
		power: 1.7,
		keen: 0.95,
		slack: 0.9,
		drag: 0.02,
		wind: 0.02,
		breath: 0.006,
		sink: 0.1,
		miss: { out: 0.1, roll: 5, pitch: 1, keep: 0.6 },
	},
} satisfies Record<string, Cushion>;
const h = 1 / 240;
const W = { x: 0, y: 0, z: 0 };
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export class Hover {
	x = 0;
	y = 0;
	z = 0;
	vx = 0;
	vy = 0;
	vz = 0;
	/** Nose down is +, right side down is +, and which way it faces. Radians. */
	pitch = 0;
	roll = 0;
	yaw = 0;
	vp = 0;
	vr = 0;
	private vw = 0;
	/** The same as a quaternion, x forward, y up. */
	readonly turn = { x: 0, y: 0, z: 0, w: 1 };
	/** How hard the air is pushing: 1 holds it up. */
	lift = 1;
	/** From the soles to the road, and the road's height under the middle. */
	gap = 0;
	ground = 0;
	/** 0 to 1 while a mistake is still in it. */
	hurt = 0;
	/**
	 * What hangs from the hips. `back` swings back with speed and forward in a
	 * stop, `side` in bends, `tuck` 0 long to 1 drawn up: it draws them up when
	 * the road comes close. Hand them to the legs.
	 */
	readonly legs = { back: 0, side: 0, tuck: 0 };
	/**
	 * Lowest it has come to the road, the farthest from the letters, for
	 * measuring.
	 */
	least = 9;
	most = 0;
	/** Told when it is caught again after a fall: how hard. */
	caught: (n: number) => void = () => {};
	private acc = 0;
	private t = 0;
	private full = 1;
	private out = 0;
	private tx = 0;
	private tz = 0;
	private dx = 1;
	private dz = 0;
	private pace = 0;
	private even = 0;
	private begun = false;
	private side = 1;
	private pads = new Float64Array(4).fill(Number.NaN);
	private was = new Float64Array(4);
	private fell = 0;
	private bl = new Lag();
	private sl = new Lag();
	private px = 0;
	private pz = 0;
	private vlx = 0;
	private vlz = 0;
	/** One over how wide the bend is. */
	bend = 0;
	constructor(
		private road: (x: number, z: number) => number,
		public is: Cushion = CUSHION.hero,
	) {}
	at(x: number, z: number, y?: number) {
		this.x = this.tx = x;
		this.z = this.tz = z;
		this.y = y ?? this.road(x, z) + this.is.rise;
		this.vx =
			this.vy =
			this.vz =
			this.pitch =
			this.roll =
			this.vp =
			this.vr =
			this.vw =
			this.out =
			this.hurt =
			this.acc =
			this.t =
			this.fell =
			this.vlx =
			this.vlz =
				0;
		this.full = 1;
		this.even = 0;
		this.pads.fill(Number.NaN);
		this.bl.snap(0);
		this.sl.snap(0);
		this.least = 9;
		this.most = 0;
		this.begun = false;
		return this;
	}
	follow(x: number, z: number, dx: number, dz: number, speed: number) {
		const l = Math.hypot(dx, dz) || 1;
		this.tx = x;
		this.tz = z;
		this.dx = dx / l;
		this.dz = dz / l;
		this.pace = speed;
		if (!this.begun) {
			this.begun = true;
			this.yaw = Math.atan2(-this.dz, this.dx);
		}
	}
	key() {
		this.full = Math.min(1, this.full + 0.1);
		this.vp += 0.1;
	}
	word(n: number) {
		this.full = 1;
		this.vy += 0.05 * Math.min(8, n);
	}
	/**
	 * The air goes out from under it. It drops, turns over, catches itself close
	 * to the road and goes up again too far.
	 */
	miss() {
		const m = this.is.miss;
		this.out = m.out;
		this.hurt = 1;
		this.side = -this.side;
		this.vr += m.roll * this.side;
		this.vp += m.pitch;
		this.vx *= m.keep;
		this.vz *= m.keep;
	}
	/** Something hits it, or a blast goes by. */
	shove(vx: number, vy: number, vz: number) {
		this.vx += vx;
		this.vy += vy;
		this.vz += vz;
		this.vp -= (vx * this.dx + vz * this.dz) * 0.5;
		this.vr += (-vx * this.dz + vz * this.dx) * 0.5;
	}
	get speed() {
		return Math.hypot(this.vx, this.vz);
	}
	get off() {
		return (this.x - this.tx) * this.dx + (this.z - this.tz) * this.dz;
	}
	get energy() {
		return 0.5 * (this.vx ** 2 + this.vy ** 2 + this.vz ** 2) + G * this.y;
	}
	step(dt: number, air: Air | null = null) {
		this.acc += Math.min(dt, 0.1);
		if (air) {
			air.at(this.x, this.y + 0.8, this.z, W);
		} else {
			W.x = W.y = W.z = 0;
		}
		const n = Math.floor(this.acc / h + 1e-6);
		if (n) {
			/*
			 * the road is asked once for each cushion, and glided to: slabs have
			 * edges, air has none
			 */
			const c = Math.cos(this.yaw);
			const s = -Math.sin(this.yaw);
			for (let i = 0; i < 4; i++) {
				const a = i < 2 ? (i ? -1 : 1) * this.is.long : 0;
				const b = i > 1 ? (i > 2 ? -1 : 1) * this.is.wide : 0;
				let y = this.road(this.x + c * a - s * b, this.z + s * a + c * b);
				if (i === 0 && this.pace > 0.2) {
					/*
					 * the front one feels for what is coming, a fifth of a second off,
					 * and is already rising when the step gets there
					 */
					const e = a + this.speed * 0.2;
					const q = this.road(this.x + c * e, this.z + s * e);
					if (q > y && q - y < 2.5) {
						y += (q - y) * 0.75;
					}
				}
				this.was[i] =
					Number.isNaN(this.pads[i]) || !(Math.abs(y - this.pads[i]) < 9)
						? y
						: this.pads[i];
				this.pads[i] = y;
			}
			for (let k = 0; k < n; k++) {
				this.one((k + 1) / n);
			}
			this.acc -= n * h;
		}
		const cy = Math.cos(this.yaw / 2);
		const sy = Math.sin(this.yaw / 2);
		const cz = Math.cos(-this.pitch / 2);
		const sz = Math.sin(-this.pitch / 2);
		const cx = Math.cos(this.roll / 2);
		const sx = Math.sin(this.roll / 2);
		const q = this.turn;
		/* yaw, then pitch, then roll */
		q.x = cy * cz * sx + sy * sz * cx;
		q.y = sy * cz * cx + cy * sz * sx;
		q.z = cy * sz * cx - sy * cz * sx;
		q.w = cy * cz * cx - sy * sz * sx;
		// legs are weights on a string from the hips
		const ax = dt > 0 ? (this.vx - this.vlx) / dt : 0;
		const az = dt > 0 ? (this.vz - this.vlz) / dt : 0;
		this.vlx = this.vx;
		this.vlz = this.vz;
		const fwd = clamp(ax * this.dx + az * this.dz, -30, 30);
		const across = clamp(-ax * this.dz + az * this.dx, -30, 30);
		const v = this.vx * this.dx + this.vz * this.dz;
		this.legs.back = this.bl.step(
			dt,
			clamp(0.055 * v + 0.004 * v * Math.abs(v), -0.6, 0.75),
			-fwd * 0.9,
			1.25,
			0.34,
			-0.9,
			1.2,
		);
		this.legs.side = this.sl.step(dt, 0, across * 0.7, 1.35, 0.3, -0.6, 0.6);
		const near = clamp(1.25 - this.gap / this.is.rise, 0, 1);
		this.legs.tuck +=
			(clamp(
				near + Math.max(0, this.lift - 1.4) * 0.4 + this.hurt * 0.3,
				0,
				1,
			) -
				this.legs.tuck) *
			(1 - Math.exp(-dt * 11));
	}
	private one(u: number) {
		const s = this.is;
		this.t += h;
		this.out = Math.max(0, this.out - h);
		this.hurt = Math.max(0, this.hurt - h * 1.1);
		const typing = this.pace > 0.05;
		/* hands come in bursts; what it leans to is their pace over a moment */
		this.even += (this.pace - this.even) * 7 * h;
		this.full += ((typing ? 1 : 0) - this.full) * h * (typing ? 3 : 0.9);
		const c = Math.cos(this.yaw);
		const sn = -Math.sin(this.yaw);
		const v = this.vx * c + this.vz * sn;
		const w = -this.vx * sn + this.vz * c;
		/* breathing: two slow swings that never meet, and none at speed */
		const still = 1 / (1 + 0.35 * v * v);
		const rise =
			s.rise * (1 - s.sink * (1 - this.full)) +
			s.breath *
				(Math.sin(this.t * 1.9) + 0.6 * Math.sin(this.t * 3.1 + 1)) *
				(0.3 + 0.7 * still);
		// four cushions
		const sp = Math.sin(this.pitch);
		const sr = Math.sin(this.roll);
		let up = 0;
		let tp = 0;
		let tr = 0;
		let low = 1e9;
		let mid = 0;
		let any = 0;
		const bite = Math.sqrt((s.firm * G) / rise) * 2 * s.quiet;
		for (let i = 0; i < 4; i++) {
			const a = i < 2 ? (i ? -1 : 1) * s.long : 0;
			const b = i > 1 ? (i > 2 ? -1 : 1) * s.wide : 0;
			const y0 = this.was[i] + (this.pads[i] - this.was[i]) * u;
			if (!(y0 > -1e8)) {
				continue;
			}
			const real = this.y - a * sp - b * sr - y0;
			if (real < low) {
				low = real;
			}
			const g = Math.max(0.05, real);
			mid += y0;
			any++;
			const climb =
				this.vy -
				a * this.vp -
				b * this.vr -
				clamp((this.pads[i] - this.was[i]) * 60, -2, 2) * 0.55;
			/* twice as near pushes four times as hard; high up it is only air */
			let f = (G / 4) * Math.min(this.vy > 1 ? 1.2 : 6, (rise / g) ** s.firm);
			const hold = f / (G / 4);
			f -= (bite / 4) * climb * Math.min(1, hold) * (climb < 0 ? 1.25 : 1);
			if (f < 0) {
				f = 0;
			}
			if (this.out > 0) {
				f *= 0.06;
			}
			up += f;
			tp -= f * a;
			tr -= f * b;
		}
		this.gap = any ? low : 9;
		if (any) {
			this.ground = mid / any;
		}
		this.least = Math.min(this.least, this.gap);
		const l = up / G;
		this.lift += (l - this.lift) * 0.25;
		if (l < 0.35 && this.out <= 0) {
			this.fell += h;
		} else {
			if (this.fell > 0.12 && l > 1.5) {
				this.caught(Math.min(3, -this.vy * 0.45));
				this.fell = 0;
			}
			if (l > 0.8 && l < 1.3) {
				this.fell = 0;
			}
		}
		// where it wants to be says how it wants to lean. Leaning is all it can do
		// about it
		const ox = this.x - this.tx;
		const oz = this.z - this.tz;
		const off = ox * c + oz * sn;
		const side = -ox * sn + oz * c;
		const k = s.keen * 6.283;
		const most = Math.tan(s.lean) * G * s.power;
		const some = this.out > 0 ? 0.2 : 1 - 0.5 * this.hurt;
		let a = clamp(
			(-k * k * off + 1.7 * k * (this.even - v)) * some,
			-most,
			most * 0.9,
		);
		let b =
			clamp(
				(-k * k * 1.3 * side - 2.0 * k * w) * some,
				-most * 0.8,
				most * 0.8,
			) +
			this.pace * this.pace * this.bend * 0.8;
		const wp = Math.atan(a / (G * s.power));
		const wr = Math.atan(b / (G * s.power));
		const om = s.hz * 6.283;
		const heavy = 1 / s.mass ** 0.3;
		this.vp +=
			((wp - this.pitch) * om * om -
				2 * s.tight * om * this.vp * (1 - 0.5 * this.hurt) +
				tp * 6.5 * heavy) *
			h;
		this.vr +=
			((wr - this.roll) * om * om -
				2 * s.tight * om * this.vr * (1 - 0.5 * this.hurt) +
				tr * 6.5 * heavy) *
			h;
		this.pitch = clamp(this.pitch + this.vp * h, -1.1, 1.1);
		this.roll = clamp(this.roll + this.vr * h, -1.1, 1.1);
		const face = Math.atan2(-this.dz, this.dx);
		let d = face - this.yaw;
		if (d > Math.PI) {
			d -= 6.2832;
		} else if (d < -Math.PI) {
			d += 6.2832;
		}
		this.vw += (d * 60 - this.vw * 11) * h;
		this.yaw += this.vw * h;
		// what holds it up also moves it
		const push = Math.min(up, G * 1.6) * s.power;
		let fx = push * Math.tan(this.pitch);
		let fz = push * Math.tan(this.roll);
		const far = Math.abs(off) - (off > 0 ? s.slack * 0.45 : s.slack);
		/* less in front: the next letters are there */
		if (far > 0) {
			fx -=
				Math.sign(off) *
				(far * 70 + Math.max(0, Math.sign(off) * (v - this.pace)) * 10);
		}
		const wide = Math.abs(side) - 0.28;
		if (wide > 0) {
			fz -=
				Math.sign(side) * (wide * 90 + Math.max(0, Math.sign(side) * w) * 9);
		}
		const rx = this.vx - W.x * s.wind;
		const rz = this.vz - W.z * s.wind;
		const dr = s.drag * Math.hypot(rx, rz) + 0.05;
		this.vx += (fx * c - fz * sn - rx * dr) * h;
		this.vz += (fx * sn + fz * c - rz * dr) * h;
		this.vy +=
			(up * Math.cos(this.pitch) * Math.cos(this.roll) - G + W.y * s.wind) * h;
		if (this.vy > 3.4 && l > 1) {
			this.vy = 3.4;
		}
		this.x += this.vx * h;
		this.z += this.vz * h;
		this.y += this.vy * h;
		if (low < 0.05 && low > -9) {
			/* over an edge it had no time to see: lifted, not shot */
			this.y += Math.min(0.03, 0.05 - low) * 0.5;
			if (this.vy < 0) {
				this.vy *= 0.9;
			}
		}
		if (Math.abs(off) > this.most) {
			this.most = Math.abs(off);
		}
		void this.px;
		void this.pz;
	}
}
/**
 * What the air under it does to the world, once a step: stalks are pushed out
 * in a ring, water is pressed into a bowl and ripples, grit creeps away, and
 * when it is caught after a drop all of that at once. `on` says what is under
 * it.
 */
const rate = new WeakMap<Hover, number>();
export interface At {
	x: number;
	y: number;
	z: number;
	vx: number;
	vz: number;
}
export function wash(
	him: Hover,
	phys: Physics,
	on: "slab" | "earth" | "snow" | "water" = "slab",
	water: Water | null = null,
	n = 1,
	/** Where that is, if he is flown along a road and not over the country. */ at: At | null = null,
) {
	const near =
		clamp(him.is.rise * 1.7 - him.gap, 0, him.is.rise * 1.7) /
		(him.is.rise * 1.7);
	const blow = n * Math.min(2.5, him.lift) * near * him.is.mass ** 0.5;
	if (blow < 0.03) {
		return;
	}
	const v = him.speed;
	const { x, z, vx, vz } = at ?? him;
	const y = at ? at.y : him.ground;
	phys.field.press(x, z, 0.8 + 0.5 * near, vx * 0.25, vz * 0.25, 0.1 * blow);
	if (water) {
		water.press(x, z, 0.55 + him.is.long * 0.4, 0.55 * blow);
		if (phys.rnd01() < 0.1 * blow * (1 + v)) {
			phys.chips
				.colour(0xdfeef2)
				.spray(
					x,
					water.height(x, z) + 0.03,
					z,
					2,
					1.5 + 0.35 * v,
					0.045,
					0.7,
					-vx * 0.06,
					-vz * 0.06,
					1.4,
					1,
				);
		}
		return;
	}
	let q =
		(rate.get(him) ?? 0) +
		blow *
			(0.1 + 0.075 * v + Math.max(0, him.lift - 1.15) * 1.6) *
			(on === "slab" ? 0.55 : 1);
	while (q > 1) {
		q--;
		const a = phys.rnd01() * 6.283;
		const s = 1.3 + 1.2 * blow + 0.2 * v;
		const r = him.is.long * 0.8;
		phys.chips
			.colour(on === "snow" ? 0xffffff : on === "earth" ? 0x9a8c6a : 0xa7a59a)
			.put(
				x + Math.cos(a) * r,
				y + 0.03,
				z + Math.sin(a) * r,
				Math.cos(a) * s - vx * 0.1,
				0.25 + phys.rnd01() * 0.6,
				Math.sin(a) * s - vz * 0.1,
				0.018 + 0.03 * phys.rnd01(),
				0.9 + phys.rnd01(),
			);
	}
	rate.set(him, q);
}
/** It was falling and is held again: the road gets the push. */
export function thump(
	him: Hover,
	phys: Physics,
	n: number,
	at: At | null = null,
) {
	const { x, z } = at ?? him;
	const y = at ? at.y : him.ground;
	phys.field.press(x, z, 1.9, 0, 0, 0.5 * n);
	phys.chips
		.colour(0x9a9890)
		.spray(x, y + 0.04, z, Math.round(8 * n), 2.2 + n, 0.045, 0.5, 0, 0, 1.7);
	for (let k = 0; k < Math.round(5 * n); k++) {
		const a = (k / (5 * n)) * 6.283 + phys.rnd01();
		phys.dust.put(
			x + Math.cos(a) * 0.5,
			y + 0.1,
			z + Math.sin(a) * 0.35 - 0.2,
			Math.cos(a) * 3.2,
			0.3,
			Math.sin(a) * 2.2 - 0.4,
			0.22 + 0.12 * n,
			0.8,
			0.1,
		);
	}
}
