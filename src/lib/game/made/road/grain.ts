// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Smooth noise for every surface, from one look at a block of random numbers:
 * the card blends the eight corners itself. It is written into the shaders some
 * seventy times, so its shortness is what counts: a newcomer waits for every
 * line of a shader to be compiled. Every material of three's own has the block
 * already (`light.ts`); a `ShaderMaterial` takes `...GRAIN_UNIFORMS`. Put
 * `GRAIN` before the first use.
 */
import * as THREE from "three";

const N = 64;
const TABLE = (() => {
	const v = new Uint8Array(N * N * N);
	let a = 11;
	for (let i = 0; i < v.length; i++) {
		a = (Math.imul(a ^ (a >>> 15), 2246822519) + 3266489917) >>> 0;
		v[i] = (a >>> 13) & 255;
	}
	const t = new THREE.Data3DTexture(v, N, N, N);
	t.format = THREE.RedFormat;
	t.minFilter = t.magFilter = THREE.LinearFilter;
	t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
	t.unpackAlignment = 1;
	t.needsUpdate = true;
	return t;
})();
export const GRAIN_UNIFORMS = { uGrain: { value: TABLE } };
export const GRAIN = /* glsl */ `
#ifndef GRAIN_ON
#define GRAIN_ON
	uniform mediump sampler3D uGrain;
	float grain3( vec3 p ) {
		vec3 i = floor( p );
		vec3 f = p - i;
		return textureLod( uGrain, ( i + f * f * ( 3.0 - 2.0 * f ) + 0.5 ) * ${1 / N}, 0.0 ).r;
	}
	float grain2( vec2 p ) {
		return grain3( vec3( p, 0.0 ) );
	}
#endif
`;
