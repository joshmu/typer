// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Atrament. An old word for black ink. It was the drop at the end of the
 * sentence, and it did not stay there. It has no bones: it is one stroke of a
 * brush that keeps being made, it pulls itself along by two thin arms, and
 * where it has touched somebody it keeps a little of their shape. The red is a
 * seal: the one mark on it that says whose it is.
 */
import * as THREE from "three";
import { Lag } from "../../physics/lag";
import { type Nature, WAYS } from "../../physics/ways";
import type { Grid } from "../cloth";
import { along } from "../kit";
import { type Joint, M, rng, type Sculpt } from "../sculpt";
import { chain } from "./flex";
import {
	clamp,
	mix,
	type Odd,
	type Paced,
	PacedHero,
	Paw,
	smooth,
	tau,
	V,
} from "./paced";

const INK = 0x0d0f14;
const RED = 0xd62a12;
const EMBER = 0xff5a2a;
/**
 * Dense, thick and never in a hurry to agree with itself. What moves the front
 * of it gets to the back later.
 */
export const phys: {
	mass: number;
	tall: number;
	way: Nature;
	/** Road covered by one pull of each arm. */
	pull: [number, number];
	hold: number;
	/** How long a push takes to run from the head to the tail, seconds. */
	late: number;
	/** How far it may be drawn out, and how much thinner that makes it. */
	give: number;
	full: number;
	/** Of its height, what is left when it moves. */
	low: number;
	drip: { every: number; slip: number };
	/** How long it keeps somebody's shape. */
	memory: number;
} = {
	mass: 74,
	tall: 1.62,
	way: {
		...WAYS.flow,
		slack: 0.7,
		stroke: 0.06,
		miss: { ...WAYS.flow.miss, up: 1.5 },
		touch: [],
	},
	pull: [1.5, 2.9],
	hold: 0.6,
	late: 0.34,
	give: 5e-6,
	full: 0.9,
	low: 0.62,
	drip: { every: 0.16, slip: 10 },
	memory: 5.5,
};
const CORE = V(0, 0.8, 0);
const HEAD = V(-0.34, 1.12, 0);
const DROPS = 18;
/**
 * The strokes it is made of. Each hangs from the front of it by its thick end
 * and runs dry at the other. `a` is where round the body, `high` how high its
 * end rides when it runs, `out` how far to the side, `turn` which way it lies
 * when it stands.
 */
const STROKES = [
	{
		by: "core",
		a: 0.0,
		long: 1.95,
		wide: 0.25,
		high: 0.05,
		out: 0.02,
		turn: 0.15,
	},
	{
		by: "core",
		a: 0.85,
		long: 1.55,
		wide: 0.17,
		high: 0.16,
		out: 0.2,
		turn: 1.15,
	},
	{
		by: "core",
		a: -0.85,
		long: 1.68,
		wide: 0.18,
		high: 0.1,
		out: -0.22,
		turn: -1.0,
	},
	{
		by: "throat",
		a: 0.55,
		long: 1.5,
		wide: 0.15,
		high: 0.52,
		out: 0.12,
		turn: 2.2,
	},
	{
		by: "throat",
		a: -0.6,
		long: 1.62,
		wide: 0.16,
		high: 0.42,
		out: -0.1,
		turn: -2.1,
	},
	{
		by: "head",
		a: 0.05,
		long: 1.36,
		wide: 0.15,
		high: 0.86,
		out: 0.0,
		turn: 2.95,
	},
	{
		by: "core",
		a: 2.6,
		long: 0.95,
		wide: 0.14,
		high: 0.03,
		out: 0.1,
		turn: 1.9,
	},
] as const;
const ROWS = 11;
const strokes = STROKES.map((k, i) => {
	const c =
		k.by === "head"
			? V(-0.22, 1.2, 0)
			: k.by === "throat"
				? V(-0.1, 1.03, 0)
				: V(0.03, 0.83, 0);
	const up = V(0.6, 0.8, 0);
	const p = c
		.addScaledVector(up, Math.cos(k.a) * 0.045)
		.add(V(0, 0, Math.sin(k.a) * 0.095));
	const l = k.long;
	const d = p.y;
	return chain(
		`k${i}`,
		k.by,
		[
			[p.x, p.y, p.z],
			[p.x + l * 0.16, p.y - d * 0.1, p.z * 1.2],
			[p.x + l * 0.36, p.y - d * 0.42, p.z * 1.5 + k.out * 0.3],
			[p.x + l * 0.6, p.y - d * 0.74, p.z + k.out * 0.6],
			[p.x + l * 0.88, p.y - d * 0.9, p.z + k.out],
		],
		{ rows: ROWS, mass: 2, thick: 0.02 },
	);
});
const arm = (n: "R" | "L", s: 1 | -1) =>
	chain(
		`arm${n}`,
		"core",
		[
			[-0.08, 0.89, 0.04 * s],
			[-0.2, 0.9, 0.15 * s],
			[-0.38, 0.8, 0.21 * s],
			[-0.52, 0.6, 0.21 * s],
			[-0.62, 0.36, 0.18 * s],
			[-0.68, 0.12, 0.16 * s],
		],
		{ rows: 11, mass: 0.6, thick: 0.02 },
	);
