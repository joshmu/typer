// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What the band strikes: skins as wide as a door, posts, plates, stone. Every
 * one is made of four things: what touches, what rings, what is moved under it,
 * and what is left in the air. None of it is a drum kit, and none of it is
 * small. boom the floor row several people with sticks hand one smaller skin
 * clang what this place answers with tick a small hard thing roll the row,
 * running up to something
 */

import { struck } from "./play";
import {
	add,
	type Buf,
	blank,
	clack,
	clamp,
	crumple,
	type Draw,
	drive,
	highpass,
	hiss,
	lerp,
	lowpass,
	Rng,
	ring,
	slide,
	thump,
	ticks,
	wide,
} from "./tools";

const MODES = [
	[1.593, 0.36, 0.75],
	[2.136, 0.3, 0.45],
	[2.17, 0.18, 0.5],
	[2.296, 0.22, 0.25],
	[2.653, 0.2, 0.33],
	[2.917, 0.14, 0.22],
	[3.5, 0.11, 0.16],
	[4.06, 0.08, 0.12],
] as const;
/**
 * A skin. Where it is struck decides what is in it: near the edge the
 * overtones, in the middle the weight.
 */
function skin(
	x: Buf,
	sr: number,
	r: Rng,
	o: {
		at?: number;
		f: number;
		g?: number;
		tau: number;
		drop?: number;
		stick?: number;
		hard?: number;
	},
) {
	const at = o.at ?? 0;
	const g = o.g ?? 1;
	const tau = o.tau * r.range(0.9, 1.1);
	const edge = r.range(0.6, 1.25);
	const h = o.hard ?? 1300;
	slide(x, sr, {
		at,
		dur: tau * 5,
		f: (u) => o.f * (1 + (o.drop ?? 0.45) * Math.exp(-u * 24)),
		gain: (u) => g * Math.exp(-5 * u),
		dirt: 1.5,
	});
	for (const [k, a, t] of MODES) {
		const f = o.f * k * r.range(0.985, 1.015);
		ring(x, sr, f, a * g * edge, tau * t, at);
		ring(
			x,
			sr,
			f * r.range(1.004, 1.012),
			a * g * edge * 0.5,
			tau * t * 1.2,
			at,
		);
	}
	const s = 3.4 * (o.stick ?? 0.6) * g * r.range(0.8, 1.2);
	hiss(x, sr, r, {
		at,
		dur: 0.005,
		f: () => h * 1.8,
		q: 0.6,
		gain: (u) => 1.2 * s * (1 - u),
	});
	hiss(x, sr, r, {
		at,
		dur: 0.045,
		f: (u) => lerp(h, h * 0.35, u),
		q: 0.6,
		gain: (u) => s * (1 - u) ** 2,
	});
	ring(x, sr, 330 * r.range(0.93, 1.07), 0.16 * s, 0.03, at);
	ring(x, sr, 512 * r.range(0.93, 1.07), 0.12 * s, 0.022, at);
	ring(x, sr, 1180 * r.range(0.9, 1.1), 0.1 * s, 0.008, at);
}
/** Air that has been pushed: the part that is felt. */
const push = (
	x: Buf,
	sr: number,
	at: number,
	g: number,
	f: number,
	s: number,
) =>
	slide(x, sr, {
		at,
		dur: s,
		f: (u) => f * (1 + 1.4 * Math.exp(-u * 30)),
		gain: (u) => g * Math.min(1, u * 200) * Math.exp(-3.6 * u) * (1 - u),
		dirt: 1.8,
	});
/** Dust and small stones, afterwards. */
const falls = (
	x: Buf,
	sr: number,
	r: Rng,
	at: number,
	dur: number,
	g: number,
) => {
	hiss(x, sr, r, {
		at,
		dur,
		f: (u) => lerp(900, 260, u),
		q: 0.5,
		gain: (u) => g * (1 - u) ** 2.2,
	});
	ticks(
		x,
		sr,
		r,
		9,
		(u) => at + dur * 0.8 * u ** 1.4,
		[900, 2600],
		0.004,
		(u) => g * 0.5 * (1 - u),
	);
};
/**
 * What the skin and the wood say above the weight, brought forward: bent hard
 * by itself and put back under the rest.
 */
