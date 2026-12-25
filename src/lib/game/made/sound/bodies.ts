// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Whatever has weight: the creatures, the ways of travelling, the ten who
 * travel, and small things that happen.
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
	plate,
	Rng,
	reversed,
	ring,
	skin,
	slide,
	string,
	swell,
	thump,
	ticks,
} from "./tools";

const one =
	(s: number, f: (x: Buf, sr: number, r: Rng) => void): Draw =>
	(sr, rng) => {
		const x = blank(sr, s);
		f(x, sr, rng);
		return x;
	};
/** A throat: a buzz through two hollow places that move. */
function throat(
	x: Buf,
	sr: number,
	r: Rng,
	o: {
		at?: number;
		dur: number;
		f: (u: number) => number;
		a: (u: number) => number;
		b?: number;
		g: number;
		rough?: number;
		env?: (u: number) => number;
	},
) {
	const from = Math.floor((o.at ?? 0) * sr);
	const n = Math.min(x.length - from, Math.floor(o.dur * sr));
	let ph = 0;
	let j = 0;
	let l1 = 0;
	let b1 = 0;
	let l2 = 0;
	let b2 = 0;
	const env = o.env ?? swell(0.15, 1.2);
	for (let i = 0; i < n; i++) {
		const u = i / n;
		if (i % 64 === 0) {
			j = r.range(-1, 1) * (o.rough ?? 0.1);
		}
		ph += (o.f(u) * (1 + j)) / sr;
		if (ph > 1) {
			ph -= 1;
		}
		const s = ph * 2 - 1;
		const k = 2 * Math.sin((Math.PI * o.a(u)) / sr);
		const q = 2 * Math.sin((Math.PI * (o.b ?? 1400)) / sr);
		let h = s - l1 - 0.25 * b1;
		b1 += k * h;
		l1 += k * b1;
		h = s - l2 - 0.3 * b2;
		b2 += q * h;
		l2 += q * b2;
		x[from + i] += (b1 * 0.5 + l1 * 0.2 + b2 * 0.12) * o.g * env(u);
	}
}
function rush(
	x: Buf,
	sr: number,
	r: Rng,
	at: number,
	dur: number,
	f0: number,
	f1: number,
	g: number,
	peak = 0.7,
) {
	hiss(x, sr, r, {
		at,
		dur,
		f: (u) => lerp(f0, f1, u),
		q: 0.9,
		gain: (u) => g * swell(peak, 1.5)(u),
	});
}

/**
 * One blow or cry each, for when it is met. The first thing in every one is the
 * heaviest.
 */
