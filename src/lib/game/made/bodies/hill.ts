// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The hill. It lay down before there was anybody to see it do that. Soil came,
 * and grass, and a family with a horse; they ploughed it, and the plough went
 * round one place where the ground was warm. Somebody hunted it once. What they
 * threw is still in it, and has been a fence for four hundred years. It is a
 * whale. It has been listening to the road.
 *
 * Laid out as it stands when it has got up; at rest it is the same thing
 * pressed down flat, with its land still on it. Sizes are the world's: the road
 * over it runs along x, at z 0, from the front (-x) to the tail.
 */
import * as THREE from "three";
import type { Act, State } from "../../contract";
import { shaped } from "../road/shaped";
import { beam, cord, curve, done, type Held, near, net, slack } from "./bulk";
import { Giant, type Lane } from "./giant";
import { hex, mix, pine, V } from "./lay";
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
import type { Nature, Weights } from "./states";

// ---- its shape. `a` goes round it from the top, + towards the reader; at a
// right angle it meets the ground
export const TOP = curve([
	[-13.9, 0.5],
	[-13.2, 1.9],
	[-12.2, 3.2],
	[-10.6, 4.7],
	[-8.6, 6.2],
	[-6.4, 7.5],
	[-4, 8.35],
	[-1.5, 8.7],
	[1.5, 8.4],
	[5, 7.2],
	[9, 5.3],
	[13, 3.5],
	[16.5, 2.3],
	[19, 1.8],
]);
const WIDE = curve([
	[-13.9, 1.0],
	[-13.2, 2.6],
	[-12.2, 3.8],
	[-10.6, 4.9],
	[-8.6, 5.7],
	[-6.4, 6.3],
	[-4, 6.7],
	[-1.5, 6.9],
	[1.5, 6.7],
	[5, 5.9],
	[9, 4.5],
	[13, 3.1],
	[16.5, 2.2],
	[19, 1.8],
]);
/** How high the corner of the mouth is there; the mouth ends below the eye. */
const LIP = curve([
	[-13.9, 1.35],
	[-12.6, 1.9],
	[-10.5, 2.0],
	[-8.2, 1.55],
	[-6.6, 0.95],
	[-5.2, 0.1],
	[-4, -0.6],
]);
const JX = -5.2;
/** How sharp the top of it is. */
const STEEP = 1.0;
const EYE = V(-6.15, 3.55, 0);
/** How large the ball of it is, and where its lids meet. */
const ER = 1.22;
const SEAM = -0.1;
const on = (x: number, a: number, off = 0, out = V()) => {
	const c = Math.cos(a);
	const k = Math.sin(a);
	const y = TOP(x) * (c >= 0 ? c ** STEEP : -0.35 * (-c) ** 0.8);
	const z = WIDE(x) * Math.sign(k) * Math.abs(k) ** 0.92;
	out.set(x, y, z);
	if (off) {
		const n = out
			.clone()
			.set(0, y * 0.75 + 0.2, z)
			.normalize();
		out.addScaledVector(n, off);
	}
	return out;
};
/** The way round at a height. */
const roundAt = (x: number, y: number) =>
	Math.acos(clamp((y / TOP(x)) ** (1 / STEEP), 0, 1));

/**
 * Out of the head, and up a little: the way the eye looks when it looks at
 * nothing.
 */
const OUT = V(-0.16, 0.3, 1).normalize();
const AXIS = V(1, 0, 0.16).normalize();
const EUP = V().crossVectors(OUT, AXIS).normalize();
EYE.copy(on(EYE.x, roundAt(EYE.x, EYE.y))).addScaledVector(OUT, -0.8);
// ---- the tail: it goes round behind, away from the road
const PATH = new THREE.CatmullRomCurve3([
	V(12.5, 0, 0),
	V(16.5, 0, -0.9),
	V(20.5, 0, -3.4),
	V(24.2, 0, -7.0),
	V(27.0, 0, -11.0),
	V(28.6, 0, -14.6),
]);
const TJ = [0.12, 0.34, 0.56, 0.78, 0.98];
const TT = TJ.map((t) => PATH.getPoint(t));
const FD = PATH.getTangent(1).setY(0).normalize();
const FS = V(-FD.z, 0, FD.x);
// ---- the land on this side of it, in pieces: how far along, how far round
const COLS = [-13.9, -10.9, -8.7, -6.4, -4.3, -1.9, 0.7, 3.5, 6.4, 9.4, 12.6];
const ROWS = [0.46, 0.8, 1.16, 1.62];
const PIECES = COLS.slice(0, -1).flatMap((_, i) =>
	ROWS.slice(0, -1).map((_, j) => ({ i, j })),
);
const SN = PIECES.length;
/** Corners of the pieces: not a grid. */
const corner = (i: number, j: number): [number, number] => [
	COLS[i] + 0.62 * Math.sin(i * 12.9 + j * 78.2),
	ROWS[j] + (j && j < 3 ? 0.1 * Math.sin(i * 7.7 + j * 3.1) : 0),
];
/**
 * What falls when, seconds after it wakes: from the eye outwards, and what lies
 * lowest first.
 */
const FALLS = PIECES.map(({ i, j }) => {
	const [x, a] = corner(i, j);
	return (
		0.1 +
		0.085 * Math.abs(x + 1.2 - EYE.x) +
		0.1 * (2 - j) +
		0.1 * Math.abs(Math.sin(i * 5 + j * 9)) +
		0 * a
	);
});
const WOOD: [number, number, number][] = [];
{
	const r = rng(12);
	for (let i = 0; i < 27; i++) {
		const f = i / 26;
		WOOD.push([
			1.6 + 11.0 * f + 0.5 * (r() - 0.5),
			-(0.42 + 0.5 * r()),
			(2.2 + 1.9 * r()) * (1 - 0.35 * f),
		]);
	}
	for (let i = 0; i < 9; i++) {
		WOOD.push([-10.6 + 2.2 * r(), -(0.55 + 0.4 * r()), 1.5 + 1.0 * r()]);
	}
}
const POLES = [
	[-9.4, -0.42, 4.2, -0.34],
	[-4.6, -0.5, 5.2, -0.2],
	[0.6, -0.46, 5.0, 0.16],
	[6.0, -0.5, 4.6, 0.34],
	[11.2, -0.42, 3.4, 0.42],
] as const;
const FARM = -2.2;
const WELL = -7.4;
const J: Joint[] = [
	{ name: "root", at: [0, 0, 0] },
	...[-9, -3.5, 2, 7.5, 12.5].map(
		(x, i): Joint => ({ name: `b${i}`, at: [x, 0, 0], up: "root" }),
	),
	{ name: "jaw", at: [JX, 0.2, 0], up: "root" },
	{ name: "eye", at: [EYE.x, EYE.y, EYE.z], up: "b0" },
	{ name: "lidU", at: [EYE.x, EYE.y, EYE.z], up: "b0" },
	{ name: "lidD", at: [EYE.x, EYE.y, EYE.z], up: "b0" },
	...TT.map(
		(p, i): Joint => ({ name: `t${i}`, at: [p.x, 0.3, p.z], up: "root" }),
	),
	...["R", "L"].map(
		(n): Joint => ({
			name: `fluke${n}`,
			at: [TT[4].x + FD.x * 1.2, 0.3, TT[4].z + FD.z * 1.2],
			up: "t4",
		}),
	),
	{ name: "fin", at: [-1.2, 1.2, 5.6], up: "root" },
	{ name: "tip", at: [0.6, 0.6, 9.4], up: "fin" },
	...PIECES.map(
		(_, i): Joint => ({ name: `s${i}`, at: [0, 0, 0], up: "root" }),
	),
	...[0, 1, 2, 3].map((i): Joint => {
		const p = on([-9.6, 3.6, 7.4, 11][i], -0.6);
		return { name: `w${i}`, at: [p.x, p.y, p.z], up: `b${[0, 2, 3, 4][i]}` };
	}),
	{
		name: "farm",
		at: (() => {
			const p = on(FARM, -0.52);
			return [p.x, p.y, p.z] as P3;
		})(),
		up: "b1",
	},
	{
		name: "well",
		at: (() => {
			const p = on(WELL, -0.4);
			return [p.x, p.y, p.z] as P3;
		})(),
		up: "b0",
	},
	...POLES.map(([x, a], i): Joint => {
		const p = on(x, a);
		return { name: `p${i}`, at: [p.x, p.y, p.z], up: `b${i}` };
	}),
];
/**
 * Its land when it is folded: a sheet for each piece, held by the piece. They
 * hide what is asleep, and come off it as the earth does.
 */
