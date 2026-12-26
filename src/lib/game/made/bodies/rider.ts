// Written by scripts/game/port. The next run writes over any change made here.
/**
 * People: one engine, two of them. The feet come first: while a foot is down,
 * the ground goes past under it at exactly the speed of the road, over the
 * heel, the flat and the ball, so it cannot slide. Between steps the body is
 * thrown and falls as fast as things fall. Then hips, back, arms and head, each
 * a little later than the one before. What they wear is in `cloth.ts`, who they
 * are in `people/`.
 */
import * as THREE from "three";
import type { Act, Body, State } from "../../contract";
import type { Rider as Riding } from "../../scene/cast";
import { PEOPLE } from "../../scene/people";
import { shaped } from "../road/shaped";
import { Drape, type Grid, gridJoints } from "./cloth";
import { lighter } from "./fewer";
import { heavyMaterial, newSkin } from "./heavy";
import { joints } from "./kit";
import { AIR, MOVES, type Move, poseOf, strike } from "./moves";
import type { Now, Who } from "./people/who";
import { clamp, type Joint, Puppet, Sculpt, smooth } from "./sculpt";
import { shadowOf } from "./states";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const tau = Math.PI * 2;
const SIZES = [0.45, 0.68, 1, 1.35, 1.8, 2.3];
type Mode = Riding["mode"];
type Side = "R" | "L";
/** Sculpted once each, when first asked for. */
const made = new Map<
	string,
	{ J: Joint[]; g: THREE.BufferGeometry; body: number }
>();
export function model(w: Who) {
	const old = made.get(w.id);
	if (old) {
		return old;
	}
	const base = [...joints(w.frame), ...(w.more ?? [])];
	const J = [...base, ...w.grids.flatMap(gridJoints)];
	const m = {
		J,
		g: shaped(`rider: ${w.id}`, () => {
			const s = new Sculpt(J);
			w.make(s);
			return lighter(s.build(), J);
		}),
		body: base.length,
	};
	made.set(w.id, m);
	return m;
}
export const whoIs = (id: string): Who => PEOPLE[id] ?? PEOPLE.juno;
/**
 * From the ankle: the back edge of the heel, and the ball. The sole is flat on
 * y = 0.
 */
