// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The river. They built a town in the valley, and then a dam below the town,
 * and nobody asked the river. It got up one night with the town still in it.
 * The lamps have not gone out, the bell still rings the hours, and every house
 * in there has turned its windows to the opening. It has no face. It has a
 * street, and the whole street is looking at you; now and then all of it goes
 * dark at once, from the far end up, and comes on again.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { beam, curve, done, type Held, net } from "./bulk";
import { Giant, type Lane } from "./giant";
import { hex, mix, V } from "./lay";
import {
	clamp,
	type Joint,
	K,
	M,
	type P3,
	rng,
	Sculpt,
	smooth,
} from "./sculpt";
import type { Kit, Posed } from "./statekit";
import type { Nature, Weights } from "./states";

// ---- the shape: one wave that never falls. An arch of water at every `u`,
// from the lip of it (0) to where its back runs out along the ground (1); `a`
// goes over it, from the near side (0) to the far one (1)
const H = curve([
	[0, 4.2],
	[0.05, 4.95],
	[0.11, 5.4],
	[0.18, 5.05],
	[0.3, 3.75],
	[0.45, 2.6],
	[0.62, 1.7],
	[0.82, 0.8],
	[1, 0.12],
]);
const W = curve([
	[0, 1.95],
	[0.25, 1.95],
	[0.55, 1.5],
	[0.8, 1.15],
	[1, 0.55],
]);
const X = curve([
	[0, -1.15],
	[0.15, -0.35],
	[0.4, 1.35],
	[0.7, 3.65],
	[1, 6.3],
]);
const LEAN = curve([
	[0, -3.05],
	[0.05, -2.75],
	[0.11, -1.75],
	[0.2, -0.65],
	[0.34, 0.0],
	[0.5, 0],
	[1, 0],
]);
const high = (a: number) => Math.sin(Math.PI * clamp(a)) ** 0.72;
const shell = (u: number, a: number, out = V()) => {
	const c = Math.cos(Math.PI * a);
	const h = high(a);
	const z = W(u) * Math.sign(c) * Math.abs(c) ** 0.86;
	const cord =
		0.055 * Math.sin(a * 41 + u * 5) * Math.sin(Math.PI * a) * (1 - 0.6 * u) +
		0.05 * Math.sin(a * 17 - u * 11 + 1);
	const y = H(u) * h;
	const torn =
		u < 0.1
			? (1 - u / 0.1) ** 2 *
				(0.2 * Math.abs(Math.sin(a * 19 + 0.7)) +
					0.16 * Math.abs(Math.sin(a * 43)) +
					0.1 * Math.sin(a * 7)) *
				(0.35 + 0.9 * h)
			: 0;
	return out.set(
		X(u) -
			torn +
			LEAN(u) * h ** 2.6 +
			0.85 * (1 - u) ** 3 * 4 * h * (1 - h) +
			(z > 0 ? 0.98 * z : -0.2 * z) * (1 - u) ** 1.6 +
			0.05 * Math.sin(a * 23) * (1 - u),
		y * (1 + cord * 0.5) - 0.1 - torn * 0.55 * h,
		z * (1 + cord),
	);
};
/** What holds the water: joints in five columns along it and three up it. */
const COL = [0, 0.13, 0.3, 0.55, 0.8, 1];
const ROW = [0, 0.5, 1];
const homeAt = (u: number, h: number): P3 => [
	X(u) + LEAN(u) * h ** 2.6 + 0.85 * (1 - u) ** 3 * 4 * h * (1 - h),
	H(u) * h,
	0,
];
const GRID = COL.flatMap((u, i) =>
	ROW.map((h, j) => ({ name: `s${i}${j}`, u, h, at: homeAt(u, h) })),
);
const between = (l: number[], x: number): [number, number] => {
	let i = 0;
	while (i + 2 < l.length && x > l[i + 1]) {
		i++;
	}
	const f = clamp((x - l[i]) / (l[i + 1] - l[i]));
	return [i, f * f * (3 - 2 * f)];
};
const holds = (u: number, h: number): Held => {
	const [i, f] = between(COL, u);
	const [j, g] = between(ROW, h);
	const l: Held = [];
	for (const [p, x] of [
		[i, 1 - f],
		[i + 1, f],
	] as const) {
		for (const [q, y] of [
			[j, 1 - g],
			[j + 1, g],
		] as const) {
			if (x * y > 0.004) {
				l.push([`s${p}${q}`, x * y]);
			}
		}
	}
	return l;
};
/** The opening: its middle, which way in is, and across. */
const MOUTH = V(-0.05, 2.12, 0.02);
const IN = V(0.78, 0.02, -0.62).normalize();
const SIDE = V()
	.crossVectors(V(0, 1, 0), IN)
	.normalize();
const UP = V().crossVectors(IN, SIDE).normalize();
const RINGS = [
	{ r: 1.86, deep: 0.45, n: 11, s: 0.9 },
	{ r: 1.58, deep: 1.0, n: 10, s: 0.84 },
	{ r: 1.18, deep: 1.75, n: 8, s: 0.74 },
	{ r: 0.74, deep: 2.35, n: 6, s: 0.6 },
];
/**
 * Houses that go round with the water, over its back and under the ground and
 * up the other side: how far along, where they begin, how large, how fast.
 */
const AFLOAT = [
	[0.3, 0.3, 0.9, 1],
	[0.6, 0.56, 0.86, 1.1],
	[0.5, 0.14, 0.95, 0.9],
	[0.58, 0.52, 0.82, 1.15],
	[0.66, 0.95, 0.8, 1],
	[0.72, 0.33, 0.7, 0.9],
	[0.28, 1.12, 0.9, 1.1],
	[0.82, 0.6, 0.55, 1],
] as const;
const CHURCH: P3 = [1.75, 2.55, 0.1];
const BELL: P3 = [1.75, 4.62, 0.1];
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	...GRID.map((g): Joint => ({ name: g.name, at: g.at, up: "root" })),
	...RINGS.map((r, i): Joint => {
		const p = MOUTH.clone().addScaledVector(IN, r.deep);
		return { name: `ring${i}`, at: [p.x, p.y, p.z], up: "root" };
	}),
	...AFLOAT.map(
		(_, i): Joint => ({ name: `h${i}`, at: [0, 0, 0], up: "root" }),
	),
	{ name: "church", at: CHURCH, up: "root" },
	{ name: "bell", at: BELL, up: "church" },
	{ name: "lake", at: [1.4, 0, 0], up: "root" },
	{ name: "street", at: [1.4, 0, 0], up: "root" },
	{ name: "bed", at: [1.4, 0, 0], up: "root" },
	...[0, 1, 2, 3].map(
		(i): Joint => ({ name: `fall${i}`, at: [0, 0, 0], up: "root" }),
	),
];
// ---- and what it was lying on, once it is dry: the bottom of it, deepest in
// the middle, high along the far bank, split into plates that have curled up at
// the edges
const bedAt = (x: number, z: number) => {
	const r = Math.hypot((x - 1.4) / 4.9, z / 2.25);
	return 0.1 + (0.22 + 1.25 * smooth(1.0, -1.6, z)) * smooth(0.3, 1.0, r);
};
const PLATES = (() => {
	const rnd = rng(419);
	const l: { c: THREE.Vector3; rim: THREE.Vector3[]; r: number }[] = [];
	const d = 0.92;
	const e = d * 0.866;
	const jog = (x: number, z: number) => {
		const a =
			Math.sin(Math.round(x * 50) * 12.9 + Math.round(z * 50) * 78.2) * 43758.5;
		const b = a * 1.37;
		return [
			x + 0.3 * d * (a - Math.floor(a) - 0.5),
			z + 0.3 * d * (b - Math.floor(b) - 0.5),
		];
	};
	for (let j = -3; j <= 3; j++) {
		for (let i = -6; i <= 6; i++) {
			const x = 1.4 + (i + 0.5 * (j & 1)) * d;
			const z = j * e;
			const r = Math.hypot((x - 1.4) / 4.9, z / 2.25);
			if (r > 0.98) {
				continue;
			}
			const rim = Array.from({ length: 6 }, (_, k) => {
				const a = ((k + 0.5) * Math.PI) / 3;
				const [u, v] = jog(
					x + Math.cos(a) * d * 0.577,
					z + Math.sin(a) * d * 0.577,
				);
				return new THREE.Vector3(u, bedAt(u, v), v);
			});
			const c = rim
				.reduce((a, p) => a.add(p), new THREE.Vector3())
				.multiplyScalar(1 / 6);
			for (const p of rim) {
				p.lerp(c, 0.17 + 0.07 * rnd());
			}
			l.push({ c, rim, r });
		}
	}
	return l;
})();
const MUD = 0x8a6c4a;
const DUST = 0xd8c096;
const CRACK = 0x140d08;
// ---- on paper it is a page out of a book that stands up by itself: waves cut
// out of printed sheets, one behind the other, pleated like a fan along the way
// the water runs, and the street cut out of those
/**
 * The back and the top of a wave, from where it lies on the ground to its lip;
 * and the face of it, from its foot to the same lip.
 */
