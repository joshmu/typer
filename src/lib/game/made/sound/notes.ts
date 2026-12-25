// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Everything that has a pitch. One buffer for every `step` half tones, bent to
 * the notes between.
 * Three families. What the road rings with, one for each place: struck or
 * plucked, and there in 3 ms. The people who play for him: strings, horns,
 * voices, a double bass. And ten colours, one for each who travels.
 */

import {
	BASS,
	body,
	both,
	breath,
	CELLO,
	falls,
	HORN,
	middle,
	players,
	struck,
	sung,
	VIOLA,
	wire,
} from "./play";
import {
	add,
	type Buf,
	blank,
	clack,
	clamp,
	type Draw,
	drive,
	highpass,
	hiss,
	hz,
	lerp,
	lowpass,
	Rng,
	reversed,
	ring,
	shaped,
} from "./tools";

type Out = Buf | [Buf, Buf];
interface Instrument {
	step: number;
	/** Only these are ever drawn, because there may be a file for them. */
	at?: number[];
	/** Low instruments don't need every sample. */
	slow?: number;
	make: (sr: number, f: number, rng: Rng) => Out;
}
const long = (from: number, tau: number) => (t: number) =>
	Math.exp(-Math.max(0, t - from) / tau);
/** Harmonic noise of a bow on a string. */
const rosin = (
	x: Buf,
	sr: number,
	rng: Rng,
	f: number,
	g: number,
	dur: number,
	env: (u: number) => number,
) => {
	hiss(x, sr, rng, {
		dur,
		f: () => clamp(f * 5, 700, 2600),
		q: 0.8,
		gain: (u) => g * env(u),
	});
};
const strings =
	(o: {
		n: number;
		dur: number;
		a: number;
		open: number;
		env: (t: number) => number;
		body: typeof CELLO | typeof BASS | typeof VIOLA;
		bow?: number;
		vib?: number;
		cents?: number;
		tone?: (t: number) => number;
		width?: number;
		dry?: number;
	}) =>
	(sr: number, f: number, rng: Rng): [Buf, Buf] => {
		const x = players(sr, f, o.dur, rng, {
			n: o.n,
			cents: o.cents ?? 16,
			closed: falls(1.35, 1300),
			open: falls(0.72, 4200),
			tone: o.tone ?? ((t) => o.open * (0.7 + 0.3 * Math.min(1, t / 0.6))),
			a: o.a,
			env: o.env,
			vib: [5.2, o.vib ?? 0.0035, 0.25],
			top: 8000,
			width: o.width ?? 0.8,
		});
		const own = [new Rng(rng.int(1e9)), new Rng(rng.int(1e9))];
		let i = 0;
		return both(x, (y) => {
			rosin(
				y,
				sr,
				own[i++],
				f,
				o.bow ?? 0.05,
				o.dur,
				(u) => Math.min(1, (u * o.dur) / o.a) * (1 - u),
			);
			return body(y, sr, o.body as typeof CELLO, o.dry ?? 0.6);
		});
	};
const horns =
	(o: {
		n: number;
		dur: number;
		a: number;
		env: (t: number) => number;
		tone: (t: number) => number;
		scoop?: readonly [number, number];
		cents?: number;
		knee?: number;
		blat?: number;
	}) =>
	(sr: number, f: number, rng: Rng): [Buf, Buf] => {
		const x = players(sr, f, o.dur, rng, {
			n: o.n,
			cents: o.cents ?? 12,
			closed: (k, h) => falls(1.25, 800)(k, h),
			open: (k, h) => falls(0.4, o.knee ?? 2600)(k, h),
			tone: o.tone,
			a: o.a,
			env: o.env,
			scoop: o.scoop ?? [-0.35, 0.03],
			vib: [4.7, 0.002, 0.7],
			top: 6500,
			width: 0.7,
		});
		return both(x, (y) => {
			hiss(y, sr, rng, {
				dur: 0.09,
				f: () => clamp(f * 3, 400, 1600),
				q: 0.8,
				gain: (u) => (o.blat ?? 0.12) * (1 - u) ** 2,
			});
			return body(y, sr, HORN, 0.7);
		});
	};
const AH: [number, number][] = [
	[660, 1],
	[1080, 0.6],
	[2500, 0.14],
];
const OO: [number, number][] = [
	[330, 1],
	[700, 0.35],
	[2400, 0.05],
];
const voices =
	(o: {
		n: number;
		dur: number;
		a: number;
		from: [number, number][];
		to: [number, number][];
		env: (t: number) => number;
		tone: (t: number) => number;
		air?: number;
		cents?: number;
	}) =>
	(sr: number, f: number, rng: Rng): [Buf, Buf] => {
		const x = players(sr, f, o.dur, rng, {
			n: o.n,
			cents: o.cents ?? 22,
			closed: sung(o.from),
			open: sung(o.to),
			tone: o.tone,
			a: o.a,
			env: o.env,
			vib: [5.4, 0.006, 0.4],
			scoop: [-0.5, 0.06],
			drift: 1.8,
			top: 5200,
			width: 0.95,
		});
		return both(x, (y) => {
			hiss(y, sr, rng, {
				dur: o.dur,
				f: () => 1300,
				q: 0.6,
				gain: (u) => (o.air ?? 0.05) * Math.min(1, (u * o.dur) / o.a) * (1 - u),
			});
			return y;
		});
	};

