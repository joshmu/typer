// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Percussion: seven sounds for each place, all of them set off by keys. And the
 * air of the place, and its room. low the first letter of a word mid a letter
 * of the left hand hi a letter of the right hand edge the space bar fill a word
 * that was quick top a run without a mistake big a long one
 */
import {
	add,
	type Buf,
	blank,
	bubble,
	clack,
	crumple,
	type Draw,
	drive,
	flames,
	highpass,
	hiss,
	hold,
	lerp,
	looped,
	lowpass,
	plate,
	Rng,
	reversed,
	ring,
	shaped,
	skin,
	slide,
	swell,
	thump,
	ticks,
	wide,
} from "./tools";

type Kit = Record<"low" | "mid" | "hi" | "edge" | "fill" | "top" | "big", Draw>;
const one =
	(s: number, f: (x: Buf, sr: number, rng: Rng) => void): Draw =>
	(sr, rng) => {
		const x = blank(sr, s);
		f(x, sr, rng);
		return x;
	};
export const KITS: Record<string, Kit> = {
	// hide drums on open ground, a cable, dry stalks
	field: {
		low: one(0.6, (x, sr, r) => {
			skin(x, sr, r, {
				f: r.range(66, 70),
				tau: 0.13,
				stick: 0.7,
				stickHz: 900,
				dirt: 2.2,
			});
			hiss(x, sr, r, {
				dur: 0.05,
				f: () => 320,
				q: 0.8,
				gain: (u) => 0.5 * (1 - u),
			});
		}),
		mid: one(0.26, (x, sr, r) => {
			skin(x, sr, r, {
				f: r.range(148, 156),
				tau: 0.05,
				stick: 0.8,
				stickHz: 1500,
			});
		}),
		hi: one(0.2, (x, sr, r) => {
			skin(x, sr, r, {
				f: r.range(212, 226),
				tau: 0.036,
				stick: 0.95,
				stickHz: 1900,
			});
		}),
		edge: one(0.24, (x, sr, r) => {
			clack(x, sr, 0, 0.8, r.range(560, 610));
			clack(x, sr, 0.012, 0.5, 860);
			hiss(x, sr, r, {
				dur: 0.08,
				f: () => 1800,
				q: 0.8,
				gain: (u) => 0.5 * (1 - u) ** 2,
			});
		}),
		fill: one(0.24, (x, sr, r) => {
			skin(x, sr, r, { f: r.range(108, 116), tau: 0.07, stick: 0.6, dirt: 2 });
		}),
		top: one(0.12, (x, sr, r) => {
			for (let i = 0; i < 5; i++) {
				hiss(x, sr, r, {
					at: i * 0.008,
					dur: 0.03,
					f: () => 3100,
					q: 0.8,
					gain: (u) => (1 - u) ** 2 * (1 - i * 0.15),
				});
			}
		}),
		big: one(1.3, (x, sr, r) => {
			skin(x, sr, r, { f: 47, tau: 0.3, stick: 0.8, stickHz: 600, dirt: 3 });
			skin(x, sr, r, { f: 71, g: 0.6, tau: 0.2, dirt: 2 });
		}),
	},
	// books: shut, dropped, leafed through; and the wood they stand on
	library: {
		low: one(0.6, (x, sr, r) => {
			thump(x, sr, 0, 1, r.range(74, 80), 0.32, 2);
			hiss(x, sr, r, {
				dur: 0.11,
				f: () => 520,
				q: 0.6,
				gain: (u) => 1.3 * (1 - u) ** 2,
			});
		}),
		mid: one(0.2, (x, sr, r) => {
			clack(x, sr, 0, 0.9, r.range(300, 330), 1.6);
			hiss(x, sr, r, {
				dur: 0.03,
				f: () => 900,
				q: 0.8,
				gain: (u) => 0.6 * (1 - u),
			});
		}),
		hi: one(0.17, (x, sr, r) => {
			clack(x, sr, 0, 0.8, r.range(430, 470), 1.3);
			hiss(x, sr, r, {
				dur: 0.04,
				f: () => 1700,
				q: 0.8,
				gain: (u) => 0.7 * (1 - u) ** 2,
			});
		}),
		edge: one(0.3, (x, sr, r) => {
			hiss(x, sr, r, {
				dur: 0.17,
				f: (u) => lerp(1100, 3200, u),
				q: 0.9,
				gain: (u) => 1.5 * (0.4 + 0.6 * Math.abs(Math.sin(u * 28))) * (1 - u),
			});
			hiss(x, sr, r, {
				dur: 0.012,
				f: () => 1400,
				q: 0.7,
				gain: (u) => 1.2 * (1 - u),
			});
		}),
		fill: one(0.22, (x, sr, r) => {
			thump(x, sr, 0, 0.8, 118, 0.14);
			hiss(x, sr, r, {
				dur: 0.07,
				f: () => 760,
				q: 0.7,
				gain: (u) => (1 - u) ** 2,
			});
		}),
		top: one(0.14, (x, sr, r) => {
			crumple(x, sr, r, 5, 0.07, 0, 1600, 3600);
			hiss(x, sr, r, { dur: 0.01, f: () => 2600, q: 1, gain: (u) => 1 - u });
		}),
		big: one(1.2, (x, sr, r) => {
			thump(x, sr, 0, 1.2, 50, 0.9, 2.6);
			hiss(x, sr, r, {
				dur: 0.3,
				f: () => 420,
				q: 0.6,
				gain: (u) => 1.4 * (1 - u) ** 3,
			});
			crumple(x, sr, r, 16, 0.5, 0.08);
		}),
	},
	// hulls, chain, wet rope
	harbour: {
		low: one(0.85, (x, sr, r) => {
			plate(x, sr, r, {
				f: r.range(56, 60),
				tau: 0.34,
				n: 9,
				rough: 0.5,
				bright: 0.82,
			});
			thump(x, sr, 0, 0.9, 68, 0.3, 2);
		}),
		mid: one(0.34, (x, sr, r) => {
			plate(x, sr, r, {
				f: r.range(176, 190),
				tau: 0.075,
				n: 7,
				rough: 0.6,
				bright: 0.8,
			});
			hiss(x, sr, r, { dur: 0.02, f: () => 900, q: 0.8, gain: (u) => 1 - u });
		}),
		hi: one(0.3, (x, sr, r) => {
			plate(x, sr, r, {
				f: r.range(262, 285),
				tau: 0.06,
				n: 7,
				rough: 0.7,
				bright: 0.84,
			});
		}),
		edge: one(0.36, (x, sr, r) => {
			for (let i = 0; i < 6; i++) {
				plate(x, sr, r, {
					at: i * r.range(0.018, 0.034),
					f: r.range(640, 940),
					g: 0.8 - i * 0.1,
					tau: 0.03,
					n: 4,
					rough: 1,
				});
			}
		}),
		fill: one(0.4, (x, sr, r) => {
			plate(x, sr, r, {
				f: r.range(92, 100),
				tau: 0.13,
				n: 8,
				rough: 0.6,
				bright: 0.85,
			});
			thump(x, sr, 0, 0.5, 100, 0.12);
		}),
		top: one(0.2, (x, sr, r) => {
			hiss(x, sr, r, {
				dur: 0.15,
				f: () => 2600,
				q: 0.6,
				gain: (u) => (1 - u) ** 3,
			});
			bubble(x, sr, r, 0.02, 700, 0.5);
		}),
		big: one(1.9, (x, sr, r) => {
			plate(x, sr, r, { f: 37, tau: 0.85, n: 12, rough: 0.5, bright: 0.86 });
			thump(x, sr, 0, 1.2, 46, 0.8, 2.6);
		}),
	},
	// hollow logs a long way apart, stones
	valley: {
		low: one(0.6, (x, sr, r) => {
			ring(x, sr, r.range(80, 84), 1, 0.12);
			ring(x, sr, 161, 0.7, 0.07);
			ring(x, sr, 243, 0.4, 0.045);
			hiss(x, sr, r, {
				dur: 0.012,
				f: () => 620,
				q: 0.8,
				gain: (u) => 0.8 * (1 - u),
			});
		}),
		mid: one(0.26, (x, sr, r) => {
			ring(x, sr, r.range(228, 238), 1, 0.045);
			ring(x, sr, 520, 0.35, 0.02);
			hiss(x, sr, r, {
				dur: 0.008,
				f: () => 900,
				q: 1,
				gain: (u) => 0.6 * (1 - u),
			});
		}),
		hi: one(0.22, (x, sr, r) => {
			ring(x, sr, r.range(340, 356), 1, 0.036);
			ring(x, sr, 790, 0.3, 0.014);
			hiss(x, sr, r, {
				dur: 0.008,
				f: () => 1200,
				q: 1,
				gain: (u) => 0.6 * (1 - u),
			});
		}),
		edge: one(0.2, (x, sr, r) => {
			clack(x, sr, 0, 0.9, r.range(1050, 1150), 1.3);
			clack(x, sr, 0.022, 0.4, 1260);
		}),
		fill: one(0.3, (x, sr, r) => {
			ring(x, sr, r.range(140, 148), 1, 0.07);
			ring(x, sr, 300, 0.5, 0.03);
		}),
		top: one(0.1, (x, sr, r) => {
			clack(x, sr, 0, 0.8, r.range(1700, 1900), 0.7);
		}),
		big: one(1.6, (x, sr, r) => {
			ring(x, sr, 49, 1.2, 0.42);
			ring(x, sr, 98, 0.7, 0.25);
			ring(x, sr, 151, 0.4, 0.16);
			skin(x, sr, r, { f: 58, g: 0.7, tau: 0.2, stick: 0.3 });
		}),
	},
	// cloth. Nothing here may be called a drum
	nursery: {
		low: one(0.34, (x, sr, r) => {
			hiss(x, sr, r, {
				dur: 0.26,
				f: (u) => lerp(420, 240, u),
				q: 0.7,
				mode: "lp",
				gain: swell(0.008, 2.4),
			});
			ring(x, sr, 74, 0.5, 0.05);
			hiss(x, sr, r, {
				dur: 0.012,
				f: () => 620,
				q: 0.8,
				gain: (u) => 0.6 * (1 - u),
			});
		}),
		mid: one(0.16, (x, sr, r) => {
			hiss(x, sr, r, {
				dur: 0.12,
				f: () => r.range(380, 520),
				q: 0.7,
				gain: swell(0.01, 2),
			});
		}),
		hi: one(0.14, (x, sr, r) => {
			hiss(x, sr, r, {
				dur: 0.1,
				f: () => r.range(560, 760),
				q: 0.7,
				gain: swell(0.01, 2),
			});
		}),
		edge: one(0.5, (x, sr, r) => {
			hiss(x, sr, r, {
				dur: 0.44,
				f: (u) => 700 + 420 * Math.sin(u * 5),
				q: 0.7,
				gain: (u) => (0.55 + 0.45 * Math.sin(u * 31)) * swell(0.12, 1.4)(u),
			});
		}),
		fill: one(0.3, (x, sr, r) => {
			hiss(x, sr, r, { dur: 0.26, f: () => 520, q: 0.7, gain: swell(0.2) });
		}),
		top: one(0.1, (x, sr, r) => {
			hiss(x, sr, r, { dur: 0.08, f: () => 900, q: 0.7, gain: swell(0.1) });
		}),
		big: one(1.4, (x, sr, r) => {
			hiss(x, sr, r, {
				dur: 1.3,
				f: (u) => lerp(240, 460, u),
				q: 0.6,
				gain: swell(0.3, 1.4),
			});
		}),
	},
	// a bass drum with a cymbal tied to it, cage bars, teeth
	circus: {
		low: one(0.6, (x, sr, r) => {
			skin(x, sr, r, {
				f: r.range(58, 62),
				tau: 0.12,
				stick: 0.4,
				stickHz: 500,
				dirt: 2.4,
				over: 0.6,
			});
			hiss(x, sr, r, {
				dur: 0.16,
				f: () => 3000,
				q: 0.5,
				gain: (u) => 0.42 * (1 - u) ** 2,
			});
		}),
		mid: one(0.2, (x, sr, r) => {
			skin(x, sr, r, {
				f: r.range(186, 196),
				tau: 0.03,
				stick: 1.1,
				stickHz: 1700,
			});
			hiss(x, sr, r, {
				dur: 0.1,
				f: () => 2100,
				q: 0.7,
				gain: (u) => 0.5 * (1 - u) ** 2,
			});
		}),
		hi: one(0.18, (x, sr, r) => {
			skin(x, sr, r, {
				f: r.range(196, 206),
				tau: 0.024,
				stick: 1.1,
				stickHz: 2100,
			});
			hiss(x, sr, r, {
				dur: 0.09,
				f: () => 2700,
				q: 0.7,
				gain: (u) => 0.6 * (1 - u) ** 2,
			});
		}),
		edge: one(0.3, (x, sr, r) => {
			plate(x, sr, r, { f: r.range(500, 540), tau: 0.05, n: 6, rough: 0.4 });
			plate(x, sr, r, {
				at: 0.045,
				f: 610,
				g: 0.5,
				tau: 0.04,
				n: 5,
				rough: 0.4,
			});
		}),
		fill: one(0.2, (x, sr, r) => {
			for (let i = 0; i < 3; i++) {
				hiss(x, sr, r, {
					at: i * 0.022,
					dur: 0.05,
					f: () => 1900,
					q: 0.7,
					gain: (u) => (0.5 + i * 0.25) * (1 - u) ** 2,
				});
			}
			ring(x, sr, 192, 0.6, 0.03);
		}),
		top: one(0.14, (x, sr, r) => {
			for (const f of [2210, 2890, 3380]) {
				ring(x, sr, f * r.range(0.98, 1.02), 0.4, 0.03);
			}
			hiss(x, sr, r, { dur: 0.02, f: () => 3000, q: 0.8, gain: (u) => 1 - u });
		}),
		big: one(1.3, (x, sr, r) => {
			skin(x, sr, r, { f: 42, tau: 0.26, stick: 0.5, stickHz: 420, dirt: 3 });
			hiss(x, sr, r, {
				dur: 0.9,
				f: () => 2600,
				q: 0.5,
				gain: (u) => 0.6 * (1 - u) ** 2.4,
			});
		}),
	},
	// steps in deep snow. The highs never get out of it
	winter: {
		low: one(0.3, (x, sr, r) => {
			thump(x, sr, 0, 1, r.range(82, 88), 0.13, 1.4);
			for (let i = 0; i < 7; i++) {
				hiss(x, sr, r, {
					at: 0.01 + i * 0.012,
					dur: 0.02,
					f: () => r.range(500, 1100),
					q: 1,
					gain: (u) => 0.5 * (1 - u),
				});
			}
		}),
		mid: one(0.13, (x, sr, r) => {
			for (let i = 0; i < 4; i++) {
				hiss(x, sr, r, {
					at: i * 0.011,
					dur: 0.02,
					f: () => r.range(620, 900),
					q: 1.2,
					gain: (u) => (1 - i * 0.2) * (1 - u),
				});
			}
			ring(x, sr, 176, 0.5, 0.012);
		}),
		hi: one(0.12, (x, sr, r) => {
			for (let i = 0; i < 4; i++) {
				hiss(x, sr, r, {
					at: i * 0.009,
					dur: 0.016,
					f: () => r.range(900, 1400),
					q: 1.2,
					gain: (u) => (1 - i * 0.2) * (1 - u),
				});
			}
			ring(x, sr, 240, 0.4, 0.01);
		}),
		edge: one(0.16, (x, sr, r) => {
			for (let i = 0; i < 9; i++) {
				hiss(x, sr, r, {
					at: i * 0.012,
					dur: 0.014,
					f: () => r.range(1000, 1900),
					q: 1.4,
					gain: (u) => 0.8 * (1 - u),
				});
			}
		}),
		fill: one(0.16, (x, sr, r) => {
			thump(x, sr, 0, 0.8, 128, 0.07);
			hiss(x, sr, r, { dur: 0.04, f: () => 760, q: 1, gain: (u) => 1 - u });
		}),
		top: one(0.08, (x, sr, r) => {
			ring(x, sr, r.range(1500, 1900), 0.8, 0.012);
			hiss(x, sr, r, {
				dur: 0.02,
				f: () => 2100,
				q: 1,
				gain: (u) => 0.5 * (1 - u),
			});
		}),
		big: one(0.6, (x, sr, r) => {
			thump(x, sr, 0, 1.2, 52, 0.42, 2);
			hiss(x, sr, r, {
				dur: 0.2,
				f: () => 420,
				q: 0.7,
				gain: (u) => (1 - u) ** 2,
			});
		}),
	},
	// the same drum as everywhere, from its end to its beginning. The key itself
	// is a small dry tap, so that nobody waits for it
	mirror: {
		low: (sr, r) => {
			const x = blank(sr, 0.5);
			const b = blank(sr, 0.4);
			skin(b, sr, r, { f: r.range(62, 66), tau: 0.12, stick: 0.5, dirt: 2.2 });
			add(
				x,
				shaped(reversed(b), (u) => u),
				0.02,
				sr,
				1,
			);
			skin(x, sr, r, { f: 92, g: 0.5, tau: 0.02, stick: 0.8, stickHz: 1100 });
			return x;
		},
		mid: (sr, r) => {
			const x = blank(sr, 0.2);
			const b = blank(sr, 0.15);
			skin(b, sr, r, { f: r.range(166, 176), tau: 0.045, stick: 0.8 });
			add(x, reversed(b), 0.02, sr, 0.9);
			ring(x, sr, 520, 0.5, 0.008);
			return x;
		},
		hi: (sr, r) => {
			const x = blank(sr, 0.17);
			const b = blank(sr, 0.12);
			skin(b, sr, r, { f: r.range(238, 250), tau: 0.036, stick: 0.9 });
			add(x, reversed(b), 0.02, sr, 0.9);
			ring(x, sr, 700, 0.5, 0.007);
			return x;
		},
		edge: (sr, r) => {
			const x = blank(sr, 0.34);
			hiss(x, sr, r, {
				dur: 0.3,
				f: (u) => lerp(900, 2600, u),
				q: 0.7,
				gain: (u) => u ** 2.4,
			});
			clack(x, sr, 0, 0.5, 900);
			return x;
		},
		fill: (sr, r) => {
			const x = blank(sr, 0.22);
			const b = blank(sr, 0.18);
			skin(b, sr, r, { f: 118, tau: 0.06 });
			add(x, reversed(b), 0.01, sr);
			return x;
		},
		top: (sr, r) => {
			const x = blank(sr, 0.14);
			hiss(x, sr, r, { dur: 0.12, f: () => 2800, q: 0.7, gain: (u) => u ** 3 });
			clack(x, sr, 0, 0.2, 1500);
			return x;
		},
		big: (sr, r) => {
			const b = blank(sr, 1.1);
			skin(b, sr, r, { f: 46, tau: 0.3, dirt: 3 });
			return reversed(b);
		},
	},
	// one very large drum, far down, and felt
	last: {
		low: one(1, (x, sr, r) => {
			skin(x, sr, r, {
				f: r.range(43, 46),
				tau: 0.24,
				drop: 0.35,
				stick: 0.5,
				stickHz: 320,
				dirt: 2.8,
				over: 0.5,
			});
		}),
		mid: one(0.24, (x, sr, r) => {
			ring(x, sr, r.range(118, 124), 1, 0.04);
			hiss(x, sr, r, {
				dur: 0.05,
				f: () => 480,
				q: 0.7,
				gain: (u) => (1 - u) ** 2,
			});
		}),
		hi: one(0.22, (x, sr, r) => {
			ring(x, sr, r.range(150, 158), 1, 0.034);
			hiss(x, sr, r, {
				dur: 0.045,
				f: () => 640,
				q: 0.7,
				gain: (u) => (1 - u) ** 2,
			});
		}),
		edge: one(0.4, (x, sr, r) => {
			hiss(x, sr, r, {
				dur: 0.34,
				f: (u) => lerp(900, 360, u),
				q: 0.7,
				gain: (u) => (1 - u) ** 2,
			});
			ring(x, sr, 61, 0.6, 0.09);
		}),
		fill: one(0.4, (x, sr, r) => {
			skin(x, sr, r, { f: 66, tau: 0.09, stick: 0.3, stickHz: 400, over: 0.5 });
		}),
		top: one(0.7, (x, sr, r) => {
			for (const f of [1244, 1661, 1865]) {
				ring(x, sr, f * r.range(0.997, 1.003), 0.4, 0.16);
			}
			hiss(x, sr, r, {
				dur: 0.01,
				f: () => 1600,
				q: 1,
				gain: (u) => 0.4 * (1 - u),
			});
		}),
		big: one(2, (x, sr, r) => {
			skin(x, sr, r, {
				f: 33,
				tau: 0.45,
				drop: 0.3,
				stick: 0.5,
				stickHz: 260,
				dirt: 3.4,
			});
		}),
	},
};

