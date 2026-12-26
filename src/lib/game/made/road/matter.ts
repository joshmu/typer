// Written by scripts/game/port. The next run writes over any change made here.
/**
 * One shader for the land and for everything small that flies, falls or is laid
 * over a gap: chips, dust, smoke, paper, birds, rubble, bits, the arches. What
 * each is made of is asked for by a number (`uKind`). They were nine. The card
 * finishes a shader when it is first drawn, and a fifth of a second of that is
 * the light and the air that all of them share, so on a first visit each of the
 * small ones stopped the picture for that long. The card knows a fragment
 * shader again by its text: drawn with another vertex shader the same one costs
 * a newcomer 30 ms. So the text must be the same to the letter. Whatever is
 * small and has a new way to look gets a number here, uses the five varyings
 * below for what it likes, and is drawn without blending.
 */
import * as THREE from "three";
import { GROUND_PARS } from "../places/ground";
import { SURFACE } from "../places/surface";
import { GRAIN } from "./grain";
export const MATTER = {
	land: 0,
	/** `vTint`: its colour, and how much of it shines by itself. */
	colour: 1,
	dust: 2,
	smoke: 3,
	paper: 4,
	rubble: 5,
	/** The material's own colour. */
	plain: 6,
	arches: 7,
	/**
	 * Whatever the kit builds, in every place: `vMarks` how far it is lit, what
	 * it is made of, its sheen, how dark.
	 */
	prop: 8,
};
/**
 * What things are made of, drawn in metres so that a thing ten times the size
 * has ten times the grain and not a grain ten times the size. It fades out
 * before it can shimmer.
 */
