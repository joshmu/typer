/**
 * The one place that knows who makes the bodies, the rider and the end. The
 * stage only ever sees `Told`, `Rider` and `Chaser`.
 *
 * Nobody is waited for during play. A body that is still on its way stands as
 * `Late`: it holds its place and all it has been told, and walks in when it has
 * come.
 */
import * as THREE from "three";
import type { Act, Body, State } from "../contract";
import type { Bridge } from "../made/bodies/bridge";
import type { Editor } from "../made/bodies/editor";
import { End } from "../made/bodies/end";
import type { Heavy } from "../made/bodies/giant";
import type { Hill } from "../made/bodies/hill";
import type { Wolf } from "../made/bodies/wolf";
import { NOUNS } from "../made/rules/content";
import { FEET, type Foot } from "../made/stage/feet";
import { dressed } from "../made/stage/look";
import { send } from "../made/stage/send";
import type { Chaser, Rider, Told } from "./bodies";
import { CREATURES } from "./creatures";
import { type RiderKind, riderBy } from "./riders";
import { want } from "./shapes/workshop";

export type { Foot } from "../made/stage/feet";
export type {
	Along,
	Chaser,
	EndAct,
	Lantern,
	Rider,
	Told,
} from "./bodies";

const PLAIN: State = {
	size: 0,
	heat: 0,
	noise: 0,
	heart: 0,
	body: 0,
	water: 0,
};
export const NATURAL = { me: PLAIN };

/** What a thing is before anything has been said of it. */
export function natural(noun: string): State {
	const { size, heat, noise, heart, body, water } = NOUNS[noun] ?? PLAIN;
	return { size, heat, noise, heart, body, water };
}

/** A body with weight, and a hold on the ground. */
export const heavy = (body: Body): Heavy | null =>
	"sink" in body ? (body as Heavy) : null;

/** How the road gets through somebody: by a door that is only open while he is
 * being met, or it splits him in two. None of these bodies has a door. */
export const opens = (_noun: string): "door" | "splits" => "splits";

/** Who a body is. The stage has to know some of them, and would have to have
 * their code at once to ask for their class. */
const nouns = new WeakMap<object, string>();

const isA =
	<T extends Told>(noun: string) =>
	(body: object | undefined): body is T =>
		!!body && nouns.get(body) === noun;

export const isBridge = isA<Bridge>("bridge");
export const isEditor = isA<Editor>("editor");
export const isHill = isA<Hill>("hill");
export const isWolf = isA<Wolf>("wolf");

/** A thing the road lies in, and not a body beside it. None of these is: the
 * river stands up too. */
export const flat = (_noun: string) => false;

// ---- room

/** What a body covers of the ground. */
export const foot = (noun: string): Foot => FEET[noun];

const SLICES = 8;

/** The furthest somebody reaches towards the reader, from `share` of his height
 * up. */
export function reachAt(noun: string, share: number): number {
	const from = Math.floor(Math.min(1, Math.max(0, share)) * SLICES);
	return Math.max(0, ...foot(noun).front.slice(from, SLICES + 1));
}

/** How large a body is drawn at each size, -2 to 3. */
const SIZES = [0.3, 0.48, 1, 1.36, 1.95, 2.75];

export function scaleOf({ size }: State): number {
	const at = Math.min(SIZES.length - 1, Math.max(0, size + 2));
	const below = Math.floor(at);
	const from = SIZES[below];
	return from + ((SIZES[below + 1] ?? from) - from) * (at - below);
}

// ---- the rider and the end

const kinds = new WeakMap<Rider, RiderKind>();

function dress<T extends { root: THREE.Object3D }>(body: T): T {
	dressed(body.root, "cast");
	return body;
}

export function makeRider(id?: string): Rider {
	const kind = riderBy(id);
	const rider = dress(kind.make());
	kinds.set(rider, kind);
	return rider;
}

export const kindOf = (rider: Rider): RiderKind =>
	kinds.get(rider) ?? riderBy();

export const makeEnd = (): Chaser => dress(new End());

/** What the end takes off him, as a thing of its own, where it sat. */
export const hatOf = (rider: Rider): THREE.Mesh =>
	dressed(kindOf(rider).taken(), "hat");

/** One bone of a body, by its name. */
export function boneOf(
	body: Body | Chaser,
	name: string,
): THREE.Object3D | null {
	if (body instanceof End) return body.p.has(name) ? body.p.b(name) : null;
	return name === "hat" && "hat" in body ? (body as Rider).hat : null;
}

// ---- things

/** Those whose code and shapes have come. */
const ready = new Map<string, () => Told>();

export async function load(nouns: Iterable<string>): Promise<void> {
	await Promise.all(
		[...new Set(nouns)].map(async (name) => {
			if (ready.has(name) || !(name in CREATURES)) return;
			const [create] = await Promise.all([
				CREATURES[name](),
				want(`body ${name}`),
			]);
			ready.set(name, create);
		}),
	);
}

