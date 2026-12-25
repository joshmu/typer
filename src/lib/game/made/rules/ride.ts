// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Come True, whole, with no pictures. `key` and `tick` are the only ways in;
 * `road`, `view` and the events they return are the only ways out. Everything
 * is one plain object, so a ride can be saved in the middle and played again
 * exactly from its setup, its keys and their times.
 */
import type { Happening } from "../../contract";
import {
	CASTS,
	NOUNS,
	cast as open,
	PLACE_LIST,
	PLACES,
	type PlaceId,
	WORD_LIST,
	WORDS,
	wordFor,
} from "./content";
import { deal } from "./deal";
import {
	ahead,
	clone,
	find,
	type Game,
	lands,
	lead,
	type Move,
	newGame,
	stale,
	staleFor,
	step,
} from "./game";
import {
	type Did,
	line as endLine,
	word as endWord,
	GO,
	type Go,
	hold,
	land,
	letGo,
	letter,
	paceOn,
	pair as pickPair,
	setOff,
	slip,
	space,
	unitsOf,
	wall,
} from "./going";
import { beHero, type Felt, type Hero, TRAITS } from "./heroes";
import {
	brush,
	colAt,
	LANE,
	type LanesX,
	makeLanes,
	plainCell,
	plainLanes,
	riding,
} from "./lanes";
import type { Goods, Layer, Now, Order, Tune } from "./layer";
import { giant, goBy, RHYTHM } from "./pace";
import {
	type Going,
	type Ground,
	HEROES,
	type HeroEvent,
	type HeroId,
	type HeroView,
	type IdeaEvent,
	type LaneEvent,
	type LaneView,
	MOVE_LIST,
	MOVES,
	type MoveId,
	type Pace,
	type Path,
	type PathEvent,
	type QuirkEvent,
	type QuirkView,
	type RunMap,
	type Unit,
} from "./paths";
import {
	arrive as comeTo,
	QUIRKS,
	type Quirk,
	type Felt as Quirked,
} from "./quirks";
import { hash, int, next, pick, type Seed, shuffle, seed as sow } from "./rnd";
import {
	who as looksLike,
	mapOf,
	type Node,
	newTrail,
	nodeId,
	placeAt,
	type Trail,
	towards,
	type Way,
	ways,
} from "./roads";
import {
	type Beat,
	BLOCKS,
	type Block,
	BOSSES,
	even,
	FORK,
	type GapKind,
	INSIDE,
	LEARN,
	LESSONS,
	letters,
	PLACE,
	SCENES,
	type Scene,
	SHORT,
	SLOW,
	STRANGERS,
	TAUGHT,
	TURN,
	UNDER,
	WALL,
	type Who,
} from "./scenes";
import {
	blocksFor,
	IDEAS,
	ideasBefore,
	type Press,
	gap as pauseFor,
} from "./teach";
import {
	adjective,
	CLAUSE,
	CLOSE,
	type Facts,
	LONGEST,
	type Memory,
	type Met,
	mine,
	moving,
	named,
	newMemory,
	put,
	Teller,
	title,
} from "./tell";
import {
	type Hit,
	heads,
	type Option,
	tails,
	UP_LIST,
	UPGRADES,
	type UpId,
} from "./upgrades";
import * as V from "./voice";
import {
	type Ev,
	haste,
	type Meeting,
	meet,
	PLACE_RULES,
	type Thing,
	thing,
	wayOf,
} from "./world";

export type { Option } from "./upgrades";
export type Mode = "daily" | "short" | "blank" | "friend";
/** Kept between rides. */
export interface Saved {
	runs: number;
	finished: number;
	memory: Memory;
	/** Lessons ridden. */
	known: string[];
	/** Ways of going I have gone. */
	moves?: string[];
	/**
	 * Everything new I have met, in order (`IDEAS` in teach.ts). Left out: all
	 * that came before this run.
	 */
	ideas?: string[];
	places: string[];
	unlocks: string[];
	book: Page[];
}
/**
 * One sentence in the book. A caught one is kept too, broken off where it
 * broke.
 */
export interface Page {
	title: string;
	/** One paragraph for each place. */
	text: string[];
	won: boolean;
	why: string;
	seed: number;
	seconds: number;
	date?: string;
}
/** What a friend sends: who waits, and which words the end will use. */
export interface FriendPage {
	things: Thing[];
	words: string[];
}
export interface Setup {
	seed: number;
	saved?: Saved;
	/** Typing speed. Left out, page one listens for it. */
	wpm?: number;
	/** How fast the end comes, from the settings. Left out: even. */
	pressure?: Pressure;
	/**
	 * `fewer`: never more than one lane beside mine. Both are part of the ride:
	 * they hold from its first letter to its last, and a replay has them too.
	 */
	lanes?: "all" | "fewer";
	mode?: Mode;
	/** No end behind. */
	quiet?: boolean;
	/** Ride as something: lantern, ghost, whale, yeti. */
	as?: string;
	/** Who I am: one of ten, with a rule each. */
	hero?: HeroId;
	/** Every place has the law of the mirror. */
	liar?: boolean;
	/** Other words for the same seed. */
	voice?: number;
	page?: FriendPage;
	date?: string;
	/** From the last gap of the ride before. */
	keep?: Thing;
	first?: PlaceId;
}
export type Pressure = "gentle" | "even" | "fierce";
/**
 * Steps up or down. What each does to the share of runs won is in
 * `../numbers.md`.
 */
export const PRESSURE: Record<Pressure, number> = {
	gentle: -1,
	even: 0,
	fierce: 1,
};
/**
 * Times the end's speed: the same step is worth more to slow hands, who have
 * fewer finds to answer it with, so it is smaller for them.
 */
export const pressed = (p: Pressure, wpm: number): number =>
	1 + PRESSURE[p] * (0.035 + 0.03 * Math.min(1, Math.max(0, (wpm - 40) / 30)));
export const newSaved = (): Saved => ({
	runs: 0,
	finished: 0,
	memory: newMemory(),
	known: [],
	places: [],
	unlocks: [],
	book: [],
});
/**
 * The same page for everyone on this day, whoever they are and whatever they
 * have read.
 */
export const today = (date: string, wpm?: number): Setup => ({
	seed: hash(`come true ${date}`),
	mode: "daily",
	date,
	...(wpm ? { wpm } : {}),
});

/** The contract's events, and four of my own. */
export type Event =
	| Happening
	| PathEvent
	| LaneEvent
	| HeroEvent
	| QuirkEvent
	| IdeaEvent
	| { kind: "laid"; line: number; pace?: Pace }
	| { kind: "scene"; id: string; chapter: number }
	| { kind: "learnt"; up: UpId }
	| { kind: "again"; setup: Setup };

export interface Gap {
	kind: GapKind;
	on: string[];
	options: Option[];
	/** Nothing is shown, but these still fit. */
	blank?: true;
	red?: true;
	undone?: true;
	/** In the valley: my last word, back again. */
	echo?: string;
	/** At a fork: where each option goes. */
	paths?: Way[];
}
interface Mark {
	at: number;
	moves: Move[];
}
export interface Line {
	n: number;
	scene: string;
	chapter: number;
	place: PlaceId;
	heat: number;
	/** Turning off: the end is a long way back, and what I left is safe. */
	rest?: true;
	link: string;
	result: string;
	setup: string;
	gap: Gap;
	/** What was typed in the gap. */
	said: string;
	/** Letters that were passed over wrong. */
	missed: number[];
	marks: Mark[];
	used: string[];
	/** The opening of the line after this one: known before the choice. */
	next: string;
	/** Who is coming, before they get here. */
	coming: string[];
	/** The first of them is somebody I met before. */
	friend?: true;
	/** The clauses between the result and the setup, as I am riding them. */
	mid: string;
	lanes: LanesX | null;
	/** The name of a question a layer asked. */
	asks?: string;
	/** What this line is for. */
	pace: Pace;
	/** How I go along this line, along what, and what each word of it is. */
	move: MoveId;
	by: Path["by"];
	dir: Path["dir"];
	hand: -1 | 1;
	units: Unit[];
	/**
	 * On a glide a line opens with one of two words, on a swing with one of
	 * three.
	 */
	pair?: string[];
	nextPair?: string[];
	/**
	 * turn: letters that will be knocked out, those that have been, and when the
	 * line was laid.
	 */
	holes?: number[];
	struck?: number[];
	laid: number;
	/** I get off the path at the start of this one. */
	lands?: true;
	/** What happens the moment it begins. */
	starts: Event[];
	/**
	 * How I will get past each thing on this stretch, known as soon as it is
	 * laid.
	 */
	met: { noun: string; how: string; way: Meeting["way"] }[];
	/** The end cut it off after this many letters. */
	cut?: number;
	/** What came of each word, where it was written by hand. */
	says?: Record<string, string>;
	how?: Record<string, string>;
}
interface Plan {
	block: number;
	since: number;
	queue: Beat[];
	names: Partial<Record<Who, string>>;
	scene: string;
	deck: string[];
	recent: string[];
	bests: string[];
	mail: number;
	friends: Thing[];
	lesson: string;
	/** Where on the map I am, and the path I am on. */
	node: Node;
	back: Node | null;
	turned: number;
	path: Way | null;
	ahead: string;
	lately: MoveId[];
	trail: Trail;
	/** Lines since the last one with a gift on it. */
	dry: number;
	/**
	 * What I have met, on the road laid so far, and the letter at which the last
	 * new thing was laid.
	 */
	ideas: string[];
	newAt: number;
	/**
	 * The last fork had a new way of going: the next is for a new kind of stop,
	 * if there is one.
	 */
	turnOf: boolean;
	/** Ways into another place that have been there in this run. */
	away: number;
	/**
	 * The letter from which the next giant is due, clauses of lanes since the
	 * road was one, and whether something waits for the next lanes there are.
	 */
	greatAt: number;
	row: number;
	owes: boolean;
}
type Stage = "text" | "gap" | "word" | "space" | "joint" | "branch" | "done";
interface Loss {
	k: "meet" | "slip" | "slow" | "haste" | "hold";
	what: string;
	n: number;
	at: number;
}
interface State {
	setup: Setup;
	run: number;
	known: string[];
	memory: Memory;
	g: Game;
	r: Seed;
	plan: Plan;
	lines: Line[];
	cur: number;
	i: number;
	stage: Stage;
	opt: Option | null;
	opts: Option[];
	j: number;
	/** The word just said, and everything it has done so far. */
	word: string;
	on: string[];
	evs: Ev[];
	taken: UpId[];
	before: { plan: Plan; known: string[]; off: string[] } | null;
	crossed: boolean;
	/**
	 * What an upgrade did that no single word says: itself, become, like or swap.
	 */
	turned: string;
	time: number;
	owed: number;
	steps: number;
	log: [number, string][];
	began: boolean;
	still: number;
	heard: number;
	slip: string;
	slips: number;
	spare: string;
	cps: number;
	/**
	 * Letters a second that the end takes for my speed, reading and mistakes and
	 * all.
	 */
	pace: number;
	mark: { at: number; ground: number; deaf: number; slips: number };
	deaf: number;
	where: PlaceId;
	hp: number;
	grabbed: boolean;
	news: boolean;
	over: "" | "won" | "lost";
	why: string;
	losses: Loss[];
	feats: string[];
	words: string[];
	/** I have ridden into the end and out of the other side. */
	past: boolean;
	through: number;
	places: string[];
	lastMet: string;
	next: Setup | null;
	book: Page | null;
	held: { thing: string; letters: number };
	/**
	 * How I am going, and how my hands usually go: seconds a letter, and how
	 * uneven.
	 */
	go: Go;
	tempo: number;
	uneven: number;
	keyAt: number;
	dt: number | null;
	lastCh: string;
	moves: string[];
	paths: number;
	hops: number;
	/** I came into this cell from another lane. */
	out: boolean;
	along: [from: number, about: number];
	/**
	 * How often my fingers slip, and how much my speed comes and goes from one
	 * stretch to the next: the end allows for both, so only a worse day than
	 * usual costs anything.
	 */
	slipping: number;
	rough: number;
	/**
	 * Given by a layer: words that will write themselves, cells and mistakes that
	 * will cost nothing. And letters the road has just written, which the hands
	 * may type anyway.
	 */
	writes: number;
	safe: number;
	spares: number;
	ghost: string;
	layer: string;
	/** Hands that get a shorter run. */
	slow: boolean;
	hero: Hero | null;
	/** What this place does, and the small lights I have. */
	quirk: Quirk;
	lights: number;
	tally: Record<string, number>;
	/** Ideas told of so far: the rest are on road not reached. */
	told: number;
	/** The place whose own game is on, or "". */
	law: string;
	/**
	 * This is the first time: nothing about the way I go, or about this place,
	 * can cost me anything.
	 */
	newMove: boolean;
	newLaw: boolean;
	/** The nursery has woken, and it will show as soon as it can. */
	rouse: boolean;
}
/**
 * Steps in a second. Time only moves in these, so frame rate changes nothing.
 */
const HZ = 60;
/**
 * The end leans in to hear, this long, before I say a word. The same for fast
 * hands and slow ones.
 */
const LISTENS = 0.6;
/**
 * Seconds a letter that no typing test counts: wrong keys, glances ahead. Fast
 * hands pay the same seconds, so for them it is more letters.
 */
const TAX = 0.018;
/**
 * The end keeps my pace: each stretch moves its idea of my speed this much of
 * the way. A sprint gains ground now; a slow evening is not a lost one.
 */
const FOLLOWS = 0.12;
/**
 * It comes a little slower when it is close, and faster when it is far behind,
 * so the end is always in the picture.
 */
const NEAR = 0.84;
const FAR = 1.16;
const IDLE = 1.6;
/**
 * Hands slower than this many words a minute get less said between one giant
 * and the next.
 */
const SLOWLY = 58;
const LEAD = 24;
const CAP = 34;
/**
 * The first two runs, without a layer: how hard the end presses in each act.
 */
const PRESS: Press = {
	page: 0.869,
	from: [0.975, 1.04, 1.1],
	to: [1.056, 1.085, 1.159],
	fork: 0.96,
};
/**
 * For somebody new, by run: how fast the end is, and how much longer it
 * listens. In the first two runs a third of the rules are not true yet, which
 * already makes them easier.
 */
const EASE: [heat: number, listens: number][] = [
	[1.09, 0.5],
	[1.07, 0.35],
	[0.98, 0.25],
	[0.98, 0.15],
	[0.98, 0.1],
	[0.99, 0.05],
];

export interface Piece {
	line: number;
	kind:
		| "road"
		| /** The clauses of the lane I am in: `lines()[line].lanes` has the ones beside it. */ "lane"
		| "choice"
		| "waits"
		| /** The two words a line may open with. */ "pair";
	text: string;
	/** The clause stops here: a step or a bend. */
	ends: boolean;
	/** Who it is about. */
	about: string[];
	/** Letters of it already ridden. */
	ridden: number;
	missed: number[];
	options?: Option[];
	red?: true;
	blank?: true;
}

