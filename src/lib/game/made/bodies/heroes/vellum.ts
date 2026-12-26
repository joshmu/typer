// Written by scripts/game/port. The next run writes over any change made here.
/**
 * 1b. Vellum. Walking was in the first chapter. He sits on the page he has got
 * to, it carries him, and he has not turned back. He has almost no weight and a
 * great deal of cloth. Words lift the page, a pause lets it sink, and when it
 * is low he puts the pole on the road and pushes, like a man in a punt.
 */
import * as THREE from "three";
import { CUSHION, type Cushion, Hover } from "../../physics/hover";
import { cloth, type Grid } from "../cloth";
import {
	along,
	cord,
	crease,
	down,
	FRAME,
	type Frame,
	hand,
	hang,
	line,
	M,
	ring,
	round,
	sleeveFolds,
	sleeves,
	strip,
	sum,
	yoke,
} from "../kit";
import { type P3, rng, type Sculpt } from "../sculpt";
import { bolt, lathe, plate, tube } from "./parts";
import {
	clamp,
	type Mode,
	type Pulled,
	PulledHero,
	type Stance,
	smooth,
	V,
} from "./pulled";
/** What it is to be carried by paper. */
export const VELLUM = {
	/**
	 * The page is the shared cushion of air (`physics/hover.ts`), and only its
	 * numbers are his: it stands higher than a man can reach, answers late, and
	 * gives most of that height back when nobody writes.
	 */
	air: {
		...CUSHION.page,
		rise: 0.64,
		firm: 1.6,
		quiet: 0.21,
		long: 0.85,
		wide: 0.55,
		mass: 0.7,
		lean: 0.24,
		hz: 1.05,
		tight: 0.46,
		power: 3.0,
		keen: 0.66,
		slack: 1.25,
		drag: 0.09,
		wind: 0.3,
		breath: 0.06,
		sink: 0.76,
		miss: { out: 0.34, roll: 2.7, pitch: 1.5, keep: 0.62 },
	} satisfies Cushion,
	mass: 46,
	/** Every word is a beat of the page, and lifts him. */
	beat: 0.85,
	/** The pole: how long, how hard he pushes with it. */
	pole: 2.95,
	shove: 0.55,
	/** The page's underside, over his own zero, in the world. */
	sole: 0.4,
	stall: 0.5,
};
const f: Frame = {
	...FRAME,
	hip: 0.56,
	hipZ: 0.1,
	waist: 0.76,
	chest: 0.98,
	shoulder: 1.155,
	shoulderZ: 0.17,
	elbow: 0.895,
	elbowZ: 0.225,
	wrist: 0.665,
	wristZ: 0.235,
	neck: 1.2,
	head: 1.45,
	hat: 1.64,
	poke: 0.0,
};
/** Soot, bone, and what is still burning. */
const COAT = 0xff5a1a;
const EMBER = 0xc2330c;
const FUR = 0xb9b2a5;
const SMOKE = 0x2b2726;
const HORN = 0xff5c0c;
const PAGE = 0x8f8468;
const IRON = 0x3a3d42;
const INK = 0x101116;
const HOOF = 0x14100f;
/**
 * The page: read from his side, folded down the middle. Its points are not
 * cloth, they are worked out in `leafAt`.
 */
const PX = 9;
const PZ = 7;
const LONG = 2.2;
const HALF = 0.74;
const flat = (u: number, v: number) =>
	V(-1.05 + v * LONG, 0.5, (u - 0.5) * 2 * HALF);
const page: Grid = {
	name: "page",
	cols: PZ,
	rows: PX,
	pin: "root",
	mass: 1,
	thick: 0.006,
	stiff: 1,
	drag: 1,
	at: flat,
};
const leaf: Grid = {
	name: "leaf",
	cols: 4,
	rows: 6,
	pin: "root",
	mass: 1,
	thick: 0.004,
	stiff: 1,
	drag: 1,
	at: (u, v) => V(-0.85 + v * 1.8, 0.47, -u * 0.68),
};
const robe: Grid = {
	name: "robe",
	cols: 11,
	rows: 11,
	pin: "chest",
	mass: 0.15,
	thick: 0.007,
	stiff: 0.04,
	drag: 1.25,
	at: (u, v) => {
		const a = (u - 0.5) * 2.5;
		/* the hem was burnt off years ago: no two threads the same length */
		const long =
			2.45 -
			0.62 * Math.abs(Math.sin(u * 23 + 0.6)) * v -
			0.35 * Math.abs(u - 0.5);
		return V(
			0.05 + Math.cos(a) * (0.125 + 0.14 * v),
			1.13 - v * long,
			Math.sin(a) * (0.165 + 0.34 * v),
		);
	},
};
const cuff = (n: "R" | "L"): Grid => {
	const k = n === "R" ? 1 : -1;
	return {
		name: `cuff${n}`,
		cols: 5,
		rows: 6,
		pin: `fore${n}`,
		mass: 0.16,
		thick: 0.006,
		stiff: 0.06,
		drag: 1.0,
		arm: n,
		at: (u, v) => {
			const a = (u - 0.5) * 3.6;
			return V(
				0.012 + Math.cos(a) * (0.062 + 0.05 * v),
				0.8 - v * 0.62,
				(0.232 + Math.sin(a) * (0.06 + 0.035 * v)) * k,
			);
		},
	};
};
const cuffR = cuff("R");
const cuffL = cuff("L");
const beard: Grid = {
	name: "beard",
	cols: 3,
	rows: 7,
	pin: "jaw",
	mass: 0.22,
	thick: 0.02,
	stiff: 0.22,
	drag: 1.1,
	at: (u, v) =>
		V(
			-0.325 + 0.03 * v + 0.05 * (1 - v) * Math.abs(u - 0.5),
			1.385 - v * 0.62,
			(u - 0.5) * (0.075 - 0.03 * v),
		),
};
export const vellum: Pulled = {
	perch: { at: [1.12, 1.36, 0.05], turn: [0.1, Math.PI, 0.02], big: 1.45 },
	id: "vellum",
	loses: "the horns, and the light in them",
	hue: HORN,
	tall: 2.55,
	mass: VELLUM.mass,
	grids: [page, leaf, robe, cuffR, cuffL, beard],
	joints: [
		{ name: "root", at: [0, 0, 0] },
		{ name: "seat", at: [0, 0.52, 0], up: "root" },
		{ name: "waist", at: [0, 0.74, 0], up: "seat" },
		{ name: "chest", at: [0, 0.98, 0], up: "waist" },
		{ name: "neck", at: [-0.03, 1.19, 0], up: "chest" },
		{ name: "neck2", at: [-0.1, 1.35, 0], up: "neck" },
		{ name: "head", at: [-0.15, 1.5, 0], up: "neck2" },
		{ name: "jaw", at: [-0.18, 1.49, 0], up: "head" },
		{ name: "hat", at: [-0.14, 1.62, 0], up: "head" },
		{ name: "bare", at: [-0.14, 1.62, 0], up: "head" },
		...(["R", "L"] as const).flatMap((n) => {
			const k = n === "R" ? 1 : -1;
			return [
				{ name: `ear${n}`, at: [-0.1, 1.565, 0.072 * k] as P3, up: "head" },
				{ name: `lid${n}`, at: [-0.225, 1.585, 0.062 * k] as P3, up: "head" },
				{
					name: `arm${n}`,
					at: [0, f.shoulder, f.shoulderZ * k] as P3,
					up: "chest",
				},
				{
					name: `fore${n}`,
					at: [0.015, f.elbow, f.elbowZ * k] as P3,
					up: `arm${n}`,
				},
				{
					name: `hand${n}`,
					at: [-0.02, f.wrist, f.wristZ * k] as P3,
					up: `fore${n}`,
				},
			];
		}),
		{ name: "pole", at: [0, 0, 0], up: "root" },
	],
	limbs: [
		["seat", "waist", 0.22, 0.17],
		["waist", "chest", 0.17, 0.16],
		["seat", "seat", 0.26, 0.26],
		["seat", "seat", 0.1, 0.1],
		["seat", "chest", 0.2, 0.16],
		["foreR", "handR", 0.042, 0.036],
		["foreL", "handL", 0.042, 0.036],
	],
	make(s) {
		sheet(s);
		body(s);
		headOf(s);
		horns(s);
		pole(s);
	},
	body: () => new Vellum(),
};
/**
 * A sheet as long as a door, printed on both sides, with two more leaves under
 * it.
 */
