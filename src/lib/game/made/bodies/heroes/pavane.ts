// Written by scripts/game/port. The next run writes over any change made here.
/**
 * 1d. Pavane. Hung by eight lines from somebody it has never seen. Pear wood, a
 * white face, two sleeves that are longer than it is. It does not run: it is
 * danced along the road. It is a real puppet: points with weight, joined by
 * lengths of wood, and lines that can pull and cannot push. A mistake cuts one.
 * Clean words let one down again.
 */
import * as THREE from "three";
import type { Air } from "../../physics/air";
import { Points } from "../../physics/cloth";
import { cloth, type Grid } from "../cloth";
import { along, down, M, mane } from "../kit";
import { type P3, rng, type Sculpt } from "../sculpt";
import { lathe, plate, tube } from "./parts";
import {
	clamp,
	type Mode,
	type Pulled,
	PulledHero,
	type Stance,
	smooth,
	V,
} from "./pulled";
/** What it is to be hung. */
export const PAVANE = {
	mass: 14,
	/**
	 * The hand above: how eagerly it follows the word, how it is steadied, and
	 * the pull it gives at each word, along and up.
	 */
	follow: 15,
	steady: 6.8,
	tug: 0.75,
	lift: 0.5,
	/**
	 * The hand is a good one: it feels the swing coming and takes some of it out,
	 * along and up.
	 */
	calm: [3.6, 5.5] as const,
	/** How hard it is drawn back under the hand, beyond what its weight does. */
	under: 13,
	/** Up and down: how quick, how damped. */
	cross: [1.05, 0.3] as const,
	/**
	 * From the shoulders up to the hand. The longer, the slower it swings: 1 /
	 * (2π) √(g / length).
	 */
	line: 1.95,
	/** Loses a little to the air. */
	air: 0.1,
	damp: 0.75,
	/** Between the toes and the road, standing. */
	toes: 0.015,
	/** A cut line comes back after this long, at the next clean word. */
	mend: 1.1,
	most: 6,
	/** Steps a second for each letter a second. */
	steps: 0.2,
};
const WOOD = 0xdcae7e;
const GREEN = 0x0d5c4a;
const SHADE = 0x083a30;
const FLAME = 0xff6a26;
const PEACH = 0xffc39a;
const GOLD = 0xd8a548;
const WHITE = 0xf3ede1;
const INK = 0x171310;
const RAW = 0xe6c79c;
const sleeve = (n: "R" | "L"): Grid => {
	const k = n === "R" ? 1 : -1;
	return {
		name: `sleeve${n}`,
		cols: 5,
		rows: 13,
		pin: `fore${n}`,
		mass: 0.085,
		thick: 0.004,
		stiff: 0.02,
		drag: 0.95,
		at: (u, v) => {
			const a = (u - 0.5) * 4.4;
			const r = 0.05 + 0.075 * smooth(0, 0.35, v);
			return V(
				Math.cos(a) * r,
				1.065 - v * 1.85,
				0.18 * k + Math.sin(a) * r * 1.1,
			);
		},
	};
};
const slR = sleeve("R");
const slL = sleeve("L");
const petal: Grid = {
	name: "petal",
	cols: 12,
	rows: 5,
	closed: true,
	pin: "hips",
	mass: 0.24,
	thick: 0.005,
	stiff: 0.3,
	drag: 0.55,
	legs: true,
	at: (u, v) => {
		const a = u * Math.PI * 2;
		const r = 0.108 + 0.15 * v ** 0.9;
		return V(Math.cos(a) * r, 1.045 - v * 0.34, Math.sin(a) * (r + 0.006));
	},
};
export const pavane: Pulled = {
	perch: {
		at: [2.02, 1.22, 0.4],
		turn: [0.1, Math.PI - 0.35, -0.55],
		big: 1.9,
	},
	id: "pavane",
	loses: "its face",
	hue: FLAME,
	tall: 2.3,
	mass: PAVANE.mass,
	grids: [slR, slL, petal],
	joints: [
		{ name: "root", at: [0, 0, 0] },
		{ name: "hips", at: [0, 0.98, 0], up: "root" },
		{ name: "chest", at: [0, 1.17, 0], up: "hips" },
		{ name: "neck", at: [0, 1.5, 0], up: "chest" },
		{ name: "head", at: [0, 1.57, 0], up: "neck" },
		{ name: "hat", at: [-0.02, 1.66, 0], up: "head" },
		{ name: "bare", at: [-0.02, 1.66, 0], up: "head" },
		...(["R", "L"] as const).flatMap((n) => {
			const k = n === "R" ? 1 : -1;
			return [
				{ name: `arm${n}`, at: [0, 1.455, 0.155 * k] as P3, up: "chest" },
				{ name: `fore${n}`, at: [0, 1.195, 0.175 * k] as P3, up: `arm${n}` },
				{ name: `hand${n}`, at: [0, 0.945, 0.18 * k] as P3, up: `fore${n}` },
				{ name: `thigh${n}`, at: [0, 0.935, 0.08 * k] as P3, up: "hips" },
				{ name: `shin${n}`, at: [0, 0.52, 0.085 * k] as P3, up: `thigh${n}` },
				{ name: `foot${n}`, at: [0, 0.11, 0.085 * k] as P3, up: `shin${n}` },
			];
		}),
	],
	limbs: [
		["thighR", "shinR", 0.058, 0.046],
		["shinR", "footR", 0.046, 0.032],
		["thighL", "shinL", 0.058, 0.046],
		["shinL", "footL", 0.046, 0.032],
		["hips", "chest", 0.115, 0.105],
		["foreR", "handR", 0.036, 0.028],
		["foreL", "handL", 0.036, 0.028],
	],
	make(s) {
		trunk(s);
		face(s);
		s.both((k, n) => {
			arm(s, k, n);
			leg(s, k, n);
		});
		dress(s);
	},
	body: () => new Pavane(),
};
const ball = (
	s: Sculpt,
	bone: string,
	c: P3,
	r: number,
	axis: P3 = [0, 1, 0],
) =>
	lathe(
		s,
		bone,
		c,
		Array.from({ length: 11 }, (_, i): [number, number] => {
			const a = -1.5708 + (i / 10) * 3.1416;
			return [Math.sin(a) * r, Math.max(0.0005, Math.cos(a) * r)];
		}),
		{ seg: 18, axis, sharp: -1 },
	);
