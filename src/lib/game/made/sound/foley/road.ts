// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The road under the hands. A chain of broken blocks, tarmac over stones and
 * concrete. A letter strikes one: it cracks, rocks in its bed, and grit runs
 * off it. The note is the music's. So a block has no pitch: its body is between
 * 90 and 260 Hz and soon gone, its crack is between 1 and 4 kHz and sooner
 * gone, and between them there is room.
 */
import { page, spread } from "./book";
import {
	type Bench,
	type Body,
	clamp,
	crash,
	fall,
	hump,
	lerp,
	lump,
	pareto,
	type Rng,
	STUFF,
	type Stuff,
	slab,
} from "./matter";

const BED: Stuff = { eta: 0.075, hold: 44 };
interface Ground {
	/** Where the body of a block lies, from the largest to the smallest. */
	body: [number, number];
	bed: Stuff;
	/** How hard the surface is: seconds of touching. */
	tc: number;
	/** The crack: what of, how high, how much. */
	of: Stuff;
	at: [number, number];
	crack: number;
	/** Loose stuff on it. */
	grit: { f: [number, number]; per: number; g: number; tau: number };
	/** Nothing over this. */
	top?: number;
	/** What only this road does. */
	own?(b: Bench, r: Rng, v: number, k: number): void;
	what: string;
}
const GROUNDS: Record<string, Ground> = {
	field: {
		body: [104, 176],
		bed: BED,
		tc: 0.0004,
		of: STUFF.concrete,
		at: [1150, 3600],
		crack: 1,
		grit: { f: [1700, 6200], per: 110, g: 0.34, tau: 0.0012 },
		what: "dry tarmac on stones",
	},
	// the blocks lie on boards, under a hundred years of paper dust
	library: {
		body: [118, 190],
		bed: { eta: 0.05, hold: 38 },
		tc: 0.0007,
		of: STUFF.dry,
		at: [950, 2300],
		crack: 0.62,
		grit: { f: [1400, 4600], per: 60, g: 0.2, tau: 0.0007 },
		what: "blocks on floorboards, paper dust",
		own: (b, r, v, k) => {
			b.strike(
				0.0015,
				[
					[128 + 60 * spread(k, 1), 0.7, 0.024],
					[232, 0.4, 0.016],
				],
				0.5 * v,
				0.0009,
			);
			b.sheets(0.012, 0.13, 0.1 * v, 1, { per: 500 });
			if (k % 3 === 0) {
				b.creak(
					0.03,
					0.12,
					0.12,
					[
						[240, 1, 0.012],
						[1320, 0.5, 0.003],
					],
					() => r.range(60, 110),
				);
			}
		},
	},
	// wet, and the deck under it is steel
	harbour: {
		body: [96, 150],
		bed: { eta: 0.034, hold: 30 },
		tc: 0.0005,
		of: STUFF.rust,
		at: [1000, 2900],
		crack: 0.7,
		grit: { f: [1900, 5400], per: 30, g: 0.16, tau: 0.001 },
		what: "wet blocks on a steel deck",
		own: (b, r, v, k) => {
			b.strike(
				0,
				slab(
					97 + 14 * spread(k, 2),
					{ eta: 0.012, hold: 26 },
					spread(k),
					spread(k, 1),
					{ long: 2.4, n: 5, rng: r, warp: 0.08 },
				),
				0.34 * v,
				0.0012,
			);
			b.touch(0.002, 0.42 * v, 0.022, 900, 4200);
			for (let i = 0; i < 7 + (k % 4) * 2; i++) {
				b.bubble(
					0.012 + 0.16 * r.next() ** 1.4,
					r.range(0.9, 3.4),
					0.22 * v * r.next(),
				);
			}
			b.grit(0.02, 0.16, 90, 0.2 * v, { f: [2400, 6800], tau: 0.0007 });
		},
	},
	// stones over a hollow, moss, and a long way down
	valley: {
		body: [92, 148],
		bed: { eta: 0.034, hold: 28 },
		tc: 0.0006,
		of: STUFF.basalt,
		at: [1050, 2500],
		crack: 0.75,
		grit: { f: [1300, 3600], per: 26, g: 0.24, tau: 0.003 },
		what: "basalt over a hollow, pebbles",
		own: (b, r, v, k) => {
			b.air(0.001, 0.09, 150 + 40 * spread(k, 1), 0.5 * v, { peak: 0.1 });
			if (k % 2) {
				b.rubble(0.07, 0.12, 2, 0.24 * v, {
					f: [1150, 2400],
					stuff: STUFF.basalt,
					wide: 0.3,
					back: 0.55,
				});
			}
		},
	},
	// a road laid over a bed
	nursery: {
		body: [94, 138],
		bed: { eta: 0.16, hold: 42 },
		tc: 0.0034,
		of: STUFF.hide,
		at: [900, 1400],
		crack: 0.12,
		grit: { f: [900, 1800], per: 12, g: 0.06, tau: 0.001 },
		top: 1500,
		what: "blocks under a blanket",
		own: (b, _r, v, k) => {
			b.wash({
				at: 0,
				dur: 0.05,
				lo: 200,
				hi: 900,
				gain: (u) => 0.5 * v * fall(2)(u),
				sharp: true,
			});
			b.wash({
				at: 0.02,
				dur: 0.16 + 0.06 * spread(k, 3),
				lo: 500,
				hi: 1500,
				gain: (u) =>
					0.12 *
					v *
					Math.sin(Math.PI * u) *
					(0.6 + 0.4 * Math.sin(u * (18 + 9 * spread(k, 1)))),
			});
		},
	},
	// boards over a pit with a fire in it
	circus: {
		body: [88, 132],
		bed: { eta: 0.036, hold: 32 },
		tc: 0.0005,
		of: STUFF.dry,
		at: [1100, 2700],
		crack: 0.85,
		grit: { f: [1600, 5200], per: 44, g: 0.3, tau: 0.0016 },
		what: "boards over a pit, embers",
		own: (b, r, v, k) => {
			b.strike(
				0.001,
				[
					[104 + 22 * spread(k, 2), 1, 0.03],
					[171 + 20 * spread(k, 3), 0.5, 0.02],
				],
				0.5 * v,
				0.001,
			);
			let t = 0.02;
			while (t < 0.24) {
				const e = pareto(r, 1.1);
				b.touch(t, 0.7 * e * v, 0.002, 700, 7000);
				b.ring(t, r.range(1300, 3400), 0.5 * e * v, 0.0024);
				t += r.range(0.01, 0.05);
			}
		},
	},
	// snow packed on ice. It takes the top off everything
	winter: {
		body: [98, 150],
		bed: { eta: 0.13, hold: 52 },
		tc: 0.0016,
		of: STUFF.ice,
		at: [900, 1900],
		crack: 0.3,
		grit: { f: [900, 2600], per: 150, g: 0.4, tau: 0.0008 },
		top: 3000,
		what: "packed snow over ice",
		own: (b, r, v, k) => {
			const n = 16 + (k % 4) * 5;
			for (let i = 0; i < n; i++) {
				const u = (i + r.next()) / n;
				b.touch(
					0.001 + (0.05 + 0.04 * spread(k, 2)) * u ** 1.3,
					0.75 * v * (1 - 0.7 * u) * r.range(0.3, 1),
					0.0035,
					620 + 500 * u,
					2300,
				);
			}
			if (k % 3 === 1) {
				b.pew(0.004, 0.05 * v, { far: 0.5, low: 1100, times: 1 });
			}
		},
	},
	// glass over nothing. What follows runs backwards
	mirror: {
		body: [112, 178],
		bed: BED,
		tc: 0.00022,
		of: STUFF.glass,
		at: [1700, 4200],
		crack: 0.62,
		grit: { f: [2600, 7200], per: 26, g: 0.14, tau: 0.006 },
		what: "plate glass, and its echo from the far end",
		own: (b, r, v, k) => {
			const at = 0.09 + 0.07 * spread(k, 2);
			b.wash({
				at: 0.012,
				dur: at,
				lo: 1400,
				hi: 6000,
				gain: (u) => 0.3 * v * u ** 5,
			});
			b.wash({
				at: 0.012,
				dur: at,
				lo: 90,
				hi: 240,
				gain: (u) => 0.3 * v * u ** 4,
			});
			b.touch(0.012 + at, 0.18 * v, 0.002, 1500, 6000);
			void r;
		},
	},
	// the last page: paper over stone, over nothing
	last: {
		body: [90, 118],
		bed: { eta: 0.05, hold: 34 },
		tc: 0.0011,
		of: STUFF.stone,
		at: [1000, 2100],
		crack: 0.55,
		grit: { f: [1100, 3000], per: 34, g: 0.2, tau: 0.001 },
		top: 4200,
		what: "a sheet of paper over stone",
		own: (b, _r, v, k) => {
			b.sheets(0.002, 0.16 + 0.06 * spread(k, 1), 0.26 * v, 8, { per: 340 });
			b.dust(0.03, 0.3, 0.1 * v, { f: 0.7 });
		},
	},
};

