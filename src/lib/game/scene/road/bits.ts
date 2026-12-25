/** Debris: every burst in the game from one mesh and one draw. The path of a chip is worked out on the graphics card from when it was thrown,
 * so a burst of 20 writes 20 short rows once and costs nothing after that. The oldest chips are used again, so it never grows. */
import * as THREE from "three";

/** `from` is where a chip was thrown from and when, `fly` its speed and the height of the ground under it, `look` its colour and a number of its own. */
const VERTEX_HEAD = /* glsl */ `
#include <common>
attribute vec4 from;
attribute vec4 fly;
attribute vec4 look;
uniform float uTime;
varying vec3 vColour;
mat2 turn( float angle ) {
	float c = cos( angle );
	float s = sin( angle );
	return mat2( c, s, -s, c );
}
`;

const VERTEX_SPIN = /* glsl */ `
float age = uTime - from.w;
float spin = 6.0 + fract( look.w * 13.0 ) * 6.0;
vec3 spun = position;
vec3 objectNormal = normal;
spun.yz = turn( age * spin ) * spun.yz;
objectNormal.yz = turn( age * spin ) * objectNormal.yz;
spun.xy = turn( age * spin * 0.7 ) * spun.xy;
objectNormal.xy = turn( age * spin * 0.7 ) * objectNormal.xy;
`;

/** Thrown up, pulled down, and turned back up at the ground at about a fifth of the height. It shrinks away at the end of its life. */
const VERTEX_FLIGHT = /* glsl */ `
const float LIFE = 1.25;
float size = ( 0.07 + 0.13 * fract( look.w * 7.0 ) ) * smoothstep( LIFE, LIFE - 0.4, age ) * step( 0.0, age );
vec3 centre = from.xyz + fly.xyz * age;
float height = from.y + fly.y * age - 8.0 * age * age;
centre.y = fly.w + abs( height - fly.w ) * ( height < fly.w ? 0.22 : 1.0 );
vec3 transformed = centre + spun * size;
vColour = look.rgb;
`;

/** Seconds a burst stays in the picture, a little longer than a chip lives. */
const BURST_TIME = 1.4;
/** Chips that were never thrown carry a time that never comes. */
const NEVER = 1e6;

function chipMaterial(uTime: { value: number }) {
	const material = new THREE.MeshLambertMaterial();
	material.customProgramCacheKey = () => "bits";
	material.onBeforeCompile = (shader) => {
		shader.uniforms.uTime = uTime;
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", VERTEX_HEAD)
			.replace("#include <beginnormal_vertex>", VERTEX_SPIN)
			.replace("#include <begin_vertex>", VERTEX_FLIGHT);
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", "#include <common>\nvarying vec3 vColour;")
			.replace("#include <color_fragment>", "diffuseColor.rgb = vColour;")
			.replace(
				"vec3 totalEmissiveRadiance = emissive;",
				"vec3 totalEmissiveRadiance = vColour * 0.25;",
			);
	};
	return material;
}

export class Bits {
	readonly mesh: THREE.Mesh<
		THREE.InstancedBufferGeometry,
		THREE.MeshLambertMaterial
	>;
	private from: THREE.InstancedBufferAttribute;
	private fly: THREE.InstancedBufferAttribute;
	private look: THREE.InstancedBufferAttribute;
	private next = 0;
	private time = 0;
	private until = 0;
	private uTime = { value: 0 };
	private colour = new THREE.Color();

	/** `floor` is the height of the ground at x, z. Without it chips land 3 below where they were thrown. */
	constructor(
		readonly max = 256,
		private floor?: (x: number, z: number) => number,
	) {
		const box = new THREE.BoxGeometry(1, 1, 1);
		const geometry = new THREE.InstancedBufferGeometry();
		geometry.index = box.index;
		geometry.setAttribute("position", box.getAttribute("position"));
		geometry.setAttribute("normal", box.getAttribute("normal"));
		geometry.instanceCount = max;
		const perChip = (name: string) => {
			const attribute = new THREE.InstancedBufferAttribute(
				new Float32Array(max * 4),
				4,
			);
			geometry.setAttribute(name, attribute);
			return attribute;
		};
		this.from = perChip("from");
		this.fly = perChip("fly");
		this.look = perChip("look");
		for (let i = 0; i < max; i++) {
			this.from.setW(i, NEVER);
		}
		this.mesh = new THREE.Mesh(geometry, chipMaterial(this.uTime));
		this.mesh.frustumCulled = false;
		this.mesh.name = "bits";
	}

	burst(at: THREE.Vector3, colour: number, count = 14, power = 1) {
		const { r, g, b } = this.colour.setHex(colour);
		const ground = this.floor?.(at.x, at.z) ?? at.y - 3;
		for (let k = 0; k < count; k++) {
			const i = this.next;
			this.next = (this.next + 1) % this.max;
			this.from.setXYZW(i, at.x, at.y, at.z, this.time);
			this.fly.setXYZW(
				i,
				(Math.random() - 0.5) * 6 * power,
				(2 + Math.random() * 5) * power,
				(Math.random() - 0.5) * 6 * power,
				ground + 0.08,
			);
			this.look.setXYZW(i, r, g, b, Math.random());
			for (const attribute of [this.from, this.fly, this.look]) {
				attribute.addUpdateRange(i * 4, 4);
				attribute.needsUpdate = true;
			}
		}
		this.until = this.time + BURST_TIME;
	}

	update(dt: number) {
		this.time += dt;
		this.uTime.value = this.time;
		this.mesh.visible = this.time < this.until;
	}

	dispose() {
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
		this.mesh.removeFromParent();
	}
}