function sheet(s: Sculpt) {
	const mark = (k: number) => (u: number, v: number, q: 1 | -1) =>
		V(q > 0 ? v : 1 - v, k % 2 ? 1 - u : u, k);
	const nick = (u: number, v: number) => 0.002 * Math.sin(u * 40 + v * 23);
	cloth(s, page, PAGE, M.page, {
		fine: [4, 5],
		fold: nick,
		mark: mark(0),
		under: 0xa89873,
	});
	cloth(s, page, 0x7d7259, M.page, {
		fine: [3, 4],
		lift: -0.018,
		u: [0.018, 0.975],
		v: [0.012, 0.985],
		mark: mark(1),
		under: 0x9c8c68,
	});
	cloth(s, page, 0x6e644e, M.page, {
		fine: [3, 4],
		lift: -0.034,
		u: [0.04, 0.955],
		v: [0.03, 0.955],
		mark: mark(2),
		under: 0x8a7a58,
	});
	cloth(s, leaf, 0x857a5f, M.page, {
		fine: [4, 4],
		mark: mark(3),
		under: 0xa89873,
	});
	// the cord it was torn out by, thick and black, still knotted
	const w = (v: number): [number, number][] => {
		const b = v * (PX - 1);
		const j = Math.min(PX - 2, Math.floor(b));
		return [
			[s.bone(`page.3.${j}`), 1 - b + j],
			[s.bone(`page.3.${j + 1}`), b - j],
		];
	};
	s.of(M.leather, 0x1a1512);
	for (let i = 0; i < 9; i++) {
		const v = 0.06 + i * 0.105;
		const p = flat(0.5, v);
		const q = flat(0.5, v + 0.05);
		tube(
			s,
			[
				[p.x, 0.5, -0.01],
				[(p.x + q.x) / 2, 0.516, 0.004],
				[q.x, 0.5, 0.01],
			],
			() => 0.0085,
			(t) => w(v + 0.05 * t).map(([b, k]) => [s.joints[b].name, k]),
			{ seg: 7 },
		);
	}
}
/**
 * He sits as those sit who were asked to kneel once: one leg under him, one
 * knee up, a hoof on the page.
 */
const KNEE: P3 = [-0.315, 0.855, -0.2];
const HEEL: P3 = [-0.3, 0.59, -0.215];
function body(s: Sculpt) {
	const cloven = (
		x: number,
		y: number,
		z: number,
		big: number,
		turn: number,
	) => {
		s.of(M.lacquer, HOOF);
		for (const d of [-1, 1]) {
			s.egg(
				"seat",
				[x - 0.04 * big, y, z + 0.021 * d * big],
				[0.056 * big, 0.034 * big, 0.021 * big],
				[0, turn + 0.1 * d, 0.22],
				0.004,
			);
			s.skin(0.0055, along([-1, 0, 0]), 0, 0.02, 0.03);
		}
	};
	s.of(M.hair, SMOKE)
		.rod("seat", [-0.3, 0.575, 0.12], [-0.43, 0.552, -0.03], 0.046, 0.036, 0.02)
		.rod(
			"seat",
			[-0.312, 0.72, -0.206],
			[HEEL[0], HEEL[1], HEEL[2]],
			0.052,
			0.036,
			0.02,
		)
		.egg(
			"seat",
			[-0.285, 0.585, -0.212],
			[0.036, 0.04, 0.034],
			[0, 0, 0],
			0.02,
		);
	s.skin(0.0085, down, 0, 0.02, 0.04);
	const r0 = rng(31);
	for (let i = 0; i < 46; i++) {
		const a = r0() * 6.283;
		s.hued(
			new THREE.Color().setHex(
				i % 3 ? 0x37312f : 0x6a625a,
				THREE.SRGBColorSpace,
			),
		);
		s.blade(
			"seat",
			V(
				-0.3 + Math.cos(a) * 0.036,
				0.655 - r0() * 0.045,
				-0.212 + Math.sin(a) * 0.034,
			),
			V(Math.cos(a) * 0.35 + 0.15, -1, Math.sin(a) * 0.35),
			V(Math.cos(a), 0, Math.sin(a)),
			0.075 + r0() * 0.04,
			0.024,
			0.3,
		);
	}
	cloven(-0.322, 0.545, -0.215, 1.15, 0);
	cloven(-0.445, 0.548, -0.036, 0.95, 0.2);
	const lay = () => {
		s.of(M.wool, COAT)
			.egg("seat", [0.03, 0.6, 0], [0.235, 0.112, 0.235], [0, 0, 0], 0.06)
			.rod("seat", [-0.02, 0.6, 0.12], [-0.27, 0.605, 0.285], 0.112, 0.08, 0.07)
			.rod(
				"seat",
				[-0.27, 0.6, 0.285],
				[-0.31, 0.575, 0.08],
				0.078,
				0.062,
				0.05,
			)
			.rod(
				"seat",
				[0.0, 0.635, -0.125],
				[KNEE[0], KNEE[1], KNEE[2]],
				0.11,
				0.076,
				0.06,
			)
			.rod(
				"seat",
				[KNEE[0], KNEE[1], KNEE[2]],
				[-0.312, 0.7, -0.206],
				0.074,
				0.06,
				0.03,
			);
		s.rod("waist", [0.01, 0.74, 0], [0.005, 0.9, 0], 0.145, 0.14, 0.07)
			.egg(
				"chest",
				[0.012, 1.045, 0],
				[0.15, 0.158, 0.185],
				[0, 0, -0.12],
				0.06,
			)
			.egg("chest", [0.08, 1.1, 0], [0.11, 0.125, 0.16], [0, 0, 0], 0.06);
		yoke(s, f, 0.078);
		sleeves(s, f, COAT, M.wool, {
			up: 0.086,
			mid: 0.076,
			end: 0.066,
			stop: 0.8,
			round: 1.05,
		});
	};
	const folds = sum(
		sleeveFolds(f, 0.0085),
		crease(0.72, 0.07, 0.0105, 60),
		hang(1.15, 0.72, 0.008, 9),
		(x, y, z) => {
			const d = Math.hypot(x - KNEE[0], y - KNEE[1], z - KNEE[2]);
			return (
				0.0085 *
				Math.sin(d * 62 + z * 9) *
				smooth(0.05, 0.12, d) *
				(1 - smooth(0.24, 0.4, d)) *
				(y > 0.6 ? 1 : 0)
			);
		},
		(x, y, z) =>
			y < 0.71
				? 0.0075 *
					Math.sin(Math.atan2(z, x + 0.1) * 13 + y * 9) *
					smooth(0.71, 0.64, y)
				: 0,
	);
	lay();
	s.skinSleeves(0.0125, down, folds, 0.036, 0.09);
	lay();
	s.aim(0.034, folds);
	const T = ["chest", "waist", "seat"];
	s.only(...T);
	// a belt of iron links over black cloth, and a plate that has turned a blade
	s.of(M.leather, 0x17110f);
	for (const d of [0, 0.034]) {
		strip(
			s,
			ring([0.0, 0.775 + d, 0], [0.05 - d, 1, 0.03 + d * 0.5], 0.42, 40),
			0.04,
			0.013 - d * 0.05,
			{ closed: true },
		);
	}
	s.of(M.satin, EMBER);
	strip(
		s,
		line([-0.4, 1.17, 0.012], [-0.4, 0.87, 0.03], [1, 0, 0], 16),
		0.012,
		0.003,
	);
	s.only();
	s.of(M.iron, IRON);
	lathe(
		s,
		"waist",
		[-0.158, 0.792, 0],
		[
			[0, 0.05],
			[0.008, 0.048],
			[0.013, 0.036],
			[0.01, 0.03],
			[0.016, 0.014],
			[0.022, 0.001],
		],
		{ axis: [-1, 0, 0], seg: 7, sharp: 0.99 },
	);
	for (let i = 0; i < 9; i++) {
		const a = 0.55 + i * 0.62;
		bolt(
			s,
			"waist",
			[-Math.cos(a) * 0.166, 0.792, Math.sin(a) * 0.172],
			[-Math.cos(a), 0, Math.sin(a)],
			0.011,
			0.012,
		);
	}
	// ink, in iron
	s.of(M.iron, 0x25282c);
	lathe(
		s,
		"seat",
		[0.1, 0.7, -0.245],
		[
			[-0.055, 0.001],
			[-0.052, 0.028],
			[-0.02, 0.038],
			[0.01, 0.03],
			[0.022, 0.013],
			[0.036, 0.013],
			[0.038, 0.019],
			[0.05, 0.019],
			[0.052, 0.001],
		],
		{ seg: 8, sharp: 0.99 },
	);
	s.of(M.leather, 0x17110f);
	cord(
		s,
		[
			{ p: [0.1, 0.745, -0.245], by: "seat" },
			{ p: [0.1, 0.775, -0.2], by: "waist" },
			{ p: [0.09, 0.8, -0.15], by: "waist" },
		],
		0.005,
	);
	// the collar: a wall at the back of the neck, with the fire showing on the
	// inside
	s.of(M.wool, COAT);
	plate(
		s,
		"chest",
		(u, v) => {
			const a = (u - 0.5) * 4.6;
			const r = 0.108 + 0.075 * (1 - v);
			const y =
				1.15 +
				(1 - v) *
					(0.165 + 0.085 * Math.cos(a) + 0.022 * Math.abs(Math.sin(a * 3.5)));
			return V(0.028 + Math.cos(a) * r * 1.05, y, Math.sin(a) * r * 1.2);
		},
		{
			nu: 52,
			nv: 7,
			thick: 0.012,
			inside: EMBER,
			insideMat: M.satin,
			roll: 0.005,
		},
	);
	// a mantle of quills: every pen he has worn out, points down his back
	const r1 = rng(77);
	for (let row = 0; row < 4; row++) {
		for (let i = 0; i < 21; i++) {
			const a =
				-2.05 + (i / 20) * 4.1 + (row % 2 ? 0.1 : 0) + (r1() - 0.5) * 0.1;
			const side = Math.abs(Math.sin(a));
			const c = Math.cos(a);
			const q = Math.sin(a);
			const rr = 0.115 + row * 0.028;
			const root = V(
				0.035 + c * rr * 0.95,
				1.215 - row * 0.034 - 0.03 * side,
				q * (rr + 0.06 * side),
			);
			const dir = V(
				0.55 * c + 0.3,
				-0.42 - 0.12 * row + 0.34 * side,
				q * 0.95,
			).normalize();
			const l =
				(0.15 + 0.085 * side + 0.05 * Math.max(0, c)) *
				(0.8 + 0.45 * r1()) *
				(1 + row * 0.1);
			const n = V(c * 0.6, 0.9, q * 0.7).normalize();
			s.of(M.hair, 0x1a1c22);
			s.hued(
				new THREE.Color().setHex(
					[0x1b1d22, 0x20232a, 0x17191d, 0x2a2d35][Math.floor(r1() * 4)],
					THREE.SRGBColorSpace,
				),
			);
			s.blade("chest", root, dir, n, l, 0.04, 0.16);
			s.of(M.bone, row === 3 && i % 3 === 0 ? 0xcbbf9f : 0x5d564a);
			const e = root.clone().addScaledVector(dir, l * 1.1);
			s.bar(
				"chest",
				[root.x + n.x * 0.004, root.y + n.y * 0.004, root.z + n.z * 0.004],
				[e.x + n.x * 0.003, e.y + n.y * 0.003, e.z + n.z * 0.003],
				0.0042,
				0.0012,
				5,
			);
		}
	}
	const pl = (u: number, v: number) =>
		(0.01 + 0.014 * v) *
		Math.sin(u * 30 + Math.sin(v * 5) * 1.4) *
		Math.min(1, v * 5);
	cloth(s, robe, COAT, M.wool, {
		under: EMBER,
		mat2: M.satin,
		fine: [6, 5],
		fold: pl,
		tone: (_u, v) => 1 - 0.2 * v,
	});
	/* and it is still alight along the edge it was burnt off at */
	cloth(s, robe, 0xe0480f, M.satin, {
		flat: true,
		fine: [6, 9],
		fold: pl,
		v: [0.968, 1],
		lift: 0.0035,
	});
	cloth(s, robe, 0xe0480f, M.satin, {
		flat: true,
		fine: [2, 5],
		fold: pl,
		u: [0, 0.022],
		lift: 0.0035,
	});
	cloth(s, robe, 0xe0480f, M.satin, {
		flat: true,
		fine: [2, 5],
		fold: pl,
		u: [0.978, 1],
		lift: 0.0035,
	});
	for (const g of [cuffR, cuffL]) {
		const w = (u: number, v: number) => 0.007 * Math.sin(u * 17 + v * 3) * v;
		cloth(s, g, COAT, M.wool, {
			under: EMBER,
			mat2: M.satin,
			fine: [5, 4],
			fold: w,
		});
	}
	// hands: bound to the knuckle, long, and stained to the wrist
	s.both((k, n) => {
		s.of(M.leather, 0x1c1614).rod(
			`fore${n}`,
			[0.0, 0.85, 0.228 * k],
			[-0.018, 0.69, 0.235 * k],
			0.036,
			0.03,
			0.02,
		);
		s.skin(
			0.0085,
			down,
			(x, y) => 0.0035 * Math.sin(y * 260 + x * 40),
			0.02,
			0.04,
		);
		hand(s, f, k, n, M.hair, 0x211c1b, { curl: k > 0 ? 0.8 : 0.42, big: 1.22 });
		s.of(M.iron, IRON);
		strip(s, round(f, k, 0.88, 0.12, 14), 0.03, 0.006, { closed: true });
	});
}
/**
 * An old buck of the high rocks: a long pale face with a black band through
 * each eye, a brow like a ledge, and what is behind it still alight.
 */
