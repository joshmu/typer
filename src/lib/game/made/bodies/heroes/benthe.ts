// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Benthe. She comes from where there is no light at all, and she has brought up
 * the only one there was: a glass float somebody's net lost, with something
 * burning in it. She swims in air as if it were only thinner water. Nothing
 * about her is in a hurry until the mantle shuts, and then she is somewhere
 * else.
 */
import * as THREE from "three";
import { Lag } from "../../physics/lag";
import { type Nature, WAYS } from "../../physics/ways";
import { cloth, type Grid } from "../cloth";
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

const WINE = 0x4a1722;
const DEEP = 0x170a12;
const ROSE = 0x9c6a66;
const AMBER = 0xff8d20;
const SPARK = 0x9a3c14;
/**
 * Neither falls nor stands. What stops her is drag, what moves her is the
 * mantle, and an arm that has hold of the road is a rope.
 */
export const phys: {
	mass: number;
	tall: number;
	way: Nature;
	/** How high she hangs, slow and fast. */
	hover: [number, number];
	/** Speed that one arm gives her when it takes hold. */
	haul: number;
	/**
	 * One closing of the mantle: speed it gives, how long it lasts, how far she
	 * is thrown on.
	 */
	jet: { push: number; shut: number; open: number };
	/**
	 * Road between one hold and the next, share of it held, and the speed above
	 * which she no longer bothers.
	 */
	hold: { long: number; duty: number; until: number };
	/** The lamp: how heavy, how far out, and how slowly it swings. */
	lamp: { hz: number; damp: number; out: number; light: number; reach: number };
} = {
	mass: 58,
	tall: 2.05,
	/**
	 * Slower to stop and softer in the air than the plain one: she weighs less
	 * than what she carries.
	 */
	way: {
		...WAYS.hover,
		hz: 0.62,
		quiet: 0.32,
		slack: 0.95,
		least: 0.8,
		sink: 0.16,
		miss: { ...WAYS.hover.miss, turn: 6.5, up: 1.0 },
		touch: [],
	},
	hover: [0.12, 0.4],
	haul: 0.4,
	jet: { push: 1.9, shut: 0.16, open: 0.75 },
	hold: { long: 2.5, duty: 0.4, until: 5.4 },
	lamp: { hz: 0.95, damp: 0.24, out: 0.6, light: 2.2, reach: 7 },
};
const N = 6;
const AZ = [38, -38, 96, -96, 150, -150].map((d) => (d * Math.PI) / 180);
/** Round the ring, in order, for the web. */
const ROUND = [1, 0, 2, 4, 5, 3];
const ROW = 12;
const ARM = 1.42;
const root = (i: number) =>
	V(-0.01 - Math.cos(AZ[i]) * 0.1, 1.045, Math.sin(AZ[i]) * 0.112);
const arms = AZ.map((a, i) => {
	const p = root(i);
	const o = V(-Math.cos(a), 0, Math.sin(a));
	const at = (r: number, y: number): [number, number, number] => [
		p.x + o.x * r,
		y,
		p.z + o.z * r,
	];
	return chain(
		`a${i}`,
		"head",
		[
			[p.x, p.y, p.z],
			at(0.11, 0.86),
			at(0.21, 0.6),
			at(0.27, 0.32),
			at(0.27, 0.02),
			at(0.21, -0.26),
			at(0.14, -0.34),
		],
		{ rows: ROW, mass: 1, thick: 0.02 },
	);
});
const LAMP = V(-0.66, 0.98, 0);
const holds = ([1, -1] as const).map((s, i) =>
	chain(
		`l${i}`,
		"head",
		[
			[-0.115, 1.05, 0.04 * s],
			[-0.26, 0.93, 0.13 * s],
			[-0.42, 0.86, 0.15 * s],
			[-0.56, 0.87, 0.1 * s],
			[-0.66, 0.9, 0.02 * s],
			[-0.75, 0.98, 0.0],
		],
		{ rows: 13, mass: 0.5, thick: 0.015 },
	),
);
const M1 = V(0.1, 1.5, 0);
const M2 = V(0.235, 1.8, 0);
const TIP = V(0.4, 2.12, 0);
const spine = new THREE.CatmullRomCurve3([
	V(0.0, 1.2, 0),
	V(0.05, 1.36, 0),
	M1.clone(),
	M2.clone(),
	TIP.clone(),
]);
const girth = (t: number) =>
	0.155 +
	0.045 * Math.sin(Math.min(1, t * 1.9) * Math.PI * 0.62) -
	0.185 * Math.pow(t, 2.1);
