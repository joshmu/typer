// Written by scripts/game/port. The next run writes over any change made here.
/**
 * 1c. Nobody. A suit of tilting armour with a kind voice and no one in it. Its
 * pieces have never touched: silk holds them, and between them there is
 * daylight. It is too heavy to run and has no reason to. One iron shoe stays
 * down and grinds, the other stamps, takes hold of the road and shoves the lot
 * along: all the speed it has comes from the foot that is holding, and stone
 * takes it away again. At a mistake it lets go of itself, the pieces fall and
 * roll as pieces do, and the silk pulls them home.
 */
import * as THREE from "three";
import { box } from "../../physics/hull";
import { Lag } from "../../physics/lag";
import { Solver } from "../../physics/solver";
import { cloth, type Grid } from "../cloth";
import { along, cord, FRAME, type Frame, joints, M } from "../kit";
import { clamp, type P3, type Sculpt, smooth } from "../sculpt";
import { lathe, plate, rivets, tube, V } from "./parts";
import { type Mode, type Pulled, PulledHero, type Stance } from "./pulled";
/** What it is to be heavy and not joined. */
export const NOBODY = {
	mass: 420,
	/**
	 * What stone takes from it, m/s each second: gliding on one shoe, and with
	 * both heels dug in.
	 */
	grind: 2.3,
	dig: 11,
	/**
	 * The most a shove gives, how badly it wants to be where the word is, and how
	 * much of a lag it will put up with first.
	 */
	shove: 21,
	pull: 3.4,
	lazy: 0.45,
	/**
	 * Where the shoving foot comes down ahead of the hips and where it has to let
	 * go behind, metres; how long a foot is in the air, slow and fast.
	 */
	front: 0.4,
	behind: 0.62,
	swing: [0.3, 0.15] as const,
	/** Knees: how quick, how damped. */
	knees: [1.9, 0.42] as const,
	/**
	 * The burst: how hard the pieces leave, how long they are let go for, and how
	 * long until every one is home.
	 */
	burst: 2.6,
	free: 0.26,
	home: 1.05,
	/** Longest the silk will let a piece go. */
	silk: 0.95,
	/** How hard it reels: a spring, growing. */
	reel: [40, 420] as const,
	/** Steel on stone. */
	grip: 0.42,
	bounce: 0.34,
	density: 2.4,
};
const f: Frame = {
	...FRAME,
	hip: 1.0,
	hipZ: 0.125,
	knee: 0.545,
	waist: 1.13,
	chest: 1.3,
	shoulder: 1.545,
	shoulderZ: 0.25,
	elbow: 1.235,
	elbowZ: 0.325,
	wrist: 0.955,
	wristZ: 0.345,
	neck: 1.62,
	head: 1.68,
	hat: 1.79,
	poke: 0.05,
};
const STEEL = 0xb4bcc4;
const SHADE = 0x7e8890;
const RED = 0xd3122a;
const DARKRED = 0x7a0a18;
const GOLD = 0xc79a45;
const HOLE = 0x4a0610;
/**
 * Open in front, as anything is that is ridden or lunged in: the knee goes out
 * through it.
 */
const skirt: Grid = {
	name: "skirt",
	cols: 18,
	rows: 6,
	pin: "lame3",
	mass: 0.95,
	thick: 0.007,
	stiff: 1.15,
	drag: 0.42,
	legs: true,
	at: (u, v) => {
		const gap = 0.1 + 0.62 * v;
		const a = Math.PI + gap + u * (Math.PI * 2 - gap * 2);
		const r = 0.292 + 0.055 * v;
		return V(Math.cos(a) * r, 0.9 - v * 0.42, Math.sin(a) * (r + 0.012));
	},
};
const lace = (
	name: string,
	z: number,
	y: number,
	long: number,
	pin: string,
	hat = false,
): Grid => ({
	name,
	cols: 2,
	rows: 10,
	pin,
	hat,
	mass: 0.12,
	thick: 0.004,
	stiff: 0.03,
	drag: 1.6,
	at: (u, v) => V(0.175 + 0.05 * v, y - v * long, z + (u - 0.5) * 0.05),
});
const laceA = lace("laceA", 0.05, 1.92, 1.35, "hat", true);
const laceB = lace("laceB", -0.05, 1.9, 1.05, "hat", true);
const laceC = lace("laceC", -0.1, 1.4, 1.15, "chest");
const zz = (k: 1 | -1) => ({
	s: f.shoulderZ * k,
	e: f.elbowZ * k,
	w: f.wristZ * k,
	h: f.hipZ * k,
});
const LEG = [0.125, 0.092, 0.078];
export const nobody: Pulled = {
	perch: { at: [1.12, 1.36, 0.05], turn: [0.12, Math.PI, 0.1], big: 2.0 },
	id: "nobody",
	loses: "the helm",
	hue: RED,
	mass: NOBODY.mass,
	tall: 2.12,
	grids: [skirt, laceA, laceB, laceC],
	joints: [
		...joints(f),
		...[1, 2, 3].map((i) => ({
			name: `lame${i}`,
			at: [0, 1.05 - i * 0.055, 0] as P3,
			up: "hips",
		})),
	],
	limbs: [
		["thighR", "shinR", LEG[0], LEG[1]],
		["shinR", "footR", LEG[1], LEG[2]],
		["thighL", "shinL", LEG[0], LEG[1]],
		["shinL", "footL", LEG[1], LEG[2]],
		["hips", "chest", LEG[0] * 1.35, LEG[0] * 1.25],
		["foreR", "handR", 0.056, 0.05],
		["foreL", "handL", 0.056, 0.05],
	],
	body: () => new Empty(),
	make(s) {
		torso(s);
		helm(s);
		s.both((k, n) => {
			arm(s, k, n);
			leg(s, k, n);
		});
		silk(s);
	},
};
const fl = along([0, -1, 0]);
/** Fluting: ridges that fan out from the waist, as thin plate is made stiff. */
const flute = (a: number, y: number, deep: number, many = 22) =>
	deep * Math.pow(Math.abs(Math.cos((a * many) / 2)), 3) * y;
