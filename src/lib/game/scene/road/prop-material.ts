/** The one material every prop in every place wears, so the whole country costs one shader to build and one draw per kind of prop. */
import * as THREE from "three";

/** Shared by every prop. A place can ease `uWind`. */
export const kitUniforms = {
	uTime: { value: 0 },
	uWind: { value: 1 },
	/** Strength of everything that glows. */
	uLamp: { value: 1 },
	/** How much of the baked shading to use. */
	uShade: { value: 1 },
};

/** Movement of the country. `fx.x` is how a part moves (`MOVES` in `model.ts`) and `fx.y` how much.
 * `iKind` is per prop: a number of its own, what it does as a whole (`Kind.does`), its speed, and when it arrived. */
const MOVEMENT = /* glsl */ `
attribute vec4 tint;
attribute vec4 fx;
attribute vec3 pivot;
uniform float uTime;
uniform float uWind;
#ifdef USE_INSTANCING
attribute vec4 iKind;
#endif

mat2 turn( float angle ) {
	float c = cos( angle );
	float s = sin( angle );
	return mat2( c, s, -s, c );
}

void movePart( inout vec3 p, inout vec3 n, float own, vec3 root ) {
	vec3 q = p - pivot;
	if ( fx.x < 1.5 ) { // sway
		float gust = sin( uTime * 1.3 - root.x * 0.22 + root.z * 0.13 ) + 0.5 * sin( uTime * 2.9 + own * 6.0 - root.x * 0.4 );
		p.x += gust * fx.y * q.y * uWind;
		p.z += 0.35 * gust * fx.y * q.y * uWind;
	} else if ( fx.x < 2.5 ) { // spin
		mat2 r = turn( uTime * fx.y + own * 6.28 );
		q.xy = r * q.xy;
		n.xy = r * n.xy;
		p = pivot + q;
	} else if ( fx.x < 3.5 ) { // flap
		mat2 r = turn( sin( uTime * ( 7.0 + own * 2.5 ) + own * 20.0 ) * 0.75 * sign( q.z ) * fx.y );
		q.yz = r * q.yz;
		n.yz = r * n.yz;
		p = pivot + q;
	} else if ( fx.x < 4.5 ) { // beam
		mat2 r = turn( uTime * fx.y );
		q.xz = r * q.xz;
		n.xz = r * n.xz;
		p = pivot + q;
	} else { // curl
		p.y += sin( uTime * 2.4 + own * 30.0 + q.x * 2.5 ) * fx.y * abs( q.x );
	}
}

#ifdef USE_INSTANCING
void moveWhole( inout vec3 p, inout vec3 n, float own ) {
	float t = uTime * iKind.z + own * 50.0;
	if ( iKind.y > 0.5 && iKind.y < 1.5 ) { // floats
		mat2 roll = turn( sin( t * 0.9 ) * 0.045 );
		p.xy = roll * p.xy;
		n.xy = roll * n.xy;
		p.y += sin( t * 0.7 + 1.0 ) * 0.12;
	} else if ( iKind.y > 1.5 && iKind.y < 2.5 ) { // flies in a ring, banked into the turn
		float angle = t * 0.35;
		mat2 heading = turn( -angle );
		mat2 bank = turn( 0.35 );
		p.xy = bank * p.xy;
		p.xz = heading * p.xz;
		n.xz = heading * n.xz;
		p += vec3( sin( angle ) * 9.0, sin( t * 0.6 ) * 1.2, cos( angle ) * 4.0 );
	} else if ( iKind.y > 2.5 && iKind.y < 3.5 ) { // drifts, tumbling
		mat2 r = turn( t * 0.8 );
		p.xz = r * p.xz;
		n.xz = r * n.xz;
		r = turn( sin( t * 1.1 ) * 0.7 );
		p.xy = r * p.xy;
		n.xy = r * n.xy;
		p += vec3( -mod( t * 1.6, 26.0 ) + 13.0, sin( t * 0.9 ) * 0.9 + sin( t * 0.37 ) * 1.3, cos( t * 0.5 ) * 1.6 );
	} else if ( iKind.y > 3.5 ) { // hops, shrinking
		float k = fract( t * 0.35 );
		p *= ( 1.0 - k ) * smoothstep( 0.0, 0.08, k );
		p += vec3( ( own - 0.5 ) * 1.6 * k, 5.2 * k * ( 1.0 - k ), ( fract( own * 7.0 ) - 0.3 ) * 1.4 * k );
	}
	float age = uTime - iKind.w;
	if ( age < 1.0 ) { // grows up out of the ground, a little too far, then settles
		float k = clamp( age / 0.85, 0.0, 1.0 ) - 1.0;
		p *= max( 0.0, 1.0 + 2.2 * k * k * k + 1.2 * k * k );
	}
}
#endif

void moveProp( inout vec3 p, inout vec3 n ) {
#ifdef USE_INSTANCING
	float own = iKind.x;
	vec3 root = instanceMatrix[ 3 ].xyz;
#else
	float own = 0.0;
	vec3 root = vec3( 0.0 );
#endif
	if ( fx.x > 0.5 ) movePart( p, n, own, root );
#ifdef USE_INSTANCING
	moveWhole( p, n, own );
#endif
}
`;