/**
 * The air of a place: a loop, a few seconds long, two sides. What hums in it
 * keeps off the key note, which is the end's.
 */
const S = 9;
const loop =
	(draw: (x: Buf, sr: number, r: Rng) => void, apart = 0.6): Draw =>
	(sr, rng) => {
		const [l, r] = wide(
			(s, g) => {
				const x = blank(s, S);
				draw(x, s, g);
				return x;
			},
			sr,
			rng,
			apart,
		);
		return [looped(l, sr), looped(r, sr)];
	};
export const AIRS: Record<string, Draw> = {
	field: loop((x, sr, r) => {
		hiss(x, sr, r, {
			dur: S,
			f: (u) => 900 + 500 * Math.sin(u * 12.6 + 1),
			q: 0.6,
			gain: (u) => 0.26 * (0.55 + 0.45 * Math.sin(u * 19)),
		});
		hiss(x, sr, r, {
			dur: S,
			f: () => 220,
			q: 0.6,
			gain: (u) => 0.3 * (0.6 + 0.4 * Math.sin(u * 12.6)),
		});
		for (const [f, g] of [
			[110, 0.1],
			[220, 0.07],
			[330, 0.035],
			[660, 0.014],
		]) {
			slide(x, sr, { dur: S, f: () => f, gain: () => g });
		}
	}),
	library: loop((x, sr, r) => {
		hiss(x, sr, r, {
			dur: S,
			f: (u) => 240 + 60 * Math.sin(u * 6.3),
			q: 1.6,
			gain: () => 0.4,
		});
		hiss(x, sr, r, {
			dur: S,
			f: () => 590,
			q: 6,
			gain: (u) => 0.16 * (0.5 + 0.5 * Math.sin(u * 12.6)),
		});
		for (let i = 0; i < 5; i++) {
			crumple(x, sr, r, 9, 0.35, r.range(0.5, S - 1.2), 900, 2600);
		}
	}),
	harbour: loop((x, sr, r) => {
		hiss(x, sr, r, { dur: S, f: () => 2300, q: 0.5, gain: () => 0.3 });
		for (let i = 0; i < 420; i++) {
			ring(
				x,
				sr,
				r.range(900, 3600),
				r.next() ** 3 * 0.5,
				r.range(0.002, 0.006),
				r.range(0, S - 0.1),
			);
		}
		hiss(x, sr, r, {
			dur: S,
			f: (u) => 260 + 240 * Math.sin(u * Math.PI * 4) ** 2,
			q: 0.6,
			gain: (u) => 0.5 * (0.25 + 0.75 * Math.sin(u * Math.PI * 4) ** 2),
		});
	}),
	valley: loop((x, sr, r) => {
		hiss(x, sr, r, {
			dur: S,
			f: () => 150,
			q: 1.1,
			gain: (u) => 0.5 * (0.7 + 0.3 * Math.sin(u * 6.3)),
		});
		for (const [f, g, w] of [
			[92.5, 0.16, 2],
			[123.5, 0.1, 3],
			[185, 0.06, 5],
		]) {
			slide(x, sr, {
				dur: S,
				f: () => f,
				gain: (u) => g * (0.5 + 0.5 * Math.sin(u * 6.283 * w)),
			});
		}
		hiss(x, sr, r, {
			dur: S,
			f: () => 1300,
			q: 3,
			gain: (u) => 0.03 * (0.5 + 0.5 * Math.sin(u * 31)),
		});
	}),
	nursery: loop((x, sr, r) => {
		hiss(x, sr, r, {
			dur: S,
			f: () => 180,
			q: 0.6,
			mode: "lp",
			gain: () => 0.3,
		});
		for (let i = 0; i < 3; i++) {
			hiss(x, sr, r, {
				at: r.range(0.5, S - 2),
				dur: 0.5,
				f: () => 700,
				q: 0.8,
				gain: (u) => 0.1 * swell(0.4)(u),
			});
		}
	}),
	circus: loop((x, sr, r) => {
		flames(x, sr, r, S, 0, 0.7);
		hiss(x, sr, r, {
			dur: S,
			f: () => 110,
			q: 0.7,
			mode: "lp",
			gain: (u) => 0.9 * (0.6 + 0.4 * Math.sin(u * 6.283 * 7)),
		});
		for (let i = 0; i < 6; i++) {
			plate(x, sr, r, {
				at: r.range(0.3, S - 1.5),
				f: r.range(210, 330),
				g: 0.13,
				tau: 0.3,
				n: 6,
				rough: 0.8,
			});
		}
	}),
	winter: loop((x, sr, r) => {
		hiss(x, sr, r, {
			dur: S,
			f: (u) => 420 + 260 * Math.sin(u * 12.6) + 90 * Math.sin(u * 41),
			q: 4.5,
			gain: (u) => 0.5 * Math.max(0, Math.sin(u * 12.6 - 0.6)) ** 1.6,
		});
	}),
	mirror: (sr, rng) => {
		const [l, r] = wide(
			(s, g) => {
				const x = blank(s, S);
				for (let i = 0; i < 15; i++) {
					const b = blank(s, 1.6);
					const f =
						440 *
						2 **
							(([2, 4, 6, 7, 11, 14, 18][g.int(7)] - 9 - 12 * g.int(2)) / 12);
					ring(b, s, f, 0.3, 0.4);
					ring(b, s, f * 2.01, 0.1, 0.24);
					add(x, reversed(b), g.range(0, S - 1.8), s, 0.5);
				}
				hiss(x, s, g, {
					dur: S,
					f: () => 380,
					q: 0.7,
					gain: (u) => 0.12 * ((u * 3) % 1) ** 2,
				});
				return x;
			},
			sr,
			rng,
			0.8,
		);
		return [looped(l, sr), looped(r, sr)];
	},
	last: loop((x, sr, r) => {
		for (const [f, g, w] of [
			[1244.5, 0.08, 2],
			[1250, 0.08, 3],
			[1661, 0.05, 5],
			[1669, 0.05, 4],
			[2489, 0.02, 7],
		]) {
			slide(x, sr, {
				dur: S,
				f: () => f,
				gain: (u) => g * (0.6 + 0.4 * Math.sin(u * 6.283 * w)),
			});
		}
		hiss(x, sr, r, {
			dur: S,
			f: () => 90,
			q: 0.8,
			mode: "lp",
			gain: (u) => 0.55 * (0.75 + 0.25 * Math.sin(u * 6.283)),
		});
		hiss(x, sr, r, { dur: S, f: () => 2900, q: 1, gain: () => 0.025 });
	}, 0.9),
};

