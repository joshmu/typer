/** Mist and grade, written into three's own shader chunks, so that every material in the scene gets them, the creatures' too,
 * without a render target or an extra pass. */
import * as THREE from "three";
import { MIST_COLOUR } from "./mist";

/** `vFogRay` runs from the camera to the point, in world space. Other shaders in the scene read it. */
const FOG_VERTEX_HEAD = /* glsl */ `
#ifdef USE_FOG
	varying vec3 vFogRay;
#endif
`;

const FOG_VERTEX = /* glsl */ `
#ifdef USE_FOG
	vFogRay = mvPosition.xyz * mat3( viewMatrix );
#endif
`;

/** A material can define CLEAR below 1 to stand out of the mist. */
const FOG_FRAGMENT_HEAD = /* glsl */ `
#ifdef USE_FOG
	uniform vec3 fogColor;
	uniform float fogNear;
	uniform float fogFar;
	varying vec3 vFogRay;
	#ifndef CLEAR
		#define CLEAR 1.0
	#endif
	${MIST_COLOUR}
#endif
`;

/** Mist by distance, and more of it low down over the land. */
const FOG_FRAGMENT = /* glsl */ `
#ifdef USE_FOG
{
	float distance = length( vFogRay );
	vec3 ray = vFogRay / distance;
	float height = cameraPosition.y + vFogRay.y;
	float far = smoothstep( fogNear, fogFar, distance );
	float low = exp( -max( 0.0, height + 4.5 ) * 0.3 ) * smoothstep( fogNear * 0.55, fogNear * 2.0, distance ) * 0.6;
	float mist = 1.0 - ( 1.0 - far * far * ( 1.4 - 0.4 * far ) ) * ( 1.0 - low );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, mistColour( ray, fogColor ), clamp( mist, 0.0, 1.0 ) * CLEAR );
}
#endif
`;

const NO_TONE_MAPPING =
	"vec3 CustomToneMapping( vec3 color ) { return color; }";

/** The grade: a soft shoulder that keeps hue, shadows that lean cool and never go black, lights that lean cream. */
const STORYBOOK_TONE_MAPPING = /* glsl */ `
vec3 CustomToneMapping( vec3 color ) {
	const vec3 LUMA = vec3( 0.2126, 0.7152, 0.0722 );
	color = max( color, vec3( 0.0 ) ) * toneMappingExposure;
	float light = dot( color, LUMA );
	vec3 perChannel = 1.0 - exp( -color * 1.35 );
	vec3 keepingHue = color * ( ( 1.0 - exp( -light * 1.35 ) ) / max( light, 1e-4 ) );
	vec3 graded = mix( keepingHue, perChannel, 0.55 );
	light = dot( graded, LUMA );
	graded = mix( vec3( light ), graded, 1.14 );
	graded *= mix( vec3( 0.93, 0.95, 1.1 ), vec3( 1.04, 1.0, 0.92 ), smoothstep( 0.0, 0.55, light ) );
	graded = mix( graded, graded * graded * ( 3.0 - 2.0 * graded ), 0.34 );
	return saturate( graded * 0.985 + vec3( 0.011, 0.0095, 0.0145 ) );
}
`;

let installed = false;

/** Call it before any material is compiled. The chunks belong to three and stay changed for as long as the page is open,
 * and other code may add to them afterwards, so every call after the first does nothing. */
export function installLight() {
	if (installed) {
		return;
	}
	installed = true;
	const chunks: Record<string, string> = THREE.ShaderChunk;
	chunks.fog_pars_vertex = FOG_VERTEX_HEAD;
	chunks.fog_vertex = FOG_VERTEX;
	chunks.fog_pars_fragment = FOG_FRAGMENT_HEAD;
	chunks.fog_fragment = FOG_FRAGMENT;
	chunks.tonemapping_pars_fragment = chunks.tonemapping_pars_fragment.replace(
		NO_TONE_MAPPING,
		STORYBOOK_TONE_MAPPING,
	);
}
