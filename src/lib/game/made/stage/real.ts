// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The real game on the stage: `../rules/`'s `Ride` seen as a `Brain`. It
 * decides nothing and only renames: a ride has lines, the stage wants pieces,
 * and both say the same thing. What comes next can change under his feet: by a
 * second answer, a hop to the lane beside, a door, or the first letter of a
 * line that opens with two words. So a piece is known by its line, its place in
 * the line and its words, and one that is gone from `road()` is taken up by the
 * stage. What pictures and sound do with each event is in `../core/CORE.md`.
 */
import type { State } from "../../contract";
import type { Rogue } from "../rogue/layer";
import { SIGNS } from "../rogue/map";
import { CASTS, type PlaceId } from "../rules/content";
import { lead } from "../rules/game";
import { type Event, type Line, Ride, type Setup } from "../rules/ride";
import type { Option } from "../rules/upgrades";
import { asItComes, type Thing, thing } from "../rules/world";
import type { Brain, News, Piece, View, Way } from "./brain";

const state = (v: Thing): State => ({
	size: v.size,
	heat: v.heat,
	noise: v.noise,
	heart: v.heart,
	body: v.body,
	water: v.water,
});
const GROUND = new Set([
	"gone",
	"through",
	"slide",
	"swim",
	"climb",
	"ladder",
	"step",
	"pass",
	"carry",
	"tiptoe",
]);

