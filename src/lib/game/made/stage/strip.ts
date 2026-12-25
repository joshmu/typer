// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Lanes: two or three roads side by side, each saying where it goes. Mine is
 * the clearest thing there is; the others are dimmer, never cross it, and can
 * be read before they can be taken. What a lane is worth is shown before it is
 * read: somebody standing at the end of a clause, a lantern, a hand, a hole, a
 * door with other weather in it. This holds where everything of one set of
 * lanes stands and what it looks like; `stage.ts` lays the letters and takes
 * him from one to another. Which lanes there are, and what they are worth, is
 * the core's (`Lanes` in `../paths.ts`).
 */
import * as THREE from "three";
import type { State } from "../../contract";
import {
	borrow,
	flat,
	foot,
	give,
	heavy,
	scaleOf,
	type Told,
} from "../../scene/cast";
import { MAT } from "../places/surface";
import { Model, single, type V3 } from "../road/kit";
import type { Cell, Lane, Lanes } from "../rules/paths";
import { placeOf } from "./places";

/** Where a lane lies from the middle one: up, and away from the reader. */
export const SPOT: Record<Lane["side"], readonly [up: number, away: number]> = {
	mid: [0, 0],
	above: [2.95, 0.9],
	below: [-2.6, -0.25],
	left: [0.95, 5.0],
	right: [-0.9, -4.4],
};
/** No road between one clause and the next: this is where he jumps. */
export const LEAP = 3.3;
/** How long, before the first of them, the road takes to rise. */
export const RAMP = 7;

