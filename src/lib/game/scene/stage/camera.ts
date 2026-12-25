/** The camera as a director. It is told what must be in the picture; it works out where to stand, and it never jumps.
 *
 * A shot says: which way to look (yaw, elev), through what lens, which points must be inside which part of the frame, and how
 * far away the furthest letter may be. fit() solves the standing point exactly, so nothing is tuned by hand per scene.
 * Changing shot is a jump in what is wanted, and Glide turns any jump into a move. */
import * as THREE from "three";

export interface Shot {
	/** Only a name, for tests and tracing. */
	id: string;
	/** The world heading that runs left to right across the screen. */
	yaw: number;
	/** How far down it looks. */
	elev: number;
	fov: number;
	/** All of these must be in the safe area. */
	points: THREE.Vector3[];
	/** left, right, bottom, top of the safe area, -1..1 */
	safe: [number, number, number, number];
	/** If they cannot all fit, the first this many always do. */
	keep: number;
	/** Letters that must stay readable: their height in the world, and how tall they must be on the screen. The camera comes no further from them than that, even if a point is lost. */
	read: THREE.Vector3[];
	size: number;
	px: number;
	/** Never closer than this to the first point. */
	near: number;
	/** Where the first point sits in the frame when there is room to spare, -1..1. */
	lead: number;
	low: number;
	/** Seconds for nine tenths of the move. */
	blend: number;
	/** What this shot is there to show, one list of points for each. The director tries every turn and lens below and takes the one that shows the most of them with the words still large. */
	show?: Subject[];
	/** Turns to try, added to `yaw`, and the one it would like best. + looks back down the road. */
	turns?: readonly number[];
	like?: number;
	lenses?: readonly number[];
	/** Words nothing may stand in front of, and what could. */
	clear?: THREE.Vector3[];
	solids?: Solid[];
	/** Which way the words that matter run, so that none is seen too much from the side. */
	along?: number[];
}
/** Something solid that could stand between the eye and a word: a box on the ground. */
export interface Solid {
	x: number;
	y: number;
	z: number;
	yaw: number;
	x0: number;
	x1: number;
	z0: number;
	z1: number;
	h: number;
}
/** Whether the line from the eye to a point goes through it. */
function hides(b: Solid, eye: THREE.Vector3, p: THREE.Vector3): boolean {
	const c = Math.cos(b.yaw);
	const s = Math.sin(b.yaw);
	const at = (q: THREE.Vector3) => {
		const x = q.x - b.x;
		const z = q.z - b.z;
		return [x * c - z * s, q.y - b.y, x * s + z * c];
	};
	const a = at(eye);
	const e = at(p);
	const lo = [b.x0, 0, b.z0];
	const hi = [b.x1, b.h, b.z1];
	let t0 = 0;
	let t1 = 0.985;
	for (let i = 0; i < 3; i++) {
		const d = e[i] - a[i];
		if (Math.abs(d) < 1e-6) {
			if (a[i] < lo[i] || a[i] > hi[i]) {
				return false;
			}
			continue;
		}
		const u = (lo[i] - a[i]) / d;
		const v = (hi[i] - a[i]) / d;
		t0 = Math.max(t0, Math.min(u, v));
		t1 = Math.min(t1, Math.max(u, v));
		if (t0 >= t1) {
			return false;
		}
	}
	return true;
}
export interface Subject {
	/** It is itself one of the solid things, which does not hide it. */
	solid?: Solid;
	points: THREE.Vector3[];
	/** How much it matters that it is seen. */
	weight: number;
}
/** Distance at which `size` world units facing the camera are `px` tall. */
export const reachFor = (
	size: number,
	px: number,
	fov: number,
	screen: number,
) => (size * screen) / (2 * Math.tan((fov * Math.PI) / 360) * px);

/** Follows a target that moves smoothly and sometimes jumps. The smooth part passes straight through, with its acceleration
 * limited; whatever is left over is a jump, and goes through four gentle steps instead. Nothing here can overshoot or run away,
 * however often the target jumps, and at a steady speed there is no lag at all. */
class Glide {
	value = 0;
	private was = 0;
	private rate = 0;
	private lag = [0, 0, 0, 0];
	private started = false;
	/** `most` limits how fast the smooth part may change speed, `top` how fast it may go. */
	constructor(
		private most: number,
		private top: number,
	) {}
	step(x: number, blend: number, dt: number): number {
		if (!this.started) {
			this.started = true;
			this.value = this.was = x;
			return x;
		}
		const a = this.most * dt;
		const r = (x - this.was) / dt;
		this.rate = Math.min(
			this.top,
			Math.max(-this.top, this.rate + Math.min(a, Math.max(-a, r - this.rate))),
		);
		const jump = x - this.was - this.rate * dt;
		this.was = x;
		// each stage holds the part of the jump not yet let through
		const k = 1 - Math.exp(-dt / (blend * 0.15));
		const l = this.lag;
		l[0] += jump;
		for (let i = 0; i < 4; i++) {
			const out = l[i] * k;
			l[i] -= out;
			if (i < 3) {
				l[i + 1] += out;
			}
		}
		this.value = x - l[0] - l[1] - l[2] - l[3];
		return this.value;
	}
}
const R = new THREE.Vector3();
const U = new THREE.Vector3();
const F = new THREE.Vector3();
const V = new THREE.Vector3();
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
function basis(yaw: number, elev: number) {
	const c = Math.cos(yaw);
	const s = Math.sin(yaw);
	const e = Math.cos(elev);
	const d = Math.sin(elev);
	R.set(c, 0, -s);
	F.set(-s * e, -d, -c * e);
	U.set(-s * d, e, -c * d);
}