const eye = (s: Sculpt, bone: string, c: P3, up: P3 = [0, 1, 0]) => {
	s.of(M.brass, GOLD);
	const u = V(...up).normalize();
	const o = V(...c).addScaledVector(u, 0.01);
	const w = Math.abs(u.y) > 0.8 ? V(1, 0, 0) : V(0, 1, 0);
	tube(
		s,
		Array.from({ length: 11 }, (_, i): P3 => {
			const a = (i / 10) * 6.2832;
			const p = o
				.clone()
				.addScaledVector(u, Math.sin(a) * 0.01)
				.addScaledVector(w, Math.cos(a) * 0.01);
			return [p.x, p.y, p.z];
		}),
		() => 0.0028,
		bone,
		{ seg: 5, n: 20, cap: false },
	);
};
const turned = (
	s: Sculpt,
	bone: string,
	x: number,
	z0: number,
	z1: number,
	y0: number,
	y1: number,
	r: (t: number) => number,
	o: { n?: number } = {},
) => {
	const n = o.n ?? 30;
	tube(
		s,
		[
			[x, y0, z0],
			[x, (y0 + y1) / 2, (z0 + z1) / 2],
			[x, y1, z1],
		],
		(t) => r(t),
		bone,
		{ seg: 16, n },
	);
};
function trunk(s: Sculpt) {
	const g = along([0, -1, 0]);
	// two carved blocks on a leather hinge: a rib cage like the body of an
	// instrument, a pelvis like a cup
	s.of(M.timber, WOOD)
		.egg("chest", [0.006, 1.36, 0], [0.09, 0.15, 0.13], [0, 0, -0.06], 0.04)
		.rod("chest", [0.0, 1.44, 0.075], [0.0, 1.44, -0.075], 0.052, 0.052, 0.05)
		.rod("chest", [0, 1.27, 0], [0, 1.225, 0], 0.075, 0.056, 0.04);
	s.skin(0.0085, g, 0, 0.02, 0.05);
	s.of(M.timber, WOOD)
		.egg("hips", [0.004, 0.985, 0], [0.09, 0.075, 0.11], [0, 0, 0], 0.04)
		.rod("hips", [0, 1.02, 0], [0, 1.085, 0], 0.07, 0.054, 0.04);
	s.skin(0.0085, g, 0, 0.02, 0.05);
	s.of(M.leather, 0x4a2c1c);
	lathe(
		s,
		(t) => [
			["hips", 1 - t],
			["chest", t],
		],
		[0, 1.155, 0],
		[
			[-0.075, 0.046],
			[-0.045, 0.036],
			[-0.02, 0.041],
			[0, 0.034],
			[0.02, 0.041],
			[0.045, 0.036],
			[0.075, 0.046],
		],
		{ seg: 20, sharp: -1 },
	);
	// a bodice painted on, not worn: green lacquer, rubbed through at the edges,
	// gold where the brush lifted
	const body = (a: number, y: number, r = 0): P3 => {
		const t = s.trace(
			V(-Math.cos(a) * 0.4, y, Math.sin(a) * 0.4),
			V(Math.cos(a), 0, -Math.sin(a)),
		);
		return t
			? [t.p.x + t.n.x * r, t.p.y, t.p.z + t.n.z * r]
			: [-Math.cos(a) * 0.09, y, Math.sin(a) * 0.12];
	};
	s.of(M.timber, WOOD)
		.egg("chest", [0.006, 1.36, 0], [0.09, 0.15, 0.13], [0, 0, -0.06], 0.04)
		.rod("chest", [0.0, 1.44, 0.075], [0.0, 1.44, -0.075], 0.052, 0.052, 0.05)
		.rod("chest", [0, 1.27, 0], [0, 1.225, 0], 0.075, 0.056, 0.04)
		.aim(0.05);
	s.of(M.lacquer, GREEN);
	plate(
		s,
		"chest",
		(u, v) => {
			const a = u * Math.PI * 2;
			const top =
				1.445 - 0.05 * Math.cos(a) ** 2 - 0.03 * Math.max(0, Math.cos(a));
			const y = top + (1.232 - top) * v;
			return V(...body(a, y, 0.004));
		},
		{ nu: 44, nv: 12, thick: 0.004, closed: true, roll: 0.003 },
	);
	s.of(M.brass, GOLD);
	const line = (f: (t: number) => [number, number], n = 24, r = 0.0028) =>
		tube(
			s,
			Array.from({ length: n }, (_, i) => {
				const [a, y] = f(i / (n - 1));
				return body(a, y, 0.0075);
			}),
			() => r,
			"chest",
			{ seg: 5, n: n * 2 },
		);
	for (const k of [1, -1]) {
		line((t) => [k * (0.04 + 0.62 * Math.sin(t * 3.0)), 1.375 - t * 0.135]);
		line(
			(t) => [k * (0.05 + 0.95 * Math.sin(t * 2.2)), 1.392 - t * 0.075],
			18,
			0.0022,
		);
		line((t) => [
			Math.PI - k * (0.03 + 0.55 * Math.sin(t * 3.0)),
			1.375 - t * 0.135,
		]);
	}
	for (const y of [1.35, 1.318, 1.286]) {
		const p = body(0, y, 0.004);
		lathe(
			s,
			"chest",
			p,
			[
				[0, 0.0085],
				[0.004, 0.0075],
				[0.007, 0.001],
			],
			{ axis: [-1, 0.1, 0], seg: 10 },
		);
	}
	s.of(M.timber, WOOD);
	turned(
		s,
		"neck",
		0,
		0,
		0,
		1.475,
		1.59,
		(t) => 0.034 + 0.008 * Math.cos(t * 6.283) - 0.004 * t,
	);
	s.of(M.brass, GOLD);
	lathe(
		s,
		"neck",
		[0, 1.51, 0],
		[
			[-0.006, 0.04],
			[0, 0.046],
			[0.006, 0.04],
		],
		{ seg: 18, sharp: -1 },
	);
	s.both((k) => eye(s, "chest", [0, 1.492, 0.115 * k]));
	eye(s, "chest", [0.074, 1.235, 0], [1, 0.4, 0]);
	const r = rng(4);
	s.of(M.iron, 0x2a2522);
	for (let i = 0; i < 5; i++) {
		const a = 1.7 + r() * 2.6;
		const p = body(a, 1.4 - r() * 0.13, 0.0055);
		s.block(
			"chest",
			p,
			[0.002, 0.018 + r() * 0.03, 0.0016],
			[0.2 * r(), a, 0.3 * (r() - 0.5)],
			0.0002,
		);
	}
}
/**
 * The face is a mask, and the crest is part of it: both go. Under them is a
 * block of pear wood with pencil on it, which is not anybody yet.
 */