const TOP = [
	[6.4, 0],
	[4.7, 0.85],
	[3.1, 2.0],
	[1.6, 3.5],
	[0.3, 4.85],
	[-1.3, 5.7],
	[-2.95, 5.65],
	[-4.15, 4.75],
	[-4.55, 3.45],
];
const FACE = [
	[1.9, 0],
	[1.0, 0],
	[0.35, 0.45],
	[-0.05, 1.35],
	[-0.25, 2.45],
	[-0.75, 3.45],
	[-1.65, 4.1],
	[-2.85, 4.15],
	[-4.42, 3.4],
];
const thru = (l: number[][]) => {
	const c = new THREE.CatmullRomCurve3(l.map(([x, y]) => V(x, y, 0)));
	return (t: number) => c.getPoint(clamp(t));
};
function pages(src: Posed): Kit {
	const s = src.sculpt();
	const rnd = rng(77);
	const PAGE = 0xe9e4d4;
	const INK = 0x101c22;
	type P = THREE.Vector3;
	const Z = V(0, 0, 1);
	/**
	 * Whatever of the water is nearest holds it, so it heaves as the water did.
	 */
	const w = (p: P) => {
		const l = GRID.map(
			(g) =>
				[
					s.bone(g.name),
					1 / (0.15 + (g.at[0] - p.x) ** 2 + (g.at[1] - p.y) ** 2) ** 2,
				] as [number, number],
		)
			.sort((a, b) => b[1] - a[1])
			.slice(0, 3);
		const n = l.reduce((a, x) => a + x[1], 0);
		return l.map(([b, k]) => [b, k / n] as [number, number]);
	};
	/** One flat piece. `open` 0 is a torn edge. */
	const put = (
		pts: P[],
		hue: number | THREE.Color,
		open: number | number[] = 1,
		o: { mat?: number; hold?: [number, number][]; out?: P; turn?: number } = {},
	) => {
		const n = V()
			.subVectors(pts[1], pts[0])
			.cross(V().subVectors(pts[2], pts[0]))
			.normalize();
		let q = pts.map((p, i) => ({
			p,
			k: typeof open === "number" ? open : open[i],
		}));
		if (n.dot(o.out ?? Z) < 0) {
			q = q.reverse();
			n.negate();
		}
		const a = o.turn ?? 0;
		const x = V(Math.cos(a), Math.sin(a), 0)
			.addScaledVector(n, -(n.x * Math.cos(a) + n.y * Math.sin(a)))
			.normalize();
		const y = V().crossVectors(n, x);
		const c = typeof hue === "number" ? hex(hue) : hue;
		const id = q.map(({ p, k }) =>
			src
				.pen(s, o.hold ?? w(p), o.mat ?? M.paper, c)
				.dot(p, n, { flow: V(p.dot(x), p.dot(y), 0), raw: true, open: k }),
		);
		for (let i = 1; i + 1 < id.length; i++) {
			s.faces(id[0], id[i], id[i + 1]);
		}
	};
	s.as(K.body);
	/**
	 * One wave. The bands on it are printed, and run the way it runs; the last of
	 * them is where it was torn.
	 */
	const top = thru(TOP);
	const face = thru(FACE);
	const wave = (
		z: number,
		k: number,
		ky: number,
		dx: number,
		hues: number[],
		n: number,
		pleat: number,
	) => {
		const at = (t: number, v: number, i: number) => {
			const a = face(t);
			const b = top(t);
			const p = a.lerp(b, v);
			const tear =
				v > 0.99 ? (0.12 + 0.55 * smooth(0.35, 0.8, t)) * (rnd() - 0.42) : 0;
			const o = V().subVectors(top(t), face(t)).normalize();
			p.addScaledVector(o, tear);
			return V(
				(p.x - 1) * k + 1 + dx,
				Math.max(0, p.y * ky),
				z + (i % 2 ? 1 : -1) * pleat * (1 - 0.6 * t),
			);
		};
		const cuts = [0, 0.05, 0.22, 0.34, 0.52, 0.66, 0.86, 1];
		const rows = Array.from({ length: n + 1 }, (_, i) =>
			cuts.map((v) => at((i / n) ** 0.9, v, i)),
		);
		s.part("sheet", "root", 0.4, () => {
			for (let i = 0; i < n; i++) {
				const lit = i % 2 ? 1 : 0.74;
				for (let j = 0; j + 1 < cuts.length; j++) {
					const last = j === cuts.length - 2;
					const hue = hex(
						last ? 0xf4f1e8 : hues[j % hues.length],
					).multiplyScalar(lit);
					put(
						[rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]],
						hue,
						last ? 0.02 : j ? 1 : [0, 0, 1, 1],
						{ turn: 0.2 },
					);
				}
			}
			/* where it breaks it is in rags, and they all point where it is going */
			for (let i = Math.round(n * 0.36); i <= n; i++) {
				for (let m = 0; m < 2; m++) {
					const t = clamp((i + 0.6 * m) / n) ** 0.9;
					const a = at(t, 0.86, i);
					const b = at(Math.min(1, t + 0.045), 0.9, i);
					const u = V()
						.subVectors(top(Math.min(1, t + 0.03)), top(Math.max(0, t - 0.03)))
						.setZ(0)
						.normalize();
					const o = V(-u.y, u.x, 0).multiplyScalar(-1);
					const l = k * (0.35 + 0.95 * rnd()) * smooth(0.25, 0.75, t);
					const tip = b
						.clone()
						.addScaledVector(u, l)
						.addScaledVector(o, l * (0.55 - 0.5 * t));
					tip.z += 0.35 * (rnd() - 0.3);
					tip.y = Math.max(0, tip.y);
					put(
						[a, b, tip],
						hex(0xf4f1e8).multiplyScalar(0.8 + 0.2 * rnd()),
						0.02,
					);
				}
			}
		});
	};
	const FAR = [0x15303a, 0x1d434d, 0x11262f];
	const MID = [0x1c414b, 0x7fa39e, 0x2f626a];
	const NEAR = [0x2a5760, PAGE, 0x6c9793, PAGE, 0x24505a];
	wave(-1.45, 1, 1, 0, FAR, 20, 0.16);
	wave(-0.25, 0.83, 0.82, 0.35, MID, 18, 0.13);
	wave(0.95, 0.62, 0.58, 0.75, NEAR, 16, 0.1);
	/**
	 * A house of it: the hole it left, lit from behind, and what was cut, folded
	 * down in front.
	 */
	const cut = (
		x: number,
		y: number,
		z: number,
		wide: number,
		high: number,
		tilt: number,
	) => {
		const q = (i: number, j: number, d = 0) =>
			V(
				x + i * Math.cos(tilt) - j * Math.sin(tilt),
				y + i * Math.sin(tilt) + j * Math.cos(tilt),
				z + d,
			);
		const a = wide / 2;
		const g = high + wide * 0.48;
		const line = (m: number, d: number) => [
			q(-a - m, -m, d),
			q(a + m, -m, d),
			q(a + m, high, d),
			q(0, g + m * 1.3, d),
			q(-a - m, high, d),
		];
		const hold = w(q(0, high * 0.4));
		s.part("house", "root", 0.4, () => {
			put(line(0.07, 0), 0xffffff, 0, { hold });
			put(line(0, 0.03), INK, 1, { hold });
			s.as(K.body, 0.05 + 0.6 * rnd());
			for (const i of [-0.24, 0.24]) {
				for (const j of high > 0.8 ? [0.3, 0.68] : [0.48]) {
					if (rnd() < 0.14) {
						continue;
					}
					const c = 0.085 * wide;
					const h = 0.13 * wide;
					put(
						[
							[-c, -h],
							[c, -h],
							[c, h],
							[-c, h],
						].map(([u, v]) => q(i * wide + u, j * high + v + 0.05, 0.05)),
						rnd() < 0.3 ? 0xffa040 : 0xff6a14,
						1.6,
						{ mat: M.lamp, hold },
					);
				}
			}
			s.as(K.body);
			{
				const f = (i: number, j: number) => q(i, -j * 0.42, 0.06 + 0.62 * j);
				put(
					[
						f(-a, 0),
						f(a, 0),
						f(a, high * 0.8),
						f(0, g * 0.8),
						f(-a, high * 0.8),
					],
					hex(PAGE).multiplyScalar(0.92),
					[1, 1, 0.3, 0.05, 0.3],
					{ hold, out: V(0, 0.7, 0.7) },
				);
			}
		});
	};
	for (const [x, y, wide, high, tilt] of [
		[0.98, 0.46, 0.6, 0.72, 0.26],
		[1.58, 0.42, 0.62, 1.28, 0.13],
		[2.24, 0.32, 0.66, 0.84, -0.04],
		[2.88, 0.22, 0.58, 1.02, -0.15],
		[3.46, 0.12, 0.5, 0.46, -0.28],
	] as const) {
		cut(x, y, 1.14, wide, high, tilt);
	}
	/**
	 * What it carries on its back: fronts of houses, and the church, each its own
	 * card with a foot folded under it.
	 */
	const card = (
		l: [number, number][],
		x: number,
		y: number,
		z: number,
		tilt: number,
		hue: number,
		holes: [number, number, number, number, number][],
	) => {
		const q = (i: number, j: number, d = 0) =>
			V(
				x + i * Math.cos(tilt) - j * Math.sin(tilt),
				y + i * Math.sin(tilt) + j * Math.cos(tilt),
				z + d,
			);
		const hold = w(q(0, 0.3));
		const c = l.reduce(
			(a, p) => [a[0] + p[0] / l.length, a[1] + p[1] / l.length],
			[0, 0],
		);
		s.part("card", "root", 0.4, () => {
			put(
				l.map(([i, j]) => q(i, j)),
				0xffffff,
				0,
				{ hold },
			);
			put(
				l.map(([i, j]) =>
					q(c[0] + (i - c[0]) * 0.9, c[1] + (j - c[1]) * 0.95, 0.02),
				),
				hue,
				1,
				{ hold },
			);
			for (const [i, j, a, b, on] of holes) {
				s.as(K.body, 0.1 + 0.4 * rnd());
				put(
					[
						q(i - a, j - b, 0.05),
						q(i + a, j - b, 0.05),
						q(i + a, j + b, 0.05),
						q(i - a, j + b, 0.05),
					],
					on ? 0xff6a14 : INK,
					on ? 1.6 : 1,
					{ mat: on ? M.lamp : M.paper, hold },
				);
				s.as(K.body);
			}
		});
	};
	const HOUSE = (a: number, h: number): [number, number][] => [
		[-a, -0.4],
		[a, -0.4],
		[a, h],
		[0, h + a * 1.0],
		[-a, h],
	];
	for (const [x, y, z, a, h, t, hue] of [
		[3.35, 1.55, -0.75, 0.48, 0.85, -0.42, 0x1f3a43],
		[4.35, 0.95, -0.55, 0.42, 0.62, -0.3, PAGE],
		[5.25, 0.5, -0.85, 0.36, 0.5, -0.55, 0x6a3626],
	] as const) {
		card(HOUSE(a, h), x, y, z, t, hue, [
			[-a * 0.45, h * 0.45, 0.09, 0.13, 1],
			[a * 0.45, h * 0.45, 0.09, 0.13, 1],
		]);
	}
	card(
		[
			[-0.42, -0.6],
			[0.42, -0.6],
			[0.42, 1.75],
			[0.54, 1.75],
			[0.2, 2.35],
			[0, 3.55],
			[-0.2, 2.35],
			[-0.54, 1.75],
			[-0.42, 1.75],
		],
		2.35,
		2.25,
		-0.95,
		-0.3,
		PAGE,
		[
			[0, 1.3, 0.22, 0.28, 0],
			[0, 0.55, 0.13, 0.17, 1],
		],
	);
	// what tore off, on the way it was thrown: long pieces, point first
	s.part("scraps", "root", 0.4, () => {
		for (let i = 0; i < 20; i++) {
			const f = rnd();
			const z = 2.4 * (rnd() - 0.55);
			const p = V(
				-3.6 - 2.3 * f,
				5.4 - 2.6 * f * f + 1.0 * (rnd() - 0.5) - 0.8 * f,
				z,
			);
			const d = V(
				-1,
				-0.15 - 1.1 * f + 0.5 * (rnd() - 0.5),
				0.4 * (rnd() - 0.5),
			).normalize();
			const e = V(-d.y, d.x, 0.7 * (rnd() - 0.5)).normalize();
			const l = (0.2 + 0.45 * rnd()) * (1.15 - 0.5 * f);
			const b = l * (0.16 + 0.16 * rnd());
			put(
				[
					p.clone().addScaledVector(d, l),
					p.clone().addScaledVector(e, b),
					p
						.clone()
						.addScaledVector(d, -0.45 * l)
						.addScaledVector(e, -0.2 * b),
					p.clone().addScaledVector(e, -b),
				],
				rnd() < 0.3 ? 0x1d434d : PAGE,
				0.5,
			);
		}
	});
	/* and what it stands on, which has not been picked up yet */
	s.part("lying", "root", 0.4, () => {
		const N = 32;
		const c = V(1.0, 0.05, 0);
		for (let i = 0; i < N; i++) {
			const e = (k: number) => {
				const a = (k / N) * 6.2832;
				const r =
					1 +
					0.07 * Math.sin((k % N) * 5.3) +
					0.05 * Math.cos((k % N) * 2.9) +
					(k % 2 ? 0.05 : -0.05);
				return V(1.0 + Math.cos(a) * 5.0 * r, 0.04, Math.sin(a) * 2.35 * r);
			};
			const a = e(i);
			const b = e((i + 1) % N);
			put(
				[c, a.clone().lerp(c, 0.06), b.clone().lerp(c, 0.06)],
				hex(i % 2 ? 0x17363f : 0x132c35),
				1,
				{ out: V(0, 1, 0) },
			);
			put(
				[a.clone().lerp(c, 0.06), a, b, b.clone().lerp(c, 0.06)],
				0xf4f1e8,
				0.02,
				{ out: V(0, 1, 0) },
			);
		}
	});
	/* dry, it is a brown page, and cut to pieces */
	s.part("bed", "bed", 0.4, () => {
		const o = V(0, 1, 0);
		put(
			Array.from({ length: 24 }, (_, k) => {
				const a = -k * 0.2618;
				const x = 1.4 + Math.cos(a) * 4.8;
				const z = Math.sin(a) * 2.2;
				return V(x, 0.07, z);
			}),
			CRACK,
			1,
			{ out: o, hold: [[s.bone("bed"), 1]] },
		);
		for (const { c, rim, r } of PLATES) {
			put(
				rim.map((p) => V(p.x, 0.1 + 0.05 * (p.y - c.y), p.z)),
				hex(MUD).lerp(hex(DUST), 0.35 + 0.65 * r),
				1,
				{ out: o, hold: [[s.bone("bed"), 1]] },
			);
		}
	});
	return { geo: s.build(0), parts: s.parts, tris: s.tris };
}
export const RIVER: Nature = {
	noun: "river",
	drains: true,
	sheets: pages,
	state: { size: 1, heat: 0, noise: 0, heart: 0, body: 0, water: 2 },
	kg: 38000,
	plates: 420,
	folds: 1100,
	/*
	 * a wave caught as it broke: what flew off it has stayed where it was, longer
	 * than it ever got
	 */
	ice: {
		bare: true,
		wind: [-1.25, 0.55, 0.25],
		gap: 0.075,
		long: [0.07, 0.42],
		from: (x, y, _z, _a, ny) => y > 3.2 && (x < 0.4 || ny > 0.6),
		mound: 0.7,
		drops: 1.25,
	},
	chains: [
		{ name: "steeple", joints: ["church"], stiff: 20, damp: 0.35 },
		{ name: "bell", joints: ["bell"], stiff: 26, damp: 0.1 },
	],
	soles: [
		{ bone: "root", at: [-0.6, 0, 1.2], half: [0.6, 0.6] },
		{ bone: "root", at: [-0.9, 0, -1.2], half: [0.6, 0.6] },
		{ bone: "root", at: [3.0, 0, 0], half: [0.8, 0.8] },
	],
	mouth: {
		bone: "ring1",
		at: [MOUTH.x, MOUTH.y, MOUTH.z],
		dir: [-0.87, 0.1, 0.49],
	},
};
const DEEP = 0x0c2a33;
const WATER = 0x1d5560;
const THIN = 0x4fa5a0;
const FOAM = 0xd2dedb;
const WALL = 0xa79b82;
const ROOFS = [0x6b2f20, 0x35444c, 0x70402a, 0x2c383f, 0x5c3a28];

