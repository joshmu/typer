// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Heavy things. A solver for a few hundred convex solids on uneven ground:
 * slabs, clods, shards.
 * Each step is cut in four: gather contacts once, then push, move and let go
 * four times over ("small steps"), which is what makes tall piles stand and
 * heavy things rest on light ones. Contacts are springs with a limit on how
 * fast they may push out, so nothing that starts inside something else is ever
 * shot across the field. Everything is in arrays taken once. Nothing is made
 * while it runs. Same calls in the same order give the same result to the last
 * bit.
 */
import type { Hull } from "./hull";

/**
 * World units a second, each second. The rider is 1.62 tall and a person is 1.8
 * m, so this is ordinary gravity at his size: a slab falling one unit takes
 * 0.476 s.
 */
export const G = 8.83;
export interface Ground {
	/** Height at a point. */
	height(x: number, z: number): number;
	/** Which way is up there. */
	normal(x: number, z: number, out: Float64Array): void;
}
export interface Put {
	hull: Hull;
	at: [number, number, number];
	turn?: [number, number, number, number];
	v?: [number, number, number];
	w?: [number, number, number];
	/** Mass of a unit of it. Concrete is 1: only ratios matter. */
	density?: number;
	grip?: number;
	bounce?: number;
	/** Moved by somebody else, and never pushed. */
	driven?: boolean;
	/** Bits it is and bits it meets. */
	is?: number;
	meets?: number;
	/** How fast it slows in air, a second. */
	air?: number;
}
/** What a solver must do, so that another can stand in its place. */
export interface Rigid {
	readonly max: number;
	/** Where each body is: xyz, then its turn xyzw, 7 to a body. */
	readonly pose: Float64Array;
	/** Speed xyz and turning speed xyz, 6 to a body. */
	readonly move: Float64Array;
	add(o: Put): number;
	remove(i: number): void;
	alive(i: number): boolean;
	asleep(i: number): boolean;
	/**
	 * Tie two together at a point in the world. It gives when pulled harder than
	 * `strength` (mass times speed in one step).
	 */
	tie(
		a: number,
		b: number,
		at: [number, number, number],
		strength: number,
	): void;
	push(
		i: number,
		x: number,
		y: number,
		z: number,
		jx: number,
		jy: number,
		jz: number,
	): void;
	/** Put a driven body where it is going to be at the end of the next step. */
	drive(
		i: number,
		x: number,
		y: number,
		z: number,
		qx: number,
		qy: number,
		qz: number,
		qw: number,
	): void;
	step(dt: number): void;
	wake(i: number): void;
	readonly awake: number;
	readonly count: number;
}
const SUB = 4;
const SLOP = 0.004;
const MARGIN = 0.03;
const PUSH = 2.2;
const STILL = 0.1;
/** The fastest that anything the picture moves pushes what is loose. */
const SHOVE = 5;
const ROUSE = 0.22;
const CON = 24; // numbers kept for each contact
const DEAD = 0;
const FREE = 1;
const DRIVEN = 2;

export class Solver implements Rigid {
	readonly max: number;
	readonly pose: Float64Array;
	readonly move: Float64Array;
	count = 0;
	awake = 0;
	private kind: Uint8Array;
	private hulls: (Hull | null)[];
	private im: Float64Array;
	/**
	 * One over its mass, awake or not. While it sleeps `im` is 0: it is as good
	 * as rock until something moving touches it.
	 */
	private rm: Float64Array;
	private near: Float64Array;
	private ii: Float64Array;
	private iw: Float64Array;
	private grip: Float64Array;
	/** Roots of grips: two surfaces rub with the middle of the two. */
	private mu: Float64Array;
	private bounce: Float64Array;
	private air: Float64Array;
	private is: Int32Array;
	private meets: Int32Array;
	private still: Float64Array;
	private slept: Uint8Array;
	private gone: Float64Array;
	private spun: Float64Array;
	private isle: Int32Array;
	private goal: Float64Array;
	private driven: Uint8Array;
	private gen: Int32Array;
	private wv: Float64Array[];
	private wn: Float64Array[];
	private wd: Float64Array[];
	private box: Float64Array;
	private order: Int32Array;
	private live = 0;
	private c: Float64Array;
	private ca: Int32Array;
	private cb: Int32Array;
	private ck: Int32Array;
	private nc = 0;
	private readonly maxC: number;
	private ga: Int32Array;
	private gb: Int32Array;
	private table = new Int32Array(16384);
	private oi: Float64Array;
	private ok: Int32Array;
	private ta: Int32Array;
	private tb: Int32Array;
	private tl: Float64Array;
	private tw: Float64Array;
	private nt = 0;
	private readonly maxT = 160;
	private top = 0;
	/**
	 * Told when something hits: who, who else (-1 is the ground), where, and how
	 * hard (mass times speed).
	 */
	hit:
		| ((
				a: number,
				b: number,
				x: number,
				y: number,
				z: number,
				j: number,
		  ) => void)
		| null = null;
	/** Told when a tie gives. */
	snap: ((a: number, b: number) => void) | null = null;
	constructor(
		readonly ground: Ground,
		max = 256,
	) {
		this.max = max;
		const F = (n: number) => new Float64Array(n);
		this.pose = F(max * 7);
		this.move = F(max * 6);
		this.kind = new Uint8Array(max);
		this.hulls = Array(max).fill(null);
		this.im = F(max);
		this.rm = F(max);
		this.near = F(max);
		this.ii = F(max * 6);
		this.iw = F(max * 6);
		this.grip = F(max);
		this.mu = F(max);
		this.bounce = F(max);
		this.air = F(max);
		this.is = new Int32Array(max);
		this.meets = new Int32Array(max);
		this.still = F(max);
		this.slept = new Uint8Array(max);
		this.gone = F(max * 3);
		this.spun = F(max * 3);
		this.isle = new Int32Array(max);
		this.goal = F(max * 7);
		this.driven = new Uint8Array(max);
		this.gen = new Int32Array(max);
		this.box = F(max * 6);
		this.order = new Int32Array(max);
		this.wv = Array.from({ length: max }, () => F(40 * 3));
		this.wn = Array.from({ length: max }, () => F(26 * 3));
		this.wd = Array.from({ length: max }, () => F(26));
		this.maxC = max * 14;
		this.c = F(this.maxC * CON);
		this.ca = new Int32Array(this.maxC);
		this.cb = new Int32Array(this.maxC);
		this.ck = new Int32Array(this.maxC);
		this.ga = new Int32Array(this.maxC);
		this.gb = new Int32Array(this.maxC);
		this.oi = F(this.maxC * 3);
		this.ok = new Int32Array(this.maxC);
		this.ta = new Int32Array(this.maxT);
		this.tb = new Int32Array(this.maxT);
		this.tl = F(this.maxT * 6);
		this.tw = F(this.maxT * 16);
	}
	alive(i: number) {
		return this.kind[i] !== DEAD;
	}
	asleep(i: number) {
		return this.slept[i] === 1;
	}
	shape(i: number) {
		return this.hulls[i];
	}
	mass(i: number) {
		return this.rm[i] ? 1 / this.rm[i] : 0;
	}
	add(o: Put): number {
		let i = 0;
		while (i < this.max && this.kind[i]) {
			i++;
		}
		if (i === this.max) {
			return -1;
		}
		const { pose, move, hulls } = this;
		hulls[i] = o.hull;
		this.kind[i] = o.driven ? DRIVEN : FREE;
		pose.set(o.at, i * 7);
		pose.set(o.turn ?? [0, 0, 0, 1], i * 7 + 3);
		move.fill(0, i * 6, i * 6 + 6);
		if (o.v) {
			move.set(o.v, i * 6);
		}
		if (o.w) {
			move.set(o.w, i * 6 + 3);
		}
		const den = o.density ?? 1;
		const m = o.hull.volume * den;
		this.im[i] = this.rm[i] = o.driven ? 0 : 1 / m;
		const I = o.hull.inertia;
		if (o.driven) {
			this.ii.fill(0, i * 6, i * 6 + 6);
		} else {
			const [a, b, c, d, e, f] = I;
			const det =
				a * (b * c - f * f) - d * (d * c - f * e) + e * (d * f - b * e);
			const k = 1 / (det * den);
			this.ii.set(
				[
					(b * c - f * f) * k,
					(a * c - e * e) * k,
					(a * b - d * d) * k,
					(e * f - d * c) * k,
					(d * f - e * b) * k,
					(d * e - a * f) * k,
				],
				i * 6,
			);
		}
		this.grip[i] = o.grip ?? 0.62;
		this.mu[i] = Math.sqrt(this.grip[i]);
		this.bounce[i] = o.bounce ?? 0.12;
		this.air[i] = o.air ?? 0.02;
		this.is[i] = o.is ?? 1;
		this.meets[i] = o.meets ?? -1;
		this.still[i] = 0;
		this.slept[i] = 0;
		this.driven[i] = 0;
		this.gen[i]++;
		this.top = Math.max(this.top, i + 1);
		this.count++;
		this.place(i);
		return i;
	}
	remove(i: number) {
		if (!this.kind[i]) {
			return;
		}
		this.wakeNear(i);
		this.kind[i] = DEAD;
		this.hulls[i] = null;
		this.count--;
		for (let t = 0; t < this.nt; t++) {
			if (this.ta[t] === i || this.tb[t] === i) {
				this.untie(t--);
			}
		}
		while (this.top && !this.kind[this.top - 1]) {
			this.top--;
		}
	}
	clear() {
		for (let i = 0; i < this.max; i++) {
			this.kind[i] = DEAD;
			this.hulls[i] = null;
		}
		this.count = this.top = this.nt = this.nc = this.live = this.beat = 0;
		this.ak.fill(-1);
		this.table.fill(0);
	}
	/** Put it over by so much, and take what it had against that way. */
	shift(i: number, x: number, y: number, z: number) {
		const o = i * 7;
		const m = i * 6;
		const { pose, move } = this;
		this.wake(i);
		pose[o] += x;
		pose[o + 1] += y;
		pose[o + 2] += z;
		const l = Math.hypot(x, y, z) || 1;
		x /= l;
		y /= l;
		z /= l;
		const v = move[m] * x + move[m + 1] * y + move[m + 2] * z;
		if (v < 0) {
			move[m] -= v * x;
			move[m + 1] -= v * y;
			move[m + 2] -= v * z;
		}
		this.place(i);
	}
	private wakeNear(i: number) {
		const b = this.box;
		for (let k = 0; k < this.top; k++) {
			if (
				this.slept[k] &&
				b[k * 6] < b[i * 6 + 3] + 0.1 &&
				b[k * 6 + 3] > b[i * 6] - 0.1 &&
				b[k * 6 + 1] < b[i * 6 + 4] + 0.1 &&
				b[k * 6 + 4] > b[i * 6 + 1] - 0.1 &&
				b[k * 6 + 2] < b[i * 6 + 5] + 0.1 &&
				b[k * 6 + 5] > b[i * 6 + 2] - 0.1
			) {
				this.wake(k);
			}
		}
	}
	/** Its corners in the world, as they were at the last step. */
	corners(i: number) {
		return this.wv[i];
	}
	/** Which way its faces look, in the world. */
	normals(i: number) {
		return this.wn[i];
	}
	/** A push that does not wake it, for water and wind. */
	nudge(
		i: number,
		x: number,
		y: number,
		z: number,
		jx: number,
		jy: number,
		jz: number,
	) {
		const o = i * 7;
		this.jerk(
			i,
			x - this.pose[o],
			y - this.pose[o + 1],
			z - this.pose[o + 2],
			jx,
			jy,
			jz,
		);
	}
	/** Take some of its speed and turning away. */
	slow(i: number, k: number, turn: number) {
		const m = this.move;
		const o = i * 6;
		m[o] *= k;
		m[o + 1] *= k;
		m[o + 2] *= k;
		m[o + 3] *= turn;
		m[o + 4] *= turn;
		m[o + 5] *= turn;
	}
	wake(i: number) {
		if (this.slept[i]) {
			this.slept[i] = 0;
			this.roused++;
			this.im[i] = this.rm[i];
			this.place(i);
		}
		this.still[i] = 0;
	}
	/**
	 * It may look still, but it is about to move: a cork at the bottom of its
	 * bob.
	 */
	stay(i: number) {
		this.still[i] = 0;
	}
	private pace(i: number) {
		const m = this.move;
		const o = i * 6;
		return (
			Math.sqrt(m[o] * m[o] + m[o + 1] * m[o + 1] + m[o + 2] * m[o + 2]) +
			Math.sqrt(
				m[o + 3] * m[o + 3] + m[o + 4] * m[o + 4] + m[o + 5] * m[o + 5],
			) *
				(this.hulls[i] as Hull).radius *
				0.6
		);
	}
	/** Everything within r of here is to look again whether it stands. */
	stir(x: number, z: number, r: number) {
		const p = this.pose;
		for (let i = 0; i < this.top; i++) {
			if (this.slept[i] && Math.hypot(p[i * 7] - x, p[i * 7 + 2] - z) < r) {
				this.wake(i);
			}
		}
	}
	push(
		i: number,
		x: number,
		y: number,
		z: number,
		jx: number,
		jy: number,
		jz: number,
	) {
		if (!this.rm[i]) {
			return;
		}
		this.wake(i);
		const p = i * 7;
		const m = i * 6;
		const { pose, move, iw } = this;
		const rx = x - pose[p];
		const ry = y - pose[p + 1];
		const rz = z - pose[p + 2];
		move[m] += jx * this.im[i];
		move[m + 1] += jy * this.im[i];
		move[m + 2] += jz * this.im[i];
		const tx = ry * jz - rz * jy;
		const ty = rz * jx - rx * jz;
		const tz = rx * jy - ry * jx;
		move[m + 3] += iw[m] * tx + iw[m + 3] * ty + iw[m + 4] * tz;
		move[m + 4] += iw[m + 3] * tx + iw[m + 1] * ty + iw[m + 5] * tz;
		move[m + 5] += iw[m + 4] * tx + iw[m + 5] * ty + iw[m + 2] * tz;
	}
	drive(
		i: number,
		x: number,
		y: number,
		z: number,
		qx: number,
		qy: number,
		qz: number,
		qw: number,
	) {
		this.driven[i] = 1;
		const g = this.goal;
		const o = i * 7;
		g[o] = x;
		g[o + 1] = y;
		g[o + 2] = z;
		g[o + 3] = qx;
		g[o + 4] = qy;
		g[o + 5] = qz;
		g[o + 6] = qw;
	}
	tie(a: number, b: number, at: [number, number, number], strength: number) {
		if (this.nt >= this.maxT || a < 0 || b < 0) {
			return;
		}
		const t = this.nt++;
		this.ta[t] = a;
		this.tb[t] = b;
		this.local(a, at, t * 6);
		this.local(b, at, t * 6 + 3);
		this.tw.fill(0, t * 16, t * 16 + 16);
		this.tw[t * 16 + 15] = strength;
	}
	private local(i: number, at: ArrayLike<number>, o: number) {
		const p = this.pose;
		const k = i * 7;
		const x = at[0] - p[k];
		const y = at[1] - p[k + 1];
		const z = at[2] - p[k + 2];
		const qx = -p[k + 3];
		const qy = -p[k + 4];
		const qz = -p[k + 5];
		const qw = p[k + 6];
		const tx = 2 * (qy * z - qz * y);
		const ty = 2 * (qz * x - qx * z);
		const tz = 2 * (qx * y - qy * x);
		this.tl[o] = x + qw * tx + qy * tz - qz * ty;
		this.tl[o + 1] = y + qw * ty + qz * tx - qx * tz;
		this.tl[o + 2] = z + qw * tz + qx * ty - qy * tx;
	}
	private untie(t: number) {
		const l = --this.nt;
		if (t === l) {
			return;
		}
		this.ta[t] = this.ta[l];
		this.tb[t] = this.tb[l];
		this.tl.copyWithin(t * 6, l * 6, l * 6 + 6);
		this.tw.copyWithin(t * 16, l * 16, l * 16 + 16);
	}
	get ties() {
		return this.nt;
	}
	get contacts() {
		return this.nc;
	}