/**
 * Where it stands. `s` how long it rings, `from` and `to` how bright at the
 * start and at the end, `first` the walls that answer first, `late` how long
 * before the rest does.
 */
export interface Room {
	s: number;
	from: number;
	to: number;
	first: [ms: number, g: number][];
	late: number;
	fall: number;
	back?: true;
	tone?: [hz: number, g: number][];
}
export const ROOMS: Record<string, Room> = {
	field: {
		s: 0.8,
		from: 2600,
		to: 700,
		first: [
			[31, 0.3],
			[67, 0.18],
		],
		late: 24,
		fall: 7,
	},
	library: {
		s: 3,
		from: 3200,
		to: 900,
		first: [
			[19, 0.35],
			[43, 0.3],
			[71, 0.24],
		],
		late: 42,
		fall: 4.6,
	},
	harbour: {
		s: 1.7,
		from: 3400,
		to: 1300,
		first: [
			[37, 0.7],
			[88, 0.55],
			[131, 0.4],
			[203, 0.3],
		],
		late: 60,
		fall: 5.6,
		tone: [
			[118, 0.4],
			[187, 0.3],
		],
	},
	valley: {
		s: 2.6,
		from: 1700,
		to: 500,
		first: [[240, 0.35]],
		late: 170,
		fall: 4.4,
	},
	nursery: {
		s: 0.3,
		from: 900,
		to: 400,
		first: [
			[5, 0.4],
			[9, 0.3],
		],
		late: 4,
		fall: 8,
	},
	circus: {
		s: 1.3,
		from: 3000,
		to: 900,
		first: [
			[13, 0.5],
			[24, 0.45],
			[41, 0.4],
		],
		late: 16,
		fall: 5.4,
		tone: [[210, 0.35]],
	},
	winter: { s: 0.08, from: 700, to: 300, first: [], late: 1, fall: 9 },
	mirror: {
		s: 0.75,
		from: 2600,
		to: 2600,
		first: [],
		late: 2,
		fall: 5,
		back: true,
	},
	last: { s: 3, from: 1200, to: 260, first: [[53, 0.3]], late: 90, fall: 4 },
};
export function drawRoom(id: string): Draw {
	const o = ROOMS[id] ?? ROOMS.field;
	const side = (sr: number, rng: Rng): Buf => {
		const x = blank(sr, o.s);
		const from = Math.floor((o.late / 1000) * sr);
		for (let i = from; i < x.length; i++) {
			const u = (i - from) / (x.length - from);
			x[i] =
				(rng.next() * 2 - 1) *
				Math.exp(-o.fall * u) *
				Math.min(1, (i - from) / (sr * 0.008)) *
				(1 - u);
		}
		lowpass(x, sr, (u) => lerp(o.from, o.to, Math.sqrt(u)), 2);
		let e = 0;
		for (const v of x) {
			e += v * v;
		}
		const k = 1 / Math.sqrt(e || 1);
		for (let i = 0; i < x.length; i++) {
			x[i] *= k;
		}
		for (const [ms, g] of o.first) {
			const at = Math.floor(((ms * rng.range(0.9, 1.1)) / 1000) * sr);
			for (let i = 0; i < 40 && at + i < x.length; i++) {
				x[at + i] += g * Math.exp(-i / 9) * (rng.next() < 0.5 ? -1 : 1) * 0.5;
			}
		}
		for (const [f, g] of o.tone ?? []) {
			ring(x, sr, f, g * 0.006, o.s * 0.16);
		}
		highpass(x, sr, 90);
		return o.back ? reversed(x) : x;
	};
	return (sr, rng) => [
		side(sr, new Rng(rng.int(1e9))),
		side(sr, new Rng(rng.int(1e9))),
	];
}
void hold;
void ticks;
void drive;
