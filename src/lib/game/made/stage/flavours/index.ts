// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Holds the nine, eases one into the next, and writes the result into the air
 * every material reads. Called by the lamp, last thing in its frame.
 */
import * as THREE from "three";
import { kitUniforms } from "../../road/kit";
import { AIR, AIR_DATA } from "../../road/light";
import { WORDS } from "../../rules/content";
import type { Shot } from "../camera";
import { type Fuel } from "../lamp";
import { LOOK } from "../look";
import type { Stage, Thing } from "../stage";
import circus from "./circus";
import field from "./field";
import harbour from "./harbour";
import last from "./last";
import library from "./library";
import mirror from "./mirror";
import nursery from "./nursery";
import { type Heard, Quiet } from "./quiet";
import {
	clamp,
	ease,
	type Flavour,
	type Lamps,
	lerp,
	type Mood,
	REST,
	type World,
} from "./types";
import valley from "./valley";
import winter from "./winter";

export const FLAVOURS: Record<string, Flavour> = Object.fromEntries(
	[field, library, harbour, valley, nursery, circus, winter, mirror, last].map(
		(f) => [f.id, f],
	),
);
const KEYS = Object.keys(REST) as (keyof Mood)[];
const LAMPS = 8;
const Q = new URLSearchParams(location.search);
class Pool implements Lamps {
	readonly n = LAMPS;
	private d = Array.from({ length: LAMPS }, () => ({
		p: new THREE.Vector3(0, -99, 0),
		reach: 1,
		c: new THREE.Color(),
		k: 0,
	}));
	put(
		i: number,
		x: number,
		y: number,
		z: number,
		reach: number,
		colour: THREE.Color,
		k: number,
	) {
		const l = this.d[i];
		l.p.set(x, y, z);
		l.reach = reach;
		l.c.copy(colour);
		l.k = k;
	}
	off(i: number) {
		this.d[i].k = 0;
	}
	at(i: number) {
		return this.d[i].p;
	}
	k(i: number) {
		return this.d[i].k;
	}
	write(m: number) {
		let top = 0;
		this.d.forEach((l, i) => {
			const k = l.k * m;
			if (k > 0.002) {
				top = i + 1;
			}
			AIR[33 + i * 2].set(l.p.x, l.p.y, l.p.z, l.reach);
			AIR[34 + i * 2].set(l.c.r, l.c.g, l.c.b, k);
		});
		return top;
	}
}
/**
 * What the lamp itself writes: where the light behind somebody stands, its
 * colour and its shape.
 */
