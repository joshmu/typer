// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The kite. A beast folded from whole books, with its head put through the
 * middle of its own sail. Its legs hang. The string does not come down to
 * anybody's hand: it goes up, and is tight, and now and then whoever has the
 * other end pulls it. It is a gentle animal and it does not like to talk about
 * that.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import type { Lane } from "./giant";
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
import { chain, type Hold, limb, Spirit, strip } from "./spirit";
import type { Nature, Weights } from "./states";

const S: P3 = [0, 2.35, 0];
const TIP: Record<string, P3> = {
	U: [0.16, 3.86, 0],
	D: [0.02, 1.06, 0],
	R: [0.2, 2.66, 1.34],
	L: [0.2, 2.66, -1.34],
};
const APEX: P3 = [0.1, 4.9, 0];
const HEAD: P3 = [-1.34, 2.92, 0];
/** The head was drawn round another place, and smaller. */
const hd = (x: number, y: number, z: number) =>
	V(HEAD[0] + (x + 0.86) * 1.24, HEAD[1] + (y - 2.56) * 1.24, z * 1.24);
const h3 = (x: number, y: number, z: number): P3 => hd(x, y, z).toArray() as P3;
const LONG = 0.42;
const SIDES = [
	["R", 1],
	["L", -1],
] as const;
const LEG = (hind: boolean, k: number): P3[] =>
	hind
		? [
				[1.62, 2.05, 0.17 * k],
				[1.84, 1.46, 0.23 * k],
				[1.56, 0.94, 0.23 * k],
				[1.64, 0.5, 0.24 * k],
			]
		: [
				[0.16, 1.98, 0.24 * k],
				[0.1, 1.42, 0.34 * k],
				[0.3, 0.92, 0.34 * k],
				[0.2, 0.5, 0.35 * k],
			];
