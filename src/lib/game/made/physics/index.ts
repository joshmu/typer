// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Everything that has weight or is moved by the air, behind four words:
 * `fall(slab)`, `blow(at, strength)`, `cloth(rider)`, `plant(foot)`. It is only
 * for the eye. It steps 60 times a second whatever the frame rate is, and
 * nothing in the game ever asks it anything.
 */
import * as THREE from "three";
import { Air } from "./air";
import { type Limb } from "./cloth";
import { Deck } from "./deck";
import { Field } from "./field";
import { Ground } from "./ground";
import { box, dice, type Hull, prism, shatter } from "./hull";
import { Birds, Cables, Paper, ring } from "./lines";
import { Chips, Dust } from "./loose";
import { MATTER, Rubble, type Stuff } from "./rubble";
import { Sight } from "./sight";
import { Solver } from "./solver";

export { type Limb, limb } from "./cloth";
export { carried, type Plank, plank, shoulder } from "./deck";
export { type Foot, foot, lift, plant } from "./feet";

export const H = 1 / 60;
/** What physics needs of a road made of letters. `stage/blocks.ts` has both. */
export interface RoadLike {
	loose(
		id: number,
		x: number,
		y: number,
		z: number,
		qx: number,
		qy: number,
		qz: number,
		qw: number,
		cy: number,
		cz: number,
		deep: number,
		crack: number,
	): void;
	remove(id: number): void;
}
/**
 * A slab about to come loose: its letter's id, how wide, where its top back
 * edge is, how it is turned and how fast it was already going.
 */
export interface Slab {
	id: number;
	w: number;
	x: number;
	y: number;
	z: number;
	yaw: number;
	pitch: number;
	lean: number;
	v?: [number, number, number];
	w0?: [number, number, number];
	/** How much of it breaks away with the letter. */
	deep?: number;
	crack?: number;
}
/** Something moved by the picture that loose things must not pass through. */
export interface Solid {
	go(x: number, y: number, z: number, q: THREE.Quaternion): void;
	off(): void;
}
/** Cloth hung on somebody: called every step, then drawn. */
export interface Hung {
	step(h: number, air: Air): void;
	show(): void;
	limbs?: Limb[];
}
const STONE = 1;
const STILL = 2;
const EARTH = 4;
const PROFILE = (d: number): [number, number][] => [
	[-d, 0.436],
	[-0.976, 0.436],
	[0, -0.19],
	[0, -1.22],
	[-d, -1.22],
];
type Tag =
	| { kind: 1; id: number; cy: number; cz: number; deep: number; crack: number }
	| { kind: 2; geo: number };