function headOf(s: Sculpt) {
	const h = "head";
	const fl = along([1, 0.15, 0]);
	const C = (n: number) => new THREE.Color().setHex(n, THREE.SRGBColorSpace);
	// the skull: hollow at the cheek, a ridge down the nose, a jaw like a blade
	s.of(M.hair, FUR)
		.egg(h, [-0.14, 1.56, 0], [0.096, 0.082, 0.07], [0, 0, 0.15], 0.03)
		.rod(h, [-0.2, 1.56, 0], [-0.405, 1.44, 0], 0.056, 0.036, 0.03)
		.rod(h, [-0.2, 1.602, 0], [-0.392, 1.47, 0], 0.026, 0.018, 0.02);
	s.both((k) =>
		s
			.egg(
				h,
				[-0.15, 1.5, 0.042 * k],
				[0.072, 0.04, 0.026],
				[0, 0, 0.45],
				0.022,
			)
			.egg(
				h,
				[-0.408, 1.446, 0.021 * k],
				[0.026, 0.022, 0.014],
				[0, 0, 0.4],
				0.014,
			),
	);
	s.of(M.hair, SMOKE);
	s.both((k) =>
		s
			.rod(
				h,
				[-0.268, 1.603, 0.033 * k],
				[-0.165, 1.63, 0.077 * k],
				0.022,
				0.017,
				0.012,
			)
			.egg(
				h,
				[-0.226, 1.57, 0.056 * k],
				[0.05, 0.027, 0.021],
				[0, 0.35 * k, 0.45],
				0.008,
			)
			.rod(
				h,
				[-0.215, 1.56, 0.056 * k],
				[-0.385, 1.436, 0.034 * k],
				0.021,
				0.01,
				0.006,
			),
	);
	s.egg(h, [-0.15, 1.632, 0], [0.05, 0.022, 0.052], [0, 0, 0.1], 0.02);
	s.both((k) =>
		s.egg(
			h,
			[-0.428, 1.448, 0.015 * k],
			[0.012, 0.006, 0.007],
			[0, 0.6 * k, 0.7],
			0.004,
			true,
		),
	);
	s.skin(
		0.0062,
		fl,
		(x, y, z) =>
			0.0022 * Math.sin(x * 70 + y * 40) * (Math.abs(z) > 0.03 ? 1 : 0),
		0.018,
		0.035,
	);
	s.of(M.leather, 0x151010).egg(
		h,
		[-0.434, 1.44, 0],
		[0.01, 0.015, 0.017],
		[0, 0, 0.45],
		0.01,
	);
	s.skin(0.005, fl, 0, 0.01, 0.02);
	s.of(M.hair, FUR)
		.rod("jaw", [-0.15, 1.48, 0], [-0.36, 1.395, 0], 0.036, 0.02, 0.02)
		.egg("jaw", [-0.375, 1.388, 0], [0.026, 0.014, 0.017], [0, 0, 0.45], 0.012);
	s.skin(0.0065, fl, 0, 0.018, 0.035);
	{
		/*
		 * the band: from the root of the horn, through the eye, to the corner of
		 * the mouth. And soot on the lip, under the jaw and between the horns
		 */
		const seg = (
			p: THREE.Vector3,
			ax: number,
			ay: number,
			bx: number,
			by: number,
		) => {
			const dx = bx - ax;
			const dy = by - ay;
			const t = clamp(
				((p.x - ax) * dx + (p.y - ay) * dy) / (dx * dx + dy * dy),
			);
			return Math.hypot(p.x - ax - dx * t, p.y - ay - dy * t);
		};
		const soot = C(0x191615);
		const ash = C(0x6d655c);
		s.paint((p, n, c) => {
			if (p.x > -0.05 || p.y < 1.36 || p.y > 1.7) {
				return;
			}
			const side = smooth(0.012, 0.03, Math.abs(p.z));
			const w = 0.0035 * Math.sin(p.x * 190 + p.y * 120);
			const band =
				Math.max(
					1 - smooth(0.022, 0.03, seg(p, -0.17, 1.635, -0.232, 1.568) + w),
					1 - smooth(0.0135, 0.021, seg(p, -0.232, 1.568, -0.372, 1.428) + w),
				) * side;
			const lip = smooth(-0.398, -0.425, p.x);
			const low = smooth(1.45, 1.4, p.y) * 0.6;
			const top = smooth(1.612, 1.632, p.y);
			c.lerp(
				ash,
				Math.max(
					low,
					0.92 * smooth(-0.2, -0.135, p.x + 0.35 * (p.y - 1.56)),
					0.35 * smooth(0.2, 0.9, -n.y),
				),
			);
			c.lerp(soot, Math.max(band, lip * 0.9, top));
		});
	}
	// his cheeks and the back of his head are winter coat, not bone: hair that
	// lies back from the eye and over the collar
	{
		const r = rng(19);
		s.of(M.hair, SMOKE);
		s.both((k) => {
			for (let i = 0; i < 74; i++) {
				const a = -2.5 + r() * 3.9;
				const d = 0.35 + 0.75 * r();
				const x = -0.15 + Math.cos(a) * 0.062 * d;
				const y = 1.545 + Math.sin(a) * 0.07 * d;
				const z =
					(0.066 * Math.sqrt(Math.max(0.05, 1 - (d * 0.78) ** 2)) + 0.002) * k;
				const pale = x < -0.165;
				s.hued(
					C(pale ? (i % 3 ? 0xa59d90 : 0x7b7166) : i % 4 ? 0x5b5047 : 0x8d8274),
				);
				s.blade(
					h,
					V(x, y, z),
					V(1, -0.42 + ((0.5 * (y - 1.54)) / 0.07) * 0.4, 0.22 * k),
					V(0.1, 0.1, k),
					0.05 + 0.05 * r(),
					0.022,
					0.25,
				);
			}
		});
	}
	// neck: a buck's, all winter coat, black at the back and going grey in front
	s.of(M.hair, SMOKE)
		.rod("chest", [0.02, 1.13, 0], [-0.03, 1.22, 0], 0.11, 0.098, 0.05)
		.rod("neck", [-0.03, 1.22, 0], [-0.095, 1.36, 0], 0.096, 0.08, 0.04)
		.rod("neck2", [-0.095, 1.36, 0], [-0.135, 1.49, 0], 0.08, 0.068, 0.04);
	s.skin(
		0.0095,
		along([0.1, -1, 0]),
		(x, y, z) => 0.004 * Math.sin(Math.atan2(z, x + 0.05) * 15 + y * 30),
		0.05,
		0.05,
	);
	const rnd = rng(8);
	s.of(M.hair, SMOKE);
	for (let i = 0; i < 230; i++) {
		const t = rnd() ** 1.2;
		const a = (rnd() - 0.5) * 5.6;
		const c = V(0.02 - t * 0.155, 1.16 + t * 0.32, 0);
		const n = V(Math.cos(a), 0.25, Math.sin(a));
		const r = 0.098 - t * 0.022;
		const front = Math.cos(a) < -0.1;
		s.hued(
			C(front ? (i % 3 ? 0x8f877b : 0x5b534c) : i % 6 ? 0x2a2524 : 0x5a514a),
		);
		s.blade(
			t > 0.55 ? "neck2" : "neck",
			c.clone().addScaledVector(n, r * 0.85),
			V(0.55 * Math.cos(a) + 0.18, -0.8, 0.5 * Math.sin(a)),
			n,
			0.085 + rnd() * 0.095,
			0.026,
			0.3,
		);
	}
	// eyes: small, deep under the ledge, a bar for a pupil. No white in them and
	// nothing to plead with
	s.both((k, n) => {
		const e = (a: number, b: number, c: number): P3 => [
			-0.226 + a,
			1.57 + b,
			(0.0675 + c) * k,
		];
		s.of(M.leather, 0x0a0707).egg(
			h,
			e(0.002, 0, -0.006),
			[0.026, 0.013, 0.012],
			[0, 0.35 * k, 0.3],
			0.004,
		);
		s.skin(0.0045, fl, 0, 0.01, 0.02);
		s.of(M.glow, 0xff6a0a);
		lathe(
			s,
			h,
			e(-0.002, 0, 0.004),
			[
				[0, 0.0145],
				[0.004, 0.0112],
				[0.006, 0.001],
			],
			{ axis: [-0.42, 0.02, k], seg: 16 },
		);
		s.of(M.lacquer, 0x050303).block(
			h,
			e(-0.0045, 0.0003, 0.0092),
			[0.019, 0.0038, 0.0035],
			[0, 0.4 * k, 0.25],
			0.001,
		);
		s.of(M.hair, 0x151211);
		plate(
			s,
			`lid${n}`,
			(u, v) => {
				const a = (u - 0.5) * 2.3;
				const b = v * 1.25;
				return V(
					-0.226 + Math.sin(a) * 0.031,
					1.57 + Math.cos(b) * 0.0205 + 0.006 * Math.sin(a),
					(0.0605 + Math.cos(a) * Math.sin(b) * 0.0165) * k,
				);
			},
			{ nu: 9, nv: 5, thick: 0.004, roll: 0.0028 },
		);
		// the ledge, and hair on it like wire
		s.of(M.hair, 0x181413);
		for (let i = 0; i < 13; i++) {
			const t = i / 12;
			s.hued(C(i % 3 ? 0x1d1918 : 0x8b8276));
			s.blade(
				h,
				V(-0.275 + t * 0.105, 1.606 + 0.02 * t, (0.04 + t * 0.036) * k),
				V(-0.45 + t * 1.6, 0.1 + 0.35 * t, 0.55 * k),
				V(0, 1, 0),
				0.04 + 0.045 * t,
				0.013,
				0.35,
			);
		}
		// ears laid flat back, the near one split
		s.of(M.hair, SMOKE);
		plate(
			s,
			`ear${n}`,
			(u, v) => {
				const w =
					Math.sin(Math.min(1, v * 0.96 + 0.08) * 3.0) * 0.026 * (1 - v * 0.25);
				const a = (u - 0.5) * 2;
				const cut = k < 0 && v > 0.55 && a > 0.1 ? 0.6 : 1;
				return V(
					-0.09 + v * 0.12 * cut + a * w * 0.4,
					1.575 - 0.02 * v + a * w,
					(0.07 + 0.05 * Math.sin(v * 2.0)) * k,
				);
			},
			{
				nu: 8,
				nv: 12,
				thick: 0.007,
				inside: 0x3a2420,
				insideMat: M.hair,
				roll: 0.0035,
			},
		);
	});
	// three old cuts across the nose, on the side he is seen from
	s.of(M.leather, 0x3c1610);
	for (const [x, y, l] of [
		[-0.3, 1.52, 0.04],
		[-0.318, 1.505, 0.05],
		[-0.337, 1.492, 0.036],
	]) {
		tube(
			s,
			[
				[x, y + l * 0.55, -0.032],
				[x - 0.004, y + 0.004, -0.0475],
				[x - 0.012, y - l * 0.5, -0.04],
			],
			(t) => 0.0036 * Math.sin(0.25 + t * 2.6),
			h,
			{ seg: 5, n: 10 },
		);
	}
	s.of(M.leather, 0x0c0808);
	tube(
		s,
		[
			[-0.27, 1.44, 0.047],
			[-0.37, 1.404, 0.033],
			[-0.424, 1.412, 0.013],
			[-0.424, 1.412, -0.013],
			[-0.37, 1.404, -0.033],
			[-0.27, 1.44, -0.047],
		],
		() => 0.0042,
		h,
		{ seg: 5, n: 24 },
	);
	// beard: iron grey, to the belt
	const lock = (u: number, v: number) =>
		0.01 * Math.sin(u * 13 + v * 4) * (1 - v * 0.4) + 0.012 * (1 - v);
	cloth(s, beard, 0x8d867b, M.hair, {
		fine: [6, 5],
		fold: lock,
		under: 0x4d4741,
	});
	s.of(M.hair, 0x8d867b);
	for (let i = 0; i < 44; i++) {
		const u = rnd();
		const v = rnd() * 0.8;
		const p = beard.at(u, v);
		const b = v * 6;
		const j = Math.floor(b);
		s.hued(C(i % 3 ? 0xa39b8e : 0x4b4540));
		s.blade(
			"jaw",
			p.clone().add(V(-0.012 + rnd() * 0.02, 0, 0)),
			V(0.05, -1, (u - 0.5) * 0.3),
			V(-1, 0, 0),
			0.12 + rnd() * 0.07,
			0.022,
			0.3,
			[
				[s.bone(`beard.${Math.round(u * 2)}.${j}`), 1 - b + j],
				[s.bone(`beard.${Math.round(u * 2)}.${Math.min(6, j + 1)}`), b - j],
			],
		);
	}
	s.of(M.hair, FUR);
}
/**
 * Swept back like two sabres, as long as he is. The far one was broken off, and
 * burns where it broke.
 */
