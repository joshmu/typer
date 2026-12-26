// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What I carry, and what comes of it. Plain JSON and one small machine:
 * something is heard, the finds that listen for it answer, and an answer may be
 * heard in turn. Nothing can go round for ever: a deed never comes of itself,
 * however far back, and one key has at most MOST answers.
 */
import { FINDS } from "./finds";
import { type Bend, type Deed, type Fx, PLAIN, type Rule } from "./types";

export interface Held {
	id: string;
	/** How often each of its rules has been met. */
	n: number[];
	fired: number;
	/** Letters it has been worth, for measuring. */
	gave: number;
	/** The editor has struck it out. */
	crossed?: true;
}
export interface Build {
	finds: Held[];
	bend: Bend;
	commas: number;
	/** Letters the end stops for one that goes down by itself. */
	stops: number;
	/** I know what commas are: until then none are made. */
	purse: boolean;
	/** Where they went. */
	went: { price: number; hat: number; pause: number };
	spare: number;
	safe: number;
	herd: number;
	/** I still have it. */
	hat: boolean;
	/** What another costs. */
	price: number;
	twice: number;
	/** Who said so. */
	twicer: string;
	/** The end is close, and has not been got away from. */
	near: boolean;
	lead: number;
	/**
	 * Seconds a letter over the last whole word, and how many words in a row kept
	 * to it.
	 */
	pace: number;
	evens: number;
	clean: number;
	/** Stretches running without a mistake. */
	tidy: number;
	/** There has been a mistake since the last gap. */
	slipped: boolean;
	/** What burnt or froze last. */
	sky: "" | "fire" | "frost";
	/** Something has burnt since the last gap. */
	lit: boolean;
	/** The last thing I did, for an echo. */
	last: Deed | "";
	/** How much slower the end is, for good. */
	slow: number;
	/** Every deed so far, for what a run leaves behind. */
	did: Partial<Record<Deed, number>>;
}
/** Answers to one key. */
export const MOST = 24;
/** Friends that can keep up. */
export const CROWD = 5;
/** Mistakes in hand, and commas in the pocket. */
export const SPARES = 3;
export const POCKET = 15;
/**
 * Commas that buy back a hat, by themselves, the moment I have them. So after
 * the first capture there is something to save for, and before it something to
 * save.
 */
export const HAT = 10;
/**
 * A comma is a pause. With the end this near at the end of a word, one goes
 * down by itself and the end stops for it, this many letters: what a comma is
 * worth at a price as well.
 */
export const PAUSE = { at: 6, n: 4 };
/** Letters further than close before I have got away. */
const AWAY = 7;
const CLEAN = 8;

export const newBuild = (): Build => ({
	finds: [],
	bend: { ...PLAIN },
	commas: 0,
	stops: PAUSE.n,
	purse: true,
	went: { price: 0, hat: 0, pause: 0 },
	spare: 0,
	safe: 0,
	herd: 0,
	hat: true,
	price: HAT,
	twice: 0,
	twicer: "",
	near: false,
	lead: 24,
	pace: 0,
	evens: 0,
	clean: 0,
	slipped: false,
	tidy: 0,
	sky: "",
	lit: false,
	last: "",
	slow: 0,
	did: {},
});
export const cloneBuild = (b: Build): Build => ({
	...b,
	finds: b.finds.map((h) => ({ ...h, n: [...h.n] })),
	did: { ...b.did },
	went: { ...b.went },
});
/** Commas, as many as there is room for: a full pocket finds no more. */
export function earn(b: Build, n: number, out: Fx[], by = ""): void {
	const k = b.purse ? Math.min(n, POCKET - b.commas) : 0;
	if (k > 0) {
		b.commas += k;
		out.push({ do: "comma", n: k, by });
	}
}
/**
 * What a deed is worth by itself when a find makes it, so that no find is ever
 * dead in the hand. My own leaps and fires are the core's business, and paid
 * there.
 */
export const PLAINLY: Partial<
	Record<Deed, { do: "hold" | "push"; n: number }>
> = {
	leap: { do: "push", n: 2.5 },
	fire: { do: "hold", n: 1.5 },
	frost: { do: "hold", n: 1.5 },
	friend: { do: "push", n: 2 },
};
const live = (b: Build) => b.finds.filter((h) => !h.crossed);
export const has = (b: Build, id: string) => b.finds.some((h) => h.id === id);