export class Real implements Brain {
	readonly ride: Ride;
	private kept = new Map<string, Piece>();
	private list: Piece[] = [];
	private place = "field";
	/** What has been typed in the gap in front, one answer after another. */
	private said_: Option[] = [];
	private also: Piece[] = [];
	private of = -1;
	/** Every event the ride makes, the ones the stage has no use for as well. */
	told: (e: Event) => void = () => {};
	constructor(
		readonly setup: Setup,
		/**
		 * Finds, commas, the map and what waits at its stops: laid over the ride,
		 * and seen by nobody but the page.
		 */
		readonly rogue: Rogue | null = null,
	) {
		this.ride = Ride.start(setup, rogue);
		if (rogue) {
			rogue.clock = () => this.ride.s.time;
		}
		this.sync();
	}
	road() {
		return this.list;
	}
	wants() {
		return this.ride.wants();
	}
	view(): View {
		const v = this.ride.view();
		const row = [
			...v.behind.map((t) => ({ t, met: true })),
			...(v.under ? [{ t: v.under, met: true }] : []),
			...v.ahead.map((t) => ({ t, met: false })),
			...(v.mail ? [{ t: v.mail, met: false }] : []),
			{ t: v.end, met: false },
		];
		return {
			place: v.place,
			law: v.place,
			row: row.map(({ t, met }) => ({ noun: t.noun, state: state(t), met })),
			end: state(v.end),
			me: state(v.me),
			hat: v.hat,
			lead: v.lead,
			held: v.eaten > 0 && v.behind.length ? v.behind[0].noun : "",
			over: v.over,
			wants: this.wants(),
			pace: Math.max(3, v.wpm / 12),
			going: v.going,
			hero: v.hero,
			quirk: v.quirk,
		};
	}
	get lead() {
		return lead(this.ride.s.g);
	}
	get danger() {
		return this.ride.view().danger;
	}
	key(ch: string) {
		return this.out(this.ride.key(ch));
	}
	tick(dt: number) {
		return this.out(this.ride.tick(dt));
	}
	private out(es: Event[]): News[] {
		if (!es.length) {
			return [];
		}
		this.sync();
		for (const e of es) {
			this.told(e);
		}
		return es.filter(
			(e): e is News =>
				!["laid", "scene", "learnt", "again", "idea"].includes(e.kind),
		);
	}
	private piece(
		id: string,
		kind: Piece["kind"],
		text: string,
		about: string[],
		more: () => Partial<Piece> = () => ({}),
	): Piece {
		let p = this.kept.get(id);
		if (!p) {
			p = { id, kind, text, about, ridden: 0, missed: [], ...more() };
			this.kept.set(id, p);
		}
		return p;
	}
	/**
	 * Second and third answers to one gap. A key can both leave out a space and
	 * choose, so an answer may turn up before its rows were ever shown.
	 */
	private answers(l: Line, c: Piece) {
		const s = this.ride.s;
		if (
			s.opt &&
			s.stage !== "text" &&
			s.stage !== "gap" &&
			l.said &&
			this.said_[this.said_.length - 1] !== s.opt
		) {
			this.said_.push(s.opt);
			const n = this.said_.length;
			if (n > 1) {
				const open = this.also.find((p) => !p.text && !p.shut);
				if (open) {
					open.text = s.opt.text;
				} else {
					this.also.push(
						this.piece(`${l.n}x${n}`, "also", s.opt.text, [], () => ({
							options: [(s.opt as Option).text],
							after: this.also[this.also.length - 1]?.id ?? c.id,
						})),
					);
				}
			}
		}
		const more =
			s.stage === "joint" || s.stage === "branch"
				? s.opts
				: s.stage === "word" || s.stage === "space"
					? s.opt?.then
					: undefined;
		const open = this.also.find((p) => !p.text && !p.shut);
		if (more?.length && !open) {
			this.also.push(
				this.piece(`${l.n}x${this.said_.length + 1}`, "also", "", [], () => ({
					options: more.map((o) => o.text),
					after: this.also[this.also.length - 1]?.id ?? c.id,
				})),
			);
		}
		const all = [c, ...this.also.filter((p) => p.text)];
		const at = this.said_.length - 1;
		all.forEach((p, i) => {
			p.ridden =
				i < at || s.stage === "branch" || s.stage === "gap"
					? p.text.length + 1
					: i > at
						? 0
						: s.stage === "word"
							? Math.min(s.j, p.text.length)
							: p.text.length;
		});
	}
	private sync() {
		const s = this.ride.s;
		const lines = this.ride.lines();
		const out: Piece[] = [];
		for (const l of lines.slice(Math.max(0, s.cur - 3))) {
			if (l.scene === "again") {
				continue; // that is typed on the page at the end, not on the road
			}
			const typed =
				l.n < s.cur ? 1e9 : l.n > s.cur ? 0 : s.stage === "text" ? s.i : 1e9;
			let at = 0;
			const next = l.n ? lines[l.n - 1].next : "";
			const first = [l.link, l.result].filter(Boolean).join(" ");
			const kept = !!next && first.startsWith(next);
			const rest = kept ? first.slice(next.length).trim() : first;
			const on = (from: number): Partial<Piece> =>
				l.move === "run"
					? {}
					: {
							on: {
								move: l.move,
								by: l.by?.noun ?? "",
								line: l.n,
								at: from,
								hand: l.hand,
							},
						};
			const put = (p: Piece) => {
				p.ridden = Math.max(0, Math.min(p.text.length + 1, typed - at));
				p.missed = l.missed
					.filter((m) => m >= at && m <= at + p.text.length)
					.map((m) => m - at);
				at += p.text.length + 1;
				out.push(p);
			};
			if (kept) {
				put(this.piece(`${l.n}w ${next}`, "waits", next, l.gap.on));
			}
			const ways = [
				...l.met.map((m) => this.way(m)),
				...(this.passes.get(l.n) ?? this.passed(l)).map(
					(noun): Way => ({
						noun,
						how: noun === "bridge" ? "over" : "pass",
						with: [],
					}),
				),
			];
			const place = () => {
				const id = l.place;
				const fresh = id !== this.place;
				this.place = id;
				return fresh ? { place: id } : {};
			};
			const named = [...l.gap.on, ...l.coming, ...l.met.map((m) => m.noun)];
			const lit = (t: string) => {
				const o: [number, number][] = [];
				let c = 0;
				for (const w of t.split(" ")) {
					if (named.includes(w)) {
						o.push([c, c + w.length]);
					}
					c += w.length + 1;
				}
				return o;
			};
			if (rest) {
				put(
					this.piece(
						`${l.n}a ${rest}`,
						"road",
						rest,
						l.met.map((m) => m.noun),
						() => ({
							ends: true,
							nouns: lit(rest),
							way: ways.shift(),
							...place(),
							...on(at),
						}),
					),
				);
			}
			const x = l.lanes;
			if (x) {
				for (let c = 0; c < x.cols; c++) {
					const k = c < x.went.length ? x.went[c] : x.mine;
					const cell = x.lanes[k].cells[c];
					put(
						this.piece(
							`${l.n}m${c} ${cell.text}`,
							"road",
							cell.text,
							[],
							() => ({
								ends: true,
								nouns: lit(cell.text),
								cell: { line: l.n, col: c, lane: k, lanes: x },
								...on(at),
							}),
						),
					);
				}
			}
			if (l.setup) {
				const p = this.kept.get(`${l.n}b ${l.setup}`);
				if (p) {
					Object.assign(p, place());
				}
				put(
					this.piece(`${l.n}b ${l.setup}`, "road", l.setup, l.gap.on, () => ({
						nouns: lit(l.setup),
						way: ways.shift(),
						...place(),
						...on(at),
					})),
				);
			}
			if (l.cut !== undefined || (s.over && !l.said)) {
				continue;
			}
			const c = this.piece(
				`${l.n}c ${l.setup} ${l.gap.options.map((o) => o.text).join("/")}`,
				"choice",
				"",
				l.gap.on,
				() => {
					const v = this.ride.view();
					const front = l.scene === "boss: end" && l.gap.on[0] === "end";
					const lifts =
						l.scene === "passenger" && lines[l.n - 1]?.scene !== "passenger";
					const loops =
						l.scene === "roundabout" && lines[l.n - 1]?.scene !== "roundabout";
					return {
						options: l.gap.blank ? [] : l.gap.options.map((o) => o.text),
						red: l.gap.red,
						...(l.gap.paths
							? {
									paths: l.gap.paths.map((p) => ({
										dir: p.dir,
										hand: p.hand,
										move: p.move,
										place: p.place,
										sign:
											p.stop && p.stop !== "road" && p.stop !== "boss"
												? (SIGNS[p.stop as "gift"] ?? "")
												: "",
										by: p.by?.noun ?? "",
										...(p.by
											? { who: { noun: p.by.noun, state: p.by.state as State } }
											: {}),
									})),
								}
							: {}),
						behind:
							!loops && !front && l.coming.length === 0 && l.gap.on.length > 0,
						ends: true,
						asks: l.gap.kind,
						scene: l.scene,
						undone: !!l.gap.undone,
						brings: (front ? ["end"] : loops ? l.gap.on : l.coming).map(
							(noun) => ({
								noun,
								state:
									noun === "end"
										? state(v.end)
										: state(
												[
													...v.ahead,
													...v.behind,
													...(v.mail ? [v.mail] : []),
												].find((t) => t.noun === noun) ??
													asItComes(noun, this.ride.s.g.spot),
											),
								...(v.mail?.noun === noun ||
								(l.scene === "letter" && l.gap.on[0] === noun)
									? { far: true }
									: {}),
								...(loops ? { again: true } : {}),
								...(lifts ? { rides: true } : {}),
							}),
						),
					};
				},
			);
			if (l.n === s.cur) {
				if (!c.text && l.said) {
					this.said_ = [];
					this.also = [];
					this.of = l.n;
					c.text = (s.opt as Option)?.text ?? l.said;
				}
				if (c.text) {
					this.answers(l, c);
				}
			} else if (l.n < s.cur) {
				c.ridden = c.text.length + 1;
			}
			out.push(c);
			if (l.n === s.cur) {
				if (c.text) {
					out.push(...this.also);
				}
			} else if (l.n === this.of) {
				for (const p of this.also) {
					if (p.text) {
						p.ridden = p.text.length + 1;
					} else {
						p.shut = true;
					}
					out.push(p);
				}
			}
			if (l.n === lines.length - 1 && l.next) {
				out.push(
					this.piece(`${l.n + 1}w ${l.next}`, "waits", l.next, l.gap.on),
				);
			}
		}
		this.list = out;
		if (this.kept.size > 80) {
			for (const k of [...this.kept.keys()].slice(0, this.kept.size - 80)) {
				if (!out.some((p) => p.id === k)) {
					this.kept.delete(k);
				}
			}
		}
	}
	/**
	 * Whoever this stretch goes by without meeting: read off the moment it is
	 * laid, because the ride forgets it once it has happened.
	 */
	private passes = new Map<number, string[]>();
	private passed(l: Line): string[] {
		const p = l.marks
			.flatMap((m) => m.moves)
			.flatMap((m) => (m.do === "pass" ? [m.noun] : []));
		this.passes.set(l.n, p);
		return p;
	}
	/** The ground under the meeting, from the one word the ride gives for it. */
	private way(m: Line["met"][0]): Way {
		const v = this.ride.view();
		const t =
			m.noun === "end"
				? v.end
				: ([...(v.under ? [v.under] : []), ...v.ahead, ...v.behind].find(
						(x) => x.noun === m.noun,
					) ?? thing(m.noun));
		const how = GROUND.has(m.how)
			? m.how
			: m.way === "through"
				? "through"
				: m.way === "along"
					? "pass"
					: t.water > 0 && t.size > 0
						? "swim"
						: t.size > v.me.size
							? "climb"
							: t.heat < 0
								? "slide"
								: "step";
		return { noun: m.noun, how, with: GROUND.has(m.how) ? [] : [m.how] };
	}
	get said() {
		return this.ride.sentence().join(" ");
	}
	/**
	 * The bot takes the options in turn, and one time in two goes on when it may.
	 */
	get script() {
		const o = this.wants();
		const s = this.ride.s;
		return o[(s.cur * 7 + s.g.streak) % Math.max(1, o.length)] ?? "";
	}
}