export const BEASTS: Record<string, Draw> = {
	wolf: one(0.8, (x, sr, r) => {
		clack(x, sr, 0, 1.1, 620, 1.6);
		thump(x, sr, 0, 0.9, 88, 0.2, 2);
		throat(x, sr, r, {
			at: 0.05,
			dur: 0.66,
			f: (u) => 92 - 26 * u,
			a: (u) => 480 - 160 * u,
			g: 0.8,
			rough: 0.35,
		});
	}),
	/** The hand comes down flat. The fingers land after the palm. */
	demon: one(1.6, (x, sr, r) => {
		thump(x, sr, 0, 1.4, 40, 1.1, 3.2);
		hiss(x, sr, r, {
			dur: 0.16,
			f: () => 420,
			q: 0.6,
			gain: (u) => 1.6 * (1 - u) ** 2,
		});
		for (let i = 0; i < 4; i++) {
			thump(x, sr, 0.07 + i * 0.045, 0.6, 74 - i * 5, 0.16, 2);
			clack(x, sr, 0.075 + i * 0.045, 0.3, 380);
		}
		hiss(x, sr, r, {
			at: 0.05,
			dur: 1.4,
			f: (u) => lerp(520, 160, u),
			q: 0.7,
			gain: (u) => 0.7 * (1 - u) ** 2,
		});
	}),
	scarecrow: one(0.9, (x, sr, r) => {
		clack(x, sr, 0, 0.9, 340, 2);
		for (let i = 0; i < 26; i++) {
			hiss(x, sr, r, {
				at: 0.02 + 0.6 * r.next(),
				dur: 0.02,
				f: () => r.range(1200, 2800),
				q: 1.4,
				gain: (u) => 0.7 * (1 - u),
			});
		}
		let t = 0.1;
		while (t < 0.75) {
			ring(x, sr, 270 + 90 * t, 0.36, 0.016, t);
			t += r.range(0.018, 0.04);
		}
	}),
	whale: one(2.2, (x, sr, r) => {
		thump(x, sr, 0, 1, 42, 0.9, 2.4);
		add(
			x,
			hold(sr, 82, 2, [1, 0.6, 0.35, 0.3, 0.1], {
				a: 0.03,
				spread: 0.004,
				bend: (t) => 1.25 - 0.32 * t + 0.1 * Math.sin(t * 3),
				env: (t) => Math.exp(-t / 0.9),
			}),
			0.05,
			sr,
			0.7,
		);
		hiss(x, sr, r, {
			dur: 1.6,
			f: (u) => lerp(700, 250, u),
			q: 0.6,
			gain: (u) => 0.7 * (1 - u),
		});
	}),
	slime: one(0.8, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 0.4,
			f: (u) => 420 + 360 * Math.sin(u * 15),
			q: 3.2,
			gain: (u) => 1.3 * (1 - u),
		});
		bubble(x, sr, r, 0.02, 160, 1.2, 1.8);
		bubble(x, sr, r, 0.2, 240, 0.9, 1.5);
		bubble(x, sr, r, 0.36, 330, 0.7, 1.3);
	}),
	/** Three cuts with a wing. */
	harpy: one(0.8, (x, sr, r) => {
		for (let i = 0; i < 3; i++) {
			const at = i * 0.13;
			hiss(x, sr, r, {
				at,
				dur: 0.12,
				f: (u) => lerp(3000, 900, u),
				q: 1.6,
				gain: (u) => (1.4 - i * 0.2) * (1 - u) ** 1.4,
			});
			ring(x, sr, 1510 - i * 130, 0.3, 0.05, at);
		}
		throat(x, sr, r, {
			at: 0.36,
			dur: 0.36,
			f: (u) => 420 - 170 * u,
			a: () => 1500,
			b: 2400,
			g: 0.4,
			rough: 0.3,
		});
	}),
	boar: one(1, (x, sr, r) => {
		for (const at of [0, 0.16, 0.37]) {
			thump(x, sr, at, 1.1, 62, 0.24, 2.6);
			hiss(x, sr, r, {
				at,
				dur: 0.06,
				f: () => 420,
				q: 0.8,
				gain: (u) => 1 - u,
			});
		}
		throat(x, sr, r, {
			at: 0.06,
			dur: 0.24,
			f: () => 74,
			a: (u) => 420 - 100 * u,
			g: 1,
			rough: 0.7,
		});
		throat(x, sr, r, {
			at: 0.44,
			dur: 0.44,
			f: (u) => 70 - 14 * u,
			a: () => 340,
			g: 1,
			rough: 0.8,
		});
	}),
	/** The hammer, and the steam let out after it. */
	mech: one(1.6, (x, sr, r) => {
		thump(x, sr, 0, 1.4, 50, 0.6, 3.2);
		plate(x, sr, r, {
			f: 104,
			g: 0.8,
			tau: 0.5,
			n: 11,
			rough: 0.5,
			bright: 0.86,
		});
		hiss(x, sr, r, {
			dur: 0.04,
			f: () => 1500,
			q: 0.6,
			gain: (u) => 1.4 * (1 - u),
		});
		hiss(x, sr, r, {
			at: 0.3,
			dur: 0.9,
			f: (u) => lerp(2600, 1300, u),
			q: 0.8,
			gain: (u) => 0.6 * swell(0.06, 1.6)(u),
		});
		clack(x, sr, 0.2, 0.6, 480, 1.5);
		clack(x, sr, 1.25, 0.5, 410, 1.5);
	}),
	/** A hillside that turns out to have a jaw in it. */
	dragon: one(2, (x, sr, r) => {
		thump(x, sr, 0, 1.2, 46, 0.8, 3);
		let t = 0.02;
		while (t < 1) {
			ring(x, sr, r.range(110, 190), 0.6 * (1 - t * 0.7), 0.02, t);
			clack(x, sr, t, 0.2, r.range(300, 520));
			t += r.range(0.012, 0.05);
		}
		throat(x, sr, r, {
			at: 0.12,
			dur: 1.7,
			f: (u) => 46 + 10 * Math.sin(u * 4),
			a: (u) => 260 + 420 * Math.sin(Math.PI * u),
			b: 900,
			g: 1.3,
			rough: 0.3,
		});
		hiss(x, sr, r, {
			at: 0.2,
			dur: 1.6,
			f: (u) => lerp(300, 800, u),
			q: 0.6,
			gain: (u) => swell(0.5)(u),
		});
	}),
	lantern: one(0.9, (x, sr, r) => {
		plate(x, sr, r, { f: 640, g: 0.7, tau: 0.2, n: 6, rough: 0.3 });
		hiss(x, sr, r, {
			dur: 0.3,
			f: (u) => lerp(300, 1100, u),
			q: 0.8,
			gain: (u) => 1.1 * (1 - u),
		});
		add(
			x,
			hold(sr, 330, 0.6, [1, 0.1, 0.05], {
				a: 0.05,
				bend: (t) => 1 - 0.16 * t,
				env: (t) => Math.exp(-t / 0.25),
			}),
			0.1,
			sr,
			0.35,
		);
	}),
	spider: one(0.8, (x, sr, r) => {
		for (let i = 0; i < 16; i++) {
			clack(
				x,
				sr,
				i * 0.031 * r.range(0.8, 1.2),
				0.9 - i * 0.04,
				r.range(900, 1500),
				0.6,
			);
		}
		add(
			x,
			string(sr, 311, 0.4, r, { soft: 0.8, ring: 0.4, buzz: 0.5 }),
			0.3,
			sr,
			0.5,
		);
	}),
	ghost: one(1.7, (x, sr, r) => {
		const b = hold(sr, 277, 1.2, [1, 0.2, 0.3, 0.05], {
			a: 0.02,
			spread: 0.012,
			bend: (t) => 1 + 0.12 * t,
			env: (t) => Math.exp(-t / 0.45),
		});
		add(x, reversed(b), 0, sr, 0.8);
		add(x, b, 0.35, sr, 0.5);
		hiss(x, sr, r, {
			dur: 1.5,
			f: (u) => 500 + 500 * u,
			q: 1.6,
			gain: (u) => 0.6 * swell(0.4)(u),
		});
		ring(x, sr, 277, 0.5, 0.12);
	}),
	wisp: one(0.6, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 0.3,
			f: (u) => lerp(800, 2300, u),
			q: 1.2,
			gain: (u) => (1 - u) ** 2,
		});
		ring(x, sr, 1046, 0.6, 0.12);
		ring(x, sr, 1568, 0.3, 0.09, 0.07);
	}),
	/** A bell as big as a house. */
	shrine: one(3, (x, sr, r) => {
		thump(x, sr, 0, 0.8, 60, 0.3, 2);
		for (const [k, a, t] of [
			[0.5, 0.6, 1.5],
			[1, 0.9, 1.1],
			[1.007, 0.7, 1.1],
			[1.2, 0.5, 0.8],
			[1.5, 0.35, 0.6],
			[2, 0.4, 0.5],
			[2.7, 0.25, 0.3],
			[3.1, 0.2, 0.2],
		] as const) {
			ring(x, sr, 155 * k, a, t);
		}
		hiss(x, sr, r, { dur: 0.03, f: () => 700, q: 0.7, gain: (u) => 1 - u });
	}),
	shark: one(0.9, (x, sr, r) => {
		clack(x, sr, 0, 1.4, 260, 2.4);
		clack(x, sr, 0.02, 1, 420, 1.6);
		thump(x, sr, 0, 1, 80, 0.2, 2.6);
		hiss(x, sr, r, {
			at: 0.02,
			dur: 0.8,
			f: (u) => lerp(1700, 300, u),
			q: 0.6,
			gain: (u) => 1.1 * (1 - u) ** 1.6,
		});
	}),
	moon: one(2.6, (x, sr) => {
		thump(x, sr, 0, 0.9, 38, 1.4, 2);
		for (const [f, a] of [
			[293.7, 0.4],
			[295, 0.4],
			[440, 0.24],
			[659, 0.12],
		] as const) {
			ring(x, sr, f, a, 0.8);
		}
	}),
	kite: one(0.9, (x, sr, r) => {
		for (let i = 0; i < 5; i++) {
			hiss(x, sr, r, {
				at: i * 0.085,
				dur: 0.07,
				f: () => r.range(500, 900),
				q: 0.8,
				gain: (u) => (1.2 - i * 0.15) * (1 - u) ** 2,
			});
		}
		add(
			x,
			string(sr, 415, 0.6, r, { soft: 0.7, ring: 0.6, buzz: 0.3 }),
			0.02,
			sr,
			0.5,
		);
	}),
	hornet: one(0.7, (x, sr, r) => {
		throat(x, sr, r, {
			dur: 0.64,
			f: (u) => 205 + 60 * Math.sin(u * 7),
			a: () => 1150,
			b: 2300,
			g: 0.8,
			rough: 0.05,
			env: (u) => (0.6 + 0.4 * Math.sin(u * 150)) * (1 - u) ** 0.6,
		});
		clack(x, sr, 0, 0.6, 1500, 0.6);
	}),
	tree: one(1.5, (x, sr, r) => {
		clack(x, sr, 0, 1, 170, 4);
		let t = 0.03;
		while (t < 1) {
			ring(x, sr, 150 + 60 * t, 0.5, 0.03, t);
			ring(x, sr, 310 + 90 * t, 0.3, 0.02, t);
			t += 1 / (16 + 30 * Math.sin(t * 6) ** 2);
		}
		hiss(x, sr, r, {
			at: 0.1,
			dur: 1.3,
			f: () => 1900,
			q: 0.6,
			gain: (u) => 0.45 * swell(0.3)(u),
		});
	}),
	train: one(1.7, (x, sr, r) => {
		thump(x, sr, 0, 1.2, 54, 0.4, 3);
		for (let i = 0; i < 4; i++) {
			hiss(x, sr, r, {
				at: i * 0.19,
				dur: 0.14,
				f: () => 800,
				q: 0.6,
				gain: (u) => 1.2 * (1 - u) ** 1.5,
			});
			plate(x, sr, r, {
				at: i * 0.19 + 0.05,
				f: 230,
				g: 0.4,
				tau: 0.08,
				n: 7,
				rough: 0.6,
			});
		}
		const v = blank(sr, 1.4);
		for (const f of [233, 277, 349, 415]) {
			add(
				v,
				hold(sr, f, 1.3, [1, 0.8, 0.6, 0.4, 0.2], {
					a: 0.03,
					spread: 0.008,
					env: (t) => (t < 0.7 ? 1 : Math.exp(-(t - 0.7) / 0.15)),
				}),
				0,
				sr,
				0.25,
			);
		}
		add(x, v, 0.1, sr, 0.9);
	}),
	/**
	 * The sword was as long as a street. It arrives, and the ground opens along
	 * it.
	 */
	samurai: one(1.9, (x, sr, r) => {
		thump(x, sr, 0, 1.3, 58, 0.5, 3);
		hiss(x, sr, r, {
			dur: 0.05,
			f: () => 2200,
			q: 0.6,
			gain: (u) => 1.5 * (1 - u),
		});
		for (const [f, a] of [
			[523, 0.4],
			[784, 0.4],
			[1244, 0.3],
			[1866, 0.18],
			[2637, 0.1],
		] as const) {
			ring(x, sr, f, a, 0.55);
		}
		hiss(x, sr, r, {
			at: 0.05,
			dur: 0.8,
			f: (u) => lerp(500, 180, u),
			q: 0.6,
			gain: (u) => 1.1 * (1 - u) ** 1.6,
		});
		for (let i = 0; i < 9; i++) {
			clack(
				x,
				sr,
				0.16 + i * 0.05 * r.range(0.7, 1.3),
				0.4 - i * 0.03,
				r.range(560, 900),
			);
		}
	}),
	river: one(1.5, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 1.4,
			f: (u) => 900 + 500 * Math.sin(u * 9),
			q: 0.7,
			gain: (u) => 1.1 * (1 - u),
		});
		thump(x, sr, 0, 0.7, 70, 0.4, 1.6);
		for (let i = 0; i < 18; i++) {
			bubble(x, sr, r, r.range(0, 1.2), r.range(300, 900), 0.6);
		}
	}),
	yeti: one(1.1, (x, sr, r) => {
		thump(x, sr, 0, 1.3, 54, 0.4, 2.2);
		for (let i = 0; i < 10; i++) {
			hiss(x, sr, r, {
				at: i * 0.016,
				dur: 0.03,
				f: () => r.range(400, 900),
				q: 1,
				gain: (u) => 0.8 * (1 - u),
			});
		}
		throat(x, sr, r, {
			at: 0.1,
			dur: 0.9,
			f: (u) => 66 - 10 * u,
			a: () => 300,
			b: 700,
			g: 0.9,
			rough: 0.15,
		});
	}),
	firefly: one(0.5, (x, sr) => {
		let t = 0;
		let g = 0.7;
		for (const f of [1318, 1480, 1760, 2093]) {
			ring(x, sr, f, g, 0.03, t);
			t += 0.075;
			g *= 0.8;
		}
	}),
};
/** Names from the storybook, and what they are now. */
export const NOW: Record<string, string> = {
	bear: "demon",
	chair: "scarecrow",
	snail: "slime",
	goose: "harpy",
	moose: "boar",
	piano: "mech",
	volcano: "dragon",
	kettle: "lantern",
	nettle: "spider",
	toast: "wisp",
	church: "shrine",
	perch: "shark",
	balloon: "kite",
	bee: "hornet",
	crane: "samurai",
	snowman: "yeti",
	candle: "firefly",
	hill: "whale",
	library: "shrine",
	museum: "shrine",
	editor: "scarecrow",
};
/**
 * Kilograms, near enough: how much of the picture steps back for it, 0 to 1.
 */