export interface Strike {
	/** 1 is a letter. */
	v: number;
	hand: "left" | "right" | "both";
	heavy?: number;
}
/**
 * Chosen: a slab with a crust on it. The block is struck at a point of its own;
 * its crust gives grain by grain in the first fifteen thousandths; then it
 * rocks in its bed, once or twice, and lies still.
 */
export function block(b: Bench, g: Ground, k: number, r: Rng, o: Strike) {
	const { v } = o;
	const big = o.heavy ?? 1;
	const u = spread(k);
	const w = spread(k, 1);
	const z = spread(k, 2);
	const f =
		lerp(g.body[0], g.body[1], o.hand === "right" ? 0.55 + 0.45 * w : 0.5 * w) /
		big;
	const x = 0.12 + 0.76 * u;
	const y = 0.1 + 0.8 * z;
	// the block, and the stones it lies on: too many low ways of moving at once
	// for any of them to be a note
	const low = (at: number, e: number, px: number, py: number, tc: number) => {
		b.strike(
			at,
			slab(f, g.bed, px, py, {
				long: 1.25 + 0.5 * z,
				n: 5,
				rng: r,
				warp: 0.12,
			}).filter(([q]) => q < 310),
			e,
			tc,
		);
		b.strike(
			at,
			[1, 2, 3].map((i) => [
				lerp(92, 262, (i - r.next()) / 3),
				r.range(0.3, 0.8),
				0.0105 * r.range(0.7, 1.2),
			]),
			0.8 * e,
			tc,
		);
	};
	b.ground(0, lerp(58, 74, z) / big ** 0.5, 0.75 * v, {
		q: 1.35,
		bent: 2,
		loose: 0.9,
		earth: 0.7,
	});
	low(0, 0.6 * v, x, y, 0.0004 + g.tc);
	b.wash({
		at: 0,
		dur: 0.03,
		lo: 90,
		hi: 270,
		gain: (q) => 0.28 * v * (1 - q) ** 2,
		sharp: true,
	});
	const c =
		g.crack *
		(0.85 + 0.3 * spread(k, 3)) *
		(o.hand === "right" ? 1.1 : 0.94) *
		v;
	const top = lerp(0.8, 1.25, w) * (o.hand === "right" ? 1.12 : 0.95);
	b.touch(0, 2.1 * c, 0.0035, 1000, 4300 * top);
	const n = Math.round((9 + 9 * spread(k, 4)) * (0.6 + 0.4 * big));
	const long = 0.009 + 0.01 * z;
	for (let i = 0; i < n; i++) {
		const q = r.next() ** 1.5;
		const e = 1.9 * c * (0.12 + 0.55 * r.next() ** 2) * (1 - 0.75 * q);
		b.touch(q * long, 1.1 * e, 0.002, 950, 4200 * top);
		b.strike(
			q * long,
			lump(
				r,
				lerp(g.at[0], g.at[1], r.next()) * top,
				{ eta: g.of.eta, hold: Math.max(g.of.hold, 210) },
				2,
			),
			0.75 * e,
			0.00006,
		);
	}
	const rock = 0.024 + 0.034 * spread(k, 3);
	let at = rock * (o.heavy ? 1.5 : 1);
	let e = 0.4 * (0.5 + 0.7 * z);
	for (let i = 0; i < 1 + (k % 3 ? 1 : 0) + (o.heavy ? 1 : 0); i++) {
		low(at, v * e, 1 - x, 1 - y, 0.0012 + g.tc);
		b.touch(at, 0.5 * e * c, 0.0025, 900, 3200);
		at += rock * 0.72;
		e *= 0.42;
	}
	b.wash({
		at: 0.001,
		dur: 0.05,
		lo: 260,
		hi: 1500,
		gain: (q) => 0.26 * c * (1 - q) ** 2.4,
		sharp: true,
	});
	stones(b, g, r, v, k);
	runoff(b, g, r, v, k);
	g.own?.(b, r, v, k);
	if (g.top) {
		b.cut({ over: g.top });
	}
}
/**
 * The stones it lay on, let go: knocking on each other, on the block and into
 * the hole beside it.
 */