const laid = (s: Sculpt) =>
	PIECES.forEach(({ i, j }, m) => {
		const r = rng(m * 7 + 3);
		const c = [
			corner(i, j),
			corner(i + 1, j),
			corner(i + 1, j + 1),
			corner(i, j + 1),
		];
		const n = 3;
		const H = 0.62;
		const g: THREE.Vector3[][] = Array.from({ length: n + 1 }, (_, a) =>
			Array.from({ length: n + 1 }, (_, b) => {
				const u = mix(-0.05, 1.05, a / n);
				const v = mix(-0.05, 1.05, b / n);
				const x = mix(mix(c[0][0], c[1][0], u), mix(c[3][0], c[2][0], u), v);
				const w = mix(mix(c[0][1], c[1][1], u), mix(c[3][1], c[2][1], u), v);
				return on(x, w, H + 0.34 * r());
			}),
		);
		const hold: [number, number][] = [[s.bone(`s${m}`), 1]];
		s.part("sheet", `s${m}`, 0.4, () => {
			for (let a = 0; a < n; a++) {
				for (let b = 0; b < n; b++) {
					for (const t of (a + b) % 2
						? [
								[g[a][b], g[a + 1][b], g[a + 1][b + 1]],
								[g[a][b], g[a + 1][b + 1], g[a][b + 1]],
							]
						: [
								[g[a][b], g[a + 1][b], g[a][b + 1]],
								[g[a + 1][b], g[a + 1][b + 1], g[a][b + 1]],
							]) {
						const N = V()
							.crossVectors(
								V().subVectors(t[1], t[0]),
								V().subVectors(t[2], t[0]),
							)
							.normalize();
						let q = t;
						if (N.y * 0.6 + N.z < 0) {
							N.negate();
							q = [t[0], t[2], t[1]];
						}
						const hue = hex(0xe9e4d4).multiplyScalar(
							0.8 + 0.16 * N.y - 0.1 * N.x + 0.08 * r(),
						);
						const mid = V().add(q[0]).add(q[1]).add(q[2]).divideScalar(3);
						const id = q.map((p) =>
							s.point(p, N, hue, M.paper, 0.12, V(p.x, p.y, 0), hold),
						);
						const k = s.point(
							mid,
							N,
							hue,
							M.paper,
							1,
							V(mid.x, mid.y, 0),
							hold,
						);
						for (let e = 0; e < 3; e++) {
							s.faces(id[e], id[(e + 1) % 3], k);
						}
					}
				}
			}
		});
	});
export const HILL: Nature = {
	noun: "hill",
	laid,
	state: { size: 3, heat: 0, noise: -1, heart: 0, body: 0, water: 0 },
	kg: 4.2e6,
	plates: 460,
	folds: 1200,
	fire: { scale: 0.36, many: 1.7, from: (x, _y, z) => z < -0.9 && x > -10 },
	ice: {
		bare: true,
		wind: [0.3, 0.75, -0.55],
		gap: 0.15,
		long: [0.07, 0.4],
		from: (_x, _y, z, _a, ny, nz) => z < -1.4 && ny > 0.1 && nz < 0.3,
		mound: 0.5,
		drops: 0.2,
	},
	chains: [
		{ name: "tail", joints: ["flukeR", "flukeL"], stiff: 14, damp: 0.5 },
		...POLES.map((_, i) => ({
			name: `pole ${i}`,
			joints: [`p${i}`],
			stiff: 60 + i * 7,
			damp: 0.12,
		})),
		{ name: "eye", joints: ["eye"], stiff: 16, damp: 1.0 },
		...[0, 1, 2, 3].map((i) => ({
			name: `wood ${i}`,
			joints: [`w${i}`],
			stiff: 40 + 6 * i,
			damp: 0.22,
		})),
	],
	soles: [
		{ bone: "b0", at: [-9, 0, 3.6], half: [1.6, 1.2] },
		{ bone: "b1", at: [-3.5, 0, 4.6], half: [1.8, 1.4] },
		{ bone: "b3", at: [7.5, 0, 2.8], half: [1.6, 1.2] },
	],
	mouth: { bone: "b0", at: [-11.5, 1.6, 2.2], dir: [-0.6, 0.3, 0.7] },
	eyes: [[EYE.x + 0.1, EYE.y + 0.1, 0.62]],
	bare: [
		"eye",
		"lidU",
		"lidD",
		"farm",
		"well",
		"w0",
		"w1",
		"w2",
		"w3",
		...POLES.map((_, i) => `p${i}`),
	],
};
const HIDE = 0x23292c;
const DEEP = 0x12171a;
const PALE = 0x59605a;
const SCAR = 0x838a80;
const STONE = 0xa9a28f;
const TIMBER = 0x5b4c3b;
const ROOF = 0x4c3a33;
const WALL = 0xb4ab95;
/** Who holds a slice of it. */
const BX = [-9, -3.5, 2, 7.5, 12.5];
const held = (x: number): Held => {
	if (x <= BX[0]) {
		return [["b0", 1]];
	}
	for (let i = 1; i < 5; i++) {
		if (x <= BX[i]) {
			const f = smooth(BX[i - 1], BX[i], x);
			return f < 0.002
				? [[`b${i - 1}`, 1]]
				: f > 0.998
					? [[`b${i}`, 1]]
					: [
							[`b${i - 1}`, 1 - f],
							[`b${i}`, f],
						];
		}
	}
	const f = smooth(12.5, 16.5, x);
	return f > 0.998
		? [["t0", 1]]
		: [
				["b4", 1 - f + 0.0001],
				["t0", f + 0.0001],
			];
};
const tailHeld = (t: number): Held => {
	if (t <= TJ[0]) {
		const f = smooth(0, TJ[0], t);
		return [
			["b4", 1 - f + 0.0001],
			["t0", f + 0.0001],
		];
	}
	for (let i = 1; i < 5; i++) {
		if (t <= TJ[i]) {
			const f = smooth(TJ[i - 1], TJ[i], t);
			return [
				[`t${i - 1}`, 1 - f + 0.0001],
				[`t${i}`, f + 0.0001],
			];
		}
	}
	return [["t4", 1]];
};
/** Folds of old skin round the eye, and furrows down its throat. */
const wrinkled = (p: THREE.Vector3) => {
	if (p.z < 0) {
		return 0;
	}
	const dx = (p.x - EYE.x) / 1.35;
	const dy = p.y - EYE.y;
	const r = Math.sqrt(dx * dx + dy * dy);
	return r > 3.6
		? 0
		: (0.16 * Math.sin(r * 8.5 + 1.1 * Math.sin(p.x * 1.3)) +
				0.3 * near(r, 1.35, 0.3)) *
				smooth(3.6, 2.0, r) *
				smooth(0.8, 1.1, r);
};

