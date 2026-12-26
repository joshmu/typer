// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Bodies that are pulled along: Vellum, Toll, Pavane, Nobody. The game says
 * where on the road he should be; he is a body with a mass that is pulled there
 * by his own means, in fixed small steps, and may be late, early, high or
 * sideways. Nothing here is asked by the rules and no key waits for it. x is
 * along the road, y up, z towards the reader, all from the spot the typing has
 * reached.
 */
import * as THREE from "three";
import { Drape } from "../cloth";
import { clamp, smooth } from "../sculpt";
import { Hero, type Kind, type Mode } from "./kind";
import { Threads, V } from "./parts";
export interface Pulled extends Kind {
	/**
	 * Kept clear of cloth: from, to, how thick at each. The first five are legs,
	 * then two arms.
	 */
	limbs: [string, string, number, number][];
}
/** Numbers of a stance: anything that can be halfway between two of itself. */
export type Stance = Record<string, number[]>;
const blend = (a: Stance, b: Stance, k: number, out: Stance) => {
	for (const n in b) {
		const p = a[n] ?? b[n];
		const q = b[n];
		const o = (out[n] ??= [...q]);
		for (let i = 0; i < q.length; i++) {
			o[i] = p[i] + (q[i] - p[i]) * k;
		}
	}
	return out;
};