const HORNS = (k: number): P3[] => [
	[-0.15, 1.615, 0.036 * k],
	[-0.215, 1.79, 0.066 * k],
	[-0.205, 1.985, 0.106 * k],
	[-0.095, 2.17, 0.158 * k],
	[0.1, 2.305, 0.222 * k],
	[0.345, 2.365, 0.292 * k],
	[0.6, 2.335, 0.36 * k],
	[0.835, 2.215, 0.42 * k],
];
/**
 * Black, ringed for every winter, and between the rings it is still burning.
 */
function horns(s: Sculpt) {
	const b = "hat";
	const C = (h: number) => new THREE.Color().setHex(h, THREE.SRGBColorSpace);
	const char = C(0x1a1412);
	const hot = C(HORN);
	const tip = C(0xff9a2e);
	const END = 0.6;
	for (const k of [1, -1]) {
		const last = k > 0 ? END : 1;
		const c = new THREE.CatmullRomCurve3(
			HORNS(k).map((p) => V(...p)),
			false,
			"centripetal",
		);
		const pts = Array.from({ length: 15 }, (_, i): P3 => {
			const p = c.getPointAt((i / 14) * last);
			return [p.x, p.y, p.z];
		});
		const ring_ = (t: number) =>
			t * 19 * (1 + 0.2 * t) + 0.16 * Math.sin(t * 37);
		/** 1 on a ring, 0 down in the crack between two. */
		const knot = (t: number) => {
			const x = ring_(t);
			const q = x - Math.floor(x);
			return smooth(0.03, 0.15, q) * (1 - smooth(0.8, 0.96, q));
		};
		/** How much is alight down there: not the same in any two. */
		const live = (t: number) => {
			const n = Math.floor(ring_(t) + 0.5);
			const r = Math.abs(Math.sin(n * 91.7 + k));
			return (0.35 + 0.65 * r) * (0.55 + 0.45 * smooth(0.05, 0.35, t));
		};
		const T = (t: number) => t * last;
		s.of(M.litHorn, HORN);
		tube(
			s,
			pts,
			(t, a) =>
				(0.058 * Math.pow(Math.max(0, 1 - T(t)), 0.58) + 0.0055) *
				(1 + 0.24 * knot(T(t)) * (0.55 + 0.45 * Math.cos(a + 1.57))),
			b,
			{
				seg: 16,
				n: Math.round(230 * last),
				flat: 0.78,
				open: (t) => (1 - knot(T(t))) * live(T(t)),
				hue: (t) => {
					const q = T(t);
					/* and the last hand's breadth glows right through */
					const end = smooth(0.8, 1, q);
					return char
						.clone()
						.lerp(
							hot.clone().lerp(tip, end),
							Math.max((1 - knot(q)) * live(q), end * 0.9),
						);
				},
			},
		);
		s.of(M.iron, IRON);
		for (const [t, r] of k < 0
			? [
					[0.045, 0.066],
					[0.075, 0.065],
					[0.8, 0.03],
				]
			: [
					[0.045, 0.066],
					[0.56, 0.044],
				]) {
			const p = c.getPointAt(t);
			const d = c.getTangentAt(t);
			lathe(
				s,
				b,
				[p.x, p.y, p.z],
				[
					[-0.011, r * 0.86],
					[-0.011, r],
					[0.011, r],
					[0.011, r * 0.86],
				],
				{ axis: [d.x, d.y, d.z], seg: 18 },
			);
		}
		if (k > 0) {
			const p = c.getPointAt(END);
			const d = c.getTangentAt(END);
			s.of(M.glow, 0xff7a14);
			lathe(
				s,
				b,
				[p.x - d.x * 0.004, p.y - d.y * 0.004, p.z - d.z * 0.004],
				[
					[0, 0.031],
					[0.01, 0.018],
					[0.006, 0.001],
				],
				{ axis: [d.x, d.y, d.z], seg: 12 },
			);
			const r = rng(4);
			s.of(M.litHorn, 0x241a16);
			for (let i = 0; i < 8; i++) {
				const a = (i / 8) * 6.283;
				const n = V(Math.cos(a), Math.sin(a), 0);
				n.addScaledVector(d, -n.dot(d)).normalize();
				s.blade(
					b,
					p.clone().addScaledVector(n, 0.028).addScaledVector(d, -0.015),
					d.clone().addScaledVector(n, 0.15),
					n,
					0.035 + r() * 0.06,
					0.026,
					0.4,
				);
			}
		}
	}
	// when they are gone: two sawn roots, black, with the fire in them open to
	// the wind
	for (const k of [1, -1]) {
		const r = rng(k + 5);
		s.of(M.litHorn, 0x1a1412);
		tube(
			s,
			[
				[-0.15, 1.612, 0.036 * k],
				[-0.166, 1.645, 0.044 * k],
				[-0.178, 1.676, 0.054 * k],
			],
			(_t, a) => 0.044 + 0.004 * Math.sin(a * 5),
			"bare",
			{ seg: 14, cap: false },
		);
		s.of(M.glow, 0xff6a10);
		lathe(
			s,
			"bare",
			[-0.177, 1.672, 0.054 * k],
			[
				[0, 0.041],
				[0.01, 0.026],
				[0.012, 0.001],
			],
			{ axis: [-0.3, 1, 0.18 * k], seg: 14 },
		);
		s.of(M.litHorn, 0x1a1412);
		for (let i = 0; i < 9; i++) {
			const a = (i / 9) * 6.283 + r();
			s.blade(
				"bare",
				V(-0.177 + Math.cos(a) * 0.04, 1.668, 0.054 * k + Math.sin(a) * 0.034),
				V(-0.2 + Math.cos(a) * 0.3, 1, 0.3 * k + Math.sin(a) * 0.3),
				V(Math.cos(a), 0, Math.sin(a)),
				0.01 + r() ** 3 * 0.06,
				0.026,
				0.4,
			);
		}
		s.of(M.iron, IRON);
		lathe(
			s,
			"bare",
			[-0.158, 1.632, 0.039 * k],
			[
				[-0.011, 0.044],
				[-0.011, 0.053],
				[0.011, 0.053],
				[0.011, 0.044],
			],
			{ axis: [-0.4, 1, 0.16 * k], seg: 18 },
		);
	}
}
/**
 * A lance that is a pen: black ash, bound in wire, and at the wet end a nib as
 * long as a forearm. It lies along y here, point at the bottom.
 */
