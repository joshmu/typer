// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The roguelike, laid over the core through its own hook (`rules/layer.ts`): it
 * hears every event, lays things on lanes, asks its own sentences, and gives
 * orders. It changes nothing in the core. `Ride.start(setup, new Rogue(...))`.
 * Afterwards `rogue.told()` has what the finds did, for whoever draws it, and
 * `rogue.run` is the whole state.
 */

import type { Goods as Laid, Layer, Now, Order, Tune } from "../rules/layer";
import type { Path } from "../rules/paths";
import type { Event } from "../rules/ride";
import { next, type Seed } from "../rules/rnd";
import { placeAt } from "../rules/roads";
import type { Beat, Block } from "../rules/scenes";
import { blocksFor, chapterOf, type Press, shapeOf } from "../rules/teach";
import { UP_LIST, UPGRADES } from "../rules/upgrades";
import * as B from "./build";
import { FINDS } from "./finds";
import {
	add,
	type Glance,
	key as glanceKey,
	look,
	newGlance,
	type Shown,
} from "./glance";
import { STARTS } from "./heroes";
import { id as nodeId } from "./map";
import * as R from "./run";
import { rulesOf } from "./tiers";
import type { Deed, Fx } from "./types";

/**
 * How hard the end presses in each act, from its first path to its boss,
 * against the rider's own speed.
 */
export const PRESS: Press = {
	page: 0.88,
	from: [1.04, 1.125, 1.29],
	to: [1.15, 1.275, 1.48],
	fork: 0.95,
};
/**
 * The end's speed at my heel and at its furthest. Wider than the core's own: a
 * good build runs away less, and somebody in trouble is not lost at once.
 */
export const LEASH = [0.74, 1.2];
/**
 * The most letters the end can be made to stand still at once, however many
 * finds say so.
 */
export const STAND = { n: 999 };
/**
 * The first runs have fewer finds, fewer choices and rules that are not true
 * yet, so what is fair there is measured run by run. Times all of the above;
 * from the sixth run on it is 1.
 */
export const EARLY = [1, 1, 1, 1, 1];
/**
 * And for hands that are slow or quick, where that is not even already: at 40,
 * 70 and 110 words a minute.
 */
export const EVEN = [0.97, 1.022, 1.042];
export const evenly = (wpm: number) =>
	wpm < 70
		? EVEN[1] + (EVEN[0] - EVEN[1]) * Math.min(1, (70 - wpm) / 30)
		: EVEN[1] + (EVEN[2] - EVEN[1]) * Math.min(1, (wpm - 70) / 40);
/**
 * Letters between one thing to be had and the next, by run: time to see what
 * the last one does.
 */
export const REST = [0, 80];
/**
 * What a find did, or a deed of mine: for the picture, in the order it
 * happened.
 */
export type Told =
	| Fx
	| { do: "taken"; id: string; by: string }
	| { do: "caught"; n: number; by: string }
	| /** The editor has struck it out, until he is behind me. */ {
			do: "struck";
			id: string;
			by: string;
	  };
