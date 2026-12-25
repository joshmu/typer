/** Where everything meets: the road, the country, the things, the rider, the end and the camera, driven by a `Brain` and nothing else.
 * It asks no rules. It reads what the road says (`road()`), what is true (`view()`), and what just happened (`Happening`), and shows it. */
import * as THREE from "three";
import type { Body, Happening, Letter, State } from "../../contract";
import { AXES, wordFor } from "../../ride/content";
import { blockWidth } from "../road/glyphs";
import { clamp, damp, lerp } from "../util";
import { Bits } from "./bits";
import { BlockRoad, RIDGE } from "./blocks";
import type { Brain, Piece, View, Way } from "./brain";
import { Director, Follow } from "./camera";
import {
	type Along,
	boneOf,
	borrow,
	type Chaser,
	flat,
	foot,
	give,
	hatOf,
	makeEnd,
	makeRider,
	NATURAL,
	natural,
	opens,
	type Rider,
	reachAt,
	scaleOf,
	type Told,
} from "./cast";
import { Country, type Cut, type Room } from "./country";
import { Doors } from "./doors";
import { Fly } from "./fly";
import { placeOf } from "./places";
import { Shots } from "./shots";
import { setTear } from "./tear";
import { drape, plateau, type Swell, spot, Track } from "./track";

/** A letter is about this wide. */
export const AVG = 0.66;
/** How far every letter leans to the reader. */
export const TILT = 0.8;
/** Height of a small letter, in the world. */
export const X_HEIGHT = 0.525;
/** Where the middle of the leaning face is, from the letter's own spot: out towards the camera, and down. */
const FACE_OUT = RIDGE.z + RIDGE.depth / 2 + Math.cos(TILT) * 0.58;
const FACE_DOWN = Math.sin(TILT) * 0.58;
interface Let {
	id: number;
	ch: string;
	s: number;
	sT: number;
	w: number;
	side: number;
	up: number;
	lift: number;
	piece: Piece;
	i: number;
	tone: Letter["tone"];
	state: Letter["state"];
	lane: number;
	dirty: boolean;
	gone: number;
	ends: boolean;
	slipped: number;
	short: boolean;
}
interface Lane {
	word: string;
	lets: Let[];
	w: number;
}
interface Fork {
	piece: Piece;
	lanes: Lane[];
	after: Let;
}
interface Gap {
	piece: Piece;
	lanes: Lane[];
	after: Let[];
	s0: number;
	s1: number;
	bodies: Thing[];
	/** Everybody the word will change, and whether the end is one of them. */
	abouts: Thing[];
	end: boolean;
	shown: number;
}
export interface Thing {
	noun: string;
	body: Told;
	state: State;
	u: number;
	off: number;
	offT: number;
	x: number;
	z: number;
	y: number;
	yaw: number;
	k: number;
	hw: number;
	front: number;
	back: number;
	h: number;
	born: number;
	way: Way | null;
	met: boolean;
	gone: string;
	goneAt: number;
	room: Room | null;
	cut: Cut | null;
	tear: number;
	tearAt: number;
	patch: number;
	hurt: boolean;
	eaten: number;
	ridden: boolean;
	busy: number;
	/** It stands here, in the middle of a bend, and not beside the road. */
	fixed: THREE.Vector3 | null;
	spin: number;
	/** Only written about: it stands a long way off. */
	far: boolean;
	/** I carry it: 1 once I have picked it up, 2 from the first word about it. */
	rides: 0 | 1 | 2;
	/** Drawn this much larger or smaller than it is, and how much it is now. */
	showT: number;
	show: number;
	/** What the road does over it, kept so that it can go down with it. */
	swell: Swell | null;
	/** Its size when the road was laid. */
	laidK: number;
	ease: number;
	/** The hill, once it is known to be a whale. */
	awake: boolean;
	/** The end, coming over: when it set off and from where. */
	leapt: number;
	from: THREE.Vector3 | null;
	more: Room[];
	/** It has just been changed, and goes on ahead once that has been seen. */
	stay: Stage["shown"];
}
/** Seconds a change is worth looking at, from the first letter of the word. */
const SEEN = 1.9;
/** Colours of what words and reactions throw about. Blue is only for help. */
const HUE: Record<string, number> = {
	heat1: 0xf2873d,
	"heat-1": 0xcfe9f0,
	water1: 0x8fc4cf,
	"water-1": 0xd9b987,
	heart1: 0x7fc3d4,
	"body-1": 0xfaf4e2,
	body1: 0x8a8f96,
	steam: 0xf6f2e6,
	melt: 0xffa24a,
	catch: 0xff7a1e,
	chill: 0xcfe9f0,
	ice: 0xcfe9f0,
	ash: 0x3a2f28,
	mush: 0xd8ceb2,
	shatter: 0xbfe2ea,
	eat: 0xf4ead2,
	wake: 0xffd38a,
	calm: 0x7fc3d4,
};
/** What each link leaves behind on the one who does it (0) and the one it is done to (1), so that a chain can be shown a step at a time. The world has the last word. */
const AFTER: Record<
	string,
	(
		who: 0 | 1,
		s: State,
		alone: boolean,
		natural: State,
	) => Partial<State> | null
> = {
	steam: (w, s, alone) =>
		alone
			? { heat: 0, water: s.water - 1 }
			: w
				? { water: s.water - 1 }
				: { heat: 0 },
	catch: (w) => (w ? { heat: 1 } : null),
	melt: (w, s, _, n) =>
		w ? { heat: 0, water: 1, ...(s.heat <= -2 ? { body: n.body } : {}) } : null,
	chill: (w) => (w ? { heat: -1 } : null),
	ice: (w, s, alone) =>
		alone && !w ? { heat: -2, water: 0, body: Math.max(1, s.body) } : null,
	wake: (w, s) => (w ? { noise: 0, heart: s.heart > 0 ? s.heart : -1 } : null),
	calm: (w) => (w ? { heart: 0 } : null),
	eat: (w, s) =>
		w ? null : { size: Math.min(3, s.size + 1), heart: s.heart + 1 },
};
const flank = 0.62;
const OVER = new Set(["climb", "ladder", "slip", "slide", "crack", "carry"]);
const HOP = new Set(["step", "stub"]);

export class Stage {
	readonly scene = new THREE.Scene();
	readonly camera = new THREE.PerspectiveCamera(37, 1.6, 0.3, 260);
	readonly director = new Director(this.camera);
	readonly track = new Track();
	readonly country: Country;
	readonly road: BlockRoad;
	readonly bits: Bits;
	readonly fly: Fly;
	readonly doors = new Doors();
	readonly end: Chaser = makeEnd();
	readonly rider: Rider = makeRider();
	private hero = new THREE.Group();
	brain!: Brain;
	view!: View;
	/** Everything laid and not yet eaten, in the order it is ridden. */
	path: Let[] = [];
	private falling: Let[] = [];
	gap: Gap | null = null;
	things: Thing[] = [];
	private laid = new Set<string>();
	fork: Fork | null = null;
	pos = 0;
	private laidS = 0;
	private laidU = 0;
	clock = 0;
	private live = false;
	private later: { at: number; do: () => void }[] = [];
	private carryLift = 0;
	/** The letter at which we came to this place. */
	private sinceS = 0;
	private turnNo = 0;
	rideS = new Follow(0, 0.3);
	shownS = 0;
	private at = new THREE.Vector3();
	private hop = 0;
	private hopV = 0;
	private yaw = 0;
	private lean = 0;
	private wobble = 0;
	fallS = -14;
	private fallV = 0;
	private thump = 0;
	near = 0;
	/** What a word has just changed, and until when that is worth looking at. */
	shown: { on: (Thing | "end")[]; until: number } | null = null;
	readonly shots = new Shots(this);
	/** Things being done by or to somebody between choices, each until its moment is over. */
	private acts: { on: (Thing | "end")[]; from: number; until: number }[] = [];
	over = "";
	private overAt = 0;
	private eatenMe = false;
	private skin = { block: new THREE.Color(), ink: new THREE.Color() };
	/** Height of the window. On a small one the words are drawn a little larger, as far as its extra width allows. */
	tall = 900;
	private lieU = 0;
	/** Which way the country runs, in half turns, and the bend that is turning it. */
	private base = 0;
	ring: { u0: number; u1: number; from: number; t: Thing } | null = null;
	private heroPatch: number;
	private wasHeld = "";
	private hat: THREE.Object3D | null = null;
	private hatless = -1;
	/** Told everything that happens, a moment after it is shown to have happened. */
	hear: (h: Happening) => void = () => {};
	constructor(
		readonly o: {
			seed?: number;
			first?: string;
			places?: string[];
			calm?: boolean;
		} = {},
	) {
		this.country = new Country(this.scene, {
			seed: o.seed ?? 7,
			first: o.first ?? "field",
			places: o.places,
		});
		this.road = new BlockRoad({ capacity: 512, lean: TILT });
		this.bits = new Bits(420, this.country.ground);
		this.fly = new Fly(this.road);
		this.scene.add(
			this.road.root,
			this.bits.mesh,
			this.doors.root,
			this.end.root,
			this.hero,
		);
		this.hat = boneOf(this.rider, "hat");
		this.loose = hatOf(this.rider);
		this.loose.visible = false;
		this.scene.add(this.loose);
		this.crown = boneOf(this.end, "crown");
		this.hero.add(this.rider.root);
		this.hero.rotation.order = "YZX";
		this.heroPatch = this.country.contacts.take();
		if (o.calm) {
			this.director.swing = 0;
		}
		this.end.slam = (s) => this.slam(s);
		this.end.letterAt = (s) => this.nearest(s);
		this.paint(1, o.first ?? "field");
	}
	/** Begin a ride, in the same memory as the last. */
	start(brain: Brain) {
		for (const t of [...this.things]) {
			this.forget(t);
		}
		this.road.clear();
		this.fly.clear();
		this.doors.clear();
		this.eatenEnd = null;
		this.acts = [];
		this.path = [];
		this.falling = [];
		this.gap = null;
		this.fork = null;
		this.laid.clear();
		this.pos = this.sinceS = 0;
		this.laidS = this.laidU = 0;
		this.clock = 0;
		this.live = false;
		this.later = [];
		this.shownS = 0;
		this.rideS = new Follow(0, 0.3);
		this.fallS = -14;
		this.shown = null;
		this.over = "";
		this.eatenMe = false;
		this.near = 0;
		this.turnNo = 0;
		this.base = 0;
		this.ring = null;
		this.hero.visible = true;
		this.track.reset();
		setTear(0, 0, 0, 0, 0, 0, 0, 0, 0);
		setTear(1, 0, 0, 0, 0, 0, 0, 0, 0);
		this.end.reset();
		this.hop = this.hopV = this.wobble = 0;
		this.wasHeld = "";
		this.reveal = -1;
		this.brain = brain;
		this.view = brain.view();
		this.rider.set({ ...NATURAL.me, ...this.view.me }, true);
		const place = this.view.place;
		this.country.reset(place, 0);
		this.paint(1, place);
		this.track.bend(2, 14, -0.4, 0.5);
		this.laidU = 16;
		for (let i = 0; i < 7; i++) {
			this.road.add({
				ch: " ",
				x: -0.25 - i * 0.44,
				y: 0.1,
				z: 0,
				yaw: 0,
				pitch: 0,
				post: 1.6,
				tone: "road",
				state: "ahead",
			});
		}
		this.lay();
		this.end.set(this.view.end, true);
		this.relie(true);
		this.road.settle();
		this.director.reset();
		for (let i = 0; i < 40; i++) {
			this.update(1 / 60);
		}
		this.clock = 0;
	}