const TN = 7;
const TL = 0.5;
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	{ name: "core", at: S, up: "root" },
	{ name: "sail", at: S, up: "core" },
	...Object.entries(TIP).map(
		([n, at]): Joint => ({ name: `tip${n}`, at, up: "sail" }),
	),
	{ name: "n0", at: [-0.12, 2.36, 0], up: "core" },
	{ name: "n1", at: [-0.72, 2.62, 0], up: "n0" },
	{ name: "head", at: HEAD, up: "n1" },
	{ name: "jaw", at: h3(-0.92, 2.42, 0), up: "head" },
	{ name: "b0", at: [0.1, 2.28, 0], up: "core" },
	{ name: "b1", at: [0.66, 2.24, 0], up: "b0" },
	{ name: "b2", at: [1.24, 2.2, 0], up: "b1" },
	...Array.from(
		{ length: TN },
		(_, i): Joint => ({
			name: `d${i}`,
			at: [1.38 + LONG + i * TL, 2.16, 0],
			up: i ? `d${i - 1}` : "b2",
		}),
	),
	{ name: "apex", at: APEX, up: "root" },
	...SIDES.flatMap(([n, k]): Joint[] => [
		{ name: `ear${n}`, at: h3(-0.8, 2.7, 0.08 * k), up: "head" },
		...[false, true].flatMap((h): Joint[] =>
			LEG(h, k)
				.slice(0, 3)
				.map(
					(at, i): Joint => ({
						name: `${h ? "h" : "f"}${n}${i}`,
						at,
						up: i ? `${h ? "h" : "f"}${n}${i - 1}` : h ? "b2" : "b0",
					}),
				),
		),
	]),
];
export const KITE: Nature = {
	noun: "kite",
	state: { size: 1, heat: 0, noise: 0, heart: 1, body: -1, water: 0 },
	kg: 4,
	plates: 280,
	folds: 330,
	grain: 44,
	chains: [
		{ name: "sail", joints: ["core", "sail"], stiff: 34, damp: 0.4 },
		...["U", "D", "R", "L"].map((n) => ({
			name: `corner ${n}`,
			joints: [`tip${n}`],
			stiff: 90,
			damp: 0.25,
		})),
		{
			name: "neck",
			joints: ["n0", "n1", "head", "jaw"],
			stiff: 60,
			damp: 0.46,
		},
		{ name: "back", joints: ["b0", "b1", "b2"], stiff: 34, damp: 0.38 },
		{
			name: "tail",
			joints: Array.from({ length: TN }, (_, i) => `d${i}`),
			stiff: 20,
			damp: 0.34,
		},
		...SIDES.flatMap(([n]) => [
			{ name: `ear ${n}`, joints: [`ear${n}`], stiff: 70, damp: 0.22 },
			...["f", "h"].map((h) => ({
				name: `leg ${h}${n}`,
				joints: [0, 1, 2].map((i) => `${h}${n}${i}`),
				stiff: 22,
				damp: 0.2,
			})),
		]),
	],
	soles: [{ bone: "root", at: [0, 0, 0], half: [0.7, 0.6] }],
	mouth: { bone: "head", at: [...h3(-1.5, 2.32, 0)], dir: [-1, 0, 0] },
};
const PAGE = 0xe8e1cc;
const INK = 0x14110f;
const SEAL = 0x9c2a1a;
const CANE = 0x7a6137;
function model(q: number): THREE.BufferGeometry {
	return shaped(`kite ${q}`, () => {
		const s = new Sculpt(J);
		const rnd = rng(1201);
		const fine = q >= 1;
		const g = (a: number, b: number) => (fine ? a : b);
		const page = hex(PAGE);
		const ink = hex(INK);
		const w1 = (n: string): Hold => [[s.bone(n), 1]];
		const tone = () => page.clone().multiplyScalar(0.74 + 0.3 * rnd());
		/** One flat piece of page: the print runs along `run`. */
		const leaf = (
			w: Hold | Hold[],
			pts: THREE.Vector3[],
			out: THREE.Vector3,
			hue = tone(),
			run = V(0, 0, 1),
			mat: number = M.paper,
		) => {
			const n = V()
				.subVectors(pts[1], pts[0])
				.cross(V().subVectors(pts[2], pts[0]))
				.normalize();
			if (n.dot(out) < 0) {
				n.negate();
			}
			const x = run.clone().addScaledVector(n, -run.dot(n)).normalize();
			const y = V().crossVectors(n, x);
			if (y.y < 0) {
				y.negate();
			}
			const o = rnd() * 5;
			const id = pts.map((p, i) =>
				s.point(
					p,
					n,
					hue,
					mat,
					1,
					mat === M.paper ? V(p.dot(x) + o, p.dot(y), 0) : x,
					Array.isArray(w[0]) && Array.isArray((w[0] as Hold)[0])
						? (w as Hold[])[i]
						: (w as Hold),
				),
			);
			for (let i = 1; i + 1 < id.length; i++) {
				s.tri(id[0], id[i], id[i + 1]);
			}
		};
		const cane = (
			w: Hold | ((t: number) => Hold),
			pts: P3[],
			r = 0.02,
			hue = CANE,
		) =>
			limb(
				s,
				w,
				pts.map((p) => V(...p)),
				(t) =>
					r * (1 - 0.35 * t) * (1 + 0.35 * Math.max(0, Math.cos(t * 44)) ** 12),
				g(12, 6),
				g(5, 3),
				{ mat: M.wood, hue: () => hex(hue) },
			);
		// ---- the sail: four leaves on two canes, full of wind, and full of holes
		const near = (p: THREE.Vector3): Hold => {
			const l: Hold = [[s.bone("sail"), 1]];
			for (const [n, at] of Object.entries(TIP)) {
				const d = p.distanceTo(V(...at));
				const k = Math.exp(-((d / 0.62) ** 2));
				if (k > 0.02) {
					l.push([s.bone(`tip${n}`), 1.6 * k]);
				}
			}
			return l;
		};
		const c0 = V(...S);
		const N = g(10, 5);
		/** On the sail: `u` of the way to the top or the foot, `v` to a side. */
		const sail = (
			u: number,
			v: number,
			A: THREE.Vector3,
			Bq: THREE.Vector3,
		) => {
			const p = c0
				.clone()
				.addScaledVector(V().subVectors(A, c0), u)
				.addScaledVector(V().subVectors(Bq, c0), v);
			p.x +=
				0.26 * Math.sin(3.14 * clamp(4.4 * u * v)) +
				0.08 *
					Math.sin(Math.min(1, u) * 3.14) *
					Math.sin(Math.min(1, v) * 3.14);
			const e = 4 * u * v;
			p.y = mix(p.y, c0.y, 0.13 * e);
			p.z = mix(p.z, 0, 0.13 * e);
			return p;
		};
		for (const [a, b] of [
			["U", "R"],
			["R", "D"],
			["D", "L"],
			["L", "U"],
		] as const) {
			const A = V(...TIP[a]);
			const Bq = V(...TIP[b]);
			const at = (i: number, j: number) =>
				a === "U" || a === "D"
					? sail(i / N, j / N, A, Bq)
					: sail(j / N, i / N, Bq, A);
			for (let i = 0; i < N; i++) {
				for (let j = 0; i + j < N; j++) {
					for (const h of [0, 1]) {
						if (h && i + j + 2 > N) {
							continue;
						}
						const t = h
							? [at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
							: [at(i, j), at(i + 1, j), at(i, j + 1)];
						const m = t.reduce((x, y) => x.add(y), V()).multiplyScalar(1 / 3);
						const r = m.distanceTo(c0);
						const edge = (i + j) / N;
						if (r < 0.24) {
							continue;
						}
						if (
							fine ? edge > 0.62 && rnd() < 0.17 : edge > 0.7 && rnd() < 0.1
						) {
							if (fine) {
								const f = t[0].clone().lerp(t[1], 0.5);
								leaf(
									[near(t[0]), near(t[1]), near(f)],
									[t[0], t[1], f.add(V(0.22, -0.16 - 0.12 * rnd(), 0))],
									V(-1, 0, 0),
								);
							}
							continue;
						}
						const dark =
							0.8 + 0.2 * clamp(1 - edge) - (a === "R" || a === "D" ? 0.08 : 0);
						leaf(
							t.map(near),
							t,
							V(-1, 0, 0),
							page.clone().multiplyScalar(dark * (0.9 + 0.14 * rnd())),
						);
					}
				}
			}
		}
		cane(
			(t) => near(V(...TIP.U).lerp(V(...TIP.D), t)),
			[
				[0.2, 4.06, 0],
				[0.1, 3.2, 0],
				[0.06, 2.35, 0],
				[0.05, 1.6, 0],
				[0.04, 0.92, 0],
			],
			0.03,
		);
		cane(
			(t) => near(V(...TIP.R).lerp(V(...TIP.L), t)),
			[
				[0.27, 2.7, 1.5],
				[0.12, 2.5, 0.72],
				[0.07, 2.38, 0],
				[0.12, 2.5, -0.72],
				[0.27, 2.7, -1.5],
			],
			0.026,
		);
		// what has been painted on it: an eye each side as wide as a man, by
		// somebody who had seen one
		const brush = (
			pts: P3[],
			r: (t: number) => number,
			hue = INK,
			off = 0.035,
		) => {
			const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)));
			const m = g(16, 8);
			let L: number[] = [];
			for (let i = 0; i <= m; i++) {
				const t = i / m;
				const p = c.getPoint(t);
				const d = c.getTangent(t);
				const z = V()
					.crossVectors(d, V(-1, 0, 0))
					.normalize();
				const w = r(t) * (0.85 + 0.3 * Math.abs(Math.sin(t * 17)));
				const bel = (P: THREE.Vector3) => {
					const v = Math.abs(P.z) / Math.abs(TIP.R[2]);
					const y = P.y - S[1] - (TIP.R[1] - S[1]) * v;
					const A = V(...(y > 0 ? TIP.U : TIP.D));
					const u = y / (A.y - S[1]);
					const o = sail(u, v, A, V(...(P.z > 0 ? TIP.R : TIP.L)));
					o.x -= off;
					return o;
				};
				const l = [1, -1].map((e) => {
					const P = bel(p.clone().addScaledVector(z, e * w));
					return s.point(
						P,
						V(-1, 0, 0),
						hex(hue),
						M.leather,
						1,
						V(0, 1, 0),
						near(P),
					);
				});
				if (i) {
					s.tri(L[0], L[1], l[1]).tri(L[0], l[1], l[0]);
				}
				L = l;
			}
		};
		for (const k of [1, -1]) {
			brush(
				[
					[0, 2.78, 0.16 * k],
					[0, 3.04, 0.42 * k],
					[0, 3.22, 0.72 * k],
					[0, 3.26, 0.98 * k],
				],
				(t) => 0.085 * Math.sin(3.14 * t ** 0.55) + 0.004,
			);
			brush(
				[
					[0, 2.74, 0.2 * k],
					[0, 2.8, 0.5 * k],
					[0, 2.94, 0.78 * k],
					[0, 3.1, 0.94 * k],
				],
				(t) => 0.034 * Math.sin(3.14 * t ** 0.8) + 0.004,
			);
			brush(
				[
					[0, 3.06, 0.52 * k],
					[0, 2.95, 0.53 * k],
					[0, 2.8, 0.5 * k],
				],
				(t) => 0.04 * (1 - 0.7 * t),
			);
			brush(
				[
					[0, 3.16, 0.14 * k],
					[0, 3.42, 0.34 * k],
					[0, 3.5, 0.52 * k],
				],
				(t) => 0.05 * (1 - t),
			);
			for (let i = 0; i < 4; i++) {
				brush(
					[
						[0, 2.36 - 0.27 * i, (1.12 - 0.26 * i) * k],
						[0, 2.18 - 0.27 * i, (0.7 - 0.13 * i) * k],
						[0, 2.08 - 0.26 * i, 0.2 * k],
					],
					(t) => (0.065 - 0.008 * i) * (1 - t * 0.85),
				);
			}
		}
		brush(
			[
				[0, 3.72, -0.03],
				[0, 3.55, 0.03],
				[0, 3.34, 0],
			],
			(t) => 0.1 * (0.4 + Math.sin(t * 3.1)),
			SEAL,
		);
		// ---- the body: one long sheet in pleats, that opens and shuts like
		// bellows
		const pleat = (
			w: (t: number) => Hold,
			at: (t: number) => THREE.Vector3,
			r: (t: number) => number,
			m: number,
			sides: number,
			tall = 1.15,
		) => {
			const ring = Array.from({ length: m + 1 }, (_, i) => {
				const t = i / m;
				const o = at(t);
				const R = r(t) * (i % 2 ? 0.66 : 1);
				return Array.from({ length: sides }, (_, k) => {
					const a = (k / sides) * 6.283 + 0.52;
					return o.clone().add(V(0, Math.sin(a) * R * tall, Math.cos(a) * R));
				});
			});
			for (let i = 0; i < m; i++) {
				for (let k = 0; k < sides; k++) {
					const j = (k + 1) % sides;
					const out = ring[i][k]
						.clone()
						.add(ring[i + 1][j])
						.multiplyScalar(0.5)
						.sub(at((i + 0.5) / m));
					leaf(
						[w(i / m), w(i / m), w((i + 1) / m), w((i + 1) / m)],
						[ring[i][k], ring[i][j], ring[i + 1][j], ring[i + 1][k]],
						out,
						page
							.clone()
							.multiplyScalar((i % 2 ? 0.66 : 0.96) * (0.9 + 0.12 * rnd())),
						V(1, 0, 0),
					);
				}
			}
		};
		const back = new THREE.CatmullRomCurve3([
			V(0.02, 2.32, 0),
			V(0.45, 2.27, 0),
			V(1.0, 2.22, 0),
			V(1.55, 2.18, 0),
			V(1.42 + LONG, 2.16, 0),
		]);
		pleat(
			chain(s, ["b0", "b1", "b2"], 1),
			(t) => back.getPoint(t),
			(t) => 0.19 + 0.17 * Math.sin(t * 2.6 + 0.35) - 0.12 * t,
			g(24, 12),
			g(7, 5),
		);
		const nk = new THREE.CatmullRomCurve3([
			V(0.0, 2.34, 0),
			V(-0.36, 2.4, 0),
			V(-0.82, 2.66, 0),
			V(-1.38, 2.92, 0),
		]);
		pleat(
			chain(s, ["n0", "n1", "head"], 1),
			(t) => nk.getPoint(t),
			(t) => 0.25 - 0.1 * t,
			g(20, 10),
			g(7, 5),
		);
		// ---- the head: folded once, by an expert. There is nothing behind the
		// eyes, and you can see that there isn't
		for (const [, k] of SIDES) {
			const P = (x: number, y: number, z: number) => hd(x, y, z * k);
			const out = V(0, 0.2, k);
			const h = w1("head");
			const j = w1("jaw");
			const ridge = P(-0.98, 2.8, 0);
			const brow = P(-1.02, 2.7, 0.165);
			const crown = P(-0.72, 2.66, 0.13);
			const nose = P(-1.62, 2.4, 0.05);
			const tip = P(-1.7, 2.34, 0);
			const top = P(-1.6, 2.47, 0);
			const lip = P(-1.62, 2.3, 0.052);
			const cheek = P(-1.02, 2.46, 0.175);
			const hinge = P(-0.76, 2.42, 0.12);
			const c1 = tone();
			const c2 = page.clone().multiplyScalar(0.72);
			leaf(h, [ridge, brow, nose, top], V(-0.3, 1, k * 0.5), c1, V(1, 0, 0));
			leaf(h, [ridge, crown, brow], V(0.2, 1, k * 0.5), tone(), V(1, 0, 0));
			leaf(h, [crown, hinge, cheek, brow], out, c2, V(1, 0, 0));
			const e0 = P(-1.1, 2.63, 0.158);
			const e1 = P(-1.3, 2.525, 0.115);
			const e2 = P(-1.12, 2.545, 0.165);
			leaf(h, [brow, cheek, e2, e0], out, tone(), V(1, 0, 0));
			leaf(h, [cheek, lip, e1, e2], out, tone(), V(1, 0, 0));
			leaf(h, [lip, nose, e1], out, tone(), V(1, 0, 0));
			leaf(h, [nose, brow, e0, e1], out, c1, V(1, 0, 0));
			leaf(h, [nose, lip, tip], V(-1, 0, k), ink, V(0, 0, 1), M.leather);
			leaf(h, [nose, tip, top], V(-1, 1, k), ink, V(0, 0, 1), M.leather);
			const inn = 0.035;
			s.of(M.pitch, 0x040303);
			leaf(
				h,
				[e0, e1, e2].map((v) => v.clone().add(V(0, 0, -inn * k))),
				out,
				hex(0x040303),
				V(1, 0, 0),
				M.pitch,
			);
			s.as(K.body, 0.2);
			{
				const m = e0
					.clone()
					.add(e1)
					.add(e2)
					.multiplyScalar(1 / 3)
					.add(V(0, 0, -0.022 * k));
				leaf(
					h,
					[
						m.clone().add(V(-0.035, 0.0, 0.004 * k)),
						m.clone().add(V(0.0, 0.016, 0)),
						m.clone().add(V(0.034, 0.004, 0)),
						m.clone().add(V(0, -0.012, 0)),
					],
					out,
					hex(0xf2f0dc),
					V(1, 0, 0),
					M.lamp,
				);
			}
			s.as(K.body);
			leaf(
				h,
				[e0, brow, P(-1.36, 2.6, 0.09)],
				V(-0.2, 1, k),
				ink,
				V(1, 0, 0),
				M.leather,
			);
			const ja = P(-0.88, 2.4, 0.14);
			const jb = P(-1.54, 2.24, 0.045);
			const jc = P(-1.05, 2.22, 0.06);
			const jd = P(-1.5, 2.18, 0);
			const je = P(-1.0, 2.18, 0);
			leaf(j, [ja, jb, jd, jc], out, tone(), V(1, 0, 0));
			leaf(j, [jc, jd, je], V(0, -1, 0.4 * k), c2, V(1, 0, 0));
			leaf(
				j,
				[ja, jb, P(-1.5, 2.25, 0), P(-0.9, 2.38, 0)],
				V(0, 1, 0),
				hex(0x2a0f0c),
				V(1, 0, 0),
				M.leather,
			);
			leaf(
				h,
				[lip, cheek, P(-1.0, 2.44, 0), P(-1.62, 2.31, 0)],
				V(0, -1, 0),
				hex(0x2a0f0c),
				V(1, 0, 0),
				M.leather,
			);
			for (let i = 0; i < g(6, 4); i++) {
				const t = 0.06 + 0.13 * i;
				const u = lip.clone().lerp(cheek, t);
				const v = jb.clone().lerp(ja, t);
				const l = 0.085 - 0.007 * i;
				leaf(
					h,
					[
						u,
						u.clone().add(V(0.05, 0.012, 0.004 * k)),
						u.clone().add(V(0.018, -l, -0.01 * k)),
					],
					out,
					page,
				);
				leaf(
					j,
					[
						v,
						v.clone().add(V(0.05, 0.012, 0.004 * k)),
						v.clone().add(V(0.022, l * 0.9, -0.012 * k)),
					],
					out,
					page,
				);
			}
			// ears like blades, and slips with somebody's wishes on them
			const E = w1(k > 0 ? "earR" : "earL");
			leaf(
				E,
				[
					P(-0.84, 2.74, 0.05),
					P(-0.76, 2.7, 0.16),
					P(-0.38, 3.0, 0.24),
					P(-0.02, 3.34, 0.27),
					P(-0.46, 3.06, 0.13),
				],
				out,
				tone(),
				V(1, 1, 0),
			);
			leaf(
				E,
				[P(-0.38, 3.0, 0.245), P(-0.02, 3.34, 0.275), P(-0.46, 3.06, 0.135)],
				out,
				ink,
				V(1, 1, 0),
				M.leather,
			);
		}
		for (let i = 0; i < g(6, 3); i++) {
			strip(
				s,
				w1("head"),
				[
					hd(-0.86 + 0.03 * i, 2.76, 0.02 * (i - 2)),
					hd(-0.6, 2.92 + 0.04 * i, 0.05 * (i - 2)),
					hd(-0.18 + 0.1 * rnd(), 2.84 + 0.1 * i, 0.09 * (i - 2.5)),
				],
				() => 0.065,
				V(0.2, 0, 1),
				g(4, 2),
				{
					mat: M.paper,
					across: 1,
					uv: true,
					hue: () => (i % 3 === 1 ? hex(SEAL) : tone()),
				},
			);
		}
		// ---- legs: three pieces each and a tack at every joint. They have never
		// held anything up
		for (const [n, k] of SIDES) {
			for (const h of [false, true]) {
				const L = LEG(h, k).map((p) => V(...p));
				const wd = h ? [0.21, 0.13, 0.085] : [0.19, 0.12, 0.08];
				for (let i = 0; i < 3; i++) {
					const a = L[i];
					const b = L[i + 1];
					const w = w1(`${h ? "h" : "f"}${n}${i}`);
					const d = b.clone().sub(a).normalize();
					const x = V(1, 0, 0).addScaledVector(d, -d.x).normalize();
					const o = V(0, 0, 0.014 * (i % 2 ? -1 : 1));
					const W = wd[i];
					const W2 = i < 2 ? wd[i + 1] * 0.8 : 0.055;
					const m = a.clone().lerp(b, 0.3);
					const fold = V(0, 0, 0.045 * k);
					const A = [
						a.clone().addScaledVector(x, -W * 0.4),
						a.clone().addScaledVector(x, W * 0.4),
						m.clone().addScaledVector(x, W * 0.62),
						b.clone().addScaledVector(x, W2 * 0.5),
						b.clone().addScaledVector(x, -W2 * 0.5),
						m.clone().addScaledVector(x, -W * 0.45),
					].map((p) => p.add(o));
					const M0 = m.clone().add(fold).add(o);
					const E0 = b.clone().add(fold.clone().multiplyScalar(0.5)).add(o);
					const c = tone();
					const c2 = c.clone().multiplyScalar(0.72);
					leaf(w, [A[0], A[5], M0, a.clone().add(o)], V(-0.6, 0, k), c, d);
					leaf(w, [A[5], A[4], E0, M0], V(-0.6, 0, k), c, d);
					leaf(w, [A[1], A[2], M0, a.clone().add(o)], V(0.6, 0, k), c2, d);
					leaf(w, [A[2], A[3], E0, M0], V(0.6, 0, k), c2, d);
					if (i) {
						s.of(M.brass, 0x9c7c3a).bar(
							`${h ? "h" : "f"}${n}${i}`,
							[a.x, a.y, a.z + 0.05 * k],
							[a.x, a.y, a.z + 0.075 * k],
							0.022,
							0.016,
							g(7, 4),
						);
					}
				}
				const e = L[3];
				for (let i = 0; i < 3; i++) {
					s.of(M.leather, INK).blade(
						`${h ? "h" : "f"}${n}2`,
						e.clone().add(V(-0.02 + 0.025 * i, 0.02, 0.02 * (i - 1))),
						V(-0.5 + 0.12 * i, -1, 0.25 * (i - 1)),
						V(0, 0, 1),
						0.17,
						0.045,
						0.5,
					);
				}
			}
		}
		// ---- the tail: a line, and a letter tied on wherever one arrived
		const tw = chain(
			s,
			Array.from({ length: TN }, (_, i) => `d${i}`),
			1,
		);
		const line = (t: number) => V(1.38 + LONG + t * TN * TL, 2.16, 0);
		limb(
			s,
			tw,
			[line(0), line(0.33), line(0.66), line(1)],
			() => 0.01,
			TN * g(3, 2),
			3,
			{ mat: M.leather, hue: () => hex(0x2a221a) },
		);
		for (let i = 0; i < 9; i++) {
			const t = (i + 0.6) / 9.2;
			const p = line(t);
			const w = tw(t);
			const l = 0.3 - 0.013 * i;
			const a = i * 1.1;
			const u = V(0, Math.cos(a), Math.sin(a));
			const v = V(1, 0, 0);
			for (const e of [1, -1]) {
				for (const f of [1, -1]) {
					leaf(
						w,
						[
							p,
							p
								.clone()
								.addScaledVector(u, l * e)
								.addScaledVector(v, 0.13 * f + 0.05),
							p
								.clone()
								.addScaledVector(u, l * 0.92 * e)
								.addScaledVector(v, 0.03),
						],
						V(0, -Math.sin(a), Math.cos(a)).addScaledVector(v, f * 0.5),
						i % 4 === 2
							? hex(SEAL).multiplyScalar(f > 0 ? 1 : 0.7)
							: tone().multiplyScalar(f > 0 ? 1 : 0.75),
						u,
					);
				}
			}
		}
		// ---- the bridle, and the string. Whoever is up there has not let go yet
		const cord = hex(0xcfc4a4);
		for (const [n, at] of Object.entries(TIP)) {
			const a = V(...at);
			const b = V(...APEX);
			limb(
				s,
				(t) => [
					[s.bone(`tip${n}`), 1 - t + 1e-4],
					[s.bone("apex"), t + 1e-4],
				],
				[a, a.clone().lerp(b, 0.5), b],
				() => 0.0075,
				2,
				3,
				{ mat: M.leather, hue: () => cord },
			);
		}
		s.of(M.iron, 0x6a7074).bar(
			"apex",
			[APEX[0], APEX[1] - 0.05, 0],
			[APEX[0], APEX[1] + 0.05, 0],
			0.028,
			0.028,
			5,
		);
		s.as(K.bird, 0);
		{
			const w = w1("apex");
			const up = [0, 6, 14, 26, 44];
			let L: number[] = [];
			up.forEach((y, i) => {
				const l = [0, 1, 2].map((k) => {
					const a = k * 2.094;
					const n = V(Math.cos(a), 0, Math.sin(a));
					return s.point(
						V(...APEX)
							.add(V(0, y, 0))
							.addScaledVector(n, 0.011 + y * 0.0004),
						n,
						cord,
						M.leather,
						1,
						V(),
						w,
						0.9,
						0,
					);
				});
				if (i) {
					for (let k = 0; k < 3; k++) {
						const j = (k + 1) % 3;
						s.tri(L[k], L[j], l[j]).tri(L[k], l[j], l[k]);
					}
				}
				L = l;
			});
		}
		s.as(K.body);
		return s.build();
	});
}
const T = V();
const Q = new THREE.Quaternion();
export class Kite extends Spirit {
	private tug = 9;
	private bite = 9;
	constructor() {
		super(J, model, KITE, [0.4, 0.62, 0.95, 1.36, 2.7, 3.8], 4.1, {
			width: 3.4,
			height: 4.1,
			depth: 2.7,
		});
		this.ready();
	}
	/** Under it, in among its legs, and off the ground for a while. */
	protected way(how: string, s: State): Lane | null {
		return how === "carry" ||
			(s.size > 1 && how !== "through" && how !== "pass")
			? {
					z: 0.05,
					up: [
						[-3.0, 0],
						[-1.4, 0.75],
						[0.9, 0.85],
						[2.9, 0],
					],
					done: 1.2,
				}
			: null;
	}
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		const t = this.t;
		const { deep, ice, wet, burn, iron, loud, kind, hungry, huge, tiny, cry } =
			this.say(w);
		void slow;
		this.tug += dt;
		if (this.tug > 4.6 + Math.sin(t) * 1.4) {
			this.tug = 0;
		}
		const yank =
			(smooth(0, 0.07, this.tug) * (1 - smooth(0.1, 0.75, this.tug)) +
				0.7 * loud * Math.max(0, Math.sin(t * 7)) +
				0.6 * cry) *
			(1 - ice) *
			(1 - iron);
		this.bite += dt;
		if (hungry > 0.5 && this.bite > 2.3) {
			this.bite = 0;
		}
		const snap =
			hungry * smooth(0, 0.2, this.bite) * (1 - smooth(0.32, 0.9, this.bite));
		const over =
			this.passing === 1
				? smooth(-7, -3.2, this.him.x)
				: this.passing === 2
					? 1 - smooth(0.7, 1.8, this.passed)
					: 0;
		const limp = Math.max(deep, 0.75 * iron, 0.55 * wet);
		const air = 1 - Math.max(limp, 0.6 * kind * (1 - over));
		const gust = Math.sin(t * 0.9) + 0.4 * Math.sin(t * 2.3);
		// ---- it hangs in the wind from above, and swings
		const sway = 0.16 * Math.sin(t * 0.8) * (1 - iron) * (1 - over * 0.8);
		p.r(
			"root",
			0,
			0.3 * (1 - over) -
				0.16 * hungry +
				0.1 * Math.sin(t * 0.5) +
				this.look.x * 0.25,
			0,
		);
		p.m(
			"core",
			-0.1 * Math.sin(t * 0.8) - 0.55 * hungry - 0.9 * snap,
			0.42 +
				0.12 * Math.sin(t * 1.1) * air +
				0.2 * yank -
				0.62 * limp -
				0.55 * kind * (1 - over) -
				0.55 * hungry -
				0.25 * snap +
				0.75 * over +
				0.12 * huge -
				0.2 * this.crouch,
			sway,
		);
		this.turn(
			"sail",
			0.05 * Math.sin(t * 1.3 + 1),
			(0.62 + 0.08 * Math.sin(t * 0.6)) * (1 - over) * (1 - 0.6 * deep),
			-0.05 * gust * air,
		);
		this.turn(
			"core",
			sway * 0.8 + 0.06 * Math.sin(t * 1.3),
			0.08 * Math.sin(t * 0.7),
			-0.06 +
				0.07 * gust * air +
				0.6 * hungry +
				0.2 * snap -
				0.12 * loud -
				0.22 * yank +
				0.34 * kind * (1 - over) +
				1.05 * deep +
				0.45 * wet +
				0.7 * iron -
				0.35 * over,
		);
		{
			const w = 1.42 - 0.25 * limp;
			p.b("sail").scale.set(1.2, w, w);
			for (const [n] of SIDES) {
				for (const h of ["f", "h"]) {
					p.b(`${h}${n}0`).scale.setScalar(
						0.78,
					); /* a kite first, and only then a beast */
				}
			}
		}
		const flap = (0.1 + 0.2 * loud + 0.08 * hungry) * air;
		for (const [i, n] of ["U", "D", "R", "L"].entries()) {
			const f = flap * Math.sin(t * (3.1 + 4 * loud) + i * 1.7);
			this.turn(
				`tip${n}`,
				0,
				0,
				n === "U" ? f - 0.25 * limp : n === "D" ? f + 0.3 * limp : 0,
			);
			p.m(
				`tip${n}`,
				f * 0.5 +
					(n === "R" || n === "L" ? 0.42 * limp + 0.1 * hungry : 0.1 * limp),
				n === "R" || n === "L" ? -0.55 * limp : 0,
				n === "R" ? -0.45 * limp : n === "L" ? 0.45 * limp : 0,
			);
		}
		// ---- neck and head
		const y = this.look.x;
		const u = this.look.y;
		this.turn(
			"n0",
			0,
			0.25 * y + 0.1 * Math.sin(t * 0.7),
			0.26 -
				0.05 * gust * air -
				0.45 * hungry -
				0.15 * loud +
				0.45 * kind +
				0.35 * deep +
				0.3 * over +
				0.2 * wet,
		);
		this.turn(
			"n1",
			0,
			0.3 * y,
			0.05 +
				0.1 * Math.sin(t * 1.1) -
				0.2 * loud +
				0.3 * kind +
				0.45 * deep +
				0.35 * over -
				0.15 * snap +
				0.3 * wet,
		);
		this.turn(
			"head",
			0.1 * Math.sin(t * 0.6),
			0.35 * y,
			0.02 -
				u * 0.4 +
				0.12 * Math.sin(t * 0.9 - 0.5) -
				0.4 * loud -
				0.3 * cry +
				0.1 * kind +
				0.5 * deep +
				0.2 * hungry +
				0.4 * over,
		);
		this.turn(
			"jaw",
			0,
			0,
			0.06 +
				0.62 * loud +
				0.66 * hungry * (1 - snap * 1.0) +
				0.35 * cry +
				0.4 * burn +
				0.18 * deep +
				0.3 * ice,
		);
		for (const [n, k] of SIDES) {
			this.turn(
				`ear${n}`,
				k * (0.1 * Math.sin(t * 1.9 + k) + 0.25 * kind + 0.3 * limp),
				0,
				0.1 * Math.sin(t * 2.3 + k) - 0.45 * hungry + 0.3 * loud - 0.25 * kind,
			);
		}
		if (tiny) {
			p.b("head").scale.setScalar(1 + 0.22 * tiny);
		}
		if (huge) {
			p.b("head").scale.setScalar(1 - 0.08 * huge);
		}
		this.skin.uLamp.value = clamp(0.95 - 0.9 * deep - 0.4 * wet);
		for (let i = 0; i < 3; i++) {
			this.turn(
				`b${i}`,
				0.05 * Math.sin(t * 1.2 - i),
				0.09 * Math.sin(t * 0.9 - i * 0.7),
				(i ? -0.1 : 0.26) +
					0.08 * Math.sin(t * 1.3 - i * 0.8) * air -
					0.42 * limp * (i ? 1 : 1.6) +
					0.14 * loud -
					(i ? 0.05 : 0.45) * hungry -
					0.12 * kind * (1 - over),
			);
			const b =
				1 + 0.05 * Math.sin(t * 1.4 - i) + 0.14 * loud * Math.sin(t * 7 - i);
			p.b(`b${i}`).scale.set(b, 1, 1);
		}
		for (let i = 0; i < TN; i++) {
			this.turn(
				`d${i}`,
				0,
				(0.18 + 0.05 * i) * Math.sin(t * 1.25 - i * 0.75) * air,
				(0.13 + 0.03 * i) * Math.sin(t * 1.5 - i * 0.85) * air +
					(i < 2 ? -0.32 : 0.07) -
					(i < 2 ? 0.42 : -0.1) * limp +
					0.08 * loud,
			);
		}
		// ---- the legs only ever answer to the string
		for (const [n, k] of SIDES) {
			for (const h of ["f", "h"] as const) {
				const o = (h === "f" ? 0 : 1.3) + (k > 0 ? 0 : 0.8);
				const sw = Math.sin(t * 1.15 - o);
				const part = over * (0.62 + 0.1 * sw);
				const reach = h === "f" ? hungry : 0;
				this.turn(
					`${h}${n}0`,
					k *
						(-part - 0.1 * loud - 0.05 * Math.sin(t * 0.8) + 0.05 * gust * 0.5),
					0,
					0.22 +
						0.16 * sw * air -
						0.95 * reach -
						0.35 * snap * (h === "f" ? 1 : 0) -
						0.5 * yank * (h === "f" ? 1 : -0.6) -
						0.35 * loud * (h === "f" ? 1 : -1) +
						0.3 * (h === "h" ? hungry : 0),
				);
				this.turn(
					`${h}${n}1`,
					0,
					0,
					0.18 * Math.sin(t * 1.15 - o - 0.7) * air +
						(h === "f" ? 0.75 * yank : -0.5 * yank) +
						0.35 * reach +
						0.15 * limp,
				);
				this.turn(
					`${h}${n}2`,
					0,
					0,
					0.22 * Math.sin(t * 1.15 - o - 1.3) * air + 0.4 * yank - 0.6 * reach,
				);
			}
		}
		if (this.wear) {
			this.wear.breath +=
				(0.5 * loud * (0.5 + 0.5 * Math.sin(t * 7)) - this.wear.breath) *
				(1 - Math.exp(-dt * 7));
			this.wear.aim(-1.3, 0.1, 0, 1.0);
			if (loud > 0.5 && this.once("noise", 0.3, dt)) {
				this.play(0.8);
				this.tug = 0;
				this.knock("core", 0, 0, -5);
			}
		}
	}
	/**
	 * The end of the string is where it is. What hangs on it comes and goes; the
	 * pull is always straight up.
	 */
	protected after() {
		const p = this.p;
		const sail = p.b("core");
		const a = p.b("apex");
		sail.updateMatrix();
		T.set(
			TIP.U[0] - S[0],
			(TIP.U[1] - S[1] + 0.2) * p.b("sail").scale.y,
			0,
		).applyMatrix4(sail.matrix);
		a.position.set(
			mix(sail.position.x, T.x, 0.6),
			T.y + 0.72,
			mix(sail.position.z, T.z, 0.6),
		);
		const paper = this.wear ? clamp(this.wear.w.iron) : 0;
		void paper;
		void Q;
	}
}
