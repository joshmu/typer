// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Every sound has a name, and this makes it. Runs in a worker, or here if there
 * isn't one.
 */
import { BEASTS, DEEDS, DRONES, GRAINS, HEROES, MOVES } from "./bodies";
import { draw as theirs } from "./foley/foley";
import { gear } from "./gear";
import { HITS } from "./hits";
import { AIRS } from "./kits";
import { drawNote, INSTRUMENTS, type InstrumentName } from "./notes";
import { KITS } from "./perc";
import { drawRoom, ROOMS } from "./rooms";
import {
	type Buf,
	type Draw,
	heard,
	level,
	looped,
	Rng,
	type Sound,
	seedOf,
} from "./tools";
import {
	breathCatch,
	breathIn,
	breathOut,
	cadence,
	dot,
	floor,
	murmur,
	syllable,
} from "./voice";
/**
 * The rate everything is drawn at. The player's own card may run at another:
 * the browser sees to that.
 */
export const RATE = 48000;
type Kind = {
	draw: Draw;
	slow?: number;
	win?: number;
	to?: number;
	most?: number;
};
const out = (x: Buf | [Buf, Buf]): Buf[] => (Array.isArray(x) ? x : [x]);
/**
 * The mirror's own: it is struck, and then comes back from its end to its
 * beginning, and stops where it began.
 */
const there =
	(d: Draw): Draw =>
	(sr, rng) => {
		const [l, r] = d(sr, rng) as [Buf, Buf];
		const cut = Math.floor(sr * 0.42);
		const n = Math.min(l.length, Math.floor(sr * 1.5));
		return [l, r].map((x) => {
			const y = new Float32Array(cut + n) as Buf;
			for (let i = 0; i < cut; i++) {
				y[i] = x[i] * Math.min(1, (cut - i) / (sr * 0.2));
			}
			for (let i = 0; i < n; i++) {
				y[cut + i] += x[n - 1 - i] * 0.8 * Math.min(1, i / (sr * 0.05));
			}
			return y;
		}) as [Buf, Buf];
	};
/**
 * The old sounds and the drums were drawn dark, for a mixer that opened
 * everything. The mixer leaves things alone now, so it is done here: 5 dB from
 * 1700 Hz up.
 */
function lift(ch: Buf[], sr: number): Buf[] {
	const A = 10 ** (5 / 40);
	const w = (2 * Math.PI * 1700) / sr;
	const c = Math.cos(w);
	const al = (Math.sin(w) / 2) * Math.SQRT2;
	const q = 2 * Math.sqrt(A) * al;
	const a0 = A + 1 - (A - 1) * c + q;
	const b0 = (A * (A + 1 + (A - 1) * c + q)) / a0;
	const b1 = (-2 * A * (A - 1 + (A + 1) * c)) / a0;
	const b2 = (A * (A + 1 + (A - 1) * c - q)) / a0;
	const a1 = (2 * (A - 1 - (A + 1) * c)) / a0;
	const a2 = (A + 1 - (A - 1) * c - q) / a0;
	for (const x of ch) {
		let x1 = 0;
		let x2 = 0;
		let y1 = 0;
		let y2 = 0;
		for (let i = 0; i < x.length; i++) {
			const v = x[i];
			const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
			x2 = x1;
			x1 = v;
			y2 = y1;
			y1 = y;
			x[i] = y;
		}
	}
	return ch;
}
/**
 * Names: `f|key field left|3|all` is one of `foley/`'s, by name, which and what
 * part. `note wire 60`, `kit field low 1`, `air field`, `room field`, `hit
 * iron`, `beast demon`, `move slab 0`, `loop air`, `hero toll 2`, `deed eat`,
 * `grain wet 1`, `end 45 3 1 3-2` (home, how near, which, the two steps down),
 * `dot 2`, `say 3`, `breath in`.
 */