function face(s: Sculpt) {
	const b = "hat";
	const c: P3 = [-0.004, 1.685, 0];
	const g = along([0, -1, 0]);
	s.of(M.timber, RAW)
		.egg("head", [0.012, 1.69, 0], [0.08, 0.105, 0.07], [0, 0, -0.1], 0.02)
		.slab(
			"head",
			[-0.098, 1.68, 0],
			[0.036, 0.14, 0.1],
			[0, 0, 0.1],
			0.004,
			0.008,
			true,
		)
		.slab(
			"head",
			[-0.07, 1.6, 0.075],
			[0.06, 0.09, 0.03],
			[0.25, 0.5, 0],
			0.003,
			0.006,
			true,
		)
		.slab(
			"head",
			[-0.07, 1.6, -0.075],
			[0.06, 0.09, 0.03],
			[-0.25, -0.5, 0],
			0.003,
			0.006,
			true,
		)
		.rod("head", [0, 1.62, 0], [0, 1.585, 0], 0.045, 0.036, 0.03);
	s.skin(0.0062, g, 0, 0.012, 0.035);
	s.of(M.iron, 0x4a4038);
	const pen = (p: P3[]) => tube(s, p, () => 0.0013, "bare", { seg: 4, n: 14 });
	const X = -0.0665;
	pen([
		[X + 0.003, 1.785, 0],
		[X, 1.69, 0],
		[X + 0.006, 1.605, 0],
	]);
	pen([
		[X, 1.7, -0.05],
		[X, 1.702, 0],
		[X, 1.7, 0.05],
	]);
	pen([
		[X, 1.652, -0.03],
		[X, 1.651, 0],
		[X, 1.652, 0.03],
	]);
	for (const z of [-0.026, 0.026]) {
		pen(
			Array.from({ length: 9 }, (_, i): P3 => {
				const a = (i / 8) * 6.2832;
				return [X - 0.0002, 1.7 + Math.sin(a) * 0.008, z + Math.cos(a) * 0.013];
			}),
		);
	}
	s.of(M.iron, 0x6b6258);
	for (const [y, z] of [
		[1.765, 0.034],
		[1.765, -0.034],
		[1.625, 0],
	]) {
		s.bar("bare", [X + 0.004, y, z], [X - 0.01, y, z], 0.0035, 0.003, 7);
	}
	// a narrow white face, long in the cheek, eyes nearly shut, and the mouth of
	// someone who is about to say the thing and does not
	const y0 = 1.688;
	s.of(M.satin, WHITE)
		.egg(b, [-0.03, y0, 0], [0.078, 0.116, 0.074], [0, 0, 0.06], 0.02)
		.egg(b, [-0.058, y0 - 0.082, 0], [0.036, 0.04, 0.03], [0, 0, 0.2], 0.03)
		.rod(
			b,
			[-0.1, y0 + 0.022, 0],
			[-0.123, y0 - 0.026, 0],
			0.0095,
			0.011,
			0.016,
		);
	s.both((k) => {
		s.egg(
			b,
			[-0.083, y0 - 0.012, 0.04 * k],
			[0.022, 0.018, 0.02],
			[0, 0, 0.3],
			0.025,
		)
			.rod(
				b,
				[-0.104, y0 + 0.03, 0.012 * k],
				[-0.082, y0 + 0.036, 0.054 * k],
				0.0085,
				0.0065,
				0.014,
			)
			.egg(
				b,
				[-0.108, y0 + 0.004, 0.03 * k],
				[0.018, 0.013, 0.02],
				[0, 0.3 * k, 0],
				0.012,
				true,
			)
			.egg(
				b,
				[-0.096, y0 + 0.002, 0.0305 * k],
				[0.0125, 0.0125, 0.018],
				[0, 0.3 * k, 0],
				0.004,
			);
	});
	s.rod(
		b,
		[-0.106, y0 - 0.056, -0.011],
		[-0.106, y0 - 0.0565, 0.011],
		0.006,
		0.006,
		0.007,
	).rod(
		b,
		[-0.101, y0 - 0.0685, -0.009],
		[-0.101, y0 - 0.0685, 0.009],
		0.0075,
		0.0075,
		0.008,
	);
	s.egg(b, [0.055, y0, 0], [0.085, 0.14, 0.1], [0, 0, 0], 0.01, true);
	s.skin(0.005, g, 0, 0.012, 0.025);
	const put = (y: number, z: number, lift = 0.0012): P3 => {
		const t = s.trace(V(-0.4, y, z), V(1, 0, 0));
		return t ? [t.p.x - lift, t.p.y, t.p.z] : [-0.1, y, z];
	};
	const draw = (
		p: [number, number][],
		r: (t: number) => number,
		hue: number,
		m: number = M.lacquer,
	) => {
		s.of(m, hue);
		tube(
			s,
			p.map(([y, z]) => put(y, z)),
			r,
			b,
			{ seg: 6, n: p.length * 5 },
		);
	};
	s.both((k) => {
		draw(
			[
				[y0 + 0.004, 0.0125 * k],
				[y0 - 0.003, 0.022 * k],
				[y0 - 0.0045, 0.033 * k],
				[y0 + 0.0015, 0.0465 * k],
				[y0 + 0.01, 0.054 * k],
			],
			(t) => 0.0019 + 0.0022 * Math.sin(t * 3.0),
			INK,
		);
		draw(
			[
				[y0 + 0.041, 0.014 * k],
				[y0 + 0.052, 0.03 * k],
				[y0 + 0.05, 0.05 * k],
			],
			(t) => 0.0024 * (1 - t * 0.6),
			INK,
		);
	});
	draw(
		[
			[y0 - 0.0615, -0.017],
			[y0 - 0.0625, -0.006],
			[y0 - 0.0615, 0.004],
			[y0 - 0.059, 0.0175],
		],
		(t) => 0.0021 * Math.sin(0.3 + t * 2.6),
		0x6a140c,
	);
	draw(
		[
			[y0 - 0.0545, -0.009],
			[y0 - 0.055, 0],
			[y0 - 0.0545, 0.009],
		],
		() => 0.0038,
		0xc23a22,
	);
	draw(
		[
			[y0 - 0.069, -0.007],
			[y0 - 0.0705, 0],
			[y0 - 0.069, 0.007],
		],
		() => 0.004,
		0xc23a22,
	);
	// one stroke of the brush down over the near eye; a crack that somebody
	// filled with gold
	draw(
		[
			[y0 + 0.095, -0.0225],
			[y0 + 0.06, -0.029],
			[y0 + 0.03, -0.0315],
		],
		(t) => 0.0052 * (0.4 + t),
		FLAME,
	);
	draw(
		[
			[y0 - 0.018, -0.033],
			[y0 - 0.05, -0.032],
			[y0 - 0.082, -0.025],
		],
		(t) => 0.0055 * (1 - t),
		FLAME,
	);
	draw(
		[
			[y0 + 0.1, 0.02],
			[y0 + 0.07, 0.036],
			[y0 + 0.052, 0.033],
			[y0 + 0.03, 0.052],
			[y0 - 0.006, 0.06],
		],
		() => 0.0019,
		GOLD,
		M.brass,
	);
	// the crest: a sail on ribs, thrown back, as tall again as the face
	const rib = (t: number, h: number): P3 => {
		const a = -0.42 + t * 1.42;
		const L = 0.6 + 0.2 * Math.sin(t * 2.4) - 0.1 * t;
		const x = Math.sin(a) * L * h;
		const y = Math.cos(a) * L * h;
		return [
			-0.012 + x + 0.24 * h * h,
			1.775 + y - 0.16 * h * h * (0.35 + t),
			0.0,
		];
	};
	const N = 8;
	s.of(M.satin, FLAME);
	plate(
		s,
		b,
		(u, v) => {
			const p = rib(u, 0.1 + 0.86 * (1 - v));
			const fr = u * N - Math.floor(u * N);
			return V(
				p[0],
				p[1] - 0.03 * Math.sin(fr * Math.PI) * (1 - v) ** 3,
				0.018 * Math.sin(u * N * Math.PI * 2) * (0.25 + 0.75 * (1 - v)),
			);
		},
		{ nu: N * 6, nv: 12, thick: 0.0035, roll: 0.003 },
	);
	for (let i = 0; i <= N; i++) {
		s.of(M.brass, GOLD);
		tube(
			s,
			[0.03, 0.3, 0.6, 0.85, 1.03].map((h) => rib(i / N, h)),
			(t) => 0.0068 - 0.004 * t,
			b,
			{ seg: 7, n: 18 },
		);
		ball(s, b, rib(i / N, 1.04), 0.0105);
	}
	s.of(M.lacquer, GREEN);
	plate(
		s,
		b,
		(u, v) => {
			const a = (u - 0.5) * 3.9;
			const p = V(
				0.002 - Math.cos(a) * 0.086,
				y0 + 0.074 + v * -0.03 + 0.052 * Math.max(0, Math.cos(a)) + 0.02,
				Math.sin(a) * 0.08,
			);
			return p;
		},
		{ nu: 26, nv: 4, thick: 0.007, roll: 0.0045 },
	);
	s.of(M.brass, GOLD);
	for (let i = -4; i <= 4; i++) {
		const a = i * 0.42;
		lathe(
			s,
			b,
			[
				0.002 - Math.cos(a) * 0.092,
				y0 + 0.08 + 0.052 * Math.max(0, Math.cos(a)),
				Math.sin(a) * 0.086,
			],
			[
				[0, 0.0088],
				[0.004, 0.0075],
				[0.007, 0.001],
			],
			{ axis: [-Math.cos(a), 0, Math.sin(a)], seg: 9 },
		);
	}
	s.of(M.leather, 0x4a2c1c);
	s.both((k) =>
		tube(
			s,
			[
				[-0.02, y0 - 0.01, 0.074 * k],
				[0.04, y0 - 0.014, 0.07 * k],
				[0.086, y0 - 0.018, 0.02 * k],
			],
			() => 0.005,
			b,
			{ seg: 6 },
		),
	);
	eye(s, "head", [0.03, 1.792, 0]);
	// hair: black silk thread, sewn on, tied once
	void mane;
	s.of(M.hair, 0x15100f);
	const r = rng(9);
	for (let i = 0; i < 70; i++) {
		const a = -1.5 + (i / 69) * 3.0;
		const h = r();
		const p = V(
			0.03 + Math.cos(a) * 0.052,
			1.765 - h * 0.115,
			Math.sin(a) * 0.067,
		);
		s.blade(
			"head",
			p,
			V(0.35, -1, Math.sin(a) * 0.12),
			V(Math.cos(a), 0.1, Math.sin(a)),
			0.17 + r() * 0.12,
			0.022,
			0.25,
		);
	}
}
function arm(s: Sculpt, k: 1 | -1, n: "R" | "L") {
	const A = `arm${n}`;
	const F = `fore${n}`;
	const H = `hand${n}`;
	const z = 0.155 * k;
	const z1 = 0.175 * k;
	const z2 = 0.18 * k;
	s.of(M.timber, WOOD);
	ball(s, A, [0, 1.455, z], 0.044, [0, 0, 1]);
	turned(
		s,
		A,
		0,
		z,
		z1,
		1.425,
		1.225,
		(t) => 0.034 + 0.006 * Math.sin(t * 3.0) - 0.008 * t,
	);
	s.of(M.lacquer, GREEN);
	plate(
		s,
		A,
		(u, v) => {
			const a = u * Math.PI * 2;
			const r = 0.044 + 0.01 * Math.sin(v * 3) + 0.012 * v;
			return V(
				-Math.cos(a) * r,
				1.468 - v * 0.12,
				z + 0.01 * k * v + Math.sin(a) * r,
			);
		},
		{ nu: 22, nv: 6, thick: 0.004, closed: true, roll: 0.0035 },
	);
	s.of(M.brass, GOLD);
	lathe(
		s,
		A,
		[0, 1.262, z1 - 0.002 * k],
		[
			[-0.005, 0.03],
			[0, 0.036],
			[0.005, 0.03],
		],
		{ seg: 16, sharp: -1 },
	);
	s.of(M.timber, WOOD);
	ball(s, F, [0, 1.195, z1], 0.031, [0, 0, 1]);
	s.of(M.brass, GOLD).bar(
		F,
		[0, 1.195, z1 - 0.036],
		[0, 1.195, z1 + 0.036],
		0.008,
		0.008,
		10,
	);
	s.of(M.timber, WOOD);
	turned(
		s,
		F,
		0,
		z1,
		z2,
		1.17,
		0.975,
		(t) => 0.029 + 0.004 * Math.sin(t * 3.2) - 0.01 * t,
	);
	s.of(M.brass, GOLD);
	for (const y of [1.07, 1.05]) {
		lathe(
			s,
			F,
			[0, y, z2 - 0.002 * k],
			[
				[-0.004, 0.026],
				[0, 0.031],
				[0.004, 0.026],
			],
			{ seg: 14, sharp: -1 },
		);
	}
	// carved hands, every finger of one piece, in the middle of a gesture; nails
	// and creases cut in
	s.of(M.timber, WOOD);
	ball(s, H, [0, 0.945, z2], 0.022, [0, 0, 1]);
	s.slab(
		H,
		[-0.002, 0.888, z2],
		[0.03, 0.038, 0.0115],
		[0, 0, 0],
		0.01,
		0.012,
	).rod(H, [0, 0.935, z2], [0, 0.915, z2], 0.017, 0.021, 0.01);
	const curl = [0.1, 0.42, 0.55, 0.22];
	for (let i = 0; i < 4; i++) {
		let p: P3 = [-0.024 + i * 0.0155, 0.853, z2];
		let a = curl[i] * 0.5;
		const l0 = [0.034, 0.038, 0.036, 0.029][i];
		for (const q of [1, 0.78, 0.62]) {
			const e: P3 = [
				p[0] - 0.003 + i * 0.002,
				p[1] - Math.cos(a) * l0 * q,
				p[2] - Math.sin(a) * l0 * q * k,
			];
			s.rod(H, p, e, 0.008 - 0.001 * (1 - q), 0.0068 * (0.6 + 0.4 * q), 0.004);
			p = e;
			a += curl[i];
		}
	}
	s.rod(
		H,
		[-0.026, 0.905, z2 - 0.004 * k],
		[-0.05, 0.872, z2 - 0.016 * k],
		0.0105,
		0.0085,
		0.008,
	).rod(
		H,
		[-0.05, 0.872, z2 - 0.016 * k],
		[-0.056, 0.842, z2 - 0.03 * k],
		0.0085,
		0.0062,
		0.004,
	);
	s.skin(0.0048, along([0, -1, 0]), 0, 0.012, 0.02);
	eye(s, H, [0.006, 0.928, z2 + 0.02 * k], [0, 0.3, k]);
}
function leg(s: Sculpt, k: 1 | -1, n: "R" | "L") {
	const T = `thigh${n}`;
	const H = `shin${n}`;
	const F = `foot${n}`;
	const z = 0.08 * k;
	const z1 = 0.085 * k;
	s.of(M.timber, WOOD);
	ball(s, T, [0, 0.935, z], 0.052, [0, 0, 1]);
	turned(
		s,
		T,
		0,
		z,
		z1,
		0.905,
		0.56,
		(t) => 0.05 + 0.007 * Math.sin(t * 2.6) - 0.018 * t,
	);
	s.of(M.lacquer, INK);
	for (const [a, b] of [
		[0.735, 0.722],
		[0.712, 0.706],
		[0.64, 0.61],
	]) {
		turned(
			s,
			T,
			0,
			z1 * 0.98,
			z1 * 0.99,
			a,
			b,
			() => (0.052 - 0.018 * ((0.905 - (a + b) / 2) / 0.345)) * 1.05 + 0.002,
			{ n: 3 },
		);
	}
	s.of(M.timber, WOOD);
	ball(s, H, [0, 0.52, z1], 0.04, [0, 0, 1]);
	s.of(M.brass, GOLD).bar(
		H,
		[0, 0.52, z1 - 0.045],
		[0, 0.52, z1 + 0.045],
		0.01,
		0.01,
		10,
	);
	eye(s, H, [-0.04, 0.532, z1], [-1, 0.6, 0]);
	s.of(M.timber, WOOD);
	turned(
		s,
		H,
		0,
		z1,
		z1,
		0.49,
		0.155,
		(t) => 0.036 + 0.01 * Math.sin(Math.min(1, t * 1.7) * 3.1) - 0.014 * t,
	);
	s.of(M.lacquer, FLAME);
	turned(s, H, 0, z1, z1, 0.33, 0.15, (t) => 0.0405 - 0.012 * t + 0.002, {
		n: 10,
	});
	s.of(M.brass, GOLD);
	lathe(
		s,
		H,
		[0, 0.335, z1],
		[
			[-0.005, 0.041],
			[0, 0.047],
			[0.005, 0.041],
		],
		{ seg: 16, sharp: -1 },
	);
	s.of(M.timber, WOOD);
	ball(s, F, [0, 0.11, z1], 0.026, [0, 0, 1]);
	// a dancer's shoe in black lacquer: it was carved pointing down
	s.of(M.lacquer, INK)
		.rod(F, [0.018, 0.075, z1], [-0.02, 0.066, z1], 0.03, 0.033, 0.02)
		.rod(F, [-0.02, 0.062, z1], [-0.125, 0.03, z1], 0.031, 0.021, 0.02)
		.egg(F, [-0.14, 0.024, z1], [0.028, 0.015, 0.019], [0, 0, 0.15], 0.012)
		.rod(F, [0.004, 0.1, z1], [0.0, 0.08, z1], 0.026, 0.031, 0.01)
		.slab(F, [0, -0.012, z1], [0.4, 0.014, 0.1], [0, 0, 0], 0.002, 0.004, true);
	s.skin(0.0062, down, 0, 0.014, 0.03);
	s.of(M.brass, GOLD);
	tube(
		s,
		Array.from({ length: 15 }, (_, i): P3 => {
			const a = (i / 14) * 6.2832;
			return [
				-0.014 - Math.cos(a) * 0.042,
				0.096 - 0.012 * Math.cos(a),
				z1 + Math.sin(a) * 0.033,
			];
		}),
		() => 0.003,
		F,
		{ seg: 5, n: 30, cap: false },
	);
}
function dress(s: Sculpt) {
	const pl = (u: number, v: number) =>
		(0.004 + 0.01 * v) *
		Math.sin(u * 22 + Math.sin(v * 7) * 1.2) *
		Math.min(1, v * 6);
	for (const g of [slR, slL]) {
		cloth(s, g, FLAME, M.satin, {
			under: PEACH,
			fine: [6, 4],
			fold: pl,
			tone: (_u, v) => 1 + 0.1 * v,
		});
		for (const [a, b, h] of [
			[0.86, 0.885, WHITE],
			[0.9, 0.985, 0xffa06a],
			[0.8, 0.812, GOLD],
		] as const) {
			cloth(s, g, h, M.satin, {
				flat: true,
				v: [a, b],
				fine: [6, 14],
				lift: 0.0018,
				fold: pl,
			});
		}
	}
	const pe = (u: number, v: number) =>
		(0.006 + 0.012 * v) * Math.sin(u * Math.PI * 2 * 12) * Math.min(1, v * 4);
	cloth(s, petal, GREEN, M.satin, {
		under: SHADE,
		fine: [7, 5],
		fold: pe,
		tone: (u, v) => (Math.floor(u * 12) % 2 ? 1 : 0.72) * (1 - 0.1 * v),
	});
	cloth(s, petal, GOLD, M.satin, {
		flat: true,
		v: [0.94, 0.975],
		fine: [7, 14],
		lift: 0.0016,
		fold: pe,
	});
	s.of(M.satin, FLAME);
	lathe(
		s,
		"hips",
		[0, 1.045, 0],
		[
			[-0.022, 0.1],
			[-0.018, 0.114],
			[0.018, 0.106],
			[0.022, 0.088],
		],
		{ seg: 28, sharp: -1 },
	);
	s.of(M.brass, GOLD);
	lathe(
		s,
		"hips",
		[0, 1.05, 0],
		[
			[-0.004, 0.11],
			[0, 0.114],
			[0.004, 0.11],
		],
		{ seg: 28, sharp: -1 },
	);
}