export class Ride {
	private out: Event[] = [];
	private heard = 0;
	private constructor(
		readonly s: State,
		private readonly over: Layer | null = null,
	) {}
	static start(setup: Setup, layer: Layer | null = null): Ride {
		const saved: Saved =
			setup.mode === "daily"
				? {
						...newSaved(),
						runs: 8,
						known: LESSONS.map((l) => l.id),
						moves: Object.keys(MOVES),
					}
				: (setup.saved ?? newSaved());
		const known = [...saved.known];
		const run = saved.runs + 1;
		const ideas =
			setup.mode === "daily"
				? Object.keys(IDEAS)
				: [...(saved.ideas ?? ideasBefore(run))];
		if (!ideas.includes("place:field")) {
			ideas.push("place:field");
		}
		const off = TAUGHT.filter(
			(x) => !LESSONS.some((l) => l.rules.includes(x) && known.includes(l.id)),
		);
		off.push(...placeOff(run));
		const g = newGame(off, LEAD, CAP, setup.as);
		if (setup.liar) {
			g.place = "mirror";
		}
		const wpm = setup.wpm ?? 40;
		const friends = [
			...(setup.page?.things ?? []),
			...(setup.keep ? [setup.keep] : []),
		].map((v) => ({ ...v }));
		const s: State = {
			setup,
			run,
			known,
			memory: { tick: saved.memory.tick, seen: { ...saved.memory.seen } },
			g,
			r: sow(setup.seed),
			plan: {
				block: -1,
				since: 0,
				queue: [],
				names: {},
				scene: "",
				deck: [],
				recent: [],
				bests: [],
				mail: 0,
				friends,
				lesson: "",
				node: { col: 0, level: 0, lane: 0 },
				back: null,
				turned: 0,
				path: null,
				ahead: "",
				lately: [],
				trail: newTrail(),
				dry: 0,
				ideas,
				newAt: 0,
				turnOf: false,
				greatAt: 0,
				row: 0,
				owes: false,
				away: 0,
			},
			lines: [],
			cur: 0,
			i: 0,
			stage: "text",
			opt: null,
			opts: [],
			j: 0,
			word: "",
			on: [],
			evs: [],
			taken: [],
			before: null,
			crossed: false,
			turned: "",
			time: 0,
			owed: 0,
			steps: 0,
			log: [],
			began: false,
			still: 0,
			heard: 0,
			slip: "",
			slips: 0,
			spare: "",
			cps: (wpm * 5) / 60,
			pace: 1 / (12 / wpm + TAX),
			mark: { at: 0, ground: 0, deaf: 0, slips: 0 },
			deaf: 0,
			where: "field",
			hp: 2,
			grabbed: false,
			news: false,
			over: "",
			why: "",
			losses: [],
			feats: [],
			words: [],
			past: false,
			through: 0,
			places: ["field"],
			lastMet: "",
			next: null,
			book: null,
			held: { thing: "", letters: 0 },
			go: setOff("run", null, 1, { usual: 12 / wpm, uneven: 0.28 }, null),
			tempo: 12 / wpm,
			uneven: 0.28,
			keyAt: 0,
			dt: null,
			lastCh: "",
			moves: [...(saved.moves ?? [])],
			paths: 0,
			hops: 0,
			out: false,
			along: [0, 1],
			writes: 0,
			safe: 0,
			spares: 0,
			ghost: "",
			layer: "",
			slow: false,
			slipping: slipsAt(wpm),
			rough: ROUGH,
			quirk: comeTo("field"),
			lights: 0,
			hero: setup.hero ? beHero(setup.hero) : null,
			tally: {},
			told: ideas.length,
			law: run > 1 && ideas.includes("law:field") ? "field" : "",
			newMove: false,
			newLaw: false,
			rouse: false,
		};
		const ride = new Ride(s, layer);
		ride.lay(false);
		ride.out.push(
			{ kind: "scene", id: s.lines[0].scene, chapter: 0 },
			{ kind: "place", id: g.place },
		);
		return ride;
	}
	/** Everything, as text. */
	save(): string {
		this.s.layer = this.over?.save?.() ?? "";
		return JSON.stringify(this.s);
	}
	static resume(text: string, layer: Layer | null = null): Ride {
		const s = JSON.parse(text) as State;
		if (s.layer) {
			layer?.load?.(s.layer);
		}
		return new Ride(s, layer);
	}
	/** The same ride again, from what was typed and when. */
	static replay(
		setup: Setup,
		log: [number, string][],
		steps = 0,
		layer: Layer | null = null,
	): { ride: Ride; events: Event[] } {
		const ride = Ride.start(setup, layer);
		const events: Event[] = [];
		for (const [n, ch] of log) {
			for (let k = 0; k < n; k++) {
				ride.beat();
				if (ride.heard < ride.out.length) {
					ride.listen();
				}
			}
			events.push(...ride.take());
			events.push(...ride.key(ch));
		}
		for (let k = 0; k < steps; k++) {
			ride.beat();
		}
		events.push(...ride.take());
		return { ride, events };
	}
	private take(): Event[] {
		this.listen();
		const o = this.out;
		this.out = [];
		this.heard = 0;
		return o;
	}
	/**
	 * Tells the layer what has happened, and does what it says, until it has
	 * nothing more to say.
	 */
	private listen() {
		const l = this.over;
		if (!l?.hear) {
			return;
		}
		for (let k = 0; this.heard < this.out.length && k < 400; k++) {
			const os = l.hear(this.out[this.heard++], this.now());
			if (os) {
				this.obey(os);
			}
		}
		this.heard = this.out.length;
	}
	private now(): Now {
		const s = this.s;
		const l = s.lines[s.cur];
		return {
			run: s.run,
			seed: s.setup.seed,
			line: s.cur,
			chapter: l?.chapter ?? 0,
			place: s.where,
			scene: l?.scene ?? "",
			lead: lead(s.g),
			cap: s.g.cap,
			hat: s.hp > 1,
			ups: s.g.ups,
			letters: s.g.ground,
			time: s.time,
			...(s.setup.lanes === "fewer" ? { room: 1 as const } : {}),
			may: this.may,
			meet: this.meet,
		};
	}
	/**
	 * Whether I know this, or may meet it now: it is due, and the last new thing
	 * has had its time.
	 */
	private may = (id: string): boolean => {
		const p = this.s.plan;
		const i = IDEAS[id];
		/*
		 * from run four on every run has a way into another place, so the first
		 * door goes before anything else that is new
		 */
		if (
			i &&
			id !== "cell:door" &&
			this.s.run >= RHYTHM.into &&
			!p.ideas.includes("cell:door") &&
			!p.ideas.includes(id) &&
			(this.blocks()[p.block]?.chapter ?? 0) > 1
		) {
			return false;
		}
		return (
			!i ||
			p.ideas.includes(id) ||
			(i.run <= this.s.run &&
				!i.needs?.some((x) => !p.ideas.includes(x)) &&
				this.s.g.ground - p.newAt >= pauseFor(this.s.run) * this.s.cps)
		);
	};
	/** It is on the road from here on. */
	private meet = (id: string): void => {
		const p = this.s.plan;
		if (!IDEAS[id] || p.ideas.includes(id)) {
			return;
		}
		p.ideas.push(id);
		p.newAt = this.s.g.ground;
	};
	/** Lays it if there is room for it. */
	private brings(id: string): boolean {
		if (!this.may(id)) {
			return false;
		}
		this.meet(id);
		return true;
	}
	/**
	 * I am in this place from now on. The first time is for looking at it: what
	 * it does to typing comes on a later visit.
	 */
	private comeInto(id: string) {
		const s = this.s;
		const law = `law:${id}`;
		const seen = s.plan.ideas.includes(`place:${id}`);
		if (!seen) {
			this.meet(`place:${id}`);
		}
		s.newLaw = !s.plan.ideas.includes(law);
		s.law = s.run > 1 && seen && this.brings(law) ? id : "";
	}
	private tune(): Tune {
		return this.over?.tune?.(this.now()) ?? {};
	}
	private obey(os: Order[]) {
		const s = this.s;
		const g = s.g;
		for (const o of os) {
			switch (o.do) {
				case "hold":
					g.stun = Math.max(
						g.stun,
						Math.min(g.stun + o.n, this.tune().stand ?? 999),
					);
					break;
				case "push":
					step(g, { do: "gain", letters: o.n });
					break;
				case "write":
					s.writes += o.n;
					break;
				case "safe":
					s.safe += o.n;
					break;
				case "spare":
					s.spares += o.n;
					break;
				case "hat":
					if (s.hp < 2) {
						s.hp = 2;
					}
					break;
				case "learn":
					if (UPGRADES[o.id as UpId]) {
						step(g, { do: "up", id: o.id as UpId });
					}
					break;
				case "sky": {
					const r = step(g, { do: "sky", heat: o.what === "fire" ? 1 : -1 });
					this.out.push(...r.out);
					break;
				}
			}
		}
		this.floor();
	}
	/**
	 * Words that write themselves: whole ones, the ends of long ones, and as many
	 * as I am owed. Never a choice.
	 */
	private ghosts() {
		const s = this.s;
		const t = this.tune();
		const ice = () => (s.go.move === "slide" ? s.go.clean : 0);
		for (
			let k = 0;
			k < 60 && (s.writes > 0 || t.tail || t.small || ice() >= GO.spaces);
			k++
		) {
			if (
				ice() >= GO.spaces &&
				s.stage === "text" &&
				this.text()[s.i] === " "
			) {
				s.dt = null;
				this.good(" ");
				s.mark.ground++;
				continue;
			}
			if (s.stage !== "text" && s.stage !== "word") {
				return;
			}
			const text = s.stage === "text" ? this.text() : (s.opt as Option).text;
			const i = s.stage === "text" ? s.i : s.j;
			const a = text.lastIndexOf(" ", i - 1) + 1;
			const z = text.indexOf(" ", i) < 0 ? text.length : text.indexOf(" ", i);
			const typed = i - a;
			if (text[i] === " " || i >= z) {
				return;
			}
			const whole =
				typed === 0 && s.stage === "text" && this.lanesAt(i).length < 2;
			const owed = whole && s.writes > 0;
			if (
				!owed &&
				!(
					whole &&
					z - a <= Math.max(t.small ?? 0, ice() >= GO.words ? GO.small : 0)
				) &&
				!(t.tail && typed >= t.tail && z > i)
			) {
				return;
			}
			if (owed) {
				s.writes--;
			}
			const rest = text.slice(i, z);
			for (const c of rest) {
				s.dt = null;
				this.good(c);
			}
			let n = rest.length;
			if (
				whole &&
				s.stage === "text" &&
				this.text()[s.i] === " " &&
				s.i < this.text().length - 1
			) {
				s.dt = null;
				this.good(" ");
				n++;
			}
			s.mark.ground += n;
			/* nobody typed these, so they are not my speed */
			s.ghost = (s.ghost + rest).slice(-16);
			this.out.push({ kind: "wrote", word: text.slice(a, z), letters: n });
			if (!whole) {
				return;
			}
		}
	}

	// ------------------------------------------------------------------ typing

	/**
	 * One letter or a space. Anything longer, "Backspace" for one, does nothing
	 * and costs nothing.
	 */
	key(ch: string): Event[] {
		const out = this.press(ch);
		if ((!this.over && this.s.go.move !== "slide") || this.s.stage === "done") {
			return out;
		}
		this.ghosts();
		out.push(...this.take());
		return out;
	}
	private press(ch: string): Event[] {
		const s = this.s;
		if (s.stage === "done" || ch.length !== 1) {
			return this.take();
		}
		s.log.push([s.steps, ch]);
		s.steps = 0;
		s.began = true;
		const c = ch.toLowerCase();
		const want = this.wants();
		const spare = s.spare;
		s.spare = "";
		s.dt =
			(s.stage === "gap" && s.opts.length > 1) ||
			(s.stage === "branch" && s.opts.length > 0) ||
			s.keyAt === 0
				? null
				: s.time - s.keyAt;
		s.keyAt = Math.max(1e-6, s.time);
		// the road wrote it already, and the hands were on their way
		if (s.ghost && !want.includes(c)) {
			const k = s.ghost.indexOf(c);
			if (k >= 0 || c === " ") {
				s.ghost = k >= 0 ? s.ghost.slice(k + 1) : "";
				return this.take();
			}
		}
		if (s.ghost && want.includes(c)) {
			s.ghost = "";
		}
		// under water the space bar is only for breathing
		if (
			c === " " &&
			!want.includes(" ") &&
			s.go.move === "swim" &&
			s.lastCh !== " " &&
			(s.stage === "text" || s.stage === "word")
		) {
			s.lastCh = c;
			this.did(space(s.go, false, s.dt));
			return this.take();
		}
		s.lastCh = c;
		s.slipping += ((want.includes(c) ? 0 : 1) - s.slipping) / 200;
		if (want.includes(c)) {
			const swapped = s.slip && s.slip === this.after(1) ? s.slip : "";
			this.good(c);
			if (swapped && this.wants()[0] === swapped && s.stage !== "gap") {
				this.good(swapped);
				s.spare = swapped;
			}
			s.slip = "";
			s.slips = 0;
		}
		// a space too many, or a letter the road already filled in
		else if (
			(c === " " &&
				this.last() === " " &&
				!(s.slips > 0 && this.after(1) === " ")) ||
			c === spare
		) {
			return this.take();
		}
		// a space left out
		else if (want.includes(" ") && this.beyond().includes(c)) {
			this.good(" ");
			this.good(c);
			s.slip = "";
			s.slips = 0;
		}
		// some letters wrong, and the hands went on: so does the road
		else if (s.slips > 0 && this.skip(s.slips, c)) {
			s.slip = "";
			s.slips = 0;
		}
		// one letter left out: this is the second one after it
		else if (
			s.slip &&
			s.slip === this.after(1) &&
			this.after(2) === c &&
			this.after(0) !== " "
		) {
			this.miss(1);
			this.good(s.slip);
			this.good(c);
			s.slip = "";
			s.slips = 0;
		}
		// the word came out wrong, and the space bar says it is over
		else if (
			s.slips > 0 &&
			c === " " &&
			[1, 2, 3].some((k) => this.skip(k, " "))
		) {
			s.slip = "";
			s.slips = 0;
		} else {
			s.slip = c;
			s.slips++;
			step(s.g, { do: "key", good: false });
			if (s.spares > 0) {
				s.spares--;
				step(s.g, { do: "gain", letters: 1 });
			} else {
				const more = this.tune().slip;
				if (more) {
					step(s.g, { do: "gain", letters: -more });
				}
			}
			this.out.push({ kind: "key", good: false, streak: 0, ch: c });
			{
				const l = this.line();
				const k = s.stage === "text" && l.struck ? l.struck.indexOf(s.i) : -1;
				if (k >= 0 && l.struck) {
					l.struck[k] = -1;
					this.out.push({ kind: "shown", line: l.n, at: s.i });
				}
			}
			this.did(slip(s.go, s.dt));
			this.count("slips");
			this.quirked(this.law()?.slip?.(s.quirk));
			if (s.hero) {
				this.trait(TRAITS[s.hero.id].slip?.(s.hero));
				s.hero.bad++;
			}
			s.losses.push({ k: "slip", what: c, n: 1, at: s.g.ground });
			this.floor();
		}
		return this.take();
	}
	/** Time goes by. Any size of step gives the same ride. */
	tick(dt: number): Event[] {
		const s = this.s;
		s.owed += Math.max(0, dt);
		const n = Math.floor(s.owed * HZ + 1e-6);
		s.owed -= n / HZ;
		for (let i = 0; i < n; i++) {
			this.beat();
			if (this.heard < this.out.length) {
				this.listen();
			}
		}
		return this.take();
	}