function bent(b: Build): Bend {
	const o = { ...PLAIN, always: [] as string[] };
	for (const h of live(b)) {
		for (const [k, v] of Object.entries(FINDS[h.id].bend ?? {}) as [
			keyof Bend,
			never,
		][]) {
			if (
				k === "long" ||
				k === "beat" ||
				k === "cap" ||
				k === "calm" ||
				k === "dark"
			) {
				o[k] = Math.min(o[k], v);
			} else if (k === "slip" || k === "still") {
				o[k] += v;
			} else if (k === "always") {
				o.always = [...o.always, ...(v as string[])];
			} else if (
				k === "tail" ||
				k === "small" ||
				k === "even" ||
				k === "near" ||
				k === "scar"
			) {
				o[k] = Math.max(o[k], v);
			} else {
				o[k] = v;
			}
		}
	}
	return o;
}
export function take(b: Build, id: string): void {
	if (has(b, id) || !FINDS[id]) {
		return;
	}
	b.finds.push({
		id,
		n: (FINDS[id].rules ?? []).map(() => 0),
		fired: 0,
		gave: 0,
	});
	b.bend = bent(b);
}
export function drop(b: Build, id: string): void {
	b.finds = b.finds.filter((h) => h.id !== id);
	b.bend = bent(b);
}
/** The editor strikes one out, or it is written back in. */
export function cross(b: Build, id: string, yes: boolean): void {
	const h = b.finds.find((x) => x.id === id);
	if (!h) {
		return;
	}
	if (yes) {
		h.crossed = true;
	} else {
		delete h.crossed;
	}
	b.bend = bent(b);
}

/**
 * A bend was felt just now: whoever bent it that way is seen working. `gave` is
 * what it was worth, in letters.
 */
export function used(b: Build, k: keyof Bend, gave = 0): void {
	for (const h of live(b)) {
		const v = FINDS[h.id].bend?.[k];
		if (v !== undefined) {
			h.fired++;
			h.gave += gave;
		}
	}
}
const holds = (b: Build, r: Rule): boolean =>
	r.when === "near"
		? b.near
		: r.when === "company"
			? b.herd > 0
			: r.when === "comma"
				? b.commas > 0
				: r.when === "broke"
					? b.commas <= 0
					: true;
/**
 * Something was done. `by` is the find that says so, or "" for my own hands.
 */
export function deed(
	b: Build,
	d: Deed,
	out: Fx[],
	chain: Deed[] = [],
	by = "",
	steam = false,
): void {
	if (chain.includes(d) || out.length >= MOST) {
		return;
	}
	const mine = live(b);
	let times = 1;
	let twicer = "";
	if (!chain.length) {
		b.did[d] = (b.did[d] ?? 0) + 1;
		if (b.twice > 0) {
			b.twice--;
			times = 2;
			twicer = b.twicer;
		}
	}
	for (const h of mine) {
		const t = FINDS[h.id].twice;
		if (t && (t === "near" ? b.near && !chain.length : t.includes(d))) {
			times = Math.min(4, times * 2);
			h.fired++;
			twicer = h.id;
		}
	}
	if (!chain.length && d !== "line" && d !== "near") {
		b.last = d;
	}
	if (d === "fire") {
		b.lit = true;
	}
	if (d === "fire" || d === "frost") {
		steam ||= b.sky !== "" && b.sky !== d;
		b.sky = d;
	}
	// getting away from it, and two stretches running without a mistake, are what
	// commas are made of
	if (d === "line") {
		b.tidy = b.slipped ? 0 : b.tidy + 1;
	}
	if (
		b.purse &&
		!chain.length &&
		(d === "dare" || (d === "line" && b.tidy > 0 && b.tidy % 2 === 0))
	) {
		earn(b, 1, out);
	}
	if (d === "line") {
		b.slipped = false;
		if (!b.lit && b.bend.dark < 1) {
			used(b, "dark", 2);
		}
		b.lit = false;
	}
	const way = [...chain, d];
	for (let k = 0; k < times; k++) {
		const own = PLAINLY[d];
		const from = by || (k ? twicer : "");
		if (own && from) {
			out.push({ ...own, by: from });
		}
		if (d === "friend") {
			b.herd = Math.min(CROWD, b.herd + 1);
			if (by || k) {
				out.push({ do: "friend", n: 1, by });
			}
		}
		for (const h of mine) {
			(FINDS[h.id].rules ?? []).forEach((r, i) => {
				if (r.on !== d || !(r.when === "steam" ? steam : holds(b, r))) {
					return;
				}
				const at = h.n[i]++;
				if (r.each && at % r.each) {
					return;
				}
				h.fired++;
				for (const e of r.fx) {
					if (out.length >= MOST) {
						return;
					}
					if (e.do === "deed") {
						out.push({ do: "deed", deed: e.deed, by: h.id });
						deed(b, e.deed, out, way, h.id);
					} else if (e.do === "sky") {
						out.push({ do: "sky", what: e.what, by: h.id });
						deed(b, e.what, out, way, h.id);
					} else if (e.do === "again") {
						if (b.last) {
							out.push({ do: "deed", deed: b.last, by: h.id });
							deed(b, b.last, out, way, h.id);
						}
					} else if (e.do === "twice") {
						b.twice = 1;
						b.twicer = h.id;
						out.push({ do: "twice", by: h.id });
					} else {
						let n = e.n * (e.per ? b.herd : 1);
						if (e.do === "hold" && (b.near || !b.hat) && b.bend.scar > 1) {
							used(b, "scar", n * (b.bend.scar - 1));
							n *= b.bend.scar;
						}
						if (e.do === "comma" && n > 0) {
							earn(b, n, out, h.id);
							continue;
						}
						if (e.do === "comma") {
							b.commas = Math.max(0, b.commas + n);
						} else if (e.do === "spare") {
							b.spare = Math.min(SPARES, b.spare + n);
						} else if (e.do === "safe") {
							b.safe = Math.min(2, b.safe + n);
						} else if (e.do === "slow") {
							b.slow = Math.min(0.08, b.slow + n);
						} else if (e.do === "friend") {
							b.herd = Math.max(0, b.herd + n);
						}
						out.push({ do: e.do, n, by: h.id });
					}
				}
			});
		}
	}
}
/**
 * A find does its thing once as it is taken, whatever it usually waits for:
 * that is how it is explained. A bend shows itself at the next word, lane or
 * gap that it bends.
 */