export function stones(
	b: Bench,
	g: Ground,
	r: Rng,
	v: number,
	k: number,
	much = 1,
) {
	const n = Math.round((3 + 4 * spread(k, 3)) * much);
	b.rubble(0.03, 0.2 + 0.1 * spread(k, 4), n, 0.3 * v * (0.4 + 0.6 * g.crack), {
		f: [340, 1900],
		stuff: { eta: Math.max(0.03, g.of.eta), hold: 70 },
		first: 1.2,
		back: 0.36,
		wide: 0.4,
	});
}
/**
 * What runs off a block that has been struck: grit, and now and then a stone.
 */
function runoff(b: Bench, g: Ground, r: Rng, v: number, k: number) {
	const dur = 0.1 + 0.16 * spread(k, 4);
	b.grit(0.006, dur, g.grit.per * (0.6 + 0.8 * spread(k, 2)), g.grit.g * v, {
		f: g.grit.f,
		tau: g.grit.tau,
		gain: fall(1.6),
	});
	if (k % 3 === 2 && g.crack > 0.5) {
		b.rubble(0.04, 0.07, 1 + (k % 2), 0.2 * v, {
			f: [1500, 3600],
			stuff: g.of,
			back: 0.4,
		});
	}
}
/**
 * The other idea: no block at all. A boot goes into broken stone: hundreds of
 * pieces are pressed against each other until they have found their places, and
 * it gives under them, a little, twice.
 */