	private line(): Line {
		return this.s.lines[this.s.cur];
	}
	private text(l = this.line()): string {
		return `${[l.link, l.result, l.mid, l.setup].filter(Boolean).join(" ")} `;
	}
	private last(): string {
		const s = this.s;
		return s.stage === "text"
			? s.i
				? this.text()[s.i - 1]
				: " "
			: s.stage === "gap" || s.stage === "branch"
				? " "
				: s.stage === "word"
					? (s.opt as Option).text[s.j - 1]
					: "x";
	}
	/** Letters that would be right now. */
	wants(): string[] {
		const s = this.s;
		const on = () => this.opens();
		return s.stage === "text"
			? this.lanesAt(s.i)
			: s.stage === "word"
				? [(s.opt as Option).text[s.j]]
				: s.stage === "gap"
					? s.opts.map((o) => o.text[0])
					: s.stage === "branch"
						? [...s.opts.map((o) => o.text[0]), ...on()]
						: s.stage === "done"
							? []
							: [" "];
	}
	/** Letters that would be right after a space. */
	private beyond(): string[] {
		const s = this.s;
		const firsts = (os: Option[]) => os.map((o) => o.text[0]);
		if (s.stage === "text") {
			const t = this.text();
			return s.i + 1 < t.length
				? this.lanesAt(s.i + 1)
				: firsts(this.line().gap.options);
		}
		if (s.stage === "word") {
			return [(s.opt as Option).text[s.j + 1]];
		}
		if (s.stage === "space") {
			return firsts(s.opt?.then ?? []);
		}
		return [...firsts(s.opts), ...this.opens()];
	}
	/**
	 * What the next line may start with: one letter, or on a glide one of two.
	 */
	private opens(): string[] {
		const l = this.s.lines[this.s.cur + 1];
		return !l ? [] : l.pair ? l.pair.map((x) => x[0]) : [this.text(l)[0]];
	}
	/**
	 * The letters that fit here: mine first, and where a clause begins, the ones
	 * beside me.
	 */
	private lanesAt(i: number): string[] {
		const own = this.beside_(i);
		const over = own.length < 2 ? this.over_(i) : 0;
		const t = this.text();
		if (over && t[over] !== own[0]) {
			return [...own, t[over]];
		}
		if (t[i] === " " && this.mayHold(i)) {
			return [" ", ...this.beside_(i + 1)];
		}
		return own;
	}
	/**
	 * leap: with a run-up, where the word after the next little one begins. Not
	 * over a choice of lanes.
	 */
	private over_(i: number): number {
		const s = this.s;
		const g = s.go;
		if (g.move !== "leap" || !g.carry || s.stage !== "text" || i !== s.i) {
			return 0;
		}
		const t = this.text();
		if (i && t[i - 1] !== " ") {
			return 0;
		}
		const z = t.indexOf(" ", i);
		if (z < 0 || z - i > GO.little || z + 1 >= t.length) {
			return 0;
		}
		const x = this.line().lanes;
		if (x) {
			for (let c = x.done; c < x.cols; c++) {
				const at = colAt(x, c);
				if (at >= i && at <= z + 1) {
					return 0;
				}
			}
		}
		return z + 1;
	}
	/** swim: a breath in the middle of a line may be left out. */
	private mayHold(i: number): boolean {
		return (
			this.s.go.move === "swim" &&
			this.s.stage === "text" &&
			i === this.s.i &&
			i < this.text().length - 1
		);
	}
	/** The letters of the lanes side by side. */
	private beside_(i: number): string[] {
		const l = this.line();
		const mine = this.text(l)[i];
		const x = l.lanes;
		if (!x || i < x.at) {
			return [mine];
		}
		for (let c = x.done; c < x.cols; c++) {
			if (colAt(x, c) === i) {
				return [
					mine,
					...x.lanes
						.filter(
							(_, k) => k !== x.mine && !this.shut(x.lanes.length).includes(k),
						)
						.map((y) => y.cells[c].text[0]),
				];
			}
		}
		return [mine];
	}
	/** Lanes this place has closed for now. */
	private shut(n: number): number[] {
		const law = this.law();
		return law?.shut?.(this.s.quirk, n) ?? [];
	}
	private law() {
		return this.s.law === this.s.quirk.place
			? QUIRKS[this.s.quirk.place]
			: null;
	}
	private quirked(all?: Quirked[]) {
		const s = this.s;
		if (!all?.length) {
			return;
		}
		for (const x of all) {
			if (x.gain < 0 && s.newLaw) {
				x.gain = 0;
			} else if (x.gain < 0 && x.what !== "tear") {
				x.gain *= this.usual();
			}
			if (x.gain) {
				step(s.g, { do: "gain", letters: x.gain });
			}
			if (x.what === "wake" && !s.newLaw) {
				s.rouse = true;
			}
			this.count(`quirk:${x.what}`);
			this.out.push({
				kind: "quirk",
				place: s.quirk.place,
				what: x.what,
				k: x.k,
				gain: Math.round(x.gain * 100) / 100,
				...(x.lane === undefined ? {} : { lane: x.lane }),
			});
		}
		this.floor();
	}
	/** Into the lane that begins like that, if there is one. */
	private hop(ch: string) {
		const s = this.s;
		const l = this.line();
		const x = l.lanes;
		if (!x || s.i < x.at || this.text(l)[s.i] === ch) {
			return;
		}
		const c = Array.from({ length: x.cols }, (_, k) => k).find(
			(k) => k >= x.done && colAt(x, k) === s.i,
		);
		if (c === undefined) {
			return;
		}
		const shut = this.shut(x.lanes.length);
		const to = x.lanes.findIndex(
			(y, k) => y.cells[c].text[0] === ch && !shut.includes(k),
		);
		if (to < 0) {
			return;
		}
		const from = x.mine;
		x.mine = to;
		l.mid = riding(x);
		l.units = this.units(l);
		s.hops++;
		s.out = true;
		this.out.push({ kind: "hop", line: l.n, col: c, from, to });
		{
			const k = (this.tune().hop ?? 1) * (this.law()?.hop ?? 1);
			if (k) {
				step(s.g, { do: "gain", letters: LANE.hop * k });
			}
		}
		this.quirked(this.law()?.hops?.(s.quirk, from));
		if (x.lanes[to].mirror) {
			this.quirked([{ what: "cross", k: 1, gain: 0 }]);
		}
	}
	/** Past the end of a clause, and past whoever stood there. */
	private passed() {
		const s = this.s;
		const l = this.line();
		const x = l.lanes;
		if (!x) {
			return;
		}
		while (x.done < x.cols) {
			const c = x.done;
			const cell = x.lanes[x.mine].cells[c];
			if (s.i < colAt(x, c) + cell.text.length + 1) {
				return;
			}
			x.went.push(x.mine);
			x.done++;
			let gain = cell.gain;
			const g = s.g;
			// what it comes to now: I may not be who I was when the lane was laid
			if (cell.thing) {
				const now = brush(cell.thing, g.me, g.off);
				gain +=
					(now.gain - cell.was) * (s.hero ? (TRAITS[s.hero.id].meets ?? 1) : 1);
				if (!cell.chosen) {
					cell.how = now.how;
				}
				this.out.push(...step(g, { do: "brush", thing: cell.thing }).out);
			}
			const t = this.tune();
			gain *= gain < 0 ? (t.hurts ?? 1) : (t.helps ?? 1);
			if (t.still && !s.out) {
				gain -= t.still;
			}
			s.out = false;
			if (gain < 0 && s.safe > 0) {
				s.safe--;
				gain = 0;
			}
			if (gain) {
				step(g, { do: "gain", letters: gain });
			}
			if (gain <= -1) {
				s.losses.push({
					k: "meet",
					what: `${cell.kind === "thing" ? cell.how : cell.kind} ${cell.who?.noun ?? "end"}`,
					n: -gain,
					at: g.ground,
				});
			}
			this.out.push({
				kind: "passed",
				line: l.n,
				col: c,
				lane: x.mine,
				cell: plainCell(cell),
				gain: Math.round(gain * 10) / 10,
			});
			if (cell.how === "through") {
				this.through();
			}
			if (cell.how === "step" && cell.who?.noun === "whale") {
				this.feat("whale");
			}
			for (const y of t.both ? x.lanes.map((z) => z.cells[c]) : [cell]) {
				if (y.kind === "gift" && y.gift) {
					const up = y.gift as UpId;
					if (UPGRADES[up]) {
						step(g, { do: "up", id: up });
						this.out.push({ kind: "learnt", up });
					}
					if (y !== cell) {
						this.out.push({
							kind: "passed",
							line: l.n,
							col: c,
							lane: x.lanes.findIndex((z) => z.cells[c] === y),
							cell: plainCell(y),
							gain: 0,
						});
					}
				}
			}
			if (cell.kind === "light") {
				s.lights++;
			}
			if (s.quirk.carried === 1) {
				s.quirk.carried = 2;
			} else if (s.quirk.carried === 2) {
				s.quirk.carried = 0;
			}
			if (cell.kind === "door" && cell.place) {
				this.door(cell.place as PlaceId, l);
			}
			this.floor();
		}
	}
	/** Out of one place and into another in the middle of a line. */
	private door(id: PlaceId, l: Line) {
		const s = this.s;
		const p = s.plan;
		const m = this.shape();
		const n = (
			[
				[1, 0],
				[0, 0],
				[-1, 0],
				[0, 1],
			] as [Node["level"], 0 | 1][]
		)
			.map(([level, lane]) => ({ col: p.node.col, level, lane }))
			.find((x) => placeAt(m, l.chapter, x) === id);
		if (n) {
			p.trail.took.push({
				from: nodeId(p.node),
				to: nodeId(n),
				move: s.go.move,
			});
			p.node = n;
		}
		s.where = id;
		s.places.push(id);
		this.comeInto(id);
		l.place = id;
		for (const x of s.lines) {
			if (x.n > l.n) {
				x.place = id;
			}
		}
		this.out.push(...step(s.g, { do: "place", id }).out);
		if (s.setup.liar) {
			s.g.place = "mirror";
		}
		s.quirk = comeTo(id);
		this.count("doors");
	}
	/**
	 * The letter k further on, inside this stretch only: a choice is never
	 * guessed.
	 */
	private after(k: number): string | undefined {
		const s = this.s;
		return s.stage === "text"
			? this.text()[s.i + k]
			: s.stage === "word"
				? (s.opt as Option).text[s.j + k]
				: undefined;
	}
	/**
	 * Over `n` letters that were never typed right, if what was typed now comes
	 * after them in the same word.
	 */
	private skip(n: number, c: string): boolean {
		if (n > 3 || this.after(n) !== c) {
			return false;
		}
		for (let k = 0; k < n; k++) {
			if ((this.after(k) ?? " ") === " ") {
				return false;
			}
		}
		this.miss(n);
		this.good(c);
		return true;
	}
	/** Passed over, not ridden: no ground is won. */
	private miss(n: number) {
		const s = this.s;
		s.go.bad = true;
		for (let k = 0; k < n; k++) {
			if (s.stage === "text") {
				this.line().missed.push(s.i);
				s.i++;
				this.pass();
			} else {
				s.j++;
			}
		}
	}
	private good(c: string) {
		const s = this.s;
		step(s.g, { do: "key", good: true });
		s.still = 0;
		if (s.g.streak === 80) {
			this.feat("clean");
		}
		const here = this.line();
		const was =
			s.stage === "text" && here.struck ? here.struck.indexOf(s.i) : -1;
		this.out.push({ kind: "key", good: true, streak: s.g.streak, ch: c });
		switch (s.stage) {
			case "text":
				if (c !== " " && this.text()[s.i] === " " && this.mayHold(s.i)) {
					this.did(hold(s.go));
					s.i++;
					this.pass();
					this.wordEnd();
				}
				this.skipOver(c);
				this.hop(c);
				s.i++;
				this.pass();
				if (c === " ") {
					this.wordEnd();
				}
				break;
			case "branch": {
				const o = s.opts.find((x) => x.text[0] === c);
				if (o) {
					this.choose(o);
				} else {
					this.move(c);
				}
				break;
			}
			case "gap":
				this.choose(s.opts.find((x) => x.text[0] === c) as Option);
				break;
			case "word":
				s.j++;
				if (c === " ") {
					this.wordEnd();
				}
				break;
			case "space":
				this.line().said += " ";
				s.opts = (s.opt as Option).then as Option[];
				s.stage = "gap";
				s.heard = 0;
				this.wordEnd();
				break;
			case "joint":
				s.stage = "branch";
				this.wordEnd();
				if (s.go.move === "swing" && s.lines[s.cur + 1]?.pair) {
					s.go.rope = s.time;
				}
				break;
		}
		if (was >= 0) {
			this.did([{ what: "knew", word: "", k: 1, gain: GO.knew }]);
		}
		this.felt(c);
		if (s.stage === "text" && s.i >= this.text().length) {
			s.stage = "gap";
			s.opts = this.line().gap.options;
			s.heard = 0;
			if (s.go.move === "swing" && s.opts.length > 1) {
				s.go.rope = s.time;
			}
		} else if (s.stage === "word") {
			this.spelt();
		}
	}
	/** Right over a little word, and onto the one behind it. */
	private skipOver(c: string) {
		const s = this.s;
		const z = this.over_(s.i);
		const t = this.text();
		if (!z || t[s.i] === c || t[z] !== c) {
			if (s.go.n === 0 && c !== " ") {
				s.go.carry = false;
			}
			return;
		}
		const w = t.slice(s.i, z - 1);
		s.i = z;
		s.go.carry = false;
		this.pass();
		this.did([{ what: "far", word: w, k: 1, gain: w.length + 1 + GO.far }]);
	}
	/** What that letter was, in the way I am going, and for who I am. */
	private felt(c: string) {
		const s = this.s;
		const dt = s.dt;
		s.dt = 0;
		const h = s.hero;
		const law = h ? TRAITS[h.id] : null;
		const text =
			s.stage === "text"
				? this.text()
				: s.stage === "word"
					? (s.opt as Option).text
					: "";
		const at = s.stage === "text" ? s.i : s.j;
		if (h && law && dt) {
			this.trait(law.letter?.(h, dt / s.tempo, s.uneven));
		}
		const here = this.law();
		if (here && dt) {
			this.quirked(here.letter?.(s.quirk, dt / s.tempo));
		}
		if (c === " ") {
			this.did(space(s.go, true, dt));
			return;
		}
		const usual = s.tempo;
		if (dt !== null && dt > 0 && dt < 1.5) {
			const off = Math.abs(Math.log(dt / s.tempo));
			s.tempo += (dt - s.tempo) * 0.03;
			s.uneven += (Math.min(1.2, off) - s.uneven) * 0.02;
		}
		this.did(letter(s.go, dt));
		if (!text || (at < text.length && text[at] !== " ")) {
			return;
		}
		const w = text.slice(text.lastIndexOf(" ", at - 1) + 1, at);
		const g = s.go;
		const per = g.secs / Math.max(1, g.n - (g.cold ? 1 : 0));
		if (h && law) {
			this.trait(law.word?.(h, w, per > 0 ? Math.max(-1, usual / per - 1) : 0));
			h.bad = 0;
			if (
				s.stage === "word" &&
				at === text.length &&
				this.line().gap.kind === "word"
			) {
				this.trait(law.chose?.(h, w));
			}
		}
		if (here) {
			this.quirked(
				here.word?.(
					s.quirk,
					w,
					!g.bad,
					per > 0 ? Math.max(-1, usual / per - 1) : 0,
				),
			);
		}
		if (g.move === "swing" && g.rope >= 0) {
			this.did(letGo(g, w, (s.time - g.rope) / GO.top_, g.bad));
			g.rope = -1;
		} else if (
			s.stage === "word" &&
			this.line().gap.kind === "wall" &&
			at === text.length
		) {
			this.did(wall(g, w, per, g.bad));
		} else if (g.move !== "break") {
			this.did(endWord(g, w));
		}
		g.n = 0;
		g.secs = 0;
		g.bad = false;
		// no spaces under water: the hands go straight on
		if (g.move !== "swim") {
			return;
		}
		if (
			s.stage === "text" &&
			s.i < text.length - 1 &&
			!this.line().units.some((u) => u.breath && u.at + u.n === s.i)
		) {
			s.i++;
			this.pass();
			this.wordEnd();
		} else if (s.stage === "word" && s.j < text.length) {
			s.j++;
			this.wordEnd();
		}
	}
	/** Letters of lead won or lost by the way I went. */
	private did(all: Did[]) {
		const s = this.s;
		for (const d of all) {
			if (d.gain < 0 && s.newMove) {
				d.gain = 0;
			} else if (d.gain < 0 && OOPS.has(d.what)) {
				d.gain *= this.usual();
			}
			if (d.gain) {
				step(s.g, { do: "gain", letters: d.gain });
				if (d.gain <= -1) {
					s.losses.push({
						k: "meet",
						what: `${d.what} ${s.go.move}`,
						n: -d.gain,
						at: s.g.ground,
					});
				}
			}
			this.count(`${s.go.move}:${d.what}`);
			if (d.what === "breath" && d.k > 0.35) {
				this.count("air");
			}
			if (d.what === "through" && s.go.move === "break") {
				this.through();
			}
			this.out.push({
				kind: "did",
				move: s.go.move,
				what: d.what,
				word: d.word,
				k: d.k,
				gain: Math.round(d.gain * 100) / 100,
			});
		}
		if (all.length) {
			this.floor();
		}
	}
	/** What a mistake costs me: less for hands that make a lot of them. */
	private usual(): number {
		return Math.max(0.35, Math.min(1.3, 0.024 / this.s.slipping));
	}
	private trait(all?: Felt[]) {
		const s = this.s;
		if (!all?.length || !s.hero) {
			return;
		}
		for (const x of all) {
			if (x.gain < 0 && x.what === "lost") {
				x.gain *= this.usual();
			}
			if (x.gain) {
				step(s.g, { do: "gain", letters: x.gain });
			}
			this.out.push({
				kind: "trait",
				hero: s.hero.id,
				what: x.what,
				k: x.k,
				gain: Math.round(x.gain * 100) / 100,
			});
		}
		this.floor();
	}
	private count(k: string) {
		const t = this.s.tally;
		t[k] = (t[k] ?? 0) + 1;
	}
	private through() {
		if (++this.s.through === 3) {
			this.feat("ghost");
		}
	}
	/** Off this gap and onto the next stretch. */
	private move(c: string) {
		const s = this.s;
		const was = this.line();
		const secs = s.time - s.mark.at - (s.deaf - s.mark.deaf);
		const slips = s.tally.slips ?? 0;
		const rate =
			secs > 1
				? Math.max(0.1, s.g.ground - s.mark.ground - (slips - s.mark.slips)) /
					secs
				: s.pace;
		if (secs > 1) {
			s.rough += (Math.min(0.6, Math.abs(rate / s.pace - 1)) - s.rough) * 0.1;
		}
		s.pace +=
			(Math.max(s.pace * 0.6, Math.min(s.pace * 1.6, rate)) - s.pace) *
			(s.setup.wpm || was.chapter > 0 ? FOLLOWS : 0.4);
		s.mark = { at: s.time, ground: s.g.ground, deaf: s.deaf, slips };
		if (!s.setup.wpm) {
			s.cps = s.pace * 1.1;
		}
		const nl = s.lines[s.cur + 1];
		if (nl.pair) {
			const k = Math.max(
				0,
				nl.pair.findIndex((x) => x[0] === c),
			);
			if (s.go.move === "glide") {
				this.did(pickPair(s.go, k > 0));
			}
			const by = nl.pair[k];
			const more = by.length - nl.link.length;
			nl.link = by;
			for (const m of nl.marks) {
				if (m.at) {
					m.at += more;
				}
			}
			if (nl.lanes) {
				nl.lanes.at += more;
			}
			nl.units = this.units(nl);
		}
		s.cur++;
		s.i = 1;
		s.stage = "text";
		const l = this.line();
		this.setOut(was, l);
		if (s.quirk.place !== l.place) {
			s.quirk = comeTo(l.place);
		}
		this.law()?.line?.(s.quirk);
		if (this.over) {
			s.g.cap = this.tune().cap ?? CAP;
		}
		if (s.hero) {
			this.trait(TRAITS[s.hero.id].line?.(s.hero));
		}
		s.taken = [];
		s.before = null;
		for (const k of l.used) {
			s.memory.seen[k] = s.memory.tick++;
		}
		for (const id of s.plan.ideas.slice(s.told)) {
			this.out.push({ kind: "idea", id, line: l.n });
		}
		s.told = s.plan.ideas.length;
		if (l.scene !== was.scene || l.chapter !== was.chapter) {
			this.out.push({ kind: "scene", id: l.scene, chapter: l.chapter });
		}
		if (l.friend && l.scene === "boss: end") {
			this.feat("friend");
		}
		this.pass();
	}
	/**
	 * From one line to the next: off one path, onto another, or another way along
	 * the same one.
	 */
	private setOut(was: Line, l: Line) {
		const s = this.s;
		const go = s.go;
		if (go.move === "turn" && go.risk === 1) {
			step(s.g, { do: "rest", lead: s.g.cap * 0.9 });
			s.g.stun += GO.under;
			this.out.push({
				kind: "did",
				move: "turn",
				what: "under",
				word: "",
				k: 1,
				gain: GO.under,
			});
		}
		this.did(endLine(go));
		const other =
			l.move !== go.move ||
			l.by?.noun !== go.by?.noun ||
			(l.move === "break" && was.move !== "break");
		if (other || l.lands) {
			this.did(land(go));
		}
		if (l.lands && s.paths) {
			const n = s.plan.node;
			this.out.push({
				kind: "land",
				at: nodeId(n),
				place: s.where,
				level: n.level,
			});
			if (s.hero) {
				this.trait(TRAITS[s.hero.id].fork?.(s.hero));
			}
		}
		this.out.push(...l.starts);
		if (!other) {
			if (l.by) {
				go.by = l.by;
			}
			return;
		}
		const under =
			l.by && NOUNS[l.by.noun] ? { ...thing(l.by.noun), ...l.by.state } : null;
		s.go = setOff(
			l.move,
			l.by,
			l.hand,
			{ usual: s.tempo, uneven: s.uneven },
			under,
		);
		if (l.move === "turn") {
			s.go.first = s.tempo * 1.2;
			step(s.g, {
				do: "bring",
				lead: Math.max(9, (s.g.ground - s.g.fall) * 0.55),
			});
		}
		s.newMove = !s.moves.includes(l.move);
		if (s.newMove) {
			s.moves.push(l.move);
		}
		this.out.push({
			kind: "move",
			move: l.move,
			dir: l.dir,
			line: l.n,
			by: l.by,
			from: go.move,
		});
	}
	private units(l: Line): Unit[] {
		const text = this.text(l);
		const head = [l.link, l.result].filter(Boolean).join(" ").length;
		const x = l.lanes;
		const ends = x
			? Array.from({ length: x.cols }, (_, c) => colAt(x, c) - 1)
			: [];
		return unitsOf(l.move, text, [
			...(l.result ? [head] : []),
			...ends,
			...(x ? [x.at + l.mid.length] : []),
			text.length - 1,
		]);
	}
	/** Things happen where they stand in the road. */
	private pass() {
		const s = this.s;
		const l = this.line();
		this.passed();
		this.wake();
		while (l.marks.length && l.marks[0].at <= s.i) {
			for (const m of (l.marks.shift() as Mark).moves) {
				const v =
					m.do === "meet"
						? m.noun === "end"
							? null
							: s.g.row.find((x) => x.noun === m.noun)
						: null;
				const r =
					m.do === "meet" && m.noun === "end" ? this.meetEnd() : step(s.g, m);
				this.out.push(...r.out);
				for (const e of r.out) {
					if (e.kind === "met") {
						const meets = s.hero ? (TRAITS[s.hero.id].meets ?? 1) : 1;
						if (meets !== 1) {
							step(s.g, { do: "gain", letters: e.letters * (meets - 1) });
						}
						s.lastMet = e.thing;
						if (e.letters < 0) {
							s.losses.push({
								k: "meet",
								what: `${e.how} ${e.thing}`,
								n: -e.letters,
								at: s.g.ground,
							});
						}
						if (e.how === "through") {
							this.through();
						}
						if (e.thing === "whale" && e.how === "step") {
							this.feat("whale");
						}
						if (e.thing === "yeti" && v && v.heat >= 0) {
							this.feat("yeti");
						}
						if (e.thing === "hill" && v) {
							this.feat("short");
						}
					}
				}
				this.floor();
			}
		}
	}
	/**
	 * Everybody wakes, but not between a word and what the road has already said
	 * will come of it.
	 */
	private wake() {
		const s = this.s;
		if (!s.rouse || s.lines.length > s.cur + 1 || this.line().marks.length) {
			return;
		}
		s.rouse = false;
		const r = step(s.g, { do: "rouse" });
		this.out.push(...r.out);
	}
	private feat(id: string) {
		if (!this.s.feats.includes(id)) {
			this.s.feats.push(id);
		}
	}
	/** The end is a thing like any other, and I ride into it. */
	private meetEnd() {
		const g = this.s.g;
		const m = meet(g.end, g.me, g.off);
		g.fall = Math.max(g.fall - m.letters, g.ground - g.cap);
		if (lead(g) > 0 || this.s.setup.quiet) {
			this.s.past = true;
		} else {
			this.s.grabbed = true;
		}
		return {
			out: [
				{ kind: "met" as const, how: m.how, thing: "end", letters: m.letters },
			] as Event[],
		};
	}

