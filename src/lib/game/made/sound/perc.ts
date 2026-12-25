// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The drums of the music, all of them set off by keys. What the road itself
 * sounds like when it is struck is `foley/`'s; this is what is under it: skins,
 * hollow things, and the largest of them a row of people with sticks. low the
 * first letter of a word mid a letter of the left hand hi a letter of the right
 * hand edge the space bar fill a word that was quick top a run without a
 * mistake big a long one, several drums at once
 */
import {
	add,
	type Buf,
	blank,
	bubble,
	clack,
	crumple,
	type Draw,
	hiss,
	lerp,
	plate,
	Rng,
	reversed,
	ring,
	shaped,
	slide,
	swell,
	thump,
	wide,
} from "./tools";

/**
 * A skin over a barrel. Where it is struck decides what is in it: near the edge
 * the overtones, in the middle the weight. The lowest is let go downwards; the
 * pair above it beats, because no skin is equally tight all round; the barrel
 * answers, and the stick is heard first.
 */
function skin(
	x: Buf,
	sr: number,
	rng: Rng,
	o: {
		at?: number;
		f: number;
		g?: number;
		tau: number;
		drop?: number;
		stick?: number;
		stickHz?: number;
		dirt?: number;
		over?: number;
	},
) {
	const at = o.at ?? 0;
	const g = o.g ?? 1;
	const tau = o.tau * rng.range(0.92, 1.08);
	const edge = rng.range(0.55, 1.25);
	const v = (o.over ?? 1) * g * edge;
	slide(x, sr, {
		at,
		dur: tau * 5,
		f: (u) => o.f * (1 + (o.drop ?? 0.5) * Math.exp(-u * 22)),
		gain: (u) => g * Math.exp(-5 * u),
		dirt: o.dirt ?? 1.4,
	});
	slide(x, sr, {
		at,
		dur: tau * 3,
		f: (u) => o.f * 1.593 * (1 + 0.16 * Math.exp(-u * 14)),
		gain: (u) => 0.4 * v * Math.exp(-5 * u),
	});
	for (const [r, a, t] of [
		[1.61, 0.2, 0.7],
		[2.136, 0.26, 0.4],
		[2.17, 0.16, 0.44],
		[2.296, 0.2, 0.2],
		[2.653, 0.17, 0.3],
		[2.917, 0.12, 0.2],
		[3.5, 0.09, 0.14],
		[4.06, 0.06, 0.1],
	] as const) {
		ring(x, sr, o.f * r * rng.range(0.985, 1.015), a * v, tau * t, at);
	}
	const st = (o.stick ?? 0.5) * rng.range(0.85, 1.15);
	const h = o.stickHz ?? 1500;
	if (st) {
		hiss(x, sr, rng, {
			at,
			dur: 0.006,
			f: () => h * 1.6,
			q: 0.7,
			gain: (u) => st * g * (1 - u),
		});
		hiss(x, sr, rng, {
			at,
			dur: 0.026,
			f: () => h * 0.7,
			q: 0.8,
			gain: (u) => 0.6 * st * g * (1 - u) ** 2,
		});
		ring(x, sr, 380 * rng.range(0.94, 1.06), 0.16 * st * g, 0.02, at);
	}
}
/** Several of them, never quite together, from left to right. */
const row =
	(n: number, s: number, f: (x: Buf, sr: number, r: Rng) => void): Draw =>
	(sr, rng) => {
		const l = blank(sr, s);
		const r = blank(sr, s);
		for (let i = 0; i < n; i++) {
			const x = blank(sr, s);
			f(x, sr, new Rng(rng.int(1e9)));
			const at = i ? rng.range(0.003, 0.013) : 0;
			const p = n > 1 ? i / (n - 1) : 0.5;
			add(l, x, at, sr, Math.cos(((0.15 + 0.7 * p) * Math.PI) / 2));
			add(r, x, at, sr, Math.sin(((0.15 + 0.7 * p) * Math.PI) / 2));
		}
		return [l, r];
	};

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
		big: row(3, 1.62, (x, sr, r) => {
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
		big: row(3, 1.5, (x, sr, r) => {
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
		big: row(3, 2.38, (x, sr, r) => {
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
		big: row(3, 2.0, (x, sr, r) => {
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
		big: row(3, 1.75, (x, sr, r) => {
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
		big: row(3, 1.62, (x, sr, r) => {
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
		big: row(3, 0.75, (x, sr, r) => {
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
		big: row(3, 2.5, (x, sr, r) => {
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