function torso(s: Sculpt) {
	const b = "chest";
	const I = { inside: HOLE, insideMat: M.satin };
	s.of(M.plate, STEEL);
	// breast and back, one closed shell: a keel in front, a waist like a wasp's,
	// and nothing in it
	const shell = (u: number, v: number) => {
		const a = u * Math.PI * 2;
		const c = -Math.cos(a);
		const q = Math.sin(a);
		const y = 1.625 - v * 0.34;
		const g = Math.sin(Math.min(1, v * 1.15 + 0.1) * 2.55);
		const front = Math.max(0, -c);
		const rx =
			0.108 +
			0.122 * g * (front ? 1 : 0.86) +
			0.03 * front ** 6 * Math.sin(v * 3.0);
		const rz = 0.14 + 0.135 * g;
		const fan = Math.max(0, Math.abs(c) - 0.35);
		return V(
			c * rx * (1 + flute(q * 1.7, smooth(0.15, 0.9, v), 0.05 * fan, 18)) +
				0.012,
			y + 0.03 * Math.abs(q) * (1 - v) * -1.2,
			q * rz,
		);
	};
	plate(s, b, shell, {
		nu: 96,
		nv: 20,
		thick: 0.008,
		closed: true,
		roll: 0.0085,
		open: (_u, v) => 1 - 0.35 * smooth(0.85, 1, v),
		...I,
	});
	s.of(M.brass, GOLD);
	const hoop = (bone: string, y: number, v: number, r: number) =>
		tube(
			s,
			Array.from({ length: 41 }, (_, i): P3 => {
				const p = shell(i / 40, v);
				const l = Math.hypot(p.x - 0.012, p.z);
				return [
					p.x + ((p.x - 0.012) / l) * 0.006,
					p.y + y,
					p.z * (1 + 0.006 / l),
				];
			}),
			() => r,
			bone,
			{ seg: 6, n: 120, cap: false },
		);
	hoop(b, 0, 0.075, 0.0045);
	hoop(b, 0, 0.93, 0.0045);
	// collar: three lames that step up towards a head that is not there
	s.of(M.plate, STEEL);
	for (let i = 0; i < 3; i++) {
		plate(
			s,
			b,
			(u, v) => {
				const a = u * Math.PI * 2;
				const r = 0.158 - i * 0.017 - (1 - v) * 0.01;
				return V(
					-0.012 - i * 0.008 - Math.cos(a) * r * 0.98,
					1.655 + i * 0.026 - v * 0.04 - 0.014 * Math.cos(a),
					Math.sin(a) * r * 1.04,
				);
			},
			{ nu: 40, nv: 3, thick: 0.005, closed: true, roll: 0.0045, ...I },
		);
	}
	s.of(M.iron, 0x5c666d);
	for (const z of [0.075, 0.105]) {
		rivets(
			s,
			b,
			[0, 1, 2, 3].map(
				(i) =>
					[
						[-0.196 - 0.004 * i, 1.5 - i * 0.045, -z],
						[-1, 0, -0.3],
					] as const,
			),
			0.0062,
		);
	}
	/* the rest a lance once lay in: a hook of steel at the right breast */
	s.of(M.plate, SHADE).block(
		b,
		[-0.215, 1.44, -0.115],
		[0.03, 0.07, 0.03],
		[0, 0.35, 0],
		0.004,
	);
	tube(
		s,
		[
			[-0.225, 1.455, -0.12],
			[-0.285, 1.45, -0.135],
			[-0.32, 1.47, -0.145],
			[-0.325, 1.505, -0.15],
		],
		(t) => 0.012 - 0.003 * t,
		b,
		{ seg: 8 },
	);
	// dents, a patch riveted over a hole that was once made through it
	plate(
		s,
		b,
		(u, v) => {
			const p = shell(0.93 + (u - 0.5) * 0.105, 0.4 + v * 0.26);
			const l = Math.hypot(p.x, p.z);
			return V(p.x + (p.x / l) * 0.007, p.y, p.z + (p.z / l) * 0.007);
		},
		{ nu: 6, nv: 5, thick: 0.004, roll: 0.002 },
	);
	s.of(M.iron, 0x5c666d);
	for (const [u, v] of [
		[0.885, 0.43],
		[0.975, 0.43],
		[0.885, 0.63],
		[0.975, 0.63],
		[0.93, 0.42],
		[0.93, 0.64],
	]) {
		const p = shell(u, v);
		const l = Math.hypot(p.x, p.z);
		rivets(
			s,
			b,
			[
				[
					[p.x + (p.x / l) * 0.009, p.y, p.z + (p.z / l) * 0.009],
					[p.x, 0, p.z],
				],
			],
			0.0065,
		);
	}
	// the skirt of steel: hoops, each held by the one above, wide enough to fight
	// on foot in; a belt under it; the red one beneath is wool
	const ring = (bone: string, y0: number, y1: number, r0: number, r1: number) =>
		plate(
			s,
			bone,
			(u, v) => {
				const a = u * Math.PI * 2;
				const r = r0 + (r1 - r0) * v;
				const w = 1 + 0.05 * Math.pow(Math.abs(Math.cos(a * 9)), 2.5);
				return V(
					-Math.cos(a) * r * w,
					y0 + (y1 - y0) * v,
					Math.sin(a) * (r + 0.015) * w,
				);
			},
			{ nu: 108, nv: 4, thick: 0.005, closed: true, roll: 0.0062, ...I },
		);
	s.of(M.plate, STEEL);
	ring("hips", 1.125, 1.05, 0.14, 0.19);
	s.of(M.plate, SHADE);
	ring("lame1", 1.062, 0.985, 0.186, 0.236);
	s.of(M.plate, STEEL);
	ring("lame2", 0.998, 0.915, 0.232, 0.286);
	s.of(M.plate, SHADE);
	ring("lame3", 0.928, 0.845, 0.282, 0.334);
	s.of(M.brass, GOLD);
	tube(
		s,
		Array.from({ length: 73 }, (_, i): P3 => {
			const a = (i / 72) * 6.2832;
			const w = 1 + 0.05 * Math.pow(Math.abs(Math.cos(a * 9)), 2.5);
			return [-Math.cos(a) * 0.336 * w, 0.843, Math.sin(a) * 0.351 * w];
		}),
		() => 0.0068,
		"lame3",
		{ seg: 6, n: 180, cap: false },
	);
	s.of(M.leather, 0x3a1712);
	for (const a of [0.5, 1.6, 2.7, 3.7, 4.7, 5.7]) {
		const r = (t: number) => 0.136 + t * 0.19;
		tube(
			s,
			[0, 0.33, 0.66, 1].map(
				(t): P3 => [
					-Math.cos(a) * (r(t) - 0.014),
					1.13 - t * 0.27,
					Math.sin(a) * (r(t) + 0.002),
				],
			),
			() => 0.011,
			(t) => [
				[
					["hips", "lame1", "lame2", "lame3"][Math.min(3, Math.round(t * 3))],
					1,
				],
			],
			{ seg: 5, flat: 0.4 },
		);
	}
	const fold = (u: number, v: number) =>
		(0.01 + 0.016 * v) *
		Math.sin(u * Math.PI * 2 * 16 + Math.sin(v * 3)) *
		Math.min(1, v * 3);
	cloth(s, skirt, RED, M.wool, {
		under: DARKRED,
		fine: [6, 5],
		fold,
		tone: (_u, v) => 1 - 0.22 * v,
	});
	cloth(s, skirt, GOLD, M.satin, {
		flat: true,
		v: [0.93, 0.965],
		fine: [6, 10],
		lift: 0.002,
		fold,
	});
	for (const g of [laceA, laceB, laceC]) {
		cloth(s, g, RED, M.satin, {
			under: DARKRED,
			fine: [3, 4],
			tone: (_u, v) => 1 - 0.15 * v,
		});
	}
	s.of(M.brass, GOLD);
}
/**
 * A helm made for looking up out of: one slot, and to see through it you must
 * bow. There is a crease along the top where it was once hit, very hard, and
 * held.
 */