function pole(s: Sculpt) {
	const b = "pole";
	const L = VELLUM.pole;
	s.of(M.timber, 0x231c18);
	tube(
		s,
		[
			[0, 0.44, 0],
			[0.004, 1.1, 0],
			[-0.005, 1.9, 0],
			[0.002, L - 0.06, 0],
		],
		(t) => 0.0205 - 0.004 * t,
		b,
		{ seg: 10, n: 60 },
	);
	const wide = (y: number) =>
		(y < 0.27
			? 0.056 * Math.pow(Math.max(0, y) / 0.27, 0.85)
			: 0.056 - 0.03 * smooth(0.27, 0.5, y)) + 0.0008;
	for (const q of [1, -1]) {
		s.of(M.plate, 0x8d949b);
		plate(
			s,
			b,
			(u, v) => {
				const y = 0.5 * v;
				const a = (u - 0.5) * 2;
				return V(
					a * wide(y),
					y,
					q * (0.004 + (1 - a * a) * (0.007 + 0.013 * smooth(0.22, 0.5, y))),
				);
			},
			{ nu: 10, nv: 26, thick: 0.004, roll: 0.0012 },
		);
		s.of(M.lacquer, INK);
		s.block(b, [0, 0.135, q * 0.0125], [0.003, 0.24, 0.003], [0, 0, 0], 0.0005);
		lathe(
			s,
			b,
			[0, 0.262, q * 0.011],
			[
				[0, 0.0125],
				[0.003, 0.012],
				[0.0035, 0.001],
			],
			{ axis: [0, 0, q], seg: 16 },
		);
	}
	s.of(M.lacquer, INK);
	plate(
		s,
		b,
		(u, v) => {
			const y = 0.16 * v;
			const a = (u - 0.5) * 2;
			return V(a * (wide(y) + 0.0015), y - 0.002, 0.0);
		},
		{ nu: 4, nv: 8, thick: 0.03, roll: 0.001 },
	);
	s.of(M.iron, IRON);
	lathe(
		s,
		b,
		[0, 0.5, 0],
		[
			[-0.05, 0.03],
			[-0.04, 0.034],
			[0.03, 0.028],
			[0.045, 0.031],
			[0.055, 0.022],
		],
		{ seg: 14 },
	);
	for (const y of [1.02, 1.3]) {
		lathe(
			s,
			b,
			[0, y, 0],
			[
				[-0.01, 0.019],
				[-0.008, 0.026],
				[0.008, 0.026],
				[0.01, 0.019],
			],
			{ seg: 14 },
		);
	}
	s.of(M.leather, 0x120e0c);
	for (let i = 0; i < 13; i++) {
		lathe(
			s,
			b,
			[0, 1.045 + i * 0.019, 0],
			[
				[-0.0095, 0.021],
				[0, 0.0245],
				[0.0095, 0.021],
			],
			{ seg: 10, sharp: -1 },
		);
	}
	lathe(
		s,
		b,
		[0, L - 0.07, 0],
		[
			[-0.02, 0.016],
			[-0.012, 0.024],
			[0.012, 0.022],
			[0.1, 0.001],
		],
		{ seg: 6, sharp: 0.99 },
	);
}

