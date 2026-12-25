// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The state of the world, as plain JSON, and the one function that changes it.
 * Distances are letters.
 * It knows nothing of pictures, time, or what the sentences say: ride.ts
 * decides when each move happens.
 */
import type { Happening } from "../../contract";
import {
	NOUNS,
	PLACES,
	type PlaceId,
	type Say,
	WORD_LIST,
	WORDS,
	wordFor,
} from "./content";
import type { MoveId, PathEvent } from "./paths";
import type { Hit, UpId } from "./upgrades";
import {
	chew,
	devours,
	type Ev,
	force,
	ground,
	haste,
	meet,
	NUM,
	newEnd,
	newMe,
	obey,
	settle,
	stuns,
	type Thing,
	tell,
	thing,
	trait,
	watches,
	wayBy,
	wear,
} from "./world";

export interface Game {
	place: PlaceId;
	/**
	 * The place itself, a thing like any other, and the ones I have been to, as I
	 * left them.
	 */
	spot: Thing;
	spots: Record<string, Thing>;
	/**
	 * What I am going over, down or on. It is nobody's neighbour until I get off.
	 */
	under: Thing | null;
	/** It went from under me. */
	fell: boolean;
	/** Letters ridden, and where the end is. The lead is the difference. */
	ground: number;
	fall: number;
	/** The longest lead that can be kept. */
	cap: number;
	/** Things in road order. The first `met` are behind the rider. */
	row: Thing[];
	met: number;
	end: Thing;
	me: Thing;
	/** Written about, and not here yet. */
	mail: Thing | null;
	/** Letters the end still stands still. */
	stun: number;
	/** How much of the first thing is eaten, 0 to 1. */
	eaten: number;
	/** Rubs the word on it will outlast. */
	endKeeps: number;
	meKeeps: number;
	/**
	 * The sentence is still about this one, so the end chews it slowly until the
	 * word is said.
	 */
	waits: string;
	ups: UpId[];
	pocket: string;
	hushed: boolean;
	slips: number;
	streak: number;
	sold: string[];
	bought: string;
	/** Rules that nobody has met yet. They are not true. */
	off: string[];
}
export type Move =
	| { do: "place"; id: PlaceId }
	| {
			do: "arrive";
			noun: string;
			/** As it was left, instead of new. */
			as?: Thing;
			/** In front of this one. */
			before?: string;
			/** A long way behind the last thing, so they do not touch. */
			apart?: true;
	  }
	| { do: "key"; good: boolean }
	| { do: "say"; hits: Hit[]; holds?: number }
	| { do: "meet"; noun: string }
	| { do: "pass"; noun: string }
	| { do: "up"; id: UpId }
	| { do: "write"; noun: string }
	| { do: "sell" | "buy"; word: string }
	| { do: "clear" }
	| {
			do: "rest";
			/** At least this far ahead again. */
			lead: number;
	  }
	| { do: "back"; noun: string }
	| { do: "feed" }
	| { do: "gain"; letters: number }
	| /** Past somebody on a lane: half a meeting, and its word rubs off. */ {
			do: "brush";
			thing: Thing;
	  }
	/** I set off along this, and it is under me until I land. */
	| { do: "under"; thing: Thing | null }
	| { do: "land" }
	| /** Everybody wakes, and wakes hungry. */ { do: "rouse" }
	| /** The place is itself again: a lesson needs it plain. */ { do: "calm" }
	| /** Whoever is next burns, or freezes. */ { do: "sky"; heat: 1 | -1 }
	| { do: "bring"; lead: number }
	/**
	 * The end moves for as long as the rider would take over `letters`; `heat` is
	 * how much faster than him it is.
	 */
	| {
			do: "chase";
			letters: number;
			heat: number;
			/**
			 * I am turning off: whatever stands in its way keeps it, and is not
			 * eaten.
			 */
			rest?: boolean;
	  };
