// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Crake. A courier: a crow the size of a man in a waxed coat the colour of a
 * warning, with other people's bad news on its hip. On the ground it hops. At
 * speed the sleeves come open, and there is a great deal of wing in them. It
 * weighs almost nothing, so the air does as much with it as the ground does,
 * and it has never learnt to stop.
 */
import * as THREE from "three";
import { limb } from "../../physics/cloth";
import { Lag } from "../../physics/lag";
import { type Nature, WAYS } from "../../physics/ways";
import { cloth, type Grid } from "../cloth";
import {
	along,
	crease,
	down,
	line,
	patch,
	ring,
	strip,
	stud,
	sum,
} from "../kit";
import { type Joint, M, rng, type Sculpt } from "../sculpt";
import {
	clamp,
	mix,
	type Odd,
	type Paced,
	PacedHero,
	smooth,
	tau,
	V,
} from "./paced";
import { deg, feather, grow } from "./parts";

const COAT = 0xb9650a;
const LINING = 0x3a0f12;
const TRIM = 0x5e3208;
const BLACK = 0x101114;
const HORN = 0x1d1e22;
const SHANK = 0x26272c;
const HIDE = 0x3a2114;
const PAPER = 0xe9e3d2;
const BRASS = 0xc99a3a;
const EYE = 0xd8c49a;
/**
 * Forces, as they are. Lift grows with the square of the speed, so there is a
 * speed below which it is a hopping bird and above which it is not on the road
 * at all.
 */
export const phys: {
	mass: number;
	tall: number;
	way: Nature;
	/** Square metres of wing, both together, and how well they lift. */
	area: number;
	lift: number;
	/**
	 * Metres a second it jumps with, slow and fast; seconds its feet stay down.
	 */
	hop: [number, number];
	stay: [number, number];
	/** What one beat adds, metres a second, and how long it takes. */
	beat: number;
	stroke: number;
	/**
	 * Seconds of gliding there must be between two beats, slow and fast: a big
	 * wing is not in a hurry.
	 */
	rest: [number, number];
	/** Where it likes to be over the road, slow and fast. */
	high: [number, number];
	/**
	 * What is left of its lift without the feathers of the left hand, and how far
	 * it hangs to that side.
	 */
	lame: number;
	list: number;
} = {
	mass: 4.8,
	tall: 1.76,
	/**
	 * Lift is worked out for each moment below, from the wing; a key by itself
	 * does not beat, a word does.
	 */
	way: {
		...WAYS.glide,
		rise: 0.8,
		hz: 2.7,
		quiet: 0.42,
		slack: 0.85,
		beat: 0,
		stroke: 0.05,
		high: 1.9,
	},
	area: 1.55,
	lift: 1.34,
	hop: [1.45, 2.15],
	stay: [0.2, 0.085],
	beat: 1.95,
	stroke: 0.5,
	rest: [0.45, 0.8],
	high: [0.1, 0.85],
	lame: 0.7,
	list: 0.3,
};
const A = V(-0.62, 0.785, 0).normalize();
const C = A.clone().negate();
const D = V(0.785, 0.62, 0).normalize();
const ZZ = V(0, 0, 1);
/**
 * On the wing: `z` out along it, `c` back towards the tail, `d` off its upper
 * side.
 */
const W = (s: number, z: number, c: number, d = 0) =>
	V(-0.105, 1.225, 0.125 * s)
		.addScaledVector(ZZ, z * s)
		.addScaledVector(C, c)
		.addScaledVector(D, d);
const P3 = (v: THREE.Vector3): [number, number, number] => [v.x, v.y, v.z];
const ELBOW = [0.33, 0.1] as const;
const WRIST = [0.69, -0.05] as const;
const TIP = [0.88, 0.0] as const;
interface Pen {
	name: string;
	by: "arm" | "fore" | "hand";
	z: number;
	c: number;
	/**
	 * Which way it points when all is open: 0 back, a quarter turn is straight
	 * out.
	 */
	way: number;
	long: number;
	wide: number;
	n: number;
}
const PENS: Pen[] = [
	...Array.from(
		{ length: 4 },
		(_, i): Pen => ({
			name: `t${i}`,
			by: "arm",
			z: 0.07 + i * 0.075,
			c: 0.025 + i * 0.022,
			way: -0.1 + i * 0.03,
			long: 0.4 + i * 0.03,
			wide: 0.115,
			n: i,
		}),
	),
	...Array.from({ length: 9 }, (_, i): Pen => {
		const t = (i + 0.4) / 9;
		return {
			name: `s${i}`,
			by: "fore",
			z: ELBOW[0] + (WRIST[0] - ELBOW[0]) * t,
			c: ELBOW[1] + (WRIST[1] - ELBOW[1]) * t + 0.012,
			way: 0.02 + t * 0.2,
			long: 0.52 + 0.05 * Math.sin(t * 2),
			wide: 0.1,
			n: 4 + i,
		};
	}),
	...Array.from({ length: 9 }, (_, i): Pen => {
		const t = i / 8;
		return {
			name: `p${i}`,
			by: "hand",
			z: WRIST[0] + (TIP[0] - WRIST[0]) * t,
			c: WRIST[1] + (TIP[1] - WRIST[1]) * t + 0.008,
			way: 0.3 + 1.12 * Math.pow(t, 0.86),
			long: 0.6 + 0.2 * Math.sin(0.5 + t * 1.9),
			wide: 0.088 - 0.022 * t,
			n: 13 + i,
		};
	}),
];
const both = <T>(f: (s: 1 | -1, n: "R" | "L") => T[]): T[] => [
	...f(1, "R"),
	...f(-1, "L"),
];
const TAIL = 9;
const LOST = 4; // the fifth finger and beyond, on the left
const penUp = (p: Pen, n: "R" | "L") =>
	n === "L" && p.by === "hand" && Number(p.name.slice(1)) >= LOST
		? "hat"
		: `${p.by}${n}`;
