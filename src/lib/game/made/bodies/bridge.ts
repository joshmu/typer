// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The bridge. A piece of the same broken road over a gorge that was not there,
 * and beside it, far off, two crooked pillars of rock. Riding over it you see
 * what they are: two arms, one out of either bank, and the road is lying in
 * their fingers. They hold it as long as you are on it.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { beam, cord, done } from "./bulk";
import { Giant, type Lane } from "./giant";
import { hex, mix, V } from "./lay";
import {
	clamp,
	type Joint,
	K,
	M,
	type P3,
	rng,
	Sculpt,
	smooth,
} from "./sculpt";
import type { Nature, Weights } from "./states";

/**
 * Half as long as it is, where its top lies under the letters, and how far back
 * and forward it goes.
 */
const HALF = 6.6;
const TOP = -0.62;
const BACK = -1.45;
const FRONT = 1.05;
const N = 9;
const cx = (i: number) => -HALF + ((i + 0.5) / N) * HALF * 2;
/**
 * Each arm: which way it comes in, its wrist, and where it comes up from. The
 * far one is not the same as the near one.
 */
const ARMS = [
	{
		n: "A",
		s: 1,
		x: -3.9,
		wrist: V(-6.25, 6.3, -4.9),
		low: V(-17.5, -15, -10.5),
		hi: 0.25,
	},
	{
		n: "B",
		s: -1,
		x: 3.9,
		wrist: V(6.9, 4.7, -5.0),
		low: V(19.5, -15, -11.5),
		hi: -0.45,
	},
] as const;
type Arm = (typeof ARMS)[number];
const at = (v: THREE.Vector3): P3 => [v.x, v.y, v.z];
/** Knuckle, middle joint and tip of a finger; 0 is the outermost. */
const kn = (a: Arm, i: number) =>
	V(
		a.x + a.s * (-0.25 + (i - 1.5) * 0.8),
		3.35 + a.hi + (i - 1.5) * 0.3 - 0.1 * (i - 1.5) ** 2,
		-3.0 - 0.12 * (i - 1.5) ** 2,
	);
const mid = (a: Arm, i: number) =>
	V(
		a.x + a.s * (0.05 + (i - 1.5) * 1.12),
		1.75 + a.hi * 0.6 + 0.16 * (i % 2) + 0.1 * i,
		-1.75 - 0.06 * i,
	);
