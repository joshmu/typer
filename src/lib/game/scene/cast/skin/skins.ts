import * as THREE from "three";
import { drawAfter, drawBefore, drawWhole } from "../draw-order";
import { smoothstep } from "../easing";
import type { Baked, Stuff } from "../format";
import { bodyMaterial, shadowMaterial, shellMaterial } from "./materials";
import { skinUniforms } from "./uniforms";

/** How long one skin takes to take over from another, in seconds. */
const CHANGE_SECONDS = 0.42;

/** The middle of the face and how big it is, from the eyes and the mouth. */
function faceOf({ bones, box, mouth }: Baked): THREE.Vector4 {
	const eyes = bones.filter(({ reach }) => reach).map(({ at }) => at);
	const middle = mouth.clone();
	let radius = box.max.y * 0.2;
	if (eyes.length) {
		const between = eyes
			.reduce((sum, eye) => sum.add(eye), new THREE.Vector3())
			.divideScalar(eyes.length);
		middle.lerp(between, 0.7);
		radius = Math.max(radius, middle.distanceTo(eyes[0]) * 1.7);
	}
	return new THREE.Vector4(
		middle.x,
		middle.y,
		middle.z,
		Math.min(radius, box.max.y * 0.42),
	);
}

/**
 * What is drawn of a body: the skin it wears, the one it is changing out of, and a shell of ice. A change of stuff sweeps from nose to
 * tail, and while it does both skins are there, each drawn only from its own end to where the change has got to.
 */
export class Skins {
	readonly uniforms = skinUniforms();
	readonly shell: THREE.SkinnedMesh;
	/** What it is made of, and what it was made of before that. */
	stuff: Stuff = "flesh";
	private last: Stuff = "flesh";
	/** What is drawn: broken things fly apart as paper does, whatever they were. */
	private shown: Stuff = "flesh";
	private readonly lastUniforms = skinUniforms(this.uniforms);
	private readonly body: THREE.SkinnedMesh;
	private readonly lastBody: THREE.SkinnedMesh;
	private readonly materials: THREE.Material[] = [];
	/** 0 to 1 while it changes, or -1. */
	private change = -1;

	/** `isDressed` is asked just before drawing whether a cap or a bow can be seen. */
	constructor(
		private readonly baked: Baked,
		skeleton: THREE.Skeleton,
		into: THREE.Object3D,
		private readonly isDressed: () => boolean,
	) {
		const { skins, ice, box } = baked;
		const add = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
			const mesh = new THREE.SkinnedMesh(geometry, material);
			mesh.bind(skeleton, new THREE.Matrix4());
			mesh.frustumCulled = false;
			this.materials.push(material);
			into.add(mesh);
			return mesh;
		};
		const addBody = (uniforms: typeof this.uniforms, draw: () => void) => {
			const mesh = add(skins.flesh.geometry, bodyMaterial(uniforms));
			mesh.castShadow = true;
			mesh.receiveShadow = true;
			mesh.customDepthMaterial = shadowMaterial(uniforms);
			this.materials.push(mesh.customDepthMaterial);
			mesh.onBeforeRender = draw;
			mesh.onBeforeShadow = draw;
			return mesh;
		};
		this.body = addBody(this.uniforms, () => this.cutNew());
		this.lastBody = addBody(this.lastUniforms, () => this.cutOld());
		this.lastBody.visible = false;
		this.shell = add(ice, shellMaterial(this.uniforms));
		this.shell.renderOrder = 2;
		this.shell.receiveShadow = true;
		this.shell.visible = false;

		this.uniforms.uHeight.value = box.max.y;
		this.uniforms.uMiddle.value.set(
			(box.min.x + box.max.x) / 2,
			box.max.y * 0.45,
			0,
		);
		this.uniforms.uFace.value.copy(faceOf(baked));
	}

	private get isWhole() {
		return this.change < 0 || this.uniforms.uWipe.value.y === 0;
	}

	private cutNew() {
		const skin = this.baked.skins[this.shown];
		if (this.isWhole) {
			drawWhole(skin, this.isDressed());
		} else {
			drawBefore(skin, this.uniforms.uWipe.value.x, this.isDressed());
		}
	}

	private cutOld() {
		const skin = this.baked.skins[this.last];
		if (this.isWhole) {
			drawWhole(skin, this.isDressed());
		} else {
			drawAfter(skin, this.uniforms.uWipe.value.x, this.isDressed());
		}
	}

	/** Changes over at once, or in a sweep. */
	wear(stuff: Stuff, isAtOnce: boolean) {
		if (isAtOnce) {
			this.stuff = stuff;
			this.last = stuff;
			this.change = -1;
		} else if (stuff !== this.stuff) {
			this.last = this.stuff;
			this.stuff = stuff;
			this.change = 0;
		}
	}

	update(dt: number, ice: number, wet: number, isBroken: boolean) {
		if (this.change >= 0) {
			this.change += dt / CHANGE_SECONDS;
			if (this.change >= 1) {
				this.change = -1;
			}
		}
		const { box, skins } = this.baked;
		const isChanging = this.change >= 0;
		const line =
			box.min.x -
			0.25 +
			(box.max.x - box.min.x + 0.5) * smoothstep(0.12, 1, this.change);
		this.uniforms.uWipe.value.set(line, isChanging ? -1 : 0, 1);
		this.lastUniforms.uWipe.value.set(line, 1, 1);

		this.shown = isBroken ? "paper" : this.stuff;
		this.body.geometry = skins[this.shown].geometry;
		this.lastBody.visible = isChanging && !isBroken;
		if (this.lastBody.visible) {
			this.lastBody.geometry = skins[this.last].geometry;
		}
		const set = ({ uStuff }: typeof this.uniforms, stuff: Stuff) =>
			uStuff.value.set(
				stuff === "paper" ? 1 : 0,
				stuff === "iron" ? 1 : 0,
				ice,
				wet,
			);
		set(this.uniforms, this.stuff);
		set(this.lastUniforms, this.last);
	}

	dispose() {
		for (const material of this.materials) {
			material.dispose();
		}
	}
}