const OWN = [0, 3, 6, 9, 10, 11, 13, 15];
const SAVED = new Float32Array(OWN.length * 4);
const V = new THREE.Vector3();
const C = new THREE.Color();
export class Flavours {
	private now: Flavour;
	private was: Flavour;
	private k = 1;
	private a: Mood = { ...REST };
	private b: Mood = { ...REST };
	private things = new Map<string, THREE.Object3D>();
	readonly pool = new Pool();
	readonly w: World;
	/** Which camera each place uses. */
	readonly view: Record<string, number> = {};
	private keys: number[] = [];
	private quiet = new Quiet(0.9);
	/**
	 * The move that is being made in the dark, if one is: its noise is the noise
	 * then, and there is no other. Set it when the room begins, null when it is
	 * over.
	 */
	hush: Heard | null = null;
	private seen = "";
	private sayN = 0;
	constructor(
		private s: Stage,
		id: string,
	) {
		this.now = this.was = FLAVOURS[id] ?? field;
		for (const f of Object.values(FLAVOURS)) {
			this.view[f.id] = Number(Q.get("view") ?? 0);
			const o = f.make?.(s);
			if (o) {
				o.visible = false;
				s.scene.add(o);
				this.things.set(f.id, o);
			}
		}
		this.w = {
			stage: s,
			clock: 0,
			calm: false,
			word: {
				axis: "",
				dir: 0,
				t: 99,
				live: false,
				fresh: false,
				of: null,
				hue: new THREE.Color(),
				core: new THREE.Color(),
				to: new THREE.Color(),
				n: 0,
			},
			me: new THREE.Vector3(),
			at: new THREE.Vector3(),
			size: 1,
			n: new THREE.Vector3(0, 0, -1),
			r: new THREE.Vector3(1, 0, 0),
			pace: 0,
			noise: 0,
			woke: false,
			room: false,
			end: new THREE.Vector3(),
			endK: 2,
			lead: 99,
			lamps: this.pool,
			ansAt: new THREE.Vector3(),
			floor: 0,
			bankAt: null,
			sunFrom: null,
			shade: null,
			shadeLamp: false,
			tall: 1,
			bite: 0,
		};
	}
	private out = 0;
	private get id() {
		return this.s.country.lit;
	}
	reset() {
		this.k = 1;
		this.out = 0;
		this.seen = "";
		this.now = this.was = FLAVOURS[this.id] ?? field;
		for (let i = 0; i < LAMPS; i++) {
			this.pool.off(i);
		}
		this.keys.length = 0;
		this.quiet.reset();
		this.w.word.t = 99;
		this.w.word.live = false;
		for (const f of Object.values(FLAVOURS)) {
			f.reset?.();
		}
	}
	/** The new place's, at once. */
	snap() {
		const next = FLAVOURS[this.id] ?? field;
		this.was = this.now = next;
		this.k = 1;
	}
	/** The same word, said here. */
	fuel(f: Fuel, axis: string, dir: number): Fuel {
		const n = FLAVOURS[this.id]?.fuel?.(f, axis, dir);
		return n ? { ...f, ...n } : f;
	}
	key(good: boolean) {
		const c = this.s.clock;
		if (good) {
			this.keys.push(c);
		}
		this.quiet.key(c, good);
		this.now.key?.(this.w, good);
	}
	said() {
		this.sayN++;
	}
	over(won: boolean) {
		this.now.over?.(this.w, won);
	}
	camera(shot: Shot): Shot {
		const f = this.now;
		if (this.s.lamp.staging.on) {
			return shot;
		}
		return f.camera && shot.id !== this.s.now?.move
			? f.camera(shot, this.w, this.view[f.id] ?? 0)
			: shot;
	}
	/**
	 * `at` where the word's bank stands. Everything has been written into the air
	 * as in the field; now it is made this place's own.
	 */
	apply(
		dt: number,
		o: {
			axis: string;
			dir: number;
			t: number;
			live: boolean;
			fresh: boolean;
			of: Thing | "end" | null;
			hue: THREE.Color;
			core: THREE.Color;
			to: THREE.Color;
			at: THREE.Vector3;
			size: number;
			nx: number;
			nz: number;
			rx: number;
			rz: number;
			calm: boolean;
		},
	) {
		const { s, w } = this;
		const id = this.id;
		const next = FLAVOURS[id] ?? field;
		if (next !== this.now) {
			this.was = this.now;
			this.now = next;
			this.k = 0;
		}
		this.k = Math.min(1, this.k + dt / 1.3);
		w.clock = s.clock;
		w.calm = o.calm;
		Object.assign(w.word, {
			axis: o.axis,
			dir: o.dir,
			t: o.t,
			live: o.live,
			fresh: o.fresh,
			of: o.of,
			n: this.sayN,
		});
		w.word.hue.copy(o.hue);
		w.word.core.copy(o.core);
		w.word.to.copy(o.to);
		w.at.copy(o.at);
		w.size = o.size;
		w.n.set(o.nx, 0, o.nz);
		w.r.set(o.rx, 0, o.rz);
		w.me.copy(s.roadAt(s.shownS));
		w.end.copy(s.end.root.position);
		w.endK = s.end.scale;
		w.lead = s.shownS - s.fallS;
		w.floor = w.me.y - 3.6;
		w.ansAt.copy(o.at);
		const c = s.clock;
		while (this.keys.length && this.keys[0] < c - 1.5) {
			this.keys.shift();
		}
		w.pace += (this.keys.length / 1.5 - w.pace) * (1 - Math.exp(-dt * 3));
		this.quiet.tick(dt);
		const h = this.hush ?? this.quiet;
		w.noise = h.noise;
		w.woke = h.woke;
		w.room = !!this.hush;
		const f = this.k < 0.5 ? this.was : this.now;
		w.bankAt = w.sunFrom = w.shade = null;
		w.shadeLamp = false;
		w.tall = 1;
		w.bite = 0;
		const said = `${this.sayN}`;
		if (said !== this.seen) {
			this.seen = said;
			if (this.sayN) {
				f.said?.(w);
			}
		}
		const { staging } = s.lamp;
		OWN.forEach((i, j) => {
			for (let q = 0; q < 4; q++) {
				SAVED[j * 4 + q] = AIR_DATA[i * 4 + q];
			}
		});
		Object.assign(this.a, REST);
		f.frame(w, this.a, dt);
		{
			const b = w.bankAt as World["bankAt"];
			if (b) {
				AIR[0].set(b.at.x, b.at.y, b.at.z, b.size);
				AIR_DATA[14] = b.behind;
				AIR_DATA[15] = 2.2 + 0.35 * b.size;
				w.bankAt = null;
			}
			/*
			 * whoever has the picture has the light behind him, whatever the place
			 * would do with it
			 */
			const { k } = staging;
			if (k) {
				OWN.forEach((i, j) => {
					for (let q = 0; q < 4; q++) {
						const o = i * 4 + q;
						AIR_DATA[o] = lerp(AIR_DATA[o], SAVED[j * 4 + q], k);
					}
				});
			}
			staging.mood(this.a, f.id);
			if (k > 0.5) {
				w.shade = null;
				w.shadeLamp = false;
			}
			const big = staging.write(`${o.axis}${o.dir}`, o.live, f.id, w.floor, dt);
			AIR_DATA[3] *= big;
			AIR_DATA[55] *= 1 + 0.9 * k;
		}
		const m = this.a;
		const dip = this.k < 1 ? Math.abs(this.k * 2 - 1) : 1;
		if (this.k < 1) {
			const other = this.b;
			/* the last mood of the place we came from is kept, and let go of */
			const e = ease(0, 1, this.k < 0.5 ? this.k * 2 : 1);
			if (this.k >= 0.5) {
				const q = ease(0.5, 1, this.k);
				for (const k of KEYS) {
					m[k] = lerp(other[k], m[k], q);
				}
			}
			void e;
			m.bank *= dip;
			m.took *= dip;
		}
		if (this.k < 0.5 || this.k >= 1) {
			Object.assign(this.b, m);
		}
		/*
		 * under water and down a shaft it is nobody's place, and its light is its
		 * own
		 */
		this.out += ((s.elsewhere ? 1 : 0) - this.out) * (1 - Math.exp(-dt * 3.2));
		if (this.out > 0.004) {
			for (const k of KEYS) {
				m[k] = lerp(m[k], REST[k], this.out * 0.9);
			}
			if (this.out > 0.5) {
				w.shade = null;
				w.shadeLamp = false;
			}
		}
		for (const [k, t] of this.things) {
			t.visible = FLAVOURS[k] === f && this.k > 0.05;
		}
		this.write(m, w);
	}
	private write(m: Mood, w: World) {
		const D = AIR_DATA;
		const { country } = this.s;
		const at = (i: number, j: number, k: number) => {
			D[i * 4 + j] *= k;
		};
		const fog = this.s.scene.fog as THREE.Fog;
		fog.near *= m.near;
		fog.far = Math.max(fog.near + 4, fog.far * m.far);
		at(0, 3, m.big);
		at(6, 3, m.bank);
		at(18, 1, m.took);
		at(7, 3, m.patch);
		at(8, 3, m.red);
		at(16, 3, m.low);
		if (m.skyK > 0.003) {
			D[72] = 400;
			D[73] = m.skyK;
		}
		AIR[23].set(m.sky, m.mist, m.keep, m.dark);
		AIR[24].set(m.echo1 * m.bank, m.echo2 * m.bank, m.echoGap, m.echoSide);
		AIR[25].set(m.ansR, m.ansG, m.ansB, m.ansK);
		AIR[26].set(w.ansAt.x, w.ansAt.y, w.ansAt.z, m.ansGo);
		AIR[27].set(m.upR, m.upG, m.upB, m.upK);
		AIR[28].set(w.floor, m.upTo, w.bite, 0);
		AIR[29].set(w.floor, m.twin, 0, 0);
		AIR[59].set(m.body, 0, 0, 0);
		if (m.airK > 0) {
			for (const i of [20, 22]) {
				D[i * 4] = lerp(D[i * 4], m.airR, m.airK);
				D[i * 4 + 1] = lerp(D[i * 4 + 1], m.airG, m.airK);
				D[i * 4 + 2] = lerp(D[i * 4 + 2], m.airB, m.airK);
			}
		}
		AIR[30].set(m.twinR, m.twinG, m.twinB, D[27]);
		AIR[31].set(m.coronaR, m.coronaG, m.coronaB, m.corona);
		AIR[32].set(
			m.lampK > 0.003 ? this.pool.write(m.lampK) : 0,
			w.shade && w.shadeLamp ? 1 : 0,
			0,
			0,
		);
		const { light, fill } = country.sun;
		light.intensity *= m.sun;
		fill.intensity *= m.fill;
		if (m.tintK > 0) {
			light.color.lerp(C.setRGB(m.tintR, m.tintG, m.tintB), m.tintK);
		}
		if (m.shadeK > 0) {
			C.setRGB(m.shadeR, m.shadeG, m.shadeB);
			fill.color.lerp(C, m.shadeK);
			fill.groundColor.lerp(C, m.shadeK * 0.7);
		}
		at(13, 3, Math.max(0.0, m.sun));
		at(14, 0, m.mist);
		at(14, 1, m.mist);
		at(14, 2, m.mist);
		at(19, 0, m.sky);
		at(19, 1, m.sky);
		at(19, 2, m.sky);
		if (w.sunFrom) {
			country.sun.from.copy(V.copy(w.sunFrom).normalize());
		}
		country.sun.lamp = w.shade;
		country.stretch = w.tall;
		kitUniforms.uBite.value = w.bite;
		const sh = this.s.lamp.sheets;
		sh.mesh.visible = m.sun * m.bank > 0.25;
	}
}
export const hueOf = (word: string) => {
	const x = WORDS[word];
	return x ? LOOK.fuel[`${x[0]}${x[1]}`]?.hue : undefined;
};
