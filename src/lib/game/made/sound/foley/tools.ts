// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The bench every sound is made on. Pure: no AudioContext, no clock, no
 * Math.random, so a worker can do all of it.
 */
import { clamp, lerp, Rng } from "./outside";

export { clamp, lerp, Rng };
export const TAU = Math.PI * 2;
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export type Buf = Float32Array<ArrayBuffer>;
/** One finished sound, one or two channels. */
export interface Sound {
	ch: Buf[];
	rate: number;
}
/** What a drawing function gets: the rate to draw at, and dice of its own. */
export type Draw = (sr: number, rng: Rng) => Buf | [Buf, Buf];
type Curve = (u: number) => number;

export const blank = (sr: number, s: number): Buf =>
	new Float32Array(Math.floor(sr * s));
/** Up over the first part, then away. */
export const swell =
	(up: number, p = 1): Curve =>
	(u) =>
		u < up ? u / up : ((1 - u) / (1 - up)) ** p;
/** A struck, dying sine, by recursion: two multiplies a sample. */
export function ring(
	out: Buf,
	sr: number,
	f: number,
	amp: number,
	tau: number,
	at = 0,
) {
	if (f > sr * 0.42 || f < 12) {
		return;
	}
	const r = Math.exp(-1 / (tau * sr));
	const c = 2 * r * Math.cos((TAU * f) / sr);
	const r2 = r * r;
	const from = Math.floor(at * sr);
	const n = Math.min(out.length, from + Math.ceil(tau * sr * 7));
	let y1 = 0;
	let y2 = (-amp * Math.sin((TAU * f) / sr)) / r;
	for (let i = from; i < n; i++) {
		const y = c * y1 - r2 * y2;
		y2 = y1;
		y1 = y;
		out[i] += y;
	}
}
/**
 * Noise through a filter whose middle can move. `f` and `gain` are read every
 * 32 samples, `u` runs 0 to 1.
 */
export function hiss(
	out: Buf,
	sr: number,
	rng: Rng,
	o: {
		at?: number;
		dur: number;
		f: Curve;
		q?: number;
		gain: Curve;
		mode?: "bp" | "lp" | "hp";
	},
) {
	const from = Math.floor((o.at ?? 0) * sr);
	const n = Math.min(out.length - from, Math.floor(o.dur * sr));
	const damp = 1 / (o.q ?? 1.2);
	let lo = 0;
	let bd = 0;
	let g = o.gain(0);
	let gTo = 0;
	let k = 0;
	for (let i = 0; i < n; i++) {
		if (i % 32 === 0) {
			const u = i / n;
			k = 2 * Math.sin((Math.PI * clamp(o.f(u), 20, sr / 7)) / sr);
			gTo = o.gain(u);
		}
		g += (gTo - g) * 0.03;
		const hp = rng.next() * 2 - 1 - lo - damp * bd;
		bd += k * hp;
		lo += k * bd;
		out[from + i] +=
			(o.mode === "lp" ? lo : o.mode === "hp" ? hp : bd * damp) * g;
	}
}
/**
 * A sine whose pitch moves. `dirt` gives it overtones, so that a small speaker
 * has something to play.
 */
export function slide(
	out: Buf,
	sr: number,
	o: { at?: number; dur: number; f: Curve; gain: Curve; dirt?: number },
) {
	const from = Math.floor((o.at ?? 0) * sr);
	const n = Math.min(out.length - from, Math.floor(o.dur * sr));
	let ph = 0;
	let inc = 0;
	let g = o.gain(0);
	let gTo = 0;
	const top = o.dirt ? 1 / Math.tanh(o.dirt) : 1;
	for (let i = 0; i < n; i++) {
		if (i % 24 === 0) {
			const u = i / n;
			inc = (TAU * o.f(u)) / sr;
			gTo = o.gain(u) * (n - i < 48 ? 0 : 1);
		}
		g += (gTo - g) * 0.06;
		ph += inc;
		const s = Math.sin(ph);
		out[from + i] += (o.dirt ? Math.tanh(s * o.dirt) * top : s) * g;
	}
}
/**
 * A held note read from one drawn cycle, with a second copy a hair out of tune.
 */