	/** Corners, faces, box and turning mass of one body, where it is now. */
	private place(i: number) {
		const h = this.hulls[i] as Hull;
		const p = this.pose;
		const o = i * 7;
		const x = p[o];
		const y = p[o + 1];
		const z = p[o + 2];
		const a = p[o + 3];
		const b = p[o + 4];
		const c = p[o + 5];
		const w = p[o + 6];
		const r00 = 1 - 2 * (b * b + c * c);
		const r01 = 2 * (a * b - c * w);
		const r02 = 2 * (a * c + b * w);
		const r10 = 2 * (a * b + c * w);
		const r11 = 1 - 2 * (a * a + c * c);
		const r12 = 2 * (b * c - a * w);
		const r20 = 2 * (a * c - b * w);
		const r21 = 2 * (b * c + a * w);
		const r22 = 1 - 2 * (a * a + b * b);
		const v = h.v;
		const W = this.wv[i];
		let x0 = 1e9;
		let y0 = 1e9;
		let z0 = 1e9;
		let x1 = -1e9;
		let y1 = -1e9;
		let z1 = -1e9;
		for (let k = 0; k < v.length; k += 3) {
			const X = r00 * v[k] + r01 * v[k + 1] + r02 * v[k + 2] + x;
			const Y = r10 * v[k] + r11 * v[k + 1] + r12 * v[k + 2] + y;
			const Z = r20 * v[k] + r21 * v[k + 1] + r22 * v[k + 2] + z;
			W[k] = X;
			W[k + 1] = Y;
			W[k + 2] = Z;
			if (X < x0) {
				x0 = X;
			}
			if (X > x1) {
				x1 = X;
			}
			if (Y < y0) {
				y0 = Y;
			}
			if (Y > y1) {
				y1 = Y;
			}
			if (Z < z0) {
				z0 = Z;
			}
			if (Z > z1) {
				z1 = Z;
			}
		}
		const n = h.n;
		const N = this.wn[i];
		const D = this.wd[i];
		for (let k = 0, f = 0; k < n.length; k += 3, f++) {
			const X = r00 * n[k] + r01 * n[k + 1] + r02 * n[k + 2];
			const Y = r10 * n[k] + r11 * n[k + 1] + r12 * n[k + 2];
			const Z = r20 * n[k] + r21 * n[k + 1] + r22 * n[k + 2];
			N[k] = X;
			N[k + 1] = Y;
			N[k + 2] = Z;
			D[f] = h.d[f] + X * x + Y * y + Z * z;
		}
		const B = this.box;
		const q = i * 6;
		B[q] = x0;
		B[q + 1] = y0;
		B[q + 2] = z0;
		B[q + 3] = x1;
		B[q + 4] = y1;
		B[q + 5] = z1;
		const I = this.ii;
		const s0 = I[q];
		const s1 = I[q + 1];
		const s2 = I[q + 2];
		const s3 = I[q + 3];
		const s4 = I[q + 4];
		const s5 = I[q + 5];
		const a0 = r00 * s0 + r01 * s3 + r02 * s4;
		const a1 = r00 * s3 + r01 * s1 + r02 * s5;
		const a2 = r00 * s4 + r01 * s5 + r02 * s2;
		const b0 = r10 * s0 + r11 * s3 + r12 * s4;
		const b1 = r10 * s3 + r11 * s1 + r12 * s5;
		const b2 = r10 * s4 + r11 * s5 + r12 * s2;
		const c0 = r20 * s0 + r21 * s3 + r22 * s4;
		const c1 = r20 * s3 + r21 * s1 + r22 * s5;
		const c2 = r20 * s4 + r21 * s5 + r22 * s2;
		const J = this.iw;
		J[q] = a0 * r00 + a1 * r01 + a2 * r02;
		J[q + 1] = b0 * r10 + b1 * r11 + b2 * r12;
		J[q + 2] = c0 * r20 + c1 * r21 + c2 * r22;
		J[q + 3] = a0 * r10 + a1 * r11 + a2 * r12;
		J[q + 4] = a0 * r20 + a1 * r21 + a2 * r22;
		J[q + 5] = b0 * r20 + b1 * r21 + b2 * r22;
	}
	/** Which contact this one was a step ago, or -1. */
	private was(key: number) {
		const T = this.table;
		let q = Math.imul(key, 2654435761) >>> 18;
		while (T[q]) {
			if (this.ok[T[q] - 1] === key) {
				return T[q] - 1;
			}
			q = (q + 1) & 16383;
		}
		return -1;
	}
	/**
	 * Whether a pair is to be looked at afresh this step: every other one, and
	 * always if they are closing or turning fast.
	 */
	private beat = 0;
	/**
	 * Whether a pair is looked at afresh this step: always if it is fast or half
	 * asleep, every other step if it moves, one in four if it hardly does. In
	 * between, what touched is carried along.
	 */
	private due(a: number, b: number) {
		if (this.slept[a] !== this.slept[b]) {
			return true;
		}
		const m = this.move;
		const A = a * 6;
		const B = b * 6;
		const x = m[A] - m[B];
		const y = m[A + 1] - m[B + 1];
		const z = m[A + 2] - m[B + 2];
		const v = x * x + y * y + z * z;
		if (v > 9) {
			return true;
		}
		const p = m[A + 3] - m[B + 3];
		const q = m[A + 4] - m[B + 4];
		const r = m[A + 5] - m[B + 5];
		const w = p * p + q * q + r * r;
		if (w > 16) {
			return true;
		}
		return ((a + b + this.beat) & (v < 0.1 && w < 0.2 ? 3 : 1)) === 0;
	}
	/**
	 * Move contact k to place j, with both bodies having gone on since it was
	 * found. False if they have parted.
	 */
	private carry(k: number, j: number) {
		const { c, gone, spun, ca, cb } = this;
		const o = k * CON;
		const a = ca[k] * 3;
		const b = cb[k] * 3;
		const ax = c[o + 9];
		const ay = c[o + 10];
		const az = c[o + 11];
		const bx = c[o + 12];
		const by = c[o + 13];
		const bz = c[o + 14];
		const dax = spun[a + 1] * az - spun[a + 2] * ay;
		const day = spun[a + 2] * ax - spun[a] * az;
		const daz = spun[a] * ay - spun[a + 1] * ax;
		const dbx = spun[b + 1] * bz - spun[b + 2] * by;
		const dby = spun[b + 2] * bx - spun[b] * bz;
		const dbz = spun[b] * by - spun[b + 1] * bx;
		const dx = gone[b] + dbx - gone[a] - dax;
		const dy = gone[b + 1] + dby - gone[a + 1] - day;
		const dz = gone[b + 2] + dbz - gone[a + 2] - daz;
		const nx = c[o];
		const ny = c[o + 1];
		const nz = c[o + 2];
		const dn = dx * nx + dy * ny + dz * nz;
		const sep = c[o + 15] + dn;
		const sx = dx - nx * dn;
		const sy = dy - ny * dn;
		const sz = dz - nz * dn;
		if (sep > MARGIN * 2 || sx * sx + sy * sy + sz * sz > 0.01) {
			return false;
		}
		const p = j * CON;
		if (j !== k) {
			c.copyWithin(p, o, o + CON);
			ca[j] = ca[k];
			cb[j] = cb[k];
			this.ck[j] = this.ck[k];
			this.ga[j] = this.ga[k];
			this.gb[j] = this.gb[k];
		}
		c[p + 9] = ax + dax;
		c[p + 10] = ay + day;
		c[p + 11] = az + daz;
		c[p + 12] = bx + dbx;
		c[p + 13] = by + dby;
		c[p + 14] = bz + dbz;
		c[p + 15] = sep;
		c[p + 22] = this.speed(j, p, 0);
		c[p + 23] = 0;
		this.touch(ca[j], cb[j]);
		return true;
	}

