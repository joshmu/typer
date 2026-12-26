// Written by scripts/game/port. The next run writes over any change made here.
/**
 * A word comes true: the largest sounds there are. Each starts on its first
 * sample, with a crack, then the body of it, the ground under it, and what is
 * left falling. And two small ones for afterwards: `grip`, what lies on the
 * road, and `coat`, what a creature sounds like that has become it.
 */
import { page, spread } from "./book";
import {
	type Bench,
	bar,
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
/**
 * The air is torn at the point where it happens. Every blow begins with it,
 * some more than others.
 */
function burst(
	b: Bench,
	g: number,
	o: { lo?: number; hi?: number; s?: number; f?: number } = {},
) {
	b.touch(0, 1.3 * g, 0.004, 400, 11000);
	b.wash({
		at: 0,
		dur: o.s ?? 0.16,
		lo: o.lo ?? 110,
		hi: (u) => lerp(o.hi ?? 5200, 600, Math.sqrt(u)),
		gain: (u) => 1.15 * g * (1 - u) ** 2.4,
		wide: 0.5,
		sharp: true,
	});
	b.ground(0, o.f ?? 58, 0.9 * g, { q: 1.6, bent: 2.6, earth: 0.6 });
}

const BLOW: Record<
	string,
	{ s: number; want: number; what: string; draw: Three }
> = {
	enormous: {
		s: 3.5,
		want: 24,
		what: "it stands up out of the ground, stone grinding on stone, and then its foot comes down (0.34 s)",
		draw: (b, k, r) => {
			const z = spread(k);
			burst(b, 0.8, { f: 48 });
			b.ground(0, 40 + 4 * z, 0.9, { q: 5, bent: 2.8, loose: 1.3, earth: 0.7 });
			b.creak(
				0.01,
				0.6,
				0.6,
				slab(66 + 9 * z, { eta: 0.02, hold: 9 }, 0.31, 0.22 + 0.3 * z, {
					n: 16,
					rng: r,
					warp: 0.06,
				}),
				(u) => lerp(74, 23, u),
				{ gain: hump(0.5, 1), loose: 0.55, wide: 0.7, soft: 0.0006 },
			);
			b.scrape(
				0.02,
				1.1,
				0.26,
				slab(95, { eta: 0.03, hold: 20 }, 0.4, 0.3, { n: 14, rng: r }),
				(u) => 1.2 - u,
				{ per: 1500, wide: 0.8, gain: hump(0.25, 1.4) },
			);
			const at = 0.34;
			b.ground(at, 43 + 5 * z, 2.1, { q: 4, bent: 3, loose: 1, earth: 0.8 });
			b.ground(at, 88, 0.7, { q: 2, bent: 2.4 });
			b.touch(at, 1.5, 0.07, 140, 3200);
			b.crack(at, 1.1, {
				f: [150, 2400],
				stuff: STUFF.concrete,
				n: 30,
				dur: 0.5,
				wide: 0.8,
			});
			b.air(at + 0.02, 0.9, 100, 0.8, { peak: 0.1, wide: 0.8 });
			rattle(b, r, at + 0.09, 1.2, 14, 0.5, 2);
			b.rubble(at + 0.2, 1.8, 34, 0.55, {
				f: [190, 2600],
				stuff: STUFF.stone,
				first: 1.3,
				wide: 1,
			});
			b.dust(at + 0.1, 2.6, 0.3);
		},
	},
	tiny: {
		s: 2.2,
		want: 18,
		what: "all of it falls in on one point: a clap of air, everything drawn away, and something the size of a bead rolls to a stop",
		draw: (b, k, r) => {
			const z = spread(k);
			const at = 0.42 + 0.05 * z;
			burst(b, 0.9, { lo: 160, s: 0.09, f: 70 });
			b.ground(0.01, 52, 0.7, { q: 1.8, loose: 1.6 });
			for (const p of [-0.8, 0.8]) {
				b.wash({
					at: 0.03,
					dur: at - 0.03,
					lo: (u) => 160 * 14 ** (u * u),
					hi: (u) => 900 * 9 ** (u * u),
					gain: (u) => 0.75 * u ** 1.7 * (0.4 + 0.6 * u),
					pan: (u) => p * (1 - u),
				});
			}
			b.creak(
				0.03,
				at - 0.04,
				0.7,
				slab(150, STUFF.stone, 0.3, 0.3, { n: 12, rng: r }),
				(u) => 40 + 260 * u * u,
				{ gain: (u) => u ** 1.2, loose: 0.3, wide: 0.5 },
			);
			b.touch(at, 1.4, 0.003, 700, 12000);
			b.strike(
				at,
				slab(2350 + 500 * z, STUFF.glass, 0.4, 0.3, { n: 6, rng: r }),
				0.45,
				0.00003,
			);
			b.ground(at, 120, 0.35, { q: 1, earth: 0.2 });
			const bead = lump(r, 2700 + 600 * z, STUFF.glass, 4);
			let t = at + 0.15;
			let gap = 0.15;
			let v = 0.4;
			while (gap > 0.012 && t < 2) {
				b.strike(
					t,
					bead.map(([f, a, d]) => [f, a * r.range(0.4, 1), d * 0.5]),
					v,
					0.00004,
					0.3 * (t - at),
				);
				b.touch(t, 0.3 * v, 0.002, 1500, 9000, 0.3 * (t - at));
				t += gap;
				gap *= 0.78;
				v *= 0.8;
			}
			b.grit(0.05, 0.5, 60, 0.2, { f: [1200, 5000], wide: 1 });
		},
	},
	burning: {
		s: 3.2,
		want: 22,
		what: "a pit takes fire at once: the air is drawn in, the roar stands up, sap bursts",
		draw: (b, k, r) => {
			const z = spread(k);
			const w = wander(r, 16);
			burst(b, 0.75, { hi: 6500, f: 54 });
			b.ground(0.012, 41 + 5 * z, 1.1, {
				q: 4.5,
				bent: 2.4,
				loose: 0.7,
				earth: 0.7,
			});
			b.wash({
				at: 0.01,
				dur: 0.75,
				lo: 46,
				hi: (u) => 260 + 1500 * hump(0.16, 1.6)(u),
				gain: (u) => 1.5 * hump(0.13, 1.7)(u) * (0.55 + 0.6 * w(u)),
				wide: 0.7,
			});
			b.fire(0, 3.1, 1.15, {
				size: 2.6,
				crackle: 2.1,
				gain: (u) => Math.min(1, u * 26) * (1 - u) ** 1.35,
			});
			for (let i = 0; i < 7; i++) {
				const t = 0.06 + 1.7 * r.next() ** 1.4;
				const p = r.range(-0.9, 0.9);
				const e = 0.75 * (1 - t / 2.4);
				b.crack(t, e * r.range(0.4, 1), {
					f: [420, 3600],
					stuff: STUFF.dry,
					n: 6,
					dur: 0.06,
					pan: p,
					wide: 0.2,
				});
			}
			for (let i = 0; i < 4; i++) {
				b.flap(
					0.12 + 0.17 * i + 0.05 * r.next(),
					0.55 * 0.8 ** i,
					3.2,
					r.range(-0.7, 0.7),
				);
			}
		},
	},
	frozen: {
		s: 3.2,
		want: 21,
		what: "water becomes a wall: a lake cracks from shore to shore, blocks heave up against each other, and it ticks as it tightens",
		draw: (b, k, r) => {
			const z = spread(k);
			burst(b, 0.7, { hi: 9000, s: 0.07, f: 62 });
			b.crack(0, 0.95, {
				f: [340, 5200],
				stuff: STUFF.ice,
				n: 42,
				dur: 0.34,
				wide: 0.9,
			});
			b.pew(0.002, 0.42, { far: 1.6, low: 130 + 40 * z, times: 4 });
			b.pew(0.13 + 0.05 * z, 0.26, { far: 2.4, low: 90, times: 3, pan: -0.5 });
			b.ground(0.005, 45 + 5 * z, 1, {
				q: 4.5,
				bent: 2.2,
				loose: 0.9,
				earth: 0.35,
			});
			b.creak(
				0.06,
				0.85,
				0.8,
				slab(128 + 18 * z, { eta: 0.0042, hold: 7 }, 0.23, 0.4, {
					n: 18,
					rng: r,
					warp: 0.05,
				}),
				(u) => 95 - 70 * u,
				{ gain: hump(0.2, 1.1), loose: 0.6, wide: 0.8 },
			);
			for (let i = 0; i < 6; i++) {
				const t = 0.1 + 0.6 * ((i + r.next()) / 6) ** 1.2;
				b.strike(
					t,
					slab(r.range(210, 520), STUFF.ice, r.next(), r.next(), {
						n: 12,
						rng: r,
					}),
					0.55 * (1 - 0.1 * i),
					0.0002,
					r.range(-0.8, 0.8),
				);
				b.touch(t, 0.4, 0.006, 800, 8000, r.range(-0.8, 0.8));
			}
			b.rubble(0.4, 1.6, 26, 0.42, {
				f: [800, 5600],
				stuff: STUFF.ice,
				first: 1.4,
				back: 0.5,
				wide: 1,
			});
			for (let i = 0; i < 9; i++) {
				b.strike(
					1.1 + 1.9 * r.next(),
					slab(r.range(900, 2600), STUFF.ice, r.next(), r.next(), {
						n: 5,
						rng: r,
					}),
					0.12,
					0.00005,
					r.range(-1, 1),
				);
			}
		},
	},
	loud: {
		s: 3,
		want: 24,
		what: "a wall of voice: three throats as long as a street, the shock of it, and every loose thing shaking",
		draw: (b, k, r) => {
			const z = spread(k);
			burst(b, 1.15, { hi: 8000, s: 0.2, f: 66 });
			b.ground(0, 50, 0.9, { q: 4, bent: 3 });
			[
				[1, 0, 1.25],
				[1.335, -0.6, 0.95],
				[0.747, 0.6, 1.7],
			].forEach(([q, p, m], i) =>
				b.throat(0.004 + 0.012 * i, 2 + 0.2 * i, 0.5, {
					f: (u) =>
						(118 + 9 * z) * q * (1.14 - 0.3 * u + 0.02 * Math.sin(u * 40 + i)),
					m,
					open: (u) => 0.95 - 0.5 * u,
					gain: (u) => Math.min(1, u * 60) * (1 - u) ** 1.9,
					rough: 0.6,
					breath: 0.7,
					dirt: 0.75,
					pan: p,
					wide: 0.6,
				}),
			);
			b.wash({
				at: 0.01,
				dur: 1.3,
				lo: 200,
				hi: 3400,
				gain: (u) => 0.5 * (1 - u) ** 1.6 * (0.7 + 0.3 * Math.sin(u * 190)),
				wide: 0.9,
			});
			for (let i = 0; i < 5; i++) {
				const body = slab(r.range(210, 640), STUFF.rust, r.next(), r.next(), {
					n: 9,
					rng: r,
				});
				const p = r.range(-0.95, 0.95);
				b.creak(
					0.05 + 0.06 * i,
					1.7 + 0.5 * r.next(),
					0.34,
					body,
					(u) => lerp(62, 17, u),
					{
						gain: (u) => Math.min(1, u * 9) * (1 - u) ** 1.6,
						loose: 0.35,
						pan: p,
						soft: 0.0002,
					},
				);
			}
			b.rubble(0.5, 1.6, 16, 0.3, {
				f: [380, 3000],
				stuff: STUFF.concrete,
				wide: 1,
			});
			b.dust(0.3, 2.2, 0.2);
		},
	},
	asleep: {
		s: 3.5,
		want: 15,
		what: "something vast lies down: no crack, the ground takes it, the air goes out of it for as long as it lasts, dust settles",
		draw: (b, k, r) => {
			const z = spread(k);
			b.touch(0, 0.5, 0.02, 120, 1500);
			b.ground(0.002, 92, 0.6, { q: 1.5, bent: 1.6, earth: 0.8 });
			b.ground(0, 43 + 4 * z, 1.3, { q: 4, bent: 2.2, loose: 0.6, earth: 0.7 });
			b.wash({
				at: 0,
				dur: 0.5,
				lo: 70,
				hi: (u) => lerp(1300, 260, Math.sqrt(u)),
				gain: (u) => 1.1 * (1 - u) ** 2,
				wide: 0.6,
				sharp: true,
			});
			b.ground(0.36, 47, 0.75, { q: 3, bent: 1.7, loose: 0.5 });
			b.wash({
				at: 0.36,
				dur: 0.3,
				lo: 80,
				hi: 700,
				gain: fall(2.2),
				wide: 0.6,
			});
			b.throat(0.3, 2.9, 0.42, {
				f: (u) => 38 - 9 * u,
				m: 1.25,
				open: (u) => 0.5 - 0.35 * u,
				gain: hump(0.16, 1.5),
				rough: 0.7,
				breath: 1.7,
				wide: 0.9,
			});
			b.wash({
				at: 0.35,
				dur: 2.7,
				lo: (u) => lerp(260, 120, u),
				hi: (u) => lerp(1500, 420, u),
				gain: (u) =>
					0.4 *
					hump(0.14, 1.6)(u) *
					(0.72 + 0.28 * Math.sin(u * 2.7 * 6.28 * lerp(21, 13, u))),
				wide: 0.8,
			});
			b.creak(
				0.5,
				1.1,
				0.35,
				bar(r, 88, STUFF.wood, 6),
				(u) => lerp(26, 8, u),
				{ gain: hump(0.2, 1.2), wide: 0.6 },
			);
			b.dust(0.2, 3.1, 0.16, { f: 0.7 });
		},
	},
	kind: {
		s: 3,
		want: 16,
		what: "it lets go: the chain falls off it, a hand as heavy as a boat is laid down, and it breathes out warm",
		draw: (b, k, r) => {
			const z = spread(k);
			b.touch(0, 0.8, 0.004, 500, 6000);
			b.strike(0, bar(r, 300 + 40 * z, STUFF.rust, 5, 0.1), 0.5, 0.0003);
			b.wash({
				at: 0,
				dur: 0.14,
				lo: 120,
				hi: 2000,
				gain: (u) => 0.8 * fall(2)(u),
				sharp: true,
				wide: 0.5,
			});
			b.chain(0.02, 0.62, 22, 0.75, {
				f: [310, 980],
				when: (u) => u ** 1.3,
				wide: 0.6,
			});
			b.ground(0, 57, 0.7, { q: 2.6, bent: 1.8 });
			const at = 0.3 + 0.03 * z;
			b.ground(at, 46, 1.25, { q: 4, bent: 1.8, loose: 0.5, earth: 0.7 });
			b.wash({
				at,
				dur: 0.24,
				lo: 90,
				hi: 900,
				gain: fall(2),
				wide: 0.4,
				sharp: true,
			});
			b.creak(
				0.12,
				0.7,
				0.5,
				bar(r, 118, { eta: 0.03, hold: 12 }, 6),
				(u) => lerp(48, 9, u),
				{ gain: fall(1.4), wide: 0.4 },
			);
			b.throat(0.42, 2.3, 0.42, {
				f: (u) => 62 - 9 * u + 2 * Math.sin(u * 17),
				m: 0.95,
				open: (u) => 0.12 + 0.2 * hump(0.3)(u),
				gain: hump(0.28, 1.5),
				rough: 0.12,
				breath: 0.85,
				wide: 0.7,
			});
			b.wash({
				at: 0.45,
				dur: 2.2,
				lo: 180,
				hi: (u) => 500 + 700 * hump(0.25)(u),
				gain: (u) => 0.32 * hump(0.25, 1.5)(u),
				wide: 0.8,
			});
		},
	},
	hungry: {
		s: 2.8,
		want: 22,
		what: "jaws shut on nothing, a throat behind them, a stomach behind that, and they shut again (0.62 s)",
		draw: (b, k, r) => {
			const z = spread(k);
			const jaw = (t: number, g: number, p: number) => {
				b.ground(t, 72, 0.9 * g, { q: 1.8, bent: 3, earth: 0.6 });
				b.touch(t, 1.2 * g, 0.009, 350, 7500, p);
				for (let i = 0; i < 9; i++) {
					const q = t + 0.016 * r.next() ** 1.5;
					b.strike(
						q,
						bar(r, r.range(330, 1100), STUFF.bone, 5, 0.06),
						0.5 * g * r.range(0.4, 1),
						0.00015,
						p + r.range(-0.5, 0.5),
					);
				}
				b.wash({
					at: t,
					dur: 0.11,
					lo: 170,
					hi: 2600,
					gain: (u) => g * fall(2.2)(u),
					pan: p,
					wide: 0.4,
					sharp: true,
				});
			};
			jaw(0, 1.15, -0.1);
			b.ground(0.004, 46, 0.9, { q: 3.6, bent: 2.8 });
			b.throat(0.04, 1.6, 0.5, {
				f: (u) => 49 + 16 * Math.sin(u * 3.4) + 5 * z,
				m: 1.15,
				open: (u) => 0.25 + 0.65 * Math.sin(Math.min(1, u * 1.2) * 3),
				gain: hump(0.2, 1),
				rough: 0.95,
				breath: 0.6,
				dirt: 0.8,
				wide: 0.7,
			});
			b.creak(0.3, 0.32, 0.4, bar(r, 260, STUFF.horn, 6), (u) => 60 + 60 * u, {
				gain: (u) => u,
				wide: 0.3,
			});
			jaw(0.62 + 0.03 * z, 0.85, 0.15);
			b.gloop(0.08, 1.9, 40, 0.3, [2.5, 17], 0, 0.6);
			b.throat(1.2, 1.5, 0.2, {
				f: (u) => 27 + 13 * Math.sin(u * 7),
				m: 2,
				open: () => 0.2,
				rough: 1,
				breath: 0.4,
				gain: hump(0.3),
			});
			b.gloop(1.3, 1.3, 9, 0.3, [2, 7], 0.2, 0.8);
		},
	},
	iron: {
		s: 4.4,
		want: 23,
		what: "plates as large as a street are dropped on one another, rivets go, and the whole of it groans",
		draw: (b, k, r) => {
			const z = spread(k);
			burst(b, 0.8, { hi: 7000, f: 60 });
			for (const [t0, f, g, p] of [
				[0, 47, 1, 0],
				[0.07, 83, 0.75, -0.6],
				[0.17, 120, 0.65, 0.6],
				[0.31, 58, 0.85, 0.2],
				[0.42, 190, 0.4, -0.8],
			] as const) {
				const t = t0 * (0.8 + 0.4 * z);
				b.strike(
					t,
					crash(r, f * (0.9 + 0.2 * r.next()), {
						n: 110,
						tau: 0.42,
						top: 6000,
						tilt: 0.6,
					}),
					0.11 * g,
					0.00012,
					p,
					0.6,
				);
				b.touch(t, 0.75 * g, 0.012, 300, 8000, p);
				b.crunch(t, 0.45, 0.95 * g, {
					size: [150, 4200],
					per: 1700,
					pan: p,
					gain: hump(0.02, 2),
				});
			}
			b.ground(0, 44, 1.25, { q: 4.5, bent: 2.6, earth: 0.5 });
			b.ground(0.31 * (0.85 + 0.3 * z), 52, 0.8, { q: 3, bent: 2.4 });
			b.creak(
				0.5,
				1.5,
				0.55,
				slab(86, STUFF.iron, 0.3, 0.27, { n: 18, rng: r, warp: 0.05 }),
				(u) => 150 - 95 * u + 14 * Math.sin(u * 19),
				{ gain: hump(0.35, 1.2), loose: 0.16, wide: 0.7, soft: 0.0007 },
			);
			for (let i = 0; i < 9; i++) {
				const t = 0.3 + 1.2 * r.next();
				b.rubble(t, 0.05, 1, 0.32, {
					f: [1300, 3200],
					stuff: STUFF.rust,
					back: 0.66,
					wide: 1,
				});
			}
		},
	},
	paper: {
		s: 2.8,
		want: 19,
		what: "a sheet as large as a sail snaps tight, a ton of pages lands under it, and the last ones come down",
		draw: (b, k, r) => {
			const z = spread(k);
			b.touch(0, 1.6, 0.005, 700, 11000);
			b.wash({
				at: 0,
				dur: 0.12,
				lo: 150,
				hi: 4600,
				gain: (u) => 1.4 * fall(2)(u),
				wide: 0.5,
				sharp: true,
			});
			b.sheets(0, 0.7, 1.1, 60, {
				gain: (u) => Math.min(1, u * 60) * (1 - u) ** 1.6,
				per: 900,
				wide: 0.9,
			});
			b.flap(0, 1, 4, 0);
			b.ground(0, 74, 0.8, { q: 1.8, bent: 2.2, earth: 0.9 });
			b.ground(0.002, 44, 1.15, { q: 4, bent: 2.4, earth: 0.6 });
			const at = 0.24 + 0.04 * z;
			for (let i = 0; i < 6; i++) {
				const t = at + 0.055 * i + 0.03 * r.next();
				b.ground(t, 62 + 9 * i, 0.75 * 0.84 ** i, {
					q: 1.6,
					bent: 1.8,
					earth: 1.3,
				});
				b.wash({
					at: t,
					dur: 0.1,
					lo: 160,
					hi: 1700,
					gain: (u) => 0.7 * 0.86 ** i * fall(2)(u),
					pan: r.range(-0.6, 0.6),
					wide: 0.4,
					sharp: true,
				});
			}
			b.sheets(at, 1.1, 0.8, 200, { gain: hump(0.12, 1.7), per: 700, wide: 1 });
			b.rip(0.5, 0.42, 0.55, {
				from: 700,
				to: 2600,
				pan: (u) => lerp(-0.7, 0.7, u),
			});
			b.ground(at, 38, 1.05, { q: 4, bent: 2 });
			for (let i = 0; i < 9; i++) {
				b.sheets(0.8 + 1.4 * r.next(), 0.5, 0.07, 1, {
					per: 500,
					pan: r.range(-0.9, 0.9),
					wide: 0.1,
				});
			}
		},
	},
	wet: {
		s: 3.4,
		want: 21,
		what: "the sea falls on it: the slap, the weight that drags back, and everything running",
		draw: (b, k, r) => {
			const z = spread(k);
			const w = wander(r, 22);
			b.touch(0, 1.2, 0.006, 300, 8000);
			b.splash(0, 2.6, 1.05, { wide: 0.9, dur: 1.7 });
			b.ground(0, 47 + 5 * z, 1.1, { q: 4, bent: 2, loose: 0.8, earth: 1 });
			b.wash({
				at: 0,
				dur: 2.4,
				lo: (u) => lerp(120, 420, u),
				hi: (u) => lerp(6200, 1500, Math.sqrt(u)),
				gain: (u) =>
					1.1 * Math.min(1, u * 40) * (1 - u) ** 1.8 * (0.5 + 0.8 * w(u)),
				wide: 0.9,
			});
			b.wash({
				at: 0.15,
				dur: 1.9,
				lo: 55,
				hi: (u) => lerp(420, 170, u),
				gain: (u) => 0.75 * hump(0.2, 1.6)(u) * (0.5 + 0.7 * w(u)),
				wide: 0.5,
			});
			b.splash(0.22 + 0.06 * z, 1.5, 0.6, { pan: 0.5, wide: 0.6 });
			b.splash(0.47, 1.1, 0.45, { pan: -0.6, wide: 0.6 });
			b.gloop(0.3, 1.6, 46, 0.32, [2, 16], 0, 0.9);
			for (let i = 0; i < 46; i++) {
				const t = 0.7 + 2.5 * r.next() ** 0.9;
				b.bubble(
					t,
					r.range(0.8, 3.6),
					0.2 * r.next() * (1.1 - t / 3.4),
					r.range(-1, 1),
				);
			}
		},
	},
	dry: {
		s: 3,
		want: 21,
		what: "the water goes out of it at one stroke: clay splits, a beam splits, and sand runs until there is none",
		draw: (b, k, r) => {
			const z = spread(k);
			burst(b, 0.95, { hi: 9000, s: 0.06, f: 70 });
			b.crack(0, 1.1, {
				f: [260, 3600],
				stuff: STUFF.dry,
				n: 44,
				dur: 0.42,
				wide: 0.9,
			});
			b.ground(0, 44, 1.35, { q: 4.2, bent: 2.6, earth: 0.7 });
			for (let i = 0; i < 5; i++) {
				const t = 0.07 + 0.55 * ((i + r.next()) / 5) ** 1.3;
				b.crack(t, 0.75 * 0.85 ** i, {
					f: [r.range(230, 480), 3000],
					stuff: i % 2 ? STUFF.dry : STUFF.concrete,
					n: 14,
					dur: 0.12,
					pan: r.range(-0.8, 0.8),
					wide: 0.3,
				});
			}
			b.creak(
				0.12,
				0.5,
				0.65,
				bar(r, 150 + 30 * z, STUFF.dry, 7),
				(u) => 30 + 150 * u,
				{ gain: (u) => u ** 1.3, loose: 0.6, wide: 0.5 },
			);
			b.crack(0.62, 0.9, {
				f: [190, 2600],
				stuff: STUFF.dry,
				n: 24,
				dur: 0.3,
				wide: 0.7,
			});
			b.ground(0.62, 40, 1, { q: 3.6, bent: 2 });
			b.rubble(0.3, 1.2, 28, 0.42, {
				f: [480, 3600],
				stuff: STUFF.tile,
				wide: 1,
			});
			const w = wander(r, 12);
			b.wash({
				at: 0.5,
				dur: 2.5,
				lo: 1500,
				hi: (u) => lerp(6500, 3200, u),
				gain: (u) => 0.26 * hump(0.12, 1.3)(u) * (0.5 + 0.7 * w(u)),
				wide: 0.9,
			});
			b.grit(0.4, 2.5, 240, 0.3, {
				f: [1600, 6500],
				gain: hump(0.1, 1.2),
				wide: 0.9,
			});
		},
	},
};

const GRIP: Record<string, { what: string; draw: Three }> = {
	enormous: {
		what: "the road sags under him",
		draw: (b, k, r) => {
			const z = spread(k);
			b.ground(0, 61 + 12 * z, 0.9, { q: 1.6, bent: 2.4, earth: 0.5 });
			b.creak(
				0.015,
				0.16,
				0.3,
				slab(150, STUFF.concrete, 0.3, z, { n: 8, rng: r }),
				() => 48,
				{ gain: fall(1) },
			);
			b.rubble(0.04, 0.12, 2, 0.2, { f: [700, 2200], stuff: STUFF.concrete });
		},
	},
	tiny: {
		what: "a pin, and hardly that",
		draw: (b, k, r) => {
			const f = lerp(2300, 3900, spread(k));
			b.touch(0, 0.7, 0.0016, 1800, 9000);
			b.strike(0, lump(r, f, STUFF.bone, 3), 0.25, 0.00003);
			b.touch(0.03 + 0.03 * spread(k, 1), 0.3, 0.0012, 2000, 9000);
		},
	},
	burning: {
		what: "embers under the letter",
		draw: (b, k, r) => {
			b.fire(0, 0.26, 0.9, { size: 0.6, crackle: 2.4, gain: fall(1.4) });
			b.touch(0, 0.5, 0.003, 700, 7000);
			void k;
			void r;
		},
	},
	frozen: {
		what: "a skin of ice breaks",
		draw: (b, k, r) => {
			b.crack(0, 0.5, {
				f: [1100, 6000],
				stuff: STUFF.ice,
				n: 9,
				dur: 0.1,
				snap: 0.6,
			});
			if (k % 2) {
				b.strike(
					0.05,
					slab(1300 + 500 * spread(k), STUFF.ice, r.next(), r.next(), {
						n: 4,
						rng: r,
					}),
					0.16,
					0.00005,
				);
			}
		},
	},
	loud: {
		what: "the block answers too much: tin shaking on it",
		draw: (b, k, r) => {
			b.creak(
				0,
				0.18,
				0.8,
				slab(330 + 160 * spread(k), STUFF.rust, 0.3, 0.4, { n: 9, rng: r }),
				() => 95,
				{ gain: fall(1.6), loose: 0.3 },
			);
			b.wash({
				at: 0,
				dur: 0.08,
				lo: 250,
				hi: 2600,
				gain: (u) => 0.7 * fall(2)(u),
				sharp: true,
			});
		},
	},
	asleep: {
		what: "wool",
		draw: (b, k) => {
			b.wash({
				at: 0,
				dur: 0.2 + 0.08 * spread(k),
				lo: 120,
				hi: (u) => lerp(620, 260, u),
				gain: (u) => fall(2)(u),
				sharp: true,
			});
			b.wash({
				at: 0.03,
				dur: 0.22,
				lo: 500,
				hi: 1400,
				gain: (u) => 0.16 * Math.sin(Math.PI * u),
			});
		},
	},
	kind: {
		what: "moss, a slack rope",
		draw: (b, k, r) => {
			b.wash({
				at: 0,
				dur: 0.12,
				lo: 150,
				hi: 800,
				gain: (u) => 0.9 * fall(2)(u),
				sharp: true,
			});
			b.creak(
				0.02,
				0.14,
				0.22,
				bar(r, 210 + 60 * spread(k), STUFF.wood, 5),
				() => 26,
				{ gain: fall(1) },
			);
		},
	},
	hungry: {
		what: "teeth",
		draw: (b, k, r) => {
			for (let i = 0; i < 2 + (k % 3); i++) {
				const t = i * r.range(0.018, 0.04);
				b.strike(
					t,
					bar(r, r.range(780, 1700), STUFF.bone, 4),
					0.6 * 0.75 ** i,
					0.00008,
				);
				b.touch(t, 0.5 * 0.75 ** i, 0.002, 900, 6000);
			}
			if (k % 2) {
				b.gloop(0.05, 0.12, 2, 0.35, [4, 9]);
			}
		},
	},
	iron: {
		what: "a plate shifts under the block",
		draw: (b, k, r) => {
			b.strike(
				0,
				crash(r, 170 + 90 * spread(k), {
					n: 50,
					tau: 0.03,
					top: 4200,
					tilt: 0.6,
				}),
				0.14,
				0.0004,
			);
			b.crunch(0, 0.08, 0.8, { size: [260, 3600], per: 1500, gain: fall(1.8) });
			b.ground(0, 92, 0.4, { q: 1.3 });
		},
	},
	paper: {
		what: "a page underfoot",
		draw: (b, k) => {
			b.sheets(0, 0.16 + 0.1 * spread(k), 0.9, 1.5, {
				gain: (u) => Math.min(1, u * 80) * (1 - u) ** 1.6,
				per: 750,
			});
		},
	},
	wet: {
		what: "a puddle",
		draw: (b, k, r) => {
			b.touch(0, 0.8, 0.016, 350, 4600);
			b.bubble(0.008, r.range(5, 11), 0.6);
			for (let i = 0; i < 7 + k; i++) {
				b.bubble(0.02 + 0.2 * r.next() ** 1.4, r.range(0.8, 3), 0.3 * r.next());
			}
			b.grit(0.01, 0.2, 120, 0.2, { f: [2500, 7000], tau: 0.0007 });
		},
	},
	dry: {
		what: "clay and sand",
		draw: (b, k, r) => {
			b.crack(0, 0.6, {
				f: [700, 3600],
				stuff: STUFF.tile,
				n: 7,
				dur: 0.08,
				snap: 0.8,
			});
			b.grit(0.01, 0.22, 260, 0.45, { f: [1500, 6000], gain: fall(1.3) });
			void r;
			void k;
		},
	},
};

/**
 * Everything a creature does is heard through this when a word has changed what
 * it is made of.
 */
const COAT: Record<string, { s: number; what: string; draw: Three }> = {
	enormous: {
		s: 1.8,
		what: "joints like bridges, and the ground minds",
		draw: (b, k, r) => {
			const z = spread(k);
			b.ground(0, 41 + 5 * z, 1.1, { q: 3, bent: 2.6, earth: 0.6 });
			b.creak(
				0.01,
				0.6,
				0.9,
				slab(74 + 14 * z, { eta: 0.018, hold: 9 }, 0.3, 0.2 + 0.4 * z, {
					n: 14,
					rng: r,
				}),
				(u) => lerp(52, 17, u),
				{ gain: hump(0.15, 1.3), loose: 0.5 },
			);
			b.rubble(0.2, 1, 9, 0.35, { f: [260, 1800], stuff: STUFF.stone });
		},
	},
	tiny: {
		s: 0.6,
		what: "claws the size of pins",
		draw: (b, k, r) => {
			for (let i = 0; i < 6 + (k % 3); i++) {
				const t = i * 0.045 * r.range(0.7, 1.3);
				b.strike(t, lump(r, r.range(2200, 3900), STUFF.bone, 3), 0.4, 0.00004);
				b.touch(t, 0.4, 0.0014, 1600, 9000);
			}
		},
	},
	burning: {
		s: 1.5,
		what: "flames pulled along behind it, resin going off",
		draw: (b, k, r) => {
			b.fire(0, 1.4, 1, { size: 1.7, crackle: 2, gain: hump(0.07, 1.5) });
			b.flap(0, 0.8, 2.6);
			b.crack(0.04 + 0.1 * spread(k), 0.4, {
				f: [600, 3600],
				stuff: STUFF.dry,
				n: 5,
				dur: 0.05,
			});
			void r;
		},
	},
	frozen: {
		s: 1.3,
		what: "ice grinding in every joint, splinters off it",
		draw: (b, k, r) => {
			const z = spread(k);
			b.crack(0, 0.6, { f: [420, 4800], stuff: STUFF.ice, n: 16, dur: 0.2 });
			b.creak(
				0.01,
				0.42,
				0.6,
				slab(230 + 60 * z, { eta: 0.005, hold: 9 }, 0.3, 0.3, {
					n: 13,
					rng: r,
				}),
				(u) => 80 - 40 * u,
				{ loose: 0.6, gain: hump(0.1, 1.4) },
			);
			b.rubble(0.15, 0.6, 8, 0.32, {
				f: [1300, 5200],
				stuff: STUFF.ice,
				back: 0.5,
			});
		},
	},
	loud: {
		s: 1.2,
		what: "every plate and tooth of it shaking with its own voice",
		draw: (b, k, r) => {
			const z = spread(k);
			b.throat(0, 0.75, 0.9, {
				f: (u) => 84 + 22 * z - 26 * u,
				m: 0.8,
				open: (u) => 1 - u,
				rough: 0.7,
				breath: 0.7,
				dirt: 0.8,
				gain: (u) => Math.min(1, u * 40) * (1 - u),
			});
			b.creak(
				0.01,
				0.9,
				0.5,
				slab(300, STUFF.rust, 0.4, z, { n: 10, rng: r }),
				(u) => 84 - 40 * u,
				{ gain: fall(1.5), loose: 0.3 },
			);
		},
	},
	asleep: {
		s: 1.8,
		what: "slack: a body that is moved and doesn't wake, a breath",
		draw: (b, k, r) => {
			const z = spread(k);
			b.ground(0, 66 + 8 * z, 0.5, { q: 1.8, bent: 1.4, earth: 0.9 });
			b.throat(0.05, 1.6, 1.3, {
				f: (u) => 36 - 9 * u,
				m: 1.3 + 0.4 * z,
				open: () => 0.25,
				breath: 1.8,
				rough: 0.7,
				gain: hump(0.25, 1.4),
			});
			b.wash({
				at: 0,
				dur: 0.4,
				lo: 200,
				hi: 900,
				gain: (u) => 0.4 * fall(1.6)(u),
			});
			void r;
		},
	},
	kind: {
		s: 1.4,
		what: "weight put down with care, a rope gone slack",
		draw: (b, k, r) => {
			const z = spread(k);
			b.ground(0, 58 + 7 * z, 0.8, { q: 2.2, bent: 1.5, earth: 0.7 });
			b.creak(
				0.03,
				0.4,
				0.4,
				bar(r, 140 + 30 * z, STUFF.wood, 6),
				(u) => lerp(34, 11, u),
				{ gain: fall(1.2) },
			);
			b.throat(0.1, 1.1, 0.7, {
				f: (u) => 66 - 8 * u,
				m: 0.8,
				open: () => 0.12,
				breath: 0.8,
				rough: 0.12,
				gain: hump(0.35, 1.3),
			});
		},
	},
	hungry: {
		s: 1.2,
		what: "a wet jaw working",
		draw: (b, k, r) => {
			const z = spread(k);
			b.throat(0, 0.8, 0.8, {
				f: (u) => 46 + 10 * z + 12 * Math.sin(u * 5),
				m: 0.95,
				open: (u) => 0.3 + 0.5 * Math.sin(u * 3.1),
				rough: 0.95,
				breath: 0.5,
				dirt: 0.6,
				gain: hump(0.2),
			});
			b.gloop(0, 0.7, 9, 0.6, [5, 18]);
			const t = 0.36 + 0.1 * z;
			for (let i = 0; i < 4; i++) {
				b.strike(
					t + 0.008 * i,
					bar(r, r.range(500, 1300), STUFF.bone, 4),
					0.45,
					0.0001,
				);
			}
			b.touch(t, 0.5, 0.004, 700, 6000);
		},
	},
	iron: {
		s: 1.6,
		what: "plates as thick as a hand, dragged over one another",
		draw: (b, k, r) => {
			const z = spread(k);
			for (let i = 0; i < 3; i++) {
				const t = i * 0.11 * r.range(0.7, 1.3);
				const g = 0.8 ** i;
				b.strike(
					t,
					crash(r, r.range(80, 190), {
						n: 90,
						tau: 0.16,
						top: 4600,
						tilt: 0.62,
					}),
					0.12 * g,
					0.0004,
				);
				b.crunch(t, 0.16, 0.9 * g, {
					size: [190, 3600],
					per: 1500,
					gain: fall(1.8),
				});
				b.ground(t, 72, 0.6 * g, { q: 1.6 });
			}
			b.creak(
				0.06,
				0.8,
				0.45,
				crash(r, 130 + 30 * z, { n: 70, tau: 0.05, top: 3200, tilt: 0.5 }),
				(u) => 70 - 40 * u,
				{ loose: 0.6, gain: hump(0.25, 1.3) },
			);
		},
	},
	paper: {
		s: 1.2,
		what: "folds as large as doors, one torn edge",
		draw: (b, k, r) => {
			b.sheets(0, 0.7, 1, 26, {
				gain: (u) => Math.min(1, u * 40) * (1 - u) ** 1.4,
			});
			b.flap(0, 0.9, 1.9);
			b.flap(0.17 + 0.05 * spread(k), 0.5, 1.4);
			if (k % 2) {
				b.rip(0.2, 0.2, 0.4);
			}
			void r;
		},
	},
	wet: {
		s: 1.5,
		what: "a sheet of water slides off it, and drips",
		draw: (b, k, r) => {
			b.splash(0, 0.55 + 0.2 * spread(k), 0.8, { wide: 0.3 });
			b.gloop(0.05, 0.5, 8, 0.5, [5, 16]);
			for (let i = 0; i < 16; i++) {
				b.bubble(0.4 + 1 * r.next(), r.range(1, 4), 0.25 * r.next());
			}
		},
	},
	dry: {
		s: 1.2,
		what: "it splits a little wherever it bends, and sheds",
		draw: (b, k, r) => {
			const z = spread(k);
			b.creak(
				0,
				0.4,
				0.7,
				bar(r, 170 + 60 * z, STUFF.dry, 7),
				(u) => 35 + 60 * u,
				{ loose: 0.6, gain: hump(0.4, 1) },
			);
			b.crack(0, 0.5, { f: [420, 3200], stuff: STUFF.dry, n: 12, dur: 0.3 });
			b.grit(0.05, 1, 200, 0.4, { f: [1500, 6000], gain: hump(0.1, 1.4) });
		},
	},
};
export const STATES = Object.keys(BLOW);
for (const id of STATES) {
	const w = BLOW[id];
	const g = GRIP[id];
	const c = COAT[id];
	page(`word ${id} blow`, {
		n: 3,
		s: w.s,
		sides: 2,
		want: w.want,
		win: 0.4,
		deep: true,
		what: w.what,
		draw: (b, k, r) => {
			w.draw(b, k, r);
			b.thunder(0.06, w.s - 0.1, id === "tiny" ? 0 : 0.3, { hi: 300 });
			b.kind(0.35);
			b.mass(0.2, 0.1);
		},
	});
	page(`word ${id} grip`, {
		n: 6,
		s: 0.4,
		want: -6,
		win: 0.05,
		what: `along with a key: ${g.what}`,
		draw: (b, k, r) => {
			g.draw(b, k, r);
			b.kind(0.3);
		},
	});
	page(`word ${id} coat`, {
		n: 4,
		s: c.s,
		want: id === "tiny" ? -2 : id === "asleep" || id === "kind" ? 6 : 10,
		win: 0.2,
		what: `a creature that is ${id} moves: ${c.what}`,
		draw: (b, k, r) => {
			c.draw(b, k, r);
			b.kind(0.3);
		},
	});
}
