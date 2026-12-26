// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Where everything meets: the road, the country, the things, the rider, the end
 * and the camera, driven by a `Brain` and nothing else. It asks no rules. It
 * reads what the road says (`road()`), what is true (`view()`), and what just
 * happened (`Happening`), and shows it.
 */

import * as THREE from "three";
import { clamp, damp, lerp } from "../../util";
import { type Hover, wash } from "../physics/hover";

/** Over its back, and not through it. In its own measure. */
const BACKS: Record<string, { z: number; up: [number, number][] }> = {
	whale: {
		z: 0.55,
		up: [
			[-6.6, 0],
			[-4.6, 1.6],
			[-3.0, 2.85],
			[-1.0, 3.35],
			[1.6, 3.3],
			[3.4, 2.8],
			[5.0, 1.5],
			[6.6, 0],
		],
	},
	boar: {
		z: 0.8,
		up: [
			[-4.3, 0],
			[-3.0, 1.6],
			[-1.6, 2.75],
			[0, 3.2],
			[1.2, 3.05],
			[2.4, 2.2],
			[4.2, 0],
		],
	},
};
/** The rider, against life size. */
export const BIG = 1.36;
const ease3 = (x: number) => {
	const k = clamp(x, 0, 1);
	return k * k * (3 - 2 * k);
};

import type { Body, Happening, Letter, State } from "../../contract";
import { blockWidth } from "../../road/glyphs";
import {
	type Along,
	boneOf,
	borrow,
	type Chaser,
	come,
	flat,
	foot,
	give,
	hatOf,
	heavy,
	isBridge,
	isEditor,
	isHill,
	isWolf,
	kindOf,
	makeEnd,
	makeRider,
	NATURAL,
	natural,
	opens,
	type Rider,
	reachAt,
	scaleOf,
	type Told,
} from "../../scene/cast";
import { End } from "../bodies/end";
import { Shell } from "../bodies/fx";
import { sunkAt, weight } from "../bodies/heavy";
import { EARTH, QUIET } from "../bodies/states";
import {
	box,
	carried,
	type Solid as Hard,
	Physics,
	type Plank,
	plank,
	prism,
	shoulder,
} from "../physics/index";
import { kitUniforms } from "../road/kit";
import { AIR, AIR_DATA } from "../road/light";
import { AXES, wordFor } from "../rules/content";
import { Bits } from "./bits";
import { type Block, BlockRoad, RIDGE } from "./blocks";
import {
	type Brain,
	heard,
	type News,
	type Piece,
	type View,
	type Way,
} from "./brain";
import { Director, Follow } from "./camera";
import { Country, type Cut, type Room } from "./country";
import { Doors } from "./doors";
import { Early, LEAN } from "./early";
import { Finale } from "./finale";
import { Fly } from "./fly";
import { Framing } from "./frame";
import { fuelOf, Lamp } from "./lamp";
import { LOOK } from "./look";
import {
	CLOTH,
	MARKS,
	type Options,
	read,
	type Seen,
	type Some,
} from "./options";
import { Passage, uncovered } from "./passage";
import { PLACES, placeOf } from "./places";
import { Shots } from "./shots";
import { Strike } from "./strike";
import { type Bay, LEAP, RAMP, Strip, WORTH } from "./strip";
import { setTear } from "./tear";
import { drape, plateau, type Swell, spot, Track } from "./track";
import { Trail } from "./trail";
import { prop, putAway, RULES, SHAFT, type Trip, WET, waysReady } from "./ways";

/** A letter is about this wide. */
export const AVG = 0.66;
/** How far every letter leans to the reader. */
export const TILT = LEAN;
/** Height of a small letter, in the world. */
export const X_HEIGHT = 0.525;
/**
 * Where the middle of the leaning face is, from the letter's own spot: out
 * towards the camera, and down.
 */
/**
 * A hand of the end is so long along the road, from its middle to its claws.
 */
const REACH = 1.9;
const FACE_OUT = RIDGE.z + RIDGE.depth / 2 + Math.cos(TILT) * 0.58;
const FACE_DOWN = Math.sin(TILT) * 0.58;
interface Let {
	/** How steeply the road under it goes up, where it goes its own way. */
	rise?: number;
	/**
	 * Another lane's, and not to be read now: there is road there and nothing on
	 * it.
	 */
	mute?: boolean;
	/**
	 * A space inside the clause he is on: the road goes on under it, so that the
	 * line is one dark band.
	 */
	solid?: boolean;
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
	/** What it is doing as a slab with weight. */
	plank: Plank;
	/** 0 whole, up to 1: about to go. */
	crack: number;
	/** Shown bent or cracked just now, so that it is put straight once. */
	bent: boolean;
	/**
	 * Coming down into the road from the row it stood in: from how far over, and
	 * how high.
	 */
	slide: [number, number] | null;
	/** Nothing written here to type: road between words. */
	bare?: boolean;
	/** How far down its post goes, if that is not for the ground to say. */
	post?: number;
	/** Its word is level, at the height of the road there. */
	level?: number;
	/**
	 * The middle of its word, about which the word turns to whoever follows it,
	 * and by how much.
	 */
	hub?: number;
	twist?: number;
	/** The first of a word that is reached through the air. */
	first?: boolean;
}
/**
 * Where three roads part: metres of road before the first words, and how a road
 * goes from there: up, on or down, `d` metres past its first letter.
 */