/** Follows a hand that moves in jerks: critically damped, with half the usual lag taken back out. */
export class Follow {
	x: number;
	v = 0;
	private a: number;
	private av = 0;
	constructor(
		x: number,
		private T = 0.28,
	) {
		this.x = this.a = x;
	}
	step(to: number, dt: number) {
		const w = 2 / this.T;
		const f = (to - this.a) * w * w - 2 * w * this.av;
		this.av += f * dt;
		this.a += this.av * dt;
		this.v = this.av;
		this.x = this.a + this.av * this.T * 0.5;
		return this.x;
	}
	snap(x: number) {
		this.x = this.a = x;
		this.v = this.av = 0;
	}
}

export class Director {
	readonly eye = new THREE.Vector3();
	yaw = 0;
	elev = 0;
	fov = 36;
	id = "";
	/** Height of the window. */
	tall = 900;
	/** 0 turns off swings and look backs, for people who get motion sick. */
	swing = 1;
	private g = [
		new Glide(2.2, 2),
		new Glide(2.2, 2),
		new Glide(120, 60),
		new Glide(55, 16),
		new Glide(55, 16),
		new Glide(55, 16),
	];
	private kick = 0;
	private first = true;
	constructor(private camera: THREE.PerspectiveCamera) {}
	reset() {
		this.g = [
			new Glide(2.2, 2),
			new Glide(2.2, 2),
			new Glide(120, 60),
			new Glide(55, 16),
			new Glide(55, 16),
			new Glide(55, 16),
		];
		this.first = true;
		this.kick = 0;
		this.yaw = 0;
	}
	/** A blow. Decays in a third of a second and never turns the picture. */
	knock(n: number) {
		this.kick = Math.min(1, this.kick + n);
	}
	/** The eye that puts every point inside the safe area, as close as it can stand. */
	private fit(shot: Shot, fov: number, aspect: number, out: THREE.Vector3) {
		const tv = Math.tan((fov * Math.PI) / 360);
		const th = tv * aspect;
		const [l, r, b, t] = shot.safe;
		const L = l * th;
		const Rr = r * th;
		const B = b * tv;
		const T = t * tv;
		let ax = Infinity;
		let bx = -Infinity;
		let ay = Infinity;
		let by = -Infinity;
		for (const p of shot.points) {
			const x = p.dot(R);
			const y = p.dot(U);
			const z = p.dot(F);
			ax = Math.min(ax, x - L * z);
			bx = Math.max(bx, x - Rr * z);
			ay = Math.min(ay, y - B * z);
			by = Math.max(by, y - T * z);
		}
		let ez = Math.min((ax - bx) / (Rr - L), (ay - by) / (T - B));
		const p0 = shot.points[0];
		let far = -Infinity;
		for (const p of shot.read) {
			far = Math.max(far, p.dot(F));
		}
		if (far > -Infinity) {
			ez = Math.max(ez, far - reachFor(shot.size, shot.px, fov, this.tall));
		}
		ez = Math.min(ez, p0.dot(F) - shot.near);
		// sideways: where there is slack, put the first point where the shot wants it; where there is not, split the loss
		const lo = bx + Rr * ez;
		const hi = ax + L * ez;
		const want = p0.dot(R) - shot.lead * th * (p0.dot(F) - ez);
		let ex = lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, want));
		const lo2 = by + T * ez;
		const hi2 = ay + B * ez;
		const want2 = p0.dot(U) - shot.low * tv * (p0.dot(F) - ez);
		let ey = lo2 > hi2 ? (lo2 + hi2) / 2 : Math.min(hi2, Math.max(lo2, want2));
		for (let i = Math.min(shot.keep, shot.points.length) - 1; i >= 0; i--) {
			const p = shot.points[i];
			const z = p.dot(F) - ez;
			const x = p.dot(R);
			const y = p.dot(U);
			ex = Math.min(x - L * z, Math.max(x - Rr * z, ex));
			ey = Math.min(y - B * z, Math.max(y - T * z, ey));
		}
		out
			.set(0, 0, 0)
			.addScaledVector(R, ex)
			.addScaledVector(U, ey)
			.addScaledVector(F, ez);
	}
	/** What was picked last, and what it was picked for. */
	private pick = { turn: 0, lens: 0, id: "", at: -1, loss: 0 };
	private clock = 0;
	private tryEye = new THREE.Vector3();
	/** How much of what a shot should show would be lost from here, and what it would cost the words. */
	private loss(shot: Shot, turn: number, lens: number, aspect: number): number {
		const yaw = shot.yaw + turn;
		basis(yaw, shot.elev);
		const eye = this.tryEye;
		this.fit({ ...shot, yaw }, lens, aspect, eye);
		const tv = Math.tan((lens * Math.PI) / 360);
		const th = tv * aspect;
		let sum = 0;
		for (const s of shot.show ?? []) {
			let out = 0;
			for (const p of s.points) {
				V.copy(p).sub(eye);
				const z = Math.max(0.1, V.dot(F));
				const x = Math.abs(V.dot(R)) / (z * th);
				const y = Math.abs(V.dot(U)) / (z * tv);
				out += Math.min(1, Math.max(0, Math.max(x, y) - 0.95) * 5);
			}
			sum += (s.weight * out) / s.points.length;
		}
		if (shot.solids?.length) {
			for (const p of shot.clear ?? []) {
				if (shot.solids.some((b) => hides(b, eye, p))) {
					sum += 0.3;
				}
			}
			for (const s of shot.show ?? []) {
				let hid = 0;
				for (const p of s.points) {
					if (shot.solids.some((b) => b !== s.solid && hides(b, eye, p))) {
						hid++;
					}
				}
				sum += (s.weight * 0.7 * hid) / s.points.length;
			}
		}
		for (const h of shot.along ?? []) {
			const d = Math.max(0, Math.abs(wrap(yaw - h)) - 0.5);
			sum += d * d * 3.5;
		}
		const far = turn - (shot.like ?? 0);
		return (
			sum +
			far * far * 0.22 +
			(lens - shot.fov) * 0.006 +
			(turn === this.pick.turn && lens === this.pick.lens ? 0 : 0.07)
		);
	}
	/** The best turn and lens, looked for four times a second and whenever the shot changes. */
	private choose(shot: Shot, aspect: number, dt: number): Shot {
		this.clock += dt;
		if (!shot.turns) {
			this.pick = { turn: 0, lens: shot.fov, id: shot.id, at: -1, loss: 0 };
			return shot;
		}
		const p = this.pick;
		if (p.id !== shot.id || this.clock - p.at > 0.25) {
			let best = Infinity;
			let t = 0;
			let l = shot.fov;
			for (const turn of shot.turns) {
				for (const lens of shot.lenses ?? [shot.fov]) {
					const c = this.loss(shot, turn, lens, aspect);
					if (c < best) {
						best = c;
						t = turn;
						l = lens;
					}
				}
			}
			this.pick = { turn: t, lens: l, id: shot.id, at: this.clock, loss: best };
		}
		return { ...shot, yaw: shot.yaw + this.pick.turn, fov: this.pick.lens };
	}
	private to = new THREE.Vector3();
	update(asked: Shot, dt: number, aspect: number) {
		const shot = this.choose(asked, aspect, dt);
		this.id = shot.id;
		const g = this.g;
		let yaw = shot.yaw;
		while (yaw - this.yaw > Math.PI) {
			yaw -= Math.PI * 2;
		}
		while (yaw - this.yaw < -Math.PI) {
			yaw += Math.PI * 2;
		}
		const { blend } = shot;
		this.yaw = g[0].step(yaw, blend, dt);
		this.elev = g[1].step(shot.elev, blend, dt);
		this.fov = g[2].step(shot.fov, blend, dt);
		basis(this.yaw, this.elev);
		const to = this.to;
		this.fit(shot, this.fov, aspect, to);
		this.eye.set(
			g[3].step(to.x, blend, dt),
			g[4].step(to.y, blend, dt),
			g[5].step(to.z, blend, dt),
		);
		this.soft(dt);
		this.kick = Math.max(0, this.kick - dt * 3);
		this.phase += dt * 66;
		this.apply(aspect);
	}
	/** The last word on smoothness: a tenth of a second of weight, so no corner in the target ever shows. */
	private pos = Array.from({ length: 6 }, () => ({ x: 0, v: 0 }));
	private soft(dt: number) {
		const goal = [
			this.eye.x,
			this.eye.y,
			this.eye.z,
			this.yaw,
			this.elev,
			this.fov,
		];
		const w = 2 / 0.1;
		this.pos.forEach((p, i) => {
			if (this.first) {
				p.x = goal[i];
				p.v = 0;
				return;
			}
			const d = p.x - goal[i];
			const e = Math.exp(-w * dt);
			const q = (p.v + w * d) * dt;
			p.v = (p.v - w * q) * e;
			p.x = goal[i] + (d + q) * e;
		});
		this.first = false;
	}
	private phase = 0;
	private apply(aspect: number) {
		const c = this.camera;
		const [x, y, z, yaw, elev, fov] = this.pos.map((p) => p.x);
		basis(yaw, elev);
		c.position.set(x, y, z);
		const k = this.kick * this.kick * 0.22 * this.swing;
		if (k > 0.0005) {
			c.position.addScaledVector(U, Math.sin(this.phase * 1.1) * k);
		}
		c.up.copy(U);
		c.lookAt(this.to.copy(c.position).add(F));
		c.fov = fov;
		c.aspect = aspect;
		c.updateProjectionMatrix();
		c.updateMatrixWorld();
	}
}
