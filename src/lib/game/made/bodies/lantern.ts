// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The lantern. It was forged to keep something in. The bars come down from the
 * lid and up from the dish and shut into each other like a trap, and what sits
 * inside has been burning since the lid was closed and has had time to think.
 * It has no face but the flame, no hands but the chain it used to hang by. The
 * chain has learned a great deal.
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

const N = 11;
const LINK = 0.185;
const TOP = 1.74;
const HINGE: P3 = [0.4, 1.1, 0];
const FL = [0.4, 0.66, 0.92, 1.16];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "pan", at: [0, 0.3, 0], up: "root" },
	{ name: "lid", at: HINGE, up: "pan" },
	...FL.map(
		(y, i): Joint => ({
			name: `f${i}`,
			at: [0, y, 0],
			up: i ? `f${i - 1}` : "pan",
		}),
	),
	...(["R", "L"] as const).flatMap((n): Joint[] => {
		const k = n === "R" ? 1 : -1;
		return [
			{ name: `h${n}0`, at: [-0.02, 0.62, 0.12 * k], up: "f0" },
			{ name: `h${n}1`, at: [-0.14, 0.74, 0.27 * k], up: `h${n}0` },
		];
	}),
	...Array.from(
		{ length: N },
		(_, i): Joint => ({
			name: `c${i}`,
			at: [0, TOP + i * LINK, 0],
			up: i ? `c${i - 1}` : "lid",
		}),
	),
	{ name: "hook", at: [0, TOP + N * LINK, 0], up: `c${N - 1}` },
	{ name: "lock", at: [-0.44, 0.52, 0.18], up: "pan" },
];
export const LANTERN: Nature = {
	noun: "lantern",
	state: { size: -1, heat: 1, noise: 0, heart: 0, body: 1, water: 0 },
	kg: 610,
	plates: 200,
	folds: 260,
	grain: 40,
	chains: [
		{ name: "lid", joints: ["lid"], stiff: 260, damp: 0.34 },
		{
			name: "chain",
			joints: [...Array.from({ length: N }, (_, i) => `c${i}`), "hook"],
			stiff: 120,
			damp: 0.34,
		},
		{ name: "flame", joints: FL.map((_, i) => `f${i}`), stiff: 80, damp: 0.4 },
		{ name: "body", joints: ["pan"], stiff: 90, damp: 0.34 },
		{ name: "lock", joints: ["lock"], stiff: 40, damp: 0.15 },
	],
	soles: [0, 1, 2].map((i) => {
		const a = i * 2.094 + Math.PI;
		return {
			bone: "pan",
			at: [Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46] as P3,
			half: [0.09, 0.09] as [number, number],
		};
	}),
	mouth: { bone: "pan", at: [-0.5, 0.85, 0], dir: [-1, 0.3, 0] },
	hot: 0.55,
	bare: ["hook", ...Array.from({ length: N }, (_, i) => `c${i}`)],
};
const IRON = 0x2f3337;
const WORN = 0x5d6468;
function model(q: number): THREE.BufferGeometry {
	return shaped(`lantern ${q}`, () => {
		const s = new Sculpt(J);
		const rnd = rng(613);
		const fine = q >= 1;
		const g = (a: number, b: number) => (fine ? a : b);
		const worn = hex(WORN);
		const seg = g(24, 12);
		const rub = (p: THREE.Vector3, c: THREE.Color) => {
			c.lerp(
				worn,
				0.3 *
					smooth(
						0.2,
						0.9,
						Math.sin(Math.atan2(p.z, p.x) * 5 + p.y * 9) * Math.sin(p.y * 21),
					),
			);
		};
		// ---- the dish it stands in: thick, dented, with a lip the lower teeth are
		// riveted to
		s.of(M.cast, IRON).lathe(
			"pan",
			[0, 0, 0],
			[
				[0, 0.13],
				[0.24, 0.12],
				[0.4, 0.17],
				[0.5, 0.27],
				[0.535, 0.36],
				[0.555, 0.37],
				[0.555, 0.43],
				[0.52, 0.44],
				[0.49, 0.42],
				[0.42, 0.34],
				[0, 0.3],
			],
			seg,
			{ wob: 0.01, hue: rub, sharp: 0.7 },
		);
		s.lathe(
			"pan",
			[0, 0, 0],
			[
				[0, 0.02],
				[0.09, 0.04],
				[0.13, 0.1],
				[0.2, 0.14],
			],
			g(12, 6),
			{ hue: rub },
		);
		for (let i = 0; i < 3; i++) {
			const a = i * 2.094 + Math.PI;
			const c = Math.cos(a);
			const z = Math.sin(a);
			limb(
				s,
				[[s.bone("pan"), 1]],
				[
					V(c * 0.4, 0.24, z * 0.4),
					V(c * 0.56, 0.2, z * 0.56),
					V(c * 0.58, 0.08, z * 0.58),
					V(c * 0.5, 0.0, z * 0.5),
				],
				(t) => 0.062 * (1 - 0.72 * t),
				g(6, 3),
				g(6, 4),
				{ mat: M.cast, hue: () => hex(IRON) },
			);
		}
		// ---- the lid: a bell with its rim beaten out into points, a chimney, a
		// ring
		s.of(M.cast, IRON).lathe(
			"lid",
			[0, 0, 0],
			[
				[0.0, 1.1],
				[0.4, 1.1],
				[0.5, 1.085],
				[0.63, 1.035],
				[0.655, 1.045],
				[0.645, 1.08],
				[0.5, 1.165],
				[0.37, 1.27],
				[0.275, 1.4],
				[0.235, 1.46],
				[0.25, 1.475],
				[0.25, 1.515],
				[0.205, 1.525],
				[0.13, 1.56],
				[0.1, 1.6],
				[0.0, 1.61],
			],
			seg,
			{ wob: 0.012, hue: rub, sharp: 0.72 },
		);
		for (let i = 0; i < 8; i++) {
			const a = (i / 8) * 6.283 + 0.39;
			const c = Math.cos(a);
			const z = Math.sin(a);
			s.of(M.cast, 0x3a3f44);
			const L: THREE.Vector3[] = [
				V(c * 0.24, 1.49, z * 0.24),
				V(c * 0.33, 1.36, z * 0.33),
				V(c * 0.5, 1.18, z * 0.5),
				V(c * 0.67, 1.06, z * 0.67),
				V(c * 0.8, 1.08 + 0.05 * rnd(), z * 0.8),
			];
			limb(
				s,
				[[s.bone("lid"), 1]],
				L,
				(t) => 0.03 * (1 - 0.8 * smooth(0.72, 1, t)),
				g(8, 4),
				g(5, 3),
				{ mat: M.cast, hue: () => hex(0x3a3f44) },
			);
			if (fine) {
				s.of(M.iron, 0x6b7277).bar(
					"lid",
					[c * 0.565, 1.115, z * 0.565],
					[c * 0.575, 1.165, z * 0.575],
					0.026,
					0.016,
					6,
				);
			}
		}
		s.of(M.pitch, 0x020202);
		for (let i = 0; i < 6; i++) {
			const a = i * 1.047 + 0.2;
			s.block(
				"lid",
				[Math.cos(a) * 0.262, 1.435, Math.sin(a) * 0.262],
				[0.02, 0.055, 0.05],
				[0, -a, 0],
				0,
			);
		}
		{
			const L = Array.from({ length: g(13, 8) }, (_, i, A = g(12, 7)) => {
				const a = (i / A) * 6.283;
				return V(Math.sin(a) * 0.095, TOP - 0.055 - Math.cos(a) * 0.095, 0);
			});
			limb(s, [[s.bone("lid"), 1]], L, () => 0.026, g(12, 7), g(6, 4), {
				mat: M.iron,
				hue: () => hex(0x4a5054),
			});
		}
		// ---- the bars. Forged square, drawn to a point, and not all of them have
		// stood it: two are bent out from inside, one is gone
		const bar = (
			bone: string,
			a: number,
			y0: number,
			y1: number,
			bow: number,
			r0 = 0.505,
			r1 = 0.5,
		) => {
			const c = Math.cos(a);
			const z = Math.sin(a);
			const at = (t: number) => {
				const r =
					mix(r0, r1, t) +
					0.045 * Math.sin(t * 3.14) +
					bow * Math.sin(t * 2.6) ** 2;
				return V(c * r, mix(y0, y1, t), z * r);
			};
			limb(
				s,
				[[s.bone(bone), 1]],
				[at(0), at(0.35), at(0.7), at(1)],
				(t) =>
					0.036 *
					(1 - 0.93 * smooth(0.62, 1, t)) *
					(1 + 0.25 * smooth(0.06, 0, t)),
				g(7, 4),
				4,
				{
					mat: M.cast,
					hue: (t) => hex(IRON).lerp(worn, 0.65 * smooth(0.6, 1, t)),
				},
			);
		};
		for (let i = 0; i < 10; i++) {
			const a = Math.PI + (i - 4.5) * 0.545;
			if (i !== 7) {
				bar("lid", a, 1.09, 0.47 + 0.05 * (i % 3), i === 4 ? 0.1 : 0);
			}
		}
		for (let i = 0; i < 9; i++) {
			const a = Math.PI + (i - 4) * 0.545;
			bar(
				"pan",
				a,
				0.41,
				0.98 - 0.05 * (i % 2),
				i === 5 ? 0.13 : 0.0,
				0.515,
				0.49,
			);
		}
		for (const e of [-0.24, 0.24]) {
			s.of(M.cast, IRON).block(
				"pan",
				[0.47 * Math.cos(e), 0.74, 0.47 * Math.sin(e)],
				[0.05, 0.72, 0.1],
				[0, -e, 0],
				0.008,
			);
		}
		s.of(M.iron, 0x596064).bar(
			"pan",
			[0.44, 1.09, -0.2],
			[0.44, 1.09, 0.2],
			0.045,
			0.045,
			g(9, 5),
		);
		// the lock, still shut round a staple that isn't there
		{
			const [x, y, z] = [-0.5, 0.4, 0.2];
			s.of(M.brass, 0x7d6232).block(
				"lock",
				[x - 0.03, y - 0.13, z + 0.01],
				[0.055, 0.15, 0.13],
				[0, -0.4, 0],
				g(0.012, 0),
			);
			s.of(M.pitch, 0).block(
				"lock",
				[x - 0.06, y - 0.14, z + 0.022],
				[0.008, 0.05, 0.018],
				[0, -0.4, 0],
				0,
			);
			const L = Array.from({ length: 6 }, (_, i) => {
				const a = (i / 5) * 3.14;
				return V(
					x - 0.03 + 0.012,
					y - 0.06 + Math.sin(a) * 0.09,
					z + Math.cos(a) * 0.042,
				);
			});
			limb(s, [[s.bone("lock"), 1]], L, () => 0.012, g(6, 4), 4, {
				mat: M.iron,
				hue: () => hex(0x767d83),
			});
		}
		// ---- the chain, and the hook at the end of it, which has been sharpened
		// by something
		for (let i = 0; i < N; i++) {
			const y = TOP + i * LINK + LINK * 0.42;
			const turn = i % 2;
			const A = g(10, 6);
			const L = Array.from({ length: A + 1 }, (_, k) => {
				const a = (k / A) * 6.283;
				const h = Math.sin(a) * 0.062;
				const v = -Math.cos(a) * 0.122;
				return V(turn ? h : 0, y + v, turn ? 0 : h);
			});
			limb(s, [[s.bone(`c${i}`), 1]], L, () => 0.0265, A, g(5, 3), {
				mat: M.cast,
				hue: (t) =>
					hex(i % 3 === 1 ? 0x4a4f53 : IRON).lerp(
						worn,
						0.5 * Math.cos(t * 6.283) ** 4,
					),
			});
		}
		{
			const y = TOP + N * LINK;
			const L = [
				V(0, y - 0.03, 0),
				V(0, y + 0.1, 0),
				V(-0.02, y + 0.24, 0),
				V(-0.16, y + 0.42, 0),
				V(-0.36, y + 0.42, 0),
				V(-0.47, y + 0.26, 0),
				V(-0.44, y + 0.08, 0),
				V(-0.36, y - 0.02, 0),
			];
			limb(
				s,
				[[s.bone("hook"), 1]],
				L,
				(t) =>
					mix(0.04, 0.052, Math.sin(t * 3.14)) *
					(1 - 0.95 * smooth(0.72, 1, t)),
				g(18, 9),
				g(7, 4),
				{
					mat: M.cast,
					hue: (t) => hex(IRON).lerp(hex(0xaab2b6), 0.9 * smooth(0.66, 0.9, t)),
				},
			);
			limb(
				s,
				[[s.bone("hook"), 1]],
				[V(-0.42, y + 0.34, 0), V(-0.54, y + 0.36, 0), V(-0.6, y + 0.46, 0)],
				(t) => 0.034 * (1 - 0.95 * t),
				4,
				4,
				{ mat: M.cast, hue: (t) => hex(IRON).lerp(hex(0xaab2b6), t) },
			);
		}
		// ---- what is in it. It stands with its shoulders against the lid and
		// holds the bars
		const heat = () => hex(0xffffff);
		const fw = chain(
			s,
			FL.map((_, i) => `f${i}`),
			1,
		);
		s.as(K.body, 0.3);
		const flame = (
			w: Parameters<typeof limb>[1],
			L: THREE.Vector3[],
			r: (t: number) => number,
			a: number,
			b: number,
			t0 = 0,
		) =>
			limb(s, w, L, r, a, b, {
				mat: M.flame,
				hue: heat,
				grow: true,
				t0: t0 || 0.16,
				pow: 0.72,
				flat: 0.86,
				bump: (t, x) => 1 + 0.1 * Math.sin(x * 3 + t * 7),
			});
		flame(
			fw,
			[
				V(0.02, 0.33, 0),
				V(0.05, 0.62, 0),
				V(-0.05, 0.86, 0),
				V(-0.02, 1.06, 0.01),
				V(0.06, 1.36, 0),
			],
			(t) =>
				0.03 +
				0.31 *
					Math.sin(Math.min(1, t * 1.25 + 0.1) * 3.14) ** 0.8 *
					(1 - 0.3 * smooth(0.45, 0.62, t)) *
					(1 - 0.6 * smooth(0.75, 1, t)),
			g(13, 8),
			g(10, 6),
		);
		for (let i = 0; i < g(5, 3); i++) {
			const a = [2.5, -2.4, 0.9, -0.8, 3.1][i];
			const c = Math.cos(a);
			const z = Math.sin(a);
			const y = [0.98, 1.0, 0.92, 0.84, 1.04][i];
			flame(
				(t) => fw(0.7 + 0.3 * t),
				[
					V(c * 0.12, y, z * 0.12),
					V(c * 0.22, y + 0.13, z * 0.24),
					V(c * 0.17, y + 0.36, z * 0.2),
				],
				(t) => 0.085 * (1 - t) ** 0.8 + 0.004,
				5,
				5,
				0.45,
			);
		}
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			const w = chain(s, [`h${n}0`, `h${n}1`], 0.8);
			flame(
				w,
				[
					V(-0.02, 0.6, 0.12 * k),
					V(-0.1, 0.76, 0.26 * k),
					V(-0.26, 0.74, 0.35 * k),
					V(-0.42, 0.72, 0.3 * k),
				],
				(t) => 0.07 * (1 - 0.35 * t),
				g(8, 4),
				5,
				0.12,
			);
			for (let i = 0; i < 3; i++) {
				flame(
					[[s.bone(`h${n}1`), 1]],
					[
						V(-0.4, 0.7 + i * 0.035, 0.31 * k),
						V(-0.55, 0.69 + i * 0.055, (0.3 - 0.03 * i) * k),
						V(-0.6, 0.66 + i * 0.06, (0.21 - 0.03 * i) * k),
					],
					(t) => 0.026 * (1 - 0.8 * t),
					4,
					4,
					0.4,
				);
			}
		}
		// where a face would be: three places it does not burn
		s.as(K.body).of(M.pitch, 0x050101);
		const hole = (l: P3[]) => {
			const p = l.map((x) => V(...x));
			s.face("f2", p, 0.2, V(-1, 0, 0));
		};
		for (const k of [1, -1]) {
			hole([
				[-0.345, 0.9, 0.035 * k],
				[-0.335, 0.965, 0.1 * k],
				[-0.27, 0.985, 0.185 * k],
				[-0.29, 0.915, 0.15 * k],
				[-0.33, 0.875, 0.075 * k],
			]);
		}
		hole([
			[-0.35, 0.8, 0.06],
			[-0.34, 0.8, -0.08],
			[-0.335, 0.7, -0.045],
			[-0.34, 0.64, 0.01],
			[-0.34, 0.71, 0.05],
		]);
		s.as(K.body);
		return s.build();
	});
}
/**
 * How each link stands to the one before, for what the chain is doing. Forward
 * is +.
 */