export function show(b: Build, id: string): Fx[] {
	const h = b.finds.find((x) => x.id === id);
	const r = FINDS[id].rules?.[0];
	const out: Fx[] = [];
	if (!h || !r) {
		return out;
	}
	const was = b.finds;
	if (!b.last) {
		b.last = "leap";
	}
	const evens = { near: b.near, herd: b.herd, commas: b.commas };
	if (r.when === "near") {
		b.near = true;
	}
	if (r.when === "company") {
		b.herd = Math.max(1, b.herd);
	}
	if (r.when === "comma") {
		b.commas = Math.max(1, b.commas);
	}
	b.finds = [h];
	const n = h.n[0];
	deed(
		b,
		r.on,
		out,
		r.on === "dare" || r.on === "line" ? ["clean"] : [],
		"",
		r.when === "steam",
	);
	h.n[0] = n;
	b.finds = was;
	b.near = evens.near;
	b.herd = Math.max(evens.herd, r.on === "friend" ? b.herd : 0);
	if (r.when === "comma") {
		b.commas = evens.commas;
	}
	return out;
}
/**
 * A word is finished. `secs` is from the space before it to its last letter.
 */
export function word(b: Build, w: string, secs: number, clean: boolean): Fx[] {
	const out: Fx[] = [];
	if (!clean) {
		b.evens = 0;
		b.clean = 0;
		b.pace = 0;
		return out;
	}
	if (++b.clean % CLEAN === 0) {
		deed(b, "clean", out);
	}
	// words of one or two letters are over too soon to keep time by
	if (w.length > 2 && secs > 0) {
		const per = secs / (w.length + 1);
		if (b.pace && Math.abs(Math.log(per / b.pace)) <= b.bend.even) {
			b.evens++;
			if (
				b.bend.even > PLAIN.even &&
				Math.abs(Math.log(per / b.pace)) > PLAIN.even
			) {
				used(b, "even");
			}
			if (b.evens === 2 && b.bend.calm < 1) {
				used(b, "calm");
			}
		} else {
			b.evens = 1;
		}
		b.pace = b.pace && b.evens > 1 ? b.pace * 0.6 + per * 0.4 : per;
		if (b.evens >= b.bend.beat) {
			b.evens = 1;
			if (b.bend.beat < PLAIN.beat) {
				used(b, "beat");
			}
			deed(b, "beat", out);
		}
	}
	if (w.length >= b.bend.long && w.length < PLAIN.long) {
		used(b, "long");
	}
	if (w.length >= b.bend.long) {
		deed(b, "long", out);
	}
	return out;
}
/** A wrong key. True if it is forgiven. */
export function slip(b: Build): boolean {
	b.evens = 0;
	b.clean = 0;
	b.slipped = true;
	if (b.spare <= 0) {
		return false;
	}
	b.spare--;
	return true;
}
/** How far behind me the end is now. */
export function lead(b: Build, n: number): Fx[] {
	const out: Fx[] = [];
	b.lead = n;
	if (n < PAUSE.at && b.commas > 0) {
		b.commas--;
		b.went.pause++;
		out.push({ do: "pause", n: b.stops, by: "" });
	}
	if (!b.hat && b.commas >= b.price) {
		b.commas -= b.price;
		b.went.hat += b.price;
		b.hat = true;
		out.push({ do: "comma", n: -b.price, by: "" }, { do: "hat", by: "" });
	}
	if (!b.near && n <= b.bend.near) {
		b.near = true;
		if (n > PLAIN.near) {
			used(b, "near");
		}
		deed(b, "near", out);
	} else if (b.near && n >= Math.min(b.bend.near + AWAY, b.bend.cap - 2)) {
		deed(b, "dare", out);
		b.near = false;
	}
	return out;
}
export function did(b: Build, d: Deed): Fx[] {
	const out: Fx[] = [];
	deed(b, d, out);
	return out;
}
/** How the end goes just now, as a share of its speed. */
export const haste = (b: Build): number =>
	(1 - b.slow) * (b.evens >= 2 ? b.bend.calm : 1) * (b.lit ? 1 : b.bend.dark);
/** It has me, and my hat. What it takes besides is up to the tier. */
export function caught(b: Build): number {
	const n = b.commas;
	b.hat = false;
	b.near = false;
	b.herd = Math.max(0, b.herd - 1);
	return n;
}