export const HEAVY: Record<string, number> = {
	demon: 1,
	whale: 1,
	dragon: 1,
	mech: 0.9,
	samurai: 0.95,
	train: 1,
	shrine: 0.9,
	moon: 0.8,
	boar: 0.7,
	yeti: 0.7,
	tree: 0.6,
	wolf: 0.5,
	shark: 0.6,
	river: 0.5,
	harpy: 0.35,
	scarecrow: 0.3,
	slime: 0.2,
	ghost: 0.2,
	kite: 0.2,
	lantern: 0.2,
	spider: 0.1,
	hornet: 0.1,
	wisp: 0.05,
	firefly: 0.05,
};

/** One for each thing a word can come to on the way. */
export const MOVES: Record<string, Draw> = {
	slab: one(0.5, (x, sr, r) => {
		thump(x, sr, 0, 1, 92, 0.2, 2.2);
		hiss(x, sr, r, {
			dur: 0.05,
			f: () => 700,
			q: 0.7,
			gain: (u) => 1.2 * (1 - u),
		});
		for (let i = 0; i < 5; i++) {
			clack(
				x,
				sr,
				0.05 + i * 0.04 * r.range(0.6, 1.4),
				0.25,
				r.range(500, 1100),
				0.7,
			);
		}
	}),
	leap: one(0.6, (x, sr, r) => {
		rush(x, sr, r, 0, 0.55, 380, 1300, 1.2, 0.3);
	}),
	short: one(0.7, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 0.05,
			f: () => 900,
			q: 0.7,
			gain: (u) => 1.3 * (1 - u),
		});
		let t = 0.03;
		while (t < 0.5) {
			hiss(x, sr, r, {
				at: t,
				dur: 0.025,
				f: () => r.range(500, 1300),
				q: 1,
				gain: (u) => (0.9 - t) * (1 - u),
			});
			t += 0.03;
		}
		thump(x, sr, 0, 0.8, 120, 0.12, 2);
	}),
	hold: one(0.3, (x, sr, r) => {
		clack(x, sr, 0, 0.8, 380, 1.4);
		hiss(x, sr, r, {
			dur: 0.13,
			f: () => 900,
			q: 0.8,
			gain: (u) => 0.9 * (1 - u) ** 1.5,
		});
	}),
	slip: one(0.8, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 0.6,
			f: (u) => lerp(1600, 500, u),
			q: 0.8,
			gain: (u) => 1.1 * (1 - u),
		});
		slide(x, sr, {
			dur: 0.4,
			f: (u) => lerp(210, 80, u),
			gain: (u) => 0.7 * (1 - u),
			dirt: 2,
		});
		for (let i = 0; i < 6; i++) {
			clack(x, sr, 0.15 + i * 0.09, 0.4, r.range(400, 900));
		}
	}),
	top: one(1, (x, sr, r) => {
		rush(x, sr, r, 0, 0.9, 300, 900, 1.2, 0.2);
		thump(x, sr, 0, 0.8, 84, 0.24, 2);
	}),
	thread: one(0.5, (x, sr, r) => {
		rush(x, sr, r, 0, 0.36, 1900, 500, 1.4, 0.12);
		ring(x, sr, 392, 0.4, 0.1);
	}),
	clip: one(0.6, (x, sr, r) => {
		plate(x, sr, r, { f: 310, tau: 0.18, n: 7, rough: 0.6 });
		rush(x, sr, r, 0, 0.5, 1200, 300, 0.8, 0.1);
	}),
	carve: one(0.4, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 0.36,
			f: (u) => lerp(1300, 2700, u),
			q: 1.3,
			gain: (u) => (0.7 + 0.3 * Math.sin(u * 90)) * (1 - u),
		});
		ring(x, sr, 1180, 0.2, 0.06);
	}),
	spill: one(1, (x, sr, r) => {
		thump(x, sr, 0, 1, 80, 0.2, 2);
		ticks(
			x,
			sr,
			r,
			26,
			(u) => 0.6 * u ** 1.4,
			[900, 2600],
			0.014,
			(u) => 0.6 * (1 - u),
		);
		hiss(x, sr, r, {
			dur: 0.8,
			f: (u) => lerp(1800, 600, u),
			q: 0.9,
			gain: (u) => 0.9 * (1 - u) ** 1.5,
		});
	}),
	push: one(0.4, (x, sr, r) => {
		let t = 0;
		while (t < 0.24) {
			ring(x, sr, 190 + 200 * t, 0.6, 0.02, t);
			ring(x, sr, 420, 0.3, 0.012, t);
			t += r.range(0.012, 0.03);
		}
	}),
	fly: one(1.2, (x, sr, r) => {
		add(
			x,
			string(sr, 147, 0.6, r, { soft: 0.7, ring: 0.9, buzz: 0.5 }),
			0,
			sr,
			1,
		);
		rush(x, sr, r, 0.03, 1.1, 300, 1500, 1.2, 0.3);
	}),
	sag: one(0.7, (x, sr, r) => {
		slide(x, sr, {
			dur: 0.5,
			f: (u) => lerp(180, 90, u),
			gain: (u) => 0.9 * (1 - u),
			dirt: 2,
		});
		let t = 0;
		while (t < 0.4) {
			ring(x, sr, 240 - 100 * t, 0.5, 0.025, t);
			t += 0.03;
		}
		void r;
	}),
	stride: one(0.4, (x, sr, r) => {
		thump(x, sr, 0, 1, 74, 0.18, 2.2);
		thump(x, sr, 0.085, 0.7, 88, 0.14, 2.2);
		hiss(x, sr, r, {
			dur: 0.2,
			f: () => 600,
			q: 0.7,
			gain: (u) => 0.5 * (1 - u),
		});
	}),
	buck: one(0.7, (x, sr, r) => {
		throat(x, sr, r, {
			dur: 0.5,
			f: (u) => 130 - 50 * u,
			a: () => 700,
			g: 1,
			rough: 0.4,
		});
		thump(x, sr, 0.02, 1, 66, 0.3, 2);
	}),
	stroke: one(0.6, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 0.5,
			f: (u) => 260 + 160 * Math.sin(u * 3),
			q: 0.8,
			gain: (u) => 1.2 * swell(0.12, 1.4)(u),
		});
		bubble(x, sr, r, 0.05, 210, 0.7);
		bubble(x, sr, r, 0.14, 300, 0.5);
	}),
	breath: one(0.9, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 0.1,
			f: () => 900,
			q: 0.6,
			gain: (u) => 1.3 * (1 - u),
		});
		hiss(x, sr, r, {
			at: 0.08,
			dur: 0.6,
			f: (u) => lerp(700, 1500, u),
			q: 1.2,
			gain: (u) => 1.1 * Math.sin(Math.PI * u),
		});
	}),
	gasp: one(1.1, (x, sr, r) => {
		for (let i = 0; i < 14; i++) {
			bubble(x, sr, r, i * 0.05, r.range(140, 420), 1, 1.4);
		}
		thump(x, sr, 0, 0.8, 52, 0.5, 1.6);
	}),
	gust: one(0.6, (x, sr, r) => {
		rush(x, sr, r, 0, 0.56, 420, 1200, 1.2, 0.25);
		hiss(x, sr, r, {
			dur: 0.06,
			f: () => 420,
			q: 0.7,
			gain: (u) => 0.8 * (1 - u),
		});
	}),
	dip: one(0.6, (x, sr, r) => {
		rush(x, sr, r, 0, 0.5, 900, 260, 1.2, 0.15);
	}),
	wall: one(1.8, (x, sr, r) => {
		thump(x, sr, 0, 1.4, 48, 0.8, 3.2);
		hiss(x, sr, r, {
			dur: 0.3,
			f: () => 800,
			q: 0.5,
			gain: (u) => 1.8 * (1 - u) ** 2,
		});
		for (let i = 0; i < 26; i++) {
			const t = 0.03 + 1.3 * (i / 26) ** 1.6;
			clack(x, sr, t, 0.8 * (1 - i / 30), r.range(240, 900), 1.5);
			if (i % 3 === 0) {
				thump(x, sr, t, 0.5 * (1 - i / 30), 90, 0.12, 2);
			}
		}
	}),
	bounce: one(0.6, (x, sr, r) => {
		thump(x, sr, 0, 1.2, 70, 0.3, 2);
		clack(x, sr, 0, 0.5, 260, 2);
		void r;
	}),
	under: one(1.8, (x, sr, r) => {
		rush(x, sr, r, 0, 1.6, 180, 420, 1.6, 0.35);
		thump(x, sr, 0, 0.8, 36, 1.4, 2.4);
	}),
	knew: one(0.4, (x, sr) => {
		ring(x, sr, 880, 0.6, 0.08);
		ring(x, sr, 1320, 0.4, 0.07, 0.05);
	}),
	hop: one(0.5, (x, sr, r) => {
		rush(x, sr, r, 0, 0.26, 700, 1700, 1.1, 0.35);
		thump(x, sr, 0.2, 0.7, 110, 0.14, 2);
	}),
	shelf: one(1.8, (x, sr, r) => {
		let t = 0;
		while (t < 0.5) {
			ring(x, sr, 170 + 60 * t, 0.6, 0.03, t);
			t += r.range(0.02, 0.05);
		}
		for (let i = 0; i < 13; i++) {
			const u = 0.5 + 0.7 * (i / 13) ** 0.7;
			thump(x, sr, u, 0.8, r.range(70, 130), 0.16, 2.2);
			hiss(x, sr, r, {
				at: u,
				dur: 0.06,
				f: () => 700,
				q: 0.7,
				gain: (v) => 0.8 * (1 - v),
			});
		}
		thump(x, sr, 0.52, 1.2, 46, 0.9, 3);
		crumple(x, sr, r, 24, 0.7, 0.9, 900, 2600);
	}),
	wave: one(2.4, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 2.3,
			f: (u) => 240 + 1300 * Math.sin(Math.PI * u) ** 2,
			q: 0.5,
			gain: (u) => 1.6 * swell(0.45, 1.4)(u),
		});
		thump(x, sr, 0.9, 1, 46, 0.9, 2.4);
	}),
	jaw: one(0.8, (x, sr, r) => {
		clack(x, sr, 0, 1.4, 210, 3);
		clack(x, sr, 0.006, 1, 340, 2.2);
		thump(x, sr, 0, 1.2, 60, 0.4, 3);
		plate(x, sr, r, { f: 390, g: 0.3, tau: 0.12, n: 7, rough: 0.7 });
	}),
	gape: one(1.3, (x, sr, r) => {
		let t = 0;
		while (t < 1) {
			ring(x, sr, 120 + 70 * t, 0.6, 0.026, t);
			ring(x, sr, 300 + 60 * t, 0.3, 0.015, t);
			t += r.range(0.024, 0.06);
		}
	}),
	tear: one(1.1, (x, sr, r) => {
		let ph = 0;
		hiss(x, sr, r, {
			dur: 1,
			f: (u) => lerp(500, 1900, u),
			q: 0.7,
			gain: (u) => {
				ph += lerp(0.2, 0.8, u);
				return 1.6 * (0.4 + 0.6 * Math.abs(Math.sin(ph))) * swell(0.8)(u);
			},
		});
		thump(x, sr, 0, 0.6, 60, 0.5, 2);
	}),
	split: one(1.6, (x, sr, r) => {
		clack(x, sr, 0, 1.4, 300, 2);
		clack(x, sr, 0.03, 1, 700, 1);
		slide(x, sr, {
			dur: 1,
			f: (u) => 900 * 0.12 ** Math.sqrt(u),
			gain: (u) => 0.6 * (1 - u) ** 2,
			dirt: 2,
		});
		thump(x, sr, 0, 1.1, 52, 0.7, 2.4);
		ticks(
			x,
			sr,
			r,
			30,
			(u) => 0.05 + u,
			[500, 1700],
			0.014,
			(u) => 0.5 * (1 - u),
		);
	}),
};
/**
 * Two loops that a move bends while it lasts: air going past, and something
 * stretched that sings.
 */
