// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The words light the air. It is dusk, and there is dust in it. A word does not
 * light the thing it is said of: it lights the bank of air on the far side of
 * it, so whoever stands there is a black shape with a hard edge. There is one
 * bank, and it goes to whatever matters now. The letter just typed has a small
 * one of its own, low along the road behind the rider, and the end has one that
 * is only ever red. What a word means decides the colour, and how the air
 * moves: it opens in beams, in rings, in licks, in sheets, or it stops. All of
 * it is written into `AIR` in `../road/light.ts`.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { flat, foot, isHill } from "../../scene/cast";
import { AIR, AIR_DATA, Sheets } from "../road/light";
import { WORDS } from "../rules/content";
import { Flavours } from "./flavours/index";
import { LOOK } from "./look";
import type { Stage, Thing } from "./stage";
import { Staging } from "./staging";

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (a: number, b: number, x: number) => {
	const k = clamp((x - a) / (b - a));
	return k * k * (3 - 2 * k);
};
/** What one kind of word does to the air. */
export interface Fuel {
	/** As seen on the screen. */
	hue: number;
	core: number;
	/** How large the bank is beside the thing, how much wider than high. */
	size: number;
	wide: number;
	/** How torn its edge is, and how much it comes in beams or in rings. */
	rag: number;
	beams: number;
	rings: number;
	/** 1 thrown up in heaps, 0 torn like mist. */
	heap?: number;
	/** Grain across and up, and which way it drifts. */
	grain: [number, number];
	drift: [number, number];
	/** Seconds to come up out of the ground. */
	rise: number;
	/** A word big enough to take the whole sky for a moment, 0 to 1. */
	takes?: number;
	/** Where its middle is, in heights of the thing. */
	at: number;
}
const srgb = (h: number) => {
	const c = new THREE.Color();
	c.setHex(h, THREE.LinearSRGBColorSpace);
	return c;
};
const V = new THREE.Vector3();
const P = new THREE.Vector3();
const Q = new THREE.Vector3();
const C = new THREE.Color();
export class Lamp {
	/** What is burning now. */
	private f: Fuel = LOOK.fuel.idle;
	private hue = srgb(LOOK.fuel.idle.hue);
	private core = srgb(LOOK.fuel.idle.core);
	private n = {
		size: 1,
		wide: 2,
		rag: 0.4,
		beams: 0,
		rings: 0,
		gx: 1,
		gy: 1,
		at: 0.5,
		heap: 0,
	};
	private flow = new THREE.Vector2();
	/**
	 * 0 nobody has typed for a while, 1 in full flow; and the letter just struck.
	 */
	burn = 0.4;
	private since = 9;
	private kick = 0;
	/** When a word was said, of whom, and how long it goes on being shown. */
	private saidAt = -99;
	private of: Thing | "end" | null = null;
	private until = -99;
	private at = new THREE.Vector3();
	private size = 9;
	private back = 2;
	private power = 0.5;
	private down = 1;
	private started = false;
	private ringAt = [-9, -9, -9];
	private ringN = 0;
	private endOn = 0;
	/** When the sky was last taken, by what, and how much. */
	private tookAt = -99;
	private took = 0;
	private low = new THREE.Color();
	private shade = 0;
	private whose: unknown = null;
	private jump = 0;
	private near = new THREE.Vector3();
	private turn = 0;
	private lowOn = 1;
	private coolK = 0.55;
	readonly sheets: Sheets;
	readonly flavours: Flavours;
	readonly staging: Staging;
	private said_ = { axis: "", dir: 0 };
	/** Seconds since a word was said. */
	get fresh() {
		return this.s.clock - this.saidAt;
	}
	constructor(
		private s: Stage,
		sheets: Sheets,
	) {
		this.sheets = sheets;
		this.staging = new Staging(s);
		this.flavours = new Flavours(s, s.country.lit);
	}
	reset() {
		this.f = LOOK.fuel.idle;
		this.hue = srgb(this.f.hue);
		this.core = srgb(this.f.core);
		this.saidAt = this.until = this.tookAt = -99;
		this.took = 0;
		this.of = null;
		this.started = false;
		this.ringAt.fill(-9);
		this.burn = 0.4;
		this.down = 1;
		this.endOn = 0;
		this.flavours?.reset();
		this.staging?.reset();
	}
	/** A letter has gone off. */
	key(good = true) {
		this.flavours.key(good);
		if (!good) {
			return;
		}
		this.since = 0;
		this.kick = 1;
	}
	/**
	 * A word has been said of somebody. The dusk goes down, and then the light
	 * comes up behind him.
	 */
	said(axis: string, dir: number, of: Thing | "end") {
		this.f = this.flavours.fuel(
			LOOK.fuel[`${axis}${dir}`] ?? LOOK.fuel.idle,
			axis,
			dir,
		);
		this.said_ = { axis, dir };
		this.flavours.said();
		this.of = of;
		this.saidAt = this.s.clock;
		this.until = this.s.clock + 4.2;
		this.took = 0;
		if (this.f.takes && this.s.clock - this.tookAt > 3) {
			this.took = this.f.takes;
			this.tookAt = this.s.clock;
		}
	}
	/** One chord, one ring through the dust. */
	ring() {
		this.ringAt[this.ringN++ % 3] = this.s.clock;
	}
	/**
	 * Whoever stands across the lanes, and which word he is burning in: the
	 * strongest thing that is true of him.
	 */
	private across: {
		id: unknown;
		P: THREE.Vector3;
		loom: number;
		deep: number;
		state: State;
	} | null = null;
	private lane = false;
	private stands() {
		const s = this.s;
		const st = s.lanesNow()?.st;
		const o = s.guide;
		const g = o
			? { until: 0, g: o.body.root, loom: o.h, state: o.state }
			: st?.giant;
		this.across = null;
		if (!g) {
			/* he sits on him, and that is what the picture is of */
			const q = s.under_;
			if (q?.state) {
				const p = s.hero.position;
				this.across = {
					id: "under him",
					P: new THREE.Vector3(p.x, p.y - q.h * 0.8, p.z),
					loom: 6.5,
					deep: 3,
					state: q.state,
				};
				return ["size", 1] as const;
			}
		}
		if (!g || g.until > 0) {
			return null;
		}
		g.g.getWorldPosition(P);
		this.across = {
			id: g.g,
			P: P.clone(),
			loom: g.loom,
			deep: 2 + g.loom * 0.35,
			state: g.state,
		};
		const w = g.state;
		const best = (
			[
				["heat", w.heat],
				["noise", w.noise],
				["heart", w.heart],
				["body", w.body],
				["water", w.water],
			] as [string, number][]
		).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
		return best[1]
			? ([best[0], Math.sign(best[1])] as const)
			: (["size", 1] as const);
	}
	/** Whatever matters now, and so has the light behind it. */
	private matter(): Thing | "end" | null {
		const s = this.s;
		const c = s.clock;
		const u = s.track.uAt(s.shownS);
		const ok = (t: Thing | "end" | null | undefined): t is Thing =>
			!!t &&
			t !== "end" &&
			s.things.includes(t) &&
			!t.far &&
			t.u + t.back > u - (isHill(t.body) ? 46 : 26);
		{
			const w = this.staging.who;
			if (
				this.staging.on &&
				!this.across &&
				w &&
				!w.gone &&
				s.things.includes(w)
			) {
				return w;
			}
		}
		if (c < this.until && this.of && (this.of === "end" || ok(this.of))) {
			return this.of;
		}
		const g = s.gap;
		if (g) {
			for (const t of g.abouts) {
				if (ok(t) && t.u < u + 46) {
					return t;
				}
			}
		}
		const act = s.action();
		for (const t of act) {
			if (ok(t)) {
				return t;
			}
		}
		if (
			this.of &&
			ok(this.of) &&
			(this.of.u + this.of.back > u - 4 || this.staging.who === this.of)
		) {
			return this.of;
		}
		const big = this.staging.on ? this.staging.who : null;
		if (big && !big.gone && s.things.includes(big)) {
			return big;
		}
		const next = s.things
			.filter((t) => ok(t) && !t.gone && t.u > u - 2 && t.u < u + 34)
			.sort((a, b) => a.u - b.u)[0];
		return next ?? null;
	}
	update(dt: number) {
		const s = this.s;
		const c = s.clock;
		const calm = s.director.swing < 1;
		/**
		 * Nothing flares up: every light takes a third of a second and more to
		 * rise.
		 */
		const soft = calm || s.set.soft;
		const slow = (k: number) => 1 - Math.exp(-dt * k);
		this.since += dt;
		this.kick = Math.max(0, this.kick - dt * 3.2);
		this.burn +=
			((this.since < 0.6 ? 1 : 0.35) - this.burn) *
			slow(this.since < 0.6 ? 2.2 : 0.7);
		const lane = c < this.until ? (this.across = null) : this.stands();
		if (lane) {
			if (!this.lane || this.f === LOOK.fuel.idle) {
				this.f = this.flavours.fuel(
					LOOK.fuel[`${lane[0]}${lane[1]}`] ?? LOOK.fuel.idle,
					lane[0],
					lane[1],
				);
				this.said_ = { axis: lane[0], dir: lane[1] };
				this.of = null;
			}
			this.lane = true;
		} else if (this.lane) {
			this.lane = false;
			if (c >= this.until) {
				this.f = LOOK.fuel.idle;
			}
		}
		const who = lane ? null : this.matter();
		const t = lane ? 9 : c - this.saidAt;
		const fresh = c < this.until;
		if (
			!lane &&
			!fresh &&
			this.f !== LOOK.fuel.idle &&
			(s.gap || c > this.until + 5) &&
			who !== this.of
		) {
			this.f = LOOK.fuel.idle;
			this.of = null;
		}
		const f = this.f;
		const live = f !== LOOK.fuel.idle;
		// colour: the old one goes down first, so that the new one is not mixed
		// with it
		const swap =
			live && t < 0.2 && !soft
				? 0
				: slow(live && t < 1.5 ? (soft ? 5 : 11) : 1.3);
		const sky = s.country.light;
		this.low.copy(sky.low);
		if (live) {
			this.hue.lerp(srgb2(f.hue), swap);
			this.core.lerp(srgb2b(f.core), swap);
		} else {
			this.hue.lerp(T1.copy(this.low).multiplyScalar(0.94), swap);
			this.core.lerp(T2.copy(this.low).lerp(WHITE, 0.35), swap);
		}
		const n = this.n;
		const k2 = live && t < 0.25 ? slow(30) : slow(2.5);
		n.size += (f.size - n.size) * k2;
		n.wide += (f.wide - n.wide) * k2;
		n.rag += (f.rag - n.rag) * k2;
		n.beams += (f.beams - n.beams) * k2;
		n.rings += (f.rings - n.rings) * k2;
		n.heap += ((f.heap ?? 0) - n.heap) * k2;
		n.gx += (f.grain[0] - n.gx) * k2;
		n.gy += (f.grain[1] - n.gy) * k2;
		n.at += (f.at - n.at) * k2;
		this.flow.x -= f.drift[0] * dt * (calm ? 0.4 : 1);
		this.flow.y -= f.drift[1] * dt * (calm ? 0.4 : 1);
		// which way is away from the reader
		const yaw = s.director.yaw;
		const nx = -Math.sin(yaw);
		const nz = -Math.cos(yaw);
		const rx = Math.cos(yaw);
		const rz = -Math.sin(yaw);
		let size: number;
		let back: number;
		const me = s.roadAt(s.shownS);
		const box = s.framing.box;
		if (box) {
			/* right behind him, wherever he is drawn */
			back =
				Math.min(box.deep * 0.95 + box.wide * 0.32, 0.8 * box.h) + 0.04 * box.h;
			size = Math.max(
				box.h * 0.66,
				live ? (box.wide * 0.98) / Math.max(1, n.wide) : box.wide * 0.62,
				0,
			);
			P.set(box.x, box.y0 + box.h * (live ? n.at : 0.56), box.z);
			{
				/*
				 * the light lies a good way behind him: exactly behind him as he is
				 * seen, and not as he stands
				 */
				const e = s.camera.position;
				const d = Math.max(4, (P.x - e.x) * nx + (P.z - e.z) * nz);
				const q = (back + 1.1 + 0.175 * size) / d;
				const lat = (P.x - e.x) * rx + (P.z - e.z) * rz;
				P.x += rx * lat * q;
				P.z += rz * lat * q;
				P.y += (P.y - e.y) * q;
			}
		} else if (who && who !== "end") {
			const w = foot(who.noun);
			const a = Math.abs(Math.sin(yaw - who.yaw));
			const deep = Math.max(Math.abs(w.z0), Math.abs(w.z1)) * who.k;
			const long = (who.front + who.back) / 2;
			const h = Math.max(1.2, who.h);
			back = lerp(deep, long, a) * 0.8 + 0.7;
			const span = lerp(long, deep, a);
			size = Math.max(3.4, h * 0.86, (span * 0.92) / Math.max(1, n.wide));
			/* right behind him; behind the front half of somebody very long */
			const lead = long > 5 ? Math.min(who.front * 0.45, 6) : 0;
			const y0 = who.y;
			const b = who.body.root.position;
			/*
			 * where he is drawn, which is further back than where he is meant to be
			 * if he is vast
			 */
			const near =
				Math.abs(b.y - y0) < 12 && Math.hypot(b.x - who.x, b.z - who.z) < 24;
			P.set(
				(near ? b.x : who.x) - Math.cos(who.yaw) * lead,
				y0 + h * n.at,
				(near ? b.z : who.z) + Math.sin(who.yaw) * lead,
			);
			if (isHill(who.body)) {
				/*
				 * behind its head until he is over it, and then behind what it holds up
				 * at the other end
				 */
				const q = who.body.lit(s.track.uAt(s.shownS) - who.u, V);
				const c0 = Math.cos(who.yaw);
				const n0 = Math.sin(who.yaw);
				const k = who.k / 1.5675;
				P.set(
					who.x + (c0 * q.x + n0 * q.z) * k,
					y0 + q.y * k + h * (n.at - 0.5) * 0.5,
					who.z + (c0 * q.z - n0 * q.x) * k,
				);
				back = 6;
				size = Math.max(size, 7.5);
			}
		} else if (who === "end") {
			const k = s.end.scale;
			const r = s.end.root.position;
			back = 1.7 * k;
			size = 2.2 * k;
			P.set(r.x, r.y + 1.5 * k, r.z);
		} else if (this.across) {
			const { P: p, loom, deep } = this.across;
			back = deep;
			size = loom * 0.62;
			P.set(p.x, p.y + loom * 0.55, p.z);
		} else {
			back = 6;
			size = 11;
			P.set(me.x + rx * 7 + nx * 20, me.y + 2.5, me.z + rz * 7 + nz * 20);
		}
		size = box && !live ? size * 1.15 : size * n.size;
		if (!this.started) {
			this.started = true;
			this.at.copy(P);
			this.size = size;
			this.back = back;
		}
		/*
		 * to somebody else it does not slide across the picture: it goes down here
		 * and comes up there
		 */
		const key =
			who === "end" && !box
				? who
				: (s.framing.star?.id ?? (this.across ? this.across.id : who));
		if (key !== this.whose) {
			this.whose = key;
			{
				/* what was said was said of the one before him */
				const n = s.framing.star?.noun;
				if (
					box &&
					live &&
					this.of &&
					this.of !== "end" &&
					n &&
					n !== this.of.noun
				) {
					this.f = LOOK.fuel.idle;
					this.of = null;
					this.until = c;
				}
			}
			if (
				!(live && t < 0.3) &&
				this.at.distanceTo(P) > 0.2 * P.distanceTo(s.camera.position)
			) {
				if (box && !soft) {
					this.at.copy(P);
					this.size = size;
					this.back = back;
				} else {
					this.jump = 0.28;
				}
			}
		}
		if (this.jump > 0) {
			this.jump -= dt;
			if (this.jump <= 0) {
				this.at.copy(P);
				this.size = size;
				this.back = back;
			} else {
				P.copy(this.at);
				size = this.size;
			}
		}
		const move = box ? 14 : live && t < 0.25 ? 26 : fresh ? 3.5 : 1.5;
		this.at.lerp(P, slow(move));
		this.size += (size - this.size) * slow(box ? 12 : fresh ? 4 : 1.6);
		this.back += (back - this.back) * slow(12);
		// the light comes up from the ground
		const open =
			live && fresh
				? soft
					? ease(0, 1.6, t)
					: ease(0.24, 0.24 + f.rise, t)
				: 1;
		const want = live
			? fresh
				? 1
				: 0.86
			: (0.2 + 0.1 * this.burn) *
				(box || (who && who !== "end" && !flat(who.noun)) ? 1 : 0.62);
		const lit =
			live && fresh
				? soft
					? lerp(0.6, 1, open)
					: t < 0.24
						? box
							? 0.5
							: 0.12
						: lerp(box ? 0.6 : 0.35, 1, ease(0.24, 0.5, t))
				: want;
		if (this.jump > 0) {
			this.power += (0 - this.power) * slow(14);
		} else {
			this.power +=
				(lit * (1 - 0.55 * s.still) - this.power) *
				slow(live && t < 1 && !soft ? 20 : box && !soft ? 7 : 2.2);
		}
		const hold = soft
			? fresh
				? 0.86
				: 1
			: live && t < 0.26
				? 0.62
				: fresh
					? 0.86
					: live
						? 0.94
						: 1;
		this.down +=
			(hold * (1 - 0.42 * s.still) - this.down) *
			slow(t < 0.3 && !soft ? 22 : 1.8);
		/*
		 * never between the reader and the rider, and never so large that there is
		 * no dusk left round it
		 */
		const behind = Math.max(
			this.back,
			(me.x - this.at.x) * nx + (me.z - this.at.z) * nz + 1.4,
		);
		const eye = s.camera;
		const away = Math.max(
			6,
			(this.at.x - eye.position.x) * nx +
				(this.at.z - eye.position.z) * nz +
				behind,
		);
		const R =
			Math.min(this.size, 0.76 * away * Math.tan((eye.fov * Math.PI) / 360)) *
			(box ? 0.72 + 0.28 * open : 0.5 + 0.5 * open);
		/*
		 * it does not go out while a word is being said: it draws in, and breaks
		 * open
		 */
		const y = this.at.y - (1 - open) * this.size * (box ? 0.18 : 1.25);
		const A = AIR;
		A[0].set(this.at.x, y, this.at.z, R);
		A[3].set(nx, nz, behind, 2.2 + 0.35 * this.size);
		/*
		 * in the quiet the bank is only mist with the low light in it, or it turns
		 * everything cool behind it brown
		 */
		this.coolK +=
			((live ? 0 : 0.55) - this.coolK) * slow(live && t < 0.4 ? 20 : 1.3);
		{
			const m = s.country.dome.uniforms.uMist.value;
			const q = this.coolK;
			A[6].set(
				lerp(this.hue.r, m.r * 1.45, q),
				lerp(this.hue.g, m.g * 1.45, q),
				lerp(this.hue.b, m.b * 1.45, q),
				this.power,
			);
		}
		A[9].set(this.core.r, this.core.g, this.core.b, this.down);
		A[10].set(n.wide, n.rag, n.beams, n.rings);
		A[11].set(n.gx, n.gy, this.flow.x, this.flow.y);
		const r = this.ringAt.map((x) => {
			const q = (c - x) / (calm ? 1.8 : 1.05);
			return q > 0 && q < 1 ? 0.12 + 2.2 * (1 - (1 - q) ** 1.6) : 0;
		});
		A[12].set(r[0], r[1], r[2], 0.1);
		A[15].set(n.heap, 0, 0, 0);
		// the letter just typed lights the air low along the road, behind him
		const l = s.path[Math.max(0, s.pos - 1)];
		if (l) {
			s.where(l, Q);
		} else {
			Q.copy(me);
		}
		Q.lerp(me, 0.5);
		s.rider.root.getWorldPosition(V);
		Q.y = Math.max(Q.y, V.y);
		/* one who jumps or hovers takes it with him */
		if (this.near.distanceToSquared(Q) > 100) {
			this.near.copy(Q);
		}
		this.near.lerp(Q, slow(9));
		const low = clamp(1 - (me.y - s.country.ground(me.x, me.z) - 1.2) / 2.5);
		A[1].set(
			this.near.x,
			this.near.y + 0.85,
			this.near.z,
			lerp(1.45, 1.7, low),
		);
		A[4].set(nx, nz, 0.35, 1.3);
		C.copy(this.hue).lerp(this.core, 0.7);
		const own = s.rider.lamp;
		if (own) {
			C.lerp(OWN.copy(own.hue).convertLinearToSRGB(), 0.4 * Math.min(1, own.k));
		}
		/*
		 * where all is warm he would be lost in it: there the air behind him is
		 * dark, and he stands out of a pocket of shade
		 */
		const hot = live
			? clamp((this.hue.r - this.hue.b) * 1.6 - 0.25) *
				(this.hue.g > this.hue.b ? 1 : 0.6) *
				this.power
			: 0;
		const shade = Math.max((s as unknown as { warm: number }).warm, hot);
		void shade;
		/*
		 * nothing dark behind him: what is behind him is the ground, and that is
		 * dark
		 */
		{
			const m = s.country.dome.uniforms.uTop.value;
			C.lerp(
				OWN.setRGB(
					Math.min(0.1, m.r * 0.28),
					Math.min(0.09, m.g * 0.26),
					Math.min(0.11, m.b * 0.32),
				),
				Math.min(1, this.shade * 1.5),
			);
		}
		{
			/* and it stands right behind him */
			const k = this.shade;
			A[1].set(
				lerp(this.near.x, V.x, k),
				lerp(this.near.y + 0.85, V.y + 1.5, k),
				lerp(this.near.z, V.z, k),
				AIR_DATA[7] * (1 + 0.65 * k),
			);
		}
		A[7].set(
			C.r,
			C.g,
			C.b,
			(0.5 +
				0.42 * this.shade +
				0.2 * this.burn +
				(calm ? 0 : 0.1 * this.kick)) *
				(0.86 + 0.14 * low),
		);
		// the end has its own, and nothing else is ever that red
		const lead = s.shownS - s.fallS;
		this.endOn +=
			((s.end.root.visible && lead < 60
				? lerp(0.86, 1, clamp((18 - lead) / 5))
				: 0) -
				this.endOn) *
			slow(2);
		const e = s.end.root.position;
		const k = s.end.scale;
		const red = srgb3(LOOK.red);
		A[2].set(e.x + rx * 0.1 * k, e.y + 1.36 * k, e.z + rz * 0.1 * k, 1.95 * k);
		A[5].set(nx, nz, 1.2 * k, 0.8 * k);
		s.end.face = yaw;
		A[8].set(red.r, red.g, red.b, this.endOn * 0.95);
		const sky2 = s.country.dome.uniforms;
		// the same light, on what it falls on: from the far side, low, so that it
		// only finds edges and what lies along it
		const sun = s.country.sun;
		let d = Math.atan2(nx * 0.7 + rx * 0.71, nz * 0.7 + rz * 0.71) - this.turn;
		d = Math.atan2(Math.sin(d), Math.cos(d));
		this.turn += d * slow(0.9);
		const up = 0.43;
		sun.from.set(Math.sin(this.turn), up, Math.cos(this.turn)).normalize();
		sun.light.color
			.copy(this.hue)
			.convertSRGBToLinear()
			.lerp(WHITE, live ? 0.08 : 0.22);
		const p = (live ? 0.5 + 0.9 * this.power * open : 1.0) * (1 - 0.45 * hot);
		sun.light.intensity = LOOK.sun * p;
		sun.fill.intensity *= this.down;
		C.copy(this.hue).convertSRGBToLinear().lerp(WHITE, 0.25);
		A[13].set(
			C.r,
			C.g,
			C.b,
			(0.35 + 0.65 * this.power * open) * LOOK.rim * (1 - 0.6 * hot),
		);
		// the low light every quiet has. It lies ahead and to the right, where he
		// is going; a word puts it down, and the word is then the only light there
		// is
		{
			const gx = nx * 0.8 + rx * 0.6;
			const gz = nz * 0.8 + rz * 0.6;
			const q = live ? (fresh ? 0.25 : 0.8) : 1;
			this.lowOn +=
				(q - this.lowOn) * slow(live && t < 0.4 && !soft ? 14 : 1.2);
			A[16].set(gx, gz, lerp(0.1, 0.85, sky.lowWide), sky.lowK * this.lowOn);
			A[17].set(this.low.r, this.low.g, this.low.b, sky.lee);
		}
		{
			const t = c - this.tookAt;
			const on = soft ? 0 : this.took;
			const out = ease(0.22, 0.4, t);
			const back = ease(0.62, 1.22, t);
			const R0 = A[0] && this.size;
			A[18].set(
				Math.max(
					0.5,
					lerp(lerp(2, 130, out * out), R0 * 1.1, 1 - (1 - back) ** 2.2),
				),
				on * (t > 0.2 && t < 1.32 ? 1 - ease(0.98, 1.24, t) : 0),
				0,
				sky.lowIn,
			);
			if (on && t > 0.22 && t < 1.3) {
				sun.light.intensity *= 1 + 0.5 * on * out * (1 - back);
			}
		}
		C.copy(sky2.uTop.value)
			.lerp(this.low, 0.35)
			.multiplyScalar(this.down)
			.convertSRGBToLinear();
		A[19].set(C.r, C.g, C.b, 1);
		C.copy(sky2.uMist.value).multiplyScalar(this.down).convertSRGBToLinear();
		A[14].set(C.r, C.g, C.b, c);
		const u = this.sheets.uniforms;
		(u.uHue.value as THREE.Color).copy(this.hue).lerp(this.core, 0.15);
		u.uK.value =
			LOOK.sheets *
			(live ? 0.45 + 0.75 * this.power * open : 0.5 + 0.2 * this.burn);
		u.uFloor.value = me.y - 1.2;
		const cam = s.camera;
		const tv = Math.tan((cam.fov * Math.PI) / 360);
		(u.uLens.value as THREE.Vector2).set(tv * cam.aspect, tv);
		const deep = Math.max(
			20,
			(this.at.x - cam.position.x) * nx +
				(this.at.z - cam.position.z) * nz +
				this.back,
		);
		u.uNear.value = 7;
		u.uFar.value = deep + 14;
		u.uMid.value = Math.log(deep / 7) / Math.log((deep + 14) / 7);
		// and now it is made the place's own
		this.staging.update(
			dt,
			live ? this.of : null,
			calm,
			this.across?.P ?? null,
			this.across?.state ?? null,
		);
		this.flavours.apply(dt, {
			...this.said_,
			t,
			live,
			fresh,
			of: this.of,
			hue: this.hue,
			core: this.core,
			to: T4.setHex(f.hue, THREE.LinearSRGBColorSpace),
			at: this.at,
			size: this.size,
			nx,
			nz,
			rx,
			rz,
			calm,
		});
	}
}
const OWN = new THREE.Color();
const WHITE = new THREE.Color(1, 1, 1);
const T4 = new THREE.Color();
const T1 = new THREE.Color();
const T2 = new THREE.Color();
const T3 = new THREE.Color();
const srgb2 = (h: number) => T1.setHex(h, THREE.LinearSRGBColorSpace);
const srgb2b = (h: number) => T2.setHex(h, THREE.LinearSRGBColorSpace);
const srgb3 = (h: number) => T3.setHex(h, THREE.LinearSRGBColorSpace);
/**
 * Which fuel an option on the road is made of, so that it already has its
 * colour before it is chosen. 0 is none.
 */
export const FUELS = Object.keys(LOOK.fuel);
export const fuelOf = (word: string) => {
	const w = WORDS[word];
	return w ? Math.max(0, FUELS.indexOf(`${w[0]}${w[1]}`)) : 0;
};
