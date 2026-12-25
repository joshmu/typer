// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What a word sounds like when it comes true. Twelve sounds, the biggest in the
 * game. All in D, and moved by at most three half tones to fit the place. Every
 * one starts at its first sample, because the picture burns in that frame.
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
	hiss,
	hold,
	lerp,
	lowpass,
	plate,
	Rng,
	ring,
	slide,
	swell,
	thump,
	ticks,
	wide,
} from "./tools";

const D1 = 36.71;
const D2 = 73.42;
const A2 = 110;
const D3 = 146.83;
const A3 = 220;
const tone = (
	x: Buf,
	sr: number,
	f: number,
	dur: number,
	g: number,
	harm: number[],
	env: (t: number) => number,
	o: {
		at?: number;
		bend?: (t: number) => number;
		bright?: number;
		spread?: number;
	} = {},
) =>
	add(
		x,
		hold(sr, f, dur, harm, {
			a: 0.012,
			env,
			spread: o.spread ?? 0.005,
			bright: o.bright ?? 2400,
			bend: o.bend,
		}),
		o.at ?? 0,
		sr,
		g,
	);
const BRASS = [0.8, 1, 0.9, 0.72, 0.55, 0.4, 0.28, 0.2, 0.13, 0.08];
const ROUND = [1, 0.5, 0.3, 0.12, 0.06];
const hit =
	(s: number, apart: number, f: (x: Buf, sr: number, r: Rng) => void): Draw =>
	(sr, rng) =>
		wide(
			(q, r) => {
				const x = blank(q, s);
				f(x, q, r);
				return lowpass(x, q, 4200);
			},
			sr,
			rng,
			apart,
		);