export const DRONES: Record<string, Draw> = {
	air: (sr, rng) => {
		const x = blank(sr, 4.2);
		for (let i = 0; i < x.length; i++) {
			x[i] = rng.next() * 2 - 1;
		}
		return x;
	},
	rope: (sr) => {
		const s = 4;
		const x = blank(sr, s);
		for (const [k, g] of [
			[1, 1],
			[2, 0.6],
			[3, 0.5],
			[4, 0.2],
			[5, 0.3],
			[7, 0.12],
		] as const) {
			slide(x, sr, {
				dur: s,
				f: () => 110 * k,
				gain: (u) => g * (0.75 + 0.25 * Math.sin(u * 6.283 * 3 * k)),
			});
		}
		return x;
	},
	shaft: (sr, rng) => {
		const x = blank(sr, 5);
		hiss(x, sr, rng, { dur: 5, f: () => 98, q: 14, gain: () => 1 });
		hiss(x, sr, rng, { dur: 5, f: () => 196, q: 18, gain: () => 0.6 });
		hiss(x, sr, rng, { dur: 5, f: () => 327, q: 20, gain: () => 0.4 });
		return x;
	},
	deep: (sr, rng) => {
		const x = blank(sr, 6);
		hiss(x, sr, rng, {
			dur: 6,
			f: (u) => 170 + 40 * Math.sin(u * 6.283 * 2),
			q: 1.2,
			gain: () => 1,
		});
		for (let i = 0; i < 12; i++) {
			bubble(x, sr, rng, rng.range(0.1, 5.6), rng.range(160, 420), 0.5);
		}
		return x;
	},
};