	// ------------------------------------------------------------------ choosing

	private choose(o: Option) {
		const s = this.s;
		const l = this.line();
		/** The next stretch is laid already, so this goes on from a word. */
		const on = s.lines.length > s.cur + 1;
		l.said += (s.stage === "branch" ? " " : "") + o.text;
		s.opt = o;
		s.j = 1;
		s.stage = "word";
		if (l.move !== "break" || l.gap.kind === "wall") {
			l.units.push({
				kind: MOVES[l.move].unit,
				at: this.text(l).length,
				n: o.text.length,
				i: l.move === "swing" ? l.units.length % 3 : l.units.length,
			});
		}
		if (o.up) {
			s.taken.push(o.up);
		}
		const kind = l.gap.kind;
		if (
			kind === "word" &&
			l.gap.echo === o.text &&
			s.quirk.place === "valley"
		) {
			this.quirked([{ what: "echo", k: 1, gain: 0 }]);
		}
		if (kind === "word") {
			if (!o.hits.length) {
				return;
			}
			if (!on) {
				s.evs = [];
				s.word = "";
				s.on = [];
				s.turned = "";
			}
			this.say(o, l.gap);
		} else if (kind === "path") {
			this.enter(l.gap.paths?.find((p) => p.text === o.text) as Way, l);
		} else if (kind === "learn") {
			const up = UP_LIST.find((u) => UPGRADES[u].say === o.text) as UpId;
			step(s.g, { do: "up", id: up });
			this.out.push({ kind: "learnt", up });
		} else if (kind === "sell" || kind === "buy") {
			this.out.push(...step(s.g, { do: kind, word: o.text }).out);
		} else if (kind === "layer") {
			const os = this.over?.chose?.(o.text, l.asks ?? "", this.now());
			if (os) {
				this.obey(os);
			}
		} else if (kind === "cast") {
			s.plan.queue[0] = { ...s.plan.queue[0], cast: { N: o.text } };
		}
		if (kind === "ending") {
			this.final(true, "");
		} else if (kind === "again") {
			s.next = this.nextSetup(o.text);
		} else {
			this.lay(on);
		}
	}
	private say(o: Option, gap: Gap) {
		const s = this.s;
		const g = s.g;
		s.crossed = !!gap.undone;
		const h = o.hits[0];
		const word = o.word ?? "";
		const landed = word ? wordFor(lands(g, WORDS[word])) : "";
		if (gap.undone) {
			this.out.push({
				kind: "said",
				word,
				axis: WORDS[word]?.[0] ?? null,
				dir: WORDS[word]?.[1] ?? 1,
				of: gap.on[0],
			});
			g.slips = 0;
		} else {
			const r = step(g, {
				do: "say",
				hits: o.hits as Hit[],
				...(o.holds ? { holds: o.holds } : {}),
			});
			this.out.push(...r.out);
			s.evs.push(
				...r.evs.map((e) => ({
					...e,
					a: { ...e.a },
					...(e.b ? { b: { ...e.b } } : {}),
				})),
			);
			g.slips = 0;
			if (r.letters < 0) {
				s.losses.push({
					k: "meet",
					what: `self ${landed}`,
					n: -r.letters,
					at: g.ground,
				});
			}
			this.floor();
		}
		for (const x of o.hits) {
			if ("become" in x) {
				for (const k of Object.keys(s.plan.names) as Who[]) {
					if (s.plan.names[k] === x.to) {
						s.plan.names[k] = x.become;
					}
				}
				s.on.push(x.become);
				s.turned = "become";
			} else if ("like" in x) {
				s.turned = "like";
			} else if ("swap" in x) {
				s.turned = "swap";
			} else if ("hush" in x) {
				s.turned = "itself";
			}
		}
		if (!s.word) {
			s.word = landed;
		}
		for (const x of o.hits) {
			if ("to" in x && !("become" in x) && !s.on.includes(x.to)) {
				s.on.push(x.to);
			}
		}
		if (!h || !("say" in h)) {
			s.word = "";
		}
		if (word && !s.words.includes(word) && s.words.push(word) === 10) {
			this.feat("blank");
		}
	}
	/** Down one of the paths. The others are gone. */
	private enter(w: Way, l: Line) {
		const s = this.s;
		const g = s.g;
		const p = s.plan;
		const id = w.place as PlaceId;
		const { node, under, ...path } = w;
		const was = p.node;
		this.out.push({ kind: "took", path });
		s.paths++;
		for (const x of l.gap.paths ?? []) {
			(x === w ? p.trail.took : p.trail.left).push({
				from: nodeId(was),
				to: x.to,
				move: x.move,
			});
		}
		const left = l.gap.paths?.find((x) => x !== w && x.move !== "turn");
		p.back = left ? left.node : p.back;
		if (w.move === "turn") {
			p.turned = l.chapter;
		}
		p.node = node;
		p.path = w;
		p.ahead = NOUNS[w.waits] ? w.waits : "";
		p.lately = [...p.lately, w.move].slice(-6);
		if (g.me.heat > 0) {
			this.feat("lantern");
		}
		if (w.move === "leap" && under?.noun === "whale") {
			this.feat("whale");
		}
		if (l.rest) {
			this.stash();
			step(g, { do: "clear" });
			step(g, { do: "rest", lead: LEAD });
		}
		if (id !== s.where) {
			if (s.where === "mirror" && lead(g) >= 24) {
				this.feat("liar");
			}
			s.where = id;
			s.places.push(id);
			this.comeInto(id);
			step(g, { do: "place", id });
			if (s.setup.liar) {
				g.place = "mirror";
			}
		}
		step(g, { do: "under", thing: under });
		if (w.off) {
			this.count(`off:${w.off}`);
			if (w.off === "through") {
				g.stun += 14;
			} else if (w.off === "short") {
				step(g, { do: "gain", letters: 8 });
			} else {
				step(g, { do: "rest", lead: w.off === "close" ? g.cap * 0.92 : LEAD });
			}
			if (w.off === "secret") {
				s.lights = 0;
			}
		}
	}
	/**
	 * Whatever still stands when I turn off the road is safe from the end, and
	 * waits as I left it.
	 */
	private stash() {
		const s = this.s;
		for (const v of s.g.row.slice(0, s.g.met)) {
			if (!NOUNS[v.noun].fixed) {
				s.plan.friends = [
					...s.plan.friends.filter((f) => f.noun !== v.noun),
					{ ...v },
				].slice(-4);
			}
		}
	}
	/** The word is typed out. */
	private spelt() {
		const s = this.s;
		const o = s.opt as Option;
		if (s.j < o.text.length) {
			return;
		}
		const kind = this.line().gap.kind;
		if (o.then) {
			s.stage = "space";
			return;
		}
		if (kind === "again") {
			s.stage = "done";
			this.out.push({ kind: "again", setup: s.next as Setup });
			return;
		}
		s.stage = "joint";
		s.opts =
			kind === "word" && o.word && !this.line().gap.undone ? this.tails(o) : [];
	}
	private tails(o: Option): Option[] {
		const s = this.s;
		const gap = this.line().gap;
		const h = o.hits[0];
		const on =
			h && "to" in h ? (gap.on.length > 1 ? gap.on : [gap.on[0]]) : gap.on;
		const road = this.opens();
		return tails(
			this.ask(
				s.g,
				on,
				gap.options.filter((x) => x.word && !x.up).map((x) => x.text),
			),
			{ word: o.word as string, typed: o.text, on, used: s.taken },
		).filter((t) => !road.includes(t.text[0]));
	}

	// ------------------------------------------------------------------ laying
	// road

