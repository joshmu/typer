// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Everything on the stage that needs no shapes, made in the first moments of
 * the page, so that its shaders are compiled while the shapes are still being
 * made. Compiling is most of what a newcomer waits for: nobody's machine has
 * seen these shaders before. What the opening picture needs goes first. The
 * rest is linked beside it and drawn for the first time afterwards, a piece a
 * frame. A new material of its own costs every newcomer about a tenth of a
 * second and more: use one of these if you can, and if you cannot, stand one in
 * here.
 */

import * as THREE from "three";
import { Shell } from "../bodies/fx";
import { heavyMaterial, newSkin, sunkAt } from "../bodies/heavy";
import { shadowOf } from "../bodies/states";
import { Physics } from "../physics/index";
import { Model, single } from "../road/kit";
import { Sheets } from "../road/light";
import { Bits } from "./bits";
import { BlockRoad } from "./blocks";
import { Country } from "./country";
import { shadow as thrown } from "./frame";
import { dot, drawn, drawnYet, finish, link, programOf } from "./send";
import { Trail } from "./trail";

/** How far every letter leans to the reader. */
export const LEAN = 1.0;
export class Early {
	readonly scene = new THREE.Scene();
	readonly camera = new THREE.PerspectiveCamera(37, 1.6, 0.3, 260);
	readonly country: Country;
	readonly road: BlockRoad;
	readonly bits: Bits;
	readonly phys: Physics;
	readonly shell = new Shell();
	readonly sheets: Sheets;
	/** One of each kind of body and prop, so small that nobody sees them. */
	private stand = new THREE.Group();
	private long: THREE.Object3D;
	constructor(o: { seed?: number; first?: string; places?: string[] } = {}) {
		this.country = new Country(this.scene, {
			seed: o.seed ?? 7,
			first: o.first ?? "field",
			places: o.places,
			bare: true,
		});
		this.sheets = new Sheets(this.country.sun.light);
		this.road = new BlockRoad({ capacity: 1024, lean: LEAN });
		this.bits = new Bits(420, this.country.ground);
		this.phys = new Physics(this.road, this.country.ground, sunkAt);
		this.scene.add(
			this.sheets.mesh,
			this.phys.root,
			this.shell.mesh,
			this.road.root,
			this.bits.mesh,
		);
		const short = body(true);
		this.long = body(false);
		const prop = single(new Model(null).slab(0.01, 0.01, 0.01, 0).build());
		prop.castShadow = prop.receiveShadow = true;
		{
			/*
			 * the pass that says where a body is before it is given a colour is the
			 * shadow's shader, drawn into the picture: another one for the card. And
			 * the stroke behind the rider
			 */
			const m = shadowOf(newSkin(), true);
			m.colorWrite = false;
			m.polygonOffset = true;
			const o = new THREE.SkinnedMesh(short.geometry, m);
			o.bind(short.skeleton, new THREE.Matrix4());
			o.frustumCulled = false;
			short.add(o);
			this.stand.add(new Trail().mesh);
			/*
			 * and what whoever is far away throws: made when it was first wanted, it
			 * held the first picture up by more than a second
			 */
			const t = thrown().mesh;
			t.visible = true;
			this.stand.add(t);
		}
		this.stand.add(short, this.long, prop);
		this.stand.position.y = -400;
		this.scene.add(this.stand);
	}
	/**
	 * What is not in the opening picture. It is kept out of the scene until its
	 * shaders are there, because whatever is drawn before that holds up the
	 * picture.
	 */
	private later: [THREE.Object3D, THREE.Object3D][] = [];
	/** Link the shaders of the opening picture and have the card finish them. */
	async ready(r: THREE.WebGLRenderer) {
		const { scene, camera } = this;
		for (const o of [
			this.long,
			this.phys.root,
			this.shell.mesh,
			this.bits.mesh,
		]) {
			this.later.push([o, o.parent as THREE.Object3D]);
			o.removeFromParent();
		}
		await this.asLinked(r, link(r, scene, camera));
		const show = [
			this.country.contacts.mesh,
			this.country.halos.mesh,
			this.sheets.mesh,
		].map((m) => [m, m.visible] as const);
		for (const [m] of show) {
			m.visible = true;
		}
		const road: [THREE.InstancedBufferGeometry, number][] =
			[]; /* no letter lies there yet, and one that is not drawn is not ready */
		this.road.root.traverse((o) => {
			const g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry;
			if (g?.isInstancedBufferGeometry && !g.instanceCount) {
				road.push([g, g.instanceCount]);
				g.instanceCount = 1;
			}
		});
		const props: [THREE.Object3D, boolean][] = [];
		scene.traverse((o) => {
			if (isProp(o)) {
				props.push([o, o.visible]);
				o.visible = false;
			}
		});
		dot(r, () => r.render(scene, camera));
		for (const [g, n] of road) {
			g.instanceCount = n;
		}
		drawn(r, scene);
		for (const [o, v] of props) {
			o.visible = v;
		}
		for (const [m, v] of show) {
			m.visible = v;
		}
	}
	/**
	 * The card finishes a shader only when it is first drawn, a quarter of a
	 * second each, one behind the other. So each is drawn as soon as it is
	 * linked, while the others still are.
	 */
	private async asLinked(r: THREE.WebGLRenderer, all: Promise<void>) {
		if (!r.extensions.has("KHR_parallel_shader_compile")) {
			return all;
		}
		let done = false;
		const end = () => {
			done = true;
		};
		all.then(end, end);
		const ms: THREE.Mesh[] = [];
		this.scene.traverseVisible((o) => {
			if ((o as THREE.Mesh).isMesh && !isProp(o)) {
				ms.push(o as THREE.Mesh);
			}
		});
		while (!done) {
			const now = ms.find((m) => {
				const p = programOf(r, m.material as THREE.Material) as
					| { isReady?(): boolean }
					| undefined;
				return p && !drawnYet(p) && p.isReady?.();
			});
			if (now) {
				await finish(r, this.scene, [now], true);
			}
			await new Promise((f) => setTimeout(f, now ? 0 : 8));
		}
		/* and if linking failed, whoever asked hears of it */
		await all;
	}
	/**
	 * Whatever is left: linked beside the page, finished one a frame, and only
	 * then in the scene. `quick` is for before play.
	 */
	async rest(r: THREE.WebGLRenderer, quick = false) {
		const l = this.later.splice(0);
		/*
		 * whatever goes wrong with one, the country is whole in the end: it is
		 * drawn with a stop then
		 */
		const well = (e: unknown) =>
			console.warn("a piece comes without its shader:", e);
		await Promise.all(
			l.map(([o]) => link(r, this.scene, this.camera, o).catch(well)),
		);
		for (const [o, up] of l) {
			await finish(r, this.scene, [o], quick).catch(well);
			up.add(o);
		}
	}
	/**
	 * The stage has taken it over. The stand-ins stay, unseen: three.js forgets a
	 * shader when the last that wears it goes.
	 */
	leave() {
		this.stand.visible = false;
	}
}
/**
 * What stands about: trees, masts, houses. The first picture comes without
 * them, a third of a second sooner; they are there before the page that asks
 * who has faded.
 */