const VERTEX_COLOUR = /* glsl */ `
vec3 transformed = moved;
vTint = tint;
vGlow = fx.z;
#ifdef USE_INSTANCING
	float shift = ( iKind.x - 0.5 ) * 0.16; // no two of a kind in quite the same colour
	vTint.rgb *= 1.0 + shift * vec3( 1.0, 0.7, 0.2 );
#endif
`;

/** sRGB to linear as a polynomial, then the baked shading. */
const FRAGMENT_COLOUR = /* glsl */ `
diffuseColor.rgb = vTint.rgb * vTint.rgb * ( vTint.rgb * 0.305306011 + 0.682171111 ) + vTint.rgb * 0.012522878;
diffuseColor.rgb *= mix( 1.0 - 0.38 * uShade, 1.0, vTint.a );
`;

const FRAGMENT_LIGHT = /* glsl */ `
reflectedLight.indirectDiffuse *= mix( 1.0, vTint.a, uShade );
totalEmissiveRadiance += diffuseColor.rgb * vGlow * uLamp;
`;

function makePropMaterial() {
	const material = new THREE.MeshLambertMaterial();
	material.customProgramCacheKey = () => "story-prop";
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, kitUniforms);
		shader.vertexShader = shader.vertexShader
			.replace(
				"#include <common>",
				`#include <common>\n${MOVEMENT}\nvarying vec4 vTint;\nvarying float vGlow;`,
			)
			.replace(
				"#include <beginnormal_vertex>",
				"vec3 objectNormal = normal;\nvec3 moved = position;\nmoveProp( moved, objectNormal );",
			)
			.replace("#include <begin_vertex>", VERTEX_COLOUR);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				"#include <common>",
				"#include <common>\nvarying vec4 vTint;\nvarying float vGlow;\nuniform float uLamp;\nuniform float uShade;",
			)
			.replace("#include <color_fragment>", FRAGMENT_COLOUR)
			.replace("#include <aomap_fragment>", FRAGMENT_LIGHT);
	};
	return material;
}

/** Draws props into the shadow map, moved the same way as in the picture. */
function makePropShadowMaterial() {
	const material = new THREE.MeshDepthMaterial();
	material.customProgramCacheKey = () => "story-prop-shadow";
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, kitUniforms);
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", `#include <common>\n${MOVEMENT}`)
			.replace(
				"#include <begin_vertex>",
				"vec3 transformed = position;\nvec3 unusedNormal = vec3( 0.0, 1.0, 0.0 );\nmoveProp( transformed, unusedNormal );",
			);
	};
	return material;
}

let shared: { picture: THREE.Material; shadow: THREE.Material } | null = null;

/** The two materials of every prop, made on first use. */
export function propMaterials() {
	shared ??= { picture: makePropMaterial(), shadow: makePropShadowMaterial() };
	return shared;
}

/** Free the shared materials. Call it when the scene is closed, after every `Crowd` has been disposed. The next crowd makes new ones. */
export function disposePropMaterials() {
	shared?.picture.dispose();
	shared?.shadow.dispose();
	shared = null;
}