const fin = (n: "R" | "L", s: 1 | -1): Grid => ({
	name: `fin${n}`,
	cols: 10,
	rows: 4,
	pin: (u) => (u < 0.36 ? "m1" : u < 0.74 ? "m2" : "m3"),
	mass: 0.3,
	thick: 0.006,
	stiff: 0,
	drag: 0.7,
	at: (u, v) => {
		const t = 0.2 + 0.76 * u;
		const p = spine.getPoint(t);
		const d = spine.getTangent(t);
		const o = V(0.3, 0.1, s * 0.95);
		o.addScaledVector(d, -o.dot(d)).normalize();
		const w = 0.185 * Math.pow(Math.sin(Math.PI * (0.1 + 0.86 * u)), 0.8);
		return p
			.addScaledVector(o, girth(t) * 0.94 + w * v)
			.addScaledVector(d, -0.06 * v * (1 - u));
	},
});
const finR = fin("R", 1);
const finL = fin("L", -1);
const rope = chain(
	"line",
	"m2",
	[
		[0.2, 1.8, -0.23],
		[0.26, 1.72, -0.26],
		[0.28, 1.55, -0.27],
		[0.29, 1.35, -0.27],
		[0.3, 1.13, -0.27],
	],
	{ rows: 8, mass: 0.3, thick: 0.01 },
);
const grids = [...arms, ...holds, finR, finL, rope];
const joints: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "head", at: [0, 1.15, 0], up: "root" },
	{ name: "m1", at: [0.03, 1.32, 0], up: "head" },
	{ name: "m2", at: [0.13, 1.58, 0], up: "m1" },
	{ name: "m3", at: [0.255, 1.84, 0], up: "m2" },
	{ name: "lidR", at: [-0.075, 1.175, 0.12], up: "head" },
	{ name: "lidL", at: [-0.075, 1.175, -0.12], up: "head" },
	{ name: "pipe", at: [-0.06, 1.04, 0.0], up: "head" },
	{ name: "hat", at: [LAMP.x, LAMP.y, 0], up: "root" },
	{ name: "bare", at: [-0.12, 1.05, 0], up: "head" },
];
function make(s: Sculpt) {
	s.limbs((n) =>
		/^a\d/.test(n)
			? Number(n[1]) + 1
			: /^l\d\./.test(n)
				? 10 + Number(n[1])
				: /^hat/.test(n)
					? 20
					: 0,
	);
	const P = (v: THREE.Vector3): [number, number, number] => [v.x, v.y, v.z];
	const lerp = (g: Grid, v: number) => {
		const f = clamp(v) * (g.rows - 1);
		const a = Math.min(g.rows - 2, Math.floor(f));
		return g
			.at(0, a / (g.rows - 1))
			.lerp(g.at(0, (a + 1) / (g.rows - 1)), f - a);
	};
	// ---- mantle: tall, heavy, a hood that is all of her
	s.of(M.slick, WINE);
	for (let i = 0; i < 22; i++) {
		const t0 = i / 22;
		const t1 = (i + 1) / 22;
		const a = spine.getPoint(t0);
		const b = spine.getPoint(t1);
		const j = t0 < 0.16 ? "head" : t0 < 0.42 ? "m1" : t0 < 0.72 ? "m2" : "m3";
		s.rod(
			j,
			P(a),
			P(b),
			Math.max(0.012, girth(t0)),
			Math.max(0.01, girth(t1)),
			0.03,
		);
	}
	s.egg("head", [-0.015, 1.15, 0], [0.135, 0.12, 0.15], [0, 0, 0], 0.06).egg(
		"head",
		[-0.005, 1.055, 0],
		[0.12, 0.06, 0.125],
		[0, 0, 0],
		0.05,
	);
	s.both((k) => {
		s.egg(
			"head",
			[-0.065, 1.165, 0.115 * k],
			[0.068, 0.058, 0.05],
			[0, 0.35 * k, 0.1],
			0.03,
		)
			.rod(
				"head",
				[-0.13, 1.215, 0.085 * k],
				[0.02, 1.245, 0.135 * k],
				0.02,
				0.03,
				0.03,
			)
			.egg(
				"head",
				[-0.09, 1.168, 0.158 * k],
				[0.043, 0.03, 0.026],
				[0, 0.42 * k, 0.12],
				0.01,
				true,
			);
	});
	const bump = (x: number, y: number, z: number) => {
		const h = smooth(1.15, 1.6, y);
		return (
			0.0035 * Math.sin(x * 46 + y * 15) * Math.sin(z * 52 + 2) * (0.4 + h) +
			0.006 * Math.sin(Math.atan2(z, x - 0.12) * 11) * h * smooth(2.1, 1.7, y)
		);
	};
	const f0 = s.points;
	s.skin(0.0115, along([0.35, 1, 0]), bump, 0.07, 0.07);
	s.hold(f0, "head", (p) => 1 - smooth(1.24, 1.36, p.y));
	const deep = new THREE.Color().setHex(DEEP, THREE.SRGBColorSpace);
	const rose = new THREE.Color().setHex(ROSE, THREE.SRGBColorSpace);
	s.paint((p, n, c) => {
		c.lerp(deep, 0.8 * smooth(1.25, 1.95, p.y));
		if (n.x < -0.1 && p.y < 1.14) {
			c.lerp(rose, 0.5 * smooth(1.16, 1.05, p.y));
		}
		const band = Math.sin(
			p.y * 38 + 2.2 * Math.sin(Math.atan2(p.z, p.x - 0.1) * 2),
		);
		if (p.y > 1.3) {
			c.lerp(rose, 0.3 * smooth(0.7, 0.98, band));
		}
	});
	// skin that has come up in points, along the ridge and over the eyes
	const r = rng(29);
	{
		const all = [...s.spots()].slice(f0);
		for (const q of all) {
			const ridge = q.p.y > 1.28 && q.p.y < 1.62 && q.n.x > 0.75 && r() < 0.022;
			const brow =
				q.p.y > 1.2 &&
				q.p.y < 1.26 &&
				q.p.x < -0.02 &&
				Math.abs(q.p.z) > 0.06 &&
				q.n.y > 0.3 &&
				r() < 0.1;
			if (!ridge && !brow) {
				continue;
			}
			s.of(M.slick, WINE).hued(q.c.clone().multiplyScalar(1.1));
			s.blade(
				"",
				q.p.clone().addScaledVector(q.n, -0.006),
				q.n.clone().add(V(ridge ? 0.5 : 0.7, ridge ? 0.9 : 0.5, 0)),
				q.f,
				ridge ? 0.022 + 0.022 * r() : 0.03 + 0.05 * r(),
				0.026,
				0.45,
				q.w,
			);
		}
	}
	// ---- eyes: old, gold, and the wrong shape
	s.both((k) => {
		const c = V(-0.098, 1.166, 0.147 * k);
		const n = V(-0.62, 0.02, 0.78 * k).normalize();
		const u = V(0, 1, 0).addScaledVector(n, -n.y).normalize();
		const w = new THREE.Vector3().crossVectors(u, n).normalize();
		const disc = (
			a: number,
			b: number,
			lift: number,
			mat: number,
			hue: number,
		) => {
			s.of(mat, hue);
			const seg = 18;
			const mid = s.vert(
				c.clone().addScaledVector(n, lift + 0.01),
				n,
				[[s.bone("head"), 1]],
				u,
			);
			const ids = Array.from({ length: seg }, (_, i) => {
				const A = (i / seg) * tau;
				const x = Math.cos(A);
				const y = Math.sin(A);
				return s.vert(
					c
						.clone()
						.addScaledVector(w, x * a)
						.addScaledVector(u, y * b)
						.addScaledVector(n, lift),
					n
						.clone()
						.addScaledVector(w, x * 0.5)
						.addScaledVector(u, y * 0.5)
						.normalize(),
					[[s.bone("head"), 1]],
					u,
				);
			});
			for (let i = 0; i < seg; i++) {
				s.tri(mid, ids[i], ids[(i + 1) % seg]);
			}
		};
		disc(0.044, 0.033, -0.004, M.leather, 0x120507);
		disc(0.037, 0.026, 0.001, M.bulb, 0x9c6a1c);
		s.of(M.leather, 0x050303);
		const W = [
			[-0.029, 0.011],
			[-0.0145, -0.012],
			[0, 0.003],
			[0.0145, -0.012],
			[0.029, 0.011],
		] as const;
		for (let i = 0; i < 4; i++) {
			const a = W[i];
			const b = W[i + 1];
			const q = (o: readonly [number, number]): [number, number, number] =>
				P(
					c
						.clone()
						.addScaledVector(w, o[0])
						.addScaledVector(u, o[1])
						.addScaledVector(n, 0.0115 - 6 * o[0] * o[0]),
				);
			s.bar("head", q(a), q(b), 0.0056, 0.0056, 6);
		}
		const lid = `lid${k > 0 ? "R" : "L"}`;
		s.of(M.slick, 0x451120)
			.egg(
				lid,
				P(c.clone().addScaledVector(u, 0.021).addScaledVector(n, 0.004)),
				[0.054, 0.019, 0.024],
				[0.0, 0.67 * k, 0.16],
				0.01,
			)
			.skin(0.007, along([1, 0, 0]), 0, 0.02, 0.03);
	});
	// the pipe she goes by
	s.of(M.slick, 0x7c2f34)
		.rod("pipe", [-0.03, 1.045, 0], [-0.13, 0.985, 0], 0.045, 0.034, 0.02)
		.rod("pipe", [-0.07, 1.02, 0], [-0.17, 0.955, 0], 0.022, 0.024, 0.01, true)
		.skin(0.0075, along([1, 0.5, 0]), 0, 0.02, 0.03);
	// ---- arms, with a web between them like the lining of a coat
	const thick = (v: number) => 0.056 * Math.pow(1 - v, 0.72) + 0.0095;
	const inside = (i: number) => V(Math.cos(AZ[i]), 0, -Math.sin(AZ[i]));
	const pale = new THREE.Color().setHex(0xe0a595, THREE.SRGBColorSpace);
	arms.forEach((g, i) => {
		s.of(M.slick, WINE);
		for (let j = 0; j < 40; j++) {
			const v0 = j / 40;
			const v1 = (j + 1) / 40;
			s.rod(
				`a${i}.0.${Math.round((v0 + v1) * 0.5 * (ROW - 1))}`,
				P(lerp(g, v0)),
				P(lerp(g, v1)),
				thick(v0),
				thick(v1),
				0.02,
			);
		}
		const a = s.points;
		s.skin(
			0.0126,
			along([0, -1, 0]),
			(x, y, z) => 0.0009 * Math.sin(y * 51) * Math.sin(x * 60 + z * 47),
			0.085,
			0.05,
		);
		let q = 0;
		const inn = inside(i);
		s.paint((p, n, c) => {
			if (q++ < a) {
				return;
			}
			const d = n.x * inn.x + n.z * inn.z;
			c.lerp(pale, 0.85 * smooth(0.25, 0.7, d));
			if (d < 0.2) {
				c.lerp(deep, 0.35 * smooth(0.6, -0.3, p.y));
			}
		});
		for (let j = 0; j < 19; j++) {
			const v = 0.12 + j * 0.043;
			const p = lerp(g, v);
			const t = lerp(g, Math.min(1, v + 0.03))
				.sub(lerp(g, v - 0.03))
				.normalize();
			const n = inn.clone().addScaledVector(t, -inn.dot(t)).normalize();
			const sd = new THREE.Vector3().crossVectors(t, n);
			const R = thick(v);
			const rr = R * 0.36 + 0.002;
			for (const e of [1, -1]) {
				const c = p
					.clone()
					.addScaledVector(n, R * 0.86)
					.addScaledVector(sd, e * R * 0.42)
					.addScaledVector(t, e * 0.01);
				const b = `a${i}.0.${Math.round(v * (ROW - 1))}`;
				s.of(M.skin, 0xf0cbbb).bar(
					b,
					P(c),
					P(c.clone().addScaledVector(n, rr * 0.8)),
					rr * 0.8,
					rr,
					8,
					0.58,
				);
			}
		}
		// lights of her own, a row down each arm. Dull, while she has the other
		s.of(M.bulb, SPARK);
		for (let j = 0; j < 9; j++) {
			const v = 0.16 + j * 0.088;
			const p = lerp(g, v);
			const t = lerp(g, Math.min(1, v + 0.03))
				.sub(lerp(g, v - 0.03))
				.normalize();
			const n = inn.clone().negate().addScaledVector(t, inn.dot(t)).normalize();
			const R = thick(v);
			const c = p.addScaledVector(n, R * 0.92);
			s.egg(
				`a${i}.0.${Math.round(v * (ROW - 1))}`,
				P(c),
				[0.0125 - j * 0.0007, 0.0125 - j * 0.0007, 0.0125 - j * 0.0007],
				[0, 0, 0],
				0.001,
			);
		}
		s.skin(0.0068, along([0, 1, 0]), 0, 0.02, 0.02);
	});
	{
		const vm = 0.7;
		const nv = 14;
		const nu = 9;
		const hold = (i: number, v: number, k: number): [number, number][] => {
			const f = v * (ROW - 1);
			const a = Math.min(ROW - 2, Math.floor(f));
			return [
				[s.bone(`a${i}.0.${a}`), (1 - (f - a)) * k],
				[s.bone(`a${i}.0.${a + 1}`), (f - a) * k],
			];
		};
		for (let e = 0; e < N; e++) {
			const A = ROUND[e];
			const B = ROUND[(e + 1) % N];
			const deepEdge = e === 0 ? 0.62 : 1;
			for (const side of [1, -1]) {
				const ids: number[][] = [];
				for (let j = 0; j <= nv; j++) {
					const row: number[] = [];
					for (let q = 0; q <= nu; q++) {
						const t = q / nu;
						const cut = 1 - 0.36 * Math.pow(Math.sin(Math.PI * t), 0.8);
						const v = (j / nv) * vm * cut * deepEdge;
						const a = lerp(arms[A], v);
						const b = lerp(arms[B], v);
						const p = a.clone().lerp(b, t);
						const o = V(p.x, 0, p.z).normalize();
						const fold = 0.018 * Math.sin(t * Math.PI * 3) * (j / nv);
						p.addScaledVector(
							o,
							(0.045 * Math.sin(Math.PI * t) + fold) * (j / nv) -
								0.012 +
								side * 0.0035,
						);
						const n = o
							.clone()
							.add(V(0, 0.45, 0))
							.normalize()
							.multiplyScalar(side);
						const c =
							side > 0
								? new THREE.Color()
										.setHex(0x4a1322, THREE.SRGBColorSpace)
										.lerp(deep, 0.4 * (j / nv))
								: new THREE.Color().setHex(0x8f3a3c, THREE.SRGBColorSpace);
						if (j === nv) {
							c.lerp(pale, 0.6);
						}
						row.push(
							s.vert(
								p,
								n,
								[...hold(A, v, 1 - t), ...hold(B, v, t)],
								V(0, -1, 0),
								side > 0 ? 0.9 : 0.75,
								c,
								M.slick,
							),
						);
					}
					ids.push(row);
				}
				for (let j = 0; j < nv; j++) {
					for (let q = 0; q < nu; q++) {
						s.tri(ids[j][q], ids[j][q + 1], ids[j + 1][q + 1]).tri(
							ids[j][q],
							ids[j + 1][q + 1],
							ids[j + 1][q],
						);
					}
				}
			}
		}
	}
	// two that are longer and finer, and have only ever held one thing
	holds.forEach((g, i) => {
		s.of(M.slick, 0x7e2833);
		const w = (v: number) =>
			0.027 -
			0.013 * Math.sin(Math.min(1, v * 1.5) * Math.PI * 0.5) +
			0.016 * Math.exp(-(((v - 0.84) / 0.13) ** 2));
		for (let j = 0; j < 36; j++) {
			const v0 = j / 36;
			const v1 = (j + 1) / 36;
			s.rod(
				`l${i}.0.${Math.round((v0 + v1) * 6)}`,
				P(lerp(g, v0)),
				P(lerp(g, v1)),
				w(v0),
				w(v1),
				0.012,
			);
		}
		s.skin(0.007, along([-1, 0, 0]), 0, 0.05, 0.03);
	});
	// ---- fins
	for (const g of [finR, finL]) {
		cloth(s, g, 0x5e1a2a, M.slick, {
			under: 0x8a3e40,
			fine: [4, 4],
			fold: (u, v) => 0.006 * v * Math.sin(u * 60),
			tone: (u, v) => 1 + 0.5 * smooth(0.8, 1, v),
		});
	}
	// ---- what the sea and the people on it have done to her
	{
		const at = V(0.15, 1.7, -0.105);
		const d = V(-0.1, -0.42, 0.9).normalize();
		const out = at.clone().addScaledVector(d, -0.27);
		s.of(M.iron, 0x4b4641)
			.bar(
				"m2",
				P(at.clone().addScaledVector(d, 0.03)),
				P(out),
				0.0115,
				0.0135,
				8,
			)
			.bar(
				"m2",
				P(out),
				P(out.clone().addScaledVector(d, -0.05)),
				0.024,
				0.018,
				8,
				0.5,
			)
			.block(
				"m2",
				P(at.clone().addScaledVector(d, -0.035)),
				[0.018, 0.1, 0.012],
				[0.5, 0.2, 0.4],
				0.003,
			);
		s.of(M.slick, 0xc98d80);
		for (let i = 0; i < 8; i++) {
			const a = (i / 8) * tau;
			const u = V(1, 0, 0).addScaledVector(d, -d.x).normalize();
			const w = new THREE.Vector3().crossVectors(d, u);
			const q = at
				.clone()
				.addScaledVector(d, -0.008)
				.addScaledVector(u, Math.cos(a) * 0.02)
				.addScaledVector(w, Math.sin(a) * 0.02);
			s.egg("m2", P(q), [0.015, 0.015, 0.015], [0, 0, 0], 0.012);
		}
		s.skin(0.008, along([0, 1, 0]), 0, 0.02, 0.03);
		s.of(M.leather, 0x8b7a58);
		for (let j = 0; j < 20; j++) {
			const a = lerp(rope, j / 20);
			const b = lerp(rope, (j + 1) / 20);
			const t = b.clone().sub(a).normalize();
			s.rod(
				`line.0.${Math.round(((j + 0.5) / 20) * 7)}`,
				P(
					a
						.clone()
						.add(V(Math.sin(j * 1.7) * 0.004, 0, Math.cos(j * 1.7) * 0.004)),
				),
				P(b),
				0.0085,
				0.0085,
				0.004,
			);
			void t;
		}
		s.skin(0.0062, along([0.3, -1, 0.3]), 0, 0.03, 0.02);
		for (let i = 0; i < 7; i++) {
			s.blade(
				"line.0.7",
				lerp(rope, 1),
				V(0.25 * Math.sin(i * 2.3), -1, 0.3 * Math.cos(i * 1.7)),
				V(0, 0, 1),
				0.07 + 0.02 * (i % 3),
				0.007,
				0.4,
			);
		}
	}
	{
		const q = rng(5);
		for (let i = 0; i < 26; i++) {
			const t = 0.42 + 0.42 * q() * q();
			const a = -1.9 + (q() - 0.5) * 1.5 + (i % 5 === 0 ? 2.6 : 0);
			const p = spine.getPoint(t);
			const d = spine.getTangent(t);
			const u = V(0, 0, 1);
			const w = new THREE.Vector3().crossVectors(d, u).normalize();
			const n = u
				.multiplyScalar(Math.sin(a))
				.addScaledVector(w, Math.cos(a))
				.normalize();
			const R = girth(t) - 0.004;
			const c = p.addScaledVector(n, R);
			const h = 0.012 + 0.012 * q();
			const rr = 0.01 + 0.011 * q();
			s.of(M.bone, 0xc6baa2).bar(
				t < 0.42 ? "m1" : t < 0.72 ? "m2" : "m3",
				P(c),
				P(c.clone().addScaledVector(n, h)),
				rr,
				rr * 0.55,
				7,
				0.55,
			);
		}
	}
	lamp(s);
	// where she held it there is only the habit
	s.of(M.slick, WINE)
		.egg("bare", [-0.1, 1.05, 0], [0.01, 0.01, 0.01], [0, 0, 0], 0.001)
		.skin(0.008, along([0, 1, 0]), 0, 0.01, 0.02);
}
/**
 * A glass float in what is left of its net. Whatever burns in it was there
 * before she found it.
 */