const armG = { R: arm("R", 1), L: arm("L", -1) };
const grids = [armG.R, armG.L, ...strokes];
const SHAPES = ["wolf", "piano", "kettle", "goose"] as const;
type Shape = (typeof SHAPES)[number];
const SEAL: [number, number, number] = [-0.485, 1.13, -0.13];
const joints: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "core", at: [CORE.x, CORE.y, 0], up: "root" },
	{ name: "throat", at: [-0.18, 0.97, 0], up: "core" },
	{ name: "head", at: [HEAD.x, HEAD.y, 0], up: "throat" },
	/* not by the head: the drop is squashed and drawn out, and a thing of fired clay is not */ {
		name: "hat",
		at: SEAL,
		up: "root",
	},
	{ name: "bare", at: SEAL, up: "root" },
	...SHAPES.flatMap((n): Joint[] => [
		{ name: `h.${n}`, at: [HEAD.x, HEAD.y, 0], up: "head" },
		{ name: `c.${n}`, at: [CORE.x, CORE.y, 0], up: "core" },
	]),
	...Array.from(
		{ length: DROPS },
		(_, i): Joint => ({ name: `d${i}`, at: [0, -3 - i * 0.4, 0] }),
	),
];
function make(s: Sculpt) {
	s.limbs((n) =>
		/^armR/.test(n) ? 1 : /^armL/.test(n) ? 2 : /^d\d/.test(n) ? 3 : 0,
	);
	s.of(M.ink, INK);
	// one drop that has been drawn out: heavy in front, and the rest of it still
	// arriving
	s.egg("head", [-0.33, 1.13, 0], [0.178, 0.172, 0.16], [0, 0, 0.55], 0.1)
		.rod("head", [-0.22, 1.19, 0], [-0.05, 1.12, 0], 0.1, 0.04, 0.12)
		.rod("throat", [-0.25, 1.06, 0], [-0.06, 0.9, 0], 0.128, 0.122, 0.12)
		.egg("core", [0.0, 0.81, 0], [0.13, 0.175, 0.125], [0, 0, 0.8], 0.1)
		.rod("core", [0.04, 0.78, 0], [0.24, 0.62, 0], 0.085, 0.015, 0.1)
		.rod("core", [-0.11, 0.9, -0.075], [-0.11, 0.9, 0.075], 0.066, 0.066, 0.09);
	const lerp = (g: Grid, v: number) => {
		const f = clamp(v) * (g.rows - 1);
		const a = Math.min(g.rows - 2, Math.floor(f));
		return g
			.at(0, a / (g.rows - 1))
			.lerp(g.at(0, (a + 1) / (g.rows - 1)), f - a);
	};
	const flow = (p: THREE.Vector3, n: THREE.Vector3) => {
		const f = V(1, p.x > -0.15 ? -0.8 : 0.15 + (1.15 - p.y) * -2.0, 0);
		f.addScaledVector(n, -f.dot(n));
		return f.lengthSq() < 0.02 ? V(0, -1, 0) : f.normalize();
	};
	s.skin(
		0.0125,
		flow,
		(x, y, z) =>
			0.004 *
			Math.sin(Math.atan2(y - 0.9, z) * 7 + x * 4) *
			smooth(-0.25, 0.1, x),
		0.1,
		0.09,
	);
	// each stroke: loaded at the start, thinner where the brush was turned, split
	// where it lifts
	const r = rng(17);
	STROKES.forEach((k, i) => {
		const g = strokes[i];
		const base = clamp(k.a, -3, 3);
		const lay = (
			off: number,
			wide: number,
			v0: number,
			v1: number,
			d0: number,
			d1: number,
			lift: number,
			thick: number,
		) => {
			const n = Math.max(8, Math.round((v1 - v0) * 34));
			const seg = 8;
			const ids: number[][] = [];
			s.of(M.ink, INK);
			const w1 = r() * 9;
			for (let j = 0; j <= n; j++) {
				const t = j / n;
				const v = v0 + (v1 - v0) * t;
				const over = Math.max(0, v - 1);
				const p = lerp(g, v);
				const tn = lerp(g, Math.min(1, v + 0.04))
					.sub(lerp(g, Math.max(0, Math.min(1, v) - 0.04)))
					.normalize();
				if (over) {
					p.addScaledVector(tn, over * k.long);
				}
				const up = V(0, 0, 1).cross(tn).normalize();
				if (up.y < 0) {
					up.negate();
				}
				const nn = up
					.multiplyScalar(Math.cos(base))
					.add(V(0, 0, Math.sin(base)));
				nn.addScaledVector(tn, -nn.dot(tn)).normalize();
				const sd = new THREE.Vector3().crossVectors(tn, nn).normalize();
				const prof =
					smooth(-0.02, 0.16, t) *
					Math.pow(Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * t)), 0.55) *
					(1 + 0.16 * Math.sin(t * 9 + w1) + 0.08 * Math.sin(t * 23 + w1));
				const W = wide * 0.5 * prof;
				const H = thick * (1 - 0.86 * t) * (0.06 + 0.94 * smooth(0, 0.14, t));
				const c = p
					.addScaledVector(
						sd,
						off * (0.4 + 0.6 * t) + 0.012 * Math.sin(t * 7 + w1),
					)
					.addScaledVector(nn, lift * t * t);
				const f = Math.min(1, v) * (ROWS - 1);
				const a = Math.min(ROWS - 2, Math.floor(f));
				const hold: [number, number][] = [
					[s.bone(`${g.name}.0.${a}`), 1 - (f - a)],
					[s.bone(`${g.name}.0.${a + 1}`), f - a],
				];
				const dry = 2 + Math.min(0.985, d0 + (d1 - d0) * t * t);
				ids.push(
					Array.from({ length: seg }, (_, q) => {
						const A = (q / seg) * tau;
						const x = Math.cos(A);
						const y = Math.sin(A);
						return s.vert(
							c
								.clone()
								.addScaledVector(sd, x * W)
								.addScaledVector(nn, y * H + H * 0.8 * (1 - x * x)),
							sd
								.clone()
								.multiplyScalar(x * H * 4 + 0.001)
								.addScaledVector(nn, y + 0.0001)
								.normalize(),
							hold,
							tn,
							dry,
						);
					}),
				);
			}
			for (let j = 0; j < n; j++) {
				for (let q = 0; q < seg; q++) {
					const e = (q + 1) % seg;
					s.tri(ids[j][q], ids[j][e], ids[j + 1][e]).tri(
						ids[j][q],
						ids[j + 1][e],
						ids[j + 1][q],
					);
				}
			}
		};
		lay(0, k.wide, 0, 0.9, 0, 0.8, 0, 0.04);
		lay(k.wide * 0.16, k.wide * 0.52, 0.18, 1.1, 0.05, 0.98, 0.03, 0.022);
		lay(-k.wide * 0.22, k.wide * 0.42, 0.3, 1.02, 0.05, 0.98, -0.02, 0.02);
		for (let q = 0; q < 6; q++) {
			const v = 0.15 + 0.5 * r();
			lay(
				(r() - 0.5) * k.wide * 1.1,
				0.014 + 0.022 * r(),
				v,
				Math.min(1.22, v + 0.45 + 0.3 * r()),
				0,
				0.75,
				(r() - 0.35) * 0.16,
				0.007,
			);
		}
	});
	// arms: a stroke each, with the pressure let off in the middle, and a hand
	// where the brush was pressed down
	s.both((k, n) => {
		const g = armG[n];
		const R = (v: number) =>
			0.056 -
			0.036 * Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.5) +
			0.01 * smooth(0.82, 1, v);
		for (let i = 0; i < 30; i++) {
			const v0 = i / 30;
			const v1 = (i + 1) / 30;
			const a = lerp(g, v0);
			const b = lerp(g, v1);
			s.rod(
				`arm${n}.0.${Math.round((v0 + v1) * 5)}`,
				[a.x, a.y, a.z],
				[b.x, b.y, b.z],
				R(v0),
				R(v1),
				0.02,
			);
		}
		const e = lerp(g, 1);
		const j = `arm${n}.0.10`;
		for (let i = 0; i < 4; i++) {
			const a = (i - 1.5) * 0.42;
			const l = 0.13 + 0.05 * Math.sin(i * 2 + 1);
			const d = V(-Math.cos(a), -0.15, Math.sin(a) * k);
			const m = e
				.clone()
				.addScaledVector(d, l * 0.5)
				.add(V(0, 0.022, 0));
			const t = e
				.clone()
				.addScaledVector(d, l)
				.add(V(0, -0.012, 0));
			s.rod(j, [e.x, e.y, e.z], [m.x, m.y, m.z], 0.024, 0.0135, 0.02).rod(
				j,
				[m.x, m.y, m.z],
				[t.x, t.y, t.z],
				0.0135,
				0.0035,
				0.008,
			);
		}
		s.rod(
			j,
			[e.x, e.y, e.z],
			[e.x + 0.07, e.y + 0.004, e.z - 0.05 * k],
			0.02,
			0.004,
			0.015,
		);
		s.skin(0.007, along([-0.4, -1, 0]), 0, 0.07, 0.04);
		const b0 = s.points;
		for (let i = 0; i < 0; i++) {
			const v = 0.12 + 0.05 * i;
			const p = lerp(g, v);
			const q = lerp(g, Math.max(0, v - 0.05));
			const a = i * 2.4;
			const d = q
				.sub(p)
				.normalize()
				.multiplyScalar(0.9)
				.add(V(0, Math.sin(a) * 0.35 - 0.15, Math.cos(a) * 0.35));
			s.blade(
				"",
				p.clone().add(V(0, Math.sin(a) * R(v) * 0.6, Math.cos(a) * R(v) * 0.6)),
				d,
				V(0, Math.sin(a), Math.cos(a)),
				0.05 + (0.07 * ((i * 5) % 7)) / 7,
				0.012,
				0.3,
				[[s.bone(`arm${n}.0.${Math.round(v * 10)}`), 1]],
			);
		}
		void b0;
	});
	// the red that runs down its back, as if the seal had never dried
	for (const [k, w0, to, a0] of [
		[5, 0.04, 0.86, 0],
		[0, 0.03, 0.9, 0.35],
		[1, 0.022, 0.8, 0.9],
		[2, 0.024, 0.8, -0.9],
		[3, 0.022, 0.78, 0.5],
		[4, 0.02, 0.74, -0.5],
	] as const) {
		s.of(M.glow, RED);
		const g = strokes[k];
		const n = 30;
		const ids: number[][] = [];
		for (let j = 0; j <= n; j++) {
			const t = j / n;
			const v = t * to;
			const p = lerp(g, v);
			const tn = lerp(g, v + 0.03)
				.sub(lerp(g, Math.max(0, v - 0.03)))
				.normalize();
			const up = V(0, 0, 1).cross(tn).normalize();
			if (up.y < 0) {
				up.negate();
			}
			up.multiplyScalar(Math.cos(a0)).add(V(0, 0, Math.sin(a0) * 1.3));
			const w = w0 * (1 - 0.72 * t) * (1 + 0.3 * Math.sin(t * 17));
			const c = p
				.addScaledVector(up, 0.072 - 0.026 * t)
				.add(V(0, 0, 0.022 * Math.sin(t * 8)));
			const f = v * (ROWS - 1);
			const a = Math.floor(f);
			const hold: [number, number][] = [
				[s.bone(`${g.name}.0.${a}`), 1 - (f - a)],
				[s.bone(`${g.name}.0.${a + 1}`), f - a],
			];
			ids.push([
				s.vert(
					c.clone().add(V(0, -0.006, w)),
					V(0, 0.4, 1).normalize(),
					hold,
					tn,
				),
				s.vert(c.clone().addScaledVector(up, 0.006), up.clone(), hold, tn),
				s.vert(
					c.clone().add(V(0, -0.006, -w)),
					V(0, 0.4, -1).normalize(),
					hold,
					tn,
				),
			]);
		}
		for (let j = 0; j < n; j++) {
			for (const q of [0, 1]) {
				s.tri(ids[j][q], ids[j][q + 1], ids[j + 1][q + 1]).tri(
					ids[j][q],
					ids[j + 1][q + 1],
					ids[j + 1][q],
				);
			}
		}
		if (k === 5) {
			s.rod(
				"head",
				[-0.46, 1.235, -0.055],
				[-0.35, 1.302, -0.02],
				0.016,
				0.019,
				0.01,
			)
				.rod(
					"head",
					[-0.35, 1.302, -0.02],
					[-0.21, 1.283, 0.0],
					0.019,
					0.019,
					0.01,
				)
				.skin(0.0062, along([1, -0.5, 0]), 0, 0.03, 0.03);
		}
	}
	seal(s);
	// where it was: a hollow with the edge still warm
	s.of(M.ink, 0x050506);
	for (let i = 0; i < 18; i++) {
		const a = (i / 18) * tau;
		const nb = V(-0.74, -0.02, -0.67).normalize();
		const c = V(-0.34, 1.12, 0).addScaledVector(nb, 0.15);
		const u = V(0, 1, 0);
		const w = new THREE.Vector3().crossVectors(u, nb).normalize();
		const p = c
			.clone()
			.addScaledVector(u, Math.sin(a) * 0.078)
			.addScaledVector(w, Math.cos(a) * 0.078);
		s.of(i % 3 ? M.ink : M.glow, i % 3 ? 0x08080a : 0x8a1a0a);
		s.blade(
			"bare",
			p,
			nb
				.clone()
				.add(V(0, -0.2, 0))
				.addScaledVector(u, Math.sin(a) * 0.7)
				.addScaledVector(w, Math.cos(a) * 0.7),
			V(0, 1, 0),
			0.035 + (0.035 * ((i * 7) % 5)) / 5,
			0.02,
			0.4,
		);
	}
	shapes(s);
	s.of(M.ink, INK);
	for (let i = 0; i < DROPS; i++) {
		const y = -3 - i * 0.4;
		const r = 0.016 + (0.02 * ((i * 7) % 5)) / 5;
		s.egg(`d${i}`, [0, y, 0], [r, r, r], [0, 0, 0], 0.001);
	}
	s.skin(0.0085, along([0, 1, 0]), 0, 0.01, 0.03);
}
/** A cut seal, pressed into the front of it. The character says *not yet*. */
function seal(s: Sculpt) {
	const n = V(-0.76, 0.06, -0.65).normalize();
	const at = V(-0.33, 1.132, 0).addScaledVector(n, 0.15);
	const y = V(0.16, 1, 0.02);
	y.addScaledVector(n, -y.dot(n)).normalize();
	const x = new THREE.Vector3().crossVectors(y, n).normalize();
	const m = new THREE.Matrix4().makeBasis(x, y, n);
	const e = new THREE.Euler().setFromRotationMatrix(m, "XYZ");
	const R: [number, number, number] = [e.x, e.y, e.z];
	const S = 0.112;
	/* a little domed, as if the drop had pushed it out */
	const dome = (a: number, b: number) => 0.024 * (1 - (a * a + b * b) * 0.85);
	const P = (a: number, b: number, c = 0): [number, number, number] => {
		const p = at
			.clone()
			.addScaledVector(x, a * S)
			.addScaledVector(y, b * S)
			.addScaledVector(n, c + dome(a, b));
		return [p.x, p.y, p.z];
	};
	const h = "hat";
	s.of(M.glaze, 0xe02e12);
	{
		const o = P(0, 0, -0.03);
		s.slab(h, o, [1.03 * S, 1.03 * S, 0.024], R, 0.012, 0.01).egg(
			h,
			P(0, 0, -0.028),
			[0.98 * S, 0.98 * S, 0.03],
			R,
			0.022,
		);
	}
	s.egg(h, P(0.98, 0.92, 0.0), [0.024, 0.021, 0.05], R, 0.006, true)
		.egg(h, P(-1.02, -0.46, 0.0), [0.013, 0.02, 0.05], R, 0.005, true)
		.egg(h, P(0.34, -1.03, 0.0), [0.018, 0.012, 0.05], R, 0.005, true);
	s.skin(
		0.0066,
		along([0, 1, 0]),
		(a, b, c) => 0.0008 * Math.sin(a * 61 + c * 43) * Math.sin(b * 57),
		0.01,
		0.03,
	);
	s.of(M.glow, 0xffc9a0);
	const bar = (a: [number, number], b: [number, number], w: number, w2 = w) => {
		const k = 5;
		for (let i = 0; i < k; i++) {
			const p = (t: number): [number, number, number] =>
				P(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.0035);
			s.rod(
				h,
				p(i / k),
				p((i + 1) / k),
				w + (w2 - w) * (i / k),
				w + (w2 - w) * ((i + 1) / k),
				0.003,
			);
		}
	};
	bar([-0.44, 0.46], [0.46, 0.5], 0.0088, 0.01);
	bar([-0.72, 0.12], [0.72, 0.17], 0.01, 0.0088);
	bar([0.0, 0.8], [0.02, -0.8], 0.0105, 0.0085);
	bar([-0.05, 0.1], [-0.66, -0.52], 0.0095, 0.0055);
	bar([0.07, 0.1], [0.68, -0.56], 0.0085, 0.011);
	s.skin(0.0052, along([0, 1, 0]), 0, 0.01, 0.02);
}
/**
 * What it keeps of the ones it has touched. All of it is ink, and none of it is
 * quite right.
 */
