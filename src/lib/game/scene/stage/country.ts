/** The country the road goes through. The road may turn any way it likes.
 *
 * The country is a fixed place and the road is only a guest in it. Land and props are conveyors along x: a fixed number of columns and slots that
 * are moved ahead of the rider once he has passed them, so nothing is ever made or thrown away while playing. They no longer ask "how far is this
 * from the road at my x", which needs a road that is a function of x, but "how far is this from the nearest bit of road", which does not (`Lie`).
 * Ahead of the last letter there is no road yet, so the land is wild there, and it settles round the road as the sentence is laid.
 * The road can also turn right round and go back the way it came. The camera is always on the rider's right, so it then looks at a side of the
 * country nobody has built. `round` gives the country a second frame, the first one turned half a turn about the middle of the bend, and while the
 * camera swings, slots that have gone out of sight on one side are stood up again on the other. Nothing is ever drawn twice (`Frame`).
 * When the place changes, slots are redressed a few per frame, nearest first, and the new country grows up around the road. */
import * as THREE from "three";
import { Crowd, kitUniforms, Model } from "../road/kit";
import { Contacts, Dome, Halos, type Sky, Sun } from "../road/light";
import { type Land, spot } from "../road/places";
import { Rng } from "../util";
import { PLACES, type Place } from "./places";
import type { Sight as Kind } from "./scenery";
import type { Track } from "./track";

const ss = (a: number, b: number, v: number) => {
	const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
	return k * k * (3 - 2 * k);
};
interface Near {
	/** Signed distance: + is the camera's side. */
	away: number;
	y: number;
	/** 1 where there is road, 0 where there is none yet. */
	w: number;
}
/** Where the road lies, for land and props to ask. Samples of the road's own line, in buckets by x. */
export class Lie {
	private n = 0;
	private a = new Float64Array(400 * 6);
	private b = new Map<number, number[]>();
	private out: Near = { away: 0, y: 0, w: 0 };
	private endX = 0;
	private endZ = 0;
	private endY = 0;
	private p = new THREE.Vector3();
	build(t: Track, from: number, to: number, laid: number) {
		this.n = 0;
		for (const l of this.b.values()) {
			l.length = 0;
		}
		from = Math.max(t.start, from);
		for (let u = from; u <= to && this.n < 400; u += 0.8) {
			const w = 1 - ss(laid, laid + 14, u);
			if (w <= 0) {
				break;
			}
			t.land(u, this.p);
			const h = t.heading(u);
			const i = this.n++ * 6;
			const { a } = this;
			a[i] = this.p.x;
			a[i + 1] = this.p.y;
			a[i + 2] = this.p.z;
			a[i + 3] = Math.sin(h);
			a[i + 4] = Math.cos(h);
			a[i + 5] = w;
			const k = Math.floor(this.p.x / 2);
			let l = this.b.get(k);
			if (!l) {
				l = [];
			}
			this.b.set(k, l);
			l.push(i);
			if (u <= laid) {
				this.endX = this.p.x;
				this.endZ = this.p.z;
				this.endY = this.p.y;
			}
		}
		for (const [k, l] of this.b) {
			if (!l.length) {
				this.b.delete(k);
			}
		}
	}
	near(x: number, z: number): Near {
		let best = 1e9;
		let bi = -1;
		const c = Math.floor(x / 2);
		const { a } = this;
		for (let r = 0; r < 30 && (r - 1) * 2 < Math.min(best, 60); r++) {
			for (const k of r ? [c - r, c + r] : [c]) {
				for (const i of this.b.get(k) ?? []) {
					const d = Math.hypot(x - a[i], z - a[i + 2]);
					if (d < best) {
						best = d;
						bi = i;
					}
				}
			}
		}
		const o = this.out;
		if (bi < 0) {
			o.away = z >= 0 ? 60 : -60;
			o.y = this.endY;
			o.w = 0;
			return o;
		}
		const s = (x - a[bi]) * a[bi + 3] + (z - a[bi + 2]) * a[bi + 4];
		const w = a[bi + 5];
		const d = Math.min(60, best) * (s >= 0 ? 1 : -1);
		o.w = w;
		o.away = d + (1 - w) * 24 * Math.sign(d);
		o.y = a[bi + 1];
		return o;
	}
	/** The line props are strung along, by the stretch of road that runs this way (`sg`). Past the last letter it drifts back to the middle of the country, which is at `mid`. */
	z(x: number, sg = 1, mid = 0) {
		const past = (x - this.endX) * sg;
		const c = Math.floor(x / 2);
		const { a } = this;
		let best = -1;
		for (let r = 0; r < 14 && best < 0; r++) {
			for (const k of r ? [c - r, c + r] : [c]) {
				for (const i of this.b.get(k) ?? []) {
					if (
						a[i + 4] * sg > 0.3 &&
						(best < 0 || Math.abs(a[i] - x) < Math.abs(a[best] - x))
					) {
						best = i;
					}
				}
			}
		}
		if (best < 0) {
			return past > 0 ? mid + (this.endZ - mid) * Math.exp(-past / 26) : mid;
		}
		const z =
			a[best + 2] +
			Math.max(-3, Math.min(3, x - a[best])) * (-a[best + 3] / a[best + 4]);
		const gone = Math.abs(x - a[best]) - 3;
		return gone > 0 ? mid + (z - mid) * Math.exp(-gone / 26) : z;
	}
}
/** Room for a thing to stand: props make way and the ground comes up level under it. */
export interface Room {
	x: number;
	z: number;
	r: number;
	y: number;
}
/** A river, from one side of the country to the other. */
export interface Cut {
	x: number;
	z: number;
	yaw: number;
	half: number;
	y: number;
	ice: number;
}
/** How far the ground is lifted towards the road, so that bodies and road share one floor. */
const LIFT_: Record<string, number> = {
	field: 1.9,
	library: 3.0,
	harbour: 0.5,
};
const FLOOR_: Record<string, number> = {
	field: 0xb89a66,
	library: 0xc9b48a,
	harbour: 0xb7a67e,
	winter: 0xe6edf1,
	nursery: 0xe2c6ae,
	circus: 0xa88862,
	valley: 0x8a9a70,
	mirror: 0xb5aabb,
	last: 0x6a4e42,
};
const LIFT = Object.fromEntries(
	Object.values(PLACES).map((p) => [p.id, LIFT_[p.base]]),
);
const FLOOR = FLOOR_;
/** Half the width of what a wide camera sees at a distance z from the road, with room to spare. */
const reach = (z: number) => Math.max(20, (17 - Math.min(z, 0)) * 0.63 + 8);
const AHEAD = 6;
const COL = 1.5;
const COLS = 118;
const BACK = -84;
const ROWS = [
	120, 92, 70, 53, 40, 30, 24, 19, 15, 12, 9.5, 7.5, 6, 4.8, 3.8, 3, 2.3, 1.7,
	1, 0, -1, -1.7, -2.3, -3, -3.8, -4.8, -6, -7.5, -9.2, -11, -13, -15.3, -18,
	-21, -24.5, -28.5, -33, -38, -44, -51, -59, -68, -78, -90, -104, -122,
];
const blend = (a: number, b: number, k: number) => {
	const c = (s: number) =>
		Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k);
	return (c(16) << 16) | (c(8) << 8) | c(0);
};
/** Whether a kind stands on this stretch of the country. */
const within = (a: Kind["along"], x: number) => {
	if (!a) {
		return true;
	}
	const q = (((x - a[0]) % a[2]) + a[2]) % a[2];
	return q <= a[1] - a[0];
};
const mod = (a: number, n: number) => ((a % n) + n) % n;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => {
	k = Math.max(0, Math.min(1, k));
	return k * k * (3 - 2 * k);
};
/** Where the country's own x and z are in the world: `sg` is 1, or -1 when the road is on its way back. */
interface Frame {
	sg: 1 | -1;
	tx: number;
	tz: number;
}
interface Slot {
	f: Frame;
	n: number;
	patch: number;
	glow: number[];
	shown: boolean;
	x: number;
	y: number;
	z: number;
}
interface Row {
	place: Place;
	kind: Kind;
	crowd: Crowd;
	slots: Slot[];
	lo: number;
	from: number;
}

