// Written by scripts/game/port. The next run writes over any change made here.
/**
 * 1a. Toll. Built to carry a bell to a town. It is still carrying it.
 * Two runners, no brakes to speak of: it skates, it leans, it goes on when the
 * words have stopped, and then the hook goes down and the sparks come up.
 */
import * as THREE from "three";
import { Body, type Nature, WAYS } from "../../physics/ways";
import { cloth, type Grid, rope } from "../cloth";
import { along, cord, down, line, M, ring, strip, stud } from "../kit";
import type { P3, Sculpt } from "../sculpt";
import { bolt, lathe, plate, rivets, tube } from "./parts";
import {
	clamp,
	type Mode,
	type Pulled,
	PulledHero,
	type Stance,
	smooth,
	V,
} from "./pulled";
/**
 * What it is as a weight on two blades. World units (a person is 1.62) and
 * seconds.
 */
export const TOLL = {
	mass: 760,
	/**
	 * How it goes along and leans is the shared sliding body (`physics/ways.ts`)
	 * with its own numbers: twice a man's push for eight times his weight, and
	 * next to nothing to stop with.
	 */
	way: {
		...WAYS.slide,
		mass: 8,
		push: 13,
		brake: 5.5,
		keen: 0.52,
		slack: 1.9,
		rub: 0.006,
		drag: 0.006,
		wind: 0,
		stroke: 0.1,
		lean: 1,
		miss: { keep: 0.66, up: 0, turn: 1.2, loose: 0.42, mend: 0.9 },
		touch: [],
	} satisfies Nature,
	/** What the hook adds, and how far past the word it goes down. */
	hook: 26,
	hookAt: 0.22,
	/** Knees: how quick, how damped. A landing goes a long way down. */
	knees: [1.55, 0.36] as const,
	/**
	 * The bell: length of its swing, how it loses it, how far it can go sideways
	 * before it meets the frame.
	 */
	bell: 0.58,
	bellLoss: 0.35,
	bellSide: 0.17,
	/** And back, before it rings on the cables. */
	bellBack: 0.07,
	clapper: 0.24,
};
const MINT = 0x74a996;
const DEEP = 0x3d6b60;
const IRON = 0x3b3f42;
const STEEL = 0x8f979b;
const BRONZE = 0xe29a2e;
const DARK = 0x17191b;
const GOLD = 0xffa62e;
const RED = 0xb32018;
const CREAM = 0xe9ddc2;
const HEMP = 0xb99a66;
const TOP = 2.16;
/**
 * The bell rope, with its woolly grip. It has been out behind since the day
 * they set off.
 */