function helm(s: Sculpt) {
	const b = "hat";
	const cx = -0.045;
	const I = { inside: 0x1a0508, insideMat: M.satin };
	s.of(M.plate, STEEL);
	const lip = 1.935;
	// lower half: from the collar up and out to a prow
	const low = (u: number, v: number) => {
		const a = u * Math.PI * 2;
		const c = -Math.cos(a);
		const q = Math.sin(a);
		const F = Math.max(0, -c);
		const t = Math.max(0, 1 - v);
		const y =
			1.768 +
			t * (lip - 1.768) +
			0.03 * F ** 2 * t -
			0.035 * Math.max(0, c) * t -
			0.03 * F * (1 - t);
		const keel = F ** 5;
		const r =
			0.138 +
			0.02 * Math.sin(t * 2.6) +
			0.15 * keel * (0.2 + 0.8 * t ** 0.8) +
			0.045 * F * t;
		return V(
			cx + c * r,
			y,
			q * (0.132 + 0.022 * Math.sin(t * 2.6) - 0.02 * F ** 3),
		);
	};
	plate(s, b, low, {
		nu: 72,
		nv: 14,
		thick: 0.008,
		closed: true,
		roll: 0.0075,
		...I,
	});
	// upper half: a flat skull that slides back from behind the lip, ridged, with
	// the crease in it
	const up = (u: number, v: number) => {
		const a = u * Math.PI * 2;
		const c = -Math.cos(a);
		const q = Math.sin(a);
		const F = Math.max(0, -c);
		const h = Math.sin(v * 1.5708);
		const w = Math.cos((1 - v) * 1.5708);
		void w;
		const r = Math.cos((1 - v) * 1.5708);
		const y =
			lip - 0.045 + (1 - Math.pow(Math.max(0, v), 1.9)) * 0.185 - 0.02 * F * v;
		const dent =
			-0.022 *
			Math.exp(-(((q * r - 0.35) / 0.16) ** 2)) *
			smooth(0.1, 0.5, 1 - v) *
			(c < 0.4 ? 1 : 0);
		const X = c * (0.15 + 0.085 * F ** 2.5) * r + 0.012 * (1 - v);
		void h;
		return V(
			cx + X,
			y + dent + 0.012 * Math.exp(-((q * r) ** 2) / 0.004),
			q * 0.138 * r,
		);
	};
	plate(s, b, (u, v) => up(u, Math.max(0.02, v)), {
		nu: 64,
		nv: 16,
		thick: 0.007,
		closed: true,
		roll: 0.0065,
		...I,
	});
	s.of(M.brass, GOLD);
	const edge = Array.from({ length: 25 }, (_, i): P3 => {
		const p = low(
			0.24 - (i / 24) * 0.48 + (0.24 - (i / 24) * 0.48 < 0 ? 1 : 0),
			0.055,
		);
		return [p.x + (p.x - cx) * 0.035, p.y, p.z * 1.05];
	});
	tube(s, edge, () => 0.0048, b, { seg: 6, n: 60 });
	s.of(M.iron, 0x5c666d);
	for (let i = 0; i < 9; i++) {
		const u = 0.3 + i * 0.05;
		const p = low(u, 0.1);
		const l = Math.hypot(p.x - cx, p.z);
		rivets(
			s,
			b,
			[
				[
					[p.x + ((p.x - cx) / l) * 0.005, p.y - 0.01, p.z + (p.z / l) * 0.005],
					[p.x - cx, 0, p.z],
				],
			],
			0.0085,
		);
	}
	// a low comb, the pivots, breathing holes in the shape of a comma's row on
	// one side only
	s.of(M.plate, SHADE);
	const comb = Array.from({ length: 15 }, (_, i) => {
		const t = i / 14;
		return {
			x: cx - 0.115 + t * 0.265,
			y:
				lip +
				0.128 -
				0.1 * Math.max(0, t - 0.45) ** 1.6 * 2.2 -
				0.05 * Math.max(0, 0.35 - t),
			h: 0.05 * Math.sin(Math.min(1, t * 1.08) * 3.05),
		};
	});
	for (let i = 0; i < 14; i++) {
		const p = comb[i];
		const q = comb[i + 1];
		for (const k of [1, -1]) {
			s.face(
				b,
				[
					V(p.x, p.y - 0.02, 0.008 * k),
					V(q.x, q.y - 0.02, 0.008 * k),
					V(q.x, q.y + q.h, 0.002 * k),
					V(p.x, p.y + p.h, 0.002 * k),
				],
				1,
				V(0, 0, k),
			);
		}
	}
	tube(
		s,
		comb.map((p): P3 => [p.x, p.y + p.h, 0]),
		() => 0.0048,
		b,
		{ seg: 6, n: 40 },
	);
	s.both((k) => {
		s.of(M.brass, GOLD);
		lathe(
			s,
			b,
			[cx + 0.035, lip - 0.045, 0.146 * k],
			[
				[0, 0.026],
				[0.006, 0.024],
				[0.01, 0.014],
				[0.016, 0.011],
				[0.018, 0.001],
			],
			{ axis: [0, 0, k], seg: 16 },
		);
	});
	s.of(M.iron, 0x0c0506);
	for (let j = 0; j < 3; j++) {
		for (let i = 0; i < 4 - (j === 2 ? 2 : 0); i++) {
			const u = 0.905 + i * 0.022;
			const v = 0.42 + j * 0.14;
			const p = low(u, v);
			const l = Math.hypot(p.x - cx, p.z);
			lathe(
				s,
				b,
				[p.x + ((p.x - cx) / l) * 0.0045, p.y, p.z + (p.z / l) * 0.0045],
				[
					[0, 0.0078],
					[0.001, 0.0072],
					[0.0011, 0.0005],
				],
				{ axis: [(p.x - cx) / l, 0, p.z / l], seg: 10 },
			);
		}
	}
	s.of(M.satin, RED);
	tube(
		s,
		[
			[0.095, 1.895, 0.06],
			[0.122, 1.91, 0.02],
			[0.122, 1.91, -0.02],
			[0.095, 1.895, -0.06],
		],
		() => 0.017,
		b,
		{ seg: 9 },
	);
	lathe(
		s,
		b,
		[0.122, 1.91, 0],
		[
			[-0.022, 0.008],
			[-0.012, 0.028],
			[0.012, 0.028],
			[0.022, 0.008],
		],
		{ axis: [0, 0, 1], seg: 12, sharp: -1 },
	);
	// when it is gone: silk ends that stand up out of the collar and feel about
	// for it
	s.of(M.satin, RED);
	for (let i = 0; i < 5; i++) {
		const a = i * 1.257 + 0.4;
		tube(
			s,
			[
				[-0.03 - Math.cos(a) * 0.075, 1.66, Math.sin(a) * 0.075],
				[-0.03 - Math.cos(a) * 0.085, 1.74, Math.sin(a) * 0.08],
				[-0.03 - Math.cos(a) * 0.06, 1.8 + 0.02 * (i % 3), Math.sin(a) * 0.055],
				[
					-0.03 - Math.cos(a) * 0.085,
					1.85 + 0.03 * (i % 2),
					Math.sin(a) * 0.075,
				],
			],
			(t) => 0.0068 - 0.003 * t,
			"bare",
			{ seg: 6 },
		);
	}
}
function arm(s: Sculpt, k: 1 | -1, n: "R" | "L") {
	const A = `arm${n}`;
	const F = `fore${n}`;
	const H = `hand${n}`;
	const z = zz(k);
	const I = { inside: HOLE, insideMat: M.satin };
	s.of(M.plate, STEEL);
	if (k > 0) {
		// the far shoulder is a wall: the side that met the lance
		plate(
			s,
			A,
			(u, v) => {
				const a = (u - 0.5) * 2.5;
				const y = 1.905 - v * 0.505;
				const w = 0.205 - 0.055 * v;
				const r = 0.14 + 0.02 * Math.sin(v * 3);
				return V(
					-Math.sin(a) * w - 0.018,
					y - 0.05 * Math.abs(Math.sin(a)) * (1 - v) * 2.2,
					(0.205 +
						Math.cos(a) * r * (0.55 + 0.45 * smooth(0, 0.35, v)) +
						0.03 * v) *
						1,
				);
			},
			{ nu: 28, nv: 18, thick: 0.009, roll: 0.0085, ...I },
		);
		s.of(M.brass, GOLD);
		lathe(
			s,
			A,
			[-0.018, 1.645, 0.374],
			[
				[0, 0.05],
				[0.008, 0.046],
				[0.012, 0.03],
				[0.026, 0.022],
				[0.034, 0.001],
			],
			{ axis: [0, 0, 1], seg: 20 },
		);
		s.of(M.iron, 0x5c666d);
		for (let i = 0; i < 7; i++) {
			const a = (i - 3) * 0.3;
			rivets(
				s,
				A,
				[
					[
						[-Math.sin(a) * 0.168 - 0.018, 1.455, 0.212 + Math.cos(a) * 0.158],
						[-Math.sin(a), 0, Math.cos(a)],
					],
				],
				0.008,
			);
		}
	} else {
		for (let i = 0; i < 4; i++) {
			if (i % 2) {
				s.of(M.plate, SHADE);
			} else {
				s.of(M.plate, STEEL);
			}
			const r = 0.122 - i * 0.008;
			plate(
				s,
				A,
				(u, v) => {
					const a = (u - 0.5) * 3.7;
					const e = 1.35 - i * 0.4 - v * 0.52;
					return V(
						-Math.sin(a) * r * (0.55 + 0.45 * Math.cos(e)) * 1.05,
						1.548 + Math.sin(e) * 0.098 - i * 0.012,
						-(0.25 + Math.cos(a) * Math.cos(e) * r * 0.98 + 0.004 * i),
					);
				},
				{ nu: 22, nv: 5, thick: 0.006, roll: 0.0052, ...I },
			);
		}
	}
	// upper arm: a tube that stops short at both ends
	const barrel = (
		bone: string,
		y0: number,
		y1: number,
		za: number,
		zb: number,
		xa: number,
		xb: number,
		ra: number,
		rb: number,
		mid = 0,
	) =>
		plate(
			s,
			bone,
			(u, v) => {
				const a = u * Math.PI * 2;
				const r =
					ra +
					(rb - ra) * v +
					mid * Math.sin(v * Math.PI) +
					0.004 * Math.exp(-((Math.sin(a) / 0.12) ** 2));
				return V(
					xa + (xb - xa) * v - Math.cos(a) * r,
					y0 + (y1 - y0) * v,
					za + (zb - za) * v + Math.sin(a) * r,
				);
			},
			{ nu: 26, nv: 9, thick: 0.006, closed: true, roll: 0.0058, ...I },
		);
	s.of(M.plate, STEEL);
	barrel(
		A,
		1.448,
		1.33,
		z.s + 0.018 * k,
		z.e - 0.008 * k,
		0,
		0.01,
		0.066,
		0.06,
		0.004,
	);
	s.of(M.plate, SHADE);
	lathe(
		s,
		F,
		[0.03, 1.236, z.e],
		[
			[-0.044, 0.03],
			[-0.038, 0.042],
			[0, 0.05],
			[0.038, 0.042],
			[0.044, 0.03],
		],
		{ axis: [0, 0, 1], seg: 22, sharp: -1 },
	);
	s.of(M.plate, STEEL);
	plate(
		s,
		F,
		(u, v) => {
			const a = (u - 0.5) * 2.6;
			const e = (v - 0.5) * 2.4;
			const r = 0.112 * Math.cos(a * 0.55) * Math.cos(e * 0.45);
			return V(
				0.03 + Math.sin(a) * 0.062,
				1.236 + Math.sin(e) * 0.054,
				z.e + k * (0.04 + r * 0.32),
			);
		},
		{ nu: 12, nv: 10, thick: 0.005, roll: 0.005, ...I },
	);
	barrel(
		F,
		1.15,
		1.018,
		z.e + 0.004 * k,
		z.w - 0.002 * k,
		0.01,
		-0.012,
		0.064,
		0.049,
		0.007,
	);
	s.of(M.brass, GOLD);
	tube(
		s,
		Array.from({ length: 17 }, (_, i): P3 => {
			const a = (i / 16) * 6.2832;
			return [-0.011 - Math.cos(a) * 0.052, 1.022, z.w + Math.sin(a) * 0.052];
		}),
		() => 0.0045,
		F,
		{ seg: 6, n: 40, cap: false },
	);
	// a gauntlet with a bell cuff; the fingers are lames, half open, as if it
	// were about to be given something
	s.of(M.plate, STEEL);
	plate(
		s,
		H,
		(u, v) => {
			const a = u * Math.PI * 2;
			const r = 0.08 - 0.036 * Math.max(0, v) ** 0.7;
			return V(
				-0.02 - Math.cos(a) * r * 1.06,
				0.975 - v * 0.088,
				z.w + Math.sin(a) * r * 0.96,
			);
		},
		{ nu: 26, nv: 7, thick: 0.006, closed: true, roll: 0.006, ...I },
	);
	plate(
		s,
		H,
		(u, v) => {
			const a = (u - 0.5) * 2.5;
			const w = 0.047 - 0.004 * v;
			return V(
				-0.022 - Math.sin(a) * w,
				0.89 - v * 0.075,
				z.w + k * (0.004 + Math.cos(a) * 0.028),
			);
		},
		{ nu: 12, nv: 5, thick: 0.006, roll: 0.0045, ...I },
	);
	const curl = k > 0 ? 0.55 : 0.32;
	for (let i = 0; i < 4; i++) {
		let p: P3 = [0.018 - i * 0.024, 0.812, z.w + 0.012 * k];
		let a = curl * (0.35 + i * 0.05);
		for (let j = 0; j < 3; j++) {
			const l = [0.04, 0.032, 0.026][j];
			const e: P3 = [
				p[0] - 0.001,
				p[1] - Math.cos(a) * l,
				p[2] - Math.sin(a) * l * k,
			];
			s.of(M.plate, j % 2 ? SHADE : STEEL).bar(
				H,
				p,
				[e[0], e[1] - 0.003, e[2]],
				0.0128 - j * 0.0012,
				0.0116 - j * 0.0016,
				9,
			);
			p = e;
			a += curl * 0.95;
		}
	}
	s.of(M.plate, SHADE).bar(
		H,
		[-0.066, 0.872, z.w - 0.004 * k],
		[-0.094, 0.835, z.w - 0.016 * k],
		0.015,
		0.0135,
		9,
	);
	s.of(M.plate, STEEL).bar(
		H,
		[-0.094, 0.835, z.w - 0.016 * k],
		[-0.1, 0.795, z.w - 0.032 * k],
		0.013,
		0.01,
		9,
	);
	s.of(M.brass, GOLD);
	for (let i = 0; i < 4; i++) {
		rivets(
			s,
			H,
			[
				[
					[0.016 - i * 0.0245, 0.822, z.w + 0.028 * k],
					[0, 0.2, k],
				],
			],
			0.0075,
		);
	}
}
function leg(s: Sculpt, k: 1 | -1, n: "R" | "L") {
	const T = `thigh${n}`;
	const S = `shin${n}`;
	const F = `foot${n}`;
	const O = `toe${n}`;
	const z = f.hipZ * k;
	const z1 = (f.hipZ + 0.008) * k;
	const z2 = (f.hipZ + 0.01) * k;
	const I = { inside: HOLE, insideMat: M.satin };
	const barrel = (
		bone: string,
		y0: number,
		y1: number,
		x0: number,
		x1: number,
		za: number,
		zb: number,
		r: (v: number, a: number) => number,
		back = 1,
	) =>
		plate(
			s,
			bone,
			(u, v) => {
				const a = u * Math.PI * 2;
				const q = r(v, a);
				return V(
					x0 + (x1 - x0) * v - Math.cos(a) * q * (Math.cos(a) < 0 ? back : 1),
					y0 + (y1 - y0) * v,
					za + (zb - za) * v + Math.sin(a) * q,
				);
			},
			{ nu: 28, nv: 12, thick: 0.007, closed: true, roll: 0.0066, ...I },
		);
	s.of(M.plate, STEEL);
	barrel(
		T,
		0.89,
		0.655,
		0.0,
		-0.014,
		z,
		z1,
		(v, a) =>
			0.094 -
			0.026 * v +
			0.007 * Math.exp(-((Math.sin(a) / 0.1) ** 2)) * (Math.cos(a) > 0 ? 1 : 0),
	);
	s.of(M.plate, SHADE);
	lathe(
		s,
		S,
		[-0.026, 0.548, z1],
		[
			[-0.05, 0.034],
			[-0.044, 0.048],
			[0, 0.058],
			[0.044, 0.048],
			[0.05, 0.034],
		],
		{ axis: [0, 0, 1], seg: 24, sharp: -1 },
	);
	s.of(M.plate, STEEL);
	plate(
		s,
		S,
		(u, v) => {
			const a = (u - 0.5) * 2.7;
			const e = (v - 0.5) * 2.2;
			return V(
				-0.03 + Math.sin(a) * 0.074,
				0.548 + Math.sin(e) * 0.068,
				z1 + k * (0.05 + 0.04 * Math.cos(a * 0.6) * Math.cos(e * 0.5)),
			);
		},
		{ nu: 12, nv: 10, thick: 0.005, roll: 0.005, ...I },
	);
	s.of(M.brass, GOLD);
	lathe(
		s,
		S,
		[-0.03, 0.548, z1 + 0.092 * k],
		[
			[0, 0.018],
			[0.006, 0.016],
			[0.009, 0.001],
		],
		{ axis: [0, 0, k], seg: 12 },
	);
	s.of(M.plate, STEEL);
	barrel(
		S,
		0.455,
		0.175,
		-0.008,
		0.016,
		z1,
		z2,
		(v, a) =>
			0.064 +
			0.017 *
				Math.sin(Math.min(1, v * 1.25 + 0.16) * 2.7) *
				(Math.cos(a) < 0 ? 1.35 : 0.65) -
			0.006 * v +
			0.006 *
				Math.exp(-((Math.sin(a) / 0.09) ** 2)) *
				(Math.cos(a) > 0 ? 1 : 0),
	);
	s.of(M.leather, 0x3a1712);
	for (const y of [0.42, 0.23]) {
		tube(
			s,
			Array.from({ length: 11 }, (_, i): P3 => {
				const a = 1.9 + (i / 10) * 2.5;
				const r = y > 0.3 ? 0.085 : 0.075;
				return [0.002 - Math.cos(a) * r * 1.03, y, z1 + Math.sin(a) * r];
			}),
			() => 0.0085,
			S,
			{ seg: 6, flat: 0.45 },
		);
		s.of(M.brass, GOLD).block(
			S,
			[0.012, y, z1 + 0.084 * k],
			[0.026, 0.024, 0.006],
			[0, 0, 0],
			0.002,
		);
		s.of(M.leather, 0x3a1712);
	}
	// shoes as broad as a bear's, each lame over the next, flat under
	const w = 1.0;
	s.of(M.plate, SHADE);
	plate(
		s,
		F,
		(u, v) => {
			const a = (u - 0.5) * 3.8;
			return V(
				0.03 + Math.cos(a) * 0.066 * (0.92 + 0.1 * v) - 0.01,
				0.122 - v * 0.102,
				z2 + Math.sin(a) * 0.056,
			);
		},
		{ nu: 18, nv: 5, thick: 0.007, roll: 0.005, ...I },
	);
	for (let i = 0; i < 6; i++) {
		const bone = i < 3 ? F : O;
		const x = 0.012 - i * 0.034;
		const h = 0.12 - i * 0.0125;
		const W = (0.05 + 0.0062 * i + (i > 3 ? 0.004 : 0)) * w;
		s.of(M.plate, i % 2 ? SHADE : STEEL);
		plate(
			s,
			bone,
			(u, v) => {
				const a = (u - 0.5) * 3.02;
				return V(
					x - v * 0.043 - 0.012 * Math.cos(a) * (i === 5 ? 2.4 : 0.6),
					0.014 +
						Math.max(0, Math.cos(a)) ** 0.62 *
							(h - 0.014) *
							(i === 5 ? 1 - 0.42 * v : 1 - 0.1 * v),
					z2 + Math.sin(a) * W * (i === 5 ? 1 - 0.2 * v : 1),
				);
			},
			{ nu: 18, nv: 3, thick: 0.006, roll: 0.0045, ...I },
		);
	}
	plate(
		s,
		O,
		(u, v) => {
			const a = (u - 0.5) * 3.02;
			const q = 1 - v;
			return V(
				-0.205 - Math.sin(v * 1.57) * 0.052 - 0.022 * Math.cos(a) * q,
				0.014 +
					Math.max(0, Math.cos(a)) ** 0.62 *
						0.034 *
						Math.max(0.05, Math.cos(v * 1.5)),
				z2 + Math.sin(a) * 0.069 * Math.max(0.1, Math.cos(v * 1.35)),
			);
		},
		{ nu: 18, nv: 6, thick: 0.006, roll: 0.0042, ...I },
	);
	s.of(M.leather, 0x1c0f0d)
		.block(F, [-0.022, 0.008, z2], [0.17, 0.016, 0.106], [0, 0, 0], 0.004)
		.block(O, [-0.165, 0.008, z2], [0.125, 0.016, 0.128], [0, 0, 0], 0.004);
	s.of(M.brass, GOLD);
	for (let i = 0; i < 3; i++) {
		rivets(
			s,
			i < 2 ? F : O,
			[
				[
					[-0.012 - i * 0.052, 0.06 - i * 0.006, z2 + (0.053 + i * 0.008) * k],
					[0, 0.3, k],
				],
			],
			0.0062,
		);
	}
}
/**
 * Four strands across every gap, held at both ends: they are what you see it
 * move by, and they stretch.
 */