export class Country {
	readonly root = new THREE.Group();
	readonly sun: Sun;
	readonly dome = new Dome();
	readonly contacts = new Contacts(620);
	readonly halos = new Halos(200);
	/** Which way round it is, which way it was, and the turn in hand. */
	private now: Frame = { sg: 1, tx: 0, tz: 0 };
	private old: Frame = this.now;
	private pivot = { x: 0, z: 0 };
	private next: Frame | null = null;
	private phase = 0;
	private swung = 0;
	private rows: Row[] = [];
	private land: THREE.Mesh;
	private lo = Number.NaN;
	private time = 0;
	private here: Place;
	private was: Place;
	/** Whose light it is. The land changes ahead of the rider, the light when he gets there. */
	private air: Place;
	private edge = -1e9;
	private todo: { row: Row; i: number; at: number }[] = [];
	private cols: number[] = [];
	private sky: Record<string, THREE.Color> = {};
	private flat: Record<string, number> = {};
	private fog = new THREE.Fog(0, 30, 110);
	private crowded = 1;
	readonly lie = new Lie();
	rooms: Room[] = [];
	cuts: Cut[] = [];
	/** The river, worked out at every pixel, because the land's own points are too far apart to draw a bank with. */
	private water = {
		uCut: { value: new THREE.Vector4(0, 0, 0, 0) },
		uIce: { value: 0 },
	};
	constructor(
		readonly scene: THREE.Scene,
		private o: {
			seed?: number;
			first?: string;
			places?: string[];
			shadow?: number;
		} = {},
	) {
		this.sun = new Sun(o.shadow ?? 2048);
		this.sun.add(scene);
		scene.fog = this.fog;
		scene.background = null;
		this.here = this.was = this.air = PLACES[o.first ?? "field"];
		this.land = this.makeLand();
		this.root.add(
			this.land,
			this.dome.mesh,
			this.contacts.mesh,
			this.halos.mesh,
		);
		scene.add(this.root);
		for (const id of o.places ?? Object.keys(PLACES)) {
			for (const kind of PLACES[id].kinds) {
				const m = new Model(kind.floor === undefined ? 0 : kind.floor);
				kind.model(m);
				const half = reach(kind.z[1]);
				const n = Math.ceil((2 * half) / kind.step) + 1;
				const crowd = new Crowd(m.build(), n, !!kind.shadow);
				crowd.mesh.name = `${id}: ${kind.name}`;
				this.rows.push({
					place: PLACES[id],
					kind,
					crowd,
					slots: Array.from({ length: n }, () => ({
						f: this.now,
						n: Number.NaN,
						patch: -1,
						glow: [],
						shown: false,
						x: 0,
						y: 0,
						z: 0,
					})),
					lo: Number.NaN,
					from: half,
				});
				this.root.add(crowd.mesh);
			}
		}
		this.paint(1);
	}
	/** The country's own x. */
	private own(x: number, f = this.now) {
		return (x - f.tx) * f.sg;
	}
	/** What the place itself is like there. Either side of the middle of a bend that turns right round, each way of looking at it has its own land. */
	private lay(p: Place, x: number, z: number, away: number): Land {
		const a = this.next ? this.now : this.old;
		const b = this.next ?? this.now;
		if (a === b) {
			return p.land(this.own(x, a), (z - a.tz) * a.sg, away);
		}
		const k = ss(-7, 7, (z - this.pivot.z) * a.sg);
		if (k <= 0) {
			return p.land(this.own(x, a), (z - a.tz) * a.sg, away);
		}
		const n = p.land(this.own(x, b), (z - b.tz) * b.sg, away);
		if (k >= 1) {
			return n;
		}
		const o = p.land(this.own(x, a), (z - a.tz) * a.sg, away);
		return {
			y: lerp(o.y, n.y, k),
			colour: blend(o.colour, n.colour, k),
			marks: o.marks.map((v, i) => lerp(v, n.marks[i], k)) as Land["marks"],
		};
	}
	private placeAt(x: number) {
		return x < this.edge ? this.was : this.here;
	}
	/** The land at a point, across the border between two places if there is one near. */
	private at(x: number, z: number): Land {
		const { away, y: base, w } = this.lie.near(x, z);
		const m = Math.abs(away);
		const up = base * Math.max(0.25, 1 - m / 60);
		const near = (1 - ss(5, 24, m)) * w;
		const k = smooth((this.own(x) - this.edge) / 14 + 0.5);
		const b = this.lay(this.here, x, z, away);
		let out: Land;
		let floor = FLOOR[this.here.id];
		if (k >= 1 || this.was === this.here) {
			out = {
				y: b.y + up + LIFT[this.here.id] * near,
				colour: b.colour,
				marks: [...b.marks],
			};
		} else {
			const a = this.lay(this.was, x, z, away);
			floor = FLOOR[k > 0.5 ? this.here.id : this.was.id];
			out = {
				y:
					lerp(a.y, b.y, k) +
					up +
					lerp(LIFT[this.was.id], LIFT[this.here.id], k) * near,
				colour: blend(a.colour, b.colour, k),
				marks: a.marks.map((v, i) => lerp(v, b.marks[i], k)) as Land["marks"],
			};
		}
		for (const r of this.rooms) {
			const d = Math.hypot(x - r.x, z - r.z);
			if (d > r.r * 2.8) {
				continue;
			}
			const q = 1 - ss(r.r * 0.75, r.r * 2.7, d);
			out.y = lerp(out.y, r.y, q);
			out.colour = blend(out.colour, floor, q * 0.55);
			out.marks[0] *= 1 - q;
			if (out.y > -3.4 + up) {
				out.marks[2] *= 1 - ss(0.1, 0.5, q);
			}
		}
		for (const c of this.cuts) {
			const along = (x - c.x) * Math.sin(c.yaw) + (z - c.z) * Math.cos(c.yaw);
			const q = Math.abs(
				(x - c.x) * Math.cos(c.yaw) -
					(z - c.z) * Math.sin(c.yaw) -
					Math.sin(along * 0.1) * 2.2 * ss(4, 20, Math.abs(along)),
			);
			const h = c.half * (1 + 0.012 * Math.abs(along));
			if (q > h * 2.6 + 3) {
				continue;
			}
			const bank = 1 - ss(h, h + 3.4, q);
			const level =
				c.y +
				(along < 0
					? Math.min(0, out.y + 2.2 - c.y) * ss(10, 40, -along)
					: -ss(8, 30, along) * 1.2);
			out.y = lerp(out.y, Math.min(out.y, level), bank);
		}
		// the road keeps its own cutting: whatever rises beside it, the words are never buried
		const lip = away > 0 ? 1 - ss(3.2, 7, m) : 1 - ss(0.75, 1.7, m);
		if (lip > 0 && w > 0) {
			out.y = Math.min(out.y, base - 1.25 + (1 - lip * w) * 3);
		}
		return out;
	}
	/** Height of the ground, for standing blocks, creatures and riders on it. */
	ground = (x: number, z: number) => this.at(x, z).y;
	/** Its own clock, for what is stood up in it. */
	get clockNow() {
		return this.time;
	}
	/** It gets light, wherever this is. */
	dawn() {
		this.air = {
			...this.air,
			later: undefined,
			sky: {
				...this.air.sky,
				mist: 0xf3d3a4,
				top: 0x86a9b8,
				sun: 0xffe9c2,
				sunPower: 3.5,
				above: 0xe6e6e2,
				below: 0x8a6a4c,
				disc: 1.2,
				far: 128,
			},
		};
	}
	arrive(id: string) {
		this.air = PLACES[id];
	}
	/** Change the place from `x` on. Anything already standing there is replaced in a wave that spreads from the rider. */
	enter(id: string, at: number) {
		const x = this.own(at);
		if (PLACES[id] === this.here && this.edge > -1e8) {
			return;
		}
		this.was = this.here;
		this.here = PLACES[id];
		this.edge = x;
		this.todo.length = 0;
		this.cols.length = 0;
		for (const row of this.rows) {
			for (let i = 0; i < row.slots.length; i++) {
				const px = row.slots[i].n * row.kind.step;
				if (px > x - 4) {
					this.todo.push({
						row,
						i,
						at: Math.abs(px - x) + Math.abs(row.kind.z[0]) * 0.4,
					});
				}
			}
		}
		this.todo.sort((a, b) => b.at - a.at);
		if (Number.isFinite(this.lo)) {
			for (let k = 0; k < COLS; k++) {
				const c = this.now.sg > 0 ? this.lo + COLS - 1 - k : this.lo + k;
				if (this.own(c * COL) > x - 8) {
					this.cols.push(c);
				}
			}
		}
	}
	/** The road or a thing has changed what stands between x0 and x1. Land and props there are looked at again, nearest first. */
	disturb(x0: number, x1: number, now = false) {
		if (!Number.isFinite(this.lo)) {
			return;
		}
		for (
			let c = Math.min(this.lo + COLS - 1, Math.ceil(x1 / COL));
			c >= Math.max(this.lo, Math.floor(x0 / COL));
			c--
		) {
			if (now) {
				this.column(c);
			} else if (!this.cols.includes(c)) {
				this.cols.push(c);
			}
		}
		const mid = x0;
		for (const row of this.rows) {
			if (row.kind.z[0] < -45) {
				continue;
			}
			for (let i = 0; i < row.slots.length; i++) {
				const f = row.slots[i].f;
				const px = f.sg * row.slots[i].n * row.kind.step + f.tx;
				if (px > x0 - 1 && px < x1 + 1) {
					if (now) {
						this.dress(row, i, -9);
					} else {
						this.todo.push({
							row,
							i,
							at: Math.abs(px - mid) + Math.abs(row.kind.z[0]) * 0.2,
						});
					}
				}
			}
		}
		if (!now) {
			this.todo.sort((a, b) => b.at - a.at);
		}
	}
	/** The road ahead turns right round, about here. */
	round(x: number, z: number) {
		const f = this.now;
		this.pivot = { x, z };
		this.next = {
			sg: -f.sg as 1 | -1,
			tx: x + f.sg * this.own(x),
			tz: z + f.sg * ((z - f.tz) * f.sg),
		};
		this.phase = 0;
		this.swung = 0;
		if (this.edge > -1e8) {
			this.was = this.here;
			this.edge = -1e9;
		}
		this.disturb(x - 95, x + 95);
	}
	/** How far round the rider is, 0 to 1. What the camera has turned away from goes to stand where it is turning to. */
	swing(k: number) {
		const n = this.next;
		if (!n) {
			return;
		}
		this.swung = k;
		const c = this.own(this.pivot.x);
		const flip = (from: number) => {
			for (const row of this.rows) {
				for (let i = 0; i < row.slots.length; i++) {
					const s = row.slots[i];
					const px = s.n * row.kind.step;
					if (s.f !== n && px > from) {
						s.f = n;
						this.todo.push({
							row,
							i,
							at: Math.abs(px - c) + Math.abs(row.kind.z[0]) * 0.4,
						});
					}
				}
			}
			this.todo.sort((a, b) => b.at - a.at);
		};
		if (this.phase === 0 && k > 0.2) {
			this.phase = 1;
			flip(c + 11);
		} else if (this.phase === 1 && k > 0.66) {
			this.phase = 2;
			flip(-1e9);
			this.old = this.now;
			this.now = n;
			this.next = null;
			this.swung = 0;
			this.base += Math.PI;
		}
	}
	/** Which way the light comes from: always over the reader's shoulder. */
	private base = 0;
	/** How far a place is from the middle of the country, towards the reader. */
	off(z: number) {
		return (z - this.now.tz) * this.now.sg;
	}
	/** Begin again in a place, at once. */
	reset(id: string, x = 0) {
		this.now = this.old = { sg: 1, tx: 0, tz: 0 };
		this.next = null;
		this.phase = this.swung = this.base = 0;
		for (const r of this.rows) {
			for (const q of r.slots) {
				q.f = this.now;
			}
		}
		this.rooms.length = this.cuts.length = 0;
		this.was = this.here = this.air = PLACES[id];
		this.edge = -1e9;
		this.todo.length = this.cols.length = 0;
		this.lo = Number.NaN;
		for (const r of this.rows) {
			r.lo = Number.NaN;
		}
		this.paint(1);
		this.update(0, x);
	}
	/** 1 is everything; lower leaves out the smallest and most numerous things. */
	set crowding(k: number) {
		if (k === this.crowded) {
			return;
		}
		this.crowded = k;
		for (const r of this.rows) {
			if (r.kind.step < 3) {
				r.crowd.thin = k;
			}
		}
	}