function shapes(s: Sculpt) {
	s.of(M.ink, INK);
	const H = [HEAD.x, HEAD.y] as const;
	const C = [CORE.x, CORE.y] as const;
	const h = (x: number, y: number, z: number): [number, number, number] => [
		H[0] + x,
		H[1] + y,
		z,
	];
	const c = (x: number, y: number, z: number): [number, number, number] => [
		C[0] + x,
		C[1] + y,
		z,
	];
	// a wolf: ears, a muzzle that hangs open, a ridge
	for (const k of [1, -1]) {
		s.blade(
			"h.wolf",
			V(...h(0.03, 0.1, 0.075 * k)),
			V(0.35, 1, 0.22 * k),
			V(-1, 0, 0),
			0.3,
			0.13,
			0.35,
		).rod(
			"h.wolf",
			h(-0.1, -0.05, 0.045 * k),
			h(-0.33, -0.11, 0.025 * k),
			0.065,
			0.032,
			0.05,
		);
	}
	s.rod("h.wolf", h(-0.06, -0.14, 0), h(-0.27, -0.235, 0), 0.052, 0.018, 0.03);
	s.skin(
		0.012,
		along([1, 0.3, 0]),
		(x, y, z) => 0.004 * Math.sin(x * 60 + z * 40),
		0.03,
		0.05,
	);
	for (let i = 0; i < 9; i++) {
		s.blade(
			"c.wolf",
			V(...c(-0.12 + i * 0.045, 0.2 - i * 0.03, ((i % 3) - 1) * 0.03)),
			V(0.9, 1 - i * 0.05, ((i % 3) - 1) * 0.2),
			V(-1, 1, 0),
			0.24 + 0.05 * (i % 2),
			0.08,
			0.3,
		);
	}
	for (let i = 0; i < 6; i++) {
		s.blade(
			"h.wolf",
			V(...h(-0.16 - i * 0.03, -0.1 - i * 0.008, 0.045 * (i % 2 ? 1 : -1))),
			V(0.05, -1, 0),
			V(0, 0, 1),
			0.055,
			0.018,
			0.5,
		);
	}
	// a piano: a lid standing up out of its back, and a mouth with too many
	// teeth, all the same
	s.block(
		"c.piano",
		c(0.02, 0.36, 0.05),
		[0.6, 0.022, 0.4],
		[0.55, 0.1, -0.42],
		0.006,
	)
		.block("c.piano", c(-0.12, 0.1, 0), [0.4, 0.1, 0.5], [0, 0, -0.42], 0.012)
		.bar("c.piano", c(-0.02, 0.18, -0.14), c(0.05, 0.4, -0.1), 0.007, 0.007, 6);
	for (let i = 0; i < 9; i++) {
		s.of(M.glaze, i % 7 === 2 ? 0x15161a : 0xd8d2c2);
		s.block(
			"c.piano",
			c(-0.335, 0.06 - 0.0 * i, -0.2 + i * 0.05),
			[0.12, 0.02, 0.042],
			[0, 0, -0.42],
			0.003,
		);
	}
	s.of(M.ink, INK);
	for (let i = 0; i < 5; i++) {
		s.blade(
			"c.piano",
			V(...c(0.2 - i * 0.02, 0.3 + i * 0.05, -0.08 + i * 0.05)),
			V(0.6, -0.9, 0),
			V(1, 0, 0),
			0.13 + 0.05 * (i % 2),
			0.026,
			0.4,
		);
	}
	// a kettle: a spout for a nose, a handle over the top, a lid that will not
	// sit
	s.rod("h.kettle", h(-0.08, -0.12, 0), h(-0.24, -0.06, 0), 0.058, 0.036, 0.04)
		.rod("h.kettle", h(-0.24, -0.06, 0), h(-0.36, 0.09, 0), 0.036, 0.024, 0.03)
		.egg("h.kettle", h(0.01, 0.17, 0), [0.085, 0.03, 0.085], [0, 0, 0.18], 0.02)
		.egg(
			"h.kettle",
			h(0.02, 0.215, 0),
			[0.024, 0.026, 0.024],
			[0, 0, 0],
			0.015,
		);
	for (let i = 0; i < 9; i++) {
		const a = Math.PI * (0.02 + (i / 9) * 0.96);
		const b = Math.PI * (0.02 + ((i + 1) / 9) * 0.96);
		s.rod(
			"h.kettle",
			h(0.02 + Math.cos(a) * 0.165, 0.06 + Math.sin(a) * 0.29, 0),
			h(0.02 + Math.cos(b) * 0.165, 0.06 + Math.sin(b) * 0.29, 0),
			0.0165,
			0.0165,
			0.01,
		);
	}
	s.skin(0.0105, along([1, 0.3, 0]), 0, 0.03, 0.05);
	// a goose: neck, and an opinion
	s.rod("h.goose", h(0.0, 0.08, 0), h(-0.05, 0.36, 0), 0.07, 0.04, 0.04)
		.egg("h.goose", h(-0.075, 0.42, 0), [0.075, 0.05, 0.044], [0, 0, 0.1], 0.03)
		.rod("h.goose", h(-0.13, 0.415, 0), h(-0.255, 0.385, 0), 0.03, 0.012, 0.02)
		.rod(
			"h.goose",
			h(-0.13, 0.392, 0),
			h(-0.225, 0.345, 0),
			0.018,
			0.008,
			0.008,
		)
		.skin(0.0105, along([0.2, 1, 0]), 0, 0.03, 0.05);
	for (let i = 0; i < 12; i++) {
		s.blade(
			"c.goose",
			V(
				...c(0.02 + (i % 6) * 0.03, 0.1 - (i % 6) * 0.03, i < 6 ? 0.13 : -0.13),
			),
			V(0.9, 0.35 - (i % 6) * 0.12, i < 6 ? 0.5 : -0.5),
			V(0, 1, 0),
			0.3 - (i % 6) * 0.02,
			0.07,
			0.12,
		);
	}
}
interface Drop {
	p: THREE.Vector3;
	v: THREE.Vector3;
	t: number;
	flat: number;
	size: number;
}
class Atrament extends PacedHero {
	private hands = { R: new Paw(), L: new Paw() };
	private ph = 0;
	private stand = 1;
	private surge = new Lag();
	private headL = new Lag();
	private sway = new Lag();
	private flat = 0;
	private keep: Record<Shape, Lag> = {
		wolf: new Lag(),
		piano: new Lag(),
		kettle: new Lag(),
		goose: new Lag(),
	};
	private last: Shape | "" = "";
	private lastT = 9;
	private drops: Drop[] = Array.from({ length: DROPS }, () => ({
		p: V(0, -99, 0),
		v: V(),
		t: 9,
		flat: 0,
		size: 1,
	}));
	private nextDrop = 0;
	private sinceDrop = 0;
	private wave = 0;
	private heights: number[] = [];
	private grips = { R: false, L: false };
	private tripWas = 9;
	private armTo = { R: V(), L: V() };
	private wild = 0;
	constructor() {
		super(atrament);
		this.soften();
		for (const f of Object.values(this.flex)) {
			f.pts.floor = (x, z) => this.floor(x, z);
			f.pts.grip = 0.08;
		}
		this.skin.uOwn.value.x = 0.9;
	}
	get stride() {
		return this.ph;
	}
	reset() {
		super.reset();
		this.hands.R.reset();
		this.hands.L.reset();
		this.heights.length = 0;
	}
	/** It has touched somebody. */
	touch(noun: string) {
		if ((SHAPES as readonly string[]).includes(noun) && noun !== this.last) {
			this.last = noun as Shape;
			this.lastT = 0;
			this.splash(4, 1.6);
		}
	}
	private throwDrop(
		at: THREE.Vector3,
		vx: number,
		vy: number,
		vz: number,
		size = 1,
	) {
		const d = this.drops[this.nextDrop];
		this.nextDrop = (this.nextDrop + 1) % DROPS;
		d.p.copy(at).applyQuaternion(this.rot).add(this.at3);
		d.v.set(vx, vy, vz).applyQuaternion(this.rot);
		d.v.x += this.head2.x * this.v * 0.75;
		d.v.z += this.head2.z * this.v * 0.75;
		d.t = 0;
		d.flat = 0;
		d.size = size;
	}
	private splash(n: number, up: number) {
		this.place("core", P);
		for (let i = 0; i < n; i++) {
			const a = i * 2.399 + this.t * 3;
			this.throwDrop(
				Q.set(
					P.x + Math.cos(a) * 0.1,
					P.y + 0.1 * Math.sin(i),
					P.z + Math.sin(a) * 0.12,
				),
				Math.cos(a) * 1.6 + 0.6,
				up * (0.7 + (0.6 * ((i * 5) % 7)) / 7),
				Math.sin(a) * 1.5,
				0.8 + 0.5 * (i % 3),
			);
		}
	}
	protected run(dt: number) {
		const { p, g, v } = this;
		const F = phys;
		const fast = smooth(1.5, 7, this.pace);
		this.stand +=
			((g > 0.3 ? 0 : 1) - this.stand) *
			(1 - Math.exp(-dt * (g > 0.3 ? 7 : 3.2)));
		const st = this.stand;
		const cl = this.climb;
		const slump = this.loss * 0.16;
		const long = mix(F.pull[0], F.pull[1], fast) * (1 - 0.3 * cl);
		const rate = Math.max(v, 0.7) / long;
		this.ph = (this.ph + dt * rate * (g > 0.05 ? 1 : 0)) % 1;
		const a = this.ph * tau;
		this.wave += dt * (2.0 + v * 1.1);
		this.flat += (0 - this.flat) * (1 - Math.exp(-dt * 6));
		// two pulls to a stride: it is drawn up to the hand, and pours past it
		const pour = Math.sin(a * 2 - 0.6);
		this.surge.step(dt, 0.075 * pour * g, this.ax * 0.05, 2.4, 0.4, -0.4, 0.4);
		this.headL.step(
			dt,
			0,
			clamp(this.ax * 0.5 + this.ay * 0.2, -14, 14),
			1.8,
			0.3,
			-0.5,
			0.5,
		);
		this.sway.step(
			dt,
			0.1 * Math.cos(a) * g - this.turn * 0.18 + this.bank * 0.8,
			0,
			1.6,
			0.4,
			-0.6,
			0.6,
		);
		const trip =
			this.trip < 0.8
				? Math.exp(-this.trip * 3.4) * Math.sin(this.trip * 15)
				: 0;
		const dip = clamp(this.over * 1.1, -0.3, 0.4);
		const sq = clamp(this.way.squash, 0.62, 1.35);
		const br = 0.016 * Math.sin(this.t * 1.5);
		const cy =
			mix(mix(0.6, 0.5, fast) + 0.055 * pour * g, 0.98 + br, st) +
			dip * 0.8 -
			slump -
			0.1 * cl -
			0.1 * Math.max(0, trip);
		const cx = mix(0.02 - this.surge.a, 0.02, st);
		const hy =
			mix(
				0.36 + 0.03 * Math.sin(a * 2 - 1.7) * g - 0.05 * fast + 0.16 * cl,
				0.4,
				st,
			) +
			dip * 0.35 -
			slump * 0.7 -
			0.12 * Math.abs(trip) +
			this.blast * -0.12;
		const hx =
			mix(-0.36 - 0.12 * fast, -0.2, st) -
			this.surge.a * 0.9 +
			this.headL.a * 0.35 +
			0.1 * trip;
		p.m("root", -this.tie.a, 0, this.side);
		p.b("core").position.set(cx, cy + this.under(cx), this.sway.a * 0.12);
		p.r(
			"core",
			this.sway.a * 0.8,
			0,
			mix(0.3, -0.42, st) - this.slope * 0.7 + 0.12 * pour * g,
		);
		this.turnOf("core", QC).invert();
		P.set(hx, hy, this.sway.a * 0.1);
		P.y += -hx * Math.tan(this.slope) * 0.8;
		const look = st * this.back;
		Q.copy(P)
			.multiplyScalar(0.54)
			.add(R0.set(0.02, 0.03 + 0.02 * st, 0))
			.applyQuaternion(QC);
		p.b("throat").position.copy(Q);
		p.b("throat").quaternion.identity();
		this.level("throat", mix(0.1, -0.25, st), 0.35 * look, 0);
		this.turnOf("throat", Q9).invert();
		p.b("head")
			.position.copy(P.sub(Q.copy(P).multiplyScalar(0.54).add(R0)))
			.applyQuaternion(Q9);
		this.level(
			"head",
			mix(0.02, 0.12, st) -
				this.slope * 0.4 +
				this.headL.a * -0.5 +
				0.1 * Math.sin(a * 2) * g +
				0.5 * trip +
				0.05 * Math.sin(this.t * 0.9) * st,
			2.3 * look + 0.18 * Math.sin(this.t * 0.6) * st * (1 - look),
			this.sway.a * 0.7,
		);
		this.form(sq, 1 / Math.sqrt(sq), mix(1, sq, 0.4));
		this.standing.length = 0;
		const still = g < 0.3;
		for (const [n, z] of [
			["R", 1],
			["L", -1],
		] as const) {
			const h = this.hands[n];
			const o = z > 0 ? 0 : 0.5;
			h.step(
				this,
				dt,
				(this.ph + o) % 1,
				F.hold,
				rate,
				still ? -0.32 - 0.05 * z : -0.34 - 0.12 * fast,
				(still ? 0.24 : 0.17) * z,
				0.34 + 0.12 * fast,
				still,
			);
			this.armTo[n].copy(h.at);
			this.grips[n] = h.f.down && (!still || st < 0.4) && this.away < 0.3;
			if (h.hit && v > 2) {
				P.copy(h.at);
				P.y += 0.04;
				this.throwDrop(P, -0.6, 1.3, z * 0.7, 0.7);
				this.surge.v += 0.35;
			}
		}
		if (st > 0.4 && this.away < 0.5) {
			for (const [n, z] of [
				["R", 1],
				["L", -1],
			] as const) {
				const k = smooth(0.4, 0.95, st);
				P.set(
					-0.16 + 0.03 * Math.sin(this.t * 0.8 + z),
					0.12 + 0.03 * Math.sin(this.t * 1.3 + z),
					0.27 * z,
				);
				this.armTo[n].lerp(P, k);
				this.grips[n] = false;
			}
		}
		this.wild = 0;
	}
	/** Squash it. What it loses in height goes out to the sides. */
	private form(y: number, xz: number, head: number) {
		this.p.b("core").scale.set(xz, y, xz);
		this.p.b("head").scale.set(head / xz, head / y, head / xz);
	}
	protected odd(m: Odd, b: number, _dt: number) {
		const { p, t } = this;
		const w = Math.sin(b * tau);
		const w2 = Math.cos(b * tau);
		const set = (
			cx: number,
			cy: number,
			cp: number,
			hx: number,
			hy: number,
			hp: number,
			roll = 0,
		) => {
			p.b("core").position.set(cx, cy, 0);
			this.level("core", cp, 0, roll);
			this.turnOf("core", QC).invert();
			P.set(hx, hy, 0);
			Q.copy(P).multiplyScalar(0.54).applyQuaternion(QC);
			p.b("throat").position.copy(Q);
			this.level("throat", cp * 0.5 + hp * 0.5, 0, roll);
			this.turnOf("throat", Q9).invert();
			p.b("head").position.copy(P.multiplyScalar(0.46)).applyQuaternion(Q9);
			this.level("head", hp, 0, roll);
		};
		const hand = (
			rx: number,
			ry: number,
			rz: number,
			lx = rx,
			ly = ry,
			lz = rz,
		) => {
			this.armTo.R.set(rx, ry, rz);
			this.armTo.L.set(lx, ly, -lz);
		};
		this.grips.R = this.grips.L = false;
		this.form(1, 1, 1);
		this.wild = 1;
		switch (m) {
			case "leap": {
				const k = clamp(b);
				const ti = mix(-0.55, 0.6, k);
				set(
					0.05,
					0.72,
					0.75 + ti,
					-0.52 * Math.cos(ti * 0.8),
					0.14 - 0.42 * Math.sin(ti),
					ti * 0.7,
				);
				this.form(0.84, 0.92, 0.94);
				hand(
					-1.15 * Math.cos(ti),
					0.72 - 0.75 * Math.sin(ti) + 0.1,
					0.16,
					-1.0 * Math.cos(ti),
					0.62 - 0.75 * Math.sin(ti),
					0.13,
				);
				break;
			}
			case "dive":
				set(0, 1.05, 1.9, -0.05, -0.42, 1.25 + 0.05 * w);
				this.form(1, 0.92, 1.02);
				hand(0.16, 1.55 + 0.05 * w, 0.24, 0.16, 1.5 - 0.05 * w, 0.22);
				break;
			case "slide":
				set(0.0, 0.13 + 0.015 * w, 0.9, -0.44, 0.07, 0.05);
				this.form(0.72, 1.1, 0.9);
				hand(-0.95, 0.03, 0.3, -0.8, 0.03, 0.36);
				break;
			case "swing": {
				const a = w * 0.55;
				set(0.04, 0.72, -0.15 - a, -0.2, 0.26, 0.05 - a * 0.4);
				this.form(1.12, 0.94, 0.95);
				hand(-0.1 + a * 0.2, 2.02, 0.05, -0.34 - 0.12 * w, 0.5, 0.3);
				break;
			}
			case "swim":
				set(
					0.05,
					0.62 + 0.03 * w,
					0.95,
					-0.46,
					0.05 - 0.03 * w,
					0.0,
					0.18 * w2,
				);
				this.form(0.92, 0.98, 0.95);
				hand(
					-0.72 - 0.35 * w,
					0.62 + 0.2 * w2,
					0.34,
					-0.72 + 0.35 * w,
					0.62 - 0.2 * w2,
					0.34,
				);
				break;
			case "ride":
				set(0.04, 0.34 + 0.02 * w, 0.4, -0.22, 0.3, 0.05);
				this.form(0.8, 1.14, 0.96);
				hand(-0.42, 0.06, 0.3, -0.38, 0.04, 0.3);
				break;
			case "balance": {
				const s = 0.1 * Math.sin(t * 1.9) + 0.05 * Math.sin(t * 3.7 + 1);
				set(0.0, 0.17, 0.95, -0.46, 0.09, 0, s);
				this.form(0.8, 0.78, 0.8);
				hand(-0.92 - 0.12 * w, 0.02, 0.012, -0.92 + 0.12 * w, 0.02, 0.012);
				break;
			}
			case "glide":
				set(0.02, 0.92, 1.05, -0.4, 0.05, 0.04, 0.16 * w2);
				this.form(0.8, 1.08, 0.94);
				hand(-0.3, 1.05 + 0.1 * w, 0.98, -0.3, 1.05 - 0.1 * w, 0.98);
				break;
			case "break":
				set(-0.05, 0.66, 1.05, -0.42, -0.02, 0.55);
				this.form(1.12, 1.06, 1.2);
				hand(0.25, 0.5, 0.24, 0.25, 0.55, 0.24);
				break;
		}
	}
	/**
	 * The seal goes where the head goes and turns as it turns, but keeps its own
	 * shape.
	 */
	protected joined() {
		super.joined();
		const h = this.mats.get("head") as THREE.Matrix4;
		const r = this.mats.get("root") as THREE.Matrix4;
		SM.copy(r).invert().multiply(h);
		Q.set(SEAL[0] - HEAD.x, SEAL[1] - HEAD.y, SEAL[2] - HEAD.z).applyMatrix4(
			SM,
		);
		const e = SM.elements;
		SX.set(e[0], e[1], e[2]).normalize();
		SY.set(e[4], e[5], e[6]);
		SY.addScaledVector(SX, -SY.dot(SX)).normalize();
		SZ.crossVectors(SX, SY);
		SQ.setFromRotationMatrix(SM.makeBasis(SX, SY, SZ));
		for (const n of ["hat", "bare"]) {
			const b = this.p.b(n);
			b.position.copy(Q);
			b.quaternion.copy(SQ);
			(this.mats.get(n) as THREE.Matrix4)
				.compose(b.position, b.quaternion, b.scale)
				.premultiply(r);
		}
	}
	protected soft(dt: number) {
		// what the front did a moment ago, the strokes behind it do now
		const st = this.stand * (1 - this.away);
		const aw = this.away;
		const mv = this.move;
		const y0 = (this.mats.get("core") as THREE.Matrix4).elements[13];
		if (this.heights.length < 60) {
			while (this.heights.length < 60) {
				this.heights.push(y0);
			}
		}
		if (dt > 0) {
			this.heights.unshift(y0);
			this.heights.length = 60;
		}
		const fast = smooth(1.5, 7, this.pace);
		const beat = this.beat ?? this.own;
		const airy = mv !== "slide" && mv !== "ride" && mv !== "balance" ? aw : 0;
		const flat = mv === "slide" || mv === "ride" || mv === "balance" ? aw : 0;
		STROKES.forEach((k, i) => {
			const f = this.flex[`k${i}`];
			const n = f.rows;
			f.still(0, f.want[0]);
			const root = f.want[0];
			for (let j = 1; j < n; j++) {
				const r = j / (n - 1);
				const L =
					f.rest[j].distanceTo(f.rest[j - 1]) * (1 + 0.14 * fast * (1 - st));
				const was = f.want[j - 1];
				const late =
					this.heights[Math.min(59, Math.round(r * phys.late * 60))] - y0;
				const wv = Math.sin(this.wave * 1.35 - r * 5.6 + i * 1.7);
				const wz = Math.cos(this.wave * 1.05 - r * 4.4 + i * 2.3);
				const ride =
					k.high * (0.62 + 0.38 * fast) * (1 - 0.5 * this.loss) +
					(0.05 + 0.1 * k.high) * wv * (0.3 + r) * this.g +
					(i === 0 ? 0.3 * smooth(0.7, 1, r) ** 2 : 0);
				let ty =
					Math.max(
						0.03,
						root.y + (ride - root.y) * smooth(0, 0.55, r) + late * (1 - r),
					) + this.under(0.2 + r * k.long);
				let e = Math.asin(clamp((ty - was.y) / L, -0.94, 0.94));
				let z = Math.asin(
					clamp(
						(root.z +
							(k.out - root.z) * r +
							0.1 * wz * r * this.g -
							was.z +
							(this.sway.a * 0.6 - this.turn * 0.16) * r * L * 3) /
							L,
						-0.7,
						0.7,
					),
				);
				if (st > 0.004) {
					const g = 0.028 + 0.012 * (i % 3);
					const down = was.y - g > L * 0.55;
					const e2 = down
						? -1.36 + 0.08 * Math.sin(this.t * 0.9 + i)
						: Math.asin(clamp((g - was.y) / L, -0.96, 0.96));
					e = mix(e, e2, st);
					z = mix(
						z,
						down ? k.turn * 0.35 : k.turn + 0.35 * Math.sin(i * 2.2) * r,
						st,
					);
				}
				if (airy) {
					const q =
						mv === "dive"
							? 1.45 + 0.14 * wv
							: mv === "swing"
								? -1.3 + Math.sin(beat * tau - r * 1.4) * 0.5
								: mv === "swim"
									? 0.1 * (k.high - 0.4) +
										0.45 * Math.sin(this.wave * 0.7 - r * 4.4 + i * 0.35)
									: mv === "glide"
										? 0.05 + 0.16 * wv
										: mv === "leap"
											? mix(-0.42, 0.46, beat) +
												(k.high - 0.35) * 0.35 +
												0.08 * wv
											: (k.high - 0.3) * 0.5;
					e = mix(e, q, airy);
					const sp =
						mv === "swim"
							? k.out * 2.4 + 0.3 * wz
							: mv === "glide"
								? k.out * 2.2
								: k.out * 0.8 + 0.12 * wz * r;
					z = mix(z, sp, airy);
				}
				if (flat) {
					const g = 0.025 + 0.01 * (i % 3);
					e = mix(e, Math.asin(clamp((g - was.y) / L, -0.9, 0.9)), flat);
					z = mix(
						z,
						mv === "balance"
							? clamp(-was.z * 3, -0.5, 0.5)
							: mv === "ride"
								? k.turn
								: k.out * 1.5,
						flat,
					);
				}
				f.want[j]
					.set(
						Math.cos(e) * Math.cos(z) * L,
						Math.sin(e) * L,
						Math.cos(e) * Math.sin(z) * L,
					)
					.add(was);
				f.pull[j] = 1;
				f.fat[j] =
					1 +
					0.1 * Math.sin(this.wave * 1.35 - r * 5.6 + i * 1.7 + 1.2) * this.g +
					0.1 * this.loss;
			}
		});
		// arms bow upwards between the shoulder and the hand, and come after it
		// when it goes
		for (const [m, z] of [
			["R", 1],
			["L", -1],
		] as const) {
			const a = this.flex[`arm${m}`];
			const k = a.rows;
			a.still(0, a.want[0]);
			const to = this.armTo[m];
			const s0 = a.want[0];
			const far = s0.distanceTo(to);
			const slack = Math.max(0, 0.98 - far);
			const down = this.grips[m];
			for (let i = 1; i < k; i++) {
				const r = i / (k - 1);
				const bow = Math.sin(Math.PI * Math.pow(r, 0.8));
				a.want[i].lerpVectors(s0, to, r);
				a.want[i].y +=
					bow *
					(0.12 + 0.42 * slack) *
					(this.stand > 0.5 && aw < 0.5
						? -0.05
						: mv === "dive" && aw > 0.5
							? 0.1
							: 0.85);
				a.want[i].z += bow * z * (0.05 + 0.24 * slack);
				a.pull[i] = 1;
			}
			const last = k - 1;
			this.clear(to);
			P.copy(to);
			const on = this.take(`arm${m}`, last, P, down, dt);
			this.standing.push({ n: `arm${m}.0.${last}`, on });
		}
		// on something as black as itself, what shows is the paper it did not cover
		{
			const w = this.skin.uOwn.value;
			w.w +=
				(clamp(0.45 + 0.55 * this.dark(dt) + 0.55 * this.climb) - w.w) *
				(1 - Math.exp(-dt * 4));
		}
		// whose shape it still has
		this.lastT += dt;
		if (this.touched) {
			this.touch(this.touched);
			this.touched = "";
		}
		for (const q of SHAPES) {
			const on =
				this.last === q
					? 1 - smooth(phys.memory, phys.memory + 1.2, this.lastT)
					: 0;
			const k = Math.max(
				0.0001,
				this.keep[q].step(dt, on, 0, 2.6, 0.32, 0, 1.4),
			);
			for (const o of ["h", "c"]) {
				this.p.b(`${o}.${q}`).scale.setScalar(k < 0.03 ? 0.0001 : k);
			}
		}
		// it is never quite closed: drops come off the tail and off whatever jerks
		this.sinceDrop += dt;
		if (this.trip < 0.02 && this.tripWas > 0.1) {
			this.splash(phys.drip.slip, 2.6);
		}
		this.tripWas = this.trip;
		if (
			this.v > 1.2 &&
			this.sinceDrop > (phys.drip.every / (1 + this.loss)) * (1.2 - 0.6 * fast)
		) {
			this.sinceDrop = 0;
			const f = this.flex[`k${this.nextDrop % 6}`];
			this.throwDrop(
				P.copy(f.at[8]),
				0.4,
				0.7 + 0.9 * Math.abs(Math.sin(this.t * 7)),
				0.5 * Math.sin(this.t * 5),
				0.6,
			);
		} else if (this.v <= 1.2 && this.sinceDrop > 0.9) {
			this.sinceDrop = 0;
			this.throwDrop(P.copy(this.flex.armL.at[10]), 0, 0, 0, 0.7);
		}
	}
	protected late(dt: number) {
		for (let i = 0; i < DROPS; i++) {
			const d = this.drops[i];
			const b = this.p.b(`d${i}`);
			d.t += dt;
			if (d.t > 1.5) {
				b.scale.setScalar(0.0001);
				continue;
			}
			if (!d.flat) {
				d.v.y -= 9.8 * dt;
				d.p.addScaledVector(d.v, dt);
				const y = this.floor(d.p.x, d.p.z);
				if (d.p.y <= y + 0.006 && this.away < 0.5) {
					d.p.y = y + 0.006;
					d.flat = 0.001;
				}
			} else {
				d.flat += dt;
			}
			b.position.copy(d.p).sub(this.at3).applyQuaternion(this.inv);
			if (d.flat) {
				const o = smooth(0, 0.07, d.flat);
				const dry = 1 - smooth(0.35, 0.9, d.flat);
				const w = mix(1, 2.3, o) * dry * d.size;
				b.quaternion.setFromAxisAngle(Zed, -this.slope);
				b.scale.set(
					Math.max(0.0001, w),
					Math.max(0.0001, mix(1, 0.16, o) * d.size * dry),
					Math.max(0.0001, w * 0.8),
				);
			} else {
				const sp = d.v.length();
				Q.copy(d.v).normalize().applyQuaternion(this.inv);
				b.quaternion.setFromUnitVectors(Up, Q);
				const st = 1 + Math.min(1.6, sp * 0.16);
				b.scale.set(
					d.size / Math.sqrt(st),
					d.size * st,
					d.size / Math.sqrt(st),
				);
			}
		}
	}
}
const SM = new THREE.Matrix4();
const SQ = new THREE.Quaternion();
const SX = V();
const SY = V();
const SZ = V();
const P = V();
const Q = V();
const R0 = V();
const QC = new THREE.Quaternion();
const Q9 = new THREE.Quaternion();
const Up = V(0, 1, 0);
const Zed = V(0, 0, 1);
export const atrament: Paced = {
	id: "atrament",
	hue: RED,
	mass: phys.mass,
	tall: phys.tall,
	way: phys.way,
	nose: 0.5,
	loses: "its seal",
	perch: { at: [1.12, 1.36, 0.05], turn: [0.12, Math.PI, 0.1], big: 2.4 },
	joints,
	grids,
	flex: {
		...Object.fromEntries(
			STROKES.map((_, i) => [
				`k${i}`,
				{
					hz: [7, 1.5],
					damp: 0.5,
					give: phys.give,
					bend: 1e-4,
					drag: 0.6,
					sub: 5,
					thick: 0.02,
					full: phys.full * 0.6,
				},
			]),
		),
		armR: {
			hz: [10, 7],
			damp: 0.6,
			give: phys.give,
			bend: 2e-4,
			drag: 0.25,
			sub: 6,
			thick: 0.012,
			full: phys.full,
		},
		armL: {
			hz: [10, 7],
			damp: 0.6,
			give: phys.give,
			bend: 2e-4,
			drag: 0.25,
			sub: 6,
			thick: 0.012,
			full: phys.full,
		},
	},
	make,
	body: () => new Atrament(),
};
