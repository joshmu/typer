// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Everything that has a pitch. One buffer for every `step` half tones, bent to
 * the notes between.
 */
import {
	add,
	type Buf,
	blank,
	clack,
	clamp,
	type Draw,
	drive,
	hiss,
	hold,
	hz,
	lowpass,
	Rng,
	reversed,
	ring,
	skin,
	string,
} from "./tools";

interface Instrument {
	step: number;
	/** Low instruments don't need every sample. */
	slow?: number;
	make: (sr: number, f: number, rng: Rng) => Buf;
}
const bell =
	(
		list: [ratio: number, amp: number, tau: number][],
		dur: number,
		tick = 0,
		tickHz = 1800,
	) =>
	(sr: number, f: number, rng: Rng) => {
		const x = blank(sr, dur);
		const low = clamp((400 / f) ** 0.35, 0.6, 1.5);
		for (const [r, a, t] of list) {
			ring(x, sr, f * r, a, t * low);
		}
		if (tick) {
			hiss(x, sr, rng, {
				dur: 0.012,
				f: () => tickHz,
				q: 1,
				gain: (u) => tick * (1 - u),
			});
		}
		return x;
	};
/** Overtones shaped like an open mouth: a hump at each of `at`. */
export const mouth = (f: number, at: number[], n = 24, tight = 0.22) =>
	Array.from({ length: n }, (_, i) => {
		const h = f * (i + 1);
		return (
			(1 / (i + 1) ** 0.6) *
			(0.1 +
				at.reduce((s, a) => s + Math.exp(-(((h - a) / (a * tight)) ** 2)), 0))
		);
	});
const saw = (n: number, p = 1) =>
	Array.from({ length: n }, (_, i) => 1 / (i + 1) ** p);
const long = (t: number) => Math.exp(-Math.max(0, t - 1.6) / 1.2);

