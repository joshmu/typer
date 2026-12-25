// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What those who are not people are made of: enamel, plate, wood, print, horn
 * with a light in it, ink, wet skin, feathers, fur and glaze. Read by
 * `../heavy.ts` into its short shader only, the one the ten and the end wear,
 * so that nobody needs a shader of his own and the long one of the giants grows
 * by nothing. Everything is told in centimetres (`ro`), because the picture
 * comes as close as a face.
 */
import * as THREE from "three";
import { M } from "../sculpt";
export interface Stuff {
	/**
	 * A light he carries: where in the world, how far it reaches, and its colour.
	 */
	uHeld: { value: THREE.Vector4 };
	uHeldC: { value: THREE.Color };
	/**
	 * How bright his own light is; how far the colours of his skin are open; how
	 * far a light he carries reaches into it; how cold that light is (bulb,
	 * slick), or how wide the wet light round the stroke is (ink).
	 */
	uOwn: { value: THREE.Vector4 };
	/** How much of the road is on him. */
	uMud: { value: number };
	/** Seconds, for what moves on the skin. */
	uTick: { value: number };
}
export const stuff = (): Stuff => ({
	uHeld: { value: new THREE.Vector4(0, -999, 0, 1) },
	uHeldC: { value: new THREE.Color(0, 0, 0) },
	uOwn: { value: new THREE.Vector4(1, 0.5, 0, 0) },
	uMud: { value: 1 },
	uTick: { value: 0 },
});
export const DECLARE = /* glsl */ `
	uniform vec4 uHeld;
	uniform vec3 uHeldC;
	uniform vec4 uOwn;
	uniform float uMud;
	uniform float uTick;
	float gLit = 0.0;
	vec3 gOwn = vec3( 0.0 );
	float gSheen = 0.0;
	float gWet = 0.0;
	float gLine = 0.0;
	float gBall = 0.0;
	float dry = 0.0;
	vec3 gHue = vec3( 0.0 );
`;
/**
 * Before anything else is asked: how dry the ink is comes in the same number as
 * how open a point is.
 */