	private shapeOf: Block[] | null = null;
	private blocks(): Block[] {
		const s = this.s;
		const own = (this.shapeOf ??=
			this.over?.blocks?.({
				run: this.s.run,
				seed: this.s.setup.seed,
				wpm: Math.round(this.s.cps * 12),
				...(this.s.setup.lanes === "fewer" ? { fewer: true as const } : {}),
			}) ?? null);
		if (own) {
			return own;
		}
		if (s.setup.mode === "short") {
			return SHORT;
		}
		if (s.run < 3) {
			return (this.shapeOf = blocksFor(s.run, PRESS, Math.round(s.cps * 12)));
		}
		return s.slow ? SLOW : BLOCKS;
	}
	/**
	 * What the next stretch says, and what the next gap offers. Tried out on a
	 * copy of the world, so the words are true when the rider gets there.
	 */
	private lay(again: boolean) {
		const s = this.s;
		const prev = s.lines[s.cur] as Line | undefined;
		if (again && s.before) {
			s.plan = copy(s.before.plan);
			s.known = [...s.before.known];
			s.g.off = [...s.before.off];
			s.lines.length = s.cur + 1;
		} else {
			s.before = { plan: copy(s.plan), known: [...s.known], off: [...s.g.off] };
		}
		const n = s.lines.length;
		const p = s.plan;
		const w = sow(hash(`${s.setup.seed}:${n}`));
		const c = clone(s.g);
		const t = new Teller(
			sow(hash(`${s.setup.voice ?? s.setup.seed}/${n}`)),
			s.memory,
			s.lines.slice(-3).map((l) => l.link),
			s.lines.flatMap((l) => l.used),
			s.hp > 1,
			s.setup.hero,
		);
		let lands = false;
		const met: Met[] = [];
		const first: Move[] = [];
		const then: Move[] = [];
		let beat: Beat | null = null;
		let on: string[] = [];
		const coming: string[] = [];
		const go = (list: Move[], m: Move) => {
			list.push(m);
			return step(c, m);
		};
		const noun = (who: Who) =>
			(who === "under"
				? (c.under?.noun ?? "")
				: (p.names[who] ?? who)) as string;
		for (;;) {
			const b = this.beatAfter(c, w);
			if (!b) {
				break;
			}
			for (const who of b.meet ?? []) {
				const k = noun(who);
				if (k === "end") {
					const m = meet(c.end, c.me, c.off);
					met.push({
						noun: "end",
						how: m.how,
						me: because(m.how, c.me),
						rubbed: "",
					});
					first.push({ do: "meet", noun: "end" });
					continue;
				}
				const v = ahead(c).find((x) => x.noun === k);
				if (!v) {
					if (s.on.includes(k) || !met.length) {
						met.push({ noun: k, how: "gone", me: "", rubbed: "" });
					}
					continue;
				}
				const was = { ...c.me };
				const r = go(first, { do: "meet", noun: k });
				const e = r.out.find((x) => x.kind === "met");
				const now = adjective(c.me);
				if (e?.kind === "met") {
					met.push({
						noun: k,
						how: e.how,
						me: because(e.how, was),
						rubbed: now !== adjective(was) ? now : "",
					});
				}
			}
			for (const who of b.pass ?? []) {
				go(first, { do: "pass", noun: noun(who) });
			}
			if (b.lands) {
				lands = true;
				go(first, { do: "land" });
				p.path = null;
			}
			if (b.out) {
				s.where = "last";
				this.comeInto("last");
				go(first, { do: "place", id: "last" });
			}
			if (p.lesson && b.cast && b.brings) {
				go(first, { do: "calm" });
			}
			if (b.loop) {
				const v = c.row[c.met - 1];
				if (!v) {
					p.queue = [];
					continue;
				}
				p.names.back = v.noun;
				go(then, { do: "back", noun: v.noun });
			}
			if (b.feed) {
				go(first, { do: "feed" });
			}
			for (const who of b.brings ?? []) {
				const m = this.bring(b, who, c, w);
				if (m.do === "arrive" || m.do === "write") {
					coming.push(m.noun);
				}
				go(then, m);
			}
			on = b.on.map(noun);
			if (b.on.length && !on.some((k) => find(c, k))) {
				continue;
			}
			on = on.filter((k) => find(c, k));
			beat = b;
			break;
		}
		if (!beat) {
			return;
		}
		const bl = this.blocks()[p.block];
		const kind = beat.gap ?? "word";
		const names = this.names(beat, on, c);
		const mirrored =
			!!prev &&
			prev.gap.kind === "word" &&
			!!PLACES[s.g.place].flip &&
			!s.crossed;
		// how I go along it: on whatever is under me, the way that it is by now
		const ways = this.going(beat, c, on, prev);
		const gap: Gap = {
			kind,
			on,
			options: [],
			...(beat.red ? { red: true } : {}),
			...(beat.undone ? { undone: true } : {}),
		};
		const link = prev
			? prev.next
			: p.block === 0 && s.run === 1
				? ""
				: (t.from("opener", V.OPENERS, {}, 99) as string);
		// how long the whole stretch may be: mostly short, now and then room for a
		// joke
		const late = s.run >= RHYTHM.into;
		const room = [14, 17, 20, 25, 30, LONGEST - 22][int(w, mirrored ? 4 : 6)];
		let result = "";
		if (prev) {
			const lead = mirrored ? `${s.word || "it"} so ` : "";
			const most = Math.min(
				CLAUSE - link.length - 1,
				Math.max(
					13,
					room - link.length - (beat.line?.length ?? usual(beat.set)),
				),
			);
			if (s.news) {
				result = `${link === "which" ? "means " : ""}${lead}${t.from(
					"hat",
					V.HAT.filter((x) => link !== "until" || !x.startsWith("there")),
					{},
					99,
				)}`;
				s.news = false;
			} else {
				result =
					(!prev.how ||
					met.some(
						(m) => m.noun === prev.gap.on[0] && m.how === prev.how?.[s.word],
					)
						? prev.says?.[prev.gap.kind === "layer" ? prev.said : s.word]
						: undefined) ??
					lead +
						t.result(
							this.facts(
								prev,
								met,
								c,
								!!beat.rest,
								ways.move !== prev.move || prev.gap.kind === "path"
									? ways.move
									: "",
							),
							Math.max(mirrored ? 9 : 11, most - lead.length),
						);
			}
			t.mine = mine(result.slice(lead.length));
			t.bare = moving(result.slice(lead.length));
		}
		const setup = beat.line
			? put(beat.line, names[names.length - 1])
			: (this.leaving(beat, on, link, result, t) ??
				t.setup(
					beat.set,
					int(w, 5) < 2 ? names : names.slice(-1),
					Math.max(mirrored ? 11 : 13, room - link.length - result.length - 2),
					link,
					result,
				));
		this.offer(gap, beat, c, w);
		/*
		 * what this line is for: a giant has the road to itself, before the word
		 * and after it
		 */

		/*
		 * the last chase is the exception: what is not about the end is ridden with
		 * it at my shoulder
		 */
		const boss =
			p.scene.startsWith("boss") &&
			!(
				p.scene === "boss: end" &&
				!["end", "ending"].includes(on[0] ?? "ending")
			);
		const huge = (k: string) => {
			const v = find(c, k);
			return !!v && v.who === "thing" && giant(v);
		};
		/*
		 * from run four on there is more to cross to: once the blow has landed, and
		 * where a road goes on in the same place
		 */
		let pace: Pace =
			kind === "path"
				? "fork"
				: boss
					? "boss"
					: kind === "word" &&
							!beat.line &&
							on.some((k) => huge(k) && ahead(c).some((v) => v.noun === k))
						? "giant"
						: prev?.pace === "giant"
							? late &&
								met.length &&
								(s.slow ||
									next(w) < RHYTHM.after ||
									(!p.away && bl.chapter > 1))
								? "lanes"
								: "passing"
							: met.some((m) => huge(m.noun)) &&
									!(late && prev?.pace === "passing")
								? "passing"
								: prev?.gap.kind === "path" && !(late && prev.place === s.where)
									? "open"
									: "lanes";
		const soon =
			!p.queue.length &&
			s.g.ground + RHYTHM.before * s.cps - CLAUSE > p.greatAt &&
			p.greatAt > 0;
		/*
		 * lanes may run into a fork, once forks are nothing new: the road is one
		 * again before the ways are read
		 */
		const into =
			pace === "fork" &&
			prev?.pace !== "giant" &&
			s.run >= RHYTHM.into &&
			!met.some((m) => huge(m.noun)) &&
			prev?.gap.kind === "word";
		/*
		 * the first thing there is to find does not wait for a line that happens to
		 * have room
		 */
		if (
			this.over?.goods &&
			s.run > 1 &&
			!p.ideas.includes("find") &&
			this.may("find")
		) {
			p.owes = true;
		}
		/*
		 * two stretches of lanes with enough plain road between them are not one
		 * row, but never three
		 */
		if (
			late &&
			prev?.lanes &&
			!s.lines[n - 2]?.lanes &&
			prev.setup.length + 6 + link.length + result.length >=
				RHYTHM.apart * s.cps
		) {
			p.row = 0;
		}
		const lanes =
			prev && !beat.line && ((pace === "lanes" && !(soon && !p.owes)) || into)
				? this.beside(beat, kind, prev, bl, c, w)
				: null;
		if (pace === "lanes" && !lanes) {
			pace = prev?.pace === "giant" ? "passing" : "breath";
		}
		p.row = lanes ? p.row + lanes.cols : 0;
		if (lanes) {
			p.owes = false;
		}
		if (pace === "giant" || pace === "boss") {
			p.greatAt = s.g.ground + RHYTHM.great * s.cps;
		}
		if (pace === "boss") {
			p.owes = true;
		}
		const head = [link, result].filter(Boolean).join(" ").length;
		const marks: Mark[] = [];
		if (first.length) {
			marks.push({ at: link.length + 1, moves: first });
		}
		if (then.length) {
			marks.push({ at: head ? head + 1 : 0, moves: then });
		}
		if (lanes) {
			lanes.at = head + 1;
		}
		const l: Line = {
			n,
			pace,
			...ways,
			mid: lanes ? riding(lanes) : "",
			lanes,
			units: [],
			starts: [],
			...(lands ? { lands: true as const } : {}),
			...(prev?.nextPair ? { pair: prev.nextPair } : {}),
			scene: p.scene,
			...(beat.asks ? { asks: beat.asks } : {}),
			chapter: bl.chapter,
			place: s.where,
			heat:
				bl.heat *
				(beat.rest ? 0.6 : 1) *
				(this.over?.blocks
					? 1
					: (EASE[s.run - 1]?.[0] ?? 1) *
						(s.run < 3 ? 1 + Math.max(0, 70 - s.cps * 12) * 0.0014 : 1)) *
				even(s.cps * 12) *
				(1 - ROUGHLY * (s.rough - ROUGH)),
			...(beat.rest ? { rest: true as const } : {}),
			link,
			result,
			setup,
			gap,
			said: "",
			missed: [],
			marks,
			used: t.used,
			next: "",
			laid: s.time,
			coming,
			met: met.map((m) => ({ noun: m.noun, how: m.how, way: wayOf(m.how) })),
			...(beat.known ? { friend: true as const } : {}),
			...(beat.then
				? {
						says: beat.then.says,
						...(beat.then.how ? { how: beat.then.how } : {}),
					}
				: {}),
		};
		s.lines.push(l);
		l.units = this.units(l);
		if (ways.move === "turn") {
			l.holes = [];
			l.struck = [];
			let since = 9;
			for (const u of l.units) {
				since += u.n;
				if (u.n < 4 || since < 9) {
					continue;
				}
				const t = this.text(l).slice(u.at, u.at + u.n);
				const k = [...t].findIndex((x, i) => i > 0 && "aeiou".includes(x));
				if (k > 0) {
					l.holes.push(u.at + k);
					since = 0;
				}
			}
		}
		if ((ways.move === "glide" || ways.move === "swing") && kind === "word") {
			l.nextPair = this.pairs(
				gap,
				w,
				ways.move === "swing" ? V.THREES : V.PAIRS,
			);
		}
		l.next = l.nextPair
			? l.nextPair[0]
			: beat.then
				? beat.then.link === link
					? V.LINKS.and
					: beat.then.link
				: this.nextLink(gap, beat, link, setup, t);
		if (prev && prev.place !== l.place) {
			l.starts.push({ kind: "place", id: l.place });
		}
		const also = () => {
			if (gap.paths) {
				this.out.push({
					kind: "fork",
					line: n,
					paths: gap.paths.map(({ node: _, under: __, ...x }) => x),
				});
			}
			if (lanes) {
				this.out.push({ kind: "lanes", line: n, lanes: plainLanes(lanes) });
			}
		};
		if (!beat.rest) {
			s.g.waits = on.length === 1 && kind === "word" ? on[0] : "";
		}
		this.out.push({ kind: "laid", line: n, pace });
		also();
		if (n === 0) {
			for (const k of t.used) {
				s.memory.seen[k] = s.memory.tick++;
			}
			this.pass();
		}
	}
	/** The way I go along the next line. */
	private going(
		b: Beat,
		c: Game,
		on: string[],
		prev?: Line,
	): Pick<Line, "move" | "by" | "dir" | "hand"> {
		const s = this.s;
		const path = s.plan.path;
		const hand = path?.hand ?? 1;
		const as = (to: MoveId, by: Path["by"]) => {
			const move = to === "run" || this.brings(`move:${to}`) ? to : "run";
			return { move, by, dir: MOVES[move].dir, hand } as const;
		};
		if (b.rides) {
			const v = find(c, on[0]);
			if (v) {
				return as(goBy(v), looksLike(v));
			}
		}
		if (b.gap === "path" || b.lands || !path) {
			return as("run", null);
		}
		if (path.move === "turn") {
			return as("turn", null);
		}
		if (path.off === "through" && c.under) {
			return as("dive", looksLike(c.under));
		}
		if (c.fell) {
			return as(prev?.move === "dive" ? "run" : "dive", null);
		}
		if (!c.under) {
			return as("run", null);
		}
		const move = goBy(c.under);
		return as(
			move === "break" && b.gap !== "wall" ? "run" : move,
			looksLike(c.under),
		);
	}
	/**
	 * What runs beside this line: nothing on page one or before a boss has had
	 * its say, and more of it as the runs go by.
	 */
	private beside(
		b: Beat,
		kind: GapKind,
		prev: Line,
		bl: Block,
		c: Game,
		w: Seed,
	): LanesX | null {
		const s = this.s;
		const p = s.plan;
		p.dry++;
		if (
			p.lesson ||
			!this.may("lane") ||
			!["word", "path", "wall", "layer"].includes(kind) ||
			prev.gap.kind === "wall" ||
			p.row + 2 > RHYTHM.row ||
			next(w) >
				(this.tune().lanes || p.owes || !p.ideas.includes("lane") ? 1 : 0) +
					LANES_ON[Math.min(s.run, LANES_ON.length) - 1]
		) {
			return null;
		}
		const first = !p.ideas.includes("lane");
		this.meet("lane");
		const m = this.shape();
		const late = s.run >= RHYTHM.into;
		const cols =
			s.run === 1 ||
			(s.slow && !late) ||
			kind === "path" ||
			next(w) > (!late ? RHYTHM.long : s.slow ? 1 : RHYTHM.longer)
				? 2
				: Math.max(2, RHYTHM.row - p.row);
		const t = this.tune();
		const law = s.law === s.where ? QUIRKS[s.where] : null;
		let n = first
			? 2
			: !t.third && !law?.open && (s.run === 1 || next(w) < 0.25)
				? 2
				: 3;
		const here = [
			...(c.under ? [c.under.noun] : []),
			...c.row.map((v) => v.noun),
			...(c.under ? [c.under.noun] : []),
			...Object.values(p.names),
			c.mail?.noun ?? "",
		];
		const all = open(s.run);
		const near = CASTS[s.where].filter((k) => all.includes(k));
		const cast = [...new Set([...near, ...near, ...all])]
			.filter((k) => !here.includes(k))
			.slice(0, 14);
		const own = (): Goods[] => {
			const u =
				p.dry > 2 && c.ups.length < 6 && next(w) < 0.55
					? shuffle(
							w,
							UP_LIST.filter((x) => !c.ups.includes(x) && this.may(`say:${x}`)),
						)[0]
					: undefined;
			if (u) {
				this.meet(`say:${u}`);
			}
			return u
				? [{ id: u, text: `learning to ${UPGRADES[u].say}`, whole: true }]
				: [];
		};
		const gifts = first
			? []
			: this.over?.goods
				? this.over.goods(this.now(), w)
				: own();
		if (gifts.length) {
			p.dry = 0;
		}
		const could = (id: string, often: number) =>
			next(w) < often && !first && this.may(id);
		const door =
			kind === "word" &&
			!p.path?.id.startsWith("turn") &&
			!p.scene.startsWith("boss") &&
			could(
				"cell:door",
				!late ? 0.22 : p.away ? RHYTHM.door : bl.chapter > 1 ? 1 : 0.4,
			)
				? pick(
						w,
						(
							[
								[1, 0],
								[0, 0],
								[-1, 0],
								[0, 1],
							] as [Node["level"], 0 | 1][]
						)
							.map(([level, lane]) =>
								placeAt(m, bl.chapter, { col: p.node.col, level, lane }),
							)
							.filter(
								(x, _, xs) =>
									!late ||
									(x !== s.where && p.ideas.includes(`place:${x}`)) ||
									!xs.some(
										(y) => y !== s.where && p.ideas.includes(`place:${y}`),
									),
							),
					)
				: undefined;
		const leads =
			door && door !== s.where && p.ideas.includes(`place:${door}`)
				? door
				: undefined;
		if (leads) {
			this.meet("cell:door");
			if (late) {
				p.away++;
				/* a layer lays what is left out once more */
				gifts.splice(s.setup.lanes === "fewer" ? 0 : 1);
			}
		}
		/*
		 * two lanes as a rule. A third only for something to be had there, where
		 * the place itself is wide, and now and then
		 */
		if (late && !t.third && !law?.open) {
			n = gifts.length + (leads ? 1 : 0) > 1 || next(w) < RHYTHM.third ? 3 : 2;
		}
		if (s.setup.lanes === "fewer") {
			n = 2;
		}
		const was = p.ideas.length;
		const arm = !s.setup.quiet && could("cell:arm", late ? RHYTHM.arm : 0.28);
		if (arm) {
			this.meet("cell:arm");
		}
		const hole = could("cell:hole", late ? RHYTHM.hole : 0.25);
		if (hole) {
			this.meet("cell:hole");
		}
		const light = could("cell:light", 0.4);
		if (light) {
			this.meet("cell:light");
		}
		const said = s.on.length === 1 ? find(c, s.on[0]) : null;
		return makeLanes(
			{
				...(first ? { first } : {}),
				...(p.ideas.length > was ? { shown: true } : {}),
				g: c,
				seen: s.lines.flatMap(
					(l) =>
						l.lanes?.lanes.flatMap((x) =>
							x.cells.map((y) => y.text.replace(/^not /, "")),
						) ?? [],
				),
				place: s.where,
				cols,
				n,
				cast,
				said: said && said.who === "thing" ? said : null,
				...(gifts.length ? { gifts } : {}),
				...(leads
					? { door: leads, ...(late ? { doorway: LANE.door } : {}) }
					: {}),
				...(t.wants?.length
					? {
							wants: t.wants.map((x) =>
								x === "fire" ? "burning" : x === "frost" ? "frozen" : "kind",
							),
						}
					: {}),
				arm,
				hole,
				light,
				...(law && s.where === "mirror" ? { mirror: true } : {}),
			},
			w,
		);
	}
	/**
	 * A short word and a long one, and nothing else on offer starts like either.
	 */
	private pairs(gap: Gap, w: Seed, all: string[][]): string[] {
		const hard = this.hard(gap);
		const last = this.s.lines[this.s.lines.length - 1];
		const ok = all.filter((x) =>
			x.every((y) => !hard.includes(y[0]) && y !== last.link),
		);
		return ok.length
			? pick(w, ok)
			: all === V.THREES
				? ["once", "then", "eventually"]
				: ["then", "eventually"];
	}
	private hard(gap: Gap): string {
		const ups = this.s.g.ups;
		return `${ups.includes("again") ? "t" : ""}${ups.includes("both") ? "s" : ""}${ups.includes("me") ? "a" : ""}${ups.includes("stay") ? "f" : ""}${ups.includes("small") ? "y" : ""}`;
	}
	/**
	 * The opening of the stretch after a gap is fixed before the word is chosen,
	 * so the eye can read on. It never starts like anything that could be typed
	 * instead.
	 */
	private nextLink(
		gap: Gap,
		beat: Beat,
		link: string,
		setup: string,
		t: Teller,
	): string {
		if (gap.kind === "learn") {
			return V.LINKS.because;
		}
		if (gap.undone) {
			return V.LINKS.but;
		}
		if (gap.kind !== "word") {
			return gap.kind === "ending" || gap.kind === "again" ? "" : "and";
		}
		const hard = this.hard(gap);
		if (PLACES[this.s.g.place].flip) {
			return V.MIRRORED.find((x) => !hard.includes(x[0])) ?? "or rather";
		}
		const one =
			gap.on.length === 1 && gap.on[0] !== "end" && gap.on[0] !== "me";
		return t.link(
			link,
			hard,
			one && CLOSE.test(setup),
			one &&
				!this.s.setup.quiet &&
				["leave", "bridge.end", "hill.four"].includes(beat.set),
		);
	}
	/** "and leave it", when the last thing named is the one that is left. */
	private leaving(
		beat: Beat,
		on: string[],
		link: string,
		result: string,
		t: Teller,
	): string | null {
		if (beat.set !== "leave" || on.length !== 1 || this.s.on[0] !== on[0]) {
			return null;
		}
		const says = link === "which" && !result.startsWith("means ");
		const busy = link === "and" || / and /.test(result);
		const calm = V.LEAVE_IT.filter(
			(x) =>
				!(busy && /^~?and /.test(x)) && !(t.mine && x.startsWith("and i ")),
		);
		if (says && t.mine) {
			return t.from("leave which", V.LEAVE_WHICH, {}, 99);
		}
		const named = result.split(" ").filter((x) => x in NOUNS || x === "end");
		return !says && / (it|me)$/.test(result) && !named.length
			? t.from("leave it", calm, {}, 99)
			: null;
	}
	private facts(
		l: Line,
		met: Met[],
		c: Game,
		safe: boolean,
		off: string,
	): Facts {
		const s = this.s;
		const on = s.on.length ? s.on : l.gap.on;
		const main = on[0];
		const row = s.g.row;
		const i = row.findIndex((v) => v.noun === main);
		const nextUp = i >= 0 ? row[i + 1] : undefined;
		const into =
			l.gap.kind === "path" && l.place !== s.where
				? {
						into: {
							dir: s.plan.path?.dir ?? "on",
							place: s.where as string,
							again: s.places.indexOf(s.where) < s.places.length - 1,
						},
					}
				: {};
		return {
			...into,
			...(l.gap.kind === "path" && s.plan.path?.off
				? { off: s.plan.path.off }
				: off && off !== "break"
					? { off }
					: {}),
			kind: l.gap.kind as Facts["kind"],
			said:
				l.gap.kind === "learn"
					? (UP_LIST.find((u) => UPGRADES[u].say === l.said) as string)
					: l.said,
			word: s.word,
			on,
			evs: s.evs,
			turned: s.turned,
			met,
			place: s.where,
			link: l.next,
			near: CLOSE.test(l.setup) && on.length === 1 && main === l.gap.on[0],
			behind: i >= 0 && i < s.g.met && !met.length && !safe,
			quiet: !!s.setup.quiet,
			crossed: s.crossed,
			rubs: !c.off.includes("after"),
			lesson: l.scene.startsWith("rubbing"),
			echo:
				PLACES[s.g.place].echo && nextUp && on.length === 1 ? nextUp.noun : "",
		};
	}
	private names(b: Beat, on: string[], c: Game): Record<string, string>[] {
		const p = this.s.plan;
		const short = (k?: string) => k ?? "thing";
		const n = on[0] === "place" ? this.s.where : (on[0] ?? p.names.N);
		const others = [p.names.N, p.names.M, p.names.K].filter(
			(x) => x && x !== n,
		);
		const m =
			b.on.includes("M") && b.brings?.length !== 2
				? p.names.N
				: b.brings?.includes("M")
					? p.names.M
					: others[0];
		const v = n && on[0] !== "place" ? find(c, n) : null;
		const full = v ? named(v) : short(n);
		const pair =
			b.brings?.length === 2 && !b.brings.includes("bridge")
				? p.names[b.brings.find((x) => p.names[x] !== n) as Who]
				: m;
		return [
			{ N: full, M: short(pair) },
			{ N: short(n), M: short(pair) },
		];
	}
	/**
	 * Who turns up. It must arrive in peace: whatever happens next should be my
	 * doing.
	 */
	private bring(b: Beat, who: Who, c: Game, w: Seed): Move {
		const s = this.s;
		const p = s.plan;
		const before = b.before
			? ((p.names[b.before] ?? b.before) as string)
			: undefined;
		const at = before ? { before } : {};
		if (who === "bridge" || who === "hill" || who === "editor") {
			p.names[who] = who;
			return {
				do: "arrive",
				noun: who,
				...(who === "bridge"
					? {}
					: { as: { ...thing(who), apart: true as const } }),
				...at,
			};
		}
		if (who === "mail" && c.mail) {
			p.names.mail = c.mail.noun;
			p.mail = 0;
			return { do: "arrive", noun: c.mail.noun, as: { ...c.mail } };
		}
		const fixed = b.cast?.[who];
		if (fixed) {
			p.friends = p.friends.filter((v) => v.noun !== fixed);
			p.names[who] = fixed;
			p.recent.push(fixed);
			if (p.scene === "casting") {
				const cc = clone(c);
				return {
					do: "arrive",
					noun: fixed,
					...(step(cc, { do: "arrive", noun: fixed }).evs.length
						? { apart: true as const }
						: {}),
				};
			}
			return {
				do: "arrive",
				noun: fixed,
				as: {
					...thing(fixed),
					...b.made?.[who],
					...(who === (b.brings as Who[])[0] ? { apart: true as const } : {}),
				},
			};
		}
		const here = [
			...c.row.map((v) => v.noun),
			...Object.values(p.names),
			c.mail?.noun ?? "",
		];
		if (b.old && who === "N") {
			const f = p.friends.filter((v) => !here.includes(v.noun));
			for (const v of f) {
				const cc = clone(c);
				const r = step(cc, { do: "arrive", noun: v.noun, as: v });
				if (r.evs.length && f.length > 1) {
					continue;
				}
				p.friends = p.friends.filter((x) => x !== v);
				p.names.N = v.noun;
				b.known = true;
				return {
					do: "arrive",
					noun: v.noun,
					as: { ...v, apart: r.evs.length ? true : undefined } as Thing,
				};
			}
		}
		if (b.set === "friend") {
			b.set = "arrive";
		}
		if (
			p.ahead &&
			!b.before &&
			(b.brings as Who[])[0] === who &&
			!here.includes(p.ahead)
		) {
			const k = p.ahead;
			p.ahead = "";
			const cc = clone(c);
			const m: Move = { do: "arrive", noun: k };
			const r = step(cc, m);
			if (cc.row.some((v) => v.noun === k)) {
				p.names[who] = k;
				p.recent.push(k);
				return r.evs.length ? { ...m, apart: true as const } : m;
			}
		}
		const kept = this.reserved();
		const left = (run: number) =>
			open(run).filter((k) => !here.includes(k) && !kept.includes(k));
		/*
		 * with no end behind, everybody I pass stays; then somebody comes who is
		 * not due yet
		 */
		const free = left(s.run).length > 1 ? left(s.run) : left(s.run + 2);
		const strangers = free.filter((k) => !p.friends.some((v) => v.noun === k));
		const all = strangers.length > 3 ? strangers : free;
		const near = CASTS[s.where].filter((k) => all.includes(k));
		const from = near.length > 2 && next(w) > STRANGERS ? near : all;
		/* a giant when one is due, and somebody small beside it or in between */
		const big =
			!b.before &&
			(b.brings as Who[])[0] === who &&
			!!b.on.includes(who) &&
			s.g.ground + CLAUSE >= p.greatAt &&
			!(s.run === 1 && !p.ideas.includes("lane"));
		const fits = (k: string) => (giant(thing(k)) === big ? 0 : 1);
		const order = (xs: string[]) =>
			shuffle(w, xs)
				.sort(
					(x, y) =>
						p.recent.slice(-4).lastIndexOf(x) -
						p.recent.slice(-4).lastIndexOf(y),
				)
				.sort((x, y) => fits(x) - fits(y));
		if (who === "mail") {
			const k = order(from)[0];
			p.names.mail = k;
			p.recent.push(k);
			p.mail = p.deck.length;
			return { do: "write", noun: k };
		}
		// The end may have eaten what is behind me before this one gets here, so
		// nothing may hang on the two of them touching.
		const first = !b.before && (b.brings as Who[])[0] === who;
		const later = (b.brings ?? [])
			.slice((b.brings ?? []).indexOf(who) + 1)
			.filter((x) => x === "bridge");
		let spare = "";
		for (const alone of first ? [{}, { apart: true as const }] : [{}]) {
			for (const k of new Set(
				[...order(from), ...order(all)].sort((x, y) => fits(x) - fits(y)),
			)) {
				const cc = clone(c);
				const m: Move = { do: "arrive", noun: k, ...alone, ...at };
				const r = step(cc, m);
				for (const x of later) {
					r.evs.push(...step(cc, { do: "arrive", noun: x }).evs);
				}
				if (!r.evs.length) {
					p.names[who] = k;
					p.recent.push(k);
					return m;
				}
				if (!first && !spare && cc.row.length === c.row.length + 1) {
					spare = k;
				}
			}
		}
		const k = spare || order(all)[0];
		p.names[who] = k;
		p.recent.push(k);
		return {
			do: "arrive",
			noun: k,
			...(spare ? {} : { apart: true as const }),
			...at,
		};
	}
	/** Things a lesson still to come will need. */
	private reserved(): string[] {
		const s = this.s;
		return LESSONS.filter(
			(l) =>
				IDEAS[`lesson:${l.id}`].run <= s.run &&
				l.at > 0 &&
				!s.known.includes(l.id),
		).flatMap((l) => l.beats.flatMap((b) => Object.values(b.cast ?? {})));
	}
	private ask(g: Game, on: string[], words: string[]) {
		const i = g.row.findIndex((v) => v.noun === on[0]);
		const nb = i < 0 ? undefined : (g.row[i + 1] ?? g.row[i - 1]);
		const nx =
			nb && !on.includes(nb.noun) && nb.noun !== "editor" ? nb.noun : null;
		return {
			on,
			words,
			ups: g.ups,
			next: nx,
			others:
				i < 0
					? []
					: g.row.filter((v) => !on.includes(v.noun)).map((v) => v.noun),
			likes: g.row
				.filter(
					(v) =>
						!on.includes(v.noun) &&
						(["size", "heat", "water", "noise", "heart", "body"] as const).some(
							(x) => v[x] !== find(g, on[0])?.[x],
						),
				)
				.map((v) => v.noun),
			taken: [
				...(g.under ? [g.under.noun] : []),
				...g.row.map((v) => v.noun),
				g.mail?.noun ?? "",
				...this.s.plan.friends.map((v) => v.noun),
			],
			pocket: g.pocket,
			hushed: g.hushed,
			stale: staleFor(g, on[0]),
			staleNext: nx ? staleFor(g, nx) : [],
			sold: g.sold,
			bought: g.bought,
		};
	}
	private offer(gap: Gap, b: Beat, c: Game, w: Seed) {
		const s = this.s;
		const p = s.plan;
		const plain = (text: string): Option => ({ text, hits: [] });
		const apart = (xs: string[]) =>
			xs.filter((x, i) => xs.findIndex((y) => y[0] === x[0]) === i);
		if (gap.kind === "word") {
			const n =
				(c.ups.includes("clean") && c.slips === 0 && !b.red ? 4 : 3) -
				(s.run === 1 && s.plan.block === 0 ? 1 : 0);
			let words = b.words?.filter((x) => !c.sold.includes(x)) ?? [];
			if (!words.length) {
				const red = b.red ? (s.setup.page?.words ?? true) : undefined;
				const d = deal(
					c,
					{
						on: gap.on,
						n,
						bests: p.bests.slice(-3),
						...(red ? { red } : {}),
						...(b.undone ? { undone: true } : {}),
					},
					w,
				);
				words = d.words;
				if (d.best) {
					p.bests.push(d.best);
				}
			} else {
				words = shuffle(w, words);
			}
			if (s.setup.mode === "blank" && !b.red && !b.words) {
				gap.blank = true;
				words = WORD_LIST.filter((x) => !c.sold.includes(x));
			}
			if (!b.red && this.over) {
				for (const x of this.tune().always ?? []) {
					if (WORDS[x] && !words.includes(x) && !c.sold.includes(x)) {
						words.push(x);
					}
				}
			}
			if (
				s.law === "valley" &&
				s.where === "valley" &&
				!b.red &&
				!b.words &&
				c.pocket &&
				!words.includes(c.pocket) &&
				!c.sold.includes(c.pocket) &&
				gap.on.some((k) => {
					const v = find(c, k);
					return v && !stale(v, c.pocket);
				})
			) {
				words.push(c.pocket);
				gap.echo = c.pocket;
			}
			gap.options =
				b.red || b.undone
					? words.map((x) => ({
							text: x,
							word: x,
							hits: gap.on.map((to): Hit => ({ to, say: WORDS[x], times: 1 })),
						}))
					: heads(this.ask(c, gap.on, words));
			return;
		}
		if (gap.kind === "cast") {
			const here = [
				...c.row.map((v) => v.noun),
				...p.friends.map((v) => v.noun),
				c.mail?.noun,
			];
			const quiet = (k: string) => {
				const cc = clone(c);
				return !step(cc, { do: "arrive", noun: k }).evs.length;
			};
			const kept = this.reserved();
			const ok = shuffle(
				w,
				open(s.run).filter(
					(k) =>
						!here.includes(k) &&
						!kept.includes(k) &&
						!p.recent.slice(-3).includes(k),
				),
			);
			gap.options = apart([...ok.filter(quiet), ...ok])
				.slice(0, 3)
				.map(plain);
		}
		if (gap.kind === "path") {
			gap.paths = this.fork(c, w, !!b.rest);
			gap.options = gap.paths.map((x) => plain(x.text));
		}
		if (gap.kind === "layer") {
			gap.options = apart(b.gives ?? []).map(plain);
		}
		if (gap.kind === "wall") {
			const all = shuffle(w, V.WALLS);
			const by = (lo: number, hi: number) =>
				all.filter((x) => x.length >= lo && x.length <= hi);
			gap.options = by(9, 99).slice(0, 1).map(plain);
		}
		if (gap.kind === "learn") {
			gap.options = apart(
				shuffle(
					w,
					UP_LIST.filter(
						(u) => IDEAS[`say:${u}`].run <= s.run && !c.ups.includes(u),
					),
				).map((u) => UPGRADES[u].say),
			)
				.slice(0, 3)
				.map(plain);
		}
		if (gap.kind === "sell" || gap.kind === "buy") {
			gap.options = shuffle(w, WORD_LIST)
				.filter((x) => !c.sold.includes(x))
				.slice(0, 3)
				.map(plain);
		}
		if (gap.kind === "ending") {
			gap.options = shuffle(
				w,
				V.ENDINGS.filter((x) => x !== V.BACK || s.hp < 2),
			).map(plain);
		}
		if (gap.kind === "again") {
			const v = [...c.row.slice(0, c.met), ...p.friends]
				.filter((x) => !NOUNS[x.noun].fixed)
				.pop();
			const go = shuffle(w, PLACE_LIST).find(
				(x) =>
					x !== "last" &&
					x !== "field" &&
					IDEAS[`place:${x}`].run <= s.run + 1 &&
					!s.places.includes(x),
			);
			gap.options = [
				...(v ? [plain(`keep the ${v.noun}`)] : []),
				...(go ? [plain(`go to the ${go}`)] : []),
				plain("start again"),
			];
		}
	}
	private shape() {
		const s = this.s;
		const f = s.setup.first;
		return { seed: s.setup.seed, run: s.run, ...(f ? { first: f } : {}) };
	}
	/**
	 * The paths that leave from here. In the first run there are two at first,
	 * and then three.
	 */
	private fork(c: Game, w: Seed, rest: boolean): Way[] {
		const s = this.s;
		const p = s.plan;
		const n = s.run === 1 && s.paths === 0 ? 2 : 3;
		const chapter = this.blocks()[p.block].chapter;
		const back =
			s.run >= MOVES.turn.run &&
			!rest &&
			c.met > 0 &&
			p.back &&
			p.turned !== chapter &&
			c.end.size > 0
				? p.back
				: null;
		const shown = (m: MoveId) => p.ideas.includes(`move:${m}`);
		const fits = (m: MoveId) =>
			(m !== "turn" || !!back) &&
			!(MOVES[m].dir === "up" && p.node.level > 0) &&
			!(MOVES[m].dir === "down" && p.node.level < 0);
		/*
		 * one new thing at a time: never a new way of going into a place I have not
		 * seen
		 */
		const seen = (d: Path["dir"]) =>
			d === "back" ||
			p.ideas.includes(
				`place:${placeAt(this.shape(), chapter, towards(p.node, d))}`,
			);
		const unmet = MOVE_LIST.filter(
			(m) => m !== "run" && !shown(m) && fits(m),
		).sort((x, y) => MOVES[x].run - MOVES[y].run);
		/* and always somewhere to go but on */
		const lone = !MOVE_LIST.some(
			(m) => shown(m) && fits(m) && MOVES[m].dir !== "on" && m !== "turn",
		);
		const fresh =
			(lone
				? unmet.find((m) => MOVES[m].dir !== "on" && m !== "turn")
				: undefined) ??
			(this.over?.stops && p.turnOf
				? undefined
				: unmet.find((m) => this.may(`move:${m}`) && seen(MOVES[m].dir)));
		p.turnOf = !!fresh;
		const taken = [
			...c.row.map((v) => v.noun),
			...p.friends.map((v) => v.noun),
			c.mail?.noun ?? "",
			...this.reserved(),
		];
		const all = ways(
			{
				lay: this.shape(),
				node: p.node,
				chapter,
				to: chapter,
				g: c,
				lately: p.lately,
				taken,
				n,
				back,
				lead: lead(s.g),
				lights: s.lights,
				...(this.over?.may
					? { may: (x: string, y: string) => this.over?.may?.(x, y) ?? true }
					: {}),
				can: MOVE_LIST.filter(shown),
				hidden: (off) => !rest && this.may(`off:${off}`),
				...(fresh ? { teach: fresh } : {}),
			},
			w,
		);
		if (all.some((x) => x.move === fresh)) {
			this.meet(`move:${fresh}`);
		}
		for (const x of all) {
			if (x.off) {
				this.meet(`off:${x.off}`);
				if (x.place !== s.where) {
					p.away++;
				}
			}
		}
		all.forEach((x, k) => {
			x.id = `${s.lines.length}.${k}`;
		});
		const stops = this.over?.stops?.(
			all.map(({ node: _, under: __, ...x }) => x),
			this.now(),
			w,
		);
		stops?.forEach((k, i) => {
			if (k && all[i]) {
				all[i].stop = k;
			}
		});
		return all;
	}
	/** Letters of road in a block, for these hands. */
	private long(bl: { letters: number; secs?: number }): number {
		const s = this.s;
		return bl.secs ? bl.secs * s.cps + 45 : letters(bl.letters, s.cps * 12);
	}
	/**
	 * What a path holds: a word for what I am on or for where I am, and then
	 * whoever waits there.
	 */
	private along(bl: Block & { kind: "path" }, c: Game, w: Seed): Beat[] {
		const s = this.s;
		const p = s.plan;
		const path = p.path;
		p.scene = `path: ${path?.move ?? "run"}`;
		s.along = [c.ground, this.long(bl) + 60];
		const theirs = this.over?.beats?.(
			path ? (({ node: _, under: __, ...x }) => x)(path) : null,
			this.now(),
			w,
		);
		if (theirs) {
			return path?.move === "turn" ? [{ ...TURN[0] }, ...theirs] : theirs;
		}
		if (path?.off === "through") {
			return [{ ...INSIDE }];
		}
		if (path?.off === "short") {
			return [];
		}
		if (path?.off === "secret") {
			return [{ ...LEARN }];
		}
		if (path?.move === "turn") {
			return TURN.map((b) => ({ ...b }));
		}
		const out: Beat[] = [];
		if (path?.move === "break") {
			out.push({ ...WALL });
		}
		const x = s.slow && this.over ? 0.6 : next(w);
		if (
			path &&
			c.under &&
			!["run", "break", "ride"].includes(path.move) &&
			x < 0.5 &&
			this.brings("word:under")
		) {
			out.push({ ...UNDER });
		} else if (x > 0.75 && !PLACES[c.place].flip && this.brings("word:place")) {
			out.push({ ...PLACE });
		}
		return out;
	}
	/** The next beat of this scene, or of the next one. */
	private beatAfter(c: Game, w: Seed): Beat | null {
		const s = this.s;
		const p = s.plan;
		const bs = this.blocks();
		const no = (b: Beat) =>
			(s.setup.quiet && b.on[0] === "end" && !b.set.startsWith("last")) ||
			(c.off.includes("rub") && b.on.length === 1 && b.on[0] === "me");
		for (let k = 0; k < 60; k++) {
			while (p.queue.length) {
				const b = { ...(p.queue.shift() as Beat) };
				if (!no(b)) {
					return b;
				}
				if (b.meet) {
					const n = p.queue[0];
					if (n) {
						p.queue[0] = { ...n, meet: [...b.meet, ...(n.meet ?? [])] };
					} else {
						p.queue.push({ meet: b.meet, set: "leave", on: [b.meet[0]] });
					}
				}
			}
			const bl = bs[p.block] as Block | undefined;
			const more =
				bl &&
				(bl.kind === "road"
					? this.long(bl)
					: bl.kind === "path"
						? p.path?.move === "turn" || (p.path?.off && p.path.off !== "close")
							? 0
							: this.long(bl)
						: bl.kind === "page" && !p.lesson
							? Math.max(50, letters(s.run < 3 ? 230 : 70, s.cps * 12))
							: 0);
			if (more && c.ground - p.since < more - 45) {
				this.draw((bl as Block).chapter, c, w);
				continue;
			}
			if (p.lesson) {
				for (const g of [c, s.g]) {
					g.off = [
						...g.off.filter((x) => x !== "law" && !x.endsWith(" here")),
						...placeOff(s.run),
					];
				}
			}
			p.block++;
			if (p.block === 1) {
				s.slow = s.cps * 12 < SLOWLY;
			}
			p.since = c.ground;
			p.lesson = "";
			p.names = {};
			const nb = bs[p.block];
			if (!nb) {
				return null;
			}
			if (nb.kind === "page" || nb.kind === "lesson") {
				const l = LESSONS.find(
					(x) =>
						!s.known.includes(x.id) &&
						IDEAS[`lesson:${x.id}`].run <= s.run &&
						(nb.kind === "page" ? x.at === 0 : x.at > 0 && x.at <= nb.chapter),
				);
				if (l) {
					this.meet(`lesson:${l.id}`);
					p.lesson = l.id;
					p.scene = l.id;
					p.queue = l.beats.map((b) => ({ ...b }));
					s.known.push(l.id);
					c.off = c.off.filter((r) => !l.rules.includes(r));
					s.g.off = s.g.off.filter((r) => !l.rules.includes(r));
					for (const g of [c, s.g]) {
						g.off = [...new Set([...g.off, ...placeOff(s.run, true)])];
					}
				}
			} else if (nb.kind === "fork") {
				p.scene = "fork";
				p.queue = FORK(!!nb.rest);
			} else if (nb.kind === "path") {
				p.queue = this.along(nb, c, w);
			} else if (nb.kind === "road") {
				this.draw(nb.chapter, c, w);
			} else if (nb.kind === "boss") {
				const b = BOSSES.find((x) => x.id === nb.boss) as (typeof BOSSES)[0];
				p.scene = `boss: ${b.id}`;
				p.queue = (
					s.slow && s.run >= RHYTHM.into && b.short ? b.short : b.beats
				)
					.filter((x) => !(x.long && s.slow))
					.map((x) => ({ ...x }));
				p.node = { ...p.node, level: 0, lane: 0 };
				p.trail.joins[p.node.col] = b.id;
			}
			if (
				nb.kind !== "path" &&
				nb.kind !== "fork" &&
				p.path &&
				p.queue.length
			) {
				p.queue[0] = { ...p.queue[0], lands: true };
			}
		}
		return null;
	}
	private draw(chapter: number, c: Game, w: Seed) {
		const s = this.s;
		const p = s.plan;
		p.names = {};
		const post = c.mail && p.deck.length - p.mail >= 2;
		const at = Math.max(1, chapter);
		const fit = SCENES.filter(
			(x) =>
				this.may(`scene:${x.id}`) &&
				x.from <= at &&
				(!x.only || x.only === s.where) &&
				!(
					x.id === "meeting" &&
					(s.where === "mirror" || s.where === "valley")
				) &&
				(x.needs === "back"
					? c.met > 0 && !NOUNS[c.row[c.met - 1].noun].fixed
					: x.needs === "friend"
						? p.friends.length > 0
						: x.needs !== "mail") &&
				!(x.id === "letter" && c.mail),
		);
		const count = (id: string) => p.deck.filter((d) => d === id).length;
		const rested = fit.filter(
			(x) => !p.deck.slice(fit.length > 3 ? -2 : -1).includes(x.id),
		);
		const from = rested.length ? rested : fit;
		const least = Math.min(...from.map((x) => count(x.id)));
		const sc = post
			? (SCENES.find((x) => x.id === "delivery") as Scene)
			: pick(
					w,
					from.filter((x) => count(x.id) <= least),
				);
		p.deck.push(sc.id);
		this.meet(`scene:${sc.id}`);
		p.scene = sc.id;
		p.queue = [...sc.beats];
	}