const A = V();
const B = V();
const C = V();
const D = V();
const T0 = V();
const MX = new THREE.Matrix4();
const Qa = new THREE.Quaternion();
const UP = V(0, 1, 0);
class Vellum extends PulledHero {
	protected ahead = 1.4;
	lift = 0.4;
	/** Air under the page, metres of the world. */
	get clear() {
		return this.y + VELLUM.sole - this.under;
	}
	private fold = 0.16;
	private foldV = 0;
	private turnA = 0;
	private turnT = 9;
	private turnK = 1;
	private sway = { x: 0, vx: 0, z: 0, vz: 0, n: 0, nv: 0 };
	private plant: { on: boolean; x: number; t: number; k: number } = {
		on: false,
		x: 0,
		t: 9,
		k: 0,
	};
	private lids = 0.45;
	private ripple = 0;
	private poleQ = new THREE.Quaternion();
	private poleP = V(0, 0.4, 0);
	/**
	 * What the camera must not cut off: the top of the horns, not of the head.
	 */
	top(o: THREE.Vector3) {
		return this.hat.localToWorld(o.set(0.34 + 0.14, 0.76, 0));
	}
	constructor() {
		super(vellum, 8);
		this.bounds.height = 3.35;
		this.skin.uMud.value = 0;
		for (const d of this.drapes) {
			if (d.g === page || d.g === leaf) {
				d.held = true;
			} else if (d.g !== beard) {
				d.bed = (x, y, z) => {
					const v = (x + 1.05) / LONG;
					const u = z / HALF / 2 + 0.5;
					if (v < 0 || v > 1.0 || u < 0 || u > 1) {
						return -99;
					}
					const h = this.at(u, v, T1).y + 0.012;
					return y > h - (d.g === cuffR || d.g === cuffL ? 1.6 : 0.45)
						? h
						: -99;
				};
			}
		}
		this.shape(0);
	}
	/** The road as the air under him feels it: x along it, z across. */
	private tx = 0;
	readonly hover = new Hover(
		(x) => this.under + this.floor(x - this.tx) - this.floor(this.o),
		{ ...VELLUM.air },
	);
	protected begin() {
		this.lift = 1;
		this.y = NaN;
		this.fold = 0.16;
		this.foldV = 0;
		this.tx = 0;
		Object.assign(this.sway, { x: 0, vx: 0, z: 0, vz: 0, n: 0, nv: 0 });
		this.plant.on = false;
	}
	protected key() {
		this.hover.key();
		this.foldV -= 0.55;
	}
	protected word() {
		this.hover.word(5);
		this.vy += VELLUM.beat * (0.55 + 0.75 * (1 - this.lift));
		this.foldV -= 5.2;
		/* one leaf at a time: the last one is let lie first */
		if (this.turnT > 0.52) {
			this.turnT = 0;
			this.turnK = -this.turnK;
		}
		if (
			this.clear < 0.95 &&
			!this.plant.on &&
			this.plant.k < 0.06 &&
			this.trip > 0.8
		) {
			this.plant = { on: true, x: this.o + 0.55, t: 0, k: this.plant.k };
		}
	}
	protected err() {
		this.hover.miss();
		this.foldV += 6;
		this.lids = -0.25;
	}
	/** The road has lifted him already, and the page carries on up by itself. */
	hop() {
		this.vy += 1.1;
	}
	protected sim(h: number) {
		const N = VELLUM;
		const H = this.hover;
		this.tx += this.vt * h;
		if (Number.isNaN(this.y)) {
			H.at(this.tx, 0, this.under + N.air.rise * this.k);
			this.y = H.y - N.sole;
		}
		const u0 = this.u;
		/*
		 * what the road has done to him since the last step: it runs on, it turns,
		 * it sets limits
		 */
		H.x = this.tx + this.o;
		H.y = this.y + N.sole;
		H.z = this.z;
		H.vx = this.u;
		H.vy = this.vy;
		H.vz = this.vz + this.u * this.turn * h;
		H.is.rise =
			N.air.rise *
			this.k *
			/* quick hands fly higher */ (0.74 + 0.3 * clamp(this.rate / 8)) *
			(this.mode === "swim" ? 1.25 : 1) *
			/* where the road drops away the page does not: it sails out over the edge */ (1 +
				0.1 * smooth(0.3, 1.0, -this.tilt));
		H.bend = -this.turn / Math.max(1, this.gv);
		if (this.plant.on) {
			this.plant.t += h;
			/* it stands on the road, and the road stays where it is */
			this.plant.x -= this.vt * h;
			if (this.plant.t < 0.5) {
				H.vx += 2.2 * N.shove * h;
				H.vy += (this.plant.t > 0.06 ? 1.9 * N.shove : 0) * h;
			}
		}
		H.follow(
			this.tx + Math.min(this.g, 0.25) + this.fore,
			-0.04,
			1,
			0,
			Math.abs(this.gv) < 0.12 ? 0 : this.gv,
		);
		H.step(h);
		{
			/*
			 * however he was thrown up there: any higher and he is no longer with his
			 * letter
			 */
			const up = this.y - this.under - N.air.rise * this.k - 0.05;
			if (up > 0) {
				H.vy -= (Math.min(110, 220 * up) + 9 * Math.max(0, H.vy)) * h;
			}
		}
		this.u = H.vx;
		this.vy = H.vy;
		this.vz = H.vz;
		this.o = H.x - this.tx - this.u * h;
		this.y = H.y - N.sole - this.vy * h;
		this.z = H.z - this.vz * h;
		this.pitch = H.pitch;
		this.roll = H.roll;
		const a = (this.u - u0) / h;
		/** How much of his height he has: what lights the horns. */
		this.lift +=
			(clamp((this.clear - 0.1) / (N.air.rise * 0.9)) - this.lift) *
			(1 - Math.exp(-h * 6));
		// the two halves of the page: air under them folds them up as he drops, a
		// beat drives them down
		this.foldV = this.spring(
			this.fold,
			this.foldV,
			0.17 -
				this.vy * 0.24 +
				(this.trip < N.stall ? 0.45 : 0) +
				(1 - this.lift) * 0.07,
			1.5,
			0.3,
			h,
		);
		this.fold = clamp(this.fold + this.foldV * h, -0.55, 0.62);
		const s = this.sway;
		s.vx = this.spring(s.x, s.vx, clamp(-a * 0.03, -0.3, 0.3), 0.85, 0.32, h);
		s.x += s.vx * h;
		s.vz = this.spring(
			s.z,
			s.vz,
			-this.roll * 0.75 - this.vz * 0.1,
			0.9,
			0.34,
			h,
		);
		s.z += s.vz * h;
		s.nv = this.spring(
			s.n,
			s.nv,
			clamp(this.ay * 0.018, -0.3, 0.3) - s.x * 0.5,
			1.1,
			0.3,
			h,
		);
		s.n += s.nv * h;
	}
	protected stance(m: Mode): Stance {
		const v = clamp(this.pace / 6.5);
		const q = this.t;
		const w = Math.sin(q * 1.3);
		// how far he leans, his chin, where the near hand is, how the far hand and
		// the pole lie when they are not pushing (hand; the pole's lean along and
		// across)
		const run: Stance = {
			lean: [0.06 + 0.26 * v, 0],
			neck: [0.02 + 0.1 * v, 0],
			L: [-0.36, 0.945 + 0.008 * w, -0.205],
			Lh: [0.1, 0.2, -0.75],
			R: [-0.1 + 0.24 * v, 0.96, 0.34],
			pole: [0.5 + 0.5 * v, 0.16],
			page: [0.26 + 0.1 * v, 0],
			curl: [0.16 + 0.05 * v],
		};
		switch (m) {
			case "leap":
				return {
					...run,
					lean: [0.34, 0],
					L: [-0.52, 1.18, -0.3],
					R: [0.2, 1.2, 0.36],
					pole: [1.25, 0.1],
					curl: [0.28],
				};
			case "climb":
				return {
					...run,
					lean: [0.3, 0],
					neck: [-0.15, 0],
					R: [-0.3, 1.05, 0.34],
					pole: [0.2, 0.06],
					curl: [0.3],
					L: [-0.22, 0.86, -0.3],
				};
			case "slide":
				return {
					...run,
					lean: [-0.22, 0],
					neck: [0.05, 0],
					L: [0.1, 0.62, -0.42],
					Lh: [0, 0, 0.6],
					R: [0.1, 0.78, 0.4],
					pole: [1.32, 0.25],
					curl: [0.26],
				};
			case "swing":
				return {
					...run,
					lean: [-0.05 + 0.2 * w, 0],
					L: [-0.06, 1.62, -0.2],
					Lh: [0, 0, 3.0],
					R: [-0.02, 1.72, 0.16],
					pole: [1.57, 0.0],
					curl: [0.3],
					page: [0.7, 0],
				};
			case "dive":
				return {
					...run,
					lean: [0.62, 0],
					neck: [-0.45, 0],
					L: [0.16, 0.92, -0.3],
					Lh: [0, 0, 0.8],
					R: [-0.3, 1.06, 0.2],
					pole: [1.62, 0.0],
					curl: [-0.12],
					page: [1.02, 0],
				};
			case "glide":
				return {
					...run,
					lean: [0.4, 0],
					neck: [-0.18, 0],
					L: [-0.18, 0.92, -0.58],
					Lh: [0.4, 0, 0],
					R: [0.0, 0.96, 0.5],
					pole: [1.5, 0.35],
					curl: [0.12],
					page: [-0.02, 0],
				};
			case "swim":
				return {
					...run,
					lean: [0.1, 0],
					L: [-0.3, 0.86 + 0.1 * w, -0.4],
					R: [0.02, 0.98, 0.36],
					pole: [0.75, 0.1],
					curl: [0.3 + 0.06 * w],
					page: [0.34 + 0.16 * w, 0],
				};
			case "ride":
				return {
					...run,
					lean: [-0.04, 0],
					R: [-0.04, 0.9, 0.36],
					pole: [0.25, 0.05],
					page: [-0.22, 0],
				};
			case "balance":
				return {
					...run,
					R: [0, 0.98, 0.26],
					pole: [0.02, 1.5],
					L: [-0.1, 0.96, -0.36],
				};
			case "break":
				return {
					...run,
					lean: [0.5, 0],
					neck: [-0.55, 0],
					R: [-0.4, 1.02, 0.18],
					pole: [1.62, 0.0],
					curl: [0.32],
				};
		}
		return run;
	}
	/**
	 * Where a point of the page is now: `u` across, 0 to 1, and `v` from the
	 * front to the back.
	 */
	private at(u: number, v: number, o: THREE.Vector3) {
		const q = this.now;
		const a = (u - 0.5) * 2;
		const s = Math.sign(a) || 1;
		const w = Math.abs(a);
		const fold = this.fold + (q.page?.[0] ?? 0.17) - 0.36;
		const lap = smooth(0.18, 0.62, w);
		const bendy = fold * (0.1 + 1.15 * lap);
		const f0 = 1 - v;
		const run = this.ripple;
		const wave =
			(0.016 +
				0.034 * clamp(this.u / 6) +
				0.05 * clamp(this.trip < 0.6 ? 1 : 0)) *
			(0.12 + w) *
			(0.25 + v);
		const c = q.curl?.[0] ?? 0.16;
		const x =
			-1.05 +
			v * LONG +
			0.1 * w * w * (f0 > 0.5 ? 1 : -1) * Math.abs(f0 - 0.5) +
			c * 0.6 * f0 ** 4;
		const y =
			0.5 +
			w * HALF * Math.sin(bendy) * 0.92 +
			c * f0 ** 3 * 1.35 +
			0.2 * v ** 3 * (0.4 - this.lift * 0.9) +
			wave * Math.sin(v * 9 - run + w * 1.3 + (s > 0 ? 0.8 : 0)) +
			0.1 * (w * f0) ** 3 +
			0.12 * (w * v) ** 4 * Math.sin(run * 0.6 + s);
		const z = s * w * HALF * Math.cos(bendy * 0.9);
		/*
		 * under him it lies as he makes it lie: his weight holds it flat as far as
		 * his knees
		 */
		const W = 1 - smooth(0.46, 0.98, Math.hypot((x + 0.1) * 0.95, z));
		const y0 = 0.5 + 0.183 * c + 0.023 * (0.4 - 0.9 * this.lift);
		const up = Math.max(0, y - y0);
		/* and it never stands higher than his hands */
		const R = 0.4;
		return o.set(
			x,
			y -
				up +
				(up / (1 + up / R)) * (1 - W) +
				Math.max(0, y0 - y) * W * 0.9 -
				0.012 * (1 - w),
			z,
		);
	}
	private shape(dt: number) {
		this.ripple += dt * (3 + this.u * 1.9);
		const g = this.drapes[0];
		for (let r = 0; r < PX; r++) {
			for (let c = 0; c < PZ; c++) {
				this.at(c / (PZ - 1), r / (PX - 1), A).toArray(g.now, (r * PZ + c) * 3);
			}
		}
		// one leaf goes over, under him, from the one side to the other, each time
		// a word is done
		this.turnT += dt;
		const e = smooth(0, 0.52, this.turnT);
		const go = this.turnK > 0 ? e : 1 - e;
		const l = this.drapes[1];
		for (let r = 0; r < leaf.rows; r++) {
			for (let c = 0; c < leaf.cols; c++) {
				const u = c / (leaf.cols - 1);
				const v = r / (leaf.rows - 1);
				const late = clamp(
					go + (this.turnK > 0 ? -1 : 1) * 0.55 * u * Math.sin(Math.PI * e),
				);
				const a0 =
					(this.fold + (this.now.page?.[0] ?? 0.17) - 0.36) * 0.9 - 0.05;
				/* angle from the near half, down and round to the far one */
				const a = -a0 * (1 - late) + (Math.PI + a0) * late;
				const x = -0.85 + v * 1.8 + 0.18 * Math.sin(Math.PI * e) * u;
				const rr = u * 0.68;
				this.at(0.5, (x + 1.05) / LONG, A);
				A.y -= 0.03;
				A.y -= Math.sin(a) * rr;
				A.z = -Math.cos(a) * rr;
				A.x = x;
				A.y += 0.03 * Math.sin(v * 7 - this.ripple * 1.2) * u;
				{
					/* lying still it lies against the page it belongs to */
					const w = smooth(0, 0.3, late) * smooth(0, 0.3, 1 - late);
					this.at(
						late < 0.5 ? 0.5 - u * 0.46 : 0.5 + u * 0.46,
						(-0.85 + v * 1.8 + 1.05) / LONG,
						T0,
					);
					T0.y -= 0.05;
					A.lerp(T0, 1 - w);
				}
				const lim = 0.035 - (this.y - this.under) / this.S;
				if (A.y < lim) {
					A.y = lim;
				}
				A.toArray(l.now, (r * leaf.cols + c) * 3);
			}
		}
	}
	protected pose(dt: number) {
		const { p, sway: w } = this;
		const q = this.now;
		const S = this.S;
		const still = 1 - smooth(0.4, 1.6, this.pace);
		this.stride_ = (this.ripple * 0.12) % 1;
		const cheer = this.act_ === "cheer" ? Math.max(0, 1 - this.actT / 2.4) : 0;
		this.at(0.5, (0.02 + 1.05) / LONG, A);
		p.m("seat", 0, A.y - 0.5 + 0.03, 0);
		const br = 0.012 * Math.sin(this.t * 1.5);
		const lean = q.lean[0] + w.x;
		p.r("seat", w.z * 0.2, 0, -this.pitch * 0.35)
			.r(
				"waist",
				w.z * 0.5,
				0.08 * Math.sin(this.t * 0.6),
				lean * 0.45 - this.pitch * 0.25 + br,
			)
			.r(
				"chest",
				w.z * 0.5,
				0.35 * this.back * still,
				lean * 0.55 - this.pitch * 0.2 - br - 0.2 * cheer,
			);
		// the head is heavy: it arrives after him, and nods when the page drops. He
		// looks at the end over his shoulder, without hurry
		p.b("head").scale.setScalar(1.16);
		const look = this.back;
		const nod = w.n + 0.05 * Math.sin(this.t * 0.8) * still;
		p.r("neck", -w.z * 0.5, 0.45 * look, q.neck[0] * 0.5 - lean * 0.3 + nod)
			.r(
				"neck2",
				-w.z * 0.4,
				0.55 * look,
				q.neck[0] * 0.5 - lean * 0.3 + nod * 0.8,
			)
			.r(
				"head",
				-w.z * 0.3 + 0.05 * Math.sin(this.t * 0.43),
				0.65 * look + 0.09 * Math.sin(this.t * 0.37),
				-lean * 0.26 + nod * 0.6 + (this.trip < 0.5 ? -0.18 : 0) - 0.25 * cheer,
			);
		const chew =
			this.quiet > 0.8
				? 0.05 + 0.05 * Math.sin(this.t * 5.5)
				: 0.03 + 0.06 * clamp(this.rate / 9) * Math.abs(Math.sin(this.t * 9));
		p.r("jaw", 0, 0, -chew - (this.trip < 0.4 ? 0.22 : 0));
		this.lids +=
			((this.back > 0.5 ? 0.0 : 0.14 - 0.14 * this.flow) - this.lids) *
			(1 - Math.exp(-dt * 3));
		const wink = (this.t * 0.17) % 1 > 0.982 ? 1.1 : this.lids;
		for (const n of ["R", "L"] as const) {
			p.r(`lid${n}`, (n === "R" ? 1 : -1) * wink * 0.75, 0, 0);
			p.r(
				`ear${n}`,
				(n === "R" ? -1 : 1) *
					(0.1 * Math.sin(this.t * 2.1 + (n === "R" ? 1 : 0)) -
						0.25 * clamp(-this.vy) +
						(this.trip < 0.5 ? 0.35 : 0)),
				0,
				0.25 * clamp(this.u / 6),
			);
		}
		if (this.gone) {
			p.r("bare", 0, 0, 0);
		}
		// near hand: goes over the page as if it were reading it; the far one has
		// the pole
		C.set(q.L[0], q.L[1] + 0.03 * Math.sin(this.t * 2.2) + 0.5 * cheer, q.L[2]);
		this.seat(C, B);
		p.reach("armL", "foreL", "handL", B, D.set(0.6, -0.7, -0.6), 1.0);
		p.r("handL", q.Lh[0], q.Lh[1], q.Lh[2] + 0.12 * Math.sin(this.t * 2.2 + 1));
		const P = this.plant;
		if (P.on) {
			const rel = P.x - this.o;
			if (rel < -0.95 || P.t > 1.6 || this.clear > 1.2) {
				P.on = false;
			}
		} else if (
			P.k < 0.06 &&
			this.clear < 0.52 &&
			this.quiet > 0.7 &&
			still > 0.6 &&
			this.mode === "run"
		) {
			P.on = true;
			P.x = this.o + 0.3;
			P.t = 1.0;
		}
		if (P.on && this.quiet > 0.8) {
			P.t = Math.min(P.t, 1.0);
		}
		P.k += ((P.on ? 1 : 0) - P.k) * (1 - Math.exp(-dt * (P.on ? 13 : 6)));
		C.set(q.R[0], q.R[1], q.R[2]);
		this.seat(C, B);
		D.set(
			Math.sin(q.pole[0]) * Math.cos(q.pole[1]),
			-Math.cos(q.pole[0]) * Math.cos(q.pole[1]),
			Math.sin(q.pole[1]),
		).normalize(); // the way down the pole, in his own space: + x is behind him
		if (P.k > 0.01) {
			this.foot((P.x - this.o) / S, 0.0, -0.46, A);
			/* the tip is on the road and stays there: the hand goes past it */
			T0.copy(A).sub(B);
			const l = T0.length();
			T0.normalize();
			if (l > 1.95) {
				T0.lerp(D, 0.0);
			}
			B.y += 0.1 * Math.sin(Math.min(1, P.t * 2.4) * Math.PI) * P.k;
			D.lerp(T0, P.k).normalize();
			const grip = 1.12 + (Math.min(2.2, l) - 1.12) * P.k;
			this.poleP.copy(B).addScaledVector(D, grip);
		} else {
			this.poleP.copy(B).addScaledVector(D, 1.12);
		}
		// it never goes through the road
		A.copy(this.poleP).applyMatrix4(p.mesh.matrix);
		const lo = this.floor(this.o);
		if (P.k < 0.5 && A.y < lo + 0.03) {
			this.poleP.y += (lo + 0.03 - A.y) / S;
		}
		this.poleQ.setFromUnitVectors(UP, C.copy(D).negate());
		const b = p.b("pole");
		b.position.copy(this.poleP);
		b.quaternion.copy(this.poleQ);
		p.reach("armR", "foreR", "handR", B, T0.set(0.8, -0.5, 0.7), 1.0);
		/* the fist closes round it */
		this.grip("handR", D);
		void MX;
		void this.turnA;
		this.shape(dt);
		this.skin.uOwn.value.x =
			(this.gone ? 0.35 : 0.62 + 0.55 * this.lift) *
			(0.94 +
				0.06 * Math.sin(this.t * 3.3) +
				0.35 * Math.exp(-this.turnT * 5)) *
			(this.trip < 0.35 ? 0.35 : 1);
	}
	/** From where he sits, in his own space. */
	private seat(v: THREE.Vector3, o: THREE.Vector3) {
		const b = this.p.b("chest");
		o.copy(v).sub(this.p.at("chest"));
		for (
			let c: THREE.Object3D | null = b;
			c && c !== this.p.mesh;
			c = c.parent
		) {
			c.updateMatrix();
			o.applyMatrix4(c.matrix);
		}
		return o;
	}
	/** Turn a hand so that the pole lies across its palm. */
	private grip(n: string, d: THREE.Vector3) {
		const b = this.p.b(n);
		Qa.identity();
		for (let c = b.parent; c && c !== this.p.mesh; c = c.parent) {
			Qa.premultiply(c.quaternion);
		}
		/* thumb up the pole, knuckles forward */
		const x = A.copy(d).negate().multiplyScalar(-1).normalize();
		const z = C.set(0, 0, 1).addScaledVector(x, -x.z).normalize();
		const y = T0.crossVectors(z, x);
		MX.makeBasis(x, y, z);
		b.quaternion.copy(Qa.invert()).multiply(QW.setFromRotationMatrix(MX));
	}
	/** The horns are a lamp. */
	lamp = {
		at: V(),
		hue: new THREE.Color(1.0, 0.42, 0.08),
		k: 0,
		big: 1.5,
		reach: 6,
	};
	protected after() {
		const g = this.skin.uOwn.value.x;
		this.out("head", 0.0, this.gone ? 0.16 : 0.42, 0, A);
		this.skin.uHeld.value.set(A.x, A.y, A.z, (this.gone ? 0.8 : 2.5) * this.S);
		this.skin.uHeldC.value
			.setRGB(1.0, 0.5, 0.12)
			.multiplyScalar(this.gone ? 0.35 : 2.0 * g);
		this.out("head", 0.25, this.gone ? 0.2 : 0.85, 0, this.lamp.at);
		this.lamp.k = this.gone ? 0.12 : 0.62 * g;
		this.lamp.big = (this.gone ? 0.6 : 1.7) * this.S;
	}
}
const T1 = V();
const QW = new THREE.Quaternion();