const limb = (
	m: Model,
	a: V3,
	b: V3,
	r0: number,
	r1: number,
	c: number,
	seg = 8,
	glow = 0,
) => {
	const p = new THREE.Vector3(...a);
	const q = new THREE.Vector3(...b);
	const g = new THREE.CylinderGeometry(r1, r0, p.distanceTo(q), seg);
	g.deleteAttribute("uv");
	g.applyQuaternion(
		new THREE.Quaternion().setFromUnitVectors(
			new THREE.Vector3(0, 1, 0),
			q.clone().sub(p).normalize(),
		),
	);
	g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
	m.raw(g, c, { open: true, ...(glow ? { glow } : {}) });
	return m;
};
/** x runs along the road, y up, +z to the reader; the walkway is y 0. */
const PROPS = {
	/**
	 * Something to keep, hung where it can be seen from the start of the lane.
	 */
	gift: (m: Model) => {
		m.of(MAT.iron);
		limb(m, [0, 0, -0.9], [0, 2.7, -0.9], 0.07, 0.05, 0x2b3136);
		limb(m, [0, 2.7, -0.9], [-0.7, 2.75, -0.6], 0.05, 0.05, 0x2b3136);
		limb(m, [-0.7, 1.72, -0.6], [-0.7, 1.84, -0.6], 0.3, 0.3, 0xc8983c, 10);
		limb(m, [-0.7, 2.36, -0.6], [-0.7, 2.62, -0.6], 0.29, 0.06, 0xc8983c, 10);
		for (let i = 0; i < 5; i++) {
			const a = (i / 5) * Math.PI * 2;
			const x = -0.7 + 0.25 * Math.cos(a);
			const z = -0.6 + 0.25 * Math.sin(a);
			limb(m, [x, 1.84, z], [x, 2.38, z], 0.022, 0.022, 0xc8983c, 4);
		}
		m.of(0).ball(
			0.17,
			0xffd27a,
			{ at: [-0.7, 2.1, -0.6], glow: 2.6, open: true },
			1,
		);
	},
	/** A small light, on the ground, in the wrong place. */
	light: (m: Model) => {
		m.of(0).ball(
			0.13,
			0xe6fbff,
			{ at: [0, 0.75, -0.7], glow: 3, open: true },
			1,
		);
		m.of(MAT.iron);
		limb(m, [0, 0, -0.7], [0, 0.6, -0.7], 0.03, 0.02, 0x2b3136, 5);
	},
	/** Its arm, come over the country and down on a lane: as long as a street. */
	arm: (m: Model) => {
		m.of(MAT.ink);
		const c = 0x101214;
		const P: V3[] = [
			[-21, -6, -34],
			[-13.5, 4.8, -22],
			[-7.4, 7.0, -12.5],
			[-1.5, 1.75, -2.1],
		];
		const R = [2.5, 1.5, 1.05, 0.42];
		for (let i = 0; i < 3; i++) {
			limb(m, P[i], P[i + 1], R[i] * 0.72, R[i + 1] * 0.72, 0x060607, 9);
			/* wound out of strands, like the rest of it */
			const a = new THREE.Vector3(...P[i]);
			const b = new THREE.Vector3(...P[i + 1]);
			const ax = b.clone().sub(a).normalize();
			const u = new THREE.Vector3(0, 0, 1).cross(ax).normalize();
			const v = ax.clone().cross(u);
			const N = 13;
			const S = 6;
			for (let q = 0; q < N; q++) {
				let was: V3 | null = null;
				let r0 = 0;
				const hue = [0x2a0a0c, 0x120c0e, 0x3d0d10, 0x0c0c0e][q % 4];
				for (let k = 0; k <= S; k++) {
					const t = k / S;
					const an = (q / N) * Math.PI * 2 + (q % 2 ? 1 : -1) * 0.5 * t + i;
					const r =
						(R[i] + (R[i + 1] - R[i]) * t) *
						(0.8 + 0.22 * Math.sin(Math.PI * t + q));
					const at = a
						.clone()
						.lerp(b, t)
						.addScaledVector(u, Math.cos(an) * r)
						.addScaledVector(v, Math.sin(an) * r);
					const now: V3 = [at.x, at.y, at.z];
					const w = R[i] * (0.24 + 0.07 * ((q * 5) % 4)) * (1 - 0.35 * t);
					if (was) {
						limb(m, was, now, r0, w, hue, 5);
					}
					was = now;
					r0 = w;
				}
			}
		}
		/* sinews, and the bone of the elbow */
		limb(m, [-14.2, 6.3, -21.0], [-7.0, 7.9, -12.0], 0.34, 0.26, c, 6);
		limb(m, [-7.6, 6.0, -11.6], [-2.2, 2.0, -2.9], 0.3, 0.16, c, 6);
		limb(m, [-7.4, 7.6, -13.2], [-9.4, 9.6, -15.0], 0.62, 0.02, c, 7);
		m.box(
			1.9,
			0.6,
			1.5,
			c,
			{ at: [-0.7, 1.05, -1.1], rot: [0, 0.25, -0.5], open: true },
			0.16,
		);
		for (let i = 0; i < 4; i++) {
			const z = -1.35 + i * 0.4;
			const l = [1.3, 1.8, 1.7, 1.2][i];
			limb(m, [-0.1, 0.72, z], [l * 0.6, 0.84, z * 1.05], 0.17, 0.13, c, 7);
			limb(
				m,
				[l * 0.6, 0.84, z * 1.05],
				[l, 0.0, z * 1.1 + 0.06],
				0.13,
				0.07,
				c,
				7,
			);
			limb(
				m,
				[l, 0.0, z * 1.1 + 0.06],
				[l + 0.12, -0.55, z * 1.1 + 0.06],
				0.075,
				0.004,
				0xd8d2c4,
				5,
			);
		}
	},
	/**
	 * The frame of a door, with nothing behind it but what is on the other side.
	 */
	door: (m: Model) => {
		m.of(MAT.concrete);
		for (const z of [-1.95, 0.35]) {
			m.box(0.5, 3.7, 0.36, 0x4a5358, { at: [0, 1.85, z], open: true }, 0.05);
		}
		m.box(0.62, 0.42, 2.9, 0x4a5358, { at: [0, 3.75, -0.8], open: true }, 0.05);
		m.of(MAT.iron).box(
			0.09,
			3.3,
			1.5,
			0x20262a,
			{ at: [0.3, 1.7, -2.65], rot: [0, 0.55, 0], open: true },
			0.02,
		);
	},
	/**
	 * What a small one sits on in the gap: a piece of the road that has hung on
	 * by its bars.
	 */
	shard: (m: Model) => {
		m.of(MAT.concrete);
		m.box(
			1.7,
			0.46,
			1.25,
			0x8f989b,
			{ at: [0, -0.26, 0], rot: [0.05, 0.12, -0.07], open: true },
			0.09,
		)
			.box(
				0.75,
				0.4,
				0.8,
				0x7c8588,
				{ at: [-0.75, -0.5, 0.22], rot: [0.2, 0.4, 0.35], open: true },
				0.08,
			)
			.box(
				0.5,
				0.7,
				0.6,
				0x6d767a,
				{ at: [0.35, -0.75, -0.1], rot: [0.1, 0.3, 0.2], open: true },
				0.08,
			);
		m.of(MAT.iron);
		for (let i = 0; i < 7; i++) {
			const z = -0.5 + i * 0.16;
			limb(
				m,
				[-0.7, -0.3 - (i % 3) * 0.08, z],
				[-1.5 - (i % 2) * 0.3, -0.45 - (i % 3) * 0.16, z + 0.05],
				0.03,
				0.028,
				0x5a4030,
				5,
			);
			limb(
				m,
				[0.2 + (i % 3) * 0.2, -0.6, z * 0.7],
				[0.1 + (i % 3) * 0.3, -1.5 - (i % 4) * 0.35, z * 0.9],
				0.028,
				0.02,
				0x5a4030,
				5,
			);
		}
	},
	/**
	 * Lamps strung along a road that is good to go: four metres of them, from
	 * post to post.
	 */
	lights: (m: Model) => {
		m.of(MAT.iron);
		limb(m, [0, -0.2, 0], [0, 0.82, 0], 0.045, 0.035, 0x2b3136, 6);
		let was: V3 | null = null;
		for (let i = 0; i <= 8; i++) {
			const q = i / 8;
			const now: V3 = [q * 4, 0.8 - 1.0 * q * (1 - q), 0];
			if (was) {
				limb(m, was, now, 0.016, 0.016, 0x1d2226, 4);
			}
			was = now;
		}
		m.of(0);
		for (let i = 1; i < 8; i += 2) {
			const q = i / 8;
			m.ball(
				0.105,
				0xffcf73,
				{ at: [q * 4, 0.7 - 1.0 * q * (1 - q), 0], glow: 3.2, open: true },
				1,
			);
		}
	},
	/** What is left of a stretch that has gone: bent bars and a lip of stone. */
	hole: (m: Model) => {
		m.of(MAT.iron);
		for (let i = 0; i < 7; i++) {
			const z = -1.0 + i * 0.17;
			const l = 0.5 + ((i * 7) % 5) * 0.16;
			limb(
				m,
				[0, -0.25 - (i % 3) * 0.12, z],
				[l, -0.35 - (i % 2) * 0.3, z + 0.1 * ((i % 3) - 1)],
				0.032,
				0.028,
				0x5a4030,
				5,
			);
			limb(
				m,
				[l, -0.35 - (i % 2) * 0.3, z + 0.1 * ((i % 3) - 1)],
				[l + 0.25, -0.75 - (i % 2) * 0.4, z],
				0.028,
				0.02,
				0x5a4030,
				5,
			);
		}
	},
} as const;
type Kind = keyof typeof PROPS;
const shapes = new Map<string, THREE.BufferGeometry>();
const spare = new Map<string, THREE.InstancedMesh[]>();
const shape = (id: string, f: (m: Model) => void) => {
	let g = shapes.get(id);
	if (!g) {
		shapes.set(id, (g = new Model(null).add(f).build()));
	}
	return g;
};
const beyond = (id: string) => (m: Model) => {
	const { mist, top } = placeOf(id).sky;
	const a = new THREE.Color(mist);
	const b = new THREE.Color(top);
	m.of(0).raw(
		new THREE.PlaneGeometry(2.1, 3.5, 1, 8)
			.rotateY(-Math.PI / 2)
			.translate(0.05, 1.85, -0.8)
			.deleteAttribute("uv") as THREE.BufferGeometry,
		mist,
		{
			open: true,
			glow: 0.9,
			paint: (_x: number, y: number) =>
				a
					.clone()
					.lerp(b, Math.min(1, Math.max(0, (y - 1.2) / 2.4)))
					.getHex(),
		},
	);
};
const prop = (id: string, f: (m: Model) => void): THREE.InstancedMesh => {
	const m = spare.get(id)?.pop();
	if (m) {
		return m;
	}
	const n = single(shape(id, f));
	n.name = `lane ${id}`;
	n.castShadow = true;
	n.receiveShadow = true;
	n.userData.id = id;
	return n;
};