function silk(s: Sculpt) {
	s.of(M.satin, RED);
	const tie = (a: string, pa: P3, b: string, pb: P3, r = 0.0062, bow = 0.0) =>
		cord(
			s,
			[
				{ p: pa, by: a },
				{
					p: [
						(pa[0] * 2 + pb[0]) / 3 + bow,
						(pa[1] * 2 + pb[1]) / 3,
						(pa[2] * 2 + pb[2]) / 3,
					],
					by: a,
				},
				{
					p: [
						(pa[0] + pb[0] * 2) / 3 + bow,
						(pa[1] + pb[1] * 2) / 3,
						(pa[2] + pb[2] * 2) / 3,
					],
					by: b,
				},
				{ p: pb, by: b },
			],
			r,
			{ seg: 6, fine: 4 },
		);
	const loop = (bone: string, c: P3, rr: number) => {
		for (let i = 0; i < 2; i++) {
			tube(
				s,
				Array.from({ length: 13 }, (_, j): P3 => {
					const a = (j / 12) * 6.2832;
					return [
						c[0] + Math.cos(a) * rr,
						c[1] + i * 0.012 + 0.003 * Math.sin(a * 3),
						c[2] + Math.sin(a) * rr,
					];
				}),
				() => 0.0062,
				bone,
				{ seg: 6, n: 30, cap: false },
			);
		}
	};
	for (let i = 0; i < 6; i++) {
		const a = i * 1.047 + 0.3;
		const c = -Math.cos(a);
		const q = Math.sin(a);
		tie(
			"chest",
			[c * 0.12, 1.3, q * 0.145],
			"hips",
			[c * 0.122, 1.095, q * 0.13],
			0.0075,
		);
		tie("hat", [-0.045 + c * 0.11, 1.815, q * 0.105], "chest", [
			-0.02 + c * 0.105,
			1.67,
			q * 0.112,
		]);
	}
	s.both((k, n) => {
		const z = zz(k);
		for (const d of [-0.03, 0.03]) {
			tie("chest", [d, 1.555, 0.175 * k], `arm${n}`, [d, 1.5, z.s], 0.0068);
			tie(
				`arm${n}`,
				[d * 1.2, 1.345, z.e - 0.01 * k],
				`fore${n}`,
				[0.02 + d, 1.245, z.e],
				0.0068,
				0.01,
			);
			tie(`fore${n}`, [0.01 + d, 1.235, z.e], `fore${n}`, [d, 1.15, z.e]);
			tie(
				`fore${n}`,
				[-0.01 + d * 0.9, 1.04, z.w],
				`hand${n}`,
				[-0.02 + d * 0.9, 0.965, z.w],
				0.0062,
			);
			tie(
				"hips",
				[d * 1.6, 1.06, z.h * 0.75],
				`thigh${n}`,
				[d * 1.3, 0.86, z.h],
				0.008,
			);
			tie(
				`thigh${n}`,
				[d * 1.2, 0.675, z.h],
				`shin${n}`,
				[-0.026 + d, 0.56, z.h + 0.008 * k],
				0.0072,
			);
			tie(`shin${n}`, [-0.022 + d, 0.54, z.h + 0.008 * k], `shin${n}`, [
				d,
				0.44,
				z.h + 0.008 * k,
			]);
			tie(
				`shin${n}`,
				[0.012 + d, 0.2, z.h + 0.01 * k],
				`foot${n}`,
				[0.012 + d, 0.115, z.h + 0.01 * k],
				0.0066,
			);
		}
		loop(`shin${n}`, [0.012, 0.15, z.h + 0.01 * k], 0.04);
	});
}