export function make(name: string): Sound {
	if (name.startsWith("f|")) {
		const [, n, v, part] = name.split("|");
		const x = theirs(n, Number(v), part as "all");
		return part === "all"
			? { ...x, lv: Math.sqrt(heard(x.ch as Buf[], x.rate, 0.1)) }
			: x;
	}
	const [kind, a, b, c, d, w] = name.split(" ");
	const rng = new Rng(seedOf(name));
	let k: Kind;
	switch (kind) {
		case "note": {
			const n = drawNote(a as InstrumentName, Number(b));
			k = { draw: n.draw, slow: n.slow, win: 0.06 };
			break;
		}
		case "kit":
			k = {
				draw: KITS[a][b as "low"],
				win: b === "big" ? 0.2 : 0.06,
				most: b === "low" || b === "big" ? 0.5 : 0.6,
			};
			break;
		case "gear":
			k = {
				draw: gear(a, b),
				win: b === "boom" || b === "drop" ? 0.16 : b === "fall" ? 0.4 : 0.08,
				most: 0.75,
				slow: b === "drop" ? 4 : 1,
			};
			break;
		case "air": {
			const ch = level(
				lift(out(AIRS[a](24000, rng)), 24000),
				24000,
				3,
				0.05,
				0.6,
			);
			return { ch, rate: 24000 };
		}
		case "room":
			return { ch: out(drawRoom(a)(RATE, rng)), rate: RATE };
		case "hit":
			k = {
				draw: b === "back" ? there(HITS[a]) : HITS[a],
				slow: 2,
				win: 0.4,
				to: 0.34,
				most: 0.8,
			};
			break;
		case "beast":
			k = { draw: BEASTS[a], slow: 2, win: 0.2, to: 0.18 };
			break;
		case "move":
			k = { draw: MOVES[a], win: 0.12 };
			break;
		case "loop":
			if (a === "floor") {
				return {
					ch: level(
						out(floor(24000, rng)).map((y) => looped(y, 24000, 1.4)),
						24000,
						1,
						0.1,
						0.8,
					),
					rate: 24000,
				};
			}
			{
				const s = 24000;
				const x = out(DRONES[a](s, rng)).map((y) => looped(y, s, 0.4));
				return { ch: level(x, s, 1, 0.1, 0.8), rate: s };
			}
		case "hero":
			k = { draw: HEROES[a], win: 0.1 };
			break;
		case "grain":
			k = { draw: GRAINS[a], win: 0.06 };
			break;
		case "end":
			{
				const [x, y] = (d ?? "3-2").split("-").map(Number);
				k = {
					draw: cadence(
						Number(a),
						Number(b),
						Number(c),
						x,
						y,
						w === "reader" ? "reader" : "page",
					),
					win: 0.3,
				};
			}
			break;
		case "dot":
			k = { draw: dot(Number(a)), slow: 2, win: 0.06 };
			break;
		case "say":
			k = { draw: syllable(Number(a)), win: 0.2 };
			break;
		case "talk":
			k = { draw: murmur(Number(a)), slow: 2, win: 0.2 };
			break;
		case "breath":
			k = {
				draw: { in: breathIn, out: breathOut, catch: breathCatch }[a as "in"],
				slow: 2,
				win: 0.4,
			};
			break;
		default:
			k = { draw: DEEDS[a], win: 0.12 };
	}
	const sr = RATE / (k.slow ?? 1);
	const x = out(k.draw(sr, rng));
	return {
		ch: level(
			ended(
				kind === "note" || kind === "talk" || kind === "gear" ? x : lift(x, sr),
				sr,
			),
			sr,
			k.win,
			k.to,
			k.most,
		),
		rate: sr,
	};
}
/**
 * Cut where nothing is left of it: a voice that says nothing still takes a
 * place.
 */
function ended(ch: Buf[], sr: number): Buf[] {
	let end = 0;
	for (const c of ch) {
		let pk = 0;
		for (const v of c) {
			pk = Math.max(pk, Math.abs(v));
		}
		for (let i = c.length - 1; i > end; i--) {
			if (Math.abs(c[i]) > pk * 0.003) {
				end = i;
				break;
			}
		}
	}
	end = Math.min(ch[0].length, end + 200);
	const f = Math.min(Math.floor(sr * 0.03), end >> 2);
	return ch.map((c) => {
		const y = c.slice(0, end) as Buf;
		for (let i = 0; i < f; i++) {
			y[end - 1 - i] *= i / f;
		}
		return y;
	});
}
/**
 * How loud a sound is, every 40 ms, so the engine knows which of its voices
 * nobody would miss.
 */
export function outline(s: Sound): Float32Array {
	const w = Math.floor(s.rate * 0.04);
	const n = Math.ceil(s.ch[0].length / w);
	const e = new Float32Array(n);
	for (let i = 0; i < n; i++) {
		let x = 0;
		for (let j = i * w; j < Math.min(s.ch[0].length, (i + 1) * w); j++) {
			x += s.ch[0][j] ** 2;
		}
		e[i] = Math.sqrt(x / w);
	}
	return e;
}
/** All that can be asked for without a number in it, for the checks. */
export const NAMES = {
	kits: Object.keys(KITS),
	airs: Object.keys(AIRS),
	rooms: Object.keys(ROOMS),
	hits: Object.keys(HITS),
	beasts: Object.keys(BEASTS),
	moves: Object.keys(MOVES),
	heroes: Object.keys(HEROES),
	deeds: Object.keys(DEEDS),
	grains: Object.keys(GRAINS),
	instruments: Object.keys(INSTRUMENTS),
};