	// ---- laying the sentence
	private wide = (t: string) => [...t].reduce((n, c) => n + blockWidth(c), 0);
	/** Put down whatever the brain has added since last time. */
	private lay() {
		const ps = this.brain.road();
		const g = this.gap;
		if (g?.piece.text) {
			this.commit(g);
		}
		const f = this.fork;
		if (f && (f.piece.text || f.piece.shut)) {
			this.join(f);
		}
		const spare = this.retract(ps);
		for (let i = 0; i < ps.length; i++) {
			const p = ps[i];
			if (this.laid.has(p.id)) {
				continue;
			}
			this.laid.add(p.id);
			if (p.kind === "choice") {
				this.open(p, ps);
				continue;
			}
			/* a piece that waits was laid with its choice, just now, unless the choice is over and only its words have changed */
			if (p.kind === "also") {
				this.stand2(p);
				continue;
			}
			const hill = this.find("hill");
			if (hill && !hill.swell && !hill.met) {
				this.mount(hill);
			}
			const up =
				hill &&
				!hill.met &&
				this.track.uAt(this.laidS) < hill.u + hill.back - 6;
			if (up) {
				if (p.way) {
					hill.way = p.way;
				}
			} else if (p.round) {
				this.circle(p.round, this.wide(`${p.text} `));
			} else if (p.way) {
				let room = this.wide(`${p.text} `);
				for (
					let j = i + 1;
					j < ps.length && ps[j].kind === "road" && !ps[j].way;
					j++
				) {
					room += this.wide(`${ps[j].text} `);
				}
				this.shape(p.way, room, this.wide(`${p.text} `), this.looksBack(ps, i));
			} else {
				this.bendFor(
					this.wide(`${p.text} `),
					this.looksBack(ps, i)
						? ps[i + 1]?.kind === "choice"
							? 0.12
							: -0.5
						: -0.42,
				);
			}
			const from = this.laidS;
			this.write(p, p.text, "road", this.path);
			if (p.place) {
				const s = from + this.wide(`${p.text} `) - 1;
				const at = this.track.beside(this.track.uAt(s), 0, V1);
				this.country.enter(p.place, at.x + 5);
			}
			if (p.way?.how === "slide" || p.way?.how === "carry") {
				for (const l of this.path) {
					if (l.piece === p) {
						l.tone = "help";
						l.dirty = true;
					}
				}
			}
		}
		for (const t of spare) {
			if (this.things.includes(t) && !this.gap?.bodies.includes(t) && !t.stay) {
				t.body.act("leave");
				t.gone = "off";
				t.goneAt = this.clock;
			}
		}
		this.relie();
	}
	/** Whether the next choice after this stretch is about somebody who will be behind by then. If so the stretch comes towards the reader, so that what is on it can be looked back at. */
	private looksBack(ps: readonly Piece[], i: number) {
		const c = ps.slice(i + 1).find((p) => p.kind === "choice");
		if (!c || c.brings?.length) {
			return false;
		}
		return c.about.some((n) => {
			if (n === "end") {
				return true;
			}
			const t = this.find(n);
			return !!t && (t.met || !!t.way || ps[i].way?.noun === n);
		});
	}
	/** Take up road that is laid and not reached but is no longer what the story says. Whoever was waiting on it may be wanted again, and is handed back. */
	private retract(ps: readonly Piece[]): Thing[] {
		const now = new Set(ps);
		const fall = (l: Let) => {
			this.laid.delete(l.piece.id);
			l.gone = 0.001;
			this.road.set(l.id, { state: "crumbling", tone: "choice" });
			this.falling.push(l);
		};
		let i = this.pos;
		while (i < this.path.length && now.has(this.path[i].piece)) {
			i++;
		}
		const g = this.gap;
		const lost = !!g && (!now.has(g.piece) || i < this.path.length);
		if (i >= this.path.length && !lost) {
			return [];
		}
		if (i < this.path.length) {
			const cut = this.path.splice(i);
			cut.forEach(fall);
			const l = this.path[i - 1];
			if (l) {
				this.laidS = l.sT + l.w / 2;
				this.stepped = l.ends;
			}
			this.track.cut(this.track.uAt(this.laidS) + 0.5);
			for (const t of this.things) {
				if (!t.met && t.way && cut.some((c) => c.piece.way === t.way)) {
					t.way = null;
					t.ridden = false;
				}
			}
		} else if (g) {
			this.laidS = g.s0 - 0.32;
		}
		this.fresh();
		if (!g || !lost) {
			return [];
		}
		for (const l of g.lanes) {
			l.lets.forEach(fall);
		}
		g.after.forEach(fall);
		this.gap = null;
		this.doors.clear();
		this.spare = g.bodies;
		return g.bodies;
	}
	private spare: Thing[] = [];
	/** The land leans away as a thing is named and comes round it as it is met, and always finds its way back to the middle of the country. */
	/** Where the next bend may start. Bends that were laid for road beyond the last letter are taken back first, or each short stretch would push them further ahead of the words. */
	private fresh(from = this.track.uAt(this.laidS)) {
		this.laidU = Math.max(from, this.track.unbend(from + 0.3));
		return this.laidU;
	}
	private bendFor(length: number, lean: number, rise?: number) {
		const at = this.fresh();
		const L = Math.max(11, length * 0.95);
		this.track.beside(at, 0, V1);
		const y = V1.y;
		const to = lean + this.home(at);
		const turn = to - this.track.heading(at + 0.5);
		const want = [1.6, 0.1, 2.2, 0.8][this.turnNo++ % 4];
		this.track.bend(at, L, turn, rise ?? clamp(want - y, -1.5, 1.5));
		this.laidU = at + L;
	}
	/** The heading that brings the road back to the middle of the country. */
	private home(u: number, k = 0.035, most = 0.35) {
		return (
			this.base * Math.PI +
			clamp(this.country.off(this.track.beside(u, 0, V1).z) * k, -most, most)
		);
	}
	/** Right round, about somebody. The camera stays on the outside, so he is in the picture all the way. */
	private circle(who: { noun: string; state: State }, length: number) {
		const tr = this.track;
		const at = Math.max(tr.uAt(this.laidS), this.laidU) + 0.5;
		const L = clamp(length * 0.95, 23, 32);
		this.base++;
		tr.bend(at, L, this.base * Math.PI - tr.heading(at), 0);
		this.laidU = at + L + 3;
		const a = tr.beside(at, 0, new THREE.Vector3());
		const b = tr.beside(at + L, 0, new THREE.Vector3());
		const top = tr.beside(at + L / 2, 0, new THREE.Vector3());
		const mid = a.clone().add(b).multiplyScalar(0.5).lerp(top, 0.42);
		this.relie();
		const t = this.bring(who.noun, who.state, at);
		t.fixed = mid;
		t.offT = t.off = 0;
		t.x = mid.x;
		t.y = mid.y;
		t.z = mid.z;
		if (t.room) {
			t.room.x = mid.x;
			t.room.z = mid.z;
			t.room.r = 6.5;
		}
		this.ring = { u0: at, u1: at + L, from: tr.heading(at), t };
		this.country.round(mid.x, mid.z);
	}
	private write(
		p: Piece,
		text: string,
		tone: Letter["tone"],
		into: Let[],
		o: { lane?: number; s?: number; side?: number; up?: number } = {},
	): number {
		let s = o.s ?? this.laidS;
		const s0 = s;
		const cs = `${text} `;
		const lane = o.lane ?? -1;
		let prev = into[into.length - 1];
		if (lane < 0 && this.stepped) {
			s += 0.16;
		}
		const lift = lane < 0 && this.stepped ? 0.3 : 0;
		[...cs].forEach((ch, i) => {
			const w = blockWidth(ch);
			const noun =
				tone === "road" && p.nouns?.some(([a, b]) => i >= a && i < b);
			const l: Let = {
				id: 0,
				ch,
				s: s + w / 2,
				sT: s + w / 2,
				w,
				side: o.side ?? 0,
				up: o.up ?? 0,
				lift: lift * Math.max(0, 1 - (s - s0) / 6.5),
				piece: p,
				i,
				tone: noun ? "noun" : tone,
				state: "ahead",
				lane,
				dirty: true,
				gone: 0,
				ends: false,
				slipped: -9,
				short: false,
			};
			l.id = this.road.add(
				this.letter(l),
				Math.min(0.5, (into.length - this.pos) * 0.004 + i * 0.012),
			);
			into.push(l);
			s += w;
			prev = l;
		});
		if (o.s === undefined) {
			this.laidS = s;
			this.stepped = !!p.ends;
		}
		prev.ends = !!p.ends;
		return s - s0;
	}
	/** A clause has just ended: the next one starts a step up. */
	private stepped = false;
	private open(p: Piece, ps: readonly Piece[]) {
		const s0 = this.laidS + 0.32;
		const n = p.options?.length ?? 0;
		const lanes: Lane[] = [];
		let far = 0;
		(p.options ?? []).forEach((w, i) => {
			const lets: Let[] = [];
			const up = (n - 1 - i) * 1.02;
			const got = this.write(p, w, p.red ? "threat" : "choice", lets, {
				lane: i,
				s: s0,
				side: up,
				up,
			});
			lanes.push({ word: w, lets, w: got });
			far = Math.max(far, got);
		});
		this.laidS = s0 + far + 0.1;
		const g: Gap = {
			piece: p,
			lanes,
			after: [],
			s0,
			s1: this.laidS,
			bodies: [],
			abouts: [],
			end: p.about.includes("end"),
			shown: this.clock,
		};
		this.gap = g;
		const wait = ps[ps.indexOf(p) + 1];
		if (p.brings?.length) {
			const at = this.fresh(this.track.uAt(s0) - 1);
			const L = 25;
			const home = this.home(at);
			const river = p.brings.some((b) => flat(b.noun));
			const to = (p.brings.some((b) => b.noun === "hill") ? 0.12 : 0.45) + home;
			this.track.bend(
				at,
				L,
				to - this.track.heading(at + 0.5),
				river ? -0.4 - clamp(V1.y * 0.5, -0.5, 1) : 0.3,
			);
			this.laidU = at + L;
		}
		let u = this.track.uAt(this.laidS) + 0.5;
		for (const b of p.brings ?? []) {
			const back = b.again ? this.find(b.noun) : null;
			if (back) {
				back.body.act("leave");
				back.gone = "off";
				back.goneAt = this.clock;
			}
			const old = this.spare.find(
				(t) => t.noun === b.noun && !t.gone && !t.way,
			);
			let t: Thing;
			if (old) {
				t = old;
				t.u = u + t.front;
				this.settle(t);
				this.touchRoom(t);
			} else {
				t = this.bring(b.noun, b.state, u, !!b.far);
			}
			t.rides = b.rides ? 1 : 0;
			g.bodies.push(t);
			if (t.noun === "hill") {
				t.u += 0.5;
				this.touchRoom(t);
			}
			if (t.noun === "end") {
				this.leap(t);
			}
			if (!t.far) {
				u = t.u + t.back + 0.7;
			}
		}
		// whoever is still to come goes on ahead, past the words that have just been laid
		for (const t of this.things) {
			if (
				!t.met &&
				!t.way &&
				!t.swell &&
				!t.gone &&
				!t.far &&
				!t.rides &&
				!g.bodies.includes(t)
			) {
				if (t.noun === "end") {
					continue;
				}
				if (t.u - t.front < u && this.shown?.on.includes(t)) {
					t.stay = this.shown;
					continue;
				}
				if (t.u - t.front < u) {
					t.u = u + t.front;
					this.touchRoom(t);
				}
				g.bodies.push(t);
				u = t.u + t.back + 0.7;
			}
		}
		if (p.asks === "place") {
			this.relie();
			const word =
				ps[ps.indexOf(p) + 1]?.kind === "waits"
					? this.wide(`${ps[ps.indexOf(p) + 1].text} `)
					: 0;
			let v = u + word + 0.6;
			for (const id of p.options ?? []) {
				const w = this.doors.wide(id);
				const off = 1.9 + w * 0.28;
				this.track.beside(v + w / 2, off, V1);
				V1.y = this.country.ground(V1.x, V1.z) - 0.05;
				const r: Room = { x: V1.x, z: V1.z, r: w * 0.55 + 0.6, y: V1.y };
				this.country.rooms.push(r);
				this.later.push({
					at: this.clock + 26,
					do: () => {
						this.country.rooms = this.country.rooms.filter((o) => o !== r);
					},
				});
				this.country.disturb(V1.x - 5, V1.x + 5);
				this.doors.stand(
					id,
					V1,
					this.track.heading(v),
					this.country.clockNow,
					v + w / 2,
					off,
				);
				v += w + 0.9;
			}
		}
		g.abouts = p.about.map((n) => this.find(n)).filter((t): t is Thing => !!t);
		if (g.abouts.some((t) => t.noun === "end")) {
			g.end = false;
		}
		if (wait?.kind === "waits") {
			this.laid.add(wait.id);
			this.write(wait, wait.text, "road", g.after);
		}
	}
	/** What has just been changed stays where it is until that has been seen, and only then hurries on past the next choice. */
	private onward(t: Thing) {
		t.stay = null;
		const g = this.gap;
		if (t.met || t.way || t.gone) {
			return;
		}
		let u = this.track.uAt(this.laidS) + 0.5;
		for (const o of g?.bodies ?? []) {
			if (o !== t && !o.far && !o.gone) {
				u = Math.max(u, o.u + o.back + 0.7);
			}
		}
		if (t.u - t.front < u) {
			t.u = u + t.front;
			this.touchRoom(t);
		}
		if (g && !g.bodies.includes(t)) {
			g.bodies.push(t);
		}
	}
	/** Whoever has been met falls behind, so that he never stands among words still to be read; and whoever is still being talked about does not fall so far behind that he cannot be seen. */
	private trail(t: Thing, u: number) {
		if (
			!t.met ||
			t.gone ||
			t.fixed ||
			t.far ||
			t.rides ||
			t.noun === "end" ||
			flat(t.noun)
		) {
			return;
		}
		const g = this.gap;
		const was = t.u;
		if (g && !t.swell && t.way?.how !== "through") {
			const g0 = this.track.uAt(g.s0) - 1.3;
			if (
				g0 - u < 9 &&
				t.u + t.back > g0 &&
				(!t.ridden || u > t.u + t.back * 0.5)
			) {
				t.u = g0 - t.back;
			}
		}
		if (
			(g?.abouts.includes(t) || this.view.held === t.noun) &&
			u - t.u - t.back > (t.h < 1.2 ? 9 : 12)
		) {
			t.u = u - (t.h < 1.2 ? 6.5 : 9) - t.back;
			t.swell = null;
		}
		if (t.u !== was) {
			t.offT = Math.max(
				t.noun === "hill" && !t.swell
					? foot(t.noun).z1 * t.k + 1.4
					: this.aside(t),
				t.offT,
			);
			this.touchRoom(t);
		}
	}
	/** A second answer: its rows stand over the road, straight after the first. The road itself is the bottom row, so going on is a choice like the others. */
	private stand2(p: Piece) {
		if (this.fork) {
			this.join(this.fork);
		}
		const after = [...this.path].reverse().find((l) => l.piece.id === p.after);
		if (!after || p.shut) {
			return;
		}
		const n = p.options?.length ?? 0;
		const lanes = (p.options ?? []).map((w, i) => {
			const lets: Let[] = [];
			const up = (n - i) * 1.02;
			return {
				word: w,
				lets,
				w: this.write(p, w, "choice", lets, {
					lane: i,
					s: after.sT + after.w / 2,
					side: up,
					up,
				}),
			};
		});
		this.fork = { piece: p, lanes, after };
		if (p.text) {
			this.join(this.fork);
		}
	}
	/** One was taken: it drops into the road and everything after it moves along to make room. Or none was, and they all fall away. */
	private join(f: Fork) {
		this.fork = null;
		const l = f.lanes.find((x) => x.word === f.piece.text);
		for (const o of f.lanes) {
			if (o !== l) {
				for (const t of o.lets) {
					t.gone = 0.001;
					this.road.set(t.id, { state: "crumbling" });
					this.falling.push(t);
				}
			}
		}
		const at = this.path.indexOf(f.after);
		if (!l || at < 0) {
			if (l) {
				for (const t of l.lets) {
					t.gone = 0.001;
					this.falling.push(t);
				}
			}
			return;
		}
		const from = f.after.sT + f.after.w / 2;
		const u = this.track.uAt(from);
		const g = this.gap;
		const move = (t: Let) => {
			t.sT += l.w;
		};
		for (let i = at + 1; i < this.path.length; i++) {
			move(this.path[i]);
		}
		if (g) {
			for (const x of g.lanes) {
				x.lets.forEach(move);
			}
			g.after.forEach(move);
			g.s0 += l.w;
			g.s1 += l.w;
		}
		this.path.splice(at + 1, 0, ...l.lets);
		this.laidS += l.w;
		this.laidU += l.w;
		this.track.shift(u + 0.1, l.w);
		for (const t of this.things) {
			if (t.u > u + 0.5 && !t.met) {
				t.u += l.w;
				this.touchRoom(t);
			}
		}
		this.relie();
	}
	private find(noun: string) {
		return [...this.things].reverse().find((t) => t.noun === noun && !t.gone);
	}
	/** The word is chosen. Its row comes down into the road, the others fall away, and what waited closes up behind it. */
	private commit(g: Gap) {
		this.gap = null;
		let l = g.lanes.find((x) => x.word === g.piece.text) as Lane;
		if (!l) {
			const lets: Let[] = [];
			l = {
				word: g.piece.text,
				lets,
				w: this.write(g.piece, g.piece.text, "choice", lets, {
					lane: 0,
					s: g.s0,
				}),
			};
			g.lanes.push(l);
		}
		/* a word nobody offered, which still fits */
		for (const o of g.lanes) {
			if (o !== l) {
				for (const t of o.lets) {
					t.gone = 0.001;
					this.road.set(t.id, { state: "crumbling" });
					this.falling.push(t);
				}
			}
		}
		this.doors.pick(g.piece.text);
		this.path.push(...l.lets);
		const tail = l.lets[l.lets.length - 1];
		const snug = tail.sT + tail.w / 2 + 0.04 - g.s1;
		for (const t of g.after) {
			t.sT += snug;
		}
		this.path.push(...g.after);
		this.laidS += snug;
		for (const t of l.lets) {
			t.dirty = true;
		}
		for (const t of g.bodies) {
			if (t.rides === 1) {
				t.rides = 2;
			}
			if (
				t.noun === "end" &&
				g.piece.scene === "boss: end" &&
				!this.brain.road().some((p) => p.way?.noun === "end")
			) {
				this.later.push({
					at: this.clock + SEEN + 0.4,
					do: () => {
						if (t.gone || t.way) {
							return;
						}
						t.body.act("leave");
						t.gone = "off";
						t.goneAt = this.clock;
						this.bits.burst(this.end.root.position, 0x3a2f28, 24, 1);
						this.director.knock(0.6);
					},
				});
			}
		}
		const on: (Thing | "end")[] = [
			...g.abouts,
			...(g.end ? ["end" as const] : []),
		];
		this.shown = on.length ? { on, until: this.clock + SEEN } : null;
	}