/** One sound of their own for each of the ten, made as they travel. */
export const HEROES: Record<string, Draw> = {
	/** A page as large as a door, lifted by the word under it. */
	vellum: one(0.5, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 0.4,
			f: (u) => lerp(420, 1100, u),
			q: 0.8,
			gain: (u) => 1.2 * swell(0.16, 1.5)(u),
		});
		crumple(x, sr, r, 6, 0.16, 0.02, 700, 1700);
		ring(x, sr, 131, 0.3, 0.12);
	}),
	/** The blade, and the bell he was told to carry, held still by a strap. */
	toll: one(0.8, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 0.3,
			f: (u) => lerp(2400, 1300, u),
			q: 2,
			gain: (u) => 0.8 * (1 - u),
		});
		for (const [f, a] of [
			[392, 0.5],
			[466, 0.35],
			[587, 0.2],
			[784, 0.2],
		] as const) {
			ring(x, sr, f * r.range(0.998, 1.002), a, 0.14, 0.02);
		}
	}),
	/** Two boots. */
	juno: one(0.3, (x, sr, r) => {
		for (const [at, g] of [
			[0, 1],
			[0.12, 0.8],
		] as const) {
			ring(x, sr, 118, 0.7 * g, 0.022, at);
			hiss(x, sr, r, {
				at,
				dur: 0.05,
				f: () => r.range(700, 1000),
				q: 0.8,
				gain: (u) => g * (1 - u) ** 2,
			});
		}
	}),
	/** A lamp the size of a fist, a long way down. */
	benthe: one(0.9, (x, sr) => {
		slide(x, sr, {
			dur: 0.85,
			f: (u) => 392 * (1 + 0.05 * Math.exp(-u * 20)),
			gain: (u) => Math.exp(-5 * u),
		});
		slide(x, sr, {
			at: 0.14,
			dur: 0.6,
			f: () => 588,
			gain: (u) => 0.3 * Math.exp(-5 * u),
		});
	}),
	/** Four feet, and she is not supposed to have four. */
	holt: one(0.34, (x, sr, r) => {
		[0, 0.045, 0.15, 0.19].forEach((at, i) => {
			ring(x, sr, 150 - i * 9, 0.7, 0.016, at);
			hiss(x, sr, r, {
				at,
				dur: 0.03,
				f: () => 480,
				q: 0.8,
				gain: (u) => 0.8 * (1 - u),
			});
		});
	}),
	/** One beat of a coat. */
	crake: one(0.4, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 0.16,
			f: (u) => lerp(900, 260, u),
			q: 0.7,
			gain: (u) => 1.4 * (1 - u) ** 1.5,
		});
		hiss(x, sr, r, {
			at: 0.15,
			dur: 0.2,
			f: (u) => lerp(500, 1000, u),
			q: 0.8,
			gain: (u) => 0.5 * swell(0.4)(u),
		});
	}),
	/** A thread takes the weight. */
	pavane: one(0.5, (x, sr, r) => {
		add(
			x,
			string(sr, 523 * r.range(0.99, 1.01), 0.42, r, { soft: 0.8, ring: 0.35 }),
			0,
			sr,
			0.9,
		);
		clack(x, sr, 0.05, 0.5, 820, 0.8);
		clack(x, sr, 0.09, 0.3, 1010, 0.7);
	}),
	/** Plates that are not fastened to anybody. */
	nobody: one(0.5, (x, sr, r) => {
		for (let i = 0; i < 5; i++) {
			plate(x, sr, r, {
				at: i * r.range(0.02, 0.05),
				f: r.range(420, 760),
				g: 0.8 - i * 0.12,
				tau: 0.045,
				n: 5,
				rough: 0.8,
			});
		}
	}),
	/** Ink, poured. */
	atrament: one(0.5, (x, sr, r) => {
		bubble(x, sr, r, 0, 150, 1, 0.9);
		bubble(x, sr, r, 0.07, 220, 0.8, 0.7);
		bubble(x, sr, r, 0.15, 180, 0.6, 1.1);
		hiss(x, sr, r, {
			dur: 0.34,
			f: (u) => 340 + 150 * Math.sin(u * 11),
			q: 2,
			gain: (u) => 0.5 * (1 - u),
		});
	}),
	/** A heel, and the dress after it. */
	ione: one(0.5, (x, sr, r) => {
		clack(x, sr, 0, 1, 760, 0.8);
		ring(x, sr, 190, 0.4, 0.015);
		hiss(x, sr, r, {
			at: 0.03,
			dur: 0.4,
			f: (u) => 1700 + 500 * Math.sin(u * 8),
			q: 0.8,
			gain: (u) => 0.5 * swell(0.3)(u),
		});
	}),
};
/** The rules call them by what they are, the pictures by name. */
export const WHO: Record<string, string> = {
	wizard: "vellum",
	machine: "toll",
	deep: "benthe",
	fox: "holt",
	crow: "crake",
	puppet: "pavane",
	armour: "nobody",
	ink: "atrament",
};