/**
 * Which joints are pieces, their middle from the joint, and their size. The
 * hips and what is under them go on running.
 */
const PIECES: [string, P3, P3][] = [
	["chest", [0, 0.15, 0], [0.36, 0.36, 0.46]],
	["hat", [-0.07, 0.09, 0], [0.42, 0.28, 0.28]],
	["armR", [0, 0.1, 0.08], [0.3, 0.48, 0.18]],
	["armL", [0, -0.06, -0.03], [0.22, 0.32, 0.2]],
	["foreR", [0.0, -0.12, 0.01], [0.15, 0.3, 0.15]],
	["foreL", [0.0, -0.12, -0.01], [0.15, 0.3, 0.15]],
	["handR", [0, -0.09, 0], [0.13, 0.26, 0.1]],
	["handL", [0, -0.09, 0], [0.13, 0.26, 0.1]],
];
const m4 = () => new THREE.Matrix4();
const q4 = () => new THREE.Quaternion();
const T0 = V();
const P0 = V();
const P1 = V();
const P2 = V();
const P3_ = V();
const Q0 = q4();
const Q1 = q4();
const S0 = V();
const M0 = m4();
const M1 = m4();
const FX = V();
const FZ = V();
interface Foot {
	/** 0 grinding, 1 in the air, 2 holding. */
	s: 0 | 1 | 2;
	t: number;
	/** Along the road from where the typing is. */
	x: number;
	/**
	 * Where it holds, in the world: it does not move from there until it lets go.
	 */
	at: THREE.Vector3;
	fresh: boolean;
	/**
	 * Where it was in his own measure when it last changed what it did: ahead,
	 * up.
	 */
	fx: number;
	fy: number;
	rx: number;
	ry: number;
	roll: number;
	lx: number;
	lz: number;
}
const foot = (): Foot => ({
	s: 0,
	t: 9,
	x: 0,
	at: V(),
	fresh: false,
	fx: 0,
	fy: 0,
	rx: 0,
	ry: 0,
	roll: 0,
	lx: 0,
	lz: 0,
});
export class Empty extends PulledHero {
	/**
	 * Nothing about a rider of flesh changes here; this only takes pieces off him
	 * and brings them back.
	 */
	private box: Solver;
	private ids: number[] = PIECES.map(() => -1);
	private gone_ = 9;
	private hulls = PIECES.map(([, , d]) =>
		box(d[0] * 0.9, d[1] * 0.9, d[2] * 0.9),
	);
	private want = PIECES.map(() => m4());
	private at0 = V();
	private rnd = 1;
	private hops = 0;
	private vel = V();
	/** Furthest a piece ever went into the road, for the numbers. */
	deep = 0;
	constructor() {
		super(nobody);
		const me = this;
		this.box = new Solver(
			{
				height: (x, z) => me.road(x, z),
				normal: (_x, _z, o) => {
					o[0] = 0;
					o[1] = 1;
					o[2] = 0;
				},
			},
			12,
		);
		this.box.hit = (a, _b, x, y, z, j) => {
			if (a >= 0 && j > 0.012 && this.hops < 14) {
				this.hops++;
				P0.set(x, y + 0.03, z);
				this.fire(P0, P1.set(0, 1.2, 0), 2);
			}
		};
	}
	private road(x: number, z: number) {
		const dx = x - this.at0.x;
		const dz = z - this.at0.z;
		const along = dx * FX.x + dz * FX.z;
		const off = Math.abs(dx * FZ.x + dz * FZ.z);
		return off < 0.55
			? this.land
				? this.land(along)
				: this.at0.y
			: this.at0.y - (off < 1.6 ? 0.75 : 1.5);
	}
	private feet: Record<"R" | "L", Foot> = { R: foot(), L: foot() };
	private sit = 0;
	private sitV = 0;
	private wasVy = 0;
	private drive = 0;
	private driveV = 0;
	/** Heels dug in, 0 to 1. */
	private dig = 0;
	private sparkT = 0;
	private lames = [0, 1, 2].map(() => ({ y: 1, v: 0 }));
	private marks = { p: new Float32Array(3 * 22), head: 0, n: 0, t: 0 };
	/**
	 * For the numbers: how far a holding foot has moved from where it took hold,
	 * worst, metres; and how long it held and how long it ground.
	 */
	slip = 0;
	held = 0;
	ground = 0;
	protected err() {
		this.u *= 0.72;
		this.pitchV += 1.4;
		this.burst();
	}
	protected begin() {
		this.sit = this.sitV = this.drive = this.driveV = this.dig = 0;
		this.y = NaN;
		this.feet = { R: foot(), L: foot() };
		this.marks.n = 0;
		this.gone_ = 9;
		for (let i = 0; i < this.ids.length; i++) {
			if (this.ids[i] >= 0) {
				this.box.remove(this.ids[i]);
				this.ids[i] = -1;
			}
		}
	}
	protected sim(h: number) {
		const N = NOBODY;
		const m = this.mode;
		if (Number.isNaN(this.y)) {
			this.y = this.under;
		}
		const steps = m === "climb";
		const flat = m === "run" || m === "tiptoe" || m === "break";
		const held = m === "ride" || m === "swim" || steps;
		const want = this.gv - this.u - this.e * N.pull;
		let a = 0;
		const down = this.y - this.under < 0.03;
		const [front, back] = steps ? [0.4, 0.4] : [N.front, N.behind];
		const air = N.swing[0] + (N.swing[1] - N.swing[0]) * clamp(this.u / 7);
		for (const n of ["R", "L"] as const) {
			const k = this.feet[n];
			const o = this.feet[n === "R" ? "L" : "R"];
			k.t += h;
			k.x -= this.vt * h;
			if (!flat && !steps) {
				if (k.s !== 0) {
					k.s = 0;
					k.t = 0;
				}
				continue;
			}
			const may = steps || n === "L";
			if (!may) {
				if (k.s) {
					k.s = 0;
					k.t = 0;
				}
				continue;
			}
			if (
				k.s === 0 &&
				down &&
				(steps ? o.s !== 1 : k.t > 0.1 && want > N.lazy)
			) {
				k.s = 1;
				k.t = 0;
			} else if (k.s === 1 && k.t > air) {
				k.s = 2;
				k.t = 0;
				k.x = this.o + front * (0.55 + 0.45 * clamp(this.u / 4));
				k.fresh = true;
				this.sitV += 0.55 + 0.05 * this.u;
				this.landed = steps ? 0.14 : 0.34;
			} else if (k.s === 2) {
				const far = k.x - this.o;
				if (far < -back) {
					k.s = steps || want > N.lazy * 2.2 ? 1 : 0;
					k.t = 0;
				} else if (!steps) {
					if (want < -0.7 && far < 0.05) {
						k.s = 0;
						k.t = 0;
					} else {
						a +=
							clamp(want * 7, 0, N.shove) *
							smooth(front + 0.1, front - 0.16, far);
					}
				}
			}
		}
		if (held) {
			a = 34 * -this.e + 9 * (this.gv - this.u);
		} else {
			const late = this.u > 0.3 && (want < -0.8 || this.trip < 0.5);
			this.dig +=
				((late ? clamp(-want * 0.35 + 0.2) : 0) - this.dig) *
				(1 - Math.exp(-h * (late ? 16 : 5)));
			const drag = down
				? N.grind * (this.feet.L.s === 2 ? 0.4 : 1) + N.dig * this.dig
				: 0.1;
			const s = Math.sign(this.u);
			if (a === 0 && Math.abs(this.u) < drag * h) {
				this.u = 0;
			} else {
				a -= s * drag;
			}
			if (this.gv < -0.4) {
				a += (this.gv - this.u) * 9;
			}
			if (!flat && !steps) {
				a =
					(m === "slide" || m === "balance" ? 9 : 14) * -this.e +
					5 * (this.gv - this.u);
			}
		}
		if (!steps && a > 0 && this.feet.L.s !== 2 && flat && this.gv >= -0.4) {
			a = Math.min(a, 0);
		}
		this.u += a * h;
		if (!down && !held) {
			this.vy -= 8.83 * h;
		} else {
			if (this.wasVy < -1.2) {
				this.sitV += -this.wasVy * 0.5;
				this.landed = clamp(0.35 - this.wasVy / 9);
			}
			this.y = this.under;
			this.vy = Math.max(this.vy, 0) > 1 ? this.vy : 0;
		}
		this.wasVy = this.vy;
		this.sitV = this.spring(this.sit, this.sitV, 0, N.knees[0], N.knees[1], h);
		this.sit = clamp(this.sit + this.sitV * h, -0.08, 0.4);
		this.vz = 0;
		this.driveV = this.spring(
			this.drive,
			this.driveV,
			clamp(a / 14, -0.5, 1),
			1.7,
			0.5,
			h,
		);
		this.drive += this.driveV * h;
		this.rollV = this.spring(
			this.roll,
			this.rollV,
			Math.atan(clamp((this.u * this.turn) / 8.83, -0.55, 0.55)),
			1.0,
			0.6,
			h,
		);
		this.roll += this.rollV * h;
		this.pitchV = this.spring(
			this.pitch,
			this.pitchV,
			-this.tilt * (steps ? 0.35 : 0.5) + (this.now.over?.[0] ?? 0),
			1.6,
			0.5,
			h,
		);
		this.pitch += this.pitchV * h;
	}
	private landed = 0;
	protected stance(m: Mode): Stance {
		const f = clamp(this.pace / 6.5);
		const q = this.t;
		// hips: height, ahead; torso: lean, twist; head; feet when nothing else
		// moves them: ahead and up, far then near; arms: far then near, swing, out,
		// bend; how much of a shover
		const run: Stance = {
			hip: [0.86 - 0.1 * f, 0],
			tor: [0.2 + 0.26 * f, -0.26],
			nk: [-0.2],
			feet: [0.36 + 0.06 * f, 0, -0.44, 0],
			R: [-0.35, 0.22, -1.05],
			L: [0.35, 0.3, -0.55],
			go: [1],
			over: [0],
		};
		switch (m) {
			case "slide":
				return {
					...run,
					hip: [0.52, -0.06],
					tor: [-0.1, -0.35],
					nk: [0.1],
					feet: [0.66, 0, 0.02, 0],
					R: [-0.95, 0.35, -0.55],
					L: [0.95, 0.55, -0.25],
					go: [0],
				};
			case "climb":
				return {
					...run,
					hip: [0.86, 0.06],
					tor: [0.42, 0.1 * Math.sin(q * 3)],
					nk: [-0.42],
					R: [-0.95, 0.25, -0.75],
					L: [0.1, 0.25, -0.6],
					go: [1],
				};
			case "leap": {
				const b = Math.sin(Math.PI * clamp(this.beat ?? 0.5));
				return {
					...run,
					hip: [0.92, 0],
					tor: [0.1 + 0.32 * b, -0.1],
					nk: [-0.15],
					feet: [0.34 + 0.1 * b, 0.42 * b, -0.4, 0.3 * b],
					R: [-0.55 - 0.7 * b, 0.45 + 0.3 * b, -0.5],
					L: [0.3 - 1.2 * b, 0.5 + 0.3 * b, -0.45],
					go: [0],
				};
			}
			case "swing": {
				const b = Math.sin((this.beat ?? (q * 0.35) % 1) * 6.283);
				return {
					...run,
					hip: [0.94, 0],
					tor: [-0.05, 0],
					nk: [-0.2],
					feet: [0.16 + 0.36 * b, 0.22, -0.06 + 0.3 * b, 0.28],
					R: [-3.0, 0.1, -0.12],
					L: [-2.8, 0.05, -0.35],
					go: [0],
				};
			}
			case "dive": {
				/*
				 * it drops like what it is: knees up, arms round them, going over
				 * slowly
				 */
				const b = clamp(this.beat ?? 0.5);
				return {
					...run,
					hip: [0.96, 0],
					tor: [0.85, 0],
					nk: [0.55],
					feet: [0.3, 0.62 + 0.04 * Math.sin(q * 5), 0.24, 0.56],
					R: [-1.15, 0.05, -0.85],
					L: [-1.15, 0.05, -0.85],
					go: [0],
					over: [-0.35 + 1.3 * b],
				};
			}
			case "glide":
				return {
					...run,
					hip: [0.94, 0],
					tor: [0.36, 0.1 * Math.sin(q * 1.3)],
					nk: [-0.35],
					feet: [-0.3, 0.3, -0.52, 0.42],
					R: [0.45, 1.15, -0.2],
					L: [0.45, 1.15, -0.2],
					go: [0],
					over: [0.35],
				};
			case "swim": {
				const w = Math.sin(q * 2.1);
				return {
					...run,
					hip: [0.94, 0],
					tor: [0.34, 0.2 * w],
					nk: [-0.4],
					feet: [0.34 * w - 0.12, 0.26, -0.34 * w - 0.12, 0.26],
					over: [0.3],
					R: [-0.7 + 0.8 * w, 0.5, -0.5],
					L: [-0.7 - 0.8 * w, 0.5, -0.5],
					go: [0],
				};
			}
			case "ride":
				return {
					...run,
					hip: [0.66, 0],
					tor: [0.24, -0.2],
					feet: [0.34, 0, -0.34, 0],
					R: [-0.6, 0.5, -0.7],
					L: [0.2, 0.6, -0.6],
					go: [0],
				};
			case "balance":
				return {
					...run,
					hip: [0.9, 0],
					tor: [0.04, 0],
					feet: [0.3, 0, -0.3, 0],
					R: [0, 1.25, -0.1],
					L: [0, 1.25, -0.1],
					go: [0],
				};
			case "tiptoe":
				return { ...run, tor: [0.3, -0.2], L: [-0.9, 0.2, -1.3], go: [1] };
			case "break":
				return {
					...run,
					hip: [0.72, 0],
					tor: [0.62, -0.5],
					R: [-0.95, 0.3, -0.9],
					go: [0.6],
				};
		}
		return run;
	}
	protected pose(dt: number) {
		const { p } = this;
		const q = this.now;
		const S = this.S;
		const still = 1 - smooth(0.25, 1.0, Math.abs(this.u));
		const D = this.drive;
		const L = this.feet.L;
		const far =
			L.s === 2
				? clamp(
						(NOBODY.front - (L.x - this.o)) / (NOBODY.front + NOBODY.behind),
					)
				: 0;
		const cheer = this.act_ === "cheer" ? Math.max(0, 1 - this.actT / 2) : 0;
		const breath = Math.sin(this.t * 1.5) * still;
		const go =
			(this.mode === "run" || this.mode === "climb" || this.mode === "tiptoe"
				? 1
				: 0.25) *
			(1 - still);
		const wd = this.wind.step(
			dt,
			-0.62 * this.arm * go,
			0,
			1.25,
			0.42,
			-0.95,
			0.95,
		);
		const dr = this.drop.step(
			dt,
			0,
			this.sitV * 5 - D * 1.2,
			1.9,
			0.36,
			-0.3,
			0.4,
		);
		const tl = this.tilt_.step(
			dt,
			0.16 * this.arm * go + 0.03 * Math.sin(this.t * 1.1) * still,
			0,
			1.4,
			0.4,
			-0.35,
			0.35,
		);
		const hl = this.helm.step(dt, wd * 0.8, 0, 1.6, 0.36, -0.9, 0.9);
		const nd = this.nod.step(dt, dr * 0.7, this.sitV * 3, 1.7, 0.3, -0.4, 0.5);
		const tall =
			q.hip[0] +
			0.11 * still * (this.mode === "run" ? 1 : 0) -
			this.sit -
			0.06 * this.dig +
			0.05 * D;
		p.m(
			"hips",
			-q.hip[1] - 0.05 * D + 0.1 * this.dig,
			tall - f.hip - 0.01 + 0.006 * breath,
			0,
		).r(
			"hips",
			0,
			0.16 * (far - 0.5) * (L.s === 2 ? 1 : 0) * q.go[0],
			q.tor[0] * 0.35 + 0.1 * D,
		);
		const lean =
			q.tor[0] * 0.65 * (1 - 0.7 * still) +
			0.22 * D -
			0.34 * this.dig +
			this.sit * 0.35;
		p.r(
			"waist",
			tl * 0.4,
			q.tor[1] * 0.3 + wd * 0.35,
			lean * 0.45 + dr * 0.5,
		).r(
			"chest",
			tl,
			(q.tor[1] * (1 - still) * 0.4 + 0.3 * D) * 0.7 +
				wd * 0.65 +
				0.5 * this.back * still,
			lean * 0.55 - 0.15 * cheer + dr * 0.7,
		);
		p.r(
			"neck",
			0,
			0.5 * this.back * still - hl * 0.5,
			q.nk[0] * 0.5 - lean * 0.4 - dr * 0.5,
		).r(
			"head",
			0.03 * breath - tl * 0.8,
			0.8 * this.back * still - q.tor[1] * 0.3 * (1 - still) - hl * 0.45,
			q.nk[0] * 0.5 -
				lean * 0.35 +
				0.14 * this.dig -
				this.pitch * 0.5 +
				nd -
				dr * 0.6,
		);
		// one shoe grinds; the other lets go, comes past close to the road, stamps,
		// and does not move again until the weight has gone by
		for (const [n, z, i] of [
			["R", 1, 0],
			["L", -1, 2],
		] as const) {
			const k = this.feet[n];
			const st = [q.feet[i], q.feet[i + 1]];
			const wide = 0.17 + 0.05 * (1 - still);
			if (k.s === 2) {
				if (k.fresh) {
					k.fresh = false;
					this.foot((k.x - this.o) / S, 0, -wide * z, T0).applyMatrix4(
						this.world,
					);
					k.at.copy(T0);
					if (this.landed) {
						this.stamp(k.at, this.landed);
						this.landed = 0;
					}
				}
				// the heel comes up over the toe, and the toe stays
				const gone = smooth(
					-0.05,
					-(this.mode === "climb" ? 0.4 : NOBODY.behind),
					k.x - this.o,
				);
				const hp = 0.85 * gone;
				k.roll = hp;
				M0.copy(this.world).invert();
				T0.copy(k.at).applyMatrix4(M0);
				const fx = -T0.x;
				k.rx = fx;
				k.ry = 0;
				const b0 = -0.12;
				const y0 = f.ankle + 0.006;
				T0.x += 0.12;
				T0.x -= b0 * Math.cos(hp) + y0 * Math.sin(hp) + 0.12;
				T0.y += y0 * Math.cos(hp) - b0 * Math.sin(hp);
				T0.x -= 0.12;
				this.set_(n, T0, z, hp);
				this.held += dt;
				if (dt > 0) {
					p.b(`toe${n}`).updateWorldMatrix(true, false);
					const w = p.b(`toe${n}`).getWorldPosition(P0);
					if (k.t > 0.05) {
						this.slip = Math.max(this.slip, Math.hypot(w.x - k.lx, w.z - k.lz));
					}
					k.lx = w.x;
					k.lz = w.z;
				}
				k.fx = k.rx;
				k.fy = 0;
				continue;
			}
			let x = st[0];
			let y = st[1];
			let tip = 0;
			const e = smooth(0, 1, clamp(k.t / 0.26));
			if (k.s === 1) {
				const T =
					NOBODY.swing[0] +
					(NOBODY.swing[1] - NOBODY.swing[0]) * clamp(this.u / 7);
				const g = clamp(k.t / T);
				const w = smooth(0, 1, g);
				const to =
					((this.mode === "climb" ? 0.4 : NOBODY.front) *
						(0.55 + 0.45 * clamp(this.u / 4))) /
					S;
				x = k.fx + (to - k.fx) * w;
				y =
					k.fy * (1 - w) +
					0.17 *
						Math.sin(Math.PI * Math.min(1, g * 1.08)) ** 0.8 *
						(g < 0.93 ? 1 : (1 - g) / 0.07);
				tip = 0.55 * (1 - w) - 0.3 * Math.sin(Math.PI * g) * w;
			} else {
				x = k.fx + (st[0] - k.fx) * e;
				y =
					k.fy +
					(st[1] - k.fy) * e +
					0.07 * Math.sin(Math.PI * e) * (k.t < 0.26 ? 1 : 0);
				tip = n === "L" && y < 0.02 ? 0.55 * (1 - still) * q.go[0] : 0;
				if (this.dig > 0.05 && y < 0.02) {
					tip = tip * (1 - this.dig) - (n === "R" ? 0.3 : 0) * this.dig;
				}
				if (e >= 1) {
					k.fx = x;
					k.fy = y;
				}
				this.ground += n === "R" && y < 0.02 ? dt : 0;
			}
			if (k.s === 1 && k.t < dt * 1.5) {
				/* it leaves from where it was */
			}
			k.rx = x;
			k.ry = y;
			k.roll = tip;
			this.foot(x, y, -wide * z, T0);
			const y0 = f.ankle + 0.006;
			if (tip > 0) {
				T0.x -= y0 * Math.sin(tip) - 0.12 * (Math.cos(tip) - 1) * -1;
				T0.y += y0 * Math.cos(tip) + 0.12 * Math.sin(tip);
			} else {
				T0.y += y0 + 0.05 * -tip;
			}
			this.set_(n, T0, z, tip);
			if (k.s === 0 && k.t < 0.26) {
				continue;
			}
		}
		// the wall goes first; the other hand counts the shoves
		const kick = L.s === 1 ? -0.55 : L.s === 2 ? -0.55 + 1.35 * far : 0.55;
		this.arm += (kick - this.arm) * (1 - Math.exp(-dt * 11));
		const w =
			this.arm * (this.mode === "run" || this.mode === "climb" ? 1 - still : 0);
		const T = Math.max(0, 1 - this.trip / 0.5);
		const el = this.elbow.step(
			dt,
			-0.45 * Math.max(0, -w),
			0,
			1.8,
			0.4,
			-0.9,
			0.4,
		);
		p.r(
			"armR",
			-(q.R[1] + 0.3 * this.sit + 0.35 * T),
			0,
			q.R[0] * (1 - 0.75 * still) + 0.8 * w - 0.35 * D * (1 - still) - 0.5 * T,
		)
			.r(
				"foreR",
				0,
				-0.1,
				q.R[2] * (1 - 0.65 * still) * (1 - 0.35 * go) + el - 0.15 * D,
			)
			.r("handR", 0, 0, -0.12);
		p.r(
			"armL",
			q.L[1] * (1 - 0.5 * still) + 0.3 * this.sit + 0.35 * T,
			0,
			q.L[0] * (1 - 0.9 * still) - 0.85 * w - 0.4 * T - 2.2 * cheer,
		)
			.r(
				"foreL",
				0,
				0.1,
				q.L[2] * (1 - 0.4 * still) - 0.25 * Math.max(0, w) - 0.4 * T,
			)
			.r("handL", 0, 0, -0.12);
		const hand =
			still *
			(1 - cheer) *
			(1 - T) *
			smooth(1.6, 2.6, this.t % 7) *
			(this.mode === "run" ? 1 : 0);
		if (hand > 0.4) {
			/* a hand laid where a heart would be */
		}
		const H = p.b("hips").position.y;
		/* a knee that comes up takes the hoops with it */
		let up = 0;
		for (const n of ["R", "L"]) {
			P0.set(0, -1, 0).applyQuaternion(p.b(`thigh${n}`).quaternion);
			up = Math.max(up, Math.atan2(-P0.x, -P0.y) - 0.75);
		}
		this.hoop += (clamp(up, 0, 0.9) - this.hoop) * (1 - Math.exp(-dt * 18));
		this.lames.forEach((l, i) => {
			if (Math.abs(l.y - H) > 0.3) {
				l.y = H;
				l.v = 0;
			}
			const n = Math.max(1, Math.round(dt * 240));
			for (let s = 0; s < n; s++) {
				l.v += ((H - l.y) * (900 / (i + 1) ** 1.2) - l.v * 14) * (dt / n);
				l.y += l.v * (dt / n);
			}
			p.m(
				`lame${i + 1}`,
				0,
				clamp((l.y - H) * 0.9, -0.04, 0.055) * (i + 1) * 0.7 +
					0.02 * this.hoop * i,
				0,
			).r(`lame${i + 1}`, 0, 0, -this.hoop * (0.16 + 0.14 * i));
		});
	}
	private arm = 0;
	private hoop = 0;
	/**
	 * The trunk is a barrel hung on silk: it is wound up against the legs, comes
	 * round late, drops at every stamp and comes up again; and the helm is later
	 * still.
	 */
	private wind = new Lag();
	private drop = new Lag();
	private tilt_ = new Lag();
	private helm = new Lag();
	private nod = new Lag();
	private elbow = new Lag();
	/**
	 * A leg to where its ankle has to be, the knee out ahead, the shoe turned by
	 * `tip`, nose down, and the toes flat.
	 */
	private set_(n: "R" | "L", to: THREE.Vector3, z: number, tip: number) {
		const { p } = this;
		p.reach(
			`thigh${n}`,
			`shin${n}`,
			`foot${n}`,
			to,
			p.fold(`thigh${n}`, to, 0.16 * z, 1, P0, 0.28),
			1.06,
		);
		const lie = Math.atan(
			clamp(
				(this.floor(this.o - to.x * this.S + 0.2) -
					this.floor(this.o - to.x * this.S - 0.2)) /
					0.4,
				-1,
				1,
			),
		);
		this.level(`foot${n}`, tip - lie * (this.mode === "climb" ? 0.5 : 1), 0, 0);
		if (tip > 0) {
			p.r(`toe${n}`, 0, 0, -tip);
		}
	}
	protected after(dt: number) {
		// iron on stone: sparks from under every shoe that slides, and a line that
		// is still hot
		const { threads: T, marks: k } = this;
		const flat =
			this.y - this.under < 0.03 &&
			["run", "tiptoe", "slide", "break"].includes(this.mode);
		const hot = flat
			? clamp((Math.abs(this.u) - 1.2) / 4) * (0.7 + this.dig)
			: 0;
		this.out("toeR", -0.05, 0.0, 0, P0);
		const nn = 22;
		k.t += dt;
		if (k.t > 0.026) {
			k.t = 0;
			k.head = (k.head + 1) % nn;
			k.n = Math.min(nn, k.n + 1);
			k.p.set([P0.x, hot > 0.05 ? P0.y - 0.012 : NaN, P0.z], k.head * 3);
		}
		let px = P0.x;
		let py = P0.y - 0.012;
		let pz = P0.z;
		if (hot > 0.05) {
			for (let i = 0; i < k.n - 1; i++) {
				const o = ((k.head - i + nn) % nn) * 3;
				const y = k.p[o + 1];
				if (Number.isNaN(y)) {
					break;
				}
				const q = 1 - i / nn;
				T.line(
					px,
					py,
					pz,
					k.p[o],
					y,
					k.p[o + 2],
					0.05 * q,
					0.05 * (q - 1 / nn),
					i < 3 ? 0xffc27a : i < 9 ? 0xe8641c : 0x8a2410,
					Math.min(1, hot * 1.5) * q,
				);
				px = k.p[o];
				py = y;
				pz = k.p[o + 2];
			}
		}
		this.sparkT -= dt;
		if (hot > 0.08 && this.sparkT <= 0) {
			this.sparkT = 0.03 - 0.014 * Math.min(1, hot);
			P1.copy(FX)
				.multiplyScalar(-1.4 - this.u * 0.35)
				.setY(1.0 + 1.6 * hot + this.dig);
			this.fire(P0, P1, Math.round(1 + 3 * hot + 3 * this.dig));
			if (this.feet.L.s === 0 && this.feet.L.t > 0.3 && hot > 0.3) {
				this.out("toeL", -0.06, 0, 0, P0);
				this.fire(P0, P1, 1);
			}
		}
	}
	/** The silk goes slack. */
	private burst() {
		const { box: B } = this;
		if (this.gone_ < 0.12) {
			return;
		}
		this.gone_ = 0;
		this.hops = 0;
		const r = () => {
			this.rnd = (this.rnd * 16807) % 2147483647;
			return this.rnd / 2147483647 - 0.5;
		};
		PIECES.forEach(([n, c], i) => {
			if (n === "hat" && this.hat.scale.x < 0.5) {
				return;
			}
			if (this.ids[i] >= 0) {
				const k = this.ids[i] * 6;
				B.move[k + 1] += 1.6;
				return;
			}
			const b = this.p.b(n);
			M0.copy(b.matrixWorld).multiply(M1.makeTranslation(...c));
			M0.decompose(P0, Q0, S0);
			const v = this.vel;
			const N = NOBODY.burst;
			void v;
			const up = 0.55 + 0.35 * (n === "hat" ? 2.4 : n === "chest" ? 0.4 : 1);
			this.ids[i] = B.add({
				hull: this.hulls[i],
				at: [P0.x, P0.y, P0.z],
				turn: [Q0.x, Q0.y, Q0.z, Q0.w],
				v: [
					v.x * 0.62 + r() * N,
					v.y * 0.4 + up * N * 0.75,
					v.z * 0.62 + (r() * 0.9 - 0.12) * N,
				],
				w: [r() * 13, r() * 9, r() * 15],
				density: NOBODY.density,
				grip: NOBODY.grip,
				bounce: NOBODY.bounce,
				air: 0.05,
			});
		});
	}
	update(dt: number) {
		super.update(dt);
		const { p, box: B } = this;
		const N = NOBODY;
		this.root.getWorldPosition(this.at0);
		const e = this.root.matrixWorld.elements;
		const l = Math.hypot(e[0], e[2]) || 1;
		FX.set(e[0] / l, 0, e[2] / l);
		FZ.set(-FX.z, 0, FX.x);
		this.vel.copy(FX).multiplyScalar(this.u).setY(this.vy);
		if (this.hat.scale.x < 0.5) {
			const w = Math.sin(this.now_ * 2.2);
			this.now_ += dt;
			p.r("bare", 0.12 * w, 0, 0.1 * Math.sin(this.now_ * 1.7));
		}
		if (this.gone_ > N.home + 0.2) {
			return;
		}
		this.gone_ += dt;
		const t = this.gone_;
		p.mesh.updateWorldMatrix(true, true);
		PIECES.forEach(([n, c], i) => {
			this.want[i].copy(p.b(n).matrixWorld).multiply(M1.makeTranslation(...c));
		});
		// let go, then drawn in: the silk is a spring that gets shorter, and never
		// lets anything further than it is long
		const n = Math.max(1, Math.round(dt * 120));
		const k = smooth(N.free, N.home * 0.92, t);
		for (let s = 0; s < n; s++) {
			const h = dt / n;
			for (let i = 0; i < PIECES.length; i++) {
				const id = this.ids[i];
				if (id < 0) {
					continue;
				}
				B.wake(id);
				const o = id * 7;
				const m = id * 6;
				this.want[i].decompose(P0, Q0, S0);
				const dx = P0.x - B.pose[o];
				const dy = P0.y - B.pose[o + 1];
				const dz = P0.z - B.pose[o + 2];
				const d = Math.hypot(dx, dy, dz);
				const v = B.move;
				const far = Math.max(0, d - N.silk) / (d || 1);
				const K = t < N.free ? 0 : N.reel[0] + (N.reel[1] - N.reel[0]) * k;
				const C = 2 * Math.sqrt(K) * 0.62;
				const g = far * 260;
				v[m] += (dx * (K + g) + (this.vel.x - v[m]) * (C + (far ? 6 : 0))) * h;
				v[m + 1] +=
					(dy * (K + g) + (this.vel.y - v[m + 1]) * C + (K ? 8.83 * k : 0)) * h;
				v[m + 2] += (dz * (K + g) + (this.vel.z - v[m + 2]) * C) * h;
				const w = 1 - Math.min(1, C * 0.5 * h);
				v[m + 3] *= w;
				v[m + 4] *= w;
				v[m + 5] *= w;
			}
			B.step(h);
		}
		const done = t >= N.home;
		const q = smooth(N.free + 0.12, N.home, t);
		PIECES.forEach(([n0, c], i) => {
			const id = this.ids[i];
			if (id < 0) {
				return;
			}
			const b = p.b(n0);
			const o = id * 7;
			this.want[i].decompose(P0, Q0, S0);
			P1.set(B.pose[o], B.pose[o + 1], B.pose[o + 2]);
			this.deep = Math.max(this.deep, this.road(P1.x, P1.z) - P1.y);
			Q1.set(B.pose[o + 3], B.pose[o + 4], B.pose[o + 5], B.pose[o + 6]);
			const e2 = q * q;
			P1.lerp(P0, e2);
			Q1.slerp(Q0, q);
			M0.compose(P1, Q1, S0).multiply(M1.makeTranslation(-c[0], -c[1], -c[2]));
			(b.parent as THREE.Object3D).updateWorldMatrix(false, false);
			M1.copy((b.parent as THREE.Object3D).matrixWorld)
				.invert()
				.multiply(M0);
			M1.decompose(b.position, b.quaternion, P2);
			b.updateMatrix();
			b.matrixWorld.copy(M0);
			if (done) {
				B.remove(id);
				this.ids[i] = -1;
			}
		});
		if (done && t - dt < N.home) {
			this.stamp(P3_.copy(this.at0), 0.35);
			this.chime();
		}
	}
	private now_ = 0;
	/** Every piece home at once. */
	private chime() {
		P0.copy(this.at0).setY(this.at0.y + 1.2);
		this.fire(P0, P1.set(0, 0.6, 0), 5);
	}
	/** How far from home the furthest piece is, metres. */
	get apart() {
		let m = 0;
		for (let i = 0; i < PIECES.length; i++) {
			if (this.ids[i] >= 0) {
				P0.setFromMatrixPosition(this.want[i]);
				const o = this.ids[i] * 7;
				m = Math.max(
					m,
					Math.hypot(
						P0.x - this.box.pose[o],
						P0.y - this.box.pose[o + 1],
						P0.z - this.box.pose[o + 2],
					),
				);
			}
		}
		return m;
	}
}