	// ---- the things
	private size(t: Thing) {
		const f = foot(t.noun);
		if (!t.rides) {
			t.showT =
				(t.noun === "end"
					? 0.72
					: t.noun === "hill"
						? 0.57
						: t.state.size < 0
							? 1.4
							: 1) *
				(t.far ? Math.min(3, Math.max(1, 1.3 / scaleOf(t.state))) : 1);
		}
		t.k = scaleOf(t.state) * t.showT;
		const low =
			t.state.noise < 0 && natural(t.noun).noise >= 0 && !flat(t.noun)
				? 0.9
				: 1;
		t.front = -f.x0 * t.k;
		t.back = f.x1 * t.k;
		t.hw = (t.front + t.back) / 2;
		t.h = f.h * t.k * low;
		return f;
	}
	private bring(noun: string, state: State, uF: number, far = false): Thing {
		const body = borrow(noun);
		const t: Thing = {
			noun,
			body,
			state: { ...state },
			u: 0,
			off: 0,
			offT: 0,
			x: 0,
			z: 0,
			y: 0,
			yaw: 0,
			k: 1,
			hw: 1,
			front: 1,
			back: 1,
			h: 1,
			born: this.clock,
			way: null,
			met: false,
			gone: "",
			goneAt: 0,
			room: null,
			cut: null,
			tear: -1,
			tearAt: 0,
			patch: -1,
			hurt: false,
			eaten: 0,
			ridden: false,
			busy: 0,
			fixed: null,
			spin: 0,
			far,
			rides: 0,
			showT: 1,
			show: 1,
			swell: null,
			laidK: 1,
			ease: 1,
			awake: false,
			leapt: -9,
			from: null,
			more: [],
			stay: null,
		};
		t.far = far;
		body.set(state, true);
		this.size(t);
		t.show = t.showT;
		const f = foot(noun);
		t.u = uF + t.front + (flat(noun) ? 1.2 : 0);
		t.offT = t.off = far ? f.z1 * t.k + 8 : this.aside(t);
		if (far) {
			t.u += 4;
		}
		body.act("arrive");
		this.scene.add(body.root);
		this.stand(t);
		t.x = V2.x;
		t.z = V2.z;
		t.y = V2.y;
		t.yaw = this.track.heading(t.u);
		if (flat(noun) && !far) {
			t.cut = {
				x: t.x,
				z: t.z,
				yaw: t.yaw,
				half: Math.max(1.6, 2.2 * t.k),
				y: t.y - 1.9,
				ice: state.heat < 0 ? 1 : 0,
			};
			this.country.cuts.push(t.cut);
		} else {
			t.room = {
				x: t.x,
				z: t.z,
				r: Math.min(15, Math.max(t.hw, (f.z1 - f.z0) * t.k * 0.5) + 1.1),
				y: t.y - 0.06,
			};
			this.country.rooms.push(t.room);
			if (t.hw > 14) {
				for (const k of [-0.75, 0.75]) {
					const r = { x: t.x, z: t.z, r: 9, y: t.y - 0.06, k };
					t.more.push(r);
					this.country.rooms.push(r);
				}
			}
			t.patch = this.country.contacts.take();
		}
		this.things.push(t);
		this.country.disturb(
			t.x - 9 * Math.max(1, t.k),
			t.x + 9 * Math.max(1, t.k),
		);
		this.later.push({
			at: this.clock + 0.9,
			do: () => {
				if (!t.gone) {
					t.body.act("notice");
				}
			},
		});
		return t;
	}
	/** How far to the side it waits: right in the way, if the road has to cross it. */
	private aside(t: Thing) {
		return flat(t.noun) || t.noun === "hill" || t.noun === "bridge"
			? 0
			: foot(t.noun).z1 * t.k * (t.k > 1.5 ? 1.12 : 1) + 0.85;
	}
	private stand(t: Thing) {
		if (t.fixed) {
			V2.copy(t.fixed);
			return;
		}
		this.track.beside(t.u, t.off, V2);
	}
	/** What a word does to the ground: how the road gets past this thing. `room` is how much road there is to do it in. */
	private shape(way: Way, room: number, own: number, back = false) {
		const t = this.find(way.noun);
		const tr = this.track;
		const after = [...this.path].reverse().find((l) => l.lane >= 0);
		const start =
			(after && OVER.has(way.how) && !this.path.slice(-1)[0].piece.way
				? tr.uAt(after.sT) + 0.8
				: tr.uAt(this.laidS)) + 0.3;
		if (!t) {
			this.bendFor(own, back ? -0.5 : 0.42);
			return;
		}
		if (t.noun === "hill" && t.met) {
			return;
		}
		t.way = way;
		if (t.noun === "hill" && t.swell) {
			return;
		}
		if (t.rides) {
			t.rides = 0;
			t.u = start + t.front;
		}
		const f = this.size(t);
		const { how } = way;
		const u0 = t.u - t.front;
		let sw: Swell | null = null;
		const old = t.u;
		if (how === "over") {
			this.across(t, start);
			return;
		}
		if (flat(t.noun)) {
			const L = Math.max(7, t.front + t.back + 6);
			if (t.u - L / 2 < start) {
				t.u = start + L / 2;
			}
			const at = t.u - L / 2;
			const deep =
				how === "swim" || how === "sink"
					? -0.75
					: how === "slide" || how === "crack"
						? -0.6
						: 0;
			if (how === "step") {
				sw = tr.swell(t.u - 4, 8, {
					lift: (x) => 1.1 * Math.sin(Math.PI * x) ** 2,
				});
			} else if (deep) {
				sw = tr.swell(at, L, { lift: (x) => deep * plateau(x, 0.34) });
			} else {
				sw = tr.swell(at, L, { lift: (x) => 0.5 * plateau(x, 0.4) });
			}
		} else if (
			OVER.has(how) &&
			t.h > (how === "ladder" || how === "climb" ? 1.1 : 2.5)
		) {
			// up its near side, where the road can lie on it and its face still shows underneath. As high as there is road to climb with.
			const steps = how === "climb" || how === "ladder" || how === "slip";
			const steep = steps ? 0.8 : 0.6;
			let top = t.h * (how === "slip" ? 0.6 : flank + 0.16);
			let d = drape(
				f.ridge.map(([x, y]) => [
					x * t.k,
					Math.min(top, y * t.k * (flank + 0.16)),
				]),
				steep,
				0.3,
			);
			for (let i = 0; i < 14 && d.length > room - 1.5; i++) {
				top *= 0.88;
				d = drape(
					f.ridge
						.map(([x, y]) => [x * t.k, Math.min(top, y * t.k * (flank + 0.16))])
						.filter(([x]) => Math.abs(x) < t.hw * (1 - i * 0.035)) as [
						number,
						number,
					][],
					steep,
					0.25,
				);
			}
			const first = f.ridge[0][0] * t.k * (steps ? 0.7 : 1);
			if (t.u + first - d.before < start) {
				t.u = start + d.before - first;
			}
			const at = t.u + first - d.before;
			sw = tr.swell(at, d.length, { lift: d.lift, stairs: steps });
			t.offT =
				reachAt(t.noun, (d.top - 1.2) / t.h) * t.k +
				(t.state.heat > 0 ? 1.7 : 0.62);
			/* flames reach further than the body */
			t.ridden = true;
		} else if (OVER.has(how) || HOP.has(how)) {
			const h = t.h + 0.8;
			const L = Math.max(8, h * 4.6);
			if (t.u - L / 2 < start) {
				t.u = start + L / 2;
			}
			sw = tr.swell(t.u - L / 2, L, {
				lift: (x) => h * Math.sin(Math.PI * x) ** 2,
				stairs: true,
			});
			t.offT = t.state.heat > 0 ? 1.4 : 0.15;
			t.ridden = true;
		} else if (how === "through") {
			const c =
				opens(t.noun) === "door" ? t.body.path(t.state, "through") : null;
			t.tearAt = this.clock + 0.55;
			if (u0 < start + 1) {
				t.u = start + 1 + t.front;
			}
			t.offT = opens(t.noun) === "splits" || c ? 0 : f.z1 * t.k * 0.35;
			// a thing with a door turns to face him, and he goes in at the front and out at the back
			if (c) {
				const a = c.getPoint(0.2);
				const b = c.getPoint(0.8);
				t.spin = -Math.atan2(a.z - b.z, b.x - a.x);
			}
		} else {
			const L = t.front + t.back + 9;
			const at = Math.max(start, t.u - L / 2);
			const dip = how === "swim" ? -0.45 : 0;
			sw = tr.swell(at, L, {
				side: (x) => (how === "tiptoe" ? 0.5 : -0.45) * plateau(x, 0.42),
				lift: (x) => dip * plateau(x, 0.3),
			});
			t.offT = f.z1 * t.k + (way.with.includes("bite") ? 0.75 : 1.0);
		}
		if (t.u !== old) {
			for (const o of this.things) {
				if (o !== t && !o.met && o.u > old) {
					o.u += t.u - old;
				}
			}
		}
		const endU = sw ? sw.u1 : t.u + t.back;
		this.fresh();
		if (this.laidU < endU) {
			const L = Math.max(10, endU - this.laidU + 4);
			const at = this.laidU;
			tr.bend(
				at,
				L,
				this.home(at, 0.03, 0.3) - (back ? 0.42 : 0) - tr.heading(at + 0.4),
				0,
			);
			this.laidU = at + L;
		}
		this.touchRoom(t);
	}
	/** Right over the top of something the road has to cross: the bridge, and the hill, which three stretches of road are laid along. */
	private across(t: Thing, start: number) {
		const f = this.size(t);
		const c = t.body.path(t.state, "over") as {
			points?: THREE.Vector3[];
		} | null;
		const pts =
			c?.points?.map(
				(p) => [p.x * t.showT, p.y * t.showT] as [number, number],
			) ?? f.ridge.map(([x, y]) => [x * t.k, y * t.k] as [number, number]);
		const a = pts[0][0];
		const z = pts[pts.length - 1][0];
		if (t.u + a < start) {
			t.u = start - a;
		}
		const deep = t.noun === "hill" ? 0.75 : 0.5;
		const top = (x: number) => {
			const at = a + x * (z - a);
			let i = 1;
			while (i < pts.length - 1 && pts[i][0] < at) {
				i++;
			}
			const [x0, y0] = pts[i - 1];
			const [x1, y1] = pts[i];
			return lerp(y0, y1, clamp((at - x0) / (x1 - x0 || 1), 0, 1));
		};
		const n = 40;
		let h = Array.from({ length: n + 1 }, (_, i) => top(i / n));
		for (let r = 0; r < 2; r++) {
			h = h.map((y, i) =>
				Math.max(y, ((h[i - 1] ?? 0) + y * 2 + (h[i + 1] ?? 0)) / 4),
			);
		}
		t.laidK = t.k;
		t.ease = 1;
		t.swell = this.track.swell(t.u + a, z - a, {
			lift: (x) => {
				const q = clamp(x, 0, 1) * n;
				const i = Math.min(n - 1, Math.floor(q));
				const y = lerp(h[i], h[i + 1], q - i);
				return (y > 0.05 ? y + deep * Math.min(1, y) : y) * t.ease;
			},
		});
		t.offT = 0;
		t.ridden = true;
		this.touchRoom(t);
		for (const o of this.things) {
			if (
				o !== t &&
				!o.met &&
				!o.gone &&
				!o.far &&
				o.u > t.u - 1 &&
				o.u - o.front < t.u + t.back
			) {
				o.u = t.u + t.back + o.front + 0.7;
				this.touchRoom(o);
			}
		}
	}
	/** The road goes up the hill as soon as something has been said of it, and stays up there until I leave. */
	private mount(t: Thing) {
		this.across(t, this.track.uAt(this.laidS) + 0.3);
		this.fresh();
		const at = this.laidU;
		const L = Math.max(20, t.u + t.back - at);
		this.track.bend(
			at,
			L,
			this.home(at, 0.02, 0.15) - this.track.heading(at + 0.4),
			0,
		);
		this.laidU = at + L;
	}
	/** It is not a hill. Everything on it shakes, it opens its eyes, and the camera stands back far enough to see what I have been standing on. */
	private wakeHill(t: Thing) {
		t.awake = true;
		t.state = { ...t.state, noise: Math.max(0, t.state.noise) };
		t.body.set(t.state);
		t.body.act("wake");
		this.reveal = this.clock + 3;
		const beat = (after: number, n: number) =>
			this.later.push({
				at: this.clock + after,
				do: () => {
					this.director.knock(n);
					this.road.quake(this.at.x, this.at.z, 0.5 * n);
					for (const k of [-0.7, -0.2, 0.3]) {
						this.track.beside(t.u + t.front * k, -3.5, V1);
						V1.y = t.y + 0.4;
						this.bits.ring(V1, 2.5, 0xb7a468, 12);
					}
				},
			});
		this.director.knock(0.6);
		beat(0.05, 0.6);
		beat(0.5, 1);
		beat(1.05, 0.7);
	}
	/** Until when the hill has the picture to itself. */
	reveal = -1;
	/** For the last page the end is in front: it comes over my head and lands in the road. */
	private leap(t: Thing) {
		const from = this.end.root.position.clone();
		t.leapt = this.clock;
		t.from = from;
		this.bits.burst(from, 0x3a2f28, 22, 1);
		this.later.push({
			at: this.clock + 0.95,
			do: () => {
				this.director.knock(1);
				this.road.quake(t.x, t.z, 0.4);
				this.bits.ring(V1.set(t.x, t.y, t.z), t.hw, 0x5a4a40, 30);
				t.body.act("strain");
			},
		});
	}
	private touchRoom(t: Thing) {
		if (t.fixed || t.far) {
			return;
		}
		const f = foot(t.noun);
		this.track.beside(t.u, t.offT, V2);
		if (t.room) {
			t.room.x = V2.x;
			t.room.z = V2.z;
			t.room.y = V2.y - 0.06;
			t.room.r = Math.min(15, Math.max(t.hw, (f.z1 - f.z0) * t.k * 0.5) + 1.1);
		}
		t.more.forEach((r, i) => {
			this.track.beside(t.u + (i ? 0.75 : -0.75) * t.hw, t.offT, V3);
			r.x = V3.x;
			r.z = V3.z;
			r.y = V3.y - 0.06;
		});
		if (t.cut) {
			t.cut.x = V2.x;
			t.cut.z = V2.z;
			t.cut.ice = t.state.heat < 0 ? 1 : 0;
		}
		const w = Math.max(9, t.hw * 2 + 3);
		this.country.disturb(V2.x - w, V2.x + w);
	}
	/** Bring every body into line with what is true, each at its own moment in the chain. */
	private become(delays: Map<string, number>, told: Map<string, keyof State>) {
		const v = this.view;
		const same = (a: State, b: State) =>
			(Object.keys(a) as (keyof State)[]).every((k) => a[k] === b[k]);
		const after = (who: string, go: () => void) => {
			const d = delays.get(who) ?? 0;
			if (d) {
				this.later.push({ at: this.clock + d, do: go });
			} else {
				go();
			}
		};
		for (const r of v.row) {
			const t = this.find(r.noun);
			const said = told.get(r.noun);
			if (!t || (same(t.state, r.state) && !said)) {
				continue;
			}
			const grown = r.state.size - t.state.size;
			const cold = r.state.heat < 0 !== t.state.heat < 0;
			t.state = { ...r.state };
			if (t.awake) {
				t.state.noise = Math.max(0, t.state.noise);
			}
			after(r.noun, () => {
				if (t.gone) {
					return;
				}
				t.body.set(t.state, false, said);
				if (t.room || (t.cut && cold)) {
					this.size(t);
					if (!t.met) {
						this.settle(t);
					}
					if (grown || cold) {
						this.touchRoom(t);
					}
				}
				if (grown) {
					this.grow(t, grown);
				}
			});
		}
		if (!same(this.endState, v.end) || told.has("end")) {
			const grown = v.end.size - this.endState.size;
			this.endState = { ...v.end };
			after("end", () => {
				this.end.set(v.end, false, told.get("end"));
				if (grown) {
					this.weigh(this.end.root.position, grown, 1.4);
				}
			});
		}
		if (!same(this.meState, v.me) || told.has("me")) {
			this.meState = { ...v.me };
			after("me", () =>
				this.rider.set(
					{ ...v.me, size: clamp(v.me.size, -1, 1) },
					false,
					told.get("me"),
				),
			);
		}
	}
	/** Something has changed size: the ground hears about it. */
	private grow(t: Thing, by: number) {
		this.weigh(V1.set(t.x, t.y, t.z), by, t.hw);
	}
	private weigh(at: THREE.Vector3, by: number, wide: number) {
		if (by <= 0) {
			this.bits.burst(at, 0xf4ead2, 12, 0.8);
			return;
		}
		const p = at.clone();
		this.later.push({
			at: this.clock + 0.16,
			do: () => {
				this.director.knock(0.9);
				this.road.quake(p.x, p.z, 0.36);
				this.bits.ring(p, wide * 0.9, 0xd9c49a, 34);
			},
		});
	}
	private endState: State = { ...NATURAL.me };
	private meState: State = { ...NATURAL.me };
	/** Growing pushes a thing away from the rider, never into him. */
	private settle(t: Thing) {
		if (t.way || t.fixed || t.far) {
			return;
		}
		const g = this.gap;
		const near = g?.bodies.includes(t)
			? this.track.uAt(this.laidS) + 0.5
			: t.u - t.front;
		t.u = Math.max(t.u, near + t.front);
		t.offT = this.aside(t);
	}
	/** It leaves the world, in a moment: until then it is still there, and still changes. */
	private leave(t: Thing, how: string, delay = 0) {
		this.later.push({
			at: this.clock + delay,
			do: () => {
				if (t.gone) {
					return;
				}
				t.gone = how;
				t.hurt = true;
				t.goneAt = this.clock;
				if (how === "ash") {
					t.body.act("burnUp");
				} else if (how === "mush") {
					t.body.act("melt");
				} else if (how === "shatter") {
					t.body.act("shatter");
				} else if (how === "eaten") {
					t.eaten = 0.001;
				}
			},
		});
	}
	private forget(t: Thing) {
		this.things = this.things.filter((x) => x !== t);
		if (t.room) {
			this.country.rooms = this.country.rooms.filter(
				(r) => r !== t.room && !t.more.includes(r),
			);
		}
		if (t.cut) {
			this.country.cuts = this.country.cuts.filter((c) => c !== t.cut);
		}
		this.country.contacts.give(t.patch);
		if (t.tear >= 0) {
			setTear(t.tear, 0, 0, 0, 0, 0, 0, 0, 0);
		}
		give(t.noun, t.body, t.hurt);
	}