const tip = (a: Arm, i: number) =>
	V(
		a.x + a.s * (0.1 + (i - 1.5) * 1.3),
		TOP + 0.1,
		BACK + 0.72 - 0.12 * Math.abs(i - 1.5),
	);
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	...Array.from(
		{ length: N },
		(_, i): Joint => ({ name: `d${i}`, at: [cx(i), TOP, 0], up: "root" }),
	),
	...ARMS.flatMap((a): Joint[] => [
		{ name: `arm${a.n}`, at: at(a.low), up: "root" },
		{ name: `hand${a.n}`, at: at(a.wrist), up: `arm${a.n}` },
		...[0, 1, 2, 3].flatMap((i): Joint[] => [
			{ name: `f${a.n}${i}`, at: at(kn(a, i)), up: `hand${a.n}` },
			{ name: `g${a.n}${i}`, at: at(mid(a, i)), up: `f${a.n}${i}` },
		]),
		{
			name: `t${a.n}`,
			at: [a.x - 2.0 * a.s, 2.7 + a.hi, -3.5],
			up: `hand${a.n}`,
		},
		{
			name: `w${a.n}`,
			at: [a.wrist.x, a.wrist.y - 1.6, a.wrist.z],
			up: `arm${a.n}`,
		},
	]),
];
export const BRIDGE: Nature = {
	noun: "bridge",
	state: { size: 0, heat: 0, noise: 0, heart: 0, body: 0, water: -1 },
	kg: 60000,
	deep: 15,
	plates: 380,
	folds: 900,
	chains: [
		...ARMS.map((a) => ({
			name: `weed ${a.n}`,
			joints: [`w${a.n}`],
			stiff: 9,
			damp: 0.2,
		})),
		...ARMS.flatMap((a) =>
			[0, 1, 2, 3].map((i) => ({
				name: `finger ${a.n}${i}`,
				joints: [`f${a.n}${i}`, `g${a.n}${i}`],
				stiff: 60 + i * 6,
				damp: 0.7,
			})),
		),
	],
	soles: [
		{ bone: "d0", at: [-HALF + 0.4, TOP, 0], half: [0.4, 1] },
		{ bone: `d${N - 1}`, at: [HALF - 0.4, TOP, 0], half: [0.4, 1] },
	],
	mouth: { bone: "d4", at: [0, TOP - 0.6, 0], dir: [0, -1, 0] },
	ice: {
		bare: true,
		wind: [0.2, 0.7, -0.6],
		gap: 0.16,
		long: [0.08, 0.34],
		from: (_x, y, z, _a, ny) => z < -2 && y > 0.6 && ny > 0.1,
		mound: 0.01,
		drops: 0.9,
	},
	fire: { scale: 0.62, many: 1.2, from: (_x, _y, z) => z < -1.0 },
};
const ROCK = 0x34363a;
const SKIN = 0x2a2f33;
const ROAD = 0x6f6e69;
const RUST = 0x5a3a28;
function model(): THREE.BufferGeometry {
	return shaped("bridge", () => {
		const s = new Sculpt(J);
		const rnd = rng(604);
		s.as(K.body);
		// ---- the road: slabs as they broke, held together by what was cast into
		// them
		for (let i = 0; i < N; i++) {
			const b = `d${i}`;
			const x0 = cx(i) - HALF / N + 0.05;
			const x1 = cx(i) + HALF / N - 0.05;
			const e = () => (rnd() - 0.5) * 0.34;
			const P = [
				[x0 + e(), BACK + e()],
				[mix(x0, x1, 0.5), BACK - 0.15 * rnd()],
				[x1 + e(), BACK + e()],
				[x1 + e(), 0.1],
				[x1 + e(), FRONT + e()],
				[mix(x0, x1, 0.45), FRONT + 0.2 * rnd()],
				[x0 + e(), FRONT + e()],
				[x0 + e(), -0.2],
			] as [number, number][];
			const th = 0.55 + 0.25 * rnd();
			const c = P.reduce((a, [x, z]) => a.add(V(x, 0, z)), V()).multiplyScalar(
				1 / P.length,
			);
			const top = P.map(([x, z]) => V(x, TOP + 0.03 * (rnd() - 0.5), z));
			const low = P.map(([x, z]) =>
				V(
					mix(c.x, x, 0.8 + 0.12 * rnd()),
					TOP - th * (0.8 + 0.5 * rnd()),
					mix(c.z, z, 0.84),
				),
			);
			s.of(M.concrete, ROAD);
			const m0 = c.clone().setY(TOP + 0.02);
			const m1 = c.clone().setY(TOP - th * 1.25);
			P.forEach((_, k) => {
				const j = (k + 1) % P.length;
				s.hued(hex(ROAD).multiplyScalar(0.9)).face(
					b,
					[top[k], top[j], m0],
					1,
					V(0, 1, 0),
				);
				s.hued(hex(ROAD).multiplyScalar(0.55 + 0.3 * rnd())).face(
					b,
					[top[k], top[j], low[j], low[k]],
					0.8,
					V().addVectors(top[k], top[j]).multiplyScalar(0.5).sub(c).setY(0),
				);
				s.hued(hex(ROAD).multiplyScalar(0.35)).face(
					b,
					[low[k], low[j], m1],
					0.6,
					V(0, -1, 0),
				);
			});
			/* iron out of it, bent, and lumps that hang on that */
			s.of(M.iron, RUST);
			for (let k = 0; k < 6; k++) {
				const z = mix(BACK + 0.2, FRONT - 0.2, rnd());
				const x = mix(x0, x1, rnd());
				const l = 0.5 + 1.5 * rnd() ** 2;
				const p = V(x, TOP - th, z);
				const q = [
					p,
					p.clone().add(V(0.2 * (rnd() - 0.5), -l * 0.5, 0)),
					p.clone().add(V(0.8 * (rnd() - 0.5), -l, 0.3 * (rnd() - 0.5))),
				];
				cord(s, q, 0.035, b, 4);
				if (rnd() < 0.45) {
					s.of(M.concrete, 0)
						.hued(hex(ROAD).multiplyScalar(0.5))
						.block(
							b,
							[q[2].x, q[2].y - 0.12, q[2].z],
							[0.32 + 0.3 * rnd(), 0.26 + 0.25 * rnd(), 0.3],
							[rnd(), rnd(), rnd()],
							0.05,
						)
						.of(M.iron, RUST);
				}
			}
			/* the rail along its back, where there still is one */
			if (i !== 3 && i !== 6) {
				const y = TOP;
				s.of(M.iron, 0x3a3c40);
				beam(
					s,
					b,
					V(cx(i) + 0.1, y - 0.05, BACK + 0.12),
					V(cx(i) + 0.1 + 0.16 * (rnd() - 0.5), y + 0.72, BACK + 0.08),
					0.09,
				);
				if (i !== 4 && i !== N - 1) {
					for (const h of [0.4, 0.7]) {
						beam(
							s,
							b,
							V(cx(i) - 0.2, y + h, BACK + 0.1),
							V(cx(i + 1) - 0.1, y + h - 0.1 * rnd(), BACK + 0.1),
							0.06,
						);
					}
				}
			}
		}
		// ---- the arms. Up to the wrist they are the rock they came through
		for (const a of ARMS) {
			const { n, s: sd } = a;
			const W = a.wrist;
			const arm = `arm${n}`;
			const hand = `hand${n}`;
			const lp = (t: number, o = V()) =>
				a.low
					.clone()
					.lerp(W, t)
					.add(V(0.6 * Math.sin(t * 5 + a.x), 0, 0.35 * Math.sin(t * 7)))
					.add(o);
			s.of(M.rock, ROCK);
			const ts = [0, 0.25, 0.42, 0.56, 0.68, 0.79, 0.88, 0.95, 1];
			s.tube(
				(t) =>
					t < 0.93
						? [[s.bone(arm), 1]]
						: [
								[s.bone(arm), 0.5],
								[s.bone(hand), 0.5],
							],
				ts.map((t) => lp(t)),
				[2.0, 1.85, 1.65, 1.5, 1.32, 1.05, 0.8, 0.62, 0.62],
				10,
			);
			/* what stands out on it: sinews, and ledges that are only rock */
			s.of(M.hide, SKIN);
			for (const o of [-0.62, -0.1, 0.5]) {
				s.tube(
					arm,
					[
						lp(0.5, V(o * 1.6, 0, 1.25)),
						lp(0.66, V(o * 1.3, 0, 1.18)),
						lp(0.82, V(o * 1.05, 0, 0.82)),
						lp(0.96, V(o * 0.7, 0, 0.5)),
					],
					[0.16, 0.24, 0.2, 0.13],
					5,
				);
			}
			s.of(M.rock, ROCK);
			for (let k = 0; k < 16; k++) {
				const t = 0.22 + 0.58 * rnd();
				const g = rnd() * 6.283;
				const r = 1.65 - 0.75 * t;
				const p = lp(t, V(Math.cos(g) * r, 0, Math.sin(g) * r));
				s.hued(hex(ROCK).multiplyScalar(0.7 + 0.7 * rnd())).block(
					arm,
					at(p),
					[0.7 + 0.9 * rnd(), 0.3 + 0.7 * rnd(), 0.6 + 0.7 * rnd()],
					[0.4 * rnd(), g, 0.4 * (rnd() - 0.5)],
					0.12,
					[0.6, 0.7],
				);
			}
			/* the back of the hand, high over the road like the roof of something */
			s.of(M.hide, SKIN).rod(hand, at(W), at(lp(0.9)), 0.6, 0.78, 0.4);
			const C = W.clone()
				.lerp(kn(a, 1.5), 0.55)
				.add(V(0, 0.22, 0));
			s.rod(hand, at(W), at(C), 0.6, 0.56, 0.35);
			for (let i = 0; i < 4; i++) {
				const k = kn(a, i);
				s.rod(hand, at(C.clone().lerp(W, 0.25)), at(k), 0.44, 0.36, 0.3).egg(
					hand,
					at(k),
					[0.47, 0.44, 0.45],
					[0, 0, 0],
					0.12,
				);
			}
			s.rod(
				hand,
				at(C.clone().lerp(W, 0.4)),
				[a.x - 2.0 * sd, 2.7 + a.hi, -3.5],
				0.46,
				0.4,
				0.3,
			).skin(0.17);
			for (let i = 0; i < 4; i++) {
				const k = kn(a, i);
				s.tube(
					hand,
					[
						W.clone().add(V((i - 1.5) * 0.2 * sd, 0.52, 0.25)),
						C.clone()
							.lerp(k, 0.35)
							.add(V(0, 0.46, 0.16)),
						k.clone().add(V(0, 0.36, 0.12)),
					],
					[0.08, 0.13, 0.1],
					5,
				);
			}
			/*
			 * fingers: a joint too thick for what is between them, and nails that
			 * have been outside for a long time
			 */
			for (let i = 0; i < 4; i++) {
				const k = kn(a, i);
				const m = mid(a, i);
				const t = tip(a, i);
				const f = `f${n}${i}`;
				const g = `g${n}${i}`;
				s.of(M.hide, SKIN)
					.tube(
						f,
						[k, k.clone().lerp(m, 0.3), k.clone().lerp(m, 0.72), m],
						[0.42, 0.27, 0.245, 0.35],
						8,
					)
					.tube(
						g,
						[
							m.clone().add(V(0, 0.34, -0.05)),
							m.clone().add(V(0, 0.04, -0.03)),
							m
								.clone()
								.lerp(t, 0.35)
								.add(V(0, 0, -0.1)),
							m
								.clone()
								.lerp(t, 0.75)
								.add(V(0, 0.05, -0.06)),
							t.clone().add(V(0, 0.12, 0)),
						],
						[0.14, 0.35, 0.225, 0.2, 0.13],
						8,
					);
				s.of(M.bone, 0x6e6a5c).blade(
					g,
					t.clone().add(V(0, 0.42, 0.16)),
					V(0, -0.7, 0.55),
					V(0, 0.4, 1),
					0.8,
					0.3,
					0.3,
				);
			}
			s.of(M.hide, SKIN).tube(
				`t${n}`,
				[
					V(a.x - 2.0 * sd, 2.7 + a.hi, -3.5),
					V(a.x - 2.45 * sd, 1.5, -3.1),
					V(a.x - 2.35 * sd, 0.2, -2.5),
					V(a.x - 1.8 * sd, TOP - 0.85, -1.2),
					V(a.x - 1.5 * sd, TOP - 0.8, -0.35),
				],
				[0.42, 0.29, 0.38, 0.27, 0.08],
				8,
			);
			/* cable, root and weed that came up with it */
			s.of(M.wood, 0x23211d);
			for (let k = 0; k < 13; k++) {
				const p = V(
					mix(W.x, a.x, 0.7 * rnd() - 0.1),
					W.y - 0.7 - 1.6 * rnd(),
					W.z + (rnd() - 0.2) * 0.9,
				);
				const l = 1.5 + 4.5 * rnd() ** 1.5;
				cord(
					s,
					[
						p,
						p.clone().add(V(0.3 * (rnd() - 0.5), -l * 0.4, 0.1)),
						p.clone().add(V(0.5 * (rnd() - 0.5), -l * 0.75, 0)),
						p.clone().add(V(0.7 * (rnd() - 0.5), -l, 0)),
					],
					0.045 + 0.03 * rnd(),
					`w${n}`,
					3,
				);
			}
		}
		const g = done(s, 26000);
		/* on fire it stays one black shape in front of it: see states.ts */
		const G = g.getAttribute("grow").array as Float32Array;
		for (let i = 0; i < G.length; i += 4) {
			if (G[i] === 0) {
				G[i + 2] = 9;
			}
		}
		return g;
	});
}
const A = V(1, 0, 0);
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
export class Bridge extends Giant {
	/** Since they let go. */
	private off = -1;
	private grip = 0;
	/** Seconds since something was said of it. */
	told = -1;
	set(s: State, snap?: boolean, said?: keyof State) {
		super.set(s, snap, said);
		if (said && !snap) {
			this.told = Math.max(this.told, 0);
		}
	}
	constructor() {
		super(J, model(), BRIDGE, [0.8, 0.86, 1.0, 1.1, 1.22, 1.34], 7, {
			width: HALF * 2,
			height: 7,
			depth: 7,
		});
		this.ready();
	}
	get vastAt() {
		return 1e9;
	}
	protected way(_how: string, _s: State): Lane | null {
		return null;
	}
	/** Nobody is on it any more. */
	lets() {
		if (this.off < 0) {
			this.off = 0;
			this.play(0.8);
		}
	}
	get broken() {
		return this.off >= 0;
	}
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		void slow;
		if (dt && this.told >= 0) {
			this.told += dt;
		}
		if (dt && this.off >= 0) {
			this.off = Math.min(20, this.off + dt);
		}
		const t = this.t;
		const o = this.off;
		const c = (v: number) => clamp(v);
		const ice = c(w.ice);
		const iron = c(w.iron);
		const asleep = c(w.asleep);
		const loud = c(w.loud);
		const hungry = c(w.hungry);
		const kind = c(w.kind);
		const paper = c(w.paper);
		const wet = c(w.wet);
		const burn = c(w.burn);
		const tiny = this.k < 0.95 ? 1 : 0;
		const go = (1 - ice) * (1 - 0.8 * iron);
		const breath = Math.sin(t * 0.8) * go;
		const shake = (loud * 0.05 + burn * 0.02) * Math.sin(t * 41) * go;
		const near = this.him.x > 90 ? 0 : Math.exp(-((this.him.x / 7) ** 2));
		/*
		 * they take hold when somebody comes, and that is when they are seen to be
		 * hands
		 */
		this.grip += (near - this.grip) * (dt ? 1 - Math.exp(-dt * 2.6) : 1);
		const g = this.grip;
		const open = o < 0 ? 0 : smooth(0, 0.35, o);
		const sunk = o < 0 ? 0 : smooth(0.55, 3.0, o);
		// ---- the span: it hangs a little under itself, more under him, and most
		// in the hands of somebody asleep
		const sag =
			(0.1 +
				0.26 * asleep +
				0.22 * paper +
				0.12 * wet +
				0.18 * tiny +
				0.14 * near -
				0.12 * iron -
				0.14 * kind) *
			(1 - 0.7 * ice);
		for (let i = 0; i < N; i++) {
			const x = cx(i);
			const b = p.b(`d${i}`);
			const u = x / HALF;
			const near1 =
				this.him.x > 90 ? 0 : Math.exp(-(((this.him.x - x) / 1.6) ** 2));
			b.position.y +=
				-sag * Math.cos(u * 1.5) -
				0.07 * near1 * (1 - iron) +
				shake * Math.sin(i * 2.1) +
				0.03 * breath * Math.cos(u * 1.5);
			E.set(
				0.02 * Math.sin(i * 3.3) + 0.03 * loud * Math.sin(t * 13 + i),
				0,
				-sag * 0.24 * Math.sin(u * 1.5) + 0.012 * Math.sin(i * 5),
			);
			b.quaternion.setFromEuler(E);
			if (o >= 0) {
				const d = Math.max(
					0,
					o - 0.18 - 0.09 * Math.abs(i - 4) - 0.05 * (i % 3),
				);
				const y = d < 1.35 ? 9 * d * d : 16.4 + 24.3 * (d - 1.35);
				b.position.y -= y;
				b.position.x += 0.35 * d * (i - 4) * 0.4;
				b.position.z += 0.6 * d * Math.sin(i * 2.4);
				E.set(
					d * 1.3 * Math.sin(i * 1.9),
					d * 0.4 * Math.cos(i),
					d * 1.1 * Math.cos(i * 2.7),
				);
				b.quaternion.setFromEuler(E);
				if (y > 24) {
					b.scale.setScalar(0.0001);
				}
			}
		}
		// ---- the arms
		for (const [q, a] of ARMS.entries()) {
			const arm = p.b(`arm${a.n}`);
			const hand = p.b(`hand${a.n}`);
			const late = sunk;
			arm.position.y +=
				-0.35 * asleep + 0.1 * breath - 19 * late + 0.25 * kind + shake;
			arm.position.z += -1.2 * open * (1 - late) - 3 * late;
			E.set(
				0.012 * Math.sin(t * 0.6 + q * 2) * go - 0.05 * open,
				0,
				(0.01 * Math.sin(t * 0.5 + q) * go + 0.03 * asleep) * a.s,
			);
			arm.quaternion.setFromEuler(E);
			E.set(
				-0.04 * breath * 0.5 +
					0.16 * asleep -
					0.1 * kind -
					0.55 * open +
					0.05 * loud * Math.sin(t * 17 + q),
				0,
				0.03 * Math.sin(t * 0.7 + q * 3) * go,
			);
			hand.quaternion.setFromEuler(E);
			for (let i = 0; i < 4; i++) {
				const tap =
					go * (1 - g) * 0.1 * Math.max(0, Math.sin(t * 1.3 - i * 0.55 + q));
				this.turn(
					`f${a.n}${i}`,
					0.1 * (1 - g) +
						tap -
						0.05 * hungry +
						0.1 * kind * Math.max(0, Math.sin(t * 1.1 + i)) +
						0.75 * open +
						0.1 * i * open,
					0,
					0,
				);
				this.turn(
					`g${a.n}${i}`,
					0.14 * (1 - g) + tap * 1.4 - 0.08 * hungry + 0.9 * open,
					0,
					0,
				);
			}
			Q.setFromAxisAngle(A, -0.5 * open + 0.04 * hungry);
			p.b(`t${a.n}`).quaternion.copy(Q);
			this.turn(
				`w${a.n}`,
				0.05 * Math.sin(t * 0.9 + q),
				0,
				0.06 * Math.sin(t * 0.7 + q * 2),
			);
		}
		if (this.wear) {
			this.wear.breath +=
				(0.4 * smooth(0, 0.3, o) * (1 - smooth(0.6, 1.6, o)) -
					this.wear.breath) *
				(1 - Math.exp(-dt * 6));
		}
	}
}