const pull: Grid = {
	name: "pull",
	cols: 1,
	rows: 12,
	pin: "hat",
	hat: true,
	mass: 0.9,
	thick: 0.03,
	stiff: 0.03,
	drag: 3.6,
	at: (_u, v) => V(0.13 + 0.1 * Math.min(1, v * 4), TOP + 0.03 - v * 1.75, 0.1),
};
const rag: Grid = {
	name: "rag",
	cols: 3,
	rows: 7,
	pin: "chest",
	mass: 0.16,
	thick: 0.004,
	stiff: 0.05,
	drag: 1.5,
	at: (u, v) =>
		V(0.31 + 0.02 * v, 1.93 - v * 0.62, -0.345 - (u - 0.5) * (0.07 + 0.06 * v)),
};
const both = <T>(f: (k: 1 | -1, n: "R" | "L") => T) => {
	f(1, "R");
	f(-1, "L");
};
export const toll: Pulled = {
	perch: { at: [1.12, 2.24, 0.1], turn: [0.16, Math.PI, 0.16], big: 1.45 },
	id: "toll",
	loses: "the bell",
	hue: BRONZE,
	tall: 2.62,
	mass: TOLL.mass,
	grids: [pull, rag],
	joints: [
		{ name: "root", at: [0, 0, 0] },
		{ name: "hips", at: [0, 1.06, 0], up: "root" },
		{ name: "chest", at: [0, 1.17, 0], up: "hips" },
		{ name: "neck", at: [-0.1, 2.27, 0], up: "chest" },
		{ name: "neck2", at: [-0.36, 2.47, 0], up: "neck" },
		{ name: "head", at: [-0.6, 2.4, 0], up: "neck2" },
		{ name: "lid", at: [-0.6, 2.47, 0], up: "head" },
		{ name: "hat", at: [0, TOP, 0], up: "chest" },
		{ name: "clap", at: [0, TOP - 0.16, 0], up: "hat" },
		{ name: "bare", at: [0, TOP, 0], up: "chest" },
		...(["R", "L"] as const).flatMap((n) => {
			const k = n === "R" ? 1 : -1;
			const at = (x: number, y: number, z: number): P3 => [x, y, z * k];
			return [
				{ name: `arm${n}`, at: at(0.02, 2.08, 0.42), up: "chest" },
				{ name: `fore${n}`, at: at(0.05, 1.6, 0.5), up: `arm${n}` },
				{ name: `hand${n}`, at: at(-0.02, 1.12, 0.48), up: `fore${n}` },
				{ name: `thigh${n}`, at: at(0, 1.04, 0.17), up: "hips" },
				{ name: `shin${n}`, at: at(-0.03, 0.62, 0.185), up: `thigh${n}` },
				{ name: `foot${n}`, at: at(0.02, 0.17, 0.19), up: `shin${n}` },
			];
		}),
		{ name: "hook", at: [-0.02, 1.03, 0.48], up: "handR" },
	],
	limbs: [
		["thighR", "shinR", 0.1, 0.08],
		["shinR", "footR", 0.08, 0.05],
		["thighL", "shinL", 0.1, 0.08],
		["shinL", "footL", 0.08, 0.05],
		["hips", "chest", 0.24, 0.26],
		["foreR", "handR", 0.06, 0.05],
		["foreL", "handL", 0.06, 0.05],
	],
	make(s) {
		frame(s);
		bell(s);
		head(s);
		both((k, n) => {
			leg(s, k, n);
			arm(s, k, n);
		});
		hook(s);
	},
	body: () => new Toll(),
};
function frame(s: Sculpt) {
	const b = "chest";
	const fl = along([0, -1, 0]);
	// the pelvis: a cast drum with a ring bearing, and the box that has kept it
	// going
	s.of(M.enamel, DEEP)
		.rod("hips", [0, 1.05, 0.15], [0, 1.05, -0.15], 0.105, 0.105, 0.02)
		.slab("hips", [0.02, 1.1, 0], [0.13, 0.05, 0.19], [0, 0, 0], 0.03, 0.03);
	s.skin(0.014, fl);
	s.of(M.iron, IRON);
	both((k) => {
		s.bar("hips", [0, 1.05, 0.165 * k], [0, 1.05, 0.235 * k], 0.085, 0.078, 18);
		s.bar("hips", [0, 1.05, 0.235 * k], [0, 1.05, 0.25 * k], 0.045, 0.04, 6);
	});
	s.bar("hips", [0, 1.13, 0], [0, 1.165, 0], 0.17, 0.17, 24).bar(
		b,
		[0, 1.168, 0],
		[0, 1.195, 0],
		0.19,
		0.185,
		24,
	);
	s.of(M.enamel, MINT).slab(
		b,
		[0.185, 1.3, 0],
		[0.085, 0.13, 0.17],
		[0, 0, 0.1],
		0.035,
		0.02,
	);
	s.skin(0.013, fl);
	s.of(M.iron, DARK);
	for (let i = 0; i < 6; i++) {
		s.block(
			b,
			[0.272 - 0.006 * i, 1.235 + i * 0.026, 0],
			[0.012, 0.011, 0.24],
			[0, 0, 0.1],
			0.003,
		);
	}
	s.of(M.brass, 0xb98d3c).block(
		b,
		[0.115, 1.385, -0.172],
		[0.085, 0.05, 0.006],
		[0, 0, 0.1],
		0.002,
	);
	s.of(M.iron, 0x5a4a28);
	for (let i = 0; i < 3; i++) {
		s.block(
			b,
			[0.115 + i * 0.001, 1.397 - i * 0.012, -0.1755],
			[0.06 - (i % 2) * 0.02, 0.003, 0.002],
			[0, 0, 0.1],
			0.0005,
		);
	}
	// four posts, bowed like ribs, so that the sky shows through and the bell has
	// room to swing; bands across them
	both((k) => {
		for (const q of [1, -1]) {
			const x = (v: number) => q * v;
			s.of(M.iron, IRON)
				.rod(
					b,
					[x(0.15), 1.17, 0.2 * k],
					[x(0.25), 1.4, 0.325 * k],
					0.034,
					0.03,
					0.03,
				)
				.rod(
					b,
					[x(0.25), 1.4, 0.325 * k],
					[x(0.295), 1.68, 0.365 * k],
					0.03,
					0.027,
					0.03,
				)
				.rod(
					b,
					[x(0.295), 1.68, 0.365 * k],
					[x(0.25), 1.95, 0.362 * k],
					0.027,
					0.028,
					0.03,
				)
				.rod(
					b,
					[x(0.25), 1.95, 0.362 * k],
					[x(0.1), 2.12, 0.345 * k],
					0.028,
					0.034,
					0.03,
				);
			s.skin(0.0115, fl, 0, 0.02, 0.05);
			s.of(M.enamel, MINT);
			plate(
				s,
				b,
				(u, v) => {
					const t = 0.16 + v * 0.62;
					const y = 1.17 + t * 0.95;
					const X = 0.15 + Math.sin(Math.min(1, t * 1.05) * 2.35) * 0.15;
					const Z = 0.2 + Math.sin(Math.min(1, t * 1.02) * 1.9) * 0.172;
					const a = (u - 0.5) * 1.5;
					return V(
						x(X + Math.cos(a) * 0.04),
						y,
						(Z + Math.sin(a) * 0.055 + 0.004) * k,
					);
				},
				{ nu: 7, nv: 14, thick: 0.007, roll: 0.0045 },
			);
		}
		s.of(M.iron, STEEL);
		tube(
			s,
			[
				[0.262, 1.44, 0.352 * k],
				[0.1, 1.43, 0.385 * k],
				[-0.1, 1.43, 0.385 * k],
				[-0.262, 1.44, 0.352 * k],
			],
			() => 0.016,
			b,
			{ seg: 8 },
		);
		tube(
			s,
			[
				[0.285, 1.86, 0.376 * k],
				[0.1, 1.87, 0.405 * k],
				[-0.1, 1.87, 0.405 * k],
				[-0.285, 1.86, 0.376 * k],
			],
			() => 0.013,
			b,
			{ seg: 8 },
		);
		for (const x of [0.262, -0.262]) {
			bolt(s, b, [x, 1.44, 0.365 * k], [0, 0, k], 0.021, 0.018);
		}
		// shoulders: cast housings with the headstock bearing between them
		s.of(M.enamel, MINT)
			.egg(b, [0.0, 2.135, 0.36 * k], [0.205, 0.105, 0.115], [0.0, 0, 0], 0.03)
			.slab(b, [0.0, 2.1, 0.33 * k], [0.15, 0.06, 0.07], [0, 0, 0], 0.02, 0.03);
		s.skin(0.012, fl);
		s.of(M.enamel, RED);
		plate(
			s,
			b,
			(u, v) => {
				const a = (u - 0.5) * 1.1;
				const e = 0.5 + v * 0.42;
				return V(
					Math.sin(a) * 0.208,
					2.135 + Math.sin(e) * 0.108 * Math.cos(a),
					(0.36 + Math.cos(e) * 0.119 * Math.cos(a)) * k,
				);
			},
			{ nu: 8, nv: 3, thick: 0.003, roll: 0 },
		);
		s.of(M.iron, IRON);
		for (let i = 0; i < 7; i++) {
			const a = -1.2 + i * 0.4;
			rivets(
				s,
				b,
				[
					[
						[
							Math.sin(a) * 0.18,
							2.055 + 0.012 * Math.cos(a),
							(0.36 + Math.cos(a) * 0.098) * k,
						],
						[Math.sin(a), -0.3, Math.cos(a) * k],
					],
				],
				0.01,
			);
		}
	});
	// the headstock beam it all hangs from, and a hoop fore and aft
	s.of(M.timber, 0x8a5a34).slab(
		b,
		[0, 2.245, 0],
		[0.058, 0.058, 0.3],
		[0, 0, 0],
		0.012,
		0.01,
	);
	s.skin(0.012, along([0, 0, 1]), 0, 0.02, 0.06);
	s.of(M.iron, IRON);
	for (const z of [-0.23, -0.07, 0.07, 0.23]) {
		s.block(b, [0, 2.245, z], [0.13, 0.13, 0.03], [0, 0, 0], 0.006);
		bolt(s, b, [0, 2.31, z], [0, 1, 0], 0.013, 0.016);
	}
	for (const q of [1, -1]) {
		tube(
			s,
			[
				[0.1 * q, 2.14, 0.33],
				[0.235 * q, 2.2, 0.18],
				[0.27 * q, 2.215, 0],
				[0.235 * q, 2.2, -0.18],
				[0.1 * q, 2.14, -0.33],
			],
			() => 0.018,
			b,
			{ seg: 8, n: 24 },
		);
	}
	// the cell on its back with its two pipes, and a coil it was never sent the
	// other end of
	s.of(M.enamel, DEEP);
	lathe(
		s,
		b,
		[0.3, 2.02, 0.0],
		[
			[-0.13, 0.002],
			[-0.128, 0.05],
			[-0.1, 0.072],
			[0.1, 0.072],
			[0.128, 0.05],
			[0.13, 0.002],
		],
		{ axis: [0, 0, 1], seg: 20 },
	);
	s.of(M.iron, STEEL);
	for (const z of [-0.07, 0.07]) {
		lathe(
			s,
			b,
			[0.3, 2.02, z],
			[
				[-0.012, 0.07],
				[-0.012, 0.081],
				[0.012, 0.081],
				[0.012, 0.07],
			],
			{ axis: [0, 0, 1], seg: 20 },
		);
	}
	s.of(M.iron, 0x2a2523);
	both((k) =>
		tube(
			s,
			[
				[0.31, 2.08, 0.09 * k],
				[0.36, 2.19, 0.1 * k],
				[0.37, 2.33, 0.1 * k],
				[0.4, 2.41, 0.105 * k],
			],
			(t) => 0.019 + 0.006 * smooth(0.86, 1, t),
			b,
			{ seg: 9 },
		),
	);
	s.of(M.leather, 0x1e1c1b);
	both((k) =>
		tube(
			s,
			[
				[0.2, 1.4, 0.13 * k],
				[0.36, 1.52, 0.17 * k],
				[0.385, 1.78, 0.12 * k],
				[0.32, 1.96, 0.07 * k],
			],
			() => 0.0125,
			b,
			{ seg: 7 },
		),
	);
	cloth(s, rag, RED, M.satin, {
		under: 0x7d1610,
		fine: [4, 4],
		fold: (u, v) => 0.006 * Math.sin(u * 14 + v * 5) * v,
	});
	s.of(M.satin, RED);
	const post: P3 = [0.288, 1.935, -0.366];
	for (const d of [0, 0.016]) {
		tube(
			s,
			Array.from({ length: 13 }, (_, i): P3 => {
				const a = (i / 12) * 6.283;
				return [
					post[0] + Math.cos(a) * 0.05,
					post[1] + d + 0.008 * Math.sin(a * 2),
					post[2] + Math.sin(a) * 0.05,
				];
			}),
			() => 0.01,
			b,
			{ seg: 6, n: 24, cap: false },
		);
	}
	// left on the crossbeam when the bell is gone: two open hooks and a cut end
	s.of(M.iron, STEEL);
	both((k) =>
		tube(
			s,
			[
				[0, TOP + 0.03, 0.06 * k],
				[0, TOP - 0.1, 0.06 * k],
				[0.03, TOP - 0.16, 0.06 * k],
				[0.07, TOP - 0.13, 0.06 * k],
				[0.065, TOP - 0.09, 0.06 * k],
			],
			(t) => 0.013 - 0.006 * smooth(0.8, 1, t),
			"bare",
			{ seg: 8 },
		),
	);
	s.of(M.hair, HEMP);
	cord(
		s,
		[
			{ p: [0.05, TOP + 0.03, 0.12], by: "bare" },
			{ p: [0.09, TOP - 0.1, 0.12], by: "bare" },
			{ p: [0.08, TOP - 0.24, 0.12], by: "bare" },
		],
		0.013,
		{ twist: 60 },
	);
}
/**
 * Cast in one pour, with a band of words nobody has read, and a light inside
 * that is the only warm thing it owns.
 */
