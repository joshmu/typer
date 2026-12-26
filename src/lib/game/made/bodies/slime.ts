// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The slime. It ate somebody, some time ago, all of him at once, and two things
 * of his it never got through: his helmet, in which there is still a light on,
 * and his sword. It has no bones of its own. It uses the sword for one.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { Giant, type Lane } from "./giant";
import { hex, V } from "./lay";
import { clamp, type Joint, K, M, type P3, Sculpt, smooth } from "./sculpt";
import type { Nature, Weights } from "./states";

/**
 * Where the helmet hangs in it, how far it is turned to the reader, and how
 * much too large it was for him.
 */
const HE: P3 = [-0.13, 1.04, 0.265];
const TURN = 0.55;
const BIG = 1.16;
/**
 * The arm it strikes with: shoulder, elbow, fist. It goes up out of the back of
 * it and comes down in front.
 */
const SH: P3 = [0.14, 1.56, 0];
const EL: P3 = [-0.28, 2.3, 0.02];
const FI: P3 = [-1.14, 2.02, 0.04];
/** The arm it drags itself along by, which stays where it is put. */
const SL: P3 = [-0.1, 1.16, -0.26];
const EB: P3 = [-0.7, 0.92, -0.44];
const PA: P3 = [-1.06, 0.12, -0.34];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "base", at: [0, 0.22, 0], up: "root" },
	{ name: "mid", at: [0, 0.85, 0], up: "base" },
	{ name: "top", at: [0.02, 1.42, 0], up: "mid" },
	{ name: "helm", at: HE, up: "mid" },
	{ name: "boot", at: [0.5, 0.4, 0.4], up: "base" },
	{ name: "armR", at: SH, up: "top" },
	{ name: "foreR", at: EL, up: "armR" },
	{ name: "handR", at: FI, up: "foreR" },
	{ name: "armL", at: SL, up: "mid" },
	{ name: "foreL", at: EB, up: "root" },
	{ name: "handL", at: PA, up: "root" },
	{ name: "trail0", at: [0.8, 0.18, 0], up: "root" },
	{ name: "trail1", at: [1.35, 0.12, 0.05], up: "trail0" },
	{ name: "trail2", at: [1.85, 0.08, 0.14], up: "trail1" },
];
export const SLIME: Nature = {
	noun: "slime",
	state: { size: -2, heat: 0, noise: -1, heart: 0, body: 0, water: 1 },
	kg: 640,
	plates: 110,
	folds: 330,
	bare: ["handR", "helm"],
	chains: [
		{ name: "body", joints: ["mid", "top"], stiff: 60, damp: 0.3 },
		{ name: "helmet", joints: ["helm"], stiff: 26, damp: 0.22 },
		{
			name: "striking arm",
			joints: ["armR", "foreR", "handR"],
			stiff: 52,
			damp: 0.38,
		},
		{
			name: "trail",
			joints: ["trail0", "trail1", "trail2"],
			stiff: 24,
			damp: 0.7,
		},
	],
	soles: [{ bone: "root", at: [0, 0, 0], half: [0.62, 0.52] }],
	mouth: { bone: "top", at: [-0.42, 1.42, 0.1], dir: [-1, 0.2, 0] },
};
/**
 * The light in the helmet is what lights it: brightest round that, and dark at
 * its ends. One colour, and nothing else in the cast has it. The light one is
 * what is thick in the middle of it, the other is what you look through.
 */