export class Physics {
	readonly air = new Air();
	readonly ground: Ground;
	readonly solid: Solver;
	readonly field = new Field();
	readonly deck = new Deck();
	readonly chips: Chips;
	readonly dust: Dust;
	readonly cables = new Cables();
	readonly birds: Birds;
	readonly paper: Paper;
	readonly rubble: Rubble;
	readonly root = new THREE.Group();
	private tags: (Tag | null)[];
	private was: Float64Array;
	private hulls = new Map<string, Hull>();
	private acc = 0;
	private hung: Hung[] = [];
	private rnd = dice(12);
	private order: number[] = [];
	private last = -1;
	private lastX = 0;
	private later: { t: number; go: () => void }[] = [];
	private focus = new THREE.Vector3();
	private born: Float64Array;
	private hits = 0;
	/**
	 * The most loose things there may be at once, and how far behind him they are
	 * forgotten.
	 */
	most = 68;
	behind = 40;
	/** Its own dice, 0 to 1, so that the same keys break things the same way. */
	rnd01() {
		return this.rnd();
	}
	/** Where no dust may hang: between the reader and the words. */
	clean: (x: number, z: number) => boolean = () => false;
	/**
	 * Milliseconds the last frame took, steps it did, and the most of anything so
	 * far.
	 */
	readonly cost = {
		ms: 0,
		steps: 0,
		worst: 0,
		awake: 0,
		most: 0,
		snapped: 0,
		broke: 0,
	};
	/**
	 * Told when something heavy lands: where, how hard. For the camera and the
	 * ear.
	 */
	thud: (x: number, y: number, z: number, n: number) => void = () => {};
	time = 0;
	constructor(
		private road: RoadLike | null,
		land: (x: number, z: number) => number,
		sunk?: (x: number, z: number) => number,
		readonly o: { bodies?: number; birds?: number } = {},
	) {
		const max = o.bodies ?? 170;
		this.ground = new Ground(land, sunk);
		this.solid = new Solver(this.ground, max);
		this.tags = Array(max).fill(null);
		this.was = new Float64Array(max * 7);
		this.born = new Float64Array(max);
		const floor = (x: number, z: number) => this.ground.height(x, z);
		this.chips = new Chips(420, floor);
		this.dust = new Dust(110, floor);
		this.paper = new Paper(56, floor);
		this.rubble = new Rubble(96);
		this.birds = new Birds(o.birds ?? 34);
		this.root.add(
			this.chips.mesh,
			this.dust.mesh,
			this.paper.mesh,
			this.rubble.mesh,
			this.cables.mesh,
			this.birds.mesh,
		);
		this.solid.hit = (a, b, x, y, z, j) => this.struck(a, b, x, y, z, j);
		this.solid.snap = () => {
			this.cost.snapped++;
		};
	}
	/** Start again in the same memory. */
	clear() {
		this.solid.clear();
		this.tags.forEach((t) => {
			if (t?.kind === 2) {
				this.rubble.give(t.geo);
			}
		});
		this.tags.fill(null);
		this.order.length = 0;
		this.last = -1;
		this.air.clear();
		this.field.clear();
		this.deck.row = [];
		this.deck.torn = false;
		this.deck.deepest = 0;
		this.chips.clear();
		this.dust.clear();
		this.paper.clear();
		this.ground.clear();
		this.birds.reset();
		this.later.length = 0;
		this.acc = 0;
		this.rnd = dice(12);
		this.time = 0;
		this.cost.snapped = 0;
		ring.uRing.value.forEach((r) => {
			r.w = 0;
		});
	}

