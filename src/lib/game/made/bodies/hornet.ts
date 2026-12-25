// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The hornet. A lance with wings. It took them out of a chapel, a pane at a
 * time, and it carries its sting the way a knight does: under the arm, and
 * pointed at you.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { Giant, type Lane } from "./giant";
import { coat, cord, hex, mix, pane, V } from "./odds";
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

const W0: P3 = [-0.02, 2.02, 0.15];
const W1: P3 = [0.2, 1.98, 0.14];
const LINE: P3[] = [
	[0.4, 1.72, 0],
	[0.74, 1.56, 0],
	[0.86, 1.24, 0],
	[0.58, 1.0, 0],
	[0.12, 0.95, 0],
];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "body", at: [0.05, 1.8, 0], up: "root" },
	{ name: "head", at: [-0.34, 1.78, 0], up: "body" },
	{ name: "biteR", at: [-0.62, 1.6, 0.08], up: "head" },
	{ name: "biteL", at: [-0.62, 1.6, -0.08], up: "head" },
	{ name: "hornR", at: [-0.62, 1.96, 0.07], up: "head" },
	{ name: "hornL", at: [-0.62, 1.96, -0.07], up: "head" },
	{ name: "w0R", at: W0, up: "body" },
	{ name: "w1R", at: W1, up: "body" },
	{ name: "w0L", at: [W0[0], W0[1], -W0[2]], up: "body" },
	{ name: "w1L", at: [W1[0], W1[1], -W1[2]], up: "body" },
	{ name: "waist", at: [0.36, 1.74, 0], up: "body" },
	{ name: "tail", at: LINE[2], up: "waist" },
	{ name: "lance", at: LINE[4], up: "tail" },
	...(["R", "L"] as const).flatMap((n): Joint[] => {
		const k = n === "R" ? 1 : -1;
		return [0, 1, 2].flatMap((i): Joint[] => [
			{
				name: `leg${i}${n}`,
				at: [-0.16 + i * 0.16, 1.6, 0.13 * k],
				up: "body",
			},
			{
				name: `shin${i}${n}`,
				at: [-0.34 + i * 0.36, 1.38 - 0.02 * i, 0.44 * k],
				up: `leg${i}${n}`,
			},
		]);
	}),
];
export const HORNET: Nature = {
	noun: "hornet",
	state: { size: -2, heat: 0, noise: 1, heart: -1, body: 0, water: 0 },
	kg: 21,
	plates: 260,
	folds: 340,
	grain: 50,
	chains: [
		{ name: "head", joints: ["head"], stiff: 200, damp: 0.6 },
		{ name: "jaws", joints: ["biteR", "biteL"], stiff: 700, damp: 0.7 },
		{ name: "horns", joints: ["hornR", "hornL"], stiff: 80, damp: 0.25 },
		{
			name: "sting",
			joints: ["waist", "tail", "lance"],
			stiff: 170,
			damp: 0.45,
		},
		{ name: "legs", joints: ["leg0R", "shin0R"], stiff: 120, damp: 0.4 },
	],
	soles: [
		{ bone: "root", at: [-0.2, 0, 0.3], half: [0.1, 0.1] },
		{ bone: "root", at: [0.3, 0, -0.3], half: [0.1, 0.1] },
	],
	mouth: { bone: "head", at: [-0.78, 1.55, 0], dir: [-1, 0, 0] },
};
const SHELL = 0x120f0d;
const AMBER = 0xe08a1c;
const LEAD = 0x16171a;
const GLASS = [
	0xffb52e, 0xff9a1f, 0xffc456, 0xe8741a, 0xffd98a, 0xc9521a, 0x8f2f14,
	0x2f6d86,
];
/**
 * One window: its outline from the shoulder round, cut into panes that no two
 * are alike, and leaded.
 */