const COIL = {
	up: [-0.62, -0.42, -0.1, 0.24, 0.42, 0.5, 0.5, 0.48, 0.42, 0.36, 0.3, 0.34],
	limp: [-1.3, -0.95, -0.55, -0.12, 0, 0.04, 0.3, 0.66, 0.36, 0.1, 0, 0.2],
	taut: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
	strike: [0.1, 0.2, 0.24, 0.26, 0.28, 0.28, 0.28, 0.26, 0.24, 0.22, 0.2, 0.1],
	rear: [-0.62, -0.42, -0.22, -0.04, 0.12, 0.3, 0.42, 0.5, 0.5, 0.46, 0.4, 0.4],
	bound: [
		-1.15, -0.95, -0.72, -0.5, -0.34, -0.4, -0.55, -0.62, -0.6, -0.55, -0.45,
		-0.3,
	],
} as const;
export class Lantern extends Spirit {
	private hop = 0;
	private blow = 9;
	private lift = 0;
	constructor() {
		super(J, model, LANTERN, [0.44, 1.0, 1.42, 2.2, 4.2, 5.4], 2.5, {
			width: 2.0,
			height: 2.5,
			depth: 1.6,
		});
		this.ready();
	}
	/** Under the hook, or, if it is small enough, past its shoulder. */
	protected way(how: string, s: State): Lane | null {
		return s.size >= 0 && how !== "through" && how !== "pass"
			? { z: 1.15, done: 0.3 }
			: null;
	}
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		const t = this.t;
		const { deep, ice, wet, burn, iron, loud, kind, hungry, huge, tiny, cry } =
			this.say(w);
		const live = 1 - deep;
		this.blow += dt;
		if (this.passing === 2 && this.passed < dt * 2 && dt > 0) {
			this.blow = 0;
		}
		if (hungry > 0.5 && this.blow > 2.6) {
			this.blow = 0;
		}
		const wind =
			smooth(0, 0.22, this.blow) * (1 - smooth(0.26, 0.36, this.blow));
		const hit =
			smooth(0.26, 0.38, this.blow) * (1 - smooth(0.7, 1.4, this.blow));
		if (dt > 0 && this.blow >= 0.38 && this.blow - dt < 0.38) {
			this.play(0.7);
			this.knock("lid", 0, 0, -7);
		}
		// ---- it rocks and gets along in hops; hung up, it swings
		const beat = (t * (1.1 + 1.6 * loud)) % 1;
		const hop =
			live *
			(1 - Math.max(kind, ice, wet, iron)) *
			Math.max(0, Math.sin(beat * 6.283)) ** 3 *
			(0.05 + 0.1 * loud + 0.05 * cry);
		this.hop = hop;
		const land =
			live * smooth(0.55, 0.62, beat) * (1 - smooth(0.62, 0.9, beat));
		this.lift += (kind - this.lift) * (dt ? 1 - Math.exp(-dt * 2.6) : 1);
		const sway = Math.sin(t * 1.25) * 0.13 * this.lift;
		p.r(
			"root",
			0,
			0.42 -
				0.25 * hungry +
				0.1 * Math.sin(t * 0.7) * live +
				this.look.x * 0.5 * live,
			0,
		);
		p.m(
			"pan",
			-0.1 * hit,
			hop +
				0.92 * this.lift +
				0.05 * Math.sin(t * 1.25) * this.lift -
				0.03 * iron -
				0.1 * this.crouch,
			0,
		);
		this.turn(
			"pan",
			0.05 * Math.sin(t * 2.1) * live * loud + sway * 0.6,
			0,
			0.05 * land +
				0.26 * hungry +
				0.1 * hit -
				0.16 * wind -
				0.1 * loud +
				0.1 * huge -
				0.42 * deep +
				sway,
		);
		if (deep) {
			p.m("pan", 0, 0.115 * deep, 0);
		}
		// ---- the lid is a jaw
		const gape =
			clamp(
				1.12 * hungry * (0.84 + 0.16 * Math.sin(t * 2.6)) +
					0.55 * loud * (0.45 + 0.55 * Math.abs(Math.sin(t * 7.5))) +
					0.5 * burn +
					0.32 * cry +
					0.18 * huge +
					0.25 * wind +
					0.02 * live * (1 + Math.sin(t * 5)),
				0,
				1.2,
			) *
			(1 - 0.8 * iron);
		this.turn("lid", 0, 0, -gape);
		if (tiny) {
			p.b("lid").scale.setScalar(1 + 0.18 * tiny);
		}
		if (huge) {
			p.b("lid").scale.setScalar(1 - 0.06 * huge);
		}
		// ---- the chain
		const C = COIL;
		for (let i = 0; i <= N; i++) {
			let a: number = C.up[i];
			a = mix(a, C.rear[i], clamp(Math.max(hungry, 0.8 * loud, huge * 0.7)));
			a = mix(a, C.taut[i], this.lift);
			a = mix(a, C.bound[i], iron);
			a = mix(a, C.limp[i], clamp(Math.max(deep, 0.85 * wet)));
			a = mix(a, C.rear[i] * 1.15, wind);
			a = mix(a, C.strike[i], hit);
			const idle =
				live *
				(1 - this.lift * 0.7) *
				(0.045 + 0.1 * loud) *
				Math.sin(t * (1.5 + 3 * loud) - i * 0.55);
			this.turn(
				i === N ? "hook" : `c${i}`,
				0.05 * live * Math.sin(t * 1.1 - i * 0.5) * (1 - this.lift),
				i === N ? 0.5 * Math.sin(t * 0.8) * live : 0,
				a + idle + (i === 0 ? gape * 0.85 : 0) - (i === 0 ? sway * 0.8 : 0),
			);
		}
		this.turn(
			"lock",
			0.2 * Math.sin(t * 2.3) * live,
			0,
			0.15 * Math.sin(t * 1.9) + 0.4 * deep,
		);
		// ---- the flame leans on the bars, and out between them
		const big =
			(1 +
				0.3 * loud +
				0.35 * burn +
				0.25 * hungry +
				0.1 * cry +
				0.1 * huge +
				0.05 * Math.sin(t * 6.1)) *
			(1 - 0.62 * deep) *
			(1 - 0.55 * wet) *
			(1 - 0.7 * ice) *
			(1 - 0.15 * iron);
		p.b("f0").scale.set(0.5 + 0.5 * big, big, 0.5 + 0.5 * big);
		for (let i = 0; i < 4; i++) {
			this.turn(
				`f${i}`,
				0.13 * Math.sin(t * 2.3 - i * 0.9) * live,
				i === 1 ? this.look.x * 0.45 + 0.12 * Math.sin(t * 0.9) : 0,
				0.1 * Math.sin(t * 3.1 - i * 1.1) * live +
					(i ? 0.1 : 0.04) +
					0.2 * hungry -
					0.1 * loud +
					(i === 3 ? -0.3 : 0),
			);
		}
		for (const [n, k] of [
			["R", 1],
			["L", -1],
		] as const) {
			p.r(
				`h${n}0`,
				0,
				0.15 * k * Math.sin(t * 1.3 + k) - 0.3 * k * hungry,
				0.1 * Math.sin(t * 1.7 + k) + 0.45 * loud * k,
			);
			p.b(`h${n}0`).scale.setScalar(
				Math.max(0.02, (1 - deep) * (1 - wet) * (1 - ice)),
			);
		}
		if (this.wear) {
			this.wear.breath +=
				(0.6 * loud * (0.5 + 0.5 * Math.sin(t * 5)) +
					0.2 * cry -
					this.wear.breath) *
				(1 - Math.exp(-dt * 7));
			this.wear.aim(-0.9, 0.7, 0, 1.1);
			if (loud > 0.5 && this.once("noise", 0.3, dt)) {
				this.play(0.9);
				this.knock("lid", 0, 0, -12);
				this.blow = 0.1;
			}
		}
	}
	/** Asleep it has gone over until it rests on its rim. */
	protected after() {
		const d = this.wear ? this.wear.w.asleep : 0;
		if (d > 0.02) {
			this.p.b("pan").position.y -= this.lowest(["pan"]) * Math.min(1, d);
		}
	}
}