	// ---- who touches whom
	/** Keep a contact. n points from a to b; b is -1 for the ground. */
	private contact(
		a: number,
		b: number,
		key: number,
		x: number,
		y: number,
		z: number,
		nx: number,
		ny: number,
		nz: number,
		sep: number,
	) {
		if (this.nc >= this.maxC) {
			return;
		}
		const k = this.nc++;
		const o = k * CON;
		const { c, pose, move } = this;
		this.ca[k] = a;
		this.cb[k] = b;
		this.ck[k] = key;
		this.ga[k] = this.gen[a];
		this.gb[k] = b >= 0 ? this.gen[b] : 0;
		const pa = a * 7;
		const ax = x - pose[pa];
		const ay = y - pose[pa + 1];
		const az = z - pose[pa + 2];
		let bx = 0;
		let by = 0;
		let bz = 0;
		if (b >= 0) {
			const pb = b * 7;
			bx = x - pose[pb];
			by = y - pose[pb + 1];
			bz = z - pose[pb + 2];
		}
		let tx = 0;
		let ty = 0;
		let tz = 0;
		if (Math.abs(nx) > 0.6) {
			const l = 1 / Math.hypot(nz, nx);
			tx = -nz * l;
			tz = nx * l;
		} else {
			const l = 1 / Math.hypot(ny, nz);
			ty = nz * l;
			tz = -ny * l;
		}
		const ux = ny * tz - nz * ty;
		const uy = nz * tx - nx * tz;
		const uz = nx * ty - ny * tx;
		c[o] = nx;
		c[o + 1] = ny;
		c[o + 2] = nz;
		c[o + 3] = tx;
		c[o + 4] = ty;
		c[o + 5] = tz;
		c[o + 6] = ux;
		c[o + 7] = uy;
		c[o + 8] = uz;
		c[o + 9] = ax;
		c[o + 10] = ay;
		c[o + 11] = az;
		c[o + 12] = bx;
		c[o + 13] = by;
		c[o + 14] = bz;
		c[o + 15] = sep;
		this.weigh(k);
		const w = this.was(key);
		if (w >= 0) {
			c[o + 19] = this.oi[w * 3];
			c[o + 20] = this.oi[w * 3 + 1];
			c[o + 21] = this.oi[w * 3 + 2];
		} else {
			c[o + 19] = c[o + 20] = c[o + 21] = 0;
		}
		const ma = a * 6;
		let vn = -(
			nx * (move[ma] + move[ma + 4] * az - move[ma + 5] * ay) +
			ny * (move[ma + 1] + move[ma + 5] * ax - move[ma + 3] * az) +
			nz * (move[ma + 2] + move[ma + 3] * ay - move[ma + 4] * ax)
		);
		if (b >= 0) {
			const mb = b * 6;
			vn +=
				nx * (move[mb] + move[mb + 4] * bz - move[mb + 5] * by) +
				ny * (move[mb + 1] + move[mb + 5] * bx - move[mb + 3] * bz) +
				nz * (move[mb + 2] + move[mb + 3] * by - move[mb + 4] * bx);
		}
		c[o + 22] = vn;
		c[o + 23] = 0;
	}
	/**
	 * What each push of a contact has to move: worked out again for all of them
	 * when something that slept has woken meanwhile.
	 */
	private weigh(k: number) {
		const { c } = this;
		const o = k * CON;
		const a = this.ca[k];
		const b = this.cb[k];
		for (let d = 0; d < 3; d++) {
			const q = o + d * 3;
			const x = c[q];
			const y = c[q + 1];
			const z = c[q + 2];
			const e =
				this.eff(a, c[o + 9], c[o + 10], c[o + 11], x, y, z) +
				this.eff(b, c[o + 12], c[o + 13], c[o + 14], x, y, z);
			c[o + 16 + d] = e ? 1 / e : 0;
		}
	}
	private roused = 0;
	/** How easily body i gives at a point, in a direction. */
	private eff(
		i: number,
		rx: number,
		ry: number,
		rz: number,
		dx: number,
		dy: number,
		dz: number,
	) {
		const { im, iw } = this;
		if (i < 0 || !im[i]) {
			return 0;
		}
		const q = i * 6;
		const vx = ry * dz - rz * dy;
		const vy = rz * dx - rx * dz;
		const vz = rx * dy - ry * dx;
		return (
			im[i] +
			vx * (iw[q] * vx + iw[q + 3] * vy + iw[q + 4] * vz) +
			vy * (iw[q + 3] * vx + iw[q + 1] * vy + iw[q + 5] * vz) +
			vz * (iw[q + 4] * vx + iw[q + 5] * vy + iw[q + 2] * vz)
		);
	}
	private gn = new Float64Array(3);
	/**
	 * Corners against the ground. High up it costs one question. A lump asks for
	 * the ground under its middle and takes it for flat; anything as big as a
	 * slab asks under every corner, because a bank can be curved.
	 */
	private onGround(i: number) {
		const W = this.wv[i];
		const h = this.hulls[i] as Hull;
		const n = h.v.length;
		const g = this.gn;
		const m = i * 6;
		const reach = MARGIN + Math.max(0, -this.move[m + 1]) * this.h;
		const x = this.pose[i * 7];
		const z = this.pose[i * 7 + 2];
		const y0 = this.ground.height(x, z);
		const low = this.box[m + 1];
		if (low - y0 > reach + h.radius * 1.6) {
			return;
		}
		this.ground.normal(x, z, g);
		const g0 = g[0];
		const g1 = g[1];
		const g2 = g[2];
		const small = h.radius < 0.75;
		const sx = -g0 / g1;
		const sz = -g2 / g1;
		for (let k = 0; k < n; k += 3) {
			let y = y0 + (W[k] - x) * sx + (W[k + 2] - z) * sz;
			if (!small) {
				if (W[k + 1] - y > reach + 0.5) {
					continue;
				}
				y = this.ground.height(W[k], W[k + 2]);
			}
			if (W[k + 1] - y > reach) {
				continue;
			}
			if (!small) {
				this.ground.normal(W[k], W[k + 2], g);
			}
			this.contact(
				i,
				-1,
				-1 - i * 4096 - k,
				W[k],
				W[k + 1],
				W[k + 2],
				-g[0],
				-g[1],
				-g[2],
				(W[k + 1] - y) * g[1],
			);
		}
	}
	private poly = new Float64Array(120);
	private poly2 = new Float64Array(120);
	private pick = new Float64Array(120);
	private sepAxis = new Float64Array(3);
	/**
	 * What kept each pair apart last time, or which way they touched. Things
	 * hardly turn in a sixtieth of a second, so what held them apart then nearly
	 * always still does, and one question is enough.
	 */
	private ak = new Int32Array(4096).fill(-1);
	private ax = new Float64Array(4096 * 3);
	private kindOf = new Uint8Array(4096);
	private put(q: number, k: number, x: number, y: number, z: number) {
		this.ak[q] = k;
		this.kindOf[q] = 0;
		this.ax[q * 3] = x;
		this.ax[q * 3 + 1] = y;
		this.ax[q * 3 + 2] = z;
	}
	private meet(a: number, b: number) {
		const A = this.hulls[a] as Hull;
		const B = this.hulls[b] as Hull;
		const va = this.wv[a];
		const vb = this.wv[b];
		const na = this.wn[a];
		const nb = this.wn[b];
		const da = this.wd[a];
		const db = this.wd[b];
		const la = A.v.length;
		const lb = B.v.length;
		const { move, pose } = this;
		const ma = a * 6;
		const mb = b * 6;
		const reach =
			MARGIN +
			Math.min(
				0.25,
				Math.hypot(
					move[ma] - move[mb],
					move[ma + 1] - move[mb + 1],
					move[ma + 2] - move[mb + 2],
				) *
					this.h *
					1.6,
			);
		const key = a * 4096 + b;
		const slot = Math.imul(key, 2654435761) >>> 20;
		const known = this.ak[slot] === key;
		if (known && !this.kindOf[slot]) {
			const x = this.ax[slot * 3];
			const y = this.ax[slot * 3 + 1];
			const z = this.ax[slot * 3 + 2];
			let hi = -1e9;
			let lo = 1e9;
			for (let k = 0; k < la; k += 3) {
				const q = x * va[k] + y * va[k + 1] + z * va[k + 2];
				if (q > hi) {
					hi = q;
				}
			}
			for (let k = 0; k < lb; k += 3) {
				const q = x * vb[k] + y * vb[k + 1] + z * vb[k + 2];
				if (q < lo) {
					lo = q;
				}
			}
			if (lo - hi > reach) {
				return;
			}
		}
		let bestA = -1e9;
		let fa = 0;
		for (let f = 0, k = 0; f < da.length && k < A.n.length; f++, k += 3) {
			const x = na[k];
			const y = na[k + 1];
			const z = na[k + 2];
			let s = 1e9;
			for (let i = 0; i < lb; i += 3) {
				const q = x * vb[i] + y * vb[i + 1] + z * vb[i + 2];
				if (q < s) {
					s = q;
					/*
					 * further in than another side is already: it only goes deeper, and
					 * is not asked for
					 */
					if (s - da[f] <= bestA) {
						break;
					}
				}
			}
			s -= da[f];
			if (s > reach) {
				this.put(slot, key, x, y, z);
				return;
			}
			if (s > bestA) {
				bestA = s;
				fa = f;
			}
		}
		let bestB = -1e9;
		let fb = 0;
		for (let f = 0, k = 0; k < B.n.length; f++, k += 3) {
			const x = nb[k];
			const y = nb[k + 1];
			const z = nb[k + 2];
			let s = 1e9;
			for (let i = 0; i < la; i += 3) {
				const q = x * va[i] + y * va[i + 1] + z * va[i + 2];
				if (q < s) {
					s = q;
					if (s - db[f] <= bestB) {
						break;
					}
				}
			}
			s -= db[f];
			if (s > reach) {
				this.put(slot, key, -x, -y, -z);
				return;
			}
			if (s > bestB) {
				bestB = s;
				fb = f;
			}
		}
		// edge against edge
		const cx = pose[b * 7] - pose[a * 7];
		const cy = pose[b * 7 + 1] - pose[a * 7 + 1];
		const cz = pose[b * 7 + 2] - pose[a * 7 + 2];
		/* an edge has to beat both sides by this much, or nobody asks after it */
		let bestE = Math.min(reach, Math.max(bestA, bestB) + 0.012);
		let ex = 0;
		let ey = 0;
		let ez = 0;
		let ei = 0;
		let ej = 0;
		const ea = A.edges;
		const eb = B.edges;
		const nda = A.dirs.length / 3;
		const ndb = B.dirs.length / 3;
		/*
		 * two that lay face to face, and have hardly moved, still do: the edges are
		 * asked one time in four
		 */
		const was = known ? this.kindOf[slot] : 0;
		const flat = was > 0 && was < 4 && Math.max(bestA, bestB) > -0.05;
		if (!flat) {
			for (let i = 0; i < nda; i++) {
				let e = 2;
				while (ea[e] !== i) {
					e += 3;
				}
				const p0 = ea[e - 2] * 3;
				const p1 = ea[e - 1] * 3;
				const ux = va[p1] - va[p0];
				const uy = va[p1 + 1] - va[p0 + 1];
				const uz = va[p1 + 2] - va[p0 + 2];
				for (let j = 0; j < ndb; j++) {
					let g = 2;
					while (eb[g] !== j) {
						g += 3;
					}
					const q0 = eb[g - 2] * 3;
					const q1 = eb[g - 1] * 3;
					const wx = vb[q1] - vb[q0];
					const wy = vb[q1 + 1] - vb[q0 + 1];
					const wz = vb[q1 + 2] - vb[q0 + 2];
					let x = uy * wz - uz * wy;
					let y = uz * wx - ux * wz;
					let z = ux * wy - uy * wx;
					const l = Math.hypot(x, y, z);
					if (
						l <
						1e-3 * Math.hypot(ux, uy, uz) * Math.hypot(wx, wy, wz) + 1e-9
					) {
						continue;
					}
					x /= l;
					y /= l;
					z /= l;
					if (x * cx + y * cy + z * cz < 0) {
						x = -x;
						y = -y;
						z = -z;
					}
					let hi = -1e9;
					let lo = 1e9;
					for (let k = 0; k < la; k += 3) {
						const q = x * va[k] + y * va[k + 1] + z * va[k + 2];
						if (q > hi) {
							hi = q;
						}
					}
					for (let k = 0; k < lb; k += 3) {
						const q = x * vb[k] + y * vb[k + 1] + z * vb[k + 2];
						if (q < lo) {
							lo = q;
							if (lo - hi <= bestE) {
								break;
							}
						}
					}
					const s = lo - hi;
					if (s > reach) {
						this.put(slot, key, x, y, z);
						return;
					}
					if (s > bestE) {
						bestE = s;
						ex = x;
						ey = y;
						ez = z;
						ei = i;
						ej = j;
					}
				}
			}
		}
		this.ak[slot] = key;
		this.kindOf[slot] = flat
			? was + 1
			: bestE > Math.max(bestA, bestB) + 0.012
				? 9
				: 1;
		const pair = a * 1048576 + b * 4096;
		if (bestE > Math.max(bestA, bestB) + 0.012 && bestE > -0.4) {
			// two edges cross
			let p0 = 0;
			let p1 = 0;
			let m = -1e9;
			for (let e = 0; e < ea.length; e += 3) {
				if (ea[e + 2] !== ei) {
					continue;
				}
				const i = ea[e] * 3;
				const j = ea[e + 1] * 3;
				const q =
					ex * (va[i] + va[j]) +
					ey * (va[i + 1] + va[j + 1]) +
					ez * (va[i + 2] + va[j + 2]);
				if (q > m) {
					m = q;
					p0 = i;
					p1 = j;
				}
			}
			let q0 = 0;
			let q1 = 0;
			m = 1e9;
			for (let e = 0; e < eb.length; e += 3) {
				if (eb[e + 2] !== ej) {
					continue;
				}
				const i = eb[e] * 3;
				const j = eb[e + 1] * 3;
				const q =
					ex * (vb[i] + vb[j]) +
					ey * (vb[i + 1] + vb[j + 1]) +
					ez * (vb[i + 2] + vb[j + 2]);
				if (q < m) {
					m = q;
					q0 = i;
					q1 = j;
				}
			}
			const ux = va[p1] - va[p0];
			const uy = va[p1 + 1] - va[p0 + 1];
			const uz = va[p1 + 2] - va[p0 + 2];
			const wx = vb[q1] - vb[q0];
			const wy = vb[q1 + 1] - vb[q0 + 1];
			const wz = vb[q1 + 2] - vb[q0 + 2];
			const rx = va[p0] - vb[q0];
			const ry = va[p0 + 1] - vb[q0 + 1];
			const rz = va[p0 + 2] - vb[q0 + 2];
			const uu = ux * ux + uy * uy + uz * uz;
			const ww = wx * wx + wy * wy + wz * wz;
			const uw = ux * wx + uy * wy + uz * wz;
			const ur = ux * rx + uy * ry + uz * rz;
			const wr = wx * rx + wy * ry + wz * rz;
			const den = uu * ww - uw * uw || 1e-9;
			const s = Math.max(0, Math.min(1, (uw * wr - ur * ww) / den));
			const t = Math.max(0, Math.min(1, (uu * wr - uw * ur) / den));
			this.contact(
				a,
				b,
				pair + 4000,
				(va[p0] + ux * s + vb[q0] + wx * t) / 2,
				(va[p0 + 1] + uy * s + vb[q0 + 1] + wy * t) / 2,
				(va[p0 + 2] + uz * s + vb[q0 + 2] + wz * t) / 2,
				ex,
				ey,
				ez,
				bestE,
			);
			return;
		}
		// a face against whatever is nearest to facing it
		const flip = bestB > bestA + 0.006;
		const R = flip ? B : A;
		const I = flip ? A : B;
		const vr = flip ? vb : va;
		const vi = flip ? va : vb;
		const nr = flip ? nb : na;
		const ni = flip ? na : nb;
		const fr = flip ? fb : fa;
		const dr = flip ? db[fr] : da[fr];
		const nx = nr[fr * 3];
		const ny = nr[fr * 3 + 1];
		const nz = nr[fr * 3 + 2];
		let fi = 0;
		let m = 1e9;
		for (let k = 0; k < I.n.length; k += 3) {
			const q = nx * ni[k] + ny * ni[k + 1] + nz * ni[k + 2];
			if (q < m) {
				m = q;
				fi = k / 3;
			}
		}
		let P = this.poly;
		let Q = this.poly2;
		let n = 0;
		const low = I.faces[fi];
		for (let e = 0; e < low.length; e++) {
			const i = low[e];
			P[n * 4] = vi[i * 3];
			P[n * 4 + 1] = vi[i * 3 + 1];
			P[n * 4 + 2] = vi[i * 3 + 2];
			P[n * 4 + 3] = i;
			n++;
		}
		const loop = R.faces[fr];
		for (let e = 0; e < loop.length && n; e++) {
			const i = loop[e] * 3;
			const j = loop[(e + 1) % loop.length] * 3;
			const ux = vr[j] - vr[i];
			const uy = vr[j + 1] - vr[i + 1];
			const uz = vr[j + 2] - vr[i + 2];
			const sx = uy * nz - uz * ny;
			const sy = uz * nx - ux * nz;
			const sz = ux * ny - uy * nx;
			const k = sx * vr[i] + sy * vr[i + 1] + sz * vr[i + 2];
			let o = 0;
			for (let q = 0; q < n; q++) {
				const p = q * 4;
				const r = ((q + 1) % n) * 4;
				const d0 = sx * P[p] + sy * P[p + 1] + sz * P[p + 2] - k;
				const d1 = sx * P[r] + sy * P[r + 1] + sz * P[r + 2] - k;
				if (d0 <= 0) {
					Q[o * 4] = P[p];
					Q[o * 4 + 1] = P[p + 1];
					Q[o * 4 + 2] = P[p + 2];
					Q[o * 4 + 3] = P[p + 3];
					o++;
				}
				if (d0 * d1 < 0) {
					const t = d0 / (d0 - d1);
					Q[o * 4] = P[p] + (P[r] - P[p]) * t;
					Q[o * 4 + 1] = P[p + 1] + (P[r + 1] - P[p + 1]) * t;
					Q[o * 4 + 2] = P[p + 2] + (P[r + 2] - P[p + 2]) * t;
					Q[o * 4 + 3] = 40 + e * 24 + (d0 > 0 ? 12 : 0);
					o++;
				}
				if (o > 28) {
					break;
				}
			}
			n = o;
			const x = P;
			P = Q;
			Q = x;
		}
		// at most four: the deepest, the farthest from it, and the two that make
		// the widest shape
		const S = this.pick;
		let g = 0;
		for (let q = 0; q < n; q++) {
			const s = nx * P[q * 4] + ny * P[q * 4 + 1] + nz * P[q * 4 + 2] - dr;
			if (s > reach) {
				continue;
			}
			S[g * 5] = P[q * 4];
			S[g * 5 + 1] = P[q * 4 + 1];
			S[g * 5 + 2] = P[q * 4 + 2];
			S[g * 5 + 3] = P[q * 4 + 3];
			S[g * 5 + 4] = s;
			if (++g >= 24) {
				break;
			}
		}
		if (!g) {
			return;
		}
		let i0 = 0;
		for (let q = 1; q < g; q++) {
			if (S[q * 5 + 4] < S[i0 * 5 + 4]) {
				i0 = q;
			}
		}
		let i1 = -1;
		let i2 = -1;
		let i3 = -1;
		if (g <= 4) {
			i0 = 0;
			i1 = g > 1 ? 1 : -1;
			i2 = g > 2 ? 2 : -1;
			i3 = g > 3 ? 3 : -1;
		} else {
			let w = -1;
			for (let q = 0; q < g; q++) {
				const d =
					(S[q * 5] - S[i0 * 5]) ** 2 +
					(S[q * 5 + 1] - S[i0 * 5 + 1]) ** 2 +
					(S[q * 5 + 2] - S[i0 * 5 + 2]) ** 2;
				if (d > w) {
					w = d;
					i1 = q;
				}
			}
			let hi = 1e-6;
			let lo = -1e-6;
			const x = S[i1 * 5] - S[i0 * 5];
			const y = S[i1 * 5 + 1] - S[i0 * 5 + 1];
			const z = S[i1 * 5 + 2] - S[i0 * 5 + 2];
			for (let q = 0; q < g; q++) {
				const p = S[q * 5] - S[i0 * 5];
				const r = S[q * 5 + 1] - S[i0 * 5 + 1];
				const s = S[q * 5 + 2] - S[i0 * 5 + 2];
				const ar =
					nx * (y * s - z * r) + ny * (z * p - x * s) + nz * (x * r - y * p);
				if (ar > hi) {
					hi = ar;
					i2 = q;
				}
				if (ar < lo) {
					lo = ar;
					i3 = q;
				}
			}
		}
		const sg = flip ? -1 : 1;
		for (let e = 0; e < 4; e++) {
			const q = e === 0 ? i0 : e === 1 ? i1 : e === 2 ? i2 : i3;
			if (q < 0) {
				continue;
			}
			const s = S[q * 5 + 4];
			this.contact(
				a,
				b,
				pair + (flip ? 2000 : 0) + ((fr * 200) % 2000) + S[q * 5 + 3],
				S[q * 5] - nx * s * 0.5,
				S[q * 5 + 1] - ny * s * 0.5,
				S[q * 5 + 2] - nz * s * 0.5,
				nx * sg,
				ny * sg,
				nz * sg,
				s,
			);
		}
	}
	private gather() {
		const { kind, slept, box, order } = this;
		const T = this.table;
		T.fill(0);
		this.near.fill(9, 0, this.top);
		this.beat = (this.beat + 1) & 1023;
		this.roused = 0;
		let kept = 0;
		const N0 = this.nc;
		for (let k = 0; k < N0; k++) {
			const o = k * CON;
			this.oi[k * 3] = this.c[o + 19];
			this.oi[k * 3 + 1] = this.c[o + 20];
			this.oi[k * 3 + 2] = this.c[o + 21];
			const key = (this.ok[k] = this.ck[k]);
			let q = Math.imul(key, 2654435761) >>> 18;
			while (T[q]) {
				q = (q + 1) & 16383;
			}
			T[q] = k + 1;
		}
		for (let k = 0; k < N0; k++) {
			/*
			 * half of the touching pairs are looked at afresh each step; the others
			 * are carried on from where they were
			 */
			const a = this.ca[k];
			const b = this.cb[k];
			if (
				b < 0 ||
				!kind[a] ||
				!kind[b] ||
				this.gen[a] !== this.ga[k] ||
				this.gen[b] !== this.gb[k] ||
				(slept[a] && slept[b]) ||
				this.due(a, b)
			) {
				continue;
			}
			if (this.carry(k, kept)) {
				kept++;
			}
		}
		this.nc = kept;
		let n = 0;
		for (let k = 0; k < this.live; k++) {
			const i = order[k];
			if (kind[i] && i < this.top) {
				order[n++] = i;
			}
		}
		const had = n;
		const seen = this.isle;
		seen.fill(0, 0, this.top);
		for (let k = 0; k < had; k++) {
			seen[order[k]] = 1;
		}
		for (let i = 0; i < this.top; i++) {
			if (kind[i] && !seen[i]) {
				order[n++] = i;
			}
		}
		this.live = n;
		for (let k = 1; k < n; k++) {
			const i = order[k];
			const x = box[i * 6];
			let j = k - 1;
			while (j >= 0 && box[order[j] * 6] > x) {
				order[j + 1] = order[j];
				j--;
			}
			order[j + 1] = i;
		}
		const pad = MARGIN + 0.08;
		for (let k = 0; k < n; k++) {
			const a = order[k];
			const A = a * 6;
			const x1 = box[A + 3] + pad;
			for (let j = k + 1; j < n; j++) {
				const b = order[j];
				const B = b * 6;
				if (box[B] > x1) {
					break;
				}
				if ((slept[a] || !this.im[a]) && (slept[b] || !this.im[b])) {
					continue;
				}
				if (
					box[B + 2] > box[A + 5] + pad ||
					box[B + 5] < box[A + 2] - pad ||
					box[B + 1] > box[A + 4] + pad ||
					box[B + 4] < box[A + 1] - pad
				) {
					continue;
				}
				if (
					!(this.is[a] & this.meets[b]) ||
					!(this.is[b] & this.meets[a]) ||
					!this.due(a, b)
				) {
					continue;
				}
				const from = this.nc;
				if (a < b) {
					this.meet(a, b);
				} else {
					this.meet(b, a);
				}
				if (this.nc > from && this.touch(a, b)) {
					this.nc = from;
					if (a < b) {
						this.meet(a, b);
					} else {
						this.meet(b, a);
					}
				}
			}
		}
		for (let t = 0; t < this.nt; t++) {
			if (!slept[this.ta[t]] || !slept[this.tb[t]]) {
				this.touch(this.ta[t], this.tb[t]);
			}
		}
		for (let k = 0; k < n; k++) {
			const i = order[k];
			if (this.im[i] && !slept[i]) {
				this.onGround(i);
			}
		}
		if (this.roused) {
			for (let k = 0; k < this.nc; k++) {
				this.weigh(k);
			}
		}
	}
	/**
	 * They touch. A sleeper wakes only if what touches it is moving; a gentle
	 * neighbour leans on it as it would on rock. True if one woke. Neither may
	 * sleep before the other is nearly still.
	 */
	private touch(a: number, b: number): boolean {
		const { rm, slept, still, near } = this;
		if (!rm[a] || !rm[b]) {
			const f = rm[a] ? a : b;
			const d = rm[a] ? b : a;
			const m = this.move;
			const o = d * 6;
			if (Math.abs(m[o]) + Math.abs(m[o + 1]) + Math.abs(m[o + 2]) > 0.05) {
				if (slept[f]) {
					this.wake(f);
					return true;
				}
				still[f] = 0;
			}
			return false;
		}
		if (slept[a] !== slept[b]) {
			const s = slept[a] ? a : b;
			const w = slept[a] ? b : a;
			if (this.pace(w) > ROUSE) {
				this.wake(s);
				return true;
			}
			return false;
		}
		if (still[b] < near[a]) {
			near[a] = still[b];
		}
		if (still[a] < near[b]) {
			near[b] = still[a];
		}
		return false;
	}