function bell(s: Sculpt) {
	const h = "hat";
	const c: P3 = [0, TOP, 0];
	const y0 = -0.135;
	const out: [number, number][] = [
		[y0 + 0.012, 0.0],
		[y0 + 0.01, 0.052],
		[y0 - 0.004, 0.1],
		[y0 - 0.03, 0.126],
		[y0 - 0.05, 0.131],
		[y0 - 0.052, 0.138],
		[y0 - 0.062, 0.139],
		[y0 - 0.064, 0.133],
		[y0 - 0.118, 0.14],
		[y0 - 0.12, 0.147],
		[y0 - 0.13, 0.148],
		[y0 - 0.132, 0.142],
		[y0 - 0.21, 0.153],
		[y0 - 0.29, 0.172],
		[y0 - 0.335, 0.192],
		[y0 - 0.338, 0.201],
		[y0 - 0.35, 0.205],
		[y0 - 0.354, 0.202],
		[y0 - 0.385, 0.224],
		[y0 - 0.412, 0.243],
		[y0 - 0.422, 0.24],
	];
	const G = 1.17;
	const big = (l: [number, number][]) =>
		l.map(([a, r]): [number, number] => [y0 + (a - y0) * G, r * G]);
	s.of(M.brass, BRONZE);
	lathe(s, h, c, big(out), { seg: 48, sharp: 0.75 });
	s.of(M.glow, 0xff6410);
	lathe(
		s,
		h,
		c,
		big([
			[y0 - 0.422, 0.24],
			[y0 - 0.412, 0.224],
		]),
		{ seg: 48 },
	);
	s.of(M.glow, 0xd84408);
	lathe(
		s,
		h,
		c,
		big([
			[y0 - 0.412, 0.224],
			[y0 - 0.33, 0.176],
			[y0 - 0.2, 0.138],
			[y0 - 0.06, 0.115],
			[y0 - 0.02, 0.04],
		]),
		{ seg: 32 },
	);
	// the band of letters round it, raised; crown loops; straps to the beam
	s.of(M.brass, 0xe9b45a);
	for (let i = 0; i < 40; i++) {
		const a = (i / 40) * 6.283;
		if (i % 7 === 5) {
			continue;
		}
		const w = 0.01 + 0.004 * ((i * 7) % 3);
		const r = 0.1375 * G;
		const cs = Math.cos(a);
		const sn = Math.sin(a);
		s.block(
			h,
			[cs * r, TOP + y0 - 0.091 * G, sn * r],
			[0.006, 0.03 - 0.007 * ((i * 5) % 3 === 0 ? 1 : 0), w],
			[0, -a, 0],
			0.001,
		);
		if (i % 3) {
			s.block(
				h,
				[
					cs * (r + 0.001),
					TOP + y0 - 0.091 * G + (i % 2 ? 0.006 : -0.006),
					sn * (r + 0.001),
				],
				[0.008, 0.006, w + 0.007],
				[0, -a, 0],
				0.001,
			);
		}
	}
	for (let i = 0; i < 4; i++) {
		const a = i * 1.571 + 0.785;
		tube(
			s,
			[
				[Math.cos(a) * 0.07, TOP - 0.13, Math.sin(a) * 0.07],
				[Math.cos(a) * 0.075, TOP - 0.075, Math.sin(a) * 0.075],
				[Math.cos(a) * 0.03, TOP - 0.045, Math.sin(a) * 0.03],
			],
			() => 0.015,
			h,
			{ seg: 7 },
		);
	}
	s.of(M.iron, IRON).bar(
		h,
		[0, TOP - 0.02, -0.115],
		[0, TOP - 0.02, 0.115],
		0.024,
		0.024,
		12,
	);
	both((k) => {
		s.block(
			h,
			[0, TOP - 0.065, 0.055 * k],
			[0.05, 0.13, 0.016],
			[0, 0, 0],
			0.004,
		);
	});
	// a crack that was stopped with a drilled hole and three stitches of iron
	s.of(M.iron, DARK);
	const w = 2.75;
	const at = (y: number, r: number, d = 0): P3 => [
		Math.cos(w + d) * r * G,
		TOP + y0 + y * G,
		Math.sin(w + d) * r * G,
	];
	tube(
		s,
		[
			at(-0.42, 0.243, 0.02),
			at(-0.36, 0.211, -0.02),
			at(-0.3, 0.177, 0.03),
			at(-0.24, 0.16, -0.01),
		],
		() => 0.0035,
		h,
		{ seg: 5 },
	);
	for (const [y, r] of [
		[-0.385, 0.226],
		[-0.325, 0.189],
		[-0.27, 0.167],
	]) {
		s.block(h, at(y, r + 0.004), [0.008, 0.012, 0.06], [0, -w, 0], 0.002);
	}
	s.of(M.iron, IRON);
	tube(
		s,
		[
			[0, TOP - 0.16, 0],
			[0, TOP - 0.46, 0],
			[0, TOP - 0.63, 0],
		],
		(t) => 0.012 + 0.03 * Math.exp(-(((t - 0.86) / 0.075) ** 2)),
		"clap",
		{ seg: 10, n: 24 },
	);
	const wool = (v: number) =>
		smooth(0.54, 0.58, v) * (1 - smooth(0.8, 0.84, v));
	rope(
		s,
		pull,
		HEMP,
		M.hair,
		(v, a) =>
			0.0135 +
			0.003 * Math.abs(Math.sin(a * 1.5 + v * 90)) +
			wool(v) * (0.03 + 0.004 * Math.sin(a * 9 + v * 60)) +
			(v > 0.97 ? 0.012 : 0),
		{ seg: 12, fine: 9, flow: () => 0.6 },
	);
	const g = pull;
	for (let i = 0; i < 4; i++) {
		const v0 = 0.56 + i * 0.066;
		const v1 = v0 + 0.034;
		const pt = (v: number): { p: P3; w: [string, number][] } => {
			const q = g.at(0, v);
			const b = v * 11;
			const j = Math.floor(b);
			return {
				p: [q.x, q.y, q.z],
				w: [
					[`pull.0.${j}`, 1 - b + j],
					[`pull.0.${j + 1}`, b - j],
				],
			};
		};
		s.of(M.hair, i % 2 ? CREAM : RED);
		const n = 5;
		tube(
			s,
			Array.from({ length: n }, (_, k) => pt(v0 + ((v1 - v0) * k) / (n - 1)).p),
			(_t, a) => 0.048 + 0.005 * Math.sin(a * 11),
			(t) => pt(v0 + (v1 - v0) * t).w,
			{ seg: 16 },
		);
	}
}
/**
 * A long cowl with a brow, and two lamps in the dark of it. One went out on the
 * way.
 */