const MADE = /* glsl */ `
	float kh( vec2 p ) {
		p = fract( p * vec2( 0.1031, 0.1137 ) );
		p += dot( p, p.yx + 19.19 );
		return fract( p.x * p.y * 7.31 );
	}
	${GRAIN}
	float kn( vec2 p ) {
		return grain2( p );
	}
	void made( inout vec3 c ) {
		vec3 q = vLoc.xyz;
		float k = floor( vLoc.w + 0.5 );
		float seed = floor( vSelf.y * 40.0 );
		float px = max( fwidth( q.x ) + fwidth( q.y ), fwidth( q.z ) * 0.7 );
		float mid = 1.0 - smoothstep( 0.10, 0.45, px );
		float fine = 1.0 - smoothstep( 0.02, 0.10, px );
		if ( k < 1.5 ) {
			/* the cut edge of a thousand sheets: gatherings, single sheets, damp that has crept in from one end */ float lx = q.x + q.z;
			float g = kn( vec2( lx * 3.4 + seed, q.y * 0.05 ) );
			float s = kn( vec2( lx * 22.0, q.y * 0.35 + seed ) );
			float gap = smoothstep( 0.10, 0.02, abs( fract( lx * 1.7 + 0.12 * g ) - 0.5 ) );
			float damp = kn( vec2( lx * 0.9 + seed, q.y * 0.35 ) );
			c *= 0.74 + 0.30 * g * mid + 0.30 * s * fine;
			c *= 1.0 - 0.45 * gap * mid;
			c = mix( c, c * vec3( 0.55, 0.44, 0.32 ), smoothstep( 0.52, 0.78, damp ) * 0.75 );
			gEdge = ( g - 0.5 ) * 0.5 + ( s - 0.5 ) * 0.3 * fine;
		}
		else if ( k < 2.5 ) {
			/* a spine in cloth or hide: bands, a label with the ink nearly gone, sun on the top, hands on the middle, dust */ float h = abs( vSelf.x );
			float v = q.y / max( h, 0.01 ) + 0.5;
			float n = kn( q.xy * vec2( 1.1, 0.5 ) + seed );
			float w = kn( q.xy * vec2( 9.0, 3.0 ) + seed );
			float band = 0.0;
			for ( int i = 0; i < 4; i++ ) {
				float at = 0.14 + 0.235 * float( i ) + 0.02 * kh( vec2( seed, float( i ) ) );
				float d = ( v - at ) * h;
				band += smoothstep( 0.16, 0.10, abs( d ) ) * 0.7 - smoothstep( 0.12, 0.0, abs( d + 0.20 ) ) * 0.8;
			}
			float has = step( 0.45, kh( vec2( seed, 5.0 ) ) );
			float lv = ( v - 0.735 ) * h;
			float label = has * smoothstep( 0.62, 0.58, abs( lv ) ) * step( 0.02, abs( q.z ) );
			c *= 0.66 + 0.5 * n + 0.26 * ( w - 0.5 ) * fine;
			c *= 1.0 + 0.85 * band * mid;
			float gilt = smoothstep( 0.05 + px, 0.03, abs( fract( v * 4.255 - 0.36 ) - 0.5 ) * h / 4.255 );
			c = mix( c, vec3( 0.36, 0.26, 0.12 ), gilt * step( 0.4, kh( vec2( seed, 9.0 ) ) ) * 0.55 * mid * step( 0.35, w ) );
			float line = step( 0.35, fract( lv * 3.6 ) ) * step( 0.3, kn( vec2( q.x * 8.0, floor( lv * 3.6 ) + seed ) ) );
			c = mix( c, mix( vec3( 0.42, 0.34, 0.20 ), vec3( 0.10, 0.07, 0.05 ), line * 0.65 * fine ) * ( 0.7 + 0.5 * n ), label * 0.8 );
			c = mix( c, c * 1.5 + 0.03, smoothstep( 0.86, 1.0, v ) * 0.6 );
			float tear2 = smoothstep( 0.70, 0.76, kn( q.xy * vec2( 1.7, 0.8 ) + seed * 3.0 ) );
			c = mix( c, vec3( 0.33, 0.27, 0.18 ), tear2 * 0.55 * mid );
			gEdge = band * 0.5 + ( w - 0.5 ) * 0.4 * fine + tear2 * 0.2;
		}
		else if ( k < 3.5 ) {
			/* old timber: long grain, shakes, pegs, the pale line where a thousand years of hands or dust have been */ bool tall = vSelf.x > 0.0;
			float L = tall ? q.y : q.x;
			float A = tall ? q.x + q.z : q.y + q.z;
			float g = kn( vec2( A * 5.0 + 0.4 * sin( L * 0.5 ), L * 0.24 + seed ) );
			float f = kn( vec2( A * 26.0, L * 0.9 + seed ) );
			float sh = smoothstep( 0.06, 0.02, abs( kn( vec2( A * 2.1 + seed, L * 0.09 ) ) - 0.5 ) );
			float pw = A * 0.55 + 0.2;
			float strip = floor( pw );
			float pl = abs( fract( L / 13.0 + kh( vec2( strip, seed ) ) ) - 0.5 ) * 13.0;
			float seam = min( fract( pw ), 1.0 - fract( pw ) ) / 0.55;
			float joint = max( smoothstep( 0.05 + px, 0.03, pl ), 0.75 * smoothstep( 0.035 + px, 0.015, seam ) );
			c *= 0.86 + 0.28 * kh( vec2( strip, seed + 2.0 ) );
			vec2 pg = vec2( abs( pl - 0.35 ), abs( fract( A * 0.8 ) - 0.5 ) / 0.8 );
			float peg = smoothstep( 0.12 + px, 0.09, length( pg ) );
			c *= 0.60 + 0.55 * g + 0.30 * ( f - 0.5 ) * fine;
			c *= 1.0 - 0.75 * max( sh * mid, joint * mid );
			c = mix( c, c * 0.45, peg * mid * 0.8 );
			gEdge = ( g - 0.5 ) * 0.6 + ( f - 0.5 ) * 0.3 * fine - sh * 0.4;
		}
		else if ( k < 4.5 ) {
			float r = kn( q.xy * 1.3 + seed );
			float w = kn( ( q.xy + q.z ) * 7.0 );
			vec2 b = abs( fract( vec2( q.x + q.z, q.y ) / 1.1 ) - 0.5 ) * 1.1;
			float bolt = smoothstep( 0.10 + px, 0.07, length( b ) );
			c *= 0.75 + 0.4 * w;
			c = mix( c, vec3( 0.13, 0.070, 0.038 ), smoothstep( 0.50, 0.85, r * 0.85 + w * 0.15 ) * 0.5 );
			c = mix( c, c * 2.0 + 0.02, bolt * mid );
			gEdge = ( w - 0.5 ) * 0.3;
		}
		else {
			float r = length( q.xy );
			float a = atan( q.y, q.x );
			float roll = fract( r * 7.0 - a / 6.2832 );
			c *= 0.62 + 0.42 * smoothstep( 0.1, 0.4, roll ) * mid + 0.2 * kn( q.xy * 3.0 + seed );
			gEdge = ( roll - 0.5 ) * 0.3 * mid;
		}
		/* dust lies on whatever looks up */ float up = inverseTransformDirection( normalize( vNormal ), viewMatrix ).y;
		c = mix( c, vec3( 0.21, 0.19, 0.15 ), smoothstep( 0.45, 0.8, up ) * ( 0.55 + 0.35 * kn( q.xz * 0.8 ) ) );
	}
`;
const SHARED = `
	varying vec4 vTint;
	varying vec4 vMarks;
	varying vec3 vAt;
	varying float vSunk;
	varying vec3 vNow;
	varying vec4 vLoc;
	varying vec2 vSelf;
`;
const PARS = /* glsl */ `
#include <common>
	${SHARED} uniform float uKind;
	uniform float uFrom;
	uniform float uEnd;
	uniform float uTime;
	uniform float uLamp;
	uniform float uShade;
	uniform vec4 uCut;
	uniform float uIce;
	uniform vec3 uBank;
	uniform vec3 uPool;
	uniform float uHall;
	uniform vec4 uBlow;
	uniform vec4 uLoom;
	uniform float uLoomK;
	float hash( vec2 p ) {
		p = fract( p * vec2( 0.1031, 0.1137 ) );
		p += dot( p, p.yx + 19.19 );
		return fract( p.x * p.y * 7.31 );
	}
	${GRAIN}
	float n3( vec3 p ) {
		return grain3( p );
	}
	float grain( vec2 p ) {
		return grain2( p );
	}
	${GROUND_PARS}
	float vn( vec2 p ) {
		vec2 i = floor( p );
		vec2 f = fract( p );
		f = f * f * ( 3.0 - 2.0 * f );
		return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + 1.0 ), f.x ), f.y );
	}
`;
const PROPS = /* glsl */ `#include <normal_pars_fragment>
${SURFACE}
${MADE}`;
const COLOUR = /* glsl */ `
	vec3 tinted = vec3( 0.0 );
	vec4 mk = vec4( 0.0 );
	float surfK = 0.0;
	float wet = 0.0;
	float foam = 0.0;
	if ( uKind > 7.5 ) {
		diffuseColor.rgb = vTint.rgb * vTint.rgb * ( vTint.rgb * 0.305306011 + 0.682171111 ) + vTint.rgb * 0.012522878;
		diffuseColor.rgb *= mix( 1.0 - 0.38 * uShade, 1.0, vTint.a );
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.93, 0.88, 0.72 ), vMarks.z * 0.42 );
#ifdef USE_FOG
		gAns = answer( cameraPosition + vFogRay );
#endif
		if ( vMarks.y > 0.5 ) surface( diffuseColor.rgb, vAt, normalize( vNow ), vMarks.y, uTime );
		if ( vLoc.w > 0.5 ) made( diffuseColor.rgb );
	}
	else if ( uKind < 0.5 ) {
		tinted = vTint.rgb;
		mk = vMarks;
		if ( veiled( vAt ) > 0.5 ) {
			tinted = uVeil.yzw * ( 0.85 + 0.3 * grain( vAt.xz * 0.11 ) );
			mk = vec4( 0.0 );
		}
		if ( uCut.w > 0.0 ) {
			vec2 d = vAt.xz - uCut.xy;
			float c = cos( uCut.z );
			float s = sin( uCut.z );
			float al = d.x * s + d.y * c;
			float aq = abs( d.x * c - d.y * s - sin( al * 0.1 ) * 2.2 * smoothstep( 4.0, 20.0, abs( al ) ) );
			float h = uCut.w * ( 1.0 + 0.012 * abs( al ) );
			float e = aq - h + ( sin( al * 0.9 ) + sin( al * 2.3 + 1.0 ) * 0.5 ) * 0.12;
			float in1 = smoothstep( 0.25, -0.25, e );
			tinted = mix( tinted, uBank, smoothstep( 1.6, 0.2, e ) * 0.6 );
			tinted = mix( tinted, mix( uPool, vec3( 0.66, 0.80, 0.82 ), uIce ), in1 );
			mk.xy *= 1.0 - smoothstep( 2.4, 0.4, e );
			mk.z = max( mk.z, in1 );
			mk.w = max( mk.w, in1 * uIce );
		}
		surfK = surfAt( vAt );
		if ( surfK > 5.5 && surfK < 6.5 && ( ( mk.z > 0.5 && mk.w < 0.5 ) || veiled( vAt ) > 0.5 ) ) discard;
		/* and land that belongs to the next place, or the last, is water too as long as he is here */ vec3 flatN = normalize( cross( dFdx( vNow ), dFdy( vNow ) ) );
#ifdef USE_FOG
		gAns = answer( cameraPosition + vFogRay );
		gOpen = smoothstep( -0.04, 0.12, vFogRay.y / length( vFogRay ) );
#endif
		ground( tinted, mk, vNow, 1.0 - abs( flatN.y ), surfK, uTime );
		diffuseColor.rgb = tinted * ( tinted * 0.94 + 0.06 );
		vec2 q = vAt.xz;
		float near = 1.0 - smoothstep( 25.0, 70.0, length( vFogRay ) );
		float g = grain( q * vec2( 0.35, 0.9 ) ) * 0.6 + grain( q * vec2( 1.7, 3.1 ) ) * 0.4;
		diffuseColor.rgb *= 0.88 + 0.24 * mix( 0.5, g, 0.4 + 0.6 * near );
		float rowsF = q.y * 0.8 + sin( q.x * 0.09 ) * 1.2;
		float rowsW = fwidth( rowsF );
		float printW = fwidth( q.y ) * 1.9;
		if ( mk.x > 0.01 ) {
			float f = rowsF;
			float w = rowsW;
			float r = abs( fract( f ) - 0.5 ) * 2.0;
			diffuseColor.rgb *= 1.0 - mk.x * ( 0.05 + 0.13 * gOpen ) * smoothstep( 0.35, 0.75, r ) * ( 1.0 - smoothstep( 0.25, 0.7, w ) );
		}
		if ( mk.y > 0.01 ) {
			float f = q.y * 1.9;
			float w = printW;
			float l = floor( f );
			float s = q.x * 1.15 + hash( vec2( l, 3.0 ) ) * 9.0;
			float word = step( 0.16, hash( vec2( floor( s ), l ) ) ) * step( 0.2, fract( s ) );
			float tall = 0.13 + 0.13 * hash( vec2( floor( q.x * 9.0 ), l + 0.5 ) );
			word *= mix( 1.0, step( 0.22, fract( q.x * 9.0 ) ), near );
			float line = smoothstep( tall, tall - max( w, 0.03 ), abs( fract( f ) - 0.42 ) );
			diffuseColor.rgb *= 1.0 - smoothstep( 0.8, 1.0, mk.y ) * ( 0.16 + 0.16 * gOpen ) * line * word * ( 1.0 - smoothstep( 0.4, 0.9, w ) );
		}
		wet = mk.z;
		float pixel = fwidth( q.y );
		if ( wet > 0.01 ) {
			vec2 u = q * vec2( 0.32, 1.05 ) + vec2( uTime * 0.16, sin( uTime * 0.21 + q.x * 0.12 ) * 0.7 );
			float r = grain( u ) + 0.5 * grain( u * 2.3 + 7.0 );
			float soft = 0.03 + pixel * 0.9;
			float line = smoothstep( soft, 0.0, abs( r - 0.79 ) - 0.012 ) * min( 1.0, 0.045 / soft ) * ( 0.3 + 0.7 * near );
			float lap = smoothstep( 0.12, 0.45, wet ) * smoothstep( 0.93, 0.6, wet + 0.12 * sin( uTime * 1.3 + q.x * 0.6 ) );
			foam = clamp( line * 0.5 * smoothstep( 0.9, 1.0, wet ) + lap * 0.85, 0.0, 1.0 );
			foam *= 1.0 - mk.w;
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.78, 0.82, 0.73 ), foam );
			if ( mk.w > 0.01 ) {
				float cr = abs( grain( q * 0.42 + 3.0 ) - 0.5 ) + abs( grain( q * 1.3 ) - 0.5 ) * 0.25;
				float crack = smoothstep( 0.05, 0.02, cr ) * near;
				vec3 ice = mix( vec3( 0.42, 0.62, 0.68 ), vec3( 0.80, 0.90, 0.92 ), grain( q * vec2( 0.5, 0.8 ) ) );
				diffuseColor.rgb = mix( diffuseColor.rgb, mix( ice, vec3( 0.95 ), crack ), mk.w );
				wet *= 1.0 - mk.w * 0.6;
			}
		}
	}
	else if ( uKind < 1.5 ) {
		diffuseColor.rgb = vTint.rgb;
		totalEmissiveRadiance = vTint.rgb * vTint.a;
	}
	else if ( uKind < 2.5 ) {
		float bite = n3( vAt * 1.3 ) * 0.65 + n3( vAt * 3.7 ) * 0.35;
		if ( bite < smoothstep( 0.22, 1.0, vMarks.x ) * 0.98 - 0.06 ) discard;
		diffuseColor.rgb = mix( vec3( 0.62, 0.58, 0.49 ), vec3( 0.045, 0.05, 0.056 ), vMarks.y );
		diffuseColor.rgb *= clamp( 0.22 + 4.0 * dot( uAir[ 14 ].rgb, vec3( 0.3, 0.5, 0.2 ) ), 0.22, 0.9 );
		/* no paler than the air of the place */ totalEmissiveRadiance = diffuseColor.rgb * 0.30;
		gEdge = ( n3( vAt * 3.0 ) - 0.5 ) * 0.5;
	}
	else if ( uKind < 3.5 ) {
		/* earth thrown up, not smoke: solid, torn at the rim, billows inside billows, in two tones. The dark one is the dusk's, the light one the word's, and it is on the side the word burns */ float bite = n3( vAt * 1.1 ) * 0.7 + n3( vAt * 3.1 ) * 0.3;
		if ( bite < smoothstep( 0.12, 1.0, vMarks.x ) * 0.98 - 0.02 ) discard;
		diffuseColor.rgb = vec3( 0.12 );
		gAsk = 0.45;
	}
	else if ( uKind < 4.5 ) {
		totalEmissiveRadiance = vec3( 0.22 );
		diffuseColor.rgb = vec3( 0.86, 0.84, 0.78 );
		{
			float l = vMarks.y * 26.0;
			float set = step( 0.10, vMarks.y ) * step( vMarks.y, 0.92 ) * step( 0.09, vMarks.x ) * step( vMarks.x, 0.91 );
			float w = fwidth( l );
			float bar = step( 0.22, fract( l / 6.5 ) ) ;
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.10 ), set * bar * smoothstep( 0.16 + w * 0.5, 0.05, abs( fract( l ) - 0.5 ) ) * clamp( 1.2 - w, 0.25, 1.0 ) * 0.8 );
			vec2 c = vec2( vMarks.x * 17.0, l * 0.5 );
			float n = fract( sin( dot( floor( c ), vec2( 12.98, 78.23 ) ) ) * 43758.5 );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.08 ), set * step( 0.45, n ) * smoothstep( 0.30, 0.22, length( fract( c ) - 0.5 ) ) * clamp( 1.3 - w, 0.0, 1.0 ) );
		}
	}
	else if ( uKind < 5.5 ) {
		vec3 q = vAt;
		float px = length( fwidth( q ) );
		float fine = 1.0 - smoothstep( 0.012, 0.05, px );
		float a = n3( q * 2.7 + 3.0 ), b = n3( q * 11.0 ), c = n3( q * 27.0 );
		if ( vMarks.x < 0.5 ) {
			/* broken concrete: pale paste, dark stones in it */ vec3 k = mix( vec3( 0.30, 0.305, 0.30 ), vec3( 0.50, 0.50, 0.475 ), a );
			float st = smoothstep( 0.56, 0.62, b );
			k = mix( k, mix( vec3( 0.16, 0.165, 0.17 ), vec3( 0.42, 0.36, 0.30 ), n3( q * 5.0 + 20.0 ) ), st * 0.75 );
			k *= 0.82 + 0.3 * c * fine;
			diffuseColor.rgb = k;
			gEdge = ( b - 0.5 ) * 0.5;
		}
		else if ( vMarks.x < 1.5 ) {
			/* earth: dark and wet below, straw on top */ float top = smoothstep( 0.35, 0.7, vNow.y );
			vec3 k = mix( vec3( 0.075, 0.060, 0.048 ), vec3( 0.20, 0.165, 0.125 ), a * 0.6 + b * 0.4 );
			k = mix( k, vec3( 0.52, 0.44, 0.27 ) * ( 0.55 + 0.7 * n3( q * vec3( 30.0, 3.0, 9.0 ) ) ), top * smoothstep( 0.25, 0.55, b ) );
			diffuseColor.rgb = k;
			gEdge = ( b - 0.5 ) * 0.7;
		}
		else if ( vMarks.x < 2.5 ) {
			/* ice: deep inside, cracks in it, frost on what lies up, and light along its edges */ vec3 v = normalize( vViewPosition );
			float face = abs( dot( v, normalize( vNormal ) ) );
			vec3 look = q - vNow * 0.10 - v * 0.05;
			float cr = smoothstep( 0.955, 0.99, 1.0 - abs( n3( look * 4.2 ) * 2.0 - 1.0 ) ) + 0.6 * smoothstep( 0.94, 0.99, 1.0 - abs( n3( q * 9.0 + 7.0 ) * 2.0 - 1.0 ) ) * fine;
			vec3 k = mix( vec3( 0.035, 0.11, 0.15 ), vec3( 0.17, 0.36, 0.43 ), n3( look * 2.6 ) );
			k = mix( k, vec3( 0.80, 0.92, 0.97 ), clamp( cr * 0.8 + 0.85 * pow( 1.0 - face, 3.0 ) + smoothstep( 0.60, 0.78, a ) * 0.55, 0.0, 1.0 ) );
			diffuseColor.rgb = k;
			totalEmissiveRadiance = k * 0.35;
			gEdge = ( b - 0.5 ) * 0.2;
		}
		else {
			diffuseColor.rgb = mix( vec3( 0.10, 0.055, 0.035 ), vec3( 0.24, 0.12, 0.065 ), b );
		}
	}
	else if ( uKind > 6.5 ) {
		float u = vTint.x;
		float y = vTint.y;
		float v = vTint.z;
		float what = floor( vTint.w + 0.5 );
		float px = max( fwidth( u ), fwidth( what < 0.5 ? v : y ) );
		float mid = 1.0 - smoothstep( 0.10, 0.4, px );
		float fine = 1.0 - smoothstep( 0.02, 0.08, px );
		gEdge = 0.0;
		vec3 c;
		/* the arches, and the ring of books on end that holds each one up */ float P = 13.5;
		float ax = ( fract( u / P ) - 0.5 ) * P;
		float R = 4.5;
		float spring = 7.3;
		float ay = spring - y;
		float inside = ay > 0.0 ? R - length( vec2( ax, ay ) ) : R - abs( ax );
		float isWall = step( 1.5, what ) * step( what, 3.5 );
		if ( isWall > 0.5 && inside > 0.0 ) discard;
		float cell = 4.3;
		float row = floor( y / 0.66 );
		float col = floor( u / cell + hash( vec2( row, 2.0 ) ) * 3.0 );
		float raggedAt = what < 0.5 ? floor( v / 1.9 ) : row;
		float shift = what < 0.5 ? floor( u / 2.6 + hash( vec2( raggedAt, 5.0 ) ) ) : col;
		float bite = hash( vec2( shift, raggedAt ) );
		if ( u > uEnd - bite * ( what < 0.5 ? 3.0 : 2.0 + 0.35 * max( y, 0.0 ) ) || u < uFrom ) discard;
		if ( uCut.w > 0.0 ) {
			vec2 d = vAt.xz - uCut.xy;
			float al = d.x * sin( uCut.z ) + d.y * cos( uCut.z );
			float aq = abs( d.x * cos( uCut.z ) - d.y * sin( uCut.z ) - sin( al * 0.1 ) * 2.2 * smoothstep( 4.0, 20.0, abs( al ) ) );
			if ( aq < uCut.w * ( 1.0 + 0.012 * abs( al ) ) + 0.7 + bite * 1.1 && y < 2.4 ) discard;
		}
		if ( what > 3.5 ) {
			/* the river: black water with the window in it, or ice with the dust of the place on it */ float r1 = vn( vec2( v * 1.6, u * 0.42 - uTime * 0.7 ) );
			float r2 = vn( vec2( v * 4.0, u * 1.3 - uTime * 1.3 ) );
			float cr = abs( vn( vAt.xz * 0.42 + 3.0 ) - 0.5 ) + abs( vn( vAt.xz * 1.3 ) - 0.5 ) * 0.25;
			c = mix( mix( vec3( 0.035, 0.052, 0.050 ), vec3( 0.10, 0.13, 0.12 ), step( 0.62, r1 * 0.6 + r2 * 0.4 ) ), mix( mix( vec3( 0.20, 0.27, 0.29 ), vec3( 0.40, 0.48, 0.49 ), vn( vAt.xz * vec2( 0.5, 0.8 ) ) ), vec3( 0.72, 0.78, 0.78 ), smoothstep( 0.05, 0.02, cr ) ), uIce );
		}
		else if ( what < 0.5 ) {
			/* paving: covers taken off and laid down, printed side up here and there, worn along the middle */ vec2 k = vec2( u / 2.6 + hash( vec2( floor( v / 1.9 ), 5.0 ) ), v / 1.9 );
			vec2 id = floor( k );
			vec2 f = abs( fract( k ) - 0.5 );
			float j = max( smoothstep( 0.485 - px * 0.4, 0.497, f.x ), smoothstep( 0.478 - px * 0.5, 0.494, f.y ) );
			float t = hash( id + 3.0 );
			float n = vn( vec2( u * 0.7, v * 0.9 ) );
			float n2 = vn( vec2( u, v ) * 5.0 );
			c = mix( vec3( 0.235, 0.205, 0.155 ), vec3( 0.40, 0.355, 0.27 ), t * 0.6 + 0.4 * n );
			c *= 0.84 + 0.26 * n + 0.14 * n2 * fine;
			/* most are printed side up. The print has been walked off along the middle and is kept away from the words */ float line = v * 5.4;
			float ln = fract( line );
			float word = step( 0.26, vn( vec2( u * 4.6, floor( line ) * 7.0 ) ) ) * step( f.x, 0.40 ) * step( f.y, 0.39 );
			float ink = step( 0.30, t ) * word * smoothstep( 0.22, 0.30, ln ) * smoothstep( 0.68, 0.60, ln ) * smoothstep( 0.6, 2.4, v ) * ( 0.35 + 0.65 * vn( vec2( u, v ) * 0.6 + 3.0 ) );
			c *= 1.0 - 0.42 * ink * mid;
			/* a sheet or two standing proud at the joint, and a corner turned */ c *= 1.0 - 0.30 * smoothstep( 0.44, 0.452, max( f.x, f.y ) ) * fine;
			c *= 1.0 - 0.78 * j;
			vec2 cr = 0.5 - f;
			float dog = step( 0.80, hash( id + 8.0 ) ) * step( cr.x * 2.6 + cr.y * 1.9, 0.36 );
			c = mix( c, c * 0.55, dog * mid );
			float damp = smoothstep( 0.60, 0.74, vn( vec2( u * 0.23, v * 0.4 ) + 5.0 ) );
			c *= mix( vec3( 1.0 ), vec3( 0.72, 0.66, 0.58 ), damp );
			gEdge = ( n - 0.5 ) * 0.2;
		}
		else {
			float w = fract( u / cell + hash( vec2( row, 2.0 ) ) * 3.0 );
			float h = fract( y / 0.66 );
			float t = hash( vec2( col, row ) + 11.0 );
			float ends = min( w, 1.0 - w ) * cell;
			float spine = step( 0.62, t );
			float board = max( smoothstep( 0.17, 0.12, h ), smoothstep( 0.85, 0.90, h ) );
			float s1 = vn( vec2( u * 0.35, y * 16.0 ) );
			float s2 = vn( vec2( u * 0.7, y * 46.0 ) );
			vec3 leaf = mix( vec3( 0.30, 0.235, 0.145 ), vec3( 0.44, 0.36, 0.235 ), s1 ) * ( 0.75 + 0.4 * s2 * fine + 0.12 * ( 1.0 - fine ) );
			vec3 hide = mix( vec3( 0.055, 0.040, 0.028 ), vec3( 0.095, 0.075, 0.052 ), hash( vec2( col, row ) + 5.0 ) );
			c = mix( leaf, hide, max( board, spine ) );
			c *= 1.0 - 0.8 * smoothstep( 0.10 + px, 0.04, ends ) * mid;
			c *= 1.0 - 0.7 * smoothstep( 0.05 + px, 0.0, min( h, 1.0 - h ) * 0.66 ) * mid;
			float bands = spine * smoothstep( 0.07, 0.03, abs( fract( w * 5.0 ) - 0.5 ) * cell / 5.0 );
			c += bands * 0.03 * mid;
			if ( isWall > 0.5 && inside > -1.25 ) {
				float a = atan( ax, max( ay, 0.0 ) + 0.001 ) * R;
				if ( ay < 0.0 ) a = ay;
				float q = ay > 0.0 ? a / 0.74 : ay / 0.74;
				float vb = hash( vec2( floor( q ), floor( u / P ) ) );
				float vf = abs( fract( q ) - 0.5 );
				c = mix( mix( vec3( 0.05, 0.037, 0.026 ), vec3( 0.12, 0.094, 0.062 ), vb ), vec3( 0.40, 0.32, 0.20 ) * ( 0.7 + 0.5 * vn( vec2( q * 14.0, inside * 0.5 ) ) ), step( 0.70, vb ) );
				c *= 1.0 - 0.8 * smoothstep( 0.42, 0.48, vf ) * mid;
				c *= 1.0 - 0.7 * smoothstep( -1.13, -1.22, inside );
			}
			float wet = vn( vec2( u * 1.3, y * 0.10 ) );
			c *= 0.60 + 0.55 * wet;
			c *= 1.0 - 0.45 * smoothstep( 1.8, 0.7, y ) * isWall;
			if ( what > 2.5 ) c *= 0.35;
			if ( what < 1.5 ) c = mix( vec3( 0.10, 0.078, 0.054 ), vec3( 0.21, 0.168, 0.11 ), vn( vec2( u * 0.6, y * 3.0 ) ) ) * ( 1.0 - 0.7 * smoothstep( 0.06, 0.02, abs( fract( u / 3.4 ) - 0.5 ) * 3.4 ) * mid );
			gEdge = ( s1 - 0.5 ) * 0.3;
		}
		diffuseColor.rgb = c;
	}
`;
const NORMAL = /* glsl */ `
#include <normal_fragment_maps>
	if ( uKind < 0.5 ) {
		if ( uCut.w > 0.0 && vAt.y > -26.0 ) {
			vec3 fl = normalize( cross( dFdx( vNow ), dFdy( vNow ) ) );
			if ( fl.y < 0.0 ) fl = -fl;
			float st = smoothstep( 0.12, 0.35, 1.0 - fl.y );
			if ( st > 0.0 && uHall > 0.5 ) {
				/* the sides of the channel: courses of shut books, as the road has, and wet */ float cy = vNow.y / 0.8;
				float row = floor( cy );
				float cx = ( vNow.x + vNow.z ) / 4.6 + hash( vec2( row, 2.0 ) ) * 3.0;
				float hf = fract( cy );
				float t = hash( vec2( floor( cx ), row ) );
				vec3 b = mix( mix( vec3( 0.10, 0.082, 0.06 ), vec3( 0.24, 0.205, 0.15 ), grain( vec2( cx * 2.0, cy * 14.0 ) ) ), vec3( 0.035, 0.030, 0.026 ), max( step( 0.6, t ), step( 0.80, hf ) ) );
				b *= 1.0 - 0.7 * smoothstep( 0.03, 0.0, min( fract( cx ), 1.0 - fract( cx ) ) );
				b *= 0.7 + 0.5 * grain( vec2( cx * 6.0, cy * 0.12 ) );
				diffuseColor.rgb = mix( diffuseColor.rgb, b, st );
				normal = normalize( mix( normal, normalize( ( viewMatrix * vec4( fl, 0.0 ) ).xyz ), st ) );
				wet *= 1.0 - st;
			}
		}
		if ( vSunk > 0.02 ) {
			vec3 fl = normalize( cross( dFdx( vNow ), dFdy( vNow ) ) );
			if ( fl.y < 0.0 ) fl = -fl;
			float steep = 1.0 - fl.y;
			float st = smoothstep( 0.08, 0.3, steep );
			normal = normalize( mix( normal, normalize( ( viewMatrix * vec4( fl, 0.0 ) ).xyz ), smoothstep( 0.02, 0.4, vSunk ) ) );
			float bed = grain( vec2( ( vNow.x + vNow.z ) * 0.35, vNow.y * 2.6 ) );
			diffuseColor.rgb = mix( diffuseColor.rgb, ( surfK > 4.5 && surfK < 5.5 ? mix( vec3( 0.36, 0.52, 0.64 ), vec3( 0.80, 0.90, 0.97 ), bed ) : surfK > 2.5 && surfK < 3.5 ? mix( vec3( 0.13, 0.12, 0.22 ), vec3( 0.42, 0.42, 0.62 ), bed ) : mix( vec3( 0.10, 0.095, 0.09 ), vec3( 0.36, 0.33, 0.28 ), bed ) ), st );
			float cr = abs( grain( vAt.xz * 0.55 + 11.0 ) - 0.5 ) + abs( grain( vAt.xz * 1.9 ) - 0.5 ) * 0.22;
			diffuseColor.rgb *= 1.0 - 0.85 * smoothstep( 0.045, 0.02, cr ) * smoothstep( 0.05, 0.6, vSunk );
			gEdge += ( bed - 0.5 ) * 0.4 * st;
		}
	}
	else if ( uKind > 2.5 && uKind < 3.5 ) {
		float rimw = abs( dot( normalize( vViewPosition ), normalize( vNow ) ) );
		float tear = n3( vAt * 2.6 + 9.0 ) * 0.7 + n3( vAt * 7.0 ) * 0.3;
		if ( rimw < ( tear - 0.12 ) * ( 0.8 + 0.7 * vMarks.x ) ) discard;
		vec3 p = vAt * 1.5;
		float e = 0.2;
		float a = n3( p );
		vec3 gr = vec3( n3( p + vec3( e, 0.0, 0.0 ) ), n3( p + vec3( 0.0, e, 0.0 ) ), n3( p + vec3( 0.0, 0.0, e ) ) ) - a;
		normal = normalize( normal - ( viewMatrix * vec4( gr, 0.0 ) ).xyz * 1.1 );
	}
`;
const LIT = /* glsl */ `
#include <aomap_fragment>
	if ( uKind > 7.5 ) {
		{
			float softK = vMarks.y > 4.5 && vMarks.y < 5.5 ? 1.0 : vMarks.y > 7.5 && vMarks.y < 8.5 ? 0.94 : 0.0;
			if ( softK > 0.0 ) {
				vec3 wn = inverseTransformDirection( normal, viewMatrix );
				float up = wn.y * 0.5 + 0.5;
				float bk = max( dot( wn, normalize( vec3( 0.42, 0.62, -0.66 ) ) ), 0.0 );
				float lf = max( dot( wn, normalize( vec3( -0.75, 0.25, 0.60 ) ) ), 0.0 );
				vec3 so = diffuseColor.rgb * ( mix( hemisphereLights[ 0 ].groundColor, hemisphereLights[ 0 ].skyColor, up * up ) * ( 0.22 + 0.55 * lf + 0.35 * up ) + directionalLights[ 0 ].color * bk * bk * 0.42 ) * RECIPROCAL_PI * 1.5;
				reflectedLight.directDiffuse = mix( reflectedLight.directDiffuse, so, softK );
				reflectedLight.indirectDiffuse *= 1.0 - softK;
			}
		}
		reflectedLight.directDiffuse *= 1.0 - vMarks.w;
		reflectedLight.indirectDiffuse *= mix( 1.0, vTint.a, uShade );
		{
			float ak = min( 1.0, dot( gAns, vec3( 0.55 ) ) );
			vec3 lit = mix( diffuseColor.rgb, gAns * ( 0.35 + 0.9 * dot( diffuseColor.rgb, vec3( 0.33 ) ) ), ak );
			totalEmissiveRadiance += lit * vMarks.x * uLamp * mix( 1.0, min( 1.2, dot( gLamp, gLamp ) * 0.5 ), uAir[ 23 ].w ) + gHeat;
		}
		if ( vMarks.y > 0.5 ) {
			vec3 v = normalize( vViewPosition );
			vec3 back = normalize( ( viewMatrix * vec4( 0.42, 0.62, -0.66, 0.0 ) ).xyz );
			float e = 1.0 - max( dot( v, normal ), 0.0 );
			float rim = smoothstep( 0.62, 0.68, e + gEdge * 0.22 ) * smoothstep( 0.10, 0.2, dot( normal, back ) + gEdge * 0.3 );
			totalEmissiveRadiance += ( diffuseColor.rgb * 0.8 + 0.03 ) * rim * directionalLights[ 0 ].color * 0.3;
			if ( gWet > 0.0 ) {
				vec3 w = inverseTransformDirection( reflect( -v, normal ), viewMatrix );
				totalEmissiveRadiance += hemisphereLights[ 0 ].skyColor * gWet * ( 0.05 + 0.6 * pow( e, 4.0 ) ) * smoothstep( 0.0, 0.1, w.y + gEdge * 0.2 );
			}
		}
		if ( vLoc.w > 0.5 ) {
			/* where it turns away towards the light it has an edge */ vec3 rv = normalize( vViewPosition );
			vec3 src = normalize( ( viewMatrix * vec4( normalize( uAir_source.xyz + vec3( 0.0, 0.35, 0.0 ) ), 0.0 ) ).xyz );
			float re = 1.0 - max( dot( rv, normal ), 0.0 );
			float rim = smoothstep( 0.42, 0.62, re + gEdge * 0.25 ) * smoothstep( 0.05, 0.35, dot( normal, src ) + gEdge * 0.2 );
			totalEmissiveRadiance += ( diffuseColor.rgb * 1.6 + 0.03 ) * uAir_glow.rgb * rim * vTint.a * mix( 1.0, beamLit( cameraPosition + vFogRay ) * 1.3 + 0.35, uAir_beamC.a );
		}
	}
	else if ( uKind < 0.5 ) {
		reflectedLight.indirectDiffuse *= vTint.a;
		reflectedLight.directDiffuse *= 0.55 + 0.45 * vTint.a;
		{
			vec2 ld = ( vAt.xz - uLoom.xy ) / uLoom.zw;
			float le = length( ld ) + ( grain( vAt.xz * 0.5 ) - 0.5 ) * 0.12;
			reflectedLight.directDiffuse *= 1.0 - uLoomK * smoothstep( 1.02, 0.98, le );
		}
		totalEmissiveRadiance += gGlow;
		{
			float bl = length( vAt.xz - uBlow.xy ) - uBlow.z;
			float bf = uBlow.w * exp( -bl * bl * 0.5 );
			totalEmissiveRadiance += uAir[ 13 ].rgb * uAir[ 13 ].w * bf * 0.22 * smoothstep( 0.35, 0.6, grain( vAt.xz * vec2( 0.8, 1.6 ) ) );
		}
#ifdef USE_FOG
		if ( wet > 0.01 ) {
			vec3 v = normalize( vFogRay );
			float fr = pow( 1.0 - max( -v.y, 0.0 ), 4.0 );
			totalEmissiveRadiance += wet * ( 1.0 - foam ) * fr * mistColour( vec3( v.x, -v.y, v.z ), fogColor , 0.6 ) * 0.42;
		}
#endif
	}
	else if ( uKind > 2.5 && uKind < 3.5 ) {
		vec3 to = normalize( ( viewMatrix * vec4( uAir[ 3 ].x * 0.5, 0.95, uAir[ 3 ].y * 0.5, 0.0 ) ).xyz );
		float l = dot( normal, to );
		float s = max( fwidth( l ), 0.02 );
		float hi = smoothstep( 0.30 - s, 0.30 + s, l ), top = smoothstep( 0.80 - s, 0.80 + s, l );
		reflectedLight.directDiffuse *= 0.12;
		reflectedLight.indirectDiffuse *= 0.10;
		vec3 low = uAir[ 14 ].rgb * mix( 0.34, 0.12, vMarks.y );
		totalEmissiveRadiance = low + ( uAir[ 13 ].rgb * uAir[ 13 ].w * 0.055 + low * 0.25 ) * hi + uAir[ 13 ].rgb * uAir[ 13 ].w * 0.09 * top;
	}
#ifdef USE_FOG
	else if ( uKind > 6.5 ) {
		if ( vTint.w > 3.5 ) {
			vec3 v2 = normalize( vFogRay );
			float fr = pow( 1.0 - max( -v2.y, 0.0 ), 3.0 );
			totalEmissiveRadiance += fr * mistColour( vec3( v2.x, -v2.y, v2.z ), fogColor ) * mix( 0.55, 0.28, uIce );
		}
	}
#endif`;
type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];
/**
 * `m` is of this `kind` from now on. `shape` is what its vertex shader does by
 * itself.
 */