	// ---- what happens
	key(ch: string) {
		this.live = true;
		this.take(this.brain.key(ch));
	}
	private take(hs: Happening[]) {
		if (!hs.length) {
			return;
		}
		const was = this.view;
		this.view = this.brain.view();
		const delays = new Map<string, number>();
		const told = new Map<string, keyof State>();
		let keyed = false;
		let last = 0;
		this.first = null;
		for (const h of hs) {
			switch (h.kind) {
				case "key":
					keyed = true;
					if (h.good) {
						if (this.hop < 0.02) {
							this.hopV = 1.5;
						}
					} else {
						this.slipUp();
					}
					break;
				case "said":
					this.said(h, told);
					break;
				case "chain":
					last = Math.max(last, this.link(h, delays));
					break;
				case "met":
					this.meet(h);
					break;
				case "held": {
					const t = this.find(h.thing);
					if (t) {
						t.body.act("strain");
						t.busy = this.clock + 0.9;
						this.look(["end", t], 1.7);
					}
					break;
				}
				case "place":
					this.country.arrive(h.id);
					this.sinceS = this.pos;
					break;
				case "hurt":
					this.director.knock(1);
					this.wobble = 1;
					this.look(["end"], 2.4);
					break;
				case "over":
					this.over = h.won ? "won" : "lost";
					this.overAt = this.clock;
					if (h.won) {
						this.gotAway();
					} else {
						this.end.act("win");
						this.rider.act("notice");
					}
					break;
			}
			this.hear(h);
		}
		this.worn(was, told, delays);
		this.become(delays, told);
		if (last && this.shown) {
			this.shown.until = Math.max(this.shown.until, this.clock + last + 1.1);
		}
		if (keyed || was.over !== this.view.over) {
			this.lay();
			this.mark();
		}
	}
	/** He got away. It stops where it is, sits up and waves him off, his hat comes back, and it gets light. */
	private gotAway() {
		this.rider.act("cheer");
		this.director.knock(0.4);
		this.country.dawn();
		const at = (s: number, go: () => void) =>
			this.later.push({ at: this.clock + s, do: go });
		at(0.15, () => this.end.act("stagger"));
		at(1.5, () => {
			this.end.act("cheer");
			this.rider.act("cheer");
		});
		at(3.1, () => this.end.act("cheer"));
		for (let i = 0; i < 16; i++) {
			at(0.2 + i * 0.22, () => {
				const p = this.hero.position;
				V1.set(
					p.x + Math.sin(i * 2.4) * 5,
					p.y + 3.5 + (i % 4),
					p.z - 1.5 + Math.cos(i * 1.7) * 2.5,
				);
				this.bits.burst(
					V1,
					[0xffe2a0, 0xf4ead2, 0xf2873d, 0xd9c283][i % 4],
					12,
					1,
					i % 4 === 0,
				);
			});
		}
	}
	// ---- a word and what comes of it, one thing after another so that each can be seen to cause the next
	/** Whoever the word just said was said about. */
	private first: Thing | null = null;
	private middle(t: Thing) {
		return new THREE.Vector3(t.x, t.y + t.h * 0.55, t.z);
	}
	private get chest() {
		const p = this.hero.position;
		return new THREE.Vector3(p.x, p.y + 1, p.z);
	}
	private said(
		h: Extract<Happening, { kind: "said" }>,
		told: Map<string, keyof State>,
	) {
		const g = this.gap;
		if (g?.piece.undone) {
			const e = this.find(h.of);
			e?.body.act("strain");
			const at = this.clock + 0.75;
			this.later.push({
				at,
				do: () => {
					for (const l of this.path) {
						if (l.piece === g.piece) {
							this.show(l, "missed");
							if (l.i % 2 === 0) {
								this.bits.burst(this.where(l, V1), 0xc23048, 2, 0.5);
							}
						}
					}
					e?.body.act("met");
				},
			});
			return;
		}
		if (h.axis) {
			told.set(h.of, h.axis);
		}
		const t = this.find(h.of);
		const first = this.first;
		// true of it at once, whatever happens to it next: a paper goose is paper before it burns
		if (t && h.axis) {
			const n = { ...t.state };
			const v = n[h.axis];
			n[h.axis] =
				h.axis === "size"
					? h.dir > 0
						? Math.min(3, Math.max(v + 2, 2))
						: Math.max(-2, Math.min(v - 2, -1))
					: Math.sign(v) === h.dir
						? h.dir * 2
						: h.dir;
			t.state = n;
			t.body.set(n, false, h.axis);
			this.puff(t, HUE[`${h.axis}${h.dir}`] ?? 0xf4ead2, 16);
		}
		// said of one and true of another as well: the word goes over to it. In the mirror it is another word that arrives
		const mirrored = (this.view.law ?? this.view.place) === "mirror";
		const road = () => this.roadAt(this.shownS + 2, 1.4);
		const to =
			h.of === "end" && !t
				? () => this.end.head
				: h.of === "me"
					? () => this.chest
					: t
						? () => this.middle(t)
						: null;
		if (to && h.word && h.axis && (mirrored || (first && first !== t))) {
			this.fly.throw(
				h.word,
				first && !mirrored ? () => this.middle(first) : road,
				to,
				{ air: 0.6, size: 1.25, high: 2.6, flip: mirrored, tone: "help" },
			);
		}
		if (t && !first) {
			this.first = t;
		}
	}
	/** One link of a chain. Gives back how many seconds from now it happens. */
	private link(
		h: Extract<Happening, { kind: "chain" }>,
		delays: Map<string, number>,
	): number {
		const d = Math.min(2.4, 0.18 + 0.42 * h.depth);
		const { what } = h;
		const a = this.find(h.a) ?? null;
		const b = (h.b && this.find(h.b)) || null;
		const all = [a, b].filter((x): x is Thing => !!x);
		if (what === "takes after" && h.b) {
			if (b) {
				this.leave(b, "swallowed", 0.12);
			}
			this.end.act("swallow");
			this.director.knock(0.5);
			this.look(["end"], 2.2);
			delays.set("end", 0.75);
			return 0;
		}
		if (what === "eat" && h.b === "end") {
			if (a) {
				this.feast(a);
			}
			return 0;
		}
		delays.set(h.a, d);
		if (h.b) {
			delays.set(h.b, d);
		}
		if (this.shown) {
			for (const x of all) {
				if (!this.shown.on.includes(x)) {
					this.shown.on.push(x);
				}
			}
		}
		const at = (who: string, t: Thing | null) =>
			who === "end"
				? this.end.head.clone()
				: who === "me"
					? this.chest
					: t
						? this.middle(t)
						: null;
		const hue = HUE[what];
		const hot = what === "catch" || what === "melt" || what === "wake";
		const soon = this.clock + d;
		if (h.b && what !== "eat") {
			this.later.push({
				at: soon - 0.34,
				do: () => {
					const from = at(h.a, a);
					const to = at(h.b as string, b);
					if (from && to && hue) {
						this.bits.arc(from, to, hue, 18, 0.34, hot);
					}
					if (what === "wake" || what === "shatter") {
						a?.body.act("strain");
					}
				},
			});
		}
		this.later.push({
			at: soon,
			do: () => {
				const to = h.b ? at(h.b, b) : at(h.a, a);
				if (to && hue) {
					this.bits.burst(
						to,
						hue,
						what === "ash" || what === "shatter" ? 26 : 12,
						0.9,
						hot,
					);
				}
				const change = AFTER[what];
				if (change) {
					for (const [t, k] of [
						[a, 0],
						[b, 1],
					] as const) {
						if (!t || t.gone) {
							continue;
						}
						const n = change(k, t.state, !h.b, natural(t.noun));
						if (n) {
							t.state = { ...t.state, ...n };
							t.body.set(t.state);
						}
					}
				}
				if (what === "wake") {
					b?.body.act("wake");
				}
				if (what === "eat") {
					a?.body.act("eat");
				}
				if (what === "shatter") {
					this.director.knock(0.6);
				}
			},
		});
		if ((what === "ash" || what === "mush") && a) {
			this.leave(a, what, d + 0.12);
		} else if (what === "shatter" && b) {
			this.leave(b, "shatter", d);
		} else if (what === "eat" && b) {
			this.leave(b, "eaten", d + 0.42);
		}
		return d;
	}
	/** Getting to it: what it does to me. */
	private meet(h: Extract<Happening, { kind: "met" }>) {
		const t = this.find(h.thing);
		if (!t) {
			return;
		}
		t.met = true;
		const w = new Set([...(t.way?.with ?? []), h.how]);
		const at = this.middle(t);
		if (t.way?.how !== "through") {
			t.body.act(
				w.has("bite") || w.has("nip") || w.has("tooth")
					? "eat"
					: t.way?.how === "carry"
						? "strain"
						: t.state.heart > 0
							? "cheer"
							: "notice",
			);
		}
		if (w.has("bite") || w.has("nip")) {
			const k = w.has("bite") ? 1 : 0.5;
			this.director.knock(0.9 * k);
			this.wobble = k;
			this.rider.stumble();
			this.bits.burst(this.at, 0xf2873d, 14 * k, 0.8);
		}
		if (w.has("ring")) {
			this.director.knock(0.3);
		}
		if (w.has("tooth")) {
			this.bits.burst(this.chest, 0xffe2a0, 16, 0.8, true);
			this.director.knock(0.3);
		}
		if (w.has("singe")) {
			this.bits.arc(at, this.chest, HUE.catch, 14, 0.3, true);
			this.wobble = 0.8;
			this.rider.act("notice");
		}
		if (w.has("warm")) {
			this.bits.arc(at, this.chest, 0xffc070, 10, 0.4, true);
		}
		if (w.has("share")) {
			this.bits.arc(this.chest, at, 0x7fc3d4, 14, 0.4);
			t.body.act("cheer");
		}
	}
	/** What has rubbed off on me, or on the end, goes over as the word it is. */
	private worn(
		was: View,
		told: Map<string, keyof State>,
		delays: Map<string, number>,
	) {
		const news = (a: State, b: State): string => {
			for (const k of AXES) {
				if (
					a[k] !== b[k] &&
					b[k] !== 0 &&
					Math.sign(b[k] - a[k]) === Math.sign(b[k])
				) {
					return wordFor([k, Math.sign(b[k]) as 1 | -1]);
				}
			}
			return "";
		};
		if (!told.has("me")) {
			const w = news(was.me, this.view.me);
			const t = [...this.things]
				.reverse()
				.find(
					(x) =>
						x.met &&
						!x.gone &&
						Math.abs(x.u - this.track.uAt(this.shownS)) < x.hw + 8,
				);
			if (w && t) {
				this.fly.throw(
					w,
					() => this.middle(t),
					() => this.chest,
					{ air: 0.5, worn: 0.5, size: 1.1 },
				);
				delays.set("me", 0.5);
			}
		}
		if (!told.has("end")) {
			const w = news(
				{ ...was.end, size: was.end.size - 2, heart: was.end.heart + 1 },
				{
					...this.view.end,
					size: this.view.end.size - 2,
					heart: this.view.end.heart + 1,
				},
			);
			if (w) {
				this.fly.throw(
					w,
					() => this.end.head,
					() =>
						V4.copy(this.end.root.position).setY(
							this.end.root.position.y + 2.5 * this.end.scale,
						),
					{
						wait: 0.45,
						air: 0.35,
						worn: 1.5,
						size: 1.5,
						high: 0.6,
						tone: "threat",
					},
				);
			}
		}
	}
	/** A thing has eaten the end: the biggest moment there is. It goes down in one, there is a silence, and it comes back up with nothing on. */
	private feast(t: Thing) {
		t.hurt = true;
		this.eatenEnd = { t, at: this.clock };
		t.gone = "feast";
		t.goneAt = this.clock + 9;
		t.body.act("eat");
		this.end.act("stagger");
		this.director.knock(1);
		this.road.quake(t.x, t.z, 0.4);
		this.look([t, "end"], 3.2);
		this.bits.ring(V1.set(t.x, t.y, t.z), t.hw, 0xd9c49a, 34);
		this.later.push(
			{
				at: this.clock + 1,
				do: () => {
					t.body.act("cheer");
					this.director.knock(0.5);
				},
			},
			{
				at: this.clock + 1.5,
				do: () => {
					this.bits.burst(this.middle(t), 0xf4ead2, 24, 1.2);
				},
			},
			{
				at: this.clock + 2.3,
				do: () => {
					this.eatenEnd = null;
					this.end.act("stagger");
					this.bits.burst(this.end.root.position, 0x3a2f28, 26, 1.1);
					this.director.knock(0.6);
					t.body.act("leave");
					t.goneAt = this.clock;
				},
			},
		);
	}
	private eatenEnd: { t: Thing; at: number } | null = null;
	private puff(t: Thing, colour: number, n: number) {
		V1.set(t.x, t.y + t.h * 0.55, t.z);
		this.bits.burst(V1, colour, n, 0.9);
	}
	/** A wrong key: the letter takes the blow, the rider stumbles, and the end gets a hand further on. Nothing stops. */
	private slipUp() {
		const l = this.path[this.pos];
		const row = l ? [l] : (this.gap?.lanes.map((x) => x.lets[0]) ?? []);
		this.rider.stumble?.();
		for (const q of row) {
			q.slipped = this.clock;
			this.road.set(q.id, { state: "ahead" });
			this.road.set(q.id, { state: "missed" });
			q.state = "missed";
		}
		this.wobble = 1;
		this.director.knock(0.3);
		if (row[0]) {
			this.where(row[0], V1);
			this.bits.burst(V1, 0xf0466e, 5, 0.5);
		}
	}
	private along: Along = (s, out) => {
		const p = this.track.at(s, S1);
		out.copy(p.pos);
		return p.heading;
	};
	/** The middle of the letter nearest to s, never a space. */
	private nearest(s: number) {
		const p = this.path;
		if (!p.length || s < p[0].s || s > p[p.length - 1].s) {
			return s;
		}
		let a = 0;
		let b = p.length - 1;
		while (b - a > 1) {
			const m = (a + b) >> 1;
			if (p[m].s <= s) {
				a = m;
			} else {
				b = m;
			}
		}
		const l = s - p[a].s < p[b].s - s ? a : b;
		return p[l].ch === " " ? (p[l - 1] ?? p[l]).s : p[l].s;
	}
	/** How he is getting along here: what the thing he is passing makes him do. */
	private gait(v: number, bank: number) {
		const m = this.rider;
		const u = this.track.uAt(this.shownS);
		const t = this.things.find(
			(x) => x.way && !x.gone && u > x.u - x.hw - 1.5 && u < x.u + x.hw + 1.5,
		);
		const how = t?.way?.how;
		m.speed = v;
		m.bank = bank;
		m.mode =
			how === "tiptoe"
				? "tiptoe"
				: how === "climb" || how === "ladder"
					? "climb"
					: how === "slide"
						? "slide"
						: how === "swim"
							? "swim"
							: how === "carry"
								? "ride"
								: "run";
		if (t && t !== this.lastBy && (how === "step" || how === "stub")) {
			m.hop?.(0.5);
		}
		this.lastBy = t ?? null;
	}
	private lastBy: Thing | null = null;
	private slam(s: number) {
		const d = this.shownS - s;
		if (d < 10) {
			this.director.knock(0.15 * (1 - d / 10));
		}
		this.thump = 1;
		this.track.at(s, S1);
		if (d < 26) {
			this.bits.burst(S1.pos, 0x3a2f28, d < 9 ? 5 : 3, 0.5);
		}
	}
	/** Colour every letter by where the typing has got to. */
	private mark() {
		const path = this.path;
		let p = path.length;
		for (let i = Math.max(0, this.pos - 2); i < path.length; i++) {
			const l = path[i];
			if (l.i >= l.piece.ridden) {
				p = i;
				break;
			}
		}
		for (let i = Math.max(0, this.pos - 2); i < p; i++) {
			const l = path[i];
			if (l.state === "ahead" || l.state === "next" || l.state === "missed") {
				this.show(l, l.piece.missed.includes(l.i) ? "missed" : "done");
			}
		}
		this.pos = p;
		const n = path[p];
		if (n) {
			if (this.clock - n.slipped > 0.34) {
				this.show(n, "next");
			}
		} else {
			for (const l of this.gap?.lanes ?? []) {
				if (this.clock - l.lets[0].slipped > 0.34) {
					this.show(l.lets[0], "next");
				}
			}
		}
		const f = this.fork;
		if (f && f.after === path[p - 1]) {
			for (const l of f.lanes) {
				this.show(l.lets[0], "next");
			}
		}
	}
	private show(l: Let, state: Letter["state"], tone = l.tone) {
		if (l.state === state && l.tone === tone) {
			return;
		}
		l.state = state;
		l.tone = tone;
		this.road.set(l.id, { state, tone });
	}

