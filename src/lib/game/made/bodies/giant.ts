// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What every big thing does alike: it is told a state, takes its size from it,
 * stands on soles that stay where they are put, and its long parts follow late
 * and stop hard. A new character is one file with a `model()` and a `pose()`.
 */
import * as THREE from "three";
import type { Act, Body, State } from "../../contract";
import { heavyMaterial, newSkin, type Skin } from "./heavy";
import { clamp, type Joint, type P3, Puppet, smooth } from "./sculpt";
import { type Nature, stateUniforms, Wear, type Weights } from "./states";

/**
 * Where the road may run past somebody, in his own measure: how far towards the
 * reader; how high, front to back, or nothing to stay on the ground; and how
 * far along he is through.
 */
export interface Lane {
	z: number;
	up?: [number, number][];
	done: number;
}
/** What the stage may ask of anything big. */
export interface Heavy extends Body {
	set(s: State, snap?: boolean, said?: keyof State): void;
	readonly wear: Wear;
	/** How far the ground goes down under it, and how wide. */
	readonly sink: { deep: number; wide: number };
	prey: THREE.Vector3 | null;
	stamp: (n: number, x: number, z: number) => void;
	play: (n: number) => void;
	readonly drawn: number;
	/**
	 * Drawn size at which it stops being a thing by the road and is the country.
	 */
	readonly vastAt: number;
	/**
	 * How much further from the road it has to stand just now, for something it
	 * holds out.
	 */
	readonly reaching?: number;
	/**
	 * Its own way of being passed: under a hand, up a blade. Without one the road
	 * goes the way it goes round everybody.
	 */
	lane?(how: string, s: State): (Lane & { k: number; deep: number }) | null;
}
export const dress = (p: Puppet, skin: Skin, n: Nature) =>
	new Wear(
		p,
		skin,
		n,
		(u, plain) => heavyMaterial(u as Skin, plain),
		() => ({
			...newSkin(),
			...stateUniforms(),
			/* what he wears is looked at as he is */
			uShow: skin.uShow,
		}),
	);