function head(s: Sculpt) {
	s.of(M.iron, STEEL);
	tube(
		s,
		[
			[-0.1, 2.24, 0],
			[-0.15, 2.38, 0],
			[-0.26, 2.47, 0],
			[-0.36, 2.47, 0],
		],
		(t) => 0.04 - 0.008 * t + 0.0035 * Math.sin(t * 90),
		"neck",
		{ seg: 14, n: 40 },
	);
	s.of(M.iron, IRON)
		.bar("neck2", [-0.36, 2.47, -0.075], [-0.36, 2.47, 0.075], 0.052, 0.052, 16)
		.bar("neck2", [-0.36, 2.47, -0.088], [-0.36, 2.47, 0.088], 0.028, 0.028, 6);
	tube(
		s,
		[
			[-0.36, 2.47, 0],
			[-0.47, 2.455, 0],
			[-0.58, 2.42, 0],
		],
		() => 0.03,
		"neck2",
		{ seg: 12 },
	);
	s.of(M.leather, DARK);
	both((k) =>
		tube(
			s,
			[
				[-0.12, 2.24, 0.05 * k],
				[-0.24, 2.36, 0.085 * k],
				[-0.42, 2.39, 0.075 * k],
				[-0.56, 2.38, 0.05 * k],
			],
			() => 0.01,
			(t) => [
				["neck", 1 - t],
				["head", t],
			],
			{ seg: 6 },
		),
	);
	const b = "head";
	const X = (x: number) => -0.6 - x;
	// the cowl, hollowed from the front; it is seen from the side, so the side is
	// where its character is
	s.of(M.enamel, MINT)
		.slab(
			b,
			[X(0.06), 2.445, 0],
			[0.225, 0.088, 0.112],
			[0, 0, 0.06],
			0.045,
			0.03,
		)
		.egg(b, [X(-0.12), 2.45, 0], [0.11, 0.094, 0.104], [0, 0, 0], 0.05)
		.slab(
			b,
			[X(0.26), 2.505, 0],
			[0.105, 0.022, 0.12],
			[0, 0, 0.14],
			0.012,
			0.03,
		);
	s.of(M.iron, DARK)
		.slab(
			b,
			[X(0.27), 2.405, 0],
			[0.095, 0.07, 0.088],
			[0, 0, 0.0],
			0.02,
			0.008,
			true,
		)
		.slab(
			b,
			[X(0.3), 2.3, 0],
			[0.18, 0.055, 0.2],
			[0, 0, -0.42],
			0.01,
			0.01,
			true,
		);
	s.skin(0.0105, along([1, 0, 0]), 0, 0.02, 0.06);
	s.of(M.iron, 0x101113).block(
		b,
		[X(0.165), 2.425, 0],
		[0.03, 0.115, 0.185],
		[0, 0, 0],
		0.004,
	);
	both((k) => {
		s.of(M.iron, STEEL);
		lathe(
			s,
			b,
			[X(0.18), 2.425, 0.047 * k],
			[
				[0, 0.04],
				[0.028, 0.041],
				[0.03, 0.034],
				[0.01, 0.032],
			],
			{ axis: [-1, 0, 0], seg: 18 },
		);
		if (k < 0) {
			s.of(M.glow, GOLD);
			lathe(
				s,
				b,
				[X(0.18), 2.425, 0.047 * k],
				[
					[0.006, 0.033],
					[0.016, 0.026],
					[0.021, 0.014],
					[0.023, 0.001],
				],
				{ axis: [-1, 0, 0], seg: 16 },
			);
		} else {
			s.of(M.lacquer, 0x23282b);
			lathe(
				s,
				b,
				[X(0.18), 2.425, 0.047 * k],
				[
					[0.006, 0.033],
					[0.016, 0.026],
					[0.021, 0.014],
					[0.023, 0.001],
				],
				{ axis: [-1, 0, 0], seg: 16 },
			);
			s.of(M.iron, CREAM);
			for (const a of [0.4, 2.3, 4.0]) {
				tube(
					s,
					[
						[X(0.202), 2.425, 0.047],
						[
							X(0.199),
							2.425 + Math.sin(a) * 0.018,
							0.047 + Math.cos(a) * 0.018,
						],
						[
							X(0.192),
							2.425 + Math.sin(a + 0.3) * 0.029,
							0.047 + Math.cos(a + 0.3) * 0.029,
						],
					],
					() => 0.001,
					b,
					{ seg: 4 },
				);
			}
		}
	});
	both((k) => {
		s.of(M.iron, DARK).block(
			b,
			[X(0.185), 2.432, 0.1105 * k],
			[0.082, 0.044, 0.01],
			[0, 0, 0.06],
			0.003,
		);
		s.of(M.glow, k < 0 ? GOLD : 0x6a4312).block(
			b,
			[X(0.185), 2.432, 0.115 * k],
			[0.06, 0.02, 0.006],
			[0, 0, 0.06],
			0.002,
		);
	});
	// a shutter that comes down over them when it does not want to see; seams,
	// screws, a number, a stripe
	s.of(M.enamel, DEEP).block(
		"lid",
		[X(0.235), 2.492, 0],
		[0.012, 0.03, 0.176],
		[0, 0, 0.1],
		0.004,
	);
	s.only(b);
	s.of(M.iron, DARK);
	s.both((k) => {
		strip(
			s,
			line([X(-0.03), 2.6, 0.3 * k], [X(-0.03), 2.34, 0.3 * k], [0, 0, -k], 9),
			0.005,
			0.0012,
		);
		for (const [x, y] of [
			[0.0, 2.4],
			[0.0, 2.49],
			[0.16, 2.395],
			[0.2, 2.5],
			[-0.14, 2.45],
		]) {
			stud(s, [X(x), y, 0.3 * k], [0, 0, -k], 0.0085, 0.005, 6);
		}
		s.of(M.enamel, RED);
		strip(
			s,
			line([X(0.05), 2.6, 0.3 * k], [X(0.05), 2.34, 0.3 * k], [0, 0, -k], 9),
			0.038,
			0.0016,
		);
		s.of(M.enamel, CREAM);
		for (const [x, w, y] of [
			[0.115, 0.01, 0],
			[0.145, 0.028, 0.017],
			[0.145, 0.028, -0.017],
			[0.145, 0.028, 0],
		]) {
			s.block(
				b,
				[X(x), 2.447 + y, 0.1125 * k],
				[w === 0.01 ? 0.009 : w, w === 0.01 ? 0.044 : 0.007, 0.003],
				[0, 0, 0.06],
				0.0006,
			);
		}
		s.of(M.iron, DARK);
	});
	s.only();
	s.of(M.iron, STEEL)
		.bar(b, [X(-0.18), 2.53, 0.03], [X(-0.24), 2.7, 0.05], 0.005, 0.003, 6)
		.bar(b, [X(-0.17), 2.53, -0.035], [X(-0.2), 2.62, -0.045], 0.005, 0.003, 6);
}
function leg(s: Sculpt, k: 1 | -1, n: "R" | "L") {
	const z = 0.17 * k;
	const z2 = 0.185 * k;
	const z3 = 0.19 * k;
	const T = `thigh${n}`;
	const H = `shin${n}`;
	const F = `foot${n}`;
	const fl = along([0, -1, 0]);
	s.of(M.iron, IRON).rod(
		T,
		[0, 1.03, z],
		[-0.03, 0.62, z2],
		0.044,
		0.038,
		0.02,
	);
	s.skin(0.012, fl);
	s.of(M.enamel, MINT)
		.slab(
			T,
			[-0.026, 0.85, z + 0.012 * k],
			[0.078, 0.155, 0.07],
			[0, 0, -0.07],
			0.045,
			0.02,
		)
		.slab(
			T,
			[0.07, 0.86, z],
			[0.05, 0.14, 0.035],
			[0, 0, -0.07],
			0.01,
			0.02,
			true,
		);
	s.skin(0.0115, fl, 0, 0.02, 0.07);
	s.of(M.iron, STEEL)
		.bar(T, [0.075, 0.98, z], [0.06, 0.8, z], 0.022, 0.022, 12)
		.bar(T, [0.06, 0.8, z], [0.04, 0.66, z2], 0.011, 0.011, 10);
	s.of(M.iron, STEEL);
	lathe(
		s,
		H,
		[-0.03, 0.62, z2 - 0.072],
		[
			[0, 0.02],
			[0.002, 0.062],
			[0.02, 0.07],
			[0.124, 0.07],
			[0.142, 0.062],
			[0.144, 0.02],
		],
		{ axis: [0, 0, 1], seg: 22 },
	);
	s.of(M.enamel, RED);
	lathe(
		s,
		H,
		[-0.03, 0.62, z2 + 0.071 * k],
		[
			[0, 0.05],
			[0.006, 0.046],
			[0.007, 0.001],
		],
		{ axis: [0, 0, k], seg: 20 },
	);
	bolt(s, H, [-0.03, 0.62, z2 + 0.076 * k], [0, 0, k], 0.02, 0.012);
	s.of(M.enamel, MINT)
		.slab(
			H,
			[-0.028, 0.435, z2],
			[0.058, 0.12, 0.058],
			[0, 0, 0.09],
			0.036,
			0.02,
		)
		.slab(
			H,
			[0.045, 0.43, z2],
			[0.04, 0.11, 0.03],
			[0, 0, 0.09],
			0.01,
			0.015,
			true,
		)
		.egg(H, [-0.055, 0.6, z2], [0.045, 0.075, 0.05], [0, 0, 0], 0.03);
	s.skin(0.0115, fl, 0, 0.02, 0.07);
	s.of(M.iron, IRON).bar(
		H,
		[-0.02, 0.56, z2],
		[0.018, 0.19, z3],
		0.027,
		0.024,
		12,
	);
	s.of(M.iron, STEEL)
		.bar(H, [0.055, 0.53, z2], [0.06, 0.34, z3], 0.018, 0.018, 10)
		.bar(H, [0.06, 0.34, z3], [0.05, 0.2, z3], 0.009, 0.009, 8);
	s.of(M.enamel, CREAM);
	s.only(H);
	strip(s, ring([-0.02, 0.385, z2], [0, 1, 0.0], 0.2, 18), 0.022, 0.002, {
		closed: true,
	});
	s.only();
	// the ankle and its runner: a long blade on two stanchions, turned up in
	// front like a sleigh
	s.of(M.iron, IRON)
		.bar(F, [0.02, 0.17, z3 - 0.05], [0.02, 0.17, z3 + 0.05], 0.034, 0.034, 14)
		.bar(F, [0.02, 0.17, z3 - 0.062], [0.02, 0.17, z3 + 0.062], 0.016, 0.016, 6)
		.block(F, [0.0, 0.128, z3], [0.2, 0.03, 0.062], [0, 0, 0], 0.008);
	for (const [x, y] of [
		[-0.1, -0.25],
		[0.1, 0.22],
	]) {
		tube(
			s,
			[
				[x, 0.13, z3],
				[(x + y) / 2, 0.095, z3],
				[y, 0.05, z3],
			],
			(t) => 0.019 - 0.004 * t,
			F,
			{ seg: 8 },
		);
	}
	s.of(M.enamel, MINT).block(
		F,
		[-0.01, 0.148, z3],
		[0.15, 0.02, 0.074],
		[0, 0, 0],
		0.006,
	);
	const side = (x: number): [number, number] => {
		const f = x < -0.52 ? ((-x - 0.52) / 0.2) ** 1.9 * 0.155 : 0;
		const r = x > 0.42 ? ((x - 0.42) / 0.12) ** 2 * 0.02 : 0;
		return [f + r, 0.046 + f + r * 0.4 - (x < -0.52 ? (-x - 0.52) * 0.085 : 0)];
	};
	const xs = Array.from({ length: 34 }, (_, i) => 0.54 - i * (1.26 / 33));
	s.of(M.plate, 0xc2cbd0);
	for (let i = 0; i + 1 < xs.length; i++) {
		const [a0, a1] = side(xs[i]);
		const [b0, b1] = side(xs[i + 1]);
		const X0 = xs[i];
		const X1 = xs[i + 1];
		const w = 0.009;
		for (const q of [1, -1]) {
			s.face(
				F,
				[
					V(X0, a0 + 0.004, z3 + w * 0.5 * q),
					V(X1, b0 + 0.004, z3 + w * 0.5 * q),
					V(X1, b1, z3 + w * q),
					V(X0, a1, z3 + w * q),
				],
				1,
				V(0, 0, q),
			);
		}
		s.face(
			F,
			[
				V(X0, a1, z3 - w),
				V(X1, b1, z3 - w),
				V(X1, b1, z3 + w),
				V(X0, a1, z3 + w),
			],
			1,
			V(0, 1, 0),
		);
		s.face(
			F,
			[
				V(X0, a0, z3 - w * 0.5),
				V(X1, b0, z3 - w * 0.5),
				V(X1, b0, z3 + w * 0.5),
				V(X0, a0, z3 + w * 0.5),
			],
			1,
			V(0, -1, 0),
		);
	}
	s.of(M.iron, IRON);
	tube(
		s,
		xs.map((x): P3 => [x, side(x)[1] + 0.004, z3]),
		(t) => 0.014 - 0.005 * smooth(0.9, 1, t),
		F,
		{ seg: 7, n: 40 },
	);
	s.of(M.enamel, RED);
	lathe(
		s,
		F,
		[-0.725, 0.168, z3],
		[
			[-0.018, 0.002],
			[-0.016, 0.018],
			[0, 0.024],
			[0.016, 0.018],
			[0.018, 0.002],
		],
		{ axis: [0.3, 1, 0], seg: 12, sharp: -1 },
	);
}
function arm(s: Sculpt, k: 1 | -1, n: "R" | "L") {
	const A = `arm${n}`;
	const F = `fore${n}`;
	const H = `hand${n}`;
	const fl = along([0, -1, 0]);
	const z = 0.42 * k;
	const z1 = 0.5 * k;
	const z2 = 0.48 * k;
	s.of(M.iron, STEEL);
	lathe(
		s,
		A,
		[0.02, 2.08, z + 0.02 * k],
		[
			[0, 0.02],
			[0.002, 0.075],
			[0.016, 0.082],
			[0.055, 0.078],
			[0.068, 0.06],
			[0.07, 0.001],
		],
		{ axis: [0, 0, k], seg: 20 },
	);
	s.of(M.enamel, MINT).slab(
		A,
		[0.032, 1.9, 0.485 * k],
		[0.054, 0.105, 0.04],
		[0.1 * k, 0, 0.06],
		0.03,
		0.02,
	);
	s.skin(0.011, fl, 0, 0.02, 0.06);
	s.of(M.iron, IRON).bar(
		A,
		[0.022, 2.06, 0.45 * k],
		[0.05, 1.6, z1],
		0.028,
		0.024,
		12,
	);
	s.of(M.iron, STEEL).bar(
		A,
		[0.075, 1.93, 0.49 * k],
		[0.082, 1.7, z1],
		0.013,
		0.013,
		8,
	);
	lathe(
		s,
		F,
		[0.05, 1.6, z1 - 0.05],
		[
			[0, 0.015],
			[0.002, 0.044],
			[0.014, 0.05],
			[0.086, 0.05],
			[0.098, 0.044],
			[0.1, 0.015],
		],
		{ axis: [0, 0, 1], seg: 18 },
	);
	s.of(M.enamel, k > 0 ? MINT : DEEP)
		.slab(
			F,
			[0.018, 1.36, 0.495 * k],
			[0.052, 0.14, 0.046],
			[0, 0, -0.14],
			0.034,
			0.02,
		)
		.slab(
			F,
			[0.075, 1.36, 0.495 * k],
			[0.03, 0.1, 0.02],
			[0, 0, -0.14],
			0.008,
			0.012,
			true,
		);
	s.skin(0.011, fl, 0, 0.02, 0.06);
	s.of(M.iron, IRON).bar(
		F,
		[0.048, 1.59, z1],
		[-0.018, 1.13, z2],
		0.022,
		0.02,
		12,
	);
	s.of(M.enamel, CREAM);
	s.only(F);
	strip(
		s,
		ring([0.01, 1.275, 0.495 * k], [-0.14, 1, 0], 0.2, 16),
		0.018,
		0.002,
		{ closed: true },
	);
	s.only();
	// three fingers and a thumb, made for holding something up and not for making
	// a fist
	s.of(M.iron, STEEL)
		.bar(
			H,
			[-0.02, 1.12, z2 - 0.036],
			[-0.02, 1.12, z2 + 0.036],
			0.026,
			0.026,
			12,
		)
		.block(H, [-0.022, 1.065, z2], [0.085, 0.08, 0.036], [0, 0, 0], 0.01);
	const curl = k > 0 ? 1.05 : 0.3;
	for (let i = 0; i < 3; i++) {
		let p: P3 = [-0.054 + i * 0.032, 1.028, z2];
		let a = curl * 0.35;
		for (const [l, r] of [
			[0.052, 0.0135],
			[0.042, 0.012],
			[0.032, 0.01],
		]) {
			const e: P3 = [p[0], p[1] - Math.cos(a) * l, p[2] - Math.sin(a) * l * k];
			s.of(M.iron, IRON).bar(H, p, e, r, r * 0.88, 8);
			s.of(M.iron, STEEL).bar(
				H,
				[p[0] - r * 1.1, p[1], p[2]],
				[p[0] + r * 1.1, p[1], p[2]],
				r * 1.05,
				r * 1.05,
				8,
			);
			p = e;
			a += curl * 0.95;
		}
	}
	s.of(M.iron, IRON)
		.bar(
			H,
			[-0.066, 1.075, z2],
			[-0.108, 1.035, z2 - 0.012 * k],
			0.0135,
			0.012,
			8,
		)
		.bar(
			H,
			[-0.108, 1.035, z2 - 0.012 * k],
			[-0.116, 0.988, z2 - 0.034 * k],
			0.012,
			0.009,
			8,
		);
}
/**
 * A bar as long as a man with a shoe of soft iron at the end of it: the only
 * thing it has to stop with.
 */