function model(): THREE.BufferGeometry {
	return shaped("hill", () => {
		const s = new Sculpt(J);
		const rnd = rng(2718);
		const b1 = (n: string): [number, number][] => [[s.bone(n), 1]];
		void b1;
		const scars = Array.from({ length: 22 }, () => ({
			x: -12 + 24 * rnd(),
			y: 0.6 + 5 * rnd(),
			l: 0.5 + 1.6 * rnd(),
			t: -0.9 + 1.8 * rnd(),
		}));
		const skin = (p: THREE.Vector3) => {
			const c = hex(HIDE).lerp(
				hex(DEEP),
				0.35 + 0.35 * Math.sin(p.x * 0.9 + p.y * 1.7) * Math.sin(p.z * 1.1 + 2),
			);
			c.lerp(
				hex(PALE),
				0.55 * smooth(2.4, 0.2, p.y + 0.5 * Math.sin(p.x * 1.3)),
			);
			for (const q of scars) {
				const dx = p.x - q.x;
				const dy = p.y - q.y;
				const u = dx * Math.cos(q.t) + dy * Math.sin(q.t);
				const v = -dx * Math.sin(q.t) + dy * Math.cos(q.t);
				if (Math.abs(u) < q.l) {
					c.lerp(
						hex(SCAR),
						0.7 *
							near(v, 0.1 * Math.sin(u * 3), 0.07 * (1.15 - Math.abs(u) / q.l)),
					);
				}
			}
			return c;
		};
		// ---- what it is: the back of it is under the land for good, and the side
		// of it is what the land comes off
		s.as(K.body);
		const XS = (u: number) => mix(-13.75, 17.0, u ** 1.12);
		const inEye = (x: number, y: number) =>
			((x - EYE.x + 0.0) / 1.42) ** 2 + ((y - EYE.y - 0.12) / 1.02) ** 2 < 1;
		net(
			s,
			96,
			40,
			(u, v) => {
				const x = XS(u);
				const a = mix(0.1, 1.95, v);
				const p = on(x, a);
				const n = V(0, p.y * 0.8 + 0.1, p.z).normalize();
				p.addScaledVector(
					n,
					0.16 * Math.sin(x * 0.8 + a * 3) * Math.sin(a * 5 - x * 0.35) +
						wrinkled(p),
				);
				{
					const e = smooth(12.6, 17.0, x);
					p.y = mix(p.y, 0.3 + (p.y - 0.3) * 0.62, e);
					p.z = mix(
						p.z,
						PATH.getPoint(clamp((x - 12.5) / 15)).z + p.z * 0.66,
						e,
					);
				}
				/* the upper lip hangs over */
				const l = LIP(x);
				if (x < -4.4) {
					const d = p.y - l;
					const f = smooth(-4.4, -6.5, x);
					p.addScaledVector(
						n,
						0.34 * f * near(d, 0.32, 0.36) - 0.9 * f * smooth(0.05, -0.35, d),
					);
				}
				/* and behind the fin it is pleated, as deep as a ditch */
				const pl =
					smooth(-5.4, -4.0, x) * smooth(3.5, 1.0, x) * smooth(3.4, 1.8, p.y);
				p.addScaledVector(
					n,
					-0.2 * pl * (1 - Math.abs(Math.sin(p.y * 3.4 + 0.12 * x))),
				);
				return p;
			},
			{
				mat: M.hide,
				hue: (_u, _v, p) => {
					const c = skin(p);
					if (p.x < -4.4) {
						c.lerp(
							hex(0x050607),
							smooth(-4.4, -6.5, p.x) * smooth(0.0, -0.4, p.y - LIP(p.x)),
						);
					}
					return c;
				},
				open: (_u, _v, p) => {
					const pl =
						smooth(-5.4, -4.0, p.x) *
						smooth(3.5, 1.0, p.x) *
						smooth(3.4, 1.8, p.y);
					return (
						(1 -
							0.6 *
								pl *
								(1 - Math.abs(Math.sin(p.y * 3.4 + 0.12 * p.x))) ** 2) *
						(p.z > 0
							? 1 -
								0.55 *
									smooth(
										0.1,
										0.0,
										0.12 +
											Math.sin(
												Math.hypot((p.x - EYE.x) / 1.35, p.y - EYE.y) * 8.5,
											) *
												0.12,
									) *
									smooth(3.4, 2.0, Math.hypot(p.x - EYE.x, p.y - EYE.y))
							: 1)
					);
				},
				hold: (_u, _v, p) => held(p.x),
				skip: (u, v) => {
					const x = XS(u);
					const a = mix(0.1, 1.95, v);
					const p = on(x, a);
					return inEye(x, p.y);
				},
				grain: "u",
			},
		);
		// ---- the mouth of it. The jaw is as long as a street, and what stands
		// along it was in the field yesterday
		const jw = (u: number) => mix(-14.5, -5.0, u);
		const jaw = (u: number, v: number) => {
			const x = jw(u);
			const e = smooth(0, 0.16, u) ** 0.6;
			const w = (WIDE(Math.max(-13.8, x)) + 0.42) * e + 0.05;
			const l = LIP(Math.max(-13.9, x)) - 0.1 + 0.55 * (1 - smooth(0, 0.12, u));
			const a = mix(-1, 1, v);
			const f = Math.abs(a);
			const back = 2.6 * (1 - u) ** 2 * (1 - Math.min(1, f / 0.72)) ** 0.8;
			return f > 0.72
				? V(
						x,
						l - 0.18 * ((f - 0.72) / 0.28),
						Math.sign(a) * mix(w, w - 0.85, (f - 0.72) / 0.28),
					)
				: V(
						x + back,
						mix(l, -2.2, 1 - (f / 0.72) ** 1.6),
						Math.sign(a) * w * (0.35 + 0.65 * (f / 0.72) ** 0.6) +
							Math.sign(a) * 0.16 * Math.sin(f * 21 + x) * smooth(0.7, 0.5, f),
					);
		};
		net(s, 34, 30, jaw, {
			mat: M.hide,
			hue: (_u, v, p) =>
				Math.abs(v * 2 - 1) > 0.86
					? hex(0x2b1517)
					: skin(p).lerp(hex(PALE), 0.18),
			hold: () => [["jaw", 1]],
			open: (_u, v) => (Math.abs(v * 2 - 1) > 0.86 ? 0.5 : 1),
			grain: "u",
		});
		for (const [u, h, r, lean, off] of [
			[0.03, 1.9, 0.44, -0.3, 1],
			[0.105, 2.7, 0.52, -0.06, 1],
			[0.185, 1.5, 0.4, 0.18, 1],
			[0.27, 3.0, 0.5, 0.05, 1],
			[0.345, 0.8, 0.46, 0.0, 1],
			[0.44, 2.3, 0.46, 0.2, 1],
			[0.515, 1.7, 0.36, -0.12, 1],
			[0.62, 2.1, 0.42, 0.14, 1],
			[0.725, 1.3, 0.36, 0.05, 1],
			[0.8, 1.5, 0.32, 0.24, 1],
			[0.07, 2.2, 0.46, 0.1, -1],
			[0.17, 2.6, 0.5, -0.1, -1],
			[0.29, 1.8, 0.42, 0.2, -1],
			[0.4, 2.2, 0.44, 0, -1],
		] as const) {
			const p = jaw(u, off > 0 ? 0.9 : 0.1);
			const d = V(lean, 1, off * (0.1 + 0.12 * rnd())).normalize();
			const stub = h < 1;
			const t0 = rnd() * 9;
			const pts = [-0.15, 0.2, 0.5, 0.8, 1].map((t, q) =>
				p
					.clone()
					.addScaledVector(d, h * t)
					.add(
						V(
							0.1 * Math.sin(t0 + q * 1.7) + 0.2 * t * t,
							0,
							0.08 * Math.cos(t0 + q),
						),
					),
			);
			s.of(M.rock, 0)
				.hued(hex(STONE).multiplyScalar(0.62 + 0.4 * rnd()))
				.tube(
					"jaw",
					pts,
					[
						r * 1.08,
						r * 1.02,
						r * 0.86,
						r * (stub ? 0.72 : 0.52),
						r * (stub ? 0.5 : 0.09),
					],
					6,
					true,
				);
		}
		/* the dark at the back of it */
		net(
			s,
			6,
			10,
			(u, v) => {
				const x = mix(-13.0, -5.4, u);
				const w = WIDE(x) - 0.75;
				return V(
					x,
					LIP(x) - 0.5 + 0.2 * Math.cos((v - 0.5) * 3),
					(v * 2 - 1) * w,
				);
			},
			{ mat: M.leather, hue: 0x140708, hold: "jaw", open: 0.3 },
		);
		const tuftAt = (p: THREE.Vector3) => {
			s.as(K.hair, rnd())
				.of(M.leaf, 0)
				.hued(hex(0x4c4a30).multiplyScalar(0.6 + 0.6 * rnd()))
				.blade(
					"b0",
					p,
					V(-0.3 + 0.5 * rnd(), 0.5, 0.7),
					V(0, 1, -1),
					0.45 + 0.4 * rnd(),
					0.1,
					0.3,
				);
			s.as(K.body);
		};
		// ---- the eye. It is as big as the farm
		{
			const E = EYE;
			const dir = (f: number, th: number, r: number) =>
				E.clone()
					.addScaledVector(AXIS, Math.cos(f) * r)
					.addScaledVector(OUT, Math.sin(f) * Math.cos(th) * r)
					.addScaledVector(EUP, Math.sin(f) * Math.sin(th) * r);
			const N = 13;
			const S = 24;
			const from = s.count;
			net(
				s,
				N,
				S,
				(u, v) => {
					const t = u * 1.85;
					const a = v * Math.PI * 2;
					return E.clone()
						.addScaledVector(AXIS, Math.sin(t) * Math.cos(a) * ER)
						.addScaledVector(EUP, Math.sin(t) * Math.sin(a) * ER)
						.addScaledVector(OUT, Math.cos(t) * ER);
				},
				{ mat: M.eye, round: true, hue: 0xffffff, hold: "eye", open: 1 },
			);
			/*
			 * what the shader reads as a place on it: across and up, 1 at the edge of
			 * the coloured part
			 */
			{
				const at = s as unknown as {
					pos: { a: Float32Array };
					flow: { a: Float32Array };
				};
				const q = V();
				for (let i = from; i < s.count; i++) {
					q.fromArray(at.pos.a, i * 3).sub(E);
					at.flow.a[i * 3] = q.dot(AXIS) / (ER * 0.92);
					at.flow.a[i * 3 + 1] = q.dot(EUP) / (ER * 0.92);
					at.flow.a[i * 3 + 2] = q.dot(OUT);
				}
			}
			/*
			 * lids: from corner to corner, thick along their edge, and folded behind
			 * it like something that has been shut for a very long time
			 */
			for (const [n, k] of [
				["lidU", 1],
				["lidD", -1],
			] as const) {
				net(
					s,
					22,
					13,
					(u, v) => {
						const f = mix(0.05, Math.PI - 0.05, u);
						const back = v;
						const th = SEAM + k * (back * 2.0 - 0.02);
						const r =
							ER *
							(1.075 +
								0.055 *
									Math.sin(v * 24 + 0.9 * Math.sin(f * 3)) *
									smooth(0.1, 0.3, v) *
									Math.sin(f) +
								0.075 * near(v, 0.05, 0.07) * Math.sin(f));
						return dir(f, th, v < 0.01 ? ER * 1.01 : r);
					},
					{
						mat: M.hide,
						hue: (_u, v) =>
							hex(HIDE).lerp(hex(PALE), 0.55 * near(v, 0.05, 0.06) + 0.08),
						hold: n,
						open: (_u, v) => clamp(0.45 + 0.55 * Math.sin(v * 24)),
						grain: "u",
						inside: k < 0,
					},
				);
			}
			/*
			 * earth on the lid of it, and roots that went down looking for water and
			 * found this
			 */
			net(
				s,
				18,
				6,
				(u, v) => {
					const f = mix(0.3, Math.PI - 0.3, u);
					return dir(
						f,
						SEAM + 0.62 + v * 1.35 + 0.1 * Math.sin(u * 23),
						ER *
							(1.1 +
								0.1 * Math.sin(v * Math.PI) +
								0.05 * Math.sin(u * 17 + v * 5)),
					);
				},
				{
					mat: M.earth,
					hue: 0xffffff,
					hold: "lidU",
					open: (_u, v) => 0.25 + 0.5 * v,
					flow: V(1, 0, 0),
					inside: false,
				},
			);
			for (let i = 0; i < 17; i++) {
				const u = (i + 0.4 * rnd()) / 17;
				const f = mix(0.42, Math.PI - 0.42, u);
				const l = 0.35 + 0.85 * rnd() ** 1.6;
				const a0 = SEAM + 0.75 + 0.5 * rnd();
				const pts = [0, 0.3, 0.6, 1].map((t, q) =>
					dir(
						f + 0.1 * Math.sin(i * 3 + q * 1.4),
						a0 - l * t * 1.25,
						ER * (1.17 + 0.05 * Math.sin(q * 2 + i)),
					),
				);
				s.of(M.wood, 0x3a2c1f).tube(
					"lidU",
					pts,
					[0.055, 0.045, 0.03, 0.006],
					4,
				);
				if (i % 3 === 0) {
					tuftAt(dir(f, SEAM + 1.5, ER * 1.2));
				}
			}
			/* a brow, and a bag under it */
			for (const [r0, k, fat, m] of [
				[1.0, 1, 0.4, 0],
				[1.52, 1, 0.3, 0.3],
				[2.05, 1, 0.24, 0.3],
				[1.0, -1, 0.26, 0],
				[1.42, -1, 0.22, 0.2],
				[1.85, -1, 0.17, 0.2],
			] as const) {
				const L = 15;
				const pts = Array.from({ length: L }, (_, i) => {
					const a = Math.PI * (i / (L - 1));
					const x = Math.cos(a) * (ER * 1.08 + (r0 - 1) * 1.4) * 1.12;
					const y = Math.sin(a) * ER * r0 * k * (k > 0 ? 0.86 : 0.78);
					const X = E.x + AXIS.x * x;
					const Y = E.y + y;
					const q = on(
						X,
						roundAt(X, Math.min(Y, TOP(X) * 0.97)),
						0.02 + m * 0.1,
					);
					return q;
				});
				s.of(M.hide, HIDE).tube(
					"b0",
					pts,
					pts.map(
						(_, i) => 0.06 + fat * Math.sin(Math.PI * (i / (L - 1))) ** 0.7,
					),
					7,
				);
			}
		}
		// ---- the tail, and what it ends in
		{
			const rad = (t: number) => mix(2.35, 0.72, smooth(0, 1, t) ** 0.8);
			net(
				s,
				34,
				22,
				(u, v) => {
					const p = PATH.getPoint(u);
					const d = PATH.getTangent(u);
					const x = V(-d.z, 0, d.x).normalize();
					const a = v * Math.PI * 2;
					const r = rad(u);
					const kn =
						0.22 *
						near(Math.sin(a), 1, 0.25) *
						smooth(0.15, 0.4, u) *
						(0.5 + 0.5 * Math.sin(u * 60));
					return p
						.addScaledVector(x, Math.cos(a) * r * 0.86)
						.add(V(0, 0.3 + Math.sin(a) * r * 1.05 + kn, 0));
				},
				{
					mat: M.hide,
					round: true,
					hue: (_u, _v, p) => skin(p),
					hold: (u) => tailHeld(u),
					open: 1,
					grain: "u",
				},
			);
			const o = V(TT[4].x, 0.3, TT[4].z);
			for (const [n, k] of [
				["R", 1],
				["L", -1],
			] as const) {
				for (const q of [1, -1]) {
					net(
						s,
						16,
						9,
						(u, v) => {
							const z = 6.6 * u;
							const lead = 0.2 + 1.5 * u + 2.9 * u ** 2.4;
							const back =
								3.6 +
								1.0 * Math.sin(u * 2.7) +
								1.35 * u ** 3 -
								1.6 * near(u, 0, 0.16) +
								0.16 * Math.sin(u * 31) * u;
							const x = mix(lead, Math.max(lead + 0.04, back), v);
							/* somebody has had a piece out of it */
							const bite =
								n === "R"
									? 0.9 * near(u, 0.62, 0.05) * v ** 3
									: 0.6 * near(u, 0.38, 0.04) * v ** 3;
							return o
								.clone()
								.addScaledVector(FD, x - bite)
								.addScaledVector(FS, z * k)
								.add(
									V(
										0,
										0.35 * u * u +
											0.42 *
												(1 - u * 0.86) *
												Math.sin(Math.PI * Math.sqrt(v)) *
												q,
										0,
									),
								);
						},
						{
							mat: M.hide,
							hue: (u, v) =>
								hex(q > 0 ? HIDE : PALE).lerp(
									hex(DEEP),
									0.3 + 0.4 * v + 0.15 * Math.sin(u * 13),
								),
							hold: (u) => {
								const f = smooth(0.06, 0.4, u);
								return [
									["t4", 1 - f + 0.0001],
									[`fluke${n}`, f + 0.0001],
								];
							},
							open: 1,
							grain: "v",
						},
					);
				}
			}
		}
		// ---- an arm. It is under the field until it is needed
		{
			const A = V(-1.2, 1.2, 5.3);
			const D = V(0.42, -0.06, 1).normalize();
			const C = V(1, 0, -0.42).normalize();
			const N = V(0, 1, 0);
			const L = 9.2;
			for (const q of [1, -1]) {
				net(
					s,
					20,
					9,
					(u, v) => {
						const w =
							3.3 *
							(0.62 + 0.55 * Math.sin(Math.PI * Math.min(1, u * 1.25) * 0.8)) *
							(1 - 0.62 * u ** 2.2) *
							(u > 0.96 ? 0.6 : 1);
						const lead = 0.3 * Math.abs(Math.sin(u * 15)) * (1 - v) ** 3;
						const th =
							0.75 * (1 - 0.72 * u) * Math.sin(Math.PI * Math.sqrt(v)) ** 0.8;
						const f = Math.sin(v * 24) * 0.07 * (1 - u * 0.5);
						return A.clone()
							.addScaledVector(D, L * u - 0.6)
							.addScaledVector(C, (v - 0.4) * w + 1.6 * u * u - lead)
							.addScaledVector(N, th * q + f - 0.9 * u * u);
					},
					{
						mat: M.hide,
						hue: (_u, _v, p) => skin(p).lerp(hex(q < 0 ? PALE : DEEP), 0.3),
						hold: (u) => {
							const f = smooth(0.3, 0.62, u);
							return [
								["fin", 1 - f + 0.0001],
								["tip", f + 0.0001],
							];
						},
						open: 0.95,
					},
				);
			}
		}
		// ---- crusts of shell, where the sea still sticks to it
		const crust = (b: Held, p: THREE.Vector3, n: THREE.Vector3, r: number) => {
			const h = r * (0.6 + 0.5 * rnd());
			s.of(M.bone, 0).hued(hex(STONE).multiplyScalar(0.4 + 0.5 * rnd()));
			const e = p.clone().addScaledVector(n, h);
			const o = p.clone().addScaledVector(n, -0.08);
			s.bar(
				b.reduce((a, x) => (x[1] > a[1] ? x : a))[0],
				[o.x, o.y, o.z],
				[e.x, e.y, e.z],
				r,
				r * 0.5,
				6,
			);
		};
		for (const [x0, y0, w, m, r] of [
			[-11.6, 3.0, 0.9, 20, 0.2],
			[-9.3, 2.6, 0.7, 12, 0.17],
			[-8.2, 5.0, 0.8, 14, 0.19],
			[-3.6, 1.6, 1.0, 14, 0.18],
			[3.5, 2.4, 1.6, 14, 0.2],
			[8.5, 1.6, 1.2, 10, 0.17],
		] as const) {
			for (let i = 0; i < m; i++) {
				const t = rnd() * 6.283;
				const q = Math.sqrt(rnd()) * w;
				const x = x0 + Math.cos(t) * q;
				const y = Math.max(0.2, y0 + Math.sin(t) * q);
				const p = on(x, roundAt(x, Math.min(y, TOP(x) * 0.95)));
				if (inEye(x, p.y)) {
					continue;
				}
				crust(
					held(x),
					p,
					V(0, p.y * 0.8, p.z).normalize(),
					r * (0.45 + 0.8 * rnd()),
				);
			}
		}
		// ---- the land that stays: all of the top of it and the far side. The road
		// runs here
		const lumpy = (x: number, z: number) =>
			0.09 * Math.sin(x * 1.9 + z) * Math.sin(z * 2.3 - x * 0.6) +
			0.05 * Math.sin(x * 4.1 + 1) * Math.sin(z * 5.3);
		const cap = (x: number, a: number, off: number) => {
			const p = on(x, a, off);
			p.y += lumpy(p.x, p.z);
			return p;
		};
		net(
			s,
			60,
			18,
			(u, v) => {
				const x = mix(-13.6, 16.6, u);
				const a = mix(
					-1.75,
					0.44 + 0.07 * Math.sin(x * 2.3) + 0.05 * Math.sin(x * 5.1 + 1),
					v,
				);
				const e = smooth(1, 0.94, v);
				return cap(x, a, mix(-0.12, 0.34, e));
			},
			{
				mat: M.earth,
				hue: 0xffffff,
				hold: (_u, _v, p) => held(p.x),
				open: (_u, v, p) =>
					v > 0.96 ? 0 : 0.8 + 0.2 * Math.sin(p.x * 3.2 + p.z * 1.2),
				flow: V(1, 0, 0),
			},
		);
		const tuft = (b: Held, p: THREE.Vector3, h: number) => {
			s.as(K.hair, rnd())
				.of(M.leaf, 0)
				.hued(
					hex(0x6d6a3c)
						.lerp(hex(0x39452a), rnd())
						.multiplyScalar(0.7 + 0.5 * rnd()),
				);
			s.blade(
				"root",
				p,
				V(0.25 + 0.4 * (rnd() - 0.5), 1, 0.35 * (rnd() - 0.5)),
				V(0.3 * (rnd() - 0.5), 0, 1),
				h,
				h * 0.16,
				0.3,
				b.map(([n, k]) => [s.bone(n), k] as [number, number]),
			);
			s.as(K.body);
		};
		for (let i = 0; i < 420; i++) {
			const x = -13 + 28 * rnd();
			const a = 0.42 - 1.35 * rnd() ** 1.4;
			const p = cap(x, a, 0.28);
			if (Math.abs(p.z) < 0.75) {
				continue;
			}
			tuft(held(x), p, 0.35 + 0.5 * rnd());
		}
		// ---- the land that does not: a ploughed field with a fence round it, in
		// pieces that fit
		PIECES.forEach(({ i, j }, m) => {
			const n = `s${m}`;
			const c = [
				corner(i, j),
				corner(i + 1, j),
				corner(i + 1, j + 1),
				corner(i, j + 1),
			];
			const at = (u: number, v: number, off: number) => {
				const x = mix(mix(c[0][0], c[1][0], u), mix(c[3][0], c[2][0], u), v);
				const a = mix(mix(c[0][1], c[1][1], u), mix(c[3][1], c[2][1], u), v);
				const p = cap(x, a, off);
				return p;
			};
			const ploughed = i > 2 && i < 9 && j < 2;
			const H = 0.46 + 0.1 * Math.sin(m * 3);
			s.part("turf", n, 1400, () => {
				net(
					s,
					7,
					6,
					(u, v) =>
						at(
							u,
							v,
							H + (ploughed ? 0.05 * (Math.round(v * 6) % 2 ? 1 : -1) : 0),
						),
					{
						mat: M.earth,
						hue: 0xffffff,
						hold: n,
						open: (_u, v, p) =>
							ploughed
								? Math.round(v * 6) % 2
									? 1
									: 0.62
								: 0.8 + 0.2 * Math.sin(p.x * 3 + p.y * 4),
						flow: V(1, 0, 0),
					},
				);
				/* its cut edges, as deep as a man, and what hangs out of them */
				const rim = (t: number, d: number) => {
					const q = t * 4;
					const k = Math.min(3, Math.floor(q));
					const f = q - k;
					const [u, v] =
						k === 0
							? [f, 0]
							: k === 1
								? [1, f]
								: k === 2
									? [1 - f, 1]
									: [0, 1 - f];
					return at(u, v, mix(H, -0.1, d)).lerp(
						at(0.5, 0.5, mix(H, -0.1, d)),
						0.1 * d + 0.03 * d * Math.sin(t * 50),
					);
				};
				net(s, 28, 2, (t, d) => rim(t, d), {
					mat: M.earth,
					hue: 0xffffff,
					hold: n,
					open: (_t, d) => 0.45 * (1 - d) ** 3,
					flow: V(1, 0, 0),
				});
			});
			for (let q = 0; q < 9; q++) {
				const u = rnd();
				const v = rnd();
				tuft(
					[[n, 1]],
					at(u, v, H - 0.05),
					(ploughed ? 0.3 : 0.5) + 0.5 * rnd(),
				);
			}
			/* roots, still trying */
			for (let q = 0; q < 3; q++) {
				const u = rnd();
				const p = at(u, 0.98, H - 0.3);
				s.of(M.wood, 0x33271c);
				cord(
					s,
					[
						p,
						p.clone().add(V(0.1 * (rnd() - 0.5), -0.35, 0.12)),
						p.clone().add(V(0.3 * (rnd() - 0.5), -0.8 - 0.5 * rnd(), 0.1)),
					],
					0.028,
					n,
					3,
				);
			}
			/* a fence along the top of the ploughed part */
			if (ploughed && j === 0) {
				s.of(M.wood, TIMBER);
				const P = [0.08, 0.5, 0.92].map((u) => at(u, 0.16, H));
				for (const p of P) {
					beam(
						s,
						n,
						p.clone().add(V(0, -0.2, 0)),
						p.clone().add(V(0.06 * (rnd() - 0.5), 0.95, 0.05)),
						0.12,
					);
				}
				for (const h of [0.45, 0.78]) {
					beam(
						s,
						n,
						P[0].clone().add(V(-0.7, h, 0)),
						P[2].clone().add(V(0.6, h + 0.05, 0)),
						0.05,
						0.1,
					);
				}
			}
		});
		// ---- the wood on its back, thickest towards the tail
		const under = (x: number) => {
			let b = 0;
			for (const [i, q] of [-9.6, 3.6, 7.4, 11].entries()) {
				if (Math.abs(x - q) < Math.abs(x - [-9.6, 3.6, 7.4, 11][b])) {
					b = i;
				}
			}
			return `w${b}`;
		};
		for (const [x, a, h] of WOOD) {
			pine(
				s,
				under(x),
				cap(x, a, 0.25),
				h,
				rnd,
				rnd() < 0.3 ? 0x1c2a1a : 0x131b13,
			);
		}
		// ---- a farm, with somebody in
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
		const house = (
			b: string,
			o: THREE.Vector3,
			yaw: number,
			w: number,
			h: number,
			d: number,
			hue: number,
			roof: number,
			lit: boolean,
			pitch = 0.62,
		) => {
			const x = V(Math.cos(yaw), 0, -Math.sin(yaw));
			const z = V(Math.sin(yaw), 0, Math.cos(yaw));
			const y = V(0, 1, 0);
			const q = (i: number, j: number, k: number) =>
				o
					.clone()
					.addScaledVector(x, i * w * 0.5)
					.addScaledVector(y, j)
					.addScaledVector(z, k * d * 0.5);
			const top = h + w * pitch;
			for (const k of [1, -1]) {
				quad(
					b,
					M.concrete,
					hex(hue),
					[
						q(-1, -0.5, k),
						q(1, -0.5, k),
						q(1, h, k),
						q(0, top, k),
						q(-1, h, k),
					],
					z.clone().multiplyScalar(k),
				);
				quad(
					b,
					M.concrete,
					hex(hue).multiplyScalar(0.8),
					[q(k, -0.5, -1), q(k, -0.5, 1), q(k, h, 1), q(k, h, -1)],
					x.clone().multiplyScalar(k),
				);
				const r = [
					q(0, top + 0.1, 1.12),
					q(0, top + 0.1, -1.12),
					q(k * 1.18, h - 0.06, -1.12),
					q(k * 1.18, h - 0.06, 1.12),
				];
				quad(b, M.tile, hex(roof), r, V(0, 0.7, 0).addScaledVector(x, k * 0.7));
				quad(
					b,
					M.wood,
					hex(0x231a14),
					r.map((p) => p.clone().add(V(0, -0.09, 0))),
					V(0, -0.7, 0).addScaledVector(x, -k * 0.7),
				);
				for (const e of [1, -1]) {
					beam(
						s,
						b,
						q(0, top + 0.05, e * 1.12),
						q(k * 1.18, h - 0.1, e * 1.12),
						0.06,
						0.16,
					);
				}
			}
			s.of(M.concrete, 0x6a5a4c);
			beam(
				s,
				b,
				q(0.45, h + 0.2, -0.4),
				q(0.45, top + 0.55, -0.4),
				0.34,
				0.34,
				0.3,
				0.3,
				z,
			);
			if (lit) {
				for (const [k, l] of [
					[
						1,
						[
							[-0.5, 0.42],
							[0.5, 0.42],
							[0, 0.98],
						],
					],
					[-1, [[0.4, 0.45]]],
				] as const) {
					for (const [i, j] of l) {
						s.as(K.body, 0.05 + 0.3 * rnd());
						const c = q(i, h * j + 0.1, k * 1.006);
						const gw = 0.17;
						const gh = 0.24;
						quad(
							b,
							M.lamp,
							hex(0xffe6a8),
							[
								[-gw, -gh],
								[gw, -gh],
								[gw, gh],
								[-gw, gh],
							].map(([u, v]) =>
								c.clone().addScaledVector(x, u).addScaledVector(y, v),
							),
							z.clone().multiplyScalar(k),
							1.3,
						);
						s.as(K.body);
						s.of(M.wood, 0x2a211a);
						beam(
							s,
							b,
							c.clone().addScaledVector(y, -gh),
							c.clone().addScaledVector(y, gh),
							0.045,
						);
					}
				}
			}
		};
		{
			const f = cap(FARM, -0.52, 0.2);
			house("farm", f, 0.35, 2.1, 1.5, 2.7, WALL, ROOF, true);
			house(
				"farm",
				f.clone().add(V(2.7, -0.55, -0.9)),
				-0.2,
				2.5,
				1.9,
				3.3,
				0x5e2f28,
				0x33302e,
				false,
				0.5,
			);
			/* a silo */
			const c = f.clone().add(V(4.6, -0.75, -1.1));
			s.of(M.iron, 0x6b6f70).bar(
				"farm",
				[c.x, c.y - 0.5, c.z],
				[c.x, c.y + 3.6, c.z],
				0.66,
				0.66,
				12,
			);
			s.of(M.iron, 0x4a4d50).bar(
				"farm",
				[c.x, c.y + 3.6, c.z],
				[c.x, c.y + 4.15, c.z],
				0.72,
				0.08,
				12,
			);
		}
		// ---- a well: a ring of stones round a hole that was there before
		{
			const w = cap(WELL, -0.4, 0.2);
			for (let i = 0; i < 9; i++) {
				const a = (i / 9) * 6.283;
				s.of(M.rock, 0)
					.hued(hex(STONE).multiplyScalar(0.7 + 0.4 * rnd()))
					.block(
						"well",
						[
							w.x + Math.cos(a) * 0.78,
							w.y + 0.25 + 0.1 * rnd(),
							w.z + Math.sin(a) * 0.78,
						],
						[0.36, 0.85, 0.58],
						[0.1 * (rnd() - 0.5), -a, 0.1 * (rnd() - 0.5)],
						0.003,
					);
			}
			s.of(M.pitch, 0x030303).face(
				"well",
				Array.from({ length: 9 }, (_, i) =>
					V(
						w.x + Math.cos(i * 0.698) * 0.66,
						w.y + 0.42,
						w.z + Math.sin(i * 0.698) * 0.66,
					),
				),
				0.1,
				V(0, 1, 0),
			);
			s.of(M.wood, TIMBER);
			for (const k of [1, -1]) {
				beam(
					s,
					"well",
					w.clone().add(V(k * 0.86, 0, 0)),
					w.clone().add(V(k * 0.8, 2.1, 0)),
					0.13,
				);
			}
			beam(
				s,
				"well",
				w.clone().add(V(-1.0, 1.95, 0)),
				w.clone().add(V(1.0, 2.02, 0)),
				0.16,
			);
			cord(
				s,
				[w.clone().add(V(0.1, 1.95, 0)), w.clone().add(V(0.1, 0.9, 0))],
				0.03,
				"well",
				3,
			);
			s.of(M.wood, 0x40352a).bar(
				"well",
				[w.x + 0.1, w.y + 0.62, w.z],
				[w.x + 0.1, w.y + 0.98, w.z],
				0.16,
				0.21,
				7,
			);
		}
		// ---- the poles that carry the wire. Nobody ever asked why they were iron
		// at the bottom
		{
			const tops: THREE.Vector3[] = [];
			POLES.forEach(([x, a, h, lean], i) => {
				const n = `p${i}`;
				const p = cap(x, a, 0.1);
				const d = V(lean, 1, -0.1).normalize();
				const e = p.clone().addScaledVector(d, h);
				s.of(M.wood, TIMBER);
				beam(
					s,
					n,
					p.clone().addScaledVector(d, -1.6),
					e,
					0.26,
					0.26,
					0.16,
					0.16,
				);
				s.of(M.iron, 0x3f4446);
				beam(
					s,
					n,
					p.clone().addScaledVector(d, -1.7),
					p.clone().addScaledVector(d, 1.15),
					0.34,
					0.34,
					0.3,
					0.3,
				);
				for (const k of [0.35, 0.75]) {
					s.bar(
						n,
						[p.x + d.x * k, p.y + d.y * k, p.z + d.z * k],
						[
							p.x + d.x * (k + 0.1),
							p.y + d.y * (k + 0.1),
							p.z + d.z * (k + 0.1),
						],
						0.27,
						0.27,
						7,
					);
				}
				s.of(M.wood, TIMBER);
				const X = V(0.35, 0, 0.94);
				beam(
					s,
					n,
					e.clone().addScaledVector(d, -0.5).addScaledVector(X, -0.85),
					e.clone().addScaledVector(d, -0.5).addScaledVector(X, 0.85),
					0.14,
				);
				beam(
					s,
					n,
					e.clone().addScaledVector(d, -1.05).addScaledVector(X, -0.6),
					e.clone().addScaledVector(d, -1.05).addScaledVector(X, 0.6),
					0.12,
				);
				tops.push(e.clone().addScaledVector(d, -0.42));
			});
			s.of(M.iron, 0x15181a);
			const X = V(0.35, 0, 0.94);
			for (let i = 0; i + 1 < tops.length; i++) {
				for (const k of [-0.8, 0.8]) {
					cord(
						s,
						slack(
							tops[i].clone().addScaledVector(X, k),
							tops[i + 1].clone().addScaledVector(X, k),
							0.7,
							8,
						),
						0.022,
						(t) => [
							[`p${i}`, 1 - t + 0.0001],
							[`p${i + 1}`, t + 0.0001],
						],
						3,
					);
				}
			}
		}
		const g = done(s, 44000);
		/*
		 * all of it that is not grass is told apart by this: it neither cracks nor
		 * falls to pieces
		 */
		const G = g.getAttribute("grow").array as Float32Array;
		for (let i = 0; i < G.length; i += 4) {
			if (G[i] === 0) {
				G[i + 2] = 9;
			}
		}
		return g;
	});
}

