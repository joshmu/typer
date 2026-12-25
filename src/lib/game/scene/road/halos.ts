import * as THREE from "three";

/** `spot` is the middle and the radius. `light` is the colour and a number of its own for the flicker.
 * A halo is pulled towards the camera by part of its radius, so the lamp inside it does not cut it in half. One without light has no size. */
const VERTEX = /* glsl */ `
attribute vec4 spot;
attribute vec4 light;
uniform float uTime;
varying vec2 vUv;
varying vec3 vColour;
void main() {
	vUv = position.xy;
	float flicker = 0.92 + 0.08 * sin( uTime * ( 1.5 + light.w * 3.0 ) + light.w * 40.0 );
	vColour = light.rgb * flicker;
	vec4 p = viewMatrix * vec4( spot.xyz, 1.0 );
	p.xyz *= 1.0 - 0.6 * spot.w / max( length( p.xyz ), 1.0 );
	p.xy += position.xy * spot.w * step( 0.001, dot( light.rgb, vec3( 1.0 ) ) );
	gl_Position = projectionMatrix * p;
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying vec3 vColour;
void main() {
	float d = length( vUv );
	if ( d > 1.0 ) discard;
	float a = 1.0 - d;
	gl_FragColor = vec4( vColour * ( a * a * 0.55 + a * a * a * a * 0.45 ), 1.0 );
}
`;

/** Glow without a bloom pass: soft cards that face the camera, all in one draw.
 * `take` a number, `put` that halo somewhere, and `give` the number back. */
export class Halos {
	readonly mesh: THREE.Mesh<
		THREE.InstancedBufferGeometry,
		THREE.ShaderMaterial
	>;
	readonly uniforms = { uTime: { value: 0 } };
	private spot: THREE.InstancedBufferAttribute;
	private light: THREE.InstancedBufferAttribute;
	private free: number[] = [];
	private colour = new THREE.Color();

	constructor(readonly max = 160) {
		const geometry = new THREE.InstancedBufferGeometry();
		const quad = new THREE.PlaneGeometry(2, 2);
		geometry.index = quad.index;
		geometry.setAttribute("position", quad.getAttribute("position"));
		this.spot = new THREE.InstancedBufferAttribute(
			new Float32Array(max * 4),
			4,
		);
		this.light = new THREE.InstancedBufferAttribute(
			new Float32Array(max * 4),
			4,
		);
		geometry.setAttribute("spot", this.spot);
		geometry.setAttribute("light", this.light);
		geometry.instanceCount = max;
		const material = new THREE.ShaderMaterial({
			uniforms: this.uniforms,
			vertexShader: VERTEX,
			fragmentShader: FRAGMENT,
			transparent: true,
			depthWrite: false,
			// Screen blending: light on top of light never burns out to flat white.
			blending: THREE.CustomBlending,
			blendSrc: THREE.OneFactor,
			blendDst: THREE.OneMinusSrcColorFactor,
			toneMapped: false,
		});
		this.mesh = new THREE.Mesh(geometry, material);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 6;
		this.mesh.name = "halos";
		for (let i = max - 1; i >= 0; i--) {
			this.free.push(i);
		}
	}

	/** -1 when all are in use. `put` and `give` ignore -1, so nobody has to check. */
	take() {
		return this.free.pop() ?? -1;
	}

	give(i: number) {
		if (i >= 0) {
			this.put(i, 0, -99, 0, 0, 0, 0);
			this.free.push(i);
		}
	}

	put(
		i: number,
		x: number,
		y: number,
		z: number,
		radius: number,
		colour: number,
		power = 1,
	) {
		if (i < 0) {
			return;
		}
		const { r, g, b } = this.colour.setHex(colour, THREE.LinearSRGBColorSpace);
		this.spot.setXYZW(i, x, y, z, radius);
		this.light.setXYZW(i, r * power, g * power, b * power, (i * 0.618) % 1);
		for (const attribute of [this.spot, this.light]) {
			attribute.addUpdateRange(i * 4, 4);
			attribute.needsUpdate = true;
		}
	}

	dispose() {
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
	}
}
