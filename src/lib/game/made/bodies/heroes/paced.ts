// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Bodies that go as `physics/ways.ts` goes: Benthe, Atrament, Crake, Mrs Holt.
 * What they share: they stand where the typing has got to, their muscles are
 * poses and everything soft on them is moved by `physics/`. What they do not
 * share is everything else: each file here has its own numbers (`phys`), its
 * own forces and its own way along the road. Nothing here is ever asked by the
 * game.
 */
import * as THREE from "three";
import { Air } from "../../physics/air";
import type { Limb } from "../../physics/cloth";
import { type Foot, foot, lift, plant } from "../../physics/feet";
import { type Nature, Body as Way } from "../../physics/ways";
import { clamp, smooth } from "../sculpt";
import { Flex, type Make } from "./flex";
import { Hero, type Kind } from "./kind";
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export { clamp, smooth };
export const tau = Math.PI * 2;
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export type Side = "R" | "L";
/** Everything that is not going along the road. */
export type Odd =
	| "leap"
	| "dive"
	| "slide"
	| "swing"
	| "swim"
	| "ride"
	| "balance"
	| "glide"
	| "break";
const ODD: readonly string[] = [
	"leap",
	"dive",
	"slide",
	"swing",
	"swim",
	"ride",
	"balance",
	"glide",
	"break",
];
export interface Paced extends Kind {
	/**
	 * How it goes along the road: one of `physics/ways.ts`, with its own numbers
	 * where it differs. `rise` is only a height to spring from; the pose stands
	 * on the soles.
	 */
	way: Nature;
	/**
	 * How much of it is in front of its middle, metres: so far before a word that
	 * must be seen it stops.
	 */
	nose: number;
	flex: Record<string, Make>;
}
const H = 1 / 60;
const Q0 = new THREE.Quaternion();
const Q1 = new THREE.Quaternion();
const QS = new THREE.Quaternion();
const P0 = V();
const P1 = V();
const P2 = V();
const S0 = V();
const Z = V(0, 0, 1);
const M0 = new THREE.Matrix4();
/**
 * A foot, paw or claw that is put down in the world and stays there until it is
 * lifted.
 */