export const INSTRUMENTS = {
	// ---- the nine under the hands. Each speaks within 3 ms
	/** Field: a cable between two pylons, struck. */
	wire: {
		step: 4,
		make: (sr, f, rng) => {
			const x = string(sr, f, 0.95, rng, {
				soft: 0.62,
				ring: 0.75,
				buzz: 0.45,
			});
			ring(x, sr, f * 0.5, 0.35, 0.09);
			clack(x, sr, 0, 0.3, 700);
			return x;
		},
	},
	/**
	 * Library: one pipe of a paper organ. The puff before the note is most of it.
	 */
	pipe: {
		step: 4,
		make: (sr, f, rng) => {
			const x = hold(sr, f, 0.85, [1, 0.46, 0.62, 0.2, 0.26, 0.08, 0.1], {
				a: 0.008,
				spread: 0.0016,
				bright: 5200,
				env: (t) =>
					0.75 +
					0.25 * Math.exp(-t / 0.05) -
					Math.min(0.99, Math.max(0, t - 0.2) / 0.62),
			});
			hiss(x, sr, rng, {
				dur: 0.07,
				f: () => Math.min(2600, f * 3),
				q: 1.6,
				gain: (u) => 1.1 * (1 - u) ** 2,
			});
			hiss(x, sr, rng, {
				at: 0.03,
				dur: 0.5,
				f: () => f * 2,
				q: 2.5,
				gain: (u) => 0.12 * (1 - u),
			});
			return x;
		},
	},
	/** Harbour: a ship's side. */
	hull: {
		step: 4,
		make: (sr, f, rng) => {
			const x = bell(
				[
					[1, 1, 0.26],
					[1.48, 0.7, 0.2],
					[2.09, 0.52, 0.16],
					[2.56, 0.4, 0.13],
					[3.9, 0.2, 0.06],
				],
				0.9,
				1.1,
				900,
			)(sr, f, rng);
			return drive(x, 1.6);
		},
	},
	/** Valley: a bronze bell with two humps, hung in the arch. */
	chime: {
		step: 4,
		make: bell(
			[
				[0.5, 0.3, 0.9],
				[1, 1, 0.75],
				[1.006, 0.6, 0.75],
				[1.19, 0.34, 0.5],
				[2, 0.34, 0.34],
				[2.98, 0.16, 0.2],
			],
			2,
			0.6,
			1500,
		),
	},
	/** Nursery: a finger on a blanket. There is hardly a note in it. */
	thimble: {
		step: 6,
		make: (sr, f, rng) => {
			const x = blank(sr, 0.28);
			ring(x, sr, f / 2, 0.8, 0.035);
			ring(x, sr, f, 0.22, 0.05);
			hiss(x, sr, rng, {
				dur: 0.05,
				f: () => 640,
				q: 0.8,
				gain: (u) => 1.3 * (1 - u) ** 2,
			});
			return x;
		},
	},
	/** Circus: a pipe driven by steam, always a little sharp until it settles. */
	calliope: {
		step: 4,
		make: (sr, f, rng) => {
			const x = hold(sr, f, 0.6, [1, 0.12, 0.5, 0.05, 0.22, 0.02, 0.1], {
				a: 0.004,
				spread: 0.009,
				bright: 5600,
				bend: (t) => 1 + 0.03 * Math.exp(-t / 0.03) + 0.004 * Math.sin(t * 44),
				env: (t) => Math.exp(-Math.max(0, t - 0.13) / 0.11),
			});
			hiss(x, sr, rng, {
				dur: 0.16,
				f: () => 2300,
				q: 0.7,
				gain: (u) => 0.5 * (1 - u) ** 2,
			});
			return x;
		},
	},
	/** Winter: ice, and the snow takes the ring away. */
	shard: {
		step: 4,
		make: (sr, f, rng) => {
			const x = blank(sr, 0.3);
			ring(x, sr, f, 1, 0.045);
			ring(x, sr, f * 2.76, 0.5, 0.022);
			ring(x, sr, f * 5.4, 0.16, 0.008);
			hiss(x, sr, rng, {
				dur: 0.012,
				f: () => 2400,
				q: 1,
				gain: (u) => 0.6 * (1 - u),
			});
			return x;
		},
	},
	/**
	 * Mirror: a string struck, and the same string again from its end to its
	 * beginning.
	 */
	twice: {
		step: 4,
		make: (sr, f, rng) => {
			const s = string(sr, f, 0.6, rng, { soft: 0.42, ring: 0.8 });
			const x = blank(sr, 0.7);
			for (let i = 0; i < s.length; i++) {
				x[i] = s[i] * Math.exp(-i / (sr * 0.028));
			}
			const back = reversed(s);
			for (let i = 0; i < back.length; i++) {
				back[i] *= (i / back.length) ** 1.2;
			}
			add(x, back, 0.06, sr, 1.5);
			const cut = Math.floor(0.655 * sr);
			for (let i = cut; i < x.length; i++) {
				x[i] *= Math.max(0, 1 - (i - cut) / (0.004 * sr));
			}
			return x;
		},
	},
	/** Last page: the lowest strings of a piano with the lid open. */
	grand: {
		step: 4,
		make: (sr, f, rng) => {
			const x = blank(sr, 1.9);
			for (let k = 1; k < 12; k++) {
				ring(
					x,
					sr,
					f * k * Math.sqrt(1 + 0.0011 * k * k),
					0.9 / k ** 0.9,
					0.9 / (1 + k * 0.42),
				);
			}
			clack(x, sr, 0, 0.35, 260);
			hiss(x, sr, rng, {
				dur: 0.02,
				f: () => 700,
				q: 0.7,
				gain: (u) => 0.9 * (1 - u),
			});
			return x;
		},
	},

	// ---- the left hand
	post: {
		step: 5,
		slow: 2,
		make: (sr, f, rng) => {
			const x = string(sr, f, 1, rng, { soft: 0.6, ring: 1.1, buzz: 0.35 });
			ring(x, sr, f, 0.5, 0.35);
			ring(x, sr, f * 2, 0.25, 0.2);
			return x;
		},
	},
	pedal: {
		step: 5,
		slow: 2,
		make: (sr, f) =>
			hold(sr, f, 1.5, [1, 0.7, 0.36, 0.3, 0.12, 0.14], {
				a: 0.03,
				spread: 0.002,
				env: (t) => Math.exp(-Math.max(0, t - 0.5) / 0.35),
			}),
	},
	fog: {
		step: 5,
		slow: 2,
		make: (sr, f) =>
			hold(sr, f, 1.6, mouth(f, [170, 420], 16), {
				a: 0.05,
				spread: 0.006,
				bright: 1800,
				bend: (t) => 1 - 0.012 * t,
				env: (t) => Math.exp(-Math.max(0, t - 0.6) / 0.3),
			}),
	},
	gong: {
		step: 5,
		slow: 2,
		make: (sr, f, rng) => {
			const x = bell(
				[
					[1, 1, 0.8],
					[1.02, 0.6, 0.7],
					[1.48, 0.4, 0.45],
					[2.1, 0.3, 0.35],
					[2.7, 0.24, 0.25],
				],
				1.9,
				0.4,
				420,
			)(sr, f, rng);
			return x;
		},
	},
	tuba: {
		step: 5,
		slow: 2,
		make: (sr, f) =>
			hold(sr, f, 0.6, [1, 0.8, 0.55, 0.3, 0.16, 0.08], {
				a: 0.012,
				env: (t) => Math.exp(-t / 0.2),
			}),
	},
	under: {
		step: 5,
		slow: 3,
		make: (sr, f) => {
			const x = hold(sr, f, 1.1, [1, 0.5, 0.2, 0.08], {
				a: 0.012,
				env: (t) => Math.exp(-t / 0.34),
			});
			return x;
		},
	},
	/** The end is near: bows thrown at the string, very low. */
	chug: {
		step: 4,
		slow: 2,
		make: (sr, f, rng) => {
			const x = hold(sr, f, 0.3, saw(22, 0.9), {
				a: 0.004,
				spread: 0.007,
				bright: 2600,
				env: (t) => Math.exp(-t / 0.07),
			});
			hiss(x, sr, rng, {
				dur: 0.05,
				f: () => 900,
				q: 0.8,
				gain: (u) => 0.5 * (1 - u),
			});
			return x;
		},
	},

	// ---- held
	bowed: {
		step: 5,
		slow: 2,
		make: (sr, f) =>
			hold(sr, f, 4, saw(9, 1.5), {
				a: 0.3,
				vib: 0.003,
				spread: 0.004,
				bright: 3000,
				env: long,
			}),
	},
	hum: {
		step: 5,
		slow: 2,
		make: (sr, f) =>
			hold(sr, f, 4, mouth(f, [380, 820], 12), {
				a: 0.35,
				vib: 0.004,
				spread: 0.004,
				bright: 2400,
				env: long,
			}),
	},
	ice: {
		step: 5,
		slow: 2,
		make: (sr, f) =>
			hold(sr, f, 4, [1, 0.05, 0.28, 0, 0.09], {
				a: 0.5,
				spread: 0.005,
				bright: 3000,
				env: long,
			}),
	},
	organ: {
		step: 5,
		slow: 2,
		make: (sr, f) =>
			hold(sr, f, 4, [1, 0.7, 0.3, 0.42, 0.05, 0.12], {
				a: 0.08,
				spread: 0.007,
				bright: 3200,
				env: long,
			}),
	},
	reeds: {
		step: 5,
		slow: 2,
		make: (sr, f) =>
			hold(sr, f, 4, [1, 0.3, 0.42, 0.1, 0.2, 0.05, 0.08], {
				a: 0.16,
				spread: 0.004,
				bright: 3500,
				env: long,
			}),
	},
	glow: {
		step: 5,
		slow: 2,
		make: (sr, f) => {
			const x = hold(sr, f, 4, [1, 0, 0.1, 0, 0.05], {
				a: 0.02,
				spread: 0.0035,
				env: (t) =>
					t / 1.6 < 1 ? (t / 1.6) ** 1.6 : Math.exp(-(t - 1.6) / 0.06),
			});
			return x;
		},
	},

	// ---- for what happens
	horn: {
		step: 4,
		slow: 2,
		make: (sr, f) =>
			hold(sr, f, 1.5, [1, 0.62, 0.42, 0.24, 0.14, 0.07, 0.04], {
				a: 0.05,
				vib: 0.003,
				env: (t) => Math.exp(-Math.max(0, t - 0.45) / 0.4),
			}),
	},
	brass: {
		step: 4,
		make: (sr, f) =>
			hold(sr, f, 0.8, [0.8, 1, 0.9, 0.75, 0.6, 0.42, 0.3, 0.2, 0.13, 0.08], {
				a: 0.012,
				vib: 0.004,
				bright: 4200,
				spread: 0.005,
				env: (t) =>
					(t < 0.06 ? 1.25 : 1) * Math.exp(-Math.max(0, t - 0.22) / 0.16),
			}),
	},
	harp: {
		step: 4,
		make: (sr, f, rng) => string(sr, f, 1.4, rng, { soft: 0.3, ring: 1.6 }),
	},
	glass: {
		step: 4,
		make: bell(
			[
				[1, 1, 0.5],
				[2.01, 0.22, 0.34],
				[2.76, 0.16, 0.22],
				[4.07, 0.07, 0.1],
			],
			1.4,
			0.4,
			2300,
		),
	},
	anvil: {
		step: 4,
		make: bell(
			[
				[1, 0.8, 0.34],
				[1.51, 0.5, 0.4],
				[2.13, 0.45, 0.28],
				[2.97, 0.28, 0.2],
				[4.1, 0.14, 0.12],
			],
			1.1,
			0.8,
			1900,
		),
	},
	felt: {
		step: 4,
		make: bell(
			[
				[1, 1, 0.42],
				[2.002, 0.36, 0.28],
				[3.006, 0.16, 0.18],
				[4.015, 0.08, 0.11],
			],
			1.3,
			0.9,
			800,
		),
	},
	pizz: {
		step: 4,
		make: (sr, f, rng) => string(sr, f, 0.5, rng, { soft: 0.4, ring: 0.45 }),
	},
} satisfies Record<string, Instrument>;
export type InstrumentName = keyof typeof INSTRUMENTS;
export const stepOf = (n: InstrumentName) => INSTRUMENTS[n].step;
export const drawNote = (
	name: InstrumentName,
	midi: number,
): { slow: number; draw: Draw } => {
	const i: Instrument = INSTRUMENTS[name];
	return { slow: i.slow ?? 1, draw: (sr, rng) => i.make(sr, hz(midi), rng) };
};
void lowpass;
void skin;