export abstract class PulledHero extends Hero<Pulled> {
	readonly drapes: Drape[];
	readonly limbs: {
		a: THREE.Vector3;
		b: THREE.Vector3;
		ra: number;
		rb: number;
	}[];
	readonly threads: Threads;
	/**
	 * How far he may run on past where the typing is, before words begin that
	 * must be seen.
	 */
	room = 0.9;
	private wall = 2.2;
	/**
	 * Height of the road that far ahead of him (or behind), in the world. Without
	 * it the road is level.
	 */
	land: ((ahead: number) => number) | null = null;
	/**
	 * Told what he does to the world: `hot` sparks, a `stamp` on the road,
	 * `dust`.
	 */
	spark: (at: THREE.Vector3, v: THREE.Vector3, n: number, hue: number) => void =
		() => {};
	stamp: (at: THREE.Vector3, n: number) => void = () => {};
	// ---- the body, in metres and seconds of the world. `o` is how far ahead of
	// the typing he is, `u` how fast he is really going
	o = 0;
	u = 0;
	y = 0;
	vy = 0;
	z = 0;
	vz = 0;
	pitch = 0;
	pitchV = 0;
	roll = 0;
	rollV = 0;
	yaw = 0;
	/** What the road under the typing does: its speed, its turning, its push. */
	vt = 0;
	turn = 0;
	acc = 0;
	/**
	 * The hands go in jerks, a letter at a time; no body does. This is where the
	 * typing is heading, evened out: how far ahead of it, how fast, how fast over
	 * the last half second, and how that changes. Bodies follow this.
	 */
	g = 0;
	gv = 0;
	pace = 0;
	ga = 0;
	/** Pull of everything on him this step, for what hangs from him. */
	ax = 0;
	ay = 0;
	az = 0;
	under = 0;
	tilt = 0;
	/**
	 * Keys a second, eased; how long since the last; good ones in a row; and what
	 * clean typing has built up, 0 to 1.
	 */
	rate = 0;
	quiet = 9;
	streak = 0;
	flow = 0;
	protected words = 0;
	private last = V(0, NaN, 0);
	private lastYaw = 0;
	protected readonly now: Stance = {};
	private from: Stance = {};
	private mixT = 9;
	private mixM: Mode = "run";
	protected stride_ = 0;
	protected air = V();
	private grav = V(0, -1, 0);
	/** Root to body and back, and body to world. */
	protected readonly inn = new THREE.Matrix4();
	protected readonly world = new THREE.Matrix4();
	protected fwd = V(1, 0, 0);
	constructor(who: Pulled, lines = 48) {
		super(who);
		this.p.mesh.rotation.order = "YZX";
		this.limbs = who.limbs.map(([, , ra, rb]) => ({ a: V(), b: V(), ra, rb }));
		this.drapes = who.grids.map(
			(q) => new Drape(q, this.p, this.mats, this.limbs),
		);
		this.threads = new Threads(lines + 64);
		/* drawn in the world, whoever carries it */
		this.threads.mesh.matrixAutoUpdate = false;
		this.root.add(this.threads.mesh);
	}
	get stride() {
		return this.stride_;
	}
	hop(_s?: number) {
		this.vy += 2.2;
	}
	stumble() {
		if (this.trip > 0.22) {
			this.trip = 0;
			this.streak = 0;
			this.flow *= 0.25;
			this.err();
		}
	}
	/** A key, as it is pressed. */
	tap(good: boolean, ch: string) {
		this.rate += 0.9;
		this.quiet = 0;
		if (!good) {
			return;
		}
		this.streak++;
		this.flow = Math.min(1, this.flow + 0.012);
		if (ch === " ") {
			this.words++;
			this.word();
		}
		this.key();
	}
	/** A mistake, a word done, a letter done: a push, and nothing more. */
	protected err() {}
	protected word() {}
	protected key() {}
	protected anew() {
		this.last.y = NaN;
		for (const d of this.drapes) {
			d.reset();
		}
	}
	/**
	 * Everything he is, `h` seconds later. Set u, vy, vz and the turns; place
	 * follows.
	 */
	protected abstract sim(h: number): void;
	/** Where his joints are. */
	protected abstract pose(dt: number): void;
	/** How he holds himself in a way of travelling. */
	protected abstract stance(m: Mode): Stance;
	/** Lines and lights, once he stands. */
	protected after(_dt: number) {}
	protected begin() {}
	/** How far ahead he is of where he should be. */
	get e() {
		return this.o - this.g - this.fore;
	}
	/**
	 * He keeps this far ahead of the last letter typed, so that whatever trails
	 * behind him still reaches the next one. Before words that must be seen he
	 * gives it up.
	 */
	protected fore = 0;
	protected ahead = 1.8;
	/** How high the typing is, in the world. */
	private high = 0;
	/** Height of the road, from the typing's own, that far ahead. */
	floor(ahead: number) {
		return this.land
			? this.land(ahead) - this.high
			: ahead * Math.tan(this.slope);
	}
	/** Blend of how he held himself and how he does now. */
	protected hold(dt: number) {
		if (this.mode !== this.mixM) {
			this.from = {};
			for (const n in this.now) {
				this.from[n] = [...this.now[n]];
			}
			this.mixM = this.mode;
			this.mixT = 0;
		}
		this.mixT += dt;
		return blend(
			this.from,
			this.stance(this.mode),
			smooth(0, 0.34, this.mixT),
			this.now,
		);
	}
	update(dt: number) {
		const { p, root } = this;
		this.tick0(dt);
		this.quiet += dt;
		this.rate *= Math.exp(-dt * 0.9);
		if (this.quiet > 0.7) {
			this.flow = Math.max(0, this.flow - dt * 0.35);
		}
		const S = this.S;
		root.updateWorldMatrix(true, false);
		const e = root.matrixWorld.elements;
		/*
		 * in his own metres, which the scene draws a third larger: measured in the
		 * world's, whatever foot or pole he stands on would slide back by a third
		 * of every step
		 */
		const l = Math.hypot(e[0], e[2]) || 1;
		const x = e[12] / l;
		const y = e[13] / l;
		const z = e[14] / l;
		this.high = e[13];
		this.fwd.set(e[0] / l, 0, e[2] / l);
		const yaw = Math.atan2(-e[2], e[0]);
		if (
			Number.isNaN(this.last.y) ||
			Math.hypot(x - this.last.x, z - this.last.z) > 3.5
		) {
			this.o =
				this.z =
				this.vz =
				this.vy =
				this.pitch =
				this.roll =
				this.pitchV =
				this.rollV =
					0;
			this.u = this.vt = this.g = this.gv = this.pace = this.ga = 0;
			this.last.set(x, y, z);
			this.lastYaw = yaw;
			this.y = y;
			for (const d of this.drapes) {
				d.reset();
			}
			this.begin();
		}
		if (dt > 0) {
			const ax =
				(x - this.last.x) * this.fwd.x + (z - this.last.z) * this.fwd.z;
			const dy = y - this.last.y;
			let dw = yaw - this.lastYaw;
			if (dw > Math.PI) {
				dw -= 6.28319;
			}
			if (dw < -Math.PI) {
				dw += 6.28319;
			}
			const v = ax / dt;
			this.acc += ((v - this.vt) / dt - this.acc) * (1 - Math.exp(-dt * 9));
			this.turn += (dw / dt - this.turn) * (1 - Math.exp(-dt * 7));
			this.vt = v;
			const y0 = this.last.y;
			this.last.set(x, y, z);
			this.lastYaw = yaw;
			const n = Math.max(1, Math.ceil(dt * 240 - 1e-6));
			const h = dt / n;
			const u0 = this.u;
			const w0 = this.vy;
			const q0 = this.vz;
			const rise = dy / n;
			void y0;
			this.tilt = clamp((this.floor(0.4) - this.floor(-0.4)) / 0.8, -1.6, 1.6);
			for (let i = 0; i < n; i++) {
				/* the road under him, for this small step */
				this.under = y - dy + rise * (i + 1) + this.floor(this.o);
				this.o -= v * h;
				this.pace += (v - this.pace) * (1 - Math.exp(-h * 3.2));
				this.g -= v * h;
				const ga = -this.g * 36 + 12 * (this.pace - this.gv);
				this.gv += ga * h;
				this.g = clamp(this.g + this.gv * h, -1.0, 0.8);
				this.ga += (ga - this.ga) * (1 - Math.exp(-h * 12));
				this.sim(h);
				this.o += this.u * h;
				this.y += this.vy * h;
				this.z += this.vz * h;
				/*
				 * words that must be seen begin here: whatever he brakes with, he
				 * brakes as hard as he can
				 */
				const past = this.o - this.room;
				if (past > 0) {
					this.u +=
						clamp(-70 * past - 13 * (this.u - Math.min(this.gv, 1)), -46, 10) *
						h;
					if (past > 0.75) {
						this.o = this.room + 0.75;
						this.u = Math.min(this.u, v);
					}
				}
				/*
				 * never so far behind that the reader loses him; on a steep place less
				 */
				this.fore +=
					((this.room > 0.6
						? this.ahead * (1 - 0.5 * smooth(0.2, 0.5, this.quiet))
						: 0) -
						this.fore) *
					(1 - Math.exp(-h * (this.room > 0.6 ? 14 : 5)));
				const last =
					-0.25 + this.fore + 0.5 * smooth(0.25, 0.9, Math.abs(this.tilt));
				if (this.o < last) {
					this.u +=
						(-90 * (this.o - last) + 9 * Math.max(0, this.gv - this.u)) * h;
					if (this.o < last - 0.3) {
						this.o = last - 0.3;
					}
				}
			}
			const f = 1 - Math.exp(-dt * 20);
			this.ax += ((this.u - u0) / dt - this.ax) * f;
			this.ay += ((this.vy - w0) / dt - this.ay) * f;
			this.az += ((this.vz - q0) / dt + this.u * this.turn - this.az) * f;
		}
		p.zero();
		this.hold(dt);
		this.put();
		this.pose(dt);
		if (!this.gone) {
			p.b("bare").scale.setScalar(0.0001);
		}
		this.joined();
		this.who.limbs.forEach(([a, b], i) => {
			this.limbs[i].a.setFromMatrixPosition(this.mats.get(a) as THREE.Matrix4);
			this.limbs[i].b.setFromMatrixPosition(this.mats.get(b) as THREE.Matrix4);
		});
		if (dt > 0 && this.drapes.length) {
			/* cloth is let go of further than he is, but not over words that wait */
			this.wall +=
				((this.room > 0.6 ? 2.2 : this.room + 0.45 - this.o) - this.wall) *
				(1 - Math.exp(-dt * 10));
			Q1.copy(p.mesh.quaternion).invert();
			this.grav.set(0, -1, 0).applyQuaternion(Q1);
			this.air
				.set(
					(-Math.max(0, this.u) / S) * 1.1 -
						0.9 -
						0.4 * Math.sin(this.t * 0.9) -
						this.blast * 14,
					-clamp(this.vy / S, -9, 9) * 0.8,
					0.5 * Math.sin(this.t * 0.7) - this.vz,
				)
				.applyQuaternion(Q1);
			P.setFromMatrixPosition(this.mats.get("hat") as THREE.Matrix4);
			for (const d of this.drapes) {
				d.floor = (this.under - this.y) / S + 0.03;
				d.front = this.wall > 2.1 ? -99 : -this.wall / S;
				if (this.mode === "swim") {
					this.grav.multiplyScalar(0.2);
					this.air.multiplyScalar(0.35);
				}
				if (!d.held) {
					d.follow(dt, this.t, this.air, this.grav);
				}
				d.lay(this.gone, P);
			}
		}
		p.mesh.updateMatrixWorld(true);
		this.threads.begin();
		this.after(dt);
		this.burn(dt);
		this.threads.end();
	}
	private filings = { n: 0, a: new Float32Array(64 * 9) };
	private seed = 1;
	private chance() {
		this.seed = (this.seed * 16807) % 2147483647;
		return this.seed / 2147483647;
	}
	/**
	 * Filings that burn: thin, fast, gone in a third of a second. They fall, and
	 * skip once on the road.
	 */
	protected fire(at: THREE.Vector3, v: THREE.Vector3, n: number, wide = 1) {
		const { a } = this.filings;
		for (let i = 0; i < n; i++) {
			const o = (this.filings.n++ % 64) * 9;
			const q = 0.45 + this.chance() * 0.9;
			a[o] = at.x;
			a[o + 1] = at.y + 0.01;
			a[o + 2] = at.z;
			a[o + 3] = v.x * q + (this.chance() - 0.5) * wide;
			a[o + 4] = v.y * (0.3 + this.chance() * 1.1);
			a[o + 5] = v.z * q + (this.chance() - 0.5) * 1.6 * wide;
			a[o + 6] = a[o + 7] = 0.16 + this.chance() * 0.3;
			a[o + 8] = at.y;
		}
	}
	private burn(dt: number) {
		const { a } = this.filings;
		for (let o = 0; o < a.length; o += 9) {
			if (a[o + 6] <= 0) {
				continue;
			}
			a[o + 6] -= dt;
			a[o + 4] -= 9.8 * dt;
			a[o] += a[o + 3] * dt;
			a[o + 1] += a[o + 4] * dt;
			a[o + 2] += a[o + 5] * dt;
			if (a[o + 1] < a[o + 8] && a[o + 4] < 0) {
				a[o + 1] = a[o + 8];
				a[o + 4] *= -0.4;
				a[o + 3] *= 0.7;
				a[o + 5] *= 0.7;
			}
			const k = clamp(a[o + 6] / a[o + 7]);
			if (k <= 0) {
				continue;
			}
			const l = 0.026;
			this.threads.line(
				a[o],
				a[o + 1],
				a[o + 2],
				a[o] - a[o + 3] * l,
				a[o + 1] - a[o + 4] * l,
				a[o + 2] - a[o + 5] * l,
				0.016 * (0.4 + 0.6 * k),
				0.003,
				k > 0.72 ? 0xfff0c0 : k > 0.35 ? 0xffa83c : 0xe0561a,
				Math.min(1, k * 2.2),
			);
		}
	}
	/** Put the whole of him where the physics has him. */
	protected put(dy = 0) {
		const m = this.p.mesh;
		m.position.set(this.o, this.y - this.last.y + dy, this.z);
		m.rotation.set(-this.roll, Math.PI + this.yaw, this.pitch);
		m.updateMatrix();
		this.inn.copy(m.matrix).invert();
		this.world.copy(this.root.matrixWorld).multiply(m.matrix);
	}
	/**
	 * A place on the road, `x` ahead of him, `y` over the road there and `z` to
	 * the reader's side, in his own space.
	 */
	protected foot(x: number, y: number, z: number, out: THREE.Vector3) {
		const S = this.S;
		const f = this.floor(this.o + x * S);
		return out
			.set(this.o + x * S, f + y * S, this.z + z * S)
			.applyMatrix4(this.inn);
	}
	/** A place in his own space, in the world. */
	out(n: string, x: number, y: number, z: number, o: THREE.Vector3) {
		return this.p.b(n).localToWorld(o.set(x, y, z));
	}
	/** A spring with a damper, one small step. */
	protected spring(
		x: number,
		v: number,
		to: number,
		hz: number,
		damp: number,
		h: number,
	) {
		const w = hz * 6.283;
		return v + ((to - x) * w * w - 2 * damp * w * v) * h;
	}
	/**
	 * Turn a joint so that, whatever it hangs from, it faces as the road does:
	 * `pitch`, `yaw`, `roll`.
	 */
	protected level(n: string, pitch: number, yaw = 0, roll = 0) {
		const b = this.p.b(n);
		Q1.identity();
		for (let o = b.parent; o && o !== this.p.mesh; o = o.parent) {
			Q1.premultiply((o as THREE.Object3D).quaternion);
		}
		Q1.premultiply(this.p.mesh.quaternion).invert();
		E.set(roll, Math.PI + yaw, pitch, "YZX");
		b.quaternion.copy(Q1).multiply(Q2.setFromEuler(E));
	}
	/** Turn a joint as another is turned, and then by `q`. */
	protected like(n: string, as: string, q: THREE.Quaternion) {
		const b = this.p.b(n);
		const all = (o: THREE.Object3D | null, out: THREE.Quaternion) => {
			out.identity();
			for (; o && o !== this.p.mesh; o = o.parent) {
				out.premultiply(o.quaternion);
			}
			return out;
		};
		all(b.parent, Q1).invert();
		all(this.p.b(as), Q2);
		b.quaternion.copy(Q1).multiply(Q2).multiply(q);
	}
	dispose() {
		this.threads.dispose();
		super.dispose();
	}
}
const Q1 = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const E = new THREE.Euler();
const P = V();

export { clamp, type Mode, smooth, V };