/** Until this, nobody walks in: what a body is drawn with is still on its way to
 * the card, and one that is drawn before that stops the picture for a second. */
let letIn: Promise<unknown> = Promise.resolve();

let isOpen = true;

export function holdBack(until: Promise<unknown>) {
	isOpen = false;
	letIn = until.then(() => {
		isOpen = true;
	});
}

/** Whether somebody can stand here at once. */
export const loaded = (noun: string) => isOpen && ready.has(noun);

const ASKED_AGAIN_MS = 3000;

/** Holds a place in the road for somebody who has not come yet. */
class Late implements Told {
	readonly root = new THREE.Group();
	private real: Told | null = null;
	private state: State;
	private left = false;

	constructor(private readonly noun: string) {
		this.state = natural(noun);
		void this.come();
	}

	/** Is asked for until he comes, or until the road has gone on without him. */
	private async come() {
		const { noun } = this;
		while (!this.left) {
			try {
				await Promise.all([load([noun]), letIn]);
				break;
			} catch (error) {
				console.warn(`${noun} could not come:`, error);
				await new Promise((done) => setTimeout(done, ASKED_AGAIN_MS));
			}
		}
		if (this.left) return;
		this.real = borrow(noun);
		this.real.set(this.state, true);
		this.real.act("arrive");
		this.root.add(this.real.root);
	}

	get bounds() {
		const { x0, x1, z0, z1, h } = foot(this.noun);
		return { width: x1 - x0, height: h, depth: z1 - z0 };
	}

	path(): null {
		return null;
	}

	set(state: State, snap?: boolean, said?: keyof State) {
		this.state = { ...state };
		this.real?.set(state, snap, said);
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

	/** Himself, once he is here. */
	get self() {
		return this.real;
	}
}

/** Whoever this is, or the one it stands for as soon as he has come. The stage
 * then takes him in its place, or it would never know a hill for a hill. */
export const come = (body: Told): Told =>
	(body instanceof Late && body.self) || body;

/** The end once it has got round in front and stands in the road: the same body,
 * looking back the way it came from. */
class Front implements Told {
	readonly root = new THREE.Group();
	readonly bounds = { width: 4.8, height: 3.3, depth: 4.8 };
	private readonly end: Chaser & Pick<End, "p"> = dress(new End());
	private readonly prey = new THREE.Vector3(8, 1.4, 0);

	constructor() {
		const turned = new THREE.Group();
		turned.rotation.y = Math.PI;
		turned.add(this.end.root);
		this.root.add(turned);
	}

	path(): null {
		return null;
	}

	set(state: State, snap?: boolean, said?: keyof State) {
		this.end.set(state, snap, said);
	}

	act(what: Act) {
		this.end.act(what);
	}

	update(dt: number) {
		const straight = (s: number, out: THREE.Vector3) => {
			out.set(s, 0, 0);
			return 0;
		};
		this.end.update(dt, straight, 0, this.prey, 0.7);
	}

	dispose() {
		this.root.removeFromParent();
		const { p } = this.end;
		p.dispose();
		(p.mesh.material as THREE.Material).dispose();
		p.mesh.customDepthMaterial?.dispose();
	}
}

/** One of each, made while nothing happens. Made in the frame in which he
 * arrives, he would hold it up. */
const spare = new Map<string, Told>();
const RESTOCKED_MS = 2600;

function make(noun: string, create: () => Told): Told {
	const body = dress(create());
	nouns.set(body, noun);
	return body;
}

function stock(noun: string) {
	const create = ready.get(noun);
	if (create && !spare.has(noun)) spare.set(noun, make(noun, create));
}

export function borrow(noun: string): Told {
	if (noun === "end") return new Front();
	const create = ready.get(noun);
	if (!create || !isOpen) return new Late(noun);
	const body = spare.get(noun);
	if (!body) return make(noun, create);
	spare.delete(noun);
	setTimeout(() => stock(noun), RESTOCKED_MS);
	return body;
}

/** Nothing is kept for the next one: these carry what was done to them. */
export function give(_noun: string, body: Body, _hurt: boolean) {
	body.dispose();
}

// ---- the graphics card

/** One of each body is kept out of sight. three.js forgets a shader when the last
 * material that wears it goes, and making it again would stop the picture. */
const kept = new Map<string, Told>();

/** Sends whoever has come to the card, a little in each frame, or at once. */
export async function warm(
	renderer: THREE.WebGLRenderer,
	scene: THREE.Scene,
	camera: THREE.Camera,
	atOnce = false,
) {
	const fresh = [...ready].filter(([name]) => !kept.has(name));
	for (const [name, create] of fresh) kept.set(name, dress(create()));
	const roots = fresh.map(([name]) => (kept.get(name) as Told).root);
	await send(renderer, scene, camera, roots, atOnce);
	for (const [name] of fresh) {
		if (!atOnce) await new Promise((next) => setTimeout(next));
		stock(name);
	}
}