interface Follow {
	a: THREE.Vector3;
	v: THREE.Vector3;
	to: THREE.Vector3;
	k: number;
	c: number;
}
const L = new THREE.Vector3();
export abstract class Giant implements Heavy {
	readonly root = new THREE.Group();
	readonly skin = newSkin();
	wear!: Wear;
	protected p: Puppet;
	private hang = new Map<string, Follow>();
	protected s: State;
	protected k: number;
	private from: number;
	private to: number;
	protected grow = 9;
	protected act_ = "";
	protected at = 9;
	/** Its own clock: big things live slowly, frozen ones not at all. */
	protected t: number;
	protected since: Record<string, number> = {};
	readonly sink = { deep: 0, wide: 1 };
	prey: THREE.Vector3 | null = null;
	stamp: Heavy["stamp"] = () => {};
	play: Heavy["play"] = () => {};
	private stamped = 0;
	/** For those who sleep by nature: 0 asleep, 1 woken. Eased. */
	protected up = 0;
	/** Where it looks: across, and up. */
	protected look = new THREE.Vector2();
	protected goal: State;
	/** @param sizes how large it is drawn at size -2 to 3 */
	constructor(
		joints: Joint[],
		geo: THREE.BufferGeometry,
		readonly nature: Nature,
		private sizes: number[],
		readonly tall: number,
		readonly bounds: { width: number; height: number; depth: number },
	) {
		this.p = new Puppet(joints, geo, heavyMaterial(this.skin));
		this.root.add(this.p.mesh);
		this.s = { ...nature.state };
		this.goal = this.s;
		this.k = this.from = this.to = this.drawnAt(this.s.size);
		this.t = nature.noun.length * 1.7;
	}
	/** While it stands for something to be made on it, ice or paper. */
	protected making = false;
	/** Last thing in every constructor. */
	protected ready() {
		this.wear = dress(this.p, this.skin, this.nature);
		this.wear.make(() => {
			this.p.zero();
			this.making = true;
			this.pose(this.wear.w, 0, 1);
			this.making = false;
			this.settle(1, true);
		});
	}
	private drawnAt(size: number) {
		const i = clamp(size + 2, 0, 5);
		const a = Math.floor(i);
		const z = this.sizes;
		return z[a] + ((z[a + 1] ?? z[a]) - z[a]) * (i - a);
	}
	get drawn() {
		return this.k;
	}
	get vastAt() {
		return this.sizes[4] * 0.45;
	}
	path() {
		return null;
	}
	/**
	 * Somebody is coming past by the way it offered: 1 until he is through, then
	 * 2.
	 */
	protected passing: 0 | 1 | 2 = 0;
	/** Seconds since either. */
	protected passed = 0;
	private through = 0;
	/** Where he is, in its own measure. */
	protected readonly him = new THREE.Vector3(99, 0, 0);
	/** What it offers. */
	protected way(_how: string, _s: State): Lane | null {
		return null;
	}
	lane(how: string, s: State) {
		const l = this.way(how, s);
		if (!l) {
			return null;
		}
		this.passing = 1;
		this.passed = 0;
		this.through = l.done;
		const k = this.drawnAt(s.size);
		return { ...l, k, deep: k >= this.vastAt ? k * this.tall * 0.26 : 0 };
	}
	/** Told to be tiny when it could not be smaller: it manages a little. */
	private least = 1;
	set(s: State, snap?: boolean, said?: keyof State) {
		if (s.size !== this.s.size) {
			this.least = 1;
		} else if (said === "size" && s.size <= -2) {
			this.least = 0.6;
		}
		const to = this.drawnAt(s.size) * this.least;
		if (snap) {
			this.k = this.from = this.to = to;
			this.grow = 9;
		} else if (Math.abs(to - this.to) > 0.01) {
			this.from = this.k;
			this.to = to;
			this.grow = 0;
			this.stamped = 0;
		}
		for (const a of ["noise", "heart", "heat", "body", "water"] as const) {
			if (s[a] !== this.s[a] || said === a) {
				this.since[a] = snap ? 9 : 0;
			}
		}
		this.s = { ...s };
		this.wear.set(s, snap, said);
		if (snap) {
			this.still = 0;
			this.up =
				s.noise > this.nature.state.noise || this.nature.state.noise >= 0
					? 1
					: 0;
			for (let i = 0; i < 3; i++) {
				this.update(0);
			}
			this.hang.forEach((f) => {
				f.a.copy(f.to);
				f.v.set(0, 0, 0);
			});
			this.update(0);
		}
	}
	private still = 0;
	/**
	 * It takes over from another of its kind: in the same moment of its life,
	 * with every joint where the other had it.
	 */
	like(o: this) {
		this.t = o.t;
		this.up = o.up;
		this.act_ = o.act_;
		this.at = o.at;
		this.look.copy(o.look);
		for (const [n, f] of o.hang) {
			const g = this.hang.get(n);
			if (g) {
				g.a.copy(f.a);
				g.v.copy(f.v);
			}
		}
	}
	act(what: Act) {
		this.act_ = what;
		this.at = 0;
	}
	/**
	 * Ask a joint to turn. It gets there late, goes a little past and comes back,
	 * by how stiff the chain it is in is.
	 */
	protected turn(n: string, x: number, y: number, z: number) {
		let f = this.hang.get(n);
		if (!f) {
			const c = this.nature.chains.find((q) => q.joints.includes(n));
			const i = c ? c.joints.indexOf(n) : 0;
			const k = (c?.stiff ?? 140) * 0.86 ** i;
			f = {
				a: new THREE.Vector3(x, y, z),
				v: new THREE.Vector3(),
				to: new THREE.Vector3(),
				k,
				c: 2 * Math.sqrt(k) * (c?.damp ?? 0.8),
			};
			this.hang.set(n, f);
		}
		f.to.set(x, y, z);
		return this;
	}
	/** A knock to a joint, radians a second. */
	protected knock(n: string, x: number, y: number, z: number) {
		this.hang.get(n)?.v.add(L.set(x, y, z));
	}
	private settle(dt: number, snap: boolean) {
		const n = snap ? 0 : Math.max(1, Math.ceil(dt / 0.009));
		for (const [name, f] of this.hang) {
			if (snap) {
				f.a.copy(f.to);
				f.v.set(0, 0, 0);
			}
			for (let i = 0; i < n; i++) {
				const h = dt / n;
				f.v.x += ((f.to.x - f.a.x) * f.k - f.v.x * f.c) * h;
				f.v.y += ((f.to.y - f.a.y) * f.k - f.v.y * f.c) * h;
				f.v.z += ((f.to.z - f.a.z) * f.k - f.v.z * f.c) * h;
				f.a.addScaledVector(f.v, h);
			}
			this.p.r(name, f.a.x, f.a.y, f.a.z);
		}
		this.after();
	}
	/** For each joint, the points on it that could touch the ground first. */
	private reach: { b: THREE.Bone; at: THREE.Vector3[] }[] = [];
	/**
	 * The lowest point of these joints, or of all of them, standing as it stands
	 * now. Lift or drop something by this and it lies on the ground, neither in
	 * it nor over it.
	 */
	protected lowest(only?: string[]) {
		const p = this.p;
		if (!this.reach.length) {
			const g = p.mesh.geometry;
			const P = g.getAttribute("position");
			const I = g.getAttribute("skinIndex");
			const W = g.getAttribute("skinWeight");
			const K0 = g.getAttribute("grow");
			const best = p.bones.map(() => new Map<number, [number, number]>());
			const D = [
				[0, -1, 0],
				[-1, -0.3, 0],
				[1, -0.3, 0],
				[0, -0.3, 1],
				[0, -0.3, -1],
				[-1, 0.6, 0],
				[1, 0.6, 0],
				[0, 1, 0],
				[0, 0.6, 1],
				[0, 0.6, -1],
			];
			for (let i = 0; i < P.count; i++) {
				if (W.getX(i) < 0.5 || K0.getX(i) > 0) {
					continue;
				}
				const m = best[I.getX(i)];
				D.forEach((d, k) => {
					const s = P.getX(i) * d[0] + P.getY(i) * d[1] + P.getZ(i) * d[2];
					const o = m.get(k);
					if (!o || s > o[0]) {
						m.set(k, [s, i]);
					}
				});
			}
			this.reach = p.bones.map((b, i) => ({
				b,
				at: [...new Set([...best[i].values()].map((x) => x[1]))].map((v) =>
					new THREE.Vector3().fromBufferAttribute(P, v).sub(p.home[i]),
				),
			}));
		}
		for (const b of p.bones) {
			b.updateMatrix();
			if (b.parent && b.parent !== p.mesh) {
				b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix);
			} else {
				b.matrixWorld.copy(b.matrix);
			}
		}
		let low = 9;
		for (const r of this.reach) {
			if (!only || only.includes(r.b.name)) {
				for (const q of r.at) {
					low = Math.min(low, L.copy(q).applyMatrix4(r.b.matrixWorld).y);
				}
			}
		}
		return low;
	}
	/**
	 * Turn and move the joints for these weights. `slow` is below 1 for what is
	 * vast.
	 */
	protected abstract pose(w: Weights, dt: number, slow: number): void;
	/** When every joint is set: the soles. */
	protected after() {}
	/**
	 * 0 to 1, how far it has got up. The ground goes first, then it gathers
	 * itself, then it stands up in two pushes.
	 */
	protected rise() {
		const g = this.grow;
		return g > 8
			? 1
			: 0.1 * smooth(0.18, 0.55, g) +
					0.58 * smooth(0.45, 1.15, g) +
					0.32 * smooth(1.05, 1.75, g);
	}
	/** 0 to 1 while it gathers itself to grow. */
	protected crouch = 0;
	update(dt: number) {
		dt = Math.min(dt, 0.1);
		const p = this.p;
		const { wear } = this;
		this.at += dt;
		for (const n in this.since) {
			this.since[n] += dt;
		}
		const big = this.to > this.from;
		const vast = big && this.to >= this.vastAt;
		const G = this.grow;
		this.grow = Math.min(9, this.grow + dt);
		const alive = wear.alive;
		this.k =
			this.from +
			(this.to - this.from) * (big ? this.rise() : smooth(0, 0.5, G));
		this.crouch = big ? smooth(0, 0.22, G) * (1 - smooth(0.36, 0.95, G)) : 0;
		const slow = 1 / Math.sqrt(Math.max(0.6, this.k / 1.3));
		this.t += dt * slow * alive;
		const deep =
			this.to >= this.vastAt
				? big
					? smooth(0, 0.6, G) * 0.62 + smooth(0.6, 1.3, G) * 0.38
					: 1
				: 0;
		this.sink.deep = deep * this.k * this.tall * 0.26;
		this.sink.wide = Math.max(9, this.k * this.bounds.width * 0.62);
		if (vast) {
			const o = this.nature.soles;
			for (const [i, when, n] of [
				[0, 0.1, 0.5],
				[1, 0.8, 1],
				[2, 1.38, 1],
				[3, 1.85, 0.7],
			] as const) {
				if (G > when && !(this.stamped & (1 << i))) {
					this.stamped |= 1 << i;
					const q = o[i % o.length].at;
					this.stamp(n, q[0] * this.k, q[2] * this.k);
				}
			}
		}
		let yaw = 0;
		let up = 0;
		if (this.prey) {
			L.copy(this.prey);
			this.root.worldToLocal(L).multiplyScalar(1 / this.k);
			this.him.copy(L);
			const m = this.nature.mouth.at;
			yaw = clamp(Math.atan2(L.z, -(L.x - m[0])), -1.1, 1.1);
			up = clamp(
				Math.atan2(L.y - m[1], Math.hypot(L.x - m[0], L.z)),
				-0.9,
				0.5,
			);
		}
		const e = (1 - Math.exp(-dt * 2.6 * slow)) * alive;
		this.look.x += (yaw - this.look.x) * e;
		this.look.y += (up - this.look.y) * e;
		{
			const to =
				this.s.noise > this.nature.state.noise || this.nature.state.noise >= 0
					? 1
					: 0;
			this.up +=
				(to - this.up) *
				(1 - Math.exp(-dt * 2.4 * slow)) *
				(this.still < 0 ? 1 : 1);
		}
		p.mesh.scale.setScalar(this.k);
		p.zero();
		const live = dt * slow ** 0.5 * alive;
		this.passed += dt;
		if (
			this.passing === 1 &&
			this.prey &&
			this.passed > 0.3 &&
			this.him.x > this.through
		) {
			this.passing = 2;
			this.passed = 0;
		}
		this.pose(wear.w, live, slow);
		this.settle(live, false);
		wear.update(dt, this.k, this.tall);
		if (
			this.act_ === "leave" ||
			this.act_ === "burnUp" ||
			this.act_ === "melt" ||
			this.act_ === "shatter"
		) {
			p.mesh.scale.multiplyScalar(
				Math.max(0.01, 1 - smooth(0.2, 0.9, this.at)),
			);
		}
	}
	head(out: THREE.Vector3) {
		return this.p.b(this.nature.mouth.bone).getWorldPosition(out);
	}
	/**
	 * For the physics: what it weighs now, its chains, its soles and whatever can
	 * come off it.
	 */
	get build() {
		return {
			kg: this.wear.mass,
			chains: this.nature.chains,
			soles: this.nature.soles,
			parts: this.wear.parts(),
		};
	}
	dispose() {
		this.wear.dispose();
		this.p.dispose();
		this.root.removeFromParent();
		(this.p.mesh.material as THREE.Material).dispose();
	}
}
export type { P3 };