export const newGame = (
	off: string[],
	lead = 24,
	cap = 34,
	as?: string,
): Game => ({
	place: "field",
	spot: ground("field"),
	spots: {},
	under: null,
	fell: false,
	ground: 0,
	fall: -lead,
	cap,
	row: [],
	met: 0,
	end: newEnd(),
	me: newMe(as),
	mail: null,
	stun: 0,
	eaten: 0,
	endKeeps: 0,
	meKeeps: 0,
	waits: "",
	ups: [],
	pocket: "",
	hushed: false,
	slips: 0,
	streak: 0,
	sold: [],
	bought: "",
	off,
});
export const lead = (g: Game) => g.ground - g.fall;
export const clone = (g: Game): Game => ({
	...g,
	spot: { ...g.spot },
	spots: { ...g.spots },
	under: g.under && { ...g.under },
	row: g.row.map((v) => ({ ...v })),
	end: { ...g.end },
	me: { ...g.me },
	mail: g.mail && { ...g.mail },
	ups: [...g.ups],
	sold: [...g.sold],
	off: [...g.off],
});
export const ahead = (g: Game) => g.row.slice(g.met);
export const find = (g: Game, who: string): Thing | null =>
	who === "end"
		? g.end
		: who === "me"
			? g.me
			: who === "place"
				? g.spot
				: g.under?.noun === who
					? g.under
					: (g.row.find((v) => v.noun === who) ??
						(g.mail?.noun === who ? g.mail : null));
/**
 * Already said of it, so saying it is no news. Dry is only news about something
 * wet.
 */
export function stale(v: Thing, w: string): boolean {
	const [axis, dir] = WORDS[w];
	if (w === "dry" && v.water <= 0) {
		return true;
	}
	if (axis === "size") {
		return dir > 0 ? v.size >= (v.who === "end" ? 3 : 2) : v.size <= -1;
	}
	return Math.sign(v[axis]) === dir;
}
/** Said twice more, it still changes nothing. */
export const staleFor = (g: Game, who: string) => {
	const v = find(g, who);
	return v ? WORD_LIST.filter((w) => stale(v, w)) : [];
};
/** In the mirror a word lands as its opposite. */
export const lands = (g: Game, s: Say): Say =>
	PLACES[g.place].flip ? [s[0], -s[1] as 1 | -1] : s;

/**
 * The only way anything changes. Mutates the game and says what happened, in
 * order.
 */