export const HITS: Record<string, Draw> = {
	/**
	 * The ground drops and something stands up out of it, and then its foot comes
	 * down.
	 */
	enormous: hit(3.4, 0.4, (x, sr, r) => {
		thump(x, sr, 0, 1.3, 46, 1, 3);
		slide(x, sr, {
			dur: 3,
			f: (u) => lerp(112, 31, Math.min(1, u * 1.7) ** 0.6),
			gain: (u) => 0.9 * (1 - u) ** 1.3,
			dirt: 3.2,
		});
		hiss(x, sr, r, {
			dur: 2.4,
			f: () => 150,
			q: 0.7,
			mode: "lp",
			gain: (u) => 1.5 * swell(0.1, 1.6)(u),
		});
		plate(x, sr, r, { f: 49, g: 0.34, tau: 1, n: 12, rough: 0.6, bright: 0.9 });
		for (const [f, g] of [
			[D1, 0.5],
			[A2 / 2, 0.42],
			[D2, 0.4],
			[A2, 0.22],
		] as const) {
			tone(
				x,
				sr,
				f,
				3,
				g,
				BRASS,
				(t) =>
					Math.min(1, 0.35 + t / 0.3) * Math.exp(-Math.max(0, t - 0.9) / 0.6),
				{ bright: 1500 },
			);
		}
		thump(x, sr, 0.31, 1.6, 38, 1.5, 3);
		hiss(x, sr, r, {
			at: 0.31,
			dur: 0.7,
			f: (u) => lerp(700, 180, u),
			q: 0.6,
			gain: (u) => 1.1 * (1 - u) ** 2,
		});
	}),
	/** The whole picture is drawn through a keyhole. */
	tiny: hit(1.5, 0.5, (x, sr, r) => {
		thump(x, sr, 0, 1.2, 130, 0.12, 2.4);
		hiss(x, sr, r, {
			dur: 0.17,
			f: (u) => 260 * 11 ** u,
			q: 1.4,
			gain: (u) => 1.6 * (1 - u * 0.5),
		});
		slide(x, sr, {
			dur: 0.17,
			f: (u) => 160 * 13 ** u,
			gain: (u) => 0.7 * (1 - u * 0.6),
			dirt: 1.6,
		});
		let t = 0.19;
		let gap = 0.12;
		for (let i = 0; i < 9; i++) {
			ring(
				x,
				sr,
				1174.7 * (i % 3 === 1 ? 1.5 : i % 3 === 2 ? 1.122 : 1),
				0.62 * 0.76 ** i,
				0.05,
				t,
			);
			clack(x, sr, t, 0.2 * 0.8 ** i, 1500, 0.5);
			t += gap;
			gap *= 0.86;
		}
	}),
	/** All the air in the place goes to one spot and catches. */
	burning: hit(3, 0.55, (x, sr, r) => {
		thump(x, sr, 0, 1.3, 60, 0.7, 2.6);
		hiss(x, sr, r, {
			dur: 0.7,
			f: (u) => lerp(240, 1500, Math.sqrt(u)),
			q: 0.6,
			gain: (u) => 2 * swell(0.12, 1.6)(u),
		});
		flames(x, sr, r, 2.9, 0.02, 1.5);
		hiss(x, sr, r, {
			dur: 2.6,
			f: () => 130,
			q: 0.8,
			mode: "lp",
			gain: (u) => 1.8 * swell(0.08, 1.3)(u),
		});
		for (const [f, g] of [
			[D2, 0.3],
			[A2, 0.26],
			[D3, 0.2],
			[A3 * 1.0595, 0.1],
		] as const) {
			tone(
				x,
				sr,
				f,
				2.4,
				g,
				BRASS,
				(t) => Math.min(1, t / 0.28) * Math.exp(-Math.max(0, t - 0.5) / 0.6),
				{ bend: (t) => 1 - 0.06 * Math.exp(-t / 0.14), bright: 1900 },
			);
		}
	}),
	/** One crack across a lake, running away from you. Then nothing moves. */
	frozen: hit(2.8, 0.7, (x, sr, r) => {
		thump(x, sr, 0, 1.2, 150, 0.16, 3);
		for (let i = 0; i < 5; i++) {
			clack(x, sr, i * 0.009, 1.1 - i * 0.16, r.range(700, 1500), 1.2);
		}
		slide(x, sr, {
			at: 0.01,
			dur: 0.5,
			f: (u) => 1500 * 0.2 ** Math.sqrt(u),
			gain: (u) => 0.5 * (1 - u) ** 2,
			dirt: 1.4,
		});
		ticks(
			x,
			sr,
			r,
			60,
			(u) => 0.06 + 1.2 * u ** 1.6,
			[1100, 3000],
			0.011,
			(u) => 0.6 * (1 - u * 0.8),
		);
		for (const [f, a] of [
			[587.3, 0.3],
			[589.1, 0.3],
			[880, 0.24],
			[883, 0.2],
			[1318.5, 0.13],
			[1760, 0.06],
		] as const) {
			ring(x, sr, f, a, 0.6, 0.05);
		}
	}),
	/** Everything that can make a noise, at once, held, and shut off. */
	loud: hit(2.2, 0.45, (x, sr, r) => {
		thump(x, sr, 0, 1.3, 74, 0.4, 3);
		hiss(x, sr, r, {
			dur: 0.4,
			f: () => 1500,
			q: 0.5,
			gain: (u) => 1.6 * (1 - u) ** 2,
		});
		const v = blank(sr, 1.5);
		for (const [f, g] of [
			[D2, 0.5],
			[A2, 0.4],
			[D3, 0.46],
			[207.65, 0.4],
			[293.66, 0.34],
			[415.3, 0.2],
		] as const) {
			tone(
				v,
				sr,
				f,
				1.4,
				g,
				BRASS,
				(t) =>
					(t < 0.05 ? 1.2 : 0.85 + 0.15 * Math.sin(t * 40)) *
					(t > 0.95 ? Math.exp(-(t - 0.95) / 0.03) : 1),
				{ bend: (t) => 1 + 0.02 * Math.exp(-t / 0.05), bright: 3400 },
			);
		}
		add(x, drive(v, 2.2), 0, sr, 1.1);
		plate(x, sr, r, {
			f: 206,
			g: 0.5,
			tau: 0.6,
			n: 10,
			rough: 0.5,
			bright: 0.8,
		});
		hiss(x, sr, r, {
			at: 0.96,
			dur: 1.1,
			f: () => 900,
			q: 0.6,
			gain: (u) => 0.4 * (1 - u) ** 3,
		});
	}),
	/**
	 * Something very large lets its breath go. Three notes going down a stair.
	 */
	asleep: hit(3.4, 0.35, (x, sr, r) => {
		thump(x, sr, 0, 1.1, 48, 1.1, 1.4);
		hiss(x, sr, r, {
			dur: 2.6,
			f: (u) => lerp(520, 150, Math.sqrt(u)),
			q: 1.6,
			gain: (u) => 1.1 * swell(0.05, 1.4)(u) * (0.8 + 0.2 * Math.sin(u * 60)),
		});
		[
			[220, 0],
			[196, 0.42],
			[174.6, 0.9],
		].forEach(([f, at]) => {
			for (const k of [1, 0.5, 1.5]) {
				tone(
					x,
					sr,
					f * k,
					2.2,
					k === 1 ? 0.34 : 0.22,
					ROUND,
					(t) => Math.min(1, t / 0.05) * Math.exp(-t / 0.7),
					{ at, bend: (t) => 1 - 0.012 * t, bright: 1100 },
				);
			}
		});
	}),
	/** A heart, and a chord with nothing wrong in it. */
	kind: hit(3, 0.4, (x, sr, r) => {
		thump(x, sr, 0, 1.2, 64, 0.4, 1.8);
		thump(x, sr, 0.21, 1.4, 72, 0.5, 1.8);
		[D2, D3, A3, 369.99, 440, 587.33].forEach((f, i) => {
			tone(
				x,
				sr,
				f,
				2.8,
				[0.5, 0.4, 0.34, 0.34, 0.2, 0.14][i],
				ROUND,
				(t) =>
					Math.min(1, 0.25 + t / 0.3) * Math.exp(-Math.max(0, t - 0.7) / 0.7),
				{ at: i * 0.028, spread: 0.007, bright: 2600 },
			);
		});
		hiss(x, sr, r, {
			dur: 1.6,
			f: () => 900,
			q: 0.7,
			gain: (u) => 0.16 * swell(0.3)(u),
		});
	}),
	/** Teeth, larger than you. Then the throat. */
	hungry: hit(2, 0.25, (x, sr, r) => {
		for (const [at, g] of [
			[0, 1.3],
			[0.13, 1],
		] as const) {
			clack(x, sr, at, g, 330, 2.6);
			clack(x, sr, at + 0.004, g * 0.8, 520, 2);
			thump(x, sr, at, g, 70, 0.22, 2.6);
			hiss(x, sr, r, {
				at,
				dur: 0.03,
				f: () => 1100,
				q: 0.7,
				gain: (u) => g * (1 - u),
			});
		}
		const n = Math.floor(sr * 1.05);
		const g0 = Math.floor(sr * 0.24);
		let ph = 0;
		let l1 = 0;
		let b1 = 0;
		for (let i = 0; i < n; i++) {
			const u = i / n;
			ph += (52 - 16 * u) / sr;
			if (ph > 1) {
				ph -= 1;
			}
			const f = 240 + 520 * Math.sin(u * Math.PI) ** 2;
			const k = 2 * Math.sin((Math.PI * f) / sr);
			const hp = ph * 2 - 1 - l1 - 0.3 * b1;
			b1 += k * hp;
			l1 += k * b1;
			x[g0 + i] += (b1 * 0.5 + l1 * 0.3) * swell(0.3, 1)(u);
		}
		slide(x, sr, {
			at: 1.22,
			dur: 0.24,
			f: (u) => lerp(260, 70, u),
			gain: (u) => 1.3 * swell(0.2)(u),
			dirt: 2,
		});
		thump(x, sr, 1.42, 0.9, 52, 0.4, 2);
	}),
	/** The hammer and what it fell on. */
	iron: hit(3.2, 0.5, (x, sr, r) => {
		thump(x, sr, 0, 1.3, 56, 0.6, 3);
		hiss(x, sr, r, {
			dur: 0.03,
			f: () => 1800,
			q: 0.6,
			gain: (u) => 1.6 * (1 - u),
		});
		plate(x, sr, r, {
			f: D3,
			g: 0.7,
			tau: 1.1,
			n: 12,
			rough: 0.12,
			bright: 0.86,
		});
		plate(x, sr, r, {
			f: D2,
			g: 0.5,
			tau: 1.3,
			n: 8,
			rough: 0.2,
			bright: 0.85,
		});
		plate(x, sr, r, { at: 0.24, f: 392, g: 0.3, tau: 0.5, n: 8, rough: 0.2 });
	}),
	/** The page it was written on is torn from the top to the bottom. */
	paper: hit(2, 0.7, (x, sr, r) => {
		thump(x, sr, 0, 0.9, 96, 0.16, 2);
		let ph = 0;
		hiss(x, sr, r, {
			dur: 0.72,
			f: (u) => lerp(600, 2100, u),
			q: 0.8,
			gain: (u) => {
				ph += lerp(0.3, 0.95, u);
				return (
					2 *
					(0.35 + 0.65 * Math.abs(Math.sin(ph))) *
					(1 - 0.4 * u) *
					(u > 0.96 ? (1 - u) * 25 : 1)
				);
			},
		});
		crumple(x, sr, r, 30, 0.6, 0.02, 700, 2600);
		let t = 0.8;
		let gap = 0.045;
		for (let i = 0; i < 12; i++) {
			hiss(x, sr, r, {
				at: t,
				dur: 0.05,
				f: () => 900,
				q: 0.8,
				gain: (u) => (1 - i / 13) * 0.9 * (1 - u) ** 2,
			});
			t += gap;
			gap *= 1.17;
		}
	}),
	/** A wall of water, over the wall. */
	wet: hit(3, 0.6, (x, sr, r) => {
		thump(x, sr, 0, 1.3, 58, 0.8, 2.2);
		hiss(x, sr, r, {
			dur: 1.5,
			f: (u) => lerp(1900, 240, Math.sqrt(u)),
			q: 0.6,
			gain: (u) => 1.6 * (1 - u) ** 1.7,
		});
		hiss(x, sr, r, {
			at: 0.75,
			dur: 1.9,
			f: (u) => 420 + 300 * Math.sin(u * 5),
			q: 0.7,
			gain: (u) => 0.9 * swell(0.3, 1.2)(u),
		});
		for (let i = 0; i < 26; i++) {
			bubble(
				x,
				sr,
				r,
				0.12 + 2 * (i / 26) ** 1.3,
				r.range(220, 900),
				0.8 * (1 - i / 34),
			);
		}
		slide(x, sr, {
			at: 0.1,
			dur: 1.2,
			f: (u) => 150 + 60 * Math.sin(u * 9),
			gain: (u) => 0.4 * (1 - u),
			dirt: 1.2,
		});
	}),
	/** It breaks like a branch, and then it runs through your fingers. */
	dry: hit(2.3, 0.6, (x, sr, r) => {
		thump(x, sr, 0, 1, 120, 0.1, 3);
		for (let i = 0; i < 7; i++) {
			clack(
				x,
				sr,
				i * r.range(0.008, 0.02),
				1.3 - i * 0.14,
				r.range(420, 980),
				1.4,
			);
		}
		for (let i = 0; i < 90; i++) {
			const u = i / 90;
			const f = r.range(900, 2700);
			const g = 1.5 * (1 - u) * r.range(0.4, 1);
			hiss(x, sr, r, {
				at: 0.16 + 1.8 * u ** 1.4,
				dur: 0.014,
				f: () => f,
				q: 2.4,
				gain: (v) => g * (1 - v),
			});
		}
		hiss(x, sr, r, {
			at: 0.14,
			dur: 1.5,
			f: (u) => lerp(1700, 800, u),
			q: 0.6,
			gain: (u) => 0.5 * (1 - u) ** 1.5,
		});
		for (let i = 0; i < 9; i++) {
			clack(x, sr, 0.3 + i * 0.11 * r.range(0.8, 1.2), 0.4 * (1 - i / 11), 560);
		}
	}),
};