	// ---- the four words
	/**
	 * A slab of the road comes loose with its letter on it, and from now on it is
	 * a stone. Bars tie it to the last one that went, if that was a moment ago
	 * and next to it.
	 */
	fall(s: Slab): number {
		const deep = s.deep ?? 1.45;
		const key = `${s.w.toFixed(2)}:${deep.toFixed(1)}`;
		let hull = this.hulls.get(key);
		if (!hull) {
			this.hulls.set(
				key,
				(hull = prism(PROFILE(deep), -(s.w / 2 - 0.02), s.w / 2 - 0.02)),
			);
		}
		this.room();
		QE.set(s.lean, s.yaw, s.pitch, "YZX");
		QQ.setFromEuler(QE);
		A.set(hull.com[0], hull.com[1], hull.com[2]).applyQuaternion(QQ);
		const v = s.v ?? [0, 0, 0];
		const w = s.w0 ?? [0, 0, 0];
		const i = this.solid.add({
			hull,
			at: [s.x + A.x, s.y + A.y, s.z + A.z],
			turn: [QQ.x, QQ.y, QQ.z, QQ.w],
			v,
			w,
			...MATTER.stone,
			is: STONE,
			meets: STONE | STILL,
		});
		if (i < 0) {
			this.road?.remove(s.id);
			return -1;
		}
		this.tags[i] = {
			kind: 1,
			id: s.id,
			cy: hull.com[1],
			cz: hull.com[2],
			deep,
			crack: s.crack ?? 0,
		};
		this.settle(i);
		this.order.push(i);
		const l = this.last;
		if (l >= 0 && this.tags[l] && this.time - this.born[l] < 0.5) {
			const p = this.solid.pose;
			const d = Math.hypot(
				p[l * 7] - p[i * 7],
				p[l * 7 + 1] - p[i * 7 + 1],
				p[l * 7 + 2] - p[i * 7 + 2],
			);
			if (d < 1.0) {
				this.solid.tie(
					l,
					i,
					[
						(p[l * 7] + p[i * 7]) / 2,
						s.y - 0.35,
						(p[l * 7 + 2] + p[i * 7 + 2]) / 2,
					],
					0.42 + 0.5 * this.rnd(),
				);
			}
		}
		this.last = i;
		this.born[i] = this.time;
		return i;
	}
	/**
	 * A blow goes out from here. 1 is a grand piano playing as loud as it can. It
	 * reaches near things first.
	 */
	blow(at: { x: number; y: number; z: number }, strength: number) {
		this.air.blow(at.x, at.y, at.z, strength);
		const r = ring.uRing.value;
		const k = r[0].w === 0 || r[0].z > r[1].z ? 0 : 1;
		r[k].set(at.x, at.z, 0, strength); // solids feel it too: once, when it gets there
		const { solid } = this;
		for (let i = 0; i < solid.max; i++) {
			if (!solid.alive(i) || !solid.mass(i)) {
				continue;
			}
			const o = i * 7;
			const dx = solid.pose[o] - at.x;
			const dy = solid.pose[o + 1] - at.y;
			const dz = solid.pose[o + 2] - at.z;
			const d = Math.hypot(dx, dy, dz) + 0.3;
			if (d > 14) {
				continue;
			}
			this.later.push({
				t: this.time + d / 34,
				go: () => {
					if (!solid.alive(i)) {
						return;
					}
					const j = (strength * 1.7 * solid.mass(i) ** 0.67) / (1 + d * 0.2);
					solid.push(
						i,
						solid.pose[o],
						solid.pose[o + 1] - 0.1,
						solid.pose[o + 2],
						(dx / d) * j,
						(0.35 + dy / d) * j,
						(dz / d) * j,
					);
				},
			});
		}
	}
	/**
	 * Cloth on somebody. It is stepped with everything else and drawn after him.
	 */
	cloth<T extends Hung>(c: T): T {
		this.hung.push(c);
		return c;
	}

