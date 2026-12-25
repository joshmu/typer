// Written by scripts/game/port. The next run writes over any change made here.
/**
 * A doorway torn through whatever stands in the road, on the camera's side of
 * it, so that the words and the rider inside can be seen. It is written into
 * three's own clipping chunk, so it works on any body, whoever made it, with
 * nothing to ask of its material. The uniform is a plain Float32Array because
 * three copies vectors for each material but passes other values by reference
 * (`UniformsUtils.clone`).
 */
import * as THREE from "three";

/**
 * x, y, z of the middle of the doorway on the ground, yaw | half its length,
 * height, how far behind the road it reaches, open 0..1 | seed
 */
const HOLES = 2;
const box = new Float32Array(16);
let installed = false;
export function installTear() {
	if (installed) {
		return;
	}
	installed = true;
	const c = THREE.ShaderChunk as Record<string, string>;
	for (const k of ["lambert", "standard", "physical", "phong"] as const) {
		(THREE.ShaderLib[k].uniforms as Record<string, unknown>).uDoorway = {
			value: box,
		};
	}
	c.clipping_planes_pars_fragment += /* glsl */ `
#if defined( USE_FOG ) && ( defined( LAMBERT ) || defined( STANDARD ) || defined( PHONG ) )
#define TEARS
		uniform mat4 uDoorway;
		float tearNoise( vec2 p ) {
			vec2 i = floor( p );
			vec2 f = fract( p );
			f = f * f * ( 3.0 - 2.0 * f );
			vec4 h = fract( sin( vec4( dot( i, vec2( 127.1, 311.7 ) ), dot( i + vec2( 1.0, 0.0 ), vec2( 127.1, 311.7 ) ), dot( i + vec2( 0.0, 1.0 ), vec2( 127.1, 311.7 ) ), dot( i + vec2( 1.0 ), vec2( 127.1, 311.7 ) ) ) ) * 43758.5453 );
			return mix( mix( h.x, h.y, f.x ), mix( h.z, h.w, f.x ), f.y );
		}
		/** Below 0 inside the doorway. */
		float tearAt( vec3 w, vec4 a, vec4 b ) {
			vec3 q = w - a.xyz;
			float c = cos( a.w );
			float s = sin( a.w );
			vec2 r = vec2( q.x * c - q.z * s, q.x * s + q.z * c );
			float n = ( tearNoise( vec2( r.x * 1.7, q.y * 1.7 ) ) - 0.5 ) * 0.7 + ( tearNoise( vec2( r.x * 6.0, q.y * 6.0 ) ) - 0.5 ) * 0.16;
			vec2 e = vec2( abs( r.x ) - b.x, q.y - b.y );
			float d = max( length( max( e + 0.8, 0.0 ) ) - 0.8, max( e.x, e.y ) ) + n + ( 1.0 - b.w ) * 4.0;
			return max( d, -r.y - b.z );
		}
#endif`;
}
/**
 * The line a body's shader needs. `Tears.wear` adds it to one material, so the
 * land, the road and the rider are left whole.
 */
const CUT = /* glsl */ `
#ifdef TEARS
	float torn = 1.0;
	if ( uDoorway[ 1 ].w > 0.0 ) torn = tearAt( cameraPosition + vFogRay, uDoorway[ 0 ], uDoorway[ 1 ] );
	if ( uDoorway[ 3 ].w > 0.0 ) torn = min( torn, tearAt( cameraPosition + vFogRay, uDoorway[ 2 ], uDoorway[ 3 ] ) );
	if ( torn < 0.0 ) discard;
#endif
`;
export function wearTears(o: THREE.Object3D) {
	o.traverse((m) => {
		/*
		 * and, while here, thinner rings of shouting and smaller puddles, which
		 * would lie across the words
		 */
		const mat = (m as THREE.Mesh).material as THREE.Material | undefined;
		if (!mat || Array.isArray(mat) || mat.userData.tears) {
			return;
		}
		mat.userData.tears = true;
		const was = mat.onBeforeCompile;
		const key = mat.customProgramCacheKey.bind(mat);
		mat.onBeforeCompile = (s, r) => {
			was.call(mat, s, r);
			s.vertexShader = s.vertexShader
				.replace(/\(\.4 \+ (1\. \* )?fat\)/, "(.24 + .3 * fat)")
				.replace(
					"q *= live;",
					"q *= live * mix(1., .5, smoothstep(1.4, 2.6, uSize));",
				)
				.replace(
					"offs = vec3(.10 + c * .45 +",
					"q *= .8; offs = vec3(-.10 - c * .40 +",
				)
				.replace(
					"q *= vec3(s, 1., s * .72);",
					"q *= vec3(s, 1., s * .72) * .62 * mix(1., .62, smoothstep(1.3, 2.6, uSize));",
				);
			s.fragmentShader = s.fragmentShader
				.replace(
					"#include <clipping_planes_fragment>",
					`#include <clipping_planes_fragment>\n${CUT}`,
				)
				.replace(
					"#include <opaque_fragment>",
					`
#ifdef TEARS
						outgoingLight = mix( outgoingLight, vec3( 0.95, 0.9, 0.8 ), smoothstep( 0.13, 0.04, torn ) * 0.85 );
#endif
#include <opaque_fragment>`,
				);
		};
		const k = key();
		mat.customProgramCacheKey = () => `${k}-torn`;
		mat.needsUpdate = true;
	});
}
export function setTear(
	i: number,
	x: number,
	y: number,
	z: number,
	yaw: number,
	half: number,
	tall: number,
	behind: number,
	open: number,
) {
	if (i < HOLES) {
		box.set([x, y, z, yaw, half, tall, behind, open], i * 8);
	}
}
export const clearTears = () => {
	box[7] = 0;
	box[15] = 0;
};
