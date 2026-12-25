// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What all ten are to the scene, and what those who are not people have in
 * common: one skinned mesh, one stuff, something the end takes, and a size. How
 * each gets along is his own: `pulled.ts` for bodies with forces of their own,
 * `paced.ts` for bodies that go as `physics/ways.ts` goes.
 */
import * as THREE from "three";
import type { Act, State } from "../../../contract";
import type { Lantern, Rider as Riding } from "../../../scene/cast";
import { shaped } from "../../road/shaped";
import { type Grid, gridJoints } from "../cloth";
import { lighter } from "../fewer";
import { heavyMaterial, newSkin } from "../heavy";
import { looseOf } from "../rider";
import { clamp, type Joint, Puppet, Sculpt } from "../sculpt";
import { shadowOf } from "../states";
export type Mode = Riding["mode"];
export const SIZES = [0.45, 0.68, 1, 1.35, 1.8, 2.3];
/**
 * One of the eight, all of him: how he is made, what he weighs, what is taken
 * from him.
 */
export interface Kind {
	id: string;
	/** His one strong colour, as seen on the screen. */
	hue: number;
	/** Metres to the top of him. */
	tall: number;
	/** Kilograms, for whoever he lands on. */
	mass: number;
	joints: Joint[];
	grids: Grid[];
	make(s: Sculpt): void;
	/** What the end takes, in a word. */
	loses: string;
	/**
	 * How that sits on the end, from the hinge of its jaw: where, turned how, how
	 * large. The end looks along + x.
	 */
	perch: {
		at: [number, number, number];
		turn: [number, number, number];
		big: number;
	};
	body: () => Hero;
}
const made = new Map<
	string,
	{ J: Joint[]; g: THREE.BufferGeometry; body: number }
>();
/**
 * His shape. Made beside the page, if somebody asked for it in time
 * (`road/shaped.ts`).
 */
export function shapeOf(k: Kind) {
	let m = made.get(k.id);
	if (!m) {
		const J = [...k.joints, ...k.grids.flatMap(gridJoints)];
		m = {
			J,
			g: shaped(`rider: ${k.id}`, () => {
				const s = new Sculpt(J);
				k.make(s);
				return lighter(s.build(), J);
			}),
			body: k.joints.length,
		};
		made.set(k.id, m);
	}
	return m;
}
/** What the end takes, by itself, for the stage to throw. */
export function takenFrom(k: Kind): THREE.SkinnedMesh {
	const { g, J } = shapeOf(k);
	return looseOf(`taken: ${k.id}`, g, J, k.grids);
}
export abstract class Hero<K extends Kind = Kind> implements Riding {
	readonly root = new THREE.Group();
	readonly skin = newSkin();
	readonly p: Puppet;
	readonly hat: THREE.Object3D;
	readonly bounds: { width: number; height: number; depth: number };
	/** World units a second. */
	speed = 0;
	mode: Mode = "run";
	bank = 0;
	slope = 0;
	back = 0;
	blast = 0;
	/** He leans, lags and hops by himself. */
	readonly upright = true;
	lamp: Lantern | null = null;
	/**
	 * Where he is in a leap, a swing, a stroke, 0 to 1. Null goes round by
	 * itself.
	 */
	beat: number | null = null;
	/** Seconds, all told. */
	t = 0;
	/** Seconds since a mistake. */
	trip = 9;
	/** What was taken from him is gone. */
	gone = false;
	/** How he was asked to feel, and how long ago. */
	act_ = "";
	actT = 9;
	/**
	 * One of his metres in the world, and that before anybody made him larger.
	 */
	S = 0.9;
	protected size = 0.9;
	protected k = 1;
	private to = 1;
	protected readonly order: { n: string; up?: string; b: THREE.Bone }[];
	readonly mats = new Map<string, THREE.Matrix4>();
	constructor(readonly who: K) {
		const { J, g, body } = shapeOf(who);
		this.p = new Puppet(J, g, heavyMaterial(this.skin, true));
		this.p.mesh.customDepthMaterial = shadowOf(this.skin);
		this.root.add(this.p.mesh);
		this.p.mesh.rotation.y = Math.PI;
		this.hat = this.p.b("hat");
		this.bounds = { width: 0.8, height: who.tall * 0.9, depth: 0.7 };
		this.order = J.slice(0, body).map((j) => ({
			n: j.name,
			up: j.up,
			b: this.p.b(j.name),
		}));
		for (const j of J.slice(0, body)) {
			this.mats.set(j.name, new THREE.Matrix4().makeTranslation(...j.at));
		}
	}
	abstract readonly stride: number;
	abstract tap(good: boolean, ch: string, streak?: number): void;
	abstract hop(seconds?: number): void;
	abstract stumble(): void;
	abstract update(dt: number): void;
	/** He was put somewhere else: forget what was moving. */
	protected abstract anew(): void;
	act(a: Act) {
		this.act_ = a;
		this.actT = 0;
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
			this.anew();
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
	/** The first thing in every frame. */
	protected tick0(dt: number) {
		this.gone = this.hat.scale.x < 0.5;
		this.t += dt;
		this.actT += dt;
		this.trip += dt;
		this.k += (this.to - this.k) * (1 - Math.exp(-dt * 8));
		this.S = this.size * this.k;
		this.p.mesh.scale.setScalar(this.S);
		this.skin.uSize.value = this.S * 1.6;
		this.skin.uTick.value = this.t;
	}
	/** Where every joint is, against the body, for whatever hangs from it. */
	protected joined() {
		for (const { n, up, b } of this.order) {
			const m = this.mats.get(n) as THREE.Matrix4;
			m.compose(b.position, b.quaternion, b.scale);
			if (up !== undefined) {
				m.premultiply(this.mats.get(up) as THREE.Matrix4);
			}
		}
	}
	head(o: THREE.Vector3) {
		return this.p.b("head").getWorldPosition(o);
	}
	dispose() {
		this.p.dispose();
		this.root.removeFromParent();
		this.p.mesh.customDepthMaterial?.dispose();
		(this.p.mesh.material as THREE.Material).dispose();
	}
}