	// ---- things that move them
	/**
	 * A solid that the picture moves: a leg, the end's body, the road that still
	 * stands.
	 */
	put(hull: Hull, is = STILL): Solid {
		const { solid } = this;
		let i = -1;
		return {
			go: (x, y, z, q) => {
				if (i < 0 || !solid.alive(i)) {
					i = solid.add({
						hull,
						at: [x, y, z],
						turn: [q.x, q.y, q.z, q.w],
						driven: true,
						is,
						meets: STONE | EARTH,
						grip: 0.7,
					});
					return;
				}
				solid.drive(i, x, y, z, q.x, q.y, q.z, q.w);
			},
			off: () => {
				if (i >= 0) {
					solid.remove(i);
				}
				i = -1;
			},
		};
	}
	/**
	 * Lumps out of the ground, a wall, or a frozen thing. Speed is of the middle;
	 * they spread by `wide`.
	 */
	lump(
		stuff: Stuff,
		x: number,
		y: number,
		z: number,
		vx: number,
		vy: number,
		vz: number,
		spin = 3,
		big = -1,
	): number {
		const l = this.rubble.by[stuff];
		const r = this.rnd;
		const p = l[big >= 0 ? big % l.length : Math.floor(r() * l.length)];
		this.room();
		const geo = this.rubble.take(p);
		if (geo < 0) {
			return -1;
		}
		const q = [r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5];
		const n = Math.hypot(...q);
		const i = this.solid.add({
			hull: p.hull,
			at: [x, y, z],
			turn: [q[0] / n, q[1] / n, q[2] / n, q[3] / n],
			v: [vx, vy, vz],
			w: [(r() - 0.5) * spin, (r() - 0.5) * spin, (r() - 0.5) * spin],
			...MATTER[stuff],
			is: stuff === "earth" ? EARTH : STONE,
			meets: STONE | STILL | EARTH,
		});
		if (i < 0) {
			this.rubble.give(geo);
			return -1;
		}
		this.tags[i] = { kind: 2, geo };
		this.settle(i);
		this.order.push(i);
		this.born[i] = this.time;
		return i;
	}
	/**
	 * The edge of a hole goes up all round it: clods heave out, slide, and roll
	 * back in. `far` is the side away from the words.
	 */
	heave(
		x: number,
		z: number,
		wide: number,
		deep: number,
		n: number,
		power: number,
	) {
		const r = this.rnd;
		for (let k = 0; k < n; k++) {
			const a = Math.PI * (0.02 + 0.96 * ((k + r() * 0.8) / n)) + Math.PI;
			const d = 0.78 + r() * 0.24;
			const cx = x + Math.cos(a) * wide * d;
			const cz = z + Math.sin(a) * deep * d;
			const s = power * (0.55 + 0.7 * r());
			this.lump(
				"earth",
				cx,
				this.ground.height(cx, cz) + 0.25,
				cz,
				Math.cos(a) * s * 1.1,
				s * (0.35 + 0.75 * r() * r()),
				Math.sin(a) * s * 1.1,
				6,
			);
		}
	}
	/** A frozen thing goes to pieces along its cracks. */
	shards(
		x: number,
		y: number,
		z: number,
		w: number,
		h: number,
		d: number,
		n: number,
	) {
		const r = this.rnd;
		for (let k = 0; k < n; k++) {
			const ax = r() - 0.5;
			const ay = r();
			const az = r() - 0.5;
			/* never towards the reader: the words are there */
			this.lump(
				"ice",
				x + ax * w,
				y + ay * h,
				z - 0.3 + (az - 0.5) * 0.5 * d,
				ax * 5.5,
				0.8 + ay * 2.4,
				-0.6 - (az + 0.5) * 4.0,
				5,
			);
		}
	}
	/** Trodden on: stalks go down under it. */
	tread(x: number, z: number, r: number, vx = 0, vz = 0, flat = 0.9) {
		this.field.press(x, z, r, vx, vz, flat);
	}
	private room() {
		while (
			this.order.length > this.most ||
			this.solid.count > this.solid.max - 12
		) {
			let far = 0;
			let w = -1;
			for (let k = 0; k < Math.min(50, this.order.length); k++) {
				const i = this.order[k];
				const d =
					(this.solid.asleep(i) ? 40 : 0) +
					Math.max(0, this.focus.x - this.solid.pose[i * 7]) -
					k * 0.1;
				if (d > w) {
					w = d;
					far = k;
				}
			}
			this.drop(this.order[far]);
		}
	}
	private drop(i: number) {
		const t = this.tags[i];
		const k = this.order.indexOf(i);
		if (k >= 0) {
			this.order.splice(k, 1);
		}
		this.tags[i] = null;
		this.solid.remove(i);
		if (t?.kind === 1) {
			this.road?.remove(t.id);
		} else if (t) {
			this.rubble.give(t.geo);
		}
		if (this.last === i) {
			this.last = -1;
		}
	}
	private settle(i: number) {
		this.held[i] = 0;
		for (let k = 0; k < 7; k++) {
			this.was[i * 7 + k] = this.solid.pose[i * 7 + k];
		}
	}
	private struck(
		a: number,
		b: number,
		x: number,
		y: number,
		z: number,
		j: number,
	) {
		if (this.hits > 5 || j < 0.35) {
			return;
		}
		const t = this.tags[a];
		if (!t && !this.tags[b]) {
			return;
		}
		this.hits++;
		const n = Math.min(1.6, j);
		const ice =
			t?.kind === 2 &&
			this.solid.mass(a) < 0.12 &&
			this.rubble.by.ice.some((p) => p.hull === this.solid.shape(a));
		this.chips
			.colour(ice ? 0xcfe9f0 : b < 0 ? 0x8d8468 : 0x868a88)
			.spray(
				x,
				y + 0.05,
				z,
				Math.round(3 + 5 * n),
				1.6 + 1.6 * n,
				0.07 + 0.05 * n,
				1,
			);
		if (b < 0 && !ice && n > 0.6) {
			if (!this.clean(x, z)) {
				this.dust.stamp(
					x,
					y,
					z - 0.5,
					0.35 + 0.35 * n,
					4 + Math.round(3 * n),
					0.12,
				);
			}
			this.thud(x, y, z, n);
		} else if (n > 0.9 && !ice) {
			this.dust.put(x, y, z, 0, 0.6, 0, 0.35, 0.8, 0.1);
		}
	}

