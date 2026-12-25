// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What makes everything weigh something: ground that gives way, a blow that
 * travels through the wheat, and one material whose surface is the same size on
 * a man and on a mountain.
 */

import * as THREE from "three";
import { GRAIN } from "../road/grain";
import { CLOTH } from "../stage/options";
import {
	DECLARE,
	FIRST,
	LIGHTS,
	LOOKS,
	type Stuff,
	stuff,
} from "./heroes/stuff";
import { M } from "./sculpt";
import { OFF, type StateUniforms, stateUniforms, wearStates } from "./states";
/** Shared by the land, the props, the shadows on the ground and the bodies. */
export const weight = {
	/** Where the ground has gone down: x, z, how wide, how deep. */
	uSink: {
		value: [new THREE.Vector4(0, 0, 1, 0), new THREE.Vector4(0, 0, 1, 0)],
	},
	/**
	 * Where a foot has pressed the ground in and pushed a rim up round it: x, z,
	 * how wide, how deep.
	 */
	uDent: {
		value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 1, 0)),
	},
	/** A blow: x, z, how far its front has got, how strong it still is. */
	uBlow: { value: new THREE.Vector4(0, 0, 0, 0) },
	/**
	 * The dark under something vast: x, z, half long, half wide; then how dark.
	 */
	uLoom: { value: new THREE.Vector4(0, 0, 1, 1) },
	uLoomK: { value: 0 },
	uClock: { value: 0 },
};
export const GIVE = /* glsl */ `
	uniform vec4 uSink[2];
	uniform vec4 uDent[6];
	uniform vec4 uBlow;
	/** How far down the ground is here. It breaks in steps, and the edge is not round. */
	float sunk( vec2 q ) {
		float s = 0.0;
		for ( int i = 0; i < 2; i++ ) {
			vec4 k = uSink[ i ];
			if ( k.w == 0.0 ) continue;
			vec2 d = q - k.xy;
			float a = atan( d.y, d.x );
			float r = length( d * vec2( 0.86, 1.0 ) ) / ( k.z * ( 1.0 + 0.09 * sin( a * 5.0 + 1.3 ) + 0.06 * sin( a * 11.0 ) ) );
			float t = 1.0 - smoothstep( 0.62, 1.0, r );
			float st = floor( t * 3.999 ) / 3.0;
			s += k.w * mix( t, min( st, 1.0 ), 0.55 );
		}
		for ( int i = 0; i < 6; i++ ) {
			vec4 k = uDent[ i ];
			if ( k.w == 0.0 ) continue;
			float r = length( q - k.xy ) / k.z;
			if ( r > 1.9 ) continue;
			float e = ( r - 1.12 ) / 0.26;
			s += k.w * ( 1.0 - smoothstep( 0.35, 0.95, r ) - 0.42 * exp( -e * e ) );
		}
		return s;
	}
	vec2 blown( vec2 q ) {
		vec2 d = q - uBlow.xy;
		float l = max( length( d ), 0.01 );
		float x = ( l - uBlow.z ) / 3.2;
		float f = uBlow.w * exp( -x * x ) * ( x > 0.0 ? 1.0 : 1.0 ) + uBlow.w * 0.35 * smoothstep( 0.0, -6.0, x ) * smoothstep( -14.0, -6.0, x );
		return d / l * f;
	}
`;
/** The same step, for code that stands things on the ground. */
export function sunkAt(x: number, z: number) {
	let s = 0;
	for (const k of weight.uSink.value) {
		if (!k.w) {
			continue;
		}
		const dx = x - k.x;
		const dz = z - k.y;
		if (dx * dx * 0.74 + dz * dz > k.z * k.z * 1.33) {
			continue;
		}
		const a = Math.atan2(dz, dx);
		const r =
			Math.hypot(dx * 0.86, dz) /
			(k.z * (1 + 0.09 * Math.sin(a * 5 + 1.3) + 0.06 * Math.sin(a * 11)));
		const q = Math.max(0, Math.min(1, (r - 0.62) / 0.38));
		const t = 1 - q * q * (3 - 2 * q);
		s += k.w * (t * 0.45 + 0.55 * Math.min(1, Math.floor(t * 3.999) / 3));
	}
	for (const k of weight.uDent.value) {
		if (!k.w) {
			continue;
		}
		const ex = x - k.x;
		const ez = z - k.y;
		const r2 = ex * ex + ez * ez;
		if (r2 > 3.61 * k.z * k.z) {
			continue;
		}
		const r = Math.sqrt(r2) / k.z;
		const q = Math.max(0, Math.min(1, (r - 0.35) / 0.6));
		const e = (r - 1.12) / 0.26;
		s += k.w * (1 - q * q * (3 - 2 * q) - 0.42 * Math.exp(-e * e));
	}
	return s;
}

