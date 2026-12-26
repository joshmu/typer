// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Mrs Holt. She was a person for eleven years, and good at it: a house, a ring,
 * a good green jacket. The faster she has to go, the less of that is left. The
 * face she wore is tied to the back of her head, and looks at whatever is
 * behind her.
 */
import * as THREE from "three";
import { limb } from "../../physics/cloth";
import { Lag } from "../../physics/lag";
import { G } from "../../physics/solver";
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
import { type Joint, M, type Sculpt } from "../sculpt";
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
import { deg, grow } from "./parts";

const COPPER = 0xad4116;
const RUST = 0x6e2410;
const CREAM = 0xeadcc2;
const SOOT = 0x17110f;
const GREEN = 0x0f3b3c;
const LINING = 0x8fb0a2;
const PEARL = 0xe9e2d2;
const GOLD = 0xc99a3a;
const CHINA = 0xf0e6d6;
const RED = 0xc4241c;
/** Quick, light, on springs. She turns by her tail and stops with her claws. */
export const phys: {
	mass: number;
	tall: number;
	way: Nature;
	/**
	 * A bound. Seconds in the air, slow and fast; road the fore and the hind pair
	 * have under them; how high she stands on her toes when she leaves and how
	 * low she lands; how far ahead of the shoulder and the hip a paw comes down,
	 * and how far behind it may be left.
	 */
	bound: {
		air: [number, number];
		fore: number;
		hind: number;
		high: number;
		low: number;
		hip: number;
		fold: number;
		ahead: [number, number];
		behind: number;
		behindF: number;
		/** As far as a fore and a hind leg go before the paw has to leave. */
		long: [number, number];
		/** Seconds between the first and the second of a pair. */
		after: number;
	};
	tail: { mass: number; hz: [number, number]; rudder: number };
} = {
	mass: 41,
	tall: 1.72,
	/**
	 * What the paws can do while they have the road. In the air she has none of
	 * it: see `AIRBORNE`.
	 */
	way: {
		...WAYS.four,
		keen: 0.85,
		slack: 1.3,
		stroke: 0,
		touch: [],
		push: 26,
		brake: 30,
	},
	bound: {
		air: [0.2, 0.34],
		fore: 0.5,
		hind: 0.64,
		high: 0.05,
		low: 0.0,
		hip: 0.655,
		fold: 0.56,
		ahead: [0.32, 0.46],
		behind: 0.56,
		behindF: 0.36,
		long: [0.66, 0.88],
		after: 0.035,
	},
	tail: { mass: 1.1, hz: [3.2, 1.5], rudder: 0.75 },
};
const both = <T>(f: (s: 1 | -1, n: "R" | "L") => T[]): T[] => [
	...f(1, "R"),
	...f(-1, "L"),
];
const joints: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "hips", at: [0.2, 0.9, 0], up: "root" },
	{ name: "waist", at: [0.08, 1.02, 0], up: "hips" },
	{ name: "chest", at: [-0.08, 1.17, 0], up: "waist" },
	{ name: "neck", at: [-0.22, 1.34, 0], up: "chest" },
	{ name: "head", at: [-0.34, 1.47, 0], up: "neck" },
	{ name: "jaw", at: [-0.405, 1.468, 0], up: "head" },
	{ name: "hat", at: [-0.225, 1.545, -0.045], up: "head" },
	{ name: "bare", at: [-0.3, 1.54, 0], up: "head" },
	...both((s, n): Joint[] => [
		{ name: `ear${n}`, at: [-0.325, 1.595, 0.056 * s], up: "head" },
		{ name: `arm${n}`, at: [-0.13, 1.25, 0.125 * s], up: "chest" },
		{ name: `fore${n}`, at: [-0.085, 0.965, 0.155 * s], up: `arm${n}` },
		{ name: `hand${n}`, at: [-0.15, 0.675, 0.155 * s], up: `fore${n}` },
		{ name: `fing${n}`, at: [-0.175, 0.58, 0.155 * s], up: `hand${n}` },
		{ name: `thigh${n}`, at: [0.2, 0.865, 0.082 * s], up: "hips" },
		{ name: `shin${n}`, at: [-0.02, 0.585, 0.098 * s], up: `thigh${n}` },
		{ name: `hock${n}`, at: [0.24, 0.335, 0.098 * s], up: `shin${n}` },
		{ name: `paw${n}`, at: [0.17, 0.06, 0.102 * s], up: `hock${n}` },
	]),
];
const tail: Grid = chain(
	"tail",
	"hips",
	[
		[0.29, 0.945, 0],
		[0.48, 0.92, 0],
		[0.72, 0.85, 0],
		[0.98, 0.78, 0],
		[1.22, 0.75, 0],
		[1.44, 0.77, 0],
	],
	{ rows: 10, mass: 1.1, thick: 0.05 },
);
const panel = (n: "R" | "L", s: 1 | -1): Grid => ({
	name: `coat${n}`,
	cols: 7,
	rows: 7,
	pin: "waist",
	mass: 0.42,
	thick: 0.007,
	stiff: 0.1,
	drag: 1.5,
	at: (u, v) => {
		const a = 0.3 + u * 2.15;
		/* from beside the tail round to the hip */
		const r = 0.112 + 0.1 * v;
		return V(
			0.1 + Math.cos(a) * r * 1.05 + 0.1 * v,
			0.985 + 0.045 * (1 - Math.cos(a)) - 0.6 * v * (1 - 0.1 * u),
			Math.sin(a) * (r + 0.012) * s,
		);
	},
});
const ribbon = (i: number): Grid => ({
	name: `rib${i}`,
	cols: 2,
	rows: 8,
	pin: "hat",
	hat: true,
	mass: 0.05,
	thick: 0.002,
	stiff: 0,
	drag: 2.4,
	at: (u, v) =>
		V(
			-0.23 + 0.06 * v + 0.3 * v * (i ? 1 : 0.8),
			1.585 - 0.4 * v * (i ? 0.8 : 1) - (u - 0.5) * 0.022,
			(i ? 0.055 : -0.085) + (i ? 0.02 : -0.03) * v,
		),
});
const grids = [tail, panel("R", 1), panel("L", -1), ribbon(0), ribbon(1)];
/** Which way hair lies, everywhere on her. */
const lie = (p: THREE.Vector3, n: THREE.Vector3) => {
	const f = V(1, -0.55, 0);
	if (p.x < -0.36) {
		f.set(1, 0.1 + (p.y - 1.49) * 2, Math.sign(p.z) * 0.5);
	} else if (p.y > 1.2) {
		f.set(0.85, -0.65, Math.sign(p.z) * 0.12);
	}
	if (p.y < 0.8) {
		f.set(0.35, -1, 0);
	}
	if (p.x > 0.27 && p.y > 0.7) {
		f.set(1, -0.25, 0);
	}
	f.addScaledVector(n, -f.dot(n));
	return f.lengthSq() < 0.02 ? V(1, 0, 0) : f.normalize();
};
function make(s: Sculpt) {
	// ---- the animal
	s.limbs((n) =>
		/^(arm|fore|hand|fing)R/.test(n)
			? 1
			: /^(arm|fore|hand|fing)L/.test(n)
				? 2
				: /^(thigh|shin|hock|paw)R/.test(n)
					? 3
					: /^(thigh|shin|hock|paw)L/.test(n)
						? 4
						: 0,
	);
	s.of(M.pelt, COPPER);
	s.egg("hips", [0.18, 0.895, 0], [0.125, 0.115, 0.112], [0, 0, 0.7], 0.06)
		.rod("hips", [0.22, 0.9, 0], [0.31, 0.945, 0], 0.075, 0.05, 0.05)
		.rod("waist", [0.14, 0.95, 0], [0.02, 1.08, 0], 0.092, 0.092, 0.05)
		.egg("chest", [-0.09, 1.19, 0], [0.105, 0.15, 0.108], [0, 0, 0.75], 0.05)
		.rod("neck", [-0.17, 1.28, 0], [-0.32, 1.455, 0], 0.078, 0.066, 0.05);
	s.both((k, n) => {
		const z = (v: number) => v * k;
		s.egg(
			`thigh${n}`,
			[0.155, 0.8, z(0.088)],
			[0.088, 0.158, 0.06],
			[0, 0, -0.62],
			0.05,
		)
			.rod(
				`thigh${n}`,
				[0.16, 0.82, z(0.09)],
				[-0.005, 0.6, z(0.098)],
				0.066,
				0.04,
				0.035,
			)
			.rod(
				`shin${n}`,
				[-0.012, 0.585, z(0.098)],
				[0.225, 0.35, z(0.098)],
				0.045,
				0.026,
				0.03,
			)
			.egg(
				`shin${n}`,
				[0.075, 0.525, z(0.098)],
				[0.04, 0.085, 0.034],
				[0, 0, 0.8],
				0.03,
			);
		s.rod(
			`arm${n}`,
			[-0.13, 1.24, z(0.118)],
			[-0.088, 0.975, z(0.153)],
			0.055,
			0.036,
			0.04,
		).rod(
			`fore${n}`,
			[-0.086, 0.965, z(0.155)],
			[-0.148, 0.69, z(0.155)],
			0.037,
			0.023,
			0.02,
		);
	});
	// skull: long, narrow, more jaw than a pet has
	s.egg("head", [-0.35, 1.53, 0], [0.09, 0.07, 0.074], [0, 0, 0.12], 0.03)
		.rod("head", [-0.4, 1.52, 0], [-0.6, 1.466, 0], 0.046, 0.0215, 0.035)
		.slab(
			"head",
			[-0.49, 1.508, 0],
			[0.095, 0.012, 0.018],
			[0, 0, 0.265],
			0.01,
			0.02,
		)
		.both((k) => {
			s.rod(
				"head",
				[-0.375, 1.498, 0.052 * k],
				[-0.5, 1.472, 0.027 * k],
				0.036,
				0.019,
				0.025,
			)
				.rod(
					"head",
					[-0.445, 1.548, 0.03 * k],
					[-0.355, 1.572, 0.052 * k],
					0.016,
					0.018,
					0.02,
				)
				.egg(
					"head",
					[-0.438, 1.523, 0.05 * k],
					[0.026, 0.011, 0.016],
					[0, 0.45 * k, 0.3],
					0.01,
					true,
				);
		});
	const pale = (p: THREE.Vector3) => {
		const x = p.x;
		const y = p.y;
		const z = Math.abs(p.z);
		if (x < -0.33 && y > 1.38) {
			const cheek =
				y < 1.497 + (x + 0.6) * 0.05 + z * 0.25 - (x > -0.4 ? 0.012 : 0);
			return cheek;
		}
		if (y > 1.1 && y < 1.5 && x < -0.05) {
			return p.x + 0.34 + (1.47 - y) * -0.92 < -0.03 - z * 0.25;
		}
		return false;
	};
	const from = s.points;
	s.skin(
		0.0108,
		lie,
		(x, y, z) => 0.0016 * Math.sin(x * 61 + y * 38) * Math.sin(y * 47 + z * 55),
		0.045,
		0.05,
	);
	const cr = new THREE.Color().setHex(CREAM, THREE.SRGBColorSpace);
	const so = new THREE.Color().setHex(SOOT, THREE.SRGBColorSpace);
	const ru = new THREE.Color().setHex(RUST, THREE.SRGBColorSpace);
	s.paint((p, n, c) => {
		const y = p.y;
		const z = Math.abs(p.z);
		if (pale(p)) {
			c.lerp(cr, 0.96);
		} else {
			c.lerp(ru, smooth(0.1, 0.9, n.y) * 0.42);
		}
		const sock =
			p.z !== 0 &&
			z > 0.05 &&
			((p.x > -0.06 &&
				y < 0.555 - Math.max(0, p.x) * 0.35 + 0.02 * Math.sin(p.x * 80) &&
				p.x > 0.0) ||
				(p.x < 0.0 &&
					y < 0.93 + 0.015 * Math.sin(p.z * 160) &&
					y > 0.5 &&
					z > 0.1 &&
					p.x > -0.24 &&
					!(y > 0.8 && p.x > -0.045)));
		if (sock) {
			c.lerp(so, 0.97);
		} else if (z > 0.045 && p.x > -0.07 && p.x < 0.3 && y < 0.9 && y > 0.4) {
			/*
			 * the stocking goes up to the hip in a point, or folded thighs are one
			 * round thing that looks like a skirt
			 */
			c.lerp(
				so,
				0.95 *
					smooth(
						0.835,
						0.775,
						y - 0.32 * (p.x - 0.06) + 0.012 * Math.sin(p.x * 90 + z * 60),
					),
			);
		}
		if (p.x < -0.4 && !pale(p)) {
			const e = Math.hypot((p.x + 0.468) * 0.9 - (1.5 - y) * 1.1, 0);
			if (e < 0.013 && z > 0.012) {
				c.lerp(so, 0.85);
			}
		}
	});
	const under = (p: THREE.Vector3) => {
		const t = (p.x - 0.13) * -0.68 + (p.y - 0.975) * 0.73;
		/* along the back, from the belt */
		const arm = Math.abs(p.z) > 0.095 && p.x < 0.0 && p.y > 0.835 && p.y < 1.34;
		const out = (p.x - 0.13) * 0.73 + (p.y - 0.975) * 0.68;
		return arm || (t > 0.0 && t < 0.42 && out > -0.075);
	};
	const gr = new THREE.Color().setHex(0x0a2a2b, THREE.SRGBColorSpace);
	{
		let i = 0;
		s.paint((p, _n, c) => {
			if (i++ >= from && under(p)) {
				c.copy(gr);
			}
		});
	}
	// ---- fur: long where an animal is thick, and always an edge
	grow(s, from, 5, 0.3, (p, n, f, r) => {
		const y = p.y;
		const x = p.x;
		const z = Math.abs(p.z);
		if (under(p) || (x < -0.42 && y > 1.4)) {
			return null;
		}
		if (x < -0.33 && y > 1.4) {
			if (z > 0.045 && y < 1.53) {
				return {
					long: 0.074,
					wide: 0.022,
					lift: 0.42,
					share: 1.1,
					dir: V(0.75, -0.42, Math.sign(p.z) * 0.8),
				};
			}
			return y > 1.5
				? { long: 0.03, wide: 0.012, lift: 0.25, share: 0.6 }
				: null;
		}
		if (y > 1.17 && x < 0.0 && z < 0.11 && !(y < 1.24 && x > -0.12)) {
			const front = n.x < -0.2;
			return {
				long: front ? 0.086 : 0.078,
				wide: 0.024,
				lift: 0.36,
				share: 0.85,
				dir: front ? V(0.05, -1, Math.sign(p.z) * 0.15) : undefined,
			};
		}
		if (y < 0.8 && y > 0.6 && n.x > 0.25 && z > 0.03 && x > 0.05) {
			return {
				long: 0.044,
				wide: 0.016,
				lift: 0.18,
				share: 0.5,
				dir: V(0.45, -0.9, 0),
			};
		}
		if (y > 0.62 && x > 0.02 && y < 1.0) {
			return { long: 0.046, wide: 0.017, lift: 0.2, share: 0.45 };
		}
		if (z > 0.09 && x < 0.02 && n.x > 0.35 && y > 0.72) {
			return {
				long: 0.05,
				wide: 0.014,
				lift: 0.22,
				share: 0.9,
				dir: V(0.5, -1, 0),
			};
		}
		return r() < 0.35
			? { long: 0.024, wide: 0.01, lift: 0.2, share: 0.45 }
			: null;
	});
	// black stockings, hocks and feet, hands that can still hold a cup
	s.both((k, n) => {
		const z = (v: number) => v * k;
		s.of(M.pelt, SOOT)
			.rod(
				`hock${n}`,
				[0.236, 0.335, z(0.098)],
				[0.178, 0.085, z(0.102)],
				0.0245,
				0.0235,
				0.02,
			)
			.rod(
				`hock${n}`,
				[0.262, 0.345, z(0.098)],
				[0.215, 0.2, z(0.1)],
				0.012,
				0.01,
				0.02,
			)
			.rod(
				`shin${n}`,
				[0.14, 0.43, z(0.098)],
				[0.236, 0.335, z(0.098)],
				0.027,
				0.024,
				0.02,
			);
		for (let t = 0; t < 4; t++) {
			const q = (t - 1.5) * 0.021;
			s.rod(
				`paw${n}`,
				[0.176, 0.05, z(0.102 + q * 0.6)],
				[0.112 + Math.abs(t - 1.5) * 0.01, 0.026, z(0.102 + q * 1.25)],
				0.021,
				0.0165,
				0.01,
			).rod(
				`paw${n}`,
				[0.112 + Math.abs(t - 1.5) * 0.01, 0.026, z(0.102 + q * 1.25)],
				[0.088 + Math.abs(t - 1.5) * 0.01, 0.02, z(0.102 + q * 1.3)],
				0.0165,
				0.013,
				0.008,
			);
		}
		s.egg(
			`paw${n}`,
			[0.178, 0.028, z(0.102)],
			[0.03, 0.026, 0.03],
			[0, 0, 0],
			0.015,
		);
		const a = s.points;
		s.skin(0.0068, down, 0, 0.022, 0.03);
		grow(s, a, 9, 0.1, (p, nn) =>
			nn.x > 0.3 && p.y > 0.1
				? { long: 0.04, wide: 0.012, lift: 0.18, dir: V(0.4, -1, 0) }
				: null,
		);
		s.of(M.bone, 0x2b2320);
		for (let t = 0; t < 4; t++) {
			const q = (t - 1.5) * 0.021;
			s.blade(
				`paw${n}`,
				V(0.084 + Math.abs(t - 1.5) * 0.01, 0.022, z(0.102 + q * 1.3)),
				V(-1, -0.42, 0),
				V(0, 1, 0),
				0.03,
				0.01,
				0.6,
			);
		}
		s.of(M.pelt, SOOT)
			.rod(
				`hand${n}`,
				[-0.148, 0.69, z(0.155)],
				[-0.156, 0.65, z(0.155)],
				0.0235,
				0.024,
				0.01,
			)
			.slab(
				`hand${n}`,
				[-0.164, 0.622, z(0.155)],
				[0.0145, 0.042, 0.03],
				[0, 0, 0.26],
				0.013,
				0.012,
			);
		const F = (b: string, q: number, i: number) => {
			const l = [0.03, 0.036, 0.034, 0.027][i];
			const p0: [number, number, number] = [-0.176, 0.582, z(0.155 + q)];
			const p1: [number, number, number] = [
				-0.186,
				0.582 - l,
				z(0.155 + q * 1.15),
			];
			const p2: [number, number, number] = [
				-0.204,
				0.582 - l * 1.86,
				z(0.155 + q * 1.2),
			];
			s.rod(b, p0, p1, 0.0105, 0.0092, 0.006).rod(
				b,
				p1,
				p2,
				0.0092,
				0.0076,
				0.004,
			);
			return p2;
		};
		const tips = [-0.026, -0.009, 0.009, 0.026].map((q, i) =>
			F(`fing${n}`, q, i),
		);
		s.rod(
			`hand${n}`,
			[-0.166, 0.64, z(0.128)],
			[-0.186, 0.596, z(0.112)],
			0.012,
			0.0095,
			0.008,
		).rod(
			`hand${n}`,
			[-0.186, 0.596, z(0.112)],
			[-0.2, 0.572, z(0.112)],
			0.0095,
			0.0075,
			0.004,
		);
		s.skin(0.0055, down, 0, 0.018, 0.028);
		s.of(M.bone, 0x2b2320);
		for (const t of [...tips, [-0.2, 0.572, z(0.112)] as const]) {
			s.blade(
				`fing${n}`,
				V(t[0] + 0.001, t[1] + 0.004, t[2]),
				V(-0.45, -1, 0),
				V(-1, 0.4, 0),
				0.03,
				0.009,
				0.6,
				[[s.bone(t[1] > 0.56 ? `hand${n}` : `fing${n}`), 1]],
			);
		}
	});
	s.of(M.brass, GOLD).bar(
		"fingL",
		[-0.1795, 0.5655, -0.1665],
		[-0.1812, 0.5595, -0.1668],
		0.0126,
		0.0126,
		14,
		0.8,
	);
	// ears: tall, thin, black behind
	s.both((k, n) => {
		const e = `ear${n}`;
		s.of(M.pelt, SOOT)
			.egg(
				e,
				[-0.318, 1.65, 0.072 * k],
				[0.022, 0.078, 0.044],
				[0.22 * k, 0.4 * k, -0.18],
				0.02,
			)
			.rod(
				e,
				[-0.312, 1.675, 0.08 * k],
				[-0.296, 1.755, 0.094 * k],
				0.03,
				0.005,
				0.03,
			)
			.egg(
				e,
				[-0.345, 1.66, 0.074 * k],
				[0.021, 0.08, 0.032],
				[0.22 * k, 0.4 * k, -0.18],
				0.012,
				true,
			);
		const a = s.points;
		s.skin(0.0058, along([0, 1, 0]), 0, 0.02, 0.03);
		const inn = new THREE.Color().setHex(0x6e4436, THREE.SRGBColorSpace);
		let i = 0;
		s.paint((p, nn, c) => {
			if (i++ >= a && nn.x < -0.35 && p.y < 1.735) {
				c.lerp(inn, 0.85);
			}
		});
		grow(s, a, 21, 0.14, (p, nn) =>
			p.y < 1.66 && nn.x < -0.1
				? {
						long: 0.036,
						wide: 0.009,
						lift: 0.1,
						dir: V(-0.1, 1, 0.3 * k),
						hue: CREAM,
					}
				: null,
		);
	});
	// jaw, teeth, nose, whiskers, and the eyes, which are not kind and not cruel
	s.of(M.pelt, CREAM)
		.rod("jaw", [-0.405, 1.462, 0], [-0.56, 1.44, 0], 0.03, 0.0125, 0.02)
		.both((k) =>
			s.rod(
				"jaw",
				[-0.392, 1.47, 0.032 * k],
				[-0.5, 1.449, 0.014 * k],
				0.02,
				0.012,
				0.02,
			),
		)
		.skin(0.006, along([1, 0.1, 0]), 0, 0.02, 0.03);
	s.of(M.leather, 0x0b0909)
		.egg("head", [-0.612, 1.472, 0], [0.017, 0.013, 0.015], [0, 0, 0.35], 0.008)
		.skin(0.0045, along([0, 1, 0]), 0, 0.02, 0.02);
	s.of(M.leather, 0x1a0d0c)
		.slab(
			"jaw",
			[-0.485, 1.4625, 0],
			[0.075, 0.003, 0.012],
			[0, 0, 0.16],
			0.002,
			0.004,
		)
		.skin(0.005, along([1, 0, 0]), 0, 0.02, 0.02);
	s.of(M.bone, 0xe8e0d0);
	s.both((k) => {
		for (const [x, l, y] of [
			[-0.578, 0.022, 1.458],
			[-0.545, 0.01, 1.462],
			[-0.52, 0.011, 1.465],
			[-0.495, 0.011, 1.468],
		] as const) {
			s.blade(
				"head",
				V(x, y, 0.0145 * k + (x + 0.578) * 0.09 * k),
				V(0.12, -1, 0),
				V(0, 0, k),
				l,
				0.007,
				0.5,
			);
		}
		for (const [x, l] of [
			[-0.553, 0.018],
			[-0.52, 0.008],
			[-0.495, 0.009],
		] as const) {
			s.blade(
				"jaw",
				V(x, 1.448 + (x + 0.553) * -0.02, 0.0105 * k),
				V(0.08, 1, 0),
				V(0, 0, k),
				l,
				0.006,
				0.5,
			);
		}
		s.of(M.hair, 0x0d0b0a);
		for (let i = 0; i < 4; i++) {
			s.blade(
				"head",
				V(-0.56 + i * 0.01, 1.466 - i * 0.004, 0.022 * k),
				V(0.35 + i * 0.12, 0.05 - i * 0.14, 1 * k),
				V(0, 1, 0),
				0.1,
				0.0022,
				0.5,
			);
		}
		s.of(M.bone, 0xe8e0d0);
	});
	s.both((k) => {
		const c = V(-0.4465, 1.5205, 0.0505 * k);
		const n = V(-0.52, 0.16, 0.84 * k).normalize();
		const t = V(-0.8, -0.3, -0.52 * k * 0.95);
		t.addScaledVector(n, -t.dot(n)).normalize();
		const u = new THREE.Vector3().crossVectors(n, t).normalize();
		if (u.y < 0) {
			u.negate();
		}
		const lens = (
			w: number,
			h: number,
			lift: number,
			mat: number,
			hue: number,
			hi = 1,
		) => {
			s.of(mat, hue);
			const p: THREE.Vector3[] = [];
			for (let i = 0; i < 12; i++) {
				const a = (i / 12) * tau;
				const X = Math.cos(a);
				const Y = Math.sin(a);
				p.push(
					c
						.clone()
						.addScaledVector(t, X * w)
						.addScaledVector(
							u,
							(Y > 0 ? Y * h * hi : Y * h) * (1 - 0.55 * X * X * Math.abs(X)),
						)
						.addScaledVector(n, lift - 0.006 * X * X),
				);
			}
			s.face("head", p, 1, n);
		};
		lens(0.026, 0.0135, 0.003, M.leather, 0x080606);
		lens(0.019, 0.0085, 0.0045, M.bulb, 0xf09a22, 0.62);
		lens(0.0024, 0.0078, 0.0058, M.leather, 0x050404, 0.62);
	});
	// ---- the tail: as big as she is
	const T = tail.at;
	const thick = (v: number) =>
		0.04 +
		0.082 *
			Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + v * 0.8)), 1.15) *
			(1 - 0.32 * smooth(0.86, 1, v));
	s.of(M.pelt, COPPER);
	for (let i = 0; i < 27; i++) {
		const v0 = i / 27;
		const v1 = (i + 1) / 27;
		const seg = (v: number) => {
			const f = v * 9;
			const a = Math.min(8, Math.floor(f));
			const k = f - a;
			return T(0, a / 9).lerp(T(0, (a + 1) / 9), k);
		};
		const a = seg(v0);
		const b = seg(v1);
		s.rod(
			`tail.0.${Math.min(9, Math.round((v0 + v1) * 4.5))}`,
			[a.x, a.y, a.z],
			[b.x, b.y, b.z],
			thick(v0),
			thick(v1),
			0.03,
		);
	}
	const ta = s.points;
	s.skin(
		0.0145,
		along([1, -0.1, 0]),
		(x, y, z) => 0.006 * Math.sin(x * 34 + Math.atan2(y - 0.8, z) * 3),
		0.075,
		0.08,
	);
	let ti = 0;
	const V01 = (x: number) => clamp((x - 0.29) / 1.15);
	s.paint((p, n, c) => {
		if (ti++ < ta) {
			return;
		}
		const v = V01(p.x) + 0.02 * Math.sin(p.z * 60 + p.y * 40);
		c.lerp(ru, smooth(0.2, 1, n.y) * 0.35 + 0.25 * smooth(0.45, 0.68, v));
		if (v > 0.7) {
			c.lerp(so, 0.92);
		}
		if (v > 0.795) {
			c.lerp(cr, 0.98);
		}
	});
	grow(s, ta, 33, 0.62, (p, n, f, r) => {
		const v = V01(p.x);
		return {
			long: 0.085 + 0.1 * Math.sin(Math.PI * Math.min(1, v * 0.95 + 0.05)),
			wide: 0.03,
			lift: 0.3 + 0.12 * r(),
			share: 0.82,
			dir: V(1, n.y * 0.25, n.z * 0.25),
		};
	});
	// ---- the person. A good jacket, let out twice, torn at the forearm; a
	// blouse; pearls
	s.of(M.satin, 0xe6dfd0)
		.egg("chest", [-0.105, 1.195, 0], [0.11, 0.155, 0.105], [0, 0, 0.75], 0.04)
		.rod("waist", [0.1, 0.985, 0], [0.0, 1.09, 0], 0.096, 0.1, 0.04)
		.skin(0.0095, down, crease(1.06, 0.06, 0.003, 90), 0.04, 0.05);
	s.of(M.wool, GREEN)
		.egg("chest", [-0.082, 1.205, 0], [0.122, 0.172, 0.126], [0, 0, 0.75], 0.05)
		.rod("waist", [0.115, 0.985, 0], [0.01, 1.085, 0], 0.108, 0.11, 0.05)
		.rod(
			"chest",
			[-0.135, 1.262, -0.105],
			[-0.135, 1.262, 0.105],
			0.066,
			0.066,
			0.05,
		)
		.rod("neck", [-0.175, 1.3, 0], [-0.205, 1.335, 0], 0.092, 0.09, 0.03);
	s.slab(
		"chest",
		[-0.33, 1.23, 0],
		[0.16, 0.22, 0.034],
		[0, 0, 0.62],
		0.02,
		0.02,
		true,
	).egg(
		"neck",
		[-0.262, 1.395, 0],
		[0.092, 0.06, 0.085],
		[0, 0, 0.8],
		0.012,
		true,
	);
	s.both((k, n) => {
		const z = (v: number) => v * k;
		s.egg(
			`arm${n}`,
			[-0.13, 1.248, z(0.128)],
			[0.064, 0.07, 0.056],
			[0.3 * k, 0, 0],
			0.04,
		)
			.rod(
				`arm${n}`,
				[-0.128, 1.23, z(0.13)],
				[-0.088, 0.985, z(0.155)],
				0.058,
				0.047,
				0.03,
			)
			.rod(
				`fore${n}`,
				[-0.086, 0.968, z(0.156)],
				[-0.12, 0.835, z(0.156)],
				0.046,
				0.04,
				0.02,
			);
	});
	s.skinSleeves(
		0.0092,
		down,
		sum(
			crease(0.97, 0.05, 0.0045, 100),
			crease(1.17, 0.05, 0.0025, 85),
			crease(1.03, 0.05, 0.003, 95),
		),
		0.035,
		0.06,
	);
	s.both((k, n) => {
		s.of(M.wool, GREEN);
		for (let i = 0; i < 15; i++) {
			const a = (i / 15) * tau;
			const p = V(
				-0.121 + Math.cos(a) * 0.04,
				0.842 + 0.01 * Math.sin(i * 2.4),
				0.156 * k + Math.sin(a) * 0.04,
			);
			s.blade(
				`fore${n}`,
				p,
				V(-0.1 + Math.cos(a) * 0.35, -1, Math.sin(a) * 0.35),
				V(Math.cos(a), 0, Math.sin(a)),
				0.03 + (0.034 * ((i * 7) % 5)) / 5,
				0.022,
				0.12,
			);
		}
	});
	s.only("chest", "waist", "hips", "neck");
	s.of(M.satin, 0x0a2526);
	s.both((k) => {
		strip(
			s,
			line(
				[-0.45, 1.335, 0.052 * k],
				[-0.16, 1.0, 0.044 * k],
				[1, -0.25, 0],
				12,
			),
			0.03,
			0.007,
		);
		strip(
			s,
			line([-0.12, 1.33, 0.4 * k], [0.1, 0.97, 0.4 * k], [0, 0, -k], 14),
			0.007,
			0.0025,
		);
	});
	strip(s, ring([0.075, 1.005, 0], [-0.63, 0.77, 0], 0.3, 30), 0.026, 0.006, {
		closed: true,
	});
	s.of(M.brass, GOLD);
	for (let i = 0; i < 4; i++) {
		for (const k of [1, -1]) {
			stud(
				s,
				[-0.42 + i * 0.062, 1.262 - i * 0.068, (0.074 - i * 0.003) * k],
				[1, -0.05, 0],
				0.0095,
				0.007,
				10,
			);
		}
	}
	s.of(M.wool, 0x184a49);
	patch(
		s,
		[0.0, 1.085, -0.4],
		[0, 0, 1],
		[0.55, 0.85, 0],
		0.085,
		0.05,
		0.006,
		0.15,
		5,
	);
	s.only();
	for (let i = 0; i < 26; i++) {
		const a = (i / 26) * tau;
		const c = V(-0.232, 1.35, 0);
		const u = V(-0.72, -0.7, 0);
		const w = V(0, 0, 1);
		const p = c
			.addScaledVector(u, Math.cos(a) * 0.088 + 0.012)
			.addScaledVector(w, Math.sin(a) * 0.084);
		s.of(M.glaze, PEARL).egg(
			"neck",
			[p.x, p.y, p.z],
			[0.0098, 0.0098, 0.0098],
			[0, 0, 0],
			0.001,
		);
	}
	s.skin(0.0052, along([0, 1, 0]), 0, 0.01, 0.02);
	// what the wind has of the jacket
	const fold = (u: number, v: number) => 0.01 * v * Math.sin(u * 13 + 0.5);
	for (const n of ["R", "L"] as const) {
		const g = grids.find((q) => q.name === `coat${n}`) as Grid;
		cloth(s, g, GREEN, M.wool, {
			under: LINING,
			fold,
			fine: [4, 4],
			v: [0, 0.93],
			tone: (u, v) => 1 - 0.25 * smooth(0.6, 1, v),
		});
	}
	for (const n of ["R", "L"] as const) {
		const g = grids.find((q) => q.name === `coat${n}`) as Grid;
		const rows = g.rows - 1;
		const nc = g.cols - 1;
		for (let i = 0; i < 24; i++) {
			const u = (i + 0.5) / 24;
			const p = g.at(u, 0.92);
			const q = g.at(u, 0.86);
			const c = u * nc;
			const a = Math.min(nc - 1, Math.floor(c));
			s.of(M.wool, GREEN);
			s.blade(
				"root",
				p,
				p
					.clone()
					.sub(q)
					.add(V(0, 0, 0.02 * Math.sin(i * 5))),
				V(1, 0.3, 0),
				0.035 + (0.055 * ((i * 5) % 7)) / 7,
				0.045,
				0.06,
				[
					[s.bone(`${g.name}.${a}.${rows}`), 1 - (c - a)],
					[s.bone(`${g.name}.${a + 1}.${rows}`), c - a],
				],
			);
		}
	}
	// ---- the face she wore
	mask(s);
	for (const i of [0, 1]) {
		cloth(s, grids[3 + i], RED, M.satin, {
			fine: [1, 4],
			tone: (_u, v) => 1 - 0.2 * v,
		});
	}
	s.of(M.satin, RED);
	s.only("head", "neck");
	// without it: a parting in the fur where the band was, and the band's end
	s.of(M.satin, 0x8d1a15);
	s.bar(
		"bare",
		[-0.3, 1.6, -0.02],
		[-0.262, 1.575, -0.055],
		0.006,
		0.003,
		6,
	).bar(
		"bare",
		[-0.262, 1.575, -0.055],
		[-0.215, 1.52, -0.062],
		0.005,
		0.002,
		6,
	);
	s.only();
}
/** A woman's face in glazed china, made to be believed across a room. */
function mask(s: Sculpt) {
	const at = V(-0.232, 1.53, -0.062);
	const n = V(0.8, 0.1, -0.6).normalize();
	const y = V(0.1, 1, 0.02);
	y.addScaledVector(n, -y.dot(n)).normalize();
	const x = new THREE.Vector3().crossVectors(y, n).normalize();
	const m = new THREE.Matrix4().makeBasis(x, y, n);
	const e = new THREE.Euler().setFromRotationMatrix(m);
	const R: [number, number, number] = [e.x, e.y, e.z];
	const P = (a: number, b: number, c: number): [number, number, number] => {
		const p = at
			.clone()
			.addScaledVector(x, a)
			.addScaledVector(y, b)
			.addScaledVector(n, c);
		return [p.x, p.y, p.z];
	};
	const h = "hat";
	const S = 1.02;
	s.of(M.glaze, CHINA)
		.egg(h, P(0, 0.01, 0), [0.07 * S, 0.092 * S, 0.052 * S], R, 0.02)
		.egg(h, P(0, -0.052, 0.012), [0.04, 0.042, 0.04], R, 0.03)
		.egg(h, P(0, 0.052, 0.026), [0.048, 0.03, 0.026], R, 0.03);
	for (const k of [1, -1]) {
		s.egg(h, P(0.036 * k, -0.018, 0.03), [0.022, 0.018, 0.016], R, 0.025).rod(
			h,
			P(0.01 * k, 0.026, 0.049),
			P(0.044 * k, 0.03, 0.038),
			0.007,
			0.006,
			0.014,
		);
	}
	s.rod(h, P(0, 0.022, 0.05), P(0, -0.018, 0.064), 0.007, 0.0095, 0.012)
		.both((k) =>
			s.egg(h, P(0.0085 * k, -0.022, 0.056), [0.0075, 0.006, 0.007], R, 0.006),
		)
		.rod(
			h,
			P(-0.012, -0.046, 0.052),
			P(0.012, -0.046, 0.052),
			0.0058,
			0.0058,
			0.008,
		)
		.rod(
			h,
			P(-0.01, -0.056, 0.05),
			P(0.01, -0.056, 0.05),
			0.0068,
			0.0068,
			0.008,
		)
		.egg(h, P(0, -0.078, 0.04), [0.016, 0.013, 0.013], R, 0.018);
	for (const k of [1, -1]) {
		s.egg(
			h,
			P(0.027 * k, 0.008, 0.055),
			[0.0155, 0.0068, 0.026],
			[R[0], R[1], R[2]],
			0.005,
			true,
		);
	}
	s.egg(h, P(0, 0.0, -0.045), [0.082, 0.115, 0.05], R, 0.004, true);
	s.skin(0.0054, along([0, 1, 0]), 0, 0.02, 0.022);
	const ray = (a: number, b: number) =>
		[P(a, b, 0.16), [-n.x, -n.y, -n.z] as [number, number, number]] as const;
	s.only(h);
	s.of(M.satin, 0x9c1f1c);
	strip(
		s,
		[-1, -0.5, 0, 0.5, 1].map((t) =>
			ray(
				t * 0.0165,
				-0.0462 - 0.003 * t * t + 0.0016 * Math.abs(Math.sin(t * 3)),
			),
		),
		0.007,
		0.0013,
	);
	strip(
		s,
		[-1, -0.5, 0, 0.5, 1].map((t) => ray(t * 0.014, -0.056 + 0.0042 * t * t)),
		0.0085,
		0.0015,
	);
	s.of(M.hair, 0x3a2018);
	for (const k of [1, -1]) {
		strip(
			s,
			[0, 0.25, 0.5, 0.75, 1].map((t) =>
				ray((0.012 + t * 0.036) * k, 0.03 + 0.0085 * Math.sin(t * 2.5)),
			),
			0.004,
			0.0011,
		);
	}
	for (const k of [1, -1]) {
		s.of(M.hair, 0x17100e);
		strip(
			s,
			[0, 0.25, 0.5, 0.75, 1].map((t) =>
				ray((0.0115 + t * 0.032) * k, 0.0125 + 0.004 * Math.sin(t * Math.PI)),
			),
			0.003,
			0.0012,
		);
	}
	// one crack, mended with gold
	s.of(M.brass, 0xd8a83c);
	strip(
		s,
		[
			ray(-0.05, 0.06),
			ray(-0.04, 0.046),
			ray(-0.043, 0.034),
			ray(-0.03, 0.02),
			ray(-0.034, -0.004),
			ray(-0.026, -0.02),
			ray(-0.03, -0.036),
		],
		0.0026,
		0.0012,
	);
	s.of(M.satin, RED);
	strip(
		s,
		[
			[P(-0.064, 0.03, 0.1), [-n.x, -n.y, -n.z]],
			ray(-0.06, 0.034),
			ray(-0.056, 0.038),
		],
		0.01,
		0.002,
	);
	s.only();
}
const REST = { hips: 45, waist: 47, chest: 39, neck: 43 };
/**
 * One bound, worked out as she leaves the ground: how long she is in the air,
 * how long each pair of paws has the road, and how fast she comes down and goes
 * up again.
 */
