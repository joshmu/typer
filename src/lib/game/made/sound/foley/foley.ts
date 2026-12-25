// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Everything that is heard and isn't music: `draw(name, variant, part)`. See
 * `../score2/SEAM.md` for the names, `LIST.md` for what there is. Pure, and
 * made for a worker.
 */
import { PAGES, type Page } from "./book";
import { LEVELS } from "./levels";
import { Bench, TAU } from "./matter";
import { type Buf, heard, looped, Rng, type Sound, seedOf } from "./tools";
import "./road";
import "./steps";
import "./words";
import "./beasts";
import "./airs";
import "./travel";
import "./small";
export interface Entry {
	name: string;
	variants: number;
	seconds: number;
	loud: number;
	/** dB to play a drawn sound at, so that it is as loud as `loud` says. */
	gain: number;
	/** Which of the player's own knobs it is on. */
	bus: "keys" | "air" | "world";
	deep?: true;
	loop?: true;
	every?: [number, number];
	hit?: number;
	what: string;
}
/**
 * How strong a sound comes out for its peak to be near 0.85, where nobody has
 * measured yet.
 */
const PLAIN = 0.2;
export const KEY = LEVELS["key field left"]?.to ?? PLAIN;
const r1 = (x: number) => Math.round(x * 10) / 10;
export const LIST: Entry[] = [...PAGES].map(([name, p]) => ({
	name,
	variants: p.n,
	seconds: p.loop ? p.s : (LEVELS[name]?.s ?? p.s),
	loud: p.want,
	gain: r1(p.want - 20 * Math.log10((LEVELS[name]?.to ?? PLAIN) / KEY)),
	bus: /^key |^hand | grip$/.test(name)
		? ("keys" as const)
		: name.startsWith("air ")
			? ("air" as const)
			: ("world" as const),
	...(p.deep && { deep: true as const }),
	...(p.loop && { loop: true as const }),
	...(p.every && { every: p.every }),
	...(p.hit && { hit: p.hit }),
	what: p.what,
}));

/**
 * Four poles either way, so that the two parts are one sound again when both
 * are played.
 */
