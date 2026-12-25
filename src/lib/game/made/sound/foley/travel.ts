// Written by scripts/game/port. The next run writes over any change made here.
/** Those who ride, the ways of going, and what only one place does. */

import { arc } from "./beasts";
import { page, spread } from "./book";
import {
	type Bench,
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

type Three = (b: Bench, k: number, r: Rng) => void;
const coat = (b: Bench, at: number, g: number, size: number, f = 700) => {
	b.flap(at, g, size);
	b.crunch(at, 0.12 + 0.05 * size, 0.2 * g, {
		size: [f * 0.6, f * 4],
		per: 900,
		even: 1,
		gain: hump(0.2, 1.6),
	});
};
/**
 * Each has something on him that nobody else has. `n`: how much of it, a small
 * stir or a whole leap.
 */
const RIDERS: Record<
	string,
	{ what: string; draw(b: Bench, r: Rng, n: number, z: number): void }
> = {
	vellum: {
		what: "a page as large as a door, a robe, a horn against the staff",
		draw: (b, r, n, z) => {
			b.sheets(0, 0.2 + 0.4 * n, 0.8, 5 + 14 * n, {
				gain: (u) => Math.min(1, u * 14) * (1 - u) ** 1.4,
				per: 420,
			});
			coat(b, 0.02, 0.5 + 0.4 * n, 1 + 1.6 * n);
			if (n > 0.5 || z > 0.6) {
				b.strike(0.06, bar(r, 430 + 90 * z, STUFF.horn, 4), 0.2, 0.0004);
			}
		},
	},
	toll: {
		what: "a blade under a weight, a bell held still by a strap",
		draw: (b, r, n, z) => {
			b.scrape(
				0,
				0.16 + 0.3 * n,
				0.3,
				crash(r, 330 + 90 * z, { n: 40, tau: 0.07, top: 6000 }),
				hump(0.3),
				{ per: 3200 },
			);
			b.strike(0.01, bell(r, 330 + 24 * z, 0.1 + 0.12 * n), 0.22, 0.0012);
			b.ground(0, 84, 0.3 + 0.4 * n, { q: 1.4 });
		},
	},
	juno: {
		what: "boots, a strap, a red coat",
		draw: (b, r, n, z) => {
			for (const [t, g] of n > 0.5
				? [
						[0, 1],
						[0.24 + 0.05 * z, 0.9],
					]
				: [[0, 1]]) {
				b.ground(t, 96, 0.6 * g, { q: 1.2, earth: 0.9 });
				b.crunch(t, 0.07, 0.5 * g, { size: [420, 3200], per: 900 });
			}
			coat(b, 0.04, 0.3 + 0.4 * n, 0.8 + n);
			b.strike(
				0.07,
				crash(r, 900, { n: 12, tau: 0.03, top: 5000 }),
				0.06,
				0.0002,
			);
		},
	},
	benthe: {
		what: "water that comes along with her, a lamp on a stalk",
		draw: (b, r, n, z) => {
			b.wash({
				at: 0,
				dur: 0.35 + 0.4 * n,
				lo: 110,
				hi: (u) => 380 + 500 * hump(0.3)(u),
				gain: (u) => 0.7 * hump(0.25, 1.6)(u),
			});
			b.gloop(0.02, 0.3 + 0.4 * n, 5 + Math.round(9 * n), 0.4, [2.5, 11]);
			b.strike(
				0.05,
				slab(720 + 120 * z, STUFF.glass, 0.3, 0.4, { n: 4, rng: r }).map(
					([f, a, t]) => [f, a, Math.min(0.09, t)],
				),
				0.08,
				0.0012,
			);
			b.cut({ over: 2600 });
		},
	},
	holt: {
		what: "four feet, tweed, and she isn't supposed to have four",
		draw: (b, r, n, z) => {
			for (const [t, g] of [
				[0, 1],
				[0.05 + 0.02 * z, 0.8],
				...(n > 0.5
					? [
							[0.17, 0.9],
							[0.21, 0.7],
						]
					: []),
			] as [number, number][]) {
				b.ground(t, 118 + 20 * r.next(), 0.5 * g, { q: 1.1, earth: 1 });
				b.crunch(t, 0.05, 0.45 * g, { size: [600, 3600], per: 1100 });
			}
			coat(b, 0.03, 0.3 + 0.2 * n, 0.8 + 0.5 * n, 500);
		},
	},
	crake: {
		what: "one beat of a coat that is wings",
		draw: (b, _r, n, z) => {
			coat(b, 0, 1, 1.4 + 1.6 * n, 620);
			if (n > 0.5) {
				coat(b, 0.21 + 0.04 * z, 0.7, 2.2, 520);
			}
			b.wash({
				at: 0.02,
				dur: 0.3 + 0.3 * n,
				lo: 700,
				hi: 3600,
				gain: (u) => 0.14 * hump(0.3, 1.6)(u),
			});
		},
	},
	pavane: {
		what: "wood on wood, and the thread that lifted it",
		draw: (b, r, n, z) => {
			const m = 2 + Math.round(3 * n);
			for (let i = 0; i < m; i++) {
				const t = i * (0.045 + 0.03 * r.next());
				b.strike(
					t,
					bar(r, r.range(480, 860), STUFF.dry, 5, 0.06).map(([f, a, d]) => [
						f,
						a,
						Math.min(d, 0.018),
					]),
					0.5 * 0.85 ** i,
					0.0004,
				);
				b.touch(t, 0.3 * 0.85 ** i, 0.005, 500, 3600);
			}
			b.creak(
				0.01,
				0.1 + 0.2 * n,
				0.2,
				[
					[260, 1, 0.012],
					[530, 0.6, 0.008],
				],
				(u) => 90 + 60 * u,
				{ loose: 0.4 },
			);
			coat(b, 0.05, 0.25, 0.8 + z);
		},
	},
	nobody: {
		what: "plates that are fastened to nobody",
		draw: (b, r, n, z) => {
			const m = 3 + Math.round(4 * n);
			for (let i = 0; i < m; i++) {
				b.strike(
					i * r.range(0.018, 0.05),
					crash(r, r.range(260, 520), {
						n: 26,
						tau: 0.09,
						top: 5600,
						tilt: 0.45,
					}),
					0.17 * 0.86 ** i,
					0.00025,
				);
			}
			b.ground(0, 88, 0.4 + 0.3 * n, { q: 1.3 });
			b.scrape(
				0.03,
				0.14 + 0.2 * n,
				0.16,
				crash(r, 420 + 80 * z, { n: 24, tau: 0.05, top: 5000 }),
				fall(1),
				{ per: 2600 },
			);
		},
	},
	atrament: {
		what: "ink, thrown and caught",
		draw: (b, _r, n, z) => {
			b.splash(0, 0.16 + 0.3 * n, 0.6, { wide: 0.1, dur: 0.2 + 0.3 * n });
			b.gloop(0.01, 0.2 + 0.4 * n, 5 + Math.round(8 * n), 0.6, [4, 13]);
			b.wash({
				at: 0,
				dur: 0.2 + 0.2 * n,
				lo: 140,
				hi: 520 + 200 * z,
				gain: fall(1.6),
			});
			b.cut({ over: 3000 });
		},
	},
	ione: {
		what: "a heel, and a dress as heavy as a curtain after it",
		draw: (b, r, n, z) => {
			b.ground(0, 128, 0.4, { q: 1 });
			b.touch(0, 0.5, 0.005, 700, 4000);
			b.strike(
				0,
				bar(r, 520 + 80 * z, STUFF.wood, 4).map(([f, a, d]) => [
					f,
					a,
					Math.min(d, 0.012),
				]),
				0.35,
				0.0004,
			);
			b.crunch(0.03, 0.3 + 0.4 * n, 0.32, {
				size: [900, 4200],
				per: 1500,
				even: 1,
				gain: hump(0.25, 1.5),
			});
			if (n > 0.5) {
				coat(b, 0.1, 0.5, 2);
			}
		},
	},
};
for (const [id, e] of Object.entries(RIDERS)) {
	page(`ride ${id} stir`, {
		n: 5,
		s: 0.7,
		want: -5,
		win: 0.1,
		what: e.what,
		draw: (b, k, r) => {
			e.draw(b, r, 0.05 + 0.2 * spread(k, 1), spread(k));
			b.kind(0.3);
		},
	});
	page(`ride ${id} turn`, {
		n: 3,
		s: 1.2,
		want: 1,
		win: 0.1,
		what: `all of it: ${e.what}`,
		draw: (b, k, r) => {
			e.draw(b, r, 1, spread(k));
			b.air(0, 0.5, 420, 0.3, { peak: 0.3 });
			b.kind(0.3);
		},
	});
	page(`ride ${id} hello`, {
		n: 1,
		s: 2.2,
		want: 0,
		win: 0.2,
		what: `he is looked at: ${e.what}`,
		draw: (b, _k, r) => {
			e.draw(b, r, 0.8, 0.4);
			const c = new (b.constructor as typeof Bench)(b.sr, 1.2, r, 1);
			e.draw(c, r, 0.3, 0.8);
			b.lay(c.l, 0.62, 0.6);
			b.thunder(0.02, 2, 0.3);
			b.kind(0.3);
		},
	});
}

/** `loop` has no swell of its own: the speed is somebody else's to give. */
const WAYS: Record<
	string,
	{
		want?: number;
		what: string;
		loop: Three;
		do: Three;
		fail: Three;
		land: Three;
	}
> = {};
const landed =
	(size: number, f: number, also?: Three): Three =>
	(b, k, r) => {
		b.ground(0, f + 8 * spread(k), 1.2, { q: 2.6, earth: 0.8 });
		b.crunch(0, 0.24, 0.9, {
			size: [260, 3400],
			per: 1100,
			gain: hump(0.03, 1.8),
		});
		b.crunch(0.1, 0.6, 0.35, { size: [320, 3200], per: 110 });
		b.air(0, 0.4, 150, 0.4 * size, { peak: 0.1 });
		also?.(b, k, r);
		b.mass(0.15, 0.08);
	};
const rush = (b: Bench, r: Rng, f: number, g: number, wild: number) => {
	const w = wander(r, b.s * wild, 3);
	const v = wander(r, b.s * wild * 2.2, 2);
	b.wash({
		at: 0,
		dur: b.s,
		lo: f * 0.35,
		hi: (u) => f * (1.6 + 1.6 * w(u)),
		gain: (u) => g * (0.72 + 0.4 * v(u)),
		wide: 0.95,
	});
	b.wash({
		at: 0,
		dur: b.s,
		lo: 60,
		hi: f * 0.5,
		gain: (u) => 0.6 * g * (0.6 + 0.6 * w(u)),
		wide: 0.6,
	});
};
const whoosh = (b: Bench, at: number, dur: number, f: number, g: number) =>
	b.wash({
		at,
		dur,
		lo: (u) => f * (0.3 + 0.5 * hump(0.4)(u)),
		hi: (u) => f * (0.9 + 3 * hump(0.4)(u)),
		gain: (u) => g * hump(0.35, 1.6)(u),
	});
Object.assign(WAYS, {
	glide: {
		what: "air going by, and what he wears in it",
		loop: (b, _k, r) => {
			rush(b, r, 420, 0.7, 1.6);
			for (let t = 0.1; t < b.s - 0.3; t += r.range(0.11, 0.24)) {
				b.flap(t, r.range(0.12, 0.3), r.range(0.8, 1.6), r.range(-0.6, 0.6));
			}
		},
		do: (b, k) => {
			whoosh(b, 0, 0.7, 420 + 160 * spread(k), 1);
			b.flap(0.02, 0.6, 2.4);
		},
		fail: (b) => {
			whoosh(b, 0, 0.5, 700, 0.8);
			b.flap(0.1, 1, 3);
			b.flap(0.26, 0.7, 2);
		},
		land: landed(1, 60, (b) => b.flap(0, 0.8, 2.6)),
	},
	dive: {
		what: "a shaft, and the walls of it",
		loop: (b, _k, r) => {
			rush(b, r, 720, 0.8, 2.4);
			for (const f of [131, 214, 338]) {
				b.wash({
					at: 0,
					dur: b.s,
					lo: f * 0.95,
					hi: f * 1.05,
					gain: () => 0.3,
					wide: 0.5,
				});
			}
		},
		do: (b, k, r) => {
			whoosh(b, 0, 0.34, 900 + 300 * spread(k), 1.1);
			b.strike(
				0.05,
				crash(r, 340, { n: 20, tau: 0.08, top: 4000 }),
				0.05,
				0.0005,
			);
		},
		fail: (b, _k, r) => {
			b.strike(0, crash(r, 240, { n: 46, tau: 0.16, top: 5600 }), 0.26, 0.0002);
			b.crunch(0, 0.3, 0.6, { size: [500, 4200], per: 700 });
			whoosh(b, 0, 0.5, 800, 0.5);
		},
		land: landed(1.4, 52),
	},
	slide: {
		what: "a sledge's worth of weight on rough ice",
		loop: (b, _k, r) => {
			const w = wander(r, 14, 2);
			b.crunch(0, b.s, 0.5, {
				size: [900, 5600],
				per: 1900,
				even: 1,
				gain: (u) => 0.7 + 0.5 * w(u),
				wide: 0.8,
			});
			b.wash({
				at: 0,
				dur: b.s,
				lo: 110,
				hi: 520,
				gain: (u) => 0.5 * (0.6 + 0.6 * w(u)),
				wide: 0.5,
			});
		},
		do: (b, k, r) => {
			b.scrape(
				0,
				0.32,
				0.5,
				crash(r, 520 + 160 * spread(k), { n: 30, tau: 0.02, top: 6000 }),
				hump(0.3),
				{ per: 5000 },
			);
			b.crunch(0, 0.3, 0.6, {
				size: [900, 5200],
				per: 1500,
				gain: hump(0.2, 1.5),
			});
		},
		fail: (b) => {
			b.crunch(0, 0.8, 1, {
				size: [500, 5200],
				per: 1300,
				gain: hump(0.1, 1.2),
			});
			b.ground(0.05, 78, 0.8, { q: 1.8 });
			b.crack(0.02, 0.5, { f: [600, 4600], stuff: STUFF.ice, n: 14, dur: 0.4 });
		},
		land: landed(1, 62, (b) =>
			b.crack(0, 0.5, { f: [600, 4600], stuff: STUFF.ice, n: 14, dur: 0.4 }),
		),
	},
	swing: {
		what: "a rope as thick as an arm, and all of him on it",
		loop: (b, _k, r) => {
			rush(b, r, 300, 0.4, 1.2);
			b.creak(0, b.s, 0.5, bar(r, 120, { eta: 0.03, hold: 16 }, 7), () => 19, {
				loose: 0.7,
				gain: () => 0.8,
				wide: 0.3,
			});
		},
		do: (b, k, r) => {
			b.creak(
				0,
				0.3,
				0.7,
				bar(r, 130 + 30 * spread(k), { eta: 0.03, hold: 16 }, 7),
				(u) => 60 - 34 * u,
				{ loose: 0.5, gain: fall(1) },
			);
			b.ground(0, 92, 0.6, { q: 1.4 });
			whoosh(b, 0.03, 0.7, 380, 0.8);
		},
		fail: (b, _k, r) => {
			b.creak(
				0,
				0.5,
				0.8,
				bar(r, 110, { eta: 0.03, hold: 16 }, 7),
				(u) => 34 - 18 * u,
				{ loose: 0.6 },
			);
			b.ground(0.03, 70, 0.7, { q: 2 });
		},
		land: landed(1, 60, (b, _k, r) =>
			b.creak(0, 0.3, 0.3, bar(r, 140, STUFF.wood, 6), (u) => 50 - 30 * u),
		),
	},
	swim: {
		what: "under water: everything is near and nothing is clear",
		loop: (b, _k, r) => {
			const w = wander(r, 8);
			b.wash({
				at: 0,
				dur: b.s,
				lo: 45,
				hi: (u) => 230 + 120 * w(u),
				gain: (u) => 0.9 * (0.6 + 0.5 * w(u)),
				wide: 0.9,
			});
			b.gloop(0, b.s - 0.3, Math.round(b.s * 5), 0.22, [2.5, 12], 0, 0.9);
			b.cut({ over: 900 });
		},
		do: (b, k) => {
			b.wash({
				at: 0,
				dur: 0.6,
				lo: 120,
				hi: (u) => 300 + 700 * hump(0.25)(u),
				gain: (u) => 1 * hump(0.2, 1.6)(u),
			});
			b.gloop(0.05, 0.5, 8 + (k % 3) * 2, 0.4, [3, 12]);
			b.cut({ over: 1500 });
		},
		fail: (b) => {
			b.gloop(0, 0.9, 26, 0.8, [5, 22]);
			b.ground(0, 60, 0.5, { q: 2 });
		},
		land: (b) => {
			b.splash(0, 1.6, 1, { dur: 1.2 });
			b.ground(0, 56, 0.9, { q: 2.4, earth: 1 });
		},
	},
	climb: {
		what: "hands, boots, rock that comes away",
		loop: (b, _k, r) => {
			b.crunch(0, b.s, 0.35, {
				size: [420, 3000],
				per: 130,
				gain: () => 0.8,
				wide: 0.7,
			});
			b.wash({
				at: 0,
				dur: b.s,
				lo: 160,
				hi: 700,
				gain: () => 0.25,
				wide: 0.6,
			});
			for (let t = 0.3; t < b.s - 0.5; t += r.range(0.6, 1.3)) {
				b.crunch(t, 0.18, 0.4, {
					size: [500, 2600],
					per: 700,
					pan: r.range(-0.5, 0.5),
				});
			}
		},
		do: (b, k) => {
			b.ground(0, 108 + 20 * spread(k), 0.6, { q: 1.2, earth: 1 });
			b.crunch(0, 0.12, 0.9, { size: [380, 3200], per: 1300 });
			b.crunch(0.06, 0.3, 0.3, { size: [600, 3000], per: 90 });
		},
		fail: (b) => {
			b.crunch(0, 0.6, 1, {
				size: [300, 3600],
				per: 900,
				gain: hump(0.12, 1.2),
			});
			b.crunch(0.2, 0.9, 0.45, { size: [280, 2400], per: 70 });
			b.ground(0.02, 84, 0.6, { q: 1.6 });
		},
		land: landed(1, 66),
	},
	ride: {
		what: "something large under him, running",
		loop: (b, _k, r) => {
			const step = 0.42;
			for (let i = 0; i * step < b.s - 0.3; i++) {
				for (const [d, g] of [
					[0, 1],
					[0.09, 0.8],
					[0.21, 0.9],
				] as const) {
					const t = i * step + d;
					b.ground(t, 74 + 10 * r.next(), 0.6 * g, {
						q: 1.6,
						earth: 0.9,
						pan: r.range(-0.2, 0.2),
					});
					b.crunch(t, 0.09, 0.4 * g, {
						size: [340, 2800],
						per: 900,
						wide: 0.4,
					});
				}
			}
			rush(b, r, 260, 0.2, 1.5);
		},
		do: (b, k, r) => {
			for (const [t, g] of [
				[0, 1],
				[0.08 + 0.02 * spread(k), 0.8],
			] as const) {
				b.ground(t, 72 + 8 * r.next(), 0.9 * g, { q: 1.8, earth: 0.9 });
				b.crunch(t, 0.12, 0.7 * g, { size: [300, 3000], per: 1000 });
			}
		},
		fail: (b) => {
			b.throat(0, 0.55, 0.6, {
				f: (u) => 120 - 34 * u,
				m: 0.6,
				open: (u) => 0.8 - 0.5 * u,
				rough: 0.9,
				breath: 1,
				dirt: 0.6,
			});
			b.ground(0.05, 68, 0.9, { q: 2 });
			b.crunch(0.05, 0.3, 0.7, { size: [300, 3000], per: 900 });
		},
		land: landed(1.2, 56),
	},
	leap: {
		what: "off, over, and down",
		loop: (b, _k, r) => {
			rush(b, r, 340, 0.55, 1.8);
		},
		do: (b, k) => {
			b.ground(0, 88, 0.9, { q: 1.4, earth: 0.9 });
			b.crunch(0, 0.1, 0.8, { size: [360, 3200], per: 1200 });
			whoosh(b, 0.03, 0.5 + 0.1 * spread(k), 480, 0.8);
		},
		fail: (b) => {
			b.crunch(0, 0.5, 1, {
				size: [260, 3000],
				per: 900,
				gain: hump(0.05, 1.2),
			});
			b.ground(0, 70, 0.9, { q: 2 });
		},
		land: landed(1.2, 56),
	},
	turn: {
		what: "under the end: close, dark, no air",
		loop: (b, _k, r) => {
			const w = wander(r, 5);
			b.wash({
				at: 0,
				dur: b.s,
				lo: 36,
				hi: (u) => 120 + 60 * w(u),
				gain: (u) => 1 * (0.7 + 0.4 * w(u)),
				wide: 0.5,
			});
			b.wash({
				at: 0,
				dur: b.s,
				lo: 200,
				hi: 420,
				gain: (u) => 0.2 * w(1 - u),
				wide: 0.9,
			});
		},
		do: (b, k) => {
			whoosh(b, 0, 0.8, 210 + 40 * spread(k), 1);
			b.ground(0, 50, 0.7, { q: 2.6 });
		},
		fail: (b) => {
			b.ground(0, 46, 1.2, { q: 4 });
			b.crunch(0, 0.5, 0.6, { size: [180, 1800], per: 500 });
		},
		land: landed(1.4, 48, (b) => b.thunder(0.02, 1.4, 0.6)),
	},
	run: {
		want: -14,
		what: "a block that slides over the ones it broke",
		loop: (b, _k, r) => {
			const w = wander(r, 12, 3);
			b.crunch(0, b.s, 0.5, {
				size: [220, 2600],
				per: 520,
				gain: (u) => 0.6 + 0.6 * w(u),
				wide: 0.8,
			});
			b.wash({
				at: 0,
				dur: b.s,
				lo: 45,
				hi: 230,
				gain: (u) => 0.8 * (0.6 + 0.6 * w(u)),
				wide: 0.5,
			});
		},
		do: (b, k) => {
			b.ground(0, 96, 0.8, { q: 1.4 });
			b.crunch(0, 0.16, 0.9, { size: [300, 3200], per: 1100 });
			b.crunch(0.08, 0.3, 0.3, { size: [300, 2400], per: 80 + 60 * spread(k) });
		},
		fail: (b) => {
			b.crunch(0, 0.5, 1, {
				size: [240, 3000],
				per: 900,
				gain: hump(0.06, 1.2),
			});
			b.ground(0, 74, 0.8, { q: 2 });
		},
		land: landed(1, 60),
	},
} satisfies typeof WAYS);
for (const [id, e] of Object.entries(WAYS)) {
	page(`way ${id} loop`, {
		n: 1,
		s: 8,
		sides: 2,
		sr: 24000,
		loop: true,
		over: 1,
		want: e.want ?? -9,
		what: e.what,
		draw: e.loop,
	});
	page(`way ${id} do`, {
		n: 4,
		s: 1.2,
		want: 2,
		win: 0.1,
		what: `one more of it: ${e.what}`,
		draw: (b, k, r) => {
			e.do(b, k, r);
			b.kind(0.25);
		},
	});
	page(`way ${id} fail`, {
		n: 3,
		s: 1.4,
		want: 6,
		win: 0.1,
		what: `it goes wrong: ${e.what}`,
		draw: (b, k, r) => {
			e.fail(b, k, r);
			b.kind(0.25);
		},
	});
	page(`way ${id} land`, {
		n: 2,
		s: 1.5,
		want: 11,
		win: 0.1,
		deep: true,
		what: `down again: ${e.what}`,
		draw: (b, k, r) => {
			e.land(b, k, r);
			b.kind(0.25);
		},
	});
}
page("way break wall", {
	n: 3,
	s: 2.8,
	sides: 2,
	want: 19,
	win: 0.2,
	deep: true,
	what: "through a wall: brick, mortar, the hole",
	draw: (b, k, r) => {
		const z = spread(k);
		b.touch(0, 1.2, 0.01, 250, 7000);
		b.ground(0, 50 + 5 * z, 1.4, { q: 3.4, earth: 0.8 });
		b.crunch(0, 0.5, 1.3, {
			size: [150, 4200],
			per: 1900,
			gain: hump(0.03, 1.8),
			wide: 0.8,
		});
		b.crunch(0.1, 1.6, 0.8, {
			size: [170, 2600],
			per: 170,
			wide: 1,
			gain: hump(0.1, 1.4),
		});
		for (let i = 0; i < 9; i++) {
			b.ground(
				0.12 + 1.1 * r.next() ** 1.3,
				r.range(80, 130),
				0.4 * (1 - i / 12),
				{ q: 1.2, pan: r.range(-0.8, 0.8) },
			);
		}
		b.dust(0.05, 2.2, 0.35);
		b.thunder(0.04, 2.4, 0.4);
		b.kind(0.3);
		b.mass(0.2, 0.1);
	},
});
page("lane hop", {
	n: 6,
	s: 0.8,
	want: 3,
	win: 0.1,
	what: "over to the next road: cloth, air, both feet",
	draw: (b, k) => {
		const z = spread(k);
		whoosh(b, 0, 0.3, 560 + 200 * z, 0.8);
		b.flap(0.01, 0.5, 1.6);
		const at = 0.17 + 0.03 * z;
		b.ground(at, 92, 0.9, { q: 1.5, earth: 0.9 });
		b.crunch(at, 0.12, 0.9, { size: [340, 3200], per: 1200 });
		b.crunch(at + 0.06, 0.3, 0.3, { size: [400, 2600], per: 90 });
	},
});

const quirk = (
	name: string,
	s: number,
	want: number,
	what: string,
	draw: Three,
	deep = true,
) =>
	page(`quirk ${name}`, {
		n: 2,
		s,
		sides: 2,
		want,
		win: 0.2,
		...(deep && { deep: true as const }),
		what,
		draw: (b, k, r) => {
			draw(b, k, r);
			b.kind(0.3);
		},
	});
quirk(
	"library shelf",
	3,
	18,
	"a shelf as high as a house goes over, and all its books",
	(b, k, r) => {
		b.creak(0, 0.6, 0.6, bar(r, 86, STUFF.wood, 7), (u) => 20 + 60 * u, {
			gain: (u) => u ** 1.2,
			loose: 0.5,
			wide: 0.5,
		});
		const at = 0.55;
		b.ground(at, 50, 1.4, { q: 3.4, earth: 0.9 });
		b.crack(at, 0.7, { f: [170, 2200], stuff: STUFF.wood, n: 18, dur: 0.4 });
		for (let i = 0; i < 26; i++) {
			const t = at + 0.9 * r.next() ** 1.4;
			const p = r.range(-0.9, 0.9);
			b.ground(t, r.range(70, 130), 0.5, { q: 1.2, earth: 1.2, pan: p });
			b.touch(t, 0.35, 0.02, 200, 1700, p);
		}
		b.sheets(at + 0.1, 1.4, 0.6, 60, { wide: 1 });
		b.dust(at, 1.9, 0.25);
		void k;
	},
);
quirk(
	"harbour wave",
	3.4,
	18,
	"the water stands up and comes over",
	(b, k, r) => {
		const w = wander(r, 18);
		b.wash({
			at: 0,
			dur: 3.2,
			lo: 80,
			hi: (u) => 300 + 4200 * hump(0.35, 1.2)(u),
			gain: (u) => 1.2 * hump(0.33, 1.6)(u) * (0.6 + 0.6 * w(u)),
			wide: 0.9,
		});
		b.ground(1, 48, 1.2, { q: 4, earth: 1 });
		b.splash(1, 2.2, 0.8, { dur: 1.6 });
		void k;
	},
);
quirk("circus jaw", 1.8, 18, "iron teeth as long as a man, shut", (b, k, r) => {
	b.touch(0, 1.3, 0.008, 400, 8000);
	for (const f of [88, 131, 205]) {
		b.strike(
			0.004 * r.next(),
			crash(r, f * (0.95 + 0.1 * spread(k)), { n: 80, tau: 0.5, top: 6500 }),
			0.3,
			0.00015,
		);
	}
	b.ground(0, 56, 1.3, { q: 2.8 });
	b.crunch(0, 0.14, 0.8, { size: [260, 4200], per: 1700 });
	b.thunder(0.02, 1.5, 0.4);
});
quirk(
	"circus gape",
	2,
	10,
	"and slowly open",
	(b, k, r) => {
		b.creak(
			0,
			1.8,
			0.8,
			crash(r, 96 + 16 * spread(k), { n: 60, tau: 0.3, top: 3800 }),
			(u) => 16 + 34 * u,
			{ loose: 0.3, gain: hump(0.6, 0.9), wide: 0.4, soft: 0.0006 },
		);
		b.wash({ at: 0, dur: 1.9, lo: 50, hi: 400, gain: (u) => 0.4 * u });
	},
	false,
);
quirk("last tear", 1.8, 14, "a line of the page is torn out", (b, k) => {
	b.rip(0, 1.3, 1.1, {
		from: 500,
		to: 1700 + 500 * spread(k),
		pan: (u) => lerp(-0.8, 0.8, u),
	});
	b.sheets(0, 1.6, 0.8, 120, { gain: hump(0.6, 1.1), wide: 0.9 });
	b.ground(0, 56, 0.7, { q: 2.6 });
});
quirk(
	"winter wind",
	3,
	8,
	"a gust that takes the letters with it",
	(b, k, r) => {
		const w = wander(r, 10);
		b.wash({
			at: 0,
			dur: 2.9,
			lo: 110,
			hi: (u) => 300 + 1500 * hump(0.45)(u),
			gain: (u) => 1.1 * hump(0.45, 1.3)(u) * (0.6 + 0.6 * w(u)),
			wide: 0.9,
			pan: (u) => lerp(0.6, -0.6, u),
		});
		b.crunch(0.3, 2.2, 0.5, {
			size: [1600, 5000],
			per: 1400,
			even: 1,
			gain: hump(0.45),
			wide: 1,
		});
		void k;
	},
	false,
);
quirk(
	"valley answer",
	2.4,
	4,
	"what was said comes back from the other side, without its edges",
	(b, k) => {
		for (const [t, g] of [
			[0, 1],
			[0.42 + 0.1 * spread(k), 0.5],
			[0.95, 0.26],
		] as const) {
			b.ground(t, 84, 0.8 * g, { q: 1.6 });
			b.wash({
				at: t,
				dur: 0.5,
				lo: 160,
				hi: 1300 * g + 300,
				gain: (u) => 0.8 * g * fall(2.4)(u),
				wide: 0.9,
			});
		}
		b.thunder(0.05, 2.2, 0.3);
		b.cut({ over: 1500 });
	},
	false,
);
quirk(
	"mirror fold",
	1.6,
	8,
	"a pane swings through itself",
	(b, k, r) => {
		b.wash({
			at: 0,
			dur: 0.7,
			lo: 700,
			hi: 6000,
			gain: (u) => 0.7 * u ** 4,
			wide: 0.8,
		});
		b.crack(0.7, 0.7, { f: [600, 5600], stuff: STUFF.glass, n: 16, dur: 0.35 });
		b.strike(
			0.7,
			crash(r, 330 + 60 * spread(k), { n: 50, tau: 0.4, top: 7000 }),
			0.2,
			0.0001,
		);
		b.ground(0.7, 78, 0.6, { q: 1.8 });
	},
	false,
);
quirk(
	"field wire",
	2.4,
	6,
	"one of the great cables goes, and what was in it",
	(b, k, r) => {
		b.touch(0, 1.2, 0.004, 700, 9000);
		b.pew(0, 0.5, { far: 2, low: 110 + 20 * spread(k), times: 4 });
		arc(b, r, 0.02, 0.5, 0.8);
		b.strike(0, crash(r, 150, { n: 40, tau: 0.6, top: 4200 }), 0.14, 0.0004);
	},
	false,
);
void lump;
