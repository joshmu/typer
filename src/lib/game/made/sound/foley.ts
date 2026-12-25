// Written by scripts/game/port. The next run writes over any change made here.
/**
 * A's side of the seam (`SEAM.md`): everything that is not music is asked for
 * by name, and comes from `foley2`. This chooses which one of several, never
 * one of the last three, says how loud and how far, and plays its deep part
 * beside it. Where there is no such sound yet, or no longer, the old one takes
 * its place, or nothing does.
 */

import type { Bus, Engine, Play, Voice } from "./engine";
import { type Entry, LIST } from "./foley/foley";
import { type Rng } from "./outside";

export interface Ask {
	gain?: number;
	pan?: number;
	/** 0 at my ear, 1 two metres, 4 across the road, 20 the horizon. */
	distance?: number;
	/** Half tones. */
	pitch?: number;
	/** Seconds from now. */
	when?: number;
	/** How much goes to the room. */
	room?: number;
	bus?: Bus;
	len?: number;
	/** One of them, and not a chance one. */
	take?: number;
	must?: boolean;
	by?: Play["by"];
	/** How much of its deep part, 1 is as it was made. */
	deep?: number;
	up?: number;
	/** Nothing above this, in Hz. */
	top?: number;
	/** Under 150 Hz this many dB less. */
	thin?: number;
}
/**
 * How much of the difference in loudness between two things is kept. In the
 * world a giant's foot is a thousand times a key; a speaker has no room for it.
 */
const KEPT = 0.5;
const BOOK = new Map<string, Entry>(LIST.map((e) => [e.name, e]));
export const known = (name: string) => BOOK.get(name);
/**
 * What a left letter comes to, and everything else by how much louder than one
 * it is.
 */
const KEY = 0.14;
const wanted = (e: Entry) => KEY * 10 ** ((e.loud * KEPT) / 20);

/**
 * What there was before, for what is missing: the name of the old sound, how
 * strong, and how fast.
 */
const FAIL = new Set(
	"short slip clip spill sag buck gasp dip bounce".split(" "),
);
const DO: Record<string, string> = {
	leap: "slab",
	climb: "hold",
	dive: "thread",
	slide: "carve",
	swing: "push",
	ride: "stride",
	swim: "stroke",
	glide: "gust",
	turn: "knew",
	break: "wall",
	run: "hop",
};
const FELL: Record<string, string> = {
	leap: "short",
	climb: "slip",
	dive: "clip",
	slide: "spill",
	swing: "sag",
	ride: "buck",
	swim: "gasp",
	glide: "dip",
	break: "bounce",
};
const GRAB: Record<string, string> = { grab: "shut", held: "creak" };
function before(
	name: string,
	v: number,
): { name: string; g?: number; rate?: number } | null {
	const [kind, a, b] = name.split(" ");
	switch (kind) {
		case "key":
			return b === "wrong" ? { name: `deed fluff ${v % 3}`, g: 0.8 } : null;
		case "word":
			return b === "blow"
				? { name: `hit ${a}` }
				: b === "grip"
					? { name: `grain ${a} ${v % 3}`, g: 0.5 }
					: null;
		case "beast":
			return b === "act" || b === "roar"
				? { name: `beast ${a}`, rate: b === "roar" ? 0.8 : 1 }
				: null;
		case "ride":
			return {
				name: `hero ${a} ${v % 3}`,
				g: b === "stir" ? 0.7 : 1,
				rate: b === "turn" ? 0.84 : 1,
			};
		case "way":
			if (b === "loop") {
				return null;
			}
			if (b === "wall") {
				return { name: "move wall" };
			}
			{
				const m = b === "do" ? DO[a] : b === "fail" ? FELL[a] : "slab";
				return m
					? { name: `move ${m} ${v % 2}`, g: FAIL.has(m) ? 1 : 0.8 }
					: null;
			}
		case "lane":
			return { name: `move hop ${v % 2}` };
		case "air":
			return b === "bed"
				? { name: `air ${a}` }
				: b?.startsWith("breath")
					? { name: `breath ${b.slice(6)}`, g: 0.8 }
					: null;
		case "quirk":
			return (
				(
					{
						"library shelf": { name: "move shelf" },
						"harbour wave": { name: "move wave" },
						"circus jaw": { name: "move jaw 0" },
						"circus gape": { name: "move gape 0" },
						"last tear": { name: "move tear" },
					} as Record<string, { name: string }>
				)[`${a} ${b}`] ?? null
			);
		case "deed":
			return { name: `deed ${GRAB[a] ?? a}` };
		case "ui":
			return a === "page" || a === "fork" || a === "look"
				? { name: "deed ink 1", rate: 0.8 }
				: { name: `deed ink ${v % 4}` };
		default:
			return null;
	}
}
const busOf = (name: string): Bus =>
	name.startsWith("key ") || name.endsWith(" grip")
		? "keys"
		: name.startsWith("air ")
			? "air"
			: name.endsWith(" blow")
				? "words"
				: "body";