const NOISE = /* glsl */ `
	float h31( vec3 p ) {
		p = fract( p * vec3( 0.1031, 0.1130, 0.0973 ) );
		p += dot( p, p.yzx + 33.33 );
		return fract( ( p.x + p.y ) * p.z );
	}
	${GRAIN}
	float n3( vec3 p ) {
		return grain3( p );
	}
`;
export interface Skin extends StateUniforms, Stuff {
	/**
	 * How big it is drawn, so that its grain stays the size it is in the world.
	 */
	uSize: { value: number };
	/** 0 as it is, up to 1: covered with this colour. */
	uCoat: { value: THREE.Vector4 };
	uDust: { value: number };
	/**
	 * How much of the lit air may lie over it, 0 to 1. The end takes no light at
	 * all.
	 */
	uShow: { value: number };
	/**
	 * How far the ends of the hair are behind, in the body's own space, and the
	 * wind in them.
	 */
	uLag: { value: THREE.Vector3 };
}
export const newSkin = (): Skin => ({
	...stateUniforms(),
	...stuff(),
	uSize: { value: 1 },
	uCoat: { value: new THREE.Vector4(0, 0, 0, 0) },
	uDust: { value: 0 },
	uShow: { value: 1 },
	uLag: { value: new THREE.Vector3() },
});
/**
 * Everything sculpted wears this. `plain` leaves out all that only a state
 * needs, which is most of what a close body costs: for the rider, the end, and
 * anybody to whom nothing has been done yet. It looks the same.
 */