const forward = (x: Buf, sr: number, k: number, g: number): Buf => {
	const y = highpass(highpass(x.slice() as Buf, sr, 420), sr, 420);
	let t = 1e-6;
	let u = 1e-6;
	for (const v of y) {
		t = Math.max(t, Math.abs(v));
	}
	drive(x, k);
	for (const v of x) {
		u = Math.max(u, Math.abs(v));
	}
	for (let i = 0; i < x.length; i++) {
		x[i] += Math.tanh((y[i] / t) * 5) * u * g;
	}
	return x;
};
const crowd =
	(
		n: number,
		s: number,
		f: (x: Buf, sr: number, r: Rng, i: number) => void,
		k = 1.6,
	): Draw =>
	(sr, rng) => {
		const l = blank(sr, s);
		const r = blank(sr, s);
		for (let i = 0; i < n; i++) {
			const x = blank(sr, s);
			f(x, sr, new Rng(rng.int(1e9)), i);
			const at = i ? rng.range(0.002, 0.012) : 0;
			const p = n > 1 ? i / (n - 1) : 0.5;
			add(l, x, at, sr, Math.cos(((0.1 + 0.8 * p) * Math.PI) / 2));
			add(r, x, at, sr, Math.sin(((0.1 + 0.8 * p) * Math.PI) / 2));
		}
		return [forward(l, sr, k, 0.34), forward(r, sr, k, 0.34)];
	};
const both =
	(
		s: number,
		f: (x: Buf, sr: number, r: Rng) => void,
		apart = 0.45,
		k = 1.7,
	): Draw =>
	(sr, rng) => {
		const [l, r] = wide(
			(q, g) => {
				const x = blank(q, s);
				f(x, q, g);
				return x;
			},
			sr,
			rng,
			apart,
		);
		return [forward(l, sr, k, 0.34), forward(r, sr, k, 0.34)];
	};

interface Gear {
	boom: number;
	row: number;
	hand: number;
	clang: (x: Buf, sr: number, r: Rng) => void;
	tick: (x: Buf, sr: number, r: Rng) => void;
	soft?: number;
}
const post = (x: Buf, sr: number, r: Rng, f: number, g = 1, tau = 1) =>
	struck(
		x,
		sr,
		r,
		f,
		[
			[1, 0.8, 0.3 * tau],
			[1.52, 0.7, 0.26 * tau],
			[2.31, 0.5, 0.22 * tau],
			[2.94, 0.5, 0.18 * tau],
			[3.86, 0.36, 0.12 * tau],
			[5.1, 0.26, 0.09 * tau],
			[6.72, 0.18, 0.06 * tau],
			[8.4, 0.12, 0.04 * tau],
		],
		{ g, beat: 3, rough: 2 },
	);