export function crush(b: Bench, g: Ground, k: number, r: Rng, o: Strike) {
	const { v } = o;
	const big = o.heavy ?? 1;
	const u = spread(k);
	const w = spread(k, 1);
	const z = spread(k, 2);
	const right = o.hand === "right";
	b.ground(0, lerp(62, 84, u) / big ** 0.5, 1.05 * v, {
		q: 1.25,
		bent: 2.1,
		loose: 0.8,
		earth: 0.9,
	});
	b.touch(0, 0.9 * v * g.crack, 0.006, 500, 4200);
	const bed = lump(
		r,
		lerp(150, 230, z) * (right ? 1.2 : 1),
		{ eta: 0.09, hold: 60 },
		5,
	);
	b.strike(0, bed, 0.5 * v, 0.0012);
	const press = (at: number, dur: number, n: number, e: number) => {
		for (let i = 0; i < n; i++) {
			const q = r.next() ** 1.35;
			const a = pareto(r, 1.15) * e * (1 - 0.8 * q);
			const size = 1 - a ** 0.4;
			const f =
				lerp(420, 2600, clamp(size + r.range(-0.25, 0.25), 0, 1)) *
				(right ? 1.15 : 1);
			b.strike(
				at + dur * q,
				lump(r, f, { eta: 0.05, hold: 150 }, 3),
				1.5 * a * v,
				0.05 / f,
			);
			b.touch(
				at + dur * q,
				0.9 * a * v * g.crack,
				0.0022,
				f * 0.8,
				Math.min(6500, f * 4),
			);
		}
	};
	press(0, 0.035 + 0.025 * w, Math.round(46 + 26 * z), 1);
	press(0.055 + 0.03 * u, 0.07, Math.round(14 + 12 * w), 0.5);
	stones(b, g, r, v, k, 0.8);
	runoff(b, g, r, v, k);
	g.own?.(b, r, 0.8 * v, k);
	if (g.top) {
		b.cut({ over: g.top });
	}
}
/**
 * Third idea, after somebody heard "dice on a desk" in the first two: weight is
 * time. What is heavy touches longer, so it wakes less of the top, and it takes
 * longer to be over.
 */