export function heavyMaterial(
	skin: Skin,
	plain = false,
): THREE.MeshLambertMaterial {
	const m = new THREE.MeshLambertMaterial({
		side: THREE.DoubleSide,
		shadowSide: THREE.DoubleSide,
	});
	m.customProgramCacheKey = () => (plain ? "heavy-plain" : "heavy");
	/*
	 * edges smoothed by coverage on the short one, blending by hand on the long
	 * one: so that everybody who wears it has the same shader as the glass and
	 * the hair that need it. A second one costs a newcomer most of a second
	 */
	if (plain) {
		m.alphaToCoverage = true;
	} else {
		m.blending = THREE.CustomBlending;
		m.blendSrc = THREE.OneFactor;
		m.blendDst = THREE.OneMinusSrcAlphaFactor;
		m.premultipliedAlpha = true; /* what is solid has an alpha of 1, so for it this is not blending at all */
	}
	const whole = (m.userData.solid = { value: 0 });
	/* 1: nothing behind it shows, whatever its alpha says, blended or not */
	m.onBeforeCompile = (s) => {
		Object.assign(s.uniforms, skin);
		if (!plain) {
			s.uniforms.uSolid = whole;
		}
		s.uniforms.uCloth = CLOTH;
		s.vertexShader = s.vertexShader
			.replace(
				"#include <common>",
				`
#include <common>
					attribute vec3 hue;
					attribute vec2 surf;
					attribute vec3 flow;
					varying vec3 vHue;
					varying vec2 vSurf;
					varying vec3 vFlow;
					varying vec3 vRest;
					uniform float uSize;
					uniform float uShow;
					uniform vec3 uLag;
					uniform vec4 uCloth;
				`,
			)
			.replace(
				"#include <begin_vertex>",
				`
#include <begin_vertex>
					vHue = hue;
					if ( uCloth.w > 0.5 && uShow > 0.2 && uShow < 0.5 && hue.r > 0.08 && hue.g < hue.r * 0.45 && hue.b < hue.r * 0.25 ) vHue = uCloth.rgb * min( 1.0, hue.r * 1.05 );
					vSurf = vec2( surf.x, abs( surf.x - ${M.fur}.0 ) < 0.5 ? min( surf.y, 1.0 ) : surf.y );
					vFlow = flow;
					vRest = position * uSize;
					if ( surf.y > 1.2 && abs( surf.x - ${M.fur}.0 ) < 0.5 ) {
						float o = 0.7 + 0.6 * fract( sin( dot( position.xz, vec2( 12.98, 78.23 ) ) ) * 437.5 );
						transformed += uLag * o;
					}
				`,
			)
			.replace(
				"#include <fog_vertex>",
				`
#include <fog_vertex>
					if ( uShow > 0.2 && uShow < 0.5 ) {
						/* fur and wheat do not close over him */ vec4 near = projectionMatrix * vec4( mvPosition.xyz * ( 1.0 - min( 0.3, 1.2 / max( length( mvPosition.xyz ), 1.0 ) ) ), 1.0 );
						gl_Position.z = near.z / near.w * gl_Position.w;
					}
				` + OFF,
			);
		s.fragmentShader = s.fragmentShader
			.replace(
				"#include <common>",
				`
#include <common>
					varying vec3 vHue;
					varying vec2 vSurf;
					varying vec3 vFlow;
					varying vec3 vRest;
					uniform float uSize;
					uniform vec4 uCoat;
					uniform float uDust;
					uniform float uShow;
					${NOISE}
					/** The lip of the hole the end has for a face, hot where it has been dragging letters in: a thin ring, so that any piece of it is a piece of a circle. */ vec3 lipGlow( vec3 p ) {
						if ( p.x < 0.55 || p.x > 1.30 ) return vec3( 0.0 );
						vec2 d = vec2( p.y - 1.22, p.z / 1.05 );
						float r = length( d );
						if ( abs( r - 0.985 ) > 0.16 ) return vec3( 0.0 );
						float a = atan( d.y, d.x );
						float n = n3( vec3( cos( a ) * 3.0, sin( a ) * 3.0, 2.0 ) ) - 0.5;
						float n2 = n3( vec3( cos( a ) * 11.0, sin( a ) * 11.0, 5.0 ) ) - 0.5;
						float w = 0.055 + 0.07 * n + 0.05 * n2;
						float k = 1.0 - smoothstep( w - 0.012, w, abs( r - 0.985 - 0.05 * n2 ) );
						return vec3( 0.95, 0.10, 0.09 ) * k;
					}
					float gGloss = 0.0;
					float gCloth = 0.0;
					float gPlane = 0.5;
					float lock = 1.0;
					float gScar = 0.0;
					${plain ? DECLARE : ""}`,
			)
			.replace(
				"#include <color_fragment>",
				/* glsl */ `
					diffuseColor.rgb = vHue;
					float mt = floor( vSurf.x + 0.5 );
					if ( ( mt == ${M.ice}.0 || mt == ${M.gel}.0 || mt == ${M.flood}.0 || mt == ${M.smoke}.0 ) && ! gl_FrontFacing ) discard;
					/* the back of what is clear is not drawn, so nothing is worked out for it */ vec3 q = vRest;
					float far = length( fwidth( q ) );
					float fine = 1.0 - smoothstep( 0.012, 0.05, far );
					float open = vSurf.y;
					${plain ? FIRST : ""} gEdge = 0.0;
					gAir = min( uShow, 1.0 );
					gAsk = uShow > 0.5 ? 0.42 * uAir[ 59 ].x : 0.8;
					if ( mt == ${M.fur}.0 ) {
						vec3 f = normalize( vFlow );
						vec3 a = q - f * dot( q, f ) * 0.90;
						float s = n3( a * 11.0 );
						float t = n3( a * 34.0 + 7.0 );
						float w = n3( a * 2.2 + 3.0 );
						float hair = s * 0.6 + t * 0.4 * fine + ( 1.0 - fine ) * 0.2;
						float cut = n3( ( q - f * dot( q, f ) * 0.985 ) * 5.6 + 11.0 );
						float cw = max( fwidth( cut ), 0.004 );
						lock = 1.0 - smoothstep( 0.35 + cw, 0.32 - cw, cut ) * smoothstep( 0.10, 0.03, cw );
						/* the light catches hair in locks, and between two locks it is dark */ diffuseColor.rgb *= ( 0.55 + 0.75 * hair + 0.35 * ( w - 0.5 ) ) * ( 0.35 + 0.65 * lock );
						gEdge = ( hair - 0.5 ) * 0.7 + ( w - 0.5 ) * 0.4;
						gPlane = 1.0;
					}
					else if ( mt == ${M.pitch}.0 ) {
						float c = n3( q * 0.55 );
						float d = n3( q * 2.6 );
						float e = n3( q * 8.5 + 3.0 );
						float g = abs( n3( q * vec3( 0.7, 1.5, 0.7 ) + 5.0 ) - 0.5 );
						float crack = smoothstep( 0.012, 0.002, g ) * smoothstep( 0.45, 0.6, c );
						float pit = smoothstep( 0.72, 0.8, e ) * fine;
						diffuseColor.rgb *= 0.55 + 0.75 * d + 0.7 * c * e;
						diffuseColor.rgb *= 1.0 - 0.8 * max( crack, pit );
						{
							float drag = n3( q * vec3( 1.4, 11.0, 11.0 ) + 6.0 );
							gScar = smoothstep( 0.74, 0.79, drag ) * smoothstep( 0.4, 0.55, c ) * fine;
						}
						gEdge = ( d - 0.5 ) * 0.55 + ( c - 0.5 ) * 0.5 + ( e - 0.5 ) * 0.35 * fine;
						gGloss = 0.16;
					}
					else if ( mt == ${M.cloth}.0 ) {
						vec3 f = normalize( vFlow );
						vec3 a = q - f * dot( q, f ) * 0.8;
						float s = n3( a * 7.0 );
						diffuseColor.rgb *= 0.9 + 0.2 * s;
						gEdge = ( s - 0.5 ) * 0.5;
						gCloth = 1.0;
					}
					else if ( mt == ${M.lacquer}.0 ) {
						float s = n3( q * vec3( 2.0, 40.0, 40.0 ) );
						float w = n3( q * 3.0 );
						diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.30, 0.29, 0.27 ), smoothstep( 0.80, 0.9, s ) * smoothstep( 0.45, 0.7, w ) * 0.5 * fine );
						gEdge = ( w - 0.5 ) * 0.08;
						gGloss = 1.0;
					}
					else if ( mt == ${M.iron}.0 || mt == ${M.brass}.0 ) {
						float s = n3( q * vec3( 5.0, 1.2, 5.0 ) );
						float w = n3( q * 7.0 );
						float r = n3( q * 1.7 + 9.0 );
						diffuseColor.rgb *= 0.72 + 0.4 * s + 0.2 * w;
						diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.23, 0.10, 0.045 ), smoothstep( 0.6, 0.8, r * 0.7 + w * 0.3 ) * ( mt == ${M.iron}.0 ? 0.45 : 0.15 ) );
						gEdge = ( w - 0.5 ) * 0.25;
						gGloss = 0.6;
					}
					else if ( mt == ${M.bone}.0 ) {
						float s = n3( q * vec3( 6.0, 2.0, 6.0 ) );
						float w = n3( q * 14.0 );
						diffuseColor.rgb *= 0.78 + 0.3 * s;
						diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.12, 0.09, 0.06 ), smoothstep( 0.7, 0.85, w * 0.5 + s * 0.5 ) * 0.6 );
					}
					else if ( mt == ${M.leather}.0 ) {
						float w = n3( q * 11.0 );
						diffuseColor.rgb *= 0.75 + 0.5 * w;
						gEdge = ( w - 0.5 ) * 0.2;
						gGloss = 0.25;
					}
					${plain ? LOOKS : ""}
					else if ( mt >= ${M.skin}.0 && mt < 30.0 ) {
						// people: everything here is told in centimetres, because the picture comes as close as a face
						vec3 f = normalize( vFlow );
						vec3 ro = q / max( uSize, 0.001 );
						float px = length( fwidth( ro ) );
						float near = 1.0 - smoothstep( 0.0016, 0.006, px );
						float mid = 1.0 - smoothstep( 0.006, 0.02, px );
						vec3 a = ro - f * dot( ro, f ) * 0.86;
						if ( mt == ${M.skin}.0 ) {
							float w = n3( ro * 60.0 );
							float p = n3( ro * 420.0 );
							diffuseColor.rgb *= 0.95 + 0.08 * w + 0.07 * ( p - 0.5 ) * near;
							gEdge = ( w - 0.5 ) * 0.10 * mid;
							gCloth = 0.72;
						}
						else if ( mt == ${M.hair}.0 ) {
							float s = n3( a * 90.0 );
							float t = n3( a * 330.0 + 5.0 );
							float h = s * 0.65 + t * 0.35 * near + ( 1.0 - near ) * 0.17;
							diffuseColor.rgb *= 0.55 + 0.85 * h;
							gEdge = ( h - 0.5 ) * 0.9;
							gGloss = 0.10;
							gCloth = 0.75;
						}
						else if ( mt == ${M.wool}.0 ) {
							// a heavy twill: diagonal ribs, a nap that lifts, a little pilling, darker where it has been handled
							vec3 c = cross( abs( f.y ) > 0.9 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 0.0, 1.0, 0.0 ), f );
							float u = dot( ro, normalize( c + 0.001 ) ), v = dot( ro, f );
							float rib = 0.5 + 0.5 * sin( ( u + v ) * 1500.0 );
							float nap = n3( a * 46.0 );
							float big = n3( a * 13.0 + 3.0 );
							float rub = n3( ro * 7.0 + 1.0 );
							diffuseColor.rgb *= 0.90 + 0.10 * big + 0.12 * ( nap - 0.5 ) * mid + 0.16 * ( rib - 0.5 ) * near;
							diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.72, smoothstep( 0.62, 0.86, rub ) * 0.45 );
							gEdge = ( big - 0.5 ) * 0.42 + ( nap - 0.5 ) * 0.22 * mid;
							gCloth = 0.86;
						}
						else if ( mt == ${M.satin}.0 ) {
							float s = n3( a * 16.0 );
							float t = n3( a * 120.0 );
							diffuseColor.rgb *= 0.90 + 0.16 * s + 0.06 * ( t - 0.5 ) * near;
							gEdge = ( s - 0.5 ) * 0.55;
							gCloth = 0.80;
							gGloss = 0.20;
						}
						else {
							vec3 c = cross( abs( f.y ) > 0.9 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 0.0, 1.0, 0.0 ), f );
							float u = dot( ro, normalize( c + 0.001 ) ), v = dot( ro, f );
							float hole = step( 0.30, abs( sin( u * 470.0 ) ) ) * step( 0.30, abs( sin( v * 470.0 ) ) );
							diffuseColor.a = mix( vHue.r < 0.1 ? 0.84 : 0.60, 1.0 - 0.8 * hole, near );
							gCloth = 0.8;
						}
						// what the road leaves on you: from the ground up, and in the creases
						float mud = smoothstep( 0.30, 0.02, ro.y + 0.10 * ( n3( ro * 24.0 ) - 0.5 ) ) * smoothstep( 0.35, 0.65, n3( ro * 31.0 + 4.0 ) );
						if ( mt != ${M.skin}.0 && mt != ${M.hair}.0 ) diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.30, 0.27, 0.22 ), mud * 0.55 ${plain ? "* uMud" : ""} );
					}
					else if ( mt < 9.0 ) {
						/* whoever comes after this is painted by states.ts, from the start */ float w = n3( q * 2.3 );
						float p = n3( q * 21.0 );
						float r = n3( q * vec3( 4.0, 0.35, 4.0 ) + 4.0 );
						diffuseColor.rgb *= 0.74 + 0.3 * w + 0.16 * r;
						diffuseColor.rgb *= 1.0 - 0.4 * smoothstep( 0.80, 0.86, p ) * fine;
						gEdge = ( w - 0.5 ) * 0.2;
					}
					diffuseColor.rgb *= 0.35 + 0.65 * open;
					if ( uDust > 0.0 ) diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.62, 0.57, 0.46 ), uDust * smoothstep( 0.35, 0.8, n3( q * 1.4 + 2.0 ) ) * 0.7 );
					if ( uCoat.w > 0.0 ) diffuseColor.rgb = mix( diffuseColor.rgb, uCoat.rgb * ( 0.6 + 0.6 * dot( vHue, vec3( 0.33 ) ) + 0.3 * n3( q * 3.0 ) ), uCoat.w * ( /* what is orange on him stays so, whatever he is made of */ uShow > 0.2 && uShow < 0.5 && vHue.r > 0.08 && vHue.g < vHue.r * 0.5 && vHue.b < vHue.r * 0.35 ? 0.06 : uShow > 0.2 && uShow < 0.5 ? 0.10 + 1.5 * smoothstep( 0.12, 0.62, dot( normalize( vNormal ), ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) * 0.8 + n3( q * 13.0 ) * 0.5 - 0.08 ) : 1.0 ) );
				`,
			)
			.replace(
				"#include <aomap_fragment>",
				/* glsl */ `
#include <aomap_fragment>
					reflectedLight.indirectDiffuse *= 0.4 + 0.6 * open;
					if ( uShow > 0.5 ) reflectedLight.indirectDiffuse *= uAir[ 58 ].x;
					reflectedLight.directDiffuse *= mix( 0.30, 1.7, smoothstep( 0.0, 0.3, uShow ) ) * ( uShow > 0.5 ? uAir[ 59 ].x : 1.0 );
					totalEmissiveRadiance += diffuseColor.rgb * gCloth * 0.34;
					bool its = uShow < 0.01;
					bool his = uShow > 0.2 && uShow < 0.5;
					float mk = floor( vSurf.x + 0.5 );
					if ( its ) {
						// no light falls on it. What there is to see of it is its shape, the ring of its teeth, and how black it is behind them
						reflectedLight.directDiffuse *= 0.0;
						reflectedLight.indirectDiffuse *= 0.35;
						vec3 red = uAir[ 8 ].rgb * uAir[ 8 ].rgb;
						bool tooth = mk == ${M.concrete}.0 || mk == ${M.iron}.0;
						if ( tooth ) totalEmissiveRadiance += diffuseColor.rgb * mix( 1.0, min( 1.0, dot( gLamp, vec3( 0.5 ) ) + 0.05 ), uAir[ 23 ].w ) * mix( vec3( 1.0, 0.95, 0.86 ), red * 2.0, 0.22 ) * open * ( 0.30 + 0.62 * smoothstep( -0.1, 0.1, dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz * 0.6 + vec3( 0.35, 0.0, 0.7 ) ) ) - 0.35 + gEdge ) );
						else if ( mk == ${M.pitch}.0 ) {
							float pl = smoothstep( 0.28, 0.34, dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz * 0.8 + vec3( 0.5, 0.0, 0.25 ) ) ) + gEdge * 0.5 );
							totalEmissiveRadiance += red * uAir[ 8 ].w * ( 0.012 * pl + 0.030 * gScar ) * open + lipGlow( vRest / uSize ) * uAir[ 8 ].w;
						}
					}
					else if ( his ) {
						// he carries his own light, a cool white one, whatever colour the word is: nobody has to hunt for him
						reflectedLight.directDiffuse *= 0.62;
						reflectedLight.indirectDiffuse *= 1.5;
						float e = 1.0 - max( dot( normalize( vViewPosition ), normal ), 0.0 );
						totalEmissiveRadiance += diffuseColor.rgb * 0.20 * open + ( diffuseColor.rgb * 0.25 + 0.22 ) * uAir[ 60 ].rgb * 2.6 * smoothstep( 0.46, 0.54, e ) * ( 1.0 - smoothstep( 0.78, 0.84, e ) ) * open;
						float ink = 1.0 - 0.86 * smoothstep( 0.80, 0.88, e );
						/* pale inside, dark outside: one of the two parts him from whatever is behind */ totalEmissiveRadiance *= ink;
						reflectedLight.directDiffuse *= ink;
						reflectedLight.indirectDiffuse *= ink;
					}
					else {
						// what a black thing shows of itself: the planes that look up at the sky, cut off hard, and rough where the thing is
						float sky = dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz * 0.75 + vec3( 0.0, 0.0, 0.45 ) ) );
						float pl = smoothstep( 0.60, 0.66, sky + gEdge * 0.45 );
						totalEmissiveRadiance += uAir[ 19 ].rgb * ( 0.10 * pl + 0.028 ) * gPlane * lock * open;
					}
					${plain ? LIGHTS : ""}
					{
						// the hard edge (the end's own is red, whatever is burning): only what is turned both away from the eye and to the bank behind, broken up by the grain of whatever it is
						vec3 v = normalize( vViewPosition );
						vec3 back = normalize( ( viewMatrix * vec4( normalize( vec3( uAir[ 3 ].x, 0.55, uAir[ 3 ].y ) ), 0.0 ) ).xyz );
						float e = 1.0 - max( dot( v, normal ), 0.0 );
						float rim = smoothstep( its ? 0.56 : 0.70, its ? 0.62 : 0.745, e + gEdge * 0.26 ) * smoothstep( 0.10, 0.2, dot( normal, back ) + gEdge * 0.35 );
						totalEmissiveRadiance += ( its ? uAir[ 8 ].rgb * uAir[ 8 ].rgb * uAir[ 8 ].w * 2.4 : uAir[ 13 ].rgb * uAir[ 13 ].w ) * ( diffuseColor.rgb * 0.7 + 0.20 ) * rim * open * ( uShow > 0.2 && uShow < 0.5 ? 1.25 : 1.0 );
					}
					if ( gGloss > 0.0 ) {
						vec3 v = normalize( vViewPosition );
						vec3 r = reflect( -v, normal );
						vec3 w = inverseTransformDirection( r, viewMatrix );
						float sky = smoothstep( 0.05, 0.12, w.y + gEdge * 0.2 ) * ( 1.0 - 0.55 * smoothstep( 0.5, 0.58, w.y ) );
						float fr = 0.09 + 0.05 * step( 0.9, gGloss ) + 0.86 * pow( 1.0 - max( dot( v, normal ), 0.0 ), 4.0 );
						totalEmissiveRadiance += uAir[ 14 ].rgb * 0.9 * step( 0.9, gGloss ) * smoothstep( -0.16, -0.13, w.y + gEdge ) * ( 1.0 - smoothstep( -0.05, -0.02, w.y + gEdge ) ) * 0.05 * open;
						totalEmissiveRadiance += ( uAir[ 14 ].rgb * 1.1 + uAir[ 13 ].rgb * uAir[ 13 ].w * 0.35 * smoothstep( 0.0, 0.7, dot( w, normalize( vec3( uAir[ 3 ].x, 0.25, uAir[ 3 ].y ) ) ) ) ) * sky * fr * gGloss * 0.75 * open;
					}
				`,
			);
		wearStates(s, plain);
		if (!plain) {
			s.fragmentShader = s.fragmentShader
				.replace(
					"#include <common>",
					"#include <common>\nuniform float uSolid;",
				)
				.replace(
					"#include <premultiplied_alpha_fragment>",
					`
#include <premultiplied_alpha_fragment>
						if ( uSolid > 0.5 ) gl_FragColor.a = 1.0;
					`,
				);
		}
		/*
		 * Whatever has been said of him, he is a black shape before a light: ice,
		 * paper and fire are in the light behind him (`road/blaze.ts`), and on him
		 * they are only an edge. What was pale on him before anything was said (a
		 * face, teeth, lit windows) stays. And he is as black a long way off as he
		 * is near: there is no air in front of him but a little about his feet.
		 */
		s.fragmentShader = s.fragmentShader.replace(
			"#include <opaque_fragment>",
			`
				/* orange belongs to him who rides and to the next letter: what glows on anybody else is deep yellow in its smoke, and dark red in its cracks */ if ( uShow > 0.5 && outgoingLight.r > outgoingLight.g * 1.45 && outgoingLight.g > outgoingLight.b * 1.6 ) {
					if ( mk == ${M.smoke}.0 || mk == ${M.flame}.0 ) outgoingLight = vec3( outgoingLight.r, max( outgoingLight.g, outgoingLight.r * 0.62 ), max( outgoingLight.b, outgoingLight.r * 0.07 ) );
					else if ( uShow > 1.5 && mk != ${M.lamp}.0 ) outgoingLight.g *= 0.35;
				}
				if ( uShow > 1.02 && uShow < 1.1 && ( mk == ${M.concrete}.0 || mk == ${M.paper}.0 ) ) /* the editor's face and his papers are pale, in red light too */ outgoingLight = mix( vec3( dot( outgoingLight, vec3( 0.45, 0.45, 0.1 ) ) ) * vec3( 1.08, 0.98, 0.86 ), outgoingLight, 0.22 );
				if ( uShow > 1.5 ) {
					/* whoever has the picture is a black shape, whatever he is made of (stage/frame.ts) */ if ( mk == ${M.flame}.0 || mk == ${M.smoke}.0 ) discard;
					float eg = 1.0 - abs( dot( normalize( vViewPosition ), normalize( normal ) ) );
					float edge = smoothstep( 0.62, 0.86, eg + gEdge * 0.22 );
					float own = mk == ${M.lamp}.0 || mk == ${M.mask}.0 || mk == ${M.bone}.0 || mk == ${M.horn}.0 ? 1.0 : 0.0;
					float l = dot( outgoingLight, vec3( 0.3, 0.6, 0.1 ) );
					float most = mix( ( mk == ${M.gel}.0 || mk == ${M.flood}.0 ? 0.5 : 1.0 ) * ( 0.016 + 0.13 * edge ), 0.75, own );
					outgoingLight *= min( 1.0, most / max( l, 0.0001 ) );
					outgoingLight = mix( vec3( dot( outgoingLight, vec3( 0.333 ) ) ), outgoingLight, mix( 0.55, 1.0, own ) );
					gAsk *= 0.06;
					if ( diffuseColor.a > 0.02 ) diffuseColor.a = max( diffuseColor.a, 0.985 );
					gClear = 0.95;
				}
#include <opaque_fragment>`,
		);
	};
	return m;
}