function hook(s: Sculpt) {
	const b = "hook";
	const z = 0.455;
	const x = -0.022;
	const y = 1.022;
	const at = (t: number, d = 0): P3 => [x + t, y + d, z];
	s.of(M.enamel, RED).bar(b, at(-0.24), at(0.1), 0.017, 0.017, 10);
	s.of(M.iron, IRON).bar(b, at(0.1), at(1.02), 0.0145, 0.0145, 10);
	s.of(M.leather, 0x3a2a1e).bar(b, at(-0.07), at(0.07), 0.0195, 0.0195, 10);
	s.of(M.enamel, CREAM);
	for (const t of [0.3, 0.42, 0.54]) {
		s.bar(b, at(t), at(t + 0.05), 0.0155, 0.0155, 10);
	}
	s.of(M.iron, STEEL).bar(b, at(-0.26), at(-0.24), 0.022, 0.022, 10);
	tube(
		s,
		[
			at(1.0),
			at(1.09, -0.004),
			at(1.17, -0.04),
			at(1.19, -0.1),
			at(1.14, -0.15),
		],
		(t) => 0.018 + 0.01 * t,
		b,
		{ seg: 9 },
	);
	s.of(M.plate, 0xb9c0c4)
		.block(b, at(1.125, -0.165), [0.11, 0.042, 0.062], [0, 0, 0.35], 0.01)
		.block(b, at(1.06, -0.196), [0.07, 0.02, 0.054], [0, 0, 0.45], 0.006);
	s.of(M.iron, IRON);
	tube(
		s,
		[at(0.88, 0.01), at(1.0, 0.055), at(1.12, 0.04), at(1.18, -0.04)],
		() => 0.008,
		b,
		{ seg: 6 },
	);
	void down;
}