	// ------------------------------------------------------------------ the end

	private beat() {
		const s = this.s;
		const g = s.g;
		s.steps++;
		if (!s.began || s.over || s.stage === "done") {
			return;
		}
		s.time += 1 / HZ;
		s.still += 1 / HZ;
		this.strike();
		if (s.setup.quiet || s.past) {
			return;
		}
		if (
			s.stage === "gap" &&
			s.opts.length > 1 &&
			s.heard <
				LISTENS +
					(s.hero ? (TRAITS[s.hero.id].listens ?? 0) : 0) +
					(this.over ? (this.tune().listens ?? 0) : 0) +
					(EASE[s.run - 1]?.[1] ?? 0)
		) {
			s.heard += 1 / HZ;
			s.deaf += 1 / HZ;
			return;
		}
		const t = this.over ? this.tune() : {};
		const [near, far] = t.leash ?? [NEAR, FAR];
		const waits = g.waits;
		if (s.still > IDLE) {
			g.waits = "";
		}
		const pace = s.pace / HZ;
		const h = haste(g.end);
		const on = s.go;
		const road =
			paceOn(on.move, g.me, g.end) *
			(on.move === "ride" && s.still < 1.2 ? 1 - GO.gait * on.gait : 1) *
			(s.hero ? TRAITS[s.hero.id].pace : 1) *
			(t.pace ?? 1) *
			(this.law()?.pace?.(s.quirk) ?? 1);
		const r = step(g, {
			do: "chase",
			letters: pace,
			heat:
				road *
				this.line().heat *
				pressed(s.setup.pressure ?? "even", s.cps * 12) *
				(near + (far - near) * Math.min(1, Math.max(0, lead(g) / g.cap))),
			...(this.line().rest ? { rest: true } : {}),
		});
		g.waits = waits;
		const front = g.row[0];
		for (const e of r.out) {
			this.out.push(e);
			if (e.kind === "held") {
				s.held = {
					thing: front?.noun === e.thing ? named(front) : e.thing,
					letters: e.letters,
				};
				s.losses.push({ k: "hold", what: e.thing, n: e.letters, at: g.ground });
			}
		}
		if (h > 1) {
			s.losses.push({
				k: "haste",
				what: adjective(g.end) || "hungry",
				n: pace * (h - 1),
				at: g.ground,
			});
		}
		this.floor();
		if (g.fall < g.ground - 1e-9 && !s.grabbed) {
			return;
		}
		s.grabbed = true;
		if (s.still > IDLE) {
			this.caught();
		}
	}
	/**
	 * turn: the hand comes down on a letter I have had two seconds to read, and
	 * never on the word I am in.
	 */
	private strike() {
		const s = this.s;
		const l = this.line();
		if (l.move !== "turn" || !l.holes || !l.struck || s.time - l.laid < 2) {
			return;
		}
		const at = l.holes[l.struck.length];
		if (at === undefined || s.stage !== "text" || at > s.i + 26) {
			return;
		}
		l.struck.push(at);
		if (at > s.i + 4) {
			this.out.push({ kind: "struck", line: l.n, at });
		} else {
			l.struck[l.struck.length - 1] = -1;
		}
	}
	/** On page one the end is only frightening. */
	private floor() {
		const g = this.s.g;
		if (this.line().chapter === 0 || this.s.over) {
			g.fall = Math.min(g.fall, g.ground - 7);
		}
	}
	/**
	 * It never stops a hand in the middle of a word. If the word saved me, it
	 * saved me.
	 */
	private wordEnd() {
		const s = this.s;
		if (!s.grabbed || s.over) {
			return;
		}
		if (lead(s.g) > 3) {
			s.grabbed = false;
			return;
		}
		this.caught();
	}
	private caught() {
		const s = this.s;
		s.grabbed = false;
		if (s.hp > 1) {
			s.hp--;
			this.out.push({ kind: "hurt", hp: s.hp });
			step(s.g, { do: "rest", lead: 18 });
			s.g.stun += 4;
			s.news = true;
			s.past = s.lastMet === "end";
			return;
		}
		s.why = this.reason();
		s.hp = 0;
		this.final(false, s.why);
	}
	/**
	 * Why I was caught, in one sentence: the largest thing that cost me ground
	 * lately.
	 */
	private reason(): string {
		const s = this.s;
		const since = s.g.ground - 130;
		const sum = new Map<string, { k: Loss["k"]; what: string; n: number }>();
		let held = 0;
		for (const l of s.losses) {
			if (l.at >= since) {
				if (l.k === "hold") {
					held += l.n;
					continue;
				}
				const id = l.k === "meet" ? `meet ${l.what}` : l.k;
				const o = sum.get(id) ?? { k: l.k, what: l.what, n: 0 };
				o.n += l.n;
				o.what = l.what;
				sum.set(id, o);
			}
		}
		let keys = 0;
		let steps = 0;
		for (let i = s.log.length - 1; i >= 0 && steps < HZ * 10; i--) {
			steps += s.log[i][0];
			keys++;
		}
		const slow = Math.min(40, (steps / HZ) * s.pace * 0.9 - keys);
		if (slow > 0) {
			sum.set("slow", { k: "slow", what: "", n: slow });
		}
		sum.set("hold", { k: "hold", what: "", n: 22 - held });
		const top = [...sum.values()].sort((a, b) => b.n - a.n)[0];
		const caught = "and the end caught up";
		const n = (x: number) => Math.round(x);
		if (!top || top.n < 5 || top.k === "hold") {
			return s.held.thing
				? s.held.letters < 14
					? `The ${s.held.thing} held the end for only ${s.held.letters} letters.`
					: `Once the end had eaten the ${s.held.thing}, nothing stood between us.`
				: "Nothing I left behind stood in the way of the end.";
		}
		if (top.k === "slip") {
			return `${n(top.n)} wrong keys let the end catch up.`;
		}
		if (top.k === "slow") {
			return s.still > IDLE
				? "I stopped, and the end did not."
				: `I slowed down for a moment, ${caught}.`;
		}
		if (top.k === "haste") {
			return `The end was ${top.what}, so it came faster than I could run.`;
		}
		const [how, who] = top.what.split(" ");
		const text: Record<string, string> = {
			climb: `The ${who} was a long climb`,
			ladder: `The ${who} was still a climb`,
			bite: `The ${who} bit me`,
			singe: `The ${who} burnt me`,
			swim: `The ${who} was a long swim`,
			ring: `The ${who} told the end where I was`,
			slide: `The ${who} was too big to slide over quickly`,
			pass: `I had to squeeze past the ${who}`,
			ash: `I was paper and the ${who} was on fire`,
			mush: `I was paper and the ${who} was wet`,
			ice: `I was wet and the ${who} froze me stiff`,
			self: `Making myself ${who} went badly`,
		};
		return `${text[how] ?? `The ${who} slowed me down`}, ${caught}.`;
	}
	private final(won: boolean, why: string) {
		const s = this.s;
		s.over = won ? "won" : "lost";
		const l = this.line();
		if (won) {
			this.feat("won");
		}
		if (!won) {
			l.cut =
				s.stage === "text" || s.stage === "gap" ? s.i : this.text().length;
			if (s.stage === "text" || s.stage === "gap") {
				l.said = "";
			}
			s.lines.length = s.cur + 1;
		}
		s.g.waits = "";
		this.stash();
		const n = s.lines.length;
		const w = sow(hash(`${s.setup.seed}:${n}`));
		const t = new Teller(
			sow(hash(`${s.setup.seed}/${n}`)),
			s.memory,
			[],
			[],
			s.hp > 1,
			s.setup.hero,
		);
		const gap: Gap = { kind: "again", on: [], options: [] };
		this.offer(gap, { set: "again.i", on: [] }, s.g, w);
		s.lines.push({
			n,
			pace: "breath",
			scene: "again",
			chapter: l.chapter,
			place: s.where,
			heat: 0,
			link: "",
			result: won ? "" : (t.from("caught", V.CAUGHT, {}, 99) as string),
			setup: t.setup("again.i", [{}], 99),
			gap,
			said: "",
			missed: [],
			marks: [],
			used: t.used,
			next: "",
			coming: [],
			met: [],
			mid: "",
			lanes: null,
			move: "run",
			by: null,
			dir: "on",
			hand: 1,
			units: [],
			starts: [],
			laid: s.time,
		});
		this.out.push({ kind: "laid", line: n });
		s.book = {
			title: title(s.g, won, s.lastMet),
			text: this.sentence(won ? undefined : s.cur),
			won,
			why,
			seed: s.setup.seed,
			seconds: Math.round(s.time),
			...(s.setup.date ? { date: s.setup.date } : {}),
		};
		this.out.push({ kind: "over", won });
		if (!won) {
			s.cur = n;
			s.i = 0;
			s.stage = "text";
		}
	}
	private nextSetup(said: string): Setup {
		const s = this.s;
		const base: Setup = {
			seed: hash(`${s.setup.seed} ${said}`),
			wpm: Math.round(s.cps * 12),
			...(s.setup.quiet ? { quiet: true } : {}),
			saved: this.saved(),
		};
		const last = said.split(" ").pop() as string;
		if (said.startsWith("keep")) {
			const v = s.plan.friends.find((x) => x.noun === last);
			return v ? { ...base, keep: v } : base;
		}
		if (said.startsWith("go")) {
			return { ...base, first: last as PlaceId };
		}
		return base;
	}

