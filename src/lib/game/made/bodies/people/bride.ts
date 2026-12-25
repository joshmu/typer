// Written by scripts/game/port. The next run writes over any change made here.
/**
 * 2. Ione Vasari. She stopped a wedding in the middle of a sentence. She cut
 * the front off the dress with the cake knife, kept the boots she had on
 * underneath, and never threw the flowers.
 */
import * as THREE from "three";
import { cloth, type Grid } from "../cloth";
import {
	along,
	boot,
	crease,
	down,
	FRAME,
	type Frame,
	face,
	hand,
	line,
	M,
	mane,
	ring,
	round,
	scalp,
	sleeveFolds,
	sleeves,
	strip,
	stud,
	sum,
	trousers,
	V,
	yoke,
} from "../kit";
import { rng, type Sculpt } from "../sculpt";
import { reachMix } from "./moves";
import type { Who } from "./who";

const f: Frame = {
	...FRAME,
	hip: 0.965,
	hipZ: 0.092,
	knee: 0.525,
	waist: 1.075,
	chest: 1.215,
	shoulder: 1.405,
	shoulderZ: 0.148,
	elbow: 1.135,
	elbowZ: 0.19,
	wrist: 0.895,
	wristZ: 0.205,
	neck: 1.46,
	head: 1.525,
	hat: 1.67,
	poke: 0.015,
};
const ROSE = 0xe0126e;
const DEEP = 0x8e0a48;
const IVORY = 0xf3e6d6;
const GOLD = 0xd8a24a;
/** Knee high in front, where it was cut; behind, all of it. */
const skirt: Grid = {
	name: "skirt",
	cols: 16,
	rows: 8,
	closed: true,
	pin: "waist",
	mass: 0.2,
	thick: 0.004,
	stiff: 0.42,
	drag: 0.95,
	legs: true,
	at: (u, v) => {
		const a = u * Math.PI * 2;
		const b = Math.max(0, Math.cos(a)) ** 1.6;
		const fr = Math.max(0, -Math.cos(a));
		const len = 0.6 - 0.1 * fr + 0.72 * b;
		const r = 0.112 + 0.15 * Math.pow(v, 0.7) + 0.05 * v;
		const drop = Math.min(v * len, 0.94 + 0.02 * v);
		const back = Math.max(0, v * len - 0.62) * 1.5 * b;
		return V(
			Math.cos(a) * r + back,
			1.085 - drop * (1 - 0.18 * b * v),
			Math.sin(a) * (r + 0.016 + 0.1 * b * v),
		);
	},
};
const veil: Grid = {
	name: "veil",
	cols: 6,
	rows: 9,
	hat: true,
	pin: "hat",
	mass: 0.055,
	thick: 0.002,
	stiff: 0.05,
	drag: 0.6,
	back: true,
	at: (u, v) => {
		const a = (u - 0.5) * 2.3;
		const r = 0.118 + v * 0.1;
		return V(
			0.005 + Math.cos(a) * r + v * 0.1,
			1.7 - v * 1.12 + 0.05 * Math.cos(a),
			Math.sin(a) * (r + v * 0.06),
		);
	},
};
export const bride: Who = {
	id: "bride",
	name: "Ione Vasari",
	line: "I stopped halfway through 'I do'. I have not stopped since.",
	age: "31",
	hue: ROSE,
	mass: 61,
	tall: 1.76,
	frame: f,
	grids: [skirt, veil],
	legs: [0.114, 0.074, 0.062],
	more: [{ name: "posy", at: [-0.03, 0.8, 0.21], up: "handR" }],
	gait: {
		stride: [1.5, 2.35],
		duty: [0.45, 0.3],
		strike: 0.1,
		push: 1.05,
		lift: 0.24,
		kick: 0.34,
		tread: 0.045,
		lean: [0.16, 0.17, 0.34],
		sink: [0.07, 0.045],
		twist: [0.26, 0.26],
		sway: 0.12,
		hit: 0.4,
		firm: 520,
		land: [0.16, 0.5],
		chin: 0.12,
		stand: [-0.1, 0.22],
	},
	arm(p, c, n, z) {
		const w = Math.cos(c.a + 0.35 + (n === "R" ? 0 : Math.PI));
		if (n === "R") {
			/*
			 * the flowers go like a relay baton; coming down, or getting away, they
			 * go up
			 */
			const up = Math.max(c.land * 0.8, c.cheer, c.air);
			p.r(
				"armR",
				-0.22 - 0.25 * c.still - 0.5 * up,
				0,
				c.g * (w * 1.05 + 0.1) +
					0.25 * c.still -
					2.5 * up -
					c.blast * 1.4 -
					c.trip * 1.5 -
					c.wince * 0.8,
			)
				.r(
					"foreR",
					0,
					0.2,
					(c.g * (-1.35 - 0.35 * w) - 0.35 * c.still) * (1 - 0.7 * up),
				)
				.r("handR", 0, 0, 0.15);
			return;
		}
		// the other hand has the skirt
		p.r(
			"armL",
			0.3 + 0.08 * w + 0.3 * c.air,
			0,
			-0.1 - 0.18 * w * c.g - 1.6 * c.blast - 1.2 * c.trip - 2.4 * c.cheer,
		)
			.r("foreL", 0, -0.3, -0.75 - 0.18 * w * c.g)
			.r("handL", 0, 0, -0.3);
		const k = c.climb * c.g * (1 - c.cheer);
		if (k > 0.02) {
			reachMix(
				p,
				"L",
				V(-0.4, 1.02 + 0.1 * Math.cos(c.a), -0.16),
				V(0.6, -0.1, -0.7),
				k,
			);
		}
		void z;
	},
	moves: {
		// she does not jump over things, she is given to the air
		leap: (_c, b, _q) => {
			const k = Math.sin(Math.PI * Math.min(1, b));
			return {
				tip: [0.02, -0.12, 0],
				waist: -0.14,
				chest: -0.2,
				twist: 0.3,
				neck: -0.1,
				head: -0.24,
				armR: { z: -2.35, out: 0.3, bend: -0.18 },
				armL: { z: 0.95, out: 0.7, bend: -0.15 },
				legR: { z: -0.7 - 0.85 * k, bend: 0.5 - 0.42 * k, end: 0.75 },
				legL: { z: 0.45 + 0.95 * k, bend: 0.55 - 0.35 * k, end: 0.95 },
			};
		},
		ride: (_c, _b, q) => ({
			armR: { z: -2.6, out: 0.25, bend: -0.2 },
			legR: q.legR,
			chest: -0.12,
			head: -0.2,
		}),
		balance: (_c, _b, q) => ({ armR: { ...q.armR, z: -0.4 }, head: -0.05 }),
	},
	also(p, c) {
		// she leads with the chest, and looks back over her shoulder laughing
		p.r("chest", 0, 0, -0.12 * c.g).r(
			"head",
			0,
			0.35 * c.back * c.g * Math.max(0, Math.sin(c.t * 0.9)),
			0,
		);
	},
	make(s) {
		// tights, laddered, and boots
		trousers(s, f, 0x33232c, {
			hip: 0.1,
			thigh: 0.082,
			knee: 0.05,
			hem: 0.045,
			end: 0.27,
			mat: M.satin,
			seam: 0x3a2a33,
		});
		s.both((k, n) => {
			boot(s, f, k, n, 0x2a1613, {
				top: 0.315,
				soleHue: 0x120c0b,
				laces: 6,
				calf: 0.055,
				wide: 0.9,
				slim: 0.94,
				heel: 0.026,
				sole: 0.016,
			});
			s.of(M.satin, IVORY);
			strip(
				s,
				ring([0.012, 0.33, f.hipZ * k + 0.01 * k], [0, 1, 0], 0.14, 16),
				0.018,
				0.005,
				{ closed: true },
			);
		});
		const bodice = () => {
			s.of(M.satin, ROSE)
				.egg(
					"chest",
					[0.004, 1.3, 0],
					[0.094, 0.13, 0.134],
					[0, 0, -0.06],
					0.05,
				)
				.rod(
					"chest",
					[0.012, 1.385, 0.095],
					[0.012, 1.385, -0.095],
					0.058,
					0.058,
					0.05,
				)
				.rod("waist", [0.0, 1.2, 0], [0.0, 1.1, 0], 0.086, 0.092, 0.05)
				.egg("hips", [0.004, 1.035, 0], [0.118, 0.075, 0.14], [0, 0, 0], 0.05)
				.both((k) =>
					s.egg(
						"chest",
						[-0.068, 1.292, 0.056 * k],
						[0.052, 0.056, 0.058],
						[0, 0, 0],
						0.035,
					),
				);
			s.rod("neck", [0.01, 1.44, 0], [0.004, 1.525, 0], 0.056, 0.053, 0.03);
			yoke(s, f, 0.05);
			sleeves(s, f, ROSE, M.satin, {
				up: 0.06,
				mid: 0.042,
				end: 0.033,
				round: 1.12,
				stop: f.wrist + 0.012,
			});
		};
		const folds = sum(sleeveFolds(f, 0.0032), crease(1.15, 0.05, 0.0022, 130));
		bodice();
		s.skinSleeves(0.0108, along([0.05, -1, 0.1]), folds, 0.03, 0.08);
		bodice();
		s.aim(0.034, folds);
		const T = ["chest", "waist", "hips", "neck"];
		s.only(...T); // boning, a waist sash tied behind, a high collar, and thirty small buttons down the back that somebody else did up
		s.of(M.satin, DEEP);
		for (const a of [0.45, 1.05, -0.45, -1.05]) {
			strip(
				s,
				line(
					[-Math.cos(a) * 0.4, 1.36, Math.sin(a) * 0.4],
					[-Math.cos(a) * 0.4, 1.1, Math.sin(a) * 0.4],
					[Math.cos(a), 0, -Math.sin(a)],
					16,
				),
				0.006,
				0.0022,
			);
		}
		s.of(M.bone, 0xf6ead8);
		for (let i = 0; i < 17; i++) {
			stud(s, [0.4, 1.475 - i * 0.0225, 0.0], [-1, 0, 0], 0.0062, 0.0062, 8);
		}
		s.of(M.satin, DEEP);
		strip(
			s,
			line([0.4, 1.5, 0.016], [0.4, 1.1, 0.016], [-1, 0, 0], 20),
			0.004,
			0.003,
		);
		s.of(M.satin, IVORY);
		strip(s, ring([0, 1.505, 0], [0.12, 1, 0], 0.2, 24), 0.014, 0.0035, {
			closed: true,
		});
		s.of(M.satin, 0xb80d59);
		strip(s, ring([0, 1.098, 0], [0, 1, 0], 0.35, 30), 0.052, 0.006, {
			closed: true,
		});
		strip(s, ring([0, 1.112, 0], [0.03, 1, 0], 0.35, 30), 0.012, 0.0095, {
			closed: true,
		});
		strip(s, ring([0, 1.084, 0], [-0.03, 1, 0], 0.35, 30), 0.012, 0.0095, {
			closed: true,
		});
		// lace over the shoulders: small ivory leaves, thrown on, thinning
		// downwards
		const rnd = rng(5);
		s.of(M.satin, IVORY);
		for (let i = 0; i < 230; i++) {
			const a = rnd() * 6.283;
			const y = 1.47 - Math.pow(rnd(), 1.5) * 0.17;
			const h = s.trace(
				V(Math.cos(a) * 0.35, y + 0.05, Math.sin(a) * 0.35),
				V(-Math.cos(a), -0.15, -Math.sin(a)),
			);
			if (!h || h.n.y < -0.3) {
				continue;
			}
			const t = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5)
				.cross(h.n)
				.normalize();
			leaf(
				s,
				h.p.addScaledVector(h.n, 0.0024),
				h.n,
				t,
				0.016 + rnd() * 0.012,
				0.007,
				h.w,
			);
		}
		s.both((k, n) => {
			s.only(`arm${n}`, `fore${n}`);
			s.of(M.satin, IVORY);
			strip(s, round(f, k, 0.92, 0.12, 14), 0.014, 0.004, { closed: true });
			s.of(M.bone, 0xf6ead8);
			for (let i = 0; i < 6; i++) {
				stud(
					s,
					[0.3, f.wrist + 0.03 + i * 0.02, f.wristZ * k + 0.012 * k],
					[-1, 0, 0],
					0.005,
					0.005,
					6,
				);
			}
			hand(s, f, k, n, M.skin, 0xe0ac8c, {
				curl: k > 0 ? 0.95 : 0.8,
				big: 0.9,
			});
		});
		s.only();
		// the ring, still on
		s.of(M.brass, GOLD);
		strip(
			s,
			ring([-0.028, f.wrist - 0.088, -f.wristZ], [0, 1, 0.3], 0.016, 8),
			0.0035,
			0.0022,
			{ closed: true },
		);
		cloth(s, skirt, ROSE, M.satin, {
			under: IVORY,
			fine: [6, 4],
			fold: (u, v) =>
				(0.006 + 0.016 * v) *
				Math.sin(u * Math.PI * 2 * 22 + Math.sin(v * 5) * 0.6) *
				Math.min(1, v * 5),
			tone: (u, v) =>
				0.92 + 0.12 * Math.sin(u * 60) * v - 0.1 * Math.max(0, v - 0.8) * 3,
		});
		cloth(s, skirt, 0xb80d59, M.satin, {
			flat: true,
			v: [0.955, 1],
			fine: [6, 8],
			lift: 0.002,
			fold: (u, v) =>
				0.022 * Math.sin(u * Math.PI * 2 * 22 + Math.sin(v * 5) * 0.6),
		}); // hem, hand rolled
		cloth(s, veil, 0xf0e4dc, M.net, {
			under: 0xe6d6d0,
			fine: [5, 4],
			fold: (u, v) => 0.009 * Math.sin(u * 30 + v * 2) * Math.min(1, v * 3),
		});
		cloth(s, veil, IVORY, M.satin, {
			flat: true,
			v: [0.965, 1],
			fine: [5, 6],
			lift: 0.001,
			fold: (u, v) => 0.009 * Math.sin(u * 30 + v * 2),
		});
		s.of(M.satin, IVORY);
		for (let i = 0; i < 46; i++) {
			const u = rnd();
			const v = 0.35 + rnd() * 0.6;
			const p0 = veil.at(u, v);
			const n = V(p0.x, 0.1, p0.z).normalize();
			const c = Math.min(veil.cols - 1, Math.round(u * (veil.cols - 1)));
			const r = Math.round(v * (veil.rows - 1));
			leaf(
				s,
				p0.addScaledVector(n, 0.012),
				n,
				V(rnd() - 0.5, rnd(), rnd() - 0.5)
					.cross(n)
					.normalize(),
				0.03,
				0.012,
				[[s.bone(`veil.${c}.${r}`), 1]],
			);
		}
		headOf(s);
		posy(s);
	},
};
/** A small pointed leaf that lies flat. */
export function leaf(
	s: Sculpt,
	p: THREE.Vector3,
	n: THREE.Vector3,
	t: THREE.Vector3,
	long: number,
	wide: number,
	w: [number, number][],
	open = 1,
	hue?: THREE.Color,
) {
	const b = new THREE.Vector3().crossVectors(n, t);
	const at = (x: number, y: number, h: number) =>
		p
			.clone()
			.addScaledVector(t, x * long)
			.addScaledVector(b, y * wide)
			.addScaledVector(n, h);
	const nl = n.clone().addScaledVector(b, 0.5).normalize();
	const nr = n.clone().addScaledVector(b, -0.5).normalize();
	for (const [k, m] of [
		[1, nl],
		[-1, nr],
	] as const) {
		const i = [
			s.vert(at(-0.5, 0, 0), m, w, t, open * 0.75, hue),
			s.vert(at(-0.16, k * 0.44, 0), m, w, t, open, hue),
			s.vert(at(0.24, k * 0.42, 0), m, w, t, open, hue),
			s.vert(at(0.5, 0, 0), m, w, t, open, hue),
			s.vert(at(0.04, 0, wide * 0.16), m, w, t, open, hue),
		];
		s.tri(i[0], i[1], i[4]).tri(i[1], i[2], i[4]).tri(i[2], i[3], i[4]);
	}
}
const bloom = (
	s: Sculpt,
	bone: string,
	c: THREE.Vector3,
	n: THREE.Vector3,
	r: number,
	hue: number,
	heart: number,
) => {
	const w: [number, number][] = [[s.bone(bone), 1]];
	const u = Math.abs(n.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
	u.addScaledVector(n, -u.dot(n)).normalize();
	const v = new THREE.Vector3().crossVectors(n, u);
	s.of(M.satin, hue);
	for (const [m, k, tilt] of [
		[7, 1, 0.35],
		[5, 0.62, 0.9],
	] as const) {
		for (let i = 0; i < m; i++) {
			const a = (i / m) * 6.283 + tilt;
			const d = u
				.clone()
				.multiplyScalar(Math.cos(a))
				.addScaledVector(v, Math.sin(a));
			const t = d.clone().addScaledVector(n, tilt).normalize();
			const nn = n.clone().addScaledVector(d, -tilt).normalize();
			leaf(
				s,
				c.clone().addScaledVector(t, r * k * 0.5),
				nn,
				t,
				r * k * 1.05,
				r * k * 0.85,
				w,
			);
		}
	}
	s.of(M.brass, heart).egg(
		bone,
		[c.x + n.x * r * 0.25, c.y + n.y * r * 0.25, c.z + n.z * r * 0.25],
		[r * 0.22, r * 0.22, r * 0.22],
		[0, 0, 0],
		0.002,
	);
};
function headOf(s: Sculpt) {
	const h = face(s, f, {
		skin: 0xe0ac8c,
		brow: 0x3a1a12,
		eye: 0x2c3a24,
		jaw: 0.72,
		chin: 0.66,
		nose: 0.66,
		cheek: 1.0,
		narrow: 0.12,
		frown: -0.1,
		lips: 1.3,
		mouth: "set",
		neck: 0.84,
		soft: 1,
		lip: 0xb8363e,
	});
	const HAIR = 0x7a2412;
	const sc = [0.101, 0.099, 0.081] as const;
	scalp(s, f, HAIR, { thick: 0.014, low: 0.006, comb: 0.0024 });
	s.of(M.hair, HAIR).egg(
		"head",
		h.at(0.118, 0.05, 0),
		[0.05, 0.058, 0.062],
		[0, 0, 0.2],
		0.012,
	);
	s.skin(
		0.0072,
		down,
		(x, y, z) => 0.003 * Math.sin(Math.atan2(y - 1.66, z) * 9 + x * 90),
		0.03,
		0.05,
	);
	mane(
		s,
		"head",
		h.at(0.014, 0.036, 0),
		[0.108, 0.104, 0.088],
		150,
		3,
		(n, r) =>
			n.y > 0.72 || n.x < -0.92 || n.y < -0.5
				? null
				: {
						d: V(0.9 - n.x * 0.5, 0.45 - n.y * 0.6, -n.z * 0.35),
						long: 0.05 + r() * 0.03,
						wide: 0.026,
					},
	);
	mane(s, "head", h.at(-0.02, 0.05, 0), [0.075, 0.05, 0.08], 26, 8, (n, r) =>
		Math.abs(n.z) < 0.75 || n.y > 0.2
			? null
			: {
					d: V(0.25 + r() * 0.5, -1, n.z * 0.1),
					long: 0.09 + r() * 0.07,
					wide: 0.01,
				},
	); // what has already come loose
	// all of it, down her back, once the pins have gone
	mane(
		s,
		"bare",
		h.at(0.035, 0.035, 0),
		[0.098, 0.095, 0.08],
		210,
		12,
		(n, r) =>
			n.x < -0.35 || n.y < -0.4
				? null
				: {
						d: V(
							1.0 + n.x * 0.4,
							-0.45 - r() * 0.5,
							n.z * 0.8 + (r() - 0.5) * 0.4,
						),
						long: 0.26 + r() * 0.26,
						wide: 0.042,
					},
	);
	// a crown of wax flowers on gold wire, holding the veil
	const rnd = rng(21);
	for (let i = 0; i < 15; i++) {
		const a = -2.35 + (i / 14) * 4.7;
		const c = V(...h.at(0.012, 0.098, 0)).add(
			V(-Math.cos(a) * 0.1, 0.018 * Math.cos(a), Math.sin(a) * 0.086),
		);
		const n = V(-Math.cos(a), 0.75 + rnd() * 0.5, Math.sin(a)).normalize();
		bloom(
			s,
			"hat",
			c,
			n,
			0.034 + rnd() * 0.016,
			i % 3 ? IVORY : 0xf08db0,
			GOLD,
		);
		s.of(M.brass, GOLD);
		for (let k = 0; k < 2; k++) {
			leaf(
				s,
				c.clone().add(V(0, 0.02 + rnd() * 0.02, (rnd() - 0.5) * 0.05)),
				V(-Math.cos(a), 0.2, Math.sin(a)).normalize(),
				V((rnd() - 0.5) * 2, 0.35, (rnd() - 0.5) * 2).normalize(),
				0.046,
				0.016,
				[[s.bone("hat"), 1]],
			);
		}
	}
	s.skin(0.005, down, 0, 0.02, 0.03);
	s.of(M.bone, 0xf6ead8);
	s.both((k) => {
		s.egg(
			"head",
			h.at(0.012, -0.045, 0.088 * k),
			[0.008, 0.013, 0.008],
			[0, 0, 0],
			0.002,
		);
	});
	s.skin(0.004, down);
}
/**
 * The flowers: most of them still on. Bound in ribbon, with two ends that
 * flick.
 */
function posy(s: Sculpt) {
	const rnd = rng(9);
	const w: [number, number][] = [[s.bone("posy"), 1]];
	const x = -0.028;
	const z = f.wristZ;
	const y = f.wrist - 0.07;
	s.of(M.satin, IVORY).bar(
		"posy",
		[x + 0.075, y, z - 0.012],
		[x - 0.085, y, z - 0.012],
		0.014,
		0.02,
		10,
	);
	s.of(M.wool, 0x3e5a35);
	for (let i = 0; i < 9; i++) {
		const a = i * 0.7;
		s.bar(
			"posy",
			[x + 0.075, y + Math.cos(a) * 0.009, z - 0.012 + Math.sin(a) * 0.009],
			[
				x + 0.13 + rnd() * 0.03,
				y + Math.cos(a) * 0.026,
				z - 0.012 + Math.sin(a) * 0.026,
			],
			0.0035,
			0.003,
			5,
		);
	}
	for (let i = 0; i < 17; i++) {
		const a = i * 2.4;
		const r = 0.062 * Math.sqrt(i / 17);
		const c = V(
			x - 0.115 - 0.045 * (1 - (r / 0.062) ** 2) - rnd() * 0.01,
			y + Math.cos(a) * r,
			z - 0.012 + Math.sin(a) * r,
		);
		const n = V(-1, Math.cos(a) * r * 14, Math.sin(a) * r * 14).normalize();
		bloom(
			s,
			"posy",
			c,
			n,
			0.04 + rnd() * 0.014,
			[IVORY, 0xf2a03a, 0xef6f9c, 0xf7c9b4][i % 4],
			GOLD,
		);
	}
	s.of(M.satin, 0x4f7040);
	for (let i = 0; i < 16; i++) {
		const a = i * 1.1;
		const d = V(-0.5, Math.cos(a), Math.sin(a)).normalize();
		leaf(
			s,
			V(x - 0.085, y, z - 0.012).addScaledVector(d, 0.07),
			V(-1, 0, 0).addScaledVector(d, 0.4).normalize(),
			d,
			0.085,
			0.032,
			w,
		);
	}
	s.skin(0.005, down, 0, 0.02, 0.03);
}