	// ---- one step
	private h = 1 / 60;
	step(dt: number) {
		this.h = dt;
		const h = dt / SUB;
		const { pose, move, im, iw, kind, slept, c, ca, cb, gone, spun } = this;
		const N = this.top;
		for (let i = 0; i < N; i++) {
			if (kind[i] !== DRIVEN) {
				continue;
			}
			const o = i * 7;
			const m = i * 6;
			const g = this.goal;
			if (!this.driven[i]) {
				move.fill(0, m, m + 6);
				continue;
			}
			this.driven[i] = 0;
			for (let k = 0; k < 3; k++) {
				move[m + k] = (g[o + k] - pose[o + k]) / dt;
			}
			if (
				Math.abs(move[m]) + Math.abs(move[m + 1]) + Math.abs(move[m + 2]) >
				30
			) {
				/* it was moved, it did not travel: nothing is hit by it */
				for (let k = 0; k < 7; k++) {
					pose[o + k] = g[o + k];
				}
				move.fill(0, m, m + 6);
				continue;
			}
			{
				/*
				 * whoever comes over in a hurry runs over what lies there and does not
				 * drive it before him: a stone is given no more than this
				 */
				const l = Math.hypot(move[m], move[m + 1], move[m + 2]);
				if (l > SHOVE) {
					for (let k = 0; k < 3; k++) {
						pose[o + k] += move[m + k] * dt * (1 - SHOVE / l);
						move[m + k] *= SHOVE / l;
					}
				}
			}
			let x =
				g[o + 6] * -pose[o + 3] +
				g[o + 3] * pose[o + 6] -
				g[o + 4] * pose[o + 5] +
				g[o + 5] * pose[o + 4];
			let y =
				g[o + 6] * -pose[o + 4] +
				g[o + 3] * pose[o + 5] +
				g[o + 4] * pose[o + 6] -
				g[o + 5] * pose[o + 3];
			let z =
				g[o + 6] * -pose[o + 5] -
				g[o + 3] * pose[o + 4] +
				g[o + 4] * pose[o + 3] +
				g[o + 5] * pose[o + 6];
			let w =
				g[o + 6] * pose[o + 6] +
				g[o + 3] * pose[o + 3] +
				g[o + 4] * pose[o + 4] +
				g[o + 5] * pose[o + 5];
			if (w < 0) {
				x = -x;
				y = -y;
				z = -z;
				w = -w;
			}
			const s = Math.hypot(x, y, z);
			const k = s > 1e-6 ? (2 * Math.atan2(s, w)) / s / dt : 0;
			move[m + 3] = x * k;
			move[m + 4] = y * k;
			move[m + 5] = z * k;
		}
		for (let i = 0; i < N; i++) {
			if (kind[i] && !slept[i]) {
				this.place(i);
			}
		}
		this.gather();
		gone.fill(0, 0, N * 3);
		spun.fill(0, 0, N * 3);
		const hz = Math.min(30, 0.25 / h);
		const om = 2 * Math.PI * hz;
		const zeta = 10;
		const a1 = 2 * zeta + h * om;
		const a2 = h * om * a1;
		const a3 = 1 / (1 + a2);
		const rate = om / a1;
		const soft = a2 * a3;
		const leak = a3;
		const nc = this.nc;
		for (let t = 0; t < this.nt; t++) {
			this.tw[t * 16 + 13] = 0;
		}
		for (let s = 0; s < SUB; s++) {
			for (let i = 0; i < N; i++) {
				if (kind[i] !== FREE || slept[i]) {
					continue;
				}
				const m = i * 6;
				const k = 1 / (1 + h * this.air[i]);
				const kw = 1 / (1 + h * (this.air[i] + 0.12));
				move[m] *= k;
				move[m + 1] = (move[m + 1] - G * h) * k;
				move[m + 2] *= k;
				move[m + 3] *= kw;
				move[m + 4] *= kw;
				move[m + 5] *= kw;
				const v2 =
					move[m] * move[m] +
					move[m + 1] * move[m + 1] +
					move[m + 2] * move[m + 2];
				if (v2 > 1225) {
					const q = 35 / Math.sqrt(v2);
					move[m] *= q;
					move[m + 1] *= q;
					move[m + 2] *= q;
				}
				const w2 = move[m + 3] ** 2 + move[m + 4] ** 2 + move[m + 5] ** 2;
				if (w2 > 900) {
					const q = 30 / Math.sqrt(w2);
					move[m + 3] *= q;
					move[m + 4] *= q;
					move[m + 5] *= q;
				}
			}
			for (let k = 0; k < nc; k++) {
				const o = k * CON;
				const jn = c[o + 19];
				const jt = c[o + 20];
				const ju = c[o + 21];
				if (jn || jt || ju) {
					this.give(
						k,
						o,
						c[o] * jn + c[o + 3] * jt + c[o + 6] * ju,
						c[o + 1] * jn + c[o + 4] * jt + c[o + 7] * ju,
						c[o + 2] * jn + c[o + 5] * jt + c[o + 8] * ju,
					);
				}
			}
			this.pull(h, true, s === 0);
			this.solve(h, true, rate, soft, leak, nc);
			for (let i = 0; i < N; i++) {
				// move, and turn, keeping the spin a free thing has rather than its
				// speed of turning, so that a plate tumbles like one
				if (!kind[i] || slept[i]) {
					continue;
				}
				const m = i * 6;
				const o = i * 7;
				const g = i * 3;
				const dx = move[m] * h;
				const dy = move[m + 1] * h;
				const dz = move[m + 2] * h;
				pose[o] += dx;
				pose[o + 1] += dy;
				pose[o + 2] += dz;
				gone[g] += dx;
				gone[g + 1] += dy;
				gone[g + 2] += dz;
				const wx = move[m + 3];
				const wy = move[m + 4];
				const wz = move[m + 5];
				spun[g] += wx * h;
				spun[g + 1] += wy * h;
				spun[g + 2] += wz * h;
				const ax = wx * h * 0.5;
				const ay = wy * h * 0.5;
				const az = wz * h * 0.5;
				const x = pose[o + 3];
				const y = pose[o + 4];
				const z = pose[o + 5];
				const w = pose[o + 6];
				let nx = x + ax * w + ay * z - az * y;
				let ny = y + ay * w + az * x - ax * z;
				let nz = z + az * w + ax * y - ay * x;
				let nw = w - ax * x - ay * y - az * z;
				const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
				pose[o + 3] = nx * l;
				pose[o + 4] = ny * l;
				pose[o + 5] = nz * l;
				pose[o + 6] = nw * l;
			}
			this.pull(h, false, false);
			this.solve(h, false, rate, 1, 0, nc);
		}
		// what bounces, bounces once, at the end
		for (let k = 0; k < nc; k++) {
			const o = k * CON;
			const a = ca[k];
			const b = cb[k];
			const e = Math.max(this.bounce[a], b >= 0 ? this.bounce[b] : 0);
			const v0 = c[o + 22];
			if (v0 > -0.7 || !c[o + 23]) {
				continue;
			}
			const vn = this.speed(k, o, 0);
			let j = -c[o + 16] * (vn + e * v0);
			const to = Math.max(0, c[o + 19] + j);
			j = to - c[o + 19];
			c[o + 19] = to;
			this.give(k, o, c[o] * j, c[o + 1] * j, c[o + 2] * j);
			if (this.hit && c[o + 23] > 0.02) {
				this.hit(
					a,
					b,
					pose[a * 7] + c[o + 9],
					pose[a * 7 + 1] + c[o + 10],
					pose[a * 7 + 2] + c[o + 11],
					-v0 * c[o + 16],
				);
			}
		}
		for (let i = 0; i < N; i++) {
			if (kind[i] === FREE && !slept[i]) {
				this.tumble(i, dt);
			}
		}
		for (let t = 0; t < this.nt; t++) {
			if (this.tw[t * 16 + 13] > this.tw[t * 16 + 15]) {
				this.snap?.(this.ta[t], this.tb[t]);
				this.untie(t--);
			}
		}
		// sleep, one by one: it has been still a while and so has whatever it leans
		// on. So a road that is still falling at one end is at rest at the other
		const { still, near } = this;
		let up = 0;
		for (let i = 0; i < N; i++) {
			if (kind[i] !== FREE || slept[i]) {
				continue;
			}
			if (this.pace(i) > STILL) {
				still[i] = 0;
			} else {
				still[i] += dt;
			}
			if (still[i] > 0.3 && near[i] > 0.12) {
				slept[i] = 1;
				im[i] = 0;
				move.fill(0, i * 6, i * 6 + 6);
				this.place(i);
				iw.fill(0, i * 6, i * 6 + 6);
			} else {
				up++;
			}
		}
		this.awake = up;
	}
	/**
	 * A free thing keeps its spin (mass times turning), not its turning. Never
	 * gains by it.
	 */
	private tumble(i: number, dt: number) {
		const h = this.hulls[i] as Hull;
		const I = h.inertia;
		if (!this.im[i]) {
			return;
		}
		const { pose, move } = this;
		const o = i * 7;
		const m = i * 6;
		const wx = move[m + 3];
		const wy = move[m + 4];
		const wz = move[m + 5];
		if (wx * wx + wy * wy + wz * wz < 0.25) {
			return;
		}
		const x = -pose[o + 3];
		const y = -pose[o + 4];
		const z = -pose[o + 5];
		const w = pose[o + 6];
		let tx = 2 * (y * wz - z * wy);
		let ty = 2 * (z * wx - x * wz);
		let tz = 2 * (x * wy - y * wx);
		let a = wx + w * tx + y * tz - z * ty;
		let b = wy + w * ty + z * tx - x * tz;
		let c = wz + w * tz + x * ty - y * tx;
		// in its own frame: I w' = -(w x I w), one implicit step
		const Lx = I[0] * a + I[3] * b + I[4] * c;
		const Ly = I[3] * a + I[1] * b + I[5] * c;
		const Lz = I[4] * a + I[5] * b + I[2] * c;
		const e0 = a * Lx + b * Ly + c * Lz;
		const fx = dt * (b * Lz - c * Ly);
		const fy = dt * (c * Lx - a * Lz);
		const fz = dt * (a * Ly - b * Lx);
		const j00 = I[0] + dt * (b * I[4] - c * I[3]);
		const j01 = I[3] + dt * (Lz * 1 + b * I[5] - c * I[1]);
		const j02 = I[4] + dt * (b * I[2] - Ly - c * I[5]);
		const j10 = I[3] + dt * (c * I[0] - Lz - a * I[4]);
		const j11 = I[1] + dt * (c * I[3] - a * I[5]);
		const j12 = I[5] + dt * (Lx + c * I[4] - a * I[2]);
		const j20 = I[4] + dt * (Ly + a * I[3] - b * I[0]);
		const j21 = I[5] + dt * (a * I[1] - Lx - b * I[3]);
		const j22 = I[2] + dt * (a * I[5] - b * I[4]);
		const c0 = j11 * j22 - j12 * j21;
		const c1 = j12 * j20 - j10 * j22;
		const c2 = j10 * j21 - j11 * j20;
		const det = j00 * c0 + j01 * c1 + j02 * c2;
		if (Math.abs(det) < 1e-12) {
			return;
		}
		const dx =
			(fx * c0 + fy * (j02 * j21 - j01 * j22) + fz * (j01 * j12 - j02 * j11)) /
			det;
		const dy =
			(fx * c1 + fy * (j00 * j22 - j02 * j20) + fz * (j02 * j10 - j00 * j12)) /
			det;
		const dz =
			(fx * c2 + fy * (j01 * j20 - j00 * j21) + fz * (j00 * j11 - j01 * j10)) /
			det;
		a -= dx;
		b -= dy;
		c -= dz;
		const e1 =
			a * (I[0] * a + I[3] * b + I[4] * c) +
			b * (I[3] * a + I[1] * b + I[5] * c) +
			c * (I[4] * a + I[5] * b + I[2] * c);
		if (e1 > e0) {
			const k = Math.sqrt(e0 / e1);
			a *= k;
			b *= k;
			c *= k;
		}
		const X = -x;
		const Y = -y;
		const Z = -z;
		tx = 2 * (Y * c - Z * b);
		ty = 2 * (Z * a - X * c);
		tz = 2 * (X * b - Y * a);
		move[m + 3] = a + w * tx + Y * tz - Z * ty;
		move[m + 4] = b + w * ty + Z * tx - X * tz;
		move[m + 5] = c + w * tz + X * ty - Y * tx;
	}
	/** Speed of b against a along one of the three directions of a contact. */
	private speed(k: number, o: number, d: number) {
		const { c, move } = this;
		const x = c[o + d];
		const y = c[o + d + 1];
		const z = c[o + d + 2];
		const a = this.ca[k] * 6;
		const b = this.cb[k];
		const ax = c[o + 9];
		const ay = c[o + 10];
		const az = c[o + 11];
		let v = -(
			x * (move[a] + move[a + 4] * az - move[a + 5] * ay) +
			y * (move[a + 1] + move[a + 5] * ax - move[a + 3] * az) +
			z * (move[a + 2] + move[a + 3] * ay - move[a + 4] * ax)
		);
		if (b >= 0) {
			const m = b * 6;
			const bx = c[o + 12];
			const by = c[o + 13];
			const bz = c[o + 14];
			v +=
				x * (move[m] + move[m + 4] * bz - move[m + 5] * by) +
				y * (move[m + 1] + move[m + 5] * bx - move[m + 3] * bz) +
				z * (move[m + 2] + move[m + 3] * by - move[m + 4] * bx);
		}
		return v;
	}
	private give(k: number, o: number, x: number, y: number, z: number) {
		const { c, move, im, iw } = this;
		const i = this.ca[k];
		const j = this.cb[k];
		if (im[i]) {
			const m = i * 6;
			const rx = c[o + 9];
			const ry = c[o + 10];
			const rz = c[o + 11];
			move[m] -= x * im[i];
			move[m + 1] -= y * im[i];
			move[m + 2] -= z * im[i];
			const tx = ry * z - rz * y;
			const ty = rz * x - rx * z;
			const tz = rx * y - ry * x;
			move[m + 3] -= iw[m] * tx + iw[m + 3] * ty + iw[m + 4] * tz;
			move[m + 4] -= iw[m + 3] * tx + iw[m + 1] * ty + iw[m + 5] * tz;
			move[m + 5] -= iw[m + 4] * tx + iw[m + 5] * ty + iw[m + 2] * tz;
		}
		if (j >= 0 && im[j]) {
			const m = j * 6;
			const rx = c[o + 12];
			const ry = c[o + 13];
			const rz = c[o + 14];
			move[m] += x * im[j];
			move[m + 1] += y * im[j];
			move[m + 2] += z * im[j];
			const tx = ry * z - rz * y;
			const ty = rz * x - rx * z;
			const tz = rx * y - ry * x;
			move[m + 3] += iw[m] * tx + iw[m + 3] * ty + iw[m + 4] * tz;
			move[m + 4] += iw[m + 3] * tx + iw[m + 1] * ty + iw[m + 5] * tz;
			move[m + 5] += iw[m + 4] * tx + iw[m + 5] * ty + iw[m + 2] * tz;
		}
	}
	private solve(
		h: number,
		lean: boolean,
		rate: number,
		soft: number,
		leak: number,
		nc: number,
	) {
		const { c, ca, cb, gone, spun, grip, move, im, iw } = this;
		const inv = 1 / h;
		const F = this.mu;
		for (let k = 0, o = 0; k < nc; k++, o += CON) {
			const a = ca[k];
			const b = cb[k];
			const a3 = a * 3;
			const a6 = a * 6;
			const b3 = b * 3;
			const b6 = b * 6;
			const nx = c[o];
			const ny = c[o + 1];
			const nz = c[o + 2];
			const ax = c[o + 9];
			const ay = c[o + 10];
			const az = c[o + 11];
			const bx = c[o + 12];
			const by = c[o + 13];
			const bz = c[o + 14];
			const two = b >= 0;
			const ma = im[a];
			const mb = two ? im[b] : 0;
			let u0 = move[a6];
			let u1 = move[a6 + 1];
			let u2 = move[a6 + 2];
			let u3 = move[a6 + 3];
			let u4 = move[a6 + 4];
			let u5 = move[a6 + 5];
			let v0 = 0;
			let v1 = 0;
			let v2 = 0;
			let v3 = 0;
			let v4 = 0;
			let v5 = 0;
			let dx = -(gone[a3] + spun[a3 + 1] * az - spun[a3 + 2] * ay);
			let dy = -(gone[a3 + 1] + spun[a3 + 2] * ax - spun[a3] * az);
			let dz = -(gone[a3 + 2] + spun[a3] * ay - spun[a3 + 1] * ax);
			if (two) {
				v0 = move[b6];
				v1 = move[b6 + 1];
				v2 = move[b6 + 2];
				v3 = move[b6 + 3];
				v4 = move[b6 + 4];
				v5 = move[b6 + 5];
				dx += gone[b3] + spun[b3 + 1] * bz - spun[b3 + 2] * by;
				dy += gone[b3 + 1] + spun[b3 + 2] * bx - spun[b3] * bz;
				dz += gone[b3 + 2] + spun[b3] * by - spun[b3 + 1] * bx;
			}
			const sep = c[o + 15] + dx * nx + dy * ny + dz * nz;
			let bias = 0;
			let ms = 1;
			let js = 0;
			if (sep > 0) {
				bias = sep * inv;
			} else if (lean) {
				bias = sep + SLOP < 0 ? rate * (sep + SLOP) : 0;
				if (bias < -PUSH) {
					bias = -PUSH;
				}
				ms = soft;
				js = leak;
			}
			let rx = v0 + v4 * bz - v5 * by - u0 - u4 * az + u5 * ay;
			let ry = v1 + v5 * bx - v3 * bz - u1 - u5 * ax + u3 * az;
			let rz = v2 + v3 * by - v4 * bx - u2 - u3 * ay + u4 * ax;
			const was = c[o + 19];
			let to =
				was - c[o + 16] * ms * (rx * nx + ry * ny + rz * nz + bias) - js * was;
			if (to < 0) {
				to = 0;
			} else if (two && (ma === 0 || mb === 0)) {
				/*
				 * what the picture moves is not infinitely strong: caught between two
				 * of them, a stone gives way and is not shot out like a pip
				 */
				const most = 0.8 / (ma + mb);
				if (to > most) {
					to = most;
				}
			}
			const jn = to - was;
			c[o + 19] = to;
			if (to > c[o + 23]) {
				c[o + 23] = to;
			}
			if (to === 0 && was === 0 && c[o + 20] === 0 && c[o + 21] === 0) {
				continue;
			}
			// push, then friction on what is left. A round limit and not a square one
			const tx = c[o + 3];
			const ty = c[o + 4];
			const tz = c[o + 5];
			const wx = c[o + 6];
			const wy = c[o + 7];
			const wz = c[o + 8];
			let px = nx * jn;
			let py = ny * jn;
			let pz = nz * jn;
			const I0 = iw[a6];
			const I1 = iw[a6 + 1];
			const I2 = iw[a6 + 2];
			const I3 = iw[a6 + 3];
			const I4 = iw[a6 + 4];
			const I5 = iw[a6 + 5];
			let J0 = 0;
			let J1 = 0;
			let J2 = 0;
			let J3 = 0;
			let J4 = 0;
			let J5 = 0;
			if (mb) {
				J0 = iw[b6];
				J1 = iw[b6 + 1];
				J2 = iw[b6 + 2];
				J3 = iw[b6 + 3];
				J4 = iw[b6 + 4];
				J5 = iw[b6 + 5];
			}
			for (let pass = 0; ; pass++) {
				if (px !== 0 || py !== 0 || pz !== 0) {
					if (ma) {
						u0 -= px * ma;
						u1 -= py * ma;
						u2 -= pz * ma;
						const qx = ay * pz - az * py;
						const qy = az * px - ax * pz;
						const qz = ax * py - ay * px;
						u3 -= I0 * qx + I3 * qy + I4 * qz;
						u4 -= I3 * qx + I1 * qy + I5 * qz;
						u5 -= I4 * qx + I5 * qy + I2 * qz;
					}
					if (mb) {
						v0 += px * mb;
						v1 += py * mb;
						v2 += pz * mb;
						const qx = by * pz - bz * py;
						const qy = bz * px - bx * pz;
						const qz = bx * py - by * px;
						v3 += J0 * qx + J3 * qy + J4 * qz;
						v4 += J3 * qx + J1 * qy + J5 * qz;
						v5 += J4 * qx + J5 * qy + J2 * qz;
					}
				}
				if (pass) {
					break;
				}
				rx = v0 + v4 * bz - v5 * by - u0 - u4 * az + u5 * ay;
				ry = v1 + v5 * bx - v3 * bz - u1 - u5 * ax + u3 * az;
				rz = v2 + v3 * by - v4 * bx - u2 - u3 * ay + u4 * ax;
				const ot = c[o + 20];
				const ou = c[o + 21];
				let jt = ot - c[o + 17] * (rx * tx + ry * ty + rz * tz);
				let ju = ou - c[o + 18] * (rx * wx + ry * wy + rz * wz);
				const lim = (two ? F[a] * F[b] : grip[a]) * to;
				const l = jt * jt + ju * ju;
				if (l > lim * lim) {
					const q = lim / Math.sqrt(l);
					jt *= q;
					ju *= q;
				}
				c[o + 20] = jt;
				c[o + 21] = ju;
				const et = jt - ot;
				const eu = ju - ou;
				px = tx * et + wx * eu;
				py = ty * et + wy * eu;
				pz = tz * et + wz * eu;
			}
			if (ma) {
				move[a6] = u0;
				move[a6 + 1] = u1;
				move[a6 + 2] = u2;
				move[a6 + 3] = u3;
				move[a6 + 4] = u4;
				move[a6 + 5] = u5;
			}
			if (mb) {
				move[b6] = v0;
				move[b6 + 1] = v1;
				move[b6 + 2] = v2;
				move[b6 + 3] = v3;
				move[b6 + 4] = v4;
				move[b6 + 5] = v5;
			}
		}
	}
	/**
	 * Steel bars between slabs: they hold a point of one on a point of the other,
	 * resist turning a little, and give when pulled too hard.
	 */
	private pull(h: number, lean: boolean, first: boolean) {
		const { ta, tb, tl, tw, pose, move, im, iw } = this;
		for (let t = 0; t < this.nt; t++) {
			const a = ta[t];
			const b = tb[t];
			if (this.slept[a] && this.slept[b]) {
				continue;
			}
			const o = t * 16;
			const R = this.arm;
			this.turned(a, t * 6, 0);
			this.turned(b, t * 6 + 3, 3);
			const ax = R[0];
			const ay = R[1];
			const az = R[2];
			const bx = R[3];
			const by = R[4];
			const bz = R[5];
			const pa = a * 7;
			const pb = b * 7;
			const m = a * 6;
			const n = b * 6;
			void first;
			const k = this.kk;
			k.fill(0);
			this.soft(a, ax, ay, az, k);
			this.soft(b, bx, by, bz, k);
			const bias = lean ? 0.18 / h : 0;
			let x =
				move[n] +
				move[n + 4] * bz -
				move[n + 5] * by -
				(move[m] + move[m + 4] * az - move[m + 5] * ay);
			let y =
				move[n + 1] +
				move[n + 5] * bx -
				move[n + 3] * bz -
				(move[m + 1] + move[m + 5] * ax - move[m + 3] * az);
			let z =
				move[n + 2] +
				move[n + 3] * by -
				move[n + 4] * bx -
				(move[m + 2] + move[m + 3] * ay - move[m + 4] * ax);
			if (lean) {
				x += bias * (pose[pb] + bx - pose[pa] - ax);
				y += bias * (pose[pb + 1] + by - pose[pa + 1] - ay);
				z += bias * (pose[pb + 2] + bz - pose[pa + 2] - az);
			}
			const c0 = k[3] * k[5] - k[4] * k[4];
			const c1 = k[2] * k[4] - k[1] * k[5];
			const c2 = k[1] * k[4] - k[2] * k[3];
			const det = k[0] * c0 + k[1] * c1 + k[2] * c2;
			if (Math.abs(det) < 1e-12) {
				continue;
			}
			const e = -1 / det;
			const jx = e * (c0 * x + c1 * y + c2 * z);
			const jy =
				e *
				(c1 * x +
					(k[0] * k[5] - k[2] * k[2]) * y +
					(k[1] * k[2] - k[0] * k[4]) * z);
			const jz =
				e *
				(c2 * x +
					(k[1] * k[2] - k[0] * k[4]) * y +
					(k[0] * k[3] - k[1] * k[1]) * z);
			tw[o + 13] += Math.hypot(jx, jy, jz) * (lean ? 1 : 0);
			this.jerk(a, ax, ay, az, -jx, -jy, -jz);
			this.jerk(b, bx, by, bz, jx, jy, jz);
			// the bar bends, and bending takes work
			if (lean) {
				const f = Math.min(0.5, h * 5);
				for (let q = 3; q < 6; q++) {
					const d = (move[n + q] - move[m + q]) * f * 0.5;
					if (im[a]) {
						move[m + q] += d;
					}
					if (im[b]) {
						move[n + q] -= d;
					}
				}
			}
		}
	}
	/** How a point of a body gives, all ways at once. */
	private soft(i: number, x: number, y: number, z: number, out: Float64Array) {
		const { im, iw } = this;
		if (!im[i]) {
			return;
		}
		const q = i * 6;
		const c0 = iw[q];
		const c1 = iw[q + 1];
		const c2 = iw[q + 2];
		const c3 = iw[q + 3];
		const c4 = iw[q + 4];
		const c5 = iw[q + 5];
		const m00 = z * c3 - y * c4;
		const m01 = z * c1 - y * c5;
		const m02 = z * c5 - y * c2;
		const m10 = -z * c0 + x * c4;
		const m11 = -z * c3 + x * c5;
		const m12 = -z * c4 + x * c2;
		const m20 = y * c0 - x * c3;
		const m21 = y * c3 - x * c1;
		const m22 = y * c4 - x * c5;
		out[0] += im[i] + m01 * z - m02 * y;
		out[1] += m02 * x - m00 * z;
		out[2] += m00 * y - m01 * x;
		out[3] += im[i] + m12 * x - m10 * z;
		out[4] += m10 * y - m11 * x;
		out[5] += im[i] + m20 * y - m21 * x;
	}
	/** A push at an arm's length from the middle of a body. */
	private jerk(
		i: number,
		rx: number,
		ry: number,
		rz: number,
		x: number,
		y: number,
		z: number,
	) {
		const { im, iw, move } = this;
		if (!im[i]) {
			return;
		}
		const q = i * 6;
		move[q] += x * im[i];
		move[q + 1] += y * im[i];
		move[q + 2] += z * im[i];
		const tx = ry * z - rz * y;
		const ty = rz * x - rx * z;
		const tz = rx * y - ry * x;
		move[q + 3] += iw[q] * tx + iw[q + 3] * ty + iw[q + 4] * tz;
		move[q + 4] += iw[q + 3] * tx + iw[q + 1] * ty + iw[q + 5] * tz;
		move[q + 5] += iw[q + 4] * tx + iw[q + 5] * ty + iw[q + 2] * tz;
	}
	private arm = new Float64Array(6);
	private kk = new Float64Array(6);
	private turned(i: number, l: number, o: number) {
		const p = this.pose;
		const v = this.tl;
		const k = i * 7;
		const x = v[l];
		const y = v[l + 1];
		const z = v[l + 2];
		const qx = p[k + 3];
		const qy = p[k + 4];
		const qz = p[k + 5];
		const qw = p[k + 6];
		const tx = 2 * (qy * z - qz * y);
		const ty = 2 * (qz * x - qx * z);
		const tz = 2 * (qx * y - qy * x);
		this.arm[o] = x + qw * tx + qy * tz - qz * ty;
		this.arm[o + 1] = y + qw * ty + qz * tx - qx * tz;
		this.arm[o + 2] = z + qw * tz + qx * ty - qy * tx;
	}

