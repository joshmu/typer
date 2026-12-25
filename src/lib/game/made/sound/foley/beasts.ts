// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The twenty-four, as they are made: what is heard of them standing there
 * (`near`), when they strike (`act`), and as one goes by (`pass`). None of them
 * is a voice actor. The large ones are ground, joints and air first, and only
 * then a throat.
 */
import { page, spread } from "./book";
import {
	type Bench,
	type Body,
	bar,
	bell,
	crash,
	fall,
	hump,
	lerp,
	lump,
	type Rng,
	STUFF,
	slab,
	wander,
} from "./matter";
import { rattle } from "./steps";

type Three = (b: Bench, k: number, r: Rng) => void;
interface Beast {
	/** Kilograms, near enough: 0 to 1. */
	heavy: number;
	/** What it is made of. */
	of: string;
	near: Three;
	act: Three;
	pass: Three;
	/** Its voice, all of it. */
	roar?: Three;
	act_: string;
	s?: number;
}
// ---- limbs
/** Iron that has been left out. */
const plate = (r: Rng, f: number, n = 14, long = 0.35): Body =>
	crash(r, f, {
		n: Math.round(12 + n * 2.6),
		tau: long * 1.3,
		top: Math.min(7500, f * 34),
		tilt: 0.45,
	});
const clang = (
	b: Bench,
	r: Rng,
	at: number,
	f: number,
	g: number,
	p = 0,
	long = 0.35,
) => {
	b.strike(at, plate(r, f, 14, long), g * 0.32, 0.00015, p);
	b.crunch(at, 0.07, g * 0.4, {
		size: [f * 2, Math.min(5200, f * 20)],
		per: 1300,
		pan: p,
		wide: 0.2,
	});
	b.touch(at, g * 0.7, 0.005, 800, 7500, p);
};
const knock = (b: Bench, r: Rng, at: number, f: number, g: number, p = 0) => {
	b.strike(at, bar(r, f, STUFF.dry, 6, 0.05), g * 0.8, 0.0004, p);
	b.touch(at, g * 0.5, 0.005, 400, 4200, p);
};
const tile = (b: Bench, r: Rng, at: number, g: number, p = 0) => {
	b.strike(
		at,
		slab(r.range(620, 1350), STUFF.tile, r.next(), r.next(), { n: 7, rng: r }),
		g * 0.6,
		0.0001,
		p,
	);
	b.touch(at, g * 0.4, 0.003, 900, 7000, p);
};
const timber = (
	b: Bench,
	r: Rng,
	at: number,
	dur: number,
	f: number,
	g: number,
	from: number,
	to: number,
	p = 0,
) =>
	b.creak(
		at,
		dur,
		g,
		bar(r, f, { eta: 0.016, hold: 12 }, 7, 0.05),
		(u) => lerp(from, to, u) * (1 + 0.25 * Math.sin(u * 11)),
		{ gain: hump(0.4, 1.1), loose: 0.5, pan: p, soft: 0.0005 },
	);
/**
 * A foot of about this many kilograms, 0 to 1, with something hard at the end
 * of it.
 */
const foot = (
	b: Bench,
	r: Rng,
	at: number,
	w: number,
	g: number,
	claw = 1,
	p = 0,
) => {
	b.ground(at, lerp(120, 50, w), g, {
		q: 1.4 + w,
		bent: 2,
		earth: 0.6,
		pan: p,
	});
	b.touch(at, g * 0.55, 0.008 + 0.02 * w, 200, 2400, p);
	if (claw) {
		for (let i = 0; i < 3; i++) {
			b.strike(
				at + 0.004 + 0.016 * r.next(),
				lump(r, r.range(900, 1900) * (1.2 - 0.7 * w), STUFF.bone, 3),
				0.2 * g * claw,
				0.00015,
				p,
			);
		}
	}
	if (w > 0.4) {
		b.rubble(at + 0.05, 0.3, 4, 0.22 * g, {
			f: [500, 2800],
			stuff: STUFF.concrete,
			pan: p,
			wide: 0.3,
		});
	}
};
/** Air in and out, with the size of the chest. */
const breath = (
	b: Bench,
	at: number,
	dur: number,
	m: number,
	g: number,
	o: { f?: number; out?: boolean; rough?: number; voice?: number } = {},
) => {
	const f = o.f ?? 40;
	b.throat(at, dur, g, {
		f: (u) => f * (o.out === false ? 0.9 + 0.3 * u : 1.15 - 0.35 * u),
		m,
		open: (u) => 0.2 + 0.35 * Math.sin(Math.PI * u),
		gain: hump(o.out === false ? 0.6 : 0.25, 1.4),
		breath: 1.6 / (0.25 + (o.voice ?? 0.6)),
		rough: o.rough ?? 0.8,
		dirt: 0.15,
	});
};
const ROCK: Body = [
	[210, 1, 0.012],
	[420, 0.7, 0.008],
	[900, 0.5, 0.004],
	[1900, 0.3, 0.002],
];