const HEEL = [0.052, -0.09] as const;
const BALL = [-0.12, -0.09] as const;
const T = V();
const P = V();
const Q0 = new THREE.Quaternion();
const Q1 = new THREE.Quaternion();
const M0 = new THREE.Matrix4();
const ONE = V(1, 1, 1);
const Z = V(0, 0, 1);
interface Foot {
	x: number;
	y: number;
	z: number;
	pitch: number;
	toe: number;
	/** 0 to 1: how much of the weight it carries. */
	load: number;
}
export class Rider implements Riding {
	readonly root = new THREE.Group();
	readonly skin = newSkin();
	readonly p: Puppet;
	readonly bounds = { width: 0.6, height: 1.8, depth: 0.5 };
	mode: Mode = "run";
	speed = 0;
	bank = 0;
	/** The road under him, up or down, against his own upright. */
	slope = 0;
	/** 0 at ease, 1 with it at his back. */
	back = 0;
	/** A blow going past: 0 to 1. */
	blast = 0;
	readonly hat: THREE.Object3D;
	/**
	 * For whoever drives the cloth: every grid with its points, and the limbs it
	 * may not go through.
	 */
	readonly drapes: Drape[];
	readonly limbs: {
		a: THREE.Vector3;
		b: THREE.Vector3;
		ra: number;
		rb: number;
	}[] = [];
	/**
	 * For whoever plants the feet: which is down, how much it carries, and where
	 * its sole is, in the body's own space.
	 */
	readonly soles: Record<
		Side,
		{
			down: boolean;
			load: number;
			at: THREE.Vector3;
			long: number;
			wide: number;
			lift: number;
		}
	> = {
		R: { down: true, load: 0.5, at: V(), long: 0.27, wide: 0.09, lift: 0.09 },
		L: { down: true, load: 0.5, at: V(), long: 0.27, wide: 0.09, lift: 0.09 },
	};
	readonly mass: number;
	readonly tall: number;
	/**
	 * Where he is in a leap, a swing, a stroke: 0 to 1. Left at null it goes
	 * round by itself.
	 */
	beat: number | null = null;
	private own = 0;
	private move: Move = "leap";
	private away = 0;
	private keepQ: THREE.Quaternion[] = [];
	private keepP: THREE.Vector3[] = [];
	private ph = 0;
	private go = 0;
	private pace = 0;
	/**
	 * Where each sole was put down, in the world, and where it let go, in the
	 * body.
	 */
	private put: Record<
		Side,
		{
			on: boolean;
			w: THREE.Vector3;
			off: THREE.Vector3;
			pitch: number;
			toe: number;
		}
	> = {
		R: { on: false, w: V(), off: V(0, 0.09, 0.1), pitch: 0, toe: 0 },
		L: { on: false, w: V(), off: V(0, 0.09, -0.1), pitch: 0, toe: 0 },
	};
	private t = 0;
	private trip = 9;
	private hopT = 9;
	private hopFor = 0.5;
	private act_ = "";
	private at = 9;
	private k = 1;
	private to = 1;
	private climb = 0;
	private lastY: number | null = null;
	private vy = 0;
	private fell = 0;
	private landT = 9;
	private landN = 0;
	private dip = 0;
	private dipV = 0;
	private nod = 0;
	private nodV = 0;
	private mats = new Map<string, THREE.Matrix4>();
	private order: { n: string; up: string | undefined; b: THREE.Bone }[];
	private swings: { n: string; a: number; v: number; slow: number }[];
	private now: Now = {
		t: 0,
		g: 0,
		still: 1,
		fast: 0,
		climb: 0,
		a: 0,
		land: 0,
		air: 0,
		blast: 0,
		trip: 0,
		cheer: 0,
		wince: 0,
		back: 0,
		breath: 0,
		slope: 0,
		feet: { R: V(), L: V() },
	};
	private foot: Record<Side, Foot> = {
		R: { x: 0, y: 0, z: 0, pitch: 0, toe: 0, load: 0 },
		L: { x: 0, y: 0, z: 0, pitch: 0, toe: 0, load: 0 },
	};
	private hipV = 0;
	private hipWas = 0;
	private air = V();
	private grav = V(0, -1, 0);
	constructor(readonly who: Who = PEOPLE.juno) {
		const { J, g, body } = model(who);
		this.p = new Puppet(J, g, heavyMaterial(this.skin, true));
		this.p.mesh.customDepthMaterial = shadowOf(this.skin);
		this.root.add(this.p.mesh);
		this.p.mesh.rotation.y = Math.PI;
		this.hat = this.p.b("hat");
		this.mass = who.mass;
		this.tall = who.tall;
		this.order = J.slice(0, body).map((j) => ({
			n: j.name,
			up: j.up,
			b: this.p.b(j.name),
		}));
		for (const j of J.slice(0, body)) {
			this.mats.set(j.name, new THREE.Matrix4().makeTranslation(...j.at));
		}
		const [r0, r1, r2] = who.legs;
		for (let i = 0; i < 5; i++) {
			this.limbs.push({
				a: V(),
				b: V(),
				ra: i === 4 ? r0 * 1.35 : i % 2 ? r1 : r0,
				rb: i === 4 ? r0 * 1.25 : i % 2 ? r2 : r1,
			});
		}
		for (let i = 0; i < 2; i++) {
			this.limbs.push({ a: V(), b: V(), ra: 0.056, rb: 0.05 });
		}
		this.drapes = who.grids.map(
			(q) => new Drape(q, this.p, this.mats, this.limbs),
		);
		this.swings = (who.swing ?? []).map(([n, slow]) => ({
			n,
			a: 0,
			v: 0,
			slow,
		}));
	}
	get stride() {
		return this.ph;
	}
	hop(seconds = 0.5) {
		this.hopT = 0;
		this.hopFor = seconds;
	}
	stumble() {
		if (this.trip > 0.25) {
			this.trip = 0;
		}
	}
	act(what: Act) {
		this.act_ = what;
		this.at = 0;
	}
	path() {
		return null;
	}
	set(s: State, snap?: boolean) {
		const i = clamp(s.size + 2, 0, 5);
		const a = Math.floor(i);
		this.to = SIZES[a] + ((SIZES[a + 1] ?? SIZES[a]) - SIZES[a]) * (i - a);
		if (snap) {
			this.k = this.to;
			this.put.R.on = this.put.L.on = false;
			for (const d of this.drapes) {
				d.reset();
			}
		}
		const c = this.skin.uCoat.value;
		if (s.heat < 0) {
			c.set(0.72, 0.84, 0.92, 0.55);
		} else if (s.body < 0) {
			c.set(0.9, 0.89, 0.84, 0.8);
		} else if (s.body > 0) {
			c.set(0.34, 0.37, 0.4, 0.7);
		} else {
			c.w = 0;
		}
	}
	/** How high the road is at a place in the world, from whoever knows it. */
	roadAt: ((x: number, z: number) => number | null) | null = null;
	/**
	 * A foot on its way from where it was left to where it belongs, and where it
	 * stands when he stands.
	 */
	private rest: Record<
		Side,
		{
			x: number;
			z: number;
			age: number;
			on: boolean;
			w: THREE.Vector3;
			y: number;
			kept?: THREE.Vector3 | null;
		}
	> = {
		R: { x: 0, z: 0, age: 9, on: false, w: V(), y: 0 },
		L: { x: 0, z: 0, age: 9, on: false, w: V(), y: 0 },
	};
	/**
	 * Where a foot is, for a share of the stride. The ground takes it from
	 * `-reach` to `reach`; then it swings through.
	 */
	private step(
		f: Foot,
		q: number,
		duty: number,
		reach: number,
		mid: number,
		slope: number,
		soft: boolean,
		n: Side,
		tread: number,
	) {
		const G = this.who.gait;
		const lay = (u: number, out: Foot) => {
			const x = mid - reach + 2 * reach * u;
			let pitch = 0;
			let toe = 0;
			let X = x;
			let Y = 0;
			const strike = soft ? 0.12 : G.strike;
			if (u < 0.2 && strike) {
				pitch = strike * (1 - u / 0.2);
				const V2 = strike < 0 ? HEEL : BALL;
				X = x + V2[0] - (V2[0] * Math.cos(pitch) - V2[1] * Math.sin(pitch));
				Y = -(V2[0] * Math.sin(pitch) + V2[1] * Math.cos(pitch)) - 0.09;
				if (strike > 0) {
					toe = -pitch;
				}
			} else if (u > 0.52) {
				pitch = G.push * smooth(0.52, 1.02, u);
				X =
					x + BALL[0] - (BALL[0] * Math.cos(pitch) - BALL[1] * Math.sin(pitch));
				Y = -(BALL[0] * Math.sin(pitch) + BALL[1] * Math.cos(pitch)) - 0.09;
				toe = -pitch;
			}
			out.x = X;
			out.y = 0.09 + Y - x * Math.tan(slope);
			out.pitch = pitch;
			out.toe = toe;
			out.load = Math.sin(Math.PI * clamp(u * 0.96 + 0.02));
		};
		// a sole that is down stays where it was put, in the world, whatever the
		// body does over it
		const own = this.put[n];
		const mw = this.p.mesh.matrixWorld;
		f.z = tread;
		if (q < duty) {
			const u = q / duty;
			const flat = mid - reach + 2 * reach * u;
			lay(u, f);
			if (!own.on) {
				own.on = true;
				own.w.set(flat, -flat * Math.tan(slope), tread).applyMatrix4(mw);
			}
			M0.copy(mw).invert();
			X0.copy(own.w).applyMatrix4(M0);
			const far = Math.abs(X0.x - flat);
			if (far > 0.34 || Math.abs(X0.y) > 1.1) {
				/*
				 * further than a leg can be left behind: he takes that foot up and puts
				 * it down again, he doesn't drag it
				 */
				const r = this.rest[n];
				if (Math.abs(X0.y) < 1.1 && far < 1.2) {
					r.x = X0.x - flat;
					r.z = X0.z - tread;
					r.age = 0;
				}
				own.w.set(flat, -flat * Math.tan(slope), tread).applyMatrix4(mw);
				X0.set(flat, -flat * Math.tan(slope), tread);
			}
			f.x += X0.x - flat;
			f.y += X0.y + flat * Math.tan(slope);
			f.z = X0.z;
			own.off.set(f.x, f.y, f.z);
			own.pitch = f.pitch;
			own.toe = f.toe;
			return;
		}
		own.on = false;
		const w = (q - duty) / (1 - duty);
		lay(0, B0);
		A0.x = own.off.x;
		A0.y = own.off.y;
		A0.pitch = own.pitch;
		A0.toe = own.toe;
		f.z = own.off.z + (tread - own.off.z) * smooth(0, 0.8, w);
		const m = ((2 * reach) / duty) * (1 - duty);
		const w2 = w * w;
		const w3 = w2 * w;
		const fast = this.now.fast;
		f.x =
			(2 * w3 - 3 * w2 + 1) * A0.x +
			(w3 - 2 * w2 + w) * m * 0.8 +
			(3 * w2 - 2 * w3) * B0.x +
			(w3 - w2) * m * 0.55;
		const up = Math.sin(Math.PI * Math.pow(w, 0.82));
		f.y =
			A0.y +
			(B0.y - A0.y) * w +
			up * G.lift * (0.45 + 0.55 * fast) +
			G.kick * fast * Math.max(0, Math.sin(Math.PI * Math.min(1, w * 1.75))) +
			(soft ? 0.1 * up : 0);
		f.pitch =
			A0.pitch * (1 - smooth(0.1, 0.85, w)) +
			B0.pitch * smooth(0.5, 1, w) +
			0.55 *
				Math.sin(Math.PI * Math.min(1, w * 1.5)) *
				fast *
				(w < 0.67 ? 1 : 0);
		f.toe = A0.toe * (1 - smooth(0, 0.25, w)) - 0.12 * smooth(0.6, 1, w);
		f.load = 0;
	}
	update(dt: number) {
		const { p, who, now: c } = this;
		const G = who.gait;
		const F = who.frame;
		const gone = this.hat.scale.x < 0.5;
		this.t += dt;
		this.at += dt;
		this.trip += dt;
		this.hopT += dt;
		this.landT += dt;
		this.k += (this.to - this.k) * (1 - Math.exp(-dt * 8));
		const S = 0.9 * this.k;
		p.mesh.scale.setScalar(S);
		this.skin.uSize.value = S * 1.6;
		const v = this.speed / S;
		const move = v > 0.35 ? 1 : 0;
		this.go += (move - this.go) * (1 - Math.exp(-dt * (move ? 16 : 7)));
		this.climb +=
			((this.mode === "climb" ? 1 : 0) - this.climb) * (1 - Math.exp(-dt * 7));
		// up and down with the road: falling is only noticed once it has gone on,
		// and so is the end of it
		const y = this.root.parent ? this.root.parent.position.y : 0;
		if (this.lastY === null) {
			this.lastY = y;
		}
		const vy = clamp((y - this.lastY) / Math.max(dt, 1e-3), -12, 12);
		this.lastY = y;
		this.vy += (vy - this.vy) * (1 - Math.exp(-dt * 14));
		if (this.vy < -2.4) {
			this.fell = Math.min(1.2, this.fell + dt * 4);
		} else {
			if (this.fell > 0.45 && this.vy > -1.2) {
				this.landT = 0;
				this.landN = Math.min(1, this.fell);
				this.fell = 0;
			}
			this.fell = Math.max(0, this.fell - dt * 2);
		}
		const hop = this.hopT < this.hopFor ? this.hopT / this.hopFor : -1;
		if (hop < 0 && this.hopT - dt < this.hopFor && this.hopT < 5) {
			this.landT = 0;
			this.landN = Math.max(0.55, this.landN * 0);
		}
		this.pace += (v - this.pace) * (1 - Math.exp(-dt * 3.2));
		const g = this.go;
		const still = 1 - g;
		const cl = this.climb;
		const fast = smooth(2, 7, this.pace);
		const jump = hop >= 0 ? 4 * hop * (1 - hop) : 0;
		const [deep, slow] = G.land;
		const land =
			this.landN *
			(this.landT < 0.07
				? this.landT / 0.07
				: Math.exp(-(this.landT - 0.07) * (3 / slow)));
		const trip =
			this.trip < 0.6 ? Math.sin(Math.PI * clamp(this.trip / 0.6)) : 0;
		const wince =
			this.act_ === "notice"
				? smooth(0, 0.12, this.at) * (1 - smooth(0.7, 1.2, this.at))
				: 0;
		const cheer =
			this.act_ === "cheer"
				? smooth(0, 0.2, this.at) * (1 - smooth(1.2, 1.6, this.at))
				: 0;
		const air = clamp(this.fell + (hop >= 0 ? 0.6 : 0)) * g;
		const slope = this.slope * g;
		const long =
			(G.stride[0] + (G.stride[1] - G.stride[0]) * fast) * (1 - 0.18 * cl);
		const duty = G.duty[0] + (G.duty[1] - G.duty[0]) * fast + 0.05 * cl;
		const rate = v / long;
		const was = this.ph;
		this.ph = (this.ph + dt * rate) % 1;
		const a = this.ph * tau;
		const reach = (long * duty) / 2;
		const half = (x: number) => Math.floor(x * 2);
		if (g > 0.4 && half(was) !== half(this.ph)) {
			this.dipV -= G.hit * (0.5 + 0.5 * fast) * (cl > 0.5 ? 0.6 : 1);
		}
		Object.assign(c, {
			t: this.t,
			g,
			still,
			fast,
			climb: cl,
			a,
			land,
			air,
			blast: this.blast,
			trip,
			cheer,
			wince,
			back: this.back,
			breath: Math.sin(this.t * 2.4),
			slope,
		});
		// the weight arrives: hips give under it and come back, as stiffly as this
		// body is
		const sub = Math.max(1, Math.ceil(dt * 120));
		for (let i = 0; i < sub; i++) {
			const h = dt / sub;
			this.dipV +=
				(-this.dip * G.firm - this.dipV * Math.sqrt(G.firm) * 0.9) * h;
			this.dip += this.dipV * h;
		}
		// thrown and falling between steps, at the speed things fall; and as much
		// below the line while the foot is down
		const cyc = 0.5 / Math.max(rate, 0.6);
		const d2 = Math.min(0.98, duty * 2);
		const Ts = cyc * d2;
		const Tf = cyc * (1 - d2);
		const hu = (this.ph * 2) % 1;
		const g9 = 9.8 / S;
		const throwUp =
			hu < d2
				? -((g9 * Tf * Ts) / tau) * Math.sin((Math.PI * hu) / d2)
				: g9 *
					0.5 *
					Tf *
					Tf *
					((hu - d2) / (1 - d2)) *
					(1 - (hu - d2) / (1 - d2));
		const vault = duty > 0.5 ? 0.012 * Math.cos(a * 2) * -1 : 0;
		const lean =
			still * G.lean[0] +
			g * (G.lean[1] * (0.55 + 0.45 * fast) * (1 - cl) + G.lean[2] * cl) +
			this.blast * 0.4 +
			trip * 0.45 +
			land * 0.35;
		const cs = Math.cos(a + 0.3);
		const over = Math.cos(a - Math.PI * duty);
		p.zero();
		p.mesh.updateWorldMatrix(true, false);
		const sink =
			still * (G.sink[0] - 0.006 * c.breath) +
			g * G.sink[1] +
			land * deep +
			trip * 0.1 +
			this.blast * 0.1 +
			cl * 0.02;
		p.m(
			"hips",
			0.015 * still + 0.02 * g - lean * 0.05,
			g * (throwUp + vault) + this.dip * g - sink,
			G.sway * 0.25 * over * g,
		);
		p.r("hips", -0.35 * G.sway * over * g, -G.twist[0] * cs * g, lean * 0.4);
		p.r("waist", 0.5 * G.sway * over * g, 0, lean * 0.26 - this.dip * 0.8).r(
			"chest",
			0.35 * G.sway * over * g,
			(G.twist[0] + G.twist[1]) * cs * g +
				0.35 * still * this.back +
				0.12 * still,
			lean * 0.34 + 0.012 * c.breath * still - this.dip * 1.2,
		);
		// the head is late, and stays level. Standing, with it close behind, he
		// looks back over his shoulder
		const look = still * this.back;
		this.nodV += (this.dipV * 0.35 - this.nod * 190 - this.nodV * 16) * dt;
		this.nod += this.nodV * dt;
		p.r(
			"neck",
			-0.2 * G.sway * over * g,
			-G.twist[1] * 0.55 * cs * g + 0.78 * look,
			-lean * 0.42 - this.nod * 2 - G.chin * 0.4,
		).r(
			"head",
			-0.25 * G.sway * over * g,
			-G.twist[1] * 0.4 * cs * g + 0.62 * look,
			-lean * 0.46 - G.chin * 0.6 + 0.1 * this.blast + 0.35 * land * 0.4,
		);
		p.r("root", this.bank * 0.9, 0, 0);
		if (jump) {
			p.m("root", 0, 0.3 * jump, 0);
		}
		Q0.copy(p.b("root").quaternion).multiply(p.b("hips").quaternion).invert();
		for (const [n, z, o] of [
			["R", 1, 0],
			["L", -1, 0.5],
		] as const) {
			const f = this.foot[n];
			const q = (this.ph + o) % 1;
			const tread = (G.tread * (1 + 0.35 * land) + 0.03 * still) * z;
			this.step(
				f,
				q,
				duty,
				reach,
				0.05 + 0.04 * fast - 0.05 * cl,
				slope,
				!!who.blade && n === "L",
				n,
				tread,
			);
			const down = q < duty && g > 0.5 && !jump;
			// stopping takes two steps: one foot is put down where it will stand,
			// then the other
			const own = n === "R" ? smooth(0.55, 0.98, g) : smooth(0.02, 0.6, g);
			const sx = G.stand[n === "R" ? 0 : 1];
			const lift = 0.36 * own * (1 - own);
			const tuck = Math.max(jump, air * 0.8);
			const X =
				f.x * own +
				sx * (1 - own) +
				tuck * (n === "R" ? -0.16 : 0.14) -
				this.blast * (n === "R" ? 0.15 : -0.22) * still;
			const Y =
				f.y * own +
				(0.09 + (sx > 0.12 ? 0.035 : 0)) * (1 - own) +
				lift +
				tuck * (n === "R" ? 0.26 : 0.12);
			T.set(X, Y, f.z * own + tread * (1 - own));
			const stand = g < 0.04 && !jump;
			const r = this.rest[n];
			const mw = p.mesh.matrixWorld;
			M0.copy(mw).invert();
			{
				r.age += dt;
				if (stand) {
					/* standing is on two places, and the body may sway over them */
					if (!r.on) {
						r.on = true;
						r.w.copy(T).applyMatrix4(mw);
					}
					X0.copy(r.w).applyMatrix4(M0);
					let dx = X0.x - T.x;
					let dz = X0.z - T.z;
					if (Math.hypot(dx, dz) > 0.09) {
						if (Math.hypot(dx, dz) < 1.2) {
							r.x = dx;
							r.z = dz;
							r.age = 0;
						}
						r.w.copy(T).applyMatrix4(mw);
						dx = dz = 0;
					}
					T.x += dx;
					T.z += dz;
				} else if (r.on) {
					r.on = false;
					X0.copy(r.w).applyMatrix4(M0);
					r.x = X0.x - T.x;
					r.z = X0.z - T.z;
					r.age = 0;
				}
				const w = clamp(r.age / 0.15);
				if (w < 1) {
					const k = 1 - w * w * (3 - 2 * w);
					T.x += r.x * k;
					T.z += r.z * k;
					T.y +=
						Math.sin(Math.PI * w) * Math.min(0.12, 0.05 + 0.3 * Math.abs(r.x));
				}
				/*
				 * the slab he puts it on is not always where the road is thought to be:
				 * it hangs, or tips, or goes down under him
				 */
				if (this.roadAt) {
					P.copy(T);
					P.y -= 0.09;
					P.applyMatrix4(mw);
					let y = this.roadAt(P.x, P.z);
					if (!(down || stand)) {
						/* and the edge of the next one, before the toe is there */
						X0.set(T.x - 0.2, 0, T.z).applyMatrix4(mw);
						const z = this.roadAt(X0.x, X0.z);
						if (z !== null && (y === null || z > y)) {
							y = z;
						}
					}
					const off = y === null ? 0 : (y - P.y) / S;
					const down1 = ((down && own > 0.97) || stand) && w >= 1;
					const most = down1 ? 0.7 : 1.25;
					const want =
						y === null || Math.abs(off) > most
							? 0
							: down1
								? off + r.y * 0
								: Math.max(0, off + 0.02);
					r.y += (want - r.y) * (1 - Math.exp(-dt * (want > r.y ? 60 : 30)));
					if (y !== null && Math.abs(off) <= most && r.y < off) {
						r.y = off;
					}
					T.y += r.y;
				}
			}
			c.feet[n].copy(T);
			p.reach(
				`thigh${n}`,
				`shin${n}`,
				`foot${n}`,
				T,
				p.fold(`thigh${n}`, T, (0.1 + G.tread * 0.6) * z, 1, P, 0.28),
				1.05,
			);
			const pitch =
				f.pitch * own +
				(sx > 0.12 ? 0.42 : 0) * (1 - own) -
				slope * (q < duty ? 1 : 0.5) +
				tuck * 0.35;
			Q1.setFromAxisAngle(Z, pitch);
			p.b(`foot${n}`).quaternion.multiply(Q0).multiply(Q1);
			p.r(`toe${n}`, 0, 0, f.toe * own - (sx > 0.12 ? 0.42 : 0) * (1 - own));
			if (this.roadAt) {
				/*
				 * on a slope it is the ball or the heel that is lowest, and not the
				 * middle
				 */
				const b = p.b(`foot${n}`);
				b.updateWorldMatrix(true, false);
				let low = 0;
				for (const e of [HEEL, BALL]) {
					X0.set(e[0], e[1], 0);
					b.localToWorld(X0);
					const y = this.roadAt(X0.x, X0.z);
					if (y !== null && y - X0.y < (down || stand ? 0.7 : 1.2)) {
						low = Math.max(low, y - X0.y);
					}
				}
				if (low > 0.02) {
					T.y += (low - 0.01) / S;
					p.reach(
						`thigh${n}`,
						`shin${n}`,
						`foot${n}`,
						T,
						p.fold(`thigh${n}`, T, (0.1 + G.tread * 0.6) * z, 1, P, 0.28),
						1.05,
					);
					Q0.copy(p.b("root").quaternion)
						.multiply(p.b("hips").quaternion)
						.invert();
					p.b(`foot${n}`).quaternion.multiply(Q0).multiply(Q1);
				}
			}
			const s = this.soles[n];
			s.down = ((down && own > 0.97) || stand) && r.age >= 0.15;
			s.load = g > 0.5 ? f.load : 0.5;
			{
				/*
				 * the point it turns on, and from there where the middle of the sole
				 * would lie
				 */
				const c0 = pitch > 0.03 ? BALL : pitch < -0.03 ? HEEL : null;
				p.b(`foot${n}`).updateWorldMatrix(true, false);
				if (c0) {
					s.at.set(c0[0], c0[1], 0);
					p.b(`foot${n}`).localToWorld(s.at);
					X0.set(c0[0], 0, 0)
						.applyQuaternion(p.mesh.getWorldQuaternion(Q1))
						.multiplyScalar(S);
					s.at.sub(X0);
				} else {
					p.b(`foot${n}`).localToWorld(s.at.set(0, -0.09, 0));
				}
				/* a leg is only so long: what it can't hold any more has let go */
				if (!s.down) {
					r.kept = null;
				} else if (!r.kept) {
					r.kept = s.at.clone();
				} else if (Math.hypot(s.at.x - r.kept.x, s.at.z - r.kept.z) > 0.09) {
					s.down = false;
					r.age = 0;
					r.x = r.z = 0;
					r.kept = null;
				}
				this.root.worldToLocal(s.at);
			}
		}
		who.arm(p, c, "R", 1);
		who.arm(p, c, "L", -1);
		who.also?.(p, c);
		// anything that is not running: from where the run has him, over into it,
		// and back
		const asked = (MOVES as readonly string[]).includes(this.mode)
			? (this.mode as Move)
			: null;
		if (asked && asked !== this.move && this.away < 0.05) {
			this.move = asked;
		}
		const into = asked === this.move ? 1 : 0;
		this.away += (into - this.away) * (1 - Math.exp(-dt * (into ? 9 : 7)));
		this.own =
			(this.own +
				dt *
					(this.move === "swim"
						? 0.75
						: this.move === "ride"
							? 1.6
							: this.move === "swing"
								? 0.42
								: this.move === "leap"
									? 0.9
									: 0.55)) %
			1;
		const mv = this.away < 0.004 ? 0 : this.away;
		if (mv) {
			if (!this.keepQ.length) {
				for (let i = 0; i < this.order.length; i++) {
					this.keepQ.push(new THREE.Quaternion());
					this.keepP.push(V());
				}
			}
			this.order.forEach(({ b }, i) => {
				this.keepQ[i].copy(b.quaternion);
				this.keepP[i].copy(b.position);
			});
			p.zero();
			strike(p, poseOf(who, this.move, c, this.beat ?? this.own));
			const e = mv * mv * (3 - 2 * mv);
			this.order.forEach(({ b }, i) => {
				b.quaternion.slerpQuaternions(this.keepQ[i], Q1.copy(b.quaternion), e);
				b.position.lerpVectors(this.keepP[i], P.copy(b.position), e);
			});
			for (const n of ["R", "L"] as const) {
				this.soles[n].down = false;
				const b = p.b(`foot${n}`);
				b.updateWorldMatrix(true, false);
				const at = b.localToWorld(this.soles[n].at.set(0, -0.09, 0));
				/* a step that comes up in front of him: over it, not through it */
				const y =
					this.roadAt && this.move !== "swim" && this.move !== "dive"
						? this.roadAt(at.x, at.z)
						: null;
				let under = y === null ? 0 : y + 0.02 - at.y;
				if (y !== null) {
					for (const e of [HEEL, BALL]) {
						X0.set(e[0], e[1], 0);
						b.localToWorld(X0);
						under = Math.max(under, y + 0.02 - X0.y);
					}
				}
				if (under > 0 && under < 1.1) {
					M0.copy(p.mesh.matrixWorld).invert();
					T.setFromMatrixPosition(b.matrixWorld);
					T.y += under;
					T.applyMatrix4(M0);
					p.reach(
						`thigh${n}`,
						`shin${n}`,
						`foot${n}`,
						T,
						p.fold(`thigh${n}`, T, 0.1 * (n === "R" ? 1 : -1), 1, P, 0.28),
						1.05,
					);
					b.updateWorldMatrix(true, false);
					b.localToWorld(at.set(0, -0.09, 0));
				}
				this.root.worldToLocal(at);
			}
		}
		p.b("bare").scale.setScalar(gone ? 1 : 0.0001);
		// what they carry swings, late
		const hy = p.b("hips").position.y;
		const hv = dt > 0 ? (hy - this.hipWas) / dt : 0;
		const ha = clamp((hv - this.hipV) / Math.max(dt, 1e-3), -40, 40);
		this.hipV = hv;
		this.hipWas = hy;
		for (const s of this.swings) {
			s.v +=
				((-s.a * 60) / s.slow -
					(s.v * 5) / s.slow +
					ha * 0.1 +
					cs * 6 * g * G.sway) *
				dt;
			s.a = clamp(s.a + s.v * dt, -0.6, 0.6);
			p.r(s.n, s.a * 0.5, 0, s.a + 0.22 * fast * g - lean * 0.6);
		}
		// everybody's joints in the body's space, for the cloth
		for (const { n, up, b } of this.order) {
			const m = this.mats.get(n) as THREE.Matrix4;
			m.compose(b.position, b.quaternion, b.scale);
			if (up !== undefined) {
				m.premultiply(this.mats.get(up) as THREE.Matrix4);
			}
		}
		const at = (n: string, o: THREE.Vector3) =>
			o.setFromMatrixPosition(this.mats.get(n) as THREE.Matrix4);
		const L = this.limbs;
		at("thighR", L[0].a);
		at("shinR", L[0].b);
		L[1].a.copy(L[0].b);
		at("footR", L[1].b);
		at("thighL", L[2].a);
		at("shinL", L[2].b);
		L[3].a.copy(L[2].b);
		at("footL", L[3].b);
		at("hips", L[4].a);
		at("chest", L[4].b);
		at("foreR", L[5].a);
		at("handR", L[5].b);
		at("foreL", L[6].a);
		at("handL", L[6].b);
		void F;
		if (dt > 0) {
			p.mesh.getWorldQuaternion(Q1).invert();
			this.grav.set(0, -1, 0).applyQuaternion(Q1);
			this.air.set(
				Math.max(0, v) * 1.22 +
					this.blast * 14 +
					1.1 +
					0.3 * Math.sin(this.t * 0.9),
				-clamp(this.vy / S, -7, 7) * 0.8,
				0.5 * Math.sin(this.t * 0.7),
			);
			if (mv) {
				const [ax, ay, g1] = AIR[this.move];
				this.air.x += (this.air.x * ax - this.air.x) * mv;
				this.air.y += (ay - this.air.y) * mv;
				this.grav.multiplyScalar(1 + (g1 - 1) * mv);
			}
			at("hat", P);
			for (const d of this.drapes) {
				d.floor = mv > 0.4 && !AIR[this.move][3] ? -99 : 0.03;
				if (!d.held) {
					d.follow(dt, this.t, this.air, this.grav);
				}
				d.lay(gone, P);
			}
		}
		void ONE;
	}
	/** Where his head is, in the world. */
	head(out: THREE.Vector3) {
		return this.p.b("head").getWorldPosition(out);
	}
	dispose() {
		this.p.dispose();
		this.root.removeFromParent();
		(this.p.mesh.material as THREE.Material).dispose();
	}
}
const X0 = V();
const A0: Foot = { x: 0, y: 0, z: 0, pitch: 0, toe: 0, load: 0 };
const B0: Foot = { x: 0, y: 0, z: 0, pitch: 0, toe: 0, load: 0 };
/**
 * What hangs from the joint "hat", by itself, for whoever takes it. Kept by
 * name like every other shape.
 */