	// ---- measuring
	/**
	 * Movement, spin and height, all in one number that may only go down when
	 * nobody pushes.
	 */
	energy() {
		let e = 0;
		const { move, pose } = this;
		for (let i = 0; i < this.top; i++) {
			if (this.kind[i] !== FREE) {
				continue;
			}
			const m = i * 6;
			const M = 1 / this.rm[i];
			const v2 = move[m] ** 2 + move[m + 1] ** 2 + move[m + 2] ** 2;
			e += 0.5 * M * v2 + M * G * pose[i * 7 + 1];
			const o = i * 7;
			const I = (this.hulls[i] as Hull).inertia;
			const den = M / (this.hulls[i] as Hull).volume;
			const wx = move[m + 3];
			const wy = move[m + 4];
			const wz = move[m + 5];
			const x = -pose[o + 3];
			const y = -pose[o + 4];
			const z = -pose[o + 5];
			const w = pose[o + 6];
			const tx = 2 * (y * wz - z * wy);
			const ty = 2 * (z * wx - x * wz);
			const tz = 2 * (x * wy - y * wx);
			const a = wx + w * tx + y * tz - z * ty;
			const b = wy + w * ty + z * tx - x * tz;
			const c = wz + w * tz + x * ty - y * tx;
			e +=
				0.5 *
				den *
				(a * (I[0] * a + I[3] * b + I[4] * c) +
					b * (I[3] * a + I[1] * b + I[5] * c) +
					c * (I[4] * a + I[5] * b + I[2] * c));
		}
		return e;
	}
}