export class Paw {
	readonly f: Foot = foot();
	/** Where it is, in the body's space. */
	readonly at = V();
	private was = 0;
	private fresh = true;
	/** Landed on this frame. */
	hit = false;
	/** Seconds it has left in the air. */
	left = 0;
	/**
	 * `ph` is where it is in its own step, 0 to 1: on the ground until `duty`.
	 * `x`, `z` is where it stands under the body, halfway through.
	 */
	step(
		h: PacedHero,
		dt: number,
		ph: number,
		duty: number,
		rate: number,
		x: number,
		z: number,
		high: number,
		still: boolean,
	) {
		const f = this.f;
		const o = h.at3;
		const fl = (a: number, b: number) => h.floor(a, b);
		P0.set(x, 0, z).applyQuaternion(h.rot);
		const nx = o.x + P0.x;
		const nz = o.z + P0.z;
		const v = h.v;
		const hx = h.head2.x;
		const hz = h.head2.z;
		this.hit = false;
		if (this.fresh || Math.hypot(f.x - nx, f.z - nz) > 2.4) {
			this.fresh = false;
			f.x = nx;
			f.z = nz;
			f.down = true;
			f.hold = -1;
			f.y = fl(nx, nz);
		}
		if (still) {
			const far = Math.hypot(f.x - nx, f.z - nz);
			if (f.down && far > 0.09) {
				lift(f, nx, nz, 0.2, 0.1);
			} else if (!f.down) {
				f.tx = nx;
				f.tz = nz;
			}
		} else {
			const T = (1 - duty) / rate;
			const on = duty / rate;
			const out = ph >= duty;
			if (out) {
				this.left = ((1 - ph) / (1 - duty)) * T;
				const a = v * (this.left + on * 0.5);
				const tx = nx + hx * a;
				const tz = nz + hz * a;
				if (this.was < duty && f.down) {
					lift(f, tx, tz, T, high);
				} else if (!f.down) {
					f.tx = tx;
					f.tz = tz;
				}
			} else if (!f.down) {
				f.T = Math.min(f.T, 0.09 + f.u * 0.4);
				f.tx = nx + (hx * v * (duty * 0.5 - ph)) / rate;
				f.tz = nz + (hz * v * (duty * 0.5 - ph)) / rate;
			} else if (Math.hypot(f.x - nx, f.z - nz) > v * on * 0.5 + 0.62) {
				lift(f, nx + hx * v * 0.12, nz + hz * v * 0.12, 0.12, high * 0.6);
			}
		}
		this.was = ph;
		this.hit = plant(f, dt, fl);
		this.at.set(f.x - o.x, f.y - o.y, f.z - o.z).applyQuaternion(h.inv);
		return this.at;
	}
	reset() {
		this.fresh = true;
	}
}
export abstract class PacedHero extends Hero<Paced> {
	// ---- what the body knows, in its own metres
	/** Speed, and how fast that is changing. */
	v = 0;
	ax = 0;
	/** Smoothed speed, for things that should not twitch. */
	pace = 0;
	/** 0 standing, 1 on its way. */
	g = 0;
	/** Up and down with the road. */
	vy = 0;
	ay = 0;
	turn = 0;
	climb = 0;
	/** How far it has taken the loss in, 0 to 1. */
	loss = 0;
	/** Origin of the body in the world, divided by its size. */
	readonly at3 = V();
	/** The way it goes, on the ground. */
	readonly head2 = V(1, 0, 0);
	readonly rot = new THREE.Quaternion();
	readonly inv = new THREE.Quaternion();
	/** How far ahead of the typing the body is, and how it got there. */
	readonly tie = { a: 0, v: 0 };
	/**
	 * What carries it, in its own metres: it is late, goes past, bobs and turns
	 * over by what it is.
	 */
	readonly way: Way;
	/** To the side of the letters; and over where it would stand. */
	side = 0;
	over = 0;
	private set_ = false;
	hopT = 9;
	hopFor = 0.5;
	private lastV = 0;
	private lastY: number | null = null;
	private lastYaw = 0;
	private acc = 0;
	private from = V();
	private fromV = V();
	private begun = false;
	private grade = 0;
	/** 0 to 1: how much of the pose is an odd move, and which. */
	away = 0;
	move: Odd = "leap";
	own = 0;
	private keepQ: THREE.Quaternion[] = [];
	private keepP: THREE.Vector3[] = [];
	private keepS: THREE.Vector3[] = [];
	readonly flex: Record<string, Flex> = {};
	readonly air = new Air();
	/** Last key: seconds ago, and letters since the last space. */
	keyT = 9;
	word = 0;
	/** How long the word before was, and how long ago it ended. */
	lastWord = 0;
	wordT = 9;
	streak = 0;
	private wordK = 0;
	/** The noun it last went past. */
	touched = "";
	readonly limbs: Limb[] = [];
	readonly soles: Record<
		string,
		{
			down: boolean;
			load: number;
			at: THREE.Vector3;
			long: number;
			wide: number;
			lift: number;
		}
	> = {};
	/** For the numbers: worst and mean slide of what is down, metres a frame. */
	slip = { most: 0, sum: 0, n: 0 };
	private slipAt = new Map<string, THREE.Vector3>();
	constructor(who: Paced) {
		super(who);
		this.way = new Way({ ...who.way }, (x, z) => this.floor(x, z));
		this.air.speed = 1.2;
	}
	/** After the body is built: its soft parts. */
	protected soften() {
		for (const g of this.who.grids) {
			this.flex[g.name] = new Flex(
				g,
				this.p,
				this.mats,
				this.who.flex[g.name] ?? {},
			);
		}
	}
	/**
	 * How far ahead of the typing it is, in the world: its shadow and its light
	 * go there.
	 */
	get o() {
		return this.tie.a * this.S;
	}
	get stride() {
		return 0;
	}
	hop(seconds = 0.5) {
		this.hopT = 0;
		this.hopFor = seconds;
	}
	stumble() {
		if (this.trip > 0.22) {
			this.trip = 0;
			this.way.miss();
		}
	}
	/** Every key, as it is typed: this is all a body knows of the game. */
	tap(good: boolean, ch = "", streak = 0) {
		this.keyT = 0;
		this.streak = good ? streak : 0;
		if (!good) {
			return;
		}
		this.way.key();
		if (ch === " ") {
			this.way.word(this.wordK);
			this.lastWord = this.wordK;
			this.wordK = 0;
			this.wordT = 0;
		} else {
			this.wordK++;
		}
		this.word = this.wordK;
	}
	protected anew() {
		this.reset();
	}
	reset() {
		for (const f of Object.values(this.flex)) {
			f.reset();
		}
		this.begun = false;
		this.set_ = false;
	}
	private up = 0;
	/** One of its own metres, in the world. */
	private wide = 1;
	/**
	 * How high the slabs lie there, in the world's own measure, from whoever
	 * knows.
	 */
	roadAt: ((x: number, z: number) => number | null) | null = null;
	/**
	 * Height of what it goes over, in the world, in its own metres: the slab that
	 * lies there, and where none does, the way the road goes.
	 */
	floor(x: number, z: number) {
		const g =
			this.at3.y +
			((x - this.at3.x) * this.head2.x + (z - this.at3.z) * this.head2.z) *
				this.grade;
		const S = this.wide;
		const y = this.roadAt?.(x * S, z * S);
		return y === null || y === undefined || Math.abs(y / S - g) > 1.3
			? g
			: y / S;
	}
	/**
	 * Whatever is on its way through the air goes over the slab that is there,
	 * and not through it. A place in the body's space.
	 */
	protected clear(at: THREE.Vector3, r = 0.02) {
		CL.copy(at).applyQuaternion(this.rot).add(this.at3);
		const up = this.floor(CL.x, CL.z) + r - CL.y;
		if (up > 0 && up < 1.4) {
			at.y += up;
		}
		return at;
	}
	/** The same in the body's space. */
	under(x: number) {
		return -x * Math.tan(this.slope);
	}
	/** The way a joint is turned now, against the body. */
	turnOf(n: string, out: THREE.Quaternion) {
		out.identity();
		for (
			let b: THREE.Object3D | null = this.p.b(n);
			b && b !== this.p.mesh;
			b = b.parent
		) {
			out.premultiply(b.quaternion);
		}
		return out;
	}
	/** Where a joint is now, against the body. */
	place(n: string, out: THREE.Vector3) {
		M0.identity();
		for (
			let b: THREE.Object3D | null = this.p.b(n);
			b && b !== this.p.mesh;
			b = b.parent
		) {
			b.updateMatrix();
			M0.premultiply(b.matrix);
		}
		return out.setFromMatrixPosition(M0);
	}
	/**
	 * Turn a joint so that, whatever holds it, it is pitched like this against
	 * the body.
	 */
	level(n: string, pitch: number, yaw = 0, roll = 0) {
		const b = this.p.b(n);
		this.turnOf((b.parent as THREE.Bone).name, Q0).invert();
		Q1.setFromEuler(E0.set(roll, yaw, pitch, "YZX"));
		b.quaternion.copy(Q0).multiply(Q1);
		return this;
	}
	/** The pose for going along the road. */
	protected abstract run(dt: number): void;
	/** The pose for anything else, from nothing. */
	protected abstract odd(m: Odd, b: number, dt: number): void;
	/** What the soft parts want, now that the bones are where they are. */
	protected abstract soft(dt: number): void;
	/** Once a fixed step, before the soft parts move. */
	protected tick(_h: number) {}
	/** When everything is where it will be drawn. */
	protected late(_dt: number) {}
	update(dt: number) {
		const { p } = this;
		this.tick0(dt);
		this.loss += ((this.gone ? 1 : 0) - this.loss) * (1 - Math.exp(-dt * 5));
		this.hopT += dt;
		this.keyT += dt;
		this.wordT += dt;
		const S = this.S;
		p.mesh.updateWorldMatrix(true, false);
		p.mesh.matrixWorld.decompose(P0, this.rot, S0);
		this.inv.copy(this.rot).invert();
		/*
		 * the scene draws whoever rides a third larger than he measures himself:
		 * without that here, whatever he holds on to slides back by a third of
		 * every step
		 */
		this.wide = S0.x || S;
		this.at3.copy(P0).multiplyScalar(1 / this.wide);
		P1.set(-1, 0, 0).applyQuaternion(this.rot);
		P2.set(-1, Math.tan(this.slope), 0).applyQuaternion(this.rot);
		this.head2.set(P1.x, 0, P1.z).normalize();
		this.grade = clamp(P2.y / Math.max(0.2, Math.hypot(P2.x, P2.z)), -1.6, 1.6);
		// how it is being moved. The typing comes in jerks, and a body with mass is
		// what makes them good to look at
		this.v = this.speed / S;
		const a = dt > 0 ? clamp((this.v - this.lastV) / dt, -60, 60) : 0;
		this.lastV = this.v;
		this.ax += (a - this.ax) * (1 - Math.exp(-dt * 12));
		this.pace += (this.v - this.pace) * (1 - Math.exp(-dt * 2.6));
		this.g +=
			((this.v > 0.35 ? 1 : 0) - this.g) *
			(1 - Math.exp(-dt * (this.v > 0.35 ? 14 : 6)));
		this.climb +=
			((this.mode === "climb" ? 1 : 0) - this.climb) * (1 - Math.exp(-dt * 7));
		const y = this.at3.y;
		if (this.lastY === null || Math.abs(y - this.lastY) > 3) {
			this.lastY = y;
		}
		const vy = dt > 0 ? clamp((y - this.lastY) / dt, -14, 14) : 0;
		const was = this.vy;
		this.vy += (vy - this.vy) * (1 - Math.exp(-dt * 14));
		this.ay = dt > 0 ? clamp((this.vy - was) / dt, -60, 60) : 0;
		this.lastY = y;
		const yaw = Math.atan2(-this.head2.z, this.head2.x);
		const dy = Math.atan2(
			Math.sin(yaw - this.lastYaw),
			Math.cos(yaw - this.lastYaw),
		);
		this.lastYaw = yaw;
		this.turn +=
			((dt > 0 ? clamp(dy / dt, -4, 4) : 0) - this.turn) *
			(1 - Math.exp(-dt * 8));
		this.steer(dt);
		this.goes(dt);
		p.zero();
		this.run(dt);
		// anything that is not the road: from where running has it, over into it,
		// and back
		const odd = ODD.includes(this.mode) ? (this.mode as Odd) : null;
		if (odd && odd !== this.move && this.away < 0.06) {
			this.move = odd;
		}
		const into = odd && odd === this.move ? 1 : 0;
		this.away += (into - this.away) * (1 - Math.exp(-dt * (into ? 9 : 7)));
		this.own = (this.own + dt * 0.62) % 1;
		const mv = this.away < 0.004 ? 0 : this.away;
		if (mv) {
			if (!this.keepQ.length) {
				for (let i = 0; i < this.order.length; i++) {
					this.keepQ.push(new THREE.Quaternion());
					this.keepP.push(V());
					this.keepS.push(V());
				}
			}
			this.order.forEach(({ b }, i) => {
				this.keepQ[i].copy(b.quaternion);
				this.keepP[i].copy(b.position);
				this.keepS[i].copy(b.scale);
			});
			p.zero();
			this.odd(this.move, this.beat ?? this.own, dt);
			const e = mv * mv * (3 - 2 * mv);
			this.order.forEach(({ b }, i) => {
				b.quaternion.slerpQuaternions(this.keepQ[i], QS.copy(b.quaternion), e);
				b.position.lerpVectors(this.keepP[i], P1.copy(b.position), e);
				b.scale.lerpVectors(this.keepS[i], P1.copy(b.scale), e);
			});
		}
		{
			/*
			 * whatever pose the way asks for, nobody hangs with a foot through the
			 * slab under it: the whole body goes up, as one that is standing on
			 * something does
			 */
			let up = 0;
			if (mv > 0.05 && this.move !== "swim" && this.move !== "dive") {
				for (const { n } of this.standing) {
					if (n.includes(".")) {
						continue;
					}
					this.place(n, P2);
					const y = (this.p.at(n) as unknown as THREE.Vector3).y;
					if (y < 0.35) {
						P2.y -= y;
					}
					CL.copy(P2).applyQuaternion(this.rot).add(this.at3);
					const d = this.floor(CL.x, CL.z) + 0.02 - CL.y;
					if (d < 1.3) {
						up = Math.max(up, d);
					}
				}
			}
			this.up +=
				(up * smooth(0.05, 0.5, mv) - this.up) *
				(1 - Math.exp(-dt * (up > this.up ? 45 : 9)));
			if (this.up > 0.002) {
				p.m("root", 0, this.up, 0);
			}
		}
		this.joined();
		this.soft(dt);
		this.move3(dt);
		if (this.has("bare")) {
			p.b("bare").scale.setScalar(this.gone ? 1 : 0.0001);
		}
		this.late(dt);
		this.measure();
	}
	private sceneOf: THREE.Scene | null = null;
	private darkness = 0;
	/** 0 a bright day, 1 night, from the colour of the air it is in. */
	protected dark(dt: number) {
		if (!this.sceneOf) {
			let o: THREE.Object3D | null = this.root;
			while (o && !(o as THREE.Scene).isScene) {
				o = o.parent;
			}
			this.sceneOf = o as THREE.Scene | null;
			if (!o) {
				return 0;
			}
		}
		const c = (this.sceneOf?.fog as THREE.Fog | null)?.color;
		const to = c ? 1 - smooth(0.1, 0.42, c.r * 0.3 + c.g * 0.6 + c.b * 0.1) : 0;
		this.darkness += (to - this.darkness) * (1 - Math.exp(-dt * 2));
		return this.darkness;
	}
	/** What this one asks of the body that carries it, before each step. */
	protected steer(_dt: number) {}
	/**
	 * Where the letters are for it, and how fast they go. Most follow them as
	 * they are.
	 */
	protected aim(out: { x: number; y: number; z: number; v: number }) {
		out.x = this.at3.x;
		out.y = this.at3.y;
		out.z = this.at3.z;
		out.v = this.v;
	}
	/** How far past the typing it may go just now. The scene says so. */
	room = 0.9;
	private short = 0;
	private there: Record<string, boolean> = {};
	/**
	 * The end of a soft arm takes hold of a place (`to`, in the body's space; it
	 * is used up). It is never simply there: the last of the way it is thrown, at
	 * 13 metres a second, and only then does it hold. True when it does.
	 */
	protected take(
		n: string,
		i: number,
		to: THREE.Vector3,
		down: boolean,
		dt: number,
	) {
		const f = this.flex[n];
		f.grip(i, down);
		if (!down) {
			this.there[n] = false;
			return false;
		}
		to.applyQuaternion(this.rot);
		TK.fromArray(f.pts.p, i * 3).sub(to);
		const l = TK.length();
		const step = 13 * dt;
		if (l <= step) {
			this.there[n] = true;
		} else if (!this.there[n]) {
			to.addScaledVector(TK, 1 - step / l);
		}
		to.toArray(f.pts.hold, i * 3);
		return this.there[n];
	}
	private goes(dt: number) {
		const w = this.way;
		const o = this.at3;
		const h = this.head2;
		if (
			!this.set_ ||
			Math.hypot(w.x - o.x, w.z - o.z) > 4 ||
			Math.abs(w.y - o.y) > 5
		) {
			this.set_ = true;
			w.at(o.x, o.y, o.z);
			w.vx = h.x * this.v;
			w.vz = h.z * this.v;
			w.vy = 0;
		}
		w.slope = this.grade;
		this.aim(AIM);
		/*
		 * where words begin that must be seen it stops short, nose and all, and it
		 * sees that coming: it brakes as hard as it has to and no harder
		 */
		this.short +=
			((this.room < 0.1 ? this.who.nose : 0) - this.short) *
			(1 - Math.exp(-dt * 7));
		AIM.x -= h.x * this.short;
		AIM.z -= h.z * this.short;
		{
			const left = this.room / this.S - this.short + 0.1 + this.tie.a * -1;
			const u = w.vx * h.x + w.vz * h.z;
			const to = Math.min(this.v, this.pace);
			if (u > to && dt > 0) {
				const need = left > 0.03 ? (u * u - to * to) / (2 * left) : 90;
				if (need > 9) {
					const q = Math.min(need, 70) * dt;
					const k = Math.max(to, u - q) - u;
					w.vx += h.x * k;
					w.vz += h.z * k;
				}
			}
		}
		w.follow(AIM.x, AIM.y, AIM.z, h.x, h.z, AIM.v);
		w.step(dt, this.air);
		P0.set(w.x - o.x, 0, w.z - o.z).applyQuaternion(this.inv);
		this.tie.a = -P0.x;
		this.side = P0.z;
		this.tie.v = w.vx * h.x + w.vz * h.z - this.v;
		this.over = w.y - this.floor(w.x, w.z) - w.is.rise;
	}
	has(n: string) {
		return this.p.has(n);
	}
	/** The solver, in steps of a sixtieth whatever the screen does. */
	private move3(dt: number) {
		const all = Object.values(this.flex);
		const o = this.at3;
		if (!this.begun || this.from.distanceTo(o) > 3) {
			this.begun = true;
			this.from.copy(o);
			this.fromV.set(0, 0, 0);
			this.acc = 0;
			for (const f of all) {
				f.reset();
			}
			for (const f of all) {
				f.step(H, this.rot, o.x, o.y, o.z, 0, 0, 0, null);
			}
		}
		if (dt > 0) {
			this.fromV.lerp(
				P0.subVectors(o, this.from)
					.multiplyScalar(1 / Math.max(dt, 1e-3))
					.clampLength(0, 25),
				0.6,
			);
			this.acc += Math.min(dt, 0.1);
			const n = Math.floor(this.acc / H + 1e-6);
			this.acc = Math.max(0, this.acc - n * H);
			for (let i = 0; i < n; i++) {
				P1.lerpVectors(this.from, o, (i + 1) / n);
				const { x, y, z } = P1;
				this.air.step(H);
				this.tick(H);
				for (const f of all) {
					f.step(
						H,
						this.rot,
						x,
						y,
						z,
						this.fromV.x,
						this.fromV.y,
						this.fromV.z,
						this.air,
					);
				}
			}
			this.from.copy(o);
		}
		this.hat.getWorldPosition(P2);
		P2.setFromMatrixPosition(this.mats.get("hat") as THREE.Matrix4);
		for (const f of all) {
			f.lay(this.inv, this.gone, P2);
		}
	}
	/**
	 * Say that this joint is standing on the ground now: how far it moves until
	 * next time is slide.
	 */
	protected standing: { n: string; on: boolean }[] = [];
	private measure() {
		if (!this.standing.length) {
			return;
		}
		this.p.mesh.updateMatrixWorld(true);
		for (const { n, on } of this.standing) {
			const was = this.slipAt.get(n);
			const b = this.p.b(n);
			if (on) {
				b.getWorldPosition(P0);
				if (was && this.v > 1) {
					const d = Math.hypot(was.x - P0.x, was.z - P0.z);
					this.slip.most = Math.max(this.slip.most, d);
					this.slip.sum += d;
					this.slip.n++;
				}
				if (was) {
					was.copy(P0);
				} else {
					this.slipAt.set(n, P0.clone());
				}
			} else {
				this.slipAt.delete(n);
			}
		}
	}
}
const E0 = new THREE.Euler();
const AIM = { x: 0, y: 0, z: 0, v: 0 };
void Z;
const TK = V();
const CL = V();