export function looseOf(
	name: string,
	g: THREE.BufferGeometry,
	J: Joint[],
	grids: Grid[],
): THREE.SkinnedMesh {
	const o = shaped(name, () => {
		const own = new Set<number>();
		const under = (n: string | undefined): boolean => {
			while (n) {
				if (n === "hat") {
					return true;
				}
				n = J.find((j) => j.name === n)?.up;
			}
			return false;
		};
		J.forEach((j, i) => {
			if (
				under(j.name) ||
				grids.some((q) => q.hat && j.name.startsWith(`${q.name}.`))
			) {
				own.add(i);
			}
		});
		const at = (J.find((j) => j.name === "hat") as Joint).at;
		const I = g.getAttribute("skinIndex");
		const ix = g.index as THREE.BufferAttribute;
		const keep: number[] = [];
		for (let i = 0; i < ix.count; i += 3) {
			if (own.has(I.getX(ix.getX(i)))) {
				keep.push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2));
			}
		}
		const q = new THREE.BufferGeometry();
		for (const n of ["position", "normal", "hue", "surf", "flow"]) {
			const a = g.getAttribute(n);
			const d = new Float32Array(keep.length * a.itemSize);
			keep.forEach((v, i) => {
				for (let c = 0; c < a.itemSize; c++) {
					d[i * a.itemSize + c] =
						a.getComponent(v, c) - (n === "position" ? at[c] : 0);
				}
			});
			q.setAttribute(n, new THREE.BufferAttribute(d, a.itemSize));
		}
		const n = keep.length;
		const w1 = new Float32Array(n * 4);
		for (let i = 0; i < n; i++) {
			w1[i * 4] = 1;
		}
		q.setAttribute(
			"skinIndex",
			new THREE.BufferAttribute(new Uint16Array(n * 4), 4),
		);
		q.setAttribute("skinWeight", new THREE.BufferAttribute(w1, 4));
		q.setAttribute(
			"grow",
			new THREE.BufferAttribute(new Float32Array(n * 4), 4),
		);
		return q;
	});
	const skin = newSkin();
	const m = new THREE.SkinnedMesh(o, heavyMaterial(skin, true));
	/* one joint, in the middle of it: so it is drawn as he is */
	const bone = new THREE.Bone();
	m.add(bone);
	m.bind(new THREE.Skeleton([bone]), new THREE.Matrix4());
	m.frustumCulled = false;
	m.customDepthMaterial = shadowOf(skin);
	m.castShadow = true;
	m.name = "hat";
	m.matrixAutoUpdate = false;
	return m;
}
export const capOf = (w: Who): THREE.SkinnedMesh => {
	const { g, J } = model(w);
	return looseOf(`taken: ${w.id}`, g, J, w.grids);
};