export const GEAR: Record<string, Gear> = {
	/** The foot of a pylon. */
	field: {
		boom: 46,
		row: 92,
		hand: 168,
		clang: (x, sr, r) => {
			post(x, sr, r, 173, 0.9);
			skin(x, sr, r, { f: 118, tau: 0.1, stick: 1.2, hard: 1500 });
			push(x, sr, 0, 0.8, 58, 0.4);
			hiss(x, sr, r, {
				dur: 0.22,
				f: () => 1500,
				q: 0.4,
				gain: (u) => 0.8 * (1 - u) ** 2.4,
			});
		},
		tick: (x, sr, r) => {
			clack(x, sr, 0, 0.7, r.range(900, 1100), 0.7);
			hiss(x, sr, r, {
				dur: 0.03,
				f: () => 2600,
				q: 0.7,
				gain: (u) => 0.6 * (1 - u) ** 2,
			});
		},
	},
	/** A shelf of folios, all at once, on a wooden floor. */
	library: {
		boom: 43,
		row: 84,
		hand: 150,
		soft: 3200,
		clang: (x, sr, r) => {
			thump(x, sr, 0, 1.2, 84, 0.3, 2.4);
			for (let i = 0; i < 5; i++) {
				clack(
					x,
					sr,
					i * r.range(0.004, 0.014),
					0.7 - i * 0.1,
					r.range(170, 330),
					3,
				);
			}
			hiss(x, sr, r, {
				dur: 0.2,
				f: (u) => lerp(1600, 380, u),
				q: 0.5,
				gain: (u) => 1.7 * (1 - u) ** 2,
			});
			crumple(x, sr, r, 12, 0.4, 0.04, 700, 2000);
		},
		tick: (x, sr, r) => {
			hiss(x, sr, r, {
				dur: 0.05,
				f: () => r.range(1600, 2400),
				q: 0.8,
				gain: (u) => (1 - u) ** 2,
			});
			clack(x, sr, 0, 0.35, 620, 0.8);
		},
	},
	/** A hull, from outside, with a chain. */
	harbour: {
		boom: 41,
		row: 86,
		hand: 140,
		clang: (x, sr, r) => {
			post(x, sr, r, 97, 1, 2.6);
			post(x, sr, r, 211, 0.4, 1.6);
			push(x, sr, 0, 1, 49, 0.6);
			hiss(x, sr, r, {
				dur: 0.03,
				f: () => 1100,
				q: 0.6,
				gain: (u) => 1.1 * (1 - u),
			});
		},
		tick: (x, sr, r) => {
			for (let i = 0; i < 3; i++) {
				struck(
					x,
					sr,
					r,
					r.range(900, 1400),
					[
						[1, 0.6 - i * 0.15, 0.03],
						[2.7, 0.3, 0.014],
					],
					{ at: i * r.range(0.012, 0.022), rough: 3 },
				);
			}
		},
	},
	/** Two standing stones. */
	valley: {
		boom: 44,
		row: 78,
		hand: 205,
		clang: (x, sr, r) => {
			clack(x, sr, 0, 1, 410, 4);
			clack(x, sr, 0.004, 0.8, 268, 5);
			push(x, sr, 0, 0.9, 62, 0.4);
			falls(x, sr, r, 0.03, 0.5, 0.5);
			hiss(x, sr, r, {
				dur: 0.02,
				f: () => 1500,
				q: 0.6,
				gain: (u) => 1.1 * (1 - u),
			});
		},
		tick: (x, sr, r) => {
			clack(x, sr, 0, 0.9, r.range(1150, 1350), 0.8);
		},
	},
	/** Somebody's heart, through a mattress. */
	nursery: {
		boom: 52,
		row: 70,
		hand: 90,
		soft: 420,
		clang: (x, sr) => {
			thump(x, sr, 0, 1, 60, 0.3, 1.2);
		},
		tick: (x, sr, r) => {
			hiss(x, sr, r, { dur: 0.06, f: () => 620, q: 0.7, gain: (u) => 1 - u });
		},
	},
	/** The door of a cage, and a cymbal that has been trodden on. */
	circus: {
		boom: 48,
		row: 104,
		hand: 186,
		clang: (x, sr, r) => {
			post(x, sr, r, 318, 0.7, 0.8);
			post(x, sr, r, 131, 0.6, 1);
			skin(x, sr, r, { f: 128, tau: 0.09, stick: 1.3 });
			hiss(x, sr, r, {
				dur: 0.5,
				f: () => 2900,
				q: 0.4,
				gain: (u) => 0.9 * (1 - u) ** 3,
			});
		},
		tick: (x, sr, r) => {
			struck(
				x,
				sr,
				r,
				r.range(1500, 1800),
				[
					[1, 0.5, 0.04],
					[1.53, 0.4, 0.03],
					[2.3, 0.3, 0.02],
				],
				{ rough: 2 },
			);
			hiss(x, sr, r, {
				dur: 0.04,
				f: () => 3200,
				q: 0.6,
				gain: (u) => 0.5 * (1 - u) ** 2,
			});
		},
	},
	/** Ice, a long way down. */
	winter: {
		boom: 40,
		row: 74,
		hand: 120,
		soft: 1500,
		clang: (x, sr, r) => {
			thump(x, sr, 0, 1.2, 74, 0.24, 2.4);
			for (let i = 0; i < 4; i++) {
				clack(x, sr, i * 0.007, 0.8 - i * 0.15, r.range(500, 1000), 1.4);
			}
			slide(x, sr, {
				at: 0.004,
				dur: 0.4,
				f: (u) => 1300 * 0.18 ** Math.sqrt(u),
				gain: (u) => 0.4 * (1 - u) ** 2,
				dirt: 1.4,
			});
		},
		tick: (x, sr, r) => {
			for (let i = 0; i < 4; i++) {
				hiss(x, sr, r, {
					at: i * 0.01,
					dur: 0.014,
					f: () => r.range(900, 1700),
					q: 1.2,
					gain: (u) => (1 - i * 0.2) * (1 - u),
				});
			}
		},
	},
	/** A sheet of glass as large as a floor, that doesn't break. */
	mirror: {
		boom: 47,
		row: 96,
		hand: 176,
		clang: (x, sr, r) => {
			struck(
				x,
				sr,
				r,
				247,
				[
					[1, 0.8, 0.5],
					[2.31, 0.6, 0.34],
					[3.7, 0.4, 0.2],
					[5.9, 0.24, 0.1],
				],
				{ beat: 4, rough: 1.4 },
			);
			push(x, sr, 0, 0.9, 60, 0.4);
			hiss(x, sr, r, { dur: 0.016, f: () => 2100, q: 0.6, gain: (u) => 1 - u });
		},
		tick: (x, sr, r) => {
			struck(
				x,
				sr,
				r,
				r.range(1700, 2100),
				[
					[1, 0.6, 0.05],
					[2.6, 0.3, 0.02],
				],
				{ rough: 1 },
			);
		},
	},
	/** Something very large is set down, and what it was set down on gives. */
	last: {
		boom: 35,
		row: 66,
		hand: 112,
		soft: 3000,
		clang: (x, sr, r) => {
			push(x, sr, 0, 1.2, 40, 0.9);
			post(x, sr, r, 82, 0.7, 3);
			thump(x, sr, 0, 1, 92, 0.24, 2.6);
			falls(x, sr, r, 0.05, 0.9, 0.5);
		},
		tick: (x, sr, r) => {
			clack(x, sr, 0, 0.8, r.range(560, 640), 1.4);
			hiss(x, sr, r, {
				dur: 0.05,
				f: () => 1100,
				q: 0.7,
				gain: (u) => 0.6 * (1 - u) ** 2,
			});
		},
	},
};
const muffled =
	(g: Gear, d: Draw): Draw =>
	(sr, r) => {
		const x = d(sr, r) as [Buf, Buf];
		if (g.soft) {
			for (const y of x) {
				lowpass(y, sr, g.soft, 2);
			}
		}
		return x;
	};
