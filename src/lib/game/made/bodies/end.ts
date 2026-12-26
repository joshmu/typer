// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The end. A full stop, the size of a building, black, with nothing on it to
 * look at until it opens. It has arms, and it comes along the sentence hand
 * over hand. A hand is where it has got to. What a hand comes down on is
 * broken, and what is broken goes in.
 */
import * as THREE from "three";
import type { Act, State } from "../../contract";
import type { Along, Chaser, EndAct } from "../../scene/cast";
import { Lag } from "../physics/lag";
import { shaped } from "../road/shaped";
import { heavyMaterial, newSkin } from "./heavy";
import {
	clamp,
	type Joint,
	M,
	type P3,
	Puppet,
	rng,
	Sculpt,
	smooth,
} from "./sculpt";
import { shadowOf } from "./states";

const C: P3 = [0, 1.24, 0];
const R = 1.32;
const SEAM = 1.14;
const FING = [
	[-0.27, 0.62],
	[-0.09, 0.74],
	[0.1, 0.72],
	[0.27, 0.58],
] as const;
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "ball", at: [0, 1.24, 0], up: "root" },
	{ name: "crown", at: [-0.98, SEAM, 0], up: "ball" },
	...(["R", "L"] as const).flatMap((n): Joint[] => {
		const s = n === "R" ? 1 : -1;
		const l: Joint[] = [
			{ name: `up${n}`, at: [0.05, 1.52, 1.02 * s], up: "ball" },
			{ name: `fore${n}`, at: [0.75, 2.75, 1.62 * s], up: `up${n}` },
			{ name: `hand${n}`, at: [2.5, 0.86, 1.2 * s], up: `fore${n}` },
		];
		FING.forEach(([z, len], i) => {
			l.push(
				{ name: `f${i}a${n}`, at: [2.93, 0.72, (1.2 + z) * s], up: `hand${n}` },
				{
					name: `f${i}b${n}`,
					at: [2.93 + len * 0.52, 0.66, (1.2 + z * 1.25) * s],
					up: `f${i}a${n}`,
				},
			);
		});
		l.push(
			{ name: `ta${n}`, at: [2.62, 0.72, (1.2 - 0.26) * s], up: `hand${n}` },
			{ name: `tb${n}`, at: [2.86, 0.55, (1.2 - 0.5) * s], up: `ta${n}` },
		);
		return l;
	}),
];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function model() {
	return shaped("end", () => {
		const s = new Sculpt(J);
		const rnd = rng(5);
		const round = (_: THREE.Vector3, n: THREE.Vector3) => {
			const f = V(-n.z, 0, n.x);
			return f.lengthSq() < 0.01 ? V(1, 0, 0) : f.normalize();
		};
		const tilt = -0.13;
		const shell = (up: boolean) => {
			const b = up ? "crown" : "ball";
			s.of(M.pitch, 0x17191c).egg(b, C, [R, R, R], [0, 0, 0], 0.02);
			s.slab(
				b,
				[0, SEAM + (up ? -1.5 : 1.5), 0],
				[2.2, 1.5 - (up ? 0.03 : -0.0), 2.2],
				[0, 0, tilt],
				0.01,
				0.02,
				true,
			)
				.egg(b, [0.12, 1.16, 0], [1.05, 1.0, 1.08], [0, 0, 0], 0.03, true)
				.egg(b, [1.42, 1.22, 0], [1.2, 0.9, 0.95], [0, 0, 0], 0.05, true);
			/* the lip of the hole is broken, and has run */
			for (let i = 0; i < 15; i++) {
				const a = ((i + 0.5) / 15) * Math.PI * 2 + rnd() * 0.3;
				const q = 0.99 + rnd() * 0.05;
				const r = 0.045 + rnd() * 0.045;
				if (Math.cos(a) > 0 === up) {
					s.egg(
						b,
						[
							1.0 + rnd() * 0.05,
							1.22 + Math.cos(a) * q,
							Math.sin(a) * q * 1.04,
						],
						[r * 0.7, r, r * 1.2],
						[a, 0, 0],
						0.1,
					);
				}
			}
			for (let i = 0; i < 22; i++) {
				/* where it has hit things */
				const a = rnd() * Math.PI * 2;
				const e = up ? 0.15 + rnd() * 1.2 : -0.15 - rnd() * 1.1;
				const n = V(
					Math.cos(a) * Math.cos(e),
					Math.sin(e),
					Math.sin(a) * Math.cos(e),
				);
				const r = 0.1 + rnd() * 0.2;
				const d = R + r * 0.72;
				s.egg(
					b,
					[C[0] + n.x * d, C[1] + n.y * d, C[2] + n.z * d],
					[r, r, r],
					[0, 0, 0],
					0.03,
					true,
				);
			}
			s.skin(0.062, round, 0.006, 0.05);
		};
		shell(true);
		shell(false);
		// what is left of the sentences: a ring of broken letters round a hole, all
		// pointing in, and no two alike. Behind them a second ring, and behind that
		// nothing
		const ring = (x: number, r: number, n: number, k: number, tone: number) => {
			for (let i = 0; i < n; i++) {
				const a = ((i + 0.5 + (rnd() - 0.5) * 0.55) / n) * Math.PI * 2;
				const b = Math.cos(a) > 0 ? "crown" : "ball";
				/*
				 * long above and below, short at the sides: jaws, not the spokes of a
				 * wheel
				 */
				const h =
					(0.34 + rnd() ** 1.6 * 0.34) * k * (0.42 + 0.78 * Math.cos(a) ** 2);
				const w = (0.17 + rnd() * 0.1) * k;
				const g = (0.2 + rnd() ** 1.5 * 0.55) * tone;
				const out = V(0, Math.cos(a), Math.sin(a));
				const d = r - h * 0.42;
				const lean = (rnd() - 0.5) * 0.34;
				s.of(M.concrete, new THREE.Color(g, g * 0.98, g * 0.92).getHex());
				s.block(
					b,
					[x, 1.22 + out.y * d, out.z * d * 1.04],
					[w * 0.55, h * 0.72, w],
					[a + lean, 0, 0.12 + (rnd() - 0.5) * 0.3],
					0.018,
					[1.35, 1.2],
				);
				const tip = r - h * 0.7;
				s.blade(
					b,
					V(x, 1.22 + out.y * tip, out.z * tip * 1.04),
					V(
						0.22 + (rnd() - 0.5) * 0.4,
						-Math.cos(a + lean),
						-Math.sin(a + lean),
					),
					V(1, 0, 0),
					h * (0.75 + rnd() ** 2 * 0.9),
					w * 0.96,
					0.5,
				);
				if (rnd() < 0.2) {
					s.of(M.iron, 0x3a2e28);
					s.bar(
						b,
						[x, 1.22 + out.y * tip, out.z * tip * 1.04],
						[
							x + 0.14 + rnd() * 0.2,
							1.22 + out.y * (tip - h * 0.9) + (rnd() - 0.5) * 0.1,
							out.z * (tip - h * 0.9) + (rnd() - 0.5) * 0.1,
						],
						0.014,
						0.012,
						4,
					);
				}
			}
		};
		ring(0.93, 1.0, 21, 0.8, 0.95);
		ring(0.4, 0.98, 11, 0.62, 0.1);
		s.of(M.leather, 0x030304)
			.egg("ball", [-0.42, 1.12, 0], [0.62, 0.86, 0.92], [0, 0, 0], 0.02)
			.skin(0.12, round, 0, 0.05);
		// arms: rope and bone, as if the skin had been poured over them hot
		s.of(M.pitch, 0x1b1d20);
		s.both((k, n) => {
			s.egg("ball", [0.02, 1.52, 0.98 * k], [0.4, 0.46, 0.3], [0, 0, 0], 0.16)
				.egg(
					`up${n}`,
					[0.16, 1.8, 1.16 * k],
					[0.32, 0.42, 0.3],
					[0, 0, -0.5],
					0.14,
				)
				.rod(
					`up${n}`,
					[0.12, 1.6, 1.08 * k],
					[0.72, 2.68, 1.6 * k],
					0.25,
					0.135,
					0.1,
				)
				.rod(
					`up${n}`,
					[0.0, 1.9, 1.18 * k],
					[0.62, 2.72, 1.62 * k],
					0.15,
					0.09,
					0.07,
				)
				.rod(
					`up${n}`,
					[0.36, 1.85, 1.16 * k],
					[0.84, 2.6, 1.56 * k],
					0.15,
					0.08,
					0.07,
				)
				.egg(
					`fore${n}`,
					[0.72, 2.8, 1.63 * k],
					[0.15, 0.17, 0.15],
					[0, 0, 0],
					0.05,
				)
				.rod(
					`fore${n}`,
					[0.66, 2.84, 1.64 * k],
					[0.52, 3.02, 1.68 * k],
					0.1,
					0.03,
					0.05,
				)
				.rod(
					`fore${n}`,
					[0.8, 2.7, 1.61 * k],
					[2.44, 0.92, 1.21 * k],
					0.145,
					0.095,
					0.08,
				)
				.egg(
					`fore${n}`,
					[1.14, 2.34, 1.54 * k],
					[0.21, 0.46, 0.18],
					[0, 0, 0.74],
					0.1,
				)
				.rod(
					`fore${n}`,
					[1.0, 2.62, 1.48 * k],
					[2.4, 1.02, 1.12 * k],
					0.09,
					0.045,
					0.045,
				)
				.rod(
					`fore${n}`,
					[0.92, 2.36, 1.66 * k],
					[2.38, 0.88, 1.3 * k],
					0.085,
					0.045,
					0.045,
				)
				.egg(
					`hand${n}`,
					[2.48, 0.9, 1.21 * k],
					[0.13, 0.12, 0.14],
					[0, 0, 0],
					0.06,
				)
				.slab(
					`hand${n}`,
					[2.72, 0.78, 1.2 * k],
					[0.25, 0.075, 0.27],
					[0, 0, -0.3],
					0.07,
					0.08,
				);
			FING.forEach(([z, len], i) => {
				const z0 = (1.2 + z) * k;
				const z1 = (1.2 + z * 1.25) * k;
				const z2 = (1.2 + z * 1.38) * k;
				s.rod(
					`hand${n}`,
					[2.56, 0.88, (1.2 + z * 0.5) * k],
					[2.93, 0.74, z0],
					0.045,
					0.07,
					0.04,
				)
					.egg(
						`f${i}a${n}`,
						[2.93, 0.74, z0],
						[0.085, 0.085, 0.08],
						[0, 0, 0],
						0.03,
					)
					.rod(
						`f${i}a${n}`,
						[2.93, 0.73, z0],
						[2.93 + len * 0.52, 0.66, z1],
						0.066,
						0.052,
						0.03,
					)
					.egg(
						`f${i}b${n}`,
						[2.93 + len * 0.52, 0.67, z1],
						[0.068, 0.07, 0.066],
						[0, 0, 0],
						0.02,
					)
					.rod(
						`f${i}b${n}`,
						[2.93 + len * 0.52, 0.66, z1],
						[2.93 + len, 0.56, z2],
						0.052,
						0.03,
						0.02,
					);
			});
			s.rod(
				`ta${n}`,
				[2.6, 0.76, 1.0 * k],
				[2.86, 0.55, 0.7 * k],
				0.085,
				0.06,
				0.05,
			).rod(
				`tb${n}`,
				[2.86, 0.55, 0.7 * k],
				[3.1, 0.42, 0.6 * k],
				0.058,
				0.032,
				0.03,
			);
		});
		s.skin(
			0.045,
			(p, n) => {
				const f =
					p.x < 0.8 ? V(0.5, 0.86, 0.3 * Math.sign(p.z)) : V(0.66, -0.74, 0);
				f.addScaledVector(n, -f.dot(n));
				return f.normalize();
			},
			0.006,
			0.05,
		);
		s.of(M.bone, 0x0b0c0d);
		s.both((k, n) => {
			FING.forEach(([z, len], i) =>
				s.blade(
					`f${i}b${n}`,
					V(2.9 + len, 0.575, (1.2 + z * 1.37) * k),
					V(1, -0.62, 0),
					V(0, 1, 0),
					0.22,
					0.075,
					0.6,
				),
			);
			s.blade(
				`tb${n}`,
				V(3.07, 0.43, 0.61 * k),
				V(1, -0.5, -0.2 * k),
				V(0, 1, 0),
				0.18,
				0.07,
				0.6,
			);
		});
		return s.build();
	});
}
interface Hand {
	n: "R" | "L";
	side: 1 | -1;
	s: number;
	from: THREE.Vector3;
	at: THREE.Vector3;
	to: number;
	u: number;
	T: number;
	fist: number;
}
const SIZES = [0.8, 1.2, 1.7, 2.1, 2.55, 3.0];
const A = V(0, 0, 0);
const B = V(0, 0, 0);
const D = V(0, 0, 0);
const W = V(0, 0, 0);
export class End implements Chaser {
	readonly root = new THREE.Group();
	readonly head = V(0, 0, 0);
	readonly skin = newSkin();
	/** Its joints. */
	readonly p: Puppet;
	grip: THREE.Vector3 | null = null;
	hushed = false;
	/** Along the road: no hand comes down further on than this. */
	stop = Infinity;
	lurk = 0;
	/**
	 * The top of the road there, if there is any: no hand comes down below that.
	 */
	lid: Chaser["lid"] = () => null;
	private stands = V(Number.NaN, 0, 0);
	private fresh = true;
	/**
	 * The way the reader is looking, as the heading that runs left to right
	 * across the picture. It turns its mouth part of the way to him.
	 */
	face = 0;
	private turned = -0.9;
	slam: Chaser["slam"] = () => {};
	letterAt: Chaser["letterAt"] = (s) => s;
	private k = 3;
	private to = 3;
	private t = 0;
	private hands: Hand[];
	private bodyS = -20;
	private rise = 0;
	private lurch = 0;
	private open = 0.2;
	private act_ = "";
	private at = 9;
	private v = 0;
	private wasS = 0;
	private started = false;
	private bites: {
		from: THREE.Vector3;
		p: THREE.Vector3;
		t: number;
		T: number;
		take: (h: THREE.Vector3) => void;
		gone: () => void;
	}[] = [];
	private last = 0;
	constructor() {
		this.p = new Puppet(J, model(), heavyMaterial(this.skin, true));
		this.p.mesh.customDepthMaterial = shadowOf(this.skin);
		this.root.add(this.p.mesh);
		this.hands = (["R", "L"] as const).map((n, i) => ({
			n,
			side: (i ? -1 : 1) as 1 | -1,
			s: -20 - i,
			from: V(0, 0, 0),
			at: V(0, 0, 0),
			to: 0,
			u: 1,
			T: 0.5,
			fist: 0,
		}));
	}
	/** Told when a hand lets go: where along the road it was, and which side. */
	letGo: (s: number, side: number) => void = () => {};
	/**
	 * What it hangs by: along the road, across it, up and down, and how it rolls
	 * and pitches. It weighs what it weighs, so it overshoots.
	 */
	private hangs = {
		s: new Lag(),
		z: new Lag(),
		y: new Lag(),
		roll: new Lag(),
		pitch: new Lag(),
	};
	/**
	 * Where along the road each hand is that is down, and how much of the weight
	 * it has.
	 */
	holds(out: (s: number, side: number, share: number) => void) {
		const n = this.hands.reduce((m, h) => m + (h.u >= 1 ? 1 : 0), 0);
		for (const h of this.hands) {
			if (h.u >= 1) {
				out(h.to, h.side, 1 / n);
			}
		}
	}
	/**
	 * The rearmost hand that holds, or where one is coming down if neither does.
	 */
	get holding() {
		const d = this.hands.filter((h) => h.u >= 1).map((h) => h.to);
		return d.length ? Math.min(...d) : Math.max(...this.hands.map((h) => h.to));
	}
	get scale() {
		return this.k;
	}
	get arm() {
		return 2.7 * this.k;
	}
	set(s: State, snap?: boolean) {
		const i = clamp(s.size + 2, 0, 5);
		const a = Math.floor(i);
		this.to = SIZES[a] + ((SIZES[a + 1] ?? SIZES[a]) - SIZES[a]) * (i - a);
		if (snap) {
			this.k = this.to;
		}
		const c = this.skin.uCoat.value;
		if (s.heat < 0) {
			c.set(0.6, 0.72, 0.8, 0.5);
		} else if (s.body < 0) {
			c.set(0.8, 0.79, 0.75, 0.9);
		} else {
			c.w = 0;
		}
	}
	act(what: EndAct | Act) {
		this.act_ = what;
		this.at = 0;
	}
	reset() {
		this.started = false;
		this.stands.x = Number.NaN;
		this.fresh = true;
		this.bites.length = 0;
		this.act_ = "";
		this.at = 9;
		this.t = this.lurch = this.v = this.rise = this.last = 0;
		this.open = 0.2;
		for (const h of this.hands) {
			h.u = 1;
			h.T = 0.5;
			h.fist = 0;
		}
	}
	grab(
		at: THREE.Vector3,
		take: (hand: THREE.Vector3) => void,
		gone: () => void,
	) {
		if (this.bites.length > 7) {
			return false;
		}
		this.bites.push({
			from: at.clone(),
			p: at.clone(),
			t: 0,
			T: 0.5 + ((this.t * 7.3) % 1) * 0.25,
			take,
			gone,
		});
		return true;
	}
	private drawnTo = Number.NaN;
	update(
		dt: number,
		along: Along,
		s: number,
		_prey: THREE.Vector3,
		near: number,
	) {
		this.t += dt;
		this.at += dt;
		this.k += (this.to - this.k) * (1 - Math.exp(-dt * 3));
		const { p, k } = this;
		this.skin.uSize.value = k;
		p.mesh.scale.setScalar(k);
		if (!this.started) {
			this.started = true;
			this.drawnTo = Number.NaN;
			this.bodyS = s - 2.2 * k;
			this.wasS = s;
			this.hands.forEach((h, i) => {
				h.s = h.to = s - i * 1.4;
				h.u = 1;
			});
			for (const l of Object.values(this.hangs)) {
				l.snap(0);
			}
			this.hangs.s.snap(this.bodyS);
		}
		this.v +=
			((s - this.wasS) / Math.max(dt, 1e-3) - this.v) * (1 - Math.exp(-dt * 8));
		this.wasS = s;
		const win = this.act_ === "win" ? smooth(0, 0.5, this.at) : 0;
		const reel =
			this.act_ === "stagger" || this.act_ === "cheer"
				? Math.sin(Math.PI * clamp(this.at / 1.4))
				: 0;
		// one hand holds while the other comes over the top
		const [h0, h1] = this.hands;
		const front = h0.to > h1.to ? h0 : h1;
		const rear = front === h0 ? h1 : h0;
		const pace = Math.max(0, this.v);
		if (
			h0.u >= 1 &&
			h1.u >= 1 &&
			(s > front.to + 0.35 || front.to - rear.to > 3.4 * k * 0.5) &&
			!this.hushed &&
			Math.min(front.to + 0.5, this.stop) > rear.to + 0.4
		) {
			rear.T = clamp(0.62 - pace * 0.03, 0.3, 0.62);
			rear.to = Math.min(
				this.letterAt(Math.max(s + pace * rear.T * 0.8, front.to + 0.5)),
				this.stop,
			);
			rear.from.copy(rear.at);
			rear.u = 0;
			this.letGo(rear.s, rear.side);
		}
		for (const h of this.hands) {
			const yaw = along(h.to, A);
			const near_ = h.side > 0 ? 0.62 : -1.0;
			A.x += Math.sin(yaw) * near_;
			A.z += Math.cos(yaw) * near_;
			A.y += h.side > 0 ? 0.03 : 0.08;
			{
				const top = this.lid(A.x, A.z);
				if (top !== null) {
					A.y = Math.max(A.y, Math.min(top, A.y + 2.6) + 0.02);
				}
			}
			/*
			 * a slab that goes down takes it along, one that comes up lifts it:
			 * neither in a single frame
			 */
			if (h.u >= 1 && !this.fresh) {
				const y = A.y;
				const gone = Math.hypot(A.x - h.at.x, A.z - h.at.z);
				if (gone > 1.3 && gone < 30) {
					/*
					 * the road has gone from under it: it takes the hand up and puts it
					 * down where the road is now
					 */
					h.from.copy(h.at);
					h.u = 0;
					h.T = 0.34;
				} else if (gone <= 1.3) {
					A.x = h.at.x;
					A.z = h.at.z;
				}
				A.y = h.at.y + clamp(y - h.at.y, -20 * dt, 20 * dt);
				if (gone >= 30) {
					A.y = y;
				}
			}
			if (h.u < 1) {
				h.u = Math.min(1, h.u + dt / h.T);
				const u = h.u;
				const q = smooth(0, 0.92, u);
				h.at.lerpVectors(h.from, A, q);
				h.at.y += k * (1.75 * Math.sin(Math.PI * Math.pow(q, 0.8)));
				h.fist = Math.sin(Math.PI * u);
				if (h.u >= 1) {
					h.s = h.to;
					h.at.copy(A);
					this.lurch = 1;
					this.slam(h.to, A);
				}
			} else {
				h.at.copy(A);
				h.fist = Math.max(0, h.fist - dt * 6);
			}
		}
		this.fresh = false;
		const pull = Math.min(h0.to, h1.to) * 0.5 + Math.max(h0.to, h1.to) * 0.5;
		const far = Math.min(pull, s) - (1.5 - 0.05 * near) * k + win * 2.2 * k;
		{
			/*
			 * a hand that sets off does not move him: he is drawn after it, no faster
			 * than something of his weight goes
			 */
			if (!Number.isFinite(this.drawnTo)) {
				this.drawnTo = far;
			}
			const most =
				(11 + 1.5 * pace + 2.2 * Math.max(0, far - this.drawnTo - 2 * k)) * dt;
			this.drawnTo += clamp(far - this.drawnTo, -most, most);
		}
		const goal = this.drawnTo;
		{
			/*
			 * it is pulled along by whichever hand holds, swings under it, and sags
			 * towards the side that has nothing
			 */
			const H = this.hangs;
			const hz = 1.25 * Math.sqrt(2.5 / k);
			const l = h0.u >= 1 ? 1 : 0;
			const r = h1.u >= 1 ? 1 : 0;
			const lean = (l * h0.side + r * h1.side) / Math.max(1, l + r);
			H.s.step(dt, goal, 0, hz * 1.15, 0.42);
			if (H.s.a > goal + 0.5 * k) {
				H.s.a = goal + 0.5 * k;
			}
			if (H.s.a < goal - 2.2 * k) {
				H.s.a = goal - 2.2 * k;
			}
			this.bodyS = H.s.a;
			H.z.step(dt, lean * 0.2 * k, 0, hz * 0.8, 0.2, -0.5 * k, 0.5 * k);
			H.y.step(
				dt,
				l + r === 2 ? 0 : l + r === 1 ? -0.13 * k : -0.24 * k,
				0,
				hz * 1.1,
				0.24,
				-0.34 * k,
				0.3 * k,
			);
			H.roll.step(dt, lean * 0.16, 0, hz * 0.8, 0.18, -0.5, 0.5);
			H.pitch.step(
				dt,
				clamp(((goal - H.s.a) * 0.1) / k, -0.2, 0.2),
				0,
				hz,
				0.25,
				-0.4,
				0.4,
			);
		}
		this.lurch = Math.max(0, this.lurch - dt * 2.6);
		const swing = Math.max(
			...this.hands.map((h) => (h.u < 1 ? Math.sin(Math.PI * h.u) : 0)),
		);
		this.rise +=
			(swing * 0.1 + (this.hushed ? -0.05 : 0) - this.rise) *
			(1 - Math.exp(-dt * 7));
		const yaw = along(this.bodyS, B);
		this.root.position.set(
			B.x - Math.sin(yaw) * 0.35,
			B.y - 0.42 * k + this.rise * k + 0.12 * k * reel,
			B.z - Math.cos(yaw) * 0.35,
		);
		this.root.position.x += Math.sin(yaw) * this.hangs.z.a;
		this.root.position.z += Math.cos(yaw) * this.hangs.z.a;
		this.root.position.y += this.hangs.y.a;
		{
			/*
			 * the road it comes along can be another from one frame to the next: it
			 * goes over, no faster than something of its weight can
			 */
			const to = this.root.position;
			const was = this.stands;
			D.copy(to).sub(was);
			const d = D.length();
			const most = 26 * dt;
			if (d > most && d < 40) {
				to.copy(was).addScaledVector(D, most / d);
			}
			was.copy(to);
		}
		this.root.rotation.set(0, yaw, 0);
		this.root.updateMatrixWorld();
		p.zero();
		const roll =
			(h0.u < 1 ? Math.sin(Math.PI * h0.u) : 0) -
			(h1.u < 1 ? Math.sin(Math.PI * h1.u) : 0);
		p.r(
			"ball",
			roll * -0.05 + this.hangs.roll.a,
			roll * 0.1,
			-0.1 * near -
				0.06 * swing +
				0.05 * this.lurch -
				this.hangs.pitch.a +
				reel * 0.5 +
				win * -0.25,
		);
		this.turned +=
			(Math.max(
				-1.25,
				Math.min(0.3, wrap(this.face - Math.PI / 2 - yaw) * 0.66),
			) -
				this.turned) *
			(1 - Math.exp(-dt * 4));
		p.b("ball").quaternion.premultiply(Q.setFromAxisAngle(UP, this.turned));
		const chew = this.bites.length ? 0.16 * Math.abs(Math.sin(this.t * 11)) : 0;
		const want =
			0.17 +
			0.26 * near +
			0.3 * swing * (0.4 + near) +
			(this.bites.length ? 0.22 : 0) +
			win * 0.7 +
			reel * 0.3;
		this.open += (want - this.open) * (1 - Math.exp(-dt * 9));
		p.r("crown", 0, 0, Math.max(0.03, this.open - chew));
		for (const h of this.hands) {
			W.copy(h.at);
			if (this.grip && h === h0) {
				W.lerp(this.grip, 0.8);
			}
			if (reel) {
				W.y += reel * 1.4 * k;
			}
			W.y += 0.1 * k + 0.12 * k;
			this.root.worldToLocal(W).multiplyScalar(1 / k);
			W.x -= 0.42;
			const pole = D.set(0.25, 0.8, 0.95 * h.side);
			p.reach(`up${h.n}`, `fore${h.n}`, `hand${h.n}`, W, pole, 1.35);
			const f = h.fist;
			p.b(`hand${h.n}`).quaternion.premultiply(Q.setFromEuler(E.set(0, 0, 0)));
			p.r(`hand${h.n}`, 0, -0.12 * h.side, -0.1 + f * 0.75);
			for (let i = 0; i < 4; i++) {
				p.r(
					`f${i}a${h.n}`,
					0,
					0,
					-0.12 - f * 0.35 + (1 - f) * 0.26 - 0.05 * i * (1 - f),
				).r(`f${i}b${h.n}`, 0, 0, -0.75 * (1 - f) - 0.35 * f);
			}
			p.r(`ta${h.n}`, 0, 0.3 * f * h.side, 0).r(
				`tb${h.n}`,
				0,
				0,
				-0.3 * (1 - f),
			);
		}
		this.head
			.set(Math.cos(this.turned), 1.15, -Math.sin(this.turned))
			.multiplyScalar(k)
			.applyMatrix4(this.root.matrixWorld);
		// broken letters go up off the road and in
		for (let i = 0; i < this.bites.length; i++) {
			const b = this.bites[i];
			b.t += dt;
			const q = clamp(b.t / b.T);
			W.copy(this.head);
			W.lerpVectors(b.from, W, q * q);
			W.y += Math.sin(Math.PI * q) * 0.75 * k;
			b.take(W);
			if (q >= 1) {
				b.gone();
				this.bites.splice(i--, 1);
				this.last = this.t;
			}
		}
	}
}
const UP = new THREE.Vector3(0, 1, 0);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