const ABSENT: Now = {
	run: 6,
	seed: 1,
	line: 0,
	chapter: 0,
	place: "field",
	scene: "",
	lead: 24,
	cap: 34,
	hat: true,
	ups: [],
	letters: 0,
};
export class Rogue implements Layer {
	run!: R.Run;
	/** Paths taken: the column I am in. */
	steps = 0;
	/**
	 * Seconds on the ride's own clock. The core has no time in what it tells a
	 * layer yet, so it is asked for.
	 */
	clock: () => number = () => 0;
	private word = "";
	private from = 0;
	private last = 0;
	private clean = true;
	private cold = true;
	private over = 0;
	private strides = 0;
	/** The letter at which something last lay beside me. */
	private lately = -999;
	private favours = 0;
	private lines = 0;
	private tell: Told[] = [];
	private glance: Glance = newGlance();
	private laid: { at: string; goods: Laid[] } = { at: "", goods: [] };
	private hands = 0;
	constructor(
		private readonly setup: Omit<R.Setup, "seed" | "place"> & {
			press?: typeof PRESS;
		} = {},
	) {}
	private wpm = 70;
	/** The last clause I rode myself. */
	private rode = "";
	private begin(seed: number, run: number, wpm = 70) {
		if (this.run) {
			return;
		}
		this.wpm = wpm;
		const lay = { seed, run };
		const { press: _, ...s } = this.setup;
		const acts = shapeOf(run, wpm).acts;
		this.run = R.start({
			...s,
			seed,
			acts,
			...(run < 3 ? { bare: true as const } : {}),
			kinds: s.kinds ?? R.kindsBy(run),
			place: (act, col, level, lane) => {
				const first = acts.slice(0, act).reduce((a, b) => a + b, 0) + 1;
				return col === 0
					? "field"
					: placeAt(lay, chapterOf(run, act, col - first), {
							col,
							level,
							lane,
						});
			},
		});
		this.run.build.purse = false;
	}
	private report(t: Told) {
		this.tell.push(t);
		add(this.glance, t);
	}
	/** What has happened since last asked. */
	told(): Told[] {
		const t = this.tell;
		this.tell = [];
		return t;
	}
	/**
	 * The same, for the picture: at most three things for any word, and the rest
	 * as one number. Ask after every key, like `told`.
	 */
	shown(): Shown {
		return look(this.glance);
	}
	blocks(now: { run: number; seed: number; wpm: number }): Block[] {
		this.begin(now.seed, now.run, now.wpm);
		const P = this.setup.press ?? PRESS;
		const k =
			rulesOf(this.run.tier).press *
			(EARLY[now.run - 1] ?? 1) *
			evenly(now.wpm);
		return blocksFor(
			now.run,
			{ ...P, from: P.from.map((x) => x * k), to: P.to.map((x) => x * k) },
			now.wpm,
		);
	}
	tune(now: Now): Tune {
		this.begin(now.seed, now.run);
		const b = this.run.build;
		const d = b.bend;
		const tiers = rulesOf(this.run.tier);
		const wants = R.asks(this.run);
		return {
			pace: this.run.plan.heat * B.haste(b),
			leash: LEASH as [number, number],
			stand: STAND.n,
			cap: Math.min(d.cap, tiers.cap),
			...(tiers.hurts !== 1 ? { hurts: tiers.hurts } : {}),
			lanes: now.run > 2,
			...(wants.length ? { wants } : {}),
			...(d.slip + tiers.slip ? { slip: d.slip + tiers.slip } : {}),
			...(d.freeHop ? { hop: 0 } : {}),
			...(d.third ? { third: true } : {}),
			...(d.both ? { both: true } : {}),
			...(d.still ? { still: d.still } : {}),
			...(d.tail ? { tail: d.tail } : {}),
			...(d.small && b.herd > 2 ? { small: d.small } : {}),
			...(d.always.length ? { always: d.always } : {}),
		};
	}
	// ------------------------------------------------------------------ the map
	private spot(p: Path): string {
		return p.dir === "back"
			? `${this.steps + 1}:back`
			: nodeId(this.steps + 1, p.level, Number(p.to.split(":")[2] ?? 0));
	}
	stops(paths: Path[], now: Now): (string | null)[] {
		this.begin(now.seed, now.run);
		const m = this.run.map;
		return paths.map((p) => {
			if (p.dir === "back") {
				return null;
			}
			const at = this.spot(p);
			const kind = m.nodes[at]?.kind ?? m.off[at] ?? "road";
			if (kind === "road" || kind === "boss" || !now.may) {
				return kind;
			}
			// a kind of stop I have never seen comes one at a time, like everything
			// else. Until there is room for it, that is open road
			if (now.may(`stop:${kind}`)) {
				now.meet?.(`stop:${kind}`);
				return kind;
			}
			if (m.nodes[at]) {
				m.nodes[at].kind = "road";
			} else {
				m.off[at] = "road";
			}
			return "road";
		});
	}
	/** Which roads there are: the map's, where the map knows. */
	may(from: string, to: string): boolean {
		const own = (x: string, col: number) => {
			const [, level, lane] = x.split(":");
			return nodeId(col, Number(level), Number(lane));
		};
		const m = this.run.map;
		const n = m.nodes[own(from, this.steps)] ?? m.nodes[this.run.at];
		const go = own(to, this.steps + 1);
		return (
			!n ||
			!m.nodes[go] ||
			(R.here(this.run).boss ? R.here(this.run) : n).to.includes(go)
		);
	}
	/**
	 * The last path I set off on: the core tells of it twice, once to ask what is
	 * there and once when it is typed.
	 */
	private seen = "";
	private go(p: Path) {
		if (this.seen === p.id) {
			return;
		}
		this.seen = p.id;
		R.enter(this.run, this.spot(p), { place: p.place, level: p.level });
		this.steps++;
		if (p.off === "secret") {
			R.secret(this.run);
		}
	}
	/**
	 * A trade, a bench, somebody very old: a sentence with a gap at the head of
	 * the path.
	 */
	beats(path: Path | null, now: Now): Beat[] | null {
		this.begin(now.seed, now.run);
		if (!path) {
			return null;
		}
		this.go(path);
		const asked = Object.values(this.run.asked);
		if (!asked.length) {
			return null;
		}
		// a wall and the way under the end have sentences of their own: there the
		// things lie on the lanes
		if (path.move === "break" || path.move === "turn") {
			for (const a of asked) {
				this.run.plan.due.push(
					a.gives
						.filter((g) => g.kind !== "nothing" && g.kind !== "leave")
						.slice(0, 2),
				);
			}
			this.run.asked = {};
			return null;
		}
		/*
		 * a bench has two questions, and slow hands get the first: the other would
		 * be another quarter of a minute sitting down
		 */
		return asked.slice(0, this.wpm < 58 ? 1 : 2).map((a) => ({
			set: "shop.buy" as const,
			line: a.line,
			on: [],
			gap: "layer" as const,
			gives: a.gives.map((g) => g.text),
			asks: a.id,
			then: { link: "and", says: a.says },
		}));
	}
	chose(text: string, beat: string): Order[] {
		const g = this.run.asked[beat]?.gives.find((x) => x.text === text);
		return g ? this.take(g) : [];
	}
	goods(now: Now, dice: Seed): Laid[] {
		this.begin(now.seed, now.run);
		if (now.run === 1) {
			return [];
		}
		const same = `${now.line} ${now.scene}`;
		if (this.laid.at === same) {
			return this.laid.goods;
		}
		const out = this.lay(now, dice);
		this.laid = { at: same, goods: out };
		return out;
	}
	private lay(now: Now, dice: Seed): Laid[] {
		const may = now.may ?? (() => true);
		const meet = now.meet ?? (() => {});
		if (!may("find") || now.letters - this.lately < (REST[now.run - 1] ?? 0)) {
			return [];
		}
		// the first thing I ever find is my own, and it lies there until I take it
		if (
			now.run === 2 &&
			!this.run.build.finds.some((h) => h.id === STARTS[this.run.hero].find)
		) {
			meet("find");
			this.lately = now.letters;
			return R.first(this.run).map((g) => ({
				id: g.id as string,
				text: g.text,
			}));
		}
		meet("find");
		const run = this.run;
		const boss = R.here(run).kind === "boss";
		const all = R.goods(
			run,
			run.plan.lines >= (boss ? 3 : 2) || now.scene === "fork",
			{ price: may("price"), side: (x) => may(`side:${x}`) },
		);
		if (all.some((g) => g.kind === "commas") && !run.build.purse) {
			if (may("comma")) {
				meet("comma");
				run.build.purse = true;
			} else {
				all.splice(0, all.length, ...all.filter((g) => g.kind !== "commas"));
			}
		}
		if (all.length) {
			this.lately = now.letters;
		}
		if (all.some((g) => g.price)) {
			meet("price");
		}
		for (const g of all) {
			if (g.kind === "side") {
				meet(`side:${g.id}`);
			}
		}
		const out: Laid[] = all.map((g) => ({
			id: g.id ?? g.text,
			text: g.text,
			...(g.price ? { price: g.price } : {}),
			...(g.whole ? { whole: true as const } : {}),
		}));
		// the core's sixteen ways to speak are still out there, now and then in
		// place of something plain
		if (!out.length && now.ups.length < 4 && next(dice) < 0.16) {
			const u = UP_LIST.filter((x) => may(`say:${x}`) && !now.ups.includes(x));
			if (u.length) {
				const id = u[Math.floor(next(dice) * u.length)];
				meet(`say:${id}`);
				return [
					{
						id: `say ${id}`,
						text: `learning to ${UPGRADES[id].say}`,
						whole: true,
					},
				];
			}
		}
		return out;
	}
	// ------------------------------------------------------------------ what is
	// heard
	private take(g: Parameters<typeof R.grab>[1]): Order[] {
		const had = this.run.build.finds.map((h) => h.id);
		const fx = R.grab(this.run, g);
		for (const h of this.run.build.finds) {
			if (!had.includes(h.id)) {
				this.report({ do: "taken", id: h.id, by: "" });
			}
		}
		return this.orders(fx);
	}
	private orders(fx: Fx[]): Order[] {
		const out: Order[] = [];
		const b = this.run.build;
		for (const e of fx) {
			this.report(e);
			const h = e.by ? b.finds.find((x) => x.id === e.by) : undefined;
			const worth =
				e.do === "hold" || e.do === "push" || e.do === "pause"
					? e.n
					: e.do === "write"
						? 4 * e.n
						: e.do === "comma"
							? 1.3 * e.n
							: e.do === "spare"
								? 1.2 * e.n
								: e.do === "safe"
									? 2 * e.n
									: e.do === "slow"
										? 8
										: 0;
			if (h) {
				h.gave += worth;
			}
			if (e.do === "comma" && e.n > 0) {
				this.run.made += e.n;
			}
			if (
				e.do === "hold" ||
				e.do === "push" ||
				e.do === "write" ||
				e.do === "safe" ||
				e.do === "spare"
			) {
				out.push({ do: e.do, n: e.n });
			} else if (e.do === "pause") {
				out.push({ do: "hold", n: e.n });
			} else if (e.do === "sky") {
				out.push({ do: "sky", what: e.what });
			} else if (e.do === "hat") {
				out.push({ do: "hat" });
			} else if (e.do === "lunge") {
				out.push({
					do: "push",
					n: -Math.max(0, b.lead - Math.max(6, b.bend.near)),
				});
			}
		}
		return out;
	}
	private did(d: Deed): Order[] {
		return this.orders(B.did(this.run.build, d));
	}
	private met(how: string): Order[] {
		return how === "step"
			? this.did("leap")
			: how === "carry"
				? this.did("friend")
				: how === "singe" || how === "warm"
					? this.did("fire")
					: how === "slide"
						? this.did("frost")
						: [];
	}
	private whole(now: Now): Order[] {
		const w = this.word;
		this.word = "";
		const b = this.run.build;
		let secs = this.last - this.from;
		this.from = this.last;
		if (this.cold) {
			secs = 0;
		}
		this.cold = false;
		const clean = this.clean;
		this.clean = true;
		if (!w) {
			return [];
		}
		this.hands++;
		const out = this.orders(
			B.word(b, w, secs < 0.02 * w.length ? 0 : secs, clean),
		);
		out.push(...this.orders(B.lead(b, now.lead)));
		if (now.lead < 5) {
			this.run.touched = true;
		}
		return out;
	}
	hear(e: Event, now: Now): Order[] | void {
		this.begin(now.seed, now.run);
		const run = this.run;
		const b = run.build;
		b.lead = now.lead;
		const t = now.time ?? this.clock();
		switch (e.kind) {
			case "key":
				if (e.good) {
					glanceKey(this.glance, e.ch === " ");
				}
				if (!e.good) {
					this.clean = false;
					B.slip(b);
					return;
				}
				if (e.ch === " ") {
					return this.whole(now);
				}
				this.word += e.ch ?? "";
				this.last = t;
				return;
			case "wrote":
				B.used(b, e.letters > e.word.length ? "small" : "tail", e.letters);
				this.cold = true;
				return;
			case "laid":
				this.cold = true;
				if (!b.purse && now.run > 1 && now.may?.("comma")) {
					now.meet?.("comma");
					b.purse = true;
				}
				if (++this.lines > 1) {
					return this.orders(R.line(run));
				}
				return;
			case "took":
				this.go(e.path);
				return;
			case "scene":
				if (
					e.id.startsWith("boss: ") &&
					run.map.nodes[`boss:${e.id.slice(6)}`]
				) {
					R.enter(run, `boss:${e.id.slice(6)}`);
					for (const h of run.build.finds) {
						if (h.crossed) {
							this.report({ do: "struck", id: h.id, by: "" });
						}
					}
				}
				return;
			case "place":
				run.where = e.id;
				return;
			case "lanes":
				if (b.bend.third) {
					B.used(b, "third", 1);
				}
				return;
			case "hop":
				if (b.bend.freeHop) {
					B.used(b, "freeHop", 0.7);
				}
				return this.did("hop");
			case "passed": {
				if (e.cell.kind !== "gift") {
					this.rode = `${e.line} ${e.col}`;
				}
				if (b.bend.still) {
					B.used(b, "still");
				}
				if (e.cell.kind !== "gift") {
					return this.met(e.cell.how);
				}
				const g = run.laid[e.cell.gift ?? ""];
				if (e.cell.gift?.startsWith("say ")) {
					return [{ do: "learn", id: e.cell.gift.slice(4) }];
				}
				if (!g) {
					return;
				}
				/*
				 * what my second shadow takes, it takes for nothing: it never buys, and
				 * never leads me off the road
				 */
				const mine = this.rode !== `${e.line} ${e.col}`;
				this.rode = `${e.line} ${e.col}`;
				if (!mine) {
					if (g.kind === "side" || (g.id && FINDS[g.id]?.curse)) {
						return;
					}
					B.used(b, "both", 4);
					delete run.laid[e.cell.gift ?? ""];
					return this.take({ ...g, price: 0 });
				}
				delete run.laid[e.cell.gift ?? ""];
				return this.take(g);
			}
			case "met":
				return this.met(e.how);
			case "said": {
				const w = e.word;
				if (b.bend.always.includes(w)) {
					B.used(b, "always");
				}
				if (w === "burning") {
					return this.did("fire");
				}
				if (w === "frozen") {
					return this.did("frost");
				}
				/*
				 * somebody I call kind is a friend when they carry me, and not a moment
				 * before: once each
				 */
				return;
			}
			case "chain":
				return e.what === "catch"
					? this.did("fire")
					: e.what === "chill" || e.what === "ice"
						? this.did("frost")
						: undefined;
			case "did":
				if (e.what === "stroke") {
					glanceKey(this.glance, true);
					this.last = t;
					return this.whole(now);
				}
				if (e.what === "over") {
					return ++this.over % 4 === 0 ? this.did("leap") : undefined;
				}
				if (e.what === "fly" || e.what === "through") {
					return this.did("leap");
				}
				if (e.what === "stride") {
					return ++this.strides % 14 === 0 ? this.did("friend") : undefined;
				}
				if (e.what === "under") {
					return this.did("dare");
				}
				return;
			case "quirk": {
				const w = e.what;
				if (
					w === "tip" ||
					w === "dry" ||
					w === "echo" ||
					w === "between" ||
					w === "cross"
				) {
					return this.did("place");
				}
				if (w === "open" || w === "glide") {
					return ++this.favours % (w === "open" ? 2 : 6) === 0
						? this.did("place")
						: undefined;
				}
				if (w === "flood" || w === "wake" || w === "bite" || w === "tear") {
					return this.did("trouble");
				}
				return;
			}
			case "hurt": {
				const n = B.caught(b);
				run.touched = true;
				const gone = R.robbed(run);
				this.report({ do: "caught", n, by: gone });
				return;
			}
		}
	}
	save(): string {
		const {
			word,
			from,
			last,
			clean,
			cold,
			over,
			strides,
			favours,
			lines,
			steps,
			hands,
			seen,
			glance,
			laid,
			lately,
			wpm,
			rode,
		} = this;
		return JSON.stringify({
			run: this.run,
			wpm,
			rode,
			glance,
			laid,
			lately,
			word,
			from,
			last,
			clean,
			cold,
			over,
			strides,
			favours,
			lines,
			steps,
			hands,
			seen,
		});
	}
	load(text: string): void {
		Object.assign(this, JSON.parse(text));
	}
	/** Words typed so far. */
	get words() {
		return this.hands;
	}
}