function model(): THREE.BufferGeometry {
	return shaped("river", () => {
		const s = new Sculpt(J);
		const rnd = rng(331);
		const quad = (
			b: string,
			m: number,
			c: THREE.Color,
			p: THREE.Vector3[],
			out: THREE.Vector3,
			open = 1,
		) => {
			s.of(m, 0).hued(c).face(b, p, open, out);
		};
		/**
		 * A house: `o` the middle of its floor, x across the front, y up, z the way
		 * the front looks. `seed` says when its lamps come on.
		 */
		const house = (
			b: string,
			o: THREE.Vector3,
			x: THREE.Vector3,
			y: THREE.Vector3,
			z: THREE.Vector3,
			w: number,
			h: number,
			d: number,
			seed: number,
			dark = 1,
			hue = ROOFS[Math.floor(rnd() * 5)],
			lit = 0.7,
		) => {
			const q = (i: number, j: number, k: number) =>
				o
					.clone()
					.addScaledVector(x, i * w * 0.5)
					.addScaledVector(y, j)
					.addScaledVector(z, k * d * 0.5);
			const wall = hex(WALL).multiplyScalar((0.55 + 0.45 * rnd()) * dark);
			const pitch = 0.4 + 0.22 * rnd();
			const top = h + w * pitch;
			const e = 0.12;
			for (const k of [1, -1]) {
				quad(
					b,
					M.bone,
					wall,
					[
						q(-1, -0.12, k),
						q(1, -0.12, k),
						q(1, h, k),
						q(0, top, k),
						q(-1, h, k),
					],
					z.clone().multiplyScalar(k),
				);
				quad(
					b,
					M.bone,
					wall.clone().multiplyScalar(0.78),
					[q(k, -0.12, -1), q(k, -0.12, 1), q(k, h, 1), q(k, h, -1)],
					x.clone().multiplyScalar(k),
				);
			}
			const rf = hex(hue).multiplyScalar((0.75 + 0.5 * rnd()) * dark);
			const th = 0.05 * w;
			for (const k of [1, -1]) {
				const n = y
					.clone()
					.multiplyScalar(0.7)
					.addScaledVector(x, k * 0.7);
				const a = [
					q(0, top + 0.02, 1 + e),
					q(0, top + 0.02, -1 - e),
					q(k * 1.16, h - 0.09 * w, -1 - e),
					q(k * 1.16, h - 0.09 * w, 1 + e),
				];
				quad(
					b,
					M.tile,
					rf,
					a.map((p) => p.addScaledVector(n, th)),
					n,
				);
				for (const f of [1, -1]) {
					quad(
						b,
						M.wood,
						hex(0x2a1f16).multiplyScalar(dark),
						[
							q(0, top + 0.02, f * (1 + e)).addScaledVector(n, th),
							q(k * 1.16, h - 0.09 * w, f * (1 + e)).addScaledVector(n, th),
							q(k * 1.16, h - 0.09 * w, f * (1 + e)).addScaledVector(n, -th),
							q(0, top + 0.02, f * (1 + e)).addScaledVector(n, -th),
						],
						z.clone().multiplyScalar(f),
					);
				}
			}
			{
				const c = q(0.45, h + w * 0.18, -0.35);
				const g = 0.075 * w;
				s.of(M.concrete, 0x5a4a40);
				beam(
					s,
					b,
					c,
					c.clone().addScaledVector(y, w * 0.52),
					g * 2.1,
					g * 2.1,
					g * 1.8,
					g * 1.8,
					z,
				);
			}
			const pane = (
				i: number,
				j: number,
				k: number,
				gw: number,
				gh: number,
				sd: number,
			) => {
				const on = rnd() < lit;
				const deep = rnd();
				s.as(K.body, clamp(seed + 0.12 * rnd(), 0.02, 0.86));
				if (on) {
					s.of(M.lamp, 0).hued(
						hex(deep < 0.12 ? 0xffd9a0 : deep < 0.55 ? 0xff9a3a : 0xe8661c),
					);
				} else {
					s.of(M.iron, 0x07090b);
				}
				const c = q(i, j, sd ? k : k * 1.02);
				const ux = sd ? z : x;
				const n = sd
					? x.clone().multiplyScalar(Math.sign(i))
					: z.clone().multiplyScalar(k);
				if (sd) {
					c.addScaledVector(x, Math.sign(i) * 0.012);
				}
				const o = on ? 0.55 + 0.85 * rnd() ** 2 : 1;
				for (const f of [-1, 1]) {
					s.face(
						b,
						[
							[f * 0.1, -1],
							[f, -1],
							[f, 1],
							[f * 0.1, 1],
						].map(([u, v]) =>
							c
								.clone()
								.addScaledVector(ux, u * gw)
								.addScaledVector(y, v * gh),
						),
						o,
						n,
					);
				}
				s.as(K.body);
			};
			const gw = w * 0.07;
			const gh = Math.min(w * 0.115, h * 0.2);
			const rows = h > w * 0.55 ? [0.27, 0.72] : [0.48];
			for (const k of [1, -1]) {
				for (const i of [-0.6, 0.02, 0.6]) {
					for (const j of rows) {
						pane(i + 0.06 * (rnd() - 0.5), h * j, k, gw, gh, 0);
					}
				}
				if (w > 0.6) {
					pane(0, h + w * pitch * 0.36, k, gw * 0.8, gh * 0.8, 0);
				}
				for (const j of [-0.4, 0.4]) {
					pane(k, h * 0.55, j, gw, gh, 1);
				}
			}
		};
		// ---- the street in the opening of it: three rings of houses on the wall
		// of the water, fronts to the light, gables to the middle. Seen from
		// outside they are its teeth
		for (const [i, R] of RINGS.entries()) {
			const c = MOUTH.clone().addScaledVector(IN, R.deep);
			for (let k = 0; k < R.n; k++) {
				const a = ((k + 0.5 * (i % 2)) / R.n) * Math.PI * 2 + 0.2;
				const out = UP.clone()
					.multiplyScalar(Math.cos(a))
					.addScaledVector(SIDE, Math.sin(a));
				const w = R.s * (0.78 + 0.3 * rnd());
				house(
					`ring${i}`,
					c.clone().addScaledVector(out, R.r + 0.06),
					V().crossVectors(out, IN).normalize(),
					out.clone().negate(),
					IN.clone().negate(),
					w,
					w * (0.22 + 0.55 * rnd() ** 1.4),
					w * 0.75,
					0.7 - 0.2 * i,
					1 - 0.13 * i,
				);
			}
		}
		// ---- the ones that go round on the outside, laid out upright where their
		// joints are
		for (const [i, [, , z]] of AFLOAT.entries()) {
			house(
				`h${i}`,
				V(0, -0.38 * z, 0),
				V(1, 0, 0),
				V(0, 1, 0),
				V(0, 0, 1),
				0.72 * z,
				(0.62 + 0.25 * rnd()) * z,
				0.86 * z,
				0.05 + 0.5 * rnd(),
				1,
				undefined,
				0.7,
			);
		}
		// ---- a street that only stands when it lies down: two rows of them on the
		// bottom of it, and the lamps between
		for (const [x, z, k, a] of [
			[-3.3, -0.5, 1.0, 0.3],
			[-2.3, -1.5, 1.15, 0.1],
			[-2.5, 0.75, 0.95, 3.3],
			[-1.35, 1.35, 1.05, 2.9],
			[-1.1, -1.7, 1.2, -0.1],
			[2.3, -1.2, 1.15, 0.2],
			[2.2, 1.0, 1.0, 3.0],
			[3.4, 0.4, 0.95, 2.6],
			[3.3, -0.9, 0.9, 0.4],
			[1.0, 1.75, 0.9, 3.1],
		] as const) {
			house(
				"street",
				V(1.4 + x, 0, z),
				V(Math.cos(a), 0, -Math.sin(a)),
				V(0.05 * Math.sin(x * 7), 1, 0.05 * Math.cos(x * 5)).normalize(),
				V(Math.sin(a), 0, Math.cos(a)),
				0.8 * k,
				(0.62 + 0.42 * rnd()) * k,
				0.95 * k,
				0.05 + 0.5 * rnd(),
				1,
				undefined,
				0.8,
			);
		}
		for (const [x, z] of [
			[-3.0, 0.3],
			[-1.9, -0.35],
			[-0.6, 0.85],
			[1.4, 0.35],
			[2.6, -0.1],
			[0.4, -1.6],
		] as const) {
			s.of(M.iron, 0x161a1b);
			beam(s, "street", V(1.4 + x, 0, z), V(1.4 + x, 1.28, z), 0.05);
			s.as(K.body, 0.05 + 0.2 * rnd())
				.of(M.lamp, 0xffa640)
				.bar("street", [1.4 + x, 1.26, z], [1.4 + x, 1.46, z], 0.075, 0.095, 5);
			s.as(K.body)
				.of(M.iron, 0x161a1b)
				.bar("street", [1.4 + x, 1.46, z], [1.4 + x, 1.56, z], 0.12, 0.01, 5);
		}
		// ---- the bottom of it
		{
			const rnd = rng(77);
			s.as(K.body);
			net(
				s,
				7,
				40,
				(u, v) => {
					const a = v * 6.283;
					const k = 1 + 0.05 * Math.sin(v * 44) + 0.04 * Math.sin(v * 82);
					const q = Math.min(1, u * 1.17) * k;
					const x = 1.4 + Math.cos(a) * 4.9 * q;
					const z = Math.sin(a) * 2.25 * q;
					return V(
						x + (u > 0.9 ? 0.25 * Math.cos(a) : 0),
						u > 0.9 ? -0.3 : bedAt(x, z) - 0.1,
						z + (u > 0.9 ? 0.25 * Math.sin(a) : 0),
					);
				},
				{
					mat: M.earth,
					inside: true,
					hue: (u) => hex(u > 0.8 ? 0x7d6446 : CRACK),
					hold: "bed",
				},
			);
			for (const { c, rim, r } of PLATES) {
				const up = 0.05 + 0.1 * rnd();
				const hue = hex(MUD)
					.lerp(hex(DUST), clamp(0.25 + 0.75 * r + 0.25 * (rnd() - 0.5)))
					.multiplyScalar(0.9 + 0.2 * rnd());
				const n = rim.length;
				const inner = rim.map((p) => p.clone().lerp(c, 0.42));
				const lip = rim.map((p) =>
					p.clone().add(V(0, up * (0.6 + 0.8 * rnd()), 0)),
				);
				s.of(M.earth, 0)
					.hued(hue)
					.face("bed", inner, 1, V(0, 1, 0));
				for (let i = 0; i < n; i++) {
					const j = (i + 1) % n;
					s.hued(hue.clone().multiplyScalar(1.12)).face(
						"bed",
						[inner[i], inner[j], lip[j], lip[i]],
						1,
						V(0, 1, 0),
					);
					s.hued(hex(CRACK).lerp(hue, 0.35)).face(
						"bed",
						[
							lip[i],
							lip[j],
							rim[j].clone().add(V(0, -0.12, 0)),
							rim[i].clone().add(V(0, -0.12, 0)),
						],
						1,
						V().subVectors(rim[i], c).add(V().subVectors(rim[j], c)),
					);
				}
			}
		}
		// ---- the church. Its tower has not been under since it got up; the bell
		// hangs in the open
		{
			const b = "church";
			const c = V(...CHURCH);
			const q = (x: number, y: number, z: number) => c.clone().add(V(x, y, z));
			const stone = hex(0x8d8778);
			s.of(M.concrete, 0).hued(stone.clone().multiplyScalar(0.9));
			beam(
				s,
				b,
				q(0, -0.55, 0),
				q(0, 1.55, 0),
				0.8,
				0.8,
				0.72,
				0.72,
				V(1, 0, 0),
			);
			s.hued(stone);
			beam(s, b, q(0, 1.52, 0), q(0, 1.64, 0), 0.9, 0.9, 0.9, 0.9, V(1, 0, 0));
			for (const i of [1, -1]) {
				for (const k of [1, -1]) {
					beam(
						s,
						b,
						q(0.29 * i, 1.62, 0.29 * k),
						q(0.29 * i, 2.42, 0.29 * k),
						0.15,
						0.15,
						0.14,
						0.14,
						V(1, 0, 0),
					);
				}
			}
			beam(
				s,
				b,
				q(0, 2.4, 0),
				q(0, 2.52, 0),
				0.92,
				0.92,
				0.92,
				0.92,
				V(1, 0, 0),
			);
			s.of(M.tile, 0x2c3a41);
			const top = q(0.03, 4.15, 0);
			const e = [
				[1, 1],
				[-1, 1],
				[-1, -1],
				[1, -1],
			].map(([i, k]) => q(i * 0.5, 2.5, k * 0.5));
			const f = [
				[1, 1],
				[-1, 1],
				[-1, -1],
				[1, -1],
			].map(([i, k]) => q(i * 0.27, 2.86, k * 0.27));
			for (let i = 0; i < 4; i++) {
				const j = (i + 1) % 4;
				const o = e[i]
					.clone()
					.add(e[j])
					.multiplyScalar(0.5)
					.sub(q(0, 2.2, 0));
				s.face(b, [e[i], e[j], f[j], f[i]], 1, o);
				s.face(b, [f[i], f[j], top], 1, o);
			}
			s.of(M.brass, 0x9a7b3a);
			beam(s, b, q(0.03, 4.08, 0), q(0.03, 4.62, 0), 0.045);
			beam(s, b, q(-0.13, 4.4, 0), q(0.19, 4.4, 0), 0.045);
			s.as(K.body, 0.02).of(M.lamp, 0xffd68a);
			for (const k of [1, -1]) {
				s.face(
					b,
					Array.from({ length: 10 }, (_, i) =>
						q(
							Math.cos(i * 0.628) * 0.17,
							1.12 + Math.sin(i * 0.628) * 0.17,
							0.385 * k,
						),
					),
					1.5,
					V(0, 0, k),
				);
			}
			for (const k of [1, -1]) {
				s.face(
					b,
					[
						q(-0.07, 0.15, 0.4 * k),
						q(0.07, 0.15, 0.4 * k),
						q(0.07, 0.52, 0.392 * k),
						q(0, 0.64, 0.39 * k),
						q(-0.07, 0.52, 0.392 * k),
					],
					1.4,
					V(0, 0, k),
				);
			}
			s.as(K.body);
			s.of(M.iron, 0x14181a);
			for (const k of [1, -1]) {
				beam(s, b, q(0, 1.12, 0.395 * k), q(0.09, 1.22, 0.395 * k), 0.022);
				beam(s, b, q(0, 1.12, 0.395 * k), q(-0.02, 1.26, 0.395 * k), 0.018);
			}
			s.of(M.wood, 0x2a1f16);
			beam(s, b, q(-0.36, 2.32, 0), q(0.36, 2.32, 0), 0.08);
			s.of(M.brass, 0xa8843c).lathe(
				"bell",
				[BELL[0], BELL[1] - 0.05, BELL[2]],
				[
					[0.235, -0.5],
					[0.205, -0.44],
					[0.15, -0.26],
					[0.125, -0.08],
					[0.06, 0.0],
					[0.02, 0.03],
				],
				10,
			);
			s.of(M.iron, 0x1a1c1c).lathe(
				"bell",
				[BELL[0], BELL[1] - 0.05, BELL[2]],
				[
					[0.0, -0.6],
					[0.05, -0.55],
					[0.03, -0.48],
					[0.012, -0.1],
				],
				5,
			);
			/* the nave behind it, going under */
			const n = q(0.95, -1.15, -0.05);
			const X1 = V(0, 0, 1);
			const Y1 = V(0.3, 0.95, 0).normalize();
			const Z1 = V().crossVectors(X1, Y1);
			house(b, n, X1, Y1, Z1, 1.05, 0.95, 1.45, 0.1, 1, 0x35444c, 1);
		}
		// ---- the wall of the water inside: black at the end of it, and drawn
		// round
		const rim = (a: number) => shell(0, a);
		{
			const C = MOUTH.clone().addScaledVector(IN, 0.35);
			const p = V();
			net(
				s,
				9,
				40,
				(v, a) => {
					const f = v * Math.PI * 0.5;
					p.copy(rim(a));
					const y0 = p.y;
					p.sub(C)
						.multiplyScalar(Math.cos(f * 0.96))
						.add(C)
						.addScaledVector(
							IN,
							2.75 * Math.sin(f) ** 0.9 * (0.4 + 0.6 * high(a)),
						);
					p.y = Math.max(-0.1, mix(y0, p.y, 1));
					return p.clone();
				},
				{
					mat: M.water,
					inside: false,
					hue: (v, a) =>
						hex(WATER)
							.lerp(hex(FOAM), 0.18 * smooth(0.08, 0, v))
							.lerp(hex(0x02090c), smooth(0.02, 0.62, v))
							.multiplyScalar(0.75 + 0.35 * Math.sin(a * 60 + v * 9)),
					hold: (v, a) => holds(v * 0.3, high(a) * (1 - 0.3 * v)),
					open: (v) => 1 - 0.75 * smooth(0, 0.7, v),
					grain: "u",
				},
			);
		}
		/* a roll of white all along it, so that it has an edge and not a line */
		net(
			s,
			44,
			5,
			(t, v) => {
				const a = 0.035 + 0.93 * t;
				const p = shell(0, a);
				const d = V().subVectors(p, shell(0.05, a)).normalize();
				const o = V().subVectors(p, MOUTH).normalize();
				const r =
					(0.05 + 0.075 * high(a)) *
					(0.75 + 0.45 * Math.sin(t * 71) + 0.35 * Math.sin(t * 31));
				const f = v * Math.PI * 2;
				return p
					.addScaledVector(d, r * 0.8 * Math.cos(f))
					.addScaledVector(o, r * Math.sin(f));
			},
			{
				mat: M.cloth,
				round: true,
				hue: (t, v) =>
					hex(FOAM).lerp(
						hex(THIN),
						0.45 *
							(0.5 - 0.5 * Math.sin(v * 6.283)) *
							(0.6 + 0.4 * Math.sin(t * 90)),
					),
				hold: (t) => holds(0, high(0.035 + 0.93 * t)),
			},
		);
		{
			// thrown off its lip: tongues of it that go up and over, with a drop at
			// the end of each
			const thrown = (a: number, long: number, fat: number) => {
				const h = high(a);
				const p = shell(0, a);
				const d = V().subVectors(p, shell(0.06, a)).normalize();
				d.y += 0.25;
				const N = 7;
				const pts = Array.from({ length: N + 1 }, (_, i) => {
					const t = i / N;
					return p
						.clone()
						.addScaledVector(d, long * (t * 1.15 - 0.22))
						.add(
							V(
								0,
								-long * 0.95 * t ** 2.4,
								0.05 * long * Math.sin(a * 50 + t * 4),
							),
						);
				});
				const w = holds(0, h).map(
					([n, k]) => [s.bone(n), k] as [number, number],
				);
				s.as(K.body)
					.of(M.cloth, 0)
					.hued(
						hex(FOAM)
							.lerp(hex(THIN), 0.25 + 0.4 * rnd())
							.multiplyScalar(0.8),
					)
					.tube(
						() => w,
						pts,
						pts.map((_, i) => {
							const t = i / N;
							return Math.max(
								0.004,
								fat *
									((1 - t) ** 1.6 +
										0.1 +
										(t > 0.7
											? 0.62 * Math.sin(Math.min(1, (t - 0.7) / 0.28) * Math.PI)
											: 0)) *
									(i === N ? 0.05 : 1),
							);
						}),
						5,
					);
			};
			for (let i = 0; i < 17; i++) {
				const a = 0.27 + 0.58 * ((i + 0.8 * rnd()) / 17);
				const big = i % 3 === 1;
				thrown(a, (big ? 0.42 : 0.22) * (0.7 + 0.6 * rnd()), big ? 0.07 : 0.05);
			}
			for (let i = 0; i < 90; i++) {
				/* in bursts, each on the way it was thrown */
				const c = Math.floor(rnd() * 9);
				const a = 0.16 + 0.075 * c + 0.02 * rnd();
				const h = high(a);
				const fly = 0.1 + rnd() ** 1.3 * 1.25;
				const p = shell(0, a).add(
					V(
						-fly * (0.5 + 0.6 * h),
						0.42 * fly - 0.75 * fly * fly * (0.6 + 0.2 * Math.sin(c * 3)),
						0.22 * fly * Math.sin(c * 5) + 0.1 * (rnd() - 0.5),
					),
				);
				const r = (0.03 + 0.055 * rnd() ** 2) * (1.2 - 0.5 * fly);
				const w = holds(0, h).map(
					([n, k]) => [s.bone(n), k] as [number, number],
				);
				s.of(M.cloth, 0)
					.hued(
						hex(FOAM)
							.lerp(hex(THIN), 0.5 * rnd())
							.multiplyScalar(0.8),
					)
					.tube(
						() => w,
						[
							p,
							p.clone().add(V(0.02, -r, 0)),
							p.clone().add(V(0.05, -2.6 * r, 0)),
						],
						[0.004, r, 0.004],
						5,
					);
			}
		}
		// ---- the wind takes the top off it
		for (let i = 0; i < 70; i++) {
			const u = 0.03 + 0.17 * rnd() ** 1.2;
			const a = 0.5 + 0.34 * (rnd() - 0.5);
			const p = shell(u, a);
			s.as(K.hair, rnd())
				.of(M.cloth, 0)
				.hued(hex(FOAM).multiplyScalar(0.72 + 0.3 * rnd()))
				.blade(
					"root",
					p.add(V(0, -0.03, 0)),
					V(0.55 + 0.7 * rnd(), 0.72 + 0.45 * rnd(), 0.5 * (rnd() - 0.5)),
					V(0, 1, 0),
					0.34 + 0.95 * rnd() ** 1.8,
					0.2,
					0.3,
					holds(u, high(a)).map(([n, k]) => [s.bone(n), k] as [number, number]),
				);
		}
		s.as(K.body);
		// what falls out of it all the time. Each lot begins again under the lip
		for (let i = 0; i < 4; i++) {
			for (let q = 0; q < 26; q++) {
				const a = 0.22 + 0.6 * rnd();
				const p = shell(0, a).add(
					V(-0.55 * rnd() - 0.05, -0.15, 0.3 * (rnd() - 0.5)),
				);
				const l = 0.14 + 0.24 * rnd();
				const g = 0.008 + 0.01 * rnd();
				s.as(K.hair, 0.9)
					.of(M.water, 0xb4cdd0)
					.face(
						`fall${i}`,
						[
							V(p.x - g, p.y, p.z),
							V(p.x + g, p.y, p.z),
							V(p.x + g * 0.4, p.y - l, p.z),
							V(p.x - g * 0.4, p.y - l, p.z),
						],
						1,
						V(0, 0, 1),
					);
			}
		}
		s.as(K.body);
		// ---- and then the water itself. `grow` is not a hair's here: how white it
		// breaks, and how much of a street lies behind it
		const from = s.tris * 3;
		{
			const nu = 46;
			const nv = 44;
			const id: number[][] = [];
			const P = Array.from({ length: nu + 1 }, (_, i) =>
				Array.from({ length: nv + 1 }, (_, j) =>
					shell((i / nu) ** 1.25, j / nv),
				),
			);
			const A = V();
			const B = V();
			const n = V();
			const f = V();
			for (let i = 0; i <= nu; i++) {
				const u = (i / nu) ** 1.25;
				id.push([]);
				for (let j = 0; j <= nv; j++) {
					const a = j / nv;
					const h = high(a);
					A.subVectors(P[Math.max(0, i - 1)][j], P[Math.min(nu, i + 1)][j]);
					B.subVectors(P[i][Math.min(nv, j + 1)], P[i][Math.max(0, j - 1)]);
					n.crossVectors(B, A).normalize();
					const o = V(0, h * 0.6 + 0.05, Math.cos(Math.PI * a));
					if (n.dot(o) < 0) {
						n.negate();
					}
					/* it runs up its own back and over */
					f.copy(A)
						.normalize()
						.addScaledVector(V(0, 1, 0), 0.5 * (1 - u) * (1 - h))
						.normalize();
					const crest = smooth(0.24, 0.0, u) * smooth(0.3, 0.8, h);
					const foam = clamp(
						0.86 * smooth(0.075, 0.0, u) +
							0.34 * smooth(0.17, 0.02, u) +
							0.3 * smooth(0.12, 0.0, h),
					);
					const glow =
						smooth(0.95, 0.35, h) *
						smooth(0.05, 0.3, u) *
						smooth(0.95, 0.6, u) *
						(0.5 + 0.5 * Math.sin(u * 37 + 1) * Math.sin(a * 21));
					id[i].push(
						s.point(
							P[i][j],
							n,
							hex(DEEP)
								.lerp(hex(WATER), 0.3 + 0.6 * h)
								.lerp(hex(THIN), 0.85 * crest),
							M.flood,
							1,
							f,
							holds(u, h).map(([q, k]) => [s.bone(q), k] as [number, number]),
							foam,
							glow,
						),
					);
				}
			}
			for (let i = 0; i < nu; i++) {
				for (let j = 0; j < nv; j++) {
					s.tri(id[i][j], id[i + 1][j], id[i + 1][j + 1]).tri(
						id[i][j],
						id[i + 1][j + 1],
						id[i][j + 1],
					);
				}
			}
		}
		// ---- where it stands: the water it has not picked up yet. Asleep, this is
		// all there is of it
		{
			const edge = (v: number) =>
				1 +
				0.1 * Math.sin(v * 6.283 * 3 + 1) +
				0.07 * Math.sin(v * 6.283 * 5 + 2.4) +
				0.04 * Math.sin(v * 6.283 * 11);
			/* it lies on the ground as high as the wheat, and its side is glass */
			const up = curve([
				[0, 1.42],
				[0.66, 1.38],
				[0.84, 1.2],
				[0.95, 0.66],
				[1, -0.12],
			]);
			net(
				s,
				11,
				48,
				(u0, v) => {
					const u = u0 ** 0.62;
					const a = v * 6.283;
					const r = Math.min(1, u) * edge(v);
					return V(
						1.4 + Math.cos(a) * r * 5.1,
						up(u) + 0.02 * Math.sin(u * 19 + v * 40) * (1 - u),
						Math.sin(a) * r * 3.0,
					);
				},
				{
					mat: M.flood,
					inside: true,
					hue: (u) => hex(DEEP).lerp(hex(WATER), 0.25 + 0.5 * u),
					hold: "lake",
					flow: V(1, 0.05, 0.12).normalize(),
					grow: (u, v) => [
						0.1 + 0.42 * smooth(0.88, 1, u),
						1.2 * smooth(0.95, 0.3, u) * Math.max(0, Math.sin(v * 25)),
					],
				},
			);
		}
		return done(s, 26000, from);
	});
}