export function hold(
	sr: number,
	f: number,
	dur: number,
	harm: number[],
	o: {
		a: number;
		env?: Curve;
		vib?: number;
		spread?: number;
		bright?: number;
		bend?: Curve;
	},
): Buf {
	const N = 2048;
	const table = new Float32Array(N + 1);
	harm.forEach((h, k) => {
		if (h && f * (k + 1) < Math.min(sr * 0.45, o.bright ?? 9000)) {
			for (let i = 0; i <= N; i++) {
				table[i] += h * Math.sin((TAU * (k + 1) * i) / N + k * 0.7);
			}
		}
	});
	const out = blank(sr, dur);
	let p = 0;
	let q = 0.37;
	let v = 1;
	let e = 0;
	let eTo = 0;
	const inc = f / sr;
	const sp = 1 + (o.spread ?? 0.0012);
	const read = (x: number) => {
		const y = x * N;
		const i = y | 0;
		return table[i] + (table[i + 1] - table[i]) * (y - i);
	};
	for (let i = 0; i < out.length; i++) {
		if (i % 32 === 0) {
			const t = i / sr;
			v =
				(1 +
					(o.vib ?? 0) *
						clamp((t - 0.18) * 3, 0, 1) *
						Math.sin(TAU * 5.1 * t)) *
				(o.bend ? o.bend(t) : 1);
			eTo =
				Math.min(1, t / o.a) *
				(o.env ? o.env(t) : 1) *
				clamp((dur - t) / 0.05, 0, 1);
		}
		e += (eTo - e) * (o.a < 0.01 ? 0.2 : 0.03);
		p += inc * v;
		p -= p | 0;
		q += inc * v * sp;
		q -= q | 0;
		out[i] = (read(p) + read(q)) * 0.5 * e;
	}
	return out;
}
/** A plucked string: a burst of noise going round a loop that softens it. */
export function string(
	sr: number,
	f: number,
	dur: number,
	rng: Rng,
	o: { soft: number; ring: number; buzz?: number },
): Buf {
	const n = Math.floor(dur * sr);
	const out = new Float32Array(n);
	const len = sr / f - 0.5;
	const L = Math.floor(len);
	const fr = len - L;
	const loop = new Float32Array(L + 1);
	let s = 0;
	for (let i = 0; i <= L; i++) {
		s += (rng.next() * 2 - 1 - s) * o.soft;
		loop[i] = s;
	}
	const mean = loop.reduce((a, b) => a + b, 0) / loop.length;
	let top = 0;
	for (let i = 0; i <= L; i++) {
		loop[i] -= mean;
		top = Math.max(top, Math.abs(loop[i]));
	}
	for (let i = 0; i <= L; i++) {
		loop[i] /= top;
	}
	const g = 0.001 ** (1 / (f * o.ring));
	let i0 = 0;
	let last = 0;
	const bz = o.buzz ?? 0;
	for (let i = 0; i < n; i++) {
		const a = loop[i0];
		const b = loop[(i0 + 1) % (L + 1)];
		let y = a * (1 - fr) + b * fr;
		if (bz && y > 1 - bz) {
			y = 1 - bz + (y - 1 + bz) * 0.2;
		}
		const z = (y + last) * 0.5 * g;
		last = y;
		loop[i0] = z;
		out[i] = y;
		i0 = (i0 + 1) % (L + 1);
	}
	return out;
}

// ---- things that are hit
/**
 * A skin over a barrel: the pitch falls as it is let go, the overtones of a
 * skin are not a scale, and the stick is heard first.
 */