/** What one thing does to another, and the rest. */
export const DEEDS: Record<string, Draw> = {
	steam: one(1.2, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 1.15,
			f: (u) => lerp(2600, 1000, u),
			q: 0.7,
			gain: (u) => (r.next() < 0.03 ? 0.4 : 1) * swell(0.03, 1.8)(u),
		});
		thump(x, sr, 0, 0.5, 90, 0.14);
	}),
	ash: one(1.1, (x, sr, r) => {
		thump(x, sr, 0, 1, 70, 0.4, 2);
		hiss(x, sr, r, {
			dur: 0.6,
			f: (u) => lerp(300, 1100, u),
			q: 0.8,
			gain: (u) => 0.9 * swell(0.12, 1.8)(u),
		});
		crumple(x, sr, r, 20, 0.55, 0.3);
	}),
	mush: one(0.7, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 0.42,
			f: (u) => 420 + 380 * Math.sin(u * 14),
			q: 3.2,
			gain: (u) => 1.2 * (1 - u),
		});
		bubble(x, sr, r, 0.02, 210, 0.9, 1.6);
		bubble(x, sr, r, 0.3, 300, 0.6, 1.4);
	}),
	catch: one(1, (x, sr, r) => {
		thump(x, sr, 0, 0.7, 74, 0.3, 2);
		flames(x, sr, r, 0.95, 0, 1.2);
	}),
	melt: one(0.9, (x, sr, r) => {
		for (let i = 0; i < 7; i++) {
			bubble(
				x,
				sr,
				r,
				i * 0.1 + r.range(0, 0.03),
				800 - i * 85,
				1 - i * 0.1,
				0.5,
			);
		}
		hiss(x, sr, r, {
			dur: 0.5,
			f: () => 600,
			q: 0.8,
			gain: (u) => 0.5 * (1 - u),
		});
	}),
	chill: one(0.8, (x, sr, r) => {
		clack(x, sr, 0, 0.8, 900);
		ticks(
			x,
			sr,
			r,
			22,
			(u) => 0.42 * u ** 1.5,
			[1100, 2800],
			0.013,
			() => 0.8,
		);
	}),
	wake: one(0.8, (x, sr, r) => {
		throat(x, sr, r, {
			dur: 0.7,
			f: (u) => 60 + 70 * u,
			a: (u) => 300 + 500 * u,
			g: 1,
			rough: 0.2,
			env: (u) => Math.min(1, u * 12) * (1 - u),
		});
	}),
	eat: one(0.7, (x, sr) => {
		clack(x, sr, 0, 1.2, 420, 1.6);
		thump(x, sr, 0, 0.8, 90, 0.14, 2);
		slide(x, sr, {
			at: 0.12,
			dur: 0.2,
			f: (u) => lerp(280, 90, u),
			gain: (u) => 1.1 * swell(0.3)(u),
			dirt: 1.8,
		});
	}),
	shatter: one(1.2, (x, sr, r) => {
		thump(x, sr, 0, 1, 120, 0.16, 2.4);
		ticks(
			x,
			sr,
			r,
			46,
			(u) => 0.75 * u ** 2.2,
			[900, 3200],
			0.03,
			(u) => 0.6 * (1 - u) ** 1.2,
		);
	}),
	/**
	 * A wrong letter: a damped skin, no pitch to clash with, lower than any key.
	 */
	fluff: one(0.18, (x, sr, r) => {
		ring(x, sr, 96, 1, 0.022);
		ring(x, sr, 171, 0.5, 0.014);
		hiss(x, sr, r, {
			dur: 0.045,
			f: () => 360,
			q: 0.9,
			gain: (u) => 1.1 * (1 - u),
		});
	}),
	creak: one(1.6, (x, sr, r) => {
		let t = 0;
		while (t < 1.5) {
			const u = t / 1.5;
			const g = 0.6 * swell(0.5, 0.7)(u) * r.range(0.6, 1);
			ring(x, sr, 146 * (1 + u * 0.12), g, 0.026, t);
			ring(x, sr, 311 * (1 + u * 0.12), g * 0.7, 0.016, t);
			t += 1 / (18 + 24 * Math.sin(u * 7) ** 2 + r.range(0, 6));
		}
	}),
	/** A book is shut, and it was a heavy one. */
	shut: one(2, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 0.2,
			f: (u) => lerp(1300, 400, u),
			q: 0.8,
			gain: (u) => 0.6 * u * u,
		});
		thump(x, sr, 0.19, 1.5, 50, 1.4, 2.6);
		hiss(x, sr, r, {
			at: 0.19,
			dur: 0.4,
			f: () => 380,
			q: 0.6,
			gain: (u) => 1.4 * (1 - u) ** 3,
		});
	}),
	/** Somebody has turned round. One long breath in. */
	turn: one(1.6, (x, sr, r) => {
		rush(x, sr, r, 0, 1.5, 240, 1100, 1.2, 0.85);
	}),
	/** It is a step nearer, or a step further. */
	nearer: one(1.5, (x, sr, r) => {
		skin(x, sr, r, {
			f: 41,
			tau: 0.32,
			stick: 0.2,
			stickHz: 300,
			dirt: 3,
			over: 0.7,
		});
		slide(x, sr, {
			dur: 1.2,
			f: (u) => lerp(92, 55, Math.min(1, u * 2)),
			gain: (u) => 0.5 * (1 - u) ** 2,
			dirt: 2.4,
		});
	}),
	further: one(1, (x, sr, r) => {
		rush(x, sr, r, 0, 0.9, 260, 1000, 0.9, 0.35);
	}),
	ink: one(0.1, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 0.06,
			f: () => 1500,
			q: 0.8,
			gain: (u) => (1 - u) ** 2,
		});
		ring(x, sr, 300, 0.3, 0.01);
	}),
};
/** What a word leaves on the keys until its thing has been met. */
export const GRAINS: Record<string, Draw> = {
	burning: one(0.14, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 0.12,
			f: (u) => lerp(900, 400, u),
			q: 0.8,
			gain: (u) => 0.5 * (1 - u),
		});
		ticks(
			x,
			sr,
			r,
			4,
			(u) => u * 0.08,
			[600, 2000],
			0.004,
			() => 1,
		);
	}),
	frozen: one(0.12, (x, sr, r) => {
		ticks(
			x,
			sr,
			r,
			3,
			(u) => u * 0.05,
			[1300, 2700],
			0.012,
			() => 1,
		);
	}),
	wet: one(0.14, (x, sr, r) => {
		bubble(x, sr, r, 0, r.range(380, 700), 1, 1.1);
	}),
	dry: one(0.09, (x, sr, r) => {
		for (let i = 0; i < 4; i++) {
			hiss(x, sr, r, {
				at: i * 0.016,
				dur: 0.012,
				f: () => 2000,
				q: 2,
				gain: (u) => (1 - u) * (1 - i * 0.2),
			});
		}
	}),
	enormous: one(0.3, (x, sr) => {
		thump(x, sr, 0, 1, 58, 0.26, 2.4);
	}),
	tiny: one(0.08, (x, sr, r) => {
		ring(x, sr, r.range(1700, 2100), 1, 0.012);
	}),
	loud: one(0.18, (x, sr, r) => {
		const v = hold(sr, 147, 0.16, [1, 1, 0.8, 0.6, 0.4], {
			a: 0.004,
			env: (t) => Math.exp(-t / 0.05),
		});
		add(x, drive(v, 2), 0, sr);
		hiss(x, sr, r, {
			dur: 0.05,
			f: () => 1200,
			q: 0.7,
			gain: (u) => 0.6 * (1 - u),
		});
	}),
	asleep: one(0.3, (x, sr, r) => {
		hiss(x, sr, r, {
			dur: 0.28,
			f: (u) => lerp(420, 240, u),
			q: 1.2,
			gain: swell(0.25),
		});
	}),
	kind: one(0.3, (x, sr) => {
		ring(x, sr, 220, 0.8, 0.06);
		ring(x, sr, 277, 0.6, 0.06);
	}),
	hungry: one(0.12, (x, sr, r) => {
		clack(x, sr, 0, 1, r.range(420, 520), 1.2);
		clack(x, sr, 0.045, 0.6, 400);
	}),
	iron: one(0.4, (x, sr, r) => {
		plate(x, sr, r, { f: 440, tau: 0.09, n: 6, rough: 0.2 });
	}),
	paper: one(0.13, (x, sr, r) => {
		crumple(x, sr, r, 7, 0.09, 0, 900, 2600);
	}),
};