export const BEASTS: Record<string, Beast> = {
	demon: {
		heavy: 1,
		of: "hide like bark, a mask of bone, rope as thick as a man, candles",
		act_: "the hand comes down flat, the fingers after it, and drags",
		s: 2.8,
		near: (b, k, r) => {
			const z = spread(k);
			breath(b, 0.05, 1.5, 1.35, 0.9, { f: 34 + 5 * z, voice: 0.7 });
			breath(b, 1.75, 1.3, 1.1, 0.45, { f: 30, out: false, voice: 0.2 });
			timber(b, r, 0.5, 0.9, 92, 0.32, 30, 14, 0.2);
			b.scrape(1.1, 0.8, 0.3, ROCK, hump(0.5), { per: 700 });
			b.ground(1.5, 48, 0.5, { q: 2, earth: 0.8 });
			for (let i = 0; i < 5; i++) {
				b.touch(0.2 + 2.6 * r.next(), 0.05, 0.002, 1200, 7000, 0.3);
			}
		},
		act: (b, k, r) => {
			const z = spread(k);
			b.ground(0, 41 + 4 * z, 1.5, { q: 4, bent: 2.8, loose: 1.1, earth: 0.8 });
			b.ground(0, 84, 0.7, { q: 1.6, bent: 2.4 });
			b.touch(0, 1.3, 0.06, 130, 2300);
			b.crack(0, 0.6, {
				f: [180, 2400],
				stuff: STUFF.concrete,
				n: 20,
				dur: 0.35,
			});
			for (let i = 0; i < 4; i++) {
				const t = 0.05 + i * (0.03 + 0.02 * z) * r.range(0.8, 1.2);
				b.ground(t, 78 - i * 5, 0.5, { q: 1.4, bent: 2.4 });
				b.strike(t, bar(r, 420 + 90 * i, STUFF.horn, 5), 0.4, 0.0003);
				b.touch(t, 0.5, 0.006, 500, 4500);
			}
			b.scrape(0.42, 0.75, 0.42, ROCK, hump(0.25), {
				per: 1300,
				gain: hump(0.2, 1.2),
			});
			rattle(b, r, 0.12, 0.6, 7, 0.32, 1);
			b.rubble(0.3, 1.2, 16, 0.4, { f: [380, 3000], stuff: STUFF.concrete });
			b.dust(0.15, 2, 0.2);
		},
		pass: (b, k, r) => {
			const z = spread(k);
			b.air(0, 1.6, 95, 0.9, { peak: 0.45, to: 0.8 });
			breath(b, 0.15, 1.2, 1.2, 0.7, { f: 37 + 5 * z });
			b.scrape(0.2, 1.1, 0.35, ROCK, hump(0.45), { per: 800 });
			timber(b, r, 0.35, 0.8, 104, 0.3, 40, 18);
			b.ground(0.6, 45, 0.9, { q: 2.4, bent: 2.2, earth: 0.8 });
		},
	},
	scarecrow: {
		heavy: 0.25,
		of: "straw, a post, coats, and a scythe for a hand",
		act_: "the blade comes round and bites the road",
		near: (b, k, r) => {
			const z = spread(k);
			timber(b, r, 0.1, 1.1, 165 + 40 * z, 0.5, 14, 26);
			timber(b, r, 1.6, 0.8, 190, 0.35, 24, 11);
			const w = wander(r, 9);
			b.wash({
				at: 0,
				dur: 2.6,
				lo: 1700,
				hi: 6200,
				gain: (u) => 0.4 * hump(0.4, 1)(u) * w(u) ** 2 * 2,
			});
			b.grit(0, 2.6, 130, 0.55, {
				f: [1500, 6500],
				gain: (u) => w(u) ** 1.5 * hump(0.4, 1)(u),
			});
			b.strike(
				1.25,
				slab(860, STUFF.steel, 0.2, z, { n: 9, rng: r }).map(([f, a, t]) => [
					f,
					a / (1 + f / 3000),
					Math.min(0.22, t),
				]),
				0.14,
				0.0001,
			);
		},
		act: (b, k, r) => {
			const z = spread(k);
			const at = 0;
			b.wash({
				at: 0.12,
				dur: 0.3,
				lo: (u) => 300 + 900 * hump(0.7)(u),
				hi: (u) => 1500 + 5000 * hump(0.7)(u),
				gain: (u) => 0.4 * hump(0.4, 1)(u),
			});
			b.touch(at, 1.4, 0.005, 800, 9500);
			b.strike(
				at,
				slab(640 + 160 * z, STUFF.steel, 0.12, 0.3 + 0.4 * z, {
					n: 14,
					rng: r,
					long: 3.2,
				}).map(([f, a, t]) => [f, a / (1 + f / 3500), Math.min(0.3, t)]),
				0.75,
				0.00006,
			);
			b.ground(at, 78, 0.8, { q: 1.6, bent: 2.4 });
			b.crack(at, 0.6, {
				f: [600, 3000],
				stuff: STUFF.concrete,
				n: 10,
				dur: 0.15,
			});
			b.scrape(
				at + 0.05,
				0.4,
				0.3,
				[
					[1900, 0.6, 0.02],
					[820, 1, 0.012],
					[3100, 0.3, 0.014],
				],
				fall(1),
				{ per: 1900 },
			);
			b.grit(0.02, 0.9, 260, 0.5, { f: [1500, 6500], gain: hump(0.2, 1.4) });
			knock(b, r, at + 0.12, 230, 0.4);
		},
		pass: (b, k, r) => {
			b.air(0, 1.1, 300, 0.7, { peak: 0.45, to: 0.7 });
			b.grit(0, 1.2, 320, 0.7, { f: [1400, 6500], gain: hump(0.45, 1.3) });
			b.wash({
				at: 0,
				dur: 1.2,
				lo: 1500,
				hi: 6000,
				gain: (u) => 0.4 * hump(0.45, 1.6)(u),
			});
			timber(b, r, 0.2, 0.6, 180, 0.5, 40, 20);
			b.flap(0.35 + 0.1 * spread(k), 0.6, 1);
		},
	},
	slime: {
		heavy: 0.3,
		of: "slime, and in it the swords and helmets of people",
		act_: "an arm of it slaps down with a dead man's sword in it",
		near: (b, k, r) => {
			b.gloop(0, 2.5, 26, 0.6, [4, 20], 0, 0.3);
			b.wash({
				at: 0.2,
				dur: 2,
				lo: 160,
				hi: (u) => 500 + 500 * Math.sin(u * 17) ** 2,
				gain: (u) =>
					0.35 * hump(0.5, 1)(u) * (0.4 + 0.6 * Math.sin(u * 17) ** 2),
			});
			for (let i = 0; i < 3; i++) {
				b.strike(
					0.4 + 0.7 * i + 0.3 * r.next(),
					plate(r, 420 + 200 * spread(k, i), 8, 0.05),
					0.18,
					0.0009,
				);
			}
		},
		act: (b, k, r) => {
			const z = spread(k);
			b.ground(0, 74, 0.9, { q: 1.8, bent: 2, earth: 1 });
			b.splash(0, 0.55, 1, { wide: 0.2, dur: 0.5 });
			b.wash({
				at: 0,
				dur: 0.06,
				lo: 200,
				hi: 2600,
				gain: (u) => 1.3 * fall(2)(u),
				sharp: true,
			});
			b.gloop(0.05, 0.9, 20, 0.7, [4, 20]);
			clang(b, r, 0.03, 480 + 200 * z, 0.4, 0, 0.12);
			clang(b, r, 0.19, 700, 0.22, 0, 0.1);
			b.wash({
				at: 0.15,
				dur: 0.55,
				lo: 300,
				hi: (u) => lerp(2400, 700, u),
				gain: (u) =>
					0.5 * hump(0.2, 1.4)(u) * (0.5 + 0.5 * Math.sin(u * 60) ** 2),
			});
		},
		pass: (b, k, r) => {
			b.wash({
				at: 0,
				dur: 1.3,
				lo: 220,
				hi: (u) => 700 + 1500 * hump(0.45)(u),
				gain: (u) =>
					0.9 *
					hump(0.45, 1.4)(u) *
					(0.5 + 0.5 * Math.sin(u * 45 + spread(k) * 6) ** 2),
			});
			b.gloop(0.1, 1.1, 24, 0.55, [3, 15]);
			clang(b, r, 0.5, 600, 0.15, 0, 0.06);
		},
	},
	harpy: {
		heavy: 0.3,
		of: "feathers like saw blades on bone",
		act_: "three cuts with a wing, and it screams through its nose",
		near: (b, k, r) => {
			for (let i = 0; i < 3; i++) {
				const t = 0.15 + i * 0.75 + 0.2 * r.next();
				b.flap(t, 0.8, 1);
				for (let j = 0; j < 9; j++) {
					b.strike(
						t + 0.02 + 0.012 * j,
						slab(r.range(1300, 2300), STUFF.steel, r.next(), 0.3, {
							n: 4,
							rng: r,
							long: 4,
						}).map(([f, a, q]) => [f, a, Math.min(q, 0.03)]),
						0.12,
						0.00005,
					);
				}
			}
			b.throat(1, 0.7, 0.3, {
				f: (u) => 190 + 30 * Math.sin(u * 30),
				m: 0.13,
				open: () => 0.3,
				rough: 1,
				breath: 1.1,
				gain: hump(0.4),
			});
			b.strike(2.2, bar(r, 900 + 200 * spread(k), STUFF.bone, 4), 0.3, 0.0001);
		},
		act: (b, k, r) => {
			const z = spread(k);
			for (let i = 0; i < 3; i++) {
				const t = i * (0.1 + 0.03 * z);
				b.wash({
					at: t,
					dur: 0.11,
					lo: (u) => lerp(1500, 400, u),
					hi: (u) => lerp(7500, 2400, u),
					gain: (u) => (1.25 - 0.2 * i) * fall(1.3)(u),
					sharp: true,
				});
				b.strike(
					t,
					slab(r.range(1100, 1500), STUFF.steel, 0.2, r.next(), {
						n: 8,
						rng: r,
						long: 4,
					}).map(([f, a, q]) => [f, a / (1 + f / 3500), Math.min(q, 0.09)]),
					0.4,
					0.00005,
				);
				b.ground(t, 105, 0.45, { q: 1.2 });
			}
			b.throat(0.3, 0.75, 0.42, {
				f: (u) =>
					(430 + 60 * z) * (1 + 0.45 * hump(0.25, 1.2)(u)) +
					24 * Math.sin(u * 95),
				m: 0.115,
				open: (u) => 1 - 0.5 * u,
				rough: 0.9,
				breath: 0.9,
				dirt: 0.7,
				gain: hump(0.12, 1.1),
			});
		},
		pass: (b, k, r) => {
			for (let i = 0; i < 4; i++) {
				const t = 0.05 + 0.24 * i;
				const e = hump(0.5, 1)(t / 1.1);
				b.flap(t, 0.9 * e + 0.2, 1.1);
				b.grit(t, 0.16, 160, 0.3 * e, { f: [2300, 6500], tau: 0.004 });
			}
			b.wash({
				at: 0,
				dur: 1.15,
				lo: 1200,
				hi: 5200,
				gain: (u) => 0.35 * hump(0.5, 1.8)(u),
			});
			void r;
			void k;
		},
	},
	boar: {
		heavy: 0.7,
		of: "bristle, a fence it never got rid of, and a bell on a tusk",
		act_: "the whole weight behind the tusks, through somebody's gate, and the hooves after it",
		near: (b, k, r) => {
			const z = spread(k);
			b.throat(0.05, 0.5, 0.9, {
				f: (u) => 66 + 14 * z - 18 * u,
				m: 0.62,
				open: (u) => 0.5 - 0.3 * u,
				rough: 1,
				breath: 1.1,
				dirt: 0.5,
			});
			b.throat(0.75, 0.3, 0.6, {
				f: () => 88,
				m: 0.5,
				open: () => 0.25,
				rough: 1,
				breath: 1.6,
				dirt: 0.3,
			});
			b.throat(1.6, 0.9, 0.7, {
				f: (u) => 54 - 10 * u,
				m: 0.7,
				open: (u) => 0.4 * u,
				rough: 1,
				breath: 1.2,
				dirt: 0.4,
			});
			for (let i = 0; i < 6; i++) {
				knock(b, r, 0.3 + 2 * r.next(), r.range(330, 620), 0.25);
			}
			foot(b, r, 1.25, 0.6, 0.6, 0.6);
			b.strike(1.3, bell(r, 610, 0.13), 0.14, 0.0002);
			b.scrape(1.35, 0.5, 0.25, ROCK, fall(1), { per: 700 });
		},
		act: (b, k, r) => {
			const z = spread(k);
			const at = 0;
			b.touch(0, 1.2, 0.012, 250, 5200);
			foot(b, r, 0.13 + 0.03 * z, 0.8, 0.9, 0.8);
			foot(b, r, 0.27 + 0.05 * z, 0.75, 0.8, 0.8);
			b.ground(at, 52, 1.3, { q: 3, bent: 2.8, earth: 0.7 });
			b.crack(at, 1, { f: [300, 2800], stuff: STUFF.dry, n: 26, dur: 0.35 });
			for (let i = 0; i < 7; i++) {
				knock(
					b,
					r,
					at + 0.02 + 0.5 * r.next() ** 1.6,
					r.range(240, 640),
					0.55 * (1 - i * 0.08),
				);
			}
			b.throat(0.03, 0.85, 0.45, {
				f: (u) => 84 + 30 * hump(0.4)(u),
				m: 0.6,
				open: (u) => 0.3 + 0.6 * hump(0.4)(u),
				rough: 1,
				breath: 0.8,
				dirt: 0.9,
			});
			b.strike(at, bell(r, 590, 0.2), 0.22, 0.0002);
			b.rubble(at + 0.1, 0.8, 8, 0.4, { f: [420, 2400], stuff: STUFF.dry });
		},
		pass: (b, k, r) => {
			const step = 0.15 + 0.02 * spread(k);
			for (let i = 0; i < 8; i++) {
				const t = 0.05 + step * i + (i % 2 ? -0.04 : 0);
				const e = 0.3 + hump(0.5, 1)(t / 1.4);
				foot(b, r, t, 0.6, 0.7 * e, 0.5);
				if (i % 2) {
					knock(b, r, t + 0.05, r.range(330, 600), 0.4 * e);
				}
				if (i % 3 === 0) {
					b.strike(t + 0.03, bell(r, 600, 0.1), 0.13 * e, 0.0002);
				}
			}
			b.throat(0.45, 0.4, 0.5, {
				f: () => 78,
				m: 0.6,
				open: () => 0.4,
				rough: 1,
				breath: 1,
				dirt: 0.5,
			});
			b.air(0, 1.4, 160, 0.4, { peak: 0.5 });
		},
	},
	mech: {
		heavy: 0.95,
		of: "rust and iron, a chimney, a factory that got up",
		act_: "the hammer, the ground, and the steam let out after it",
		s: 2.8,
		near: (b, k, r) => {
			const z = spread(k);
			b.creak(0, 2.9, 0.6, plate(r, 64 + 8 * z, 16, 0.2), () => 8.5 + 2 * z, {
				gain: hump(0.35, 0.9),
				loose: 0.12,
				soft: 0.002,
			});
			b.wash({
				at: 0,
				dur: 2.9,
				lo: 40,
				hi: 190,
				gain: (u) =>
					0.55 *
					hump(0.35, 0.9)(u) *
					(0.55 + 0.45 * Math.sin(u * 2.9 * 6.283 * (8.5 + 2 * z))),
			});
			b.wash({
				at: 0.9,
				dur: 0.6,
				lo: 900,
				hi: 6500,
				gain: (u) => 0.42 * hump(0.08, 1.6)(u),
			});
			clang(b, r, 0.85, 240, 0.4);
			for (let i = 0; i < 14; i++) {
				b.strike(1.7 + 0.055 * i, plate(r, 520, 6, 0.04), 0.16, 0.0001);
			}
			clang(b, r, 2.5, 170, 0.35);
		},
		act: (b, k, r) => {
			const z = spread(k);
			b.ground(0, 46 + 4 * z, 1.5, { q: 3.6, bent: 3, earth: 0.7 });
			b.ground(0, 95, 0.7, { q: 1.6, bent: 2.6 });
			b.touch(0, 1.3, 0.03, 180, 5200);
			clang(b, r, 0, 72 + 10 * z, 1.4, 0, 0.6);
			clang(b, r, 0.012, 133, 1, 0, 0.45);
			clang(b, r, 0.09 + 0.03 * z, 210, 0.6, 0, 0.3);
			b.crack(0, 0.6, {
				f: [220, 2600],
				stuff: STUFF.concrete,
				n: 18,
				dur: 0.3,
			});
			b.wash({
				at: 0.24,
				dur: 1.2,
				lo: (u) => lerp(1200, 500, u),
				hi: (u) => lerp(8000, 2400, u),
				gain: (u) => 0.55 * hump(0.05, 1.7)(u),
			});
			rattle(b, r, 0.1, 0.55, 6, 0.32, 1);
			for (let i = 0; i < 9; i++) {
				b.strike(1 + 0.06 * i, plate(r, 480, 6, 0.05), 0.2, 0.0001);
			}
			clang(b, r, 1.62, 190, 0.4);
			b.rubble(0.25, 1.1, 10, 0.32, { f: [420, 3000], stuff: STUFF.concrete });
		},
		pass: (b, k, r) => {
			const z = spread(k);
			b.air(0, 1.7, 100, 0.7, { peak: 0.45 });
			for (let i = 0; i < 3; i++) {
				const t = 0.12 + 0.5 * i;
				const e = [0.7, 1, 0.6][i];
				b.ground(t, 50, e, { q: 2.6, bent: 2.6, earth: 0.7 });
				clang(b, r, t, 105 + 40 * r.next(), 0.8 * e, 0, 0.3);
				b.wash({
					at: t + 0.1,
					dur: 0.3,
					lo: 900,
					hi: 6000,
					gain: (u) => 0.35 * e * hump(0.1, 1.6)(u),
				});
				clang(b, r, t + 0.22, 260 + 90 * z, 0.35 * e, 0, 0.12);
			}
			b.creak(0.05, 1.5, 0.3, plate(r, 150, 12, 0.12), () => 22, {
				gain: hump(0.45, 1.2),
				loose: 0.2,
			});
		},
	},
	dragon: {
		heavy: 1,
		of: "a hillside of scales with a town on it, and a furnace in it",
		act_: "the jaw opens and the fire comes out of a chest as long as a street",
		s: 3.3,
		near: (b, k, r) => {
			const z = spread(k);
			breath(b, 0.05, 1.9, 1.7, 0.85, { f: 31 + 4 * z, voice: 0.8 });
			b.fire(0.2, 2.4, 0.5, { size: 3, crackle: 0.5, gain: hump(0.4, 1.2) });
			for (let i = 0; i < 26; i++) {
				const t = 0.3 + 2.2 * r.next();
				b.strike(
					t,
					slab(r.range(240, 620), STUFF.stone, r.next(), r.next(), {
						n: 7,
						rng: r,
					}),
					0.22,
					0.0004,
				);
			}
			b.ground(1.5, 46, 0.5, { q: 2.4 });
			b.rubble(1.6, 0.9, 6, 0.28, { f: [350, 2200], stuff: STUFF.stone });
		},
		act: (b, k, r) => {
			const z = spread(k);
			b.ground(0, 44, 1.2, { q: 3.4, bent: 2.6, earth: 0.7 });
			b.touch(0, 1.1, 0.02, 200, 4600);
			for (let i = 0; i < 6; i++) {
				b.strike(
					0.012 * i * r.range(0.5, 1.5),
					bar(r, r.range(170, 420), STUFF.horn, 6),
					0.45,
					0.0003,
				);
			}
			b.throat(0.05, 2, 0.6, {
				f: (u) => 58 + 30 * hump(0.35, 1.1)(u) + 6 * z,
				m: 1,
				open: (u) => 0.25 + 0.75 * hump(0.4, 1)(u),
				rough: 0.95,
				breath: 0.9,
				dirt: 0.9,
				gain: hump(0.14, 1.2),
			});
			b.wash({
				at: 0.28,
				dur: 1.9,
				lo: 60,
				hi: (u) => 500 + 2600 * hump(0.2, 1.4)(u),
				gain: (u) => 1 * hump(0.12, 1.4)(u),
			});
			b.fire(0.25, 2.7, 0.95, { size: 2.6, crackle: 2, gain: hump(0.1, 1.4) });
			for (let i = 0; i < 16; i++) {
				b.strike(
					0.05 + 1.5 * r.next(),
					slab(r.range(240, 640), STUFF.stone, r.next(), r.next(), {
						n: 6,
						rng: r,
					}),
					0.26,
					0.0004,
				);
			}
			b.rubble(0.6, 1.6, 12, 0.32, { f: [300, 2400], stuff: STUFF.stone });
		},
		pass: (b, k, r) => {
			const z = spread(k);
			for (const [t, e] of [
				[0.12, 0.8],
				[0.85 + 0.1 * z, 1],
			]) {
				b.flap(t, 1.5 * e, 7);
				b.ground(t + 0.05, 47, 0.7 * e, { q: 1.8, bent: 1.6, earth: 1 });
			}
			b.air(0, 1.9, 90, 0.9, { peak: 0.5 });
			for (let i = 0; i < 30; i++) {
				const t = 1.8 * r.next();
				b.strike(
					t,
					slab(r.range(260, 700), STUFF.stone, r.next(), r.next(), {
						n: 6,
						rng: r,
					}),
					0.3 * hump(0.5, 1)(t / 1.8),
					0.0003,
				);
			}
		},
	},
	lantern: {
		heavy: 0.2,
		of: "a cast-iron cage on a chain, with a fire kept in it",
		act_: "the lid bangs up and the fire leans out",
		near: (b, k, r) => {
			b.fire(0, 2.4, 0.75, { size: 0.9, crackle: 0.8, gain: hump(0.4, 1) });
			b.creak(
				0.3,
				0.5,
				0.3,
				plate(r, 390 + 120 * spread(k), 9, 0.06),
				(u) => 26 + 20 * u,
				{ loose: 0.4 },
			);
			b.chain(1.1, 0.7, 7, 0.3, { f: [900, 2100] });
			b.creak(1.7, 0.5, 0.25, plate(r, 430, 9, 0.06), (u) => 40 - 20 * u, {
				loose: 0.4,
			});
		},
		act: (b, k, r) => {
			const z = spread(k);
			clang(b, r, 0, 330 + 80 * z, 1, 0, 0.26);
			b.ground(0, 92, 0.5, { q: 1.4 });
			b.wash({
				at: 0.02,
				dur: 0.5,
				lo: 90,
				hi: (u) => 500 + 1900 * hump(0.2, 1.3)(u),
				gain: (u) => 1 * hump(0.14, 1.6)(u),
			});
			b.fire(0.01, 1, 0.9, { size: 1.1, crackle: 2, gain: hump(0.1, 1.5) });
			clang(b, r, 0.52 + 0.08 * z, 410, 0.5, 0, 0.14);
			b.chain(0.1, 0.6, 9, 0.3, { f: [900, 2300] });
		},
		pass: (b, k, r) => {
			b.air(0, 1, 260, 0.5, { peak: 0.45 });
			b.fire(0, 1.1, 0.9, { size: 1, crackle: 1.2, gain: hump(0.45, 1.5) });
			b.chain(0.15, 0.7, 12, 0.5, { f: [800, 2100] });
			clang(b, r, 0.4 + 0.1 * spread(k), 380, 0.3, 0, 0.1);
		},
	},
	spider: {
		heavy: 0.35,
		of: "a power line that walks: steel struts, porcelain, live wire",
		act_: "four legs through the road, and what was in the wires goes to earth",
		near: (b, k, r) => {
			for (let i = 0; i < 9; i++) {
				const t = 0.1 + 0.26 * i * r.range(0.9, 1.1);
				b.strike(
					t,
					slab(r.range(520, 900), STUFF.steel, 0.1, r.next(), {
						n: 7,
						rng: r,
						long: 5,
					}).map(([f, a, q]) => [f, a / (1 + f / 3000), Math.min(q, 0.05)]),
					0.4,
					0.00008,
				);
				b.touch(t, 0.3, 0.003, 1200, 8000);
			}
			arc(b, r, 0.9, 0.35, 0.3);
			arc(b, r, 1.9 + 0.2 * spread(k), 0.2, 0.2);
			b.pew(1.35, 0.1, { far: 0.6, low: 260, times: 2 });
			b.strike(1.7, lump(r, 1500, STUFF.tile, 6), 0.25, 0.0001);
		},
		act: (b, k, r) => {
			const z = spread(k);
			for (let i = 0; i < 4; i++) {
				const t = i * (0.035 + 0.02 * z) * r.range(0.8, 1.2);
				b.touch(t, 0.9, 0.004, 700, 8000);
				b.strike(
					t,
					slab(r.range(260, 480), STUFF.steel, 0.08, r.next(), {
						n: 12,
						rng: r,
						long: 5,
					}).map(([f, a, q]) => [f, a / (1 + f / 2600), Math.min(q, 0.16)]),
					0.6,
					0.0001,
				);
				b.ground(t, 92 - 6 * i, 0.5, { q: 1.3, bent: 2.2 });
				b.crack(t, 0.35, {
					f: [700, 3000],
					stuff: STUFF.concrete,
					n: 5,
					dur: 0.08,
				});
			}
			arc(b, r, 0.13, 0.5, 1);
			b.pew(0.02, 0.22, { far: 0.7, low: 240, times: 3 });
			b.rubble(0.2, 0.7, 7, 0.3, { f: [900, 3500], stuff: STUFF.tile });
		},
		pass: (b, k, r) => {
			for (let i = 0; i < 17; i++) {
				const t = 0.03 + 0.068 * i * r.range(0.95, 1.05);
				const e = 0.25 + 0.75 * hump(0.5, 1)(t / 1.2);
				b.touch(t, 0.45 * e, 0.003, 900, 8000);
				b.strike(
					t,
					slab(r.range(430, 800), STUFF.steel, 0.1, r.next(), {
						n: 6,
						rng: r,
						long: 5,
					}).map(([f, a, q]) => [f, a / (1 + f / 3000), Math.min(q, 0.045)]),
					0.45 * e,
					0.0001,
				);
			}
			arc(b, r, 0.45 + 0.1 * spread(k), 0.18, 0.4);
			b.air(0, 1.2, 240, 0.35, { peak: 0.5 });
		},
	},
	wisp: {
		heavy: 0.05,
		of: "marsh gas with something bright swallowed in it",
		act_: "it catches, all of it, for a moment",
		near: (b, k, r) => {
			const w = wander(r, 14);
			b.wash({
				at: 0,
				dur: 2.2,
				lo: 240,
				hi: (u) => 700 + 900 * w(u),
				gain: (u) => 0.5 * hump(0.4, 1)(u) * w(u),
			});
			b.gloop(0.1, 1.9, 13, 0.4, [1.6, 6]);
			for (let i = 0; i < 3; i++) {
				b.strike(
					0.4 + 0.6 * i,
					slab(1900 + 700 * spread(k, i), STUFF.glass, r.next(), r.next(), {
						n: 3,
						rng: r,
					}),
					0.05,
					0.0002,
				);
			}
		},
		act: (b, k, r) => {
			b.touch(0, 0.5, 0.003, 900, 6000);
			b.wash({
				at: 0,
				dur: 0.38,
				lo: 130,
				hi: (u) => 700 + 2700 * hump(0.15, 1.4)(u),
				gain: (u) => 1.1 * hump(0.1, 1.8)(u),
			});
			b.ground(0, 118, 0.4, { q: 1.2 });
			b.fire(0.03, 0.6, 0.5, { size: 0.6, crackle: 1.6 });
			b.gloop(0.12, 0.5, 9, 0.4, [1.4, 5]);
			void k;
			void r;
		},
		pass: (b, k, r) => {
			const w = wander(r, 12 + 3 * spread(k));
			b.wash({
				at: 0,
				dur: 1,
				lo: 260,
				hi: (u) => 900 + 2200 * hump(0.5)(u),
				gain: (u) => 0.9 * hump(0.5, 1.6)(u) * (0.4 + 0.8 * w(u)),
			});
			b.gloop(0.1, 0.8, 9, 0.35, [1.4, 5]);
		},
	},
	shrine: {
		heavy: 0.95,
		of: "beams, a moss roof, and a bell as large as a room",
		act_: "the beam is swung and the bell is struck; the house shakes with it",
		s: 3.6,
		near: (b, k, r) => {
			const z = spread(k);
			timber(b, r, 0.05, 1.3, 74 + 12 * z, 0.75, 15, 32);
			timber(b, r, 1.5, 1.1, 96, 0.55, 34, 12);
			b.strike(0.75, bell(r, 116, 0.9), 0.13, 0.004);
			b.creak(0.9, 0.6, 0.22, plate(r, 300, 9, 0.08), () => 18, { loose: 0.3 });
			knock(b, r, 1.35, 120, 0.4);
			b.rubble(1.9, 0.7, 5, 0.2, { f: [700, 2600], stuff: STUFF.wood });
			b.ground(1.35, 52, 0.5, { q: 2 });
		},
		act: (b, k, r) => {
			const z = spread(k);
			knock(b, r, 0, 82, 0.9);
			b.touch(0, 0.9, 0.02, 160, 2600);
			b.strike(0, bell(r, 103 + 7 * z, 1.05), 0.6, 0.0011);
			b.strike(0, plate(r, 160, 14, 0.3), 0.3, 0.0005);
			b.ground(0, 51, 1.1, { q: 3.4, bent: 2.4, earth: 0.5 });
			timber(b, r, 0.12, 0.9, 88, 0.5, 60, 18);
			for (let i = 0; i < 6; i++) {
				knock(b, r, 0.15 + 0.6 * r.next(), r.range(130, 330), 0.35);
			}
			b.rubble(0.3, 1, 9, 0.26, { f: [600, 2600], stuff: STUFF.tile });
		},
		pass: (b, k, r) => {
			for (let i = 0; i < 4; i++) {
				const t = 0.08 + 0.38 * i;
				const e = 0.4 + 0.6 * hump(0.5, 1)(t / 1.7);
				b.ground(t, 55, 0.8 * e, { q: 2.2, bent: 2.2 });
				knock(b, r, t, 105 + 30 * r.next(), 0.8 * e);
				timber(b, r, t + 0.05, 0.3, 110, 0.4 * e, 40, 22);
			}
			b.strike(0.5 + 0.2 * spread(k), bell(r, 112, 0.6), 0.16, 0.003);
			b.air(0, 1.7, 110, 0.6, { peak: 0.5 });
		},
	},
	shark: {
		heavy: 0.6,
		of: "wet hide, too many teeth, and the boat it came through",
		act_: "it shuts, and the planks it came through come down",
		near: (b, k, r) => {
			b.wash({
				at: 0,
				dur: 2.3,
				lo: 140,
				hi: (u) => 600 + 1400 * hump(0.5)(u),
				gain: (u) => 0.5 * hump(0.5, 1)(u),
			});
			b.gloop(0.1, 2, 16, 0.4, [3, 16]);
			timber(b, r, 0.4, 0.8, 130, 0.45, 26, 44);
			knock(b, r, 1.25, 210, 0.4);
			b.scrape(
				1.3,
				0.8,
				0.3,
				[
					[340, 1, 0.01],
					[760, 0.7, 0.007],
					[1600, 0.4, 0.004],
				],
				hump(0.4),
				{ per: 900 },
			);
			b.strike(2 - 0.3 * spread(k), bar(r, 760, STUFF.bone, 4), 0.25, 0.0002);
		},
		act: (b, k, r) => {
			const z = spread(k);
			b.crack(0, 0.8, { f: [260, 2400], stuff: STUFF.wood, n: 16, dur: 0.2 });
			b.ground(0, 58, 1.1, { q: 2.6, bent: 2.4, earth: 0.9 });
			b.splash(0, 1, 0.8, { wide: 0.3 });
			const at = 0;
			void z;
			for (let i = 0; i < 12; i++) {
				b.strike(
					at + 0.02 * r.next() ** 1.5,
					bar(r, r.range(420, 1400), STUFF.bone, 5),
					0.6 * r.range(0.4, 1),
					0.0001,
				);
			}
			b.touch(at, 1.4, 0.008, 400, 8000);
			b.ground(at, 76, 0.9, { q: 1.8, bent: 2.8 });
			b.rubble(0.25, 0.8, 9, 0.35, { f: [400, 2200], stuff: STUFF.wood });
			b.gloop(at, 0.7, 10, 0.35, [3, 14]);
		},
		pass: (b, k, r) => {
			const w = wander(r, 13);
			b.wash({
				at: 0,
				dur: 1.4,
				lo: 170,
				hi: (u) => 700 + 4500 * hump(0.48)(u),
				gain: (u) => 1 * hump(0.48, 1.6)(u) * (0.6 + 0.5 * w(u)),
			});
			b.wash({
				at: 0,
				dur: 1.4,
				lo: 45,
				hi: 180,
				gain: (u) => 0.8 * hump(0.48, 1.4)(u),
			});
			knock(b, r, 0.45 + 0.1 * spread(k), 190, 0.45);
			knock(b, r, 0.8, 260, 0.3);
			b.gloop(0.3, 1, 8, 0.3, [3, 12]);
		},
	},
	kite: {
		heavy: 0.15,
		of: "paper, bamboo, the skull of something long, and a string",
		act_: "it stoops and pulls out with a crack",
		near: (b, k, r) => {
			const w = wander(r, 11);
			b.sheets(0, 2.6, 0.7, 12, {
				gain: (u) => hump(0.45, 0.9)(u) * w(u) ** 1.4 * 1.6,
				per: 380,
			});
			for (let i = 0; i < 9; i++) {
				b.flap(0.15 + 0.27 * i * r.range(0.9, 1.1), 0.35, 1.1);
			}
			b.creak(
				0.5,
				1.4,
				0.25,
				bar(r, 340 + 60 * spread(k), STUFF.dry, 6),
				() => 20,
				{ loose: 0.7 },
			);
			b.wash({
				at: 0,
				dur: 2.6,
				lo: 270,
				hi: 340,
				gain: (u) => 0.12 * hump(0.5)(u) * w(1 - u),
			});
		},
		act: (b, k, r) => {
			const z = spread(k);
			b.touch(0, 1.3, 0.004, 700, 9000);
			b.flap(0, 1.3, 2.4);
			b.sheets(0, 0.55, 1, 18, {
				gain: (u) => Math.min(1, u * 40) * fall(1.6)(u),
			});
			b.crack(0.02, 0.5, { f: [420, 2400], stuff: STUFF.dry, n: 8, dur: 0.12 });
			b.wash({
				at: 0.05,
				dur: 0.5,
				lo: (u) => 300 + 500 * u,
				hi: (u) => 1300 + 2600 * u,
				gain: (u) => 0.6 * hump(0.4)(u),
			});
			b.pew(0.01, 0.1, { far: 0.4, low: 330, times: 1 });
			for (let i = 0; i < 3; i++) {
				b.flap(0.22 + (0.11 + 0.03 * z) * i, 0.6 - 0.12 * i, 1.4);
			}
		},
		pass: (b, k, r) => {
			for (let i = 0; i < 9; i++) {
				const t = 0.02 + 0.12 * i * r.range(0.93, 1.07);
				b.flap(t, 0.25 + 0.75 * hump(0.5, 1)(t / 1.15), 1.2);
			}
			b.sheets(0, 1.2, 0.8, 14, { gain: hump(0.5, 1.6), per: 520 });
			b.creak(
				0.3,
				0.5,
				0.25,
				bar(r, 360, STUFF.dry, 5),
				() => 30 + 10 * spread(k),
			);
		},
	},
	hornet: {
		heavy: 0.12,
		of: "church windows for wings",
		act_: "it comes straight, and the sting goes in to the lead",
		near: (b, k, r) => {
			const w = wander(r, 7);
			buzz(
				b,
				r,
				0,
				2.3,
				0.7,
				(u) => 96 + 24 * w(u) + 6 * spread(k),
				hump(0.45, 0.9),
				0.3,
			);
		},
		act: (b, k, r) => {
			const at = 0;
			buzz(b, r, 0, 0.3, 0.6, (u) => 235 - 60 * u, fall(1.4), 0.5);
			b.touch(at, 1.8, 0.004, 900, 10000);
			b.strike(
				at,
				bar(r, 640 + 120 * spread(k), STUFF.steel, 6).map(([f, a, t]) => [
					f,
					a,
					Math.min(t, 0.07),
				]),
				0.6,
				0.00006,
			);
			b.ground(at, 108, 0.6, { q: 1.2, bent: 2 });
			b.crack(at, 0.45, {
				f: [1300, 5200],
				stuff: STUFF.glass,
				n: 12,
				dur: 0.25,
			});
			buzz(b, r, 0.3, 0.6, 0.4, (u) => 170 - 60 * u, fall(1), 0.4);
		},
		pass: (b, k, r) => {
			buzz(
				b,
				r,
				0,
				1.05,
				1,
				(u) => 132 + 10 * spread(k) + 9 * Math.sin(u * 14),
				hump(0.5, 2),
				0.5,
			);
			b.air(0, 1.05, 420, 0.3, { peak: 0.5 });
		},
	},
	samurai: {
		heavy: 1,
		of: "tiled roofs worn as armour, a castle's timbers, one long sword",
		act_: "the sword, as long as a street, arrives, and the road opens along it",
		s: 3.2,
		near: (b, k, r) => {
			const z = spread(k);
			b.ground(0.25, 52, 0.7, { q: 3, bent: 1.5, earth: 1 });
			b.crunch(0.26, 0.5, 0.4, {
				size: [160, 1500],
				per: 420,
				gain: fall(1.2),
				wide: 0.4,
			});
			timber(b, r, 0.5, 1.2, 62 + 9 * z, 0.7, 14, 30);
			timber(b, r, 1.7, 0.9, 84, 0.45, 32, 13);
			b.crunch(0.7, 1.6, 0.22, {
				size: [240, 1300],
				per: 70,
				gain: hump(0.5, 0.8),
				wide: 0.7,
			});
			b.wash({
				at: 0,
				dur: 3,
				lo: 50,
				hi: 300,
				gain: (u) => 0.45 * hump(0.5)(u),
			});
			b.ground(2.05, 46, 1.1, { q: 3.4, bent: 1.5, earth: 1 });
			b.crunch(2.06, 0.6, 0.6, {
				size: [140, 1700],
				per: 520,
				gain: fall(1.2),
				wide: 0.4,
			});
		},
		act: (b, k, r) => {
			const z = spread(k);
			b.ground(0, 43 + 3 * z, 1.6, { q: 4.4, bent: 2, loose: 1.1, earth: 0.9 });
			b.ground(0, 84, 0.9, { q: 1.8, bent: 1.8, earth: 0.8 });
			b.touch(0, 1.4, 0.05, 140, 3600);
			b.wash({
				at: 0,
				dur: 0.8,
				lo: 90,
				hi: (u) => lerp(4200, 380, Math.sqrt(u)),
				gain: (u) => 1.1 * fall(1.8)(u),
				sharp: true,
			});
			b.strike(
				0,
				crash(r, 96 + 14 * z, { n: 60, tau: 0.5, top: 3000, tilt: 0.7 }),
				0.35,
				0.0003,
			);
			b.crunch(0, 0.3, 1, {
				size: [150, 2600],
				per: 2400,
				gain: fall(1.3),
				wide: 0.4,
			});
			for (let i = 0; i < 6; i++) {
				const u = (i + 1) / 7;
				b.crack(0.06 + 0.6 * u ** 1.3, 0.6 * (1 - 0.6 * u), {
					f: [160, 2000],
					stuff: STUFF.concrete,
					n: 8,
					dur: 0.16,
					wide: 0.3,
				});
				b.ground(0.06 + 0.6 * u ** 1.3, 66 - 3 * i, 0.5 * (1 - 0.6 * u), {
					q: 1.6,
					earth: 0.9,
				});
			}
			b.crunch(0.35, 2.2, 0.5, {
				size: [170, 1900],
				per: 260,
				gain: fall(1.2),
				wide: 0.8,
			});
			timber(b, r, 0.3, 1.1, 66, 0.45, 55, 14);
			b.dust(0.2, 2.4, 0.2);
		},
		pass: (b, k, r) => {
			const z = spread(k);
			b.air(0, 1.9, 78, 1.1, { peak: 0.5, to: 0.8 });
			for (const [t, e] of [
				[0.1, 0.5],
				[0.85 + 0.06 * z, 1],
			]) {
				b.ground(t, 46, 1.2 * e, { q: 3.2, bent: 1.6, earth: 1 });
				b.touch(t, 0.6 * e, 0.04, 140, 1900);
				b.crunch(t, 0.6, 0.6 * e, {
					size: [140, 1800],
					per: 520,
					gain: fall(1.2),
					wide: 0.5,
				});
			}
			timber(b, r, 0.35, 0.7, 72 + 8 * z, 0.55, 34, 16);
			b.crunch(0.3, 1.2, 0.25, {
				size: [240, 1300],
				per: 110,
				gain: hump(0.5, 1),
				wide: 0.8,
			});
		},
	},
	yeti: {
		heavy: 0.75,
		of: "fur frozen into blades, blocks of ice in it, a cold chest",
		act_: "both fists, and the ice he wears goes with them",
		near: (b, k, r) => {
			const z = spread(k);
			breath(b, 0.05, 1.2, 0.95, 0.85, { f: 47 + 7 * z, voice: 0.5 });
			breath(b, 1.6, 0.9, 0.8, 0.4, { f: 44, out: false, voice: 0.2 });
			for (let i = 0; i < 20; i++) {
				b.strike(
					0.2 + 2.1 * r.next(),
					slab(r.range(900, 2600), STUFF.ice, r.next(), r.next(), {
						n: 4,
						rng: r,
					}),
					0.12,
					0.0001,
				);
			}
			b.creak(
				1.1,
				0.5,
				0.35,
				slab(260, STUFF.ice, 0.3, 0.4, { n: 10, rng: r }),
				(u) => 50 - 20 * u,
				{ loose: 0.6 },
			);
		},
		act: (b, k, r) => {
			const z = spread(k);
			for (const [t, g] of [
				[0, 1.3],
				[0.045 + 0.03 * z, 0.9],
			]) {
				b.ground(t, 51, g, { q: 3, bent: 2.4, earth: 0.9 });
				b.touch(t, 0.8 * g, 0.025, 160, 2800);
			}
			b.crack(0.004, 0.75, {
				f: [340, 4600],
				stuff: STUFF.ice,
				n: 26,
				dur: 0.3,
			});
			b.throat(0.1, 1.15, 0.5, {
				f: (u) => 62 + 38 * hump(0.3, 1.2)(u),
				m: 0.85,
				open: (u) => 0.3 + 0.65 * hump(0.35, 1.1)(u),
				rough: 0.75,
				breath: 0.9,
				dirt: 0.75,
				gain: hump(0.2, 1.2),
			});
			b.rubble(0.2, 1, 18, 0.4, {
				f: [800, 4800],
				stuff: STUFF.ice,
				back: 0.5,
			});
			b.wash({
				at: 0.05,
				dur: 1.1,
				lo: 700,
				hi: 3600,
				gain: (u) => 0.25 * hump(0.15, 1.8)(u),
			});
		},
		pass: (b, k, r) => {
			for (let i = 0; i < 5; i++) {
				const t = 0.06 + 0.27 * i;
				const e = 0.4 + 0.6 * hump(0.5, 1)(t / 1.4);
				b.ground(t, 62, 0.8 * e, { q: 1.9, bent: 2, earth: 1 });
				b.grit(t, 0.14, 420, 0.5 * e, { f: [700, 2600], tau: 0.001 });
				for (let j = 0; j < 5; j++) {
					b.strike(
						t + 0.04 + 0.12 * r.next(),
						slab(r.range(1000, 2600), STUFF.ice, r.next(), r.next(), {
							n: 4,
							rng: r,
						}),
						0.15 * e,
						0.0001,
					);
				}
			}
			breath(b, 0.4, 0.6, 0.85, 0.5, { f: 55 + 8 * spread(k) });
			b.air(0, 1.4, 150, 0.4, { peak: 0.5 });
		},
	},
	firefly: {
		heavy: 0.05,
		of: "a cracked shell with a coal in it, long wings",
		act_: "the shell opens on the coal, and something is alight",
		near: (b, k, r) => {
			const f = 46 + 6 * spread(k);
			for (const [t, d] of [
				[0.05, 0.7],
				[1.05, 0.9],
			]) {
				b.creak(
					t,
					d,
					0.45,
					[
						[620, 1, 0.004],
						[1400, 0.8, 0.003],
						[2900, 0.4, 0.0015],
					],
					() => f,
					{ gain: hump(0.4, 1), loose: 0.12 },
				);
				b.wash({
					at: t,
					dur: d,
					lo: 200,
					hi: 900,
					gain: (u) =>
						0.4 * hump(0.4, 1)(u) * (0.5 + 0.5 * Math.sin(u * d * 6.283 * f)),
				});
			}
			for (let i = 0; i < 7; i++) {
				b.strike(
					0.75 + 0.05 * i * r.range(0.8, 1.2),
					lump(r, r.range(1500, 2600), STUFF.horn, 3),
					0.22,
					0.0001,
				);
			}
		},
		act: (b, k, r) => {
			b.strike(0, lump(r, 1100 + 300 * spread(k), STUFF.horn, 5), 0.8, 0.0001);
			b.touch(0, 0.9, 0.003, 900, 8000);
			b.strike(0.045, lump(r, 1500, STUFF.horn, 4), 0.4, 0.0001);
			b.fire(0.03, 0.5, 0.8, { size: 0.5, crackle: 3, gain: hump(0.12, 1.5) });
			b.wash({
				at: 0.03,
				dur: 0.22,
				lo: 300,
				hi: 2600,
				gain: (u) => 0.6 * hump(0.15, 1.8)(u),
			});
			b.ground(0.03, 125, 0.3, { q: 1 });
		},
		pass: (b, k, r) => {
			const f = 54 + 8 * spread(k);
			b.creak(
				0,
				0.9,
				0.7,
				[
					[560, 1, 0.004],
					[1300, 0.8, 0.003],
					[2700, 0.4, 0.0015],
				],
				() => f,
				{ gain: hump(0.5, 1.8), loose: 0.1 },
			);
			b.wash({
				at: 0,
				dur: 0.9,
				lo: 220,
				hi: 1300,
				gain: (u) =>
					0.7 * hump(0.5, 1.8)(u) * (0.4 + 0.6 * Math.sin(u * 0.9 * 6.283 * f)),
			});
			void r;
		},
	},
	whale: {
		heavy: 1,
		of: "a mountain of wet hide with a wreck in its back",
		act_: "the tail comes down on the air under it, and the wreck with it",
		s: 3.6,
		near: (b, k, r) => {
			const z = spread(k);
			b.throat(0.05, 2.4, 0.8, {
				f: (u) => (56 + 6 * z) * (1 + 0.32 * Math.sin(u * 2.6) - 0.1 * u),
				m: 1.5,
				open: (u) => 0.3 + 0.4 * Math.sin(u * 3.1),
				rough: 0.3,
				breath: 0.45,
				gain: hump(0.35, 1.1),
			});
			timber(b, r, 0.6, 1.1, 84, 0.4, 12, 26);
			timber(b, r, 2, 0.9, 128, 0.3, 30, 13);
			b.wash({
				at: 0,
				dur: 3,
				lo: 45,
				hi: 260,
				gain: (u) => 0.4 * hump(0.45)(u),
			});
			b.creak(1.3, 0.5, 0.15, plate(r, 420, 8, 0.08), () => 17);
		},
		act: (b, k, r) => {
			const z = spread(k);
			b.ground(0, 39 + 4 * z, 1.6, { q: 5, bent: 2.4, loose: 0.9, earth: 1 });
			b.ground(0, 81, 0.8, { q: 2, bent: 2.2, earth: 0.9 });
			b.wash({
				at: 0,
				dur: 0.4,
				lo: 110,
				hi: (u) => lerp(4200, 500, Math.sqrt(u)),
				gain: (u) => 1.5 * fall(2)(u),
				sharp: true,
			});
			b.air(0.03, 1.5, 80, 1.1, { peak: 0.12 });
			b.splash(0.1, 1.8, 0.45, { dur: 1.8 });
			b.crack(0.1 + 0.05 * z, 0.6, {
				f: [170, 1900],
				stuff: STUFF.wood,
				n: 18,
				dur: 0.5,
			});
			timber(b, r, 0.3, 1.2, 78, 0.5, 60, 15);
			b.rubble(0.4, 1.5, 12, 0.35, { f: [260, 1900], stuff: STUFF.wood });
			b.throat(0.5, 1.8, 0.35, {
				f: (u) => 62 - 16 * u,
				m: 2.6,
				open: () => 0.4,
				rough: 0.35,
				breath: 0.4,
				gain: hump(0.3),
			});
		},
		pass: (b, k, r) => {
			const z = spread(k);
			b.air(0, 2, 75, 1.2, { peak: 0.5, to: 0.85 });
			b.wash({
				at: 0,
				dur: 2,
				lo: 240,
				hi: 1300,
				gain: (u) => 0.4 * hump(0.5, 1.8)(u),
			});
			timber(b, r, 0.4, 0.8, 88 + 14 * z, 0.5, 18, 32);
			timber(b, r, 1.1, 0.6, 130, 0.4, 32, 14);
			b.throat(0.5, 1.3, 0.4, {
				f: (u) => 60 + 12 * Math.sin(u * 3),
				m: 2.5,
				open: () => 0.35,
				rough: 0.3,
				breath: 0.4,
			});
			b.sheets(0.7, 0.6, 0.2, 30);
		},
	},
	moon: {
		heavy: 0.95,
		of: "stone, nails as long as trees, chains to keep it",
		act_: "one chain goes and it drops: stone on the ground, and the chain still running",
		s: 3.4,
		near: (b, k, r) => {
			const z = spread(k);
			b.creak(
				0.05,
				1.7,
				0.55,
				plate(r, 118 + 20 * z, 14, 0.25),
				(u) => 11 + 16 * u,
				{ loose: 0.35, gain: hump(0.6, 0.9), soft: 0.0006 },
			);
			b.chain(0.9, 0.7, 7, 0.4, { f: [240, 620] });
			b.scrape(
				0.3,
				2.2,
				0.4,
				slab(76, STUFF.stone, 0.3, 0.3, { n: 16, rng: r }),
				hump(0.5),
				{ per: 420 },
			);
			b.wash({
				at: 0,
				dur: 2.8,
				lo: 38,
				hi: 120,
				gain: (u) => 0.5 * hump(0.5)(u),
			});
			b.rubble(1.7, 0.8, 5, 0.22, { f: [320, 2000], stuff: STUFF.stone });
		},
		act: (b, k, r) => {
			const z = spread(k);
			b.touch(0, 1.5, 0.004, 600, 10000);
			clang(b, r, 0, 230 + 40 * z, 0.9, 0, 0.3);
			b.pew(0.002, 0.2, { far: 1.2, low: 130, times: 3 });
			b.chain(0.03, 0.62, 26, 0.8, { f: [230, 760], when: (u) => u ** 0.8 });
			const at = 0.004;
			b.ground(at, 40, 1.6, { q: 5, bent: 2.6, loose: 1.2, earth: 0.8 });
			b.ground(at, 86, 0.7, { q: 2, bent: 2.4 });
			b.touch(at, 1, 0.05, 130, 2600);
			b.strike(
				at,
				slab(94, STUFF.stone, 0.3, 0.2 + 0.4 * z, { n: 16, rng: r }),
				0.8,
				0.0006,
			);
			b.crack(at, 0.7, { f: [170, 2200], stuff: STUFF.stone, n: 22, dur: 0.4 });
			clang(b, r, at + 0.02, 175, 0.7, 0, 0.5);
			b.rubble(at + 0.2, 1.6, 20, 0.45, { f: [240, 2400], stuff: STUFF.stone });
			b.creak(
				at + 0.15,
				0.9,
				0.35,
				plate(r, 130, 13, 0.3),
				(u) => 70 - 50 * u,
				{ loose: 0.3 },
			);
			b.dust(at + 0.1, 2.2, 0.2);
		},
		pass: (b, k, r) => {
			b.scrape(
				0,
				1.8,
				0.7,
				slab(70 + 9 * spread(k), STUFF.stone, 0.3, 0.3, { n: 16, rng: r }),
				hump(0.5),
				{ per: 600 },
			);
			b.air(0, 1.8, 70, 0.9, { peak: 0.5 });
			b.chain(0.3, 1.2, 16, 0.5, { f: [260, 700] });
			b.ground(0.75, 42, 0.8, { q: 3, bent: 2 });
			b.rubble(0.8, 0.8, 7, 0.25, { f: [340, 2200], stuff: STUFF.stone });
		},
	},
	train: {
		heavy: 1,
		of: "a boiler on iron legs, with carriages",
		act_: "it doesn't stop: iron, the legs, every carriage running up behind",
		s: 3,
		near: (b, k, r) => {
			const z = spread(k);
			for (let i = 0; i < 5; i++) {
				const t = 0.08 + (0.52 - 0.02 * i) * i;
				b.wash({
					at: t,
					dur: 0.36,
					lo: 130,
					hi: (u) => lerp(3800, 900, u),
					gain: (u) => 0.75 * hump(0.08, 1.8)(u),
				});
				b.ground(t, 58, 0.5, { q: 1.6, bent: 2, earth: 0.8 });
				clang(b, r, t + 0.12, r.range(150, 260), 0.35, 0, 0.14);
				clang(b, r, t + 0.29, r.range(260, 420), 0.2, 0, 0.08);
			}
			b.fire(0, 2.7, 0.35, { size: 2.4, crackle: 0.4, gain: hump(0.4) });
			void z;
		},
		act: (b, k, r) => {
			const z = spread(k);
			b.ground(0, 44 + 4 * z, 1.5, { q: 3.8, bent: 3, earth: 0.7 });
			b.touch(0, 1.5, 0.03, 200, 6500);
			clang(b, r, 0, 66, 1.3, 0, 0.6);
			clang(b, r, 0.006, 151, 1, 0, 0.4);
			for (let i = 1; i < 5; i++) {
				const t = (0.15 + 0.03 * z) * i;
				const e = 0.95 * 0.8 ** i;
				b.ground(t, 58, e, { q: 2, bent: 2.6 });
				clang(b, r, t, r.range(90, 190), e, 0, 0.3);
				clang(b, r, t + 0.05, r.range(260, 420), 0.5 * e, 0, 0.14);
			}
			b.wash({
				at: 0.06,
				dur: 1.6,
				lo: (u) => lerp(900, 300, u),
				hi: (u) => lerp(8500, 2200, u),
				gain: (u) => 0.7 * hump(0.06, 1.7)(u),
			});
			for (const [q, m] of [
				[1, 0.36],
				[1.26, 0.3],
				[1.51, 0.25],
			]) {
				b.throat(0.1, 1.25, 0.26, {
					f: (u) => 236 * q * (1 - 0.13 * u ** 2 - 0.1 * Math.exp(-u * 20)),
					m,
					open: () => 0.7,
					rough: 0.25,
					breath: 1,
					dirt: 0.5,
					gain: (u) => Math.min(1, u * 14) * fall(1)(u),
				});
			}
			b.rubble(0.4, 1.2, 10, 0.3, {
				f: [700, 3000],
				stuff: STUFF.rust,
				back: 0.5,
			});
		},
		pass: (b, k, r) => {
			const step = 0.115 + 0.01 * spread(k);
			for (let i = 0; i < 15; i++) {
				const t = 0.03 + step * i;
				const e = 0.25 + 0.75 * hump(0.5, 1)(t / 1.8);
				if (i % 2 === 0) {
					b.ground(t, 62, 0.7 * e, { q: 1.5, bent: 2.4 });
					b.wash({
						at: t,
						dur: 0.16,
						lo: 160,
						hi: 3200,
						gain: (u) => 0.55 * e * fall(1.8)(u),
						sharp: true,
					});
				}
				clang(
					b,
					r,
					t + (i % 4 === 3 ? -0.03 : 0),
					r.range(140, 330),
					0.5 * e,
					0,
					0.12,
				);
			}
			b.air(0, 1.85, 110, 0.9, { peak: 0.5 });
			b.fire(0.1, 1.6, 0.4, { size: 2, crackle: 0.6, gain: hump(0.5) });
		},
	},
	river: {
		heavy: 0.85,
		of: "a wave that has swallowed a village",
		act_: "it stands, and falls, and the houses in it knock together",
		s: 3,
		near: (b, k, r) => {
			const w = wander(r, 12);
			const v = wander(r, 7);
			b.wash({
				at: 0,
				dur: 3,
				lo: 70,
				hi: (u) => 400 + 700 * w(u),
				gain: (u) => 0.8 * hump(0.45, 0.9)(u) * (0.4 + 0.7 * w(u)),
			});
			b.wash({
				at: 0,
				dur: 3,
				lo: 900,
				hi: (u) => 2600 + 2600 * v(u),
				gain: (u) => 0.28 * hump(0.45, 0.9)(u) * v(u) * 1.5,
			});
			b.gloop(0.1, 2.6, 30, 0.3, [2, 16]);
			for (let i = 0; i < 6; i++) {
				knock(b, r, 0.4 + 2.1 * r.next(), r.range(110, 280), 0.38);
			}
			b.strike(1.5 + 0.4 * spread(k), bell(r, 420, 0.25), 0.05, 0.001);
		},
		act: (b, k, r) => {
			const z = spread(k);
			b.splash(0, 2.2, 1, { dur: 1.6, wide: 0.4 });
			b.ground(0, 46 + 5 * z, 1.4, { q: 4, bent: 2.2, earth: 1.1 });
			b.wash({
				at: 0,
				dur: 1.9,
				lo: 110,
				hi: (u) => lerp(6500, 1100, Math.sqrt(u)),
				gain: (u) => 1.1 * Math.min(1, u * 60) * fall(1.7)(u),
			});
			b.crack(0.12 + 0.05 * z, 0.75, {
				f: [160, 1900],
				stuff: STUFF.wood,
				n: 18,
				dur: 0.5,
			});
			for (let i = 0; i < 9; i++) {
				knock(
					b,
					r,
					0.15 + 1.1 * r.next() ** 1.3,
					r.range(95, 330),
					0.6 * (1 - i * 0.07),
				);
			}
			b.gloop(0.3, 1.8, 34, 0.32, [2, 18]);
			b.strike(0.4, bell(r, 420, 0.3), 0.08, 0.0006);
		},
		pass: (b, k, r) => {
			const w = wander(r, 14 + 3 * spread(k));
			b.wash({
				at: 0,
				dur: 1.8,
				lo: 90,
				hi: (u) => 500 + 4600 * hump(0.5)(u),
				gain: (u) => 1.2 * hump(0.5, 1.6)(u) * (0.6 + 0.5 * w(u)),
			});
			for (let i = 0; i < 6; i++) {
				knock(b, r, 0.3 + 1.2 * r.next(), r.range(120, 300), 0.45);
			}
			b.gloop(0.2, 1.4, 20, 0.35, [2, 14]);
			b.ground(0.8, 50, 0.6, { q: 2.4, earth: 1 });
		},
	},
	tree: {
		heavy: 0.8,
		of: "a trunk with a gate in it, and forty years of leaves",
		act_: "an arm of it comes down and breaks, and the gate drops",
		s: 2.8,
		near: (b, k, r) => {
			const z = spread(k);
			timber(b, r, 0.05, 1.4, 68 + 12 * z, 0.8, 11, 24);
			timber(b, r, 1.5, 1, 105, 0.5, 26, 11);
			const w = wander(r, 8);
			b.wash({
				at: 0,
				dur: 2.8,
				lo: 1500,
				hi: 6500,
				gain: (u) => 0.4 * hump(0.45, 0.9)(u) * w(u) ** 1.6 * 1.6,
			});
			b.grit(0, 2.8, 170, 0.4, { f: [1600, 6000], gain: (u) => w(u) ** 1.5 });
			b.chain(1.2, 0.5, 6, 0.25, { f: [380, 900] });
		},
		act: (b, k, r) => {
			const z = spread(k);
			b.crack(0, 1.1, {
				f: [150, 2400],
				stuff: STUFF.wood,
				n: 30,
				dur: 0.45,
				wide: 0.3,
			});
			b.strike(0, bar(r, 96 + 14 * z, { eta: 0.02, hold: 12 }, 7), 0.8, 0.0006);
			b.ground(0, 50, 1.3, { q: 3, bent: 2.6, earth: 0.8 });
			b.touch(0, 1, 0.03, 200, 4200);
			timber(b, r, 0.06, 0.5, 84, 0.6, 120, 30);
			b.wash({
				at: 0.02,
				dur: 1.4,
				lo: 1300,
				hi: 6500,
				gain: (u) => 0.55 * hump(0.1, 1.6)(u),
			});
			b.grit(0.05, 1.8, 330, 0.5, { f: [1500, 6500], gain: hump(0.12, 1.5) });
			const at = 0.36 + 0.05 * z;
			b.chain(at - 0.2, 0.2, 12, 0.4, { f: [380, 900] });
			clang(b, r, at, 122, 0.9, 0, 0.4);
			b.ground(at, 60, 0.7, { q: 2 });
			b.rubble(0.4, 1.3, 10, 0.35, { f: [320, 2000], stuff: STUFF.dry });
		},
		pass: (b, k, r) => {
			const w = wander(r, 9);
			b.wash({
				at: 0,
				dur: 1.7,
				lo: 1200,
				hi: 6500,
				gain: (u) => 0.9 * hump(0.5, 1.6)(u) * (0.4 + 0.8 * w(u)),
			});
			b.grit(0, 1.7, 420, 0.55, { f: [1500, 6500], gain: hump(0.5, 1.5) });
			timber(b, r, 0.3, 0.8, 90 + 15 * spread(k), 0.6, 30, 15);
			for (let i = 0; i < 6; i++) {
				knock(b, r, 0.4 + 0.8 * r.next(), r.range(260, 700), 0.35);
			}
			b.air(0, 1.7, 120, 0.6, { peak: 0.5 });
		},
	},
	ghost: {
		heavy: 0.25,
		of: "a doorway without a house, its door, and hands",
		act_: "the door slams, and nails go down the inside of it",
		near: (b, k, r) => {
			const z = spread(k);
			b.creak(
				0.05,
				1.5,
				0.5,
				[
					[310 + 40 * z, 1, 0.03],
					[742, 0.7, 0.02],
					[1480, 0.5, 0.012],
					[2350, 0.25, 0.008],
				],
				(u) => 30 + 60 * Math.sin(u * 2.4) ** 2,
				{ loose: 0.12, gain: hump(0.5, 0.9), soft: 0.0004 },
			);
			const w = wander(r, 6);
			b.wash({
				at: 0,
				dur: 2.7,
				lo: (u) => 170 + 160 * w(u),
				hi: (u) => 260 + 300 * w(u),
				gain: (u) => 0.4 * hump(0.5)(u),
			});
			knock(b, r, 1.75, 170, 0.4);
			b.chain(2, 0.3, 4, 0.2, { f: [1100, 2400] });
		},
		act: (b, k, r) => {
			const z = spread(k);
			b.ground(0, 76, 1, { q: 2, bent: 2.4, earth: 0.7 });
			b.touch(0, 1.2, 0.012, 250, 5200);
			b.strike(
				0,
				slab(118 + 14 * z, STUFF.wood, 0.3, 0.4, { n: 14, rng: r }),
				1,
				0.0006,
			);
			b.wash({
				at: 0,
				dur: 0.3,
				lo: 110,
				hi: 1300,
				gain: (u) => 0.9 * fall(2)(u),
				sharp: true,
			});
			clang(b, r, 0.012, 760, 0.4, 0, 0.1);
			for (let i = 0; i < 4; i++) {
				b.scrape(
					0.2 + 0.05 * i,
					0.6,
					0.22,
					bar(r, 480 + 170 * i, STUFF.dry, 5),
					fall(0.8),
					{ per: 420, gain: hump(0.2, 1.1) },
				);
			}
			knock(b, r, 0.09, 210, 0.4);
			b.chain(0.04, 0.3, 5, 0.25, { f: [1100, 2400] });
		},
		pass: (b, k, r) => {
			const w = wander(r, 8);
			b.wash({
				at: 0,
				dur: 1.4,
				lo: (u) => 180 + 240 * w(u),
				hi: (u) => 420 + 900 * hump(0.5)(u),
				gain: (u) => 0.9 * hump(0.5, 1.4)(u),
			});
			b.flap(0.4, 0.5, 2.2);
			b.flap(0.62 + 0.1 * spread(k), 0.4, 2);
			b.creak(
				0.2,
				0.9,
				0.35,
				[
					[330, 1, 0.03],
					[790, 0.7, 0.02],
					[1560, 0.4, 0.012],
				],
				(u) => 60 - 34 * u,
				{ loose: 0.15 },
			);
			knock(b, r, 0.75, 190, 0.35);
		},
	},
	wolf: {
		heavy: 0.6,
		of: "wire hair, claws, breath; as tall as a house at the shoulder",
		act_: "the jaw shuts, and he goes on holding",
		near: (b, k, r) => {
			const z = spread(k);
			breath(b, 0.05, 1.15, 0.72, 0.6, { f: 72, voice: 0.2, rough: 0.5 });
			b.throat(1.0, 1.9, 0.95, {
				f: (u) => 78 + 8 * z + 9 * Math.sin(u * 5),
				m: 0.62,
				open: (u) => 0.12 + 0.25 * hump(0.5)(u),
				rough: 0.55,
				breath: 1.5,
				dirt: 0.6,
				gain: hump(0.45, 0.9),
			});
			for (const t of [0.55 + 0.1 * z, 1.75]) {
				b.ground(t, 62, 0.6, { q: 1.8, bent: 1.6, earth: 0.9 });
				b.crunch(t + 0.01, 0.3, 0.3, {
					size: [260, 2200],
					per: 260,
					gain: fall(1.3),
					pan: r.range(-0.3, 0.3),
					wide: 0.3,
				});
			}
		},
		act: (b, k, r) => {
			const z = spread(k);
			b.ground(0, 52, 1.4, { q: 2.6, bent: 1.5, loose: 0.7, earth: 0.9 });
			b.ground(0, 96, 0.8, { q: 1.6, earth: 0.7 });
			b.touch(0, 1.4, 0.03, 160, 3400);
			b.crunch(0, 0.12, 1.1, {
				size: [320, 2600],
				per: 2200,
				gain: fall(1.4),
				wide: 0.4,
			});
			b.crunch(0.16, 0.55, 0.45, {
				size: [220, 1700],
				per: 300,
				gain: fall(1),
				wide: 0.4,
			});
			b.throat(0.05, 1.7, 0.75, {
				f: (u) => (84 + 8 * z) * (1 + 0.4 * hump(0.16)(u)),
				m: 0.55,
				open: (u) => 0.55 - 0.35 * u,
				rough: 0.6,
				breath: 1.4,
				dirt: 0.9,
				gain: hump(0.12, 0.9),
			});
			b.throat(0.08, 1.5, 0.4, {
				f: (u) => (127 + 12 * z) * (1 + 0.4 * hump(0.16)(u)),
				m: 0.42,
				open: (u) => 0.6 - 0.3 * u,
				rough: 0.7,
				breath: 1.3,
				dirt: 0.7,
				gain: hump(0.15, 1.1),
			});
			b.wash({
				at: 0.04,
				dur: 0.9,
				lo: 240,
				hi: 1900,
				gain: (u) => 0.35 * fall(1.4)(u),
			});
		},
		pass: (b, k, r) => {
			const z = spread(k);
			for (const [t, g] of [
				[0.06, 0.45],
				[0.2, 0.55],
				[0.66 + 0.04 * z, 1],
				[0.79 + 0.04 * z, 0.9],
				[1.28, 0.5],
				[1.41, 0.4],
			]) {
				b.ground(t, r.range(58, 74), 1.2 * g, { q: 1.8, bent: 1.5, earth: 1 });
				b.touch(t, 0.7 * g, 0.025, 160, 2200);
				b.crunch(t, 0.28, 0.55 * g, {
					size: [240, 2400],
					per: 700,
					gain: fall(1.4),
					pan: r.range(-0.2, 0.2),
					wide: 0.4,
				});
			}
			breath(b, 0.45, 0.7, 0.68, 0.7, { f: 76, voice: 0.25, rough: 0.5 });
			b.air(0, 1.7, 120, 0.8, { peak: 0.45, to: 0.8 });
		},
	},
};
/**
 * What a throat of this size does when it means it: an attack in the breath,
 * folds that beat unevenly, the jaw going wide, and the chest under it.
 */