export function skin(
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
	const dur = o.tau * 5;
	slide(x, sr, {
		at,
		dur,
		f: (u) => o.f * (1 + (o.drop ?? 0.6) * Math.exp(-u * 16)),
		gain: (u) => g * Math.exp(-5 * u),
		dirt: o.dirt ?? 1.4,
	});
	const v = (o.over ?? 1) * g;
	for (const [r, a, t] of [
		[1.59, 0.34, 0.5],
		[2.14, 0.24, 0.36],
		[2.65, 0.17, 0.26],
		[3.16, 0.1, 0.2],
	] as const) {
		ring(x, sr, o.f * r * rng.range(0.985, 1.015), a * v, o.tau * t, at);
	}
	const st = o.stick ?? 0.5;
	if (st) {
		hiss(x, sr, rng, {
			at,
			dur: 0.02,
			f: () => o.stickHz ?? 1500,
			q: 0.8,
			gain: (u) => st * g * (1 - u) ** 2,
		});
	}
}
/** Dry wood or bone. */
export function clack(x: Buf, sr: number, at: number, g = 1, f = 900, tau = 1) {
	ring(x, sr, f, g, 0.014 * tau, at);
	ring(x, sr, f * 1.72, g * 0.6, 0.009 * tau, at);
	ring(x, sr, f * 0.46, g * 0.5, 0.02 * tau, at);
}
/** A blow with weight in it. */
export function thump(
	x: Buf,
	sr: number,
	at: number,
	g = 1,
	f = 90,
	dur = 0.34,
	dirt = 1.6,
) {
	slide(x, sr, {
		at,
		dur,
		f: (u) => f * (0.55 + 0.95 * Math.exp(-u * 9)),
		gain: (u) => g * Math.exp(-4.5 * u) * (1 - u),
		dirt,
	});
}
/** A sheet or bar of metal. `rough` moves its overtones away from a bell's. */
export function plate(
	x: Buf,
	sr: number,
	rng: Rng,
	o: {
		at?: number;
		f: number;
		g?: number;
		tau: number;
		n?: number;
		rough?: number;
		bright?: number;
	},
) {
	const g = o.g ?? 1;
	const n = o.n ?? 9;
	for (let k = 0; k < n; k++) {
		const r =
			[1, 1.51, 2.13, 2.97, 3.61, 4.18, 5.4, 6.31, 7.7, 9.2, 10.9, 12.3][
				k % 12
			] *
			(1 + (o.rough ?? 0) * rng.range(-0.12, 0.12));
		ring(
			x,
			sr,
			o.f * r,
			g * (o.bright ?? 0.72) ** k * rng.range(0.7, 1),
			o.tau / (1 + k * 0.28),
			o.at ?? 0,
		);
	}
}
export function ticks(
	x: Buf,
	sr: number,
	rng: Rng,
	n: number,
	when: Curve,
	f: [number, number],
	tau: number,
	g: Curve,
) {
	for (let i = 0; i < n; i++) {
		const u = i / n;
		ring(
			x,
			sr,
			rng.range(f[0], f[1]),
			g(u) * rng.range(0.35, 1),
			tau * rng.range(0.6, 1.5),
			when(u) + rng.range(0, 0.012),
		);
	}
}
export function bubble(
	x: Buf,
	sr: number,
	rng: Rng,
	at: number,
	f: number,
	g: number,
	rise = 0.8,
) {
	slide(x, sr, {
		at,
		dur: rng.range(0.05, 0.11),
		f: (u) => f * (1 + rise * u * u),
		gain: (u) => g * Math.exp(-4 * u) * (1 - u),
	});
}
export function crumple(
	x: Buf,
	sr: number,
	rng: Rng,
	n: number,
	dur: number,
	at = 0,
	f0 = 1100,
	f1 = 3400,
) {
	for (let i = 0; i < n; i++) {
		const t = at + dur * (i / n) * rng.range(0.85, 1.15);
		const f = rng.range(f0, f1);
		const g = rng.range(0.15, 1) ** 2;
		hiss(x, sr, rng, {
			at: t,
			dur: rng.range(0.008, 0.035),
			f: () => f,
			q: 1.1,
			gain: (u) => g * (1 - u),
		});
	}
}
export function flames(
	x: Buf,
	sr: number,
	rng: Rng,
	dur: number,
	at = 0,
	g = 1,
) {
	let w = 0.6;
	let to = 0.6;
	hiss(x, sr, rng, {
		at,
		dur,
		f: (u) => lerp(260, 950, Math.min(1, u * 5)) * (0.9 + w * 0.3),
		q: 0.8,
		gain: (u) => {
			if (rng.next() < 0.06) {
				to = rng.range(0.25, 1);
			}
			w += (to - w) * 0.05;
			return g * 0.8 * w * swell(0.08, 1.4)(u);
		},
	});
	for (let t = 0.03; t < dur * 0.92; t += -Math.log(1 - rng.next()) * 0.034) {
		ring(
			x,
			sr,
			rng.range(500, 2300),
			g * 0.75 * rng.next() ** 2.5 * (1 - (t / dur) * 0.6),
			rng.range(0.002, 0.007),
			at + t,
		);
	}
}