function lamp(s: Sculpt) {
	const c = LAMP;
	const h = "hat";
	const R = 0.112;
	const at = (x: number, y: number, z: number): [number, number, number] => [
		c.x + x,
		c.y + y,
		c.z + z,
	];
	s.of(M.bulb, AMBER)
		.egg(h, at(0, 0, 0), [R * 0.93, R * 0.93, R * 0.93], [0, 0, 0], 0.01)
		.skin(0.014, along([0, 1, 0]), 0, 0.01, 0.02);
	s.of(M.bulb, 0xffe6ae);
	for (let i = 0; i < 5; i++) {
		const a = i * 1.26;
		s.blade(
			h,
			V(...at(0, -R * 0.55, 0)),
			V(Math.cos(a) * 0.32, 1, Math.sin(a) * 0.32),
			V(Math.cos(a), 0, Math.sin(a)),
			R * 1.52,
			R * 0.55,
			0.5,
		);
	}
	s.of(M.leather, 0x33281c);
	const cord = (p: (t: number) => THREE.Vector3, n: number, w: number) => {
		for (let i = 0; i < n; i++) {
			const a = p(i / n);
			const b = p((i + 1) / n);
			s.rod(h, at(a.x, a.y, a.z), at(b.x, b.y, b.z), w, w, 0.003);
		}
	};
	const Q = R * 1.04;
	const sph = (th: number, ph: number) =>
		V(
			Math.sin(th) * Math.cos(ph) * Q,
			Math.cos(th) * Q,
			Math.sin(th) * Math.sin(ph) * Q,
		);
	for (let k = 0; k < 7; k++) {
		for (const d of [1, -1]) {
			cord((t) => sph(0.32 + t * 2.5, k * (tau / 7) + d * t * 1.8), 12, 0.0038);
		}
	}
	for (const th of [0.32, 2.82]) {
		cord((t) => sph(th, t * tau), 12, 0.0072);
	}
	cord(
		(t) =>
			V(
				Math.sin(t * Math.PI) * 0.035,
				Q * 0.95 + Math.sin(t * Math.PI) * 0.05,
				(t - 0.5) * 0.05,
			),
		8,
		0.0065,
	);
	s.skin(0.0056, along([0.4, 1, 0.3]), 0, 0.01, 0.02);
	for (let i = 0; i < 6; i++) {
		s.blade(
			h,
			V(...at(Math.sin(i * 2) * 0.03, -Q * 0.94, Math.cos(i * 2.6) * 0.03)),
			V(0.4 * Math.sin(i * 1.7), -1, 0.4 * Math.cos(i)),
			V(1, 0, 0),
			0.05 + (0.04 * (i % 3)) / 2,
			0.01,
			0.3,
		);
	}
}
class Benthe extends PacedHero {
	/** The lamp of the scene. */
	lamp = {
		at: V(),
		hue: new THREE.Color(),
		k: 0,
		big: 1,
		reach: phys.lamp.reach,
	};
	private shut = 9;
	private squeeze = new Lag();
	private tilt = new Lag();
	private lx = new Lag();
	private ly = new Lag();
	private lz = new Lag();
	private roll = new Lag();
	private yaw = new Lag();
	private ph = 0;
	private wave = 0;
	private paws = Array.from({ length: 4 }, () => new Paw());
	private tips = Array.from({ length: 4 }, () => V());
	private grips = [false, false, false, false];
	private works = [1, 1, 1, 1];
	private spread = new Lag();
	private ripple = 0;
	private bright = 1;
	private glow = 0;
	private lampAt = V();
	private trail = 0;
	private spin = 9;
	private pose: { back: number; open: number; curl: number; ahead: number } = {
		back: 0,
		open: 0.3,
		curl: 0,
		ahead: 0,
	};
	constructor() {
		super(benthe);
		this.soften();
		for (const f of [...arms, ...holds, rope]) {
			this.flex[f.name].pts.floor = (x, z) => this.floor(x, z);
		}
	}
	get stride() {
		return this.ph;
	}
	reset() {
		super.reset();
		for (const p of this.paws) {
			p.reset();
		}
	}
	tap(good: boolean, ch = "", streak = 0) {
		super.tap(good, ch, streak);
		this.bright = Math.min(1.25, this.bright + (good ? 0.05 : -0.4));
		if (good && ch === " " && this.lastWord > 2) {
			this.jet(clamp(0.5 + this.lastWord * 0.09, 0, 1.3));
		}
		if (!good) {
			this.squeeze.v -= 5;
			this.spread.v += 9;
		}
	}
	hop(s = 0.5) {
		super.hop(s);
		this.jet(1);
	}
	/** The mantle shuts, and she goes. */
	private jet(k: number) {
		if (this.shut < 0.3) {
			return;
		}
		this.shut = 0;
		const h = this.head2;
		this.way.vx += h.x * phys.jet.push * k;
		this.way.vz += h.z * phys.jet.push * k;
		this.way.vy += 0.45 * k;
		this.squeeze.v -= 7 * k;
	}
	act(w: Parameters<PacedHero["act"]>[0]) {
		super.act(w);
		if (w === "cheer") {
			this.spin = 0;
		}
		if (w === "notice") {
			this.jet(0.6);
		}
	}
	/** The mantle bent back from the face by this much, joint by joint, late. */
	private hood(back: number, side = 0) {
		const q = 1 + this.squeeze.a;
		const p = this.p;
		p.r("m1", side * 0.3, 0, -back * 0.66)
			.r("m2", side * 0.4, 0, -back * 0.22)
			.r("m3", side * 0.5, 0, -back * 0.1);
		p.b("m1").scale.set(q, 1 / Math.sqrt(Math.max(0.4, q)), q);
		const blink = Math.max(0, Math.sin(this.t * 0.83)) ** 60;
		const hurt =
			this.trip < 0.4 || (this.act_ === "notice" && this.actT < 0.6) ? 1 : 0;
		for (const [n, z] of [
			["R", 1],
			["L", -1],
		] as const) {
			p.m(`lid${n}`, 0, -0.022 * blink + 0.012 * hurt, 0).r(
				`lid${n}`,
				0,
				0,
				0.1 * hurt * z * 0,
			);
		}
	}
	protected run(dt: number) {
		const { p, g, v } = this;
		const F = phys;
		const still = 1 - g;
		const fast = smooth(0.9, 5.2, this.pace);
		if (this.keyT > 1.5 && g > 0.5 && this.shut > mix(1.15, 0.72, fast)) {
			this.jet(0.8);
		}
		this.shut += dt;
		this.spin += dt;
		this.wave += dt * (1.6 + 0.55 * v);
		this.ripple += dt * (3.2 + 1.1 * v);
		this.bright += (1 - this.bright) * (1 - Math.exp(-dt * 1.4));
		this.squeeze.step(
			dt,
			0.1 * Math.sin(this.t * 1.9) * (0.5 + 0.5 * still),
			0,
			1.5,
			0.42,
			-0.34,
			0.24,
		);
		const dash = Math.exp(-this.shut * 3.2) * g;
		const W = this.way;
		const hang = clamp(this.over, -0.34, 0.6);
		this.tilt.step(
			dt,
			mix(0.12, 1.42, fast) +
				0.35 * dash -
				clamp(-this.ax * 0.03, 0, 0.7) +
				0.55 * this.climb * -1,
			clamp(-this.ax * 0.18, -5, 5),
			0.85,
			0.36,
			-0.5,
			1.7,
		);
		this.roll.step(
			dt,
			this.bank * 1.9 + 0.07 * Math.sin(this.t * 0.7),
			0,
			0.7,
			0.32,
			-1.1,
			1.1,
		);
		this.yaw.step(
			dt,
			clamp(-this.turn * 0.25, -0.5, 0.5) + 0.06 * Math.sin(this.t * 0.53),
			0,
			0.8,
			0.35,
			-0.9,
			0.9,
		);
		const hurt =
			this.trip < 0.9 ? Math.exp(-this.trip * 3) * Math.sin(this.trip * 11) : 0;
		const high =
			mix(F.hover[0], F.hover[1], fast) +
			0.055 * Math.sin(this.t * 1.25) +
			hang -
			0.1 * this.climb;
		const look = still * this.back;
		const turnOver = this.spin < 1.1 ? smooth(0, 1.1, this.spin) * tau : 0;
		p.m("root", -this.tie.a, high, this.side);
		p.b("root").quaternion.setFromEuler(
			EU.set(this.roll.a + W.roll * 0.8, 0, 0),
		);
		const lean = 0.08 + 0.52 * fast + 0.3 * dash + 0.55 * hurt;
		p.r(
			"head",
			turnOver + 0.3 * hurt,
			this.yaw.a + 2.2 * look + W.twist * 0.7,
			lean * 0.55 - this.slope * 0.4 + W.pitch * 0.6,
		);
		this.hood(
			0.1 + this.tilt.a,
			this.roll.a * -0.5 + 0.1 * Math.sin(this.t * 0.9),
		);
		p.r("pipe", 0, 0, -0.6 * dash);
		this.spread.step(
			dt,
			0.3 +
				0.1 * Math.sin(this.t * 1.9 - 0.8) +
				0.28 * smooth(0.18, 0.55, this.shut) * Math.exp(-this.shut * 1.6) * g -
				0.24 * dash +
				0.3 * this.blast +
				0.75 * Math.exp(-this.trip * 3.2),
			0,
			1.6,
			0.4,
			0.02,
			1.25,
		);
		this.pose = {
			back:
				mix(0.08, 1.62, fast) + 0.3 * dash - clamp(-this.ax * 0.045, 0, 0.9),
			open: this.spread.a,
			curl:
				mix(0.75, 0.4, fast) - 0.6 * dash + 1.5 * Math.exp(-this.trip * 3.5),
			ahead: 0,
		};
		// she has hold of the road, and lets go of it. Fast, she has no use for it
		const rate = Math.max(v, 0.6) / F.hold.long;
		this.ph = (this.ph + dt * rate * (g > 0.05 ? 1 : 0)) % 1;
		const use = 1 - smooth(F.hold.until - 0.8, F.hold.until, this.pace);
		this.trail += (use - this.trail) * (1 - Math.exp(-dt * 5));
		const S = g < 0.3;
		this.standing.length = 0;
		for (let i = 0; i < 4; i++) {
			const z = i % 2 ? -1 : 1;
			const w = this.paws[i].step(
				this,
				dt,
				(this.ph + [0, 0.5, 0.27, 0.77][i]) % 1,
				F.hold.duty,
				rate,
				(i < 2 ? mix(-0.26, -0.18, fast) : 0.04) + (S ? 0.05 * z : 0),
				(i < 2 ? 0.26 : 0.42) * z,
				0.26,
				S,
			);
			this.tips[i].copy(w);
			if (this.paws[i].hit && i < 2 && g > 0.5 && this.pace < F.hold.until) {
				this.way.vx += this.head2.x * F.haul;
				this.way.vz += this.head2.z * F.haul;
			}
			this.works[i] +=
				((i < 2 || this.pace < 1.6 || S ? 1 : 0) - this.works[i]) *
				(1 - Math.exp(-dt * 4));
			this.grips[i] =
				this.paws[i].f.down &&
				this.works[i] > 0.6 &&
				this.trail > 0.5 &&
				this.away < 0.3 &&
				this.climb < 2;
		}
		// the lamp goes where she looks, a little after her
		this.hang3(dt, 0.0 + mix(-0.02, 0.1, fast), 0);
	}
	private hang3(dt: number, up: number, side: number) {
		const L = phys.lamp;
		const k = this.gone ? 0.4 : 1;
		this.lx.step(
			dt,
			0,
			clamp(this.ax * 0.45, -20, 20) * k + this.tie.v * 1.2,
			L.hz,
			L.damp,
			-0.2,
			0.24,
		);
		this.ly.step(
			dt,
			0,
			clamp(this.ay * 0.35, -12, 12),
			L.hz * 1.15,
			L.damp,
			-0.16,
			0.16,
		);
		this.lz.step(dt, side, this.turn * 2.4, L.hz, L.damp, -0.35, 0.35);
		this.place("head", P);
		P.x += -L.out + this.lx.a + 0.03 * Math.sin(this.t * 0.9);
		P.y += -0.1 + up + this.ly.a + 0.035 * Math.sin(this.t * 1.25 - 0.9);
		P.z += this.lz.a - 0.06;
		this.setLamp(P);
	}
	/** In the body's space. */
	private setLamp(at: THREE.Vector3) {
		this.lampAt.copy(at);
		const r = this.p.b("root");
		r.updateMatrix();
		MI.copy(r.matrix).invert();
		const h = this.p.b("hat");
		h.position.copy(at).applyMatrix4(MI);
		h.quaternion.setFromEuler(
			EU.set(this.lz.v * 0.12, 0, this.lx.v * 0.18 + this.lx.a * 1.2),
		);
	}
	protected odd(m: Odd, b: number, dt: number) {
		const { p, t } = this;
		const w = Math.sin(b * tau);
		const w2 = Math.cos(b * tau);
		this.grips.fill(false);
		const body = (
			y: number,
			pitch: number,
			roll: number,
			back: number,
			back2: { back: number; open: number; curl: number; ahead?: number },
		) => {
			p.m("root", 0, y, 0);
			p.b("root").quaternion.setFromEuler(EU.set(roll, 0, 0));
			p.r("head", 0, 0, pitch);
			this.hood(back, roll * -0.4);
			this.pose = { ahead: 0, ...back2 };
		};
		switch (m) {
			case "leap": {
				const k = clamp(b);
				body(0.35, 0.15 + 0.3 * (k - 0.4), 0, 0.9 - 1.1 * k, {
					back: 1.1 - 1.2 * k,
					open: 0.25 + 0.75 * smooth(0.25, 0.65, k),
					curl: 0.3,
				});
				this.hang3(dt, 0.18 - 0.1 * k, 0);
				break;
			}
			case "dive":
				body(0.6, 2.95, 0.08 * w2, -0.1 + 0.06 * w, {
					back: 2.72 + 0.05 * w,
					open: 0.1,
					curl: 0.15,
				});
				this.place("head", P);
				P.add(V(-0.12, -0.52, -0.05));
				this.setLamp(P);
				break;
			case "slide":
				body(-0.42, 0.42 + 0.03 * w, 0.18 * w2, 1.15, {
					back: 1.42,
					open: 0.32,
					curl: -0.1,
				});
				this.hang3(dt, 0.02, 0.1 * w2);
				break;
			case "swing": {
				const a = w * 0.5;
				body(0.28, 0.12 - a * 0.7, 0, 0.3 + a * 0.7, {
					back: 0.15 - a * 0.8,
					open: 0.3,
					curl: 0.9,
				});
				this.hang3(dt, -0.06, 0);
				break;
			}
			case "swim":
				body(0.2 + 0.06 * w, 0.42, 0.18 * w2, 1.1 + 0.12 * w, {
					back: 1.3 + 0.15 * w2,
					open: 0.12 + 0.3 * Math.max(0, w),
					curl: 0.3,
				});
				this.squeeze.a = -0.16 * w;
				this.hang3(dt, 0.06, 0);
				break;
			case "ride":
				body(-0.36 + 0.03 * w, 0.15, 0, 0.45 + 0.08 * w, {
					back: 0.35,
					open: 0.95,
					curl: -1.2,
				});
				this.hang3(dt, 0.1, 0);
				break;
			case "balance": {
				const s = 0.12 * Math.sin(t * 1.9) + 0.06 * Math.sin(t * 3.7 + 1);
				body(-0.16, 0.1, s, 0.2, { back: 0.05, open: 0.1, curl: 0.1 });
				this.hang3(dt, 0.0, -s * 0.8);
				break;
			}
			case "glide":
				body(0.55 + 0.06 * w, 0.12, 0.16 * w2, 0.35 + 0.1 * w, {
					back: 0.35,
					open: 1.25 + 0.12 * w,
					curl: 0.9,
				});
				this.hang3(dt, -0.05, 0);
				break;
			case "break":
				body(-0.1, 0.1, 0, 1.25, {
					back: -1.42,
					open: 0.1 + 0.05 * w,
					curl: 0,
					ahead: 1,
				});
				this.place("head", P);
				P.add(V(0.16, -0.34, -0.16));
				this.setLamp(P);
				break;
		}
	}
	protected soft(dt: number) {
		/*
		 * between one way of going and another the lamp is between two places: her
		 * arms go where it is
		 */
		this.lampAt.setFromMatrixPosition(this.mats.get("hat") as THREE.Matrix4);
		const aw = this.away;
		const mv = this.move;
		const { back, open, curl } = this.pose;
		const W = this.wave;
		const L = ARM / (ROW - 1);
		this.glow += (this.gone ? dt * 0.8 : -dt * 2) - 0;
		this.glow = clamp(this.glow);
		const hm = this.mats.get("head") as THREE.Matrix4;
		for (let i = 0; i < N; i++) {
			const f = this.flex[`a${i}`];
			f.still(0, f.want[0]);
			O.set(-Math.cos(AZ[i]), 0, Math.sin(AZ[i]));
			/*
			 * the ring turns with her head only halfway: arms hang from it, they are
			 * not nailed to it
			 */
			TV.copy(O).transformDirection(hm);
			O.lerp(TV, 0.45).normalize();
			const lag = i * 1.05;
			const inFront = O.x < 0 ? 1 : 0.8;
			for (let j = 1; j < ROW; j++) {
				const r = j / (ROW - 1);
				const wv = Math.sin(W * 1.25 - r * 4.6 + lag);
				const wz = Math.cos(W * 0.9 - r * 3.8 + lag * 1.7);
				const B =
					back *
						(Math.abs(back) > 2 || back < -1 ? 1 : 0.55 + 0.55 * r) *
						inFront +
					0.24 * wv * r -
					curl * r * r * 1.25 * (O.x < -0.2 ? 1 : 0.35) * (back > 2 ? 0 : 1);
				const op = open * (1 - 0.42 * r) * (1 + 0.15 * wz);
				DV.set(
					Math.sin(B) + O.x * op * Math.max(0.15, Math.abs(Math.cos(B))),
					-Math.cos(B),
					O.z * op * 1.05 + 0.2 * wz * r,
				).normalize();
				f.want[j]
					.copy(DV)
					.multiplyScalar((L * f.rest[j].distanceTo(f.rest[j - 1])) / L)
					.add(f.want[j - 1]);
				f.pull[j] = 1;
			}
			if (i < 4 && this.trail * this.works[i] > 0.02 && aw < 0.5) {
				const to = this.tips[i];
				const a = f.want[0];
				const down = this.grips[i];
				const last = ROW - 1;
				const k = this.trail * this.works[i];
				for (let j = 1; j < ROW; j++) {
					const r = j / last;
					const far = Math.max(0, ARM - a.distanceTo(to));
					T.lerpVectors(a, to, Math.pow(r, 0.92));
					T.y += Math.sin(Math.PI * r) * -0.04;
					T.x += Math.sin(Math.PI * r) * 0.3 * far * (i < 2 ? -0.7 : 0.9);
					T.z += Math.sin(Math.PI * r) * 0.55 * far * (i % 2 ? -1 : 1);
					f.want[j].lerp(T, k * (down ? 1 : 0.75) * smooth(0, 0.3, r));
				}
				/*
				 * it reaches for the place before it stands there, and is never simply
				 * there: the last of the way it is thrown
				 */
				if (!down) {
					for (let j = 4; j < ROW; j++) {
						f.pull[j] = 1 + 14 * k * (j / last);
					}
				}
				TV.copy(to).add(V(0, 0.018, 0));
				const on = this.take(`a${i}`, last, TV, down, dt);
				this.standing.push({ n: `a${i}.0.${last}`, on });
			} else if (i < 4) {
				f.grip(ROW - 1, false);
			}
			if (aw > 0.5) {
				if (mv === "swing" && i < 2) {
					const to = T.set(-0.06 + 0.1 * i, 2.35, 0.05 * (i ? -1 : 1));
					const a = V0.copy(f.want[0]);
					for (let j = 1; j < ROW; j++) {
						const r = j / (ROW - 1);
						f.want[j].lerpVectors(a, to, r);
						f.want[j].z += Math.sin(Math.PI * r) * (i ? -0.22 : 0.22);
						f.want[j].x += Math.sin(Math.PI * r) * -0.12;
					}
				}
				if (mv === "balance") {
					const s = i % 2 ? -1 : 1;
					for (let j = 5; j < ROW; j++) {
						const r = (j - 5) / (ROW - 6);
						f.want[j].x += (i < 2 ? -1 : i < 4 ? 0.2 : 1) * 0.3 * r;
						f.want[j].z = 0.05 * Math.cos(r * 9 + i) * s;
						f.want[j].y = Math.max(
							0.03 + 0.05 * Math.sin(r * 9 + i),
							f.want[j].y * (1 - r),
						);
					}
				}
				if (mv === "ride") {
					for (let j = 6; j < ROW; j++) {
						f.want[j].y = Math.max(0.04, f.want[j].y - 0.25 * (j - 5));
					}
				}
			}
		}
		// the two that hold it: out, under, and once round
		for (let i = 0; i < 2; i++) {
			const f = this.flex[`l${i}`];
			const s = i ? -1 : 1;
			f.still(0, f.want[0]);
			const a = f.want[0];
			const n = f.rows - 1;
			const c = this.lampAt;
			if (this.gone) {
				TV.set(
					c.x + 0.04 * Math.sin(this.t * 1.3 + i * 2),
					c.y + 0.1 * Math.sin(this.t * 0.9 + i * 1.6) + 0.05,
					c.z + s * (0.1 + 0.06 * Math.sin(this.t * 1.1)),
				);
			}
			for (let j = 1; j <= n; j++) {
				const r = j / n;
				if (r < 0.62 || this.gone) {
					const q = this.gone ? r : r / 0.62;
					const e = this.gone
						? TV
						: T.set(c.x + 0.055, c.y - 0.118, c.z + 0.055 * s);
					f.want[j].lerpVectors(a, e, q);
					f.want[j].y -= Math.sin(Math.PI * q) * 0.09;
					f.want[j].z += Math.sin(Math.PI * q) * 0.12 * s;
					f.want[j].x += Math.sin(Math.PI * q) * 0.03;
					if (this.gone && r > 0.7) {
						const u = (r - 0.7) / 0.3;
						f.want[j].y += Math.sin(u * 2.6) * 0.09;
						f.want[j].x += (1 - Math.cos(u * 2.6)) * 0.06;
					}
				} else {
					const u = (r - 0.62) / 0.38;
					const A = i ? -2.05 - u * 3.3 : -2.15 + u * 3.2;
					f.want[j].set(
						c.x + Math.cos(A) * -0.134,
						c.y + Math.sin(A) * 0.134,
						c.z + s * (0.062 - 0.085 * u),
					);
				}
				f.pull[j] = 1;
			}
		}
		// fins: one wave after another, from the front to the point
		for (const [n, s] of [
			["finR", 1],
			["finL", -1],
		] as const) {
			const f = this.flex[n];
			f.relax();
			const A = 0.1 + 0.03 * smooth(1, 6, this.pace);
			for (let j = f.cols; j < f.n; j++) {
				const c = j % f.cols;
				const r = Math.floor(j / f.cols) / (f.rows - 1);
				const u = c / (f.cols - 1);
				const k =
					Math.sin(this.ripple * 1.5 - u * 9 + (s > 0 ? 0.5 : 0)) * A * r;
				const m = this.mats.get(
					u < 0.36 ? "m1" : u < 0.74 ? "m2" : "m3",
				) as THREE.Matrix4;
				TV.set(0.9, -0.35, -0.15 * s).transformDirection(m);
				f.want[j].addScaledVector(TV, k);
			}
		}
		const lit = this.gone ? 0 : 1;
		const U = this.skin.uOwn.value;
		const flick =
			1 +
			0.05 * Math.sin(this.t * 13) * Math.sin(this.t * 7.3) +
			0.04 * Math.sin(this.t * 3.1);
		const dk = this.dark(dt);
		U.w = this.glow * (0.85 - 0.25 * dk);
		U.x = lit
			? 1.0 * flick * mix(0.75, 1.1, clamp(this.bright)) * (1 - 0.42 * dk)
			: 0.5 + 3.0 * this.glow * (0.8 + 0.2 * Math.sin(this.t * 2.2));
		U.y = clamp(
			0.35 + 0.35 * smooth(1, 6, this.pace) + (this.trip < 0.6 ? 0.6 : 0),
		);
		U.z +=
			((lit ? 0.17 : 0.0) + 0.55 * Math.exp(-this.trip * 7) - U.z) *
			(1 - Math.exp(-dt * 12));
		const l = this.lamp;
		l.k +=
			((lit ? flick * this.bright : 0.35 * this.glow) - l.k) *
			(1 - Math.exp(-dt * 14));
		l.hue.lerpColors(WARM, COLD, U.w);
		l.big = this.S * (lit ? 1.5 : 1.0);
	}
	protected late() {
		this.p.mesh.updateMatrix();
		this.lamp.at
			.copy(
				this.gone
					? P.setFromMatrixPosition(this.mats.get("head") as THREE.Matrix4)
					: P.copy(this.lampAt),
			)
			.applyMatrix4(this.p.mesh.matrixWorld);
	}
}
/**
 * The light stands a little further out than the lamp, or it would burn her
 * face white.
 */
