// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The firefly. A beetle that burnt, and went on. Its wing cases are shut over a
 * coal, and they are also a pair of lids, and the coal is looking at you. The
 * head is up at the top, no bigger than a match, and takes no part in it.
 * Sparks run down its face when it is awake. Where they land, something starts.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import type { Lane } from "./giant";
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
import { chain, Late3, limb, Spirit } from "./spirit";
import type { Nature, Weights } from "./states";

const C: P3 = [0, 1.0, 0];
const R = 0.33;
const SIDES = [
	["R", 1],
	["L", -1],
] as const;
/** Six legs, three a side: where they leave the collar, the knee, the end. */
const leg = (i: number, k: number): [P3, P3, P3] => {
	const f = i - 1;
	return [
		[-0.02 + 0.09 * f, 1.36, 0.09 * k],
		[-0.1 + 0.34 * f, 1.3 - 0.05 * Math.abs(f), 0.54 * k],
		[-0.06 + 0.42 * f, 0.22 - 0.1 * i, 0.44 * k],
	];
};
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "neck", at: [0.04, 1.4, 0], up: "root" },
	{ name: "eye", at: C, up: "neck" },
	{ name: "slit", at: [-R, 1.0, 0], up: "eye" },
	{ name: "head", at: [-0.03, 1.5, 0], up: "neck" },
	...[0, 1, 2].map(
		(i): Joint => ({ name: `d${i}`, at: [-0.24, 0.8, 0], up: "neck" }),
	),
	...SIDES.flatMap(([n, k]): Joint[] => [
		{ name: `lid${n}`, at: [0.04, 1.38, 0.05 * k], up: "neck" },
		{ name: `w${n}0`, at: [0.1, 1.4, 0.07 * k], up: "neck" },
		{ name: `w${n}1`, at: [0.14, 1.36, 0.06 * k], up: "neck" },
		{ name: `a${n}`, at: [-0.05, 1.54, 0.03 * k], up: "head" },
		...[0, 1, 2].flatMap((i): Joint[] => {
			const [a, b] = leg(i, k);
			return [
				{ name: `l${n}${i}`, at: a, up: "neck" },
				{ name: `m${n}${i}`, at: b, up: `l${n}${i}` },
			];
		}),
	]),
];
export const FIREFLY: Nature = {
	noun: "firefly",
	state: { size: -2, heat: 1, noise: -1, heart: 0, body: 0, water: 0 },
	kg: 9,
	plates: 190,
	folds: 270,
	grain: 42,
	chains: [
		{ name: "body", joints: ["neck", "eye"], stiff: 60, damp: 0.36 },
		...SIDES.flatMap(([n]) => [
			{ name: `case ${n}`, joints: [`lid${n}`], stiff: 170, damp: 0.42 },
			{ name: `feeler ${n}`, joints: [`a${n}`], stiff: 60, damp: 0.25 },
			...[0, 1, 2].map((i) => ({
				name: `leg ${n}${i}`,
				joints: [`l${n}${i}`, `m${n}${i}`],
				stiff: 40 - i * 5,
				damp: 0.28,
			})),
		]),
	],
	soles: [{ bone: "root", at: [0, 0, 0], half: [0.35, 0.35] }],
	mouth: { bone: "head", at: [-0.12, 1.5, 0], dir: [-1, 0.4, 0] },
	hot: 1,
};
function model(q: number): THREE.BufferGeometry {
	return shaped(`firefly ${q}`, () => {
		const s = new Sculpt(J);
		const rnd = rng(89);
		const fine = q >= 1;
		const g = (a: number, b: number) => (fine ? a : b);
		const c0 = V(...C);
		const patch = (
			nu: number,
			nv: number,
			at: (
				u: number,
				v: number,
			) => {
				p: THREE.Vector3;
				n: THREE.Vector3;
				hue: THREE.Color;
				open: number;
			},
			bone: string,
			mat: number,
		) => {
			const w: [number, number][] = [[s.bone(bone), 1]];
			const id = Array.from({ length: nu + 1 }, (_, i) =>
				Array.from({ length: nv + 1 }, (_, j) => {
					const o = at(i / nu, j / nv);
					return s.point(o.p, o.n, o.hue, mat, o.open, V(0, 1, 0), w);
				}),
			);
			for (let i = 0; i < nu; i++) {
				for (let j = 0; j < nv; j++) {
					s.tri(id[i][j], id[i + 1][j], id[i + 1][j + 1]).tri(
						id[i][j],
						id[i + 1][j + 1],
						id[i][j + 1],
					);
				}
			}
		};
		// ---- the coal: rings of it, hottest round the slit, fibres in between,
		// and black at the back
		s.as(K.body, 0.03);
		const white = hex(0xffe9a8);
		const gold = hex(0xff9d1e);
		const red = hex(0xb3240a);
		const dead = hex(0x1c0703);
		patch(
			g(17, 9),
			g(32, 16),
			(u, v) => {
				const a = u ** 1.25 * 2.6;
				const b = v * 6.283;
				const d = V(
					-Math.cos(a),
					Math.sin(a) * Math.sin(b),
					Math.sin(a) * Math.cos(b),
				);
				const f =
					0.5 +
					0.5 *
						Math.sin(b * 9 + 2 * Math.sin(b * 4)) *
						Math.sin(b * 23 + a * 3);
				const h = new THREE.Color();
				if (a < 0.26) {
					h.copy(white);
				} else if (a < 0.72) {
					h.copy(gold)
						.lerp(white, 0.55 * smooth(0.5, 0.26, a) + 0.25 * f)
						.lerp(red, 0.5 * smooth(0.46, 0.72, a) + 0.25 * f);
				} else {
					h.copy(red)
						.lerp(dead, 0.8 * smooth(0.95, 1.9, a))
						.multiplyScalar(
							0.55 +
								0.6 *
									Math.max(
										0,
										Math.sin(b * 7 + 3 * Math.sin(a * 6)) *
											Math.sin(a * 11 + b * 3),
									),
						);
				}
				return {
					p: c0
						.clone()
						.addScaledVector(d, R * (1 + 0.07 * smooth(0.75, 0.1, a))),
					n: d,
					hue: h,
					open:
						a < 0.72
							? 1 - 0.35 * f * smooth(0.2, 0.4, a)
							: a < 0.82
								? 0.12
								: 0.55 + 0.4 * Math.sin(b * 5 + a * 7),
				};
			},
			"eye",
			M.lamp,
		);
		s.as(K.body).of(M.pitch, 0x020101);
		{
			const pts = (side: number) =>
				Array.from({ length: g(9, 5) }, (_, i, n = g(8, 4)) => {
					const y = -1 + (2 * i) / n;
					return V(
						-R * 1.085 + 0.055 * y * y,
						1.0 + y * 0.165,
						side * 0.045 * Math.max(0, Math.cos(y * 1.5708)) ** 0.8,
					);
				});
			const a = pts(1);
			const b = pts(-1);
			for (let i = 0; i + 1 < a.length; i++) {
				s.face("slit", [a[i], a[i + 1], b[i + 1], b[i]], 0.2, V(-1, 0, 0));
			}
		}
		// ---- the lids. Chitin that has been through a fire: black, blistered, and
		// red inside
		for (const [n, k] of SIDES) {
			for (const inner of [false, true]) {
				s.as(K.body, 0.05);
				const at = (u: number, v: number) => {
					const a = mix(-0.03, 2.75, u);
					const y = mix(1.0, -1.0, v);
					const prof = Math.sqrt(
						Math.max(0, 1 - (y > 0 ? y ** 2.4 : Math.abs(y) ** 1.7)),
					);
					const r =
						(R + 0.055 - (inner ? 0.018 : 0)) *
						prof *
						(1 + 0.05 * Math.sin(v * 3.1));
					const drop = y > 0 ? y * 0.4 : y * 0.58;
					const rib = inner ? 0 : 0.01 * Math.max(0, Math.sin(a * 6.0)) * prof;
					return V(
						-Math.cos(a) * (r + rib),
						1.0 + drop,
						Math.sin(a) * (r + rib) * k,
					);
				};
				const seam = (u: number) => smooth(0.07, 0.0, u);
				const e = 0.01;
				patch(
					g(12, 6),
					g(12, 7),
					(u, v) => {
						const p = at(u, v);
						const du = at(Math.min(1, u + e), v).sub(at(Math.max(0, u - e), v));
						const dv = at(u, clamp(v + e, 0.02, 0.98)).sub(
							at(u, clamp(v - e, 0.02, 0.98)),
						);
						const m = du.cross(dv).normalize();
						const o = p.clone().sub(c0);
						if (m.dot(o) < 0) {
							m.negate();
						}
						if (m.lengthSq() < 0.5) {
							m.copy(o).normalize();
						}
						if (inner) {
							m.negate();
						}
						const blister = Math.sin(u * 31 + v * 9) * Math.sin(v * 27 + u * 5);
						return inner
							? {
									p,
									n: m,
									hue: hex(0xc4330c),
									open: clamp(0.85 - Math.abs(v - 0.5) * 1.3 - 0.35 * u),
								}
							: {
									p: p.addScaledVector(m, 0.006 * blister),
									n: m,
									hue: hex(0x0d0b0b)
										.lerp(hex(0x571606), seam(u))
										.multiplyScalar(0.8 + 0.4 * blister),
									open: 1,
								};
					},
					`lid${n}`,
					inner ? M.lamp : M.horn,
				);
			}
		}
		s.as(K.body);
		// ---- collar, and a head like the end of a match; feelers with a spark at
		// the tip
		s.of(M.leather, 0x100d0c)
			.egg("neck", [0.05, 1.41, 0], [0.13, 0.075, 0.12], [0, 0, 0], 0.03)
			.egg("head", [-0.06, 1.51, 0], [0.07, 0.055, 0.06], [0, 0, 0.3], 0.03)
			.skin(g(0.034, 0.055), () => V(0, 1, 0), 0.004, 0.03);
		for (const k of [1, -1]) {
			s.of(M.leather, 0x1a1512).blade(
				"head",
				V(-0.1, 1.49, 0.03 * k),
				V(-0.8, -0.7, -0.25 * k),
				V(0, 1, 0),
				0.09,
				0.03,
				0.5,
			);
		}
		for (const [n, k] of SIDES) {
			limb(
				s,
				[[s.bone(`a${n}`), 1]],
				[
					V(-0.06, 1.54, 0.03 * k),
					V(-0.16, 1.72, 0.1 * k),
					V(-0.14, 1.96, 0.24 * k),
					V(0.06, 2.12, 0.36 * k),
				],
				(t) =>
					0.012 * (1 - 0.5 * t) * (1 + 0.5 * Math.max(0, Math.sin(t * 40))),
				g(12, 6),
				4,
				{ mat: M.leather, hue: () => hex(0x14100e) },
			);
			s.as(K.body, 0.02)
				.of(M.lamp, 0xff8a2a)
				.block(
					`a${n}`,
					[0.07, 2.125, 0.365 * k],
					[0.026, 0.026, 0.026],
					[0.6, 0.6, 0],
					0,
				);
			s.as(K.body);
			// legs: burnt wire. At rest they hang, and they go round it like lashes
			for (let i = 0; i < 3; i++) {
				const [a, b, c] = leg(i, k).map((x) => V(...x));
				const m = a
					.clone()
					.lerp(b, 0.5)
					.add(V(0, 0.13, 0));
				limb(
					s,
					chain(s, [`l${n}${i}`, `m${n}${i}`], 0.12),
					[
						a,
						m,
						b,
						b
							.clone()
							.lerp(c, 0.5)
							.add(V(0, 0, 0.05 * k)),
						c,
						c.clone().add(V(-0.07, -0.05, -0.05 * k)),
					],
					(t) =>
						0.024 *
						(1 - 0.72 * t) *
						(1 +
							0.55 * Math.exp(-(((t - 0.4) / 0.03) ** 2)) +
							0.4 * Math.exp(-(((t - 0.8) / 0.02) ** 2))),
					g(16, 8),
					g(5, 3),
					{ mat: M.leather, hue: () => hex(0x120f0e) },
				);
				for (let j = 0; j < g(4, 0); j++) {
					const p = b.clone().lerp(c, 0.2 + 0.18 * j);
					s.of(M.leather, 0x1b1512).blade(
						`m${n}${i}`,
						p,
						V(0.5 - rnd(), -0.6, 0.7 * k),
						V(1, 0, 0),
						0.06,
						0.012,
						0.5,
					);
				}
			}
			// wings: smoked glass, holed at the edges where the fire got in
			for (let j = 0; j < 2; j++) {
				const L = j ? 0.95 : 1.3;
				const wd = j ? 0.27 : 0.33;
				const o = V(0.1 + 0.04 * j, 1.4 - 0.04 * j, 0.07 * k);
				const d = V(0.3 + 0.12 * j, j ? 0.18 : 0.62, 0.74 * k).normalize();
				const up = V(-0.75, 0.65, 0)
					.addScaledVector(d, -V(-0.75, 0.65, 0).dot(d))
					.normalize();
				const nn = V().crossVectors(d, up).normalize();
				const N = g(9, 5);
				const id: number[][] = [];
				for (let i = 0; i <= N; i++) {
					const t = i / N;
					const w0 =
						wd *
						Math.sin(Math.min(1, t * 1.12 + 0.05) * 3.14 * 0.62) *
						Math.sqrt(Math.max(0, 1 - t ** 5));
					id.push(
						[-0.35, 0.05, 0.65].map((e, m) =>
							s.point(
								o
									.clone()
									.addScaledVector(d, t * L)
									.addScaledVector(
										up,
										e *
											w0 *
											(m === 1 ? 0 : 1) *
											(1 -
												(m === 0
													? 0.35 * Math.max(0, Math.sin(i * 2.3 + j))
													: 0)),
									)
									.addScaledVector(nn, m === 1 ? 0.02 : 0),
								nn,
								hex(m === 1 ? 0x2c1a10 : 0x8a5a2c).multiplyScalar(
									0.8 + 0.4 * rnd(),
								),
								M.wing,
								0.7 + 0.3 * t,
								d,
								[[s.bone(`w${n}${j}`), 1]],
							),
						),
					);
				}
				for (let i = 0; i < N; i++) {
					for (let m = 0; m < 2; m++) {
						s.tri(id[i][m], id[i + 1][m], id[i + 1][m + 1]).tri(
							id[i][m],
							id[i + 1][m + 1],
							id[i][m + 1],
						);
					}
				}
				limb(
					s,
					[[s.bone(`w${n}${j}`), 1]],
					[
						o,
						o
							.clone()
							.addScaledVector(d, L * 0.5)
							.addScaledVector(up, 0.02),
						o.clone().addScaledVector(d, L),
					],
					(t) => 0.012 * (1 - 0.8 * t),
					g(5, 3),
					3,
					{ mat: M.leather, hue: () => hex(0x0e0b0a) },
				);
			}
		}
		// ---- what runs down it
		s.as(K.body, 0.03);
		for (let i = 0; i < 3; i++) {
			limb(
				s,
				[[s.bone(`d${i}`), 1]],
				[V(-0.24, 0.83, 0), V(-0.24, 0.79, 0), V(-0.24, 0.765, 0)],
				(t) => 0.02 * Math.sin((t * 0.85 + 0.1) * 3.14),
				4,
				5,
				{ mat: M.lamp, hue: () => hex(0xffb040) },
			);
		}
		s.as(K.body);
		return s.build();
	});
}
export class Firefly extends Spirit {
	private open = 0;
	private at3 = new Late3(16, 0.55);
	private flash = 9;
	constructor() {
		super(J, model, FIREFLY, [0.66, 0.9, 1.2, 1.8, 3.8, 5.0], 2.2, {
			width: 1.8,
			height: 2.2,
			depth: 2.2,
		});
		this.ready();
	}
	/** Under it, with all of its legs drawn aside, while it watches you do it. */
	protected way(how: string, s: State): Lane | null {
		return s.size > 0 && how !== "through" && how !== "pass"
			? { z: 0.05, done: 0.5 }
			: null;
	}
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		const t = this.t;
		const { deep, ice, wet, burn, iron, loud, kind, hungry, huge, tiny, cry } =
			this.say(w);
		void slow;
		const near = this.prey
			? smooth(-8, -3.5, this.him.x) * (1 - smooth(2, 4, this.him.x))
			: 0;
		const under =
			this.passing === 1
				? smooth(-7, -3, this.him.x)
				: this.passing === 2
					? 1 - smooth(0.6, 1.6, this.passed)
					: 0;
		this.flash += dt;
		if (this.passing === 2 && this.passed < dt * 2 && dt > 0) {
			this.flash = 0;
		}
		if (hungry > 0.5 && this.flash > 2.2) {
			this.flash = 0;
		}
		const blaze =
			smooth(0, 0.08, this.flash) * (1 - smooth(0.12, 0.8, this.flash));
		const wake =
			clamp(
				Math.max(
					this.up,
					loud,
					hungry,
					burn,
					0.9 * ice,
					0.95 * huge,
					0.55 * kind,
					0.5 * iron,
					0.6 * near,
				),
			) *
			(1 - deep);
		// ---- it hangs in the air by its wings, dips, and is suddenly a little to
		// one side
		const dart =
			Math.sign(Math.sin(t * 0.83)) * 0.16 +
			Math.sign(Math.sin(t * 1.37 + 1)) * 0.09;
		const air = (1 - deep) * (1 - iron) * (1 - 0.7 * wet);
		const pos = this.at3.go(
			(-0.25 * hungry - 0.5 * blaze * hungry + 0.1 * loud) * air,
			(0.5 * air +
				0.1 * Math.sign(Math.sin(t * 1.1)) +
				0.22 * under +
				0.1 * huge -
				0.05 * tiny) *
				air -
				0.3 * (1 - air) -
				0.2 * this.crouch,
			dart * air * wake * (1 - under),
			dt,
		);
		p.m("neck", pos.x, pos.y + 0.03 * Math.sin(t * 6) * air, pos.z);
		p.r("root", 0, 0.95 + this.look.x * 0.3 * (1 - under), 0);
		this.turn(
			"neck",
			0.1 * Math.sin(t * 1.3) * air - pos.z * 0.5 + 0.4 * iron + 0.7 * deep,
			0,
			(0.16 + 0.08 * Math.sin(t * 0.9)) * air +
				0.3 * hungry +
				0.24 * kind -
				0.2 * loud -
				0.28 * cry +
				0.1 * under +
				0.35 * wet,
		);
		// ---- the lids, and what is behind them
		const blink = smooth(0.965, 1, Math.sin(t * 0.77)) * (1 - loud);
		const to = clamp(
			(0.4 +
				0.52 * wake +
				0.3 * loud +
				0.28 * hungry +
				0.25 * cry +
				0.35 * blaze -
				0.28 * kind +
				0.12 * huge) *
				(1 - 0.97 * deep) *
				(1 - 0.85 * blink) *
				(1 - 0.45 * wet) *
				(1 - 0.4 * iron),
			0,
			1.35,
		);
		this.open += (to - this.open) * (dt ? 1 - Math.exp(-dt * 12) : 1);
		const o = this.open;
		for (const [n, k] of SIDES) {
			this.turn(
				`lid${n}`,
				-k * (1.95 * o + 0.03 * loud * Math.sin(t * 50)),
				-k * 0.35 * o,
				-0.3 * o,
			);
		}
		const jit =
			0.05 * Math.sign(Math.sin(t * 2.9)) +
			0.04 * Math.sign(Math.sin(t * 4.7 + 2));
		this.turn(
			"eye",
			0,
			this.look.x * 0.35 + 0.3 * under + 0.12 + jit * wake,
			-this.look.y * 0.5 + 0.3 * under - 0.1 * kind + jit * 0.5,
		);
		const pup = clamp(
			0.62 -
				0.38 * hungry +
				0.85 * loud +
				1.1 * kind +
				0.3 * tiny -
				0.42 * blaze +
				0.1 * Math.sin(t * 1.3),
			0.16,
			2.4,
		);
		p.b("slit").scale.set(1, 1 + 0.12 * hungry, pup);
		this.skin.uLamp.value = clamp(
			0.8 +
				0.3 * loud +
				0.8 * blaze +
				0.05 * Math.sin(t * 9) -
				0.25 * kind -
				0.35 * deep -
				0.45 * wet -
				0.55 * ice,
			0.04,
			1.4,
		);
		if (loud || blaze) {
			p.b("eye").scale.setScalar(1 + 0.1 * loud + 0.14 * blaze);
		}
		if (tiny) {
			p.b("eye").scale.setScalar(1 + 0.1 * tiny);
		}
		// ---- wings: a blur, or folded down its back
		const F = 46;
		for (const [n, k] of SIDES) {
			for (let j = 0; j < 2; j++) {
				const beat =
					Math.sin(t * F * (1 + 0.3 * loud) + j * 1.2) *
					0.42 *
					air *
					(0.6 + 0.4 * wake);
				p.r(
					`w${n}${j}`,
					-k * (beat + 0.15 * huge + 0.2 * loud - 1.0 * (1 - air) - 0.3 * kind),
					-k * (1.0 * (1 - air)),
					0.05 * j - 0.9 * (1 - air),
				);
				this.turn(
					`a${n}`,
					0.16 * k * Math.sin(t * 1.9 + k) + 0.25 * k * loud,
					0,
					0.14 * Math.sin(t * 1.4 + k) -
						0.55 * hungry * -1 -
						0.7 * loud +
						0.4 * deep,
				);
				for (let i = 0; i < 3; i++) {
					const f = i - 1;
					const sw = 0.1 * Math.sin(t * 1.6 + i * 1.4 + k) * air;
					const clasp = hungry * (0.55 + 0.25 * Math.sin(t * 3 + i));
					const tuck = Math.max(deep, 0.8 * iron);
					this.turn(
						`l${n}${i}`,
						k * (sw - 0.45 * loud - 0.85 * under + 0.15 * tuck),
						0,
						0.1 * Math.sin(t * 1.2 + i) -
							0.35 * clasp * (1 + 0.6 * f) -
							0.25 * loud * f,
					);
					this.turn(
						`m${n}${i}`,
						k *
							(-0.18 * loud -
								0.75 * under +
								0.75 * tuck +
								0.45 * clasp +
								0.5 * kind * 0.4),
						0,
						0.16 * Math.sin(t * 1.5 + i * 2) * air -
							0.45 * clasp -
							0.1 * f +
							0.9 * tuck * -f,
					);
				}
			}
		}
		for (let i = 0; i < 3; i++) {
			const c = ((t * (0.5 + 0.5 * loud) + i * 0.37) % 1) ** 1;
			const on = wake * (1 - ice) * (1 - wet) * smooth(0.1, 0.25, o);
			p.m(
				`d${i}`,
				0.05 * Math.sin(i * 7 + t * 0.2) - 0.02,
				0.1 - (1.15 + pos.y) * c * c,
				0.09 * (i - 1),
			);
			p.b(`d${i}`).scale.setScalar(
				Math.max(0.01, on * smooth(0, 0.15, c) * (1 - 0.6 * c)),
			);
		}
		if (this.wear) {
			this.wear.breath +=
				(0.45 * loud * (0.5 + 0.5 * Math.sin(t * 6)) - this.wear.breath) *
				(1 - Math.exp(-dt * 7));
			this.wear.aim(-0.8, 0.6, 0, 1.3);
			if (loud > 0.5 && this.once("noise", 0.25, dt)) {
				this.play(0.5);
				this.flash = 0;
			}
		}
	}
	/** Shut, it lies where it fell. */
	protected after() {
		const d = this.wear ? Math.max(this.wear.w.asleep, this.wear.w.iron) : 0;
		if (d > 0.02) {
			this.p.b("neck").position.y -=
				this.lowest(["neck", "eye", "lidR", "lidL"]) * Math.min(1, d);
		}
	}
}