export class Foley {
	private last = new Map<string, number[]>();
	private deck = new Map<string, number[]>();
	constructor(
		private e: Engine,
		private rng: Rng,
	) {}
	/** All the names the bank would need for this. */
	names(name: string, most = 99): string[] {
		const b = BOOK.get(name);
		if (b) {
			return Array.from({ length: Math.min(most, b.variants) }, (_, i) => [
				`f|${name}|${i}|all`,
				...(b.deep ? [`f|${name}|${i}|deep`] : []),
			]).flat();
		}
		const o = before(name, 0);
		return o ? [o.name] : [];
	}
	want(names: string[], soon = false, most = 99) {
		/* a creature's file is fetched when he is spoken of */
		for (const n of names) {
			if (n.startsWith("beast ")) {
				void this.e.bank.pack(n.split(" ").slice(0, 2).join(" "));
			}
		}
		this.e.bank.want(
			names.flatMap((n) => this.names(n, most)),
			soon,
		);
	}
	has(name: string) {
		return BOOK.has(name);
	}
	/** At least one of them can be played this instant. */
	any(name: string) {
		const b = BOOK.get(name);
		if (!b) {
			return false;
		}
		for (let k = 0; k < b.variants; k++) {
			if (this.e.bank.has(`f|${name}|${k}|all`)) {
				return true;
			}
		}
		return false;
	}
	/**
	 * Any of them but the last three, all of them equally often: a pack of cards,
	 * shuffled again when it is empty.
	 */
	private pick(name: string, n: number, of?: number[]) {
		let deck = this.deck.get(name)?.filter((x) => x < n);
		if (deck) {
			this.deck.set(name, deck);
		}
		if (!deck) {
			deck = [];
			this.deck.set(name, deck);
		}
		const last = this.last.get(name) ?? [];
		const not = Math.min(
			name.startsWith("key ") || name.startsWith("hand ") ? 6 : 3,
			n - 1,
		);
		const old = last.slice(-not);
		if (!deck.some((x) => !(not && old.includes(x)))) {
			for (let i = 0; i < n; i++) {
				if (!deck.includes(i)) {
					deck.push(i);
				}
			}
		}
		const may = deck.filter((x) => !(not && old.includes(x)));
		const ready = may.filter((x) =>
			this.e.bank.has(`f|${name}|${of ? of[x] : x}|all`),
		);
		const from = ready.length ? ready : may;
		const k = from[this.rng.int(from.length)];
		deck.splice(deck.indexOf(k), 1);
		last.push(k);
		this.last.set(name, last.slice(-6));
		return k;
	}
	play(name: string, o: Ask = {}): Voice | null {
		const gain = o.gain ?? 1;
		const far = Math.max(0.3, o.distance ?? 1);
		const bus = o.bus ?? busOf(name);
		const base = {
			pan: o.pan,
			room: o.room,
			len: o.len,
			by: o.by,
			up: o.up,
			top: o.top,
			thin: o.thin,
			must: o.must,
			bus,
			far,
		};
		const rate = 2 ** ((o.pitch ?? 0) / 12);
		const b = BOOK.get(name);
		if (!b) {
			const p = before(name, this.rng.int(8));
			return p
				? this.e.play(p.name, {
						...base,
						in: o.when,
						gain: gain * (p.g ?? 1) * 0.9,
						rate: rate * (p.rate ?? 1),
					})
				: null;
		}
		const real = this.e.bank.reals(name);
		if (!real) {
			this.e.bank.missed(name);
		}
		const k =
			o.take !== undefined
				? real
					? real[o.take % real.length]
					: o.take % b.variants
				: real
					? real[this.pick(name, real.length, real)]
					: this.pick(name, b.variants);
		/* what swells before its blow begins earlier, or is cut into */
		const wait = o.when ?? 0;
		const lead = (b.hit ?? 0) / rate;
		const at = Math.max(0, wait - lead);
		const from = wait < lead ? (lead - wait) * rate : 0;
		const one = `f|${name}|${k}|all`;
		this.e.bank.get(one, o.must);
		const lv = this.e.bank.strength(one);
		const g =
			gain *
			(lv ? wanted(b) / lv : 10 ** ((b.gain - b.loud * (1 - KEPT)) / 20));
		const v = this.e.play(`f|${name}|${k}|all`, {
			...base,
			in: at,
			from: from || undefined,
			gain: g,
			rate,
		});
		if (b.deep && v && (o.deep ?? 1) > 0) {
			this.e.play(`f|${name}|${k}|deep`, {
				bus: "deep",
				in: at,
				from: from || undefined,
				gain: g * (o.deep ?? 1) * (far > 1 ? far ** -0.25 : 1),
				rate,
				len: o.len,
			});
		}
		return v;
	}
	entry(name: string) {
		return BOOK.get(name);
	}
	/** How strongly to play a loop that is to come out as strong as `to` keys. */
	even(name: string, kept = 0.35) {
		const e = BOOK.get(name);
		const lv = this.e.bank.strength(`f|${name}|0|all`);
		return e ? (KEY * 10 ** ((e.loud * kept) / 20)) / (lv || 0.1) : 1;
	}
	/** Names on the list that begin so. */
	like(start: string) {
		return LIST.filter((e) => e.name.startsWith(start));
	}
}