const roar =
	(o: {
		f: number;
		up: number;
		m: number;
		s: number;
		rough: number;
		wet?: number;
		twice?: number;
	}): Three =>
	(b, k, r) => {
		const z = spread(k);
		const w = wander(r, 9);
		const jaw = hump(0.36, 0.9);
		const f = (u: number) =>
			o.f * (0.86 + 0.1 * z + o.up * jaw(u)) * (0.95 + 0.1 * w(u));
		b.wash({
			at: 0,
			dur: 0.12,
			lo: 150 / o.m ** 0.4,
			hi: 2600,
			gain: (u) => 0.5 * hump(0.2, 1.5)(u),
		});
		b.throat(0, o.s, 0.8, {
			f,
			m: o.m,
			open: (u) => 0.15 + 0.85 * jaw(u),
			rough: o.rough,
			breath: 0.8,
			dirt: 0.9,
			gain: (u) =>
				Math.min(1, u * 14) * (0.55 + 0.45 * jaw(u)) * (1 - u) ** 0.7,
		});
		b.throat(0.012, o.s * 0.92, 0.4, {
			f: (u) => f(u) * 0.503,
			m: o.m * 1.5,
			open: (u) => 0.5 * jaw(u),
			rough: 1,
			breath: 0.4,
			dirt: 0.8,
			gain: hump(0.3, 1.1),
		});
		if (o.twice) {
			b.throat(0.03, o.s * 0.8, 0.3, {
				f: (u) => f(u) * o.twice!,
				m: o.m * 0.7,
				open: jaw,
				rough: 0.8,
				breath: 1.2,
				dirt: 0.6,
				gain: hump(0.35, 1),
			});
		}
		b.wash({
			at: 0.05,
			dur: o.s,
			lo: 260 / o.m ** 0.5,
			hi: (u) => 1200 + 2600 * jaw(u),
			gain: (u) => 0.4 * jaw(u) * (0.6 + 0.5 * w(1 - u)),
		});
		b.ground(0.02, Math.max(44, o.f * 0.8), 0.6, { q: 5, bent: 2, loose: 0.3 });
		if (o.wet) {
			b.gloop(0.1, o.s * 0.9, 14, 0.25 * o.wet, [2, 9]);
		}
	};