function wing(
	s: Sculpt,
	bone: string,
	at: P3,
	k: 1 | -1,
	d: THREE.Vector3,
	back: THREE.Vector3,
	long: number,
	wide: number,
	rnd: () => number,
) {
	const o = V(...at);
	const U = V(d.x, d.y, d.z * k).normalize();
	const B = V(back.x, back.y, back.z * k);
	B.addScaledVector(U, -B.dot(U)).normalize();
	const N = V().crossVectors(U, B).normalize();
	const R = 7;
	const lead = (t: number) =>
		-0.05 * wide * Math.sin(Math.PI * t) - 0.05 * wide * t;
	const trail = (t: number) =>
		wide *
		(0.16 +
			0.92 *
				Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.1)) ** 0.8 *
				(t > 0.86 ? 1 - ((t - 0.86) / 0.14) ** 2 * 0.72 : 1));
	const P = (t: number, c: number) =>
		o
			.clone()
			.addScaledVector(U, long * t)
			.addScaledVector(B, mix(lead(t), trail(t), c) * smooth(-0.02, 0.1, t))
			.addScaledVector(N, 0.05 * long * Math.sin(Math.PI * t) - 0.03 * c);
	const cut = Array.from({ length: R + 1 }, (_, i) =>
		[0, 0.3 + 0.1 * (rnd() - 0.5), 0.63 + 0.12 * (rnd() - 0.5), 1].map((c, j) =>
			P(
				clamp(
					0.03 +
						0.97 * (i / R) +
						(i > 0 && i < R && j > 0 && j < 3 ? 0.06 * (rnd() - 0.5) : 0),
				),
				c,
			),
		),
	);
	const gone = 3 + Math.floor(rnd() * 14);
	s.of(M.wing, 0);
	let n = 0;
	for (let i = 0; i < R; i++) {
		for (let j = 0; j < 3; j++) {
			if (n++ === gone) {
				continue;
			}
			s.hued(
				hex(GLASS[Math.floor(rnd() ** 1.7 * GLASS.length)]).multiplyScalar(
					0.75 + 0.5 * rnd(),
				),
			);
			const [a, b, c, e] = [
				cut[i][j],
				cut[i + 1][j],
				cut[i + 1][j + 1],
				cut[i][j + 1],
			];
			if ((i + j) % 3 === 0) {
				pane(s, bone, [a, b, c], N);
				s.hued(hex(GLASS[Math.floor(rnd() * 6)]));
				pane(s, bone, [a, c, e], N);
			} else {
				pane(s, bone, [a, b, c, e], N);
			}
		}
	}
	// the leading: flat strips, both sides
	s.of(M.iron, LEAD);
	const strip = (a: THREE.Vector3, b: THREE.Vector3, r: number) => {
		const q = V().subVectors(b, a).cross(N).normalize().multiplyScalar(r);
		for (const e of [1, -1]) {
			s.face(
				bone,
				[a, b]
					.flatMap((p, i) =>
						i
							? [p.clone().add(q), p.clone().sub(q)]
							: [p.clone().sub(q), p.clone().add(q)],
					)
					.map((p) => p.addScaledVector(N, 0.008 * e)),
				1,
				N.clone().multiplyScalar(e),
			);
		}
	};
	for (let i = 0; i <= R; i++) {
		for (let j = 0; j < 4; j++) {
			if (i < R && j > 0) {
				strip(cut[i][j], cut[i + 1][j], j === 3 ? 0.013 : 0.01);
			}
			if (j < 3 && i) {
				strip(cut[i][j], cut[i][j + 1], 0.01);
			}
		}
	}
	cord(
		s,
		bone,
		cut.map((c) => c[0]),
		(t) => 0.036 - 0.022 * t,
		7,
		4,
	);
}
function model(): THREE.BufferGeometry {
	return shaped("hornet", () => {
		const s = new Sculpt(J);
		const rnd = rng(19);
		// ---- a breastplate, and a head that is mostly for looking at you
		s.of(M.lacquer, SHELL)
			.egg("body", [0.02, 1.82, 0], [0.3, 0.225, 0.21], [0, 0, -0.1], 0.06)
			.egg("body", [0.24, 1.76, 0], [0.16, 0.15, 0.14], [0, 0, 0], 0.06)
			.egg("head", [-0.47, 1.77, 0], [0.13, 0.2, 0.17], [0, 0, 0.16], 0.04)
			.rod("head", [-0.56, 1.68, 0], [-0.62, 1.56, 0], 0.085, 0.065, 0.05)
			.rod("body", [-0.26, 1.8, 0], [-0.4, 1.78, 0], 0.07, 0.06, 0.03);
		s.both((k) => {
			s.egg(
				"head",
				[-0.5, 1.8, 0.135 * k],
				[0.105, 0.175, 0.085],
				[0, 0.45 * k, 0.22],
				0.012,
			);
		});
		s.skin(0.052, () => V(1, 0, 0), 0, 0.04, 0.08);
		const eye = hex(0x3a1406);
		const rim = hex(0xb06a18);
		s.paint((p, n, c) => {
			if (p.x < -0.36) {
				const q = Math.abs(p.z);
				if (q > 0.085 && p.y > 1.64 && p.y < 1.96) {
					c.copy(eye);
					return;
				}
				if (p.y < 1.74 && p.x < -0.5) {
					c.copy(rim);
				}
				return;
			}
			if (
				Math.abs(p.x + 0.1 + 0.08 * Math.abs(p.z)) < 0.03 ||
				Math.abs(p.x - 0.17) < 0.022
			) {
				c.copy(rim);
			}
			void n;
		});
		s.of(M.bone, 0xffc76a);
		s.both((k) => {
			for (let i = 0; i < 6; i++) {
				const a = -0.8 + i * 0.42;
				const c = V(
					-0.575 + 0.05 * Math.abs(a) * Math.abs(a),
					1.8 + Math.sin(a) * 0.125,
					(0.15 + 0.038 * Math.cos(a)) * k,
				);
				const o = V(-0.75, 0.15 * Math.sin(a), 0.65 * k).normalize();
				const u = V(0, 1, 0).cross(o).normalize();
				const v = V().crossVectors(o, u);
				s.face(
					"head",
					[0, 1, 2, 3, 4, 5].map((q) =>
						c
							.clone()
							.addScaledVector(o, 0.018)
							.addScaledVector(u, Math.cos(q * 1.047) * 0.014)
							.addScaledVector(v, Math.sin(q * 1.047) * 0.02),
					),
					i === 4 ? 7 : 3.2 - i * 0.2,
					o,
				);
			}
		});
		// jaws: two sabres, crossed. Horns: swept back like the plumes on a helmet
		s.both((k, n) => {
			const b = `bite${n}`;
			s.of(M.iron, 0x8a8478);
			const l = [
				V(-0.6, 1.6, 0.085 * k),
				V(-0.74, 1.52, 0.15 * k),
				V(-0.88, 1.4, 0.1 * k),
				V(-0.95, 1.3, -0.03 * k),
			];
			cord(s, b, l, (t) => 0.042 * (1 - t) + 0.004, 5, 4);
			for (const t of [0.45, 0.62, 0.78]) {
				const p = new THREE.CatmullRomCurve3(l).getPoint(t);
				s.blade(b, p, V(-0.2, -0.2, -k), V(-1, 0, 0), 0.075, 0.035, 0.5);
			}
			s.of(M.lacquer, SHELL);
			cord(
				s,
				`horn${n}`,
				[
					V(-0.6, 1.94, 0.07 * k),
					V(-0.82, 2.2, 0.14 * k),
					V(-0.66, 2.5, 0.24 * k),
					V(-0.18, 2.62, 0.34 * k),
				],
				(t) => 0.022 - 0.014 * t,
				8,
				4,
			);
			for (let i = 0; i < 6; i++) {
				const t = 0.35 + i * 0.11;
				const p = new THREE.CatmullRomCurve3([
					V(-0.6, 1.94, 0.07 * k),
					V(-0.82, 2.2, 0.14 * k),
					V(-0.66, 2.5, 0.24 * k),
					V(-0.18, 2.62, 0.34 * k),
				]).getPoint(t);
				s.blade(
					`horn${n}`,
					p,
					V(0.8, 0.45 - 0.9 * t, 0.2 * k),
					V(0, 0, k),
					0.11,
					0.035,
					0.3,
				);
			}
		});
		s.of(M.fur, 0);
		coat(s, rnd, {
			gap: 0.55,
			wide: 0.15,
			lift: 0.6,
			lie: () => V(1, 0.2, 0),
			hue: () => hex(rnd() < 0.4 ? 0x7a4a16 : 0x15110e),
			long: (p, n) =>
				p.x > -0.3 && p.x < 0.18 && n.y > -0.2 && p.y > 1.8 ? 0.13 : 0,
		});
		// ---- the abdomen goes back, down, and forward again, in rings; and out of
		// the end of it comes the point
		{
			const c = new THREE.CatmullRomCurve3(LINE.map((p) => V(...p)));
			const N = 8;
			const R = (t: number) =>
				0.045 +
				0.205 *
					Math.sin(Math.PI * clamp(t * 0.8 + 0.1)) ** 1.1 *
					(1 - 0.35 * t);
			const hold = (t: number): [number, number][] =>
				t < 0.42
					? [[s.bone("waist"), 1]]
					: t < 0.56
						? [
								[s.bone("waist"), 0.5],
								[s.bone("tail"), 0.5],
							]
						: [[s.bone("tail"), 1]];
			s.of(M.lacquer, SHELL);
			for (let i = 0; i < N; i++) {
				const a = i / N;
				const b = (i + 1.18) / N;
				const pts = [0, 0.25, 0.8, 1].map((q) =>
					c.getPoint(Math.min(1, mix(a, b, q))),
				);
				const r0 = R(a);
				const r1 = R(Math.min(1, b));
				s.of(M.lacquer, 0).hued(hex(i % 2 ? SHELL : AMBER));
				s.tube(
					() => hold(a + 0.03),
					pts,
					[r0 * 0.8, mix(r0, r1, 0.3) * 1.02, r1 * 1.07, r1 * 0.98],
					9,
					true,
				);
			}
		}
		s.part("lance", "lance", 7800, () => {
			const a = V(0.16, 0.95, 0);
			const b = V(-2.45, 0.86, 0);
			const p = (t: number) =>
				a
					.clone()
					.lerp(b, t)
					.add(V(0, 0.05 * Math.sin(Math.PI * t), 0));
			s.of(M.brass, 0xc98f35);
			const q = (t: number): P3 => {
				const v = p(t);
				return [v.x, v.y, v.z];
			};
			s.bar("lance", q(0.0), q(0.045), 0.095, 0.15, 9).bar(
				"lance",
				q(0.045),
				q(0.075),
				0.155,
				0.06,
				9,
			);
			s.of(M.iron, 0xa9a59a);
			const n = 14;
			for (let e = 0; e < 3; e++) {
				let last: number[] | null = null;
				const id: number[][] = [];
				for (let i = 0; i <= n; i++) {
					const t = 0.07 + 0.93 * (i / n);
					const r = 0.058 * (1 - (i / n) ** 1.6) + 0.002;
					const g = i * 0.62 + (e / 3) * Math.PI * 2;
					const c = p(t);
					const w: [number, number][] = [[s.bone("lance"), 1]];
					const at = (g0: number, k: number) =>
						c.clone().add(V(0, Math.cos(g0) * r * k, Math.sin(g0) * r * k));
					const nn = V(0, Math.cos(g + 1.05), Math.sin(g + 1.05));
					const l = [
						s.vert(
							at(g, 1.15),
							V(0, Math.cos(g + 0.5), Math.sin(g + 0.5)),
							w,
							V(-1, 0, 0),
							1,
						),
						s.vert(at(g + 1.05, 0.72), nn, w, V(-1, 0, 0), 0.6),
						s.vert(
							at(g + 2.094, 1.15),
							V(0, Math.cos(g + 1.6), Math.sin(g + 1.6)),
							w,
							V(-1, 0, 0),
							1,
						),
					];
					if (last) {
						s.tri(last[0], last[1], l[1])
							.tri(last[0], l[1], l[0])
							.tri(last[1], last[2], l[2])
							.tri(last[1], l[2], l[1]);
					}
					last = l;
					id.push(l);
				}
			}
			// barbs, and a rag of whoever it was last
			s.of(M.iron, 0xa9a59a);
			for (let i = 0; i < 6; i++) {
				const t = 0.7 + 0.045 * i;
				for (const k of [1, -1]) {
					s.blade(
						"lance",
						p(t),
						V(0.9, 0.55 * k, 0.2 * k),
						V(0, 0, 1),
						0.1 - 0.008 * i,
						0.03,
						0.5,
					);
				}
			}
		});
		// ---- legs. The first pair has hold of the lance
		s.both((k, n) => {
			for (let i = 0; i < 3; i++) {
				const a = V(-0.16 + i * 0.16, 1.62, 0.13 * k);
				const b = V(-0.34 + i * 0.36, 1.38 - 0.02 * i, 0.44 * k);
				const e =
					i === 0
						? V(-0.46, 0.98, 0.07 * k)
						: V(0.16 + i * 0.34, 0.86 - 0.12 * i, 0.4 * k);
				s.of(M.lacquer, SHELL);
				cord(
					s,
					`leg${i}${n}`,
					[
						a,
						a
							.clone()
							.lerp(b, 0.5)
							.add(V(0, 0.05, 0.02 * k)),
						b,
					],
					(t) => 0.04 - 0.014 * t,
					3,
					4,
				);
				s.hued(hex(AMBER));
				cord(
					s,
					`shin${i}${n}`,
					[
						b,
						b
							.clone()
							.lerp(e, 0.5)
							.add(V(i ? 0.05 : -0.04, 0, 0.02 * k)),
						e,
					],
					(t) => 0.03 - 0.018 * t,
					4,
					4,
				);
				s.hued(hex(SHELL));
				for (let q = 1; q < 4; q++) {
					s.blade(
						`shin${i}${n}`,
						b.clone().lerp(e, q * 0.23),
						V(0.5, -0.5, 0.6 * k),
						V(0, 0, k),
						0.07,
						0.02,
						0.5,
					);
				}
				s.blade(
					`shin${i}${n}`,
					e,
					V(i ? 0.6 : -0.3, -1, i ? 0.1 * k : -0.9 * k),
					V(1, 0, 0),
					0.11,
					0.035,
					0.5,
				);
			}
		});
		// ---- wings
		s.both((k, n) => {
			wing(
				s,
				`w0${n}`,
				W0,
				k,
				V(0.42, 0.78, 0.55),
				V(1, -0.25, 0.1),
				1.62,
				0.5,
				rnd,
			);
			wing(
				s,
				`w1${n}`,
				W1,
				k,
				V(0.86, 0.34, 0.62),
				V(0.55, -0.9, 0.1),
				1.08,
				0.38,
				rnd,
			);
		});
		s.as(K.body);
		return s.build(6500);
	});
}
export class Hornet extends Giant {
	private q = { y: 0, x: 0, pitch: 0, aim: 0, spread: 0, land: 0 };
	private hit = 9;
	private went = 0;
	constructor() {
		super(J, model(), HORNET, [0.56, 0.95, 1.45, 2.3, 4.7, 5.6], 2.8, {
			width: 3.4,
			height: 3.1,
			depth: 2.6,
		});
		this.ready();
	}
	/** Beside the lance, while it is still making up its mind. */
	protected way(how: string, s: State): Lane | null {
		return (how === "climb" || how === "tiptoe") && s.size > 0
			? { z: 0.72, done: 0.3 }
			: null;
	}
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		const t = this.t;
		const c = (v: number) => clamp(v);
		const deep = c(w.asleep);
		const kind = c(w.kind) * (1 - deep);
		const loud = c(w.loud) * (1 - deep);
		const hungry = c(w.hungry) * (1 - deep);
		const ice = c(w.ice);
		const burn = c(w.burn);
		const wet = c(w.wet);
		const iron = c(w.iron);
		const huge = c(w.huge);
		const tiny = c(w.tiny);
		const cry =
			this.act_ === "notice" || this.act_ === "become" || this.act_ === "strain"
				? smooth(0, 0.1, this.at) * (1 - smooth(0.5, 1.0, this.at)) * (1 - deep)
				: 0;
		this.hit += dt;
		if (this.passing === 2 && this.went !== 2) {
			this.hit = 0;
		}
		this.went = this.passing;
		const calm = Math.max(deep, kind, iron, wet, ice);
		if (this.hit > 2.6 - 1.2 * hungry && calm < 0.5) {
			this.hit = 0;
		}
		/* it draws back; it goes */
		const wind = smooth(0, 0.5, this.hit) * (1 - smooth(0.52, 0.6, this.hit));
		const lunge =
			this.hit < 1.5
				? smooth(0.52, 0.62, this.hit) * (1 - smooth(0.75, 1.3, this.hit))
				: 0;
		const force = 0.45 + 0.55 * Math.max(hungry, huge);
		const q = this.q;
		const e = dt ? 1 - Math.exp(-dt * 7 * slow ** 0.5) : 1;
		const land = Math.max(deep, iron, 0.92 * wet, 0.8 * kind);
		const to = {
			y:
				-0.86 * land -
				0.1 * hungry +
				0.35 * loud +
				0.25 * huge +
				0.2 * burn -
				0.5 * this.crouch,
			x: 0,
			pitch:
				0.1 +
				0.26 * hungry -
				0.42 * loud -
				0.2 * burn -
				0.12 * ice +
				0.12 * deep,
			aim: 0.95 * deep + 0.75 * wet + 0.62 * kind + 0.3 * iron,
			spread: loud,
			land,
		};
		for (const n in q) {
			q[n as "x"] += (to[n as "x"] - q[n as "x"]) * e;
		}
		const fly = 1 - clamp(q.land * 1.15);
		const hum = 0.05 * Math.sin(t * 3.1) + 0.03 * Math.sin(t * 5.3);
		p.r("root", 0, 0.4 - 0.1 * huge, 0);
		p.m(
			"body",
			(0.3 * wind - 0.62 * lunge) * force + 0.05 * Math.sin(t * 1.9) * fly,
			q.y + hum * fly + 0.1 * wind - 0.1 * lunge,
			0.07 * Math.sin(t * 2.3) * fly,
		).r(
			"body",
			0.07 * Math.sin(t * 2.3) * fly,
			0.06 * Math.sin(t * 1.3) * fly,
			q.pitch + 0.03 * Math.sin(t * 2.7) * fly - 0.14 * wind + 0.1 * lunge,
		);
		if (tiny) {
			p.b("head").scale.setScalar(1 + 0.4 * tiny);
		}
		const y = this.look.x * (1 - deep);
		const u = -this.look.y;
		const tick = Math.sign(Math.sin(t * 2.7)) * 0.12 * (1 - calm);
		this.turn(
			"head",
			tick,
			y * 0.6 + tick,
			-q.pitch * 0.55 +
				0.05 +
				0.3 * deep +
				0.25 * wet +
				0.18 * kind +
				u * 0.4 -
				0.15 * cry,
		);
		const gnash =
			clamp(
				0.12 +
					0.18 * Math.max(0, Math.sin(t * 6)) +
					0.55 * loud +
					0.45 * hungry * (0.5 + 0.5 * Math.sin(t * 13)) +
					0.5 * cry +
					0.4 * ice +
					0.3 * burn,
				0,
				0.8,
			) *
			(1 - deep) *
			(1 - 0.8 * kind);
		this.turn("biteR", 0, -gnash * 0.8, 0).turn("biteL", 0, gnash * 0.8, 0);
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			this.turn(
				`horn${n}`,
				0.1 * Math.sin(t * 2.1 + k) * (1 - calm),
				0.2 * k * loud,
				0.1 * Math.sin(t * 1.7) +
					0.3 * loud -
					0.55 * hungry * 0.5 +
					0.55 * wet -
					0.35 * deep -
					0.3 * lunge,
			);
		}
		// ---- the lance is held level whatever it is held by; at rest it is let
		// down
		const back = -(q.pitch + 0.02);
		this.turn(
			"waist",
			0,
			0.06 * Math.sin(t * 1.3),
			0.05 * Math.sin(t * 1.9) * fly - 0.2 * loud + 0.1 * wind * force,
		);
		this.turn("tail", 0, 0, 0.18 * loud - 0.12 * wind * force + 0.16 * lunge);
		this.turn(
			"lance",
			0,
			y * 0.22,
			back * 0.85 +
				0.13 * (1 - q.aim) +
				0.1 * q.aim -
				0.16 * loud * 0 +
				0.02 * Math.sin(t * 2.7),
		);
		p.m("waist", 0, 0.34 * q.aim * clamp(q.land), 0);
		p.m("lance", -0.1 * lunge, 0, 0);
		// ---- wings: too quick to see, so what is seen is where they stop
		const F = t * 46;
		const amp = (0.34 + 0.1 * loud) * fly * (1 - ice);
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			for (const i of [0, 1]) {
				const b = Math.sin(F + i * 0.9) * amp;
				const fold = Math.max(deep, 0.85 * wet, 0.7 * iron);
				p.r(
					`w${i}${n}`,
					k *
						(b +
							(i ? 0.1 : -0.1) +
							0.28 * loud -
							0.3 * lunge +
							0.42 * fold * (i ? 0.7 : 1) +
							0.3 * kind),
					k * (-0.2 * loud + 0.75 * fold * (i ? 0.45 : 0.75) + 0.12 * lunge),
					-(0.12 * loud - 0.58 * lunge * 0.5) -
						1.02 * fold * (i ? 0.4 : 0.9) -
						0.42 * kind * (i ? 0.2 : 0.6),
				);
			}
		}
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			for (let i = 0; i < 3; i++) {
				const d = i === 0 ? 0 : 0.14 * Math.sin(t * 2.3 + i + k) * fly;
				p.r(
					`leg${i}${n}`,
					k * (-0.1 * q.land - 0.35 * loud * (i ? 1 : 0.5)),
					0,
					d + (i ? 0.35 * lunge + 0.2 * hungry : 0) - 0.18 * q.land * (i - 1),
				);
				p.r(
					`shin${i}${n}`,
					k * 0.15 * q.land,
					0,
					-d * 0.6 +
						(i ? 0.25 * hungry - 0.4 * q.land * (i - 1.2) : -0.7 * loud),
				);
			}
		}
		if (this.wear) {
			this.wear.breath +=
				(0.35 * loud * (0.5 + 0.5 * Math.sin(t * 4)) - this.wear.breath) *
				(1 - Math.exp(-dt * 9));
			this.wear.aim(-0.8, 0.1, 0, 1.6);
			if (
				loud > 0.5 &&
				this.since.noise !== undefined &&
				this.since.noise > 0.2 &&
				this.since.noise - dt / slow <= 0.2
			) {
				this.play(1);
			}
		}
	}
	protected after() {
		const g = this.q.land;
		if (g < 0.02) {
			return;
		}
		const low = this.lowest();
		const p = this.p;
		p.b("body").position.y += (0.01 - low) * smooth(0.3, 0.9, g);
	}
}