const isProp = (o: THREE.Object3D) => {
	const m = (o as THREE.Mesh).material as THREE.Material | undefined;
	return (
		!!m &&
		!Array.isArray(m) &&
		m.customProgramCacheKey().startsWith("story-prop")
	);
};
export function withoutProps(scene: THREE.Scene, r: THREE.WebGLRenderer) {
	const held: THREE.Object3D[] = [];
	scene.traverse((o) => {
		if (isProp(o) && o.layers.isEnabled(0)) {
			o.layers.disable(0);
			held.push(o);
		}
	});
	return async () => {
		const one = held.find((o) => (o as THREE.Mesh).isMesh);
		if (one) {
			await finish(r, scene, [one], true);
		}
		for (const o of held) {
			o.layers.enable(0);
		}
	};
}
/**
 * A body of one triangle, laid out as `Sculpt.build` lays out all of them: the
 * card makes a shader ready for one layout only.
 */
function body(plain: boolean): THREE.SkinnedMesh {
	const g = new THREE.BufferGeometry();
	for (const [k, n] of [
		["position", 3],
		["normal", 3],
		["hue", 3],
		["surf", 2],
		["flow", 3],
		["skinIndex", 4],
		["skinWeight", 4],
		["grow", 4],
	] as const) {
		g.setAttribute(
			k,
			k === "skinIndex"
				? new THREE.Uint16BufferAttribute(new Uint16Array(3 * n), n)
				: new THREE.Float32BufferAttribute(
						new Float32Array(3 * n).fill(k === "skinWeight" ? 0.25 : 0.001),
						n,
					),
		);
	}
	g.setIndex(new THREE.Uint32BufferAttribute([0, 1, 2], 1));
	const skin = newSkin();
	const m = new THREE.SkinnedMesh(g, heavyMaterial(skin, plain));
	const bone = new THREE.Bone();
	m.add(bone);
	m.bind(new THREE.Skeleton([bone]), new THREE.Matrix4());
	m.frustumCulled = false;
	m.castShadow = m.receiveShadow = true;
	m.customDepthMaterial = shadowOf(skin);
	return m;
}