	private makeLand() {
		const R = ROWS.length;
		const g = new THREE.BufferGeometry();
		const n = COLS * R;
		for (const [k, s] of [
			["position", 3],
			["normal", 3],
			["tint", 4],
			["marks", 4],
		] as const) {
			const a = new THREE.BufferAttribute(
				k === "tint" || k === "marks"
					? new Uint8Array(n * s)
					: new Float32Array(n * s),
				s,
				k === "tint" || k === "marks",
			);
			a.setUsage(THREE.DynamicDrawUsage);
			g.setAttribute(k, a);
		}
		// Two laps of the ring, so any run of columns is one stretch of the index and there is never a seam.
		const idx = new Uint16Array(2 * COLS * (R - 1) * 6);
		let i = 0;
		for (let c = 0; c < 2 * COLS; c++) {
			for (let r = 0; r + 1 < R; r++) {
				const a = (c % COLS) * R + r;
				const b = ((c + 1) % COLS) * R + r;
				idx.set([a, b, a + 1, b, b + 1, a + 1], i);
				i += 6;
			}
		}
		g.setIndex(new THREE.BufferAttribute(idx, 1));
		const m = new THREE.MeshLambertMaterial();
		m.customProgramCacheKey = () => "story-land";
		m.onBeforeCompile = (s) => {
			Object.assign(s.uniforms, kitUniforms, this.water);
			s.vertexShader = s.vertexShader
				.replace(
					"#include <common>",
					"#include <common>\nattribute vec4 tint; attribute vec4 marks; uniform float uTime; varying vec4 vTint; varying vec4 vMarks; varying vec3 vAt;",
				)
				.replace(
					"#include <beginnormal_vertex>",
					/* glsl */
					`vec3 objectNormal = normal; vec3 at = position; float wet = marks.z * ( 1.0 - marks.w );
	if ( wet > 0.01 ) { vec2 a = vec2( 0.42, 0.21 ); vec2 b = vec2( -0.25, 0.5 ); float fa = dot( at.xz, a ) + uTime * 1.1; float fb = dot( at.xz, b ) + uTime * 0.8; at.y += wet * ( sin( fa ) * 0.13 + sin( fb ) * 0.1 ); objectNormal = normalize( mix( objectNormal, vec3( 0.0, 1.0, 0.0 ), wet ) - wet * vec3( cos( fa ) * a.x * 0.13 + cos( fb ) * b.x * 0.1, 0.0, cos( fa ) * a.y * 0.13 + cos( fb ) * b.y * 0.1 ) * 2.6 ); }`,
				)
				.replace(
					"#include <begin_vertex>",
					"vec3 transformed = at; vTint = tint; vMarks = marks; vAt = position;",
				);
			s.fragmentShader = s.fragmentShader
				.replace(
					"#include <common>",
					/* glsl */
					`#include <common>
uniform float uTime; varying vec4 vTint; varying vec4 vMarks; varying vec3 vAt; uniform vec4 uCut; uniform float uIce;
float hash( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1137 ) ); p += dot( p, p.yx + 19.19 ); return fract( p.x * p.y * 7.31 ); }
float grain( vec2 p ) { vec2 i = floor( p ); vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }`,
				)
				.replace(
					"#include <color_fragment>",
					/* glsl */
					`
	vec3 tinted = vTint.rgb; vec4 mk = vMarks; if ( uCut.w > 0.0 ) { vec2 d = vAt.xz - uCut.xy; float c = cos( uCut.z ); float s = sin( uCut.z ); float al = d.x * s + d.y * c; float aq = abs( d.x * c - d.y * s - sin( al * 0.1 ) * 2.2 * smoothstep( 4.0, 20.0, abs( al ) ) ); float h = uCut.w * ( 1.0 + 0.012 * abs( al ) ); float e = aq - h + ( sin( al * 0.9 ) + sin( al * 2.3 + 1.0 ) * 0.5 ) * 0.12; float in1 = smoothstep( 0.25, -0.25, e ); tinted = mix( tinted, vec3( 0.62, 0.52, 0.36 ), smoothstep( 1.6, 0.2, e ) * 0.6 ); tinted = mix( tinted, mix( vec3( 0.32, 0.50, 0.49 ), vec3( 0.66, 0.80, 0.82 ), uIce ), in1 ); mk.xy *= 1.0 - smoothstep( 2.4, 0.4, e ); mk.z = max( mk.z, in1 ); mk.w = max( mk.w, in1 * uIce ); }
	diffuseColor.rgb = tinted * ( tinted * 0.94 + 0.06 ); vec2 q = vAt.xz; float near = 1.0 - smoothstep( 25.0, 70.0, length( vFogRay ) );
	float g = grain( q * vec2( 0.35, 0.9 ) ) * 0.6 + grain( q * vec2( 1.7, 3.1 ) ) * 0.4; diffuseColor.rgb *= 0.88 + 0.24 * mix( 0.5, g, 0.4 + 0.6 * near );
	float rowsF = q.y * 1.5 + sin( q.x * 0.09 ) * 1.6; float rowsW = fwidth( rowsF ); float printW = fwidth( q.y ) * 1.9;
	if ( mk.x > 0.01 ) { float f = rowsF; float w = rowsW; float r = abs( fract( f ) - 0.5 ) * 2.0; diffuseColor.rgb *= 1.0 - mk.x * 0.26 * smoothstep( 0.35, 0.75, r ) * ( 1.0 - smoothstep( 0.25, 0.7, w ) ); }
	if ( mk.y > 0.01 ) { float f = q.y * 1.9; float w = printW; float l = floor( f ); float s = q.x * 1.15 + hash( vec2( l, 3.0 ) ) * 9.0; float word = step( 0.16, hash( vec2( floor( s ), l ) ) ) * step( 0.2, fract( s ) ); float tall = 0.13 + 0.13 * hash( vec2( floor( q.x * 9.0 ), l + 0.5 ) ); word *= mix( 1.0, step( 0.22, fract( q.x * 9.0 ) ), near ); float line = smoothstep( tall, tall - max( w, 0.03 ), abs( fract( f ) - 0.42 ) ); diffuseColor.rgb *= 1.0 - smoothstep( 0.8, 1.0, mk.y ) * 0.5 * line * word * ( 1.0 - smoothstep( 0.4, 0.9, w ) ); }
	float wet = mk.z; float foam = 0.0; float pixel = fwidth( q.y ); if ( wet > 0.01 ) { vec2 u = q * vec2( 0.32, 1.05 ) + vec2( uTime * 0.16, sin( uTime * 0.21 + q.x * 0.12 ) * 0.7 ); float r = grain( u ) + 0.5 * grain( u * 2.3 + 7.0 ); float soft = 0.03 + pixel * 0.9; float line = smoothstep( soft, 0.0, abs( r - 0.79 ) - 0.012 ) * min( 1.0, 0.045 / soft ) * ( 0.3 + 0.7 * near ); float lap = smoothstep( 0.12, 0.45, wet ) * smoothstep( 0.93, 0.6, wet + 0.12 * sin( uTime * 1.3 + q.x * 0.6 ) ); foam = clamp( line * 0.5 * smoothstep( 0.9, 1.0, wet ) + lap * 0.85, 0.0, 1.0 ); foam *= 1.0 - mk.w; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.78, 0.82, 0.73 ), foam ); if ( mk.w > 0.01 ) { float cr = abs( grain( q * 0.42 + 3.0 ) - 0.5 ) + abs( grain( q * 1.3 ) - 0.5 ) * 0.25; float crack = smoothstep( 0.05, 0.02, cr ) * near; vec3 ice = mix( vec3( 0.42, 0.62, 0.68 ), vec3( 0.80, 0.90, 0.92 ), grain( q * vec2( 0.5, 0.8 ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, mix( ice, vec3( 0.95 ), crack ), mk.w ); wet *= 1.0 - mk.w * 0.6; } }`,
				)
				.replace(
					"#include <aomap_fragment>",
					`reflectedLight.indirectDiffuse *= vTint.a; reflectedLight.directDiffuse *= 0.55 + 0.45 * vTint.a;
	#ifdef USE_FOG
	if ( wet > 0.01 ) { vec3 v = normalize( vFogRay ); float fr = pow( 1.0 - max( -v.y, 0.0 ), 4.0 ); totalEmissiveRadiance += wet * ( 1.0 - foam ) * fr * mistColour( vec3( v.x, -v.y, v.z ), fogColor ) * 0.42; }
	#endif`,
				);
		};
		const mesh = new THREE.Mesh(g, m);
		mesh.frustumCulled = false;
		mesh.receiveShadow = true;
		mesh.name = "land";
		return mesh;
	}
	private column(c: number) {
		const R = ROWS.length;
		const g = this.land.geometry;
		const pos = g.getAttribute("position") as THREE.BufferAttribute;
		const nor = g.getAttribute("normal") as THREE.BufferAttribute;
		const tint = g.getAttribute("tint") as THREE.BufferAttribute;
		const marks = g.getAttribute("marks") as THREE.BufferAttribute;
		const slot = mod(c, COLS) * R;
		const x = c * COL;
		const lz = this.lie.z(x, this.now.sg, this.now.tz);
		for (let r = 0; r < R; r++) {
			const z =
				ROWS[r] +
				this.now.tz +
				(Math.abs(ROWS[r]) < 20
					? (lz - this.now.tz) * (1 - Math.abs(ROWS[r]) / 20)
					: 0);
			const l = this.at(x, z);
			const e = 0.6;
			const hx = this.at(x + e, z).y;
			const hz = this.at(x, z + e).y;
			const nx = -(hx - l.y) / e;
			const nz = -(hz - l.y) / e;
			const k = 1 / Math.hypot(nx, 1, nz);
			const j = slot + r;
			// The blocks shade the ground they stand on.
			const n0 = this.lie.near(x, z);
			const away = Math.abs(n0.away);
			const under =
				1 - (0.5 * smooth(1.6 - away) + 0.12 * smooth((4 - away) / 3)) * n0.w;
			pos.setXYZ(j, x, l.y, z);
			nor.setXYZ(j, nx * k, k, nz * k);
			tint.setXYZW(
				j,
				((l.colour >> 16) & 255) / 255,
				((l.colour >> 8) & 255) / 255,
				(l.colour & 255) / 255,
				under,
			);
			marks.setXYZW(j, ...l.marks);
		}
		for (const a of [pos, nor, tint, marks]) {
			a.addUpdateRange(slot * a.itemSize, R * a.itemSize);
			a.needsUpdate = true;
		}
	}
	private drop(row: Row, i: number) {
		const s = row.slots[i];
		if (!s.shown) {
			return;
		}
		s.shown = false;
		row.crowd.hide(i);
		this.contacts.give(s.patch);
		s.patch = -1;
		for (const g of s.glow) {
			this.halos.give(g);
		}
		s.glow.length = 0;
	}
	private dress(row: Row, i: number, born: number) {
		const s = row.slots[i];
		const k = row.kind;
		const r = new Rng(
			Math.imul((this.o.seed ?? 1) + 77, 73856093) ^
				Math.imul(s.n + 4096, 19349663) ^
				Math.imul(this.rows.indexOf(row) + 5, 83492791),
		);
		r.next();
		const p = spot(k, s.n, r);
		if (
			!p.here ||
			!within(k.along, s.n * k.step) ||
			this.placeAt(p.x) !== row.place
		) {
			this.drop(row, i);
			return;
		}
		const F = s.f;
		p.x = F.sg * p.x + F.tx;
		if (F.sg < 0) {
			p.yaw += Math.PI;
		}
		const far = Math.abs(p.z);
		const z =
			F.sg * p.z +
			F.tz +
			(far < 60
				? (this.lie.z(p.x, F.sg, F.tz) - F.tz) * (1 - ss(36, 60, far))
				: 0);
		const base = this.lie.near(p.x, z);
		const roadY = base.y;
		if (
			far < 45 &&
			Math.abs(base.away) < Math.min(far, Math.abs(k.z[0])) * 0.78
		) {
			this.drop(row, i);
			return;
		}
		if (!k.air || p.air < 7) {
			for (const q of this.rooms) {
				if (Math.hypot(p.x - q.x, z - q.z) < q.r * (far > 14 ? 1.25 : 1.12)) {
					this.drop(row, i);
					return;
				}
			}
		}
		const land = this.at(p.x, z);
		const y = k.air ? roadY + p.air : land.y - (k.sink ?? 0) * p.size;
		if (
			!k.air &&
			(this.cuts.some(
				(c) =>
					Math.abs(
						(p.x - c.x) * Math.cos(c.yaw) - (z - c.z) * Math.sin(c.yaw),
					) <
					c.half * 1.6 + 2.5 + 0.03 * Math.abs(z - c.z),
			) ||
				(k.sink === undefined && land.marks[2] > 0.5))
		) {
			this.drop(row, i);
			return;
		}
		if (
			s.shown &&
			born > 0 &&
			Math.abs(s.x - p.x) + Math.abs(s.y - y) + Math.abs(s.z - z) < 0.12
		) {
			return;
		}
		this.drop(row, i);
		s.x = p.x;
		s.y = y;
		s.z = z;
		row.crowd.put(
			i,
			p.x,
			y,
			z,
			[p.size, p.size * p.tall, p.size],
			p.yaw,
			p.own,
			k.does ?? 0,
			(k.speed ?? 1) * (0.8 + p.own * 0.4),
			born,
		);
		s.shown = true;
		if (k.patch) {
			s.patch = this.contacts.take();
			const e = 0.8;
			const n = new THREE.Vector3(
				-(this.at(p.x + e, z).y - land.y) / e,
				1,
				-(this.at(p.x, z + e).y - land.y) / e,
			).normalize();
			this.contacts.put(
				s.patch,
				p.x,
				land.y + 0.03,
				z,
				k.patch * p.size,
				k.patch * p.size * 0.72,
				n,
			);
		}
		if (k.glow) {
			for (const [at, rad, c, power] of k.glow) {
				const g = this.halos.take();
				s.glow.push(g);
				const cy = Math.cos(p.yaw);
				const sy = Math.sin(p.yaw);
				this.halos.put(
					g,
					p.x + (at[0] * cy + at[2] * sy) * p.size,
					y + at[1] * p.size * p.tall,
					z + (at[2] * cy - at[0] * sy) * p.size,
					rad * p.size,
					c,
					power,
				);
			}
		}
	}
	/** How far on it is in this place, 0 when we arrive to 1: the light and the weather change with it. */
	hour = 0;
	private tone = new THREE.Color();
	private tone2 = new THREE.Color();
	private paint(k: number) {
		const s: Sky = this.air.sky;
		const l = this.air.later ?? [];
		const q = this.hour * l.length;
		const i = Math.min(l.length - 1, Math.floor(q));
		const m = l[i];
		const e = m ? smooth(q - i) : 0;
		const w: Sky = m ? (l[i - 1] ?? s) : s;
		const f = this.flat;
		const c = this.sky;
		for (const n of ["mist", "top", "sun", "above", "below"] as const) {
			c[n] ??= new THREE.Color();
			const to = this.tone.set(w[n]);
			if (e) {
				to.lerp(this.tone2.set((m as Sky)[n]), e);
			}
			if (k >= 1) {
				c[n].copy(to);
			} else {
				c[n].lerp(to, k);
			}
		}
		for (const n of [
			"near",
			"far",
			"sunPower",
			"fill",
			"disc",
			"roof",
		] as const) {
			const v = e ? lerp(w[n], (m as Sky)[n], e) : w[n];
			f[n] = k >= 1 || f[n] === undefined ? v : lerp(f[n], v, k);
		}
		kitUniforms.uWind.value =
			k >= 1 ? this.air.wind : lerp(kitUniforms.uWind.value, this.air.wind, k);
		this.fog.color.copy(c.mist);
		this.fog.near = f.near;
		this.fog.far = f.far;
		this.sun.light.color.copy(c.sun);
		this.sun.light.intensity = f.sunPower;
		this.sun.fill.color.copy(c.above);
		this.sun.fill.groundColor.copy(c.below);
		this.sun.fill.intensity = f.fill;
		const u = this.dome.uniforms;
		u.uMist.value.copy(c.mist).convertLinearToSRGB();
		u.uTop.value.copy(c.top).convertLinearToSRGB();
		u.uDisc.value = f.disc;
		u.uRoof.value = f.roof;
	}
	update(dt: number, x: number, y = 0, z = 0) {
		const c = this.cuts[this.cuts.length - 1];
		if (c) {
			this.water.uCut.value.set(c.x, c.z, c.yaw, c.half);
			this.water.uIce.value +=
				(c.ice - this.water.uIce.value) * (1 - Math.exp(-dt * 5));
		} else {
			this.water.uCut.value.w = 0;
			this.water.uIce.value = 0;
		}
		this.time += dt;
		kitUniforms.uTime.value =
			this.dome.uniforms.uTime.value =
			this.halos.uniforms.uTime.value =
				this.time;
		if (dt > 0) {
			this.paint(1 - Math.exp(-dt * 1.4));
		}
		this.sun.follow(x, y, z);
		const a = this.base + Math.PI * smooth(this.swung);
		if (a) {
			const l = this.sun.light;
			const c = Math.cos(a);
			const s = Math.sin(a);
			for (const p of [l.position, l.target.position]) {
				const dx = p.x - x;
				const dz = p.z - z;
				p.x = x + dx * c + dz * s;
				p.z = z - dx * s + dz * c;
			}
			l.updateMatrixWorld();
			l.target.updateMatrixWorld();
		}
		const lo = Math.floor((x + BACK) / COL);
		if (lo !== this.lo) {
			const first = !Number.isFinite(this.lo) || Math.abs(lo - this.lo) >= COLS;
			const a = first ? lo : Math.max(lo, this.lo + COLS);
			const b = first ? lo + COLS : lo + COLS;
			if (!first && lo < this.lo) {
				for (let c = lo; c < this.lo; c++) {
					this.column(c);
				}
			}
			for (let c = a; c < b; c++) {
				this.column(c);
			}
			this.lo = lo;
			this.land.geometry.setDrawRange(
				mod(lo, COLS) * (ROWS.length - 1) * 6,
				(COLS - 1) * (ROWS.length - 1) * 6,
			);
		}
		for (const row of this.rows) {
			const n = row.slots.length;
			const l = Math.floor((this.own(x) + AHEAD - row.from) / row.kind.step);
			if (l === row.lo) {
				continue;
			}
			const first = !Number.isFinite(row.lo) || Math.abs(l - row.lo) >= n;
			for (
				let k = first ? l : l > row.lo ? row.lo + n : l;
				k < (first || l > row.lo ? l + n : row.lo);
				k++
			) {
				const i = mod(k, n);
				row.slots[i].n = k;
				row.slots[i].f = this.now;
				this.dress(row, i, -9);
			}
			row.lo = l;
		}
		for (let k = 0; k < 5 && this.cols.length; k++) {
			this.column(this.cols.pop() as number);
		}
		for (let k = 0; k < 16 && this.todo.length; k++) {
			const t = this.todo.pop() as { row: Row; i: number };
			this.dress(t.row, t.i, this.time);
		}
	}
	/** Show every kind for one frame, so the graphics card has seen it all before play. */
	showAll(on: boolean) {
		for (const r of this.rows) {
			r.crowd.show(on);
		}
	}
	get counts() {
		return this.rows
			.filter((r) => r.crowd.live > 0)
			.map((r) => ({
				name: r.crowd.mesh.name,
				n: r.crowd.mesh.count,
				tris: ((r.crowd.geometry.index as THREE.BufferAttribute).count / 3) | 0,
				total:
					(((r.crowd.geometry.index as THREE.BufferAttribute).count / 3) *
						r.crowd.mesh.count) |
					0,
				shadow: r.crowd.mesh.castShadow,
			}));
	}
	dispose() {
		for (const r of this.rows) {
			r.crowd.dispose();
		}
		for (const m of [
			this.land,
			this.dome.mesh,
			this.contacts.mesh,
			this.halos.mesh,
		]) {
			m.geometry.dispose();
			(m.material as THREE.Material).dispose();
		}
		this.contacts.mesh.dispose();
		this.sun.light.shadow.dispose();
		this.root.removeFromParent();
	}
}
