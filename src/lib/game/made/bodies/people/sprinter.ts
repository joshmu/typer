// Written by scripts/game/port. The next run writes over any change made here.
/**
 * 4. Juno Adeyemi. She was the fastest woman in the country on two legs, and
 * then she was the fastest on one.
 */
import * as THREE from "three";
import { cloth, type Grid } from "../cloth";
import {
	boot,
	cord,
	crease,
	curls,
	down,
	FRAME,
	type Frame,
	face,
	hand,
	line,
	M,
	patch,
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
import type { Sculpt } from "../sculpt";
import { reachMix } from "./moves";
import type { Who } from "./who";

const f: Frame = {
	...FRAME,
	hip: 1.0,
	hipZ: 0.088,
	knee: 0.545,
	waist: 1.095,
	chest: 1.235,
	shoulder: 1.425,
	shoulderZ: 0.165,
	elbow: 1.145,
	elbowZ: 0.205,
	wrist: 0.9,
	wristZ: 0.215,
	neck: 1.475,
	head: 1.535,
	hat: 1.68,
	poke: 0.02,
};
const GOLD = 0xffc400;
const BLACK = 0x17181c;
const SKIN = 0x6b3d26;
const CARBON = 0x1a1c20;
/** A warm-up jacket, knotted by its sleeves: the body of it flies behind. */
const coat: Grid = {
	name: "coat",
	cols: 7,
	rows: 6,
	pin: "hips",
	mass: 0.2,
	thick: 0.005,
	stiff: 0.1,
	drag: 0.85,
	legs: true,
	at: (u, v) => {
		const a = (u - 0.5) * 3.0;
		const r = 0.135 + 0.05 * v;
		return V(
			0.01 + Math.cos(a) * r,
			1.055 - v * (0.56 - 0.1 * Math.abs(u - 0.5) * 2),
			Math.sin(a) * (r + 0.02),
		);
	},
};
/** The two ends of the wrap round her hair. */
const end = (k: 1 | -1): Grid => ({
	name: k > 0 ? "endR" : "endL",
	cols: 3,
	rows: 9,
	hat: true,
	pin: "hat",
	mass: 0.1,
	thick: 0.003,
	stiff: 0.03,
	drag: 0.85,
	back: true,
	at: (u, v) =>
		V(
			0.128 + 0.05 * v,
			1.625 - v * (k > 0 ? 0.8 : 0.66),
			0.02 * k + (u - 0.5) * (0.03 + 0.075 * v) + 0.05 * k * v,
		),
});
const grids = [coat, end(1), end(-1)];
export const sprinter: Who = {
	id: "sprinter",
	name: "Juno Adeyemi",
	line: "They said I would walk again. I had something quicker in mind.",
	age: "26",
	hue: GOLD,
	mass: 63,
	tall: 1.79,
	frame: f,
	grids,
	legs: [0.11, 0.072, 0.056],
	blade: true,
	gait: {
		stride: [1.9, 3.3],
		duty: [0.38, 0.235],
		strike: 0.16,
		push: 1.1,
		lift: 0.3,
		kick: 0.3,
		tread: 0.04,
		lean: [0.42, 0.2, 0.44],
		sink: [0.17, 0.035],
		twist: [0.14, 0.2],
		sway: 0.05,
		hit: 0.3,
		firm: 900,
		land: [0.12, 0.28],
		chin: 0.04,
		stand: [-0.3, 0.36],
	},
	arm(p, c, n, z) {
		const w = Math.cos(c.a + 0.3 + (n === "R" ? 0 : Math.PI));
		const big = 1.1 + 0.25 * c.fast;
		p.r(
			`arm${n}`,
			z * (-0.1 - 0.05 * w - 0.9 * c.air - 0.3 * c.land),
			0,
			c.g * (big * w + 0.1) +
				c.still * (n === "R" ? 0.55 : -0.95) -
				c.blast * 1.6 -
				c.trip * 1.4 -
				c.cheer * 2.7 -
				c.wince * 0.7,
		)
			.r(
				`fore${n}`,
				0,
				z * 0.12,
				c.g * (-1.52 + 0.42 * w) + c.still * -0.75 + 0.7 * c.cheer,
			)
			.r(`hand${n}`, 0, 0, 0.05);
		if (c.still > 0.5 && c.land < 0.2) {
			reachMix(
				p,
				n,
				V(n === "L" ? -0.34 : 0.3, n === "L" ? 0.62 : 0.86, 0.2 * z),
				V(0.6, 0.3, 0.6 * z),
				(c.still - 0.5) * 2 * (1 - c.cheer) * (1 - c.wince) * (1 - c.blast),
			);
		}
	},
	moves: {
		// headfirst, arms shut: she is not falling, she is racing it down
		dive: (c, _b, _q) => ({
			tip: [2.62 + 0.03 * Math.sin(c.t * 3), 0.1 * Math.sin(c.t * 1.3), 0],
			waist: -0.06,
			chest: -0.08,
			neck: -0.3,
			head: -0.42,
			armR: { z: 0.34, out: 0.3, bend: -0.1 },
			armL: { z: 0.34, out: 0.3, bend: -0.1 },
			legR: {
				z: 0.1 + 0.03 * Math.sin(c.t * 8),
				out: 0.03,
				bend: 0.12,
				end: 1.0,
			},
			legL: {
				z: -0.02 - 0.03 * Math.sin(c.t * 8),
				out: 0.05,
				bend: 0.42,
				end: 0.4,
			},
		}),
		leap: (_c, b) => {
			const k = Math.sin(Math.PI * Math.min(1, b));
			return {
				armR: { z: 1.2 * k, out: 0.2, bend: -1.3 },
				armL: { z: -1.7 * k, out: 0.1, bend: -1.4 },
				legR: { z: -1.35 * k - 0.2, bend: 0.9 - 0.5 * k, end: 0.2 },
				legL: { z: 0.85 * k + 0.2, bend: 0.7, end: 0.4 },
			};
		},
		slide: (_c, _b, q) => ({
			hips: [0, 0.6 - f.hip, 0],
			armR: { z: 0.9, out: 0.4, bend: -0.2 },
			armL: { z: -1.2, out: 0.2, bend: -0.2 },
			legR: q.legR,
		}),
	},
	also(p, c) {
		p.r("chest", 0, 0, -0.06 * c.g);
	},
	make(s) {
		// long tights: gold down the outside, one leg to the ankle, the other to
		// the socket
		trousers(s, f, BLACK, {
			hip: 0.104,
			thigh: 0.086,
			knee: 0.052,
			hem: 0.036,
			end: 0.13,
			mat: M.satin,
			seam: 0x2b2d33,
			only: "R",
		});
		s.only("thighR", "shinR");
		s.of(M.satin, GOLD);
		strip(
			s,
			line([-0.012, 1.0, 0.45], [-0.004, 0.16, 0.45], [0, 0, -1], 26),
			0.03,
			0.0022,
		);
		s.only("thighL");
		strip(
			s,
			line([-0.012, 1.0, -0.45], [-0.01, 0.6, -0.45], [0, 0, 1], 14),
			0.03,
			0.0022,
		);
		s.only();
		boot(s, f, 1, "R", 0xe9b800, {
			top: 0.105,
			calf: 0.038,
			slim: 0.86,
			wide: 0.88,
			laces: 4,
			soleHue: 0xf4f1e6,
			sole: 0.016,
			heel: 0.008,
			cuff: 0.012,
			long: 0.98,
		});
		s.of(M.satin, 0xf4f1e6).rod(
			"shinR",
			[0.012, 0.175, 0.098],
			[0.018, 0.1, 0.098],
			0.04,
			0.038,
			0.01,
		);
		s.skin(0.008, down, crease(0.14, 0.03, 0.002, 160));
		s.of(M.leather, BLACK);
		s.only("footR");
		for (const y of [0.0, 0.022]) {
			strip(
				s,
				line([0.05 - y, 0.062, 0.3], [-0.05 - y, 0.088, 0.3], [0, 0, -1], 6),
				0.007,
				0.003,
			);
		}
		s.only();
		blade(s);
		const top = () => {
			s.of(M.satin, GOLD)
				.egg("chest", [0.0, 1.31, 0], [0.102, 0.14, 0.15], [0, 0, -0.06], 0.05)
				.rod(
					"chest",
					[0.008, 1.402, 0.1],
					[0.008, 1.402, -0.1],
					0.062,
					0.062,
					0.05,
				)
				.rod("waist", [0, 1.21, 0], [0, 1.1, 0], 0.098, 0.112, 0.05)
				.egg("hips", [0.004, 1.045, 0], [0.122, 0.06, 0.14], [0, 0, 0], 0.04)
				.both((k) =>
					s.egg(
						"chest",
						[-0.062, 1.305, 0.055 * k],
						[0.046, 0.052, 0.056],
						[0, 0, 0],
						0.035,
					),
				);
			yoke(s, f, 0.052);
			sleeves(s, f, GOLD, M.satin, {
				up: 0.058,
				mid: 0.046,
				end: 0.033,
				round: 0.98,
				stop: f.wrist + 0.03,
			});
		};
		const folds = sum(sleeveFolds(f, 0.0026), crease(1.15, 0.05, 0.0024, 110));
		top();
		s.skinSleeves(0.0112, down, folds, 0.03, 0.08);
		top();
		s.aim(0.034, folds);
		const T = ["chest", "waist", "hips"];
		s.only(...T);
		// black panels under the arms, a zip to the throat, a number held on by
		// four pins that has come adrift at one corner
		s.of(M.satin, BLACK);
		s.both((k) => {
			strip(
				s,
				line([0.006, 1.36, 0.5 * k], [0.004, 1.03, 0.5 * k], [0, 0, -k], 14),
				0.085,
				0.0022,
			);
		});
		strip(
			s,
			line([-0.4, 1.45, 0], [-0.4, 1.28, 0], [1, 0, 0], 12),
			0.013,
			0.003,
		);
		s.of(M.iron, 0xb8bec2);
		strip(
			s,
			line([-0.4, 1.45, 0], [-0.4, 1.285, 0], [1, 0, 0], 20),
			0.005,
			0.0048,
			{ dash: 0.006 },
		);
		s.block(
			"chest",
			[-0.118, 1.272, 0],
			[0.006, 0.026, 0.008],
			[0, 0, 0.1],
			0.002,
		);
		for (const d of [1, -1] as const) {
			s.of(M.bone, 0xf6f4ec);
			patch(
				s,
				[-0.4 * d, 1.185, 0],
				[d, 0, 0],
				[0, 1, 0.03],
				0.175,
				0.13,
				0.004,
				0,
				6,
			);
			s.of(M.satin, BLACK);
			const seg: [number, number, number, number][] = [
				[-0.034, 0.036, -0.034, -0.04],
				[-0.034, 0.036, -0.05, 0.022],
				[0.0, 0.034, 0.052, 0.034],
				[0.05, 0.032, 0.018, -0.04],
			];
			for (const [z0, y0, z1, y1] of seg) {
				strip(
					s,
					line(
						[-0.4 * d, 1.185 + y0, z0 * d],
						[-0.4 * d, 1.185 + y1, z1 * d],
						[d, 0, 0],
						6,
					),
					0.0125,
					0.0062,
				);
			}
			s.of(M.iron, 0xc4c9cc);
			for (const [a, b] of [
				[-0.078, 0.055],
				[0.078, 0.055],
				[-0.078, -0.055],
			]) {
				strip(
					s,
					line(
						[-0.4 * d, 1.185 + b, (a - 0.01) * d],
						[-0.4 * d, 1.185 + b + 0.006, (a + 0.01) * d],
						[d, 0, 0],
						3,
					),
					0.0032,
					0.0085,
				);
			}
		}
		s.both((k, n) => {
			s.only(`arm${n}`, `fore${n}`);
			s.of(M.satin, BLACK);
			strip(s, round(f, k, 0.88, 0.12, 14), 0.016, 0.003, { closed: true });
			strip(
				s,
				line([0.0, 1.44, 0.6 * k], [-0.01, 0.95, 0.6 * k], [0, 0, -k], 20),
				0.02,
				0.0022,
			);
			hand(s, f, k, n, M.skin, SKIN, { curl: 0.16, big: 0.96 });
		});
		s.only();
		s.of(M.leather, 0x101114).block(
			"foreL",
			[-0.012, 0.965, -0.25],
			[0.036, 0.04, 0.012],
			[0, 0, 0],
			0.004,
		);
		s.of(M.satin, 0xf2efe4).block(
			"foreL",
			[-0.012, 0.965, -0.257],
			[0.024, 0.026, 0.003],
			[0, 0, 0],
			0.001,
		);
		s.of(M.leather, 0x101114);
		strip(s, ring([-0.014, 0.965, -0.213], [0, 1, 0], 0.12, 14), 0.022, 0.005, {
			closed: true,
		});
		// the jacket round her hips, and its knot
		cloth(s, coat, GOLD, M.wool, {
			under: 0x2a2620,
			fine: [5, 5],
			fold: (u, v) =>
				0.009 * Math.sin(u * 27 + v * 3) * Math.min(1, v * 3 + 0.25),
			tone: (_u, v) => 1 - 0.1 * v,
		});
		cloth(s, coat, BLACK, M.wool, {
			flat: true,
			v: [0.94, 1],
			fine: [5, 8],
			lift: 0.0015,
			fold: (u, v) => 0.009 * Math.sin(u * 27 + v * 3),
		});
		cloth(s, coat, BLACK, M.wool, {
			flat: true,
			v: [0.34, 0.42],
			fine: [5, 8],
			lift: 0.0015,
			fold: (u, v) => 0.009 * Math.sin(u * 27 + v * 3),
		});
		s.of(M.wool, GOLD)
			.both((k) => {
				s.rod(
					"hips",
					[0.06, 1.06, 0.142 * k],
					[-0.06, 1.045, 0.13 * k],
					0.034,
					0.03,
					0.02,
				).rod(
					"hips",
					[-0.06, 1.045, 0.13 * k],
					[-0.132, 1.03, 0.012 * k],
					0.03,
					0.026,
					0.02,
				);
			})
			.egg(
				"hips",
				[-0.146, 1.028, 0.004],
				[0.03, 0.032, 0.036],
				[0, 0, 0],
				0.012,
			)
			.rod(
				"hips",
				[-0.148, 1.02, 0.018],
				[-0.17, 0.9, 0.052],
				0.024,
				0.028,
				0.012,
			)
			.rod(
				"thighR",
				[-0.17, 0.9, 0.052],
				[-0.16, 0.8, 0.06],
				0.028,
				0.032,
				0.012,
			)
			.rod(
				"hips",
				[-0.148, 1.02, -0.014],
				[-0.168, 0.92, -0.05],
				0.024,
				0.028,
				0.012,
			);
		s.skin(
			0.0095,
			down,
			sum(
				crease(0.95, 0.1, 0.004, 90),
				(x, y, z) =>
					0.003 * Math.sin(x * 70 + y * 30) * (Math.abs(z) > 0.05 ? 1 : 0),
			),
			0.03,
			0.05,
		);
		s.only("hips");
		s.of(M.wool, BLACK);
		s.only();
		headOf(s);
	},
};
/**
 * Socket, bolt and blade. It is drawn as it is: a spring that has been run on
 * until the edges went white.
 */
function blade(s: Sculpt) {
	const z = -f.hipZ - 0.008;
	const n = "shinL";
	s.of(M.lacquer, CARBON)
		.rod(n, [-0.012, 0.535, z], [0.004, 0.4, z], 0.062, 0.048, 0.02)
		.egg(n, [0.006, 0.38, z], [0.044, 0.04, 0.042], [0, 0, 0], 0.03)
		.egg(
			"thighL",
			[-0.014, 0.6, z + 0.002],
			[0.062, 0.06, 0.062],
			[0, 0, 0],
			0.02,
		);
	s.skin(0.0085, down, 0, 0.03, 0.04);
	s.of(M.satin, GOLD);
	strip(s, ring([-0.01, 0.515, z], [0, 1, 0], 0.16, 18), 0.012, 0.003, {
		closed: true,
	});
	strip(s, ring([-0.012, 0.625, z], [0, 1, 0], 0.16, 18), 0.01, 0.003, {
		closed: true,
	});
	s.of(M.iron, 0xb7bdc2);
	stud(s, [-0.004, 0.44, z - 0.2], [0, 0, 1], 0.009, 0.008, 6);
	s.bar(n, [0.03, 0.392, z], [0.03, 0.322, z], 0.018, 0.018, 12);
	for (const y of [0.3, 0.33]) {
		s.bar(n, [0.03, y, z - 0.03], [0.03, y, z + 0.03], 0.006, 0.006, 6);
	}
	// the leaf: down the back, out behind the ankle, and forward to a toe
	const path = new THREE.CatmullRomCurve3(
		[
			[0.036, 0.352],
			[0.048, 0.29],
			[0.082, 0.225],
			[0.116, 0.165],
			[0.112, 0.11],
			[0.066, 0.062],
			[0.0, 0.032],
			[-0.07, 0.016],
			[-0.135, 0.013],
			[-0.172, 0.024],
		].map(([x, y]) => V(x, y, z)),
		false,
		"centripetal",
	);
	const N = 44;
	const hold = (t: number): [number, number][] => {
		const a = Math.max(0, Math.min(1, (t - 0.12) / 0.42));
		const b = Math.max(0, Math.min(1, (t - 0.8) / 0.12));
		return (
			[
				[s.bone("shinL"), 1 - a],
				[s.bone("footL"), a * (1 - b)],
				[s.bone("toeL"), a * b],
			] as [number, number][]
		).filter((w) => w[1] > 0.001);
	};
	const rows: number[][] = [];
	s.of(M.lacquer, CARBON);
	const pale = new THREE.Color().setHex(0x5a5e63, THREE.SRGBColorSpace);
	const dark = new THREE.Color().setHex(CARBON, THREE.SRGBColorSpace);
	const gold = new THREE.Color().setHex(GOLD, THREE.SRGBColorSpace);
	for (let i = 0; i <= N; i++) {
		const t = i / N;
		const p = path.getPoint(t);
		const d = path.getTangent(t);
		const nn = V(-d.y, d.x, 0).normalize();
		const w =
			0.027 + 0.012 * Math.sin(Math.min(1, t * 1.2) * Math.PI) + 0.004 * t;
		const h = 0.0065 - 0.002 * t;
		const band = t > 0.4 && t < 0.52 ? gold : dark;
		const ring4: [number, number, THREE.Vector3, THREE.Color][] = [
			[-w, h, nn, band],
			[w, h, nn, band],
			[w, h, V(0, 0, 1), pale],
			[w, -h, V(0, 0, 1), pale],
			[w, -h, nn.clone().negate(), dark],
			[-w, -h, nn.clone().negate(), dark],
			[-w, -h, V(0, 0, -1), pale],
			[-w, h, V(0, 0, -1), pale],
		];
		rows.push(
			ring4.map(([a, b, m, c]) =>
				s.vert(
					p
						.clone()
						.addScaledVector(nn, b)
						.add(V(0, 0, a)),
					m,
					hold(t),
					d,
					1,
					c,
				),
			),
		);
	}
	for (let i = 0; i < N; i++) {
		for (const j of [0, 2, 4, 6]) {
			s.tri(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1]).tri(
				rows[i][j],
				rows[i + 1][j + 1],
				rows[i + 1][j],
			);
		}
	}
	s.of(M.leather, 0x0c0c0d);
	for (let i = 0; i < 7; i++) {
		s.block(
			i < 4 ? "footL" : "toeL",
			[
				-0.03 - i * 0.021,
				0.0055 + (i === 6 ? 0.004 : 0) + Math.max(0, 2 - i) * 0.004,
				z,
			],
			[0.014, 0.011, 0.066],
			[0, 0, i < 2 ? -0.2 : 0],
			0.002,
		);
	}
}
function headOf(s: Sculpt) {
	const h = face(s, f, {
		skin: SKIN,
		brow: 0x120b09,
		eye: 0x140c0a,
		jaw: 0.78,
		chin: 0.74,
		nose: 0.86,
		cheek: 1.15,
		narrow: 0.18,
		frown: 0.12,
		lips: 1.7,
		mouth: "set",
		neck: 0.92,
		soft: 0.8,
		lip: 0x8c4236,
	});
	// her own hair, a great deal of it, tied up high and back: a shape you would
	// know a mile off
	const HAIR = 0x1b1210;
	scalp(s, f, HAIR, { thick: 0.007, comb: 0.003 });
	curls(
		s,
		"hat",
		h.at(0.112, 0.168, 0),
		[0.128, 0.116, 0.13],
		220,
		5,
		HAIR,
		0.023,
	);
	curls(
		s,
		"bare",
		h.at(0.052, 0.05, 0),
		[0.14, 0.132, 0.146],
		250,
		6,
		HAIR,
		0.026,
		(n) => n.x < -0.6 && n.y < 0.45,
	);
	// the wrap: wide, gold, wound twice, tied behind
	const W = () => {
		s.of(M.satin, GOLD).egg(
			"hat",
			h.at(0.014, 0.042, 0),
			[0.119, 0.122, 0.099],
			[0, 0, 0],
			0.02,
		);
	};
	W();
	{
		const mid = h.at(0.01, 0.048, 0);
		const T = 0.42;
		const up: [number, number] = [Math.sin(T), Math.cos(T)];
		for (const d of [1, -1]) {
			s.slab(
				"hat",
				[mid[0] + up[0] * 0.128 * d, mid[1] + up[1] * 0.128 * d, 0],
				[0.24, 0.1, 0.2],
				[0, 0, -T],
				0.008,
				0.01,
				true,
			);
		}
	}
	s.egg(
		"hat",
		h.at(0.014, 0.04, 0),
		[0.103, 0.1, 0.083],
		[0, 0, 0],
		0.006,
		true,
	);
	s.skin(
		0.0074,
		(p, n) => {
			const d = V(-0.41, 0.91, 0).cross(n);
			return d.lengthSq() < 1e-4 ? V(0, 0, 1) : d.normalize();
		},
		(x, y, z) => 0.003 * Math.sin((y - x * 0.445) * 230 + z * 12),
		0.03,
		0.05,
	);
	s.of(M.satin, GOLD).egg(
		"hat",
		h.at(0.128, -0.01, 0),
		[0.024, 0.026, 0.032],
		[0, 0, 0],
		0.01,
	);
	s.skin(0.007, down, (x, y) => 0.002 * Math.sin(y * 200 + x * 90));
	s.of(M.brass, 0xe2b34e).both((k) => {
		cord(
			s,
			Array.from({ length: 9 }, (_, i) => {
				const a = (i / 8) * 6.283;
				return {
					p: h.at(
						0.01 + Math.cos(a) * 0.011,
						-0.048 + Math.sin(a) * 0.013,
						0.092 * k,
					),
					by: "head",
				};
			}),
			0.0024,
			{ seg: 5, fine: 2 },
		);
	});
	for (const g of grids.slice(1)) {
		cloth(s, g, GOLD, M.satin, {
			under: 0xd99a00,
			fine: [4, 5],
			fold: (u, v) => 0.004 * Math.sin(u * 9 + v * 4),
		});
		cloth(s, g, BLACK, M.satin, {
			flat: true,
			v: [0.9, 0.955],
			fine: [4, 8],
			lift: 0.001,
			fold: (u, v) => 0.004 * Math.sin(u * 9 + v * 4),
		});
		cloth(s, g, BLACK, M.satin, {
			flat: true,
			v: [0.84, 0.865],
			fine: [4, 8],
			lift: 0.001,
			fold: (u, v) => 0.004 * Math.sin(u * 9 + v * 4),
		});
	}
}
