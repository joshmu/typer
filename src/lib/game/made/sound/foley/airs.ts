// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The air of nine places. Three layers that never line up again: a bed,
 * something that moves in it, and something seldom, far off.
 */
import { page, spread } from "./book";
import {
	type Bench,
	bar,
	bell,
	crash,
	hump,
	lerp,
	type Rng,
	STUFF,
	wander,
} from "./matter";

type Three = (b: Bench, k: number, r: Rng) => void;
interface Air {
	bed: Three;
	move: Three;
	seldom: Three;
	every: [number, number];
	s: [bed: number, move: number];
	loud?: number;
	what: [string, string, string];
}
/**
 * Moving air. Never one hiss: gusts with their own height, each heard through
 * something.
 */
export function wind(
	b: Bench,
	r: Rng,
	dur: number,
	g: number,
	o: { f: number; gust?: number; slits?: number; wide?: number },
) {
	const w = wander(r, dur * (o.gust ?? 0.35), 4);
	const v = wander(r, dur * 0.8, 3);
	b.wash({
		at: 0,
		dur,
		lo: o.f * 0.4,
		hi: (u) => o.f * (0.8 + 2.6 * w(u) ** 1.5),
		gain: (u) => g * (0.25 + 0.95 * w(u) ** 1.4),
		wide: o.wide ?? 0.9,
	});
	for (let i = 0; i < (o.slits ?? 0); i++) {
		const f = o.f * r.range(1.4, 4.2);
		const p = r.range(-0.8, 0.8);
		b.wash({
			at: 0,
			dur,
			lo: (u) => f * (0.92 + 0.14 * v(u)),
			hi: (u) => f * (1.02 + 0.2 * v(u)),
			gain: (u) => g * 0.32 * Math.max(0, w(u) - 0.45) ** 1.3 * 2.4,
			pan: p,
		});
	}
}
/** Waves that come when they like. */
function sea(b: Bench, r: Rng, dur: number, g: number, every: number) {
	const w = wander(r, dur * 0.5, 3);
	b.wash({
		at: 0,
		dur,
		lo: 45,
		hi: (u) => 190 + 260 * w(u),
		gain: (u) => g * (0.45 + 0.7 * w(u)),
		wide: 0.8,
	});
	let t = -1;
	while (t < dur) {
		const s = every * r.range(0.8, 1.5);
		const e = r.range(0.5, 1);
		const p = r.range(-0.7, 0.7);
		b.wash({
			at: Math.max(0, t),
			dur: Math.min(s * 1.5, dur - Math.max(0, t)),
			lo: (u) => 90 + 500 * u,
			hi: (u) => 700 + 2600 * hump(0.42, 1.2)(u),
			gain: (u) => 0.75 * g * e * hump(0.42, 1.6)(u),
			pan: (u) => p * (1 - 1.4 * u),
			wide: 0.7,
		});
		t += s;
	}
}
const AIRS: Record<string, Air> = {
	harbour: {
		s: [15, 11],
		every: [7, 19],
		what: [
			"a sea at night against a wall, rain on it, wind in the masts",
			"ropes taking the strain, a hull that nudges the quay",
			"a loose buoy, a chain run out, a hull struck far off",
		],
		bed: (b, _k, r) => {
			sea(b, r, b.s, 0.8, 4.2);
			wind(b, r, b.s, 0.42, { f: 210, slits: 3 });
			b.wash({
				at: 0,
				dur: b.s,
				lo: 2200,
				hi: 7500,
				gain: (u) => 0.09 * (0.8 + 0.4 * Math.sin(u * 19)),
				wide: 1,
			});
			b.grit(0, b.s, 260, 0.32, {
				f: [1800, 6500],
				tau: 0.0009,
				gain: () => 0.8,
				wide: 1,
			});
		},
		move: (b, _k, r) => {
			let t = 0.3;
			while (t < b.s - 1.6) {
				const f = r.range(86, 190);
				const p = r.range(-0.7, 0.7);
				b.creak(
					t,
					r.range(0.6, 1.5),
					r.range(0.25, 0.6),
					bar(r, f, { eta: 0.02, hold: 12 }, 7, 0.06),
					(u) => lerp(r.range(10, 18), r.range(24, 46), Math.sin(u * 3)),
					{ loose: 0.5, pan: p, soft: 0.0006, wide: 0.2 },
				);
				if (r.next() < 0.5) {
					b.ground(t + 0.7, 64, 0.35, { q: 2, bent: 1.6, earth: 0.8, pan: p });
					b.crunch(t + 0.7, 0.2, 0.18, { size: [200, 1400], per: 400, pan: p });
				}
				t += r.range(1.1, 2.4);
			}
			for (let i = 0; i < 40; i++) {
				b.bubble(
					b.s * r.next(),
					r.range(2, 9),
					0.09 * r.next(),
					r.range(-1, 1),
				);
			}
		},
		seldom: (b, k, r) => {
			if (k % 3 === 0) {
				b.strike(0, bell(r, 176 + 22 * spread(k), 0.9), 0.5, 0.001);
				b.strike(0.9 + 0.3 * spread(k, 1), bell(r, 176, 0.7), 0.24, 0.002);
			} else if (k % 3 === 1) {
				b.chain(0, 1.6, 26, 0.6, {
					f: [260, 900],
					when: (u) => u ** 0.7,
					wide: 0.5,
				});
			} else {
				b.strike(
					0,
					crash(r, 64 + 20 * spread(k), {
						n: 70,
						tau: 1.4,
						tilt: 0.6,
						top: 3600,
					}),
					0.24,
					0.0009,
				);
				b.ground(0, 52, 0.7, { q: 3 });
			}
			b.thunder(0.05, 2.4, 0.2);
			b.cut({ over: 1900 });
		},
	},
	field: {
		s: [15, 11],
		every: [9, 24],
		loud: -1,
		what: [
			"wind over a plain, and the wires in it",
			"dry stalks, a loose cable on its pole",
			"a cable struck a mile off, something falling beyond the hills",
		],
		bed: (b, _k, r) => {
			wind(b, r, b.s, 0.8, { f: 260, slits: 4, gust: 0.3 });
			b.wash({ at: 0, dur: b.s, lo: 40, hi: 150, gain: () => 0.3, wide: 0.7 });
		},
		move: (b, _k, r) => {
			const w = wander(r, 9, 3);
			b.crunch(0, b.s, 0.5, {
				size: [1100, 6000],
				per: 420,
				gain: (u) => Math.max(0.03, w(u) - 0.35) ** 1.5 * 3,
				wide: 1,
			});
			b.wash({
				at: 0,
				dur: b.s,
				lo: 1600,
				hi: 6000,
				gain: (u) => 0.22 * Math.max(0, w(u) - 0.3),
				wide: 1,
			});
			let t = 0.6;
			while (t < b.s - 1) {
				b.strike(
					t,
					crash(r, 240, { n: 22, tau: 0.12, top: 3200 }),
					0.05,
					0.0005,
					0.5,
				);
				t += r.range(0.5, 2.8);
			}
		},
		seldom: (b, k, r) => {
			if (k % 2) {
				b.pew(0, 0.35, { far: 3, low: 90, times: 4 });
				b.wash({
					at: 0.05,
					dur: 3,
					lo: 95,
					hi: 128,
					gain: (u) => 0.4 * hump(0.1, 1.6)(u),
				});
			} else {
				b.ground(0, 44, 0.8, { q: 4 });
				b.thunder(0.05, 3.2, 0.9, { hi: 200 });
			}
			void r;
			b.cut({ over: 2200 });
		},
	},
	library: {
		s: [14, 11],
		every: [8, 22],
		loud: -3,
		what: [
			"a hall of stone, and the air standing in it",
			"pages that turn by themselves, a shelf that takes weight",
			"a book falls, a long way off",
		],
		bed: (b, _k, r) => {
			const w = wander(r, 5);
			b.wash({
				at: 0,
				dur: b.s,
				lo: 60,
				hi: (u) => 210 + 90 * w(u),
				gain: (u) => 0.7 * (0.7 + 0.4 * w(u)),
				wide: 0.9,
			});
			b.wash({
				at: 0,
				dur: b.s,
				lo: 420,
				hi: 900,
				gain: (u) => 0.1 * w(u),
				wide: 1,
			});
		},
		move: (b, _k, r) => {
			let t = 0.2;
			while (t < b.s - 1.3) {
				b.sheets(t, r.range(0.5, 1.2), r.range(0.2, 0.55), r.range(2, 14), {
					pan: r.range(-0.8, 0.8),
					wide: 0.2,
					per: 260,
				});
				if (r.next() < 0.35) {
					b.creak(
						t + 0.5,
						0.7,
						0.2,
						bar(r, r.range(120, 210), STUFF.wood, 6),
						() => r.range(10, 24),
						{ loose: 0.6, pan: r.range(-0.8, 0.8) },
					);
				}
				t += r.range(0.9, 2.2);
			}
		},
		seldom: (b, k, r) => {
			b.ground(0, 72 + 14 * spread(k), 1, { q: 1.8, earth: 1.1 });
			b.wash({
				at: 0,
				dur: 0.12,
				lo: 150,
				hi: 1300,
				gain: (u) => 0.8 * (1 - u) ** 2,
				sharp: true,
			});
			if (k % 2) {
				b.sheets(0.2, 0.7, 0.3, 6);
			}
			b.thunder(0.05, 2.6, 0.25);
			b.cut({ over: 1500 });
			void r;
		},
	},
	valley: {
		s: [15, 11],
		every: [8, 21],
		loud: -2,
		what: [
			"a gorge: slow wind far below, the ground under it (drawn: water a long way down)",
			"wind along rock (drawn: drips, a stone that lets go)",
			"rocks falling where nobody is",
		],
		bed: (b, _k, r) => {
			const w = wander(r, 7);
			b.wash({
				at: 0,
				dur: b.s,
				lo: 130,
				hi: (u) => 700 + 500 * w(u),
				gain: (u) => 0.5 * (0.7 + 0.4 * w(u)),
				wide: 0.9,
			});
			b.wash({
				at: 0,
				dur: b.s,
				lo: 45,
				hi: 170,
				gain: (u) => 0.6 * (0.6 + 0.5 * w(1 - u)),
				wide: 0.7,
			});
			wind(b, r, b.s, 0.3, { f: 180, slits: 2 });
		},
		move: (b, _k, r) => {
			for (let i = 0; i < 26; i++) {
				const t = (b.s - 0.4) * r.next();
				const p = r.range(-0.9, 0.9);
				b.bubble(t, r.range(1.6, 4.5), 0.5 * r.range(0.3, 1), p);
				b.touch(t, 0.05, 0.003, 1500, 6000, p);
			}
			for (let i = 0; i < 4; i++) {
				b.crunch(b.s * 0.9 * r.next(), 0.5, 0.35, {
					size: [300, 2200],
					per: 60,
					pan: r.range(-0.8, 0.8),
					wide: 0.2,
				});
			}
		},
		seldom: (b, k, r) => {
			b.crunch(0, 1.6 + spread(k), 0.9, {
				size: [140, 1300],
				per: 90,
				gain: hump(0.15, 1.4),
			});
			b.ground(0, 58, 0.7, { q: 2.6 });
			b.thunder(0.1, 3, 0.7, { hi: 420 });
			b.cut({ over: 1700 });
			void r;
		},
	},
	nursery: {
		s: [13, 9],
		every: [14, 34],
		loud: -12,
		what: ["a dark room", "a blanket", "the bed"],
		bed: (b) => {
			b.wash({ at: 0, dur: b.s, lo: 40, hi: 160, gain: () => 0.5, wide: 0.6 });
		},
		move: (b, _k, r) => {
			for (let i = 0; i < 3; i++) {
				b.crunch(0.4 + i * 2.9 + r.next(), 1.4, 0.4, {
					size: [400, 1500],
					per: 700,
					even: 1,
					gain: hump(0.4, 1.2),
					pan: r.range(-0.5, 0.5),
				});
			}
		},
		seldom: (b, k, r) => {
			b.creak(
				0,
				0.7 + 0.4 * spread(k),
				0.6,
				bar(r, 190 + 60 * spread(k, 1), STUFF.wood, 6),
				(u) => 12 + 14 * u,
				{ loose: 0.5 },
			);
			b.cut({ over: 1400 });
		},
	},
	circus: {
		s: [15, 12],
		every: [6, 17],
		what: [
			"an iron hall over a fire",
			"chains, canvas in the hot air",
			"a cage door, far down",
		],
		bed: (b, _k, r) => {
			b.fire(0, b.s, 0.8, { size: 3.2, crackle: 0.35, gain: () => 0.8 });
			b.wash({ at: 0, dur: b.s, lo: 36, hi: 120, gain: () => 0.8, wide: 0.6 });
			wind(b, r, b.s, 0.25, { f: 320, slits: 2 });
		},
		move: (b, _k, r) => {
			let t = 0.2;
			while (t < b.s - 1.2) {
				b.chain(t, r.range(0.5, 1), 5 + r.int(6), 0.3, {
					f: [380, 1300],
					pan: r.range(-0.8, 0.8),
				});
				if (r.next() < 0.5) {
					b.flap(t + 0.8, 0.4, 3, r.range(-0.7, 0.7));
				}
				if (r.next() < 0.4) {
					b.creak(
						t + 0.3,
						0.8,
						0.22,
						crash(r, 170, { n: 30, tau: 0.2, top: 2800 }),
						() => 14,
						{ loose: 0.4, pan: r.range(-0.7, 0.7) },
					);
				}
				t += r.range(1.2, 2.6);
			}
		},
		seldom: (b, k, r) => {
			b.strike(
				0,
				crash(r, 90 + 40 * spread(k), {
					n: 80,
					tau: 1.2,
					top: 4200,
					tilt: 0.5,
				}),
				0.26,
				0.0006,
			);
			b.strike(
				0.14,
				crash(r, 150, { n: 50, tau: 0.8, top: 3200 }),
				0.14,
				0.0008,
			);
			b.ground(0, 60, 0.6);
			b.thunder(0.1, 2.8, 0.3);
			b.cut({ over: 2300 });
		},
	},
	winter: {
		s: [15, 11],
		every: [10, 28],
		loud: -2,
		what: [
			"gusts that lean on something, a lull after each",
			"a second gust, lower and slower (drawn: dry snow over ice)",
			"the ice under all of it, giving",
		],
		bed: (b, _k, r) => {
			wind(b, r, b.s, 0.9, { f: 170, gust: 0.4, slits: 1 });
			b.cut({ over: 900 });
		},
		move: (b, _k, r) => {
			const w = wander(r, 11, 3);
			b.crunch(0, b.s, 0.5, {
				size: [1700, 5200],
				per: 700,
				even: 1,
				gain: (u) => Math.max(0, w(u) - 0.4) ** 1.4 * 3.4,
				wide: 1,
			});
		},
		seldom: (b, k) => {
			b.pew(0, 0.6, { far: 4, low: 60 + 20 * spread(k), times: 4 });
			b.ground(0, 42, 0.8, { q: 5 });
			b.thunder(0.05, 3, 0.6, { hi: 160 });
			b.cut({ over: 1300 });
		},
	},
	mirror: {
		s: [14, 10],
		every: [9, 23],
		loud: -4,
		what: [
			"a hall of glass: the air in it hums and has no floor",
			"panes that lean on each other",
			"one sheet cracks, and is heard before it does",
		],
		bed: (b, _k, r) => {
			const w = wander(r, 6);
			for (const f of [310, 497, 733, 1180, 1710]) {
				b.wash({
					at: 0,
					dur: b.s,
					lo: f * 0.985,
					hi: f * 1.015,
					gain: (u) =>
						0.16 * (0.3 + 0.9 * w((u + f / 900) % 1)) * (400 / f) ** 0.4,
					pan: Math.sin(f),
					wide: 0.3,
				});
			}
			b.wash({ at: 0, dur: b.s, lo: 50, hi: 200, gain: () => 0.25, wide: 0.9 });
		},
		move: (b, _k, r) => {
			let t = 0.2;
			while (t < b.s - 1.4) {
				b.creak(
					t,
					r.range(0.6, 1.3),
					r.range(0.15, 0.4),
					crash(r, r.range(480, 900), {
						n: 30,
						tau: 0.16,
						top: 7000,
						tilt: 0.4,
					}),
					(u) => 30 + 90 * u,
					{
						loose: 0.25,
						gain: (u) => u ** 2,
						pan: r.range(-0.9, 0.9),
						wide: 0.3,
					},
				);
				t += r.range(1.2, 2.4);
			}
		},
		seldom: (b, k, r) => {
			const at = 1.2;
			b.wash({ at: 0, dur: at, lo: 900, hi: 5200, gain: (u) => 0.4 * u ** 4 });
			b.crack(at, 0.8, { f: [700, 5200], stuff: STUFF.glass, n: 20, dur: 0.6 });
			void k;
			void r;
			b.cut({ over: 4200 });
		},
	},
	last: {
		s: [16, 11],
		every: [10, 26],
		loud: 1,
		what: [
			"the dark behind the page",
			"sheets as large as fields, bending",
			"something that was standing isn't",
		],
		bed: (b, _k, r) => {
			const w = wander(r, 4);
			const v = wander(r, 9);
			b.wash({
				at: 0,
				dur: b.s,
				lo: 34,
				hi: (u) => 95 + 70 * w(u),
				gain: (u) => 0.95 * (0.6 + 0.5 * w(u)),
				wide: 0.7,
			});
			b.wash({
				at: 0,
				dur: b.s,
				lo: 130,
				hi: (u) => 260 + 160 * v(u),
				gain: (u) => 0.28 * v(u),
				wide: 1,
			});
		},
		move: (b, _k, r) => {
			let t = 0.2;
			while (t < b.s - 2) {
				b.sheets(t, r.range(1, 1.9), r.range(0.3, 0.7), 160, {
					pan: r.range(-0.8, 0.8),
					wide: 0.4,
					per: 160,
				});
				t += r.range(1.6, 3.2);
			}
			b.cut({ over: 2600 });
		},
		seldom: (b, k) => {
			b.ground(0, 40 + 8 * spread(k), 1.2, { q: 6 });
			b.thunder(0.02, 3.3, 1.1, { hi: 170 });
			b.cut({ over: 700 });
		},
	},
};
/** Somebody huge, asleep, in the nursery. */
for (const [n, f, out] of [
	["breathin", 34, false],
	["breathout", 30, true],
	["breathcatch", 40, false],
] as const) {
	page(`air nursery ${n}`, {
		n: 3,
		s: n === "breathcatch" ? 1.2 : 3.4,
		sides: 2,
		sr: 24000,
		want: n === "breathcatch" ? -8 : -14,
		win: 0.4,
		what: `somebody huge, asleep: ${out ? "out" : n === "breathin" ? "in" : "it stops, for a moment"}`,
		draw: (b, k) => {
			const z = spread(k);
			const d = b.s - 0.1;
			const cut = n === "breathcatch";
			b.throat(0, d, 0.8, {
				f: (u) => f + 3 * z - (out ? 7 * u : -4 * u),
				m: 1.5,
				open: (u) => 0.2 + 0.2 * Math.sin(Math.PI * u),
				rough: 0.8,
				breath: 2.4,
				gain: cut
					? (u) => Math.min(1, u * 6) * (u < 0.55 ? 1 : 0)
					: hump(out ? 0.25 : 0.62, 1.5),
				wide: 0.8,
			});
			b.wash({
				at: 0,
				dur: d,
				lo: out ? 130 : 260,
				hi: (u) => (out ? 700 - 300 * u : 700 + 600 * u),
				gain: (u) =>
					0.45 *
					(cut
						? Math.min(1, u * 6) * (u < 0.55 ? 1 : 0)
						: hump(out ? 0.25 : 0.62, 1.5)(u)),
				wide: 0.8,
			});
			b.cut({ over: 1500 });
		},
	});
}
for (const [id, a] of Object.entries(AIRS)) {
	const loud = a.loud ?? 0;
	page(`air ${id} bed`, {
		n: 1,
		s: a.s[0],
		sides: 2,
		sr: 24000,
		loop: true,
		over: 1.6,
		want: -8 + loud,
		what: a.what[0],
		draw: a.bed,
	});
	page(`air ${id} move`, {
		n: 1,
		s: a.s[1],
		sides: 2,
		sr: 24000,
		loop: true,
		over: 1,
		want: -10 + loud,
		win: 0.4,
		what: a.what[1],
		draw: a.move,
	});
	page(`air ${id} seldom`, {
		n: 6,
		s: 3.4,
		sides: 1,
		sr: 24000,
		every: a.every,
		want: -8 + loud,
		win: 0.4,
		what: a.what[2],
		draw: a.seldom,
	});
}