	// ---- each frame
	update(dt: number) {
		this.clock += dt;
		const c = this.clock;
		const tr = this.track;
		this.take(this.brain.tick(dt));
		for (let i = 0; i < this.later.length; i++) {
			if (this.later[i].at <= c) {
				const [l] = this.later.splice(i--, 1);
				l.do();
			}
		}
		tr.update(dt);
		this.country.hour = Math.min(1, (this.pos - this.sinceS) / 520);
		this.mark();
		this.letters(dt);
		this.ride(dt);
		for (const t of [...this.things]) {
			this.tend(t, dt);
		}
		this.chase(dt);
		this.road.update(dt);
		this.bits.update(dt);
		this.fly.update(dt, this.director.yaw);
		this.doors.update(
			dt,
			(d) => Math.hypot(d.at.x - this.at.x, d.at.z - this.at.z) > 26,
			(d) => {
				this.track.beside(d.u, d.off, d.at);
				d.at.y = this.country.ground(d.at.x, d.at.z) - 0.05;
			},
		);
		this.paint(1 - Math.exp(-dt * 1.4));
		const u = tr.uAt(this.rideS.x);
		if (u - this.lieU > 10) {
			this.relie();
		}
		tr.trim(u - 60);
		const ring = this.ring;
		if (ring) {
			const k = clamp(
				(tr.heading(u) - ring.from) / (this.base * Math.PI - ring.from),
				0,
				1,
			);
			this.country.swing(k);
			if (u > ring.u1 + 2) {
				this.ring = null;
			}
		}
		this.country.update(dt, this.at.x, this.at.y, this.at.z);
		this.director.tall = this.tall;
		this.director.update(this.shots.next(), dt, this.camera.aspect);
	}
	private relie(now = false) {
		const u = this.track.uAt(this.shownS);
		this.lieU = u;
		const was = this.laidX;
		this.country.lie.build(
			this.track,
			u - 75,
			this.track.uAt(this.laidS) + 16,
			Math.max(this.track.uAt(this.laidS), 0),
		);
		this.track.beside(this.track.uAt(this.laidS), 0, V1);
		this.laidX = V1.x;
		if (now) {
			this.country.disturb(-90, 110, true);
		} else if (Math.abs(V1.x - was) > 0.5) {
			const on = this.base % 2 ? -1 : 1;
			this.country.disturb(
				Math.min(was, V1.x) - (on > 0 ? 3 : 15),
				Math.max(was, V1.x) + (on > 0 ? 15 : 3),
			);
		}
	}
	private laidX = 0;
	/** The colours of the road come from the place it runs through. */
	private paint(k: number, id = this.view?.place) {
		const c = placeOf(id).road;
		const { block, ink } = this.skin;
		C1.setHex(c.block);
		C2.setHex(c.ink);
		block.lerp(C1, k);
		ink.lerp(C2, k);
		const u = this.road.uniforms;
		u.uBlock.value[0].copy(block);
		u.uBlock.value[4].copy(block);
		u.uInk.value[0].copy(ink);
	}
	/** Where a letter is now, as the shared `Letter`. */
	private letter(l: Let): Letter {
		const p = this.where(l, V3);
		const s = S1;
		const over =
			l.short ||
			this.things.some(
				(t) =>
					t.ridden &&
					!t.gone &&
					t.h > 1.1 &&
					s.u > t.u - t.front * 0.8 &&
					s.u < t.u + t.back * 0.8,
			);
		l.short = over;
		const ground = this.country.ground(p.x, p.z);
		let post =
			over || l.ch === " "
				? 0.98
				: l.lane >= 0 && l.up > 0.3
					? 1.5
					: Math.max(0.98, p.y - ground + 0.4);
		if (l.ch === " " && !s.stairs) {
			p.y -= 0.12;
		}
		if ((!over && l.lane < 0) || (l.lane >= 0 && l.piece.text)) {
			if (post > 3.1 && l.i % 4 !== 1) {
				post = 1.25;
			}
		} // high road stands on pillars, so what is under it can be seen
		return {
			ch: l.ch,
			x: p.x,
			y: p.y,
			z: p.z,
			yaw: s.heading,
			pitch: s.stairs ? 0 : l.ch === " " ? s.pitch * 0.4 : s.pitch,
			tilt: TILT,
			roll: 0,
			post: l.lane >= 0 && l.up > 0.3 ? Math.max(1, p.y - ground + 0.4) : post,
			tone: l.tone,
			state: l.state,
		};
	}
	where(l: Let, out: THREE.Vector3) {
		const s = this.track.at(l.s, S1);
		const h = s.heading;
		out.copy(s.pos);
		out.x -= Math.sin(h) * l.side;
		out.z -= Math.cos(h) * l.side;
		out.y += l.up + l.lift;
		return out;
	}
	private letters(dt: number) {
		const { track, path, road } = this;
		const from = track.dirty;
		track.dirty = 1e9;
		const sFrom = from < 1e8 ? track.sAt(from) - 1 : 1e9;
		const c = this.clock;
		const move = (l: Let) => {
			let d = l.dirty;
			if (Math.abs(l.sT - l.s) > 0.002) {
				l.s = damp(l.s, l.sT, 14, dt);
				d = true;
			}
			if (
				l.lane >= 0 &&
				l.piece.text &&
				!l.gone &&
				(l.side > 0.002 || l.up > 0.002)
			) {
				l.side = damp(l.side, 0, 11, dt);
				l.up = damp(l.up, 0, 11, dt);
				d = true;
			}
			if (l.state === "missed" && l.slipped > 0 && c - l.slipped > 0.36) {
				l.slipped = -9;
				if (
					l.i >= l.piece.ridden &&
					(l === path[this.pos] || !path[this.pos])
				) {
					this.show(l, "next");
				}
			}
			if (d || l.s > sFrom) {
				l.dirty = false;
				road.set(l.id, this.letter(l));
			}
		};
		// what the end has eaten falls away behind it
		while (
			path.length &&
			this.live &&
			path[0].s < this.fallS - 1.4 &&
			this.pos > 0
		) {
			const l = path.shift() as Let;
			this.pos--;
			this.show(l, "crumbling");
			if (
				l.ch !== " " &&
				this.end.grab?.(
					this.where(l, V1),
					(h) => road.set(l.id, { x: h.x, y: h.y, z: h.z }),
					() => road.remove(l.id),
				)
			) {
				continue;
			}
			l.gone = 0.001;
			this.falling.push(l);
			if (l.ch !== " " && l.i % 2) {
				this.where(l, V1);
				this.bits.burst(V1, 0x4a2630, 2, 0.5);
			}
		}
		for (const l of path) {
			move(l);
		}
		if (this.fork) {
			for (const l of this.fork.lanes) {
				l.lets.forEach(move);
			}
		}
		if (this.gap) {
			for (const l of this.gap.lanes) {
				l.lets.forEach(move);
			}
			this.gap.after.forEach(move);
		}
		for (let i = 0; i < path.length && path[i].s < this.shownS; i++) {
			const l = path[i];
			if (
				l.s - this.fallS < 2.2 &&
				l.tone !== "threat" &&
				this.live &&
				l.state !== "next"
			) {
				this.show(l, l.state, "threat");
			} else if (l.s > this.fallS + 2.6 && l.tone === "threat") {
				this.show(l, l.state, "road");
			}
		}
		for (const l of this.falling) {
			l.gone += dt;
		}
		while (this.falling.length && this.falling[0].gone > 0.95) {
			road.remove((this.falling.shift() as Let).id);
		}
	}
	private ride(dt: number) {
		const { track, path } = this;
		const on = path[Math.max(0, this.pos - 1)];
		const goal = this.pos
			? on.s + on.w * 0.2 - (this.pos >= path.length && this.gap ? 1 : 0)
			: -0.9;
		/* he stands back from the options, so that he hides none of them */
		this.rideS.step(goal, dt);
		this.shownS =
			goal - this.shownS > 1.7
				? this.shownS + Math.max((goal - this.shownS) * 7, 11) * dt
				: damp(this.shownS, goal, 15, dt);
		const sp = track.at(this.shownS, S2);
		const y0 = this.pos ? on.up + on.lift : 0;
		const px = this.at.x;
		const pz = this.at.z;
		const at = this.at;
		V1.copy(sp.pos);
		V1.x -= Math.sin(sp.heading) * (this.pos ? on.side : 0);
		V1.z -= Math.cos(sp.heading) * (this.pos ? on.side : 0);
		at.x = damp(at.x, V1.x, 22, dt);
		at.z = damp(at.z, V1.z, 22, dt);
		at.y = damp(at.y, V1.y + y0, 18, dt);
		if (this.clock <= dt * 1.5) {
			at.copy(V1);
		}
		this.hopV -= 22 * dt;
		this.hop = Math.max(0, this.hop + this.hopV * dt);
		this.wobble = Math.max(0, this.wobble - dt * 2.2);
		const v = Math.hypot(at.x - px, at.z - pz) / Math.max(dt, 1e-3);
		this.yaw = damp(this.yaw, sp.heading, 10, dt);
		this.lean = damp(
			this.lean,
			sp.pitch * 0.75 - clamp(v * 0.022, 0, 0.2),
			8,
			dt,
		);
		const h = this.hero;
		const side = -RIDGE.z;
		h.position.set(
			at.x - Math.sin(this.yaw) * side,
			at.y + this.hop * 0.5,
			at.z - Math.cos(this.yaw) * side,
		);
		h.rotation.set(
			clamp(sp.curve * v * 0.35, -0.25, 0.25) +
				Math.sin(this.clock * 26) * 0.22 * this.wobble,
			this.yaw,
			this.lean + this.wobble * 0.25,
		);
		if (sp.stairs) {
			h.position.y = Math.max(h.position.y, at.y);
		}
		this.gait(v, clamp(sp.curve * v * 0.35, -0.25, 0.25));
		const back = this.rider as Body & { back?: number };
		if (back.back !== undefined) {
			back.back = damp(back.back, clamp(this.near * 1.4 - 0.25, 0, 1), 5, dt);
		}
		this.rider.update(dt);
		this.doff(dt);
		if (this.over === "lost" && this.clock - this.overAt > 0.32) {
			this.eatenMe = true;
		}
		h.visible = !this.eatenMe;
		this.country.contacts.put(
			this.heroPatch,
			h.position.x,
			at.y - 0.02,
			h.position.z,
			this.eatenMe ? 0 : 0.42,
			0.3,
		);
	}
	/** His hat is his other life. The end takes it off him and wears it, and he gets it back if he gets away. */
	private loose: THREE.Mesh;
	private crown: THREE.Object3D | null = null;
	private hatOn = new THREE.Matrix4();
	private hatBack = 0;
	private doff(dt: number) {
		if (this.view.hat !== false || !this.hat) {
			this.hatless = -1;
			this.hatBack = 0;
			this.loose.visible = false;
			return;
		}
		if (this.hatless < 0) {
			this.hero.updateMatrixWorld(true);
			this.hatOn.copy(this.hat.matrixWorld);
		}
		this.hatless = Math.max(0, this.hatless) + dt;
		if (this.over === "won" && this.clock - this.overAt > 0.7) {
			this.hatBack += dt;
		}
		this.hat.updateMatrixWorld(true);
		M1.copy(this.hat.matrixWorld);
		const home = M1;
		const away = M2;
		if (this.crown) {
			this.crown.updateWorldMatrix(true, false);
			away.copy(this.crown.matrixWorld).multiply(HAT);
		} else {
			away.copy(this.hatOn);
		}
		const back = clamp(this.hatBack / 0.8, 0, 1);
		const q = back || clamp((this.hatless - 0.1) / 0.75, 0, 1);
		const [from, to] = back ? [away, home] : [this.hatOn, away];
		from.decompose(V1, Q1, V2);
		to.decompose(V3, Q2, V4);
		const e = q * q * (3 - 2 * q);
		V1.lerp(V3, e);
		V2.lerp(V4, e);
		Q1.slerp(Q2, e);
		V1.y += Math.sin(Math.PI * q) * (back ? 3 : 2.4);
		Q1.multiply(
			Q3.setFromAxisAngle(
				V3.set(0, 0, 1),
				Math.sin(Math.PI * q) * 2.6 + (q < 1 ? q * Math.PI * 4 : 0),
			),
		);
		this.loose.matrix.compose(V1, Q1, V2);
		this.loose.matrixWorldNeedsUpdate = true;
		this.loose.visible = back < 1 && (this.end.root.visible || q < 1);
		if (back < 1) {
			this.hat.scale.setScalar(0.001);
		}
	}
	/** One body, one frame: where it stands, how big, and what is being done to it. */
	private tend(t: Thing, dt: number) {
		const { body } = t;
		const r = body.root;
		const c = this.clock;
		const u = this.track.uAt(this.shownS);
		t.show = damp(t.show, t.showT, 6, dt);
		if (t.way && !t.met && u > t.u + t.hw) {
			t.met = true;
		}
		if (
			t.met &&
			(t.ridden || t.way?.how === "through") &&
			t.h < 2.4 &&
			!t.gone &&
			u > t.u + t.hw + 1.5 &&
			t.offT < t.hw
		) {
			t.offT = foot(t.noun).z1 * t.k + 1.1; // out from under the road again, so that it can be looked back at
		}
		if (t.swell && Math.abs(t.ease - t.k / t.laidK) > 0.002) {
			t.ease = damp(t.ease, t.k / t.laidK, 5, dt);
			this.track.touch(t.swell.u0);
		}
		if (
			t.noun === "hill" &&
			t.swell &&
			!t.awake &&
			!t.gone &&
			u > t.u - t.front * 0.6 &&
			!(this.gap && this.track.uAt(this.gap.s0) - u < 12)
		) {
			this.wakeHill(t);
		}
		if (
			t.stay &&
			(t.stay !== this.shown || c > t.stay.until || t.way || t.met)
		) {
			this.onward(t);
		}
		this.trail(t, u);
		t.off = damp(t.off, t.offT, 7, dt);
		this.stand(t);
		if (t.rides === 2) {
			t.u = u + 3;
			V2.copy(this.hero.position);
			V2.y += 2.35 + 0.08 * Math.sin(c * 9);
			t.showT = Math.min(1, 1.55 / (foot(t.noun).h * scaleOf(t.state)));
		}
		const far = Math.hypot(V2.x - t.x, V2.z - t.z);
		const k = 1 - Math.exp(-(t.rides === 2 ? 14 : far > 5 ? 3.2 : 8) * dt);
		t.x += (V2.x - t.x) * k;
		t.z += (V2.z - t.z) * k;
		t.y += (V2.y - t.y) * k;
		t.yaw = damp(
			t.yaw,
			this.track.heading(t.fixed ? u + 2 : t.u) + t.spin,
			t.fixed ? 3 : 7,
			dt,
		);
		const held = this.view.held === t.noun && !t.gone;
		let sink = flat(t.noun) && !t.far ? -2.05 : -0.1;
		if (t.way?.how === "carry" && !t.gone) {
			sink += Math.sin(c * 2.1) * 0.05;
		}
		if (far > 5 && !t.rides) {
			sink += Math.abs(Math.sin(c * 11)) * 0.5; // it hurries on ahead
		}
		r.position.set(t.x, t.y + sink, t.z);
		r.rotation.y = t.yaw;
		r.scale.setScalar(t.show);
		if (held) {
			r.position.x += Math.cos(t.yaw) * 0.12 * Math.sin(c * 9);
			if (c > t.busy) {
				body.act("strain");
				t.busy = c + 0.75;
			}
		}
		if (t.from) {
			const q = clamp((c - t.leapt) / 0.95, 0, 1);
			if (q < 1) {
				r.position.lerpVectors(t.from, r.position, q);
				r.position.y += Math.sin(Math.PI * q) * 9;
				r.rotation.z = Math.sin(Math.PI * q) * 0.5;
			} else {
				t.from = null;
				r.rotation.z = 0;
			}
		}
		if (t.eaten) {
			t.eaten += dt * 3.2;
			const q = clamp(t.eaten, 0, 1);
			r.scale.setScalar(Math.max(0.01, 1 - q) * t.show);
			r.position.y += q * 0.8;
		}
		if (t.gone === "swallowed") {
			const q = clamp((c - t.goneAt) * 3.4, 0, 1);
			r.position.lerp(this.end.head, q * q);
			r.position.y -= q * 0.5;
			r.scale.setScalar(Math.max(0.01, 1 - q) * t.show);
		}
		this.tearing(t, u);
		body.update(dt);
		if (t.swell && t.noun === "hill") {
			boneOf(body, "tail2")?.scale.multiplyScalar(0.5);
		}
		/* or its tail covers what is said behind it */
		const f = foot(t.noun);
		if (t.patch >= 0) {
			this.country.contacts.put(
				t.patch,
				t.x,
				t.y - 0.02,
				t.z,
				t.gone || t.rides === 2 || t.way?.how === "through" ? 0 : t.hw * 1.05,
				t.gone ? 0 : Math.max(0.4, (f.z1 - f.z0) * t.k * 0.55),
			);
		}
		if ((t.gone && c - t.goneAt > 1.9) || u - t.u > 48 + t.hw) {
			this.forget(t);
		}
	}
	/** A doorway through it, on the reader's side, for as long as the road goes through. */
	private tearing(t: Thing, u: number) {
		if (t.way?.how !== "through" || t.gone || this.clock <= t.tearAt) {
			if (t.tear >= 0 && t.gone) {
				setTear(t.tear, 0, 0, 0, 0, 0, 0, 0, 0);
				t.tear = -1;
			}
			return;
		}
		const splits = opens(t.noun) === "splits";
		if (t.tear < 0) {
			t.tear = this.things.some((o) => o !== t && o.tear === 0) ? 1 : 0;
			this.puff(t, 0xf4ecd8, 22);
			this.director.knock(0.35);
			t.hurt = true;
			if (splits) {
				t.body.act("met");
			}
		}
		if (!splits && this.clock > t.busy) {
			const d = t.u - u;
			if (d < t.front + 1.2 && d > -t.back) {
				t.body.act("met");
				t.busy = this.clock + 0.8;
			}
		}
		const open = clamp((this.clock - t.tearAt) / 0.3, 0, 1);
		const deep = (foot(t.noun).z1 - foot(t.noun).z0) * t.k;
		this.track.beside(t.u, t.offT > 0.5 ? t.off : 0, V1);
		setTear(
			t.tear,
			V1.x,
			V1.y - 0.3,
			V1.z,
			this.track.heading(t.u),
			t.hw + 3,
			Math.min(2.55, t.h * 0.74),
			Math.min(0.75, deep * 0.3),
			1 - (1 - open) ** 3,
		);
	}
	/** The end is where the brain says, in letters, so its hand is always on the letter it has got to. */
	private chase(dt: number) {
		const lead = this.view.lead;
		const path = this.path;
		const n = this.pos - lead;
		const i = Math.floor(n);
		const first = path[0];
		let goal = this.shownS - lead * AVG;
		if (this.live && path.length) {
			if (i >= 0 && i < path.length - 1) {
				goal = lerp(path[i].s, path[i + 1].s, n - i);
			} else if (first && i < 0) {
				goal = first.s + n * AVG;
			}
		}
		if (this.over === "won") {
			goal = this.fallS;
		}
		if (this.over === "lost") {
			goal = this.shownS + 0.3;
		}
		const gap = goal - this.fallS;
		const most = gap > 0 ? 9 + Math.max(0, gap) * 3.2 : 14;
		const want = clamp(gap * 5, -most, most);
		this.fallV = damp(this.fallV, want, 9, dt);
		this.fallS += this.fallV * dt;
		if (!this.over) {
			this.fallS = Math.min(this.fallS, this.shownS - 0.9);
		}
		this.thump = Math.max(0, this.thump - dt * 5);
		this.near = clamp(1 - (this.shownS - this.fallS - 1.2) / 8.5, 0, 1);
		const h = this.things.find(
			(t) =>
				t.noun === this.view.held &&
				!t.gone &&
				t.u < this.track.uAt(this.shownS) + 1 &&
				Math.hypot(
					t.x - this.end.root.position.x,
					t.z - this.end.root.position.z,
				) <
					t.hw + 7 * this.end.scale,
		);
		if (h) {
			this.end.grip = (this.end.grip ?? new THREE.Vector3()).set(
				h.x - Math.cos(h.yaw) * h.front * 0.8,
				h.y + Math.min(h.h * 0.6, 2.4),
				h.z + Math.sin(h.yaw) * h.front * 0.8,
			);
		} else {
			this.end.grip = null;
		}
		this.end.root.visible = !this.find("end");
		this.end.lurk = clamp((this.shownS - this.fallS - 8) / 8, 0, 1);
		this.end.hushed = this.things.some(
			(t) =>
				t.way?.how === "tiptoe" &&
				!t.gone &&
				Math.abs(t.u - this.track.uAt(this.shownS)) < t.hw + 1,
		);
		this.end.update(dt, this.along, this.fallS, this.hero.position, this.near);
		const f = this.eatenEnd;
		const r = this.end.root;
		if (f) {
			const q = clamp((this.clock - f.at - 0.3) / 0.35, 0, 1);
			r.position.lerp(V1.set(f.t.x, f.t.y + f.t.h * 0.5, f.t.z), q * q);
			r.scale.setScalar(Math.max(0.01, 1 - q));
			r.visible = q < 1;
			f.t.body.root.scale.setScalar(
				f.t.show * (1 + 0.22 * q * (1 + 0.06 * Math.sin(this.clock * 21))),
			);
		} else {
			r.scale.setScalar(damp(r.scale.x, 1, 9, dt));
		}
	}