interface Bound {
	/** In the air. */
	tf: number;
	/** Fore paws down, hind paws down. */
	tA: number;
	tB: number;
	/** From the first paw down to the last one up. */
	Ts: number;
}
/**
 * A paw in a bound: where it was when it left, measured from its shoulder or
 * hip, and when it left and will be back on the bound's own clock.
 */
interface Swing {
	/** Where that paw was last seen, in her own space. */
	now: THREE.Vector3;
	from: THREE.Vector3;
	left: number;
	back: number;
}
const key = (x: number, k: readonly (readonly [number, number])[]) => {
	if (x <= k[0][0]) {
		return k[0][1];
	}
	for (let i = 1; i < k.length; i++) {
		if (x <= k[i][0]) {
			return mix(k[i - 1][1], k[i][1], smooth(k[i - 1][0], k[i][0], x));
		}
	}
	return k[k.length - 1][1];
};
class Holt extends PacedHero {
	private hind = { R: new Paw(), L: new Paw() };
	private fore = { R: new Paw(), L: new Paw() };
	private ph = 0;
	/** 0 a person, 1 a fox. */
	q = 0;
	private ears = { R: new Lag(), L: new Lag() };
	private jaw = new Lag();
	private nod = new Lag();
	private rudder = new Lag();
	private brake = 0;
	/**
	 * How she goes. She does not run: she jumps, and jumps again. In the air
	 * nothing can change her speed; on the ground only the paws that are down
	 * can.
	 */
	gait: "stand" | "air" | "ground" = "stand";
	private clk = 0;
	private b: Bound = { tf: 0.3, tA: 0.12, tB: 0.16, Ts: 0.25 };
	/**
	 * How fast she really goes, how high she is over where she would stand, and
	 * how fast that changes.
	 */
	u = 0;
	y = 0;
	w = 0;
	private sw = {
		hR: this.none(),
		hL: this.none(),
		fR: this.none(),
		fL: this.none(),
	};
	private bend = new Lag();
	private tip = new Lag();
	private lead: 1 | -1 = 1;
	/**
	 * How far she has to come down so that a paw that has the road can keep it.
	 */
	private sag = 0;
	private sagTo = 0;
	/**
	 * For the numbers: bounds made, seconds in the air, seconds on the ground,
	 * and the worst change of speed while nothing touched the road.
	 */
	count = { bounds: 0, air: 0, ground: 0, cheat: 0 };
	private none(): Swing {
		return { now: V(), from: V(), left: 0, back: 1 };
	}
	constructor() {
		super(holt);
		for (let i = 0; i < 6; i++) {
			this.limbs.push(
				limb(
					[0.075, 0.075, 0.04, 0.04, 0.1, 0.105][i],
					[0.045, 0.045, 0.03, 0.03, 0.1, 0.1][i],
				),
			);
		}
		this.soften();
		for (const n of ["coatR", "coatL"]) {
			(this.flex[n] as unknown as { limbs: unknown }).limbs = this.limbs;
		}
	}
	get stride() {
		return this.ph;
	}
	reset() {
		super.reset();
		this.gait = "stand";
		this.u = this.y = this.w = 0;
		for (const o of [this.hind, this.fore]) {
			o.R.reset();
			o.L.reset();
		}
	}
	/**
	 * A leg of three bones, with its paw where it is told. `A` is how far the
	 * long bone of the foot leans forward.
	 */
	private leg(
		n: "R" | "L",
		z: number,
		at: THREE.Vector3,
		A: number,
		pitch: number,
	) {
		const p = this.p;
		T.set(at.x, at.y + 0.06, at.z);
		const c = Math.cos(A);
		const s = Math.sin(A);
		T.x += 0.07 * c - 0.275 * s;
		T.y += 0.07 * s + 0.275 * c;
		p.reach(
			`thigh${n}`,
			`shin${n}`,
			`hock${n}`,
			T,
			p.fold(`thigh${n}`, T, 0.12 * z, 1, K),
			1.07,
		);
		this.level(`hock${n}`, A).level(`paw${n}`, pitch);
	}
	private armTo(
		n: "R" | "L",
		z: number,
		at: THREE.Vector3,
		B: number,
		pitch: number,
		out: number,
		give = 1.07,
	) {
		const p = this.p;
		T.copy(at);
		const c = Math.cos(B);
		const s = Math.sin(B);
		T.x += 0.025 * c - 0.095 * s;
		T.y += 0.025 * s + 0.095 * c;
		p.reach(
			`arm${n}`,
			`fore${n}`,
			`hand${n}`,
			T,
			p.fold(`arm${n}`, T, out * z, -1, K),
			give,
		);
		this.level(`hand${n}`, B).level(`fing${n}`, pitch);
	}
	private plan(u: number): Bound {
		const F = phys.bound;
		const s = Math.max(0.6, u);
		const k = smooth(1.2, 5.2, s);
		const tf = mix(F.air[0], F.air[1], k) * (1 - 0.38 * this.climb);
		const tA = clamp(F.fore / s, 0.1, 0.17) * (1 - 0.25 * this.climb);
		const tB = clamp(F.hind / s, 0.12, 0.21) * (1 - 0.25 * this.climb);
		return { tf, tA, tB, Ts: tA * 0.7 + tB };
	}
	/** The last paw leaves. */
	private launch() {
		const t = this.clk;
		const w = this.way;
		this.b = this.plan(this.u);
		this.b.tf = Math.max(0.12, (2 * this.goal) / G);
		/* she does not throw herself off the top of what she climbs */
		w.vy = clamp(Math.tan(this.slope) * this.u * 0.75, -3, 1.9) + this.goal;
		this.gait = "air";
		this.clk = 0;
		w.is = AIRBORNE;
		this.lead = -this.lead as 1 | -1;
		this.count.bounds++;
		for (const n of ["R", "L"] as const) {
			for (const [f, k, j] of [
				[this.hind[n].f, `h${n}`, `thigh${n}`],
				[this.fore[n].f, `f${n}`, `arm${n}`],
			] as const) {
				if (f.down) {
					f.down = false;
					const q = this.sw[k as "hR"];
					q.left = t;
					this.kept(f, q.from).sub(this.place(j, S0));
				}
			}
		}
		for (const q of Object.values(this.sw)) {
			q.left -= t;
		}
		this.due();
	}
	/** When each paw is wanted again. */
	private due() {
		const { tf, tA } = this.b;
		const d = phys.bound.after;
		for (const [n, z] of [
			["R", 1],
			["L", -1],
		] as const) {
			const late = z === this.lead ? 0 : d;
			this.sw[`f${n}`].back = tf + late;
			this.sw[`h${n}`].back = tf + tA * 0.7 + (d - late) * 0.8;
		}
	}
	/**
	 * First paw down (not `land`: that name is the scene's, `scene/cast.ts`):
	 * from here to the push the road has her.
	 */
	private touch() {
		this.gait = "ground";
		this.b.tf = this.clk;
		const go = this.v > 0.35;
		if (!go) {
			this.b.Ts = Math.max(this.b.Ts, 0.34);
		}
		if (this.amiss) {
			this.amiss = false;
			this.trip = 0;
			this.way.miss();
		}
		this.legs(go);
	}
	private legs(go: boolean) {
		const n = this.plan(Math.max(1.4, this.v));
		this.goal = go
			? ((G * n.tf) / 2) *
				(this.trip < 0.1 ? 0.6 : 1) *
				(this.room < 0.1 ? 0.62 : 1)
			: 0;
		Object.assign(this.sprung, phys.way, {
			hz: clamp(0.5 / this.b.Ts, 1.5, 3.4),
			quiet: go ? 0.22 : 0.8,
		});
	}
	/** From standing: down on her haunches, and off. */
	private spring() {
		this.b = this.plan(Math.max(1.6, this.v * 0.8));
		this.gait = "ground";
		this.b.tB += 0.05;
		this.b.Ts = this.b.tA * 0.7 + this.b.tB;
		this.clk = this.b.tf + this.b.tA * 0.7;
		this.legs(true);
		this.way.vy -= 0.9;
		for (const n of ["R", "L"] as const) {
			this.sw[`f${n}`].left = this.clk;
			const sh = this.place(`arm${n}`, S1);
			this.sw[`f${n}`].from.copy(this.fore[n].at).sub(sh);
			this.fore[n].f.down = false;
			this.hind[n].f.down = true;
		}
		this.due();
		for (const n of ["R", "L"] as const) {
			this.sw[`h${n}`].back = -1;
			/*
			 * her hands are off the road already, and are wanted when she comes down
			 */
			this.sw[`f${n}`].back = this.clk + this.b.tB + this.b.tf;
		}
	}
	/** A mistake in the air is only felt when she comes down. */
	private amiss = false;
	stumble() {
		if (this.trip > 0.22) {
			this.trip = 0;
			if (this.gait === "air") {
				this.amiss = true;
			} else {
				this.way.miss();
			}
		}
	}
	/**
	 * What she asks of the body that carries her: everything while a paw is down,
	 * nothing at all while none is.
	 */
	protected steer(dt: number) {
		if (dt <= 0) {
			return;
		}
		const w = this.way;
		const F = phys.bound;
		const up = Math.tan(this.slope);
		this.u = w.vx * this.head2.x + w.vz * this.head2.z;
		this.y = clamp(this.over, -0.3, 0.9);
		this.w = w.vy - up * this.u;
		if (this.away > 0.35) {
			w.is = phys.way;
			this.gait = "air";
			this.b.tf = 0.3;
			this.clk = 0.12;
			for (const n of ["R", "L"] as const) {
				for (const [f, k, m] of [
					[this.hind[n].f, `h${n}`, HIND],
					[this.fore[n].f, `f${n}`, FORE],
				] as const) {
					f.down = false;
					const q = this.sw[k as "hR"];
					q.left = 0;
					q.back = 0.3;
					q.from.set(m[0][0], m[0][1], 0);
				}
			}
			this.due();
			return;
		}
		if (this.gait === "stand") {
			if (this.v > 0.35) {
				this.spring();
			}
			this.count.ground += dt;
		} else {
			this.clk += dt;
		}
		if (this.gait === "air") {
			this.count.air += dt;
			const fall = Math.max(0, this.y - F.low);
			this.b.tf =
				this.clk +
				(this.w + Math.sqrt(Math.max(0, this.w * this.w + 2 * G * fall))) / G;
			this.due();
			if (this.count.bounds && this.clk > dt * 1.5) {
				this.count.cheat = Math.max(
					this.count.cheat,
					Math.abs(this.u - this.lastU),
				);
			}
			if ((this.w < 0 && this.y <= F.low) || this.clk > 2.5) {
				this.touch();
			} else if (this.v < 0.35 && this.w < -0.2 && this.y < 0.1) {
				this.b.tf = this.clk;
				for (const n of ["R", "L"] as const) {
					this.sw[`f${n}`].back = this.clk + 0.045;
				}
				this.touch();
			}
		} else if (this.gait === "ground") {
			this.count.ground += dt;
			const k =
				this.v > 0.35
					? smooth(0.45, 0.95, (this.clk - this.b.tf) / this.b.Ts)
					: 0;
			w.vy +=
				(clamp(up * this.u * 0.75, -3, 1.9) + this.goal - w.vy) *
				(1 - Math.exp(-dt * 34 * k));
		}
		w.is =
			this.gait === "air"
				? AIRBORNE
				: this.gait === "ground"
					? this.sprung
					: phys.way;
		this.lastU = this.u;
	}
	private lastU = 0;
	/** Upwards, metres a second, when the hind paws let go. */
	private goal = 0;
	/** Her legs as a spring that gives her back when it is time to go. */
	private sprung: Nature = { ...phys.way };
	protected aim(o: { x: number; y: number; z: number; v: number }) {
		super.aim(o);
		const w = this.way;
		if (this.v > 0.35) {
			o.v = Math.max(0.7, mix(this.v, this.pace, 0.65));
		} else {
			o.v = 0;
			/* nobody is typing: she stops where she is, and waits */
			if (
				Math.abs(this.tie.a) < 1.0 &&
				this.tie.a < this.room - this.who.nose + 0.2
			) {
				o.x = w.x;
				o.z = w.z;
				o.y = this.floor(w.x, w.z);
			}
		}
	}
	/**
	 * A paw on its way: from where it left, in under her, out in front, down.
	 * `K5` is its middle, measured from the joint it hangs from.
	 */
	private fly(
		sw: Swing,
		joint: THREE.Vector3,
		mid: readonly (readonly [number, number])[],
		x: number,
		z: number,
		out: THREE.Vector3,
	) {
		const r = clamp((this.clk - sw.left) / Math.max(0.05, sw.back - sw.left));
		const ex = x;
		const ey = this.under(joint.x + x) - joint.y;
		const X = [sw.from.x, mid[0][0], mid[1][0], mid[2][0], ex];
		const Y = [sw.from.y, mid[0][1], mid[1][1], mid[2][1], ey];
		const f = r * 4;
		const i = Math.min(3, Math.floor(f));
		const t = f - i;
		const cr = (a: number[]) => {
			const b = a[i];
			const c = a[i + 1];
			const p = a[i - 1] ?? b;
			const n = a[i + 2] ?? c;
			return (
				0.5 *
				(2 * b +
					(c - p) * t +
					(2 * p - 5 * b + 4 * c - n) * t * t +
					(3 * b - p - 3 * c + n) * t * t * t)
			);
		};
		out.set(
			joint.x + cr(X),
			joint.y + cr(Y),
			mix(sw.from.z + joint.z, z, smooth(0, 0.8, r)),
		);
		const fl = this.under(out.x) + 0.01;
		if (out.y < fl) {
			out.y = fl;
		}
		return r;
	}
	/**
	 * No further from its joint than the leg is long, or it would come down where
	 * it cannot stay.
	 */
	private within(at: THREE.Vector3, joint: THREE.Vector3, long: number) {
		const y = at.y - joint.y;
		const z = at.z - joint.z;
		const most = Math.sqrt(Math.max(0.0025, long * long - y * y - z * z));
		at.x = joint.x + clamp(at.x - joint.x, -most, most);
	}
	private put(f: Paw["f"], at: THREE.Vector3) {
		P.copy(at).applyQuaternion(this.rot).add(this.at3);
		f.x = P.x;
		f.z = P.z;
		f.y = this.floor(P.x, P.z);
		f.down = true;
		f.hold = -1;
		f.age = 0;
	}
	/**
	 * Where it was put is where it is, height and all: the road may bend under
	 * her, the paw does not.
	 */
	private kept(f: Paw["f"], out: THREE.Vector3) {
		return out.set(f.x, f.y, f.z).sub(this.at3).applyQuaternion(this.inv);
	}
	protected run(dt: number) {
		const { p, g, v } = this;
		const F = phys;
		const B = F.bound;
		const still = 1 - g;
		const cl = this.climb;
		const free = this.away > 0.35;
		const go = this.gait !== "stand";
		const { tf, tA, tB, Ts } = this.b;
		const want = go ? 1 - 0.34 * cl : this.gone ? 0.88 : 0.06;
		this.q += (want - this.q) * (1 - Math.exp(-dt * (go ? 8.5 : 3.6)));
		const q = this.q;
		const up = 1 - q;
		const air = this.gait === "air";
		const s = clamp(this.clk / tf);
		const r = clamp((this.clk - tf) / Ts);
		const hT = (tA * 0.7) / Ts;
		this.ph = go ? this.clk / (tf + Ts) : 0;
		this.sag +=
			(Math.min(0.22, this.sagTo) - this.sag) *
			(1 - Math.exp(-dt * (this.sagTo > this.sag ? 45 : 7)));
		this.sagTo = 0;
		const strong = go ? 0.55 + 0.45 * smooth(1.5, 5, this.u) : 0;
		const braking =
			this.gait === "ground" && this.u > v + 0.6 ? clamp((this.u - v) / 3) : 0;
		this.brake += (braking - this.brake) * (1 - Math.exp(-dt * 16));
		const br = this.brake * q;
		const trip =
			!this.amiss && this.trip < 0.55
				? Math.sin(Math.PI * Math.sqrt(clamp(this.trip / 0.55)))
				: 0;
		// folded as the hind feet come past the fore, flung open as they leave
		const f = this.bend.step(
			dt,
			(go
				? air
					? key(s, [
							[0, -1],
							[0.4, -0.85],
							[1, -0.3],
						])
					: key(r, [
							[0, -0.3],
							[hT, 0.85],
							[hT + 0.22, 1],
							[1, -1],
						])
				: 0) *
				strong *
				(1 - 0.35 * cl),
			0,
			9,
			0.85,
			-1.3,
			1.3,
		);
		const P1 = this.tip.step(
			dt,
			(go
				? air
					? key(s, [
							[0, -0.34],
							[0.55, -0.02],
							[1, 0.26],
						])
					: key(r, [
							[0, 0.26],
							[hT, 0.02],
							[hT + 0.25, -0.06],
							[1, -0.34],
						])
				: 0) *
				strong *
				(1 - 0.6 * cl) +
				this.way.pitch * 0.5,
			0,
			9,
			0.85,
			-0.6,
			0.6,
		);
		const fold = B.fold;
		const idle = Math.sin(this.t * 1.7) * still;
		this.nod.step(
			dt,
			0,
			clamp(
				(this.ay + (this.gait === "ground" ? 9 : -7) * strong) * 0.06,
				-4,
				4,
			),
			2.4,
			0.4,
			-0.4,
			0.4,
		);
		const lookBack = still * this.back * (go ? 0 : 1);
		const blow = this.blast;
		const hipX = mix(0.045, 0.265, q) + 0.05 * f;
		const hipY =
			mix(0.875 - 0.03 * still, B.hip, q) +
			this.y +
			P1 * 0.22 -
			0.035 * Math.max(0, f) * q -
			0.06 * br -
			0.04 * cl -
			this.sag -
			0.08 * trip * q;
		const ox = -this.tie.a;
		p.m("root", ox, 0, this.side);
		p.r(
			"root",
			this.bank * mix(0.7, 1.0, q) + this.rudder.a * 0.05 + this.way.roll * 0.7,
			0,
			0,
		);
		const sl = this.slope * q;
		const pitch = (n: keyof typeof REST, two2: number, four2: number) =>
			deg(mix(two2, four2, q) - REST[n]);
		const lean = 34 * cl * up + 8 * blow + 12 * trip * up;
		p.b("hips").position.set(hipX, hipY + this.under(ox + hipX), 0);
		this.level(
			"hips",
			pitch("hips", 6 + lean, 84) - fold * f + P1 - sl + 0.12 * br,
			0,
			0,
		)
			.level("waist", pitch("waist", 8 + lean, 90) + P1 - sl + 0.06 * br, 0, 0)
			.level(
				"chest",
				pitch("chest", 12 + lean * 1.1, 92) +
					fold * 0.8 * f +
					P1 -
					sl -
					0.1 * br +
					0.4 * trip * q +
					0.02 * idle,
				0.25 * lookBack,
				0.18 * trip * q,
			);
		const chin = this.nod.a;
		this.level(
			"neck",
			pitch("neck", 20 + lean * 0.6, 60) +
				0.16 * fold * f +
				P1 * 0.45 -
				sl * 0.7 +
				chin * 0.5 +
				0.45 * trip,
			0.55 * lookBack,
			0,
		).level(
			"head",
			deg(mix(-2, 7, q)) +
				0.05 * f -
				sl * 0.6 +
				chin +
				0.05 * idle +
				0.45 * trip +
				0.1 * cl,
			0.95 * lookBack + 0.03 * Math.sin(this.t * 0.9) * still,
			this.bank * -0.6,
		);
		const reachF = Math.min(B.ahead[0], this.u * tA * 0.55 + 0.05);
		const reachH = Math.min(B.ahead[1], this.u * tB * 0.55 + 0.06);
		this.standing.length = 0;
		let gone = 0;
		this.four +=
			((go ? smooth(0.05, 0.5, q) : smooth(0.3, 0.72, q)) - this.four) *
			(1 - Math.exp(-dt * 20));
		for (const [n, z] of [
			["R", 1],
			["L", -1],
		] as const) {
			const first = z === this.lead ? 0 : 1;
			const hf = this.hind[n];
			const ff = this.fore[n];
			const hj = this.place(`thigh${n}`, S0);
			const aj = this.place(`arm${n}`, S1);
			let ha = 0;
			let fa = 0;
			const lastH =
				this.gait === "ground" &&
				this.clk > tf + Ts - 0.03 * (1 - first) &&
				this.clk > tf + tA * 0.7 + 0.06;
			if (!go) {
				hf.step(
					this,
					dt,
					0,
					1,
					1,
					ox + hipX + 0.06 * z - 0.02,
					0.095 * z,
					0.1,
					true,
				);
				if (q > 0.5) {
					ff.step(this, dt, 0, 1, 1, aj.x - 0.02, 0.065 * z, 0.1, true);
				}
				H1.copy(hf.at);
				A1.copy(ff.at);
				ha = hf.f.down ? 0 : Math.sin(Math.PI * hf.f.u);
				fa = ff.f.down ? 0 : Math.sin(Math.PI * ff.f.u);
			} else {
				const sh = this.sw[`h${n}`];
				const sf = this.sw[`f${n}`];
				if (hf.f.down) {
					this.kept(hf.f, H1);
					const rel = H1.x - hj.x;
					if (
						this.gait === "ground" &&
						(lastH ||
							rel > B.behind ||
							(rel > 0.1 && H1.distanceTo(hj) > B.long[1]))
					) {
						hf.f.down = false;
						sh.left = this.clk;
						sh.back = this.clk + tf + tA * 0.7;
						sh.from.copy(H1).sub(hj);
					}
				} else {
					const k = this.fly(sh, hj, HIND, -reachH + 0.1 * first, 0.07 * z, H1);
					ha = Math.sin(Math.PI * k);
					if (k >= 1 && this.gait === "ground") {
						this.within(H1, hj, B.long[1] - 0.1);
						this.put(hf.f, H1);
						this.kept(hf.f, H1);
						hf.hit = true;
						ha = 0;
					}
				}
				if (ff.f.down) {
					this.kept(ff.f, A1);
					const rel = A1.x - aj.x;
					if (
						(this.gait === "ground" &&
							this.clk > tf + tA + first * B.after &&
							this.clk > sf.back + 0.05) ||
						rel > B.behindF ||
						(rel > 0.05 && A1.distanceTo(aj) > B.long[0])
					) {
						ff.f.down = false;
						sf.left = this.clk;
						sf.back = this.clk + tB + tf;
						sf.from.copy(A1).sub(aj);
					}
				} else {
					const k = this.fly(
						sf,
						aj,
						FORE,
						-reachF - 0.08 * first,
						0.062 * z,
						A1,
					);
					fa = Math.sin(Math.PI * k);
					if (k >= 1 && this.gait === "ground" && r < 0.7) {
						this.within(A1, aj, B.long[0] - 0.1);
						this.put(ff.f, A1);
						this.kept(ff.f, A1);
						ff.hit = true;
						fa = 0;
					}
				}
				if (this.gait === "ground" && !hf.f.down && sh.left >= tf) {
					gone++;
				}
			}
			if (!hf.f.down) {
				this.clear(H1);
			}
			if (!ff.f.down && this.four > 0.5) {
				this.clear(A1);
			}
			this.sw[`h${n}`].now.copy(H1);
			this.sw[`f${n}`].now.copy(A1);
			const rel = H1.x - hj.x;
			const A =
				clamp(mix(0.16, 0.1, q) + rel * mix(0.9, 1.25, q), -0.45, 1.15) +
				ha *
					(mix(0.25, 0.65, q) * smooth(-0.05, 0.3, rel) -
						0.42 * q * smooth(0.1, -0.15, rel));
			const legA = A;
			this.leg(
				n,
				z,
				H1,
				A,
				-this.slope * (1 - ha) + ha * 1.05 + Math.max(0, rel - 0.25) * 0.9,
			);
			if (
				go &&
				hf.f.down &&
				this.gait === "ground" &&
				rel > 0.12 &&
				T.distanceTo(hj) > 0.765
			) {
				hf.f.down = false;
				const sh = this.sw[`h${n}`];
				sh.left = this.clk;
				sh.back = this.clk + tf + tA * 0.7;
				sh.from.copy(H1).sub(hj);
			} else if (go && hf.f.down) {
				const over = T.distanceTo(hj) - 0.75;
				if (over > 0) {
					this.sagTo = Math.max(this.sagTo, this.sag + over * 1.5);
				} else if (over > -0.03) {
					this.sagTo = Math.max(this.sagTo, this.sag);
				}
			}
			void legA;
			this.standing.push({
				n: `paw${n}`,
				on: hf.f.down && !free && this.away < 0.02,
			});
			const down = this.four;
			HAND.set(aj.x - 0.17, aj.y - 0.42, 0.045 * z);
			if (lookBack > 0) {
				HAND.y -= 0.08 * lookBack;
			}
			const rl = A1.x - aj.x;
			P.set(A1.x, A1.y + 0.03, A1.z);
			const X = HAND.lerp(P, this.four);
			const Bt = mix(
				-0.3,
				clamp(-0.02 + rl * 0.9, -0.45, 0.8) + fa * 0.75,
				down,
			);
			this.armTo(
				n,
				z,
				X,
				Bt,
				mix(
					-0.45,
					-1.25 -
						this.slope * (1 - fa) +
						fa * 1.35 +
						Math.max(0, rl - 0.2) * 0.8,
					down,
				),
				0.25 + 0.2 * up,
			);
			if (go && ff.f.down && rl > 0.05 && T.distanceTo(aj) > 0.622) {
				ff.f.down = false;
				const sf = this.sw[`f${n}`];
				sf.left = this.clk;
				sf.back = this.clk + tB + tf;
				sf.from.copy(A1).sub(aj);
			} else if (go && ff.f.down) {
				const over = T.distanceTo(aj) - 0.61;
				if (over > 0) {
					this.sagTo = Math.max(this.sagTo, this.sag + over * 1.5);
				} else if (over > -0.03) {
					this.sagTo = Math.max(this.sagTo, this.sag);
				}
			}
			this.standing.push({
				n: `fing${n}`,
				on: ff.f.down && (go || q > 0.8) && !free && this.away < 0.02,
			});
		}
		if (this.gait === "ground" && (this.clk >= tf + Ts || gone === 2)) {
			if (v > 0.35) {
				this.launch();
			} else {
				this.gait = "stand";
				this.w = 0;
				this.settle_();
			}
		}
		this.head3(dt, q);
	}
	/**
	 * She comes to a stand with paws still in the air: they go down from where
	 * they are.
	 */
	private settle_() {
		for (const n of ["R", "L"] as const) {
			for (const [f, k] of [
				[this.hind[n].f, `h${n}`],
				[this.fore[n].f, `f${n}`],
			] as const) {
				if (!f.down) {
					P.copy(this.sw[k as "hR"].now)
						.applyQuaternion(this.rot)
						.add(this.at3);
					f.x = f.fx = f.tx = P.x;
					f.y = f.fy = P.y;
					f.z = f.fz = f.tz = P.z;
					f.u = 0;
					f.T = 0.2;
					f.high = 0.03;
					f.hold = -1;
				}
			}
		}
	}
	/** How much her hands are paws, and on the road: 0 to 1. */
	private four = 0;
	private head3(dt: number, q: number) {
		const { p } = this;
		const pant = 0.04 + 0.05 * Math.sin(this.t * 17) * this.g;
		const snarl =
			this.trip < 0.4 || (this.act_ === "notice" && this.actT < 0.8) ? 0.42 : 0;
		p.r(
			"jaw",
			0,
			0,
			this.jaw.step(
				dt,
				0.02 + 0.13 * smooth(4, 7.5, this.pace) + pant * q + snarl,
				clamp(this.ay * 0.6, -14, 14),
				5,
				0.4,
				0,
				0.7,
			),
		);
		for (const [n, z] of [
			["R", 1],
			["L", -1],
		] as const) {
			const flick =
				Math.max(0, Math.sin(this.t * (n === "R" ? 0.71 : 0.93) + z)) ** 24;
			const e = this.ears[n].step(
				dt,
				0.95 * smooth(2, 6.5, this.pace) +
					0.5 * this.back * (1 - this.g) +
					0.5 * this.blast +
					0.35 * flick,
				this.ax * 0.5 + this.ay * 0.25,
				4.5,
				0.3,
				-0.35,
				1.25,
			);
			p.r(`ear${n}`, 0.25 * z * e, -0.55 * z * e, -e);
		}
	}
	protected odd(m: Odd, b: number, dt: number) {
		const { p, t } = this;
		const w = Math.sin(b * tau);
		const w2 = Math.cos(b * tau);
		const spine = (
			h: number,
			wa: number,
			c: number,
			n: number,
			hd: number,
			y: number,
			x = 0.2,
			roll = 0,
			yaw = 0,
		) => {
			p.b("hips").position.set(x, y, 0);
			p.r("root", roll, yaw, 0);
			this.level("hips", deg(h - 45), yaw, roll)
				.level("waist", deg(wa - 47), yaw, roll)
				.level("chest", deg(c - 39), yaw, roll)
				.level("neck", deg(n - 43), yaw * 0.5, roll * 0.5)
				.level("head", deg(hd), 0, 0);
		};
		const legs = (
			r: [number, number, number],
			l: [number, number, number],
			zr = 0.09,
		) => {
			for (const [n, z, q] of [
				["R", 1, r],
				["L", -1, l],
			] as const) {
				const h = this.place(`thigh${n}`, S1);
				T2.set(h.x + q[0], h.y + q[1], zr * z + this.root0);
				this.leg(n, z, T2, q[2], q[2] * 0.7 + 0.5);
			}
		};
		const arms = (
			r: [number, number, number],
			l: [number, number, number],
			zr = 0.13,
		) => {
			for (const [n, z, q] of [
				["R", 1, r],
				["L", -1, l],
			] as const) {
				const h = this.place(`arm${n}`, S1);
				T2.set(h.x + q[0], h.y + q[1], h.z + (zr - 0.125) * z);
				this.armTo(n, z, T2, q[2], q[2] - 0.35, 0.3);
			}
		};
		switch (m) {
			case "leap": {
				const k = clamp(b);
				const op =
					Math.sin(Math.PI * smooth(0, 0.55, k)) * 0.6 +
					0.55 * (1 - smooth(0.5, 1, k));
				const ti = mix(-0.35, 0.4, k);
				spine(
					80 - 20 * op + ti * 57,
					86 + ti * 57,
					92 + 6 * op + ti * 57,
					62 + ti * 30,
					4,
					0.72,
				);
				arms(
					[-0.48 * op - 0.12, -0.22 - 0.3 * k, -1.0 + 0.7 * k],
					[-0.4 * op - 0.12, -0.27 - 0.3 * k, -0.9 + 0.7 * k],
					0.09,
				);
				legs(
					[0.74 * op + 0.02, -0.52 + 0.16 * op, 1.15 * op + 0.1],
					[0.64 * op - 0.02, -0.56 + 0.16 * op, 1.05 * op + 0.1],
					0.075,
				);
				break;
			}
			case "dive":
				spine(152 + 5 * w, 156, 160 - 4 * w, 140, 38, 1.05, 0.0, 0.06 * w2);
				arms([-0.18, -0.48, 0.25], [-0.1, -0.52, 0.3], 0.1);
				legs([0.12, 0.52 + 0.04 * w, 2.4], [0.02, 0.48 - 0.04 * w, 2.3], 0.08);
				break;
			case "slide": {
				spine(10, 16, 34, 48, 6, 0.26 + 0.012 * w, 0.26, 0.1 * w2, 0.1);
				arms([-0.38, -0.12, -0.9], [0.26, -0.44, 0.5], 0.2);
				legs([-0.86, -0.1, -0.95], [-0.66, -0.16, -0.55], 0.12);
				break;
			}
			case "swing": {
				const q = w * 0.55;
				spine(-6 - q * 30, 2 - q * 34, 8 - q * 36, 18, -6, 0.8, 0.1);
				arms([-0.1 + q * 0.1, 0.62, 3.0], [-0.02 + q * 0.1, 0.6, 3.0], 0.09);
				legs([0.2 - q * 0.45, -0.62, 0.9], [0.05 - q * 0.55, -0.66, 0.8], 0.07);
				break;
			}
			case "swim": {
				spine(86 + 7 * w, 90, 94 - 7 * w, 66, -14, 0.6, 0.22, 0.1 * w2);
				arms(
					[-0.22 - 0.2 * w, -0.36 + 0.14 * w2, -0.3],
					[-0.22 + 0.2 * w, -0.36 - 0.14 * w2, -0.3],
					0.12,
				);
				legs(
					[0.34 + 0.22 * w, -0.62 + 0.08 * w2, 0.9],
					[0.34 - 0.22 * w, -0.62 - 0.08 * w2, 0.9],
					0.09,
				);
				break;
			}
			case "ride":
				spine(38 + 5 * w, 44 + 4 * w, 52, 40, 4, 0.52 + 0.03 * w, 0.18);
				arms([-0.24, -0.34, -0.2], [-0.2, -0.36, -0.2], 0.12);
				legs([-0.12, -0.3, 0.3], [-0.12, -0.3, 0.3], 0.16);
				break;
			case "balance": {
				const s = 0.1 * Math.sin(t * 1.9) + 0.05 * Math.sin(t * 3.7 + 1);
				spine(82, 88, 92, 62, 14, 0.6, 0.24, s);
				const c = b * tau;
				arms(
					[
						-0.05 - 0.2 * Math.cos(c),
						-0.55 + 0.12 * Math.max(0, Math.sin(c)),
						0,
					],
					[
						-0.05 + 0.2 * Math.cos(c),
						-0.55 + 0.12 * Math.max(0, -Math.sin(c)),
						0,
					],
					0.025,
				);
				legs(
					[
						0.06 + 0.22 * Math.cos(c),
						-0.6 + 0.1 * Math.max(0, -Math.sin(c)),
						0.3,
					],
					[
						0.06 - 0.22 * Math.cos(c),
						-0.6 + 0.1 * Math.max(0, Math.sin(c)),
						0.3,
					],
					0.02,
				);
				break;
			}
			case "glide":
				spine(78, 84, 88 + 3 * w, 58, 2, 0.8, 0.22, 0.1 * w2);
				arms([-0.34, -0.06, -1.4], [-0.34, -0.06, -1.4], 0.42);
				legs([0.3, -0.24, 1.3], [0.3, -0.24, 1.3], 0.34);
				break;
			case "break":
				spine(70, 82, 96, 92, 26, 0.62, 0.18);
				arms([-0.4, -0.1, -0.9], [-0.3, -0.16, -0.8], 0.1);
				legs([0.66, -0.46, 1.0], [0.3, -0.62, 0.5], 0.08);
				break;
		}
		this.head3(dt, m === "dive" || m === "leap" ? 0.4 : 0.8);
	}
	private root0 = 0;
	protected soft(dt: number) {
		// the tail steers: against the turn, against the roll, and down hard when
		// she stops
		const f = this.flex.tail;
		const q = Math.max(this.q, this.away * 0.9);
		const w = this.rudder.step(
			dt,
			clamp(-this.turn * phys.tail.rudder - this.bank * 1.6, -1.1, 1.1),
			0,
			2.2,
			0.5,
			-1.3,
			1.3,
		);
		const M = this.mats.get("hips") as THREE.Matrix4;
		f.still(0, f.want[0]);
		const hp = Math.atan2(M.elements[1], M.elements[0]);
		const n = f.rows;
		const down = this.move === "dive" ? this.away : 0;
		const loop =
			this.move === "swing" || this.move === "balance" ? this.away : 0;
		for (let i = 1; i < n; i++) {
			const r = i / (n - 1);
			const L = f.rest[i].distanceTo(f.rest[i - 1]);
			const two =
				-1.25 + 1.75 * r * r + 0.08 * Math.sin(this.t * 1.6 - r * 2.5);
			const run =
				mix(-0.02, 0.22, r) +
				0.26 * Math.sin(this.ph * tau - 1.3 - r * 2.3) * this.g +
				hp * 0.25 -
				this.vy * 0.05 * r +
				0.65 * this.brake * r;
			let e = mix(two, run, q);
			e += down * (2.0 * r + 0.8 - e) * 0.7 + loop * (0.55 + 1.1 * r - e) * 0.7;
			const y =
				w * (0.25 + r) +
				0.2 * Math.sin(this.t * 1.1 - r * 3) * (1 - this.g) +
				(loop ? 0.5 * Math.sin(this.t * 1.9 + 1) * loop : 0);
			const o = f.want[i];
			o.set(
				Math.cos(e) * Math.cos(y) * L,
				Math.sin(e) * L,
				Math.sin(y) * L,
			).add(f.want[i - 1]);
		}
		if (this.gone) {
			for (let i = 1; i < n; i++) {
				f.fat[i] = 1 + 0.16 * this.loss;
			}
		} else {
			f.fat.fill(1);
		}
	}
	private L = [
		["thighR", "shinR"],
		["thighL", "shinL"],
		["shinR", "hockR"],
		["shinL", "hockL"],
		["hips", "waist"],
		["waist", "chest"],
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
const T2 = V();
const K = V();
const S0 = V();
const S1 = V();
const HAND = V();
const P = V();
const H1 = V();
const A1 = V();
/**
 * The middle of a paw's way through the air, from the joint it hangs from:
 * trailing, tucked, reaching. x is backwards.
 */
const HIND = [
	[0.68, -0.36],
	[0.36, -0.46],
	[-0.2, -0.48],
] as const;
const FORE = [
	[0.1, -0.42],
	[-0.22, -0.3],
	[-0.52, -0.27],
] as const;
/**
 * With no paw on the road there is nothing to push against: only her weight,
 * and the air.
 */
const AIRBORNE: Nature = {
	...phys.way,
	push: 0,
	brake: 0,
	slack: 2.0,
	cross: -0.25,
	lift: 1e-9,
	high: 9,
};
export const holt: Paced = {
	id: "holt",
	hue: COPPER,
	mass: phys.mass,
	tall: phys.tall,
	way: phys.way,
	nose: 0.62,
	loses: "the face she wore",
	perch: { at: [1.12, 1.7, 0.05], turn: [0.12, Math.PI, 0.1], big: 2.6 },
	joints,
	grids,
	flex: {
		tail: { hz: phys.tail.hz, damp: 0.55, drag: 0.9, bend: 3e-5, sub: 6 },
		coatR: { drag: 0.85, sub: 6, thick: 0.012, bend: 8e-4 },
		coatL: { drag: 0.85, sub: 6, thick: 0.012, bend: 8e-4 },
		rib0: { drag: 2.6, sub: 5 },
		rib1: { drag: 2.6, sub: 5 },
	},
	make,
	body: () => new Holt(),
};