export function matter<M extends THREE.MeshLambertMaterial>(
	key: string,
	m: M,
	kind: number,
	shape: (s: Shader) => void = () => {},
): M {
	/*
	 * said of all, though the card leaves the backs of most of them out: it has
	 * to be the same text
	 */
	if (m.side !== THREE.DoubleSide) {
		m.defines = { ...m.defines, DOUBLE_SIDED: "" };
	}
	m.customProgramCacheKey = () => key;
	m.onBeforeCompile = (s) => {
		s.uniforms.uKind = { value: kind };
		shape(s);
		s.vertexShader = s.vertexShader
			.replace("#include <common>", `#include <common>\n${SHARED}`)
			.replace(
				"void main() {",
				`
					void main() {
						vTint = vMarks = vec4( 0.0 );
						vAt = vNow = vec3( 0.0 );
						vSunk = 0.0;
						vLoc = vec4( 0.0 );
						vSelf = vec2( 0.0 );
				`,
			);
		s.fragmentShader = s.fragmentShader
			.replace("#include <common>", () => PARS)
			.replace("#include <normal_pars_fragment>", () => PROPS)
			.replace("#include <color_fragment>", () => COLOUR)
			.replace("#include <normal_fragment_maps>", () => NORMAL)
			.replace("#include <aomap_fragment>", () => LIT);
	};
	return m;
}
