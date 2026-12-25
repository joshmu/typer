/** The one place that knows who makes the bodies, the rider and the end: the modelled cast in `../cast/`. The stage only ever sees `Body`, `Rider` and `Chaser`.
 * Nobody is waited for during play. A body that is still on its way stands as `Late`: it holds its place and everything it has been told, and walks in when it has come. */
import * as THREE from "three";
import type { Act, Body, State } from "../../contract";
import {
	Actor,
	CAST,
	drop,
	End,
	everyone,
	Rider as Going,
	load,
	loaded,
	makeBody,
	needs,
	OPTIONS,
	sizeOf,
	warm as warmCast,
} from "../cast/index";
import { FEET, type Foot } from "./feet";
import { wearTears } from "./tear";

OPTIONS.made = wearTears;

export type { Foot } from "./feet";
export { load, loaded, needs };
/** Where the road is at `s`, written into `out`. Gives back its heading. */
export type Along = (s: number, out: THREE.Vector3) => number;
/** The rider: a body that can also be told how he is getting along. */
export interface Rider extends Body {
	set(s: State, snap?: boolean, said?: keyof State): void;
	/** World units a second. */
	speed: number;
	mode: "run" | "tiptoe" | "climb" | "slide" | "swim" | "ride";
	/** Lean into a bend. */
	bank: number;
	/** Where he is in his stride: a foot lands at 0 and at 0.5. */
	readonly stride: number;
	hop(seconds?: number): void;
	/** A wrong key. He never stops. */
	stumble(): void;
}
export type EndAct = "swallow" | "stagger" | "win" | Act;
export interface Chaser {
	readonly root: THREE.Object3D;
	/** The middle of its face, in the world. */
	readonly head: THREE.Vector3;
	/** One unit of its own file in the world, as it is drawn now: it is about two of them tall. */
	readonly scale: number;
	/** From its middle to its front hand, along the road. */
	readonly arm: number;
	/** The place it is holding on to, while something is in its way. */
	grip: THREE.Vector3 | null;
	/** It stops and listens. */
	hushed: boolean;
	/** 1 a long way back: it lies low and looks up now and then. Eased. */
	lurk: number;
	/** It calls this with the place on the road when a hand lands there. */
	slam: (s: number, at: THREE.Vector3) => void;
	/** It asks this where the middle of the nearest letter is, so that hands land on letters. */
	letterAt: (s: number) => number;
	/** Take a letter off the road and eat it: `take` on every frame with where the hand is, `gone` when it has been swallowed. False if its hands are full. */
	grab(
		at: THREE.Vector3,
		take: (hand: THREE.Vector3) => void,
		gone: () => void,
	): boolean;
	set(s: State, snap?: boolean, said?: keyof State): void;
	act(what: EndAct): void;
	reset(s?: number): void;
	/** `s` is where its front hand has got to on the road, `prey` who it wants, `near` 0 far off and daft, 1 on your heels. */
	update(
		dt: number,
		along: Along,
		s: number,
		prey: THREE.Vector3,
		near: number,
	): void;
}
export const makeRider = (): Rider => new Going(makeBody("me"));
export const makeEnd = (): Chaser => new End(makeBody("end"));

export const natural = (noun: string): State => CAST[noun].natural;
export const NATURAL = { me: CAST.me.natural };
/** How the road gets through this one: by a `door`, open only while it is being met; or it `splits` in two and stays open. */
export const opens = (noun: string): "door" | "splits" =>
	CAST[noun].door ? "door" : "splits";
export const flat = (noun: string) => noun === "river";
export const foot = (noun: string): Foot => FEET[noun];
/** The furthest it reaches towards the reader at or above a height, `k` being a share of its own. */
export const reachAt = (noun: string, k: number) => {
	const f = foot(noun).front;
	let m = 0;
	for (let i = Math.floor(Math.min(1, Math.max(0, k)) * 8); i < 9; i++) {
		m = Math.max(m, f[i]);
	}
	return m;
};
/** How big a body is drawn at a size. Everybody grows by the same steps. */
export const scaleOf = (s: State) => sizeOf(s.size);

const PLAIN: State = {
	size: 0,
	heat: 0,
	noise: 0,
	heart: 0,
	body: 0,
	water: 0,
};
/** Holds a place in the road for somebody who has not come yet. */
class Late implements Body {
	readonly root = new THREE.Group();
	private real: Actor | null = null;
	private s: State;
	private left = false;
	constructor(private noun: string) {
		this.s = { ...PLAIN, ...natural(noun) };
		void load([noun]).then(() => {
			if (this.left) {
				return;
			}
			this.real = makeBody(noun);
			this.real.set(this.s, true);
			this.real.act("arrive");
			this.root.add(this.real.root);
		});
	}
	get bounds() {
		const f = foot(this.noun);
		return { width: f.x1 - f.x0, height: f.h, depth: f.z1 - f.z0 };
	}
	path: Body["path"] = (s, how) => this.real?.path(s, how) ?? null;
	set(s: State, snap?: boolean, said?: keyof State) {
		this.s = { ...s };
		this.real?.set(s, snap, said);
	}
	act(what: Act) {
		this.real?.act(what);
	}
	update(dt: number) {
		this.real?.update(dt);
	}
	dispose() {
		this.left = true;
		this.root.removeFromParent();
		this.real?.dispose();
	}
	get actor() {
		return this.real;
	}
}
/** What any body here can be told: its state, and which number of it a word was just said about, so that one already at its limit still shows that it heard. */
export type Told = Body & {
	set(s: State, snap?: boolean, said?: keyof State): void;
};
/** The modelled body inside, if it has come. */
export const actorOf = (b: Body | Chaser): Actor | null =>
	b instanceof Actor
		? b
		: b instanceof End
			? (b as unknown as { actor: Actor }).actor
			: b instanceof Late
				? b.actor
				: b instanceof Going
					? b.actor
					: null;
