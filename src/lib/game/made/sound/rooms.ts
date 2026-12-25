// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Where it stands: nine rooms, drawn as what a clap would leave behind. Low
 * sounds, voices and hisses die at their own rates, because walls of paper,
 * iron and snow keep different things. The first walls that answer have a side.
 */
import {
	type Buf,
	blank,
	type Draw,
	highpass,
	Rng,
	reversed,
	ring,
	TAU,
} from "./tools";
export interface Room {
	/** Seconds until 60 dB down: under 250 Hz, to 1 kHz, to 4 kHz, above. */
	dies: readonly [number, number, number, number];
	/** How much of each there is to begin with. */
	has: readonly [number, number, number, number];
	/** Seconds before anything but the first walls. */
	late: number;
	/** How it gathers: 0 at once, or this many seconds. */
	gathers?: number;
	/** The walls that answer first: when in ms, how strongly, from which side. */
	first: readonly (readonly [ms: number, g: number, side: number])[];
	/** What the walls themselves ring with. */
	tone?: readonly (readonly [hz: number, g: number, s: number])[];
	back?: true;
}
export const ROOMS: Record<string, Room> = {
	/**
	 * Open ground at night. A pylon answers, then the side of a house, and the
	 * rest goes away over the grass.
	 */
	field: {
		dies: [1.3, 0.8, 0.45, 0.2],
		has: [1, 0.8, 0.5, 0.2],
		late: 0.05,
		gathers: 0.05,
		first: [
			[23, 0.5, 0.5],
			[71, 0.62, 0.8],
			[139, 0.5, -0.8],
			[223, 0.22, 0.5],
		],
	},
	/** As high as a church, and everything in it is paper. */
	library: {
		dies: [3.6, 3.2, 1.7, 0.5],
		has: [0.8, 1, 0.75, 0.3],
		late: 0.03,
		gathers: 0.06,
		first: [
			[17, 0.5, -0.6],
			[29, 0.45, 0.7],
			[43, 0.4, -0.3],
			[61, 0.36, 0.5],
			[83, 0.3, -0.8],
		],
	},
	/** Between hulls: hard, and never the same wall twice. */
	harbour: {
		dies: [2.6, 1.9, 1.3, 0.8],
		has: [1, 1, 0.9, 0.5],
		late: 0.06,
		gathers: 0.05,
		first: [
			[31, 0.9, -0.9],
			[67, 0.8, 0.9],
			[113, 0.66, -0.7],
			[181, 0.5, 0.8],
			[263, 0.3, -0.6],
		],
		tone: [
			[93, 0.5, 0.7],
			[137, 0.35, 0.5],
			[211, 0.2, 0.4],
		],
	},
	/**
	 * It answers: a quarter of a second for the near wall, twice that for the far
	 * one, and only then the valley.
	 */
	valley: {
		dies: [3.8, 2.8, 1.3, 0.3],
		has: [0.9, 1, 0.5, 0.1],
		late: 0.2,
		gathers: 0.25,
		first: [
			[243, 0.9, -0.8],
			[527, 0.6, 0.85],
			[811, 0.3, -0.4],
		],
	},
	/** Under a blanket. */
	nursery: {
		dies: [0.4, 0.26, 0.12, 0.06],
		has: [1, 0.8, 0.3, 0.05],
		late: 0.004,
		first: [
			[4, 0.6, -0.4],
			[7, 0.5, 0.4],
			[13, 0.3, 0],
		],
	},
	/** Canvas and boards: what is said comes back flat, several times. */
	circus: {
		dies: [1.5, 1.2, 0.8, 0.45],
		has: [0.9, 1, 0.8, 0.4],
		late: 0.012,
		first: [13, 40, 67, 94, 121, 148, 175].map(
			(ms, i) => [ms, 0.62 * 0.74 ** i, i % 2 ? 0.8 : -0.8] as const,
		),
		tone: [
			[87, 0.4, 0.4],
			[206, 0.3, 0.25],
		],
	},
	/** Snow. Nothing comes back at all. */
	winter: {
		dies: [0.07, 0.04, 0.02, 0.02],
		has: [1, 0.4, 0.1, 0],
		late: 0,
		first: [],
	},
	/** It comes before what it is the echo of. */
	mirror: {
		dies: [1.1, 1.1, 1, 0.8],
		has: [0.7, 1, 0.8, 0.4],
		late: 0.002,
		first: [
			[9, 0.3, -0.9],
			[14, 0.3, 0.9],
		],
		back: true,
	},
	/** No walls. A floor, very far down. */
	last: {
		dies: [6.5, 3.6, 0.9, 0.2],
		has: [1, 0.8, 0.4, 0.05],
		late: 0.09,
		gathers: 0.2,
		first: [
			[53, 0.35, 0],
			[331, 0.28, 0.6],
		],
	},
};
export const lastsOf = (id: string) => {
	const o = ROOMS[id] ?? ROOMS.field;
	return Math.max(0.09, o.late + (o.gathers ?? 0) + Math.max(...o.dies) * 0.72);
};
export function drawRoom(id: string): Draw {
	const o = ROOMS[id] ?? ROOMS.field;
	const s = lastsOf(id);
	return (sr, rng) => {
		const low = new Rng(rng.int(1e9));
		const deep = blank(sr, s);
		for (let i = 0; i < deep.length; i++) {
			deep[i] = low.next() * 2 - 1;
		}
		const side = (which: -1 | 1): Buf => {
			const r = new Rng(rng.int(1e9));
			const x = blank(sr, s);
			const from = Math.floor(o.late * sr);
			const up = Math.max(1, (o.gathers ?? 0.004) * sr);
			const k = [250, 1000, 4000].map((f) => 1 - Math.exp((-TAU * f) / sr));
			let a = 0;
			let b = 0;
			let c = 0;
			let a2 = 0;
			let b2 = 0;
			const fall = o.dies.map((d) => Math.exp(-6.9 / (d * sr)));
			const g = [...o.has];
			for (let i = from; i < x.length; i++) {
				const n = r.next() * 2 - 1;
				/* the lowest is nearly the same on both sides, as in any room */
				const m = deep[i] * 0.8 + n * 0.45;
				a += (m - a) * k[0];
				a2 += (a - a2) * k[0];
				b += (n - b) * k[1];
				b2 += (b - b2) * k[0];
				c += (n - c) * k[2];
				const v =
					a2 * 5 * g[0] +
					(b - b2) * 1.8 * g[1] +
					(c - b) * g[2] +
					(n - c) * 0.8 * g[3];
				for (let j = 0; j < 4; j++) {
					g[j] *= fall[j];
				}
				x[i] =
					v *
					Math.min(1, (i - from) / up) *
					Math.min(1, (x.length - i) / (sr * 0.05));
			}
			let e = 0;
			for (const v of x) {
				e += v * v;
			}
			const q = 1 / Math.sqrt(e || 1);
			for (let i = 0; i < x.length; i++) {
				x[i] *= q;
			}
			for (const [ms, g0, p] of o.first) {
				const near = Math.max(0.12, 0.5 + 0.5 * p * which);
				/* the further ear gets it later, and duller */
				const at = Math.floor(
					((ms + (p * which < 0 ? 0.5 * Math.abs(p) : 0)) / 1000) * sr,
				);
				const soft = 7 + ms / 14 + (p * which < 0 ? 5 : 0);
				let y = 0;
				for (let i = 0; i < 160 && at + i < x.length; i++) {
					y +=
						((i < 2 ? 1 : 0.24 * (r.next() * 2 - 1) * Math.exp(-i / 40)) - y) /
						soft;
					x[at + i] += g0 * near * y * 3.2;
				}
			}
			for (const [f, g0, d] of o.tone ?? []) {
				ring(x, sr, f * r.range(0.995, 1.005), g0 * 0.01, d / 3, o.late * 0.5);
			}
			highpass(x, sr, 95);
			return o.back ? reversed(x) : x;
		};
		return [side(-1), side(1)];
	};
}
