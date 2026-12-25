// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The wisp. A light on the marsh that wants to be followed. Close to, it is a
 * hand: cold fire on burnt bones, held out palm up, and in the palm of it a
 * small warm light that is the only kind thing for miles. It beckons. Nobody
 * has seen what it is the hand of. The arm goes back into the dark a long way
 * and comes to nothing.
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
import { chain, limb, Spirit } from "./spirit";
import type { Nature, Weights } from "./states";

/**
 * The palm is upright and faces the way it is going, -x; the fingers go up. Its
 * middle is where the gel keeps its warm light.
 */
const PALM: P3 = [-0.02, 0.95, 0.06];
const WRI: P3 = [0.04, 0.52, 0];
/** Root, way (z, y), length of each finger; the last is the thumb. */
const F: { at: P3; to: [number, number]; l: number }[] = [
	{ at: [0, 1.24, 0.225], to: [0.2, 1], l: 0.62 },
	{ at: [-0.01, 1.32, 0.078], to: [0.05, 1], l: 0.74 },
	{ at: [0, 1.29, -0.075], to: [-0.09, 1], l: 0.68 },
	{ at: [0.02, 1.2, -0.215], to: [-0.25, 1], l: 0.52 },
	{ at: [-0.04, 0.8, 0.25], to: [0.86, 0.62], l: 0.52 },
];
const SEG = [0, 0.44, 0.74, 1.0];
const pt = (i: number, t: number): P3 => {
	const f = F[i];
	const n = Math.hypot(...f.to);
	return [
		f.at[0] - 0.02 * t,
		f.at[1] + (f.to[1] / n) * f.l * t,
		f.at[2] + (f.to[0] / n) * f.l * t,
	];
};
const TAIL: P3[] = [
	[0.1, 0.34, 0],
	[0.34, 0.2, 0.02],
	[0.72, 0.14, -0.02],
	[1.16, 0.12, 0.03],
	[1.62, 0.13, 0],
];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "wrist", at: WRI, up: "root" },
	{ name: "palm", at: [0.0, 0.72, 0], up: "wrist" },
	{ name: "core", at: [-0.16, 0.98, 0.06], up: "palm" },
	...F.flatMap((_, i): Joint[] =>
		[0, 1, 2].map(
			(j): Joint => ({
				name: `p${i}${j}`,
				at: pt(i, SEG[j]),
				up: j ? `p${i}${j - 1}` : "palm",
			}),
		),
	),
	...TAIL.map(
		(at, i): Joint => ({ name: `t${i}`, at, up: i ? `t${i - 1}` : "wrist" }),
	),
	...[0, 1, 2].map(
		(i): Joint => ({
			name: `s${i}`,
			at: [0.2, 0.42, [-0.16, 0.02, 0.18][i]],
			up: "wrist",
		}),
	),
];
export const WISP: Nature = {
	noun: "wisp",
	state: { size: -1, heat: 1, noise: 0, heart: 1, body: 0, water: -1 },
	kg: 3,
	plates: 210,
	folds: 280,
	grain: 40,
	chains: [
		{ name: "hand", joints: ["wrist", "palm"], stiff: 46, damp: 0.42 },
		...F.map((_, i) => ({
			name: `finger ${i}`,
			joints: [`p${i}0`, `p${i}1`, `p${i}2`],
			stiff: 70 - i * 4,
			damp: 0.5,
		})),
		{ name: "arm", joints: TAIL.map((_, i) => `t${i}`), stiff: 22, damp: 0.38 },
		{ name: "ends", joints: ["s0", "s1", "s2"], stiff: 14, damp: 0.3 },
	],
	soles: [{ bone: "root", at: [0.1, 0, 0], half: [0.35, 0.3] }],
	mouth: { bone: "palm", at: [-0.2, 0.98, 0.06], dir: [-1, 0.4, 0] },
};
const COLD = 0x2f9c9a;
const PALE = 0xbff4ea;
function model(q: number): THREE.BufferGeometry {
	return shaped(`wisp ${q}`, () => {
		const s = new Sculpt(J);
		const rnd = rng(271);
		const fine = q >= 1;
		const g = (a: number, b: number) => (fine ? a : b);
		const char = hex(0x0c0b0b);
		const ash = hex(0x4c4a46);
		// ---- the bones. They went black a long time ago
		const bone = (b: string, A: P3, Z: P3, r: number) => {
			const a = V(...A);
			const z = V(...Z);
			limb(
				s,
				[[s.bone(b), 1]],
				[
					a.clone().lerp(z, 0.05),
					a.clone().lerp(z, 0.5),
					a.clone().lerp(z, 0.95),
				],
				(t) =>
					r *
					(0.62 + 0.75 * (2 * t - 1) ** 4 + 0.1 * (1 - t)) *
					(t > 0.985 || t < 0.015 ? 0.5 : 1),
				g(8, 4),
				g(6, 4),
				{
					mat: M.wood,
					hue: (t) => char.clone().lerp(ash, 0.6 * (2 * t - 1) ** 6),
					open: () => 0.9,
				},
			);
		};
		F.forEach((f, i) => {
			for (let j = 0; j < 3; j++) {
				bone(`p${i}${j}`, pt(i, SEG[j]), pt(i, SEG[j + 1]), 0.034 - j * 0.006);
			}
			bone(
				"palm",
				i < 4 ? [0.04, 0.7 + 0.03 * i, 0.12 - 0.075 * i] : [0.0, 0.66, 0.12],
				f.at,
				0.034,
			);
		});
		for (let i = 0; i < g(7, 4); i++) {
			const a = i * 0.9;
			s.of(M.wood, 0x15120f).block(
				"palm",
				[0.05 + 0.02 * Math.sin(a), 0.62 + 0.055 * (i % 2), -0.11 + 0.037 * i],
				[0.07, 0.06, 0.05],
				[a, a * 0.7, 0],
				0,
			);
		}
		{
			const w = chain(s, ["wrist", "t0", "t1", "t2"], 1);
			for (const k of [1, -1]) {
				limb(
					s,
					w,
					[
						V(0.05, 0.58, 0.05 * k),
						V(0.12, 0.34, 0.055 * k),
						V(0.4, 0.19, 0.05 * k),
						V(0.78, 0.16, 0.035 * k + 0.02),
					],
					(t) => 0.034 * (1 - 0.55 * t) * (1 + 0.5 * smooth(0.06, 0, t)),
					g(12, 6),
					g(6, 4),
					{
						mat: M.wood,
						hue: (t) => char.clone().lerp(ash, 0.4 * smooth(0.1, 0, t)),
					},
				);
			}
		}
		// ---- the light in its palm, and what drifts up from it
		s.as(K.body, 0.02);
		const lump = (c: P3, r: number, hue: number, o: number, b = "core") => {
			s.of(M.lamp, hue);
			const A = g(9, 6);
			const B = g(6, 4);
			let L: number[] = [];
			for (let i = 0; i <= B; i++) {
				const y = (i / B) * Math.PI;
				const l = Array.from({ length: A + 1 }, (_, k) => {
					const x = (k / A) * 6.283;
					const d = V(
						Math.sin(y) * Math.cos(x),
						Math.cos(y),
						Math.sin(y) * Math.sin(x),
					);
					return s.point(
						V(...c).addScaledVector(
							d,
							r * (1 + (d.y > 0 ? 0.55 * d.y ** 3 : 0)),
						),
						d,
						hex(hue),
						M.lamp,
						o,
						V(0, 1, 0),
						[[s.bone(b), 1]],
					);
				});
				if (i) {
					for (let k = 0; k < A; k++) {
						s.tri(L[k], L[k + 1], l[k + 1]).tri(L[k], l[k + 1], l[k]);
					}
				}
				L = l;
			}
		};
		void lump;
		limb(
			s,
			[[s.bone("core"), 1]],
			[
				V(-0.15, 0.86, 0.045),
				V(-0.18, 0.94, 0.05),
				V(-0.17, 1.05, 0.06),
				V(-0.12, 1.24, 0.05),
			],
			(t) =>
				0.075 *
					Math.sin(Math.min(1, t * 1.5 + 0.12) * 3.14) ** 0.7 *
					(t > 0.58 ? 1 : 1) +
				0.03 * (1 - t) * (t > 0.4 ? 1 : 0) +
				0.002,
			g(10, 6),
			g(8, 5),
			{ mat: M.flame, hue: () => hex(0xffffff), grow: true, pow: 1.3 },
		);
		for (let i = 0; i < 9; i++) {
			const a = rnd() * 6.28;
			const p = V(
				-0.22 + 0.16 * Math.cos(a),
				1.12 + 0.13 * i,
				0.06 + 0.13 * Math.sin(a),
			);
			s.of(M.lamp, i % 3 ? 0xffb765 : PALE).block(
				"core",
				[p.x, p.y, p.z],
				[0.016, 0.03, 0.016],
				[a, a, 0],
				0,
			);
		}
		s.as(K.body);
		// ---- and the fire it is made of. It keeps the shape of a hand because it
		// remembers one
		const from = s.tris * 3;
		const cold = hex(COLD);
		const pale = hex(PALE);
		s.of(M.gel, COLD);
		s.egg("palm", [0.01, 0.96, 0.0], [0.115, 0.34, 0.27], [0, 0, 0], 0.1)
			.egg("palm", [-0.06, 0.8, 0.17], [0.1, 0.17, 0.1], [0.5, 0, 0], 0.08)
			.egg("wrist", [0.05, 0.6, 0], [0.105, 0.17, 0.125], [0, 0, 0], 0.12);
		F.forEach((_, i) => {
			for (let j = 0; j < 3; j++) {
				s.rod(
					`p${i}${j}`,
					pt(i, SEG[j]),
					pt(i, SEG[j + 1]),
					0.071 - j * 0.013,
					0.058 - j * 0.016,
					0.045,
				);
			}
		});
		s.of(M.gel, 0x1f7f86)
			.rod("t0", [0.06, 0.5, 0], [0.12, 0.33, 0], 0.115, 0.13, 0.1)
			.rod("t0", [0.12, 0.33, 0], [0.36, 0.2, 0.02], 0.13, 0.125, 0.1)
			.rod("t1", [0.36, 0.2, 0.02], [0.72, 0.16, -0.02], 0.125, 0.1, 0.1);
		s.skin(g(0.053, 0.09), () => V(0, 1, 0), 0, 0.05);
		const lick = (
			w: Parameters<typeof limb>[1],
			L: P3[],
			r: number,
			a: number,
			b: number,
			h0 = pale,
			pw = 0.8,
		) =>
			limb(
				s,
				w,
				L.map((x) => V(...x)),
				(t) => r * (1 - t) ** pw + 0.003,
				a,
				b,
				{
					mat: M.gel,
					hue: (t) => h0.clone().lerp(cold, 0.4 + 0.6 * t),
					flat: 0.7,
				},
			);
		/*
		 * off each finger end a flame; off the back of the hand long ones; and the
		 * sleeve goes to ribbons
		 */
		F.forEach((f, i) => {
			const e = pt(i, 0.8);
			const z = pt(i, 1.0);
			const d = V(...z)
				.sub(V(...pt(i, 0.6)))
				.normalize();
			const L = 0.26 + 0.16 * rnd() + (i === 1 ? 0.12 : 0);
			lick(
				[[s.bone(`p${i}2`), 1]],
				[
					e,
					[
						z[0] + 0.02 + d.x * L * 0.4,
						z[1] + d.y * L * 0.45,
						z[2] + d.z * L * 0.45,
					],
					[z[0] + 0.1, z[1] + d.y * L * 0.6 + L * 0.42, z[2] + d.z * L * 0.6],
				],
				0.04,
				g(8, 5),
				g(6, 4),
				pale,
				0.7,
			);
			void f;
			for (let j = 0; j < 1; j++) {
				const m = pt(i, 0.22 + 0.4 * j + 0.1 * rnd());
				const l = 0.2 + 0.16 * rnd();
				lick(
					[[s.bone(`p${i}${j}`), 1]],
					[
						[m[0] + 0.02, m[1], m[2]],
						[m[0] + 0.12, m[1] + l * 0.2, m[2]],
						[
							m[0] + 0.14 + l * 0.6,
							m[1] + l * 0.7,
							m[2] + 0.03 * (rnd() - 0.5),
						],
					],
					0.05,
					5,
					5,
					cold,
					0.8,
				);
			}
		});
		for (let i = 0; i < 3; i++) {
			const z = -0.2 + 0.18 * i;
			const y = 0.8 + 0.28 * rnd();
			const l = 0.3 + 0.28 * rnd();
			lick(
				[[s.bone("palm"), 1]],
				[
					[0.05, y, z],
					[0.18, y + l * 0.3, z * 1.1],
					[0.24 + l * 0.45, y + l, z * 1.2],
				],
				0.075,
				6,
				5,
				cold,
				0.8,
			);
		}
		const tw = chain(
			s,
			TAIL.map((_, i) => `t${i}`),
			1,
		);
		lick(
			(t) => tw(0.35 + 0.65 * t),
			[
				[0.5, 0.18, 0.0],
				[1.0, 0.13, 0.02],
				[1.55, 0.12, 0.02],
				[2.65, 0.2, -0.05],
			],
			0.115,
			g(14, 7),
			g(8, 5),
			cold,
			0.75,
		);
		for (const [i, k, L] of [
			[0, -1, 0.95],
			[1, 0.1, 1.25],
			[2, 1, 0.8],
		] as const) {
			lick(
				[[s.bone(`s${i}`), 1]],
				[
					[0.12, 0.5, 0.08 * k],
					[0.36, 0.52 + 0.1 * i, 0.2 * k],
					[0.36 + L * 0.4, 0.6 + 0.12 * i, 0.26 * k],
					[0.36 + L, 0.92 + 0.14 * i, 0.16 * k],
				],
				0.075,
				g(10, 5),
				g(6, 4),
				cold,
				0.8,
			);
		}
		const o = s.build();
		o.userData.gel =
			(s as unknown as { mapped?: (i: number) => number }).mapped?.(from) ??
			from;
		/* `cast-lean` folds small faces together, and then it starts elsewhere */
		return o;
	});
}
export class Wisp extends Spirit {
	private grab = 9;
	private lie = 0;
	constructor() {
		super(J, model, WISP, [0.42, 0.92, 1.25, 1.9, 4.0, 5.4], 2.1, {
			width: 2.2,
			height: 2.1,
			depth: 1.2,
		});
		this.ready();
	}
	/**
	 * Under its fingers. They are held up out of the way, and they come down when
	 * you are through.
	 */
	protected way(how: string, s: State): Lane | null {
		return s.size > 0 && how !== "through" && how !== "pass"
			? { z: 0.85, done: 0.6 }
			: null;
	}
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		const t = this.t;
		const { deep, ice, wet, burn, iron, loud, kind, hungry, huge, tiny, cry } =
			this.say(w);
		const live = 1 - deep;
		const lay =
			this.passing === 1 && this.him.x > -6
				? 1
				: this.passing === 2
					? 1 - smooth(0.05, 0.2, this.passed)
					: 0;
		if (this.passing === 2 && this.passed < dt * 2 && dt > 0) {
			this.grab = 0;
		}
		this.lie += (lay - this.lie) * (dt ? 1 - Math.exp(-dt * 5) : 1);
		const lie = this.lie;
		this.grab += dt;
		if (hungry > 0.5 && this.grab > 2.4) {
			this.grab = 0;
		}
		const snap =
			smooth(0, 0.1, this.grab) *
			(1 - smooth(0.7, 1.5, this.grab)) *
			Math.max(hungry, this.passing === 2 ? 1 : 0);
		// ---- it floats, and gives a little ground, so that you come on
		const near = this.prey
			? smooth(-6.5, -2.0, this.him.x) * (1 - smooth(-1, 0.5, this.him.x))
			: 0;
		const shy = 0.45 * near * live * (1 - hungry) * (1 - lie);
		const y =
			(0.52 + 0.09 * Math.sin(t * 1.05)) *
				live *
				(1 - 0.8 * iron) *
				(1 - 0.6 * wet) +
			0.12 * lie +
			0.06 * deep +
			0.3 * loud +
			0.2 * huge +
			0.15 * cry -
			0.2 * hungry -
			0.2 * this.crouch;
		p.m(
			"wrist",
			shy + 0.1 * Math.sin(t * 0.7) * live - 0.35 * snap,
			y - 0.3 * deep,
			0.1 * Math.sin(t * 0.83) * live * (1 - lie),
		);
		p.r(
			"root",
			0,
			1.02 + 0.3 * lie - 0.62 * hungry + this.look.x * 0.3 * live * (1 - lie),
			0,
		);
		// ---- the whole hand: held out, thrown up, bent to a claw, shut, or laid
		// flat
		const come =
			(0.5 + 0.5 * Math.sin(t * 2.0)) ** 2 *
			live *
			(1 - Math.max(loud, hungry, ice, lie, iron));
		const tip =
			(0.14 +
				0.24 * kind +
				0.1 * come -
				0.46 * loud +
				0.6 * hungry -
				0.25 * huge +
				0.75 * deep +
				0.5 * wet +
				0.35 * iron) *
				(1 - lie) -
			0.1 * lie;
		this.turn("wrist", 0.06 * Math.sin(t * 0.9), 0.08 * Math.sin(t * 0.6), tip);
		this.turn(
			"palm",
			0.05 * Math.sin(t * 1.1),
			0,
			(0.12 +
				0.1 * come -
				0.28 * loud +
				0.35 * snap +
				0.35 * hungry +
				0.3 * deep +
				0.18 * kind) *
				(1 - lie) +
				0.22 * lie,
		);
		// each finger on its own: the first one beckons, the rest join in; the claw
		// is spread; the fist keeps the light in
		F.forEach((_, i) => {
			const th = i === 4;
			const lead = 0.5 + 0.5 * Math.sin(t * 2.0 - i * 0.55);
			const curl =
				(0.12 + 0.1 * i * (th ? 0.3 : 1)) * live * (1 - lie) +
				come * (th ? 0.12 : 0.62 - 0.05 * i) * lead +
				1.42 * deep * (th ? 0.75 : 1) -
				0.26 * loud +
				0.62 * hungry +
				0.55 * snap -
				0.08 * kind +
				0.05 * Math.sin(t * 1.7 + i) +
				0.3 * lie +
				0.25 * iron +
				0.35 * wet +
				0.18 * ice;
			const wide =
				(i - 1.5) *
				-0.13 *
				(0.75 * live +
					loud * 1.0 +
					hungry * 1.1 +
					0.5 * huge +
					0.6 * lie -
					0.7 * deep +
					0.4 * ice);
			for (let j = 0; j < 3; j++) {
				this.turn(
					`p${i}${j}`,
					(j === 0
						? th
							? 0.35 * loud + 0.35 * hungry - 0.55 * deep + 0.4 * lie
							: wide
						: 0) + (th ? -0.35 * curl : 0),
					0,
					curl * (j ? 0.95 : 0.85) * (th && !deep ? 0.7 : 1) +
						(hungry
							? 0.22 * hungry * (j === 1 ? 1.4 : j === 2 ? 0.6 : -0.9)
							: 0),
				);
			}
			if (huge) {
				p.b(`p${i}0`).scale.setScalar(1 + 0.06 * huge);
			}
			if (tiny) {
				p.b(`p${i}0`).scale.setScalar(1 - 0.12 * tiny);
			}
		});
		const pulse =
			1 + 0.1 * Math.sin(t * 2.0) + 0.7 * loud + 0.25 * kind + 0.4 * cry;
		p.b("core").scale.setScalar(
			Math.max(
				0.2,
				pulse * (1 - 0.35 * deep) * (1 - 0.5 * wet) * (1 - 0.45 * hungry),
			),
		);
		p.m(
			"core",
			-0.03 * come + 0.08 * deep,
			0.03 * Math.sin(t * 1.4) + 0.05 * loud,
			0,
		).r("core", 0, t * 0.6, 0);
		this.skin.uLamp.value = clamp(
			0.8 +
				0.12 * Math.sin(t * 2.0) +
				0.2 * loud +
				0.2 * kind -
				0.45 * deep -
				0.4 * hungry -
				0.4 * wet -
				0.3 * ice,
			0.05,
			1.3,
		);
		// ---- the arm it hasn't got
		TAIL.forEach((_, i) =>
			this.turn(
				`t${i}`,
				0.05 * Math.sin(t * 1.2 - i * 0.8),
				0.16 * Math.sin(t * 1.05 - i * 0.75) * (1 - 0.6 * iron),
				0.1 * Math.sin(t * 1.3 - i * 0.9) +
					(i === 0
						? 0.22 - tip * 0.95 - 0.3 * loud - 0.75 * lie
						: 0.02 - 0.05 * loud - 0.12 * wet - 0.12 * deep + 0.05 * lie),
			),
		);
		for (let i = 0; i < 3; i++) {
			this.turn(
				`s${i}`,
				0.1 * Math.sin(t * 1.6 + i * 2),
				0.18 * Math.sin(t * 1.3 + i * 1.7),
				0.14 * Math.sin(t * 1.9 + i) - 0.3 * wet + 0.3 - tip * 0.95,
			);
		}
		if (this.wear) {
			this.wear.breath +=
				(0.35 * loud - this.wear.breath) * (1 - Math.exp(-dt * 7));
			this.wear.aim(-0.7, 0.9, 0, 0.8);
			if (loud > 0.5 && this.once("noise", 0.2, dt)) {
				this.play(0.5);
			}
			void slow;
		}
	}
}
void mix;