const twoOf = (f: (g: Rng) => Buf, rng: Rng): [Buf, Buf] => [
	f(new Rng(rng.int(1e9))),
	f(new Rng(rng.int(1e9))),
];
/** A note and its fifth, on two strings. */
const pair = (
	sr: number,
	f: number,
	dur: number,
	g: Rng,
	o: { hard: number; ring: number; at: number; damp: number },
) => {
	const x = wire(sr, f * 2 ** (g.range(-5, 5) / 1200), dur, g, o);
	add(
		x,
		wire(sr, f * 1.498 * 2 ** (g.range(-5, 5) / 1200), dur, g, o),
		0.0015,
		sr,
		0.62,
	);
	return x;
};
/**
 * Too loud for its box: the low part is kept clear of it, the rest is bent, and
 * a cone of paper says it again without its top.
 */
function amp(x: Buf, sr: number, k: number): Buf {
	const low = lowpass(x.slice() as Buf, sr, 130, 2);
	const y = highpass(x.slice() as Buf, sr, 160);
	let t = 1e-6;
	for (const v of y) {
		t = Math.max(t, Math.abs(v));
	}
	for (let i = 0; i < y.length; i++) {
		const v = (y[i] / t) * k;
		y[i] = Math.tanh(v + 0.25) - Math.tanh(0.25);
	}
	const z = body(
		y,
		sr,
		[
			[125, 1.6, 0.9],
			[420, 1.2, 0.5],
			[1900, 1.4, 1],
			[2900, 2, 0.6],
		],
		0.3,
	);
	lowpass(z, sr, 6200, 3);
	let u = 1e-6;
	for (const v of low) {
		u = Math.max(u, Math.abs(v));
	}
	for (let i = 0; i < z.length; i++) {
		z[i] += (low[i] / u) * 0.75;
	}
	return z;
}