export function boulder(b: Bench, g: Ground, k: number, r: Rng, o: Strike) {
	const { v } = o;
	const big = o.heavy ?? 1;
	const u = spread(k);
	const w = spread(k, 1);
	const z = spread(k, 2);
	const q = spread(k, 3);
	const right = o.hand === "right";
	const up = (right ? 1.16 : 1) / big ** 0.6;
	const c = 0.4 + 0.6 * g.crack;
	b.ground(0, lerp(50, 64, u) * up, 1.1 * v, {
		q: 2 + 0.8 * w,
		bent: 2.4,
		loose: 0.9,
		earth: 0.75,
	});
	// the mass of it: a dull, dense push of broken stone, quick at first and then
	// slower
	const long = (0.13 + 0.09 * z) * big ** 0.5;
	b.wash({
		at: 0,
		dur: long,
		lo: 85 * up,
		hi: (x) => lerp(1150, 330, Math.sqrt(x)) * lerp(0.8, 1.3, w),
		gain: (x) =>
			0.95 * v * (0.72 * Math.exp(-x * 9) + 0.28 * Math.exp(-x * 3)) * (1 - x),
		sharp: true,
	});
	b.strike(
		0,
		lump(r, lerp(96, 150, q) * up, { eta: 0.045, hold: 26 }, 13),
		0.42 * v,
		0.0016 + g.tc,
	);
	b.touch(0, 0.75 * v * c, 0.009, 240, 2300);
	b.touch(0, 0.34 * v * g.crack, 0.004, 1500, 5200);
	// it gives: pieces the size of a fist, then of a thumb
	const n = Math.round(16 + 16 * w);
	for (let i = 0; i < n; i++) {
		const x = r.next() ** 1.5;
		const a = pareto(r, 1.1) * (1 - 0.75 * x);
		const f =
			lerp(260, 1500, clamp(1 - a ** 0.35 + r.range(-0.2, 0.2), 0, 1)) * up;
		const t = x * (0.05 + 0.05 * q);
		b.strike(
			t,
			lump(r, f, { eta: 0.045, hold: 60 }, 4),
			1.1 * a * v * c,
			0.22 / f,
		);
		b.touch(t, 0.6 * a * v * g.crack, 0.004, f * 0.7, Math.min(4200, f * 3.5));
	}
	// it comes back down on its bed
	const at = 0.045 + 0.05 * spread(k, 4);
	const e = 0.3 + 0.3 * u;
	b.ground(at, 78 * up, 0.5 * v * e, { q: 1.4, bent: 1.8, earth: 0.9 });
	b.strike(
		at,
		lump(r, 170 * up, { eta: 0.05, hold: 40 }, 8),
		0.4 * v * e,
		0.002 + g.tc,
	);
	b.rubble(0.05, 0.3 + 0.16 * w, Math.round(4 + 6 * z), 0.42 * v * c, {
		f: [240, 1300],
		stuff: { eta: Math.max(0.028, g.of.eta), hold: 48 },
		first: 1.3,
		back: 0.4,
		wide: 0.4,
	});
	b.grit(0.01, 0.22, g.grit.per * 0.8, g.grit.g * 0.6 * v, {
		f: [g.grit.f[0] * 0.7, g.grit.f[1] * 0.75],
		tau: g.grit.tau,
		gain: fall(1.6),
	});
	g.own?.(b, r, 0.6 * v, k);
	b.mass(0.42, 0.06);
	if (g.top) {
		b.cut({ over: g.top });
	}
}
/**
 * Fourth: the same weight, but the ground under the block is hollow and answers
 * like a skin the size of a cart: what makes a stampede, or a hundred drums,
 * heavy at nine blows a second.
 */
export function hollow(b: Bench, g: Ground, k: number, r: Rng, o: Strike) {
	const { v } = o;
	const big = o.heavy ?? 1;
	const u = spread(k);
	const w = spread(k, 1);
	const z = spread(k, 2);
	const q = spread(k, 3);
	const right = o.hand === "right";
	const up = (right ? 1.18 : 1) / big ** 0.6;
	const c = 0.4 + 0.6 * g.crack;
	const f = lerp(74, 98, u) * up;
	b.ground(0, f, 1.25 * v, { q: 2.5 + w, bent: 2.6, loose: 0.85, earth: 0.6 });
	b.ground(0, f * 0.62, 0.55 * v, { q: 2, bent: 2.2, earth: 0.4 });
	for (const [m, a, t] of [
		[1.59, 0.34, 0.034],
		[2.14, 0.3, 0.028],
		[2.65, 0.24, 0.024],
		[3.5, 0.16, 0.026],
		[4.6, 0.1, 0.018],
	] as const) {
		b.ring(0, f * m * r.range(0.96, 1.05), a * v, t * r.range(0.8, 1.2));
	}
	const long = (0.2 + 0.1 * z) * big ** 0.5;
	b.wash({
		at: 0,
		dur: long,
		lo: 95 * up,
		hi: (x) => lerp(1900, 420, Math.sqrt(x)) * lerp(0.8, 1.25, w),
		gain: (x) =>
			0.8 * v * (0.7 * Math.exp(-x * 11) + 0.3 * Math.exp(-x * 3)) * (1 - x),
		sharp: true,
	});
	b.touch(0, 0.5 * v * c, 0.008, 700, 3000);
	b.touch(0, 0.8 * v * g.crack, 0.005, 1600, 7000);
	chalk(b, g, r, v, k);
	const n = Math.round(20 + 18 * w);
	for (let i = 0; i < n; i++) {
		const x = r.next() ** 1.4;
		const a = pareto(r, 1.1) * (1 - 0.75 * x);
		const fr =
			lerp(260, 1700, clamp(1 - a ** 0.35 + r.range(-0.2, 0.2), 0, 1)) * up;
		const t = x * (0.07 + 0.06 * q);
		b.strike(
			t,
			lump(r, fr, { eta: 0.045, hold: 60 }, 4),
			1.5 * a * v * c,
			0.16 / fr,
		);
		b.touch(
			t,
			1.2 * a * v * g.crack,
			0.004,
			fr * 0.7,
			Math.min(4200, fr * 3.5),
		);
	}
	b.rubble(0.05, 0.3 + 0.16 * w, Math.round(4 + 6 * z), 0.42 * v * c, {
		f: [230, 1300],
		stuff: { eta: Math.max(0.028, g.of.eta), hold: 48 },
		first: 1.2,
		back: 0.4,
		wide: 0.4,
	});
	g.own?.(b, r, 0.6 * v, k);
	b.scoop(400, 0.6, 0.8);
	b.mass(0.36, 0.05);
	if (g.top) {
		b.cut({ over: g.top });
	}
}
/**
 * Fifth, and it stays: a ruin. The ground takes the blow, low; the mass of the
 * block follows; then broken stone grinds under it and slides off, and none of
 * it rings.
 */