function under(x: Float32Array, sr: number, f: number): Buf {
	const y = x as Buf;
	const w = Math.tan((Math.PI * f) / sr);
	const k = Math.SQRT2;
	const a = 1 / (1 + w * (w + k));
	for (let p = 0; p < 2; p++) {
		let z1 = 0;
		let z2 = 0;
		for (let i = 0; i < y.length; i++) {
			const v3 = y[i] - z2;
			const v1 = a * (z1 + w * v3);
			const v2 = z2 + w * v1;
			z1 = 2 * v1 - z1;
			z2 = 2 * v2 - z2;
			y[i] = v2;
		}
	}
	return y;
}
function over(x: Buf, sr: number, f: number): Buf {
	const w = Math.tan((Math.PI * f) / sr);
	const k = Math.SQRT2;
	const a = 1 / (1 + w * (w + k));
	for (let p = 0; p < 2; p++) {
		let z1 = 0;
		let z2 = 0;
		for (let i = 0; i < x.length; i++) {
			const v0 = x[i];
			const v3 = v0 - z2;
			const v1 = a * (z1 + w * v3);
			const v2 = z2 + w * v1;
			z1 = 2 * v1 - z1;
			z2 = 2 * v2 - z2;
			x[i] = v0 - k * v1 - v2;
		}
	}
	return x;
}
/** Peaks held under `most`, by looking ahead: nothing late, nothing bent. */
function hold(ch: Buf[], sr: number, most: number) {
	const n = ch[0].length;
	const B = Math.max(4, Math.floor(sr * 0.0007));
	const m = Math.ceil(n / B);
	const need = new Float32Array(m + 2).fill(1);
	let any = false;
	for (let k = 0; k < m; k++) {
		let pk = 0;
		for (const c of ch) {
			for (let i = k * B; i < Math.min(n, (k + 1) * B); i++) {
				pk = Math.max(pk, Math.abs(c[i]));
			}
		}
		if (pk > most) {
			need[k] = most / pk;
			any = true;
		}
	}
	if (!any) {
		return;
	}
	const g = new Float32Array(m + 2);
	let up = 1;
	const back = 1 - Math.exp(-0.0007 / 0.06);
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
/** Cut where it has gone quiet, and let it end in nothing. */
function ended(ch: Buf[], sr: number): Buf[] {
	let pk = 0;
	for (const c of ch) {
		for (const v of c) {
			pk = Math.max(pk, Math.abs(v));
		}
	}
	let end = 0;
	const least = pk * 0.0012;
	for (const c of ch) {
		for (let i = c.length - 1; i > end; i--) {
			if (Math.abs(c[i]) > least) {
				end = i;
				break;
			}
		}
	}
	end = Math.min(ch[0].length, end + Math.floor(sr * 0.01));
	const f = Math.min(Math.floor(sr * 0.05), Math.floor(end * 0.3));
	return ch.map((c) => {
		const y = c.slice(0, end) as Buf;
		for (let i = 0; i < f; i++) {
			const u = i / f;
			y[end - 1 - i] *= u * u * (3 - 2 * u);
		}
		return y;
	});
}

export const pageOf = (name: string): Page => {
	const p = PAGES.get(name);
	if (!p) {
		throw new Error(`no sound called ${name}`);
	}
	return p;
};
/** As it is before anybody weighs it. For measuring. */
export function raw(name: string, variant: number): Bench {
	const p = pageOf(name);
	const rng = new Rng(seedOf(`${name} ${variant}`));
	const b = new Bench(
		p.sr ?? 48000,
		p.s + (p.loop ? (p.over ?? 1.2) : 0),
		rng,
		p.sides ?? 1,
	);
	p.draw(b, variant, rng);
	return b;
}
let last: { key: string; ch: Buf[]; sr: number } | null = null;
/** The whole of it, levelled: both parts together. */
export function whole(
	name: string,
	variant: number,
): { ch: Buf[]; sr: number } {
	const key = `${name}|${variant}`;
	if (last?.key === key) {
		return last;
	}
	const p = pageOf(name);
	const b = raw(name, variant);
	b.cut({ under: p.deep ? 16 : 30 });
	let ch = b.out;
	const { sr } = b;
	if (p.loop) {
		ch = ch.map((x) => looped(x, sr, p.over ?? 1.2));
	} else {
		ch = ended(ch, sr);
	}
	const to = LEVELS[name]?.to ?? PLAIN;
	const win = p.win ?? (p.loop ? 1 : 0.1);
	for (let round = 0; round < 3; round++) {
		const g = to / Math.sqrt(heard(ch, sr, win) || 1);
		if (round && g < 1.04) {
			break;
		}
		for (const c of ch) {
			for (let i = 0; i < c.length; i++) {
				c[i] *= g;
			}
		}
		hold(ch, sr, 0.85);
	}
	last = { key, ch, sr };
	return last;
}
export function draw(
	name: string,
	variant: number,
	part: "all" | "deep" = "all",
): Sound {
	const p = pageOf(name);
	const { ch, sr } = whole(name, variant);
	if (!p.deep) {
		return { rate: sr, ch: ch.map((c) => c.slice() as Buf) };
	}
	if (part === "all") {
		const y = ch.map((c) => over(c.slice() as Buf, sr, 80));
		hold(y, sr, 0.85);
		return { rate: sr, ch: y };
	}
	const m = new Float32Array(ch[0].length);
	for (const c of ch) {
		for (let i = 0; i < m.length; i++) {
			m[i] += c[i] / ch.length;
		}
	}
	const low = under(m, sr, 80);
	const by = sr / 12000;
	const d = new Float32Array(Math.floor(m.length / by)) as Buf;
	for (let i = 0; i < d.length; i++) {
		d[i] = low[i * by];
	}
	hold([d], 12000, 0.85);
	return { rate: 12000, ch: [d] };
}
void TAU;