	// ---- the camera
	/** Where a thing is on its way to stand. */
	standing(t: Thing) {
		if (t.fixed) {
			return t.fixed.clone();
		}
		return this.track.beside(t.u, t.offT, new THREE.Vector3());
	}
	face(l: Let): THREE.Vector3 {
		const p = this.where(l, new THREE.Vector3());
		const h = S1.heading;
		const q = S1.stairs ? 0 : S1.pitch;
		const d = Math.sin(q) * FACE_DOWN;
		p.x += Math.sin(h) * FACE_OUT + Math.cos(h) * d;
		p.z += Math.cos(h) * FACE_OUT - Math.sin(h) * d;
		p.y -= FACE_DOWN * Math.cos(q);
		return p;
	}
	roadAt(s: number, up = 0) {
		const sp = this.track.at(s, S1);
		return new THREE.Vector3(sp.pos.x, sp.pos.y + up, sp.pos.z);
	}
	/** Worth a look, from now or a moment from now. */
	private look(
		on: (Thing | "end" | null | undefined)[],
		seconds: number,
		wait = 0,
	) {
		const l = on.filter((x): x is Thing | "end" => !!x);
		if (l.length) {
			this.acts.push({
				on: l,
				from: this.clock + wait,
				until: this.clock + wait + seconds,
			});
		}
	}
	/** Whoever is worth looking at now. */
	action(): (Thing | "end")[] {
		const c = this.clock;
		this.acts = this.acts.filter((a) => a.until > c);
		const l = this.acts.filter((a) => a.from <= c).pop();
		if (l) {
			return l.on.filter((x) => x === "end" || this.things.includes(x));
		}
		/* the sentence is about to speak of it */
		const n = this.path[this.pos];
		const at = n && n.lane < 0 ? n.piece.text.search(/\bend\b/) : -1;
		return at >= 0 && at > n.i - 9 && at < n.i + 16 && !this.find("end")
			? ["end"]
			: [];
	}