// ---- things done to a whole sound
export function lowpass(x: Buf, sr: number, f: number | Curve, poles = 1): Buf {
	for (let p = 0; p < poles; p++) {
		let y = 0;
		let k = 0;
		for (let i = 0; i < x.length; i++) {
			if (i % 64 === 0) {
				k =
					1 -
					Math.exp((-TAU * (typeof f === "number" ? f : f(i / x.length))) / sr);
			}
			y += (x[i] - y) * k;
			x[i] = y;
		}
	}
	return x;
}
export function highpass(x: Buf, sr: number, f: number): Buf {
	let y = 0;
	const k = 1 - Math.exp((-TAU * f) / sr);
	for (let i = 0; i < x.length; i++) {
		y += (x[i] - y) * k;
		x[i] -= y;
	}
	return x;
}
/** Overtones and thickness, without getting louder. */
export function drive(x: Buf, k: number): Buf {
	let top = 1e-9;
	for (const v of x) {
		top = Math.max(top, Math.abs(v));
	}
	const n = 1 / Math.tanh(k);
	for (let i = 0; i < x.length; i++) {
		x[i] = Math.tanh((x[i] / top) * k) * n * top;
	}
	return x;
}
export function reversed(x: Buf): Buf {
	return x.slice().reverse() as Buf;
}
export function add(to: Buf, x: Buf, at = 0, sr = 1, g = 1): Buf {
	const o = Math.floor(at * sr);
	for (let i = 0; i < x.length && i + o < to.length; i++) {
		if (i + o >= 0) {
			to[i + o] += x[i] * g;
		}
	}
	return to;
}
export function shaped(x: Buf, env: Curve): Buf {
	for (let i = 0; i < x.length; i++) {
		x[i] *= env(i / x.length);
	}
	return x;
}
/** Make the end run into the beginning. */
export function looped(x: Buf, sr: number, over = 0.8): Buf {
	const m = Math.floor(sr * over);
	const n = x.length - m;
	const y = x.slice(0, n) as Buf;
	for (let i = 0; i < m; i++) {
		const u = i / m;
		y[i] = x[i] * Math.sqrt(u) + x[n + i] * Math.sqrt(1 - u);
	}
	return y;
}

let paper = new Float64Array(0);
const desk = (n: number) => {
	if (paper.length < n) {
		paper = new Float64Array(Math.ceil(n * 1.3));
	}
	return paper.subarray(0, n).fill(0);
};
/**
 * The strongest `win` seconds of a sound as the ear weighs it (ITU-R BS.1770's
 * two filters), as a mean square.
 */