const joints: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "hips", at: [0.13, 0.86, 0], up: "root" },
	{ name: "chest", at: [-0.05, 1.09, 0], up: "hips" },
	{ name: "neck", at: [-0.175, 1.3, 0], up: "chest" },
	{ name: "neck2", at: [-0.215, 1.41, 0], up: "neck" },
	{ name: "head", at: [-0.255, 1.51, 0], up: "neck2" },
	{ name: "jaw", at: [-0.31, 1.515, 0], up: "head" },
	{ name: "bag", at: [0.03, 1.0, -0.15], up: "hips" },
	{ name: "tail", at: [0.235, 0.755, 0], up: "hips" },
	...Array.from(
		{ length: TAIL },
		(_, i): Joint => ({
			name: `q${i}`,
			at: [0.245, 0.745, (i - 4) * 0.012],
			up: "tail",
		}),
	),
	...both((s, n): Joint[] => [
		{ name: `arm${n}`, at: P3(W(s, 0, 0)), up: "chest" },
		{ name: `fore${n}`, at: P3(W(s, ...ELBOW)), up: `arm${n}` },
		{ name: `hand${n}`, at: P3(W(s, ...WRIST)), up: `fore${n}` },
		{ name: `thigh${n}`, at: [0.11, 0.85, 0.08 * s], up: "hips" },
		{ name: `shin${n}`, at: [-0.06, 0.635, 0.095 * s], up: `thigh${n}` },
		{ name: `hock${n}`, at: [0.115, 0.375, 0.095 * s], up: `shin${n}` },
		{ name: `foot${n}`, at: [0.035, 0.05, 0.095 * s], up: `hock${n}` },
		{ name: `toes${n}`, at: [-0.03, 0.022, 0.095 * s], up: `foot${n}` },
	]),
	{ name: "hat", at: P3(W(-1, 0.8, -0.02)), up: "handL" },
	{ name: "bare", at: P3(W(-1, 0.8, -0.02)), up: "handL" },
	...both((s, n) =>
		PENS.map(
			(p): Joint => ({
				name: `${p.name}${n}`,
				at: P3(W(s, p.z, p.c)),
				up: penUp(p, n),
			}),
		),
	),
];
const skirt: Grid = {
	name: "skirt",
	cols: 11,
	rows: 7,
	pin: "hips",
	mass: 0.36,
	thick: 0.007,
	stiff: 0.1,
	drag: 1.1,
	at: (u, v) => {
		const a = (u - 0.5) * 4.5;
		const r = 0.158 + 0.105 * v;
		return V(
			0.115 + Math.cos(a) * r * 1.0 + 0.07 * v,
			0.925 - Math.cos(a) * 0.055 * (1 - v) - 0.6 * v,
			Math.sin(a) * (r + 0.006),
		);
	},
};
/** The short cape over the shoulders that keeps the rain off the letters. */
const cape: Grid = {
	name: "cape",
	cols: 11,
	rows: 5,
	pin: "chest",
	mass: 0.34,
	thick: 0.007,
	stiff: 0.1,
	drag: 1.0,
	at: (u, v) => {
		const a = (u - 0.5) * 3.7;
		const r = 0.128 + 0.09 * v;
		const o = V(-0.12, 1.285, 0).addScaledVector(
			V(Math.cos(a) * 0.95, Math.cos(a) * 0.34, Math.sin(a) * 1.22),
			r,
		);
		return o.addScaledVector(C, 0.19 * v);
	},
};
const grids = [skirt, cape];
const lie = (p: THREE.Vector3, n: THREE.Vector3) => {
	const f = V(0.35, -1, Math.sign(p.z) * 0.1);
	if (p.x < -0.18 && p.y > 1.46) {
		f.set(1, -0.12, Math.sign(p.z) * 0.25);
	}
	f.addScaledVector(n, -f.dot(n));
	return f.lengthSq() < 0.02 ? V(0, -1, 0) : f.normalize();
};
function make(s: Sculpt) {
	s.limbs((n) =>
		/^(arm|fore|hand)R/.test(n)
			? 1
			: /^(arm|fore|hand)L|^hat/.test(n)
				? 2
				: /^(thigh|shin|hock|foot|toes)R/.test(n)
					? 3
					: /^(thigh|shin|hock|foot|toes)L/.test(n)
						? 4
						: 0,
	);
	// ---- the bird
	s.of(M.plume, BLACK)
		.egg("hips", [0.12, 0.87, 0], [0.15, 0.125, 0.125], [0, 0, 0.9], 0.06)
		.egg("chest", [-0.055, 1.1, 0], [0.132, 0.185, 0.13], [0, 0, 0.67], 0.07)
		.rod("neck", [-0.15, 1.25, 0], [-0.215, 1.41, 0], 0.092, 0.074, 0.06)
		.rod("neck2", [-0.215, 1.41, 0], [-0.255, 1.52, 0], 0.076, 0.07, 0.05)
		.egg("head", [-0.29, 1.565, 0], [0.098, 0.076, 0.071], [0, 0, 0.1], 0.04)
		.rod("head", [-0.335, 1.56, 0], [-0.385, 1.548, 0], 0.052, 0.036, 0.03);
	s.both((k) =>
		s
			.egg(
				"head",
				[-0.352, 1.59, 0.04 * k],
				[0.044, 0.012, 0.022],
				[0.3 * k, 0.18 * k, 0.16],
				0.016,
			)
			.egg(
				"head",
				[-0.35, 1.571, 0.066 * k],
				[0.022, 0.013, 0.018],
				[0, 0, 0.1],
				0.008,
				true,
			),
	);
	s.both((k, n) => {
		const z = (v: number) => v * k;
		s.egg(
			`thigh${n}`,
			[0.065, 0.785, z(0.092)],
			[0.085, 0.15, 0.068],
			[0, 0, -0.65],
			0.05,
		)
			.rod(
				`thigh${n}`,
				[0.05, 0.78, z(0.092)],
				[-0.05, 0.645, z(0.095)],
				0.066,
				0.046,
				0.04,
			)
			.rod(
				`shin${n}`,
				[-0.055, 0.635, z(0.095)],
				[0.06, 0.46, z(0.095)],
				0.048,
				0.03,
				0.03,
			);
	});
	const a0 = s.points;
	s.skin(
		0.01,
		lie,
		(x, y, z) => 0.0014 * Math.sin(x * 70 + y * 40) * Math.sin(y * 66 + z * 50),
		0.045,
		0.05,
	);
	// hackles: the beard of a crow, and the trousers of one
	grow(s, a0, 3, 0.34, (p, n) => {
		const z = Math.abs(p.z);
		if (p.y > 1.52 || p.x < -0.34) {
			return p.x > -0.36 && p.y > 1.5
				? { long: 0.036, wide: 0.014, lift: 0.1, share: 0.5 }
				: null;
		}
		if (p.y > 1.27) {
			return {
				long: n.x < -0.3 ? 0.098 : 0.07,
				wide: 0.021,
				lift: n.x < -0.3 ? 0.34 : 0.18,
				share: 0.9,
				dir: V(n.x < -0.3 ? 0.05 : 0.45, -1, Math.sign(p.z) * 0.12),
			};
		}
		if (p.y < 0.8 && z > 0.02) {
			return {
				long: 0.082,
				wide: 0.026,
				lift: 0.22,
				share: 0.55,
				dir: V(0.35, -1, 0),
			};
		}
		return null;
	});
	// the bill: a tool, heavy, chipped, and older than the coat
	s.of(M.bone, HORN);
	s.rod("head", [-0.372, 1.563, 0], [-0.48, 1.566, 0], 0.041, 0.0345, 0.02)
		.rod("head", [-0.48, 1.566, 0], [-0.59, 1.543, 0], 0.0345, 0.02, 0.016)
		.rod("head", [-0.59, 1.543, 0], [-0.64, 1.508, 0], 0.02, 0.006, 0.014)
		.slab(
			"head",
			[-0.485, 1.494, 0],
			[0.118, 0.036, 0.08],
			[0, 0, 0.045],
			0.004,
			0.006,
			true,
		)
		.egg(
			"head",
			[-0.515, 1.53, -0.026],
			[0.01, 0.012, 0.01],
			[0, 0, 0.4],
			0.004,
			true,
		);
	s.skin(0.0056, along([1, 0.1, 0]), 0, 0.02, 0.03);
	s.rod("jaw", [-0.318, 1.515, 0], [-0.47, 1.516, 0], 0.027, 0.0195, 0.02)
		.rod("jaw", [-0.47, 1.516, 0], [-0.618, 1.5, 0], 0.0225, 0.005, 0.014)
		.slab(
			"jaw",
			[-0.48, 1.56, 0],
			[0.18, 0.03, 0.08],
			[0, 0, 0.045],
			0.004,
			0.005,
			true,
		)
		.skin(0.0056, along([1, 0, 0]), 0, 0.02, 0.03);
	s.of(M.skin, 0x5a1a1c).block(
		"jaw",
		[-0.455, 1.528, 0],
		[0.17, 0.008, 0.02],
		[0, 0, 0.04],
		0.004,
	);
	s.of(M.plume, 0x101218);
	s.both((k) => {
		for (let i = 0; i < 16; i++) {
			const a = -0.9 + (i % 8) * 0.26;
			const q = i > 7 ? 1 : 0;
			s.blade(
				"head",
				V(
					-0.352 - q * 0.012,
					1.56 + Math.sin(a) * 0.034,
					Math.cos(a) * 0.036 * k,
				),
				V(-1, 0.04 + Math.sin(a) * 0.1, 0.16 * k),
				V(0, Math.sin(a), Math.cos(a) * k),
				0.092 - q * 0.02,
				0.011,
				0.3,
			);
		}
	});
	s.both((k) => {
		const c = V(-0.3515, 1.573, 0.06 * k);
		const n = V(-0.3, 0.12, 0.94 * k).normalize();
		const disc = (
			r: number,
			lift: number,
			mat: number,
			hue: number,
			sq = 1,
		) => {
			s.of(mat, hue);
			const u = V(0, 1, 0).addScaledVector(n, -n.y).normalize();
			const w = new THREE.Vector3().crossVectors(u, n);
			s.face(
				"head",
				Array.from({ length: 14 }, (_, i) => {
					const a = (i / 14) * tau;
					return c
						.clone()
						.addScaledVector(u, Math.min(Math.sin(a) * r, r * sq))
						.addScaledVector(w, Math.cos(a) * r)
						.addScaledVector(n, lift);
				}),
				1,
				n,
			);
		};
		disc(0.0158, 0.002, M.leather, 0x060607);
		disc(0.0098, 0.0034, M.bulb, EYE, 0.3);
		disc(0.0066, 0.0044, M.leather, 0x030303, 0.42);
	});
	// shanks and feet: scales in front, four toes, claws that hold on
	s.both((k, n) => {
		const z = (v: number) => v * k;
		s.of(M.leather, SHANK)
			.rod(
				`shin${n}`,
				[0.045, 0.48, z(0.095)],
				[0.115, 0.375, z(0.095)],
				0.024,
				0.02,
				0.02,
			)
			.egg(
				`hock${n}`,
				[0.115, 0.375, z(0.095)],
				[0.024, 0.024, 0.021],
				[0, 0, 0],
				0.02,
			)
			.rod(
				`hock${n}`,
				[0.113, 0.37, z(0.095)],
				[0.036, 0.06, z(0.095)],
				0.0165,
				0.0165,
				0.02,
			)
			.egg(
				`foot${n}`,
				[0.033, 0.046, z(0.095)],
				[0.026, 0.022, 0.025],
				[0, 0, 0],
				0.02,
			);
		const T = [
			[-0.36, 0.115],
			[0.02, 0.14],
			[0.42, 0.112],
		] as const;
		for (const [a, l] of T) {
			const d = V(-Math.cos(a), 0, Math.sin(a) * k);
			const at = (t: number, y: number): [number, number, number] => [
				0.03 + d.x * l * t,
				y,
				z(0.095) + d.z * l * t,
			];
			s.rod(
				`foot${n}`,
				at(0, 0.032),
				at(0.48, 0.026),
				0.0155,
				0.013,
				0.012,
			).rod(`toes${n}`, at(0.48, 0.026), at(1, 0.017), 0.0135, 0.01, 0.008);
		}
		s.rod(
			`foot${n}`,
			[0.035, 0.034, z(0.095)],
			[0.105, 0.02, z(0.098)],
			0.0145,
			0.01,
			0.012,
		).skin(
			0.0062,
			along([0, -1, 0]),
			(x, y) =>
				y > 0.07 ? 0.0011 * Math.sin(y * 420) : 0.001 * Math.sin(x * 430),
			0.02,
			0.03,
		);
		s.of(M.bone, 0x101012);
		for (const [a, l] of T) {
			const d = V(-Math.cos(a), 0, Math.sin(a) * k);
			s.blade(
				`toes${n}`,
				V(0.03 + d.x * l * 0.97, 0.022, z(0.095) + d.z * l * 0.97),
				V(d.x, -0.5, d.z),
				V(0, 1, 0),
				0.04,
				0.014,
				0.7,
			);
		}
		s.blade(
			`foot${n}`,
			V(0.102, 0.024, z(0.098)),
			V(1, -0.52, 0),
			V(0, 1, 0),
			0.044,
			0.014,
			0.7,
		);
	});
	s.of(M.brass, BRASS).bar(
		"hockL",
		[0.0905, 0.28, -0.095],
		[0.0835, 0.25, -0.095],
		0.0225,
		0.0225,
		14,
		0.82,
	);
	// ---- the wings. Bones in sleeves, and every feather on a joint of its own
	s.both((k, n) => {
		for (const p of PENS) {
			const j = `${p.name}${n}`;
			const r = W(k, p.z, p.c, 0.004 + p.n * 0.0011);
			const d = C.clone()
				.multiplyScalar(Math.cos(p.way))
				.addScaledVector(ZZ, Math.sin(p.way) * k);
			const hold: [number, number][] = [[s.bone(j), 1]];
			const t = p.by === "hand" ? Number(p.name.slice(1)) / 8 : 0;
			const flat = D.clone();
			feather(s, hold, r, d, k > 0 ? flat : flat, p.long, p.wide, {
				mat: M.plume,
				hue: p.by === "hand" ? 0x101116 : BLACK,
				lean: k > 0 ? 0.5 - 0.24 * t : 0.5 + 0.24 * t,
				sweep: p.by === "hand" ? -0.1 * k : 0,
				droop: 0.1,
				seg: 8,
				split: (p.n * 7) % 3 ? undefined : 0.62,
				shaft: 0.0042,
				point: p.by === "hand" ? 0.75 : 0.25,
				cup: 0.1,
			});
			// two rows of coverts, lying on it
			for (const [f, w, up] of [
				[0.46, 0.92, 0.012],
				[0.25, 0.86, 0.02],
			] as const) {
				feather(
					s,
					hold,
					r.clone().addScaledVector(D, up).addScaledVector(C, -0.018),
					d,
					D,
					p.long * f,
					p.wide * w,
					{
						mat: M.plume,
						hue: f > 0.3 ? 0x15171c : 0x191b21,
						seg: 4,
						droop: 0.06,
						point: 0.15,
						cup: 0.18,
					},
				);
			}
		}
		// the thumb, which is what it lands with
		for (let i = 0; i < 3; i++) {
			feather(
				s,
				[[s.bone(`hand${n}`), 1]],
				W(k, WRIST[0] + 0.02, WRIST[1] - 0.045 - i * 0.004, 0.018 + i * 0.004),
				C.clone().multiplyScalar(0.45).addScaledVector(ZZ, k),
				D,
				0.17 - i * 0.03,
				0.036,
				{ mat: M.plume, hue: 0x15171c, seg: 4 },
			);
		}
		s.of(M.plume, BLACK)
			.rod(
				`hand${n}`,
				P3(W(k, WRIST[0] - 0.02, WRIST[1])),
				P3(W(k, ...TIP)),
				0.03,
				0.012,
				0.02,
			)
			.skin(0.01, along([0, 0, 1]), 0, 0.02, 0.04);
	});
	for (let i = 0; i < TAIL; i++) {
		const o = i - 4;
		const r = V(0.245, 0.745, o * 0.012);
		const d = V(0.6, -0.8, o * 0.075).normalize();
		for (const [l, w, u] of [
			[0.48 - Math.abs(o) * 0.012, 0.088, 0],
			[0.24, 0.08, 0.01],
		] as const) {
			feather(
				s,
				[[s.bone(`q${i}`), 1]],
				r.clone().addScaledVector(D, u + 0.01 - Math.abs(o) * 0.0028),
				d,
				D,
				l,
				w,
				{
					mat: M.plume,
					hue: BLACK,
					seg: 6,
					droop: 0.05,
					shaft: u ? 0 : 0.004,
					point: 0.12,
				},
			);
		}
	}
	// what is left where the feathers were: broken quills, and one that hangs
	s.of(M.bone, 0xcfc4ae);
	for (let i = LOST; i < 9; i++) {
		const p = PENS[13 + i];
		const d = C.clone()
			.multiplyScalar(Math.cos(p.way))
			.addScaledVector(ZZ, -Math.sin(p.way));
		const r = W(-1, p.z, p.c, 0.008);
		const l = 0.05 + ((i * 5) % 4) * 0.018;
		s.bar("bare", P3(r), P3(r.clone().addScaledVector(d, l)), 0.005, 0.0036, 6);
		s.of(M.plume, BLACK);
		s.blade(
			"bare",
			r.clone().addScaledVector(d, l * 0.5),
			d.clone().addScaledVector(D, 0.3 * ((i % 2) - 0.5)),
			D,
			0.06 + 0.03 * (i % 3),
			0.018,
			0.2,
		);
		s.of(M.bone, 0xcfc4ae);
	}
	{
		const p = PENS[18];
		feather(
			s,
			[[s.bone("bare"), 1]],
			W(-1, p.z, p.c, 0.006),
			C.clone().addScaledVector(ZZ, -0.2).addScaledVector(D, -0.35),
			D,
			0.34,
			0.05,
			{ mat: M.plume, hue: 0x101116, seg: 6, split: 0.4, droop: 0.35 },
		);
	}
	// ---- the coat: waxed cotton, cut for someone with arms
	s.of(M.wool, COAT)
		.egg("chest", [-0.05, 1.1, 0], [0.15, 0.205, 0.15], [0, 0, 0.67], 0.05)
		.egg("hips", [0.12, 0.885, 0], [0.165, 0.135, 0.146], [0, 0, 0.9], 0.07)
		.rod(
			"chest",
			[-0.105, 1.215, -0.11],
			[-0.105, 1.215, 0.11],
			0.09,
			0.09,
			0.05,
		);
	s.both((k, n) => {
		s.rod(
			`arm${n}`,
			P3(W(k, 0.0, 0)),
			P3(W(k, ELBOW[0], ELBOW[1])),
			0.08,
			0.056,
			0.04,
		).rod(
			`fore${n}`,
			P3(W(k, ELBOW[0], ELBOW[1])),
			P3(W(k, WRIST[0] - 0.035, WRIST[1] + 0.005)),
			0.056,
			0.05,
			0.02,
		);
	});
	s.slab(
		"chest",
		[-0.245, 1.17, 0],
		[0.13, 0.17, 0.04],
		[0, 0, 0.45],
		0.02,
		0.02,
		true,
	)
		.slab(
			"neck",
			[-0.225, 1.395, 0],
			[0.24, 0.075, 0.24],
			[0, 0, 0.58],
			0.02,
			0.012,
			true,
		)
		.slab(
			"hips",
			[0.1, 0.68, 0],
			[0.3, 0.1, 0.3],
			[0, 0, -0.12],
			0.02,
			0.012,
			true,
		);
	s.skin(
		0.0112,
		down,
		sum(crease(1.0, 0.06, 0.0045, 85), (_x, _y, z) => {
			const q = Math.abs(z);
			return (
				0.0042 * Math.exp(-(((q - 0.455) / 0.075) ** 2)) * Math.sin(q * 125) +
				0.0032 * Math.exp(-(((q - 0.2) / 0.05) ** 2)) * Math.sin(q * 120)
			);
		}),
		0.035,
		0.06,
	);
	s.both((k, n) => {
		s.only(`arm${n}`, `fore${n}`);
		const cuff = W(k, WRIST[0] - 0.052, WRIST[1] + 0.008);
		s.of(M.wool, 0x8a4a08);
		strip(
			s,
			ring(P3(cuff), P3(V(0, 0, k).addScaledVector(A, 0.36)), 0.18, 18),
			0.05,
			0.0075,
			{ closed: true },
		);
		s.of(M.brass, BRASS);
		stud(
			s,
			P3(cuff.clone().addScaledVector(D, 0.2)),
			P3(D.clone().negate()),
			0.0095,
			0.012,
		);
		s.of(M.wool, 0x8a4a08);
		const el = W(k, ELBOW[0], ELBOW[1] + 0.2);
		void el;
		patch(
			s,
			P3(W(k, ELBOW[0], ELBOW[1], 0.2)),
			P3(D.clone().negate()),
			[0, 0, k],
			0.08,
			0.085,
			0.005,
			0,
			5,
		);
		s.only();
	});
	// collar up round the ears, storm flap, seams, buttons that have been sewn on
	// by different people
	{
		const n = 26;
		const rows = 5;
		const id: number[][][] = [[], []];
		s.of(M.wool, COAT);
		const at = (i: number, j: number, off: number) => {
			const a = 0.62 + (i / n) * (tau - 1.24);
			const t = j / (rows - 1);
			const r = 0.112 + 0.03 * t + off;
			const c = V(-0.15, 1.262, 0).addScaledVector(
				V(-0.28, 0.96, 0),
				t * (0.15 + 0.035 * Math.sin(a * 0.5)),
			);
			return c.add(
				V(
					-Math.cos(a) * r * 0.96,
					Math.cos(a) * r * 0.42 * (1 - t * 0.5),
					Math.sin(a) * r,
				),
			);
		};
		for (const [q, off, hue] of [
			[0, 0.006, COAT],
			[1, -0.004, LINING],
		] as const) {
			for (let j = 0; j < rows; j++) {
				const r: number[] = [];
				for (let i = 0; i <= n; i++) {
					const p = at(i, j, off);
					const a = 0.62 + (i / n) * (tau - 1.24);
					const nn = V(-Math.cos(a), 0.15, Math.sin(a))
						.multiplyScalar(q ? -1 : 1)
						.normalize();
					const w: [number, number][] = [
						[s.bone("chest"), 1 - 0.18 * j],
						[s.bone("neck"), 0.18 * j],
					];
					r.push(
						s.vert(
							p,
							nn,
							w,
							V(0, -1, 0),
							0.75 + 0.25 * (j / rows),
							new THREE.Color().setHex(hue, THREE.SRGBColorSpace),
						),
					);
				}
				id[q].push(r);
			}
		}
		for (const q of [0, 1]) {
			for (let j = 0; j + 1 < rows; j++) {
				for (let i = 0; i < n; i++) {
					s.tri(id[q][j][i], id[q][j][i + 1], id[q][j + 1][i + 1]).tri(
						id[q][j][i],
						id[q][j + 1][i + 1],
						id[q][j + 1][i],
					);
				}
			}
		}
		for (let i = 0; i < n; i++) {
			s.tri(
				id[0][rows - 1][i],
				id[0][rows - 1][i + 1],
				id[1][rows - 1][i + 1],
			).tri(id[0][rows - 1][i], id[1][rows - 1][i + 1], id[1][rows - 1][i]);
		}
	}
	s.only("chest", "hips");
	s.of(M.wool, TRIM);
	for (const k of [1, -1]) {
		strip(
			s,
			line([-0.55, 1.24, 0.058 * k], [-0.25, 0.8, 0.05 * k], [1, 0.1, 0], 14),
			0.016,
			0.006,
		);
	}
	s.both((k) => {
		strip(
			s,
			line([-0.1, 1.2, 0.45 * k], [0.14, 0.84, 0.45 * k], [0, 0, -k], 14),
			0.008,
			0.003,
		);
	});
	strip(
		s,
		line([0.4, 1.3, 0], [0.5, 0.84, 0], [-1, -0.12, 0], 14),
		0.008,
		0.003,
	);
	s.of(M.wool, 0xa35a0a);
	s.both((k) =>
		patch(
			s,
			[-0.02, 1.235, 0.3 * k],
			[-0.15, -0.55, -0.85 * k],
			[-0.5, 1, 0],
			0.1,
			0.085,
			0.006,
			0.1,
			5,
		),
	);
	s.of(M.brass, BRASS);
	for (let i = 0; i < 5; i++) {
		stud(s, [-0.55, 1.165 - i * 0.07, 0.074], [1, -0.05, 0], 0.0125, 0.008, 12);
	}
	// strap, badge and bag, with the edge of a letter bordered in black
	s.of(M.leather, HIDE);
	const strap = [
		...line([-0.6, 1.24, 0.115], [-0.5, 0.96, -0.1], [1, -0.12, 0], 14),
	];
	strip(s, strap, 0.036, 0.009);
	strip(
		s,
		line([0.55, 1.31, 0.11], [0.6, 0.99, -0.12], [-1, -0.12, 0], 14),
		0.036,
		0.009,
	);
	s.of(M.brass, BRASS);
	stud(s, [-0.6, 1.125, 0.022], [1, -0.08, 0], 0.026, 0.014, 8);
	s.only();
	const B = [0.03, 0.895, -0.192] as const;
	const rb: [number, number, number] = [0.06, -0.08, 0.05];
	s.of(M.leather, HIDE)
		.slab("bag", [B[0], B[1], B[2]], [0.115, 0.078, 0.032], rb, 0.014, 0.01)
		.slab(
			"bag",
			[B[0], B[1] + 0.028, B[2] - 0.006],
			[0.121, 0.055, 0.034],
			rb,
			0.012,
			0.006,
		)
		.skin(0.0085, along([1, 0, 0]), 0, 0.02, 0.04);
	s.of(M.leather, 0x241208);
	for (const x of [-0.055, 0.055]) {
		s.only("bag");
		strip(
			s,
			line(
				[B[0] + x, B[1] + 0.082, -0.5],
				[B[0] + x, B[1] - 0.068, -0.5],
				[0, 0, 1],
				8,
			),
			0.018,
			0.005,
		);
		s.of(M.brass, BRASS);
		stud(s, [B[0] + x, B[1] - 0.03, -0.5], [0, 0, 1], 0.011, 0.009, 8);
		s.of(M.leather, 0x241208);
		s.only();
	}
	for (const [x, y, r, black] of [
		[-0.05, 0.088, 0.08, 1],
		[0.03, 0.082, -0.1, 0],
		[0.075, 0.076, 0.18, 1],
	] as const) {
		s.of(M.leather, black ? 0x0b0b0c : 0xb8ad94).block(
			"bag",
			[B[0] + x, B[1] + y, B[2] + 0.01],
			[0.098, 0.06, 0.003],
			[0.06, -0.08, r],
			0.001,
		);
		s.of(M.skin, PAPER).block(
			"bag",
			[B[0] + x, B[1] + y, B[2] + 0.01],
			[0.086, 0.048, 0.0044],
			[0.06, -0.08, r],
			0.001,
		);
	}
	for (const g of [skirt, cape]) {
		const q = g === cape;
		cloth(s, g, q ? 0xab5c09 : COAT, M.wool, {
			under: LINING,
			fine: [3, 5],
			v: [0, 0.94],
			fold: (u, v) => (q ? 0.01 : 0.016) * v * Math.sin(u * 26 + 0.4),
			tone: (u, v) =>
				1 - (q ? 0.35 : 0.55) * smooth(0.45, 1, v + 0.12 * Math.sin(u * 17)),
		});
		const cn = g.cols - 1;
		const r = g.rows - 1;
		const many = q ? 40 : 64;
		const rr = rng(q ? 8 : 4);
		for (let i = 0; i < many; i++) {
			const u = clamp((i + rr() * 1.4 - 0.2) / many, 0.004, 0.996);
			const deep = rr() ** 3;
			const c = u * cn;
			const a = Math.min(cn - 1, Math.floor(c));
			const e = g.at(u, 0.93);
			const f = g.at(u, 0.86);
			s.of(M.wool, q ? 0x7a410a : 0x62340a);
			s.blade(
				"root",
				e,
				e
					.clone()
					.sub(f)
					.normalize()
					.add(V(0, 0, (rr() - 0.5) * 0.7)),
				V(Math.cos((u - 0.5) * 4.5), 0.2, Math.sin((u - 0.5) * 4.5)),
				(q ? 0.022 : 0.03) + (q ? 0.07 : 0.17) * deep,
				0.026 + 0.045 * rr(),
				0.05,
				[
					[s.bone(`${g.name}.${a}.${r}`), 1 - (c - a)],
					[s.bone(`${g.name}.${a + 1}.${r}`), c - a],
				],
			);
		}
	}
	if (0) {
		cloth(s, skirt, COAT, M.wool, {
			under: LINING,
			fine: [3, 4],
			fold: (u, v) => 0.014 * v * Math.sin(u * 26 + 0.4),
			tone: (_u, v) => 1 - 0.18 * smooth(0.55, 1, v),
		});
	}
	if (0) {
		cloth(s, skirt, TRIM, M.wool, {
			v: [0.955, 0.985],
			fine: [3, 8],
			lift: 0.004,
			flat: true,
			fold: (u, v) => 0.014 * v * Math.sin(u * 26 + 0.4),
		});
	}
}
interface Wing {
	/** 0 shut, 1 all of it. */
	open: number;
	/** Up from level, radians. */
	up: number;
	/** Forward along the body. */
	fore?: number;
	/** Front edge down. */
	twist?: number;
	/** The hand against the arm: − folds it back. */
	wrist?: number;
	/** How spread the fingers are. */
	spread?: number;
	/** How the outer half bends against the stroke. */
	bend?: number;
}
class Crake extends PacedHero {
	/** Over the road, and how fast. These two are the whole flight. */
	get y() {
		return Math.max(0, this.over);
	}
	/** How deep the legs have gone. */
	get dip() {
		return Math.max(-0.2, Math.min(0, this.over));
	}
	vh = 0;
	private down = true;
	private since = 0;
	private open = new Lag();
	private flap = new Lag();
	private beating = 9;
	private want = 0;
	private pitchL = new Lag();
	private roll = new Lag();
	private nod = new Lag();
	private jaw = new Lag();
	private bag = new Lag();
	private feetW = { R: V(), L: V() };
	private legs = { R: V(0.02, 0.05, 0.08), L: V(0.02, 0.05, -0.08) };
	private fresh = true;
	private fan = new Lag();
	private turnTo: 1 | -1 = 1;
	private brake = 0;
	/** Seconds in the air this time, for the numbers. */
	aloft = 0;
	constructor() {
		super(crake);
		for (let i = 0; i < 5; i++) {
			this.limbs.push(
				limb(
					[0.08, 0.08, 0.06, 0.06, 0.118][i],
					[0.066, 0.066, 0.03, 0.03, 0.118][i],
				),
			);
		}
		this.soften();
		(this.flex.skirt as unknown as { limbs: unknown }).limbs = this.limbs;
	}
	get stride() {
		return this.down ? 0 : 0.25;
	}
	reset() {
		super.reset();
		this.fresh = true;
		this.vh = 0;
		this.down = true;
	}
	tap(good: boolean, ch = "", streak = 0) {
		super.tap(good, ch, streak);
		if (!good) {
			this.roll.v += 5 * this.turnTo;
			this.turnTo = -this.turnTo as 1 | -1;
		} else if (ch === " " && this.lastWord <= 5) {
			this.want = 1;
		}
	}
	hop(sec = 0.5) {
		super.hop(sec);
		this.want = 1;
	}
	private wing(n: "R" | "L", s: 1 | -1, w: Wing) {
		const p = this.p;
		const o = clamp(w.open, 0, 1.06);
		const c = 1 - o;
		const sg = (ax: THREE.Vector3, a: number, q: THREE.Quaternion) =>
			q.setFromAxisAngle(ax, a);
		const arm = c * deg(80) - (w.fore ?? 0) * o;
		const fore = c * deg(-148) + (w.fore ?? 0) * 0.3 * o;
		const hand = c * deg(150) + (w.wrist ?? 0) * o;
		const lift = mix(-1.22, w.up, smooth(0, 0.75, o));
		const b = p.b(`arm${n}`).quaternion;
		sg(A, s * lift, b)
			.multiply(sg(D, s * arm, QA))
			.multiply(sg(ZZ, -(w.twist ?? 0) * o, QA));
		sg(D, s * fore, p.b(`fore${n}`).quaternion).multiply(
			sg(A, s * (w.bend ?? 0) * 0.45 * o, QA),
		);
		sg(D, s * hand, p.b(`hand${n}`).quaternion).multiply(
			sg(A, s * (w.bend ?? 0) * 0.8 * o, QA),
		);
		const g = { arm, fore: arm + fore, hand: arm + fore + hand };
		const lame = n === "L" && this.loss > 0.01 ? this.loss : 0;
		const load = clamp(this.vh * 0.04 + 0.1, -0.1, 0.25) * o;
		for (const q of PENS) {
			const k = q.n / 21;
			const spread = (w.spread ?? 1) * o;
			const all =
				c * (q.way - 0.1 + k * 0.1) +
				(1 - c) * (q.way * (1 - spread) * 0.45 + g.arm * 0.35);
			const flutter =
				0.018 * o * Math.sin(this.t * 23 + q.n * 1.9) * smooth(2, 7, this.pace);
			const b2 = p.b(`${q.name}${n}`).quaternion;
			const lay = c * (k - 0.5) * 0.05;
			const dir = T.copy(C)
				.multiplyScalar(Math.cos(q.way))
				.addScaledVector(ZZ, Math.sin(q.way) * s);
			const ax = K.crossVectors(dir, D).normalize();
			sg(D, s * (all - g[q.by] + flutter), b2).multiply(
				sg(
					ax,
					load * (0.4 + k) + flutter * 1.5 + lay - (w.bend ?? 0) * 0.25 * k,
					QA,
				),
			);
			if (lame && q.by === "hand") {
				b2.multiply(sg(D, s * 0.25 * lame * (q.n % 2), QA));
			}
		}
	}
	/** The bird itself, once it is known how it lies. Pitch is from upright. */
	private trunk(
		x: number,
		y: number,
		pitch: number,
		roll: number,
		yaw: number,
		head: number,
		stretch = 0,
	) {
		const p = this.p;
		p.b("hips").position.set(x, y, 0);
		this.level("hips", pitch - deg(38), yaw, roll).level(
			"chest",
			pitch - deg(38) + 0.04 * Math.sin(this.t * 2),
			yaw,
			roll,
		);
		const nk = mix(deg(52), pitch, 0.42 + 0.3 * stretch);
		this.level("neck", nk - deg(20), yaw, roll * 0.5)
			.level("neck2", nk * 0.72 - deg(22) + 0.2 * stretch, yaw * 0.6, 0)
			.level("head", head + this.nod.a, 0, 0);
	}
	private leg(
		n: "R" | "L",
		z: number,
		at: THREE.Vector3,
		A2: number,
		foot: number,
		toes = 0,
	) {
		T.copy(at);
		T.y += 0.05;
		const c = Math.cos(A2);
		const s = Math.sin(A2);
		T.x += 0.08 * c - 0.325 * s;
		T.y += 0.08 * s + 0.325 * c;
		this.p.reach(
			`thigh${n}`,
			`shin${n}`,
			`hock${n}`,
			T,
			this.p.fold(`thigh${n}`, T, 0.2 * z, 1, K),
			1.05,
		);
		this.level(`hock${n}`, A2).level(`foot${n}`, foot);
		this.p.r(`toes${n}`, 0, 0, toes);
	}
	private fanTail(spread: number, pitch: number, yaw = 0) {
		this.p.r("tail", 0, yaw, pitch);
		for (let i = 0; i < TAIL; i++) {
			const o = i - 4;
			this.p.b(`q${i}`).quaternion.setFromAxisAngle(D, -o * spread * 0.14);
		}
	}
	/**
	 * The bird only chooses: how much of the wing it uses, when it beats, when it
	 * jumps. What comes of that is the body's.
	 */
	protected steer(dt: number) {
		const F = phys;
		const w = this.way;
		if (dt <= 0) {
			return;
		}
		const fast = smooth(2, 7, this.pace);
		const lame = 1 - (1 - F.lame) * this.loss;
		const up = Math.tan(this.slope);
		this.vh = w.vy - up * w.speed;
		const likes =
			mix(F.high[0], F.high[1], smooth(3.8, 6.4, this.pace)) *
			lame *
			(1 - this.climb);
		if (this.down) {
			w.is.lift = 0;
			const wait = mix(F.stay[0], F.stay[1], fast);
			if (
				(this.g > 0.35 || this.since > 8.9) &&
				this.since > wait &&
				this.away < 0.3
			) {
				w.vy =
					mix(F.hop[0], F.hop[1], fast) * (1 + 0.35 * this.climb) +
					up * w.speed;
				w.y = Math.max(w.y, this.floor(w.x, w.z) + w.is.rise + 0.002);
				this.down = false;
				this.aloft = 0;
			}
		} else {
			const use = clamp(0.62 + (likes - this.y) * 1.3 - this.vh * 0.42, 0, 1.0);
			w.is.lift = Math.max(
				1e-6,
				(0.5 * 1.2 * F.area * F.lift * lame * this.open.a * use * 1.25) /
					F.mass,
			);
			const s = this.beating / F.stroke;
			if (s > 0.3 && s < 0.8) {
				w.vy +=
					((F.beat * lame * Math.sin(((s - 0.3) / 0.5) * Math.PI) * Math.PI) /
						(2 * 0.5 * F.stroke)) *
					dt;
			}
			if (this.over <= 0 && this.vh < 0 && this.aloft > 0.05) {
				this.down = true;
				this.since = 0;
				this.place2();
			}
		}
	}
	protected run(dt: number) {
		const F = phys;
		const { g, v } = this;
		const still = 1 - g;
		const fast = smooth(2, 7, this.pace);
		const o = this.at3;
		const h = Math.min(dt, 0.1);
		this.brake +=
			(clamp(-this.ax / 16 - 0.1) - this.brake) *
			(1 - Math.exp(-dt * (this.ax < 0 ? 14 : 5)));
		// ---- the flight. Lift is speed squared; the bird only chooses how much of
		// it to use, and when to beat
		const alone = this.keyT > 1.5;
		if (
			alone &&
			!this.down &&
			g > 0.5 &&
			this.beating > 0.6 &&
			this.y < 0.35 &&
			this.vh < 0.1
		) {
			this.want = 1;
		}
		this.beating += dt;
		if (
			this.want &&
			this.y > mix(F.high[0], F.high[1], fast) * 1.25 &&
			this.vh > -0.4
		) {
			this.want = 0;
		}
		/* high enough: the word is spent on gliding */
		if (
			this.want &&
			this.beating >
				F.stroke + mix(F.rest[0], F.rest[1], fast) * (1 - 0.6 * this.climb) &&
			(!this.down || this.climb > 0.4)
		) {
			this.want = 0;
			this.beating = 0;
		}
		if (this.down && this.want && this.pace > 2) {
			this.want = 0;
			this.since = 9;
			this.beating = 0;
		}
		if (this.down) {
			this.since += h;
		} else {
			this.aloft += h;
		}
		if (this.fresh) {
			this.fresh = false;
			this.place2();
			this.open.snap(0);
			this.pitchL.snap(deg(38));
		}
		const s = this.beating / F.stroke;
		const beat =
			s < 1
				? s < 0.3
					? smooth(0, 0.3, s) * 0.95
					: mix(0.95, -0.75, smooth(0.3, 0.8, s)) *
						(s > 0.8 ? 1 - smooth(0.8, 1, s) : 1)
				: 0;
		const aired = this.down ? 0 : clamp(this.aloft * 9);
		const wantO = Math.max(
			this.brake * 1.0,
			aired * smooth(1.2, 3.6, this.pace),
			s < 1 ? 1 : 0,
			this.trip < 0.5 ? 0.8 : 0,
			this.blast * 0.6,
			this.down && g > 0.5 ? 0.42 * smooth(2.5, 6, this.pace) : 0,
		);
		this.open.step(dt, wantO, 0, 3.4, 0.62, 0, 1.05);
		this.flap.step(
			dt,
			mix(0.24, 0.26, fast) + beat + 0.35 * this.brake,
			0,
			6.5,
			0.75,
		);
		const op = this.open.a;
		const pitch = this.pitchL.step(
			dt,
			mix(
				mix(deg(34), deg(50), g),
				deg(80) - clamp(this.vh, -1.5, 1.5) * 0.16,
				op * smooth(2, 4.5, this.pace),
			) -
				this.brake * deg(62) * op +
				this.climb * deg(-12) +
				(this.trip < 0.4 ? 0.3 : 0) +
				this.dip * -1.2,
			0,
			2.6,
			0.62,
		);
		const list = this.loss * phys.list * op;
		this.roll.step(dt, this.bank * 1.8 - list, 0, 2.2, 0.38);
		this.nod.step(
			dt,
			0,
			clamp(this.ay * 0.1 + (this.down ? 0 : 0), -4, 4),
			3,
			0.4,
			-0.4,
			0.4,
		);
		const crouch = this.down
			? Math.sin(
					Math.PI *
						clamp(this.since / Math.max(0.05, mix(F.stay[0], F.stay[1], fast))),
				) *
				0.1 *
				g
			: 0;
		const look = still * this.back;
		const strut = still * 0.012 * Math.sin(this.t * 1.6);
		this.p.m("root", -this.tie.a, this.y, this.side);
		const X = mix(0.085, 0.16, op);
		this.trunk(
			X,
			0.805 -
				0.05 * g -
				crouch +
				this.dip +
				strut +
				(this.down ? this.under(X) : 0),
			pitch,
			this.roll.a,
			0.55 * look,
			mix(0.02, 0.1, op) -
				0.25 * this.brake +
				0.1 * Math.sin(this.t * 0.8) * still,
			op * smooth(3, 6, this.pace) * (1 - this.brake),
		);
		if (look > 0.01) {
			this.level("head", 0.05, 1.5 * look, 0);
		}
		for (const [m, z] of [
			["R", 1],
			["L", -1],
		] as const) {
			this.wing(m, z, {
				open: op,
				up:
					this.flap.a +
					(z > 0 ? 1 : -1) * 0.02 +
					0.1 * Math.max(0, this.vh) * -0.1,
				fore: 0.3 * this.brake - 0.16 * fast * (1 - this.brake),
				twist: beat * 0.35 * -1 - 0.55 * this.brake,
				wrist: -0.1 * fast + 0.12 * this.brake,
				spread: 0.72 + 0.35 * this.brake + 0.2 * Math.max(0, beat),
				bend: -this.flap.v * 0.045,
			});
		}
		// ---- feet: where they were put while they are down; trailing, or reaching
		// for the road, while they are not
		this.standing.length = 0;
		for (const [m, z] of [
			["R", 1],
			["L", -1],
		] as const) {
			const L = this.legs[m];
			let A2 = 0.0;
			if (this.down) {
				const w = this.feetW[m];
				const s = this.steps[m];
				if (g < 0.4) {
					/*
					 * it drifts to where the words have stopped, and its feet go after it
					 * one at a time: a crow walks
					 */
					P.set(0.055 - 0.035 * z - this.tie.a, 0, 0.082 * z)
						.applyQuaternion(this.rot)
						.add(o);
					const far = Math.hypot(w.x - P.x, w.z - P.z);
					if (
						s.u >= 1 &&
						far > 0.15 &&
						(this.steps[m === "R" ? "L" : "R"].u >= 1 || far > 0.5)
					) {
						s.u = 0;
						s.from.copy(w);
						const k = Math.min(1.35, 0.55 / far);
						s.to.set(w.x + (P.x - w.x) * k, 0, w.z + (P.z - w.z) * k);
						s.to.y = this.floor(s.to.x, s.to.z);
					}
				}
				if (s.u < 1) {
					s.u = Math.min(1, s.u + dt / 0.13);
					const q = s.u * s.u * (3 - 2 * s.u);
					w.lerpVectors(s.from, s.to, q);
					w.y += 0.07 * Math.sin(Math.PI * s.u);
					if (s.u >= 1) {
						w.copy(s.to);
					}
				}
				P.copy(w).sub(o).applyQuaternion(this.inv);
				L.lerp(P, this.since < 0.02 ? 1 : 1);
				A2 = clamp((L.x + this.tie.a - X) * 1.1 + 0.1, -0.4, 1.0);
				const far = Math.abs(L.x + this.tie.a - X) > 0.58 || v > 9.5;
				if (far) {
					this.since = 9;
				}
				/* the leg is straight: up it goes */
				this.standing.push({
					n: `foot${m}`,
					on: this.away < 0.02 && !far && s.u >= 1,
				});
				this.leg(m, z, L, A2, -this.slope, 0);
			} else {
				const reach = smooth(-0.3, -1.6, this.vh) * smooth(0.5, 0.12, this.y);
				const trail =
					op * smooth(3.5, 5.5, this.pace) * (1 - reach) * (1 - this.brake);
				P.set(
					mix(
						mix(X + 0.02, X + 0.52, trail),
						X - 0.3,
						Math.max(reach, this.brake),
					),
					mix(mix(0.16, 0.66, trail), 0.1, reach) +
						0.04 * z * Math.sin(this.t * 5) * trail,
					(0.08 - 0.02 * trail) * z,
				);
				P.y += this.y;
				P.x -= this.tie.a;
				L.lerp(P, 1 - Math.exp(-dt * mix(16, 11, trail)));
				A2 = mix(
					clamp((L.x + this.tie.a - X) * 1.1 + 0.1, -0.55, 1),
					1.75,
					trail,
				);
				this.leg(
					m,
					z,
					L,
					A2,
					mix(0.55, 2.3, trail) - 0.6 * reach,
					0.55 * (1 - reach),
				);
				this.standing.push({ n: `foot${m}`, on: false });
			}
		}
		this.fan.step(
			dt,
			0.18 + 0.55 * op + 1.0 * this.brake + 0.4 * Math.max(0, beat),
			0,
			3.5,
			0.6,
		);
		this.fanTail(
			this.fan.a,
			mix(0.15, -0.12, op) + 0.75 * this.brake - this.vh * 0.1 * op,
			clamp(-this.turn * 0.4 - this.roll.a * 0.3, -0.5, 0.5),
		);
		this.carry(dt);
	}
	private steps = {
		R: { u: 1, from: V(), to: V() },
		L: { u: 1, from: V(), to: V() },
	};
	private place2() {
		this.steps.R.u = this.steps.L.u = 1;
		const o = this.at3;
		for (const [m, z] of [
			["R", 1],
			["L", -1],
		] as const) {
			const lead =
				this.g > 0.4
					? clamp(
							this.v *
								mix(phys.stay[0], phys.stay[1], smooth(2, 7, this.pace)) *
								0.5,
							0,
							0.3,
						)
					: 0;
			P.set(
				0.055 - lead - 0.035 * z * (this.g < 0.4 ? 1 : 0.6) - this.tie.a,
				0,
				0.082 * z,
			)
				.applyQuaternion(this.rot)
				.add(o);
			P.y = this.floor(P.x, P.z);
			this.feetW[m].copy(P);
		}
	}
	private carry(dt: number) {
		const caw =
			this.trip < 0.35 ||
			(this.act_ === "cheer" && this.actT < 1.1 && this.actT % 0.45 < 0.24) ||
			(this.act_ === "notice" && this.actT < 0.5)
				? 0.55
				: 0;
		this.p.r(
			"jaw",
			0,
			0,
			this.jaw.step(
				dt,
				0.02 + 0.07 * smooth(4, 7, this.pace) + caw,
				0,
				7,
				0.6,
				0,
				0.6,
			),
		);
		const b = this.bag.step(
			dt,
			0.25 * smooth(2, 7, this.pace),
			clamp(this.ax * 0.6 - this.vh * 0.3, -30, 30),
			1.35,
			0.22,
			-0.9,
			1.1,
		);
		this.p.r("bag", 0.12 * b, 0, b);
	}
	protected odd(m: Odd, b: number, dt: number) {
		const w = Math.sin(b * tau);
		const w2 = Math.cos(b * tau);
		const t = this.t;
		const wings = (a: Wing, l: Wing = a) => {
			this.wing("R", 1, a);
			this.wing("L", -1, l);
		};
		const legs = (
			r: [number, number, number],
			l: [number, number, number],
			foot = 0.9,
			toes = 0.5,
			wide = 0.08,
		) => {
			for (const [n, z, q] of [
				["R", 1, r],
				["L", -1, l],
			] as const) {
				const h = this.place(`thigh${n}`, S1);
				P.set(h.x + q[0], h.y + q[1], wide * z);
				this.leg(n, z, P, q[2], foot + q[2] * 0.5, toes);
			}
		};
		this.carry(dt);
		switch (m) {
			case "leap": {
				const k = clamp(b);
				const up = Math.sin(Math.PI * k);
				this.trunk(0.13, 0.8, deg(58) + 0.5 * (k - 0.4), 0, 0, 0.05, up);
				const st = Math.sin(Math.min(1, k * 2.4) * Math.PI);
				wings({
					open: 0.35 + 0.65 * smooth(0, 0.3, k),
					up:
						0.75 * st +
						0.18 -
						0.3 * smooth(0.25, 0.45, k) * (1 - smooth(0.5, 0.8, k)),
					spread: 0.9,
					fore: 0.25 * k,
					bend: 0.2 - 0.4 * st,
				});
				legs(
					[
						mix(0.4, -0.34, smooth(0.35, 0.9, k)),
						mix(-0.55, -0.66, k),
						mix(1.0, -0.35, k),
					],
					[
						mix(0.32, -0.26, smooth(0.35, 0.9, k)),
						mix(-0.6, -0.7, k),
						mix(0.9, -0.3, k),
					],
					0.5,
					0.2,
				);
				this.fanTail(0.6 + 0.5 * k, 0.4 * k);
				break;
			}
			case "dive": {
				this.trunk(0.0, 1.0, deg(158), 0.1 * w2, 0, 0.95, 1);
				wings({
					open: 0.42 + 0.05 * w,
					up: 0.55,
					fore: -0.35,
					wrist: -0.3,
					spread: 0.2,
				});
				legs([0.1, 0.36, 2.9], [0.08, 0.36, 2.9], 2.6, 0.9, 0.06);
				this.fanTail(0.02, -0.05);
				break;
			}
			case "slide": {
				this.trunk(0.12, 0.62, deg(34) + 0.05 * w, 0.14 * w2, 0, 0.0);
				wings(
					{
						open: 0.85,
						up: 0.42 + 0.25 * w2,
						fore: 0.25,
						twist: -0.3,
						bend: 0.1,
					},
					{
						open: 0.85,
						up: 0.42 - 0.25 * w2,
						fore: 0.25,
						twist: -0.3,
						bend: 0.1,
					},
				);
				legs([-0.3, -0.56, -0.42], [-0.2, -0.57, -0.35], 0.0, 0.0, 0.11);
				this.fanTail(0.9, 0.55);
				break;
			}
			case "swing": {
				const a = w * 0.5;
				this.trunk(0.0, 1.18, deg(172) - a, 0, 0, 1.5 - a * 0.4, 0.3);
				wings({
					open: 0.32 + 0.22 * Math.abs(w),
					up: 0.1 + 0.3 * w,
					spread: 0.4,
				});
				legs(
					[-0.02 - a * 0.3, 0.76, 3.05],
					[0.05 - a * 0.3, 0.75, 3.05],
					1.2,
					1.1,
					0.075,
				);
				this.fanTail(0.4, 0.3 + a * 0.3);
				break;
			}
			case "swim": {
				this.trunk(0.13, 0.72, deg(88) + 0.08 * w, 0.08 * w2, 0, 0.12, 1);
				wings({
					open: 0.55 + 0.1 * w2,
					up: 0.65 * w,
					fore: -0.1 + 0.25 * w2,
					wrist: -0.35,
					bend: -0.45 * w2,
					spread: 0.3,
					twist: 0.3 * w2,
				});
				legs(
					[0.42, 0.02 + 0.06 * w, 1.9],
					[0.4, 0.02 - 0.06 * w, 1.9],
					1.5,
					0.6,
					0.06,
				);
				this.fanTail(0.2, 0.1 * w);
				break;
			}
			case "ride":
				this.trunk(0.12, 0.56 + 0.02 * w, deg(46) + 0.06 * w, 0, 0, 0.0);
				wings({ open: 0.12 + 0.16 * Math.max(0, w), up: 0.4, spread: 0.3 });
				legs([-0.05, -0.52, 0.35], [-0.02, -0.52, 0.38], 0, 0.7, 0.11);
				this.fanTail(0.35, 0.35 + 0.15 * w);
				break;
			case "balance": {
				const s = 0.14 * Math.sin(t * 1.9) + 0.07 * Math.sin(t * 3.7 + 1);
				this.trunk(0.1, 0.7, deg(48), s, 0, 0.0);
				wings(
					{ open: 0.75, up: 0.45 - s * 2.2, bend: 0.15, spread: 0.8 },
					{ open: 0.75, up: 0.45 + s * 2.2, bend: 0.15, spread: 0.8 },
				);
				legs(
					[-0.06 - 0.1 * w, -0.65 + 0.06 * Math.max(0, w2), 0.25],
					[-0.02 + 0.1 * w, -0.65 + 0.06 * Math.max(0, -w2), 0.25],
					0,
					0.8,
					0.014,
				);
				this.fanTail(0.5, 0.45, s * 1.5);
				break;
			}
			case "glide": {
				this.trunk(0.13, 0.78, deg(84) + 0.05 * w, 0.16 * w2, 0, 0.08, 1);
				wings({
					open: 1.03,
					up: 0.16 + 0.05 * w,
					fore: 0.02,
					spread: 1,
					bend: 0.28,
				});
				legs([0.44, 0.04, 2.0], [0.42, 0.04, 2.0], 1.4, 0.7, 0.06);
				this.fanTail(0.7, -0.05, 0.25 * w2);
				break;
			}
			case "break":
				this.trunk(0.14, 0.72, deg(78), 0, 0, 0.35, 1);
				wings({ open: 0.5, up: -0.5, fore: 0.9, wrist: 0.4, spread: 0.3 });
				legs([0.4, -0.44, 1.1], [-0.2, -0.5, -0.2], 0.4, 0, 0.08);
				this.fanTail(0.1, -0.1);
				break;
		}
	}
	protected soft() {}
	private L = [
		["thighR", "shinR"],
		["thighL", "shinL"],
		["shinR", "hockR"],
		["shinL", "hockL"],
		["hips", "chest"],
	] as const;
	protected tick() {
		this.L.forEach(([a, b], i) => {
			const l = this.limbs[i];
			T.setFromMatrixPosition(this.mats.get(a) as THREE.Matrix4)
				.applyQuaternion(this.rot)
				.add(this.at3);
			l.ax = T.x;
			l.ay = T.y;
			l.az = T.z;
			T.setFromMatrixPosition(this.mats.get(b) as THREE.Matrix4)
				.applyQuaternion(this.rot)
				.add(this.at3);
			l.bx = T.x;
			l.by = T.y;
			l.bz = T.z;
		});
	}
}
const T = V();
const K = V();
const P = V();
const S1 = V();
const QA = new THREE.Quaternion();
export const crake: Paced = {
	id: "crake",
	hue: COAT,
	mass: phys.mass,
	tall: phys.tall,
	way: phys.way,
	nose: 0.3,
	loses: "the feathers of the left hand",
	perch: { at: [2.45, 1.25, 0.05], turn: [0.12, Math.PI, 2.9], big: 1.5 },
	joints,
	grids,
	flex: {
		skirt: {
			hz: [2.6, 0.75],
			damp: 0.75,
			drag: 0.55,
			sub: 7,
			thick: 0.022,
			bend: 4e-3,
		},
		cape: {
			hz: [3.2, 1.1],
			damp: 0.7,
			drag: 0.6,
			sub: 6,
			thick: 0.02,
			bend: 3e-3,
		},
	},
	make,
	body: () => new Crake(),
};