	// ---- time
	/**
	 * `t` is the country's own clock, so that the wheat in the picture and the
	 * coat in the solver feel the same gust. `x, y, z`: where the rider is.
	 */
	update(dt: number, t: number, x: number, y: number, z: number) {
		const t0 = performance.now();
		this.focus.set(x, y, z);
		this.acc += dt;
		let n = 0;
		this.field.centre(x, z);
		if (this.acc > H * 5) {
			this.acc = H * 4;
		}
		while (this.acc >= H - 1e-6) {
			this.acc -= H;
			n++;
			this.air.t = t - this.acc;
			this.step();
		}
		this.acc = Math.max(0, this.acc);
		this.show();
		const c = this.cost;
		c.ms = performance.now() - t0;
		c.steps = n;
		c.awake = this.solid.awake;
		c.most = Math.max(c.most, c.awake);
		c.worst = Math.max(c.worst, c.ms);
	}
	private step() {
		const { solid, air, field } = this;
		this.time += H;
		this.hits = 0;
		const at = air.t;
		air.step(H);
		air.t = at;
		for (const r of ring.uRing.value) {
			if (r.w) {
				r.z += H;
				if (r.z > 12) {
					r.w = 0;
				}
			}
		}
		for (let i = 0; i < this.later.length; i++) {
			if (this.later[i].t <= this.time) {
				this.later.splice(i--, 1)[0].go();
			}
		}
		if (this.timing) {
			this.lapsed = performance.now();
		}
		this.deck.step(H);
		this.lap("deck");
		this.was.set(solid.pose);
		solid.step(H);
		this.lap("solid");
		const p = solid.pose;
		const m = solid.move;
		for (let k = this.order.length - 1; k >= 0; k--) {
			const i = this.order[k];
			const o = i * 7;
			if (
				this.focus.x - p[o] > this.behind ||
				p[o] - this.focus.x > 60 ||
				Math.abs(p[o + 2] - this.focus.z) > 34 ||
				p[o + 1] < this.focus.y - 60
			) {
				this.drop(i);
				continue;
			}
			if (solid.asleep(i)) {
				continue;
			}
			if (
				this.tags[i]?.kind === 2 &&
				p[o + 1] < this.ground.bare(p[o], p[o + 2]) - 3.6
			) {
				/* down a hole, where nobody can see it */
				this.drop(i);
				continue;
			}
			const r = Math.min(0.75, (solid.shape(i) as Hull).radius);
			if (p[o + 1] - this.ground.height(p[o], p[o + 2]) < r + 0.7) {
				field.press(p[o], p[o + 2], r, m[i * 6] * 0.2, m[i * 6 + 2] * 0.2, 1);
			}
		}
		this.lap("press");
		field.step(H, air);
		this.lap("field");
		this.chips.step(H, air);
		this.lap("chips");
		this.dust.step(H, air);
		this.paper.step(H, air);
		this.lap("dust");
		this.cables.step(H, air);
		this.lap("cables");
		if (this.birds.on) {
			this.birds.step(H, air, this.focus.x, this.focus.y, this.focus.z);
		}
		this.lap("birds");
		for (const h of this.hung) {
			h.step(H, air);
		}
		this.lap("cloth");
	}
	private show() {
		const a = this.acc;
		for (const i of this.order) {
			if (
				this.solid.asleep(i) &&
				this.time - this.born[i] > 1 &&
				this.shown[i] === this.born[i]
			) {
				continue;
			}
			this.shown[i] = this.solid.asleep(i) ? this.born[i] : -1;
			this.lay(i);
		}
		this.field.show();
		this.chips.show(a);
		this.dust.show(a);
		this.paper.show(a);
		this.cables.show();
		this.birds.show(a);
		for (const h of this.hung) {
			h.show();
		}
	}
	/** One loose piece where it is now. */
	private lay(i: number) {
		const t = this.tags[i];
		if (!t) {
			return;
		}
		const k = this.acc / H;
		const p = this.solid.pose;
		const w = this.was;
		const o = i * 7;
		const x = w[o] + (p[o] - w[o]) * k;
		const y = w[o + 1] + (p[o + 1] - w[o + 1]) * k;
		const z = w[o + 2] + (p[o + 2] - w[o + 2]) * k;
		const s =
			w[o + 3] * p[o + 3] +
				w[o + 4] * p[o + 4] +
				w[o + 5] * p[o + 5] +
				w[o + 6] * p[o + 6] <
			0
				? -1
				: 1;
		let qx = w[o + 3] + (p[o + 3] * s - w[o + 3]) * k;
		let qy = w[o + 4] + (p[o + 4] * s - w[o + 4]) * k;
		let qz = w[o + 5] + (p[o + 5] * s - w[o + 5]) * k;
		let qw = w[o + 6] + (p[o + 6] * s - w[o + 6]) * k;
		const l = 1 / Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw);
		qx *= l;
		qy *= l;
		qz *= l;
		qw *= l;
		if (t.kind === 1) {
			this.road?.loose(
				t.id,
				x,
				y,
				z,
				qx,
				qy,
				qz,
				qw,
				t.cy,
				t.cz,
				t.deep,
				t.crack,
			);
		} else {
			this.rubble.place(t.geo, x, y, z, qx, qy, qz, qw);
		}
	}
	/** What has to be seen this frame. */
	readonly sight = new Sight();
	private held = new Uint8Array(400);
	/**
	 * Once the lens is where it will be, and `sight` knows what is to be seen:
	 * whatever is loose keeps out of the way. What can't get out of it in a
	 * quarter of a second goes to pieces.
	 */
	clear_() {
		const { solid, was, sight, held } = this;
		sight.wall();
		for (let q = this.order.length - 1; q >= 0; q--) {
			const i = this.order[q];
			const n = sight.shut(
				solid.corners(i),
				(solid.shape(i) as Hull).v.length / 3,
				A,
			);
			if (!n) {
				held[i] = 0;
				continue;
			}
			const x = A.x * n;
			const y = A.y * n;
			const z = A.z * n;
			const o = i * 7;
			if (++held[i] > 15 && n > 0.2) {
				held[i] = 0;
				this.cost.broke++;
				this.chips
					.colour(0x868a88)
					.spray(was[o], was[o + 1], was[o + 2], 12, 2, 0.09);
				this.drop(i);
				continue;
			}
			solid.shift(i, x, y, z);
			was[o] += x;
			was[o + 1] += y;
			was[o + 2] += z;
			this.lay(i);
		}
	}
	private lapsed = 0;
	/** Set to have `parts` filled in. */
	timing = false;
	private lap(k: string) {
		if (!this.timing) {
			return;
		}
		const b = performance.now();
		this.parts[k] = (this.parts[k] ?? 0) + b - this.lapsed;
		this.lapsed = b;
	}
	/** Milliseconds each part has taken altogether, for measuring. */
	readonly parts: Record<string, number> = {};
	private shown = new Float64Array(400).fill(-2);
	/** The ground has changed under what lies on it. */
	stir(x: number, z: number, r: number) {
		this.solid.stir(x, z, r);
		this.chips.stir();
	}
	/** Loose slabs and pieces there are. */
	get loose() {
		return this.order.length;
	}
	/** The bodies that are loose, for measuring. */
	get bodies(): readonly number[] {
		return this.order;
	}
}
const A = new THREE.Vector3();
const QE = new THREE.Euler();
const QQ = new THREE.Quaternion();

export { box, dice, prism, shatter };
