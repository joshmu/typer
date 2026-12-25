import * as THREE from "three";
import { BODY_COLOR } from "./shader-body";
import { COMMON, DISCARD_ABSENT, VARYINGS } from "./shader-common";
import { LAST_LIGHT } from "./shader-light";
import { VERTEX_AT_REST, VERTEX_HEAD, VERTEX_POSED } from "./shader-vertex";
import type { SkinUniforms } from "./uniforms";

type Part = "body" | "shell" | "depth";

/** Puts the shader of a body into one of three.js's own materials, so that its lights, shadows and fog stay three.js's business. */
function wear<M extends THREE.Material>(
	material: M,
	uniforms: SkinUniforms,
	part: Part,
): M {
	const head = `#include <common>\n${part === "shell" ? "#define SHELL\n" : ""}${COMMON}`;
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, uniforms);
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", `${head}${VERTEX_HEAD}`)
			.replace("#include <begin_vertex>", VERTEX_AT_REST)
			.replace(
				"#include <skinning_vertex>",
				`#include <skinning_vertex>\n${VERTEX_POSED}`,
			);
		const fragment = shader.fragmentShader.replace(
			"#include <common>",
			`${head}${VARYINGS}`,
		);
		shader.fragmentShader =
			part === "depth"
				? fragment.replace(
						"#include <map_fragment>",
						`${DISCARD_ABSENT}\n#include <map_fragment>`,
					)
				: fragment
						.replace("#include <color_fragment>", BODY_COLOR)
						.replace(
							"#include <roughnessmap_fragment>",
							"float roughnessFactor = mix( roughness, .24, gloss );",
						)
						.replace(
							"#include <emissivemap_fragment>",
							"totalEmissiveRadiance += lit;",
						)
						.replace("#include <opaque_fragment>", LAST_LIGHT);
	};
	// every body has materials of its own, and all of them share three programs
	material.customProgramCacheKey = () => `cast-${part}`;
	return material;
}

export const bodyMaterial = (uniforms: SkinUniforms) =>
	wear(
		new THREE.MeshStandardMaterial({
			vertexColors: true,
			roughness: 0.86,
			metalness: 0,
			side: THREE.DoubleSide,
			shadowSide: THREE.DoubleSide,
		}),
		uniforms,
		"body",
	);

/** The block of ice round a body. */
export const shellMaterial = (uniforms: SkinUniforms) =>
	wear(
		new THREE.MeshStandardMaterial({
			vertexColors: true,
			roughness: 0.9,
			transparent: true,
			depthWrite: false,
		}),
		uniforms,
		"shell",
	);

/** Its shadow, which has the same holes in it. */
export const shadowMaterial = (uniforms: SkinUniforms) =>
	wear(new THREE.MeshDepthMaterial(), uniforms, "depth");