export const INSTRUMENTS = {
	// ---- the nine under the hands
	/** Field: a cable between two pylons, struck, and the pylon under it. */
	wire: {
		step: 3,
		make: (sr, f, rng) => {
			const x = wire(sr, f, 1.1, rng, {
				hard: 0.5,
				ring: 1.5,
				at: 0.21,
				stiff: 0.3,
				buzz: 0.08,
				damp: 0.4,
			});
			const y = body(
				x,
				sr,
				[
					[147, 5, 0.6],
					[331, 4, 0.4],
					[1240, 3, 0.25],
				],
				0.7,
			);
			struck(y, sr, rng, f * 0.5, [
				[1, 0.3, 0.12],
				[2.76, 0.1, 0.05],
			]);
			return shaped(y, (u) => Math.exp(-2.2 * u));
		},
	},
	/**
	 * Library: a pipe made of rolled paper. The puff and the edge of it are most
	 * of the note.
	 */
	pipe: {
		step: 4,
		make: (sr, f, rng) => {
			const [l, r] = players(sr, f, 0.95, rng, {
				n: 2,
				cents: 7,
				closed: (k) => [0, 1, 0.12, 0.24, 0.03, 0.06][k] ?? 0,
				open: (k) => [0, 1, 0.42, 0.5, 0.2, 0.2, 0.08, 0.08][k] ?? 0,
				tone: (t) => Math.exp(-t / 0.07),
				a: 0.006,
				env: (t) =>
					(0.7 + 0.3 * Math.exp(-t / 0.05)) *
					Math.exp(-Math.max(0, t - 0.16) / 0.2),
				scoop: [0.5, 0.018],
				width: 0.3,
				top: 5000,
			});
			const x = middle([l, r]);
			breath(x, sr, rng, f, 0.16, {
				dur: 0.6,
				env: (u) => Math.min(1, u * 30) * (1 - u) ** 2,
				air: 0.5,
			});
			hiss(x, sr, rng, {
				dur: 0.03,
				f: () => Math.min(3000, f * 5),
				q: 1.2,
				gain: (u) => 0.8 * (1 - u) ** 2,
			});
			return x;
		},
	},
	/** Harbour: a ship's side, and the water that holds it. */
	hull: {
		step: 4,
		make: (sr, f, rng) => {
			const x = blank(sr, 1.3);
			struck(
				x,
				sr,
				rng,
				f,
				[
					[1, 1, 0.34],
					[1.48, 0.6, 0.24],
					[2.09, 0.5, 0.2],
					[2.56, 0.34, 0.14],
					[3.39, 0.2, 0.08],
					[4.1, 0.16, 0.06],
					[5.6, 0.1, 0.03],
				],
				{ beat: 2.6, rough: 0.6 },
			);
			hiss(x, sr, rng, {
				dur: 0.014,
				f: () => 1300,
				q: 0.9,
				gain: (u) => 0.9 * (1 - u),
			});
			return body(
				drive(x, 1.5),
				sr,
				[
					[118, 7, 0.4],
					[187, 8, 0.35],
				],
				0.85,
			);
		},
	},
	/**
	 * Valley: a bronze bell in the arch. The hum below, the strike above, and a
	 * third that is neither large nor small.
	 */
	chime: {
		step: 4,
		make: (sr, f, rng) => {
			const x = blank(sr, 2.4);
			struck(
				x,
				sr,
				rng,
				f,
				[
					[0.5, 0.34, 1.1],
					[1, 1, 0.8],
					[1.19, 0.4, 0.55],
					[1.5, 0.16, 0.4],
					[2, 0.42, 0.36],
					[2.52, 0.14, 0.2],
					[3.01, 0.17, 0.16],
					[4.1, 0.08, 0.08],
				],
				{ beat: 1.4 },
			);
			hiss(x, sr, rng, {
				dur: 0.01,
				f: () => 1900,
				q: 1,
				gain: (u) => 0.5 * (1 - u),
			});
			clack(x, sr, 0, 0.12, 620);
			return x;
		},
	},
	/** Nursery: a finger on a blanket. There is hardly a note in it. */
	thimble: {
		step: 6,
		make: (sr, f, rng) => {
			const x = blank(sr, 0.4);
			ring(x, sr, f / 2, 0.7, 0.045);
			ring(x, sr, f, 0.2, 0.07);
			hiss(x, sr, rng, {
				dur: 0.07,
				f: (u) => lerp(620, 380, u),
				q: 0.8,
				gain: (u) => 1.1 * (1 - u) ** 2,
			});
			return x;
		},
	},
	/**
	 * Circus: hammers on a table of old strings, three to a note, and nobody has
	 * tuned it since the fire.
	 */
	cimbalom: {
		step: 3,
		make: (sr, f, rng) => {
			const x = blank(sr, 1.1);
			for (const [c, g] of [
				[-11, 0.5],
				[2, 0.6],
				[14, 0.4],
			] as const) {
				add(
					x,
					wire(sr, f * 2 ** (c / 1200), 1.05, rng, {
						hard: 0.42,
						ring: 1.1,
						at: 0.19,
						stiff: 0.2,
						damp: 0.42,
					}),
					0,
					sr,
					g,
				);
			}
			clack(x, sr, 0, 0.12, 1050, 0.6);
			return shaped(
				body(
					x,
					sr,
					[
						[190, 6, 0.6],
						[410, 6, 0.5],
						[900, 4, 0.4],
					],
					0.7,
				),
				(u) => Math.exp(-2.4 * u),
			);
		},
	},
	/** Winter: a splinter, and the snow takes the ring away. */
	shard: {
		step: 4,
		make: (sr, f, rng) => {
			const x = blank(sr, 0.36);
			struck(
				x,
				sr,
				rng,
				f,
				[
					[1, 1, 0.055],
					[2.76, 0.42, 0.026],
					[5.4, 0.16, 0.01],
				],
				{ beat: 5 },
			);
			for (let i = 0; i < 3; i++) {
				hiss(x, sr, rng, {
					at: i * 0.007,
					dur: 0.01,
					f: () => rng.range(1800, 3000),
					q: 1.4,
					gain: (u) => (0.5 - i * 0.12) * (1 - u),
				});
			}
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
			const s = body(
				wire(sr, f, 0.62, rng, { hard: 0.5, ring: 1.6, at: 0.21, stiff: 0.05 }),
				sr,
				VIOLA,
				0.6,
			);
			const x = blank(sr, 0.72);
			for (let i = 0; i < s.length; i++) {
				x[i] = s[i] * Math.exp(-i / (sr * 0.034));
			}
			const back = reversed(s);
			for (let i = 0; i < back.length; i++) {
				back[i] *= (i / back.length) ** 1.3;
			}
			add(x, back, 0.07, sr, 1.3);
			const cut = Math.floor(0.675 * sr);
			for (let i = cut; i < x.length; i++) {
				x[i] *= Math.max(0, 1 - (i - cut) / (0.004 * sr));
			}
			return x;
		},
	},
	/**
	 * Last page: the lowest strings of a piano with the lid open and somebody's
	 * hand on the frame.
	 */
	grand: {
		step: 3,
		make: (sr, f, rng) => {
			const x = blank(sr, 2.2);
			for (let k = 1; k < 16; k++) {
				const h = f * k * Math.sqrt(1 + 0.0009 * k * k);
				const a = (0.9 / k ** 0.85) * Math.abs(Math.sin(k * 0.42));
				for (const [c, g] of [
					[-1.1, 0.6],
					[1.4, 0.4],
				] as const) {
					ring(
						x,
						sr,
						h * 2 ** (c / 1200),
						a * g,
						(g > 0.5 ? 0.5 : 1.3) / (1 + k * 0.3),
					);
				}
			}
			clack(x, sr, 0, 0.3, 230, 1.4);
			hiss(x, sr, rng, {
				dur: 0.03,
				f: () => 520,
				q: 0.7,
				gain: (u) => 0.8 * (1 - u) ** 2,
			});
			return body(
				x,
				sr,
				[
					[95, 5, 0.4],
					[210, 5, 0.35],
				],
				0.8,
			);
		},
	},

	// ---- the left hand
	post: {
		step: 4,
		slow: 2,
		make: (sr, f, rng) => {
			const x = wire(sr, f, 1.5, rng, {
				hard: 0.34,
				ring: 2.6,
				at: 0.24,
				stiff: 0.1,
				buzz: 0.16,
				damp: 0.42,
			});
			ring(x, sr, f, 0.5, 0.4);
			return shaped(body(x, sr, BASS, 0.6), (u) => Math.exp(-2 * u));
		},
	},
	pedal: {
		step: 5,
		slow: 2,
		make: (sr, f, rng) =>
			players(sr, f, 1.6, rng, {
				n: 3,
				cents: 6,
				closed: (k) => [0, 1, 0.5, 0.2, 0.24, 0.05, 0.08][k] ?? 0,
				open: (k) => [0, 1, 0.7, 0.36, 0.34, 0.12, 0.14][k] ?? 0,
				tone: (t) => Math.exp(-t / 0.2),
				a: 0.03,
				env: long(0.5, 0.32),
				width: 0.4,
			}),
	},
	fog: {
		step: 5,
		slow: 2,
		make: horns({
			n: 3,
			dur: 1.7,
			a: 0.05,
			env: long(0.5, 0.35),
			tone: (t) => 0.5 * Math.exp(-t / 0.3) + 0.12,
			knee: 1100,
			cents: 9,
			scoop: [0.8, 0.09],
		}),
	},
	gong: {
		step: 5,
		slow: 2,
		make: (sr, f, rng) => {
			const x = blank(sr, 2.4);
			struck(
				x,
				sr,
				rng,
				f,
				[
					[1, 1, 0.9],
					[1.48, 0.4, 0.5],
					[2.1, 0.34, 0.42],
					[2.7, 0.24, 0.3],
					[3.9, 0.12, 0.16],
					[5.1, 0.08, 0.1],
				],
				{ beat: 1.8, rough: 0.5 },
			);
			hiss(x, sr, rng, {
				dur: 0.5,
				f: () => 700,
				q: 0.6,
				gain: (u) => 0.12 * u * (1 - u) * 4,
			});
			return x;
		},
	},
	tuba: {
		step: 5,
		slow: 2,
		make: horns({
			n: 2,
			dur: 0.7,
			a: 0.014,
			env: long(0.09, 0.13),
			tone: (t) => 0.75 * Math.exp(-t / 0.09) + 0.1,
			knee: 1300,
			blat: 0.3,
		}),
	},
	under: {
		step: 4,
		slow: 3,
		make: strings({
			n: 3,
			dur: 1.5,
			a: 0.03,
			open: 0.45,
			env: long(0.3, 0.34),
			body: BASS,
			bow: 0.06,
			cents: 9,
			vib: 0.0015,
			width: 0.4,
		}),
	},
	/**
	 * A string as thick as a finger, struck with something hard and stopped at
	 * once with the hand, through an amplifier that is too small for it. Two
	 * people do it, one on each side.
	 */
	mute: {
		step: 3,
		make: (sr, f, rng) =>
			twoOf(
				(g) =>
					amp(
						shaped(
							pair(sr, f, 0.42, g, {
								hard: 0.9,
								ring: 0.5,
								at: 0.12,
								damp: 0.34,
							}),
							(u) => Math.exp(-5 * u),
						),
						sr,
						9,
					),
				rng,
			),
	},
	/** The same two, and nobody stops the string. */
	growl: {
		step: 12,
		at: [36],
		make: (sr, f, rng) =>
			twoOf(
				(g) =>
					amp(
						pair(sr, f, 3.4, g, { hard: 0.8, ring: 7, at: 0.15, damp: 0.3 }),
						sr,
						16,
					),
				rng,
			),
	},
	/**
	 * What the band plays for him. Each is one note of something real, cut and
	 * tuned (`made/`); what is drawn here only stands in until the file has come.
	 */
	/** All the low brass there is, and it doesn't care: only for blows. */
	braam: {
		step: 12,
		at: [36],
		slow: 2,
		make: horns({
			n: 5,
			dur: 2.6,
			a: 0.012,
			env: (t) => (t < 0.08 ? 1.25 : 1) * long(1.3, 0.4)(t),
			tone: (t) => 1 * Math.exp(-t / 0.7) + 0.2,
			knee: 4200,
			cents: 17,
			blat: 0.7,
			scoop: [-0.8, 0.02],
		}),
	},
	/** One cello, close, with too much bow. */
	cello: {
		step: 12,
		at: [45],
		slow: 2,
		make: strings({
			n: 2,
			dur: 3,
			a: 0.05,
			open: 0.6,
			env: long(1.7, 0.6),
			body: CELLO,
			bow: 0.12,
			cents: 6,
		}),
	},
	/** The thickest string of a bass, with a pick, too loud for its amplifier. */
	bass: {
		step: 4,
		at: [32, 36],
		make: (sr, f, rng) =>
			amp(
				shaped(
					wire(sr, f, 1.5, rng, { hard: 0.8, ring: 3, at: 0.13, damp: 0.3 }),
					(u) => 1 - u * u,
				),
				sr,
				7,
			),
	},
	/** Bows thrown at the string by six people. */
	spicc: {
		step: 1,
		at: [42, 43],
		make: (sr, f, rng) =>
			middle(
				strings({
					n: 5,
					dur: 0.36,
					a: 0.005,
					open: 0.95,
					env: (t) => Math.exp(-t / 0.09),
					body: BASS,
					bow: 1.1,
					cents: 20,
					vib: 0,
					dry: 1.3,
					tone: (t) => 1 * Math.exp(-t / 0.11),
				})(sr, f, rng),
			),
	},
	/**
	 * A bow on the edge of a sheet of steel. It is a long time before it speaks,
	 * and then it doesn't say one note only.
	 */
	metal: {
		step: 12,
		at: [60, 72],
		slow: 2,
		make: (sr, f, rng) =>
			twoOf((g) => {
				const x = blank(sr, 5.2);
				for (const [k, a, q] of [
					[1, 1, 260],
					[2.01, 0.5, 300],
					[2.76, 0.34, 300],
					[4.07, 0.22, 320],
					[5.4, 0.14, 320],
				] as const) {
					const own = f * k * g.range(0.996, 1.004);
					if (own > sr / 7) {
						continue;
					}
					const slow = g.range(0.7, 1.6);
					const ph = g.range(0, 6);
					hiss(x, sr, g, {
						dur: 5.1,
						f: () => own,
						q,
						gain: (u) =>
							11 *
							a *
							Math.min(1, (u * 5) ** 1.5) *
							(1 - u) ** 1.2 *
							(0.65 + 0.35 * Math.sin(ph + u * 5 * slow)),
					});
				}
				hiss(x, sr, g, {
					dur: 5,
					f: () => 1700,
					q: 0.8,
					gain: (u) => 0.05 * Math.min(1, u * 4) * (1 - u),
				});
				return x;
			}, rng),
	},
	/** A temple's bell, struck with a beam. */
	bell: {
		step: 12,
		at: [49],
		slow: 2,
		make: (sr, f, rng) => {
			const x = blank(sr, 4.6);
			struck(
				x,
				sr,
				rng,
				f,
				[
					[1, 1, 1.3],
					[2.02, 0.7, 0.9],
					[2.21, 0.3, 0.7],
					[3.03, 0.3, 0.5],
					[4.2, 0.2, 0.3],
					[5.5, 0.12, 0.16],
				],
				{ beat: 0.9, rough: 0.3 },
			);
			clack(x, sr, 0, 0.3, 190, 3);
			return x;
		},
	},
	/**
	 * A steel rope, stretched low over the road and struck: the lowest thing here
	 * that has a pitch.
	 */
	cable: {
		step: 3,
		make: (sr, f, rng) =>
			twoOf((g) => {
				const x = wire(sr, f, 1.5, g, {
					hard: 0.66,
					ring: 2.2,
					at: 0.11,
					stiff: 0.34,
					damp: 0.3,
					buzz: 0.1,
				});
				struck(
					x,
					sr,
					g,
					f,
					[
						[1, 0.5, 0.3],
						[2.76, 0.16, 0.09],
						[5.4, 0.09, 0.04],
					],
					{ rough: 1 },
				);
				clack(x, sr, 0, 0.35, 260, 1.4);
				hiss(x, sr, g, {
					dur: 0.012,
					f: () => 2100,
					q: 0.7,
					gain: (u) => 0.5 * (1 - u),
				});
				return shaped(
					body(
						x,
						sr,
						[
							[96, 4, 0.5],
							[230, 4, 0.5],
							[780, 3, 0.35],
						],
						0.8,
					),
					(u) => Math.exp(-1.6 * u),
				);
			}, rng),
	},
	/** One low body, moved slowly: hardly a note, but the floor knows which. */
	sub: {
		step: 5,
		slow: 4,
		make: (sr, f) => {
			const x = blank(sr, 2.6);
			let ph = 0;
			for (let i = 0; i < x.length; i++) {
				const t = i / sr;
				ph += (f * (1 + 0.5 * Math.exp(-t / 0.018))) / sr;
				x[i] =
					Math.tanh(1.9 * Math.sin(ph * 6.28318)) *
					Math.min(1, t / 0.004) *
					Math.exp(-Math.max(0, t - 0.2) / 0.55) *
					Math.min(1, (2.6 - t) / 0.05);
			}
			return x;
		},
	},
	/** Bows thrown at the string, very low. Many of them. */
	chug: {
		step: 3,
		slow: 2,
		make: (sr, f, rng) => {
			const x = strings({
				n: 5,
				dur: 0.36,
				a: 0.005,
				open: 0.95,
				env: (t) => Math.exp(-t / 0.075),
				body: BASS,
				bow: 1.1,
				cents: 20,
				vib: 0,
				dry: 1.3,
				tone: (t) => 1 * Math.exp(-t / 0.11),
			})(sr, f, rng);
			return x;
		},
	},
	/** The same bows, higher: what a clean run brings with it. */
	spic: {
		step: 3,
		slow: 2,
		make: (sr, f, rng) =>
			strings({
				n: 6,
				dur: 0.32,
				a: 0.005,
				open: 0.8,
				env: (t) => Math.exp(-t / 0.065),
				body: f > 260 ? VIOLA : CELLO,
				bow: 0.34,
				cents: 22,
				vib: 0,
				tone: (t) => 0.85 * Math.exp(-t / 0.08),
				width: 1,
			})(sr, f, rng),
	},

	// ---- held
	bowed: {
		step: 4,
		slow: 2,
		make: strings({
			n: 6,
			dur: 4.4,
			a: 0.42,
			open: 0.42,
			env: long(1.7, 1.1),
			body: CELLO,
			bow: 0.05,
			cents: 18,
		}),
	},
	/** Bows on the edge of the string, trembling: cold. */
	ice: {
		step: 5,
		slow: 2,
		make: (sr, f, rng) => {
			const x = players(sr, f, 4.2, rng, {
				n: 4,
				cents: 14,
				closed: (k) => [0, 1, 0.02, 0.3][k] ?? 0,
				open: (k) => [0, 1, 0.1, 0.4, 0.06, 0.16][k] ?? 0,
				tone: (t) => 0.3 + 0.2 * Math.sin(t * 2.3),
				a: 0.6,
				env: (t) => (0.8 + 0.2 * Math.sin(t * 57)) * long(1.6, 1)(t),
				vib: [6, 0.001, 0],
				width: 1,
			});
			return both(x, (y) => {
				hiss(y, sr, rng, {
					dur: 4,
					f: () => 2300,
					q: 1.2,
					gain: (u) => 0.035 * Math.sin(Math.PI * u),
				});
				return y;
			});
		},
	},
	organ: {
		step: 5,
		slow: 2,
		make: (sr, f, rng) =>
			both(
				players(sr, f, 4.2, rng, {
					n: 4,
					cents: 13,
					closed: (k) => [0, 1, 0.5, 0.16, 0.3, 0.02, 0.06, 0, 0.1][k] ?? 0,
					open: (k) => [0, 1, 0.7, 0.34, 0.5, 0.08, 0.16, 0.03, 0.2][k] ?? 0,
					tone: (t) => 0.4 + 0.3 * Math.sin(t * 1.1),
					a: 0.12,
					env: long(1.7, 1),
					width: 0.9,
				}),
				(y) => {
					breath(y, sr, rng, f, 0.03, { dur: 4, air: 0.6 });
					return y;
				},
			),
	},
	/** A squeeze box that has been under water. */
	reeds: {
		step: 5,
		slow: 2,
		make: (sr, f, rng) =>
			both(
				players(sr, f, 4.2, rng, {
					n: 3,
					cents: 26,
					closed: falls(1.1, 900, 0.5),
					open: falls(0.7, 2200, 0.7),
					tone: (t) => 0.25 + 0.35 * Math.min(1, t / 1.2),
					a: 0.2,
					env: (t) => long(1.6, 0.9)(t) * (0.92 + 0.08 * Math.sin(t * 9)),
					width: 0.8,
				}),
				(y) =>
					body(
						y,
						sr,
						[
							[420, 3, 0.5],
							[1100, 3, 0.4],
						],
						0.5,
					),
			),
	},
	/** A note that is only its own arriving: it opens, and is gone. */
	glow: {
		step: 5,
		slow: 2,
		make: (sr, f, rng) =>
			players(sr, f, 2.6, rng, {
				n: 4,
				cents: 15,
				closed: falls(2.4, 900),
				open: falls(1.1, 2600),
				tone: (t) => (t / 1.9) ** 2,
				a: 0.02,
				env: (t) => (t < 1.9 ? (t / 1.9) ** 1.8 : Math.exp(-(t - 1.9) / 0.09)),
				width: 1,
			}),
	},
	/** People, far off, with their mouths nearly shut. */
	hum: {
		step: 5,
		slow: 2,
		make: voices({
			n: 6,
			dur: 4.4,
			a: 0.45,
			from: OO,
			to: AH,
			env: long(1.8, 1.1),
			tone: () => 0.12,
			air: 0.04,
		}),
	},
	/** The same people. Now they mean it. */
	choir: {
		step: 12,
		at: [48],
		slow: 2,
		make: voices({
			n: 8,
			dur: 3.4,
			a: 0.09,
			from: OO,
			to: AH,
			env: long(1.3, 0.75),
			tone: (t) => Math.min(1, 0.4 + t),
			air: 0.08,
		}),
	},

	// ---- for what happens
	horn: {
		step: 4,
		slow: 2,
		make: horns({
			n: 4,
			dur: 2.6,
			a: 0.06,
			env: long(0.9, 0.55),
			tone: (t) => 0.42 + 0.35 * Math.exp(-t / 0.4),
			cents: 13,
		}),
	},
	/** Trombones, and they were waiting. */
	brass: {
		step: 4,
		slow: 2,
		make: horns({
			n: 5,
			dur: 2.2,
			a: 0.012,
			env: (t) => (t < 0.08 ? 1.25 : 1) * long(0.7, 0.4)(t),
			tone: (t) => 1 * Math.exp(-t / 0.5) + 0.08,
			knee: 4200,
			cents: 17,
			blat: 0.7,
			scoop: [-0.8, 0.02],
		}),
	},
	/** All the strings at once, held, and sung. */
	legato: {
		step: 4,
		slow: 2,
		make: strings({
			n: 7,
			dur: 3.2,
			a: 0.09,
			open: 0.72,
			env: long(1.3, 0.6),
			body: VIOLA,
			bow: 0.07,
			cents: 20,
			vib: 0.0055,
			width: 1,
		}),
	},
	anvil: {
		step: 4,
		make: (sr, f, rng) => {
			const x = blank(sr, 1.3);
			struck(
				x,
				sr,
				rng,
				f,
				[
					[1, 0.8, 0.36],
					[1.51, 0.5, 0.42],
					[2.13, 0.45, 0.3],
					[2.97, 0.28, 0.2],
					[4.1, 0.14, 0.12],
					[5.3, 0.08, 0.07],
				],
				{ beat: 3, rough: 0.5 },
			);
			hiss(x, sr, rng, {
				dur: 0.01,
				f: () => 2300,
				q: 0.8,
				gain: (u) => 0.7 * (1 - u),
			});
			return x;
		},
	},
	glass: {
		step: 4,
		make: (sr, f, rng) => {
			const x = blank(sr, 1.6);
			struck(
				x,
				sr,
				rng,
				f,
				[
					[1, 1, 0.5],
					[2.32, 0.2, 0.3],
					[4.25, 0.1, 0.12],
				],
				{ beat: 1.2 },
			);
			breath(x, sr, rng, f, 0.03, { dur: 0.5 });
			return x;
		},
	},

	// ---- ten colours
	/**
	 * Vellum: a flute as long as a door, made of paper. More breath than note.
	 */
	vellum: {
		step: 4,
		at: [71],
		make: (sr, f, rng) => {
			const x = middle(
				players(sr, f, 1.8, rng, {
					n: 1,
					cents: 0,
					closed: (k) => [0, 1, 0.16, 0.1, 0.02][k] ?? 0,
					open: (k) => [0, 1, 0.5, 0.3, 0.12, 0.06][k] ?? 0,
					tone: (t) => 0.4 * Math.exp(-t / 0.1) + 0.25,
					a: 0.035,
					env: long(0.55, 0.4),
					vib: [4.8, 0.009, 0.3],
					scoop: [-1.1, 0.035],
					drift: 2,
				}),
			);
			breath(x, sr, rng, f, 0.22, {
				dur: 1.6,
				env: (u) => Math.min(1, u * 14) * Math.exp(-3.4 * u),
				air: 0.4,
			});
			hiss(x, sr, rng, {
				dur: 0.05,
				f: () => 1900,
				q: 0.8,
				gain: (u) => 0.5 * (1 - u) ** 2,
			});
			return x;
		},
	},
	/** Toll: the bell he was told to carry. */
	toll: {
		step: 4,
		at: [61],
		make: (sr, f, rng) => {
			const x = blank(sr, 2.4);
			struck(
				x,
				sr,
				rng,
				f * 0.5,
				[
					[1, 0.7, 1.1],
					[2, 1, 0.7],
					[2.4, 0.5, 0.5],
					[3, 0.2, 0.34],
					[4, 0.34, 0.26],
					[5.3, 0.14, 0.12],
					[6.7, 0.08, 0.07],
				],
				{ beat: 1.7 },
			);
			clack(x, sr, 0, 0.3, 480, 1.4);
			return x;
		},
	},
	/**
	 * Juno: three strings over a skin, struck and plucked with the same piece of
	 * bone.
	 */
	juno: {
		step: 3,
		at: [53],
		make: (sr, f, rng) => {
			const x = wire(sr, f, 1.1, rng, {
				hard: 0.8,
				ring: 0.8,
				at: 0.1,
				stiff: 0.08,
				buzz: 0.3,
				damp: 0.26,
			});
			ring(x, sr, 196, 0.8, 0.03);
			ring(x, sr, 310, 0.4, 0.02);
			hiss(x, sr, rng, {
				dur: 0.016,
				f: () => 1700,
				q: 0.7,
				gain: (u) => 1.1 * (1 - u),
			});
			return body(
				x,
				sr,
				[
					[260, 4, 0.8],
					[560, 4, 0.7],
					[1500, 3, 0.4],
				],
				0.5,
			);
		},
	},
	/** Benthe: the rim of a glass, under water. */
	benthe: {
		step: 4,
		at: [73],
		make: (sr, f, rng) => {
			const x = middle(
				players(sr, f, 2, rng, {
					n: 3,
					cents: 9,
					closed: (k) => [0, 1, 0.02, 0.04][k] ?? 0,
					open: (k) => [0, 1, 0.16, 0.12, 0.05][k] ?? 0,
					tone: (t) => 0.5 + 0.5 * Math.sin(t * 5),
					a: 0.09,
					env: long(0.6, 0.42),
					vib: [3.1, 0.004, 0.1],
					scoop: [0.9, 0.09],
					drift: 2,
				}),
			);
			breath(x, sr, rng, f, 0.05, { dur: 1.4, air: 0.1 });
			return lowpass(x, sr, 2600);
		},
	},
	/** Holt: bars of dry wood, and she is in a hurry. */
	holt: {
		step: 4,
		at: [53],
		make: (sr, f, rng) => {
			const x = blank(sr, 0.9);
			struck(
				x,
				sr,
				rng,
				f,
				[
					[1, 1, 0.16],
					[3.93, 0.4, 0.045],
					[9.2, 0.14, 0.012],
				],
				{ beat: 1 },
			);
			clack(x, sr, 0, 0.34, 900, 0.7);
			ring(x, sr, f * 0.5, 0.3, 0.07);
			return x;
		},
	},
	/** Crake: an old fiddle turned by a wheel, with a drone in it. */
	crake: {
		step: 4,
		at: [60],
		make: (sr, f, rng) => {
			const x = middle(
				players(sr, f, 1.6, rng, {
					n: 2,
					cents: 12,
					closed: falls(0.9, 1500),
					open: falls(0.55, 3400),
					tone: (t) => 0.55 + 0.3 * Math.sin(t * 31),
					a: 0.02,
					env: (t) => long(0.6, 0.25)(t) * (0.85 + 0.15 * Math.sin(t * 31)),
					scoop: [-0.6, 0.04],
				}),
			);
			hiss(x, sr, rng, {
				dur: 1.4,
				f: () => 1800,
				q: 1.2,
				gain: (u) => 0.1 * (1 - u),
			});
			return body(x, sr, VIOLA, 0.3);
		},
	},
	/** Pavane: a thread, tight, plucked by nobody. */
	pavane: {
		step: 3,
		at: [55],
		make: (sr, f, rng) => {
			const x = wire(sr, f, 1.5, rng, {
				hard: 0.9,
				ring: 1.7,
				at: 0.32,
				stiff: 0.02,
				damp: 0.14,
			});
			add(
				x,
				wire(sr, f * 2.002, 0.8, rng, {
					hard: 0.9,
					ring: 0.8,
					at: 0.2,
					stiff: 0.02,
					damp: 0.2,
				}),
				0,
				sr,
				0.3,
			);
			clack(x, sr, 0, 0.14, 1050, 0.5);
			return shaped(
				body(
					x,
					sr,
					[
						[240, 5, 0.4],
						[610, 4, 0.4],
					],
					0.8,
				),
				(u) => Math.exp(-1.6 * u),
			);
		},
	},
	/** Nobody: plates, that remember a tune. */
	nobody: {
		step: 4,
		at: [74],
		make: (sr, f, rng) => {
			const x = blank(sr, 1.4);
			struck(
				x,
				sr,
				rng,
				f,
				[
					[1, 0.8, 0.3],
					[2.01, 0.5, 0.24],
					[2.74, 0.4, 0.16],
					[3.76, 0.24, 0.1],
					[5.08, 0.16, 0.06],
				],
				{ beat: 6, rough: 0.4 },
			);
			for (let i = 1; i < 4; i++) {
				struck(x, sr, rng, f * 2.74, [[1, 0.2 / i, 0.04]], {
					at: i * rng.range(0.02, 0.035),
					rough: 1,
				});
			}
			return drive(x, 1.4);
		},
	},
	/** Atrament: a low reed, wet. */
	atrament: {
		step: 4,
		at: [42],
		make: (sr, f, rng) => {
			const x = middle(
				players(sr, f, 1.7, rng, {
					n: 1,
					cents: 0,
					closed: (k) => (k % 2 ? 1 / k ** 1.2 : 0.02),
					open: (k) => (k % 2 ? 1 / k ** 0.7 : 0.14 / k),
					tone: (t) => 0.3 + 0.4 * Math.exp(-t / 0.3),
					a: 0.03,
					env: long(0.6, 0.35),
					scoop: [-1.6, 0.06],
					vib: [4.4, 0.004, 0.5],
					top: 5000,
				}),
			);
			breath(x, sr, rng, f, 0.06, { dur: 1.4, air: 0.3 });
			return body(
				x,
				sr,
				[
					[1500, 3, 0.35],
					[3200, 3, 0.15],
				],
				0.8,
			);
		},
	},
	/** Ione: somebody who has read to the end, and sings it without words. */
	ione: {
		step: 4,
		at: [63, 75],
		make: (sr, f, rng) =>
			middle(
				voices({
					n: 1,
					dur: 1.9,
					a: 0.05,
					from: [
						[420, 1],
						[900, 0.5],
						[2700, 0.3],
					],
					to: [
						[720, 1],
						[1200, 0.8],
						[2900, 0.4],
					],
					env: long(0.7, 0.4),
					tone: (t) => 0.3 + 0.5 * Math.min(1, t * 2),
					air: 0.12,
					cents: 0,
				})(sr, f, rng),
			),
	},
} satisfies Record<string, Instrument>;
export type InstrumentName = keyof typeof INSTRUMENTS;
export const stepOf = (n: InstrumentName) => INSTRUMENTS[n].step;
/** Which one is drawn for this note. */
export const baseOf = (n: InstrumentName, midi: number) => {
	const i: Instrument = INSTRUMENTS[n];
	return i.at
		? i.at.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a))
		: Math.round(midi / i.step) * i.step;
};
export const drawNote = (
	name: InstrumentName,
	midi: number,
): { slow: number; draw: Draw } => {
	const i: Instrument = INSTRUMENTS[name];
	return { slow: i.slow ?? 1, draw: (sr, rng) => i.make(sr, hz(midi), rng) };
};
void highpass;