const A = V();
const B = V();
const C = V();
const D = V();
const P = V();
const X = V();
interface Blade {
	x: number;
	y: number;
	z: number;
	yaw: number;
	w: THREE.Vector3 | null;
	load: number;
}
class Toll extends PulledHero {
	protected ahead = 1.45;
	private ph = 0;
	private swing = { x: 0, vx: 0, z: 0, vz: 0, c: 0, cv: 0 };
	private sit = 0;
	private sitV = 0;
	private wasVy = 0;
	private drop = 0;
	/** The hook: 0 carried, 1 on the road, and how hard. */
	private brake = 0;
	private bite = 0;
	/** How hot the edges are. */
	private hot = 0;
	private blades: Record<"R" | "L", Blade> = {
		R: { x: 0, y: 0, z: 0, yaw: 0, w: null, load: 1 },
		L: { x: 0, y: 0, z: 0, yaw: 0, w: null, load: 1 },
	};
	private trail: { p: Float32Array; n: number; head: number }[] = [0, 1].map(
		() => ({ p: new Float32Array(3 * 26), n: 0, head: 0 }),
	);
	private trailT = 0;
	private lid = 0;
	private rang = 9;
	private sparkT = 0;
	/**
	 * Largest sideways slip of a loaded edge, metres a second, for the numbers.
	 */
	slip = 0;
	hang = 0;
	/** How far the frame is tipped forward, from the last picture. */
	private lean = 0;
	constructor() {
		super(toll, 96);
		this.size = 1.0;
		this.skin.uMud.value = 0;
	}
	private tx = 0;
	private readonly way = new Body(TOLL.way, () => 0);
	protected begin() {
		this.tx = 0;
		this.way.at(0, 0, 0);
		this.sit = this.sitV = 0;
		Object.assign(this.swing, { x: 0, vx: 0, z: 0, vz: 0, c: 0, cv: 0 });
		this.trail.forEach((t) => {
			t.n = 0;
		});
		this.brake = this.bite = this.hot = 0;
		this.y = NaN;
	}
	protected err() {
		this.way.miss();
		this.u *= TOLL.way.miss.keep;
		this.pitchV += 1.9;
		this.swing.vx -= 1.6;
		this.hot *= 0.4;
		this.lid = 1;
	}
	protected sim(h: number) {
		const N = TOLL;
		if (Number.isNaN(this.y)) {
			this.y = this.under;
		}
		const going =
			this.mode !== "climb" && this.mode !== "ride" && this.mode !== "swim";
		// legs push towards the word, edges hold back a little, and the hook does
		// the rest
		const over =
			Math.max(0, this.e - N.hookAt) * (this.gv < this.u + 0.4 ? 1 : 0.3);
		const want =
			this.trip < 0.42 ||
			(this.u > 1.6 && this.o > this.room - 0.25 && this.gv < this.u - 1.2)
				? 1
				: clamp(over * 2.6 + (this.quiet > 0.55 && this.u > 1.2 ? 0.25 : 0));
		this.brake +=
			(want - this.brake) * (1 - Math.exp(-h * (want > this.brake ? 17 : 4)));
		this.bite = this.brake > 0.8 ? this.brake * clamp(this.u / 1.5) : 0;
		const B = this.way;
		const u0 = this.u;
		this.tx += this.vt * h;
		B.x = this.tx + this.o;
		B.y = B.is.rise;
		B.z = 0;
		B.vx =
			this.u -
			this.bite *
				N.hook *
				clamp(over * 1.5 + (this.trip < 0.42 ? 0.1 : 0)) *
				Math.sign(this.u) *
				h;
		B.vy = B.vz = 0;
		B.bend = -this.turn / Math.max(1, this.u);
		B.follow(this.tx + this.g + this.fore, 0, 0, 1, 0, this.gv);
		B.step(h);
		this.u = B.vx;
		if (!going) {
			this.u += (34 * -this.e + 9 * (this.gv - this.u)) * h;
		}
		if (this.u < 0 && this.gv >= -0.1 && this.e < 0.1) {
			this.u = Math.max(0, this.u);
		}
		const a = (this.u - u0) / h;
		// knees: the road pushes, half a ton pushes back
		const gap = this.y - this.under;
		if (gap > 0.02 && this.mode !== "climb") {
			this.vy -= 8.83 * h;
			this.drop = Math.min(this.vy, this.drop);
		} else {
			const hit = this.wasVy;
			if (hit < -1.2) {
				this.sitV += -hit * 0.55;
				this.stampNow(clamp(-hit / 6));
			}
			this.y = this.under;
			this.vy = Math.max(this.vy, 0) > 1 ? this.vy : 0;
		}
		this.wasVy = this.vy;
		this.sitV = this.spring(this.sit, this.sitV, 0, N.knees[0], N.knees[1], h);
		this.sitV += clamp(this.ay, -20, 20) * -0.02 * h;
		this.sit = clamp(this.sit + this.sitV * h, -0.1, 0.48);
		// it leans until what pushes it out of the bend goes down through its
		// blades, and it is slow about it
		const roll =
			-B.roll +
			Math.sin(this.ph * 6.283) * 0.085 * clamp(this.u / 2) * (going ? 1 : 0.4);
		this.rollV = (roll - this.roll) / h;
		this.roll = roll;
		this.vz = 0;
		this.pitchV = this.spring(
			this.pitch,
			this.pitchV,
			clamp(a * 0.02, -0.24, 0.22) - this.tilt * 0.55 + this.bite * 0.1,
			1.3,
			0.42,
			h,
		);
		this.pitch += this.pitchV * h;
		// the bell: a weight on a pin, pushed by everything that pushes the frame.
		// It meets the frame at the sides
		const w = this.swing;
		const g = 8.83 + this.ay;
		w.vx +=
			((-g * Math.sin(w.x) - a * Math.cos(w.x) * 0.9) / N.bell -
				w.vx * N.bellLoss) *
			h;
		w.x += w.vx * h;
		w.vz +=
			((-g * Math.sin(w.z) - this.u * this.turn * 0.9 + this.rollV * 0.5) /
				N.bell -
				w.vz * N.bellLoss) *
			h;
		w.z += w.vz * h;
		/*
		 * open in front; behind are the cell and its cables, and it rings on them
		 */
		const least = -this.lean - N.bellBack;
		if (w.x < least) {
			w.x = least;
			if (w.vx < 0) {
				if (w.vx < -1.2) {
					this.rang = 0;
					this.pitchV -= w.vx * 0.1;
				}
				w.vx *= -0.32;
			}
		}
		if (w.x > 0.85) {
			w.x = 0.85;
			w.vx *= -0.3;
		}
		const m = N.bellSide;
		if (Math.abs(w.z + this.roll) > m) {
			const s = Math.sign(w.z + this.roll);
			w.z = s * m - this.roll;
			if (w.vz * s > 0) {
				w.vz *= -0.35;
			}
		}
		w.cv += ((-g * Math.sin(w.c + w.x) - a) / N.clapper - w.cv * 0.8) * h;
		w.c += w.cv * h;
		const lim = 0.34;
		if (Math.abs(w.c) > lim) {
			const s = Math.sign(w.c);
			if (w.cv * s > 1.1) {
				this.rang = 0;
			}
			w.c = s * lim;
			w.cv = w.vx - w.cv * 0.4;
		}
	}
	private stampNow(n: number) {
		this.stamp(this.out("root", 0, 0, 0, A), n);
	}
	protected stance(m: Mode): Stance {
		const f = clamp(this.pace / 6.5);
		const q = this.t;
		// hips: height, forward; torso forward; neck, head; how far a stroke goes
		// out and back; hand under the bell; hook hand and hook's own pitch; how
		// much of a skater he is
		const run: Stance = {
			hip: [0.95 - 0.24 * f, 0.02 - 0.05 * f],
			tor: [0.13 + 0.3 * f, 0],
			nk: [-0.06 - 0.2 * f, -0.02 - 0.12 * f],
			go: [0.2 + 0.14 * f, 0.5 + 0.52 * f, 1],
			base: [0.3, 0.15],
			L: [-0.02, 1.475, -0.215],
			R: [0.1, 1.12, 0.6],
			hk: [-0.1],
			feet: [-0.1, 0, 0.06, 0],
		};
		switch (m) {
			case "slide":
				return {
					...run,
					hip: [0.66, 0.05],
					tor: [0.52, 0],
					nk: [-0.22, -0.22],
					go: [0, 0, 0],
					feet: [-0.36, 0, 0.4, 0],
					base: [0.36, 0.13],
					hk: [-0.02],
					R: [0.3, 1.05, 0.66],
				};
			case "climb":
				return {
					...run,
					hip: [0.88, 0.02],
					tor: [0.4, 0],
					nk: [-0.25, -0.2],
					go: [0, 0, 0],
					feet: [-0.3, 0.2, 0.26, 0],
					base: [0.24, 0.16],
					R: [-0.42, 1.62 + 0.14 * Math.sin(this.ph * 6.283), 0.56],
					hk: [2.35],
				};
			case "leap": {
				const b = Math.sin(Math.PI * (this.beat ?? 0.5));
				return {
					...run,
					hip: [0.86 - 0.12 * b, 0],
					tor: [0.42 - 0.34 * b, 0],
					nk: [-0.2, -0.1],
					go: [0, 0, 0],
					feet: [-0.42, 0.3 * b, 0.46, 0.44 * b],
					base: [0.24, 0.1],
					R: [0.34, 1.75, 0.78],
					hk: [-0.62],
				};
			}
			case "swing": {
				const b = Math.sin((this.beat ?? (q * 0.35) % 1) * 6.283);
				return {
					...run,
					hip: [0.92, 0.05],
					tor: [0.02 - 0.1 * b, 0],
					nk: [0.3, 0.1],
					go: [0, 0, 0],
					feet: [-0.22 - 0.18 * b, 0.2, 0.22 - 0.22 * b, 0.1],
					base: [0.18, 0.08],
					R: [-0.1, 2.86, 0.36],
					hk: [1.62],
				};
			}
			case "dive":
				return {
					...run,
					hip: [0.88, 0],
					tor: [0.1, 0],
					nk: [0.34, 0.3],
					go: [0, 0, 0],
					feet: [0.1, 0.34 + 0.03 * Math.sin(q * 5), 0.34, 0.24],
					base: [0.34, 0.2],
					L: [-0.05, 1.62, -0.1],
					R: [0.05, 1.62, 0.1],
					hk: [1.75],
				};
			case "glide":
				return {
					...run,
					hip: [0.88, 0],
					tor: [0.3, 0],
					nk: [-0.1, -0.05],
					go: [0, 0, 0],
					feet: [-0.3, 0.34 + 0.02 * Math.sin(q * 2), 0.3, 0.42],
					base: [0.4, 0.22],
					R: [0.18, 1.98, 0.98],
					hk: [-0.2],
				};
			case "swim":
				return {
					...run,
					hip: [0.96, 0],
					tor: [0.24, 0],
					nk: [-0.35, -0.25],
					go: [0, 0, 0],
					feet: [
						-0.28 + 0.26 * Math.sin(q * 2.2),
						0.1,
						0.28 - 0.26 * Math.sin(q * 2.2),
						0.1,
					],
					base: [0.22, 0.16],
					L: [-0.1, 1.56, -0.14],
					R: [-0.3, 1.9, 0.52],
					hk: [1.3],
				};
			case "ride":
				return {
					...run,
					hip: [0.62, 0.04],
					tor: [0.2, 0],
					nk: [-0.1, -0.1],
					go: [0, 0, 0],
					feet: [-0.3, 0, 0.24, 0],
					base: [0.42, 0.24],
					hk: [-0.25],
				};
			case "tiptoe":
				return {
					...run,
					go: [0.1, 0.18, 1],
					tor: [0.3, 0],
					L: [-0.02, 1.5, -0.02],
				};
			case "balance":
				return {
					...run,
					go: [0, 0, 0],
					hip: [0.9, 0],
					tor: [0.08, 0],
					feet: [-0.42, 0, 0.42, 0],
					base: [0.02, 0.0],
					R: [0, 1.3, 1.05],
					hk: [0],
				};
			case "break":
				return {
					...run,
					hip: [0.7, -0.08],
					tor: [0.62, 0],
					nk: [0.25, 0.3],
					go: [0, 0, 0],
					feet: [-0.42, 0, 0.62, 0],
					base: [0.34, 0.16],
				};
		}
		return run;
	}
	protected pose(dt: number) {
		const { p } = this;
		const q = this.now;
		const S = this.S;
		const v = this.u / S;
		const f = clamp(v / 7);
		const stop = 1 - smooth(0.3, 1.2, v);
		const go = q.go[2] * (1 - stop * 0.999);
		const climb = this.mode === "climb" ? 1 : 0;
		const need = clamp((this.gv - this.u) * 0.5 - this.e * 1.2);
		/* long strokes; quicker when it is behind */
		const hz =
			go * (0.42 + 0.03 * v + 0.42 * need) + climb * clamp(v * 0.62, 0, 1.6);
		this.ph = (this.ph + hz * dt) % 1;
		this.stride_ = this.ph;
		const crouch =
			this.sit +
			0.05 * f +
			this.brake * 0.08 +
			(this.act_ === "notice" ? 0.1 * Math.exp(-this.actT * 2) : 0);
		const breath = 0.006 * Math.sin(this.t * 1.7) * stop;
		const cs = Math.cos(this.ph * 6.283);
		const sn = Math.sin(this.ph * 6.283);
		const cheer = this.act_ === "cheer" ? Math.max(0, 1 - this.actT / 2) : 0;
		p.m(
			"hips",
			-q.hip[1],
			q.hip[0] - 1.06 - crouch + breath + 0.02 * go * Math.abs(sn),
			0.05 * sn * go,
		).r("hips", 0, -0.1 * cs * go, q.tor[0] * 0.3);
		p.r(
			"chest",
			0,
			0.16 * cs * go + 0.55 * this.back * stop,
			q.tor[0] * 0.7 + this.sit * 0.45 + 0.16 * this.brake - 0.12 * cheer,
		);
		// blades: one carries, the other goes out and back, comes in and is put
		// down. A blade that carries points where it is going, so it never scrapes
		// sideways
		for (const [n, z, d] of [
			["R", 1, 0],
			["L", -1, 0.5],
		] as const) {
			const b = this.blades[n];
			const u = (this.ph + d) % 1;
			let x = 0.02;
			let y = 0;
			let side = q.base[0];
			let load = 1;
			if (go > 0.02) {
				if (u < 0.56) {
					const k = u / 0.56;
					const push = smooth(0.42, 1, k);
					x = -0.14 + 0.1 * k + q.go[1] * 0.55 * push * push;
					side = q.base[1] + 0.02 + q.go[0] * push * 1.15;
					load = 1 - push * 0.5;
				} else {
					const k = (u - 0.56) / 0.44;
					const e = smooth(0, 1, k);
					x =
						(-0.04 + q.go[1] * 0.55) * (1 - e) +
						-0.14 * e +
						0.12 * Math.sin(Math.PI * k);
					side =
						(q.base[1] + 0.02 + q.go[0] * 1.15) * (1 - e) +
						(q.base[1] + 0.02) * e;
					y = (0.1 + 0.1 * f) * Math.sin(Math.PI * k);
					load = 0;
				}
			}
			const st = n === "R" ? [q.feet[0], q.feet[1]] : [q.feet[2], q.feet[3]];
			if (climb) {
				const k = (u * 1) % 1;
				const up = Math.max(0, Math.sin(k * 6.283));
				st[0] = -0.3 * Math.cos(k * 6.283);
				st[1] = 0.3 * up;
				load = up > 0 ? 0 : 1;
			}
			const g = go;
			x = x * g + st[0] * (1 - g);
			y = y * g + st[1] * (1 - g);
			side =
				side * g + (0.19 + (q.base[0] - 0.19) * (climb ? 0 : 0.6)) * (1 - g);
			if (y > 0.03) {
				load = 0;
			}
			// how fast it moves over the road, along and across, is the way it has to
			// point
			const k = Math.min(1, dt * 34);
			if (dt > 0) {
				const ax = v - ((x - b.x) / dt) * 0 + 0.001;
				const az = ((side - b.z) / dt) * z;
				const want = load
					? clamp(Math.atan2(az, Math.max(1.0, ax)), -0.7, 0.7)
					: 0;
				b.yaw += (want - b.yaw) * k;
			}
			b.x = x;
			b.y = y;
			b.z = side;
			b.load = load;
			this.foot(-x, y + 0.17 + (climb ? 0.02 : 0), -side * z, T0);
			p.reach(
				`thigh${n}`,
				`shin${n}`,
				`foot${n}`,
				T0,
				P.set(-1, 0.15, 0.12 * z),
				1.0,
			);
			const lie = Math.atan(this.floorTilt(-x));
			this.level(
				`foot${n}`,
				-lie * (climb ? 0.3 : 1) +
					(load ? 0 : 0.22 * Math.min(1, y * 6)) +
					(climb && y > 0.02 ? -0.25 : 0) -
					0.03,
				-b.yaw,
				0,
			);
		}
		// head: steady, looks at the next words; with the end at its back it looks
		// at that. The shutter falls at a blow
		const look = this.back * stop;
		p.r("neck", 0, 0.5 * look, q.nk[0] - this.pitch * 0.5 - 0.1 * this.sit)
			.r("neck2", 0, 0.7 * look, q.nk[1] - this.pitch * 0.3 + this.brake * 0.1)
			.r(
				"head",
				0.05 * Math.sin(this.t * 0.7),
				0.9 * look + 0.1 * Math.sin(this.t * 0.53) * stop,
				-q.tor[0] * 0.62 + 0.1 + 0.16 * this.brake - 0.25 * cheer,
			);
		this.lid = Math.max(0, this.lid - dt * 2.4);
		const blink = Math.max(this.lid, (this.t * 0.21) % 1 > 0.985 ? 1 : 0);
		p.m("lid", 0, -0.085 * blink, 0);
		// the bell, and the clapper in it
		const w = this.swing;
		const W = Math.atan2(Math.sin(w.x), 1);
		this.lean = this.pitch + q.tor[0] + this.sit * 0.45 + 0.16 * this.brake;
		p.r("hat", -w.z, 0, -W - this.lean);
		p.r("clap", 0, 0, -w.c);
		if (this.gone) {
			p.r(
				"bare",
				0.1 * Math.sin(this.t * 2.1),
				0,
				-W * 0.8 - this.pitch - q.tor[0],
			);
		}
		// one hand is under it, and moves with it: that is what the hand is for.
		// The hand stays there when there is nothing left to hold
		p.b("hat").updateMatrix();
		C.set(Math.sin(W + this.pitch * 0) * -0.0 + q.L[0], q.L[1] - 1.17, q.L[2]);
		C.x += this.gone ? 0 : W * 0.35;
		C.y +=
			(this.gone ? 0.02 * Math.sin(this.t * 1.3) : 0.1 * (1 - Math.cos(W))) + 0;
		this.inChest(C, B);
		p.reach("armL", "foreL", "handL", B, D.set(0.5, -0.4, -1), 1.02);
		this.like("handL", "chest", QH);
		// the other has the hook: carried out behind, or down on the road with its
		// weight on it
		const near = this.brake;
		C.set(q.R[0] + 0.02 * cs * go, q.R[1] - 1.17, q.R[2]);
		this.inChest(C, B);
		this.foot(-0.42, 0.8, -0.56, A);
		B.lerp(A, near * (climb ? 0 : 1));
		p.reach("armR", "foreR", "handR", B, D.set(0.6, -0.2, 1), 1.02);
		const hy = this.handHigh("handR");
		const downPitch = Math.asin(clamp((hy - 0.225) / 1.17, -0.95, 0.95));
		const hp =
			q.hk[0] -
			(this.mode === "run" || this.mode === "tiptoe"
				? 0.02 * Math.sin(this.t * 3.1) * f
				: 0);
		this.level("handR", 0, 0.12 * near, 0);
		p.r("hook", 0, 0, hp * (1 - near) - downPitch * near);
		this.skin.uOwn.value.x =
			(this.gone ? 0.75 : 1) *
				(0.92 + 0.08 * Math.sin(this.t * 7) * Math.sin(this.t * 2.3)) +
			0.5 * Math.exp(-this.rang * 5);
		this.rang += dt;
		this.hot +=
			(clamp((this.u - 2) / 4.5) * (0.35 + 0.65 * this.flow) - this.hot) *
			(1 - Math.exp(-dt * 1.6));
	}
	private floorTilt(a: number) {
		const S = this.S;
		return clamp(
			(this.floor(this.o - a * S + 0.25) - this.floor(this.o - a * S - 0.25)) /
				0.5,
			-1,
			1,
		);
	}
	/** From the chest's own measure into the body's. */
	private inChest(v: THREE.Vector3, o: THREE.Vector3) {
		o.copy(v);
		const b = this.p.b("chest");
		let c: THREE.Object3D | null = b;
		while (c && c !== this.p.mesh) {
			c.updateMatrix();
			o.applyMatrix4(c.matrix);
			c = c.parent;
		}
		return o;
	}
	private handHigh(n: string) {
		X.set(0, 0, 0);
		let c: THREE.Object3D | null = this.p.b(n);
		while (c && c !== this.p.mesh) {
			c.updateMatrix();
			X.applyMatrix4(c.matrix);
			c = c.parent;
		}
		X.applyMatrix4(this.p.mesh.matrix);
		return (X.y - this.floor(this.o - 0.8)) / this.S;
	}
	/** What burns in the bell. */
	lamp = {
		at: V(),
		hue: new THREE.Color(1.0, 0.44, 0.1),
		k: 0,
		big: 1,
		reach: 5,
	};
	protected after(dt: number) {
		const { threads: T } = this;
		const L = this.skin.uHeld.value;
		const c = this.skin.uHeldC.value;
		this.out("hat", 0, -0.7, 0, A);
		if (this.gone) {
			this.out("head", -0.3, 0, 0, A);
		}
		L.set(A.x, A.y, A.z, (this.gone ? 0.9 : 1.9) * this.S);
		const g = this.skin.uOwn.value.x;
		c.setRGB(1.0 * g, 0.5 * g, 0.12 * g).multiplyScalar(this.gone ? 0.6 : 1.7);
		this.lamp.at.copy(A);
		this.lamp.k = this.gone ? 0.1 : 0.6 * g;
		this.lamp.big = (this.gone ? 0.4 : 1.0) * this.S;
		// two lines of light where the edges have been: as bright as the typing is
		// clean
		this.trailT += dt;
		const n0 = 26;
		(["R", "L"] as const).forEach((n, i) => {
			const b = this.blades[n];
			const t = this.trail[i];
			this.out(`foot${n}`, 0.4, -0.165, 0, A);
			const on =
				b.load > 0.3 && this.mode !== "climb" && this.y - this.under < 0.03;
			if (this.trailT > 0.03) {
				t.head = (t.head + 1) % n0;
				t.n = Math.min(n0, t.n + 1);
				t.p.set([A.x, on ? A.y + 0.012 : NaN, A.z], t.head * 3);
			}
			let px = A.x;
			let py = on ? A.y + 0.012 : NaN;
			let pz = A.z;
			const hot = this.hot;
			if (hot > 0.04) {
				for (let k = 0; k < t.n - 1; k++) {
					const o = ((t.head - k + n0) % n0) * 3;
					const q = 1 - k / n0;
					const x = t.p[o];
					const y = t.p[o + 1];
					const z = t.p[o + 2];
					if (!Number.isNaN(py) && !Number.isNaN(y)) {
						T.line(
							px,
							py,
							pz,
							x,
							y,
							z,
							0.05 * q * hot,
							0.05 * (q - 1 / n0) * hot,
							k < 5 ? 0xffd27a : k < 13 ? 0xff9a30 : 0xf05a18,
							Math.min(1, hot * 1.6) * q,
						);
					}
					px = x;
					py = y;
					pz = z;
				}
			}
			if (on && hot > 0.04) {
				this.out(`foot${n}`, -0.5, -0.165, 0, B);
				T.line(
					A.x,
					A.y + 0.01,
					A.z,
					B.x,
					B.y + 0.01,
					B.z,
					0.035 * hot,
					0.012 * hot,
					0xffe2a8,
					Math.min(1, hot * 1.6),
				);
			}
		});
		if (this.trailT > 0.03) {
			this.trailT = 0;
		}
		this.sparkT -= dt;
		if (this.bite > 0.25 && Math.abs(this.u) > 0.7 && this.sparkT <= 0) {
			this.sparkT = 0.016;
			this.out("hook", 1.06, -0.215, 0, A);
			this.hang = A.y;
			D.copy(this.fwd)
				.multiplyScalar(-1.2 - this.u * 0.4)
				.setY(1.6 + this.u * 0.35);
			this.fire(A, D, Math.round(2 + 3 * this.bite), 1.4);
		}
	}
}
const T0 = V();
/** Palm up, fingers in under the bell. */
const QH = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.5, 0.25, 0));