export function heard(ch: Buf[], sr: number, win: number): number {
	const w = Math.max(1, Math.floor(sr * win));
	const all = desk(ch[0].length);
	for (const c of ch) {
		const K = Math.tan((Math.PI * 1681.97) / sr);
		const Vh = 10 ** (3.99984 / 20);
		const Vb = Vh ** 0.49966;
		const Q = 0.70718;
		const a0 = 1 + K / Q + K * K;
		const b0 = (Vh + (Vb * K) / Q + K * K) / a0;
		const b1 = (2 * (K * K - Vh)) / a0;
		const b2 = (Vh - (Vb * K) / Q + K * K) / a0;
		const a1 = (2 * (K * K - 1)) / a0;
		const a2 = (1 - K / Q + K * K) / a0;
		const L = Math.tan((Math.PI * 38.135) / sr);
		const P = 0.50033;
		const d = 1 + L / P + L * L;
		const c1 = (2 * (L * L - 1)) / d;
		const c2 = (1 - L / P + L * L) / d;
		let x1 = 0;
		let x2 = 0;
		let y1 = 0;
		let y2 = 0;
		let z1 = 0;
		let z2 = 0;
		for (let i = 0; i < c.length; i++) {
			const x = c[i];
			const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
			const z = y - 2 * y1 + y2 - c1 * z1 - c2 * z2;
			x2 = x1;
			x1 = x;
			y2 = y1;
			y1 = y;
			z2 = z1;
			z1 = z;
			all[i] += z * z;
		}
	}
	let s = 0;
	let top = 0;
	for (let i = 0; i < all.length; i++) {
		s += all[i];
		if (i >= w) {
			s -= all[i - w];
		}
		if (s > top) {
			top = s;
		}
	}
	return top / w;
}
/**
 * Hold the peaks under `most` by looking ahead, which only a sound that is
 * finished allows: nothing is late and nothing is bent.
 */
function limit(ch: Buf[], sr: number, most: number) {
	const n = ch[0].length;
	const B = Math.max(8, Math.floor(sr * 0.0015));
	const m = Math.ceil(n / B);
	const need = new Float32Array(m + 2).fill(1);
	for (let k = 0; k < m; k++) {
		let pk = 0;
		for (const c of ch) {
			for (let i = k * B; i < Math.min(n, (k + 1) * B); i++) {
				pk = Math.max(pk, Math.abs(c[i]));
			}
		}
		need[k] = pk > most ? most / pk : 1;
	}
	const g = new Float32Array(m + 2);
	let up = 1;
	const back = 1 - Math.exp(-0.0015 / 0.05);
	for (let k = 0; k < m + 2; k++) {
		const w = Math.min(
			need[Math.max(0, k - 1)],
			need[Math.min(m + 1, k)],
			need[Math.min(m + 1, k + 1)],
		);
		up = Math.min(w, up + (1 - up) * back);
		g[k] = up;
	}
	for (const c of ch) {
		for (let i = 0; i < n; i++) {
			const x = i / B;
			const k = x | 0;
			c[i] *= g[k] + (g[k + 1] - g[k]) * (x - k);
		}
	}
}
/**
 * Make every sound equally strong to the ear, so a gain in the score means the
 * same thing for all of them, with no peak over `most`.
 */
export function level(
	ch: Buf[],
	sr: number,
	win = 0.1,
	to = 0.14,
	most = 0.8,
): Buf[] {
	for (let round = 0; round < 4; round++) {
		const g = to / Math.sqrt(heard(ch, sr, win) || 1);
		if (round && g < 1.03) {
			break;
		}
		for (const c of ch) {
			for (let i = 0; i < c.length; i++) {
				c[i] *= g;
			}
		}
		limit(ch, sr, most);
	}
	for (const x of ch) {
		const f = Math.min(x.length, Math.floor(sr * 0.012));
		for (let i = 0; i < f; i++) {
			x[x.length - 1 - i] *= i / f;
		}
		for (let i = 0; i < 16; i++) {
			x[i] *= i / 16;
		}
	}
	return ch;
}
export const seedOf = (s: string) => {
	let h = 7;
	for (const c of s) {
		h = (Math.imul(h, 33) + c.charCodeAt(0)) | 0;
	}
	return h >>> 0;
};
/**
 * Two different sides of the same thing: drawn twice with other dice, the
 * middle kept.
 */
export function wide(
	draw: (sr: number, rng: Rng) => Buf,
	sr: number,
	rng: Rng,
	apart = 0.5,
): [Buf, Buf] {
	const a = draw(sr, new Rng(rng.int(1e9)));
	const b = draw(sr, new Rng(rng.int(1e9)));
	const l = new Float32Array(a.length);
	const r = new Float32Array(a.length);
	for (let i = 0; i < a.length; i++) {
		const m = (a[i] + b[i]) * 0.5;
		const s = (a[i] - b[i]) * apart;
		l[i] = m + s;
		r[i] = m - s;
	}
	return [l, r];
}