const THICK = 0xa9cc22;
const UNDER = 0x174a1a;
const GEL = 0x2a6a1c;
/** What it carries is black, all of it, so that it is seen to be inside. */
const DARK = 0x0a0c0d;
const STEEL = 0xaab4b8;
function model(): THREE.BufferGeometry {
	return shaped("slime", () => {
		const s = new Sculpt(J);
		// ---- the helmet: a bucket with a slit in it, and the slit is lit
		{
			const [hx, hy, hz] = HE;
			const b = "helm";
			const at = (x: number, y: number, z: number): P3 => [
				hx + BIG * (x * Math.cos(TURN) + z * Math.sin(TURN)),
				hy + BIG * y,
				hz + BIG * (z * Math.cos(TURN) - x * Math.sin(TURN)),
			];
			const L = (l: [number, number][]) =>
				l.map(([r, y]) => [r * BIG, y * BIG] as [number, number]);
			s.of(M.iron, DARK).lathe(
				b,
				HE,
				L([
					[0.262, -0.32],
					[0.225, -0.24],
					[0.208, -0.1],
					[0.214, 0.03],
					[0.206, 0.06],
					[0.168, 0.2],
					[0.085, 0.33],
					[0.0, 0.385],
				]),
				10,
				{ wob: 0.02 },
			);
			s.block(
				b,
				at(-0.215, -0.03, 0),
				[0.035 * BIG, 0.3 * BIG, 0.034 * BIG],
				[0, TURN, 0],
				0.006,
			);
			/* the comb, bent where it happened */
			s.face(
				b,
				[
					at(-0.205, 0.1, 0),
					at(-0.17, 0.3, 0.01),
					at(0.02, 0.47, 0.02),
					at(0.17, 0.33, 0.01),
					at(0.1, 0.3, 0),
				].map((q) => V(...q)),
				1,
				V(Math.sin(TURN), 0, Math.cos(TURN)),
			);
			s.as(K.body, 0.02).of(M.lamp, 0xffd84a);
			const slit = (z0: number, z1: number, y0: number, y1: number) => {
				const N = 4;
				const R = 0.222;
				for (let i = 0; i < N; i++) {
					const q = (t: number, y: number) => {
						const a = (z0 + (z1 - z0) * t) / 0.215;
						const p = at(-Math.cos(a) * R, y, Math.sin(a) * R);
						return V(p[0], p[1], p[2]);
					};
					const t0 = i / N;
					const t1 = (i + 1) / N;
					const m = q((t0 + t1) / 2, 0);
					const c = V(hx, hy, hz);
					s.face(
						b,
						[q(t0, y0), q(t1, y0), q(t1, y1), q(t0, y1)],
						2.0,
						m.sub(c),
					);
				}
			};
			slit(-0.195, -0.035, 0.01, 0.046);
			slit(0.035, 0.195, 0.01, 0.046);
			s.as(K.body);
		}
		// ---- one of his boots, sole up. The other has gone
		{
			const b = "boot";
			const tip = 2.5;
			const [x, y, z] = (J.find((q) => q.name === b) as Joint).at;
			const T = (px: number, py: number): P3 => [
				x + px * Math.cos(tip) - py * Math.sin(tip),
				y + px * Math.sin(tip) + py * Math.cos(tip),
				z,
			];
			s.of(M.leather, DARK)
				.bar(b, T(0.02, -0.1), T(0.03, 0.18), 0.082, 0.1, 7)
				.block(
					b,
					T(-0.05, -0.12),
					[0.27, 0.1, 0.14],
					[0, 0, tip],
					0.02,
					[0.85, 0.85],
				)
				.block(b, T(0.05, -0.185), [0.1, 0.05, 0.13], [0, 0, tip], 0.005);
		}
		// ---- the sword, which is the bone of its arm: black as far as it is in
		// it, bright from where it comes out
		{
			const b = "handR";
			const d = V(-0.9, -0.43, 0.02).normalize();
			const u = V(-0.43, 0.9, 0).normalize();
			const w = V(0, 0, 1);
			const o = V(FI[0], FI[1], FI[2] + 0.06).addScaledVector(d, -0.46);
			const q = (a: number, e: number, t: number) =>
				o
					.clone()
					.addScaledVector(d, a)
					.addScaledVector(u, e)
					.addScaledVector(w, t);
			const cut = 0.98;
			const L = 2.16;
			const wide = (a: number) => 0.128 - 0.04 * (a / L);
			for (const [a0, a1, hue] of [
				[0.02, cut, DARK],
				[cut, L - 0.24, STEEL],
				[L - 0.24, L, STEEL],
			] as const) {
				s.of(M.steel, hue);
				const w0 = wide(a0);
				const w1 = a1 === L ? 0.002 : wide(a1);
				const h0 = 0.026;
				const h1 = a1 === L ? 0.002 : 0.026;
				for (const k of [1, -1]) {
					for (const e of [1, -1]) {
						s.face(
							b,
							[
								q(a0, 0, h0 * k),
								q(a0, w0 * e, 0),
								q(a1, w1 * e, 0),
								q(a1, 0, h1 * k),
							],
							1,
							V()
								.addScaledVector(w, k)
								.addScaledVector(u, 0.35 * e),
						);
					}
				}
			}
			const G = (a: number, e: number): P3 => q(a, e, 0).toArray() as P3;
			s.of(M.iron, DARK)
				.bar(b, G(0, -0.2), G(0, 0), 0.03, 0.036, 6)
				.bar(b, G(0, 0), G(0, 0.2), 0.036, 0.03, 6)
				.bar(b, G(-0.3, 0), G(0, 0), 0.026, 0.028, 6)
				.bar(b, G(-0.38, 0), G(-0.29, 0), 0.04, 0.052, 7);
		}
		/**
		 * The hand: three fingers and a thumb, open, with the blade coming out of
		 * the middle of it.
		 */
		const claw = (r: number) => {
			for (const [ax, ay, z, bx, by, cx, cy, w] of [
				[-1.3, 2.1, -0.2, -1.82, 2.12, -2.16, 1.72, 0.112],
				[-1.34, 1.98, 0.14, -1.8, 1.84, -2.02, 1.38, 0.116],
				[-1.24, 1.9, 0.3, -1.54, 1.6, -1.6, 1.1, 0.11],
				[-1.02, 1.9, 0.22, -1.08, 1.56, -1.28, 1.2, 0.098],
			] as const) {
				const c = new THREE.CatmullRomCurve3([
					V(ax, ay, z * 0.8),
					V((ax + bx) / 2, (ay + by) / 2 + 0.03, z),
					V(bx, by, z * 1.15),
					V((bx + cx) / 2 - 0.05, (by + cy) / 2 + 0.05, z * 1.1),
					V(cx, cy, z),
				]);
				const N = 8;
				s.tube(
					"handR",
					Array.from({ length: N + 1 }, (_, i) => c.getPoint(i / N)),
					[1.0, 0.86, 0.74, 0.8, 0.96, 0.78, 0.52, 0.28, 0.04].map(
						(k) => k * w * r,
					),
					6,
				);
			}
		};
		// ---- itself, twice: first what is thick in the middle of it and lets
		// nothing through. It keeps to the far side, so what it carries hangs in
		// front of it
		const both = (r: number, dz: number, k: number) => {
			const e = (b: string, c: P3, h: P3, rot: P3 = [0, 0, 0]) =>
				s.egg(
					b,
					[c[0], c[1], c[2] + dz],
					[h[0] * r, h[1] * r, h[2] * r],
					rot,
					k,
				);
			const rod = (b: string, a: P3, c: P3, ra: number, rb: number) =>
				s.rod(
					b,
					[a[0], a[1], a[2] + dz],
					[c[0], c[1], c[2] + dz],
					ra * r,
					rb * r,
					k,
				);
			e("base", [0.32, 0.46, 0], [0.7, 0.5, 0.56]);
			e("mid", [0.02, 0.98, 0], [0.56, 0.56, 0.52], [0, 0, 0.25]);
			e("top", [0.18, 1.46, -0.02], [0.5, 0.42, 0.47]);
			rod("armR", SH, [EL[0] + 0.06, EL[1] - 0.04, EL[2]], 0.4, 0.23);
			rod("foreR", EL, FI, 0.23, 0.185);
			e(
				"handR",
				[FI[0] - 0.1, FI[1] - 0.05, FI[2]],
				[0.3, 0.215, 0.32],
				[0, 0, 0.55],
			);
			rod("armL", SL, EB, 0.27, 0.185);
			rod("foreL", EB, [PA[0] + 0.04, PA[1] + 0.1, PA[2]], 0.18, 0.17);
		};
		s.of(M.cloth, THICK);
		both(0.9, -0.105, 0.16);
		s.egg("base", [0.1, 0.06, -0.02], [0.84, 0.12, 0.58], [0, 0, 0], 0.16);
		s.egg("trail0", [0.95, 0.09, 0], [0.42, 0.1, 0.24], [0, 0, 0], 0.12);
		s.egg(
			"handL",
			[PA[0] - 0.04, 0.09, PA[2] - 0.02],
			[0.23, 0.11, 0.18],
			[0, 0, 0],
			0.08,
		);
		s.skin(0.129, () => V(0, -1, 0), 0, 0.16);
		claw(0.8);
		/* what runs off the arm, and has not let go */
		for (const [b, x, y, l, w] of [
			["foreR", -0.52, 2.0, 0.74, 0.06],
			["foreR", -0.84, 1.9, 0.42, 0.05],
			["armR", -0.2, 1.92, 0.52, 0.055],
		] as const) {
			s.tube(
				b,
				[0, 0.3, 0.62, 0.82, 0.93, 1].map((t) =>
					V(x + 0.02 * Math.sin(t * 5), y - l * t, 0.02),
				),
				[1.7, 0.55, 0.38, 0.85, 0.7, 0.05].map((k) => k * w),
				5,
			);
		}
		{
			const a = hex(THICK);
			const z = hex(UNDER);
			s.paint((p, _n, c) => {
				if (
					Math.abs(c.r - a.r) + Math.abs(c.g - a.g) + Math.abs(c.b - a.b) <
					0.01
				) {
					c.lerp(
						z,
						smooth(
							0.28,
							1.02,
							Math.hypot(
								(p.x - HE[0] - 0.05) * 0.95,
								p.y - HE[1] - 0.1,
								(p.z - 0.1) * 0.6,
							),
						),
					);
				}
			});
		}
		const from = s.tris * 3;
		s.of(M.gel, GEL).as(K.body, 1);
		both(1, 0, 0.16);
		s.egg("base", [0.16, 0.08, 0], [0.98, 0.17, 0.72], [0, 0, 0], 0.22).egg(
			"handL",
			[PA[0] - 0.06, 0.09, PA[2]],
			[0.27, 0.13, 0.22],
			[0, 0, 0],
			0.08,
		);
		for (const [i, z] of [-0.15, 0, 0.15].entries()) {
			s.rod(
				"handL",
				[PA[0] - 0.14, 0.08, PA[2] + z * 0.7],
				[PA[0] - 0.4 - 0.05 * (i % 2), 0.045, PA[2] + z * 1.25],
				0.062,
				0.036,
				0.05,
			);
		}
		s.egg("trail0", [1.0, 0.1, 0.0], [0.56, 0.16, 0.36], [0, 0, 0], 0.18)
			.egg("trail1", [1.5, 0.06, 0.05], [0.42, 0.1, 0.22], [0, 0, 0], 0.12)
			.egg("trail2", [1.92, 0.04, 0.14], [0.3, 0.06, 0.12], [0, 0.2, 0], 0.1)
			.egg("trail2", [2.28, 0.03, 0.22], [0.1, 0.04, 0.08], [0, 0, 0], 0.03);
		s.skin(0.084, () => V(0, -1, 0), 0.008, 0.16);
		claw(1);
		const g = s.build(4300, 0);
		g.userData.gel = s.mapped(from);
		return g;
	});
}
export class Slime extends Giant {
	private flat = 0;
	private fv = 0;
	private hand = new THREE.Vector3(...PA);
	constructor() {
		super(J, model(), SLIME, [0.62, 0.86, 1.15, 1.75, 4.2, 5.4], 2.2, {
			width: 3.4,
			height: 2.3,
			depth: 1.8,
		});
		this.ready();
	}
	/**
	 * Nobody can hit you with a thing that has no bones. It gets up like the sea
	 * and breaks over you, and you run down the inside of it.
	 */
	protected way(how: string, s: State): Lane | null {
		return (how === "tiptoe" || how === "climb") &&
			s.size > 0 &&
			s.heart <= 0 &&
			s.heat >= 0
			? { z: 1.42, done: 0.95 }
			: null;
	}
	/** How far it stands over the road, 0 to 1. */
	private crest = 0;
	private broke = true;
	private beat = 0;
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		const t = this.t;
		const c = (v: number) => clamp(v);
		const deep = c(w.asleep);
		const ice = c(w.ice);
		const wet = c(w.wet);
		const burn = c(w.burn);
		const kind = c(w.kind);
		const loud = c(w.loud);
		const hungry = c(w.hungry);
		const huge = c(w.huge);
		const iron = c(w.iron);
		const tiny = c(w.tiny);
		const paper = c(w.paper);
		const act = this.act_;
		const cry =
			act === "notice" || act === "become" || act === "strain"
				? smooth(0, 0.2, this.at) * (1 - smooth(0.8, 1.6, this.at))
				: 0;
		const wake =
			c(
				Math.max(
					this.up,
					loud,
					0.9 * hungry,
					burn,
					0.95 * ice,
					0.95 * huge,
					0.7 * kind,
					0.85 * iron,
					0.95 * paper,
				),
			) *
			(1 - deep);
		const down = 1 - wake;
		// ---- it wobbles: one spring for how flat it is, fed by everything that
		// happens to it
		const to =
			0.62 * down +
			0.5 * wet +
			0.16 * hungry +
			0.22 * kind +
			0.2 * iron +
			0.5 * this.crouch +
			0.24 * deep -
			0.12 * loud -
			0.1 * cry;
		if (dt === 0) {
			this.flat = to;
			this.fv = 0;
		}
		const st = Math.max(1, Math.ceil(Math.min(dt, 0.05) / 0.009));
		const h = Math.min(dt, 0.05) / st;
		for (let i = 0; i < st; i++) {
			this.fv +=
				((to - this.flat) * 60 * slow - this.fv * 4.2 * Math.sqrt(slow)) * h;
			this.flat += this.fv * h;
		}
		const f = clamp(this.flat, -0.25, 1.2);
		const breath = Math.sin(t * 1.1);
		const run = Math.sin(t * 2.3) * 0.02;
		this.skin.uLamp.value =
			clamp(
				0.8 + 0.08 * breath + 0.3 * Math.max(loud, hungry, cry) - 0.45 * deep,
			) *
			(1 -
				0.2 *
					wet); /* over the road it keeps the blade along it, and not at whoever is looking */
		p.r("root", 0, 0.3 - 0.1 * hungry - 0.42 * this.crest, 0);
		const drop = Math.max(0, f);
		p.b("base").scale.set(
			1 + 0.3 * drop + run + 0.25 * wet,
			1 - 0.3 * f + 0.02 * breath,
			1 + 0.36 * drop - run + 0.3 * wet,
		);
		p.m("mid", 0.04 * drop, -0.4 * drop, 0);
		p.b("mid").scale.set(
			(1 + 0.3 * drop) / p.b("base").scale.x ** 0.85,
			1 - 0.2 * drop + 0.02 * breath,
			(1 + 0.3 * drop) / p.b("base").scale.z ** 0.85,
		);
		p.m("top", 0.06 * drop, -0.24 * drop + 0.1 * loud, 0);
		const y = this.look.x * wake;
		this.turn(
			"mid",
			0.04 * Math.sin(t * 0.9),
			0.05 * Math.sin(t * 0.7),
			0.06 * Math.sin(t * 0.8) * wake +
				0.1 * hungry +
				0.14 * kind -
				0.12 * loud -
				0.1 * cry,
		);
		this.turn(
			"top",
			0.05 * Math.sin(t * 0.9 - 0.6),
			y * 0.35,
			0.05 * Math.sin(t * 0.8 - 0.6) * wake +
				0.1 * hungry +
				0.2 * kind -
				0.16 * loud -
				0.12 * cry,
		);
		// ---- the wave. It rises on its own foot, hangs over the road while he is
		// under it, and comes down where he was
		{
			const over =
				this.passing === 1
					? smooth(0, 1.0, this.passed)
					: this.passing === 2 && this.passed < 0.16
						? 1
						: 0;
			this.crest +=
				(over - this.crest) * (1 - Math.exp(-dt * (over ? 3.4 : 9)));
			if (this.passing === 1) {
				this.broke = false;
			} else if (!this.broke && this.passed > 0.2) {
				this.broke = true;
				this.fv += 11 * Math.sqrt(slow);
				this.play(1);
				this.stamp(0.8, 0, 0.9 * this.k);
			}
			const v = this.crest;
			const sway = Math.sin(t * 1.7) * 0.04;
			if (v > 0.002) {
				const b = p.b("base").scale;
				b.set(b.x * (1 - 0.12 * v), b.y * (1 + 0.3 * v), b.z * (1 + 0.08 * v));
				p.m("mid", 0, 0.16 * v, 0.06 * v);
				p.m("top", 0, 0.1 * v, 0.04 * v);
				p.r("mid", (0.24 + sway) * v, 0, -0.04 * v).r(
					"top",
					(0.26 + sway) * v,
					0,
					0.1 * v,
				);
			}
		}
		// hungry, it does the same to whatever is in front of it: draws itself up,
		// and is there
		const g = hungry * (1 - loud) * (1 - clamp(this.crest * 2));
		let bite = 0;
		let back = 0;
		if (g > 0.01) {
			this.beat += dt * 0.42;
			if (this.beat > 1) {
				this.beat -= 1;
			}
			const q = this.beat;
			back = smooth(0.25, 0.6, q) * (1 - smooth(0.62, 0.68, q));
			bite = smooth(0.62, 0.69, q) * (1 - smooth(0.78, 1, q));
			if (q - dt * 0.42 <= 0.66 && q > 0.66) {
				this.fv += 6;
				this.play(0.5);
			}
			p.m("root", (0.14 * back - 0.3 * bite) * g, 0, 0);
			p.b("base").scale.x *= 1 + (0.22 * bite - 0.1 * back) * g;
			p.r("mid", 0, 0, (-0.18 * back + 0.26 * bite) * g).r(
				"top",
				0,
				0,
				(-0.16 * back + 0.24 * bite) * g,
			);
		}
		// ---- the arm it strikes with. It is always about to, and it is always
		// pointing at what it will hit. Lying down it has only put it down in front
		// of it
		{
			const A =
				0.1 * Math.sin(t * 0.9) * wake +
				0.96 * down +
				0.06 * deep -
				0.66 * loud +
				0.74 * kind -
				0.35 * burn -
				0.22 * cry -
				0.18 * ice +
				(-0.45 * back + 0.06 * bite) * g +
				0.05 * this.crest;
			const F =
				0.07 * Math.sin(t * 0.9 - 0.7) * wake -
				0.3 * down +
				0.22 * loud -
				0.2 * kind +
				0.1 * bite * g +
				0.1 * this.crest +
				0.2 * wet;
			const H =
				0.05 * Math.sin(t * 0.9 - 1.4) * wake -
				0.92 * down -
				0.1 * loud -
				1.1 * kind +
				(0.2 * back - 1.1 * bite) * g -
				0.5 * this.crest;
			this.turn(
				"armR",
				0.06 * Math.sin(t * 0.7) * wake - 0.1 * this.crest,
				0.3 * y * (1 - this.crest),
				A,
			);
			this.turn("foreR", 0, 0, F);
			this.turn(
				"handR",
				0.05 * Math.sin(t * 1.3) * wake,
				0.3 * y * (1 - this.crest),
				H,
			);
			p.m("armR", 0, -0.1 * drop, 0);
			if (huge) {
				p.b("handR").scale.setScalar(1 + 0.1 * huge);
			}
		}
		// ---- the arm it stands on, which gives at the elbow and not at the hand
		{
			const a = p.b("handL").position;
			const e = p.b("foreL").position;
			const o = this.hand.set(
				PA[0] - 0.1 * hungry * bite * g + 0.1 * down,
				PA[1],
				PA[2] - 0.12 * drop - 0.1 * this.crest,
			);
			a.copy(o);
			const sy = SL[1] - 0.55 * drop + 0.3 * this.crest + 0.05 * loud;
			e.set(
				EB[0] + 0.5 * (o.x - PA[0]) - 0.05 * drop,
				(sy + o.y) * 0.5 + 0.21 - 0.1 * drop + 0.02 * breath,
				EB[2] - 0.1 * drop,
			);
			p.b("handL").scale.set(1 + 0.05 * run, 1 + 0.03 * breath, 1);
		}
		// ---- what it is carrying. It hangs in it, and comes round after
		// everything else has stopped
		p.m(
			"helm",
			0.04 * Math.sin(t * 0.7) + 0.05 * drop,
			0.04 * Math.sin(t * 0.9) - 0.04 * drop + 0.06 * loud,
			0.02 * drop,
		);
		this.turn(
			"helm",
			0.16 * Math.sin(t * 0.6),
			0.2 * Math.sin(t * 0.43) + 0.5 * y * (1 - this.crest) + 0.5 * this.crest,
			0.14 * Math.sin(t * 0.8) +
				0.42 * down +
				0.25 * deep -
				0.35 * loud -
				0.34 +
				0.3 * kind +
				0.22 * hungry,
		);
		{
			const b = p.b("helm");
			const q = p.b("mid").scale;
			b.scale.set(1 / q.x, 1 / q.y, 1 / q.z).multiplyScalar(1 - 0.16 * drop);
			if (tiny) {
				b.scale.multiplyScalar(1 + 0.16 * tiny);
			}
		}
		p.m(
			"boot",
			0.03 * Math.sin(t * 0.5),
			0.04 * Math.sin(t * 0.8 + 1) - 0.06 * drop,
			0,
		).r("boot", 0, 0, 0.3 * Math.sin(t * 0.36));
		for (let i = 0; i < 3; i++) {
			this.turn(`trail${i}`, 0, 0.12 * Math.sin(t * 0.6 - i), 0);
			p.b(`trail${i}`).scale.set(
				1 + 0.05 * Math.sin(t * 1.1 - i),
				1 + 0.12 * Math.sin(t * 1.3 - i * 1.2) + 0.2 * wet,
				1 + 0.2 * wet,
			);
		}
		if (this.wear) {
			this.wear.breath +=
				(0.6 * loud * (0.5 + 0.5 * Math.sin(t * 3)) +
					0.3 * cry -
					this.wear.breath) *
				(1 - Math.exp(-dt * 8));
			this.wear.aim(-0.9, 0.35, 0, 1.2);
			if (
				loud > 0.5 &&
				this.since.noise !== undefined &&
				this.since.noise > 0.3 &&
				this.since.noise - dt / slow <= 0.3
			) {
				this.play(0.7);
				this.fv -= 3;
			}
		}
	}
}