export function ruin(b: Bench, g: Ground, k: number, r: Rng, o: Strike) {
	const { v } = o;
	const big = o.heavy ?? 1;
	const u = spread(k);
	const w = spread(k, 1);
	const z = spread(k, 2);
	const q = spread(k, 3);
	const y = spread(k, 4);
	const right = o.hand === "right";
	const up = (right ? 1.14 : 1) / big ** 0.5;
	const c = 1.6 * g.crack * v;
	const hi = g.top ? Math.min(1, g.top / 4600) : 1;
	b.ground(0, lerp(50, 62, u) * up, 1.5 * v, {
		q: 2.6 + 1.2 * w,
		bent: 2.2,
		loose: 1,
		earth: 0.4,
	});
	b.ground(0, lerp(98, 132, z) * up, 1.15 * v, {
		q: 2,
		bent: 3.2,
		loose: 0.8,
		earth: 0.5,
	});
	const long = (0.15 + 0.1 * z) * big ** 0.5;
	b.wash({
		at: 0,
		dur: long,
		lo: 75 * up,
		hi: (x) => lerp(900, 260, Math.sqrt(x)) * lerp(0.8, 1.25, w),
		gain: (x) =>
			0.95 * v * (0.7 * Math.exp(-x * 9) + 0.3 * Math.exp(-x * 3)) * (1 - x),
		sharp: true,
	});
	b.wash({
		at: 0,
		dur: 0.02,
		lo: 400,
		hi: 2400 * hi,
		gain: (x) => 0.42 * c * (1 - x) ** 2,
		sharp: true,
	});
	b.wash({
		at: 0,
		dur: 0.007,
		lo: 1300,
		hi: 7500 * hi,
		gain: (x) => 0.7 * c * (1 - x) ** 2,
		sharp: true,
	});
	// the grinding: it stands up in a few thousandths of a second and is gone in
	// a tenth
	b.crunch(0, 0.09 + 0.07 * q, 0.85 * c, {
		size: [420, 3000 * hi],
		per: 1500,
		gain: hump(0.07, 1.8),
	});
	b.crunch(0.002, 0.16 + 0.12 * y, 1.1 * c, {
		size: [1500 * hi, 7000 * hi],
		per: 1500,
		gain: hump(0.05, 2),
	});
	// it settles, and what lay on it slides away
	const at = 0.05 + 0.05 * y;
	b.ground(at, 88 * up, 0.35 * v * (0.4 + u), {
		q: 1.4,
		bent: 1.6,
		earth: 0.9,
	});
	b.crunch(at, 0.05 + 0.04 * u, 0.5 * c * (0.4 + z), {
		size: [260, 1300],
		per: 500,
	});
	b.crunch(0.06, 0.32 + 0.16 * w, 0.62 * c, {
		size: [330, 5200 * hi],
		per: 130 + 170 * q,
		gain: hump(0.2, 1.3),
	});
	b.wash({
		at: 0.03,
		dur: 0.3 + 0.1 * z,
		lo: 1600 * hi,
		hi: 6000 * hi,
		gain: (x) => 0.055 * c * hump(0.15, 1.8)(x),
	});
	g.own?.(b, r, 0.5 * v, k);
	b.scoop(430, 0.35, 0.8);
	b.mass(0.3, 0.05);
	if (g.top) {
		b.cut({ over: g.top });
	}
}
/**
 * The lower half of `ruin`, for laying recorded stone on: the ground, the mass
 * of the block, and the first few thousandths of a second.
 */