	// ------------------------------------------------------------------ looking

	/**
	 * The road from a line on: what was typed, what is next, and what waits for a
	 * choice.
	 */
	road(from = Math.max(0, this.s.cur - 2)): Piece[] {
		const s = this.s;
		const out: Piece[] = [];
		for (const l of s.lines.slice(from)) {
			const done = l.n < s.cur;
			const here = l.n === s.cur;
			const all = [l.link, l.result, l.setup];
			let at = 0;
			const i = done
				? Number.POSITIVE_INFINITY
				: here
					? s.stage === "text"
						? s.i
						: Number.POSITIVE_INFINITY
					: 0;
			const first = [l.link, l.result].filter(Boolean).join(" ");
			if (l.pair && l.n > s.cur) {
				out.push({
					line: l.n,
					kind: "pair",
					text: "",
					ends: false,
					about: [],
					ridden: 0,
					missed: [],
					options: l.pair.map((x) => ({ text: x, hits: [] })),
				});
			}
			for (const [k, text] of [first, l.mid, l.setup].entries()) {
				if (!text) {
					continue;
				}
				const t =
					l.cut !== undefined ? text.slice(0, Math.max(0, l.cut - at)) : text;
				if (t) {
					out.push({
						line: l.n,
						kind: k === 1 ? "lane" : "road",
						text: t,
						ends: k === 1 || (k === 0 && !!all[1]),
						about: k === 0 ? (l.n ? s.lines[l.n - 1].gap.on : []) : l.gap.on,
						ridden: Math.max(0, Math.min(t.length, i - at)),
						missed: l.missed
							.filter((m) => m >= at && m < at + text.length)
							.map((m) => m - at),
					});
				}
				at += text.length + 1;
			}
			if (l.cut !== undefined) {
				continue;
			}
			const open = here && s.stage !== "text";
			const typed =
				l.said.length -
				(here && s.stage === "word" ? (s.opt as Option).text.length - s.j : 0);
			const now =
				here && (s.stage === "gap" || s.stage === "space")
					? s.stage === "gap"
						? s.opts
						: (s.opt as Option).then
					: here && s.stage !== "text"
						? s.opts
						: l.gap.options;
			out.push({
				line: l.n,
				kind: "choice",
				text: l.said,
				ends: true,
				about: l.gap.on,
				ridden: open || done ? typed : 0,
				missed: [],
				...(done ? {} : { options: now }),
				...(l.gap.red ? { red: true as const } : {}),
				...(l.gap.blank ? { blank: true as const } : {}),
			});
			if (l.n === s.lines.length - 1 && !s.over) {
				out.push({
					line: l.n + 1,
					kind: "waits",
					text: l.next,
					...(l.nextPair
						? { options: l.nextPair.map((text) => ({ text, hits: [] })) }
						: {}),
					ends: false,
					about: l.gap.on,
					ridden: 0,
					missed: [],
				});
			}
		}
		return out;
	}
	/**
	 * What a picture needs to stand everything in its place. Plain, and safe to
	 * keep.
	 */
	view() {
		const s = this.s;
		const g = s.g;
		const l = this.line();
		const d = lead(g);
		const after = s.lines[s.cur + 1];
		const cp = (v: Thing) => ({ ...v });
		return {
			going: this.how(),
			land: this.land(),
			lane: this.lane(),
			hero: this.hero(),
			quirk: this.quirk(),
			lights: s.lights,
			hops: s.hops,
			time: s.time,
			wpm: s.cps * 12,
			run: s.run,
			place: s.where,
			chapter: l.chapter,
			scene: l.scene,
			ground: g.ground,
			lead: d,
			cap: g.cap,
			/** 0 is safe, 1 is caught. */
			danger: s.setup.quiet ? 0 : Math.max(0, Math.min(1, 1 - d / g.cap)),
			hat: s.hp > 1,
			me: cp(g.me),
			end: cp(g.end),
			/**
			 * What I am going along: it is not in `behind` or `ahead` until I land.
			 */
			under: g.under && cp(g.under),
			behind: g.row.slice(0, g.met).map(cp),
			ahead: ahead(g).map(cp),
			mail: g.mail && cp(g.mail),
			coming: [...(l.marks.length ? l.coming : []), ...(after?.coming ?? [])],
			eaten: g.eaten,
			held: s.held,
			ups: [...g.ups],
			sold: [...g.sold],
			bought: g.bought,
			off: [...g.off],
			friends: s.plan.friends.map(cp),
			streak: g.streak,
			stage: s.stage,
			line: s.cur,
			over: s.over,
			why: s.why,
			choosing: s.stage === "gap" && !s.over,
		};
	}
	/** The sentence so far, a paragraph for each place. */
	sentence(upTo = this.s.cur + 1): string[] {
		const s = this.s;
		const out: string[] = [""];
		let place = s.lines[0].place;
		for (const l of s.lines.slice(0, upTo + 1)) {
			if (l.scene === "again") {
				break;
			}
			if (l.place !== place) {
				out.push("");
				place = l.place;
			}
			const t =
				l.cut !== undefined
					? pause(l).slice(0, l.cut + 1)
					: l.n === s.cur && s.stage === "text"
						? this.text(l).slice(0, s.i)
						: `${pause(l)}${l.said}${stop(l)}`;
			out[out.length - 1] += t;
		}
		return out.map((x) => x.trim().replace(/,$/, "")).filter(Boolean);
	}
	/** Everywhere there is, and where I have been. */
	map(): RunMap {
		const s = this.s;
		const chapters = [0];
		for (const b of this.blocks()) {
			if (b.kind === "path") {
				chapters.push(b.chapter);
			}
		}
		return mapOf(
			this.shape(),
			s.plan.trail,
			s.plan.node,
			chapters.length,
			chapters,
		);
	}
	private how(): Going {
		const s = this.s;
		const g = s.go;
		const l = this.line();
		const at =
			s.stage === "text" || s.stage === "gap" ? s.i : this.text(l).length + s.j;
		const unit = l.units.find((u) => at <= u.at + u.n) ?? null;
		return {
			move: g.move,
			dir: g.dir,
			hand: g.hand,
			level: s.plan.node.level,
			by: g.by,
			power:
				g.rope >= 0
					? Math.max(0, Math.min(1, (s.time - g.rope) / GO.top_))
					: g.power,
			risk: g.risk,
			count: g.count,
			along: Math.max(0, Math.min(1, (s.g.ground - s.along[0]) / s.along[1])),
			unit,
			through: unit ? Math.max(0, Math.min(1, (at - unit.at) / unit.n)) : 0,
		};
	}
	private land(): Ground {
		const p = this.s.g.spot;
		const { size, heat, noise, heart, body, water } = p;
		const k = p.law ? p[p.law] : 0;
		return {
			place: p.noun,
			state: { size, heat, noise, heart, body, water },
			law: k ? wordFor([p.law as "size", k > 0 ? 1 : -1]) : "",
			marks: [...(p.marks ?? [])] as Ground["marks"],
		};
	}
	private lane(): LaneView | null {
		const x = this.line().lanes;
		return x && x.done < x.cols
			? {
					mine: x.mine,
					col: x.done,
					of: x.cols,
					sides: x.lanes.map((y) => y.side),
				}
			: null;
	}
	private quirk(): QuirkView | null {
		const s = this.s;
		const q = s.quirk;
		return this.law()
			? {
					place: q.place,
					power: q.power,
					risk: q.risk,
					count: q.count,
					shut: this.shut(this.line().lanes?.lanes.length ?? 0),
				}
			: null;
	}
	private hero(): HeroView | null {
		const h = this.s.hero;
		return h && { id: h.id, power: h.power, risk: h.risk, count: h.count };
	}
	lines(): readonly Line[] {
		return this.s.lines;
	}
	page(): Page | null {
		return this.s.book;
	}
	/** The setup for the next run, once the last gap is typed. */
	next(): Setup | null {
		return this.s.next;
	}
	log(): { keys: [number, string][]; steps: number } {
		return { keys: this.s.log, steps: this.s.steps };
	}
	/** What a friend gets: whoever still stands, and the words I used most. */
	friendPage(): FriendPage {
		const s = this.s;
		return {
			things: s.plan.friends.slice(-2).map((v) => ({ ...v })),
			words: s.words.slice(-5),
		};
	}
	/**
	 * What to keep. Good once the ride is over; a ride left in the middle keeps
	 * only what was read and learnt.
	 */
	saved(): Saved {
		const s = this.s;
		const was = s.setup.saved ?? newSaved();
		const over = !!s.over;
		const runs = was.runs + (over ? 1 : 0);
		const finished = was.finished + (s.over === "won" ? 1 : 0);
		const daily = s.setup.mode === "daily";
		const has = new Set([
			...was.unlocks,
			...s.feats.filter((f) => f !== "won" && f !== "clean"),
		]);
		if (runs >= 3) {
			has.add("today");
		}
		for (const id of Object.keys(HEROES) as HeroId[]) {
			if (!HEROES[id].open && earned(id, s.tally, s.feats)) {
				has.add(`hero:${id}`);
			}
		}
		if (finished >= 2) {
			has.add("retell");
		}
		const page = s.book;
		const kept =
			page && !(daily && was.book.some((b) => b.date === page.date && b.won));
		return {
			runs,
			finished,
			memory: daily
				? was.memory
				: { tick: s.memory.tick, seen: { ...s.memory.seen } },
			known: daily ? was.known : [...s.known],
			moves: daily ? (was.moves ?? []) : [...s.moves],
			ideas: daily
				? (was.ideas ?? ideasBefore(was.runs + 1))
				: s.plan.ideas.slice(0, s.told),
			places: s.places.filter((x) => x !== "field"),
			unlocks: [...has],
			book: kept ? [...was.book, page] : was.book,
		};
	}
}
/**
 * Slips in a key, for a stranger who types this fast (Dhakal et al. 2018),
 * until I know better.
 */