export const gear = (id: string, part: string): Draw => {
	const g = GEAR[id] ?? GEAR.field;
	switch (part) {
		case "boom":
			return muffled(
				g,
				both(
					2.1,
					(x, sr, r) => {
						skin(x, sr, r, {
							f: g.boom * 1.02,
							tau: 0.34,
							stick: 0.8,
							hard: 700,
							drop: 0.6,
						});
						skin(x, sr, r, {
							f: g.boom * 1.62,
							g: 0.5,
							tau: 0.16,
							stick: 0.7,
							hard: 1200,
						});
						push(x, sr, 0, 0.8, g.boom, 1.1);
						falls(x, sr, r, 0.04, 0.7, 0.28);
					},
					0.35,
					2.1,
				),
			);
		case "row":
			return muffled(
				g,
				crowd(
					3,
					0.75,
					(x, sr, r, i) => {
						skin(x, sr, r, {
							f: g.row * [1, 1.09, 0.94][i % 3],
							tau: 0.13,
							stick: 1,
							hard: 1500,
						});
					},
					1.7,
				),
			);
		case "hand":
			return muffled(
				g,
				crowd(
					2,
					0.4,
					(x, sr, r, i) => {
						skin(x, sr, r, {
							f: g.hand * [1, 1.12][i % 2],
							tau: 0.06,
							stick: 1.1,
							hard: 1900,
							drop: 0.3,
						});
					},
					1.4,
				),
			);
		case "clang":
			return muffled(g, both(1.6, g.clang, 0.55, 1.6));
		/**
		 * What was thrown up comes down: first what is heavy and near, then smaller
		 * and further, and dust last of all. Every stone lands twice or three
		 * times.
		 */
		case "fall":
			return (sr, rng) => {
				const s = 4.6;
				const l = blank(sr, s);
				const r = blank(sr, s);
				const at = (x: number) => [
					Math.cos(((x + 1) * Math.PI) / 4),
					Math.sin(((x + 1) * Math.PI) / 4),
				];
				for (let i = 0; i < 46; i++) {
					const u = rng.next() ** 0.8;
					let t = 0.12 + 3.2 * u;
					const big = (1 - u) * rng.next() ** 2;
					const x = blank(sr, 0.24);
					const f = lerp(1100, 210, Math.sqrt(big)) * rng.range(0.8, 1.25);
					let g = (0.25 + 1.3 * big) * (1 - 0.72 * u);
					const pan = rng.range(-0.95, 0.95);
					let gap = rng.range(0.05, 0.16);
					for (let k = 0; k < 3; k++) {
						struck(
							x,
							sr,
							rng,
							f * (1 + 0.04 * k),
							[
								[1, 1, 0.022 + 0.03 * big],
								[1.71, 0.6, 0.016],
								[2.63, 0.4, 0.01],
								[4.1, 0.25, 0.005],
							],
							{ g, rough: 3 },
						);
						hiss(x, sr, rng, {
							dur: 0.012 + 0.03 * big,
							f: () => f * 2.4,
							q: 0.6,
							gain: (v) => g * 1.4 * (1 - v) ** 2,
						});
						if (big > 0.3 && k === 0) {
							push(x, sr, 0, g * 0.8, 74, 0.2);
						}
						const [a, b] = at(clamp(pan + 0.1 * k, -1, 1));
						add(l, x, t, sr, a);
						add(r, x, t, sr, b);
						x.fill(0);
						t += gap;
						gap *= 0.6;
						g *= 0.42;
					}
				}
				for (const y of [l, r]) {
					const d = new Rng(rng.int(1e9));
					hiss(y, sr, d, {
						dur: s,
						f: (u) => lerp(520, 190, u),
						q: 0.4,
						gain: (u) => 0.5 * Math.min(1, u * 9) * (1 - u) ** 2.6,
					});
					hiss(y, sr, d, {
						at: 0.2,
						dur: s - 0.3,
						f: (u) => lerp(2600, 1200, u),
						q: 0.5,
						gain: (u) => 0.1 * Math.min(1, u * 6) * (1 - u) ** 2,
					});
					for (let i = 0; i < 260; i++) {
						const u = d.next() ** 0.7;
						ring(
							y,
							sr,
							d.range(1300, 4200),
							0.16 * (1 - u) * d.next() ** 3,
							0.0025,
							0.3 + (s - 0.8) * u,
						);
					}
				}
				return [l, r];
			};
		/**
		 * The floor goes down and does not come back at once. Nothing over 60 Hz.
		 */
		case "drop":
			return (sr, rng) => {
				const x = blank(sr, 2.8);
				slide(x, sr, {
					dur: 2.7,
					f: (u) => 27 + 31 * Math.exp(-u * 9),
					gain: (u) => Math.min(1, u * 300) * Math.exp(-2.6 * u) * (1 - u),
					dirt: 1.2,
				});
				slide(x, sr, {
					at: 0.03,
					dur: 1.4,
					f: (u) => 41 + 14 * Math.exp(-u * 12),
					gain: (u) => 0.5 * Math.exp(-4 * u),
				});
				void rng;
				return lowpass(x, sr, 75, 2);
			};
		default:
			return muffled(g, both(0.3, g.tick, 0.5, 1.1));
	}
};
void clamp;
void highpass;