const Q = new THREE.Quaternion();
const Q1 = new THREE.Quaternion();
const MX = new THREE.Matrix4();
const A = V();
const B = V();
const C = V();
const N = V();
const PL = V();
export class River extends Giant {
	/** 0 to 1: how much of it has run out. */
	private dry = 0;
	/**
	 * Seconds since water was spoken of, when it last looked: frozen, its own
	 * clock stands still, but it still runs dry.
	 */
	private told = 9;
	private lift = 0;
	private round = 0;
	private blink = 9;
	private tolled = false;
	constructor() {
		super(J, model(), RIVER, [0.38, 0.55, 0.88, 1.55, 3.3, 4.2], 5.2, {
			width: 9.5,
			height: 6.6,
			depth: 4.0,
		});
		this.ready();
	}
	protected way(how: string, s: State): Lane | null {
		return s.size < 0 || s.body < 0 || how === "through"
			? null
			: (s.heart > 0 && how === "carry") || how === "slide"
				? {
						z: 1.55,
						up: [
							[-3.4, 0],
							[-1.8, 1.2],
							[-0.4, 2.55],
							[1.2, 2.75],
							[2.8, 1.75],
							[4.4, 0.85],
							[6.0, 0],
						],
						done: 4,
					}
				: { z: 2.35, done: 0.2 };
	}
	/** Where a place on the water is now, and which way is out there. */
	private place(
		u: number,
		a: number,
		deep: number,
		at: THREE.Vector3,
		n: THREE.Vector3,
	) {
		const e = 0.02;
		const go = (u: number, a: number, o: THREE.Vector3) => {
			shell(u, a, PL);
			o.set(0, 0, 0);
			let w = 0;
			for (const [q, k] of holds(u, high(a))) {
				const b = this.p.b(q);
				o.addScaledVector(
					B.copy(PL).sub(this.p.at(q)).applyMatrix4(b.matrix),
					k,
				);
				w += k;
			}
			return o.multiplyScalar(1 / w);
		};
		go(u, a, at);
		const x = go(u + e, a, N)
			.clone()
			.sub(at);
		const y = go(u, Math.min(1, a + e), N)
			.clone()
			.sub(at);
		n.crossVectors(x, y).normalize();
		if (n.y * 0.7 + n.z * Math.cos(Math.PI * a) < 0) {
			n.negate();
		}
		at.addScaledVector(n, deep);
	}
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		const t = this.t;
		const c = (v: number) => clamp(v);
		const ice = c(w.ice);
		const burn = c(w.burn);
		const iron = c(w.iron);
		const paper = c(w.paper);
		const loud = c(w.loud);
		const hungry = c(w.hungry) * (1 - loud);
		const kind = c(w.kind) * (1 - loud) * (1 - hungry);
		const huge = c(w.huge * 2) * (1 - loud) * (1 - hungry);
		const deep = c(w.asleep) * (1 - loud);
		if (!this.making) {
			const to = clamp(-this.s.water);
			const now = this.since.water ?? 9;
			if (now >= 9 && this.told >= 9) {
				this.dry = to;
			} else {
				this.dry +=
					(to - this.dry) *
					(1 - Math.exp(-Math.max(dt, clamp(now - this.told, 0, 0.1)) * 2.4));
			}
			this.told = now;
		}
		const dry = this.making && paper > 0.5 ? 0 : this.dry;
		const gone = dry * (1 - paper);
		const wake = 1 - deep;
		const go = wake * (1 - ice) * (1 - iron) * (1 - dry);
		const cry =
			this.act_ === "notice" || this.act_ === "become" || this.act_ === "strain"
				? smooth(0, 0.4, this.at) * (1 - smooth(0.9, 1.8, this.at))
				: 0;
		this.lift +=
			((this.passing === 1 ? 1 : 0) - this.lift) *
			(dt ? 1 - Math.exp(-dt * 2.4) : 1);
		// ---- the water. `u` and `h` say which piece of it, x and y where that
		// stands at rest
		const yaw = clamp(this.look.x, -0.8, 0.8) * go;
		const surge = Math.sin(t * 0.8);
		for (const g of GRID) {
			const { u, h } = g;
			const [x, y] = g.at;
			const b = p.b(g.name);
			const fore = (1 - u) ** 1.7;
			let dx = 0;
			let dy = 0;
			let dz = 0;
			let sy = 1;
			let sz = 1;
			let sx = 1;
			// it leans, and heaves, and never quite falls
			dx +=
				go *
				(0.1 * Math.sin(t * 0.8 - h * 1.3) * h * fore +
					0.05 * Math.sin(t * 1.3 - u * 7));
			dy +=
				go *
				(0.1 * Math.sin(t * 0.8 - 0.9 - u * 5) * h + 0.05 * surge * fore * h);
			dz += go * 0.1 * Math.sin(t * 0.6 - u * 4) * h;
			dx -= (0.35 * this.crouch + 0.4 * cry + 0.25 * this.lift) * h * h * fore;
			dy += (0.35 * this.lift - 0.4 * this.crouch) * h * fore;
			// over whoever is going past
			dz += 0.85 * this.lift * (1 - kind) * h * h * fore;
			// enormous: a wall, and the top of it is over your head already
			dy += huge * 0.2 * y * (0.4 + 0.6 * fore);
			dx -= huge * 1.05 * h ** 3 * fore;
			sz *= 1 + 0.32 * huge * (0.5 + 0.5 * fore);
			sy *= 1 + 0.18 * huge;
			// hungry: it comes round to face you and lies down open, a wide low
			// throat with the whole street going round in it
			dx -=
				hungry *
				(0.75 * fore + 0.35 * (1 - u)) *
				(1 + 0.12 * Math.sin(t * 2.6));
			dy -= hungry * y * (0.3 * fore + 0.66 * smooth(0.05, 0.45, u));
			sz *= 1 + hungry * (0.42 * fore + 0.25 * u);
			dx -= hungry * 0.55 * fore * h ** 3;
			dz -= hungry * 0.95; /* and never over the letters */
			// loud: it throws its head back, and all of it goes up
			dy +=
				loud * y * (0.46 * fore + 0.12 * (1 - u) + 0.05 * Math.sin(t * 7) * h);
			dx += loud * (1.5 * fore * h * h - 1.0 * u);
			sz *= 1 - 0.08 * loud * (1 - u);
			// kind: a long back to be carried on, and its lip down on the ground
			// before you
			dy -= kind * y * (0.36 + 0.1 * fore);
			dx -= kind * 0.3 * fore * h;
			sz *= 1 + 0.12 * kind;
			// more of it still: it stands higher, further over you
			{
				const more = c(w.wet) * (1 - gone);
				dy += more * 0.24 * y;
				sz *= 1 + 0.2 * more;
				dx -= more * 0.55 * h ** 3 * fore;
			}
			// frozen in the act; heavy; on fire and shrinking from it
			dx -= ice * (0.55 * h ** 3 * fore);
			dy += ice * 0.22 * h * fore;
			dy -= iron * y * 0.14;
			dy -= burn * 0.1 * y;
			dx += burn * 0.35 * h * fore;
			sy *= 1 - 0.3 * (kind + 0.6 * hungry * u + 0.4 * iron);
			// asleep: there is nobody there. A lake, and what stands in it
			dy = mix(dy, -y * 0.965 - 0.26, deep);
			sy = mix(sy, 0.05, deep);
			sz = mix(sz, 1.12, deep);
			dx = mix(dx, 0.9 * fore * h, deep);
			// dry: it has gone. All of it, down between the plates of its own bed. On
			// paper there are no plates to go between, and it only folds up small
			dy = mix(dy, -y * 0.97 - 0.75, gone);
			sy = mix(sy, 0.03, gone);
			sz = mix(sz, 0.8, gone);
			dx = mix(dx, 0.9 * fore * h, gone);
			{
				const low = dry * paper;
				dy -= low * y * 0.7;
				sy *= 1 - 0.65 * low;
			}
			const f =
				(yaw * (1 - 0.7 * hungry) + 0.68 * hungry) *
				fore *
				(0.25 + 0.75 * h) *
				(1 - deep);
			const px = x + dx - 0.9;
			const pz = dz;
			b.position.set(
				0.9 + px * Math.cos(f) + pz * Math.sin(f),
				y + dy,
				pz * Math.cos(f) - px * Math.sin(f),
			);
			b.quaternion.setFromAxisAngle(A.set(0, 1, 0), f);
			b.scale.set(sx, sy, sz);
			b.updateMatrix();
		}
		// ---- the street. It goes round, each ring the other way, and it looks
		// where you are
		this.round +=
			dt * (0.16 + 1.5 * hungry + 0.5 * loud + 0.2 * huge) * (dt ? go : 0);
		{
			this.place(0.02, 0.5, 0, A, N);
			const top = C.copy(A).clone();
			this.place(0.02, 0.06, 0, A, N);
			const near = A.clone();
			this.place(0.02, 0.94, 0, A, N);
			const mid = near.add(A).multiplyScalar(0.5);
			const open = clamp((top.y - 0.1) / 4.05, 0.1, 1.4);
			const tilt = loud * 0.55;
			for (const [i, R] of RINGS.entries()) {
				const b = p.b(`ring${i}`);
				const wide = 1 + 0.12 * huge + 0.05 * hungry;
				const s = Math.max(
					0.001,
					Math.min(1.16 + 0.28 * huge, open * wide) *
						(1 - 0.22 * loud) *
						(1 - deep) *
						(1 - dry),
				);
				const come = hungry * [0.05, 0.4, 0.7, 0.95][i] + 0.15 * cry;
				const home = p.at(`ring${i}`);
				b.position.set(
					home.x +
						(mid.x + 0.1) * 0.75 -
						come * IN.x +
						tilt * 0.9 -
						1.35 * hungry,
					home.y * open - 0.04 + tilt * 0.3 - 0.06 * hungry,
					home.z - come * IN.z - 0.2 * hungry + dz0(this.lift, kind) * 0.5,
				);
				Q.setFromAxisAngle(
					A.set(0, 1, 0),
					(yaw * (1 - 0.7 * hungry) + 0.68 * hungry) * 0.8 + this.lift * 0.25,
				);
				Q1.setFromAxisAngle(A.set(0, 0, 1), -tilt);
				Q.multiply(Q1);
				Q1.setFromAxisAngle(
					IN,
					this.round * (i % 2 ? -1 : 1) * [1, 1.2, 1.5, 2][i] +
						0.05 * Math.sin(t * 0.5 + i),
				);
				b.quaternion.copy(Q).multiply(Q1);
				b.scale.setScalar(s);
			}
		}
		// ---- the houses on its back, over and under
		for (const [i, [u, a0, z, v]] of AFLOAT.entries()) {
			const b = p.b(`h${i}`);
			const turn = 0.05 * v;
			let a = (a0 + this.round * turn * 4 + 0.012 * Math.sin(t + i)) % 1.35;
			const bob = 0.1 * Math.sin(t * 0.7 + i * 2.1) * go;
			const down = Math.max(deep, dry);
			if (down > 0.5) {
				a = 0.16 + 0.68 * ((a0 * 0.8) % 1);
			}
			if (a > 1 || (dry > 0.5 && i % 2)) {
				b.scale.setScalar(0.001);
				b.position.set(0, -3, 0);
				continue;
			}
			const tide = smooth(0, 0.08, a) * (1 - smooth(0.92, 1, a));
			this.place(u, a, -0.06 * z + bob - 0.6 * (1 - tide) * wake, C, N);
			if (deep > 0) {
				N.lerp(
					A.set(0.1 * Math.sin(i * 5), 1, 0.12 * Math.cos(i * 3)),
					deep,
				).normalize();
				C.y = mix(
					C.y,
					0.98 + 0.1 * Math.sin(i * 3) + 0.03 * Math.sin(t * 0.5 + i),
					deep,
				);
				C.z *= 1 + 0.35 * deep;
			}
			if (dry > 0) {
				/* left where it was let go of, on its side */
				N.lerp(
					A.set(0.55 * Math.sin(i * 5 + 1), 1, 0.5 * Math.cos(i * 3)),
					dry,
				).normalize();
				C.z = mix(C.z, i % 4 ? 0.9 : -0.9, dry);
				C.y = mix(C.y, bedAt(C.x, C.z) + 0.22, dry);
			}
			N.y += 0.35;
			N.normalize();
			Q.setFromUnitVectors(A.set(0, 1, 0), N);
			Q1.setFromAxisAngle(
				A.set(0, 1, 0),
				i * 1.3 + 0.12 * Math.sin(t * 0.6 + i),
			);
			b.quaternion.copy(Q).multiply(Q1);
			b.position.copy(C);
			b.scale.setScalar(1);
		}
		// ---- the church rides behind the top of it, goes down a little and comes
		// up
		{
			this.place(0.42, 0.5, 0, C, N);
			const home = p.at("church");
			const ride = 0.3 * Math.sin(t * 0.55) * go - 0.15 * go - 1.1 * hungry;
			p.b("church").position.set(
				mix(home.x + (C.x - 1.5) * 0.8, home.x - 0.2, deep),
				mix(home.y + (C.y - 2.75) * 0.95 + ride + 0.45 * loud, 0.75, deep),
				C.z * (1 - dry),
			);
			if (dry > 0) {
				const c = p.b("church").position;
				c.x = mix(c.x, home.x - 0.2, dry);
				c.y = mix(c.y, 0.72, dry);
			}
			this.turn(
				"church",
				0.07 * Math.sin(t * 0.5) * go + 0.03 * deep - 0.1 * dry,
				0.12 * Math.sin(t * 0.37),
				mix(-0.34 * wake, 0.17, dry) +
					0.09 * Math.sin(t * 0.8 - 0.6) * go +
					0.05 * deep -
					0.42 * hungry -
					0.12 * loud,
			);
			const ring = Math.max(go, dry * wake) * (0.25 + 0.9 * loud + 0.5 * cry);
			this.turn(
				"bell",
				ring * 0.5 * Math.sin(t * 2.0),
				0,
				ring * Math.sin(t * (2.1 + 1.6 * loud)),
			);
		}
		{
			const st = p.b("street");
			const up = Math.max(deep, dry);
			st.scale.setScalar(
				Math.max(0.001, smooth(0.55, 1, up)) * (1 - 0.18 * dry),
			);
			st.position.z = -0.75 * dry;
			st.position.y = -1.6 * (1 - smooth(0.4, 1, up)) + 0.12 * dry;
			const bed = p.b("bed");
			const b = this.making && paper > 0.5 ? 1 : smooth(0.15, 0.85, dry);
			bed.scale.set(
				Math.max(0.001, 0.6 + 0.4 * b),
				Math.max(0.001, b),
				Math.max(0.001, 0.6 + 0.4 * b),
			);
			if (b < 0.01) {
				bed.scale.setScalar(0.001);
			}
			bed.position.y = -1.2 * (1 - b);
		}
		{
			const b = p.b("lake");
			const k = mix(0.62 + 0.1 * hungry + 0.06 * kind + 0.1 * loud, 1.12, deep);
			b.scale.set(
				k * (1 + 0.02 * surge * wake),
				mix(0.115, 1 + 0.02 * Math.sin(t * 0.6), deep),
				k * (1 + 0.03 * Math.sin(t * 0.8 + 1) * wake),
			);
			/* the last of it, in the deepest place */
			if (dry > 0) {
				b.scale.x = mix(b.scale.x, 0.2, dry);
				b.scale.z = mix(b.scale.z, 0.17, dry);
				b.scale.y = mix(b.scale.y, 0.155, dry);
			}
			b.position.set(1.4 - 0.1 * deep, 0, 0);
		}
		const T = t * 1.05;
		for (let i = 0; i < 4; i++) {
			const f = (T + i / 4) % 1;
			const b = p.b(`fall${i}`);
			b.position.set(-0.25 * f, 0.15 - 4.2 * f * f, 0);
			if (iron > 0.5 || deep > 0.4 || ice > 0.5 || paper > 0.5 || dry > 0.25) {
				b.position.y = -9;
			}
		}
		// ---- it blinks. Not an eye: the whole street, from the far end up
		this.blink += dt;
		if (this.blink > 6.5 || (cry > 0.2 && this.blink > 2.2)) {
			this.blink = 0;
		}
		const shut =
			go *
			(1 - Math.abs(clamp(this.blink / 0.55) * 2 - 1) ** 1.5) *
			(this.blink < 0.55 ? 1 : 0);
		this.skin.uLamp.value = clamp(
			(1 - 0.3 * deep) * (1 - 0.15 * ice) - shut,
			0.0,
			1,
		);
		if (this.wear) {
			this.wear.breath += (0 - this.wear.breath) * (1 - Math.exp(-dt * 5));
			this.wear.aim(-1.3, 0.25 + loud, 0.6, 0.9);
			const toll = Math.sin(t * (2.1 + 1.6 * loud));
			if (loud > 0.5 && toll > 0.9 && !this.tolled) {
				this.tolled = true;
				this.play(1);
			}
			if (toll < 0) {
				this.tolled = false;
			}
		}
		void slow;
		void MX;
	}
}
const dz0 = (lift: number, kind: number) => 0.85 * lift * (1 - kind);