const slipsAt = (wpm: number) => Math.max(0.014, Math.min(0.058, 1.62 / wpm));
/**
 * How much a rider's speed usually comes and goes, and how much the end makes
 * of it.
 */
const ROUGH = 0.13;
const ROUGHLY = 0.25;
const OOPS = new Set(["slip", "short", "buck", "gasp", "fall", "sag"]);
/** How often a line has others beside it, by run. */
const LANES_ON = [0.55, 0.7, 0.85, 0.92, 0.95];
/** What opens the ones who are not there from the start. */
const earned = (
	id: HeroId,
	t: Record<string, number>,
	feats: string[],
): boolean => {
	const n = (k: string) => t[k] ?? 0;
	return id === "ione"
		? feats.includes("won")
		: id === "armour"
			? n("slips") >= 10 && feats.includes("short")
			: id === "crow"
				? n("swing:fly") + n("glide:carry") >= 3
				: id === "puppet"
					? feats.includes("clean")
					: id === "ink"
						? feats.includes("ghost")
						: id === "deep"
							? n("air") >= 3
							: false;
};
/**
 * How long a setup of this kind tends to be, names and all, so that the line
 * before it can leave room.
 */
const usual = (id: V.SetupId): number => {
	const xs = (V.SETUPS[id] as readonly string[])
		.map(
			(x) =>
				put(x.split(" > ")[0].replace(/^[~^]/, ""), { N: "wolfs", M: "wolfs" })
					.length,
		)
		.sort((a, b) => a - b);
	return xs[Math.floor(xs.length / 3)];
};
/** The word on me that made a meeting go the way it did. */
const because = (how: string, me: Thing): string =>
	how === "warm"
		? me.water > 0
			? "wet"
			: me.heat < 0
				? "frozen"
				: "iron"
		: how === "tooth"
			? "iron"
			: how === "share"
				? "kind"
				: how === "ash" || how === "mush"
					? "paper"
					: "";
/**
 * Nobody types a comma, but the book has them where the road steps, unless the
 * sentence runs straight on.
 */
export const pause = (l: Line) => {
	const head = [l.link, l.result].filter(Boolean).join(" ");
	const mid = l.lanes
		? `${Array.from({ length: l.lanes.cols }, (_, c) => (l.lanes as LanesX).lanes[(l.lanes as LanesX).went[c] ?? (l.lanes as LanesX).mine].cells[c].text).join(", ")}, `
		: "";
	return `${head}${mid ? (l.result ? ", " : " ") + mid.trimEnd() : (l.result && !/^((and )?(into|leave|call|meet|come)|straight|only) /.test(l.setup)) || (!l.n && l.link) ? "," : ""} ${l.setup} `.trimStart();
};
export const stop = (l: Line) =>
	l.next === "until" || l.next === "because" ? " " : ", ";
/**
 * What places and people do to each other is held back a run longer than the
 * rules say: run two has enough to it. And during a lesson the place keeps out
 * of it altogether, or the lesson might not show what it is there to show.
 */
const placeOff = (run: number, lesson = false): string[] => [
	...PLACE_RULES.filter((x) => lesson || x.run >= run).map(
		(x) => `${x.id} here`,
	),
	...(lesson ? ["law"] : []),
];
const copy = (p: Plan): Plan => JSON.parse(JSON.stringify(p)) as Plan;