export function thud(b: Bench, g: Ground, k: number, r: Rng, o: Strike) {
	const { v } = o;
	const big = o.heavy ?? 1;
	const u = spread(k);
	const w = spread(k, 1);
	const z = spread(k, 2);
	const up = (o.hand === "right" ? 1.14 : 1) / big ** 0.5;
	b.ground(0, lerp(50, 62, u) * up, 1.3 * v, {
		q: 2.6 + 1.2 * w,
		bent: 2.2,
		loose: 1,
		earth: 0.4,
	});
	b.ground(0, lerp(98, 132, z) * up, 1.1 * v, {
		q: 2,
		bent: 3,
		loose: 0.8,
		earth: 0.5,
	});
	b.wash({
		at: 0,
		dur: 0.15 + 0.1 * z,
		lo: 75 * up,
		hi: (x) => lerp(800, 240, Math.sqrt(x)),
		gain: (x) => 0.8 * v * Math.exp(-x * 7) * (1 - x),
		sharp: true,
	});
	b.wash({
		at: 0,
		dur: 0.006,
		lo: 700,
		hi: 5000,
		gain: (x) => 0.35 * g.crack * v * (1 - x) ** 2,
		sharp: true,
	});
	void r;
}
/**
 * Dry stone under a load: it is ground to powder where it bears, a rasp of a
 * tenth of a second made of a great many small breaks.
 */
function chalk(b: Bench, g: Ground, r: Rng, v: number, k: number) {
	const dur = 0.07 + 0.08 * spread(k, 4);
	let t = 0;
	while (t < dur) {
		const u = t / dur;
		const e = pareto(r, 1.05) * (1 - u) ** 1.2 * g.crack * v;
		const f = r.range(1500, 4200);
		b.touch(t, 4.2 * e, 0.0028, f * 0.6, f * 2, 0);
		t += 0.0011 * r.range(0.3, 1.7) * (1 + 2 * u);
	}
}
export const roads = GROUNDS;

for (const [id, g] of Object.entries(GROUNDS)) {
	for (const hand of ["left", "right"] as const) {
		page(`key ${id} ${hand}`, {
			n: 10,
			s: 0.42,
			want: id === "nursery" ? -6 : hand === "left" ? 0 : -0.5,
			win: 0.05,
			what: `a letter: ${g.what}; ${hand === "left" ? "a large block" : "a smaller, harder one"}`,
			draw: (b, k, r) => ruin(b, g, k, r, { v: 1, hand }),
		});
	}
	page(`key ${id} first`, {
		n: 8,
		s: 0.8,
		want: id === "nursery" ? -2 : 4,
		win: 0.05,
		deep: true,
		what: `the first letter of a word: twice the weight on ${g.what}`,
		draw: (b, k, r) => {
			b.ground(0, 52 + 9 * spread(k), 0.9, { q: 1.7, bent: 1.8, earth: 0.3 });
			ruin(b, g, k, r, { v: 1, hand: "both", heavy: 1.22 });
			if (g.crack > 0.4) {
				b.rubble(0.05, 0.22, 3, 0.26, {
					f: [900, 3000],
					stuff: g.of,
					back: 0.42,
				});
			}
		},
	});
	page(`key ${id} space`, {
		n: 8,
		s: 0.5,
		want: id === "nursery" ? -7 : -1,
		win: 0.05,
		what: `the gap: down on the next block, the edge of the last one gives (${g.what})`,
		draw: (b, k, r) => {
			const x = spread(k);
			b.strike(
				0,
				slab(
					lerp(g.body[0], g.body[1], 0.4 * x) * 0.92,
					g.bed,
					0.06 + 0.1 * x,
					0.5,
					{ n: 4, rng: r },
				).filter(([q]) => q < 300),
				1.1,
				0.0016 + g.tc,
			);
			b.touch(0, 1.9 * g.crack, 0.004, 900, 3600);
			b.air(0.004, 0.08, 170 + 40 * x, 0.35, { peak: 0.15 });
			const at = 0.03 + 0.03 * spread(k, 1);
			b.scrape(
				at,
				0.05 + 0.05 * spread(k, 2),
				0.13 * g.crack,
				lump(r, lerp(g.at[0], g.at[1], 0.3), { eta: 0.03, hold: 200 }, 4),
				(u) => 1 - 0.6 * u,
				{ per: 700, gain: fall(1.2) },
			);
			runoff(b, g, r, 1.2, k);
			g.own?.(b, r, 0.7, k + 3);
			if (g.top) {
				b.cut({ over: g.top });
			}
		},
	});
	page(`key ${id} clean`, {
		n: 8,
		s: 0.3,
		want: -11,
		win: 0.05,
		what: `only what flies off: ${g.what}`,
		draw: (b, k, r) => {
			const c = clamp(g.crack, 0.25, 1);
			for (let i = 0; i < 3 + (k % 3); i++) {
				b.touch(
					i ? 0.018 * r.next() : 0,
					0.8 * c * r.range(0.4, 1),
					0.0025,
					1300,
					5200,
				);
			}
			b.grit(0, 0.12 + 0.1 * spread(k, 1), 190, 0.6, {
				f: g.grit.f,
				tau: g.grit.tau,
				gain: fall(1.4),
			});
			if (g.top) {
				b.cut({ over: g.top });
			}
		},
	});
	page(`key ${id} wrong`, {
		n: 5,
		s: 0.24,
		want: id === "nursery" ? -5 : 0,
		win: 0.05,
		what: "it doesn't give: a dead block, and the hand slides off it",
		draw: (b, k, r) => {
			const f = lerp(74, 92, spread(k));
			b.strike(
				0,
				[
					[f, 1, 0.016],
					[f * 1.62, 0.8, 0.011],
					[f * 2.31, 0.45, 0.008],
				],
				1.2,
				0.003,
			);
			b.touch(0, 0.5, 0.01, 200, 760);
			b.scrape(
				0.012,
				0.07,
				0.35,
				[
					[520, 1, 0.003],
					[940, 0.6, 0.002],
				],
				fall(1),
				{ per: 500, gain: fall(1.4) },
			);
			b.cut({ over: g.top ?? 1500 });
			void r;
		},
	});
	page(`key ${id} last`, {
		n: 5,
		s: 1.3,
		want: id === "nursery" ? 0 : 8,
		win: 0.05,
		deep: true,
		what: `the block breaks: ${g.what}`,
		draw: (b, k, r) => {
			ruin(b, g, k, r, { v: 1.1, hand: "both", heavy: 1.35 });
			b.ground(0, 46 + 6 * spread(k), 1.1, { q: 2, bent: 2.2, earth: 0.4 });
			if (g.crack < 0.2) {
				b.cut({ over: 900 });
				return;
			}
			const top = g.top ?? 9000;
			b.crack(0.003, 0.8, {
				f: [Math.max(900, g.at[0] * 0.8), g.at[1] * 1.3],
				stuff: {
					eta: Math.max(0.012, g.of.eta),
					hold: Math.max(40, g.of.hold),
				},
				n: 20,
				dur: 0.3,
			});
			b.rubble(0.09, 0.6, 12, 0.5, { f: [950, 3600], stuff: g.of, first: 1.3 });
			b.dust(0.05, 0.9, 0.22);
			if (g.top) {
				b.cut({ over: top });
			}
		},
	});
}