	/** For measuring: the letters that matter now, and where their faces are. */
	reading() {
		const out = (l: Let) => {
			const mid = this.face(l);
			const h = S1.heading;
			const p = S1.stairs ? 0 : S1.pitch;
			return {
				id: l.id,
				ch: l.ch,
				w: l.w,
				mid,
				along: new THREE.Vector3(
					Math.cos(h) * Math.cos(p),
					Math.sin(p),
					-Math.sin(h) * Math.cos(p),
				),
				up: new THREE.Vector3(
					-Math.sin(h) * Math.cos(TILT),
					Math.sin(TILT),
					-Math.cos(h) * Math.cos(TILT),
				),
				ready: Math.abs(l.sT - l.s) < 0.05,
			};
		};
		return {
			next: this.path
				.slice(this.pos)
				.filter((l) => l.ch !== " ")
				.slice(0, 7)
				.map(out),
			options:
				this.gap?.lanes.flatMap((l) =>
					l.lets.filter((x) => x.ch !== " ").map(out),
				) ?? null,
			abouts: this.gap?.abouts ?? [],
			end: !!this.gap?.end,
			gap: this.gap,
			shot: this.director.id,
		};
	}
	seen(t: Thing) {
		return this.shots.of(t);
	}
}
const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();
const V3 = new THREE.Vector3();
const V4 = new THREE.Vector3();
const S1 = spot();
const S2 = spot();
const M1 = new THREE.Matrix4();
const M2 = new THREE.Matrix4();
const Q1 = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const Q3 = new THREE.Quaternion();
/** How the hat sits on the end: a little too small, and not straight. */
const HAT = new THREE.Matrix4().compose(
	new THREE.Vector3(-0.32, 0.9, 0.06),
	new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0, 0.1)),
	new THREE.Vector3(1.4, 1.4, 1.4),
);
const C1 = new THREE.Color();
const C2 = new THREE.Color();
