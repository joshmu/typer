import * as THREE from "three";
import { MIST_COLOUR } from "./mist";

/** Everything about the light of a place, as numbers that can be eased from one place to the next. */
export interface Sky {
	mist: number;
	top: number;
	/** Where the mist begins and where it hides everything, in metres. */
	near: number;
	far: number;
	sun: number;
	sunPower: number;
	/** Light from the sky and from the ground, and how strong. */
	above: number;
	below: number;
	fill: number;
	/** Strength of the sun's disc in the glow, 0 for none. */
	disc: number;
	/** 1 draws a ceiling instead of a sky. */
	roof: number;
}

/** Follows the camera's turning but not its place, and sits just in front of the far plane. */
const VERTEX = /* glsl */ `
varying vec3 vRay;
void main() {
	vRay = position;
	vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1.0 );
	gl_Position = p.xyww;
	gl_Position.z *= 0.99999;
}
`;

const FRAGMENT = /* glsl */ `
varying vec3 vRay;
uniform vec3 uMist;
uniform vec3 uTop;
uniform float uDisc;
uniform float uRoof;
uniform float uTime;
${MIST_COLOUR}
void main() {
	vec3 ray = normalize( vRay );
	float height = clamp( ray.y, 0.0, 1.0 );
	vec3 colour = mix( mistColour( ray, uMist ), uTop, pow( smoothstep( 0.0, 0.62, height ), 0.75 ) );

	vec3 toSun = normalize( vec3( 0.62, 0.135, -0.78 ) );
	float angle = acos( clamp( dot( ray, toSun ), -1.0, 1.0 ) );
	float disc = smoothstep( 0.052, 0.049, angle ) * 0.95 + 0.22 * exp( -angle * 9.0 );
	colour = mix( colour, vec3( 1.0, 0.965, 0.86 ), disc * uDisc );

	float beams = smoothstep( 0.46, 0.5, abs( fract( atan( ray.x, -ray.z ) * 3.2 ) - 0.5 ) );
	colour = mix( colour, colour * 0.8, beams * uRoof * smoothstep( 0.02, 0.2, height ) );
	gl_FragColor = vec4( colour, 1.0 );
}
`;

/** The sky: drawn after everything solid, only where nothing else is. It meets the mist exactly at the horizon. */
export class Dome {
	readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
	/** The colours go to the screen as they are, so give them as sRGB. */
	readonly uniforms = {
		uMist: { value: new THREE.Color() },
		uTop: { value: new THREE.Color() },
		uDisc: { value: 1 },
		uRoof: { value: 0 },
		uTime: { value: 0 },
	};

	constructor() {
		const material = new THREE.ShaderMaterial({
			uniforms: this.uniforms,
			vertexShader: VERTEX,
			fragmentShader: FRAGMENT,
			depthWrite: false,
			side: THREE.BackSide,
			toneMapped: false,
		});
		this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), material);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 5;
		this.mesh.name = "sky";
	}

	dispose() {
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
	}
}
