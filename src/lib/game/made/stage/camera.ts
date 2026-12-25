// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The camera as a director. It is told what must be in the picture; it works
 * out where to stand, and it never jumps.
 *
 * A shot says: which way to look (yaw, elev), through what lens, which points
 * must be inside which part of the frame, and how far away the furthest letter
 * may be. fit() solves the standing point exactly, so nothing is tuned by hand
 * per scene. Changing shot is a jump in what is wanted, and Glide turns any
 * jump into a move.
 */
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
	/**
	 * Letters that must stay readable: their height in the world, and how tall
	 * they must be on the screen. The camera comes no further from them than
	 * that, even if a point is lost.
	 */
	read: THREE.Vector3[];
	size: number;
	px: number;
	/** Never closer than this to the first point. */
	near: number;
	/**
	 * Where the first point sits in the frame when there is room to spare, -1..1.
	 */
	lead: number;
	low: number;
	/** Seconds for nine tenths of the move. */
	blend: number;
	/**
	 * What this shot is there to show, one list of points for each. The director
	 * tries every turn and lens below and takes the one that shows the most of
	 * them with the words still large.
	 */
	show?: Subject[];
	/**
	 * Turns to try, added to `yaw`, and the one it would like best. + looks back
	 * down the road.
	 */
	turns?: readonly number[];
	like?: number;
	lenses?: readonly number[];
	/** Words nothing may stand in front of, and what could. */
	clear?: THREE.Vector3[];
	solids?: Solid[];
	/**
	 * Which way the words that matter run, so that none is seen too much from the
	 * side.
	 */
	along?: number[];
}
/**
 * Something solid that could stand between the eye and a word: a box on the
 * ground.
 */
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
const clampZ = (v: number) => Math.max(1, Math.min(1.7, v));
export const reachFor = (
	size: number,
	px: number,
	fov: number,
	screen: number,
) => (size * screen) / (2 * Math.tan((fov * Math.PI) / 360) * px);

/**
 * Follows a target that moves smoothly and sometimes jumps. The smooth part
 * passes straight through, with its acceleration limited; whatever is left over
 * is a jump, and goes through four gentle steps instead. Nothing here can
 * overshoot or run away, however often the target jumps, and at a steady speed
 * there is no lag at all.
 */