const spare = new Map<string, Actor[]>();
export function borrow(noun: string): Told {
	return (
		spare.get(noun)?.pop() ?? (loaded(noun) ? makeBody(noun) : new Late(noun))
	);
}
/** Give it back. Torn, burnt and broken bodies are thrown away, so nothing remembers what was done to it. */
export function give(noun: string, b: Body, hurt: boolean) {
	b.root.removeFromParent();
	b.root.scale.setScalar(1);
	b.root.rotation.set(0, 0, 0);
	const l = spare.get(noun) ?? [];
	if (hurt || l.length || !(b instanceof Actor)) {
		b.dispose();
	} else {
		l.push(b);
		spare.set(noun, l);
	}
}
/** Any one bone of a body by its name. */
export function boneOf(b: Body | Chaser, name: string): THREE.Object3D | null {
	const a = actorOf(b);
	const i = a?.pose.names.get(name);
	return a && i !== undefined ? a.pose.bones[i] : null;
}
/** The rider's hat as a thing of its own, cut out of his skin once, sitting where his head is: for whoever takes it. */
export function hatOf(r: Rider): THREE.Mesh {
	const a = actorOf(r) as Actor;
	const bones = a.pose.bones;
	const top = a.pose.names.get("hat") as number;
	const on = bones.map((b) => {
		for (let o: THREE.Object3D | null = b; o; o = o.parent) {
			if (o === bones[top]) {
				return true;
			}
		}
		return false;
	});
	let sk: THREE.SkinnedMesh | null = null;
	r.root.traverse((o) => {
		if (
			!sk &&
			(o as THREE.SkinnedMesh).isSkinnedMesh &&
			(o as THREE.SkinnedMesh).geometry.index
		) {
			sk = o as THREE.SkinnedMesh;
		}
	});
	const mesh = sk as unknown as THREE.SkinnedMesh;
	const g = mesh.geometry;
	const ix = g.index as THREE.BufferAttribute;
	const { position: P, normal: N, color: C, skinIndex: I } = g.attributes;
	const m = mesh.skeleton.boneInverses[top];
	const pos: number[] = [];
	const nor: number[] = [];
	const col: number[] = [];
	const v = new THREE.Vector3();
	const n = new THREE.Matrix3().getNormalMatrix(m);
	for (let i = 0; i < ix.count; i += 3) {
		const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
		if (!t.every((q) => on[I.getX(q)])) {
			continue;
		}
		for (const q of t) {
			v.fromBufferAttribute(P, q).applyMatrix4(m);
			pos.push(v.x, v.y, v.z);
			v.fromBufferAttribute(N, q).applyMatrix3(n).normalize();
			nor.push(v.x, v.y, v.z);
			col.push(C.getX(q), C.getY(q), C.getZ(q));
		}
	}
	const out = new THREE.BufferGeometry();
	for (const [k, l] of [
		["position", pos],
		["normal", nor],
		["color", col],
	] as const) {
		out.setAttribute(k, new THREE.Float32BufferAttribute(l, 3));
	}
	out.computeBoundingSphere();
	const hat = new THREE.Mesh(
		out,
		new THREE.MeshLambertMaterial({
			vertexColors: true,
			side: THREE.DoubleSide,
		}),
	);
	hat.castShadow = true;
	hat.name = "hat";
	hat.matrixAutoUpdate = false;
	return hat;
}
/** Before the first key: the rider, the end and everybody on page one. `each` moves a loading bar. */
export async function prepare(
	run: number,
	known?: readonly string[],
	each: (done: number, of: number) => void = () => {},
) {
	const who = needs(run, known);
	const all = [...who.now, ...who.soon];
	let n = 0;
	await load(all, { budget: 40, each: () => each(++n, all.length) });
	const wolf = makeBody(all[2] ?? "me");
	wolf.path(wolf.now, "over");
	wolf.dispose();
	return who.later;
}
/** Fetch these a few milliseconds a frame while somebody is riding, in the order they are likely to be met. Whoever is here already costs nothing. */
export async function rest(
	who: readonly string[],
	r: THREE.WebGLRenderer,
	scene: THREE.Scene,
	camera: THREE.Camera,
) {
	for (const n of who) {
		await load([n], { budget: 3 });
		await warm(r, scene, camera, 3);
		ready(n);
	}
}
/** The first road through a body takes twenty times as long as the next, because the code that works it out has never run. So it runs once here, and not when somebody rides in at a church door. */
const roads = new Set<string>();
function ready(n: string) {
	if (!CAST[n]?.door || roads.has(n)) {
		return;
	}
	roads.add(n);
	const a = makeBody(n);
	a.path(a.now, "through");
	const l = spare.get(n);
	if (l?.length) {
		a.dispose();
	} else {
		spare.set(n, [a]);
	}
}
/** A place has been left behind. Everybody who is not from the new one, and is not standing here or waiting to come back, gives their memory back. */
export function leave(stay: Iterable<string>) {
	const keep = new Set(["me", "end", ...stay]);
	const go = everyone().filter((n) => loaded(n) && !keep.has(n));
	for (const n of go) {
		for (const a of spare.get(n) ?? []) {
			a.dispose();
		}
		spare.delete(n);
	}
	drop(go);
}
/** Compile every shader and send whoever has come to the card. Once before play, and after every `load` during it. */
export const warm = (
	r: THREE.WebGLRenderer,
	scene: THREE.Scene,
	camera: THREE.Camera,
	budget = 4,
) => warmCast(r, scene, camera, { budget });
