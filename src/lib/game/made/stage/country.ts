// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The country the road goes through. It has no limit: the road may turn any way
 * it likes.
 *
 * The country is a fixed place and the road is only a guest in it. Land and
 * props are conveyors along x: a fixed number of columns and slots that are
 * moved ahead of the rider once he has passed them, so nothing is ever made or
 * thrown away while playing. They no longer ask "how far is this from the road
 * at my x", which needs a road that is a function of x, but "how far is this
 * from the nearest bit of road", which does not (`Lie`). Ahead of the last
 * letter there is no road yet, so the land is wild there, and it settles round
 * the road as the sentence is laid. The road can also turn right round and go
 * back the way it came. The camera is always on the rider's right, so it then
 * looks at a side of the country nobody has built. `round` gives the country a
 * second frame, the first one turned half a turn about the middle of the bend,
 * and while the camera swings, slots that have gone out of sight on one side
 * are stood up again on the other. Nothing is ever drawn twice (`Frame`). When
 * the place changes, slots are redressed a few per frame, nearest first, and
 * the new country grows up around the road.
 */
import * as THREE from "three";
import { Rng } from "../../util";
import { DUST } from "../bodies/fx";
import { GIVE, weight } from "../bodies/heavy";
import { GROUND_PARS } from "../places/ground";
import type { Far } from "../places/shapes";
import { GRAIN } from "../road/grain";
import { Crowd, kitUniforms, single } from "../road/kit";
import { AIR, Contacts, Dome, Halos, ROOM, type Sky, Sun } from "../road/light";
import { type Land, spot } from "../road/places";
import { Hall } from "./library/hall";
import { BAY } from "./library/shelves";
import { DECK, FAR, NEAR } from "./library/viaduct";
import { dressed, LOOK } from "./look";
import { farShape, kindShape, PLACES, type Place } from "./places";
import type { Sight as Kind } from "./scenery";
import type { Track } from "./track";

const clampK = (v: number) => Math.max(0, Math.min(1, v));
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
/**
 * Where the road lies, for land and props to ask. Samples of the road's own
 * line, in buckets by x.
 */
export class Lie {
	private n = 0;
	private a = new Float64Array(400 * 6);
	private b = new Map<number, number[]>();
	/** What was last asked. */
	readonly out: Near = { away: 0, y: 0, w: 0 };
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
				this.b.set(k, (l = []));
			}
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
		/*
		 * asked for some ten thousand times when the land changes: so squares, and
		 * nothing made on the way
		 */
		let best = 1e18;
		let bi = -1;
		const c = Math.floor(x / 2);
		const { a } = this;
		for (let r = 0; r < 30; r++) {
			const q = (r - 1) * 2;
			if (q > 0 && q * q >= best) {
				break;
			}
			for (let e = r ? 0 : 1; e < 2; e++) {
				const l = this.b.get(e ? c + r : c - r);
				if (l) {
					for (let j = 0; j < l.length; j++) {
						const i = l[j];
						const dx = x - a[i];
						const dz = z - a[i + 2];
						const d = dx * dx + dz * dz;
						if (d < best) {
							best = d;
							bi = i;
						}
					}
				}
			}
		}
		best = Math.sqrt(best);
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
	/**
	 * The line props are strung along, by the stretch of road that runs this way
	 * (`sg`). Past the last letter it drifts back to the middle of the country,
	 * which is at `mid`.
	 */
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
/**
 * Room for a thing to stand: props make way and the ground comes up level under
 * it.
 */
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
/**
 * How far the ground is lifted towards the road, so that bodies and road share
 * one floor.
 */
const LIFT = Object.fromEntries(
	Object.values(PLACES).map((p) => [p.id, p.hall ? 0 : p.rise]),
);
const FLOOR = Object.fromEntries(
	Object.entries(LOOK.places).map(([id, p]) => [id, p.floor]),
);
/**
 * Half the width of what a wide camera sees at a distance z from the road, with
 * room to spare.
 */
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
const clamp01 = (k: number) => Math.max(0, Math.min(1, k));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => {
	k = Math.max(0, Math.min(1, k));
	return k * k * (3 - 2 * k);
};
/**
 * Where the country's own x and z are in the world: `sg` is 1, or -1 when the
 * road is on its way back.
 */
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
interface Giant {
	place: Place;
	far: Far;
	mesh: THREE.Mesh;
}
interface Row {
	/**
	 * Its own number, whatever order places come in: the dice for where things
	 * stand are thrown with it.
	 */
	no: number;
	place: Place;
	kind: Kind;
	crowd: Crowd;
	slots: Slot[];
	lo: number;
	from: number;
}

const NUMBER = new Map<Kind, number>(
	Object.values(PLACES)
		.flatMap((p) => p.kinds)
		.map((k, i) => [k, i]),
);