const A = V();
const B = V();
const Q = new THREE.Quaternion();
const Q1 = new THREE.Quaternion();
const UP = V(0, 1, 0);
const E0 = V();
export class Hill extends Giant {
	/** Seconds since it woke; before that, less than nothing. */
	private woke = 99;
	private vast = 0;
	private big = 0;
	private ys = 1;
	private blink = 3;
	private stamps = 0;
	private drowsy = 0;
	private doze = 0;
	private gape = 0;
	private slapped = false;
	private left = -1;
	/**
	 * How much of its height it has, 1 when it is up. The road over it goes by
	 * this.
	 */
	tallness = 1;
	constructor() {
		super(J, model(), HILL, [0.191, 0.306, 0.638, 0.868, 1.244, 1.754], 8.7, {
			width: 30,
			height: 8.7,
			depth: 14,
		});
		this.ready();
		this.woke = -1;
		this.tallness = this.ys = LOW;
	}
	get vastAt() {
		return 1e9;
	}
	/** Nothing goes round it: the road goes over. */
	protected way(_how: string, _s: State): Lane | null {
		return null;
	}
	act(what: Act) {
		super.act(what);
		if (what === "wake" && this.woke < 0) {
			this.woke = 0;
			this.stamps = 0;
		}
	}
	/** It has been got off. */
	depart() {
		if (this.left < 0) {
			this.left = 0;
		}
	}
	get awake() {
		return this.woke >= 0;
	}
	/** 0 to 1: how quiet everything else should be, while it opens its eye. */
	get hush() {
		const k = this.woke;
		return k < 1.7 || k > 4.4
			? 0
			: smooth(1.7, 2.1, k) * (1 - smooth(3.5, 4.4, k));
	}
	/** Where a light behind it does most, for somebody so far along it. */
	lit(u: number, out: THREE.Vector3) {
		const f = smooth(3, 11, u);
		return out.set(mix(-5, 24, f), mix(5.5, 7.5, f), mix(0, -11, f));
	}
	/** How high the road over it lies just now, beside how it was laid. */
	carries(laid: number, shown: number) {
		return (this.tallness * this.drawn * shown) / (STEP * laid);
	}
	set(s: State, snap?: boolean, said?: keyof State) {
		if (said === "size") {
			this.vast = s.size >= 3 ? 1 : 0;
		}
		if (said === "noise") {
			this.drowsy = s.noise <= 0 ? 1 : 0;
		}
		super.set(s, snap, said);
	}
	protected pose(w: Weights, dt: number, slow: number) {
		const p = this.p;
		if (dt) {
			if (this.woke >= 0) {
				this.woke = Math.min(
					99,
					this.woke + dt / slow ** 0.5 / Math.max(0.05, this.wear?.alive ?? 1),
				);
			}
			if (this.left >= 0) {
				this.left += dt;
			}
		}
		const t = this.t;
		const k = this.woke;
		const c = (v: number) => clamp(v);
		const up = k < 0 ? 0 : k;
		const ice = c(w.ice);
		const burn = c(w.burn);
		const paper = c(w.paper);
		const loud = c(w.loud);
		const hungry = c(w.hungry) * (1 - loud);
		const kind = c(w.kind) * (1 - loud) * (1 - hungry);
		const iron = c(w.iron);
		const sleepy = (this.doze +=
			(this.drowsy * (1 - loud) - this.doze) *
			(dt ? 1 - Math.exp(-dt * 1.6) : 1));
		const go = (1 - ice) * (1 - paper * 0.7);
		void burn;
		// it gets up in two heaves, with a shudder before the first
		const up1 = smooth(0.35, 0.95, up);
		const up2 = smooth(1.05, 1.85, up);
		const rise = 0.52 * up1 + 0.48 * up2;
		const shake =
			(k >= 0 && k < 2 ? smooth(0, 0.15, up) * (1 - smooth(1.7, 2.0, up)) : 0) *
			go;
		this.big += (this.vast - this.big) * (dt ? 1 - Math.exp(-dt * 2.2) : 1);
		const breath = Math.sin(t * 0.62) * go * (1 - 0.6 * iron);
		this.ys = (LOW + (1 - LOW) * rise) * (1 + 0.24 * this.big);
		this.tallness = this.ys;
		p.mesh.scale.y = p.mesh.scale.x * this.ys;
		const flat = 1 / this.ys;
		// ---- the trunk of it breathes. The road does not go up and down with
		// that: only its sides do
		for (let i = 0; i < 5; i++) {
			const b = p.b(`b${i}`);
			const q = Math.sin(t * 0.62 - i * 0.5) * go;
			b.scale.z =
				1 +
				(0.022 + 0.018 * (k >= 0 ? 1 : 0) + 0.03 * loud) * q +
				0.05 * this.big * rise -
				0.045 * (1 - rise);
			b.position.z += shake * 0.05 * Math.sin(this.woke * 47 + i * 2);
			b.updateMatrix();
		}
		void breath;
		// ---- the land comes off this side of it: it cracks, hangs, and goes down
		// the slope into the ground, turning over
		for (let i = 0; i < SN; i++) {
			const b = p.b(`s${i}`);
			const f = up - FALLS[i];
			if (k >= 0 && f > 1.7) {
				b.scale.setScalar(0.0001);
				b.position.set(0, -6, 0);
				continue;
			}
			const { i: ci, j: cj } = PIECES[i];
			const [x, a] = corner(ci, cj);
			const x0 = x + 1.3;
			const a0 = a + 0.17;
			on(x0, a0, 0.2, A);
			const loose = k < 0 ? 0 : smooth(0, 0.22, f);
			const fall = f <= 0.18 || k < 0 ? 0 : f - 0.18;
			const slide = Math.min(2.6, 3.4 * fall * fall);
			/* round the body as it goes, then straight down */
			const a1 = Math.min(1.72, a0 + slide);
			on(x0, a1, 0.2 + 0.25 * loose + 0.5 * Math.min(1, slide), B);
			const deep = Math.max(0, a0 + slide - 1.72) * 3.6;
			const seed = Math.sin(i * 12.9) * 43.7;
			const r = seed - Math.floor(seed);
			Q.setFromAxisAngle(
				V(1, 0, 0),
				Math.min(1.5, (a1 - a0) * 0.9 + 0.5 * smooth(0, 1, slide)),
			);
			Q1.setFromAxisAngle(V(0, 0, 1), (r - 0.5) * 0.8 * Math.min(1, slide));
			Q.multiply(Q1);
			const heave = k < 0 ? 0.02 * Math.sin(t * 0.62 - x * 0.09) : 0;
			b.quaternion.copy(Q);
			b.position
				.copy(A)
				.negate()
				.applyQuaternion(Q)
				.add(B)
				.add(
					E0.set(
						shake * 0.04 * Math.sin(this.woke * 61 + i),
						-deep + heave,
						0.35 * loose + heave * 2,
					),
				);
			b.scale.setScalar(1);
		}
		// ---- the jaw: the stones in the field are its teeth
		{
			const free = this.him.x > 90 ? 1 : smooth(-3.5, 1.5, this.him.x);
			/* it does not lift its head with somebody standing there */
			const want =
				k < 0
					? 0
					: 0.1 * smooth(1.5, 2.2, up) +
						0.2 * ice +
						(0.95 * loud * (0.85 + 0.15 * Math.sin(t * 2.4)) +
							hungry * (0.72 + 0.28 * Math.sin(t * 0.9))) *
							(0.25 + 0.75 * free) *
							go;
			this.gape +=
				(Math.min(1, want) - this.gape) * (dt ? 1 - Math.exp(-dt * 2.2) : 1);
			const g = this.gape;
			const b = p.b("jaw");
			b.position.y += mix(-3.1, 0, smooth(0.5, 1.5, up)) - 0.75 * g;
			b.position.x += 1.1 * (1 - smooth(0.5, 1.5, up)) - 0.9 * g;
			b.quaternion.setFromAxisAngle(A.set(0, 0, 1), 0.1 * g);
			const a = -0.36 * g * free * (k < 0 ? 0 : 1);
			if (a) {
				const h = p.b("b0");
				Q.setFromAxisAngle(A.set(0, 0, 1), a);
				B.set(
					h.position.x + 3.5,
					h.position.y - 1.5,
					h.position.z,
				).applyQuaternion(Q);
				h.position.set(B.x - 3.5, B.y + 1.5, B.z);
				h.quaternion.copy(Q);
			}
		}
		// ---- the eye. First there is a seam in the skin; it opens, and shuts at
		// the light, and then it finds who is standing on it
		this.blink += dt;
		if (k > 6 && this.blink > 6.5) {
			this.blink = 0;
		}
		const wink =
			k > 6 && this.blink < 0.6 ? Math.sin((this.blink / 0.6) * Math.PI) : 0;
		const open =
			k < 0
				? 0
				: clamp(0.16 * smooth(1.75, 1.95, up) + 0.84 * smooth(2.15, 3.05, up)) *
					(1 - 0.4 * kind) *
					(1 - 0.72 * sleepy) *
					(1 - 0.94 * wink * go);
		for (const [n, d] of [
			["lidU", -0.6 - 0.16 * hungry - 0.12 * loud],
			["lidD", 0.36],
		] as const) {
			p.b(n).quaternion.setFromAxisAngle(AXIS, d * open);
		}
		/* until then it is deep in, or it would push the land up */
		for (const n of ["eye", "lidU", "lidD"]) {
			p.b(n).position.addScaledVector(
				OUT,
				-1.5 * (1 - (k < 0 ? 0 : smooth(0.1, 0.7, up))),
			);
		}
		/*
		 * it looks at nothing, down the road where he came from; and then it finds
		 * him, and does not let go
		 */
		const found = smooth(2.95, 4.0, up) * go;
		const away = smooth(2.1, 2.6, up) * (1 - found) * go;
		const hx =
			this.him.x > 90 ? 0.15 : clamp((this.him.x - EYE.x) * 0.075, -0.5, 0.5);
		this.turn("eye", 0.1 * away - 0.22 * found, -0.42 * away + hx * found, 0);
		this.skin.uLamp.value =
			1.0 +
			0.55 * (1 - smooth(3.0, 3.8, up)) -
			0.25 * loud -
			0.3 * hungry +
			0.3 * kind;
		// ---- the tail: a ridge with trees behind it, until it goes up against the
		// sky
		{
			const lift =
				smooth(1.25, 2.6, up) *
				(1 - 0.35 * iron) *
				(1 - 0.25 * hungry) *
				(k < 0 ? 0 : 1);
			const wave = Math.sin(t * 0.7) * go;
			if (this.left > 1.2 && !this.slapped) {
				this.slapped = true;
				this.stamp(1, 24 * this.k, -8 * this.k);
				this.play(1);
			}
			const slap =
				this.left >= 0 && this.left < 2.2
					? smooth(0, 0.7, this.left) -
						1.25 * smooth(0.95, 1.22, this.left) +
						0.25 * smooth(1.4, 2.2, this.left)
					: 0;
			const l = lift * (1 + 0.45 * slap) + 0.06 * loud;
			const hs = [0, 1.0, 3.0, 5.6, 7.6].map(
				(h, i) =>
					h * l * flat +
					(i > 1 ? 0.12 * i * wave * lift : 0) -
					(1 - lift) * [0, 0.2, 0.7, 1.3, 1.9][i],
			);
			const pull = [0, 0, 0.1, 0.22, 0.34];
			for (let i = 0; i < 5; i++) {
				const b = p.b(`t${i}`);
				const h = p.at(`t${i}`);
				const inw = pull[i] * l;
				b.position.set(
					mix(h.x, TT[2].x, inw),
					h.y + hs[i],
					mix(h.z, TT[2].z, inw),
				);
				const d = i
					? B.set(0, 0, 0)
							.copy(p.b(`t${i}`).position)
							.sub(p.b(`t${i - 1}`).position)
					: B.set(1, 0, 0);
				const run = Math.hypot(d.x, d.z) || 1;
				const T = PATH.getTangent(TJ[i]).setY(0).normalize();
				A.set(-T.z, 0, T.x).negate();
				/* across: turning about it lifts what is further along */
				b.quaternion.setFromAxisAngle(
					A.set(-T.z, 0, T.x).normalize(),
					i ? Math.atan2(d.y, run) * (i === 4 ? 1.35 : 0.85) : 0,
				);
			}
			for (const [n, q] of [
				["flukeR", 1],
				["flukeL", -1],
			] as const) {
				this.turn(n, 0, 0, 0);
				p.b(n).quaternion.setFromAxisAngle(
					FD,
					q * (0.16 * wave - 0.18 * lift + 0.35 * Math.max(0, -slap)),
				);
			}
		}
		// ---- it leans on its arm to do it, and the arm stays where it was put
		{
			const reach = smooth(0.45, 0.85, up);
			const down = smooth(0.86, 1.05, up);
			const h = k < 0 ? -3.4 : -3.4 + 5.2 * reach - 2.05 * down;
			const b = p.b("fin");
			b.position.y = p.at("fin").y + h + (1 - this.ys);
			b.quaternion.setFromAxisAngle(
				A.set(1, 0, -0.42).normalize(),
				-0.55 * reach + 0.55 * down - 0.1 * (1 - down),
			);
			p.b("tip").quaternion.setFromAxisAngle(
				A,
				0.35 * reach * (1 - down) + 0.1 * down,
			);
		}
		// ---- everything that was built on it stands up straight as long as it can
		const sway =
			shake * 0.1 * Math.sin(this.woke * 13) + 0.012 * Math.sin(t * 0.9) * go;
		for (let i = 0; i < 4; i++) {
			this.turn(
				`w${i}`,
				0.02 * Math.sin(t * 0.8 + i) * go +
					shake * 0.06 * Math.sin(this.woke * 17 + i),
				0,
				sway * (0.7 + 0.2 * i) + (k >= 0 ? 0.05 * smooth(0.4, 1.8, up) : 0),
			);
			{
				const b = p.b(`w${i}`);
				/* nothing that is iron has needles */
				const l = 1 - 0.999 * smooth(0.7, 0.98, iron);
				b.scale.set(l, flat * l, l);
			}
		}
		p.b("farm").scale.y = p.b("well").scale.y = flat;
		p.b("farm").quaternion.setFromAxisAngle(
			A.set(0.2, 0, 1).normalize(),
			(k >= 0 ? 0.13 * smooth(0.5, 1.5, up) : 0) + sway * 0.4,
		);
		for (let i = 0; i < POLES.length; i++) {
			this.turn(
				`p${i}`,
				0.05 * shake * Math.sin(this.woke * 21 + i),
				0,
				sway * 1.2 +
					(k >= 0
						? [-0.12, 0.1, -0.08, 0.12, -0.1][i] * smooth(0.5, 1.6, up)
						: 0),
			);
			p.b(`p${i}`).scale.y = flat;
		}
		if (k >= 0 && dt) {
			for (const [i, at] of [0.4, 1.02, 1.7].entries()) {
				if (k > at && !(this.stamps & (1 << i))) {
					this.stamps |= 1 << i;
					this.play(i === 1 ? 1 : 0.6);
				}
			}
		}
		if (this.wear) {
			const blow =
				k > 2.0 && k < 4.4
					? smooth(2.0, 2.2, k) * (1 - smooth(3.4, 4.4, k))
					: 0;
			const b = Math.max(blow, loud * (0.5 + 0.5 * Math.sin(t * 1.5)));
			this.wear.breath += (b - this.wear.breath) * (1 - Math.exp(-dt * 6));
			this.wear.aim(-0.4, 1.4, -0.3, 0.8);
		}
		void UP;
		void kind;
	}
}
/** How much of its height is left when it lies down. */
const LOW = 0.6;
/** How large it is drawn beside everybody else at the same size. */
const STEP = 0.6378;