// ---- the other two hands: the same in every place, for whoever would rather
// not run on a road
const HANDS: Record<
	string,
	{
		want: number;
		what: string;
		draw(b: Bench, k: number, r: Rng, heavy: number): void;
	}
> = {
	iron: {
		want: 0,
		what: "a heavy iron block set down on another: short, dead, no note",
		draw: (b, k, r, heavy) => {
			const z = spread(k);
			const w = spread(k, 1);
			b.ground(0, 74 / heavy, 0.7, { q: 1.6, bent: 1.8 });
			b.strike(
				0,
				crash(r, (150 + 90 * z) / heavy, {
					n: 60,
					tau: 0.03 + 0.012 * w,
					top: 4600,
					tilt: 0.6,
				}),
				0.16,
				0.0004,
			);
			b.crunch(0, 0.06, 0.9, { size: [320, 3800], per: 1600, gain: fall(1.8) });
			b.touch(0, 0.5, 0.004, 900, 5000);
			b.strike(
				0.03 + 0.04 * w,
				crash(r, 210 + 120 * z, { n: 24, tau: 0.02, top: 3000 }),
				0.06,
				0.0006,
			);
			b.mass(0.2, 0.05);
		},
	},
	soft: {
		want: -7,
		what: "a fingertip on a thick book: quiet, low, no edge",
		draw: (b, k, r, heavy) => {
			const z = spread(k);
			b.ground(0, (92 + 26 * z) / heavy, 0.7, {
				q: 1.1,
				bent: 1.2,
				earth: 0.7,
			});
			b.wash({
				at: 0,
				dur: 0.05 + 0.03 * z,
				lo: 120,
				hi: 620,
				gain: fall(2),
				sharp: true,
			});
			b.crunch(0.004, 0.05, 0.14, { size: [300, 1100], per: 500 });
			b.cut({ over: 1100 });
			void r;
		},
	},
};
for (const [id, h] of Object.entries(HANDS)) {
	for (const [name, n, heavy, up] of [
		["left", 8, 1, 0],
		["right", 8, 0.86, 0],
		["first", 5, 1.3, 3],
		["space", 5, 1.12, -1.5],
	] as const) {
		page(`hand ${id} ${name}`, {
			n,
			s: 0.45,
			want: h.want + up,
			win: 0.05,
			what: `${name === "space" ? "the gap" : name === "first" ? "the first letter of a word" : `a letter of the ${name} hand`}: ${h.what}`,
			draw: (b, k, r) => h.draw(b, k + (name === "right" ? 11 : 0), r, heavy),
		});
	}
}