/** A clause as it stands in the world. `L` is a letter of the stage's. */
export interface Bay<L> {
	cell: Cell;
	lets: L[];
	lane: number;
	col: number;
	s0: number;
	s1: number;
	/** The letters have fallen. */
	gone: boolean;
	root: THREE.Group | null;
	who: Told | null;
	noun: string;
	until: number;
	arm: THREE.Object3D | null;
	k: number;
	halo: number;
	/** Where the next clause begins. */
	end: number;
	/**
	 * What it is worth, as it is shown before it is read: 1 whole, lit and
	 * leading on; -1 cracked and smoking.
	 */
	worth: -1 | 0 | 1;
	did: number;
}
interface Giant {
	state: State;
	hot: boolean;
	who: Told;
	noun: string;
	root: THREE.Group;
	g: THREE.Group;
	from: number;
	to: number;
	mid: number;
	y: number;
	deep: number;
	/** How high it stands. */
	loom: number;
	halo: number;
	until: number;
	did: number;
	lean: number;
	x: number;
	/** Whether what it does to who goes by has landed, and for which clause. */
	hit?: boolean;
	lands?: number;
	landed?: number;
}
/** From which gain on a lane shows that it is good, or that it is not. */
export const WORTH = 1.4;
/** They need nothing to stand on. */
const FLOATS = new Set([
	"wisp",
	"hornet",
	"firefly",
	"ghost",
	"kite",
	"harpy",
	"lantern",
	"moon",
]);
/** Somebody large will stand across these. */
const parts_ = (s: { all(): Iterable<{ cell: Cell }> }) => {
	for (const b of s.all()) {
		if (b.cell.stands === "part") {
			return true;
		}
	}
	return false;
};
export class Strip<L> {
	readonly bays: Bay<L>[][] = [];
	readonly mine: number[] = [];
	s0 = 0;
	s1 = 0;
	/** The lane he may go into next begins at this column. */
	next = 0;
	readonly root = new THREE.Group();
	constructor(
		readonly n: number,
		readonly lanes: Lanes,
		readonly rise: number,
	) {}
	/** How high a lane is over the road, and how far to the side. */
	up(lane: number) {
		return this.rise + SPOT[this.lanes.lanes[lane].side][0];
	}
	away(lane: number) {
		return SPOT[this.lanes.lanes[lane].side][1];
	}
	/**
	 * Seen from the side, or a little from above, so that lanes that lie on the
	 * ground can be told apart.
	 */
	get flatly() {
		return this.lanes.lanes.some(
			(l) => l.side === "left" || l.side === "right",
		);
	}
	*all() {
		for (const c of this.bays) {
			yield* c;
		}
	}
	/**
	 * What stands at the end of a clause. `at` puts something so far along the
	 * road, at that height and side.
	 */
	dress(
		b: Bay<L>,
		at: (o: THREE.Object3D, s: number, up: number, away: number) => void,
	) {
		if (b.root || b.gone) {
			return;
		}
		b.root = new THREE.Group();
		this.root.add(b.root);
		const { cell } = b;
		const kind = cell.kind;
		const add = (id: string, f: (m: Model) => void) => {
			const m = prop(id, f);
			(b.root as THREE.Group).add(m);
			return m;
		};
		if (kind === "gift" || kind === "light" || kind === "hole") {
			add(kind, PROPS[kind as Kind]);
		}
		if (kind === "door") {
			for (const d of [
				add("door", PROPS.door),
				add(`beyond ${cell.place}`, beyond(cell.place ?? "field")),
			]) {
				d.rotation.y = 0.7;
			}
		}
		/* turned to the reader, so that the other weather in it can be seen */
		if (kind === "arm") {
			b.arm = add("arm", PROPS.arm);
			b.arm.scale.multiplyScalar(0.3);
			/* there is one giant in the picture, and this is not he */

			/* over the other lanes, and not across their words */
			const side = this.lanes.lanes[b.lane].side;
			b.arm.rotation.x =
				side === "right"
					? 0.42
					: side === "below"
						? 0.3
						: side === "mid"
							? 0.12
							: 0;
		}
		at(
			b.root,
			kind === "arm"
				? this.away(b.lane) < -0.1
					? b.s0 - 1.7
					: b.s0 + (b.s1 - b.s0) * 0.62
				: kind === "light"
					? b.s1 - 0.8
					: kind === "hole"
						? b.s1
						: kind === "thing"
							? b.s1
							: b.s1 + 0.4,
			this.up(b.lane),
			this.away(b.lane),
		); /* nearest to the reader: it would stand before the words behind it */
		if ((kind === "gift" || kind === "door") && this.away(b.lane) < -1) {
			for (const o of b.root.children) {
				o.scale.multiplyScalar(0.55);
			}
		}
		const w = cell.who;
		if (kind === "thing" && w && !flat(w.noun) && cell.stands === "part") {
			this.stand(at);
		} else if (kind === "thing" && w && !flat(w.noun)) {
			const body = borrow(w.noun);
			body.set(w.state, true);
			const f = foot(w.noun);
			const drawn = scaleOf(w.state);
			const h = f.h * drawn;
			const long = (f.x1 - f.x0) * drawn;
			const g = new THREE.Group();
			g.add(body.root);
			b.root.add(g);
			body.act("arrive");
			b.who = body;
			b.noun = w.noun;
			const mid = (b.end - b.s1) / 2;
			{
				/*
				 * small: as large as it is, in his reach, on what is left of the road
				 * between two clauses
				 */
				const k = Math.min(1, 2.1 / h, 2.8 / long) * Math.max(1, 0.85 / h);
				const air = FLOATS.has(w.noun);
				body.root.scale.setScalar(k);
				g.position.set(mid, air ? 0.25 : 0, -1.75);
				if (!air) {
					const d = add("shard", PROPS.shard);
					d.position.set(mid, 0, -1.75);
				}
			}
		}
		/* what it is worth is seen before it is read */
		if (b.worth > 0 && !this.giant && !parts_(this)) {
			const n = Math.max(1, Math.round((b.end - b.s0) / 4));
			const l = (b.end - b.s0 - 0.4) / n;
			const from =
				b.s0 -
				(kind === "light" ? b.s1 - 0.8 : kind === "thing" ? b.s1 : b.s1 + 0.4);
			for (let i = 0; i < n; i++) {
				const d = add("lights", PROPS.lights);
				d.position.set(from + i * l, 0, -1.05);
				d.scale.x = l / 4;
			}
		}
	}
	/** A blow of its that has just landed. */
	blow: "jaw" | "hand" | null = null;
	/**
	 * Somebody far larger than the road, once, behind all of the lanes: each of
	 * them is another way past the same one.
	 */
	giant: Giant | null = null;
	private stand(
		at: (o: THREE.Object3D, s: number, up: number, away: number) => void,
	) {
		if (this.giant) {
			return;
		}
		const parts = [...this.all()].filter(
			(b) => b.cell.stands === "part" && b.cell.who,
		);
		const w = parts[0].cell.who;
		if (!w) {
			return;
		}
		const body = borrow(w.noun);
		body.set(w.state, true);
		const f = foot(w.noun);
		const drawn = scaleOf(w.state);
		const h = f.h * drawn;
		const long = (f.x1 - f.x0) * drawn;
		const from = Math.min(...parts.map((b) => b.s1));
		const to = Math.max(...parts.map((b) => b.s1));
		const k = Math.min(
			Math.max((to - from + 9) / long, 9 / h, 0.5),
			22 / long,
			13 / h,
		);
		const jaw = parts.find((b) => b.cell.part === "jaw");
		const back = parts.find((b) => b.cell.part === "back");
		const tall = h * k;
		/* how high it stands */

		/*
		 * it stands well behind them, on its own feet and whole: what a lane says
		 * of it is done when it lunges
		 */
		void back;
		const y = -1.6 + (w.state.noise < 0 ? 2.6 : 0);
		const turned = !!jaw && to - from > 3 && jaw.s1 > (from + to) / 2 + 1;
		const yaw = to - from > 3 ? 0.16 : 0.42;
		const deep =
			Math.max(...this.lanes.lanes.map((_, i) => this.away(i))) +
			f.z1 * drawn * k * 0.85 +
			5.5;
		const hot = w.state.heat > 0;
		/*
		 * whoever burns stands further back and higher: the words and he are before
		 * it, and not in it
		 */
		const lift = hot ? (FLOATS.has(w.noun) ? 4.2 : 1.2) : 0;
		const root = new THREE.Group();
		const g = new THREE.Group();
		body.root.scale.setScalar(k);
		g.add(body.root);
		g.rotation.y = turned ? Math.PI - yaw : yaw;
		g.position.set(0, y + lift, -deep - (hot ? 5 : 0));
		root.add(g);
		this.root.add(root);
		const mid =
			(from + to) / 2 + LEAP / 2 + (to - from > 3 ? 0 : 0.14 * long * k);
		at(root, mid, 0, 0);
		body.act("arrive");
		this.giant = {
			state: w.state,
			who: body,
			noun: w.noun,
			root,
			g,
			from,
			to,
			mid,
			y: y + lift,
			deep: deep + (hot ? 5 : 0),
			hot,
			loom: tall,
			halo: -1,
			until: 0,
			did: -1,
			lean: 0,
			x: 0,
		};
	}
	/**
	 * The same line, laid again because he has changed lane: whoever stands there
	 * goes on standing there.
	 */
	adopt(o: Strip<L>) {
		if (!o.giant || o.n !== this.n) {
			return;
		}
		this.giant = o.giant;
		o.giant = null;
		this.root.add(this.giant.root);
	}
	private give(): void {
		const { giant: q } = this;
		if (!q) {
			return;
		}
		q.root.removeFromParent();
		q.who.root.scale.setScalar(1);
		q.who.root.removeFromParent();
		give(q.noun, q.who, true);
		this.giant = null;
	}
	private large(dt: number, s: number, prey: THREE.Vector3, clock: number) {
		const q = this.giant;
		if (!q) {
			return;
		}
		const own = heavy(q.who);
		if (own) {
			own.prey = prey;
		}
		q.who.update(dt);
		let to = 0;
		let x = 0;
		for (const b of this.all()) {
			if (b.cell.stands === "part" && this.mine[b.col] === b.lane) {
				if (s > b.s1 - 9 && q.did < b.col * 2) {
					q.did = b.col * 2;
					q.who.act("notice");
				}
				if (s > b.s1 - 2.4 && s < b.end + 0.4) {
					/*
					 * it comes for whoever goes that way: over the lanes between, and
					 * back
					 */
					to = q.hot
						? 1.2
						: (Math.max(...this.lanes.lanes.map((_, i) => this.away(i))) -
								this.away(b.lane)) *
								0.7 +
							(b.cell.part === "jaw" ? 0.9 : 0.2);
					x = (b.s1 + LEAP / 2 - q.mid) * 0.35;
					if (q.did < b.col * 2 + 1) {
						q.did = b.col * 2 + 1;
						q.who.act(
							b.cell.part === "jaw"
								? "eat"
								: b.cell.part === "hand"
									? "strain"
									: "met",
						);
					}
				}
			}
		}
		const e = 1 - Math.exp(-dt * (to > q.lean ? 7 : 3));
		q.lean += (to - q.lean) * e;
		if (to > q.lean) {
			q.hit = false;
		}
		if (!q.hit && to > 0.3 && q.lean > to * 0.86 && q.did % 2) {
			q.hit = true;
			q.lands = q.did;
		}
		if (q.lands !== undefined && q.lands !== q.landed) {
			q.landed = q.lands;
			const b = [...this.all()].find(
				(x) => x.col * 2 + 1 === q.lands && this.mine[x.col] === x.lane,
			);
			this.blow = b?.cell.part === "jaw" ? "jaw" : "hand";
		}
		q.x += (x - q.x) * e;
		q.g.position.set(q.x, q.y, -q.deep + q.lean);
		if (q.until === 0 && s > q.to + LEAP + 5) {
			q.until = clock + 0.9;
			q.who.act("leave");
		}
		if (q.until > 0 && clock > q.until) {
			this.give();
		}
	}
	update(dt: number, s: number, prey: THREE.Vector3, clock: number) {
		this.large(dt, s, prey, clock);
		for (const b of this.all()) {
			if (b.who) {
				const own = heavy(b.who);
				if (own) {
					own.prey = prey;
				}
				b.who.update(dt);
				if (b.did === 0 && s > b.s0 - 5) {
					b.did = 1;
					b.who.act("notice");
				}
				if (b.did === 1 && s > b.s1 - 2.5) {
					b.did = 2;
					if (this.mine[b.col] === b.lane) {
						b.who.act("met");
					}
				}
				if (b.until === 0 && s > b.end + 1) {
					b.until = clock + 0.9;
					b.who.act("leave");
				}
				if (b.until > 0 && clock > b.until) {
					this.dismiss(b);
				}
			}
			if (b.arm) {
				const want = s > b.s0 - 12 ? 1 : 0;
				b.k += (want - b.k) * (1 - Math.exp(-dt * 2.2));
				b.arm.position.y = 5.5 * (1 - b.k);
				b.arm.rotation.z = 0.2 * (1 - b.k) + 0.006 * Math.sin(clock * 2.3);
			}
		}
	}
	private dismiss(b: Bay<L>) {
		if (!b.who) {
			return;
		}
		b.who.root.parent?.removeFromParent();
		give(b.noun, b.who, true);
		b.who = null;
		b.until = -1;
	}
	/** Everything of this clause but its letters goes. */
	strike(b: Bay<L>) {
		this.dismiss(b);
		if (!b.root) {
			return;
		}
		for (const o of [...b.root.children]) {
			if (o instanceof THREE.InstancedMesh) {
				o.removeFromParent();
				o.position.set(0, 0, 0);
				o.rotation.set(0, 0, 0);
				o.scale.set(1, 1, 1);
				const id = o.userData.id as string;
				const l = spare.get(id) ?? [];
				l.push(o);
				spare.set(id, l);
			}
		}
		b.root.removeFromParent();
		b.root = null;
		b.arm = null;
	}
	dispose() {
		for (const b of this.all()) {
			this.strike(b);
		}
		this.give();
		this.root.removeFromParent();
	}
}
/** One of each, for the card to have before they are wanted. */
export const lanesReady = (): THREE.Object3D[] =>
	(Object.keys(PROPS) as Kind[]).map((k) => {
		const m = prop(k, PROPS[k]);
		(spare.get(k) ?? spare.set(k, []).get(k))?.push(m);
		return m;
	});
