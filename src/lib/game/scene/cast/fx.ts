import * as THREE from "three";
import type { Baked } from "./format";
import {
	FX_FRAGMENT_COLOR,
	FX_FRAGMENT_HEAD,
	FX_VERTEX,
	FX_VERTEX_HEAD,
} from "./fx-shader";
import type { FxShapes } from "./fx-shapes";
import type { SkinUniforms } from "./skin/uniforms";

export { type FxShapes, fxShapes } from "./fx-shapes";

/** Below this, something is not worth drawing. */
const LITTLE = 0.01;

export interface FxAmounts {
	/** 0 to 1 for a fire. */
	smoke: number;
	/** 0 to 1 while it digs its heels in. */
	dust: number;
	/** Which way it shouts, in radians above straight ahead. */
	aim: number;
	/** Said twice, of how it feels: louder snores, butterflies, dribble, and strokes of noise. */
	asleep: number;
	kind: number;
	hungry: number;
	loud: number;
}

/**
 * What leaves a body: flames, smoke, drips, a puddle, snores, shouts, dribble, butterflies. One mesh and one draw, moved by the graphics
 * card, on the same bones as the body.
 */
export class Fx {
	readonly mesh: THREE.SkinnedMesh;
	private readonly material: THREE.MeshLambertMaterial;
	private readonly uniforms = {
		uPuff: { value: new THREE.Vector2() },
		uAim: { value: 0 },
		uTurn: { value: 0 },
		uSay: { value: new THREE.Vector4() },
		uBox: { value: new THREE.Vector3() },
	};
	private puff = 0;
	private isDust = 0;
	/** How many points at the front of the shapes to leave out: the flames, when there is no fire. */
	private skipped = 0;

	constructor(
		private readonly shapes: FxShapes,
		skeleton: THREE.Skeleton,
		private readonly skin: SkinUniforms,
		{ turn, box }: Baked,
	) {
		this.uniforms.uTurn.value = turn;
		box.getSize(this.uniforms.uBox.value);
		this.material = this.makeMaterial();
		this.mesh = new THREE.SkinnedMesh(shapes.geometry, this.material);
		this.mesh.onBeforeRender = () =>
			shapes.geometry.setDrawRange(this.skipped, shapes.total - this.skipped);
		this.mesh.bind(skeleton, new THREE.Matrix4());
		this.mesh.frustumCulled = false;
		this.mesh.visible = false;
	}

	private makeMaterial() {
		const material = new THREE.MeshLambertMaterial({
			vertexColors: true,
			side: THREE.DoubleSide,
		});
		material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, this.skin, this.uniforms);
			shader.vertexShader = shader.vertexShader
				.replace("#include <common>", `#include <common>\n${FX_VERTEX_HEAD}`)
				.replace("#include <begin_vertex>", "vec3 transformed = aAnchor;")
				.replace("#include <skinning_vertex>", FX_VERTEX);
			shader.fragmentShader = shader.fragmentShader
				.replace("#include <common>", `#include <common>\n${FX_FRAGMENT_HEAD}`)
				.replace("#include <color_fragment>", FX_FRAGMENT_COLOR)
				.replace(
					"#include <emissivemap_fragment>",
					"totalEmissiveRadiance += lit;",
				);
		};
		material.customProgramCacheKey = () => "cast-fx";
		return material;
	}

	/** Call it when the uniforms of the skin have been set. */
	update(dt: number, amounts: FxAmounts) {
		const { smoke, dust, aim, asleep, kind, hungry, loud } = amounts;
		this.uniforms.uSay.value.set(asleep, kind, hungry, loud);
		const wanted = Math.max(smoke, dust);
		this.puff += (wanted - this.puff) * (1 - Math.exp(-8 * dt));
		if (wanted > LITTLE) {
			this.isDust = dust > 0 ? 1 : 0;
		}
		this.uniforms.uPuff.value.set(this.puff, this.isDust);
		this.uniforms.uAim.value = aim;
		this.mesh.visible = this.hasAnything();
		const isBurning = this.skin.uFate.value.x > LITTLE;
		this.skipped = isBurning ? 0 : this.shapes.flames;
	}

	private hasAnything() {
		const { uFate, uStuff, uDryness, uAsleep, uLoud } = this.skin;
		const say = this.uniforms.uSay.value;
		const { x: burning, y: melted, w: broken } = uFate.value;
		const { z: ice, w: wet } = uStuff.value;
		const { x: dry, z: goneOut } = uDryness.value;
		return (
			broken < 0 &&
			(melted > 0 ||
				this.puff > 0.02 ||
				say.y + say.z + say.w > LITTLE ||
				Math.max(burning, wet, ice, dry, goneOut, uAsleep.value, uLoud.value) >
					LITTLE)
		);
	}

	dispose() {
		this.material.dispose();
		this.mesh.removeFromParent();
	}
}