const AHEAD = V(-0.38, 0.14, -0.1);
const P = V();
const O = V();
const TV = V();
const DV = V();
const T = V();
const V0 = V();
const MI = new THREE.Matrix4();
const EU = new THREE.Euler();
const armFlex = {
	hz: [4.2, 1.7] as [number, number],
	damp: 0.55,
	drag: 0.9,
	bend: 6e-5,
	give: 1.5e-6,
	sub: 5,
	thick: 0.014,
	full: 0.7,
};
export const benthe: Paced = {
	id: "benthe",
	hue: AMBER,
	mass: phys.mass,
	tall: phys.tall,
	way: phys.way,
	nose: 0.45,
	loses: "the lamp",
	perch: { at: [1.12, 1.62, 0.05], turn: [0.12, Math.PI, 0.1], big: 2.2 },
	joints,
	grids,
	flex: {
		...Object.fromEntries(arms.map((a) => [a.name, armFlex])),
		l0: {
			hz: [8, 8],
			damp: 0.7,
			drag: 0.3,
			bend: 1e-4,
			give: 2e-6,
			sub: 5,
			thick: 0.01,
			full: 0.6,
		},
		l1: {
			hz: [8, 8],
			damp: 0.7,
			drag: 0.3,
			bend: 1e-4,
			give: 2e-6,
			sub: 5,
			thick: 0.01,
			full: 0.6,
		},
		finR: { hz: [7, 5], damp: 0.6, drag: 0.4, bend: 6e-4, sub: 4 },
		finL: { hz: [7, 5], damp: 0.6, drag: 0.4, bend: 6e-4, sub: 4 },
		line: { drag: 1.1, sub: 5, thick: 0.012 },
	},
	make,
	body: () => new Benthe(),
};
const WARM = new THREE.Color(0xffa850);
const COLD = new THREE.Color(0x3fd0d8);
const HQ = new THREE.Quaternion();