const PART = 1.9;
const levels = (paths: NonNullable<Piece["paths"]>) => {
	const rank = (d: string) =>
		d === "up" ? 3 : d === "back" ? 2.5 : d === "side" ? 2 : d === "on" ? 1 : 0;
	const order = paths
		.map((_, k) => k)
		.sort((a, b) => rank(paths[b].dir) - rank(paths[a].dir));
	const n = paths.length;
	const top =
		n === 2 && paths.some((x) => x.dir === "down") ? 0 : n > 1 ? 1 : 0;
	const out: number[] = [];
	order.forEach((k, at) => {
		out[k] = top - at;
	});
	return out;
};
const way = (lvl: number, d: number, hand: number) => {
	const s = Math.sign(lvl);
	const n = Math.abs(lvl);
	void hand;
	if (d < 0) {
		const q = clamp(1 + d / PART, 0, 1);
		return {
			up: s * n * 1.75 * q * q * (3 - 2 * q),
			side: 0,
			rise: (s * n * 1.75 * 6 * q * (1 - q)) / PART,
		};
	}
	const r = s > 0 ? 0.25 : 0.2;
	return { up: s * n * (1.75 + r * d), side: s * 0.07 * d, rise: s * n * r };
};
const EARS = new THREE.Vector3();
const EARS2 = new THREE.Vector3();
export interface Act {
	kind: "act";
	who: string;
	what: "hand" | "foot" | "jaw" | "fall" | "roar";
	k: number;
	x: number;
	far: number;
	back: boolean;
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
	/**
	 * Road without words between the last letter and the first of these, where
	 * three roads part.
	 */
	lead?: number;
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
	/** The road runs past it the way it offered. */
	lane?: boolean;
	busy: number;
	/** How far plates lift the road off its skin. */
	plate?: number;
	/**
	 * It lies along the slope of the land: how steep, and how high the middle of
	 * it is over the land there.
	 */
	lies?: { slope: number; mid: number };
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
	/** The road over its back, while it is getting up: it goes up with it. */
	lifts: Swell | null;
	/** Seconds his leap takes. */
	leaps?: number;
	/** Where he was a frame ago. */
	wasAt?: THREE.Vector3;
	/** Where he stands beside his place in the row, walked and not jumped. */
	stood?: { aft: number; back: number; up: number; y: number };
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
const HUE = LOOK.effects.change;
/**
 * What each link leaves behind on the one who does it (0) and the one it is
 * done to (1), so that a chain can be shown a step at a time. The world has the
 * last word.
 */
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
/**
 * How much larger than itself somebody is drawn, so that by the road he takes
 * most of the height of the picture and not more than its width.
 */
const tallness = (noun: string, s: State) => {
	const f = foot(noun);
	const k = scaleOf(s);
	const h = [1.7, 2.5, 10.5, 11.5, 12.5, 13][clamp(s.size + 2, 0, 5)];
	const long = s.size < 0 ? 4.5 : s.size > 1 ? 21 : 17;
	return clamp(Math.min(h / (f.h * k), long / ((f.x1 - f.x0) * k)), 0.3, 6);
};
const flank = 0.62;
/**
 * How high the road goes up somebody, at most: on his near side and in front of
 * him, so that he stands over the words and not behind them.
 */
const CLIMB = 1.7;
const OVER = new Set(["climb", "ladder", "slip", "slide", "crack", "carry"]);
const HOP = new Set(["step", "stub"]);

/**
 * How steeply the road may come down behind a hill that has got up: down for
 * one along.
 */
const STEEP = 0.95;
export class Stage {
	readonly scene: THREE.Scene;
	readonly camera: THREE.PerspectiveCamera;
	readonly director: Director;
	readonly track = new Track();
	readonly country: Country;
	readonly road: BlockRoad;
	readonly bits: Bits;
	readonly lamp: Lamp;
	readonly fly: Fly;
	readonly doors = new Doors();
	/**
	 * Weight, wind and everything that breaks. Nothing in the game asks it
	 * anything.
	 */
	readonly phys: Physics;
	get dust() {
		return this.phys.dust;
	}
	private shell: Shell;
	/** A blow on its way out: when, how hard. */
	private blow = { t: 99, n: 0 };
	readonly end: Chaser = makeEnd();
	rider: Rider = makeRider();
	readonly hero = new THREE.Group();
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
	at = new THREE.Vector3();
	private sag = 0;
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
	/**
	 * Things being done by or to somebody between choices, each until its moment
	 * is over.
	 */
	private acts: { on: (Thing | "end")[]; from: number; until: number }[] = [];
	over = "";
	private overAt = 0;
	private eatenMe = false;
	private skin = { block: new THREE.Color(), ink: new THREE.Color() };
	/**
	 * Height of the window. On a small one the words are drawn a little larger,
	 * as far as its extra width allows.
	 */
	tall = 900;
	private lieU = 0;
	/**
	 * Which way the country runs, in half turns, and the bend that is turning it.
	 */
	private base = 0;
	ring: { u0: number; u1: number; from: number; t: Thing } | null = null;
	private heroPatch: number;
	private wasHeld = "";
	private hat: THREE.Object3D | null = null;
	private hatless = -1;
	/**
	 * Told of every blow in the frame in which it lands: whose, with what
	 * (`hand`, `foot`, `jaw`, `fall`, `roar`), how hard, and where in the
	 * picture: `x` -1 left to 1 right, `far` metres from the eye.
	 */
	acted: (a: Act) => void = () => {};
	private act(who: string, what: Act["what"], k: number, at: THREE.Vector3) {
		this.acted({ kind: "act", who, what, k, ...this.onScreen(at) });
	}
	private onScreen(p: THREE.Vector3) {
		const e = EARS.copy(p).applyMatrix4(this.camera.matrixWorldInverse);
		const far = e.length();
		const d = Math.max(0.5, Math.abs(e.z));
		return {
			x: clamp(
				e.x /
					(d *
						Math.tan((this.camera.fov * Math.PI) / 360) *
						this.camera.aspect),
				-2,
				2,
			),
			far,
			/** Behind the eye. */
			back: e.z > 0,
		};
	}
	/**
	 * Who can be heard and from where, now: the giant who has the picture, the
	 * end, the rider. Read it in any frame.
	 */
	get ears() {
		const g = this.guide;
		const st = this.lanesNow()?.st.giant;
		const w = this.lamp.staging.who;
		const giant = g
			? { who: g.noun, p: g.body.root.position, h: g.h }
			: st && !st.until
				? { who: st.noun, p: st.g.getWorldPosition(V6), h: st.loom }
				: w
					? { who: w.noun, p: w.body.root.position, h: w.h }
					: null;
		const top = (p: THREE.Vector3, h: number) =>
			EARS2.copy(p).setY(p.y + h * 0.7);
		return {
			giant: giant
				? {
						who: giant.who,
						tall: giant.h,
						...this.onScreen(top(giant.p, giant.h)),
					}
				: null,
			end: this.end.root.visible ? this.onScreen(this.end.head) : null,
			me: this.onScreen(this.hero.position),
		};
	}
	/**
	 * Told everything that happens, a moment after it is shown to have happened.
	 */
	hear: (h: Happening) => void = () => {};
	constructor(
		readonly o: {
			seed?: number;
			first?: string;
			places?: string[];
			calm?: boolean;
			/** What needs no shapes, if it has been made already. */
			early?: Early;
		} = {},
	) {
		const early = o.early ?? new Early(o);
		if (!o.early) {
			early.leave();
		}
		this.scene = early.scene;
		this.camera = early.camera;
		this.director = new Director(this.camera);
		this.shell = early.shell;
		this.country = early.country;
		this.country.begin(o.first ?? "field");
		this.lamp = new Lamp(this, early.sheets);
		lit(this.end, 0);
		lit(this.rider, 0.35);
		this.road = early.road;
		this.bits = early.bits;
		this.fly = new Fly(this.road);
		this.scene.add(this.red.root);
		this.country.puff = (...a) => this.dust.put(...a);
		this.country.thud = (x, z, n) => {
			const d = Math.hypot(x - this.at.x, z - this.at.z);
			this.director.knock(n * clamp(1.3 - d / 70, 0.1, 1));
		};
		this.phys = early.phys;
		kitUniforms.uField.value = this.phys.field.texture;
		this.weighty();
		this.scene.add(this.doors.root, this.end.root, this.hero);
		this.hat = boneOf(this.rider, "hat");
		this.loose = hatOf(this.rider);
		this.loose.visible = false;
		this.scene.add(this.loose);
		this.crown = boneOf(this.end, "crown");
		this.hero.add(this.rider.root);
		this.hero.rotation.order = "YZX";
		this.hero.scale.setScalar(1);
		this.heroPatch = this.country.contacts.take();
		QUIET.value = o.calm ? 1 : 0;
		if (o.calm) {
			this.director.swing = 0;
		}
		this.director.ground = (x, z) => this.country.ground(x, z);
		this.end.slam = (s, at) => this.slam(s, at);
		this.end.lid = (x, z) => this.roadUnder(x, z);
		this.floored(this.rider);
		this.end.letterAt = (s) => this.nearest(s);
		this.wear();
		this.paint(1, o.first ?? "field");
		uncovered(this.rider.root);
		uncovered(this.loose);
		this.scene.add(this.passage.mesh);
	}
	/** What a rider with a weight of his own asks of the road, and does to it. */
	/**
	 * How large he is beside what a person would be: he has to be found at a
	 * glance in a picture that holds a giant.
	 */
	private stands() {
		this.hero.scale.setScalar(BIG);
	}
	private wear() {
		this.stands();
		const m = this.rider;
		if (!("land" in m) && !m.stamp) {
			return;
		}
		m.land = (d) => {
			/*
			 * told in his own measure, and as high as the way he is going lifts him:
			 * or he would go down again to the road
			 */
			const y = this.hero.position.y;
			return (
				y +
				(this.at.y +
					this.aloft +
					this.lead.y +
					this.track.at(this.shownS + d * BIG, S3).pos.y -
					this.track.at(this.shownS, S4).pos.y -
					y) /
					BIG
			);
		};
		m.spark = (at, v, n, hue) => this.bits.spray(at, v, hue, n, at.y - 0.05);
		m.stamp = (at, n) => {
			this.quake(at.x, at.z, 0.3 * n);
			if (n > 0.5) {
				this.director.knock(0.22 * n);
			}
			if (n > 0.8) {
				this.dust.stamp(at.x, at.y - 0.12, at.z - 0.35, 0.4 + 0.3 * n, 5, 0);
			} else if (n > 0.32) {
				for (let k = 0; k < 2; k++) {
					this.dust.put(
						at.x - 0.1 - Math.random() * 0.3,
						at.y - 0.02,
						at.z - 0.3,
						-0.5 - Math.random(),
						0.3 + Math.random() * 0.4,
						-0.5,
						0.07 + 0.1 * n * Math.random(),
						0.45,
						0,
						0,
						0.8,
					);
				}
			}
		};
	}
	/** Somebody else, from now on: the choosing screen hands over to the road. */
	become_(r: Rider) {
		lit(r, 0.35);
		this.floored(r);
		this.rider.dispose();
		this.loose.removeFromParent();
		this.rider = r;
		this.hat = boneOf(r, "hat");
		this.loose = hatOf(r);
		this.loose.visible = false;
		this.scene.add(this.loose);
		this.hero.add(r.root);
		this.wear();
		uncovered(r.root);
		uncovered(this.loose);
	}
	/** Begin a ride, in the same memory as the last. */
	start(brain: Brain) {
		this.lead_(0, true);
		this.passage.reset();
		this.framing.reset();
		this.after = undefined;
		this.bar = null;
		this.under = "";
		this.country.inside = true;
		this.notes = [];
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
		this.crossed.clear();
		this.pos = this.sinceS = 0;
		this.laidS = this.laidU = 0;
		this.clock = this.hereAt = 0;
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
		for (const x of this.strips) {
			x.dispose();
		}
		this.strips = [];
		for (const x of this.props) {
			putAway(x.o);
		}
		this.props = [];
		this.trips = [];
		this.now = null;
		this.aloft = this.roll = 0;
		this.dismount();
		this.leapt = null;
		this.wasUp = this.wasAway = this.laneUp = 0;
		setTear(0, 0, 0, 0, 0, 0, 0, 0, 0);
		setTear(1, 0, 0, 0, 0, 0, 0, 0, 0);
		this.end.reset();
		this.hop =
			this.hopV =
			this.wobble =
			this.fallV =
			this.yaw =
			this.lean =
			this.thump =
				0;
		this.wasHeld = "";
		this.reveal = -1;
		this.still = 0;
		this.red.clear();
		this.lastWord = "";
		for (const k of weight.uSink.value) {
			k.w = 0;
		}
		weight.uLoomK.value = 0;
		this.blow.t = 99;
		weight.uBlow.value.w = 0;
		this.phys.clear();
		this.stringed = "?";
		this.dents.length = 0;
		for (const k of weight.uDent.value) {
			k.w = 0;
		}
		for (const h of this.hard.values()) {
			h.off();
		}
		this.hard.clear();
		this.shedAt = 0;
		this.finale?.dispose();
		this.finale = null;
		this.marks = [];
		this.lamp.reset();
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
		for (const l of this.everyLet()) {
			l.plank.y = l.plank.vy = l.plank.wait = 0;
			l.plank.up = false;
		}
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
		if (g && g.piece.text) {
			this.commit(g);
		}
		const f = this.fork;
		if (f && (f.piece.text || f.piece.shut)) {
			this.join(f);
		}
		for (const x of ps) {
			if (x.cell) {
				this.hopped(x, x.cell);
			}
		}
		const upto = this.laidS;
		const spare = this.retract(ps);
		this.strips = this.strips.filter(
			(x) =>
				x.s0 < this.shownS + 1 ||
				ps.some((q) => q.cell?.line === x.n) ||
				(this.fold(x), false),
		);
		if (this.laidS < upto - 0.01) {
			this.untravel();
		}
		for (let i = 0; i < ps.length; i++) {
			const p = ps[i];
			if (this.laid.has(p.id)) {
				this.crossing(p);
				continue;
			}
			this.laid.add(p.id);
			if (p.kind === "road") {
				this.travels(p);
			}
			if (p.cell) {
				if (p.cell.col === 0) {
					this.side(ps.filter((x) => x.cell?.line === p.cell?.line));
				}
				continue;
			} /* a piece that waits was laid with its choice, just now, unless the choice is over and only its words have changed */
			if (p.kind === "choice") {
				this.open(p, ps);
				continue;
			}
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
				this.crossing(p, from + this.wide(`${p.text} `) - 1);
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
	/**
	 * The country changes at the end of this piece. That may be news after it was
	 * laid: a door in the last lane leads somewhere else, and the words after it
	 * are the same.
	 */
	private crossed = new Set<string>();
	private crossing(p: Piece, end?: number) {
		if (!p.place || this.only) {
			return;
		}
		const key = `${p.id} ${p.place}`;
		if (end === undefined) {
			if (this.crossed.has(key)) {
				return;
			}
			const l = this.path.filter((x) => x.piece === p).pop();
			if (!l) {
				return;
			}
			end = l.sT;
		}
		this.crossed.add(key);
		const u = this.track.uAt(end);
		const at = this.track.beside(u, 0, V1);
		this.country.enter(p.place, at.x + 5, {
			y: at.y,
			z: at.z,
			heading: this.track.heading(u),
		});
	}
	/**
	 * Whether the next choice after this stretch is about somebody who will be
	 * behind by then. If so the stretch comes towards the reader, so that what is
	 * on it can be looked back at.
	 */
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
	/**
	 * Take up road that is laid and not reached but is no longer what the story
	 * says. Whoever was waiting on it may be wanted again, and is handed back.
	 */
	private retract(ps: readonly Piece[]): Thing[] {
		const now = new Set(ps);
		const fall = (l: Let) => {
			this.laid.delete(l.piece.id);
			this.shed(l, -2.2 - this.phys.rnd01() * 1.5, -1.2, 0.4);
			this.road.set(l.id, {
				blank: true,
			}); /* two sentences in one place cannot be read: what is taken back goes at once, face down and away from the reader */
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
	/**
	 * The land leans away as a thing is named and comes round it as it is met,
	 * and always finds its way back to the middle of the country.
	 */
	/**
	 * Where the next bend may start. Bends that were laid for road beyond the
	 * last letter are taken back first, or each short stretch would push them
	 * further ahead of the words.
	 */
	private fresh(from = this.track.uAt(this.laidS)) {
		this.laidU = Math.max(from, this.track.unbend(from + 0.3));
		return this.laidU;
	}
	/**
	 * Up or down his way goes over the next L metres: so much for every metre, or
	 * once down to a depth and level from there.
	 */
	private climbs(t: Trip, y: number, L: number, k = 1) {
		return t.rule.step
			? clamp(t.y0 + t.rule.step - y, -0.5 * L, 0.5 * L)
			: t.rule.rise * L * k;
	}
	/** Coming up out of it again. */
	private surfacing(): Trip | null {
		const t = this.trips[this.trips.length - 1];
		return t?.rule.step && t.s1 !== Infinity && this.laidS - t.s1 < 34
			? t
			: null;
	}
	private bendFor(length: number, lean: number, rise?: number) {
		const at = this.fresh();
		const L = Math.max(11, length * 0.95);
		this.track.beside(at, 0, V1);
		const y = V1.y;
		const to = lean + this.home(at);
		const turn = to - this.track.heading(at + 0.5);
		const want = [1.6, 0.1, 2.2, 0.8][this.turnNo++ % 4];
		const trip = this.openTrip;
		const back = this.surfacing();
		if (trip || back) {
			const way = trip
				? this.climbs(trip, y, L)
				: clamp((back as Trip).y0 - y, -0.5 * L, 0.5 * L);
			this.track.bend(
				at,
				L,
				turn * (Math.abs(way) > 2 ? 0.4 : 1),
				way,
				way,
				!!trip?.rule.level,
			);
		} else {
			this.track.bend(
				at,
				L,
				turn,
				rise ?? clamp(want - (y - this.track.high), -1.5, 1.5),
			);
		}
		this.laidU = at + L;
	}
	/** The heading that brings the road back to the middle of the country. */
	private home(u: number, k = 0.035, most = 0.35) {
		return (
			this.base * Math.PI +
			clamp(this.country.off(this.track.beside(u, 0, V1).z) * k, -most, most)
		);
	}
	/**
	 * Right round, about somebody. The camera stays on the outside, so he is in
	 * the picture all the way.
	 */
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
		if (who.noun === "end") {
			mid.y += 5.0;
		}
		/* he goes under it: it hangs over the bend, and not before the words */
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
	// ---- lanes
	/** Lanes that are laid, the furthest last. */
	strips: Strip<Let>[] = [];
	private *others(): Generator<Let> {
		for (const x of this.strips) {
			for (const b of x.all()) {
				if (x.mine[b.col] !== b.lane) {
					yield* b.lets;
				}
			}
		}
	}
	/**
	 * Lay two or three roads side by side. The clauses of one column start
	 * together and end together, whatever is written on them: fewer words over
	 * the same ground is a quick lane, and looks it.
	 */
	private side(ps: readonly Piece[]) {
		const { line, lanes } = ps[0].cell as NonNullable<Piece["cell"]>;
		let was: Strip<Let> | null = null;
		for (const x of this.strips) {
			if (x.n === line) {
				was = x;
				this.strips = this.strips.filter((y) => y !== x);
			}
		}
		/* what goes before them has changed: they are laid again */
		const low = lanes.lanes.some((l) => l.side === "below");
		const st = new Strip<Let>(
			line,
			lanes,
			low ? 2.4 : lanes.lanes.some((l) => l.side === "right") ? 0.9 : 0.35,
		);
		if (was) {
			st.adopt(was);
			this.fold(was, 0);
		}
		this.strips.push(st);
		this.scene.add(st.root);
		{
			const u = this.fresh();
			let long = 0;
			for (let c = 0; c < lanes.cols; c++) {
				long +=
					Math.max(
						...lanes.lanes.map((l) => this.wide(`${l.cells[c].text} `)),
					) + LEAP;
			}
			const L = Math.max(11, long + 4);
			this.track.beside(u, 0, V1);
			const trip = this.openTrip;
			const way = trip ? this.climbs(trip, V1.y, L, 0.7) : 0;
			this.track.bend(
				u,
				L,
				this.home(u, 0.03, 0.2) - this.track.heading(u + 0.5),
				trip ? way : clamp(1.2 - (V1.y - this.track.high), -1, 1),
				way,
			);
			this.laidU = u + L;
		}
		// the road comes up to where they part
		const from = this.laidS;
		for (const l of this.path) {
			const q = clamp((l.sT - (from - RAMP)) / RAMP, 0, 1);
			if (q > 0 && l.sT > this.shownS + 1) {
				l.lift += st.rise * q * q * (3 - 2 * q);
				l.dirty = true;
			}
		}
		st.s0 = this.laidS + 0.5;
		let s = st.s0;
		for (let c = 0; c < lanes.cols; c++) {
			const p = ps[c];
			const mine = (p.cell as NonNullable<Piece["cell"]>).lane;
			st.mine.push(mine);
			const long = Math.max(
				...lanes.lanes.map((l) => this.wide(`${l.cells[c].text} `)),
			);
			const col: Bay<Let>[] = lanes.lanes.map((l, i) => ({
				cell: l.cells[c],
				lets: [],
				lane: i,
				col: c,
				s0: s,
				s1: s + long,
				end: s + long + LEAP,
				worth:
					l.cells[c].gain >= WORTH || l.cells[c].kind === "gift"
						? 1
						: l.cells[c].gain <= -WORTH ||
								l.cells[c].kind === "hole" ||
								l.cells[c].kind === "arm"
							? -1
							: 0,
				did: 0,
				gone: false,
				root: null,
				who: null,
				noun: "",
				until: 0,
				arm: null,
				k: 0,
				halo: -1,
			}));
			st.bays.push(col);
			for (const b of col) {
				const own = b.lane === mine;
				this.clause(
					own
						? p
						: {
								id: `${line}:${c}:${b.lane}`,
								kind: "road",
								text: b.cell.text,
								about: [],
								ridden: 0,
								missed: [],
								nouns:
									p.nouns && b.cell.who
										? [this.noun(b.cell.text, b.cell.who.noun)]
										: [],
							},
					b,
					long,
					st.up(b.lane),
					st.away(b.lane),
					own,
				);
				if (own) {
					this.path.push(...b.lets);
					this.laid.add(p.id);
				}
			}
			s += long + LEAP;
		}
		st.s1 = s - LEAP;
		this.laidS =
			s -
			LEAP +
			(lanes.lanes.some((l) => l.cells[lanes.cols - 1].who) ? 2.2 : 1.4);
		this.stepped = false;
		this.laneDown = { from: this.laidS, rise: st.rise };
	}
	private noun(t: string, n: string): [number, number] {
		const i = t.indexOf(n);
		return [Math.max(0, i), i < 0 ? 0 : i + n.length];
	}
	/**
	 * The road goes down again after the lanes, over the first words of what
	 * comes next.
	 */
	private laneDown: { from: number; rise: number } | null = null;
	/**
	 * The letters of one clause. Where nothing is written there is no road: a
	 * shorter one has a little air between its words, and ends sooner.
	 */
	private clause(
		p: Piece,
		b: Bay<Let>,
		long: number,
		up: number,
		away: number,
		own: boolean,
	) {
		const cs = `${b.cell.text} `;
		const holes = b.cell.kind === "hole";
		const spaces = cs.split(" ").length - 1;
		const spare = long - this.wide(cs);
		const air = b.worth > 0 || spare < 0.3 ? 0 : Math.min(0.8, spare / spaces);
		let s = b.s0;
		const wait = Math.max(0, this.path.length - this.pos) * 0.003;
		const put = (ch: string, w: number, i: number) => {
			const noun = p.nouns?.some(([x, y]) => i >= x && i < y);
			const tone: Letter["tone"] = own ? (noun ? "noun" : "road") : "far";
			const none = ch === " " && air > 0 && !own;
			const l: Let = {
				id: 0,
				ch,
				s: s + w / 2,
				sT: s + w / 2,
				w,
				side: away,
				up,
				lift: 0,
				piece: p,
				i,
				tone,
				state: "ahead",
				lane: -1,
				dirty: true,
				gone: 0,
				ends: false,
				slipped: -9,
				short: false,
				first: i === 0 && b.col > 0,
				plank: plank({
					half: w / 2,
					from: this.o.calm ? 0.3 : 3.1,
					v: this.o.calm ? 0 : 6.5,
					wait: Math.min(0.5, wait + b.col * 0.1 + i * 0.012 + b.lane * 0.05),
				}),
				crack: holes
					? 0.55 + (0.4 * ((i * 7) % 5)) / 5
					: b.worth < 0
						? 0.22 + (0.36 * ((i * 7 + b.lane) % 5)) / 5
						: 0,
				bent: true,
				slide: null,
				post: 1.15,
				solid: own && ch === " " && i < cs.length - 1,
				mute: !own,
			};
			l.id = none ? -1 : this.road.add(this.letter(l));
			b.lets.push(l);
			s += w;
		};
		[...cs].forEach((ch, i) =>
			put(ch, blockWidth(ch) + (ch === " " ? air : 0), i),
		);
		b.s1 = s;
		if (b.cell.price) {
			const n = Math.min(6, b.cell.price);
			this.note(
				",".repeat(n),
				b.s0 + 0.1,
				/* what lies under another lane is priced from below, or it stands before the words over it */ up +
					(away < -0.1 ? -1.35 : 1.25),
				away,
				`cost ${b.col} ${b.lane}`,
				"help",
				0.95,
				b.s0 + 2,
			);
		}
	}
	/**
	 * Into the lane beside: from here on that one is the road, and the one I was
	 * in stands there without me.
	 */
	private hopped(p: Piece, c: NonNullable<Piece["cell"]>) {
		const st = this.strips.find((x) => x.n === c.line);
		if (!st || st.mine[c.col] === c.lane) {
			return;
		}
		const old = st.bays[c.col][st.mine[c.col]];
		const now = st.bays[c.col][c.lane];
		const at = this.path.indexOf(old.lets[0]);
		if (at < 0) {
			return;
		}
		this.path.splice(at, old.lets.length, ...now.lets);
		st.mine[c.col] = c.lane;
		this.laid.add(p.id);
		const back: Piece = {
			id: `${c.line}:${c.col}:${old.lane}`,
			kind: "road",
			text: old.cell.text,
			about: [],
			ridden: 0,
			missed: [],
		};
		for (const l of now.lets) {
			this.hushed(l, false);
			l.piece = p;
			const noun = p.nouns?.some(([x, y]) => l.i >= x && l.i < y);
			this.show(l, "ahead", noun ? "noun" : "road");
		}
		for (const l of old.lets) {
			l.piece = back;
			this.show(l, "ahead", "far");
		}
	}
	/**
	 * The first word of each lane that may be taken where the next clause begins.
	 */
	private hushed(l: Let, on: boolean) {
		if (!!l.mute === on) {
			return;
		}
		l.mute = on;
		l.bent = true;
		if (l.id >= 0) {
			this.road.set(l.id, { blank: on || !!l.solid });
		}
	}
	/**
	 * The one lane beside his that is shown to somebody who wants no more than
	 * one: the best of them, or else the nearest.
	 */
	private nearest_(st: Strip<Let>, col: number, shut: readonly number[]) {
		const mine = st.mine[col];
		let best = -1;
		let top = -1e9;
		for (const b of st.bays[col]) {
			if (b.lane !== mine && !b.gone && !shut.includes(b.lane)) {
				const v = b.worth * 2 - Math.abs(b.lane - mine);
				if (v > top) {
					top = v;
					best = b.lane;
				}
			}
		}
		return best;
	}
	private offer(n: Let | undefined) {
		for (const st of this.strips) {
			let c = -1;
			const cell = n?.piece.cell;
			if (cell?.line === st.n) {
				c = n && n.i === 0 ? cell.col : cell.col + 1;
			} else if (this.shownS < st.s0) {
				c = 0;
			}
			st.next = c < 0 ? 99 : c;
			const shut = this.view.quirk?.shut ?? [];
			for (const b of st.all()) {
				if (st.mine[b.col] !== b.lane && !b.gone) {
					const on =
						b.col === st.next &&
						!shut.includes(b.lane) &&
						(!this.set.fewer || b.lane === this.nearest_(st, b.col, shut));
					const word = b.cell.text.indexOf(" ");
					/*
					 * what can still be taken shows its first words, and what cannot
					 * shows none
					 */
					const second = b.cell.text.indexOf(" ", word + 1);
					const third = second < 0 ? -1 : b.cell.text.indexOf(" ", second + 1);
					const upTo = !on ? -1 : third < 0 ? 99 : third > 13 ? second : third;
					for (const l of b.lets) {
						this.hushed(l, l.i >= upTo);
					}
					for (const l of b.lets) {
						const t = on && l.i < word ? "near" : "far";
						const st =
							on && l.i === 0 ? "next" : l.state === "next" ? "ahead" : l.state;
						if (l.tone !== t || l.state !== st) {
							this.show(l, st, t);
						}
						if (l.i > word) {
							break;
						}
					}
				}
			}
		}
	}
	/**
	 * What stands at the ends of the lanes comes when he is near enough to read
	 * it, and lanes he has passed go with the road.
	 */
	private beside(dt: number) {
		if (!this.strips.length) {
			return;
		}
		const s = this.shownS;
		for (const st of this.strips) {
			for (const b of st.all()) {
				if (!b.root && !b.gone && s > b.s0 - 15 && s < b.s1) {
					st.dress(b, (o, at, up, away) => {
						const p = this.track.at(at, S1);
						const h = p.heading;
						o.position.set(
							p.pos.x - Math.sin(h) * away,
							p.pos.y + up,
							p.pos.z - Math.cos(h) * away,
						);
						o.rotation.y = h;
						if (b.cell.kind === "gift" || b.cell.kind === "light") {
							b.halo = this.country.halos.take();
							const g = b.cell.kind === "gift";
							V2.set(g ? -0.7 : 0, g ? 2.1 : 0.75, -0.55)
								.multiplyScalar(g && st.away(b.lane) < -1 ? 0.55 : 1)
								.applyAxisAngle(UP, h)
								.add(o.position);
							this.country.halos.put(
								b.halo,
								V2.x,
								V2.y,
								V2.z,
								g ? 2.6 : 1.3,
								g ? 0xffb84a : 0xaee8ff,
								g ? 1.1 : 0.9,
							);
						}
					});
				}
				if (b.gone || st.mine[b.col] === b.lane) {
					continue;
				}
				/*
				 * a lane that lies nearer to the reader than mine would stand in front
				 * of what comes next
				 */
				if (
					this.fallS > b.s1 - 1 ||
					(s > b.s1 + (b.col === st.lanes.cols - 1 ? -1 : 1.5) &&
						(st.away(b.lane) < st.away(st.mine[b.col]) - 1 ||
							st.up(b.lane) < st.up(st.mine[b.col]) - 1))
				) {
					this.drop(st, b, 0.02);
				}
			}
			/* a bad road smokes where it ends */
			if (Math.floor(this.clock * 6) !== Math.floor((this.clock - dt) * 6)) {
				for (const b of st.all()) {
					if (b.worth < 0 && !b.gone && s > b.s0 - 26 && s < b.s1 + 6) {
						const r = () => this.phys.rnd01();
						const p = this.track.at(b.s1 + 0.2 - 1.6 * r(), S1);
						const w = st.away(b.lane) + 0.5 + r();
						const h = p.heading;
						this.dust.put(
							p.pos.x - Math.sin(h) * w,
							p.pos.y + st.up(b.lane) - 0.4,
							p.pos.z - Math.cos(h) * w,
							0.3 * (r() - 0.5),
							0.7 + 0.5 * r(),
							-0.2,
							0.16 + 0.2 * r(),
							1.6 + r(),
							0.42,
							0,
							1.0,
						);
					}
				}
			}
			const big = st.giant;
			if (big && big.halo === -1 && !this.lamp) {
				/*
				 * there is light on the far side of the large one, in the colour the
				 * place has, so that it is seen for what it is
				 */
				big.halo = this.country.halos.take();
				big.who.root.getWorldPosition(V2);
				const h = this.track.at(big.mid, S1).heading;
				const { low } = this.country.light;
				C1.copy(low).lerp(C2.setHex(0xffe6c0), 0.35);
				this.country.halos.put(
					big.halo,
					V2.x - Math.sin(h) * 3.5,
					V2.y + big.loom * 0.62,
					V2.z - Math.cos(h) * 3.5,
					big.loom * 1.15,
					C1.getHex(THREE.LinearSRGBColorSpace),
					0.55,
				);
			}
			if (big && big.until > 0) {
				this.dim(st);
			}
			st.update(dt, s, this.chest, this.clock);
			if (st.blow) {
				const g = st.giant;
				if (g) {
					this.act(
						g.noun,
						st.blow,
						1,
						g.g.getWorldPosition(EARS2).setY(EARS2.y + g.loom * 0.4),
					);
				}
				st.blow = null;
			}
		}
		this.strips = this.strips.filter((st) => {
			if (this.fallS < st.s1 + 3 && s < st.s1 + 45) {
				return true;
			}
			this.fold(st);
			return false;
		});
	}
	/** A clause falls, all of it. */
	private drop(st: Strip<Let>, b: Bay<Let>, each: number) {
		if (b.gone) {
			return;
		}
		b.gone = true;
		if (b.halo >= 0) {
			this.country.halos.give(b.halo);
			b.halo = -1;
		}
		b.lets.forEach((l, i) =>
			this.later.push({
				at: this.clock + i * each,
				do: () => {
					this.shed(l, 0.4 + this.phys.rnd01(), -0.4, 0.5);
					this.road.set(l.id, { blank: true });
				},
			}),
		);
		b.lets = [];
		if (b.root) {
			this.later.push({ at: this.clock + 0.3, do: () => st.strike(b) });
		}
	}
	private dim(st: Strip<Let>) {
		const g = st.giant;
		if (g && g.halo >= 0) {
			this.country.halos.give(g.halo);
			g.halo = -2;
		}
	}
	private fold(st: Strip<Let>, each = 0.01) {
		this.dim(st);
		for (const b of st.all()) {
			if (st.mine[b.col] !== b.lane) {
				this.drop(st, b, each);
			} else if (b.halo >= 0) {
				this.country.halos.give(b.halo);
				b.halo = -1;
			}
		}
		this.later.push({ at: this.clock + 0.5, do: () => st.dispose() });
	}
	/** Past the end of a clause, and what it was worth. */
	private brushed(line: number, col: number, lane: number, gain: number) {
		const st = this.strips.find((x) => x.n === line);
		const b = st?.bays[col]?.[lane];
		if (!st || !b) {
			return;
		}
		this.where(this.path[Math.max(0, this.pos - 1)], V1);
		if (b.cell.kind === "gift" || b.cell.kind === "light") {
			this.phys.chips
				.colour(b.cell.kind === "gift" ? 0xffc35a : 0xbfeeff)
				.spray(V1.x + 0.6, V1.y + 1.7, V1.z - 0.4, 16, 4, 0.08);
			if (b.halo >= 0) {
				this.country.halos.give(b.halo);
				b.halo = -1;
			}
			if (b.root) {
				b.root.visible = false;
			}
			this.rider.act("cheer");
		}
		if (gain < -1.5) {
			this.director.knock(b.cell.kind === "arm" ? 0.9 : 0.5);
			this.rider.stumble?.();
			this.dust.stamp(V1.x, V1.y + 0.1, V1.z - 0.5, 0.8, 6, 0);
			this.phys.chips
				.colour(0x9a9c98)
				.spray(V1.x + 0.4, V1.y, V1.z + 0.4, 12, 4, 0.1);
		}
		for (const o of st.bays[col]) {
			if (o.lane !== lane && o.cell.kind === "hole") {
				this.drop(st, o, 0.02);
			}
		}
	}
	/** The lane I left goes over, and there is no way back to it. */
	private tipped(lane: number) {
		const st = this.strips.find((x) => x.s1 > this.shownS);
		if (st) {
			for (const b of st.all()) {
				if (
					b.lane === lane &&
					st.mine[b.col] !== lane &&
					b.s1 > this.shownS - 4
				) {
					this.drop(st, b, 0.025);
				}
			}
		}
	}
	/** Jumping from one lane to another, or down to the road after them. */
	private leapt: {
		x: number;
		y: number;
		z: number;
		q: number;
		T: number;
		high: number;
		out: number;
	} | null = null;
	private wasUp = 0;
	private wasAway = 0;
	/** How far over the road he runs. */
	laneUp = 0;
	laneAway = 0;
	/** Where he was when he was caught. */
	private caughtS: number | null = null;
	private over_(
		dt: number,
		on: Let,
		to: THREE.Vector3,
		y0: number,
		px: number,
		pz: number,
	) {
		const up = on ? on.up + on.lift : 0;
		const away = on ? on.side : 0;
		if (
			on &&
			on.lane < 0 &&
			(Math.abs(up - this.wasUp) > 1.1 ||
				Math.abs(away - this.wasAway) > 1.1 ||
				(on.first && on !== this.wasOn))
		) {
			const d = Math.max(
				Math.abs(up - this.wasUp),
				Math.abs(away - this.wasAway),
				0.45 * Math.max(0, on.s - this.shownS),
			);
			this.leapt = {
				x: px,
				y: this.at.y,
				z: pz,
				q: 0,
				T: 0.32 + 0.035 * d,
				high: 0.7 + Math.max(0, up - this.wasUp) * 0.62,
				out: up < this.wasUp - 1.1 ? 1.5 : up > this.wasUp + 1.1 ? -3.2 : 0,
			};
			this.dust.stamp(px, this.at.y, pz - 0.5, 0.6, 5, 0);
			this.rider.hop?.(this.leapt.T);
		}
		this.wasOn = on;
		this.wasUp = up;
		this.wasAway = away;
		this.laneUp = damp(this.laneUp, up, 9, dt);
		this.laneAway = damp(this.laneAway, away, 5, dt);
		const f = this.leapt;
		if (!f) {
			return;
		}
		f.q = Math.min(1, f.q + dt / f.T);
		const q = f.q;
		/*
		 * up to a row over his: first back, then up behind it, and down on it, and
		 * so never before its words
		 */
		const w = f.out < 0 ? clamp((q - 0.18) / 0.82, 0, 1) : q;
		this.at.set(
			lerp(f.x, to.x, w),
			lerp(f.y, to.y + y0, w) + 4 * f.high * w * (1 - w),
			lerp(f.z, to.z, w),
		);
		{
			/* round the edge of the slabs, not through them */
			const h = S2.heading;
			const o =
				f.out < 0
					? f.out * Math.min(1, q * 5, (1 - q) * 5)
					: f.out * Math.sin(Math.PI * q);
			this.at.x += Math.sin(h) * o;
			this.at.z += Math.cos(h) * o;
		}
		if (q >= 1) {
			this.leapt = null;
			const i = this.letAt(this.shownS);
			for (let k = -2; k <= 2; k++) {
				const p = this.path[i + k]?.plank;
				if (p && !p.up) {
					p.vy -= 2.6 * Math.exp((-k * k) / 2);
				}
			}
			this.dust.stamp(this.at.x, this.at.y - 0.1, this.at.z - 0.5, 0.7, 5, 0);
			this.director.knock(0.18);
		}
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
		/*
		 * the words before these may still be closing up, and these come with them,
		 * or they come up in front of the last of them
		 */
		const slip = lane < 0 && into === this.path && prev ? prev.s - prev.sT : 0;
		if (lane < 0 && this.stepped) {
			s += 0.16;
		}
		const lift = lane < 0 && this.stepped ? 0.3 : 0;
		const down = lane < 0 ? this.laneDown : null;
		const trip = lane < 0 ? this.openTrip : null;
		let word: Let[] = [];
		if (down) {
			this.laneDown = null;
		}
		[...cs].forEach((ch, i) => {
			const w = blockWidth(ch);
			const soon =
				into === this.path && this.live && into.length - this.pos < 14;
			const noun =
				tone === "road" && p.nouns?.some(([a, b]) => i >= a && i < b);
			const l: Let = {
				id: 0,
				ch,
				s: s + w / 2 + slip,
				sT: s + w / 2,
				w,
				side: o.side ?? 0,
				up: o.up ?? 0,
				lift: down
					? down.rise *
						(1 - clamp((s - down.from) / RAMP, 0, 1)) ** 2 *
						(1 + 2 * clamp((s - down.from) / RAMP, 0, 1))
					: lift * Math.max(0, 1 - (s - s0) / 6.5),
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
				...(trip?.rule.post !== undefined ? { post: trip.rule.post } : {}),
				plank: plank({
					pier: ch !== " " && i % 11 === 5 && !trip,
					/* what is to be typed at once is there at once */
					half: w / 2,
					from: this.o.calm ? 0.3 : soon ? 0.5 : 3.1,
					v: this.o.calm ? 0 : soon ? 3 : 6.5,
					wait: soon
						? (into.length - this.pos) * 0.006
						: Math.min(
								0.45,
								Math.max(0, into.length - (into === this.path ? this.pos : 0)) *
									0.004 +
									i * 0.014,
							),
				}),
				crack: 0,
				bent: true,
				slide: null,
			};
			into.push(l);
			prev = l;
			const late = soon
				? 0
				: Math.min(0.5, (into.length - this.pos) * 0.004 + i * 0.012);
			if (!trip) {
				l.id = this.road.add(this.letter(l), late);
				s += w;
				return;
			}
			/*
			 * on a path of its own a word is one thing: it stands, hangs or floats by
			 * itself
			 */
			if (ch !== " ") {
				word.push(l);
				s += w;
				if (i < cs.length - 1 && cs[i + 1] !== " ") {
					return;
				}
			}
			if (word.length) {
				this.hangs(trip, word, into.length - word.length > 0);
				word.forEach((x, k) => {
					x.id = this.road.add(this.letter(x), late + k * 0.012);
				});
				word = [];
			}
			if (ch !== " ") {
				return;
			}
			const { air } = trip.rule;
			if (air) {
				l.id = -1;
				const wide = air;
				l.w = wide;
				l.s = l.sT = s + wide / 2;
				s += wide;
			} else {
				l.id = this.road.add(this.letter(l), late);
				s += w;
			}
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

	// ---- ways of going
	/**
	 * The paths that are laid, in order. One that is still being laid has no end
	 * yet.
	 */
	trips: Trip[] = [];
	/** The one he is on. */
	now: Trip | null = null;
	private get openTrip(): Trip | null {
		const t = this.trips[this.trips.length - 1];
		return t && t.s1 === Infinity ? t : null;
	}
	private props: {
		o: THREE.InstancedMesh;
		s: number;
		kind: string;
		shy?: boolean;
	}[] = [];
	/** How far the picture is asked to lean. */
	leanTo = 0;
	/**
	 * How high over the road his way carries him, and how far the picture leans.
	 */
	aloft = 0;
	private roll = 0;
	private steed: { body: Told; noun: string; h: number } | null = null;
	private wasOn: Let | null = null;
	private wet = false;
	private shaft = false;
	/** The air is that of the way he goes, and not of the place. */
	get elsewhere() {
		return this.wet || this.shaft;
	}
	/**
	 * Before a stretch is laid: leave the road where a path begins, and come back
	 * to it where it ends.
	 */
	private travels(p: Piece) {
		const move = p.on && RULES[p.on.move] ? p.on.move : null;
		const t = this.openTrip;
		if (t && t.move !== move) {
			this.arrived(t);
		}
		if (!move || !p.on || this.openTrip) {
			return;
		}
		const rule = RULES[move] as Trip["rule"];
		const u = this.fresh();
		this.track.beside(u, 0, V1);
		const dir = Math.cos(this.track.heading(u)) < 0 ? -1 : 1;
		const trip: Trip = {
			move,
			rule,
			by: p.on.by,
			line: p.on.line,
			s0: this.laidS,
			s1: Infinity,
			x0: V1.x,
			x1: dir * 1e6,
			y0: V1.y,
			words: 0,
			dir,
			dip: null,
			marks: [],
		};
		this.trips.push(trip);
		if (rule.land !== undefined) {
			trip.dip = {
				a: V1.x + dir * 1.5,
				b: dir * 1e6,
				...(rule.land === "stays" ? { stays: V1.y } : { deep: rule.land }),
			};
			this.country.dips.push(trip.dip);
			this.country.disturb(
				Math.min(V1.x, V1.x + dir * 90),
				Math.max(V1.x, V1.x + dir * 90),
			);
		}
		if (move === "turn") {
			this.circle(
				{ noun: "end", state: { ...this.view.end } },
				this.wide(`${p.text} `),
			);
		}
	}
	private arrived(t: Trip) {
		const { rule } = t;
		t.s1 = this.laidS;
		this.track.beside(this.track.uAt(this.laidS), 0, V1);
		t.x1 = V1.x;
		if (t.dip) {
			t.dip.b = V1.x + t.dir * 0.8;
			this.country.disturb(
				Math.min(V1.x - 6, V1.x + t.dir * 90),
				Math.max(V1.x + 6, V1.x + t.dir * 90),
			);
		}
	}
	/**
	 * The road has been taken back as far as `laidS`, and what hung on the rest
	 * of it goes too.
	 */
	private untravel() {
		const s = this.laidS;
		this.props = this.props.filter((x) => {
			if (x.s <= s + 0.5) {
				return true;
			}
			putAway(x.o);
			return false;
		});
		while (
			this.trips.length &&
			this.trips[this.trips.length - 1].s0 > s + 0.05
		) {
			const t = this.trips.pop() as Trip;
			if (t.dip) {
				this.country.dips = this.country.dips.filter((d) => d !== t.dip);
			}
		}
		const t = this.trips[this.trips.length - 1];
		if (t) {
			t.marks = t.marks.filter((m) => m.s0 < s);
			if (t.s1 !== Infinity && t.s1 > s + 0.05) {
				t.s1 = Infinity;
				t.x1 = t.dir * 1e6;
				if (t.dip) {
					t.dip.b = t.dir * 1e6;
				}
			}
		}
	}
	/** Where one word of a path stands, and what holds it. */
	private hangs(t: Trip, word: Let[], later: boolean) {
		const { rule } = t;
		const a = word[0].sT - word[0].w / 2;
		const z = word[word.length - 1].sT + word[word.length - 1].w / 2;
		const mid = (a + z) / 2;
		const W = z - a;
		const n = t.words++;
		if (later && (rule.air ?? 0) > 1 && t.move !== "glide") {
			word[0].first = true;
		}
		const own = word[0].lift;
		for (const l of word) {
			const q = (l.sT - a) / W;
			if (rule.level) {
				l.level = mid;
			}
			if (rule.hang) {
				l.lift = own - Math.min(1.5, rule.hang * W) * (1 - (2 * q - 1) ** 2);
			} else if (rule.wave) {
				l.hub = mid;
				l.twist = 0;
				l.lift = own + rule.wave * Math.sin(mid * 0.21 + t.s0);
			} else if (t.move === "leap") {
				l.lift = own + [0.25, -0.2, 0.45, 0][n % 4];
			}
		}
		const y = word[0].lift;
		t.marks.push({ s0: a, s1: z, y });
		const put = (id: string, s: number, up: number, away = 0, turn = 0) => {
			const o = prop(id);
			const p = this.track.at(s, S4);
			const h = p.heading;
			o.position.set(
				p.pos.x - Math.sin(h) * away,
				p.pos.y + up,
				p.pos.z - Math.cos(h) * away,
			);
			o.rotation.y = h + turn;
			this.scene.add(o);
			this.props.push({ o, s, kind: id });
			return o;
		};
		if (t.move === "leap") {
			const m = Math.max(1, Math.round(W / 3.4));
			for (let i = 0; i < m; i++) {
				put("pile", a + (W * (i + 0.5)) / m, y);
			}
		} else if (t.move === "climb") {
			const walls = this.props.filter((x) => x.kind === "wall" && x.s > t.s0);
			const last = walls.pop();
			/* two of them, and then a gap to see the place through */
			const step = walls.length % 2 === 0 ? 11.8 : 25;
			if (!last || mid - last.s > step - 0.2) {
				put("wall", Math.max(t.s0 + 6, last ? last.s + step : 0), 0.6);
			}
		} else if (t.move === "dive" && n % 2 === 0) {
			put("rib", z + 0.2, 0.6);
		} else if (t.move === "swing") {
			const m = Math.max(1, Math.ceil((W + 1.6) / 6));
			for (let i = 0; i < m; i++) {
				const o = put("beam", mid + (i - (m - 1) / 2) * 6, 7.0, 0.2);
				o.scale.x = Math.min(1, (W + 1.8) / m / 6 + 0.08);
			}
			if (n % 2 === 0) {
				put("leg", z + 0.75, 6.8, 0.2);
			}
		} else if (t.move === "swim") {
			const last = this.props.filter((x) => x.kind === "surface").pop();
			if (!last || mid - last.s > 40) {
				const o = put("surface", last ? last.s + 46 : t.s0 + 26, 0);
				o.position.y = t.y0 - 1.1;
			}
		}
	}
	/** Whoever carries him. */
	private mountUp(t: Trip) {
		const w = this.view.going?.by;
		if (!t.by || !w || flat(t.by) || this.steed) {
			return;
		}
		for (const x of this.guides) {
			if (x.noun === t.by) {
				this.unguide(x);
			}
		}
		const old = this.find(t.by);
		if (old && !old.gone) {
			old.body.act("leave");
			old.gone = "off";
			old.goneAt = this.clock;
		}
		const body = borrow(t.by);
		body.set(w.state, true);
		const f = foot(t.by);
		const h = f.h * scaleOf(w.state);
		const k = clamp(h, 1.7, 2.5) / h;
		body.root.scale.setScalar(k);
		this.steed = { body, noun: t.by, h: h * k };
		this.scene.add(body.root);
		this.bits.burst(V1.copy(this.at), LOOK.effects.dust, 18, 1);
	}
	private dismount() {
		const q = this.steed;
		if (!q) {
			return;
		}
		this.steed = null;
		q.body.act("leave");
		const go = () => {
			q.body.root.removeFromParent();
			give(q.noun, q.body, true);
		};
		if (this.live) {
			this.later.push({ at: this.clock + 0.8, do: go });
		} else {
			go();
		}
	}
	/**
	 * On the wind the words turn, one after the other, until he is seen from
	 * behind and the land runs away below; and back again before anything has to
	 * be chosen. How far they have turned where he is.
	 */
	turned = 0;
	private turns(dt: number) {
		const { path } = this;
		let a = Infinity;
		let b = -Infinity;
		const t = this.trips.find((x) => x.rule.wave && x.s1 > this.shownS - 4);
		if (t) {
			let from = t.s0;
			let to = Infinity;
			for (const st of this.strips) {
				if (st.s0 >= this.shownS - 1) {
					to = Math.min(to, st.s0);
				} else {
					from = Math.max(from, st.s1);
				}
			}
			const g = this.gap;
			if (g) {
				if (g.s0 > this.shownS - 1) {
					to = Math.min(to, g.s0);
				} else {
					from = Math.max(from, g.s1);
				}
			}
			for (const x of this.things) {
				if ((x.ridden || x.lane) && !x.gone && !x.far) {
					/*
					 * seen from behind, somebody large would stand before the words that
					 * go over him
					 */
					const u0 = x.u - x.front - 3;
					const u1 = x.u + x.back + 1;
					if (this.track.uAt(this.shownS) > u1) {
						continue;
					}
					for (let i = Math.max(0, this.pos - 12); i < path.length; i++) {
						const s = path[i].sT;
						const u = this.track.uAt(s);
						if (u < u0) {
							continue;
						}
						if (u > u1) {
							from = Math.max(from, s);
							break;
						}
						to = Math.min(to, s);
						break;
					}
				}
			}
			if (t.s1 < to) {
				to = t.s1;
			}
			if (to - from > 24) {
				a = from;
				b = to;
			}
		}
		const most = this.o.calm ? 0 : -0.75;
		const goal = (s: number) =>
			s < a || s > b ? 0 : most * ease3((s - a) / 11) * ease3((b - s) / 13);
		for (let i = Math.max(0, this.pos - 24); i < path.length; i++) {
			const l = path[i];
			if (l.hub === undefined) {
				continue;
			}
			const was = l.twist ?? 0;
			const to = goal(l.hub);
			if (Math.abs(to - was) < 0.002 && was !== 0 && to !== 0) {
				continue;
			}
			if (to === was) {
				continue;
			}
			l.twist = Math.abs(to - was) < 0.004 ? to : damp(was, to, 5, dt);
			l.dirty = true;
		}
		this.turned = damp(this.turned, goal(this.shownS + 2.5), 3, dt);
	}
	/** How near a wall is that stands in his way, 0 to 1. */
	get wallNear() {
		const b = this.props.find((x) => x.kind === "barrier");
		return b ? clamp((14 - (b.s - this.shownS)) / 7, 0, 1) : 0;
	}
	/**
	 * What the path does to him this frame, after the road has said where he is.
	 */
	private carriedBy(dt: number, v: number) {
		const s = this.shownS;
		const was = this.now;
		const g = this.view.going;
		this.now = this.trips.find((t) => s > t.s0 && s < t.s1 - 0.1) ?? null;
		const t = this.now;
		const h = this.hero.position;
		const c = this.clock;
		if (was !== t) {
			if (was?.move === "ride") {
				this.dismount();
			}
			if (was?.move === "turn") {
				const e = this.find("end");
				if (e) {
					e.body.act("leave");
					e.gone = "off";
					e.goneAt = c;
				}
			}
			if (t?.move === "ride") {
				this.mountUp(t);
			}
		}
		const calm = this.o.calm ? 0.3 : 1;
		const power = g?.power ?? 0;
		let up = t ? (t.rule.up ?? 0) + (t.rule.more ?? 0) * power : 0;
		if (/hovers|glides/.test(kindOf(this.rider).goes)) {
			up += 0.18;
		}
		/*
		 * what he sits on is wider than he is, and the next letter is under its
		 * front edge
		 */
		if (this.steed) {
			up =
				this.steed.h *
				(/hovers|glides/.test(kindOf(this.rider).goes) ? 0.42 : 0.8);
		}
		if (this.strips.some((x) => s > x.s0 - 4 && s < x.s1 + 1)) {
			up = Math.min(up, 0.3);
		}
		/* low over his own lane, and never before the words of the one above */
		if (this.finale && this.finale.whole > 0.4) {
			up = 4.6 + 0.3 * Math.sin(c * 1.3) * calm;
		}
		if (t && (t.move === "glide" || t.move === "swim")) {
			up += 0.14 * Math.sin(c * 1.7) * calm;
		}
		this.aloft = damp(this.aloft, up, 5, dt);
		this.roll = damp(this.roll, t ? this.leanTo * calm : 0, 2.2, dt);
		h.y += this.aloft;
		if (this.turned < -0.01) {
			/* beside his words, not over them, once they are read from behind him */
			const q = -this.turned / 1.25;
			const p = this.track.at(s + 1.2 * q, S4);
			const w = 2.5 * q;
			h.x = lerp(h.x, p.pos.x, q) - Math.sin(p.heading) * w;
			h.z = lerp(h.z, p.pos.z, q) - Math.cos(p.heading) * w;
			h.y = lerp(h.y, p.pos.y + this.aloft + 0.4, q);
		}
		const m = this.rider as Rider & { beat?: number };
		if (t) {
			m.mode = (
				t.move === "ride" && !this.steed ? "run" : t.rule.mode
			) as Rider["mode"];
			if (t.move === "swing" || t.move === "leap") {
				m.beat = this.leapt ? this.leapt.q : clamp(g?.through ?? 0, 0, 1);
			}
		}
		if (this.leapt && (!t || t.move === "leap" || t.move === "swing")) {
			m.mode = "leap";
		}
		const y = this.hero.rotation.y;
		const q = this.steed;
		if (q) {
			const b = q.body.root;
			const stride = Math.sin(s * 1.9);
			b.position.set(
				h.x - Math.cos(y) * 0.1,
				h.y - this.aloft + 0.1 * Math.abs(stride) * Math.min(1, v / 4) - 0.05,
				h.z + Math.sin(y) * 0.1,
			);
			b.rotation.set(0, y + Math.PI, 0.05 * stride * Math.min(1, v / 4));
			q.body.update(dt);
			h.y += 0.1 * Math.abs(stride) * Math.min(1, v / 4);
		}
		// the rope from over the word to his hands, and the page over his head
		const rope = this.held("rope", t?.move === "swing" && !this.leapt);
		if (rope && t) {
			const w =
				[...t.marks].reverse().find((k) => k.s0 <= s + 0.6) ?? t.marks[0];
			if (w) {
				const p = this.track.at((w.s0 + w.s1) / 2, S4);
				rope.position.set(p.pos.x, p.pos.y + 7.0, p.pos.z + 0.2);
				V1.set(h.x - 0.1 * Math.cos(y), h.y + 1.92, h.z).sub(rope.position);
				rope.scale.set(1, V1.length(), 1);
				rope.quaternion.setFromUnitVectors(V2.set(0, -1, 0), V1.normalize());
				this.hero.rotation.z += clamp(
					(h.x - rope.position.x) * 0.1 * Math.cos(y),
					-0.5,
					0.5,
				);
			}
		}
		const page = this.held(
			"page",
			t?.move === "glide" && kindOf(this.rider).goes !== "hovers",
		);
		if (page) {
			page.position.set(
				h.x - 0.1 * Math.cos(y),
				h.y + 2.75 + 0.05 * Math.sin(c * 5),
				h.z,
			);
			page.rotation.set(
				0.1 * Math.sin(c * 1.3),
				y,
				0.16 - power * 0.22 + 0.05 * Math.sin(c * 2.1),
			);
		}
		// under the water there is another air
		const wet = t?.move === "swim" && h.y < t.y0 - 1.4;
		const shaft = t?.move === "dive" && h.y < t.y0 + 0.4 && s < t.s1 - 4;
		if (shaft !== this.shaft) {
			this.shaft = shaft;
			if (!wet) {
				this.country.weather(shaft ? SHAFT : null);
			}
		}
		if (wet !== this.wet) {
			this.wet = wet;
			this.country.weather(wet ? WET : null, wet);
			this.bits.burst(
				V1.set(h.x, t ? t.y0 - 0.9 : h.y, h.z),
				0xe8fff8,
				26,
				1.3,
			);
		}
		if (wet && !this.o.calm && Math.floor(c * 7) !== Math.floor((c - dt) * 7)) {
			this.bits.burst(V1.set(h.x - 0.4, h.y + 1.0, h.z), 0xdff8f0, 1, 0.35);
		}
		if (
			t?.move === "slide" &&
			v > 3 &&
			Math.floor(c * 24) !== Math.floor((c - dt) * 24)
		) {
			this.phys.chips
				.colour(0xd8f2ff)
				.spray(
					h.x - Math.cos(y) * 0.5,
					h.y + 0.05,
					h.z + 0.2,
					1 + Math.round(power * 2),
					2.4 + 2 * power,
					0.05,
				);
		}
		for (let i = 0; i < this.props.length; i++) {
			const x = this.props[i];
			if (x.s < Math.min(this.fallS, s) - (x.kind === "surface" ? 40 : 16)) {
				putAway(x.o);
				this.props.splice(i--, 1);
			}
		}
		while (this.trips.length > 1 && this.trips[0].s1 < this.fallS - 30) {
			const old = this.trips.shift() as Trip;
			if (old.dip && this.track.uAt(this.fallS) > 60) {
				this.country.dips = this.country.dips.filter((d) => d !== old.dip);
			}
		}
	}
	private inHand = new Map<string, THREE.InstancedMesh>();
	private held(id: string, on: boolean): THREE.InstancedMesh | null {
		let o = this.inHand.get(id);
		if (!on) {
			if (o) {
				putAway(o);
				this.inHand.delete(id);
			}
			return null;
		}
		if (!o) {
			o = prop(id);
			this.scene.add(o);
			this.inHand.set(id, o);
		}
		return o;
	}
	/** What a word on a path has come to. */
	private didIt(move: string, what: string, k: number) {
		const h = this.hero.position;
		const chips = (n: number, c = 0x9a9c98, v = 4) =>
			this.phys.chips
				.colour(c)
				.spray(h.x + 0.3, h.y - this.aloft + 0.1, h.z + 0.3, n, v, 0.09);
		if (what === "through" || what === "bounce") {
			const b = this.props.find((x) => x.kind === "barrier");
			if (b) {
				const p = b.o.position;
				const hit = what === "through" ? 1 : 0.45;
				for (let i = 0; i < 26; i++) {
					const r = () => this.phys.rnd01();
					this.phys.lump(
						"stone",
						p.x + r() * 0.6,
						p.y + r() * 5.8,
						p.z - 4.2 + r() * 4.0,
						(3 + 7 * r()) * hit,
						2 + 4 * r(),
						(r() - 0.7) * 5,
						i,
						i,
					);
				}
				this.phys.chips
					.colour(0xb8bcb8)
					.spray(p.x, p.y + 1.8, p.z - 1.5, 60, 8 * hit, 0.13);
				this.dust.stamp(p.x, p.y + 0.6, p.z - 1, 2.2, 14, 0);
				this.director.knock(1.0);
				this.quake(p.x, p.z, 0.3 * hit);
				putAway(b.o);
				this.props.splice(this.props.indexOf(b), 1);
			}
			if (what === "bounce") {
				this.rider.stumble?.();
			}
			return;
		}
		if (
			what === "short" ||
			what === "clip" ||
			what === "spill" ||
			what === "bump" ||
			what === "gasp" ||
			what === "slip"
		) {
			this.director.knock(what === "gasp" || what === "clip" ? 0.6 : 0.35);
			chips(12);
			if (what === "slip") {
				this.at.y -= 0.7;
			}
		} else if (what === "faster" || what === "thread") {
			if (k > 0.5) {
				chips(5, 0xd8f2ff, 5);
			}
		} else if (what === "fly" && k > 0.7) {
			this.rider.act("cheer");
		} else if (what === "buck") {
			this.hopV = 4.2;
			this.director.knock(0.25);
		} else if (what === "over" && move === "leap") {
			chips(4, 0x9a9c98, 2.4);
		}
	}
	/**
	 * A letter of a line that its hand has come down on, or that can be read
	 * again.
	 */
	private struck(line: number, at: number, gone: boolean) {
		const l = this.path.find(
			(x) => x.piece.on?.line === line && x.piece.on.at + x.i === at,
		);
		if (!l || l.id < 0) {
			return;
		}
		this.road.set(l.id, { hole: gone });
		if (gone) {
			this.where(l, V1);
			this.phys.chips
				.colour(0x15181b)
				.spray(V1.x, V1.y, V1.z + 0.6, 7, 3.4, 0.08);
			l.plank.vy -= 2.4;
		}
	}
	private open(p: Piece, ps: readonly Piece[]) {
		const lead = p.paths ? PART : 0;
		const s0 = this.laidS + 0.32 + lead;
		const n = p.options?.length ?? 0;
		const lanes: Lane[] = [];
		if (p.paths) {
			this.denote("fork");
		}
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
			if (p.paths?.[i]) {
				this.leads(p.paths, i, lets, s0);
			}
			lanes.push({ word: w, lets, w: got });
			far = Math.max(far, got);
		});
		if (p.asks === "wall") {
			const o = prop("barrier");
			const q = this.track.at(s0 + far + 1.1, S4);
			o.position.copy(q.pos);
			o.position.y -= 0.15;
			o.rotation.y = q.heading;
			this.scene.add(o);
			this.props.push({ o, s: s0 + far + 1.1, kind: "barrier" });
		}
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
			lead,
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
				river ? -0.4 - clamp((V1.y - this.track.high) * 0.5, -0.5, 1) : 0.3,
			);
			this.laidU = at + L;
		}
		if (p.paths) {
			this.guided(p, s0, lanes);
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
				if (!this.laidOver(t)) {
					t.u = u + t.front;
				}
				this.settle(t);
				this.touchRoom(t);
			} else {
				t = this.bring(b.noun, b.state, u, !!b.far);
			}
			t.rides = b.rides ? 1 : 0;
			g.bodies.push(t);
			if (t.noun === "hill" && !this.laidOver(t)) {
				t.u += 0.5;
				this.touchRoom(t);
			}
			if (t.noun === "end") {
				this.leap(t, t === old);
			}
			if (!t.far) {
				u = t.u + t.back + 0.7;
			}
		}
		// whoever is still to come goes on ahead, past the words that have just
		// been laid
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
				if (t.noun === "end" || this.kneels(t)) {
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
			if (p.paths) {
				for (const l of g.after) {
					this.hushed(l, true);
				}
			}
		}
	}
	/**
	 * A fork is three roads, and not three lines over each other: they part
	 * before the first letter, one goes up, one on and one down, and each runs to
	 * whoever is at the end of it. Of each no more is written than says where it
	 * goes. The rest is there, and not to be read until it is mine.
	 */
	private leads(
		paths: NonNullable<Piece["paths"]>,
		i: number,
		lets: Let[],
		s0: number,
	) {
		const lvl = levels(paths)[i];
		const { hand } = paths[i];
		const words = lets
			.map((l) => l.ch)
			.join("")
			.trim()
			.split(" ");
		const upTo =
			words.length < 2
				? 99
				: words
						.slice(0, /^(the|a|an|into|to)$/.test(words[1]) ? 1 : 2)
						.join(" ").length;
		for (const l of lets) {
			const y = way(lvl, l.sT - s0, hand);
			l.up = y.up;
			l.side = y.side;
			l.rise = y.rise;
			l.dirty = true;
			if (l.i >= upTo) {
				this.hushed(l, true);
			}
		}
	}
	/**
	 * Road with nothing written on it, along the way `lvl` goes, from `a` to `b`
	 * metres past where the words begin.
	 */
	private bare(
		lvl: number,
		hand: number,
		s0: number,
		a: number,
		b: number,
		until: number,
	) {
		const ids: number[] = [];
		const n = Math.max(1, Math.round((b - a) / 0.86));
		const w = (b - a) / n;
		for (let k = 0; k < n; k++) {
			const d = a + (k + 0.5) * w;
			const y = way(lvl, d, hand);
			const p = this.track.at(s0 + d, S4);
			const h = p.heading;
			ids.push(
				this.road.add({
					ch: "n",
					blank: true,
					x: p.pos.x - Math.sin(h) * y.side,
					y: p.pos.y + y.up,
					z: p.pos.z - Math.cos(h) * y.side,
					yaw: h,
					pitch: Math.atan(y.rise),
					tilt: TILT,
					post: 1.5,
					tone: "far",
					state: "ahead",
					scale: w / blockWidth("n"),
				} as Block),
			);
		}
		this.notes.push({ ids, s: until, from: "fork" });
	}
	/**
	 * What has just been changed stays where it is until that has been seen, and
	 * only then hurries on past the next choice.
	 */
	private onward(t: Thing) {
		t.stay = null;
		const g = this.gap;
		if (t.met || t.way || t.gone || this.laidOver(t)) {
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
	/**
	 * Whoever has been met falls behind, so that he never stands among words
	 * still to be read; and whoever is still being talked about does not fall so
	 * far behind that he cannot be seen.
	 */
	private trail(t: Thing, u: number) {
		if (
			!t.met ||
			t.gone ||
			t.fixed ||
			t.far ||
			t.rides ||
			t.noun === "end" ||
			flat(t.noun) ||
			this.kneels(t)
		) {
			return;
		}
		const g = this.gap;
		const was = t.u;
		if (g && !t.swell && t.way?.how !== "through" && !isHill(t.body)) {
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
			!isHill(t.body) &&
			(g?.abouts.includes(t) || this.view.held === t.noun) &&
			u - t.u - t.back > (t.noun === "hill" ? 4 : t.h < 1.2 ? 9 : 12)
		) {
			t.u = u - (t.noun === "hill" ? 2 : t.h < 1.2 ? 6.5 : 9) - t.back;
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
	/**
	 * A second answer: its rows stand over the road, straight after the first.
	 * The road itself is the bottom row, so going on is a choice like the others.
	 */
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
	/**
	 * One was taken: it drops into the road and everything after it moves along
	 * to make room. Or none was, and they all fall away.
	 */
	private join(f: Fork) {
		this.fork = null;
		const l = f.lanes.find((x) => x.word === f.piece.text);
		for (const o of f.lanes) {
			if (o !== l) {
				for (const t of o.lets) {
					this.shed(t, -2.4, 0.4, -0.9);
				}
			}
		}
		const at = this.path.indexOf(f.after);
		if (!l || at < 0) {
			if (l) {
				for (const t of l.lets) {
					this.shed(t, -2.4, 0.4, -0.9);
				}
			}
			return;
		}
		for (const t of l.lets) {
			this.comeDown(t);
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
			if (
				t.u > u + 0.5 &&
				!t.met &&
				!(t.swell && this.laidOver(t) && t.swell.u0 < u)
			) {
				t.u += l.w;
				this.touchRoom(t);
			}
		}
		this.relie();
	}
	private find(noun: string) {
		return [...this.things].reverse().find((t) => t.noun === noun && !t.gone);
	}
	/**
	 * The word is chosen. Its row comes down into the road, the others fall away,
	 * and what waited closes up behind it.
	 */
	/**
	 * Letters that are read and never typed: what waits at the end of a way, and
	 * what a thing costs. They stand on the road until `s` is passed.
	 */
	private notes: { ids: number[]; s: number; from: string }[] = [];
	private note(
		text: string,
		s0: number,
		up: number,
		side: number,
		from: string,
		tone: Letter["tone"],
		scale: number,
		until = s0,
	) {
		const ids: number[] = [];
		let s = s0;
		for (const ch of text) {
			const w = blockWidth(ch) * scale;
			if (ch !== " ") {
				const p = this.track.at(s + w / 2, S4);
				const h = p.heading;
				ids.push(
					this.road.add({
						ch,
						x: p.pos.x - Math.sin(h) * side,
						y: p.pos.y + up,
						z: p.pos.z - Math.cos(h) * side,
						yaw: h,
						pitch: 0,
						tilt: TILT,
						post: 0.35,
						tone,
						state: "ahead",
						scale,
					} as Block),
				);
			}
			s += w;
		}
		this.notes.push({ ids, s: until, from });
		return s - s0;
	}
	/** Something on the road just ahead can be paid for. */
	get priced() {
		return this.notes.some(
			(n) =>
				n.from.startsWith("cost") &&
				n.s > this.shownS &&
				n.s < this.shownS + 26,
		);
	}
	/** Seconds in this place. */
	get sinceHere() {
		return this.clock - this.hereAt;
	}
	private hereAt = 0;
	private denote(from?: string) {
		this.notes = this.notes.filter((n) => {
			if (from !== undefined ? n.from !== from : n.s > this.shownS - 1) {
				return true;
			}
			for (const i of n.ids) {
				this.road.remove(i);
			}
			return false;
		});
	}
	/**
	 * At a fork, whoever each way goes along stands behind the words, as large as
	 * they are: where a way leads can be seen before it is read.
	 */
	private guides: {
		body: Told;
		noun: string;
		lane: number;
		s: number;
		room: Room | null;
		gone: number;
		halo: number;
		/**
		 * The one that has the picture; the others are small, at the end of their
		 * roads.
		 */
		main: boolean;
		/** The one whose way was chosen. */
		taken?: boolean;
		state: State;
		h: number;
		home?: { p: THREE.Vector3; k: number; yaw: number };
	}[] = [];
	get guidesAll() {
		return this.guides;
	}
	/** Who the picture is of, and where he stands in it. */
	readonly framing = new Framing(this);
	/** How near the end is, 0 to 1, as far as it takes room in the picture. */
	get nearEnd() {
		return this.end.root.visible && !this.over
			? clamp((22 - (this.shownS - this.fallS)) / 8, 0, 1)
			: 0;
	}
	private guided(p: Piece, s0: number, lanes: Lane[]) {
		const { paths } = p;
		if (!paths) {
			return;
		}
		const lvls = levels(paths);
		const until = this.laidS;
		const ends = lanes.map((l) => l.w + 0.1);
		void until;
		{
			/* the land goes down with the road that goes down */
			this.track.beside(this.track.uAt(s0), 0, V1);
			const x0 = V1.x;
			this.track.beside(this.track.uAt(s0 + Math.max(...ends)), 0, V1);
			const dir = Math.sign(V1.x - x0) || 1;
			if (
				lvls.some((l) => l < 0) &&
				!this.country.dips.some((d) => Math.abs(d.a - x0) < 2)
			) {
				const dip = { a: x0 - dir * 2, b: V1.x + dir * 9, deep: 5.5 };
				this.country.dips.push(dip);
				this.country.disturb(Math.min(x0, V1.x) - 9, Math.max(x0, V1.x) + 9);
				this.later.push({
					at: this.clock + 30,
					do: () => {
						this.country.dips = this.country.dips.filter((d) => d !== dip);
					},
				});
			}
		}
		const whos = paths
			.map((x, i) => ({ w: x.who, i }))
			.filter(
				({ w }) =>
					w &&
					!flat(w.noun) &&
					!["end", "hill", "bridge", "editor"].includes(w.noun),
			) as { w: { noun: string; state: State }; i: number }[];
		const had = this.guides.filter((x) => !x.gone);
		if (
			had.length &&
			had.map((x) => x.noun).join() === whos.map((x) => x.w.noun).join()
		) {
			for (const x of had) {
				x.s = s0;
			}
			return;
		}
		for (const x of had) {
			this.unguide(x);
		}
		const size = (w: { noun: string; state: State }) =>
			foot(w.noun).h * scaleOf(w.state);
		/* the one of the road that goes up has the picture, or the largest */
		const main = [...whos].sort(
			(a, b) => lvls[b.i] - lvls[a.i] || size(b.w) - size(a.w),
		)[0];
		const { low } = this.country.light;
		for (const { w, i } of whos) {
			const body = borrow(w.noun);
			body.set(w.state, true);
			const f = foot(w.noun);
			const k = scaleOf(w.state);
			const h = f.h * k;
			const long = (f.x1 - f.x0) * k;
			const big = main.i === i;
			const q = big
				? Math.min(clamp(12 / h, 0.5, 3), 15 / long)
				: Math.min(1.9 / h, 2.4 / long);
			body.root.scale.setScalar(q);
			let room: Room | null = null;
			let halo = -1;
			if (big) {
				const u = this.track.uAt(s0 + Math.max(4.5, ends[i] * 0.55));
				const off = 8 + f.z1 * k * q * 0.8;
				this.track.beside(this.track.uAt(s0), 0, V2);
				this.track.beside(u, off, V1);
				V1.y = V2.y - 1.2;
				body.root.rotation.y = this.track.heading(u) + 0.35;
				room = { x: V1.x, z: V1.z, r: 5, y: V1.y };
				this.country.rooms.push(room);
				this.country.disturb(V1.x - 7, V1.x + 7);
			} else {
				const d = ends[i] + 1.7;
				const y = way(lvls[i], d, paths[i].hand);
				const t = this.track.at(s0 + d, S4);
				const a = y.side + 0.7;
				V1.set(
					t.pos.x - Math.sin(t.heading) * a,
					t.pos.y + y.up,
					t.pos.z - Math.cos(t.heading) * a,
				);
				body.root.rotation.y = t.heading + 0.35;
				halo = this.country.halos.take();
				C1.copy(low);
				this.country.halos.put(
					halo,
					V1.x,
					V1.y + 1.1,
					V1.z - 1.2,
					2.6,
					C1.getHex(THREE.LinearSRGBColorSpace),
					0.55,
				);
			}
			body.root.position.copy(V1);
			this.scene.add(body.root);
			body.act("arrive");
			this.guides.push({
				body,
				noun: w.noun,
				lane: i,
				s: s0,
				room,
				gone: 0,
				halo,
				main: big,
				state: w.state,
				h: h * q,
			});
		}
	}
	/** Whoever carries him, when it is of him that something is to be said. */
	get under_() {
		const q = this.steed;
		return q && this.gap?.piece.about.includes(q.noun)
			? { h: q.h, state: this.view.going?.by?.state }
			: null;
	}
	/** Whoever has the picture while a road is still to be chosen. */
	get guide() {
		/* lanes that come before the fork come first */
		const st = this.lanesNow()?.st;
		if (st && st.giant && !st.giant.until) {
			return null;
		}
		/*
		 * and whoever was chosen keeps the light until he is passed, or carries him
		 */
		const own = this.guides.find((g) => g.taken && !g.gone);
		if (own) {
			return this.steed || this.shownS > own.s + 15 ? null : own;
		}
		const x = this.guides.find((g) => g.main && !g.gone);
		return x && this.gap?.piece.paths && this.gap.s0 - this.shownS < 34
			? x
			: null;
	}
	/** One of them is taken: it looks round, and the others go. */
	private chose(word: string, g: Gap) {
		const at = g.piece.options?.indexOf(word) ?? -1;
		for (const x of this.guides) {
			if (x.lane === at) {
				x.body.act("notice");
				x.taken = true;
			} else {
				this.unguide(x);
			}
		}
	}
	/**
	 * Those who wait ahead, and those of the lanes, cost nothing until they are
	 * in the picture.
	 */
	private unseen() {
		/*
		 * the masts and gantries of the way he is going stand back while somebody
		 * is to be seen
		 */
		{
			const hide = this.lamp.staging.on && !/break/.test(this.now?.move ?? "");
			for (const w of this.props) {
				if (w.kind !== "wall") {
					w.o.visible = !hide;
				}
			}
			const { hall } = this.country;
			if (hall) {
				for (const o of hall.root.children) {
					if (o.name.startsWith("door")) {
						o.visible = !(hide && this.lamp.staging.who);
					}
				}
			}
		}
		const see = (b: Told, h: number) => {
			if (this.framing.star && this.framing.star.id === b) {
				b.root.visible = true;
				return;
			}
			b.root.getWorldPosition(V1);
			V1.y += h * 0.5;
			b.root.visible =
				V1.distanceTo(this.camera.position) < 90 &&
				this.country.sees(V1, 4 + h * 0.9);
		};
		for (const x of this.guides) {
			x.body.root.visible = this.framing.shows(x.body);
		}
		/* nor does the wall he climbs stand before somebody large */
		for (const w of this.props) {
			if (w.kind === "wall") {
				const p = w.o.position;
				if (
					this.lanesNow()?.st.giant ||
					(!/break/.test(this.now?.move ?? "") &&
						(this.lamp.staging.on || this.lanesNow()))
				) {
					w.o.visible = false;
					continue;
				}
				const by = this.things.some(
					(t) =>
						t.h > 3 &&
						!t.gone &&
						!t.far &&
						Math.hypot(t.x - p.x, t.z - p.z) < 9 + t.front,
				);
				if (!by) {
					if (!w.shy) {
						w.o.visible = true;
					}
				} else if (w.s > this.shownS + 16) {
					w.shy = true;
					w.o.visible = false;
				}
			}
		}
		for (const st of this.strips) {
			if (st.giant) {
				if (this.framing.shows(st.giant.who)) {
					st.giant.who.root.visible = true;
				} else {
					st.giant.who.root.visible = false;
				}
			}
			for (const b of st.all()) {
				if (b.who) {
					see(b.who, 4);
				}
			}
		}
	}
	private unguide(x: (typeof this.guides)[number]) {
		if (x.gone) {
			return;
		}
		x.gone = this.clock + 0.9;
		x.body.act("leave");
		if (x.halo >= 0) {
			this.country.halos.give(x.halo);
		}
	}
	private lead_(dt: number, all = false) {
		if (!this.guides.length) {
			return;
		}
		for (const x of this.guides) {
			x.body.update(dt);
			if (this.shownS > x.s + 24) {
				this.unguide(x);
			}
			if (all || (x.gone && this.clock > x.gone)) {
				if (all && !x.gone && x.halo >= 0) {
					this.country.halos.give(x.halo);
				}
				x.gone = -1;
				x.body.root.removeFromParent();
				x.body.root.scale.setScalar(1);
				give(x.noun, x.body, true);
				this.country.rooms = this.country.rooms.filter((r) => r !== x.room);
			}
		}
		this.guides = this.guides.filter((x) => x.gone >= 0);
	}
	/** Where his head really is, when what carries him has thrown him up. */
	get crownY() {
		return this.hat ? this.hat.getWorldPosition(EARS2).y : this.hero.position.y;
	}
	/** For the camera: the heads of those who are standing there. */
	get guideTops(): THREE.Vector3[] {
		return this.guides
			.filter((x) => !x.gone)
			.flatMap((x) => {
				const p = x.body.root.position;
				return x.main
					? [p.clone().setY(p.y + x.h * 0.96)]
					: [p.clone().setY(p.y + x.h * 0.9)];
			});
	}
	private commit(g: Gap) {
		this.gap = null;
		/*
		 * the chosen word stands beside the road and higher: he has to jump for it
		 */
		this.rider.hop(0.42);
		let l = g.lanes.find((x) => x.word === g.piece.text) as Lane;
		if (l && g.lead) {
			for (const t of l.lets) {
				t.sT -= g.lead;
				this.hushed(t, false);
			}
		}
		if (g.lead) {
			for (const t of g.after) {
				this.hushed(t, false);
			}
		}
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
		{
			/*
			 * the ones below are knocked out by the one that comes down; the ones
			 * above go over the back
			 */
			const k = g.lanes.indexOf(l);
			g.lanes.forEach((o, i) => {
				if (o !== l) {
					for (const t of o.lets) {
						const r = this.phys.rnd01();
						if (i > k && !g.piece.paths) {
							this.crush(t);
						} else {
							/*
							 * a whole road that is not taken goes down behind his, and well
							 * behind
							 */
							if (g.piece.paths) {
								if (i > k) {
									this.shed(t, 1.2 + r, -2.5, 0.8);
								} else {
									this.shed(t, -15 - r * 4, 2.6, -1.6);
								}
							} else {
								this.shed(t, -2.3 - r * 0.7, 0.5, -1.1);
							}
							this.road.set(t.id, {
								blank: true,
							}); /* it goes over the words that come next */
						}
					}
				}
			});
			for (const t of l.lets) {
				this.comeDown(t);
			}
		}
		if (g.piece.paths) {
			this.chose(g.piece.text, g);
			this.denote("fork");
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
						this.bits.burst(this.end.root.position, LOOK.effects.soot, 24, 1);
						this.director.knock(0.6);
					},
				});
			}
		}
		const on = [
			...new Set<Thing | "end">([
				...g.abouts,
				...(g.end ? ["end" as const] : []),
				...this.linked,
			]),
		];
		this.shown = on.length
			? { on, until: Math.max(this.clock + SEEN, this.chainEnds) }
			: null;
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
						: flat(t.noun) || t.noun === "bridge"
							? 1
							: /* whoever is met has the picture to himself, so nobody is small in it */ tallness(
									t.noun,
									t.state,
								)) *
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
			lifts: null,
			ease: 1,
			awake: false,
			leapt: -9,
			from: null,
			more: [],
			stay: null,
		};
		t.far = far;
		this.heavy(t);
		body.set(state, true);
		this.size(t);
		t.show = t.showT;
		const f = foot(noun);
		t.u = uF + t.front + (flat(noun) ? 1.2 : 0);
		t.offT = t.off = far ? f.z1 * t.k + 8 : this.aside(t);
		if (far) {
			t.u += 4;
		}
		if (isEditor(body)) {
			body.holds(this.lastWord);
		}
		body.act("arrive");
		this.scene.add(body.root);
		this.stand(t);
		t.x = V2.x;
		t.z = V2.z;
		t.y = V2.y;
		t.yaw = this.track.heading(t.u);
		if (isBridge(body)) {
			this.spans(t);
		} else if (flat(noun) && !far) {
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
	/**
	 * What the big ones ask of the ground, each time a foot of theirs or a chord
	 * comes down.
	 */
	private heavy(t: Thing) {
		const body = heavy(t.body);
		if (!body) {
			return;
		}
		if (isWolf(body)) {
			body.floor = (x, z) => this.phys.ground.height(x, z);
		}
		const at = (x: number, z: number) => {
			const c = Math.cos(t.yaw);
			const n = Math.sin(t.yaw);
			return V4.set(
				body.root.position.x + c * x + n * z,
				0,
				body.root.position.z - n * x + c * z,
			);
		};
		body.stamp = (n, x, z) => {
			const p = at(x, z).clone();
			if (n > 0.3) {
				this.act(t.noun, "foot", n, EARS2.set(p.x, t.y, p.z));
			}
			const wolf = body.sink.deep > 0.01;
			const y = wolf
				? t.y - 1.5 - body.sink.deep * 0.45
				: body.root.position.y + 0.2;
			const w = wolf ? 1.2 + 0.62 * Math.min(6.5, body.drawn) * n : 1.6;
			if (wolf && n > 0.6) {
				/* the edge of the hole goes up all round it */
				for (let k = 0; k < 26 * n; k++) {
					const a = Math.PI + (k / (26 * n)) * Math.PI;
					const r = 6.5 + Math.random() * 5;
					const s = 0.5 + Math.random() ** 2 * 1.7 * n;
					const mine = isWolf(body);
					this.dust.put(
						(mine ? t.x + 2 : body.root.position.x + 1) +
							Math.cos(a) * r * (mine ? 1.35 : 1.15),
						t.y - 2.2,
						(mine ? t.z - 2.6 : body.root.position.z - 2.4) + Math.sin(a) * r,
						Math.cos(a) * 3,
						1.5 + Math.random() * 4.5 * n,
						Math.sin(a) * 3,
						s,
						0.8 + Math.random() * 0.8,
						0,
						0,
						1.2,
					);
				}
			} else if (!wolf) {
				this.dust.stamp(p.x, y, p.z, w, Math.round(16 + 8 * n), 0);
			}
			this.bits.rubble(
				p.clone().setY(y),
				LOOK.effects.ash,
				Math.round(14 * n),
				0.9 + 0.25 * w,
				1.6 + 0.5 * w,
			);
			this.director.knock(0.5 + 0.5 * n);
			this.quake(p.x, p.z, 0.3 * n);
			if (wolf) {
				const up = n > 0.45;
				if (up) {
					const D = weight.uDent.value;
					const d = D[this.dented++ % D.length];
					d.set(p.x, p.z, 0.4 * body.drawn, 0);
					this.dents.push({ d, to: 0.125 * body.drawn, v: 0 });
				}
				this.phys.tread(p.x, p.z, 0.45 * body.drawn, 0, 0, 1);
				if (up) {
					this.phys.heave(
						t.x + 3 + (p.x - t.x) * 0.45,
						t.z - 3.2 + (p.z - t.z) * 0.2,
						body.sink.wide * 0.8,
						body.sink.wide * 0.8,
						Math.round(9 + 8 * n),
						2.0 + 1.5 * n,
					);
				}
				if (up) {
					this.phys.chips.colour(0x4a3d30);
				}
				if (up) {
					for (let k = 0; k < 9; k++) {
						const a = Math.PI * (1.05 + 0.9 * (k / 9));
						const x =
							t.x + 3 + (p.x - t.x) * 0.45 + Math.cos(a) * body.sink.wide * 0.8;
						const z = t.z - 3.2 + Math.sin(a) * body.sink.wide * 0.8;
						this.phys.chips.spray(
							x,
							this.phys.ground.height(x, z) + 0.2,
							z,
							7,
							5 * n,
							0.16,
							1.1,
							Math.cos(a) * 0.5,
							Math.sin(a) * 0.5,
						);
					}
				}
				this.phys.stir(t.x, t.z, 22);
			}
			if (n > 0.7) {
				this.strike(p.x, p.z, 0.8 * n);
			}
		};
		body.wear.landed = () => {
			const n = 0.5 + 0.1 * Math.min(5, body.drawn);
			this.act(t.noun, "fall", n, EARS2.set(t.x, t.y, t.z));
			this.director.knock(n);
			this.quake(t.x, t.z, 0.3 * n);
			this.strike(t.x, t.z, 0.7 * n);
			this.dust.stamp(t.x, t.y, t.z, 1.4 + 0.5 * body.drawn, 18, 0);
			this.bits.rubble(
				V4.set(t.x, t.y, t.z).clone(),
				LOOK.effects.ash,
				16,
				1.2,
				2.4,
			);
		};
		body.play = (n) => {
			this.lamp.ring();
			const p = at(-1.5, 0).clone();
			this.act(t.noun, "roar", n, EARS2.set(t.x, t.y + t.h * 0.7, t.z));
			this.strike(p.x, p.z, 1.0 * n);
			const h = this.track.heading(t.u);
			this.track.beside(t.u, 0, V1);
			this.shell.go(
				p.clone().setY(t.y + 1.6 * body.drawn),
				V1,
				V2.set(Math.sin(h), 0, Math.cos(h)),
				0.6 * n,
			);
			this.director.knock(0.7 * n);
			this.quake(p.x, p.z, 0.3 * n);
		};
	}
	/**
	 * What comes out of the front of it: a rolling wall along the far side of the
	 * words, and past him.
	 */
	private wall(p: THREE.Vector3, n: number) {
		const u = this.track.uAt(this.track.sAt(0)) * 0;
		void u;
		const h = this.track.heading(this.track.uAt(this.shownS) + 6);
		const bx = -Math.cos(h);
		const bz = Math.sin(h);
		const sx = -Math.sin(h);
		const sz = -Math.cos(h);
		const e = this.end.root.position;
		for (let k = 0; k < Math.round(34 * n); k++) {
			const off = 0.6 + Math.random() * 6;
			const v = Math.min(
				(9 + Math.random() * 15) * n,
				Math.max(
					2,
					(Math.hypot(p.x - e.x, p.z - e.z) - 2.4 * this.end.scale) * 1.2,
				),
			);
			this.dust.put(
				p.x + sx * off + bx * Math.random() * 2,
				p.y * 0 + this.at.y - 0.4 + Math.random() * 0.5,
				p.z + 1.5 + sz * off,
				bx * v,
				0.4 + Math.random() * 1.7 * n,
				bz * v + sz * 1.5,
				0.3 + Math.random() ** 2 * 1.1 * n,
				0.6 + Math.random() * 0.7,
				0,
				Math.random() * 0.12,
				0.3,
			);
		}
	}
	private blast = 0;
	private strike(x: number, z: number, n: number) {
		weight.uBlow.value.set(x, z, 0, n);
		this.blow.t = 0;
		this.blow.n = n;
		this.phys.blow(V5.set(x, this.at.y + 1.2, z), n);
	}
	/**
	 * The ground under the big ones, the dark they make and the wave going out.
	 */
	private weather(dt: number) {
		const b = this.blow;
		b.t += dt;
		const u = weight.uBlow.value;
		u.z = b.t * 34;
		u.w = b.n * Math.exp(-b.t * 0.95) * clamp(3.4 - b.t, 0, 1);
		this.blast = Math.max(0, this.blast - dt * 1.15);
		(this.rider as unknown as { blast: number }).blast =
			clamp(this.blast * 1.2, 0, 1) * clamp(this.blast * 6, 0, 1);
		let i = 0;
		let loom = 0;
		for (const t of this.things) {
			const big = heavy(t.body);
			if (!big || i >= 2 || big.sink.deep <= 0.01) {
				continue;
			}
			const k = weight.uSink.value[i++];
			const e = t.gone ? clamp(1 - (this.clock - t.goneAt) * 0.6, 0, 1) : 1;
			const wolf = isWolf(t.body);
			k.set(
				wolf ? t.x + 3.0 : big.root.position.x,
				wolf ? t.z - 3.2 : big.root.position.z,
				big.sink.wide,
				big.sink.deep * e,
			);
			{
				const g = clamp((big.drawn - 1.6) / 4.6, 0, 1);
				weight.uLoom.value.set(t.x - 4, t.z - 7, 6 + 66 * g, 4 + 40 * g);
				loom = Math.max(loom, clamp(g * 9, 0, 1) * e);
			}
		}
		for (; i < 2; i++) {
			weight.uSink.value[i].w = 0;
		}
		weight.uLoomK.value = loom * 0.8;
		this.shell.update(dt);
		this.physics(dt);
	}
	/**
	 * How far to the side it waits: right in the way, if the road has to cross
	 * it.
	 */
	private aside(t: Thing) {
		return flat(t.noun) || t.noun === "hill" || t.noun === "bridge"
			? 0
			: foot(t.noun).z1 * t.k * (t.k > 1.5 ? 1.12 : 1) + 0.85 + this.reach(t);
	}
	/**
	 * Plates of iron stand out further than what they are bolted to, and he leans
	 * on his hands.
	 */
	private reach(t: Thing) {
		return t.state.body > 0 && heavy(t.body)
			? (t.noun === "demon" ? 1.9 : 0.8) * t.k
			: 0;
	}
	private stand(t: Thing) {
		if (t.fixed) {
			V2.copy(t.fixed);
			return;
		}
		this.track.beside(t.u, t.off, V2);
	}
	/**
	 * What a word does to the ground: how the road gets past this thing. `room`
	 * is how much road there is to do it in.
	 */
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
		let lane = heavy(t.body)?.lane?.(how, t.state);
		const crest = lane?.up && BACKS[t.noun];
		if (lane && crest) {
			lane = { ...lane, z: crest.z, up: crest.up };
		}
		t.lane = !!lane;
		if (lane) {
			// it has a way of its own: up a blade, between teeth, under a hand
			const y0 = lane.deep + 0.1;
			const topmost = Math.max(
				0.01,
				...(lane.up?.map(([, y]) => y * lane.k - y0) ?? [0]),
			);
			const less = Math.min(1, CLIMB / topmost);
			const pts = lane.up?.map(
				([x, y]) =>
					[x * lane.k, Math.max(0, y * lane.k - y0) * less] as [number, number],
			);
			if (less < 1) {
				t.lane = false;
			}
			/*
			 * it is not on him any more but before him, and he is moved back as
			 * anybody vast is
			 */
			const a = pts ? pts[0][0] : -foot(t.noun).x1 * t.k;
			if (t.u + a < start) {
				t.u = start - a;
			}
			/* its lip breaks this way and that, and never over a letter */
			t.offT = Math.max(
				lane.z * lane.k +
					(t.noun === "river" ? 0.8 : 0) +
					/* in plates it stands out further on every side */ (t.state.body > 0
						? 1.3
						: 0),
				less < 1 ? foot(t.noun).z1 * t.k * 0.8 + 0.4 : -99,
			);
			if (pts) {
				const z = pts[pts.length - 1][0];
				const top = (x: number) => {
					let i = 1;
					while (i < pts.length - 1 && pts[i][0] < x) {
						i++;
					}
					const [x0, h0] = pts[i - 1];
					const [x1, h1] = pts[i];
					return lerp(h0, h1, clamp((x - x0) / (x1 - x0), 0, 1));
				};
				sw = tr.swell(t.u + a, z - a, {
					lift: (x) => {
						const c = a + clamp(x, 0, 1) * (z - a);
						return (top(c - 0.7) + top(c) * 2 + top(c + 0.7)) / 4;
					},
					stairs: true,
				});
			}
		} else if (flat(t.noun)) {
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
			if (how === "step" || (t.state.body < 0 && !deep)) {
				/* paper has no water in it to go through: over the crease */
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
			// up its near side, where the road can lie on it and its face still shows
			// underneath. As high as there is road to climb with.
			const steps = how === "climb" || how === "ladder" || how === "slip";
			const steep = steps ? 0.8 : 0.6;
			let top = Math.min(CLIMB, t.h * (how === "slip" ? 0.6 : flank + 0.16));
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
			if (isWolf(t.body) && t.body.risen < 1) {
				t.lifts = sw;
				sw.held = true;
				sw.k = 0;
				sw.v = 0;
			}
			t.offT =
				Math.max(reachAt(t.noun, (d.top - 1.2) / t.h), f.z1 * 0.8) * t.k +
				(t.state.heat > 0 ? 1.7 : 0.62);
			/* flames reach further than the body */
			t.ridden = true;
		} else if (OVER.has(how) || HOP.has(how)) {
			const h = Math.min(CLIMB, t.h + 0.8);
			const L = Math.max(8, h * 4.6);
			if (t.u - L / 2 < start) {
				t.u = start + L / 2;
			}
			sw = tr.swell(t.u - L / 2, L, {
				lift: (x) => h * Math.sin(Math.PI * x) ** 2,
				stairs: true,
			});
			t.offT = Math.max(
				t.state.heat > 0 ? 1.4 : 0.15,
				h < t.h ? f.z1 * t.k * 0.8 + 0.4 : 0,
			);
			t.ridden = true;
		} else if (how === "through") {
			const c =
				opens(t.noun) === "door" ? t.body.path(t.state, "through") : null;
			t.tearAt = this.clock + 0.55;
			if (u0 < start + 1) {
				t.u = start + 1 + t.front;
			}
			t.offT = opens(t.noun) === "splits" || c ? 0 : f.z1 * t.k * 0.35;
			// a thing with a door turns to face him, and he goes in at the front and
			// out at the back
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
			t.offT =
				f.z1 * t.k + (way.with.includes("bite") ? 0.75 : 1.0) + this.reach(t);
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
	/**
	 * Right over the top of something the road has to cross: the bridge, and the
	 * hill, which three stretches of road are laid along.
	 */
	private across(t: Thing, start: number) {
		const f = this.size(t);
		const c = t.body.path(t.state, "over") as {
			points?: THREE.Vector3[];
		} | null;
		const pts =
			c?.points?.map(
				(p) => [p.x * t.showT, p.y * t.showT] as [number, number],
			) ?? f.ridge.map(([x, y]) => [x * t.k, y * t.k] as [number, number]);
		if (isHill(t.body)) {
			/* down over the root of its tail, and not into it */
			const s = t.body.drawn * t.showT;
			while (pts[pts.length - 1][0] > 15.6 * s) {
				pts.pop();
			}
			pts.push(
				[16.5 * s, 2.7 * s],
				[18.6 * s, 2.3 * s],
				[20.4 * s, 1.5 * s],
				[22.4 * s, 0],
			);
		}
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
		const tr = this.track;
		const u0 = t.u + a;
		const L = z - a;
		const y0 = tr.land(u0, V3).y;
		const y1 = tr.land(u0 + L, V3).y;
		const slope = isHill(t.body) ? Math.atan((y1 - y0) / L) : 0;
		const on = (x: number) => {
			const q = clamp(x, 0, 1) * n;
			const i = Math.min(n - 1, Math.floor(q));
			return lerp(h[i], h[i + 1], q - i);
		};
		const chord = (u: number) =>
			slope ? y0 + ((u - u0) / L) * (y1 - y0) - tr.land(u, V3).y : 0;
		t.lies = slope ? { slope, mid: chord(t.u) } : undefined;
		const si = Math.sin(slope);
		const co = Math.cos(slope);
		/* it lies along the land, and the road over it with it */
		const lies = (x: number) => {
			if (x >= 1) {
				return 0;
			}
			const y = on(slope ? x + (on(x) * t.ease * si) / L : x);
			return (
				((y > 0.05 ? y + deep * Math.min(1, y) : y) * t.ease +
					(t.plate ?? 0) * Math.min(1, Math.max(0, y))) /
					co +
				chord(u0 + x * L)
			);
		};
		/*
		 * It was laid over a hill asleep. Awake it is three times as high and no
		 * longer, and its far side a wall that nobody can read on: then the road
		 * comes down past its end, no steeper than STEEP
		 */
		const more = isHill(t.body) ? 18 : 0;
		const all = L + more;
		t.swell = tr.swell(u0, all, {
			lift: (q) => {
				const d = q * all;
				let y = lies(d / L);
				if (more && t.ease > 1.02 && d > L * 0.4) {
					const fall = lerp(6, STEEP, clamp((t.ease - 1) / 0.5, 0, 1));
					for (let i = 16; i <= 40; i++) {
						const c = (i / 40) * L;
						if (c >= d) {
							break;
						}
						y = Math.max(y, lies(i / 40) - (d - c) * fall);
					}
				}
				return y;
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
	/**
	 * The road goes up the hill as soon as something has been said of it, and
	 * stays up there until I leave.
	 */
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
	/**
	 * It is not a hill. Everything on it shakes, it opens its eyes, and the
	 * camera stands back far enough to see what I have been standing on.
	 */
	private wakeHill(t: Thing) {
		t.awake = true;
		t.state = { ...t.state, noise: Math.max(0, t.state.noise) };
		t.body.set(t.state);
		t.body.act("wake");
		this.reveal = this.clock + (isHill(t.body) ? 4.6 : 3);
		const beat = (after: number, n: number) =>
			this.later.push({
				at: this.clock + after,
				do: () => {
					this.director.knock(n);
					this.quake(this.at.x, this.at.z, 0.5 * n);
					for (const k of [-0.7, -0.2, 0.3]) {
						this.track.beside(t.u + t.front * k, -3.5, V1);
						V1.y = t.y + 0.4;
						this.bits.ring(V1, 2.5, LOOK.effects.turf, 12);
					}
					if (isHill(t.body)) {
						for (let k = 0; k < 7; k++) {
							this.track.beside(
								t.u - t.front * (0.85 - k * 0.24),
								-t.front * 0.44,
								V1,
							);
							this.dust.stamp(V1.x, t.y + 0.1, V1.z, 1.5 + n, 4, 0, false);
						}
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
	/** 0 to 1: everything holds its breath. The light goes down by this. */
	still = 0;
	/** The line the editor draws. */
	readonly red = new Strike();
	/** The last word that came true: he holds it up. */
	private lastWord = "";
	/**
	 * For the last page the end is in front: it comes over my head and lands in
	 * the road.
	 */
	private leap(t: Thing, here = false) {
		/*
		 * from behind him over his head; or, if it is out in front already, from
		 * there. Something of that weight is in the air the longer the further it
		 * goes
		 */
		const from = (here ? t.body.root : this.end.root).position.clone();
		t.leapt = this.clock;
		t.from = from;
		const stand = this.track.beside(t.u, t.offT, V3);
		t.leaps = clamp(
			Math.hypot(stand.x - from.x, stand.y - from.y, stand.z - from.z) / 22,
			0.95,
			3.2,
		);
		this.bits.burst(from, LOOK.effects.soot, 22, 1);
		this.later.push({
			at: this.clock + t.leaps,
			do: () => {
				this.director.knock(1);
				this.quake(t.x, t.z, 0.4);
				this.bits.ring(V1.set(t.x, t.y, t.z), t.hw, LOOK.effects.ash, 30);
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
			if (isBridge(t.body)) {
				t.cut.yaw = this.track.heading(t.u);
				t.cut.y = V2.y - 15;
			}
		}
		const w = Math.max(9, t.hw * 2 + 3);
		this.country.disturb(V2.x - w, V2.x + w);
	}
	/**
	 * Bring every body into line with what is true, each at its own moment in the
	 * chain.
	 */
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
			this.bits.burst(at, LOOK.effects.paper, 12, 0.8);
			return;
		}
		const p = at.clone();
		this.later.push({
			at: this.clock + 0.16,
			do: () => {
				this.director.knock(0.9);
				this.quake(p.x, p.z, 0.36);
				this.bits.ring(p, wide * 0.9, LOOK.effects.dust, 34);
			},
		});
	}
	private endState: State = { ...NATURAL.me };
	private meState: State = { ...NATURAL.me };
	/** Growing pushes a thing away from the rider, never into him. */
	/**
	 * The road lies over it already: it stays where it is, or the road would lie
	 * over nothing.
	 */
	private laidOver(t: Thing) {
		return (!!t.swell && isHill(t.body)) || this.kneels(t);
	}
	/**
	 * He is up, and I am not past him: he stays where he kneels, whatever is
	 * being written.
	 */
	private kneels(t: Thing) {
		return (
			isEditor(t.body) &&
			t.awake &&
			!t.gone &&
			this.track.uAt(this.rideS.x) < t.u + t.back + 1.5
		);
	}
	private settle(t: Thing) {
		if (t.way || t.fixed || t.far || this.laidOver(t)) {
			return;
		}
		const g = this.gap;
		const near =
			g && g.bodies.includes(t)
				? this.track.uAt(this.laidS) + 0.5
				: t.u - t.front;
		t.u = Math.max(t.u, near + t.front);
		t.offT = this.aside(t);
	}
	/**
	 * It leaves the world, in a moment: until then it is still there, and still
	 * changes.
	 */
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
		this.pressed = ch;
		this.take(this.brain.key(ch));
	}
	private pressed = "";
	private take(hs: News[]) {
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
		this.linked.clear();
		this.chainEnds = 0;
		for (const h of hs) {
			switch (h.kind) {
				case "key":
					keyed = true;
					this.rider.tap?.(h.good, this.pressed, h.streak);
					if (h.good) {
						this.lamp.key();
						if (this.hop < 0.02 && !this.rider.tap) {
							this.hopV = 1.5;
						}
					} else {
						this.lamp.key(false);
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
					this.comes(h.id, this.country.lit);
					this.sinceS = this.pos;
					this.hereAt = this.clock;
					break;
				case "hurt":
					this.director.knock(1);
					this.wobble = 1;
					this.look(["end"], 2.4);
					break;
				case "did":
					this.didIt(h.move, h.what, h.k);
					break;
				case "struck":
					this.struck(h.line, h.at, true);
					break;
				case "shown":
					this.struck(h.line, h.at, false);
					break;
				case "passed":
					this.brushed(h.line, h.col, h.lane, h.gain);
					break;
				case "quirk":
					if (h.what === "tip" && h.lane !== undefined) {
						this.tipped(h.lane);
					}
					break;
				case "over":
					this.over = h.won ? "won" : "lost";
					this.lamp.flavours.over(h.won);
					this.overAt = this.clock;
					if (h.won) {
						this.gotAway();
					} else {
						this.end.act("win");
						this.rider.act("notice");
					}
					break;
			}
			if (heard(h)) {
				this.hear(h);
			}
		}
		this.worn(was, told, delays);
		this.become(delays, told);
		this.chainEnds = last ? this.clock + last + 1.1 : 0;
		const held = this.shown;
		if (keyed || was.over !== this.view.over) {
			this.lay();
			this.mark();
		}
		if (last && this.linked.size) {
			if (this.shown === held) {
				this.shown = { on: [...this.linked], until: this.chainEnds };
			}
			for (const x of this.linked) {
				if (x !== "end" && x.stay) {
					x.stay = this.shown;
				}
			}
		}
	}
	/**
	 * He got away. It stops where it is, sits up and waves him off, his hat comes
	 * back, and it gets light.
	 */
	/**
	 * Something is here for the first time. No page of text says so: a thin ring
	 * goes round the first letter of it, three times, slowly, and that is all.
	 */
	private marks: { id: string; line: number; at: number }[] = [];
	private loop: THREE.Mesh | null = null;
	/** What the player has set. */
	set: Seen = read();
	/** Told which level of detail is wanted; `auto` measures again. */
	detail: (q: Seen["quality"]) => void = () => {};
	/**
	 * Set, or set again, at any moment; also while the ride stands still, and
	 * then it is seen at once.
	 */
	options(o: Some<Options>) {
		const was = this.set;
		const now = (this.set = read(
			o,
			typeof matchMedia !== "undefined" &&
				matchMedia("(prefers-reduced-motion: reduce)").matches,
		));
		const d = this.director;
		const u = this.road.uniforms;
		if (now.quality !== was.quality) {
			this.detail(now.quality);
		}
		(this.o as { calm?: boolean }).calm = now.calm;
		QUIET.value = now.calm ? 1 : 0;
		d.swing = now.calm ? 0 : 1;
		d.shake = now.shake;
		d.words = now.size;
		this.stroke.mesh.scale.setScalar(now.lines ? 1 : 0);
		if (!now.hints) {
			this.marks.length = 0;
		}
		const m = MARKS[now.mark];
		u.uHot.value.setHex(now.mark === "orange" ? LOOK.letters.hot : m.next);
		u.uEither.value.setHex(m.either);
		u.uPlain.value = now.plain ? 1 : 0;
		this.road.made(now.blocks, now.face);
		C1.setHex(m.next);
		CLOTH.value.set(C1.r, C1.g, C1.b, now.mark === "orange" ? 0 : 1);
		if (this.brain && (now.size !== was.size || now.calm !== was.calm)) {
			/* the camera goes there now, and nothing else moves */
			for (let i = 0; i < 150; i++) {
				d.update(this.shots.next(), 1 / 60, this.camera.aspect);
			}
			this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();
			this.country.eye(this.camera.position);
			this.country.cull(this.camera);
			this.unseen();
		}
		if (this.strips.length) {
			this.offer(this.path[this.pos]);
		}
	}
	/**
	 * From one place into the next, through something (`passage.ts`). A place
	 * with doors is come to by its doors, so there it waits until he is under
	 * them.
	 */
	readonly passage = new Passage();
	private under = "";
	/** For pictures: one place, whatever the ride says. */
	only = "";
	private comes(id: string, from: string) {
		if (this.only) {
			return;
		}
		if (id === from) {
			this.country.arrive(id);
			return;
		}
		this.country.inside = false;
		if (this.country.gate && PLACES[id]?.hall) {
			this.country.arrive(id);
			this.under = id;
			return;
		}
		this.through(id);
	}
	private through(id: string) {
		this.under = "";
		this.country.rush = 40;
		this.passage.go(id, !!this.o.calm, () => {
			this.country.settle(id);
			this.lamp.flavours.snap();
			this.paint(1, id);
			this.country.rush = 160;
		});
	}
	/**
	 * Room in the picture for the name of a place: he is through, and there is no
	 * word to choose just now.
	 */
	get quiet() {
		return (
			!this.passage.on &&
			!this.under &&
			!(this.gap && this.gap.s0 - this.shownS < 7) &&
			!this.lanesNow() &&
			!this.guides.length
		);
	}
	private passes(dt: number) {
		if (this.under) {
			const g = this.country.gate;
			if (!g || Math.abs(g.x - this.at.x) < 7) {
				this.through(this.under);
			}
		}
		if (!this.passage.on) {
			this.country.rush = 16;
			return;
		}
		this.passage.update(dt, this.camera.aspect);
	}
	idea(id: string, line: number) {
		if (
			this.set.hints &&
			!id.startsWith("place:") &&
			!id.startsWith("lesson:") &&
			!id.startsWith("scene:") &&
			this.marks.length < 3
		) {
			this.marks.push({ id, line, at: 0 });
		}
	}
	private marking() {
		const m = this.marks[0];
		if (!m) {
			if (this.loop) {
				this.loop.visible = false;
			}
			return;
		}
		if (!this.loop) {
			this.loop = new THREE.Mesh(
				new THREE.RingGeometry(0.88, 1, 56),
				new THREE.MeshBasicMaterial({
					color: 0xffcf73,
					transparent: true,
					depthTest: false,
					depthWrite: false,
					fog: false,
				}),
			);
			this.loop.renderOrder = 8;
			this.scene.add(this.loop);
		}
		const st = this.strips.find((x) => x.n === m.line);
		const cell = m.id.startsWith("cell:") ? m.id.slice(5) : "";
		let l: Let | undefined;
		if (st && !/^(say|move|word)/.test(m.id)) {
			for (const b of st.all()) {
				if (
					!b.gone &&
					b.lets.length &&
					(cell ? b.cell.kind === cell : b.lane !== st.mine[b.col]) &&
					b.s1 > this.shownS
				) {
					l = b.lets[0];
					break;
				}
			}
		}
		if (!l) {
			l = this.gap?.lanes[0]?.lets[0];
		}
		if (!l) {
			if (m.at && this.clock - m.at > 1) {
				this.marks.shift();
			}
			this.loop.visible = false;
			return;
		}
		if (!m.at) {
			V1.copy(this.face(l)).project(this.camera);
			if (Math.abs(V1.x) > 0.9 || Math.abs(V1.y) > 0.9 || V1.z > 1) {
				this.loop.visible = false;
				return;
			}
			m.at = this.clock;
		}
		const t = this.clock - m.at;
		if (t > 5.4) {
			this.marks.shift();
			return;
		}
		const q = (t / 1.8) % 1;
		this.loop.visible = true;
		this.loop.position.copy(this.face(l));
		this.loop.quaternion.copy(this.camera.quaternion);
		this.loop.scale.setScalar(0.62 + 0.5 * (1 - (1 - q) ** 2));
		(this.loop.material as THREE.MeshBasicMaterial).opacity =
			0.85 * (1 - q) * Math.min(1, q * 8);
	}
	finale: Finale | null = null;
	private gotAway() {
		this.rider.act("cheer");
		this.director.knock(0.4);
		this.country.dawn();
		if (this.view.place === "last") {
			this.finale = new Finale(this);
		}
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
					[
						LOOK.effects.spark,
						LOOK.effects.paper,
						LOOK.effects.accent,
						LOOK.effects.gold,
					][i % 4],
					12,
					1,
					i % 4 === 0,
				);
			});
		}
	}
	// ---- a word and what comes of it, one thing after another so that each can
	// be seen to cause the next
	/** Whoever the word just said was said about. */
	private first: Thing | null = null;
	private middle(t: Thing) {
		return new THREE.Vector3(t.x, t.y + t.h * 0.55, t.z);
	}
	private get chest() {
		const p = this.hero.position;
		return new THREE.Vector3(p.x, p.y + 1, p.z);
	}
	/**
	 * A line through the whole word, and then it is not a word any more: its
	 * letters come loose one after the other, from the end he began at.
	 */
	private strikeOut(p: Piece) {
		this.later.push({
			at: this.clock + 0.5,
			do: () => {
				const l = this.path.filter(
					(x) => x.piece === p && x.id >= 0 && x.ch !== " ",
				);
				if (!l.length) {
					return;
				}
				const a = this.where(l[0], V1).clone();
				const b = this.where(l[l.length - 1], V1).clone();
				this.red.go(b, a, 1.0);
				this.red.lie(
					this.phys.ground.height((a.x + b.x) / 2, (a.z + b.z) / 2 + 1.9),
				);
				this.director.knock(0.7);
				l.reverse().forEach((x, i) =>
					this.later.push({
						at: this.clock + 0.42 + i * 0.07,
						do: () =>
							this.shed(
								x,
								1.5 + this.phys.rnd01(),
								1.6,
								(this.phys.rnd01() - 0.5) * 3,
							),
					}),
				);
			},
		});
	}
	private said(
		h: Extract<Happening, { kind: "said" }>,
		told: Map<string, keyof State>,
	) {
		if (h.word && !this.gap?.piece.undone) {
			this.lastWord = h.word;
		}
		const g = this.gap;
		if (g?.piece.undone) {
			const e = this.find(h.of);
			e?.body.act("strain");
			if (isEditor(e?.body)) {
				/*
				 * he does not take a letter that has still to be typed: he waits until
				 * the word is whole, and then it is his
				 */
				const p = g.piece;
				const until = this.clock + 9;
				const typed = () => {
					for (let i = this.path.length - 1; i >= 0; i--) {
						if (this.path[i].piece === p) {
							return i < this.pos;
						}
					}
					return false;
				};
				const wait = () => {
					if (!typed() && this.clock < until) {
						this.later.push({ at: this.clock + 0.05, do: wait });
						return;
					}
					if (isEditor(e.body)) {
						e.body.strikes(h.word);
					}
					this.strikeOut(p);
					this.later.push({
						at: this.clock + 0.75,
						do: () => {
							for (const l of this.path) {
								if (l.piece === p) {
									this.show(l, "missed");
								}
							}
							e.body.act("met");
						},
					});
				};
				wait();
				return;
			}
			const at = this.clock + 0.75;
			this.later.push({
				at,
				do: () => {
					for (const l of this.path) {
						if (l.piece === g.piece) {
							this.show(l, "missed");
							if (l.i % 2 === 0) {
								this.bits.burst(this.where(l, V1), LOOK.effects.struck, 2, 0.5);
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
		if (h.axis && !first && (t || h.of === "end")) {
			this.lamp.said(h.axis, h.dir, t ?? "end");
		}
		if (t && h.axis === "size" && h.dir > 0) {
			const o = t;
			this.later.push({
				at: this.clock + 0.55,
				do: () => this.country.hall?.shake(o.x, o.z, 1),
			});
		}
		// true of it at once, whatever happens to it next: a paper goose is paper
		// before it burns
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
			this.puff(t, HUE[`${h.axis}${h.dir}`] ?? LOOK.effects.paper, 16);
		}
		// said of one and true of another as well: the word goes over to it. In the
		// mirror it is another word that arrives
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
	/**
	 * Whoever it happens to is fetched into the picture, if he was waiting far up
	 * the road where nobody has seen him yet. He goes back once it has been seen.
	 */
	private gather(all: Thing[]) {
		const u = this.track.uAt(this.shownS);
		let at = u + 7;
		for (const t of all) {
			if (
				t.u - u < 19 ||
				t.way ||
				t.met ||
				t.gone ||
				t.far ||
				t.rides ||
				flat(t.noun) ||
				t.noun === "hill" ||
				t.noun === "bridge"
			) {
				continue;
			}
			t.u = at + t.front;
			at = t.u + t.back + 0.8;
			t.off = t.offT = this.aside(t);
			this.stand(t);
			t.x = V2.x;
			t.y = V2.y;
			t.z = V2.z;
			this.touchRoom(t);
			t.stay = { on: [t], until: 0 };
		}
	}
	/**
	 * Everybody the last word reached, and when the last of it will have been
	 * seen.
	 */
	private linked = new Set<Thing | "end">();
	private chainEnds = 0;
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
		for (const x of all) {
			this.linked.add(x);
		}
		this.gather(all);
		if (h.a === "end" || h.b === "end") {
			this.linked.add("end");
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
				if (what === "shatter") {
					/* what was ice goes to pieces, and they have weight */
					const it = b ?? a;
					if (it) {
						this.phys.shards(
							it.x,
							it.y + 0.3,
							it.z,
							it.hw * 1.5,
							Math.max(1, it.h * 0.8),
							Math.max(0.8, it.hw * 0.8),
							Math.min(24, 8 + Math.round(it.h * 3)),
						);
					}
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
			this.bits.burst(this.at, LOOK.effects.accent, 14 * k, 0.8);
		}
		if (w.has("ring")) {
			this.director.knock(0.3);
		}
		if (w.has("tooth")) {
			this.bits.burst(this.chest, LOOK.effects.spark, 16, 0.8, true);
			this.director.knock(0.3);
		}
		if (w.has("singe")) {
			this.bits.arc(at, this.chest, HUE.catch, 14, 0.3, true);
			this.wobble = 0.8;
			this.rider.act("notice");
		}
		if (w.has("warm")) {
			this.bits.arc(at, this.chest, LOOK.effects.warmth, 10, 0.4, true);
		}
		if (w.has("share")) {
			this.bits.arc(this.chest, at, LOOK.effects.help, 14, 0.4);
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
	/**
	 * A thing has eaten the end: the biggest moment there is. It goes down in
	 * one, there is a silence, and it comes back up with nothing on.
	 */
	private feast(t: Thing) {
		t.hurt = true;
		this.eatenEnd = { t, at: this.clock };
		t.gone = "feast";
		t.goneAt = this.clock + 9;
		t.body.act("eat");
		this.end.act("stagger");
		this.director.knock(1);
		this.quake(t.x, t.z, 0.4);
		this.look([t, "end"], 3.2);
		this.bits.ring(V1.set(t.x, t.y, t.z), t.hw, LOOK.effects.dust, 34);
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
					this.bits.burst(this.middle(t), LOOK.effects.paper, 24, 1.2);
				},
			},
			{
				at: this.clock + 2.3,
				do: () => {
					this.eatenEnd = null;
					this.end.act("stagger");
					this.bits.burst(this.end.root.position, LOOK.effects.soot, 26, 1.1);
					this.director.knock(0.6);
					t.body.act("leave");
					t.goneAt = this.clock;
				},
			},
		);
	}
	eatenEnd: { t: Thing; at: number } | null = null;
	private puff(t: Thing, colour: number, n: number) {
		V1.set(t.x, t.y + t.h * 0.55, t.z);
		this.bits.burst(V1, colour, n, 0.9);
	}
	/**
	 * A wrong key: the letter takes the blow, the rider stumbles, and the end
	 * gets a hand further on. Nothing stops.
	 */
	private slipUp() {
		const l = this.path[this.pos];
		const row = l ? [l] : (this.gap?.lanes.map((x) => x.lets[0]) ?? []);
		this.rider.stumble?.();
		for (const q of row) {
			q.slipped = this.clock;
			this.road.set(q.id, { state: "ahead" });
			this.road.set(q.id, { state: "missed", still: true });
			q.state = "missed";
		}
		this.wobble = 1;
		this.director.knock(0.3);
		if (row[0]) {
			this.where(row[0], V1);
			this.bits.rubble(V1, LOOK.effects.eaten, 3, 0.4, 0.7);
		}
	}
	private along: Along = (s, out) => {
		const p = this.track.at(s, S1);
		out.copy(p.pos);
		/* it comes by the lane I took */
		if (this.strips.length || this.trips.length) {
			let up = 0;
			let away = 0;
			for (const d of [-1.2, -0.5, 0, 0.5, 1.2]) {
				const l = this.path[this.letAt(s + d)];
				if (l && l.lane < 0) {
					up +=
						(l.up +
							l.lift +
							(l.level === undefined
								? 0
								: this.track.at(l.level, S3).pos.y -
									this.track.at(l.s, S3).pos.y)) /
						5;
					away += l.side / 5;
				}
			}
			out.y += up;
			out.x -= Math.sin(p.heading) * away;
			out.z -= Math.cos(p.heading) * away;
		}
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
	/**
	 * How he is getting along here: what the thing he is passing makes him do.
	 */
	private gait(v: number, bank: number) {
		const m = this.rider;
		const u = this.track.uAt(this.shownS);
		const t = this.things.find(
			(x) => x.way && !x.gone && u > x.u - x.hw - 1.5 && u < x.u + x.hw + 1.5,
		);
		const how = t?.way?.how;
		if (t) {
			m.touched = t.noun;
		}
		m.speed = v / BIG;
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
	private slam(s: number, hand: THREE.Vector3) {
		this.act("end", "hand", clamp(1 - (this.shownS - s) / 34, 0.2, 1), hand);
		this.gripped(s, hand);
		const d = this.shownS - s;
		if (d < 24) {
			this.director.knock(0.55 * (1 - d / 24));
		}
		this.thump = 1;
		this.track.at(s, S1);
		const p = V4.copy(S1.pos);
		if (d < 34) {
			this.bits.rubble(p, LOOK.effects.eaten, 9, 0.75, 1.5);
			this.dust.stamp(p.x, p.y - 0.2, p.z - 0.9, 1.5, 9, 0);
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
			if (l.state === "missed") {
				this.road.set(l.id, { still: false });
			}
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
		if (this.strips.length) {
			this.offer(n);
		}
		{
			const x = n?.ch === " " ? path[p + 1] : undefined;
			if (x !== this.after) {
				/*
				 * between two words that hang by themselves there is only air: the
				 * space to be typed stands at the end of the one before
				 */
				if (this.bar) {
					this.road.remove(this.bar.id);
					this.bar = null;
				}
				const last = path[p - 1];
				if (x && n.id < 0 && last && last.id >= 0) {
					const w = blockWidth(" ");
					const l: Let = {
						...last,
						ch: " ",
						w,
						s: last.s + (last.w + w) / 2,
						sT: last.sT + (last.w + w) / 2,
						state: "next",
						tone: "road",
						solid: false,
						mute: false,
					};
					l.id = this.road.add({ ...this.letter(l), state: "next" });
					this.bar = l;
				}
				if (this.after) {
					this.road.set(this.after.id, { soon: false });
				}
				this.after = x;
				if (x) {
					this.road.set(x.id, { soon: true });
				}
			}
		}
	}
	private after: Let | undefined;
	private bar: Let | null = null;
	private show(l: Let, state: Letter["state"], tone = l.tone) {
		/* the first letter of each of several: either will do */
		const either =
			state === "next" && l.i === 0 && (l.lane >= 0 || tone === "near");
		if (l.state === state && l.tone === tone) {
			return;
		}
		l.state = state;
		l.tone = tone;
		this.road.set(l.id, { state, tone, either, still: false });
	}

	// ---- weight
	/**
	 * The rider and the end as they are really made, for what only they can do.
	 */

	/** Whoever goes on air has it to be asked about. */
	private get cushion() {
		return (this.rider as { hover?: Hover }).hover ?? null;
	}
	private get ender() {
		return this.end instanceof End ? this.end : null;
	}
	private dents: { d: THREE.Vector4; to: number; v: number }[] = [];
	private dented = 0;
	private moved = false;
	private shedAt = 0;
	private stringed = "";
	private hard = new Map<string, Hard>();
	private *everyLet() {
		yield* this.path;
		for (const l of this.gap?.lanes ?? []) {
			yield* l.lets;
		}
		yield* this.gap?.after ?? [];
		for (const l of this.fork?.lanes ?? []) {
			yield* l.lets;
		}
		yield* this.others();
	}
	/** Join the parts: who treads on what, who hears about it. Once. */
	private weighty() {
		const { phys, bits } = this;
		const c = phys.chips;
		this.country.changed = (a, b) => phys.ground.stale(a, b);
		bits.rubble = (at, colour, n, power, size) =>
			c
				.colour(colour)
				.spray(at.x, at.y, at.z, n, 5.5 * power, 0.1 * size, 1, 0, -0.35);
		bits.ring = (at, r, colour, n = 30) => {
			c.colour(colour);
			for (let k = 0; k < n; k++) {
				const a = (k / n) * Math.PI * 2;
				c.spray(
					at.x + Math.cos(a) * r,
					at.y + 0.1,
					at.z + Math.sin(a) * r * 0.8,
					1,
					4.5,
					0.13,
					0.7,
					Math.cos(a) * 0.8,
					Math.sin(a) * 0.8,
					0.3,
				);
			}
		};
		const burst = bits.burst.bind(bits);
		bits.burst = (at, colour, n = 14, power = 1, glows = false) => {
			if (glows) {
				burst(at, colour, n, power, true);
			} else {
				c.colour(colour).spray(at.x, at.y, at.z, n, 4.6 * power, 0.11);
			}
		};
		phys.deck.landed = (i, v) => {
			const l = this.path[i];
			if (!l || i % 3 || v < 3) {
				return;
			}
			this.where(l, V5);
			c.colour(0x9a9c98).spray(V5.x, V5.y - 0.3, V5.z, 2, 2.2, 0.07);
			if (i % 6 === 0) {
				this.dust.stamp(V5.x, V5.y - 1.0, V5.z - 0.8, 0.55, 5, 0);
			}
		};
		phys.paper.guard = (x, z) => this.country.lie.near(x, z).away;
		phys.clean = (x, z) => {
			const h = this.hero.position;
			return x > h.x - 4 && z > h.z - 0.9 && z < h.z + 14;
		};
		phys.thud = (x, _y, z, n) => {
			const d = Math.hypot(x - this.at.x, z - this.at.z);
			if (d < 16 && !this.o.calm) {
				this.director.knock(0.1 * n * (1 - d / 16));
			}
		};
		const e = this.ender;
		if (e) {
			e.letGo = (s) => {
				const i = this.letAt(s);
				for (let k = Math.max(0, i - 2); k <= i + 1; k++) {
					const l = this.path[k];
					if (l && k >= 0) {
						l.plank.vy += 1.5;
						/* what was pressed down comes up */
						l.crack = 1;
					}
				}
			};
		}
	}
	/** Which letter of the road is at s, or -1. */
	private letAt(s: number) {
		const p = this.path;
		if (!p.length || s < p[0].s - 1) {
			return -1;
		}
		let a = 0;
		let b = p.length - 1;
		while (b > a) {
			const m = (a + b + 1) >> 1;
			if (p[m].s - p[m].w / 2 <= s) {
				a = m;
			} else {
				b = m - 1;
			}
		}
		return a;
	}
	/** The walkway at s, with that slab as it is now: sunk, leaning. */
	private tread(s: number, side: number, out: THREE.Vector3) {
		const i = this.letAt(s);
		const l = this.path[i];
		if (!l) {
			this.track.at(s, S1);
			out.copy(S1.pos);
		} else {
			this.where(l, out);
			const d = s - l.s;
			const y = S1.stairs ? 0 : Math.tan(S1.pitch);
			const h = S1.heading;
			out.x += Math.cos(h) * d;
			out.z -= Math.sin(h) * d;
			out.y +=
				y * d + (l.plank.up && !l.slide ? 0 : clamp(l.plank.y, -0.8, 1.1));
		}
		const h = S1.heading;
		const v = RIDGE.z + side;
		out.x += Math.sin(h) * v;
		out.z += Math.cos(h) * v;
	}
	/**
	 * Something heavy comes down near the road: the slabs there go down with it,
	 * and it runs along to the others.
	 */
	private quake(x: number, z: number, n: number) {
		if (this.o.calm) {
			n *= 0.3;
		}
		let best = -1;
		let w = 1e9;
		for (let i = 0; i < this.path.length; i += 2) {
			const p = this.where(this.path[i], V6);
			const d = Math.hypot(p.x - x, p.z - z);
			if (d < w) {
				w = d;
				best = i;
			}
		}
		if (best < 0 || w > 30) {
			return;
		}
		const k = (n * 9) / (1 + w * 0.12);
		for (let i = -6; i <= 6; i++) {
			const p = this.path[best + i]?.plank;
			if (p && !p.up) {
				p.vy -= k * Math.exp((-i * i) / 14);
			}
		}
	}
	/**
	 * A word that stood over the road comes down into it, with its own weight.
	 */
	private comeDown(l: Let) {
		const p = l.plank;
		if (l.up > 0.05) {
			l.slide = [l.side, l.up];
			p.y = l.up + (p.up ? p.y : 0);
			p.vy = Math.min(p.vy, -1.5);
			p.up = true;
			p.fresh = false;
			p.wait = 0;
			l.up = 0;
			l.dirty = true;
		} else {
			p.fresh = false;
		}
	}
	/**
	 * The row above comes down on it and it is smashed: no letter left to read,
	 * only lumps, and they go out low, under the words.
	 */
	private crush(l: Let) {
		const p = this.where(l, V5);
		const h = S1.heading;
		const n = Math.sin(h);
		const c = Math.cos(h);
		const r = () => this.phys.rnd01() - 0.5;
		if (!(l.plank.wait > 0 && l.plank.fresh)) {
			if (l.ch !== " ") {
				for (let k = 0; k < 3; k++) {
					const o = 1.5 + k * 2.2 + 1.5 * r();
					/*
					 * away behind the road: on this side of it they would roll over the
					 * next letters
					 */
					this.phys.lump(
						"stone",
						p.x + r() * l.w * 0.5 - n * (0.7 + k * 0.5),
						p.y - 1.05 - k * 0.22,
						p.z - c * (0.7 + k * 0.5),
						-n * o + c * r() * 2,
						-2.6,
						-c * o - n * r() * 2,
						5,
					);
				}
			}
			this.phys.chips
				.colour(0xaeb1ad)
				.spray(
					p.x + n * 0.4,
					p.y - 0.7,
					p.z + c * 0.4,
					7,
					4.2,
					0.1,
					0.25,
					n * 0.7,
					c * 0.7,
				);
		}
		this.road.remove(l.id);
	}
	/**
	 * A slab comes loose. `out` is how fast towards the reader (or away), `up`
	 * and `roll` what they say, `along` with the road or against it.
	 */
	private shed(
		l: Let,
		out: number,
		up: number,
		roll: number,
		along = 0,
		left = 0,
	) {
		if (l.id < 0) {
			return;
		}
		const at = this.letter(l);
		const p = l.plank;
		const r = () => this.phys.rnd01() - 0.5;
		if (p.wait > 0 && p.fresh) {
			this.road.remove(l.id);
			return;
		}
		const h = at.yaw;
		const c = Math.cos(h);
		const n = Math.sin(h);
		this.road.set(l.id, {
			...at,
			state: l.state === "next" ? "done" : l.state,
			tone: l.lane >= 0 && !l.piece.text ? l.tone : "threat",
		});
		const y = at.y + (l.ch === " " ? -0.16 : 0) + p.y;
		const deep =
			left ||
			this.things.some(
				(t) => t.ridden && !t.gone && t.h > 1.1 && isWolf(t.body),
			)
				? 1.25
				: 1.45;
		this.phys.fall({
			id: l.id,
			w: l.w,
			x: at.x,
			y,
			z: at.z,
			yaw: h,
			pitch: at.pitch,
			lean: p.r,
			v: [n * out + c * along + r() * 0.5, up, c * out - n * along + r() * 0.5],
			w0: [c * roll + r() * 0.8, r() * 0.8, -n * roll + r() * 1.0],
			deep,
			crack: Math.max(0.6, l.crack),
		});
		this.country.ground;
		if (p.pier && l.lane < 0) {
			const g = this.phys.ground.height(at.x, at.z);
			for (let k = 0; k < 3; k++) {
				const yy = y - deep - 0.4 - k * 0.7;
				if (yy > g - 0.3) {
					this.phys.lump(
						"stone",
						at.x + r() * 0.3,
						yy,
						at.z - 0.5 + r() * 0.5,
						n * out * 0.5 + r(),
						0.2,
						c * out * 0.5 + r(),
						2,
						k,
					);
				}
			}
		}
	}
	/**
	 * A hand has come down on a letter: it cracks, bits come off the edge, and
	 * from now on it carries that weight.
	 */
	private gripped(s: number, hand: THREE.Vector3) {
		const i = this.letAt(s);
		if (i < 0 || this.shownS - s > 34) {
			return;
		}
		const { deck } = this.phys;
		this.track.at(s, S1);
		const h = S1.heading;
		const side = Math.sign(
			(hand.x - S1.pos.x) * Math.sin(h) + (hand.z - S1.pos.z) * Math.cos(h) ||
				1,
		);
		deck.knock(i, this.o.calm ? 0.9 : 2.6, side * 0.35);
		for (let k = -3; k <= 3; k++) {
			const l = this.path[i + k];
			if (l && l.s < this.shownS - 0.8) {
				l.crack = Math.max(l.crack, Math.abs(k) < 2 ? 1 : 0.55);
			}
		}
		const r = () => this.phys.rnd01();
		this.where(this.path[i], V5);
		/*
		 * right behind him they fly back the way he came: before him there are
		 * words
		 */
		const near = 3 * clamp((6 - this.shownS + s) / 3, 0, 1);
		for (let k = 0; k < 2; k++) {
			this.phys.lump(
				"stone",
				V5.x + (r() - 0.5) * 1.2 + Math.sin(h) * 0.5,
				V5.y - 0.9,
				V5.z + Math.cos(h) * 0.6,
				(r() - 0.5) * 2 + Math.sin(h) * 1.6 - near * Math.cos(h),
				1.2 + r() * 1.4,
				(r() - 0.2) * 1.5 + Math.cos(h) * 1.6 + near * Math.sin(h),
				7,
			);
		}
	}
	/** One frame of everything with weight. */
	private physics(dt: number) {
		const { phys, path } = this;
		const { deck } = phys;
		const back = this.track.swells.find((w) => w.held);
		if (back && !this.o.calm) {
			for (const l of path) {
				const p = l.plank;
				if (!p.fresh || p.rise || !p.up || p.y < 2.5) {
					continue;
				}
				const q = (this.track.uAt(l.s) - back.u0) / (back.u1 - back.u0);
				if (q > 0 && q < 1) {
					shoulder(p, 0.05 + 0.5 * Math.abs(q - 0.45));
				}
			}
		}
		deck.row.length = 0;
		deck.aside.length = 0;
		const last = Math.min(path.length, this.pos + 90);
		for (let i = 0; i < last; i++) {
			deck.row.push(path[i].plank);
		}
		for (let i = last; i < path.length; i++) {
			deck.aside.push(path[i].plank);
		}
		for (const l of this.gap?.lanes ?? []) {
			for (const t of l.lets) {
				deck.aside.push(t.plank);
			}
		}
		for (const t of this.gap?.after ?? []) {
			deck.aside.push(t.plank);
		}
		for (const l of this.fork?.lanes ?? []) {
			for (const t of l.lets) {
				deck.aside.push(t.plank);
			}
		}
		for (const t of this.others()) {
			deck.aside.push(t.plank);
		}
		const e = this.ender;
		const heavy = this.o.calm ? 9 : 17;
		if (e && this.end.root.visible && this.shownS - this.fallS < 34) {
			e.holds((s, side, share) => {
				const i = this.letAt(s);
				if (i >= 0) {
					deck.weigh(i, heavy * share * (this.end.scale / 2.5), side * 0.35);
				}
			});
			const q = this.solidOf("end", () =>
				prism(
					[
						[-0.55, -1.2],
						[0.55, -1.2],
						[1.2, -0.55],
						[1.2, 0.55],
						[0.55, 1.2],
						[-0.55, 1.2],
						[-1.2, 0.55],
						[-1.2, -0.55],
					].map(([a, b]) => [a * this.end.scale, b * this.end.scale]) as [
						number,
						number,
					][],
					-1.15 * this.end.scale,
					1.15 * this.end.scale,
				),
			);
			const p = this.end.root.position;
			q.go(p.x, p.y + 1.24 * this.end.scale, p.z, this.end.root.quaternion);
		}
		// what is left of the road, for what has fallen off it to lean on
		if (path.length && deck.torn) {
			const l = path[Math.min(path.length - 1, 3)];
			this.where(l, V5);
			const h = S1.heading;
			QF.setFromAxisAngle(UP, h);
			this.solidOf("road", () => box(3.0, 1.35, 0.95)).go(
				V5.x + Math.cos(h) * 0.3 - Math.sin(h) * 0.72,
				V5.y - 0.72,
				V5.z - Math.sin(h) * 0.3 - Math.cos(h) * 0.72,
				QF,
			);
		}
		for (const t of this.things) {
			if (isWolf(t.body) && !t.gone && t.body.drawn > 1.5) {
				const k = t.body.drawn;
				const half = SOLID_WOLF;
				if (Math.abs(t.body.root.position.x - this.end.root.position.x) < 40) {
					t.body.solids((i, x, y, z, q) => {
						const [w, hh, d] = half[i];
						const b = Math.round(k * 2) / 2;
						this.solidOf(`${t.born}:${i}:${b}`, () =>
							box(w * b, hh * b, d * b),
						).go(x, y - (i > 1 ? 0 : 0.15 * k), z, q);
					});
				}
			}
		}
		for (let i = 0; i < this.dents.length; i++) {
			const q = this.dents[i];
			q.v += ((q.to - q.d.w) * 420 - q.v * 26) * Math.min(dt, 0.02);
			q.d.w += q.v * Math.min(dt, 0.02);
			if (Math.abs(q.to - q.d.w) < 0.004 && Math.abs(q.v) < 0.02) {
				q.d.w = q.to;
				this.dents.splice(i--, 1);
			}
		}
		if (dt > 0 && !this.eatenMe) {
			/* what he weighs is on the slab he is over, on his feet or on air */
			const f = this.cushion;
			const i = this.letAt(this.shownS + (this.rider.o ?? 0));
			if (i >= 0) {
				deck.weigh(
					i,
					0.75 * Math.min(2.5, f ? f.lift : this.hop > 0.05 ? 0 : 1),
					f ? f.roll * -0.6 : 0,
				);
				if (f) {
					const p = this.hero.position;
					const h = S1.heading;
					wash(f, phys, "slab", null, dt * 60, {
						x: p.x,
						y: p.y,
						z: p.z,
						vx: this.rider.speed * Math.cos(h),
						vz: -this.rider.speed * Math.sin(h),
					});
				}
			}
		}
		const moving = this.track.swells.some((w) => w.held || w.k !== 1);
		if (moving || this.moved) {
			for (let i = this.pos; i < last; i++) {
				const l = path[i];
				if (l.id >= 0) {
					carried(l.plank, this.where(l, V5).y, dt);
				}
			}
			this.moved = moving;
		}
		const m = this.country.masts();
		const key = m.map((q) => q.x.toFixed(0)).join();
		if (key !== this.stringed) {
			this.stringed = key;
			phys.cables.string(m);
		}
		phys.birds.on = (this.view?.place ?? "field") === "field";
		phys.air.speed = 1.5 * this.country.wind;
		const h = this.hero.position;
		phys.update(dt, this.country.clockNow, h.x, h.y, h.z);
	}
	/**
	 * He and the letters that are next, or those of every word on offer, are what
	 * nothing loose may come before.
	 */
	private sighted() {
		const { sight } = this.phys;
		sight.look(this.camera);
		if (!this.over) {
			const h = this.hero.position;
			sight.keep(V5.set(h.x, h.y + 0.5, h.z), 0.6);
			sight.keep(V5.set(h.x, h.y + 1.8, h.z), 0.6);
			let n = 0;
			for (let i = this.pos; i < this.path.length && n < 7; i++) {
				const l = this.path[i];
				if (l.ch === " ") {
					continue;
				}
				n++;
				sight.keep(this.face(l), 0.4);
			}
			if (n < 7) {
				for (const g of this.gap?.lanes ?? []) {
					for (const l of g.lets) {
						if (l.ch !== " ") {
							sight.keep(this.face(l), 0.4);
						}
					}
				}
			}
		}
		this.phys.clear_();
	}
	private solidOf(id: string, hull: () => ReturnType<typeof box>) {
		let h = this.hard.get(id);
		if (!h) {
			const from = id.split(":").slice(0, 2).join(":");
			for (const [k, o] of this.hard) {
				if (k.includes(":") && k.startsWith(`${from}:`)) {
					o.off();
					this.hard.delete(k);
				}
			}
			h = this.phys.put(hull());
			this.hard.set(id, h);
		}
		return h;
	}

	// ---- each frame
	update(dt: number) {
		/* no time, nothing happens: speeds are distances divided by it */
		if (!(dt > 0)) {
			return;
		}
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
		this.beside(dt);
		tr.update(dt);
		this.country.hour = Math.min(1, (this.pos - this.sinceS) / 520);
		this.mark();
		this.turns(dt);
		this.letters(dt);
		this.ride(dt);
		this.lead_(dt);
		if (this.notes.length) {
			this.denote();
		}
		for (const t of [...this.things]) {
			this.tend(t, dt);
		}
		this.chase(dt);
		this.road.update(dt);
		this.bits.update(dt);
		this.weather(dt);
		this.fly.update(dt, this.director.yaw);
		this.red.update(dt);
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
		if (Math.abs(this.roll) > 1e-3) {
			this.camera.rotateZ(this.roll);
		}
		this.country.eye(this.camera.position);
		this.framing.update(dt);
		this.lamp.update(dt);
		this.carry();
		this.country.sun.follow(this.at.x, this.at.y, this.at.z);
		this.marking();
		this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();
		this.sighted();
		{
			const y = this.director.yaw;
			this.country.away = this.lamp.staging.inTheWay(
				this.camera.position,
				-Math.sin(y),
				-Math.cos(y),
				AIR_DATA[14],
			);
		}
		this.country.cull(this.camera);
		this.unseen();
		this.finale?.update(dt, this.camera);
		this.passes(dt);
		this.country.eye(this.camera.position);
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
		this.country.laid(this.track, u - 62, this.track.uAt(this.laidS) + 2.2);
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
	private paint(k: number, id = this.country.lit) {
		const c = placeOf(id).road;
		const { block, ink } = this.skin;
		C1.setHex(c.block);
		C2.setHex(c.ink);
		block.lerp(C1, k);
		ink.lerp(C2, k);
		EARTH.value.lerp(
			C1.setHex((LOOK.places[id] ?? LOOK.places.field).floor),
			k,
		);
		const u = this.road.uniforms;
		u.uBlock.value[0].copy(block);
		u.uBlock.value[4].copy(block);
		u.uInk.value[0].copy(ink);
	}
	/** Where a letter is now, as the shared `Letter`. */
	private letter(l: Let): Block {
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
		const pier = l.ch !== " " && l.i % 11 === 5;
		let post =
			l.post !== undefined
				? l.post
				: over
					? 1.35
					: l.lane >= 0 && l.up > 0.3
						? 1.5
						: pier
							? Math.max(6.5, p.y - ground + 9)
							: 1.9;
		if (l.ch === " " && !l.solid && !s.stairs) {
			p.y -= 0.12;
		}
		if ((!over && l.lane < 0) || (l.lane >= 0 && l.piece.text)) {
		} // high road stands on pillars, so what is under it can be seen
		return {
			ch: l.solid ? "n" : l.ch,
			blank: !!(l.solid || l.mute),
			...(l.tone === "far" || l.tone === "near" ? { scale: 0.86 } : {}),
			fuel: l.lane >= 0 ? fuelOf(l.piece.options?.[l.lane] ?? "") : 0,
			x: p.x,
			y: p.y,
			z: p.z,
			yaw: s.heading,
			pitch:
				s.stairs || l.level !== undefined
					? 0
					: l.ch === " "
						? s.pitch * (0.4 + 0.6 * ease3((Math.abs(s.pitch) - 0.2) / 0.3))
						: s.pitch + (l.rise ? Math.atan(l.rise) : 0),
			tilt: TILT,
			roll: 0,
			post,
			tone: l.tone,
			state: l.state,
		};
	}
	where(l: Let, out: THREE.Vector3) {
		const level = l.level === undefined ? 0 : this.track.at(l.level, S1).pos.y;
		const s = this.track.at(l.s, S1);
		let h = s.heading;
		out.copy(s.pos);
		if (l.twist && l.hub !== undefined) {
			const off = l.s - l.hub;
			const m = this.track.at(l.hub, S1);
			h = m.heading + l.twist;
			out.set(
				m.pos.x + Math.cos(h) * off,
				lerp(out.y, m.pos.y, Math.min(1, -l.twist)),
				m.pos.z - Math.sin(h) * off,
			);
			m.heading = h;
			m.pitch *= 1 - Math.min(1, -l.twist);
		}
		if (l.level !== undefined) {
			out.y = level;
		}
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
				(Math.abs(l.side) > 0.002 || Math.abs(l.up) > 0.002 || l.rise)
			) {
				if (l.rise) {
					l.rise = Math.abs(l.rise) < 0.004 ? 0 : damp(l.rise, 0, 9, dt);
				}
				if (l.slide) {
					l.side = l.plank.up
						? l.slide[0] * clamp(l.plank.y / l.slide[1], 0, 1)
						: 0;
					l.up = 0;
				} else {
					l.side = damp(l.side, 0, 11, dt);
					l.up = damp(l.up, 0, 11, dt);
				}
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
			const k = l.plank;
			const on = k.up || k.y !== 0 || k.r !== 0 || l.crack > 0;
			if (on || l.bent) {
				l.bent = on;
				road.flex(
					l.id,
					k.y,
					k.r,
					(k.wait > 0 && k.fresh) || !!l.mute,
					l.crack,
				); /* where nothing is to be read there is no road */
			}
		};
		// what the end has eaten falls away behind it
		{
			const line = Math.max(
				this.fallS - 6,
				Math.min(
					this.fallS + 0.4,
					this.ender ? this.ender.holding - 0.55 : this.fallS - 1.4,
				),
			);
			/* nothing falls from under a hand that holds: only once it has let go */
			while (
				path.length &&
				this.live &&
				path[0].s < line &&
				this.pos > 0 &&
				this.clock > this.shedAt
			) {
				const l = path.shift() as Let;
				this.pos--;
				this.shedAt =
					Math.max(this.shedAt, this.clock - 0.05) +
					(path[0]?.s < line - 5 ? 0 : 0.045);
				const r = this.phys.rnd01();
				this.phys.deck.torn = true;
				this.shed(l, 0.5 + 1.5 * r, l.plank.vy - 0.6, 0.5 + 0.9 * r, -0.9);
				if (path[0]) {
					path[0].plank.vy -= 1.3;
					path[0].plank.vr += 0.7 * (r - 0.3);
					path[0].crack = 1;
					if (path[1]) {
						path[1].plank.vy -= 0.6;
						path[1].crack = Math.max(path[1].crack, 0.7);
					}
				}
			}
		}
		for (const l of path) {
			move(l);
		}
		if (this.bar) {
			const { bar } = this;
			const last = path[this.pos - 1];
			if (last) {
				Object.assign(bar, {
					s: last.s + (last.w + bar.w) / 2,
					sT: last.sT + (last.w + bar.w) / 2,
					lift: last.lift,
					up: last.up,
					side: last.side,
					twist: last.twist,
					plank: last.plank,
					dirty: true,
					bent: true,
					crack: 0,
				});
				move(bar);
			}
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
		for (const l of this.others()) {
			move(l);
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
	/** Whoever has feet asks how high the road is under them. */
	private floored(r: Rider) {
		if ("roadAt" in r) {
			(
				r as unknown as { roadAt: (x: number, z: number) => number | null }
			).roadAt = (x, z) => this.roadUnder(x, z);
		}
	}
	/** Where he was a frame ago. */
	private stoodAt = new THREE.Vector3(1e6, 0, 0);
	private ride(dt: number) {
		const { track, path } = this;
		/*
		 * where the road stops and goes on somewhere else, he doesn't wait at the
		 * edge for the next key: he is over there when it is wanted
		 */
		const nx = path[this.pos];
		const last = path[Math.max(0, this.pos - 1)];
		const over =
			!!nx &&
			!!this.pos &&
			nx.lane < 0 &&
			nx.ch !== " " &&
			last.ch === " " &&
			nx.s - last.s > 1.9;
		const on = over ? nx : last;
		/*
		 * he waits for it at the very edge, on the slab of the space; who needs no
		 * ground has set out already
		 */
		const wide = this.pos ? path[this.pos + 1] : undefined;
		const edge =
			!!wide &&
			nx.lane < 0 &&
			nx.ch === " " &&
			nx.id >= 0 &&
			wide.s - nx.s > 1.9;
		let goal = this.pos
			? (over
					? nx.s - nx.w * 0.45
					: edge
						? nx.s +
							(kindOf(this.rider).goes === "hovers"
								? Math.min(1.7, (wide.s - nx.s) * 0.45)
								: nx.w * 0.2)
						: on.s + on.w * 0.2) -
				(this.pos >= path.length && this.gap ? 0.5 : 0)
			: -0.9;
		/* caught is caught: the road goes on in front of him, and he does not */
		if (this.over === "lost" && this.pos) {
			goal = Math.min(goal, (this.caughtS ??= this.shownS));
		} else {
			this.caughtS = null;
		}
		/* he stands back from the options, so that he hides none of them */
		this.rideS.step(goal, dt);
		this.shownS =
			goal - this.shownS > 1.7
				? this.shownS + Math.max((goal - this.shownS) * 11, 17) * dt
				: damp(this.shownS, goal, 15, dt);
		const sp = track.at(this.shownS, S2);
		const y0 = this.pos
			? on.up +
				on.lift +
				(on.plank.up && !on.slide ? 0 : clamp(on.plank.y, -0.6, 1.1))
			: 0;
		const px = this.at.x;
		const pz = this.at.z;
		const at = this.at;
		V1.copy(sp.pos);
		if (this.pos && on.level !== undefined) {
			V1.y = track.at(on.level, S3).pos.y;
		}
		/* a step up is taken before his foot is at it */
		if (nx && nx !== on && nx.lane < 0 && nx.s - this.shownS < 1.1) {
			const y =
				track.at(nx.level ?? nx.s, S3).pos.y +
				nx.up +
				nx.lift -
				(on.up + on.lift);
			if (y > V1.y + 0.25 && y < V1.y + 2.4) {
				V1.y = lerp(V1.y, y, clamp((1.1 - (nx.s - this.shownS)) / 0.55, 0, 1));
			}
		}
		V1.x -= Math.sin(sp.heading) * (this.pos ? on.side : 0);
		V1.z -= Math.cos(sp.heading) * (this.pos ? on.side : 0);
		at.x = damp(at.x, V1.x, 22, dt);
		at.z = damp(at.z, V1.z, 22, dt);
		at.y = damp(at.y, V1.y + y0, V1.y + y0 > at.y ? 32 : 26, dt);
		if (this.clock <= dt * 1.5) {
			at.copy(V1);
		}
		this.over_(dt, on, V1, y0, px, pz);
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
			clamp(sp.curve * v * 0.35, -0.25, 0.25) + 0,
			this.yaw,
			this.lean * 0.45,
		);
		if (sp.stairs) {
			h.position.y = Math.max(h.position.y, at.y);
		}
		const m = this.rider;
		{
			/*
			 * the slab he is on is not quite where it belongs, and he is on the slab
			 */
			const l = this.path[this.letAt(this.shownS + (m.o ?? 0))];
			const y = l && !l.plank.up && !l.slide ? clamp(l.plank.y, -0.8, 0.6) : 0;
			this.sag += (y - this.sag) * (1 - Math.exp(-28 * dt));
			h.position.y += this.sag;
		}
		if (m.upright) {
			h.position.y = at.y + this.sag;
			h.rotation.set(0, this.yaw, 0);
		}
		if (this.lead.y || this.lead.x) {
			h.position.add(this.lead);
			h.rotation.y += this.leadYaw;
		}
		if (m.upright) {
			m.room =
				this.pos >= path.length || (this.gap && this.gap.s0 - this.shownS < 2.2)
					? 0.05
					: 0.9;
		}
		if (m.threads) {
			m.threads.uniforms.uRes.value.set(
				this.tall * this.camera.aspect,
				this.tall,
			);
		}
		this.gait(v, clamp(sp.curve * v * 0.35, -0.25, 0.25));
		this.carriedBy(dt, v);
		{
			/*
			 * whatever asks him to be somewhere else, he goes there: nobody can go
			 * faster than this and be seen to go
			 */
			V1.copy(h.position).sub(this.stoodAt);
			const d = V1.length();
			const most = 27 * dt;
			if (d > most && d < 30) {
				h.position.copy(this.stoodAt).addScaledVector(V1, most / d);
			}
			this.stoodAt.copy(h.position);
		}
		const back = this.rider as Body & { back?: number };
		if (back.back !== undefined) {
			back.back = damp(back.back, clamp(this.near * 1.4 - 0.25, 0, 1), 5, dt);
		}
		(this.rider as Body & { slope?: number }).slope = sp.stairs
			? 0
			: sp.pitch - h.rotation.z;
		this.rider.update(dt);
		this.shine(dt, v);
		const o = (this.rider.o ?? 0) * BIG;
		this.doff(dt);
		if (this.over === "lost" && this.clock - this.overAt > 0.32) {
			this.eatenMe = true;
		}
		h.visible = !this.eatenMe;
		this.country.contacts.put(
			this.heroPatch,
			h.position.x + Math.cos(this.yaw) * o,
			at.y - 0.02,
			h.position.z - Math.sin(this.yaw) * o,
			this.eatenMe ? 0 : 0.42,
			0.3,
		);
	}
	/**
	 * What parts him from whatever is behind him: an edge of light and a stroke
	 * of it behind him, cold where the place is warm and warm where it is cold.
	 */
	private stroke = new Trail();
	private dread = 0;
	private glow = -1;
	private warm = 0;
	private shine(dt: number, v: number) {
		const { low } = this.country.light;
		const to =
			clamp((low.r - low.b) * 2.2 - 0.25, 0, 1) * (this.elsewhere ? 0.4 : 1);
		this.warm = this.clock < 0.1 ? to : damp(this.warm, to, 2, dt);
		const k = this.warm;
		const { colour } = this.stroke;
		colour.setRGB(lerp(1.0, 0.42, k), lerp(0.62, 0.82, k), lerp(0.22, 1.0, k));
		AIR[60].set(colour.r, colour.g, colour.b, 1);
		if (!this.stroke.mesh.parent) {
			this.scene.add(this.stroke.mesh);
		}
		const h = this.hero;
		V1.copy(h.position);
		V1.x -= Math.cos(this.yaw) * 0.45;
		V1.z += Math.sin(this.yaw) * 0.45;
		V1.y += 0.95 * BIG;
		{
			/*
			 * how near it is can be seen without looking for it: what trails behind
			 * him goes red from its end, and red light comes in along the road from
			 * behind, before it does
			 */
			const lead = this.shownS - this.fallS;
			const near = this.over || !this.live ? 0 : clamp((34 - lead) / 26, 0, 1);
			this.dread = damp(this.dread, near, 2.5, dt);
			this.stroke.eaten = this.dread;
			if (this.glow < 0) {
				this.glow = this.country.halos.take();
			}
			const p = this.track.at(Math.max(this.shownS - 11, this.fallS), S1).pos;
			const beat =
				0.86 +
				0.14 *
					Math.sin(this.clock * (2 + 3 * this.dread)) *
					(this.o.calm ? 0.2 : 1);
			this.country.halos.put(
				this.glow,
				p.x,
				p.y + 1.2,
				p.z,
				8 + 7 * this.dread,
				0xff1f3a,
				this.dread * 0.55 * beat,
			);
		}
		this.stroke.update(
			dt,
			V1,
			this.camera,
			v,
			this.o.calm ? 0.12 : 0.17,
			!this.eatenMe && this.hero.visible,
		);
	}
	/**
	 * His hat is his other life. The end takes it off him and wears it, and he
	 * gets it back if he gets away.
	 */
	private loose: THREE.Mesh;
	private crown: THREE.Object3D | null = null;
	private hatOn = new THREE.Matrix4();
	private hatBack = 0;
	/**
	 * The light the rider carries: a glow in the air, and one more lamp after
	 * those of the place (`flavours/`, slots 49 and 50 at the most). Called when
	 * the place has set its own.
	 */
	/**
	 * While somebody is still being chosen: the country, its weather and its
	 * light go on, and the road, the end and the ride wait. The middle of it is
	 * `x`, `y`, `z`.
	 */
	idle(dt: number, x: number, y: number, z: number) {
		this.clock += dt;
		this.hero.visible = this.end.root.visible = false;
		this.road.update(dt);
		this.bits.update(dt);
		this.weather(dt);
		this.fly.update(dt, this.director.yaw);
		this.red.update(dt);
		this.paint(1 - Math.exp(-dt * 1.4));
		this.country.update(dt, x, y, z);
		this.country.eye(this.camera.position);
		this.lamp.update(dt);
		this.country.sun.follow(x, y, z);
	}
	/**
	 * How far the rider still is from where he should be, while he comes over to
	 * the road.
	 */
	readonly lead = new THREE.Vector3();
	/** How he stands to the road, while he turns to it. */
	leadYaw = 0;
	get rider3() {
		return this.hero;
	}
	private carry() {
		const l = this.rider.lamp;
		const { halos } = this.country;
		if (this.lantern < 0) {
			this.lantern = halos.take();
		}
		if (!l || this.eatenMe || l.k < 0.01) {
			halos.put(this.lantern, 0, -99, 0, 0, 0, 0);
			return;
		}
		const many = AIR_DATA[128];
		const dark = AIR_DATA[95];
		halos.put(
			this.lantern,
			l.at.x,
			l.at.y,
			l.at.z,
			l.big * (1 + 0.5 * dark),
			C1.copy(l.hue).convertLinearToSRGB().getHex(THREE.LinearSRGBColorSpace),
			l.k * (0.3 + 0.1 * dark),
		);
		/*
		 * one more lamp is worked out for every point of the picture, a millisecond
		 * of it. Where it is not dark nobody would see that, and his patch and his
		 * halo have its colour anyway
		 */
		const need = many > 0 ? 1 : clamp((dark - 0.1) / 0.2, 0, 1);
		if (need <= 0) {
			return;
		}
		AIR[33 + many * 2].set(l.at.x, l.at.y, l.at.z, l.reach);
		AIR[34 + many * 2].set(
			l.hue.r,
			l.hue.g,
			l.hue.b,
			l.k * need * (0.75 + 0.5 * dark),
		);
		AIR_DATA[128] = many + 1;
	}
	private lantern = -1;
	/** Where on the end the thing it took sits. */
	private get perch() {
		const k = kindOf(this.rider).perch;
		return k
			? M3.compose(
					V4.set(...k.at),
					Q3.setFromEuler(new THREE.Euler(...k.turn)),
					V3.setScalar(k.big),
				)
			: HAT;
	}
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
			away.copy(this.crown.matrixWorld).multiply(this.perch);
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
	/**
	 * Whoever was still being made when the road got to him was a stand-in, and
	 * nothing here that asks who somebody is knew him: the road was laid over a
	 * hill as over anybody, and its tail lay before the words. Now that he is
	 * here he takes his own place, and the road is laid again as he wants it, if
	 * I am not on it yet.
	 */
	private himself(t: Thing) {
		const body = come(t.body);
		if (body === t.body) {
			return;
		}
		const r = body.root;
		const o = t.body.root;
		r.position.copy(o.position);
		r.quaternion.copy(o.quaternion);
		r.scale.copy(o.scale);
		r.visible = o.visible;
		o.removeFromParent();
		this.scene.add(r);
		t.body = body;
		this.heavy(t);
		if (isEditor(body)) {
			body.holds(this.lastWord);
		}
		if (t.awake) {
			body.act("wake");
		}
		if (isBridge(body)) {
			this.spans(t);
		}
		const old = t.swell;
		if (
			!old ||
			!(isHill(body) || isBridge(body)) ||
			this.track.uAt(this.shownS) > old.u0 - 1
		) {
			return;
		}
		const { lift } = old;
		this.across(t, -1e9);
		const now = t.swell as Swell;
		/* from one way of lying to the other, and no jump between them */
		old.lift = (x) => lift(x) * (1 - now.k);
	}
	/** There is no ground there at all, and a river a long way down. */
	private spans(t: Thing) {
		const { country } = this;
		country.rooms = country.rooms.filter(
			(q) => q !== t.room && !t.more.includes(q),
		);
		t.room = null;
		t.more = [];
		country.contacts.give(t.patch);
		t.patch = -1;
		t.cut = { x: t.x, z: t.z, yaw: t.yaw, half: 5.2, y: t.y - 15, ice: 0 };
		country.cuts.push(t.cut);
	}
	/**
	 * One body, one frame: where it stands, how big, and what is being done to
	 * it.
	 */
	private tend(t: Thing, dt: number) {
		this.himself(t);
		const { body } = t;
		const r = body.root;
		const c = this.clock;
		const u = this.track.uAt(this.shownS);
		t.show = damp(t.show, t.showT, 6, dt);
		if ((t.way || t.swell) && !t.met && u > t.u + t.hw + (t.way ? 0 : 1)) {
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
		if (t.swell && isHill(t.body)) {
			const e = t.body.carries(t.laidK, t.show);
			const p = damp(t.plate ?? 0, t.state.body > 0 ? 0.75 : 0, 3, dt);
			/* iron: its plates stand off the skin, and the words lie on them */
			if (
				Math.abs(t.ease - e) > 0.0015 ||
				Math.abs((t.plate ?? 0) - p) > 0.002
			) {
				t.plate = p;
				t.ease = e;
				this.track.touch(t.swell.u0);
			}
			if (u > t.u + t.back - 1) {
				t.body.depart();
			}
			this.still = t.body.hush;
		} else if (isEditor(t.body)) {
			this.still = t.gone ? 0 : t.body.hush;
			/* he gets up when there is somebody to see it */
			if (!t.awake && !t.gone && u > t.u - t.front - 30) {
				V1.set(t.x, t.y + 2, t.z).project(this.camera);
				if (V1.z < 1 && Math.abs(V1.x) < 0.94) {
					t.awake = true;
					t.body.act("wake");
				}
			}
		} else if (t.swell && Math.abs(t.ease - t.k / t.laidK) > 0.002) {
			t.ease = damp(t.ease, t.k / t.laidK, 5, dt);
			this.track.touch(t.swell.u0);
		}
		if (
			isBridge(t.body) &&
			t.met &&
			!t.gone &&
			!t.body.broken &&
			u > t.u + t.back + 0.8 &&
			(t.body.told > 1.7 || u > t.u + t.back + 13)
		) {
			t.body.lets();
			this.quake(t.x, t.z, 0.8);
			this.director.knock(0.6);
		}
		if (
			t.noun === "hill" &&
			t.swell &&
			!t.awake &&
			!t.gone &&
			u > t.u - t.front * 0.9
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
		if (far > 3 && !t.fixed && t.rides !== 2 && !flat(t.noun)) {
			this.track.beside(t.u, t.off + Math.min(6, far * 0.4), V2);
		}
		/* round behind whoever is in between, and never across the words */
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
		const own: ReturnType<typeof heavy> = heavy(t.body);
		if (t.lifts && isWolf(t.body)) {
			const k = t.body.risen;
			if (k !== t.lifts.k) {
				t.lifts.k = k;
				this.track.touch(t.lifts.u0);
			}
			if (k >= 1) {
				t.lifts.held = false;
				t.lifts.v = 0;
				t.lifts = null;
			}
		}
		if (own) {
			own.prey = this.chest;
			if (isWolf(t.body)) {
				t.body.alarm =
					this.track.uAt(this.shownS) > t.u - 5 &&
					this.shownS - this.fallS < 16;
			}
		}
		const big = own
			? clamp((own.drawn - own.vastAt * 0.5) / (own.vastAt * 0.8), 0, 1) *
				(own.sink.deep > 0 || own.drawn > own.vastAt ? 1 : 0)
			: 0;
		const aft = t.lane ? 0 : big * 1.4;
		const off = t.lane
			? 0
			: isWolf(t.body)
				? (1.0 + 1.1 * Math.max(0, t.state.body)) * big
				: own
					? Math.min(
							7,
							(0.55 +
								(t.state.heat < 0 ? 0.24 : 0) +
								(t.state.body > 0 ? 0.26 : 0)) *
								own.drawn *
								own.bounds.depth,
						) *
							big *
							t.show +
						(own.reaching ?? 0)
					: 0;
		const clear =
			own && t.way?.how === "through"
				? 0.62 * own.bounds.depth * own.drawn + 0.9
				: 0;
		/* nobody goes through these yet: they stand back from the words */

		/*
		 * what a word or a way through him asks for in depth he walks, he is not
		 * put there
		 */
		const st = (t.stood ??= { aft, back: off + clear, up: 0, y: NaN });
		if (this.live) {
			st.aft = damp(st.aft, aft, 10, dt);
			st.back = damp(st.back, off + clear, 10, dt);
		} else {
			st.aft = aft;
			st.back = off + clear;
		}
		r.position.set(
			t.x + Math.cos(t.yaw) * st.aft - Math.sin(t.yaw) * st.back,
			t.y + sink - (own ? own.sink.deep : 0),
			t.z - Math.sin(t.yaw) * st.aft - Math.cos(t.yaw) * st.back,
		);
		if (own && big > 0 && !isWolf(t.body)) {
			/*
			 * down to the lowest ground under any of its soles: a little deep is
			 * weight, a little high is floating
			 */
			let g = t.y;
			const c = Math.cos(t.yaw);
			const n = Math.sin(t.yaw);
			for (const o of own.wear.nature.soles) {
				const x = o.at[0] * own.drawn * t.show;
				const z = o.at[2] * own.drawn * t.show;
				const y = this.country.ground(
					r.position.x + c * x + n * z,
					r.position.z - n * x + c * z,
				);
				/* over the edge of what it stands on is not where it stands */
				if (y > t.y - 3) {
					g = Math.min(g, y);
				}
			}
			st.up =
				this.live && !Number.isNaN(st.y)
					? damp(st.up, (g - t.y) * big, 9, dt)
					: (g - t.y) * big;
			st.y = 0;
			r.position.y += st.up;
		} else {
			st.y = NaN;
		}
		r.rotation.y = t.yaw;
		if (t.lies) {
			r.rotation.z = t.lies.slope;
			r.position.y += t.lies.mid;
		}
		r.scale.setScalar(t.show);
		if (own) {
			r.scale.setScalar(t.far ? 0.8 : t.show);
		}
		if (t.noun === "river" && !own) {
			r.visible = false;
		}
		/* a river here is a river */
		if (held) {
			r.position.x += Math.cos(t.yaw) * 0.12 * Math.sin(c * 9);
			if (c > t.busy) {
				body.act("strain");
				t.busy = c + 0.75;
			}
		}
		{
			/*
			 * he may be sent somewhere else at any moment. He goes there, and is not
			 * found there
			 */
			const p = r.position;
			if (
				isEditor(t.body) &&
				t.wasAt &&
				t.awake &&
				!t.gone &&
				(t.body.going || p.distanceTo(t.wasAt) > 2.5)
			) {
				/*
				 * nobody who kneels can hurry: he goes down into his paper, and it lies
				 * before him again further on
				 */
				if (t.body.goes()) {
					t.awake = false;
					t.wasAt.copy(p);
				} else {
					p.copy(t.wasAt);
				}
			}
			if (t.wasAt && this.live && !t.from && !t.gone) {
				V1.copy(p).sub(t.wasAt);
				const d = V1.length();
				const most = (t.rides === 2 ? 28.5 : 26) * dt;
				if (d > most && d < 95) {
					p.copy(t.wasAt).addScaledVector(V1, most / d);
				}
			}
			(t.wasAt ??= new THREE.Vector3()).copy(p);
		}
		if (t.from) {
			const q = clamp((c - t.leapt) / (t.leaps ?? 0.95), 0, 1);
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
			this.duck(t, dt);
		}
		const f = foot(t.noun);
		if (t.patch >= 0) {
			this.country.contacts.put(
				t.patch,
				t.x,
				t.y - 0.02,
				t.z,
				t.gone ||
					t.rides === 2 ||
					!this.framing.here(t) ||
					t.way?.how === "through"
					? 0
					: t.hw * 1.05,
				t.gone ? 0 : Math.max(0.4, (f.z1 - f.z0) * t.k * 0.55),
			);
		}
		if (
			(t.gone && c - t.goneAt > 1.9) ||
			(u - t.u > 48 + t.hw && !this.framing.has(t))
		) {
			this.forget(t);
		}
	}
	/**
	 * What grows on the hill bends down in front of words, and its tail is held
	 * in, or they would cover what is said up there.
	 */
	private duck(t: Thing, dt: number) {
		boneOf(t.body, "tail2")?.scale.multiplyScalar(0.5);
		const g = this.gap;
		const a = g ? this.roadAt(g.s0 - 0.6).x : 0;
		const z = g ? this.roadAt(this.laidS).x : 0;
		this.bent.forEach((k, i) => {
			const b = boneOf(t.body, `tree${i}`);
			if (!b) {
				return;
			}
			if (g) {
				b.updateWorldMatrix(true, false);
			}
			const x = b.matrixWorld.elements[12];
			const low = !!g && x > Math.min(a, z) - 0.8 && x < Math.max(a, z) + 0.8;
			this.bent[i] = damp(k, low ? 0.25 : 1, 9, dt);
			b.scale.multiplyScalar(this.bent[i]);
		});
	}
	private bent = [1, 1, 1, 1];
	/**
	 * A doorway through it, on the reader's side, for as long as the road goes
	 * through.
	 */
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
			this.puff(t, LOOK.effects.paper, 22);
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
	/**
	 * The end is where the brain says, in letters, so its hand is always on the
	 * letter it has got to.
	 */
	private chase(dt: number) {
		const lead = this.brain.lead ?? this.view.lead;
		this.view.lead = lead;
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
		this.near = clamp(1 - (this.shownS - this.fallS - 1.2) / 12, 0, 1);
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
		{
			/* no hand comes down on what is still to be typed, nor its claws */
			const l = this.over ? undefined : path[this.pos];
			(this.end as { stop?: number }).stop = l
				? l.s - l.w / 2 - REACH
				: this.gap && !this.over
					? this.gap.s0 - REACH
					: Infinity;
		}
		this.end.update(dt, this.along, this.fallS, this.hero.position, this.near);
		const f = this.eatenEnd;
		const r = this.end.root;
		if (f) {
			V1.set(f.t.x, f.t.y + f.t.h * 0.5, f.t.z);
			/*
			 * it is dragged in, and something that size takes the longer the further
			 * it is
			 */
			const q = clamp(
				(this.clock - f.at - 0.3) /
					clamp(r.position.distanceTo(V1) / 15, 0.35, 1.2),
				0,
				1,
			);
			r.position.lerp(V1, q ** 1.3);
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
	/** How high the road is there, if there is any. */
	roadUnder(x: number, z: number): number | null {
		let best = 1.3;
		let y: number | null = null;
		const at = new THREE.Vector3();
		for (const l of this.path) {
			if (l.id < 0) {
				continue;
			}
			this.where(l, at);
			const dx = x - at.x;
			const dz = z - at.z;
			const d = Math.hypot(dx, dz);
			if (d >= best) {
				continue;
			}
			/*
			 * a slab is as long as its letter is wide: what lies a step further on is
			 * not under him yet
			 */
			const c = Math.cos(S1.heading);
			const n = Math.sin(S1.heading);
			if (Math.abs(dx * c - dz * n) > l.w * 0.5 + 0.12) {
				continue;
			}
			best = d;
			y = at.y + l.plank.y;
		}
		return y;
	}
	/** The options as they were last looked at. */
	optionsSeen:
		| {
				ch: string;
				px: number;
				x: number;
				y: number;
				on: boolean;
				covered: boolean;
		  }[]
		| null = null;
	face(l: Let): THREE.Vector3 {
		const p = this.where(l, new THREE.Vector3());
		const h = S1.heading;
		const q = S1.stairs || l.level !== undefined ? 0 : S1.pitch;
		const d = Math.sin(q) * FACE_DOWN;
		p.x += Math.sin(h) * FACE_OUT + Math.cos(h) * d;
		p.z += Math.cos(h) * FACE_OUT - Math.sin(h) * d;
		p.y -= FACE_DOWN * Math.cos(q);
		return p;
	}
	/**
	 * The lanes he is in or coming to, and the first words he may choose from
	 * there.
	 */
	lanesNow() {
		const st = this.strips.find((x) => this.shownS < x.s1 - 0.5);
		if (!st || this.shownS < st.s0 - 9) {
			return null;
		}
		const c = st.next;
		const to: Let[] = [];
		if (st.bays[c]) {
			for (const b of st.bays[c]) {
				if (st.mine[c] !== b.lane && !b.gone) {
					const w = b.cell.text.indexOf(" ");
					to.push(b.lets[0]);
					const e = b.lets.filter((l) => l.i < w).pop();
					if (e) {
						to.push(e);
					}
				}
			}
		}
		return { st, to, near: !!st.bays[c] && st.bays[c][0].s0 - this.shownS < 9 };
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
			mid.y += l.id >= 0 ? this.road.over(l.id) : 0;
			/* where the slab is drawn */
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
/**
 * How much of the lit air may lie over somebody: 1 giants, 0 the end, 0.35 the
 * rider, whose own light comes with that number.
 */
const lit = (b: unknown, k: number) => {
	const q = (b as { skin?: { uShow: { value: number } } }).skin;
	if (q) {
		q.uShow.value = k;
	}
};
/** Half a wolf: shoulders, hips, four feet, as it is modelled. */
const SOLID_WOLF = [
	[1.5, 1.0, 0.75],
	[1.1, 0.8, 0.6],
	[0.3, 0.5, 0.22],
	[0.3, 0.5, 0.22],
	[0.3, 0.6, 0.22],
	[0.3, 0.6, 0.22],
] as const;
const UP = new THREE.Vector3(0, 1, 0);
const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();
const V3 = new THREE.Vector3();
const V4 = new THREE.Vector3();
const V5 = new THREE.Vector3();
const V6 = new THREE.Vector3();
const QF = new THREE.Quaternion();
const S1 = spot();
const S2 = spot();
const S3 = spot();
const S4 = spot();
const M1 = new THREE.Matrix4();
const M2 = new THREE.Matrix4();
const M3 = new THREE.Matrix4();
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