/**
 * Who to fetch and whom to let go, from what has just happened: the places on
 * offer before one is chosen, then the one that was. `null` if nothing has
 * changed.
 */
export function company(
	ride: Ride,
	e: Event,
): { stay: string[] | null; fetch: string[] } | null {
	const folk = (id: string) => CASTS[id as PlaceId] ?? [];
	if (e.kind === "laid") {
		const l = ride.lines()[e.line];
		const near =
			l?.lanes?.lanes.flatMap((x) =>
				x.cells.flatMap((c) => (c.who ? [c.who.noun] : [])),
			) ?? [];
		const g = l?.gap;
		const more =
			g?.kind === "path"
				? (g.paths ?? []).flatMap((p) => [
						...folk(p.place),
						...(p.by ? [p.by.noun] : []),
						...(p.waits ? [p.waits] : []),
					])
				: g?.kind === "cast"
					? g.options.map((o) => o.text)
					: [];
		const fetch = [...near, ...more];
		return fetch.length ? { stay: null, fetch } : null;
	}
	if (e.kind !== "place") {
		return null;
	}
	const v = ride.view();
	const here = [
		...folk(e.id),
		...v.behind,
		...(v.under ? [v.under] : []),
		...v.ahead,
		...v.friends,
		...(v.mail ? [v.mail] : []),
	].map((t) => (typeof t === "string" ? t : t.noun));
	const stay = [...new Set([...here, ...v.coming, "hill", "editor", "bridge"])];
	return { stay, fetch: stay };
}