/** The points it is made of. */
const [H, N, C, SR, SL, PR, PL, ER, EL, WR, WL, KR, KL, AR, AL, TR, TL] =
	Array.from({ length: 17 }, (_, i) => i);
const REST: P3[] = [
	[0.02, 1.8, 0],
	[0, 1.5, 0],
	[0.02, 1.17, 0],
	[0, 1.455, 0.155],
	[0, 1.455, -0.155],
	[0, 0.935, 0.08],
	[0, 0.935, -0.08],
	[0.02, 1.195, 0.175],
	[0.02, 1.195, -0.175],
	[0, 0.945, 0.18],
	[0, 0.945, -0.18],
	[-0.02, 0.52, 0.085],
	[-0.02, 0.52, -0.085],
	[0, 0.11, 0.085],
	[0, 0.11, -0.085],
	[-0.14, 0.03, 0.085],
	[-0.14, 0.03, -0.085],
];
/** Its lines: which point each holds. Cut in this order. */
const LINES = [H, SR, SL, WR, WL, KR, KL, C];
const ORDER = [4, 5, 3, 6, 2, 7];
const A = V();
const B = V();
const D = V();
const X = V();
const Y = V();
const Z = V();
const T0 = V();
const MX = new THREE.Matrix4();
const Qh = new THREE.Quaternion();
const Qc = new THREE.Quaternion();
const Qn = new THREE.Quaternion();
const Qk = new THREE.Quaternion();
class Pavane extends PulledHero {
	protected ahead = 2.1;
	private pts: Points;
	private q: THREE.Vector3[] = REST.map((r) => V(...r));
	private pin: THREE.Vector3[] = LINES.map(() => V());
	private cutAt: number[] = LINES.map(() => 0);
	private back_: number[] = LINES.map(() => 9);
	private far: number[];
	private tug = 0;
	private ph = 0;
	private bobV = 0;
	private bob = 0;
	private whip: number[] = LINES.map(() => 9);
	private w0 = V();
	private fresh = true;
	private still_ = 1;
	private vs = 0;
	private trim = 0;
	private tk = 0;
	private nk = 1.35;
	/** For the numbers. */
	get cuts() {
		return this.cutAt.filter((x) => x > 0).length;
	}
	get stretch() {
		return this.pts.stretch;
	}
	toe = 0;
	constructor() {
		super(pavane, 96);
		this.skin.uMud.value = 0;
		const n = REST.length + LINES.length;
		const P = (this.pts = new Points(n, 40));
		const S = 0.9;
		REST.forEach((r, i) => P.p.set([r[0] * S, r[1] * S, r[2] * S], i * 3));
		this.far = LINES.map(() => PAVANE.line);
		LINES.forEach((l, i) => {
			const j = REST.length + i;
			P.p.set(
				[REST[l][0] * S, REST[l][1] * S + PAVANE.line, REST[l][2] * S],
				j * 3,
			);
			P.pin(j);
			P.tether(l, j, PAVANE.line / 1.015);
		});
		for (const [a, b] of [
			[N, SR],
			[N, SL],
			[SR, SL],
			[C, SR],
			[C, SL],
			[C, N],
			[C, PR],
			[C, PL],
			[PR, PL],
			[H, N],
			[SR, ER],
			[SL, EL],
			[ER, WR],
			[EL, WL],
			[PR, KR],
			[PL, KL],
			[KR, AR],
			[KL, AL],
			[AR, TR],
			[AL, TL],
		]) {
			P.link(a, b);
		}
		for (const [a, b, g] of [
			[N, PR, 6e-4],
			[N, PL, 6e-4],
			[H, SR, 1.5e-4],
			[H, SL, 1.5e-4],
			[KR, TR, 9e-4],
			[KL, TL, 9e-4],
			[SR, PR, 9e-4],
			[SL, PL, 9e-4],
		]) {
			P.link(a, b, g);
		}
		for (const i of [N, C, SR, SL, PR, PL]) {
			P.w[i] = 0.35;
		}
		for (const i of [TR, TL]) {
			P.w[i] = 1.8;
		}
		P.drag = PAVANE.air;
		P.damp = PAVANE.damp;
		P.sub = 10;
		P.thick = 0.004;
		P.grip = 0.5;
	}
	protected begin() {
		this.y = NaN;
		this.fresh = true;
		this.cutAt.fill(0);
		this.back_.fill(0);
		this.vs = this.trim = this.tk = 0;
		this.nk = 1.35;
		this.bob = this.bobV = 0;
	}
	protected key() {
		this.bobV += 0.05;
	}
	protected word() {
		this.u += PAVANE.tug * (0.6 + 0.4 * clamp(this.rate / 9));
		this.bobV += PAVANE.lift;
		this.tug++;
		const i = this.cutAt.findIndex((x) => x > 0 && this.t - x > PAVANE.mend);
		if (i >= 0) {
			this.cutAt[i] = 0;
			this.back_[i] = 0;
		}
	}
	protected err() {
		const i = ORDER.find((k) => !this.cutAt[k] && this.back_[k] > 0.3);
		if (i === undefined || this.cuts >= PAVANE.most) {
			return;
		}
		this.cutAt[i] = this.t;
		this.whip[i] = 0;
		const l = LINES[i] * 3;
		this.pts.v[l + 1] -= 1.8;
		this.pts.v[l] += this.fwd.x * 1.2;
		this.pts.v[l + 2] += this.fwd.z * 1.2;
		this.bobV -= 0.5;
	}
	/**
	 * The hand above: it follows the word a little too eagerly, which is what
	 * makes it swing.
	 */
	protected sim(h: number) {
		const N0 = PAVANE;
		if (Number.isNaN(this.y)) {
			this.y = this.under;
		}
		this.vs += (this.gv - this.vs) * (1 - Math.exp(-h * 4.5));
		const a = clamp(
			-N0.follow * (this.e - 0.1) + N0.steady * (this.vs - this.u),
			-12,
			12,
		);
		this.u += a * h;
		if (this.o > this.room * 0.7) {
			this.u -= 30 * (this.o - this.room * 0.7) * h;
		}
		this.bobV = this.spring(
			this.bob,
			this.bobV,
			0,
			N0.cross[0],
			N0.cross[1],
			h,
		);
		this.bob += this.bobV * h;
		this.vy = this.spring(this.y, this.vy, this.under, 2.4, 0.7, h);
		this.vz =
			this.spring(this.z, this.vz, 0, 0.8, 0.6, h) -
			this.u * this.turn * 0.1 * h;
	}
	protected stance(m: Mode): Stance {
		const v = clamp(this.pace / 6.5);
		const k = this.tug % 2 ? 1 : -1;
		const s = smooth(0.3, 1.2, this.pace);
		const w = Math.sin(this.t * 1.1);
		// where each line is held, from where its point hangs at rest: along, up,
		// out. How far the knees are pulled, and how much of the weight is off the
		// road
		const run: Stance = {
			hands: [
				-0.4 - 0.12 * k * s,
				0.5 + 0.24 * k * s,
				0.1,
				-0.02 + 0.3 * k * s - 0.1 * (1 - s),
				0.46 - 0.3 * k * s,
				0.2,
			],
			knees: [0.1 + 0.24 * s, 0.04 + 0.27 * s, 0.05],
			head: [-0.03 - 0.1 * v, 0.01, 0.03 * w],
			body: [-0.02 - 0.03 * v, 0.016 + 0.03 * s, 0.05 + 0.1 * v],
			feet: [0, 0],
		};
		switch (m) {
			case "leap":
				return {
					...run,
					hands: [-0.55, 0.85, 0.2, 0.45, 0.62, 0.4],
					knees: [0, 0, 0],
					feet: [0.42, 0.1],
					body: [-0.05, 0.16, 0.12],
				};
			case "climb":
				return {
					...run,
					hands: [-0.35, 0.72, 0.08, -0.25, 0.6, 0.08],
					knees: [0.2, 0.36, 0.05],
				};
			case "slide":
				return {
					...run,
					hands: [-0.52, 0.42, 0.25, 0.3, 0.66, 0.32],
					knees: [0, 0, 0],
					feet: [0.4, 0.16],
					body: [0.16, -0.06, -0.16],
				};
			case "swing": {
				const b = Math.sin((this.beat ?? (this.t * 0.35) % 1) * 6.283);
				return {
					...run,
					hands: [-0.12, 1.0, 0.02, -0.02, 1.0, 0.02],
					knees: [0, 0, 0],
					feet: [0.18 + 0.2 * b, 0.1 + 0.14 * b],
					body: [-0.1 * b, 0.1, 0.22 * b],
				};
			}
			case "dive":
				return {
					...run,
					hands: [-0.12, -0.35, 0.2, 0.12, -0.32, 0.2],
					knees: [0, 0, 0],
					feet: [1.1, 1.02],
					body: [0, -0.62, 0],
					head: [0, -0.92, 0],
				};
			case "glide":
				return {
					...run,
					hands: [-0.1, 0.6, 0.42, -0.1, 0.6, 0.42],
					knees: [0, 0, 0],
					feet: [-0.02, 0.24],
					body: [-0.12, 0.1, 0.62],
					head: [-0.3, -0.05, 0],
				};
			case "swim":
				return {
					...run,
					hands: [-0.5 + 0.3 * w, 0.55, 0.3, -0.5 - 0.3 * w, 0.55, 0.3],
					knees: [0.12, 0.18, 0.04],
					body: [-0.06, 0.06, 0.4],
					feet: [0.1, 0.1],
				};
			case "ride":
				return {
					...run,
					hands: [-0.35, 0.45, 0.1, -0.3, 0.42, 0.1],
					feet: [0.42, 0.42],
					knees: [0, 0, 0],
					body: [0.02, -0.34, 0.05],
				};
			case "tiptoe":
				return { ...run, knees: [0.1, 0.2, 0.03], body: [0, 0.05, 0.05] };
			case "balance":
				return {
					...run,
					hands: [-0.05, 0.58, 0.46, -0.05, 0.58, 0.46],
					feet: [0.12, 0.0],
					knees: [0, 0, 0],
				};
			case "break":
				return {
					...run,
					hands: [-0.62, 0.55, 0.0, -0.55, 0.42, 0.0],
					feet: [0.52, 0.05],
					knees: [0, 0, 0],
					body: [-0.12, -0.02, 0.34],
				};
		}
		return run;
	}
	protected pose(dt: number) {
		const { p, pts: P } = this;
		const S = this.S;
		const q = this.now;
		const s = smooth(0.3, 1.2, this.pace);
		this.still_ = 1 - s;
		const hz = clamp(0.45 + this.rate * PAVANE.steps * 1.0, 0, 2.0) * s;
		this.ph = (this.ph + hz * dt) % 1;
		this.stride_ = this.ph;
		const cheer = this.act_ === "cheer" ? Math.max(0, 1 - this.actT / 2) : 0;
		// the cross: every line is held where the hand has it now
		const e = this.p.mesh.matrix;
		void e;
		const yaw = Math.atan2(-this.fwd.z, this.fwd.x) + this.yaw;
		const cy = Math.cos(yaw);
		const sy = Math.sin(yaw);
		const kn = (side: number) =>
			Math.max(0, Math.sin((this.ph + (side > 0 ? 0 : 0.5)) * 6.283));
		const sway = 0.025 * Math.sin(this.t * 1.3) * this.still_;
		const L =
			PAVANE.line; /* the hand is smaller than the puppet: lines lean in as they go up */
		const wide = 0.62;
		LINES.forEach((l, i) => {
			const r = REST[l];
			let x = r[0];
			let y = r[1];
			let z = r[2];
			const b = q.body;
			const up = (y - 0.935) * b[2];
			x += b[0] - Math.max(0, up);
			y += b[1];
			if (l === H) {
				x += q.head[0];
				y += q.head[1] + 0.02 * cheer;
				z += q.head[2];
			} else if (l === WR || l === WL) {
				const o = l === WR ? 0 : 3;
				const k = l === WR ? 1 : -1;
				x += q.hands[o] + 0.03 * Math.sin(this.t * 1.7 + o);
				y += q.hands[o + 1] + 0.35 * cheer;
				z += q.hands[o + 2] * k;
			} else if (l === KR || l === KL) {
				const k = l === KR ? 1 : -1;
				const u = kn(k);
				x -= q.knees[0] * u * 1.05 + (l === KR ? q.feet[0] : q.feet[1]) * 0.75;
				y += q.knees[1] * u - 0.02 + (l === KR ? q.feet[0] : q.feet[1]) * 0.85;
				z += q.knees[2] * k * u;
			} else if (l === C) {
				x += 0.02;
			}
			const X0 = x * S;
			const Y0 =
				(y + PAVANE.toes) * S +
				this.bob * (l === KR || l === KL ? 0.7 : 1) +
				this.trim +
				this.tk;
			const Z0 = z * S;
			const h = L;
			const lx = -(X0 * cy) * 1;
			const lz = X0 * sy * 1;
			/* mesh faces the other way */
			const wx = lx + Z0 * -sy * 1;
			const wz = lz - Z0 * cy;
			const o = (REST.length + i) * 3;
			P.hold[o] = wx * 1;
			P.hold[o + 1] = Y0 + h;
			P.hold[o + 2] = wz;
		});
		const W = this.w0.setFromMatrixPosition(this.world);
		if (this.fresh) {
			this.fresh = false;
			REST.forEach((r, i) => {
				const X0 = r[0] * S;
				const Z0 = r[2] * S;
				P.p[i * 3] = -X0 * cy - Z0 * sy;
				P.p[i * 3 + 1] = r[1] * S - 0.01;
				P.p[i * 3 + 2] = X0 * sy - Z0 * cy;
			});
			P.v.fill(0);
			P.reset();
		}
		LINES.forEach((l, i) => {
			this.back_[i] += dt;
			this.whip[i] += dt;
			const j = REST.length + i;
			const o = l * 3;
			const c = j * 3;
			const now = Math.hypot(
				P.p[o] - P.p[c],
				P.p[o + 1] - P.p[c + 1],
				P.p[o + 2] - P.p[c + 2],
			);
			this.far[i] = this.cutAt[i]
				? 9
				: this.back_[i] < 0.6
					? L +
						Math.max(0, Math.min(1.2, now) - L + 0.35) *
							(1 - smooth(0, 0.6, this.back_[i])) *
							1 +
						Math.max(0, 0.5 * (1 - smooth(0, 0.6, this.back_[i])))
					: L;
			P.tether(l, j, this.far[i] / 1.015);
		});
		if (dt > 0) {
			P.floor = (x, z) =>
				W.y +
				(this.under - this.y) +
				this.floor(this.o + (x - W.x) * this.fwd.x + (z - W.z) * this.fwd.z) -
				this.floor(this.o); // knees bend one way
			for (const [a, k, b] of [
				[PR, KR, AR],
				[PL, KL, AL],
			]) {
				const o = k * 3;
				const mx = (P.p[a * 3] + P.p[b * 3]) / 2;
				const mz = (P.p[a * 3 + 2] + P.p[b * 3 + 2]) / 2;
				const f = (P.p[o] - mx) * this.fwd.x + (P.p[o + 2] - mz) * this.fwd.z;
				if (f < 0.03) {
					const g = Math.min(0.12, (0.03 - f) * 120 * dt);
					for (const [j, q] of [
						[k, 1],
						[b, -0.5],
						[a, -0.5 * 0.35],
					] as const) {
						P.v[j * 3] += this.fwd.x * g * q;
						P.v[j * 3 + 2] += this.fwd.z * g * q;
					}
				}
			}
			/*
			 * whoever holds it keeps the trunk over the hips, a little forward of
			 * them, and lets the legs do the swinging
			 */
			{
				const up = 110;
				const dn = 8.5;
				for (const [tx, tz] of [
					[this.fwd.x, this.fwd.z],
					[-this.fwd.z, this.fwd.x],
				]) {
					const lean = tx === this.fwd.x && tz === this.fwd.z ? 0.13 * S : 0;
					const at = (i: number, a: Float32Array | Float64Array | number[]) =>
						a[i * 3] * tx + a[i * 3 + 2] * tz;
					const off = at(N, P.p) - (at(PR, P.p) + at(PL, P.p)) / 2 - lean;
					const w = at(N, P.v) - (at(PR, P.v) + at(PL, P.v)) / 2;
					const g = clamp(off * up + w * dn, -45, 45) * dt;
					for (const [i, m] of [
						[N, -1],
						[H, -1],
						[SR, -0.8],
						[SL, -0.8],
						[PR, 0.9],
						[PL, 0.9],
					] as const) {
						P.v[i * 3] += tx * g * m;
						P.v[i * 3 + 2] += tz * g * m;
					}
				}
			}
			/*
			 * a leg may fold, but it never goes away under the skirt: the ankle stays
			 * well below its hip
			 */
			if (this.mode === "run") {
				for (const [h, b] of [
					[PR, AR],
					[PL, AL],
				]) {
					const short = 0.56 * S - (P.p[h * 3 + 1] - P.p[b * 3 + 1]);
					if (short > 0) {
						const g = Math.min(
							0.09,
							(short * 150 - (P.v[h * 3 + 1] - P.v[b * 3 + 1]) * 6) * dt,
						);
						if (g > 0) {
							P.v[b * 3 + 1] -= g;
							P.v[h * 3 + 1] += g * 0.25;
						}
					}
				}
			}
			/* and it does not let it turn round */
			for (const [a, b] of [
				[SR, SL],
				[PR, PL],
			]) {
				const d =
					(P.p[a * 3] - P.p[b * 3]) * this.fwd.x +
					(P.p[a * 3 + 2] - P.p[b * 3 + 2]) * this.fwd.z;
				const w =
					(P.v[a * 3] - P.v[b * 3]) * this.fwd.x +
					(P.v[a * 3 + 2] - P.v[b * 3 + 2]) * this.fwd.z;
				const z = -(
					(P.p[a * 3] - P.p[b * 3]) * -this.fwd.z +
					(P.p[a * 3 + 2] - P.p[b * 3 + 2]) * this.fwd.x
				);
				const g =
					-(
						(z < 0
							? Math.sign(d || 1) * -0.3
							: d - 0.1 - 0.08 * Math.sin(this.t * 0.8)) *
							130 +
						w * 9
					) *
					dt *
					0.5;
				P.v[a * 3] += this.fwd.x * g;
				P.v[a * 3 + 2] += this.fwd.z * g;
				P.v[b * 3] -= this.fwd.x * g;
				P.v[b * 3 + 2] -= this.fwd.z * g;
			}
			const kx = 1 - Math.exp(-PAVANE.calm[0] * dt);
			const ky = 1 - Math.exp(-PAVANE.calm[1] * dt);
			const ux = this.fwd.x * this.u;
			const uz = this.fwd.z * this.u;
			for (const i of [H, N, C, SR, SL, PR, PL, KR, KL, AR, AL]) {
				const o = i * 3;
				const m = i > PL ? 0.5 : 1;
				/* and draws it back under itself */
				const off =
					P.p[o] * this.fwd.x +
					P.p[o + 2] * this.fwd.z -
					(i > PL ? 0 : q.body[0] * -S);
				const kp = PAVANE.under * dt * m;
				P.v[o] -= this.fwd.x * off * kp;
				P.v[o + 2] -= this.fwd.z * off * kp;
				P.v[o] += (ux - P.v[o]) * kx * m;
				P.v[o + 1] += (this.bobV - P.v[o + 1]) * ky * m;
				P.v[o + 2] += (uz - P.v[o + 2]) * kx * m;
			}
			P.step(dt, W.x, W.y, W.z, AIR as unknown as Air, []);
		}
		// what the points say, in its own space
		for (let i = 0; i < REST.length; i++) {
			this.q[i]
				.set(P.p[i * 3] + W.x, P.p[i * 3 + 1] + W.y, P.p[i * 3 + 2] + W.z)
				.applyMatrix4(MX.copy(this.world).invert());
		}
		const Q = this.q;
		let low = 9;
		for (const i of [TR, TL]) {
			A.set(P.p[i * 3], P.p[i * 3 + 1], P.p[i * 3 + 2]);
			low = Math.min(low, A.y);
		}
		this.toe = low - (this.under - this.y);
		/* whoever holds it watches its toes */
		if (dt > 0) {
			const want = (1.5 + (FLY[this.mode] ?? 0) + q.body[1]) * S + PAVANE.toes;
			const neck = P.p[N * 3 + 1] - (this.under - this.y);
			this.nk += (neck - this.nk) * (1 - Math.exp(-dt * 9));
			this.trim = clamp(this.trim + (want - this.nk) * dt * 2.2, -0.8, 0.6);
			this.tk = (want - this.nk) * 0.55;
		}
		const basis = (
			up: THREE.Vector3,
			z: THREE.Vector3,
			o: THREE.Quaternion,
		) => {
			Y.copy(up).normalize();
			Z.copy(z).addScaledVector(Y, -z.dot(Y)).normalize();
			X.crossVectors(Y, Z);
			return o.setFromRotationMatrix(MX.makeBasis(X, Y, Z));
		};
		A.copy(Q[PR]).add(Q[PL]).multiplyScalar(0.5);
		basis(B.copy(Q[C]).sub(A), D.copy(Q[PR]).sub(Q[PL]), Qh);
		const hb = p.b("hips");
		hb.quaternion.copy(Qh);
		hb.position.copy(A).addScaledVector(Y, 0.045);
		basis(B.copy(Q[N]).sub(Q[C]), D.copy(Q[SR]).sub(Q[SL]), Qc);
		const cb = p.b("chest");
		Qn.copy(Qh).invert();
		cb.quaternion.copy(Qn).multiply(Qc);
		cb.position.copy(Q[C]).sub(hb.position).applyQuaternion(Qn);
		// the head: up its own line, turned by whoever is working it, late
		const look = this.back * this.still_;
		B.copy(Q[H]).sub(Q[N]);
		basis(B, D.set(0, 0, 1).applyQuaternion(Qc), Qk);
		Qn.copy(Qc).invert();
		p.b("neck").quaternion.copy(Qn).multiply(Qk);
		p.r(
			"head",
			0.1 * Math.sin(this.t * 0.9 + 1),
			1.35 * look + 0.22 * Math.sin(this.t * 0.7) * (0.4 + 0.6 * this.still_),
			0.1 + 0.1 * Math.sin(this.t * 1.1) * this.still_ - 0.15 * cheer,
		);
		for (const [n, k, e1, w, kn1, an, to, sh, pe] of [
			["R", 1, ER, WR, KR, AR, TR, SR, PR],
			["L", -1, EL, WL, KL, AL, TL, SL, PL],
		] as const) {
			A.copy(Q[sh]).add(Q[w]).multiplyScalar(0.5);
			B.copy(Q[e1]).sub(A);
			if (B.length() < 0.02) {
				B.set(0.6, -0.5, 0.4 * k);
			}
			p.reach(`arm${n}`, `fore${n}`, `hand${n}`, Q[w], T0.copy(B), 1.03);
			const cut = this.cutAt[n === "R" ? 3 : 4] > 0;
			p.r(
				`hand${n}`,
				0,
				0,
				(cut ? 0.1 : -0.35) + 0.15 * Math.sin(this.t * 2.3 + k),
			);
			A.copy(Q[pe]).add(Q[an]).multiplyScalar(0.5);
			B.copy(Q[kn1]).sub(A);
			if (B.length() < 0.02) {
				B.set(-1, 0, 0);
			}
			p.reach(`thigh${n}`, `shin${n}`, `foot${n}`, Q[an], T0.copy(B), 1.03);
			B.copy(Q[to]).sub(Q[an]);
			this.level(`foot${n}`, Math.atan2(-B.y, -B.x + 1e-4) - 0.52, 0, 0);
		}
		this.skin.uOwn.value.x = 1;
		if (this.gone) {
			p.r("bare", 0, 0, 0);
		}
	}
	protected after() {
		const T = this.threads;
		const W = this.w0;
		const P = this.pts;
		const hue = 0xff7a33;
		LINES.forEach((l, i) => {
			const o = (REST.length + i) * 3;
			const px = W.x + P.hold[o];
			const py = W.y + P.hold[o + 1];
			const pz = W.z + P.hold[o + 2];
			const n =
				l === H
					? "head"
					: l === SR || l === SL || l === C
						? "chest"
						: l === WR
							? "handR"
							: l === WL
								? "handL"
								: l === KR
									? "shinR"
									: "shinL";
			const at = EYES[i];
			this.out(n, at[0], at[1], at[2], A);
			/* on past the hand, out of the picture, all to one place */
			const up = 9;
			const bx = px + (W.x - px) * 0.6;
			const bz = pz + (W.z - pz) * 0.6;
			if (!this.cutAt[i]) {
				const born = smooth(0, 0.35, this.back_[i]);
				const mx = A.x + (px - A.x) * 1;
				const my = py;
				const mz = pz;
				let mx_ = mx;
				let my_ = my;
				let mz_ = mz;
				if (born < 1) {
					T.line(
						mx,
						my,
						mz,
						A.x + (mx - A.x) * (1 - born),
						A.y + (my - A.y) * (1 - born),
						A.z + (mz - A.z) * (1 - born),
						0.012,
						0.012,
						0xffd2a0,
						1,
					);
				} else {
					/* one line, bent softly where it is pulled aside */
					const ex = mx + (bx - mx) * 0.16;
					const ey = my + up * 0.16;
					const ez = mz + (bz - mz) * 0.16;
					const sx = mx + (A.x - mx) * 0.75;
					const sy = my + (A.y - my) * 0.75;
					const sz = mz + (A.z - mz) * 0.75;
					T.line(A.x, A.y, A.z, sx, sy, sz, 0.01, 0.011, hue, 1);
					let qx = sx;
					let qy = sy;
					let qz = sz;
					for (let j = 1; j <= 6; j++) {
						const f = j / 6;
						const g = 1 - f;
						const nx = g * g * sx + 2 * f * g * mx + f * f * ex;
						const ny = g * g * sy + 2 * f * g * my + f * f * ey;
						const nz = g * g * sz + 2 * f * g * mz + f * f * ez;
						T.line(qx, qy, qz, nx, ny, nz, 0.011, 0.012, hue, 1);
						qx = nx;
						qy = ny;
						qz = nz;
					}
					mx_ = ex;
					my_ = ey;
					mz_ = ez;
				}
				T.line(mx_, my_, mz_, bx, my + up, bz, 0.012, 0.016, hue, 1);
			} else {
				const t = this.whip[i];
				const g = Math.exp(-t * 1.8);
				let x = px;
				let y = py;
				let z = pz;
				T.line(bx, py + up, bz, x, y, z, 0.016, 0.012, hue, 1);
				const n2 = 5;
				const L = 0.95;
				for (let k = 1; k <= n2; k++) {
					const f = k / n2;
					const X1 =
						px -
						this.fwd.x * f * f * (0.25 + this.u * 0.07) +
						Math.sin(t * 13 - k * 1.3) * 0.3 * g * f;
					const Y1 =
						py -
						f * L * (1 - 0.55 * g * Math.exp(-t * 4) * 2) +
						0.9 * Math.exp(-t * 5) * f;
					const Z1 =
						pz - this.fwd.z * f * 0.2 + Math.cos(t * 11 - k) * 0.12 * g * f;
					T.line(
						x,
						y,
						z,
						X1,
						Y1,
						Z1,
						0.012,
						0.012 - 0.004 * f,
						t < 0.18 ? 0xfff0d0 : hue,
						1,
					);
					x = X1;
					y = Y1;
					z = Z1;
				}
				B.copy(A).addScaledVector(this.fwd, -0.1 - this.u * 0.03);
				T.line(A.x, A.y, A.z, B.x, A.y - 0.1, B.z, 0.01, 0.01, hue, 1);
				T.line(
					B.x,
					A.y - 0.1,
					B.z,
					B.x - this.fwd.x * 0.08,
					A.y - 0.26,
					B.z + 0.03 * Math.sin(this.t * 6),
					0.01,
					0.004,
					hue,
					1,
				);
			}
		});
	}
}
/** Where each line is tied, from the joint that has it. */
const EYES: P3[] = [
	[0.03, 0.235, 0],
	[0, 0.335, 0.115],
	[0, 0.335, -0.115],
	[0.006, -0.015, 0.03],
	[0.006, -0.015, -0.03],
	[-0.055, 0.02, 0],
	[-0.055, 0.02, 0],
	[0.09, 0.07, 0],
];
/** How far off the road some ways of travelling want its toes. */
const FLY: Partial<Record<Mode, number>> = {
	leap: 0.35,
	dive: 0.3,
	glide: 0.75,
	swing: 0.45,
	swim: 0.35,
};
const AIR = {
	at: (
		_x: number,
		_y: number,
		_z: number,
		o: { x: number; y: number; z: number },
	) => {
		o.x = -0.4;
		o.y = 0;
		o.z = 0.1;
		return o;
	},
};