export class Country {
	readonly root = new THREE.Group();
	readonly sun: Sun;
	readonly dome = new Dome();
	readonly contacts = new Contacts(620);
	readonly halos = new Halos(200);
	/** Only once it is needed. */
	hall: Hall | null = null;
	/** Where its doors are, while there are any ahead. */
	get gate() {
		return this.hall?.gate ?? null;
	}
	/** What it does to the world around it. Set for it. */
	puff: Hall["puff"] = () => {};
	thud: Hall["thud"] = () => {};
	/** Which way round it is, which way it was, and the turn in hand. */
	private now: Frame = { sg: 1, tx: 0, tz: 0 };
	private old: Frame = this.now;
	private pivot = { x: 0, z: 0 };
	private next: Frame | null = null;
	private phase = 0;
	private swung = 0;
	private rows: Row[] = [];
	giants: Giant[] = [];
	private stood = 0;
	private standing = "";
	private rises: Record<string, number> = {};
	private height = 0;
	private surf = {
		uBorder: { value: new THREE.Vector4(-1e9, 1, 0, 0) },
		uVeil: { value: new THREE.Vector4() },
	};
	private land: THREE.Mesh;
	private lo = Number.NaN;
	private time = 0;
	private here: Place;
	private was: Place;
	/**
	 * Whose light it is. The land changes ahead of the rider, the light when he
	 * gets there.
	 */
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
	/**
	 * The river, worked out at every pixel, because the land's own points are too
	 * far apart to draw a bank with.
	 */
	private water = {
		uCut: { value: new THREE.Vector4(0, 0, 0, 0) },
		uIce: { value: 0 },
		uBank: { value: new THREE.Vector3(0.62, 0.52, 0.36) },
		uPool: { value: new THREE.Vector3(0.32, 0.5, 0.49) },
		uHall: { value: 0 },
	};
	constructor(
		readonly scene: THREE.Scene,
		private o: {
			seed?: number;
			first?: string;
			places?: string[];
			shadow?: number;
			/**
			 * Without anything standing in it yet: `begin` does that, when the shapes
			 * have come.
			 */
			bare?: boolean;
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
		if (!o.bare) {
			this.begin(o.first ?? "field");
		}
	}
	begin(id: string) {
		this.here = this.was = this.air = PLACES[id];
		this.add(id);
		this.paint(1);
	}
	/**
	 * Have a place ready: everything that stands in it is there, and nothing of
	 * it is shown yet. Asked for well ahead (`main.ts`), and at the border
	 * whatever happens. Gives back what is new, for whoever wants to send it to
	 * the card.
	 */
	add(id: string): THREE.Object3D[] {
		if (this.has.has(id)) {
			return [];
		}
		this.has.add(id);
		const place = PLACES[id];
		const out: THREE.Object3D[] = [];
		for (const kind of place.kinds) {
			/* both are in `physics/lines.ts` now */
			if (kind.name === "wires" || kind.name === "rooks") {
				continue;
			}
			const half = reach(kind.z[1]) * (kind.wide ?? 1);
			const n = Math.ceil((2 * half) / kind.step) + 1;
			const crowd = new Crowd(kindShape(id, kind), n, !!kind.shadow);
			crowd.mesh.name = `${id}: ${kind.name}`;
			this.rows.push({
				no: NUMBER.get(kind) as number,
				place,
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
			if (kind.step < 3) {
				crowd.thin = this.crowded;
			}
			this.root.add(dressed(crowd.mesh, "props"));
			out.push(crowd.mesh);
		}
		this.rows.sort((a, b) => a.no - b.no);
		for (const far of place.far) {
			const mesh = single(farShape(id, far));
			mesh.name = `${id}: ${far.name}`;
			mesh.frustumCulled = false;
			mesh.visible = false;
			mesh.receiveShadow = true;
			this.giants.push({ place, far, mesh });
			this.root.add(dressed(mesh, "props"));
			out.push(mesh);
		}
		if (place.hall && !this.hall) {
			const h = (this.hall = new Hall());
			h.puff = (...a) => this.puff(...a);
			h.thud = (...a) => this.thud(...a);
			h.find = (name) => {
				const r = this.rows.find((r) => r.kind.name === name && r.place.hall);
				return r ? { crowd: r.crowd, slots: r.slots } : null;
			};
			h.spares((name) => h.find(name)?.crowd.geometry ?? null);
			h.root.visible = false;
			this.root.add(h.root);
			out.push(h.root);
		}
		return out;
	}
	private has = new Set<string>();
	/**
	 * The ones that go along with him. In a new place they come up out of the
	 * ground, and the old ones go down into it.
	 */
	private carry(dt: number, x: number, y: number, z: number, turn: number) {
		this.hauling(dt);
		const here = this.air.id;
		this.height = dt > 0 ? lerp(y, this.height, Math.exp(-dt * 0.9)) : y;
		const mx = this.own(x);
		for (const g of this.giants) {
			const { far, mesh, place } = g;
			let k = this.rises[place.id] ?? 0;
			const on = place.id === here;
			if (far === place.far[0]) {
				k = dt > 0 ? clamp01(k + (on ? dt / 1.6 : -dt / 0.9)) : on ? 1 : 0;
				this.rises[place.id] = k;
			}
			const t = this.leaving.t;
			const stops = place.id === "circus" && this.goes("circus", "winter");
			const falls = place.id === "harbour" && this.goes("harbour", "valley");
			if (stops) {
				k = t < 5 ? 1 : 0;
			}
			if (falls) {
				k = t < 3.6 ? 1 : 0;
			}
			if ((stops || falls) && far === place.far[0]) {
				this.rises[place.id] = k;
			}
			mesh.visible = k > 0;
			if (!mesh.visible) {
				continue;
			}
			const e = 1 - (1 - k) ** 3;
			const p = mx * (1 - far.follow);
			let dx = far.at[0] - p;
			if (far.every) {
				dx = mod(dx + far.every / 2, far.every) - far.every / 2;
			} else if (far.ring) {
				dx = 0;
			} else {
				dx = far.at[0];
			}
			const c = Math.cos(turn);
			const s = Math.sin(turn);
			mesh.position.set(
				x + dx * c + far.at[2] * s,
				this.height + far.at[1] - (1 - e) * 70,
				z * 0 +
					this.now.tz * (far.follow < 1 ? 1 : 0) +
					(far.follow < 1 ? 0 : z) -
					dx * s +
					far.at[2] * c,
			);
			mesh.rotation.y =
				turn +
				(far.yaw ?? 0) +
				(far.ring ? mod(mx / far.ring, (Math.PI * 2) / 12) : 0);
			mesh.scale.setScalar(far.size ?? 1);
			if (far.name === "the ring") {
				const h = this.haul;
				mesh.position.y -=
					62 *
					h.down *
					h.down; /* it does not come closer: he stands before it, and his light is not behind a wall */
			}
			if (far.name === "the sea, standing") {
				mesh.scale.y *= this.stretch;
			}
			mesh.rotation.x = 0;
			if (stops) {
				const q = Math.max(0, t - 2.3);
				mesh.position.y -= 9.8 * q * q;
				mesh.rotation.x = -0.02 * q * q;
			}
			if (falls) {
				const q = clamp01(t / 1.7);
				const a = q * q;
				const w = Math.max(0, t - 1.5);
				if (far.name === "the sea, standing") {
					mesh.scale.y = 1 - 0.86 * a;
					mesh.position.z += 34 * a;
					mesh.position.y -= 9.8 * w * w * 1.4;
				} else {
					mesh.position.y -= 16 * a + 9.8 * w * w * 1.4;
					mesh.position.z += 22 * a;
					mesh.rotation.z = -0.5 * a;
				}
			}
			mesh.updateMatrixWorld();
			if (far.name === "somebody") {
				mesh.visible = false;
			}
			/* whoever has the picture has it to himself */
			if (far.name === "the full stop") {
				if (this.stopGone) {
					mesh.visible = false;
				} else {
					const v = mesh.position;
					this.stopAt.copy(v);
					this.stopR = 40 * (far.size ?? 1);
				}
			}
		}
	}
	/** Somebody else has it now (`finale.ts`). */
	stopGone = false;
	/** The sky it is on its way to. */

	/** Is any of a ball in the picture, or close to it? */
	sees(p: THREE.Vector3, r: number) {
		this.eyeball.center.copy(p);
		this.eyeball.radius = r;
		return this.view.intersectsSphere(this.eyeball);
	}
	private eyeball = new THREE.Sphere();
	/**
	 * Which of its scenes the circus shows, and how far each piece of it has been
	 * hauled: the ring of seats down, or close; the teeth up into the dark.
	 */
	private act_ = 0;
	private haul = { down: 0, close: 0, up: 0, teeth: 0 };
	set(n: number) {
		if (this.air.id !== "circus") {
			return;
		}
		if (n !== this.act_) {
			this.act_ = n;
			const o = PLACES.circus;
			const tint = [
				null,
				{ mist: 0x232a40, top: 0x070a14 },
				{ mist: 0x7a3a16, top: 0x1c0d08 },
			][n];
			this.air = tint
				? { ...o, sky: { ...o.sky, ...(tint as Partial<Sky>) } }
				: o;
		}
	}
	private hauling(dt: number) {
		const h = this.haul;
		if (this.air.id !== "circus") {
			this.act_ = 0;
		}
		const n = this.act_;
		const go = (a: number, b: number, k: number) =>
			a + (b - a) * (dt > 0 ? 1 - Math.exp(-dt * k) : 1);
		h.down = go(h.down, n === 1 ? 1 : 0, 1.1);
		h.close = go(h.close, n === 2 ? 1 : 0, 1.3);
		h.up = go(h.up, n > 0 ? 1 : 0, 1.5);
		h.teeth = go(h.teeth, n === 2 ? 1 : 0, 1.2);
		for (const r of this.rows) {
			if (r.place.id === "circus") {
				if (r.kind.name === "teeth above" || r.kind.name === "the lip") {
					r.crowd.mesh.position.y = 46 * h.up * h.up;
				} else if (r.kind.name === "teeth below") {
					r.crowd.mesh.position.y = -26 * h.teeth;
				}
			}
		}
	}
	get skyTo() {
		return this.air.sky;
	}
	/**
	 * For the sky: where the full stop is, so that the light can get round it.
	 */
	stopAt = new THREE.Vector3(0, 0, -1);
	stopR = 40;
	/** The country's own x. */
	private own(x: number, f = this.now) {
		return (x - f.tx) * f.sg;
	}
	/**
	 * What the place itself is like there. Either side of the middle of a bend
	 * that turns right round, each way of looking at it has its own land.
	 */
	private lay(p: Place, x: number, z: number, away: number): Land {
		const l = this.bare(p, x, z, away);
		l.colour = LOOK.land(l.colour, p.id);
		return l;
	}
	private bare(p: Place, x: number, z: number, away: number): Land {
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
	/**
	 * Where the land does not go with the road: it stays as low as it was, or
	 * lies so far under it. From x `a` to x `b`, whichever way he runs.
	 */
	dips: { a: number; b: number; stays?: number; deep?: number }[] = [];
	private under(x: number, road: number) {
		let y = road;
		for (const d of this.dips) {
			const lo = Math.min(d.a, d.b);
			const hi = Math.max(d.a, d.b);
			if (x < lo || x > hi) {
				continue;
			}
			const k = ss(0, 3.2, x - lo) * ss(0, 3.2, hi - x);
			y = Math.min(
				y,
				lerp(
					road,
					d.stays !== undefined
						? Math.min(road, d.stays)
						: road - (d.deep ?? 0),
					k,
				),
			);
		}
		return y;
	}
	/**
	 * Air that belongs to no place: under water, down a shaft. Nothing given, it
	 * is the place's own again.
	 */
	weather(sky: Partial<Sky> | null, dry = false) {
		if (sky && dry && this.air.id === "mirror") {
			return;
		}
		/*
		 * the lake is one finger deep: whoever goes under in it comes out in the
		 * same picture, and not in the green of the sea, where he stayed for forty
		 * seconds
		 */
		for (const r of this.rows) {
			if (r.kind.name === "rain") {
				r.crowd.thin = dry ? 0 : this.crowded;
			}
		}
		const a = PLACES[this.air.id] ?? this.air;
		this.air = sky ? { ...a, later: undefined, sky: { ...a.sky, ...sky } } : a;
	}
	private placeAt(x: number) {
		return x < this.edge ? this.was : this.here;
	}
	/**
	 * The land at a point, across the border between two places if there is one
	 * near.
	 */
	private at(x: number, z: number, mesh = false): Land {
		const { away, y: road, w } = this.lie.near(x, z);
		const base = this.dips.length ? this.under(x, road) : road;
		const hall = this.placeAt(this.own(x)).hall;
		const m = Math.abs(away);
		const up = base * Math.max(0.25, 1 - m / 60);
		const near = (1 - ss(5, 24, m)) * w;
		const k =
			this.here.hall || this.was.hall
				? smooth((this.own(x) - this.edge) / 5 + (this.here.hall ? -0.1 : 1))
				: smooth((this.own(x) - this.edge) / 14 + 0.5);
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
		if (hall) {
			if (away < 0) {
				out.y = Math.min(out.y, base - 2.4);
			}
			/*
			 * there is no ground: there is the road's own deck, a drum of books under
			 * whoever is waiting, and the floor a long way down
			 */
			if (!mesh) {
				let top = away > -FAR && away < -NEAR && w > 0.35 ? base - DECK : -1e9;
				for (const r of this.rooms) {
					if (Math.hypot(x - r.x, z - r.z) < r.r * 1.12) {
						top = Math.max(top, r.y);
					}
				}
				if (top > -1e8) {
					out.y = top;
					out.colour = FLOOR[this.placeAt(this.own(x)).id];
				}
			}
			for (const c of this.cuts) {
				const al = (x - c.x) * Math.sin(c.yaw) + (z - c.z) * Math.cos(c.yaw);
				const q = Math.abs(
					(x - c.x) * Math.cos(c.yaw) -
						(z - c.z) * Math.sin(c.yaw) -
						Math.sin(al * 0.1) * 2.2 * ss(4, 20, Math.abs(al)),
				);
				const h = c.half * (1 + 0.012 * Math.abs(al));
				out.y = lerp(out.y, c.y - 0.12, 1 - ss(h + 0.9, h + 1.6, q));
			}
			return out;
		}
		for (const r of this.rooms) {
			const d = Math.hypot(x - r.x, z - r.z);
			if (d > r.r * 2.8) {
				continue;
			}
			const own = k > 0.5 ? this.here : this.was;
			const stack = own.steep;
			const q =
				own.surf === 6
					? 1 -
						ss(
							r.r * 0.85,
							r.r * 1.12,
							d + Math.sin(x * 0.9) * 0.5 + Math.sin(z * 1.3 + 1) * 0.4,
						)
					: stack
						? 1 -
							ss(
								r.r * 1.0,
								r.r * 1.28,
								d + Math.sin(Math.atan2(z - r.z, x - r.x) * 5) * r.r * 0.07,
							)
						: 1 - ss(r.r * 0.75, r.r * 2.7, d);
			out.y = lerp(out.y, r.y, q);
			out.colour = blend(out.colour, floor, q * 0.55);
			out.marks[0] *= 1 - q;
			if (
				out.y > -3.4 + up &&
				own.surf !==
					6 /* in the mirror it is water all the same: one finger deep */
			) {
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
		// the road keeps its own cutting: whatever rises beside it, the words are
		// never buried
		const lip =
			away > 0
				? 1 -
					ss(
						24,
						36,
						m,
					) /* on the reader's side it lies low as far as he stands */
				: 1 - ss(0.75, 1.7, m);
		if (lip > 0 && w > 0) {
			out.y = Math.min(out.y, base - 1.25 + (1 - lip * w) * 3);
		}
		/*
		 * and beyond it nothing stands up before whoever is over the edge of the
		 * land
		 */
		if (away < 0 || m > 36) {
			out.y = Math.min(out.y, base + 0.6 + m * 0.02);
			/*
			 * a plain, out where he stands: level, so that his feet are on it, and
			 * the edge of it is one line
			 */
			const k = ss(34, 60, m);
			if (k > 0) {
				out.y = lerp(out.y, base - 2.4, k);
			}
		}
		return out;
	}
	/** Height of the ground, for standing blocks, creatures and riders on it. */
	ground = (x: number, z: number) => this.at(x, z).y;
	/** Where he is. */
	lookX = 0;
	/** Told when the land between two x has changed. */
	changed: (x0: number, x1: number) => void = () => {};
	/** Where the masts of the dead line stand, in order. */
	masts(): { x: number; y: number; z: number }[] {
		const o: { x: number; y: number; z: number }[] = [];
		for (const r of this.rows) {
			if (r.kind.name === "mast") {
				for (const s of r.slots) {
					if (s.shown) {
						o.push({ x: s.x, y: s.y, z: s.z });
					}
				}
			}
		}
		return o.sort((a, b) => a.x - b.x);
	}
	/** The wind of the place it is, now. */
	get wind() {
		return kitUniforms.uWind.value;
	}
	/** Its own clock, for what is stood up in it. */
	get clockNow() {
		return this.time;
	}
	/** It gets light, wherever this is. */
	dawn() {
		this.air = {
			...this.air,
			later: undefined,
			sky: { ...this.air.sky, ...LOOK.dawn },
		};
	}
	arrive(id: string) {
		this.air = PLACES[id];
	}
	/**
	 * The same, all at once, while nobody can see it (`passage.ts`): the sky, the
	 * light, what stands about, what stands far off.
	 */
	settle(id: string) {
		if (this.air.id !== id) {
			this.arrive(id);
		}
		this.inside = true;
		this.paint(1);
		for (const g of this.giants) {
			this.rises[g.place.id] = g.place.id === id ? 1 : 0;
		}
		this.todo.length = 0;
		for (const row of this.rows) {
			if (row.place === this.here || row.place === this.was) {
				for (let i = 0; i < row.slots.length; i++) {
					if (Number.isFinite(row.slots[i].n)) {
						this.todo.push({
							row,
							i,
							at: Math.abs(row.slots[i].n * row.kind.step - this.own(this.meX)),
						});
					}
				}
			}
		}
		this.todo.sort((a, b) => b.at - a.at);
	}
	/** How many of what stands about may be set up in a frame. */
	rush = 16;
	/** He is through its doors, if it has any. */
	inside = false;
	private get seen() {
		return this.air.hall && !this.inside ? this.was.id : this.air.id;
	}
	/**
	 * Leaving one place for the next is something that happens. Two are sketched:
	 * the sea falls into the valley, and the fire stops for the winter. Any other
	 * pair rises and sinks.
	 */
	private leaving = { from: "", to: "", t: 99 };
	private goes(from: string, to: string) {
		return (
			this.leaving.from === from && this.leaving.to === to && this.leaving.t < 6
		);
	}
	/**
	 * Change the place from `x` on. Anything already standing there is replaced
	 * in a wave that spreads from the rider.
	 */
	enter(
		id: string,
		at: number,
		road?: { y: number; z: number; heading: number },
	) {
		this.add(id);
		if (PLACES[id].hall && this.here !== PLACES[id] && road) {
			/* the field runs on to the doors, and stops there */
			const on = 20 * this.now.sg;
			at += on;
			this.hall?.enter(at, road.y - 2.2, road.z - Math.tan(road.heading) * on);
		}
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
	/**
	 * The road or a thing has changed what stands between x0 and x1. Land and
	 * props there are looked at again, nearest first.
	 */
	disturb(x0: number, x1: number, now = false) {
		this.changed(x0, x1);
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
	/**
	 * How far round the rider is, 0 to 1. What the camera has turned away from
	 * goes to stand where it is turning to.
	 */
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
		this.add(id);
		this.hall?.clear();
		this.time = 0;
		this.now = this.old = { sg: 1, tx: 0, tz: 0 };
		this.next = null;
		this.phase = this.swung = this.base = 0;
		for (const r of this.rows) {
			for (const q of r.slots) {
				q.f = this.now;
			}
		}
		this.rooms.length = this.cuts.length = this.dips.length = 0;
		this.leaving.t = 99;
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
	private view = new THREE.Frustum();
	private pv = new THREE.Matrix4();
	private heavy: Crowd[] | null = null;
	/** After the camera has moved. */
	cull(c: THREE.PerspectiveCamera) {
		if (!this.heavy || this.heavyOf !== this.rows.length) {
			this.heavyOf = this.rows.length;
			this.heavy = this.rows
				.filter((r) => {
					const g = r.crowd.geometry;
					return (
						r.crowd.max <= 12 &&
						(g.index ? g.index.count : g.getAttribute("position").count) > 9000
					);
				})
				.map((r) => r.crowd);
		}
		this.view.setFromProjectionMatrix(
			this.pv.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse),
		);
		for (const k of this.heavy) {
			k.cull(this.view, this.away);
		}
		for (const r of this.rows) {
			const k = r.crowd;
			if (this.heavy.includes(k)) {
				continue;
			}
			if (this.away && this.tall(r)) {
				k.cull(this.view, this.away);
				this.held.add(k);
			} else if (this.held.delete(k)) {
				k.fit();
			}
		}
	}
	/** Told what may not stand there now (`staging.ts`). */
	away: ((p: THREE.Vector3) => boolean) | null = null;
	private held = new Set<Crowd>();
	private tall(r: Row) {
		const g = r.crowd.geometry;
		if (!g.boundingBox) {
			g.computeBoundingBox();
		}
		return (
			Math.max(
				(g.boundingBox as THREE.Box3).max.y,
				-(g.boundingBox as THREE.Box3).min.y,
			) > 1.6
		);
	}
	private heavyOf = 0;
	/**
	 * 1 is everything; lower leaves out the smallest and most numerous things.
	 */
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
		// Two laps of the ring, so any run of columns is one stretch of the index
		// and there is never a seam.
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
		m.customProgramCacheKey = () => "story-land-nine";
		m.onBeforeCompile = (s) => {
			Object.assign(s.uniforms, kitUniforms, this.water, this.surf, weight);
			s.vertexShader = s.vertexShader
				.replace(
					"#include <common>",
					`
#include <common>
						${GIVE}
						attribute vec4 tint;
						attribute vec4 marks;
						uniform float uTime;
						varying vec4 vTint;
						varying vec4 vMarks;
						varying vec3 vAt;
						varying float vSunk;
						varying vec3 vNow;
					`,
				)
				.replace(
					"#include <beginnormal_vertex>",
					/* glsl */ `
						vec3 objectNormal = normal;
						vec3 at = position;
						float wet = marks.z * ( 1.0 - marks.w );
						if ( wet > 0.01 ) {
							vec2 a = vec2( 0.42, 0.21 );
							vec2 b = vec2( -0.25, 0.5 );
							float fa = dot( at.xz, a ) + uTime * 1.1;
							float fb = dot( at.xz, b ) + uTime * 0.8;
							at.y += wet * ( sin( fa ) * 0.13 + sin( fb ) * 0.1 );
							objectNormal = normalize( mix( objectNormal, vec3( 0.0, 1.0, 0.0 ), wet ) - wet * vec3( cos( fa ) * a.x * 0.13 + cos( fb ) * b.x * 0.1, 0.0, cos( fa ) * a.y * 0.13 + cos( fb ) * b.y * 0.1 ) * 2.6 );
						}
					`,
				)
				.replace(
					"#include <begin_vertex>",
					`
						vSunk = sunk( position.xz );
						at.y -= vSunk;
						vec3 transformed = at;
						vTint = tint;
						vMarks = marks;
						vAt = position;
						vNow = at;
					`,
				);
			s.fragmentShader = s.fragmentShader
				.replace(
					"#include <common>",
					/* glsl */ `
#include <common>
						uniform float uTime;
						varying vec4 vTint;
						varying vec4 vMarks;
						varying vec3 vAt;
						varying float vSunk;
						varying vec3 vNow;
						uniform vec4 uCut;
						uniform float uIce;
						uniform vec3 uBank;
						uniform vec3 uPool;
						uniform float uHall;
						uniform vec4 uBlow;
						uniform vec4 uLoom;
						uniform float uLoomK;
						float hash( vec2 p ) {
							p = fract( p * vec2( 0.1031, 0.1137 ) );
							p += dot( p, p.yx + 19.19 );
							return fract( p.x * p.y * 7.31 );
						}
						${GRAIN}
						float grain( vec2 p ) {
							return grain2( p );
						}
						${GROUND_PARS}`,
				)
				.replace(
					"#include <color_fragment>",
					/* glsl */ `
						vec3 tinted = vTint.rgb;
						vec4 mk = vMarks;
						if ( veiled( vAt ) > 0.5 ) {
							tinted = uVeil.yzw * ( 0.85 + 0.3 * grain( vAt.xz * 0.11 ) );
							mk = vec4( 0.0 );
						}
						if ( uCut.w > 0.0 ) {
							vec2 d = vAt.xz - uCut.xy;
							float c = cos( uCut.z );
							float s = sin( uCut.z );
							float al = d.x * s + d.y * c;
							float aq = abs( d.x * c - d.y * s - sin( al * 0.1 ) * 2.2 * smoothstep( 4.0, 20.0, abs( al ) ) );
							float h = uCut.w * ( 1.0 + 0.012 * abs( al ) );
							float e = aq - h + ( sin( al * 0.9 ) + sin( al * 2.3 + 1.0 ) * 0.5 ) * 0.12;
							float in1 = smoothstep( 0.25, -0.25, e );
							tinted = mix( tinted, uBank, smoothstep( 1.6, 0.2, e ) * 0.6 );
							tinted = mix( tinted, mix( uPool, vec3( 0.66, 0.80, 0.82 ), uIce ), in1 );
							mk.xy *= 1.0 - smoothstep( 2.4, 0.4, e );
							mk.z = max( mk.z, in1 );
							mk.w = max( mk.w, in1 * uIce );
						}
						float surfK = surfAt( vAt );
						if ( surfK > 5.5 && surfK < 6.5 && ( ( mk.z > 0.5 && mk.w < 0.5 ) || veiled( vAt ) > 0.5 ) ) discard;
						/* and land that belongs to the next place, or the last, is water too as long as he is here */ vec3 flatN = normalize( cross( dFdx( vNow ), dFdy( vNow ) ) );
#ifdef USE_FOG
						gAns = answer( cameraPosition + vFogRay );
						gOpen = smoothstep( -0.04, 0.12, vFogRay.y / length( vFogRay ) );
#endif
						ground( tinted, mk, vNow, 1.0 - abs( flatN.y ), surfK, uTime );
						diffuseColor.rgb = tinted * ( tinted * 0.94 + 0.06 );
						vec2 q = vAt.xz;
						float near = 1.0 - smoothstep( 25.0, 70.0, length( vFogRay ) );
						float g = grain( q * vec2( 0.35, 0.9 ) ) * 0.6 + grain( q * vec2( 1.7, 3.1 ) ) * 0.4;
						diffuseColor.rgb *= 0.88 + 0.24 * mix( 0.5, g, 0.4 + 0.6 * near );
						float rowsF = q.y * 0.8 + sin( q.x * 0.09 ) * 1.2;
						float rowsW = fwidth( rowsF );
						float printW = fwidth( q.y ) * 1.9;
						if ( mk.x > 0.01 ) {
							float f = rowsF;
							float w = rowsW;
							float r = abs( fract( f ) - 0.5 ) * 2.0;
							diffuseColor.rgb *= 1.0 - mk.x * ( 0.05 + 0.13 * gOpen ) * smoothstep( 0.35, 0.75, r ) * ( 1.0 - smoothstep( 0.25, 0.7, w ) );
						}
						if ( mk.y > 0.01 ) {
							float f = q.y * 1.9;
							float w = printW;
							float l = floor( f );
							float s = q.x * 1.15 + hash( vec2( l, 3.0 ) ) * 9.0;
							float word = step( 0.16, hash( vec2( floor( s ), l ) ) ) * step( 0.2, fract( s ) );
							float tall = 0.13 + 0.13 * hash( vec2( floor( q.x * 9.0 ), l + 0.5 ) );
							word *= mix( 1.0, step( 0.22, fract( q.x * 9.0 ) ), near );
							float line = smoothstep( tall, tall - max( w, 0.03 ), abs( fract( f ) - 0.42 ) );
							diffuseColor.rgb *= 1.0 - smoothstep( 0.8, 1.0, mk.y ) * ( 0.16 + 0.16 * gOpen ) * line * word * ( 1.0 - smoothstep( 0.4, 0.9, w ) );
						}
						float wet = mk.z;
						float foam = 0.0;
						float pixel = fwidth( q.y );
						if ( wet > 0.01 ) {
							vec2 u = q * vec2( 0.32, 1.05 ) + vec2( uTime * 0.16, sin( uTime * 0.21 + q.x * 0.12 ) * 0.7 );
							float r = grain( u ) + 0.5 * grain( u * 2.3 + 7.0 );
							float soft = 0.03 + pixel * 0.9;
							float line = smoothstep( soft, 0.0, abs( r - 0.79 ) - 0.012 ) * min( 1.0, 0.045 / soft ) * ( 0.3 + 0.7 * near );
							float lap = smoothstep( 0.12, 0.45, wet ) * smoothstep( 0.93, 0.6, wet + 0.12 * sin( uTime * 1.3 + q.x * 0.6 ) );
							foam = clamp( line * 0.5 * smoothstep( 0.9, 1.0, wet ) + lap * 0.85, 0.0, 1.0 );
							foam *= 1.0 - mk.w;
							diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.78, 0.82, 0.73 ), foam );
							if ( mk.w > 0.01 ) {
								float cr = abs( grain( q * 0.42 + 3.0 ) - 0.5 ) + abs( grain( q * 1.3 ) - 0.5 ) * 0.25;
								float crack = smoothstep( 0.05, 0.02, cr ) * near;
								vec3 ice = mix( vec3( 0.42, 0.62, 0.68 ), vec3( 0.80, 0.90, 0.92 ), grain( q * vec2( 0.5, 0.8 ) ) );
								diffuseColor.rgb = mix( diffuseColor.rgb, mix( ice, vec3( 0.95 ), crack ), mk.w );
								wet *= 1.0 - mk.w * 0.6;
							}
						}
					`,
				)
				.replace(
					"#include <normal_fragment_maps>",
					/* glsl */ `
#include <normal_fragment_maps>
						if ( uCut.w > 0.0 && vAt.y > -26.0 ) {
							vec3 fl = normalize( cross( dFdx( vNow ), dFdy( vNow ) ) );
							if ( fl.y < 0.0 ) fl = -fl;
							float st = smoothstep( 0.12, 0.35, 1.0 - fl.y );
							if ( st > 0.0 && uHall > 0.5 ) {
								/* the sides of the channel: courses of shut books, as the road has, and wet */ float cy = vNow.y / 0.8;
								float row = floor( cy );
								float cx = ( vNow.x + vNow.z ) / 4.6 + hash( vec2( row, 2.0 ) ) * 3.0;
								float hf = fract( cy );
								float t = hash( vec2( floor( cx ), row ) );
								vec3 b = mix( mix( vec3( 0.10, 0.082, 0.06 ), vec3( 0.24, 0.205, 0.15 ), grain( vec2( cx * 2.0, cy * 14.0 ) ) ), vec3( 0.035, 0.030, 0.026 ), max( step( 0.6, t ), step( 0.80, hf ) ) );
								b *= 1.0 - 0.7 * smoothstep( 0.03, 0.0, min( fract( cx ), 1.0 - fract( cx ) ) );
								b *= 0.7 + 0.5 * grain( vec2( cx * 6.0, cy * 0.12 ) );
								diffuseColor.rgb = mix( diffuseColor.rgb, b, st );
								normal = normalize( mix( normal, normalize( ( viewMatrix * vec4( fl, 0.0 ) ).xyz ), st ) );
								wet *= 1.0 - st;
							}
						}
						if ( vSunk > 0.02 ) {
							vec3 fl = normalize( cross( dFdx( vNow ), dFdy( vNow ) ) );
							if ( fl.y < 0.0 ) fl = -fl;
							float steep = 1.0 - fl.y;
							float st = smoothstep( 0.08, 0.3, steep );
							normal = normalize( mix( normal, normalize( ( viewMatrix * vec4( fl, 0.0 ) ).xyz ), smoothstep( 0.02, 0.4, vSunk ) ) );
							float bed = grain( vec2( ( vNow.x + vNow.z ) * 0.35, vNow.y * 2.6 ) );
							diffuseColor.rgb = mix( diffuseColor.rgb, ( surfK > 4.5 && surfK < 5.5 ? mix( vec3( 0.36, 0.52, 0.64 ), vec3( 0.80, 0.90, 0.97 ), bed ) : surfK > 2.5 && surfK < 3.5 ? mix( vec3( 0.13, 0.12, 0.22 ), vec3( 0.42, 0.42, 0.62 ), bed ) : mix( vec3( 0.10, 0.095, 0.09 ), vec3( 0.36, 0.33, 0.28 ), bed ) ), st );
							float cr = abs( grain( vAt.xz * 0.55 + 11.0 ) - 0.5 ) + abs( grain( vAt.xz * 1.9 ) - 0.5 ) * 0.22;
							diffuseColor.rgb *= 1.0 - 0.85 * smoothstep( 0.045, 0.02, cr ) * smoothstep( 0.05, 0.6, vSunk );
							gEdge += ( bed - 0.5 ) * 0.4 * st;
						}
					`,
				)
				.replace(
					"#include <aomap_fragment>",
					`
						reflectedLight.indirectDiffuse *= vTint.a;
						reflectedLight.directDiffuse *= 0.55 + 0.45 * vTint.a;
						{
							vec2 ld = ( vAt.xz - uLoom.xy ) / uLoom.zw;
							float le = length( ld ) + ( grain( vAt.xz * 0.5 ) - 0.5 ) * 0.12;
							reflectedLight.directDiffuse *= 1.0 - uLoomK * smoothstep( 1.02, 0.98, le );
						}
						totalEmissiveRadiance += gGlow;
						{
							float bl = length( vAt.xz - uBlow.xy ) - uBlow.z;
							float bf = uBlow.w * exp( -bl * bl * 0.5 );
							totalEmissiveRadiance += uAir[ 13 ].rgb * uAir[ 13 ].w * bf * 0.22 * smoothstep( 0.35, 0.6, grain( vAt.xz * vec2( 0.8, 1.6 ) ) );
						}
#ifdef USE_FOG
						if ( wet > 0.01 ) {
							vec3 v = normalize( vFogRay );
							float fr = pow( 1.0 - max( -v.y, 0.0 ), 4.0 );
							totalEmissiveRadiance += wet * ( 1.0 - foam ) * fr * mistColour( vec3( v.x, -v.y, v.z ), fogColor , 0.6 ) * 0.42;
						}
#endif`,
				);
		};
		const mesh = new THREE.Mesh(g, m);
		mesh.frustumCulled = false;
		mesh.receiveShadow = true;
		mesh.name = "land";
		return dressed(mesh, "land");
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
			const l = this.at(x, z, true);
			const away = Math.abs(this.lie.out.away);
			const under_ = this.lie.out.w;
			const e = 0.6;
			const hx = this.at(x + e, z, true).y;
			const hz = this.at(x, z + e, true).y;
			const nx = -(hx - l.y) / e;
			const nz = -(hz - l.y) / e;
			const k = 1 / Math.hypot(nx, 1, nz);
			const j = slot + r;
			// The blocks shade the ground they stand on.
			const under =
				1 - (0.5 * smooth(1.6 - away) + 0.12 * smooth((4 - away) / 3)) * under_;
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
				Math.imul(row.no + 5, 83492791),
		);
		r.next();
		const p = spot(k, s.n, r);
		if (
			!p.here ||
			!within(k.along, s.n * k.step) ||
			this.placeAt(p.x) !== row.place ||
			(row.place.id !== this.seen &&
				!(row.place.hall && this.here === row.place))
		) {
			/* what belongs to a place is seen in it, and from nowhere else */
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
		/*
		 * nothing grows between the reader and the words: what stands on his side
		 * keeps its head under the feet of the letters, and goes where there is no
		 * room for that
		 */
		if (!k.air && base.away > 0 && base.away < 18 && base.w > 0.1) {
			const g = row.crowd.geometry;
			if (!g.boundingBox) {
				g.computeBoundingBox();
			}
			const top = (g.boundingBox as THREE.Box3).max.y * p.size * p.tall;
			const room = roadY - 1.05 - y;
			if (room < 0.16 * top) {
				this.drop(row, i);
				return;
			}
			if (top > room) {
				p.tall *= room / top;
			}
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
	/**
	 * How far on it is in this place, 0 when we arrive to 1: the light and the
	 * weather change with it.
	 */
	hour = 0;
	private tone = new THREE.Color();
	private tone2 = new THREE.Color();
	/**
	 * What the lamp needs of a place: the colour, strength and width of its low
	 * light, and how dark the other side is.
	 */
	readonly light = {
		low: new THREE.Color(0.8, 0.7, 0.55),
		lowK: 0.8,
		lowWide: 0.5,
		lee: 0.8,
		lowIn: 0,
	};
	/** Whose light it is. */
	get lit() {
		return this.air.id;
	}
	/** What is too large to come and go, drawn this much higher. */
	stretch = 1;
	private mood = {
		g: [1, 1, 1, 0],
		d: [0, 0, 0, 0],
		a: [0.49, 0.19, -0.88],
		lie: 1,
	};
	private black = 1;
	private paint(k: number) {
		const g = this.gate;
		const out = !!this.air.before && !!g && !this.inside;
		const s: Sky = out ? (this.air.before as Sky) : (this.air.sky as Sky);
		const l = out ? [] : (this.air.later ?? []);
		if (g && this.air.hall && !out && k < 1) {
			k = Math.min(1, k * 2);
		}
		const q = this.hour * l.length;
		const i = Math.min(l.length - 1, Math.floor(q));
		const m = l[i];
		const e = m ? smooth(q - i) : 0;
		const w: Sky = m ? (l[i - 1] ?? s) : s;
		const f = this.flat;
		const c = this.sky;
		for (const n of [
			"mist",
			"top",
			"sun",
			"above",
			"below",
			"glow",
			"beam",
		] as const) {
			c[n] ??= new THREE.Color();
			const to = this.tone.set(w[n] ?? 0xffffff);
			if (e) {
				to.lerp(this.tone2.set((m as Sky)[n] ?? 0xffffff), e);
			}
			if (k >= 1) {
				c[n].copy(to);
			} else {
				c[n].lerp(to, k);
			}
		}
		const M = this.mood;
		const { g: gw, d, a } = M;
		const ez = (o: number, v: number) => (k >= 1 ? v : lerp(o, v, k));
		const hex = (h: number, i: number) => ((h >> (16 - 8 * i)) & 255) / 255;
		const gl = w.glow ?? 0xffffff;
		for (let j = 0; j < 3; j++) {
			gw[j] = ez(gw[j], hex(gl, j));
		}
		gw[3] = ez(gw[3], w.glowPower ?? 0);
		M.lie = ez(M.lie, w.lie ?? 1);
		const dp = w.deep ?? w.mist;
		for (let j = 0; j < 3; j++) {
			d[j] = ez(d[j], hex(dp, j));
		}
		d[3] = ez(d[3], w.deepness ?? 0);
		const at = w.glowAt ?? [0.42, 0.16, -0.76];
		const al = Math.hypot(...at);
		const tn = this.base + Math.PI * smooth(this.swung);
		const gc = Math.cos(tn);
		const gs = Math.sin(tn);
		const gx = at[0] / al;
		const gy = at[1] / al;
		const gz = at[2] / al;
		a[0] = ez(a[0], gx * gc + gz * gs);
		a[1] = ez(a[1], gy);
		a[2] = ez(a[2], gz * gc - gx * gs);
		AIR[20].set(gw[0], gw[1], gw[2], gw[3]);
		AIR[21].set(a[0], a[1], a[2], M.lie);
		AIR[22].set(d[0], d[1], d[2], d[3]);
		/* a black giant is as black in the snow as it is at dusk */
		const ab = w.above;
		const lum =
			(hex(ab, 0) ** 2.2 * 0.21 +
				hex(ab, 1) ** 2.2 * 0.72 +
				hex(ab, 2) ** 2.2 * 0.07) *
			w.fill;
		this.black = ez(this.black, Math.min(1.25, 0.42 / Math.max(lum, 0.05)));
		AIR[58].set(this.black, 0, 0, 0);
		for (const n of [
			"near",
			"far",
			"sunPower",
			"fill",
			"disc",
			"roof",
			"lid",
			"stars",
			"flip",
			"ring",
			"glowing",
			"beams",
		] as const) {
			const wn = w[n] ?? 0;
			const v = e ? lerp(wn, (m as Sky)[n] ?? 0, e) : wn;
			f[n] = k >= 1 || f[n] === undefined ? v : lerp(f[n], v, k);
		}
		{
			const g = this.light;
			const at = (n: "lowK" | "lowWide" | "lee" | "lowIn", d: number) => {
				const v = e
					? lerp(w[n] ?? s[n] ?? d, (m as Sky)[n] ?? s[n] ?? d, e)
					: (w[n] ?? s[n] ?? d);
				g[n] = k >= 1 ? v : lerp(g[n], v, k);
			};
			at("lowK", 0.8);
			at("lowWide", 0.5);
			at("lee", 0.8);
			at("lowIn", 0);
			const to = this.tone.setHex(
				w.low ?? s.low ?? 0xd8b48c,
				THREE.LinearSRGBColorSpace,
			);
			if (e) {
				to.lerp(
					this.tone2.setHex(
						(m as Sky).low ?? s.low ?? 0xd8b48c,
						THREE.LinearSRGBColorSpace,
					),
					e,
				);
			}
			if (k >= 1) {
				g.low.copy(to);
			} else {
				g.low.lerp(to, k);
			}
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
		{
			const fl = LOOK.places[this.air.id].floor;
			const q = DUST.uDust.value;
			const v = (i: number) => (((fl >> (16 - 8 * i)) & 255) / 255) ** 2 * 1.05;
			q.set(ez(q.x, v(0)), ez(q.y, v(1)), ez(q.z, v(2)));
			const B = this.water.uBank.value;
			const P = this.water.uPool.value;
			const h = (c: number, i: number) => ((c >> (16 - 8 * i)) & 255) / 255;
			for (const [i, n] of ["x", "y", "z"].entries()) {
				const a = n as "x";
				B[a] = ez(B[a], h(fl, i) * 0.92);
				P[a] = ez(P[a], h(w.top, i) * 0.45 + h(w.mist, i) * 0.4);
			}
		}
		u.uRoof.value = f.roof;
		u.uLid.value = f.lid;
		u.uStars.value = f.stars;
		u.uFlip.value = f.flip;
		u.uRing.value = f.ring;
		const rgb = (to: Float32Array, c: THREE.Color, a: number, m = 1) => {
			const q = this.tone.copy(c).convertLinearToSRGB();
			to[0] = q.r * m;
			to[1] = q.g * m;
			to[2] = q.b * m;
			to[3] = a;
		};
		rgb(ROOM.glow, c.glow, f.glowing);
		rgb(ROOM.beamC, c.beam, Math.min(1, f.beams * 5));
		ROOM.source[3] = lerp(4, 6.5, clampK(f.roof));
		ROOM.beam[0] = BAY;
		ROOM.beam[1] = 0.4;
		ROOM.beam[2] = f.beams;
		ROOM.beam[3] = this.now.tx - BAY * 0.26;
	}
	/**
	 * What everybody who is not on the road stands on, where there is no ground.
	 * It stops short of the words; and under somebody who is on the road it only
	 * makes the road wider.
	 */
	private stands(): Room[] {
		const out: Room[] = [];
		for (let i = this.rooms.length - 1; i >= 0 && out.length < 10; i--) {
			const r = this.rooms[i];
			if (!this.placeAt(this.own(r.x)).hall) {
				continue;
			}
			const n = this.lie.near(r.x, r.z);
			const far = -n.away;
			if (n.w < 0.6) {
				const full = r.r * 1.12;
				const fits = Math.min(
					full,
					Math.max(1.5, Math.abs(n.away) - 24 * (1 - n.w) - 1.4),
				);
				out.push({ ...r, r: full, x: r.x + (full - fits) * this.now.sg });
			} else if (far > 2.6) {
				out.push({ ...r, r: Math.min(r.r * 1.1, far - 1.5) });
			} else {
				out.push({ ...r, r: r.r * 1.1, y: Math.min(r.y, n.y - DECK - 0.03) });
			}
		}
		return out;
	}
	/** The air is clear as far as the road, however far back the eye has gone. */
	clear(d: number) {
		const k = Math.max(0, d * 1.06 - this.fog.near);
		this.fog.near += k;
		this.fog.far += k;
	}
	/**
	 * In the mirror there is no land to be seen, only the sky again: so it is not
	 * drawn. A frozen river is.
	 */
	private bareOf() {
		this.land.visible = this.air.id !== "mirror" || this.cuts.length > 0;
	}
	private meX = 0;
	private meAt = { x: 0, z: 0 };
	update(dt: number, x: number, y = 0, z = 0) {
		this.water.uHall.value = this.here.hall ? 1 : 0;
		this.meX = this.meAt.x = x;
		this.meAt.z = z;
		if (
			this.hall &&
			(this.hall.root.visible =
				this.hasHall && (!!this.here.hall || !!this.air.hall))
		) {
			this.hall.update(
				dt,
				this.meAt,
				this.now.sg,
				this.cuts[this.cuts.length - 1],
				this.stands(),
				!!this.cuts.length &&
					!!this.placeAt(this.own(this.cuts[this.cuts.length - 1].x)).hall,
			);
		}
		const c = this.cuts[this.cuts.length - 1];
		if (c) {
			this.water.uCut.value.set(c.x, c.z, c.yaw, c.half);
			this.water.uIce.value +=
				(c.ice - this.water.uIce.value) * (1 - Math.exp(-dt * 5));
		} else {
			this.water.uCut.value.w = 0;
			this.water.uIce.value = 0;
		}
		this.lookX = x;
		this.leaving.t += dt;
		const halt = this.goes("circus", "winter") && this.leaving.t < 1.7;
		if (!halt) {
			this.time += dt;
		}
		kitUniforms.uTime.value =
			this.dome.uniforms.uTime.value =
			this.halos.uniforms.uTime.value =
				this.time;
		if (dt > 0) {
			const t = this.leaving.t;
			const rate = this.goes("circus", "winter")
				? t < 0.35
					? 0
					: 7
				: this.goes("harbour", "valley")
					? t < 0.9
						? 0.25
						: 2.2
					: 1.4;
			this.paint(1 - Math.exp(-dt * rate));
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
		this.carry(dt, x, y, z, a);
		this.bareOf();
		{
			const b = this.surf.uBorder.value;
			b.set(
				this.edge * this.now.sg + this.now.tx,
				this.now.sg,
				this.was.surf,
				this.here.surf,
			);
			if (this.edge < -1e8) {
				b.set(-1e9, 1, this.here.surf, this.here.surf);
			}
			const v = this.surf.uVeil.value;
			const f = FLOOR[this.air.id];
			v.set(
				this.edge < -1e8 ||
					this.here === this.was ||
					this.here.hall ||
					this.was.hall
					? 0
					: this.air.id === this.here.id
						? -1
						: 1,
				((f >> 16) & 255) / 255,
				((f >> 8) & 255) / 255,
				(f & 255) / 255,
			);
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
		for (let k = 0; k < this.rush && this.todo.length; k++) {
			const t = this.todo.pop() as { row: Row; i: number };
			this.dress(t.row, t.i, this.time);
		}
	}
	/**
	 * Show every kind for one frame, so the graphics card has seen it all before
	 * play.
	 */
	/** Whether there is any of it in reach. */
	private get hasHall() {
		return !!this.here.hall || !!this.was.hall;
	}
	/** The road has been laid as far as `u1`. */
	laid(t: Track, u0: number, u1: number) {
		if (this.hasHall) {
			this.hall?.road(t, u0, u1, (x) => !!this.placeAt(this.own(x)).hall);
		}
	}
	showAll(on: boolean) {
		for (const g of this.giants) {
			g.mesh.visible = on || (this.rises[g.place.id] ?? 0) > 0;
		}
		this.hall?.showAll(on);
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
	/**
	 * The sky has to know where the eye is, to put the light behind the full
	 * stop.
	 */
	eye(p: THREE.Vector3) {
		const d = this.stopAt.clone().sub(p);
		const l = d.length();
		d.multiplyScalar(1 / l);
		this.dome.uniforms.uStop.value.set(
			d.x,
			d.y,
			d.z,
			Math.asin(Math.min(1, this.stopR / l)),
		);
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