export function step(
	g: Game,
	m: Move,
): { out: (Happening | PathEvent)[]; evs: Ev[]; letters: number } {
	const out: (Happening | PathEvent)[] = [];
	const all: Ev[] = [];
	let letters = 0;
	const looks = () =>
		`${g.place}${g.spot.size}${g.spot.heat}${g.spot.water}${g.spot.noise}${g.spot.heart}${g.spot.body}${g.spot.law}${g.spot.marks?.join()}`;
	const before = looks();
	const chain = (evs: Ev[], from = 0) => {
		for (const e of evs) {
			all.push(e);
			out.push({
				kind: "chain",
				what: e.id,
				a: e.a.noun,
				...(e.b ? { b: e.b.noun } : {}),
				depth: e.depth + from,
			});
		}
	};
	const tidy = () => {
		const first = g.row[0];
		g.met -= g.row.slice(0, g.met).filter((v) => v.gone).length;
		g.row = g.row.filter((v) => !v.gone);
		if (g.row[0] !== first) {
			g.eaten = 0;
		}
	};
	const react = () => {
		const evs = settle(g.row, g.off, g.spot);
		if (g.under && m.do === "say") {
			evs.push(...settle([g.under], g.off, g.spot));
			if (g.under.gone) {
				g.under = null;
				g.fell = true;
			}
		}
		g.stun +=
			watches(evs) + evs.filter((e) => e.id === "crack").length * NUM.hole;
		chain(evs);
		tidy();
	};
	const gain = (n: number) => {
		letters += n;
		g.fall = Math.max(g.fall - n, g.ground - g.cap);
	};
	/**
	 * Something rubs off on the rider or the end. A word said for good outlasts
	 * one of these.
	 */
	const rub = (
		v: Thing,
		say: Say | null,
		stays: boolean,
		full = false,
		times = 1,
	): Ev[] => {
		const k = v.who === "me" ? "meKeeps" : "endKeeps";
		if (g[k] > 0 && !full) {
			g[k]--;
			const was = { ...v };
			const evs = say ? wear(v, say, g.off, false, times) : [];
			if (!evs.length) {
				Object.assign(v, was);
			}
			return evs;
		}
		if (full || say) {
			g[k] = stays ? 1 : 0;
		}
		return wear(v, say, g.off, full, times);
	};
	const hit = (h: Hit) => {
		if ("hush" in h) {
			out.push({
				kind: "said",
				word: "itself",
				axis: null,
				dir: 1,
				of: h.hush,
			});
			return;
		}
		const v = find(g, h.to);
		if (!v) {
			return;
		}
		if ("become" in h) {
			if (g.row.some((x) => x.noun === h.become)) {
				return;
			}
			Object.assign(v, { ...thing(h.become), at: v.at });
			out.push({ kind: "said", word: h.become, axis: null, dir: 1, of: h.to });
			return;
		}
		if ("like" in h) {
			const o = find(g, h.like);
			if (o) {
				const { size, heat, water, noise, heart, body, mark } = o;
				Object.assign(v, { size, heat, water, noise, heart, body, mark });
				out.push({
					kind: "said",
					word: `like ${h.like}`,
					axis: null,
					dir: 1,
					of: h.to,
				});
			}
			return;
		}
		if ("swap" in h) {
			const i = g.row.indexOf(v);
			const j = g.row.findIndex((x) => x.noun === h.swap);
			if (i < 0 || j < 0) {
				return;
			}
			const at = v.at;
			v.at = g.row[j].at;
			g.row[j].at = at;
			[g.row[i], g.row[j]] = [g.row[j], g.row[i]];
			if (i === 0 || j === 0) {
				g.eaten = 0;
			}
			out.push({ kind: "said", word: "swapped", axis: null, dir: 1, of: h.to });
			return;
		}
		const say = h.say;
		if (!h.times) {
			if (v.who === "thing") {
				v.stays = true;
			} else {
				g[v.who === "me" ? "meKeeps" : "endKeeps"] = 1;
			}
			return;
		}
		if (v.who === "place") {
			for (let i = 0; i < h.times; i++) {
				tell(v, say);
			}
			v.told = say[0];
			v.law = say[0];
			for (const x of [...g.row, ...(g.under ? [g.under] : [])]) {
				if (!NOUNS[x.noun].fixed) {
					obey(v, x, g.off);
				}
			}
		} else if (v.who === "thing") {
			for (let i = 0; i < h.times; i++) {
				tell(v, say);
			}
			v.told = say[0];
			if (h.stays) {
				v.stays = true;
			}
			if (g.row[0] === v && g.met > 0) {
				g.eaten = Math.min(g.eaten, 0.35);
			}
		} else {
			const evs = rub(v, say, !!h.stays, true, h.times);
			g.stun += v.who === "end" ? stuns(evs) : 0;
			chain(evs);
			if (v.who === "me") {
				for (const e of evs) {
					gain(NUM[e.id as "ash"] ?? 0);
				}
			}
		}
		out.push({
			kind: "said",
			word: wordFor(say),
			axis: say[0],
			dir: say[1],
			of: h.to,
		});
	};
	switch (m.do) {
		case "place":
			g.spots[g.place] = g.spot;
			g.place = m.id;
			g.spot = g.spots[m.id] ?? ground(m.id);
			g.bought = "";
			out.push({ kind: "place", id: m.id });
			break;
		case "clear":
			g.row = [];
			g.met = 0;
			g.eaten = 0;
			g.waits = "";
			break;
		case "rest":
			g.fall = Math.min(g.fall, g.ground - m.lead);
			break;
		case "back":
			if (g.met > 0 && g.row[g.met - 1].noun === m.noun) {
				g.met--;
				g.eaten = g.met ? g.eaten : 0;
			}
			break;
		case "feed":
			while (g.met > 0) {
				const t = g.row[0];
				const evs = g.off.includes("after")
					? []
					: rub(g.end, trait(t), !!t.stays, false, force(t));
				g.stun += stuns(evs);
				g.row.shift();
				g.met--;
				g.eaten = 0;
				g.fall = Math.max(g.fall, Math.min(t.at, g.ground - 12));
				out.push({
					kind: "chain",
					what: "takes after",
					a: "end",
					b: t.noun,
					depth: 1,
				});
				chain(evs, 1);
			}
			break;
		case "gain":
			gain(m.letters);
			break;
		case "brush": {
			const was = { ...g.me };
			const r = meet({ ...m.thing }, g.me, g.off);
			if (g.meKeeps > 0 && !r.evs.length) {
				g.meKeeps--;
				g.me = was;
			}
			chain(r.evs);
			break;
		}
		case "bring":
			g.fall = Math.max(g.fall, g.ground - m.lead);
			break;
		case "under":
			g.under = m.thing && { ...m.thing };
			g.fell = false;
			if (g.under) {
				const k = g.row.findIndex((v) => v.noun === g.under?.noun);
				if (k >= 0) {
					g.row.splice(k, 1);
					if (k < g.met) {
						g.met--;
					}
					if (k === 0) {
						g.eaten = 0;
					}
				}
			}
			break;
		case "calm":
			g.spot = ground(g.place);
			break;
		case "rouse":
			for (const v of [g.spot, ...g.row]) {
				if (v.noise < 0) {
					v.noise = 0;
					if (v.who === "thing" && v.heart <= 0) {
						v.heart = -1;
						v.mark = "heart";
					}
				}
			}
			if (g.spot.law === "noise") {
				g.spot.law = "";
			}
			g.spot.marks = [...(g.spot.marks ?? []), "awake"];
			react();
			break;
		case "sky": {
			const v = g.row[g.met];
			if (v && !NOUNS[v.noun].fixed) {
				tell(v, ["heat", m.heat]);
				v.told = "heat";
				react();
			}
			break;
		}
		case "land":
			if (g.under) {
				const v = g.under;
				g.under = null;
				v.at = g.ground;
				v.apart = true;
				if (!g.row.some((x) => x.noun === v.noun)) {
					g.row.splice(g.met, 0, v);
					g.met++;
				}
			}
			g.fell = false;
			break;
		case "up":
			if (!g.ups.includes(m.id)) {
				g.ups.push(m.id);
			}
			break;
		case "write":
			g.mail = thing(m.noun);
			break;
		case "sell": {
			const s = WORDS[m.word];
			g.sold.push(m.word);
			if (g.pocket === m.word) {
				g.pocket = "";
			}
			for (const v of [g.end, g.me, ...g.row]) {
				if (Math.sign(v[s[0]]) === s[1] && (v.who === "thing" || trait(v))) {
					v[s[0]] =
						v.base?.[s[0]] ??
						(v.who === "end" && s[0] === "heart"
							? -1
							: v.who === "end" && s[0] === "size"
								? 2
								: 0);
				}
			}
			react();
			break;
		}
		case "buy":
			g.bought = m.word;
			break;
		case "arrive": {
			{
				const k = g.row.findIndex((v) => v.noun === m.noun);
				/* a lesson needs its own */
				if (k >= 0 && !(m.as && k < g.met)) {
					break;
				}
				if (k >= 0) {
					g.row.splice(k, 1);
					g.met--;
					if (k === 0) {
						g.eaten = 0;
					}
				}
			}
			const v = m.as ? { ...m.as, at: 0, gone: "" } : thing(m.noun);
			if (!m.as && !NOUNS[m.noun].fixed) {
				obey(g.spot, v, g.off);
			}
			if (m.apart) {
				v.apart = true;
			}
			if (g.mail?.noun === m.noun) {
				g.mail = null;
			}
			const i = m.before ? g.row.findIndex((x) => x.noun === m.before) : -1;
			if (i >= g.met) {
				g.row.splice(i, 0, v);
			} else {
				g.row.push(v);
			}
			react();
			break;
		}
		case "key":
			if (m.good) {
				g.ground++;
				g.streak++;
				g.fall = Math.max(g.fall, g.ground - g.cap);
			} else {
				g.slips++;
				g.streak = 0;
				g.fall++;
			}
			break;
		case "say": {
			const law = PLACES[g.place];
			const hits = m.hits.map(
				(h): Hit => ("say" in h ? { ...h, say: lands(g, h.say) } : h),
			);
			const main = hits[0];
			if (main && "say" in main && main.times) {
				const i = g.row.findIndex((v) => v.noun === main.to);
				const n = i < 0 ? null : g.row[i + 1];
				if (law.echo && n && !hits.some((h) => "to" in h && h.to === n.noun)) {
					hits.push({ ...main, to: n.noun, times: 1 });
				}
				if (law.end && !hits.some((h) => "to" in h && h.to === "end")) {
					hits.push({ ...main, to: "end", times: 1 });
				}
				const w = m.hits[0];
				g.pocket = "say" in w ? wordFor(w.say) : "";
				g.hushed = false;
			}
			for (const h of hits) {
				hit(h);
			}
			if (main && "hush" in main) {
				g.hushed = true;
			}
			g.stun += m.holds ?? 0;
			react();
			break;
		}
		case "pass":
		case "meet": {
			const i = g.row.findIndex((v) => v.noun === m.noun);
			if (i < g.met) {
				break;
			}
			const [t] = g.row.splice(i, 1);
			g.row.splice(g.met, 0, t);
			t.at = g.ground;
			g.met++;
			if (m.do === "pass") {
				break;
			}
			if (NOUNS[t.noun].leaves) {
				g.met--;
				g.row.splice(g.met, 1);
			}
			// what I ride goes with me, and so meets whoever I meet
			if (g.under && wayBy(g.under) === "ride") {
				const evs = settle(
					[g.under, { ...t, apart: undefined } as Thing].map((x, k) =>
						k ? Object.assign(t, x) : x,
					),
					g.off,
				);
				chain(evs);
				if (g.under.gone) {
					g.under = null;
					g.fell = true;
				}
				if (t.gone) {
					g.met -= g.row[g.met - 1] === t ? 1 : 0;
					g.row = g.row.filter((x) => x !== t);
				}
			}
			const was = { ...g.me };
			const r = meet(t, g.me, g.off);
			if (g.meKeeps > 0 && !r.evs.length) {
				g.meKeeps--;
				g.me = was;
			} else {
				g.meKeeps = t.stays ? 1 : 0;
			}
			gain(r.letters);
			out.push({ kind: "met", how: r.how, thing: t.noun, letters: r.letters });
			chain(r.evs);
			break;
		}
		case "chase": {
			let left = m.letters;
			while (left > 1e-9) {
				if (g.stun > 0) {
					const d = Math.min(g.stun, left);
					g.stun -= d;
					left -= d;
					continue;
				}
				const t = g.met > 0 ? g.row[0] : null;
				const speed = haste(g.end) * m.heat;
				const gap = t ? t.at - g.fall : Infinity;
				if (gap > 0) {
					const need = gap / speed;
					const d = Math.min(need, left);
					g.fall = d === need && t ? t.at : g.fall + d * speed;
					left -= d;
					if (g.fall >= g.ground) {
						g.fall = g.ground;
						return { out, evs: all, letters };
					}
					if (!t || d < need) {
						continue;
					}
				}
				if (!t) {
					continue;
				}
				if (m.rest) {
					break;
				}
				const whole = Math.max(0.5, chew(t, g.end, g.off));
				if (g.eaten === 0) {
					out.push({ kind: "held", thing: t.noun, letters: Math.round(whole) });
					g.eaten = 1e-6;
				}
				if (!g.off.includes("eaten") && devours(t, g.end)) {
					g.stun += NUM.sBurst;
					wear(g.end, null);
					g.endKeeps = 0;
					g.row.shift();
					g.met--;
					g.eaten = 0;
					out.push({
						kind: "chain",
						what: "eat",
						a: t.noun,
						b: "end",
						depth: 1,
					});
					react();
					continue;
				}
				const stop = t.noun === g.waits ? 0.5 : 1;
				const d = Math.min(left, Math.max(0, stop - g.eaten) * whole);
				g.eaten += d / whole;
				left -= d;
				if (g.eaten >= 1 - 1e-9) {
					const evs = g.off.includes("after")
						? []
						: rub(g.end, trait(t), !!t.stays, false, force(t));
					g.stun += stuns(evs);
					g.row.shift();
					g.met--;
					g.eaten = 0;
					out.push({
						kind: "chain",
						what: "takes after",
						a: "end",
						b: t.noun,
						depth: 1,
					});
					chain(evs, 1);
					react();
				} else if (t.noun === g.waits && g.eaten >= 0.5) {
					break;
				}
			}
		}
	}
	if (looks() !== before && m.do !== "place") {
		const e = all.filter((x) => x.a === g.spot || x.b === g.spot).pop();
		const { size, heat, noise, heart, body, water } = g.spot;
		out.push({
			kind: "ground",
			place: g.place,
			state: { size, heat, noise, heart, body, water },
			why: e?.id ?? "said",
			by: e ? (e.a === g.spot ? (e.b?.noun ?? "") : e.a.noun) : "me",
		});
	}
	return { out, evs: all, letters };
}