BEASTS.demon.roar = roar({
	f: 58,
	up: 0.5,
	m: 0.85,
	s: 2.3,
	rough: 1,
	twice: 1.51,
});
BEASTS.whale.roar = roar({ f: 66, up: 0.8, m: 1.6, s: 3, rough: 0.35 });
BEASTS.dragon.roar = roar({
	f: 54,
	up: 0.7,
	m: 1.05,
	s: 2.8,
	rough: 0.95,
	wet: 0.6,
	twice: 2.02,
});
BEASTS.boar.roar = roar({ f: 92, up: 0.6, m: 0.5, s: 1.3, rough: 1, wet: 1 });
BEASTS.yeti.roar = roar({ f: 74, up: 0.7, m: 0.7, s: 1.9, rough: 0.8 });
BEASTS.wolf.roar = roar({
	f: 88,
	up: 0.7,
	m: 0.52,
	s: 1.9,
	rough: 0.65,
	wet: 0.3,
});
BEASTS.harpy.roar = roar({
	f: 390,
	up: 0.6,
	m: 0.12,
	s: 1.2,
	rough: 0.9,
	twice: 1.34,
});
/**
 * Nobody is in the armour: it is the wind in the roofs of it, and every tile.
 */
BEASTS.samurai.roar = (b, k, r) => {
	const w = wander(r, 7);
	const z = spread(k);
	for (const [q, g] of [
		[92, 0.8],
		[139, 0.55],
		[207, 0.4],
		[331, 0.25],
	]) {
		b.wash({
			at: 0,
			dur: 2.4,
			lo: (u) => q * (0.92 + 0.1 * w(u)),
			hi: (u) => q * (1.12 + 0.12 * w(u)),
			gain: (u) => g * hump(0.3, 1.1)(u),
		});
	}
	b.throat(0.05, 2, 0.35, {
		f: (u) => 46 + 14 * hump(0.35)(u),
		m: 1.3,
		open: hump(0.4, 1),
		rough: 1,
		breath: 1.6,
		dirt: 0.4,
	});
	for (let i = 0; i < 46; i++) {
		tile(b, r, 0.15 + 1.9 * r.next(), 0.26 * (0.5 + 0.5 * z));
	}
	timber(b, r, 0.2, 1.4, 90, 0.4, 50, 24);
	b.ground(0, 48, 0.7, { q: 3 });
};
/** Three pipes and all the steam there is. Not a chord anybody would choose. */
BEASTS.train.roar = (b, k, r) => {
	const z = spread(k);
	b.wash({
		at: 0,
		dur: 1.9,
		lo: 500,
		hi: 7000,
		gain: (u) => 0.5 * hump(0.05, 0.8)(u),
	});
	[
		[1, 0.36, -0.2],
		[1.19, 0.31, 0.2],
		[1.43, 0.26, 0],
	].forEach(([q, m, p], i) =>
		b.throat(0.02 * i, 1.8, 0.42, {
			f: (u) =>
				(212 + 14 * z) *
				q *
				(1 - 0.16 * Math.exp(-u * 26) - 0.12 * Math.max(0, u - 0.7) * 3),
			m,
			open: () => 0.7,
			rough: 0.2,
			breath: 1.2,
			dirt: 0.6,
			pan: p,
			gain: (u) => Math.min(1, u * 20) * (u < 0.7 ? 1 : ((1 - u) / 0.3) ** 1.5),
		}),
	);
	b.ground(0, 52, 0.7, { q: 3 });
	b.wash({ at: 0, dur: 1.9, lo: 50, hi: 240, gain: hump(0.1, 0.9) });
	clang(b, r, 0, 150, 0.5);
};
/** What is in a wire, when it finds the ground. */
export function arc(
	b: Bench,
	r: Rng,
	at: number,
	dur: number,
	g: number,
	pan = 0,
) {
	let t = 0;
	while (t < dur) {
		const u = t / dur;
		const e = g * r.range(0.3, 1) * (1 - u) ** 0.8;
		b.touch(at + t, 1.1 * e, 0.0025, 900, 10000, pan);
		b.ring(at + t, r.range(600, 2400), 0.5 * e, 0.002, pan);
		t += r.next() < 0.8 ? 0.01 * r.range(0.9, 1.1) : r.range(0.02, 0.07);
	}
}
/** Wings that beat too fast to count, with leaded glass in them. */
export function buzz(
	b: Bench,
	r: Rng,
	at: number,
	dur: number,
	g: number,
	f: (u: number) => number,
	gain: (u: number) => number,
	glass: number,
) {
	b.throat(at, dur, g, {
		f,
		m: 0.19,
		open: () => 0.8,
		rough: 0.35,
		breath: 0.45,
		dirt: 0.4,
		gain,
	});
	b.creak(
		at,
		dur,
		0.35 * g,
		slab(620, STUFF.glass, 0.3, 0.4, { n: 9, rng: r }).map(([q, a, t]) => [
			q,
			a,
			Math.min(t, 0.012),
		]),
		f,
		{ gain, loose: 0.25 },
	);
	b.grit(at, dur, 90 * glass, 0.5 * g, { f: [2300, 6500], tau: 0.005, gain });
}