export const FIRST = /* glsl */ `gHue = vHue; if ( open > 1.5 ) { dry = open - 2.0; open = 1.0; }`;
/** A branch each, for `mt` of 40 and more. */
export const LOOKS = /* glsl */ `
	else if ( mt >= ${M.bulb}.0 ) {
		// the four that are not people. Told in centimetres, like them
		vec3 f = normalize( vFlow );
		vec3 ro = q / max( uSize, 0.001 );
		float px = length( fwidth( ro ) );
		float near = 1.0 - smoothstep( 0.0016, 0.006, px );
		float mid = 1.0 - smoothstep( 0.006, 0.02, px );
		vec3 a = ro - f * dot( ro, f ) * ( mt == ${M.ink}.0 ? 0.978 : 0.92 );
		if ( mt == ${M.bulb}.0 ) {
			float w = n3( ro * 34.0 + vec3( 0.0, uTick * 0.6, 0.0 ) );
			vec3 gh = mix( vHue, vec3( 0.16, 0.74, 0.80 ) * ( 0.35 + 0.8 * dot( vHue, vec3( 0.5 ) ) ), uOwn.w );
			gOwn = gh * ( 0.72 + 0.5 * w ) * uOwn.x;
			diffuseColor.rgb = vHue * 0.35;
			gBall = 1.0 - uOwn.w;
		}
		else if ( mt == ${M.ink}.0 ) {
			// wet black. The stroke shows in it: long hairs of the brush, all one way, and where it runs out there is only the paper between them
			float s = n3( a * 62.0 );
			float t = n3( a * 190.0 + 4.0 );
			float w = n3( ro * 9.0 + 2.0 );
			float hair = s * 0.62 + t * 0.38;
			if ( dry > 0.0 ) {
				float cut = smoothstep( 0.0, 1.0, dry );
				diffuseColor.a = smoothstep( -0.05, 0.05, hair + 0.18 * ( w - 0.5 ) - cut * 0.92 );
			}
			diffuseColor.rgb = vHue * ( 0.6 + 0.5 * w ) + vec3( 0.004, 0.007, 0.014 ) * s;
			gEdge = ( hair - 0.5 ) * ( 0.55 + dry * 0.8 ) + ( w - 0.5 ) * 0.25;
			gWet = 1.0 - 0.75 * dry;
			gLine = 0.06;
		}
		else if ( mt == ${M.slick}.0 ) {
			// skin from where it is dark: fine wrinkles, and cells of colour that open and shut in waves
			float big = n3( ro * 11.0 + 1.0 );
			float run = 0.5 + 0.5 * sin( ro.y * 9.0 - ro.x * 5.0 + uTick * 2.2 + big * 5.0 );
			float o = mix( 0.34, 0.60, clamp( uOwn.y * ( 0.45 + 0.9 * run ), 0.0, 1.0 ) );
			float c1 = n3( ro * 74.0 ), c2 = n3( ro * 168.0 + 9.0 );
			float cell = smoothstep( o + 0.05, o - 0.05, c1 ) * mid, dot2 = smoothstep( o, o - 0.10, c2 ) * near;
			float vein = smoothstep( 0.045, 0.0, abs( n3( a * vec3( 26.0 ) + 6.0 ) - 0.5 ) ) * mid;
			vec3 deep = vHue * vec3( 0.34, 0.20, 0.30 );
			diffuseColor.rgb = mix( vHue * ( 0.86 + 0.3 * big ), deep, clamp( cell * 0.50 + dot2 * 0.30 + vein * 0.30 + ( 1.0 - mid ) * 0.18, 0.0, 0.9 ) );
			gEdge = ( big - 0.5 ) * 0.25 + ( c1 - 0.5 ) * 0.2 * mid;
			gWet = 0.15;
			gLine = -0.4;
			gCloth = 0.42;
			gOwn = vHue * uOwn.z * ( 0.6 + 0.6 * big ) * ( 1.0 - 0.6 * cell );
			if ( uOwn.w > 0.0 ) {
				float wv = pow( 0.5 + 0.5 * sin( ro.y * 13.0 + ro.x * 4.0 + uTick * 2.6 + big * 4.0 ), 3.0 );
				diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.42, 0.40, 0.62 ), uOwn.w * 0.8 );
				gOwn += vec3( 0.05, 0.34, 0.40 ) * uOwn.w * ( ( 0.10 + 1.25 * wv ) * max( dot2 * 1.2, vein * 0.8 ) + 0.10 * wv );
			}
		}
		else if ( mt == ${M.plume}.0 ) {
			// a vane is thousands of barbs, all leaning off the shaft: black until the light is behind you, then blue
			vec3 b = normalize( cross( f, normalize( vec3( 0.31, 0.22, 0.92 ) ) ) + f * 0.75 );
			vec3 e = ro - b * dot( ro, b ) * 0.96;
			float s = n3( e * 240.0 );
			float w = n3( e * 60.0 + 2.0 );
			float big = n3( ro * 12.0 );
			diffuseColor.rgb = vHue * ( 0.62 + 0.42 * w * mid + 0.35 * ( s - 0.5 ) * near + 0.30 * big );
			gEdge = ( w - 0.5 ) * 0.5 * mid + ( big - 0.5 ) * 0.3;
			gSheen = 0.75 + 0.5 * big;
			gGloss = 0.05;
		}
		else if ( mt == ${M.pelt}.0 ) {
			// guard hairs over wool: streaks a hair wide, darker roots, and the way it lies seen from far off
			float s = n3( a * 120.0 );
			float t = n3( a * 420.0 + 5.0 );
			float w = n3( ro * 8.0 + 1.0 );
			float clump = n3( a * 34.0 + 2.0 );
			float h = clump * 0.45 + s * 0.35 * mid + t * 0.20 * near + ( 1.0 - mid ) * 0.17 + ( 1.0 - near ) * 0.10;
			diffuseColor.rgb *= 0.50 + 0.92 * h + 0.16 * ( w - 0.5 );
			gEdge = ( h - 0.5 ) * 1.0;
			gCloth = 0.62;
		}
		else {
			// fired and glazed, and old: a warm white with a net of fine cracks, and wear along what sticks out
			float w = n3( ro * 22.0 );
			vec3 g = ro * 46.0;
			float c1 = abs( n3( g ) - 0.5 ), c2 = abs( n3( g * 1.9 + 7.0 ) - 0.5 );
			float net = max( smoothstep( 0.022, 0.004, c1 ), smoothstep( 0.018, 0.004, c2 ) * 0.7 ) * near;
			diffuseColor.rgb *= 0.94 + 0.08 * w;
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.20, 0.13, 0.09 ), net * 0.55 );
			gGloss = 0.55;
			gCloth = 0.55;
			gOwn = diffuseColor.rgb * 0.38;
		}
	}
	else if ( mt >= ${M.enamel}.0 ) {
		vec3 f = normalize( vFlow + 1e-5 );
		vec3 ro = q / max( uSize, 0.001 );
		float px = length( fwidth( ro ) );
		float near = 1.0 - smoothstep( 0.0016, 0.007, px );
		float mid = 1.0 - smoothstep( 0.007, 0.026, px );
		if ( mt == ${M.enamel}.0 ) {
			// paint on steel: chipped to the red lead and then to the metal, run with rust below every chip, worn where hands and weather go
			float a = n3( ro * 11.0 + 2.0 );
			float b = n3( ro * 47.0 );
			float c = n3( ro * 170.0 + 9.0 );
			float w = a * 0.62 + b * 0.28 + c * 0.10 * near + ( 1.0 - open ) * 0.10;
			float chip = smoothstep( 0.640, 0.648, w );
			float lead = smoothstep( 0.618, 0.626, w );
			float run = n3( vec3( ro.x * 46.0, ro.y * 2.6, ro.z * 46.0 ) );
			float grime = smoothstep( 0.52, 0.85, run ) * smoothstep( 0.30, 0.62, a );
			diffuseColor.rgb *= 0.90 + 0.14 * n3( ro * 5.0 ) + 0.05 * ( b - 0.5 ) * mid;
			diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.62, 0.42, 0.28 ), grime * 0.62 );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.36, 0.085, 0.035 ), lead );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.10, 0.095, 0.095 ) * ( 0.7 + 0.8 * c ), chip );
			gEdge = ( a - 0.5 ) * 0.14 - 0.25 * lead * near;
			gGloss = 0.42 * ( 1.0 - lead );
			gCloth = 0.42 * ( 1.0 - chip );
		}
		else if ( mt == ${M.glow}.0 ) {
			gLit = 1.0;
		}
		else if ( mt == ${M.timber}.0 ) {
			vec3 a = ro - f * dot( ro, f ) * 0.93;
			float ring = n3( a * 34.0 );
			float g = 0.5 + 0.5 * sin( ring * 38.0 );
			float s = n3( a * 260.0 + 4.0 );
			float w = n3( ro * 9.0 );
			diffuseColor.rgb *= 0.80 + 0.20 * w + 0.17 * g * mid + 0.16 * ( s - 0.5 ) * near;
			diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.50, 0.36, 0.24 ), smoothstep( 0.62, 0.9, n3( ro * 21.0 + 7.0 ) ) * 0.5 );
			gEdge = ( ring - 0.5 ) * 0.14 * mid;
			gGloss = 0.22;
			gCloth = 0.72;
		}
		else if ( mt == ${M.plate}.0 ) {
			// beaten and then burnished: shallow hammer marks, scratches one way, the colours of heat towards the edges
			float a = n3( ro * 24.0 );
			float b = n3( ro * 6.0 + 5.0 );
			vec3 k = ro - f * dot( ro, f ) * 0.96;
			float s = n3( k * 420.0 );
			float r = n3( ro * 15.0 + 11.0 );
			diffuseColor.rgb *= 0.80 + 0.26 * a + 0.16 * ( s - 0.5 ) * near;
			diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 1.35, 0.92, 0.58 ), smoothstep( 0.50, 0.75, b ) * 0.45 );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.16, 0.075, 0.04 ), smoothstep( 0.70, 0.80, r * 0.75 + ( 1.0 - open ) * 0.35 ) * 0.62 );
			gEdge = ( a - 0.5 ) * 0.38;
			gGloss = 0.95;
			gCloth = 0.30;
		}
		else if ( mt == ${M.page}.0 ) {
			// a page: set lines of print, a margin, laid lines in the sheet, brown at the edges
			vec2 p = vFlow.xy;
			vec2 g = abs( p - 0.5 ) * 2.0;
			float edge = max( g.x, g.y );
			float w = n3( vec3( p * 9.0, 2.0 ) );
			float lw = fwidth( p.x * 46.0 ) + 0.02;
			diffuseColor.rgb *= 0.94 + 0.07 * w;
			float body = step( g.x, 0.80 ) * step( g.y, 0.84 );
			float col = step( 0.035, abs( p.y - 0.5 ) );
			float ln = p.x * 30.0;
			float row = floor( ln );
			float in_ = fract( ln );
			float wd = p.y * 34.0 + h31( vec3( row, 3.0, 1.0 ) ) * 9.0;
			float word = step( 0.24, fract( wd * 0.62 + 0.3 * sin( floor( wd ) * 2.3 + row ) ) );
			float par = step( 0.12, h31( vec3( floor( row / 7.0 ), floor( p.y * 2.0 ), 4.0 ) ) + step( 0.5, fract( row / 7.0 ) ) );
			float ink = body * col * word * par * smoothstep( 0.20, 0.26, in_ ) * ( 1.0 - smoothstep( 0.62, 0.68, in_ ) );
			float letters = 0.55 + 0.45 * step( 0.35, fract( p.y * 230.0 + h31( vec3( row ) ) ) );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.045, 0.04, 0.05 ), ink * mix( 0.62, letters, near ) * ( 1.0 - smoothstep( 0.4, 1.6, fwidth( ln ) ) * 0.6 ) );
			float bite = edge + 0.16 * ( n3( vec3( p * vec2( 11.0, 15.0 ), 5.0 ) ) - 0.5 ) + 0.030 * ( n3( vec3( p * 60.0, 7.0 ) ) - 0.5 );
			diffuseColor.rgb *= mix( 1.0, 0.62, smoothstep( 0.55, 0.95, bite ) );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.022, 0.018, 0.018 ), smoothstep( 0.90, 0.945, bite ) );
			float live = smoothstep( 0.905, 0.925, bite ) * ( 1.0 - smoothstep( 0.940, 0.962, bite ) ) * smoothstep( 0.35, 0.62, n3( vec3( p * 11.0, 9.0 ) ) );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.75, 0.10, 0.01 ), live );
			gLit = live * 1.3;
			gHue = vec3( 0.95, 0.16, 0.01 );
			diffuseColor.a *= 1.0 - smoothstep( 0.985, 0.998, bite );
			gCloth = 0.95;
			gEdge = ( w - 0.5 ) * 0.2;
		}
		else {
			float a = n3( ro * vec3( 30.0, 30.0, 30.0 ) );
			vec3 k = ro - f * dot( ro, f ) * 0.92;
			float s = n3( k * 150.0 );
			diffuseColor.rgb *= 0.66 + 0.4 * a + 0.35 * ( s - 0.5 ) * mid;
			gEdge = ( s - 0.5 ) * 0.3 * mid;
			gGloss = 0.45;
			gLit = 1.05 * smoothstep( 0.20, 0.85, open ) * ( 0.7 + 0.6 * s );
		}
	}
`;
/** Once the light has fallen on him: what is his own. */
export const LIGHTS = /* glsl */ `
	totalEmissiveRadiance += gHue * gLit * uOwn.x * 1.7;
	if ( gLit > 0.99 ) {
		reflectedLight.directDiffuse *= 0.0;
		reflectedLight.indirectDiffuse *= 0.0;
	}
	{
		vec3 l = ( viewMatrix * vec4( uHeld.xyz, 1.0 ) ).xyz + vViewPosition;
		float d = length( l );
		float k = max( 0.0, 1.0 - d / uHeld.w );
		float nl = dot( l / max( d, 0.001 ), normal ) + gEdge * 0.4;
		totalEmissiveRadiance += ( diffuseColor.rgb + 0.02 ) * uHeldC * k * k * ( 0.62 * smoothstep( 0.02, 0.09, nl ) + 0.38 * smoothstep( 0.42, 0.5, nl ) ) * open;
	}
	totalEmissiveRadiance += gOwn;
	if ( gBall > 0.0 ) {
		float nv = max( dot( normalize( vViewPosition ), normal ), 0.0 );
		float li = n3( vRest * vec3( 26.0, 9.0, 26.0 ) - vec3( 0.0, uTick * 1.9, 0.0 ) );
		totalEmissiveRadiance += gOwn * ( mix( vec3( 0.50, 0.24, 0.12 ), vec3( 1.0 ), smoothstep( 0.10, 0.75, nv ) ) - 1.0 ) + vHue.r * vec3( 0.95, 0.78, 0.42 ) * smoothstep( 0.80, 0.985, nv + ( li - 0.5 ) * 0.16 ) * max( 0.0, vHue.g - 0.25 ) * 2.6 * uOwn.x;
	}
	if ( gSheen > 0.0 ) {
		vec3 v = normalize( vViewPosition );
		float nv = max( dot( v, normal ), 0.0 );
		float k = pow( 1.0 - nv, 1.6 );
		totalEmissiveRadiance += mix( vec3( 0.010, 0.030, 0.060 ), vec3( 0.050, 0.030, 0.085 ), smoothstep( 0.35, 0.95, k ) ) * ( 0.16 + 1.0 * k * k ) * gSheen * open;
	}
	if ( gWet > 0.0 ) {
		vec3 v = normalize( vViewPosition );
		vec3 w = inverseTransformDirection( reflect( -v, normal ), viewMatrix );
		float fr = pow( 1.0 - max( dot( v, normal ), 0.0 ), 4.0 );
		float t = dot( w, normalize( vec3( -0.25, 0.80, 0.55 ) ) );
		float win = smoothstep( 0.52, 0.98, t ) * smoothstep( 0.02, 0.10, gEdge - gLine );
		float hor = smoothstep( -0.05, 0.10, w.y + gEdge * 0.3 ) * ( 1.0 - smoothstep( 0.30, 0.60, w.y ) );
		totalEmissiveRadiance += ( vec3( 0.74, 0.82, 0.92 ) * win * 0.55 + vec3( 0.36, 0.46, 0.60 ) * hor * fr * 0.9 ) * gWet * open;
		if ( mt == ${M.ink}.0 ) {
			float e = 1.0 - max( dot( v, normal ), 0.0 );
			totalEmissiveRadiance += vec3( 0.62, 0.60, 0.54 ) * uOwn.w * smoothstep( 0.72 - 0.14 * uOwn.w, 0.80 - 0.14 * uOwn.w, e + ( gEdge - 0.03 ) * 0.42 );
		}
	}
`;