class Glide {
	value = 0;
	private was = 0;
	private rate = 0;
	private lag = [0, 0, 0, 0];
	private started = false;
	/**
	 * `most` limits how fast the smooth part may change speed, `top` how fast it
	 * may go.
	 */
	constructor(
		private most: number,
		private top: number,
		/**
		 * The fastest a jump may be made up for, a second. A great way takes
		 * longer; it does not go faster.
		 */
		private haul = Infinity,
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
		const l = this.lag;
		l[0] += jump;
		const k =
			1 -
			Math.exp(
				-dt /
					Math.max(
						blend * 0.15,
						(Math.abs(l[0] + l[1] + l[2] + l[3]) * 0.24) / this.haul,
					),
			);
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
const P = new THREE.Vector3();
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

/**
 * Follows a hand that moves in jerks: critically damped, with half the usual
 * lag taken back out.
 */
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

/** Somewhere without a jolt at either end, and never past it. */
const ease = (
	s: { x: number; v: number },
	to: number,
	dt: number,
	w: number,
) => {
	if (!dt) {
		s.v = 0;
		return (s.x = to);
	}
	const d = s.x - to;
	const e = Math.exp(-w * dt);
	const q = (s.v + w * d) * dt;
	s.v = (s.v - w * q) * e;
	s.x = to + (d + q) * e;
	return s.x;
};
export class Director {
	readonly eye = new THREE.Vector3();
	yaw = 0;
	elev = 0;
	fov = 36;
	id = "";
	/** Height of the window. */
	tall = 900;
	/**
	 * How much larger than usual the letters are wanted, and how much of every
	 * blow and of the hand that holds the camera is let through.
	 */
	words = 1;
	shake = 1;
	/** 0 turns off swings and look backs, for people who get motion sick. */
	swing = 1;
	private g = [
		new Glide(2.2, 2),
		new Glide(2.2, 2),
		new Glide(160, 90),
		new Glide(90, 36, 22),
		new Glide(90, 30, 18),
		new Glide(120, 40, 24),
	];
	private kick = 0;
	private first = true;
	constructor(private camera: THREE.PerspectiveCamera) {}
	reset() {
		this.g = [
			new Glide(2.2, 2),
			new Glide(2.2, 2),
			new Glide(160, 90),
			new Glide(90, 36, 22),
			new Glide(90, 30, 18),
			new Glide(120, 40, 24),
		];
		this.first = true;
		this.kick = 0;
		this.yaw = 0;
		this.back = this.aside = 0;
		this.slide = { x: 0, v: 0 };
		for (const w of this.ways) {
			w.x = w.v = 0;
		}
	}
	/** A blow. Decays in a third of a second and never turns the picture. */
	knock(n: number) {
		this.kick++;
		const s = this.kick % 2 ? 1 : -1;
		this.jolt[0].v += 3.6 * n * s;
		this.jolt[1].v -= 9.0 * n;
		this.jolt[2].v -= 5.0 * n;
	}
	/**
	 * The eye that puts every point inside the safe area, as close as it can
	 * stand.
	 */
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
		// sideways: where there is slack, put the first point where the shot wants
		// it; where there is not, split the loss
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
	/**
	 * How much of what a shot should show would be lost from here, and what it
	 * would cost the words.
	 */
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
			sum += d * d * 5.5;
		}
		const far = turn - (shot.like ?? 0);
		return (
			sum +
			far * far * 0.22 +
			(lens - shot.fov) * 0.006 +
			(turn === this.pick.turn && lens === this.pick.lens ? 0 : 0.07)
		);
	}
	/**
	 * The best turn and lens, looked for four times a second and whenever the
	 * shot changes.
	 */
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
		const shot = this.choose(
			this.words === 1
				? asked
				: {
						...asked,
						px: asked.px * this.words,
						near: asked.near / this.words,
					},
			aspect,
			dt,
		);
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
		this.phase += dt * 66;
		this.apply(aspect, dt, shot);
	}
	/**
	 * The last word on smoothness: a tenth of a second of weight, so no corner in
	 * the target ever shows.
	 */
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
	/**
	 * The same, up and down: where the road goes up or down quickly the words
	 * would leave by the bottom of the picture before the eye has followed.
	 */
	private stoop = { x: 0, v: 0 };
	private foot(
		shot: Shot | undefined,
		dt: number,
		x: number,
		y: number,
		z: number,
		fov: number,
	) {
		let over = 0;
		let under = 0;
		const tv = Math.tan((fov * Math.PI) / 360);
		const l = shot?.read;
		if (l) {
			/* nor may he himself leave by the top, while the words can be kept */
			const m = shot?.points[0];
			if (m) {
				P.copy(m);
				P.x -= x;
				P.y -= y;
				P.z -= z;
				const d = P.dot(F);
				if (d > 1) {
					let room = Infinity;
					for (let i = 0; i < Math.min(3, l.length); i++) {
						V.copy(l[i]);
						V.x -= x;
						V.y -= y;
						V.z -= z;
						const q = V.dot(F);
						if (q > 1) {
							room = Math.min(room, V.dot(U) + 0.8 * tv * q);
						}
					}
					over = Math.max(
						0,
						Math.min(P.dot(U) - 0.9 * tv * d, room + 0.1 * tv * d),
					);
				}
			}
		}
		if (l) {
			for (let i = 0; i < Math.min(3, l.length); i++) {
				P.copy(l[i]);
				P.x -= x;
				P.y -= y;
				P.z -= z;
				const d = P.dot(F);
				if (d < 1) {
					continue;
				}
				const e = P.dot(U);
				over = Math.max(over, e - 0.86 * tv * d);
				under = Math.min(under, e + 0.76 * tv * d);
			}
		}
		const to = under < 0 ? under : over;
		const s = this.stoop;
		const w = 11;
		const h = dt / 2;
		for (let k = 0; k < 2; k++) {
			s.v += ((to - s.x) * w * w - 2 * w * s.v) * h;
			s.x += s.v * h;
		}
		return s.x;
	}
	private back = 0;
	private aside = 0;
	private zoom = 1;
	private phase = 0;
	private jolt = Array.from({ length: 3 }, () => ({ x: 0, v: 0 }));
	private hold = new THREE.Vector3();
	private held = false;
	/**
	 * Somebody is carrying it. A blow goes through their legs and into the
	 * camera, late, and they put it right; and all through it their eye is on the
	 * word. So the picture turns about the word being typed: the word stands
	 * still, and everything nearer and further than it is thrown about.
	 */
	/**
	 * The last word on reading. The smoothing above arrives late, and late is the
	 * right edge: whatever of the next seven letters would still be outside, the
	 * picture slides over for, quickly and without a jolt.
	 */
	/**
	 * The height of the ground. A hill may stand between the eye and the next
	 * words, but not for long: the eye goes up until it sees over it.
	 */
	ground: ((x: number, z: number) => number) | null = null;
	private lift = 0;
	private hill(
		shot: Shot | undefined,
		dt: number,
		x: number,
		y: number,
		z: number,
	) {
		const { ground } = this;
		if (!ground) {
			return 0;
		}
		let need = 0;
		const l = shot?.read;
		if (l?.length) {
			for (const p of [l[0], l[Math.min(6, l.length - 1)]]) {
				for (let i = 0; i < 6; i++) {
					const f = i * 0.15;
					const at = y + (p.y - 0.75 - y) * f;
					need = Math.max(
						need,
						(ground(x + (p.x - x) * f, z + (p.z - z) * f) +
							(i ? 0.12 : 1.1) -
							at) /
							(1 - f),
					);
				}
			}
		}
		need = Math.min(need, 14);
		this.lift = ease(this.ways[0], need, dt, need > this.lift ? 11 : 2.6);
		return this.lift;
	}
	/** Lift, back and aside: each starts from rest. */
	private ways = [
		{ x: 0, v: 0 },
		{ x: 0, v: 0 },
		{ x: 0, v: 0 },
	];
	private slide = { x: 0, v: 0 };
	private edge(
		shot: Shot | undefined,
		aspect: number,
		dt: number,
		x: number,
		y: number,
		z: number,
		fov: number,
	) {
		let over = 0;
		let under = 0;
		const th = Math.tan((fov * Math.PI) / 360) * aspect;
		const l = shot?.read;
		if (l) {
			for (let i = 0; i < Math.min(3, l.length); i++) {
				P.copy(l[i]);
				P.x -= x;
				P.y -= y;
				P.z -= z;
				const d = P.dot(F);
				if (d < 1) {
					continue;
				}
				const e = P.dot(R);
				over = Math.max(over, e - 0.9 * th * d);
				under = Math.min(under, e + 0.8 * th * d);
			}
		}
		if (over > 0 && shot) {
			/* not by pushing him out at the other side */
			P.copy(shot.points[0]);
			P.x -= x;
			P.y -= y;
			P.z -= z;
			over = Math.min(over, Math.max(0, P.dot(R) + 0.8 * th * P.dot(F)));
		}
		const to = over > 0 ? over : under;
		const s = this.slide;
		const w = 13;
		const h = dt / 2;
		for (let k = 0; k < 2; k++) {
			s.v += ((to - s.x) * w * w - 2 * w * s.v) * h;
			s.x += s.v * h;
		}
		return s.x;
	}
	private apply(aspect: number, dt = 0, asked?: Shot) {
		const c = this.camera;
		let [x, y, z, yaw, elev, fov] = this.pos.map((p) => p.x);
		basis(yaw, elev);
		/*
		 * while it is still on its way to where it should stand, the next letters
		 * can run out of the side of the picture: it steps back until they are in
		 * it
		 */
		if (dt) {
			const tv = Math.tan((fov * Math.PI) / 360) * 0.95;
			const th = tv * aspect;
			let need = 0;
			let over = 0;
			V.set(x, y, z);
			const read = (asked?.read ?? []).slice(0, 3);
			for (const p of read) {
				P.subVectors(p, V);
				over = Math.max(over, P.dot(R) + 0.35 - P.dot(F) * th);
			}
			if (over > 0 && asked) {
				P.subVectors(asked.points[0], V);
				over = Math.min(over, Math.max(0, P.dot(R) + P.dot(F) * th * 0.96));
			}
			if (asked && read.length) {
				/*
				 * and he himself, if it can be had without the words getting too small
				 */
				P.subVectors(asked.points[0], V);
				need = Math.max(
					need,
					(over - P.dot(R)) / (th * 0.8) - P.dot(F),
					P.dot(U) / (tv * 0.92) - P.dot(F),
				);
			}
			for (const p of read) {
				P.subVectors(p, V);
				const d = P.dot(F);
				need = Math.max(
					need,
					(P.dot(R) + 0.35 - over) / th - d,
					Math.abs(P.dot(U)) / tv - d,
				);
				need = Math.min(
					need,
					Math.max(
						0,
						reachFor(asked?.size ?? 1, 23.5 * this.words, fov, this.tall) - d,
					),
				);
			}
			this.back = ease(this.ways[1], need, dt, need > this.back ? 14 : 3);
			this.aside = ease(this.ways[2], over, dt, over > this.aside ? 9 : 3);
			x += R.x * this.aside - F.x * this.back;
			y += R.y * this.aside - F.y * this.back;
			z += R.z * this.aside - F.z * this.back;
		}
		/*
		 * and never smaller than can be read: the lens closes in a little, quickly,
		 * until they are not
		 */
		if (asked) {
			let far = 0;
			V.set(x, y, z);
			for (const p of asked.read.slice(0, 7)) {
				far = Math.max(far, P.subVectors(p, V).dot(F));
			}
			const want = clampZ(
				far / reachFor(asked.size, 27 * this.words, fov, this.tall),
			);
			this.zoom = dt
				? this.zoom +
					(want - this.zoom) *
						(1 - Math.exp(-dt * (want > this.zoom ? 8 : 1.6)))
				: want;
			fov =
				(Math.atan(Math.tan((fov * Math.PI) / 360) / this.zoom) * 360) /
				Math.PI;
		}
		{
			const e = this.edge(asked, aspect, dt, x, y, z, fov);
			x += R.x * e;
			y += R.y * e;
			z += R.z * e;
			const v = this.foot(asked, dt, x, y, z, fov);
			x += U.x * v;
			y += U.y * v;
			z += U.z * v;
		}
		{
			const v = this.hill(asked, dt, x, y, z);
			y += v;
			c.position.set(x, y, z);
		}
		let dy = 0;
		let dp = 0;
		const r = asked?.read;
		if (r?.length && dt) {
			V.set(0, 0, 0);
			const n = Math.min(3, r.length);
			for (let i = 0; i < n; i++) {
				V.addScaledVector(r[i], 1 / n);
			}
			if (!this.held) {
				this.hold.copy(V);
				this.held = true;
			} else {
				this.hold.lerp(V, 1 - Math.exp(-dt * 9));
			}
			const t = this.phase / 66;
			const calm = this.swing * this.shake;
			const far = Math.max(1, this.hold.dot(F) - c.position.dot(F));
			const walk = 0.011 * far * calm;
			const goal = [
				Math.sin(t * 1.3) * 0.6 +
					Math.sin(t * 2.9 + 1) * 0.3 +
					Math.sin(t * 5.3) * 0.1,
				Math.sin(t * 1.7 + 2) * 0.5 +
					Math.sin(t * 3.7) * 0.28 +
					Math.sin(t * 6.1 + 1) * 0.12,
				0,
			];
			this.jolt.forEach((j, i) => {
				j.v += (-j.x * 190 - j.v * 11) * dt;
				j.x += j.v * dt;
				const d = goal[i] * walk + j.x * calm * (0.5 + far * 0.018);
				c.position.addScaledVector([R, U, F][i], d);
			});
			P.subVectors(this.hold, V.set(x, y, z));
			const a0 = Math.atan2(P.dot(R), P.dot(F));
			const b0 = Math.atan2(P.dot(U), P.dot(F));
			P.subVectors(this.hold, c.position);
			dy = Math.atan2(P.dot(R), P.dot(F)) - a0;
			dp = Math.atan2(P.dot(U), P.dot(F)) - b0;
		}
		if (this.lift > 0.01 && r?.length) {
			/* it stands higher than it meant to: it looks down by as much */
			P.subVectors(r[0], c.position);
			dp -= Math.atan2(this.lift, Math.max(4, P.dot(F))) * 0.9;
		}
		c.up.copy(U);
		this.to
			.copy(c.position)
			.addScaledVector(F, Math.cos(dy) * Math.cos(dp))
			.addScaledVector(R, Math.sin(dy))
			.addScaledVector(U, Math.sin(dp));
		c.lookAt(this.to);
		c.fov = fov;
		c.aspect = aspect;
		c.updateProjectionMatrix();
		c.updateMatrixWorld();
	}
}