for (const [id, e] of Object.entries(BEASTS)) {
	const big = e.heavy >= 0.45;
	const w = e.heavy;
	const small = w < 0.2;
	page(`beast ${id} near`, {
		n: 3,
		s: 3.2,
		want: small ? -4 : lerp(0, 8, w),
		win: 0.4,
		...(w > 0.6 && { deep: true as const }),
		what: `he is there: ${e.of}`,
		draw: (b, k, r) => {
			e.near(b, k, r);
			b.kind(0.3);
		},
	});
	page(`beast ${id} act`, {
		n: 3,
		s: e.s ?? 2,
		want: lerp(8, 21, w ** 0.7),
		win: 0.2,
		...(big && { deep: true as const }),
		what: `${e.act_}`,
		draw: (b, k, r) => {
			e.act(b, k, r);
			if (big) {
				b.thunder(0.05, (e.s ?? 2) - 0.1, 0.35 * w, { hi: 300 });
			}
			b.kind(0.3);
			b.mass(0.2, 0.1);
		},
	});
	if (e.roar) {
		page(`beast ${id} roar`, {
			n: 2,
			s: 3.2,
			want: lerp(12, 20, w ** 0.7),
			win: 0.4,
			...(big && { deep: true as const }),
			what: "all of its voice",
			draw: (b, k, r) => {
				e.roar!(b, k, r);
				b.kind(0.35);
			},
		});
	}
	page(`beast ${id} pass`, {
		n: 3,
		s: 2.1,
		want: lerp(4, 14, w ** 0.7),
		win: 0.4,
		...(big && { deep: true as const }),
		what: `I go by: ${e.of}`,
		draw: (b, k, r) => {
			e.pass(b, k, r);
			b.kind(0.3);
			b.mass(0.2, 0.15);
		},
	});
}
