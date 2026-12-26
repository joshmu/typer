// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The light. One warm sun, coloured mist that knows where the glow is, a soft
 * grade, contact shadows and halos. The mist and the grade are written into
 * three's own shader chunks, so every material in the scene gets them (the
 * creatures' too) without a render target or an extra pass. Call
 * `installLight()` once, before anything is compiled.
 */
import * as THREE from "three";
import { SHADOW_ONLY } from "../../scene/layers";
import { GIVE, weight } from "../bodies/heavy";
import { BLAZE, BLEED, POOL, SUN } from "./blaze";
import { GRAIN_UNIFORMS } from "./grain";

/**
 * What the air is doing, in one block that every material and the sky read, so
 * the light behind a giant is the same light wherever it falls. Colours are as
 * seen on the screen. 0-2 where each bank of lit dust stands (x, y, z, how
 * big), 3-5 which way is away from the reader, how far behind the thing it
 * begins, how thick it is; 6-8 its colour and strength. 0 is the word's own, 1
 * is the letter just typed, 2 is the end's. 9 the heart of the bank and how far
 * the dusk is held down; 10 how wide, how ragged, beams, rings; 11 grain and
 * drift; 12 three rings and how thin; 13 the hard edge on whatever stands
 * before it; 14 what polished things reflect, and the clock; 15 how far the
 * edge is heaped, like dust thrown up, and not torn, like mist. 20 the
 * brightest of a place's own air and how much; 21 which way that lies, and how
 * much mist lies low; 22 what colour the air is below the road, and how much.
 * 23 how much is left of the sky, of the mist; how much of what is painted
 * there shines through a bank; 24 how strong the first and second echo of a
 * bank are, how far apart, how far to the side. 25 what answers a word (fires,
 * ice, the sea): its colour, how much; 26 from where, and how far it has got.
 * 27 light from under the ground, how much; 28 where the ground is, how far up
 * it reaches. 29 the water a bank is seen in: its height, how much; 30 the
 * colour of the second burst. 31 the light round the full stop. 32 lamps: how
 * many, whether the first throws a shadow, how dark everything else is; 33 on,
 * two for each: where and how far it reaches, colour and strength. 16 the low
 * light every quiet has: which way it lies (x, z), how wide, how strong; 17 its
 * colour, and how much darker it is on the other side. 18 a big word taking the
 * sky: how far it has got, how much of it is left; and how much of the low
 * light lies on things and not only on the sky behind them, for places that
 * have walls. 19 what is seen of a black thing's planes: colour, strength. What
 * a place adds of its own: 21 (the last) how much the mist lies in the low
 * places. 22 the colour of the air below the road, and how much. 52 bars of
 * light: metres between two, share that is lit, strength (0 is none), where
 * they begin; 53 their colour, and how much is lost out of them. 54 a blade of
 * light through a door: x and z of the door, half its width, strength; 55 its
 * colour. 56 the way to the window of a hall, and how tight its glow is; 57 its
 * colour. 58 how much of the light from all round falls on giants.
 */
/**
 * One flat array, because three copies vectors when it makes a material and
 * would leave each one in the light it was made in.
 */

/**
 * As many as `../stage/flavours` was made for: 0 to 51 are its and the lamp's,
 * 52 on are a hall's.
 */
export const SLOTS = 64;
export const AIR_DATA = new Float32Array(SLOTS * 4);
export const AIR = Array.from({ length: SLOTS }, (_, i) => ({
	set: (x: number, y: number, z: number, w: number) => {
		AIR_DATA[i * 4] = x;
		AIR_DATA[i * 4 + 1] = y;
		AIR_DATA[i * 4 + 2] = z;
		AIR_DATA[i * 4 + 3] = w;
	},
}));
AIR[9].set(1, 1, 1, 1);
AIR[23].set(1, 1, 0, 0);
/* 52 to 58 are a hall's. 59: how much light bodies take */
AIR[59].set(1, 0, 0, 0);
AIR[31].set(0.97, 0.94, 0.87, 0);
AIR[56].set(0.42, 0.16, -0.76, 4);
AIR[21].set(0.49, 0.19, -0.88, 1);
AIR[58].set(1, 0, 0, 0);
/**
 * The part of it that belongs to rooms with walls, by name. The same memory.
 */
export const ROOM = (() => {
	const at = (i: number) => AIR_DATA.subarray(i * 4, i * 4 + 4);
	return {
		beam: at(52),
		beamC: at(53),
		blade: at(54),
		bladeC: at(55),
		source: at(56),
		glow: at(57),
	};
})();
ROOM.bladeC.set([1, 0.8, 0.5, 0]);
/** Random corners for all the noise in the air. */
const GRIT = (() => {
	const d = new Uint8Array(64 * 64);
	let a = 7;
	for (let i = 0; i < d.length; i++) {
		a = (Math.imul(a ^ (a >>> 15), 2246822519) + 3266489917) >>> 0;
		d[i] = (a >>> 11) & 255;
	}
	const t = new THREE.DataTexture(d, 64, 64, THREE.RedFormat);
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.magFilter = t.minFilter = THREE.LinearFilter;
	t.needsUpdate = true;
	return t;
})();
/**
 * The block itself, and what a word is answered with here: the colour, as far
 * as the ring has run.
 */
const AIR_U = /* glsl */ `
#ifndef AIR_U
#define AIR_U
	uniform vec4 uAir[ ${SLOTS} ];
	uniform sampler2D uGrit;
	vec3 answer( vec3 at ) {
		vec4 K = uAir[ 25 ];
		if ( K.w < 0.003 ) return vec3( 0.0 );
		float go = uAir[ 26 ].w;
		float d = distance( at, uAir[ 26 ].xyz );
		float e = ( d - go * 0.95 ) / ( 2.0 + go * 0.05 );
		return K.rgb * K.rgb * K.w * 1.35 * ( ( 1.0 - smoothstep( go * 0.92, go, d ) ) + 0.9 * exp( - e * e ) );
	}
#endif
`;
export const AIR_GLSL = /* glsl */ `
#ifndef AIR_ON
#define AIR_ON
	${AIR_U}
#define uAir_beam uAir[ 52 ]
#define uAir_beamC uAir[ 53 ]
#define uAir_blade uAir[ 54 ]
#define uAir_bladeC uAir[ 55 ]
#define uAir_source uAir[ 56 ]
#define uAir_glow uAir[ 57 ]
	/** Bars of light all lean one way, so where a point lies across them is one number, and how much of a line of sight is lit can be worked out exactly instead of being felt along step by step. */
	float beamAt( vec3 p ) {
		return ( p.x - 0.66 * p.y + 0.12 * p.z + uAir_beam.w ) / uAir_beam.x;
	}
	float beamSum( float t ) {
		return floor( t ) * uAir_beam.y + min( fract( t ), uAir_beam.y );
	}
	float beamLit( vec3 p ) {
		float t = fract( beamAt( p ) );
		float d = uAir_beam.y;
		float w = 0.02;
		return smoothstep( 0.0, w, t ) * smoothstep( d + w, d, t );
	}
	float beamAlong( vec3 a, vec3 b ) {
		float q = beamAt( a );
		float r = beamAt( b );
		float w = r - q;
		return abs( w ) < 0.004 ? beamLit( a ) : ( beamSum( r ) - beamSum( q ) ) / w;
	}
	/** What the bars add between the eye and a surface. The air this side of the road is clear. */
	vec3 litAir( vec3 ray, float d, float clear ) {
		float far = min( d, 150.0 );
		if ( uAir_beam.z <= 0.0 || far <= clear ) return vec3( 0.0 );
		return uAir_beamC.rgb * uAir_beam.z * uAir[ 9 ].w * beamAlong( cameraPosition + ray * clear, cameraPosition + ray * far ) * ( 1.0 - exp( -( far - clear ) * 0.022 ) );
	}
	/** Smooth noise from one look at a table: corners at whole numbers, eased between. */ float aN( vec2 p ) {
		vec2 i = floor( p );
		vec2 f = p - i;
		f = f * f * ( 3.0 - 2.0 * f );
		return textureLod( uGrit, ( i + f + 0.5 ) / 64.0, 0.0 ).r;
	}
	${BLAZE}/** The air between the eye and something \`d\` away: only what is behind the plane where a bank begins is in it, so whoever stands before it stays black. */
	/** alone: only the bank itself, in the colour T. */ vec3 airOf( vec3 c, vec3 eye, vec3 ray, float d, float keep, vec4 T, bool alone ) {
		vec4 E = uAir[ 24 ];
		vec4 A = uAir[ 0 ], N = uAir[ 3 ], C = T;
		/* the furthest first, then the nearer, then the burst itself: one piece of code gone through three times, not three */
		for ( int k = E.x > 0.01 && ! alone ? 0 : 2; k < 3; k++ ) {
			float o = float( 2 - k );
			vec4 A1 = A;
			A1.xyz += ( vec3( N.x, 0.06 + 0.04 * ( o - 1.0 ), N.y ) * E.z + vec3( - N.y, 0.0, N.x ) * E.w ) * o;
			A1.w *= 1.0 + 0.08 * o;
			vec4 C1 = k == 2 ? C : vec4( mix( C.rgb, C.rgb * C.rgb, 0.25 * o ), k == 1 ? E.x : E.y );
			c = wordBank( c, eye, ray, d, keep, A1, N, C1 );
		}
		if ( alone ) return c;
		for ( int i = 2; i > 0; i-- ) {
			// then the end's over it, then the letter's
			if ( i == 2 ) {
				C = uAir[ 8 ];
				A = uAir[ 2 ];
				N = uAir[ 5 ];
			}
			else {
				C = uAir[ 7 ];
				A = uAir[ 1 ];
				N = uAir[ 4 ];
			}
			if ( C.w < 0.004 ) continue;
			vec3 n = vec3( N.x, 0.0, N.y );
			float den = dot( ray, n );
			if ( den < 0.02 ) continue;
			float s = dot( A.xyz - eye, n ) + N.z;
			if ( s + N.w * 0.5 < 0.5 ) continue;
			/* behind the reader there is nothing to see */ float w = smoothstep( s, s + N.w, d * den ) * keep * C.w;
			if ( w < 0.004 ) continue;
			vec3 q = eye + ray * ( ( s + N.w * 0.5 ) / den ) - A.xyz;
			vec2 uv = vec2( q.z * N.x - q.x * N.y, q.y ) / A.w;
			if ( i == 2 ) {
				// a black sun: one hard disc the ball stands in the middle of, so that any piece of it is a piece of a circle; outside it a second, darker, and then nothing
				${SUN}
			}
			float r2 = uv.x * uv.x * 0.1764 + uv.y * uv.y;
			if ( r2 > 2.0 ) continue;
			float a = exp( -r2 * 2.6 );
			c = mix( c, C.rgb, min( a, 1.0 ) * w );
		}
		return c;
	}
	vec3 airOver( vec3 c, vec3 ray, float d, float keep ) {
		return airOf( c, cameraPosition, ray, d, keep, uAir[ 6 ], false );
	}
	/** The dusk by itself: paler along the ground, where there is most of it to look through. */
	vec3 mistColour( vec3 ray, vec3 base, float open ) {
		base = mix( base, uAir[ 22 ].rgb, uAir[ 22 ].a * smoothstep( 0.03, -0.20, ray.y ) );
		vec4 G = uAir[ 16 ];
		float az = dot( ray.xz, G.xy ) / max( length( ray.xz ), 0.001 );
		float g = smoothstep( 1.0 - G.z, 1.0, az );
		float up = max( ray.y, 0.0 );
		vec3 c = base * mix( 0.80, 0.86 + 0.30 * exp( -abs( ray.y ) * 7.0 ), open ) * mix( uAir[ 17 ].w, 1.0, smoothstep( -0.1, 0.9, az ) );
		c = mix( c, uAir[ 22 ].rgb, uAir[ 22 ].w * smoothstep( 0.03, -0.20, ray.y ) );
		{
			float gl = pow( max( dot( ray, uAir[ 21 ].xyz ), 0.0 ), 5.0 );
			c += ( uAir[ 20 ].rgb - c ) * gl * uAir[ 20 ].w;
		}
		float band = exp( -up * mix( 15.0, 5.0, g ) ) * exp( -max( -ray.y, 0.0 ) * 5.0 );
		return mix( c, uAir[ 17 ].rgb, band * mix( 0.30, 1.0, g ) * G.w * mix( max( 0.24, uAir[ 18 ].w ), 1.0, open ) ) * uAir[ 9 ].w * uAir[ 23 ].y;
	}
	vec3 mistColour( vec3 ray, vec3 base ) {
		return mistColour( ray, base, 1.0 );
	}
#endif
`;
/**
 * The other lights a place may have, on anything that has a colour and a way it
 * faces: lamps, what comes up out of the ground.
 */
export const LAMPS = /* glsl */ `
#ifndef LAMPS_ON
#define LAMPS_ON
	vec3 lampOne( vec3 at, vec3 n, vec4 P, vec4 H ) {
		vec3 d = P.xyz - at;
		float q = 1.0 - dot( d, d ) / ( P.w * P.w );
		if ( H.w < 0.002 || q <= 0.0 ) return vec3( 0.0 );
		float l = max( length( d ), 0.05 );
		float nl = dot( n, d ) / l + gEdge * 0.35;
		float f = 0.34 * smoothstep( -0.22, 0.30, nl ) + 0.66 * smoothstep( 0.10, 0.72, nl );
		float g = l / P.w;
		return H.rgb * ( H.w * f * q * q / ( 0.09 + 3.8 * g * g ) * 0.34 );
	}
	vec3 lampLight( vec3 at, vec3 n, float shade ) {
		vec3 s = vec3( 0.0 );
		vec4 U = uAir[ 27 ];
		if ( U.w > 0.003 ) {
			float up = max( 0.0, at.y - uAir[ 28 ].x );
			s += U.rgb * U.w * smoothstep( -0.25, 0.75, - n.y + 0.30 + gEdge * 0.4 ) * exp( - up / uAir[ 28 ].y );
		}
		/* written out, with a number in every bracket: looked up by a changing index the whole table is copied for every pixel, and that costs more than the lamps do */
		float many = uAir[ 32 ].x;
		${Array.from({ length: 8 }, (_, i) => `if ( many > ${i}.5 ) { s += lampOne( at, n, uAir[ ${33 + i * 2} ], uAir[ ${34 + i * 2} ] )${i ? "" : " * shade"}; `).join("")}${"}".repeat(8)}
		/* close to a lamp it gets brighter, never another colour */ float top = max( s.r, max( s.g, s.b ) );
		return s / ( 1.0 + top * 0.55 );
	}
#endif`;
const MIST = AIR_GLSL;
let installed = false;
/**
 * `plain` keeps today's light (three's own fog and tone mapping), for
 * comparison only.
 */
export function installLight(plain = false) {
	if (installed) {
		return;
	}
	installed = true;
	const c = THREE.ShaderChunk as Record<string, string>;
	if (plain) {
		c.fog_pars_fragment = c.fog_pars_fragment.replace(
			"varying float vFogDepth;",
			`
				varying float vFogDepth;
				varying vec3 vFogRay;
				vec3 mistColour( vec3 r, vec3 b, float o ) {
					return b;
				}
			`,
		);
		c.fog_pars_vertex = c.fog_pars_vertex.replace(
			"varying float vFogDepth;",
			"varying float vFogDepth; varying vec3 vFogRay;",
		);
		c.fog_vertex = c.fog_vertex.replace(
			"vFogDepth = - mvPosition.z;",
			"vFogDepth = - mvPosition.z; vFogRay = mvPosition.xyz * mat3( viewMatrix );",
		);
		return;
	}
	c.fog_pars_vertex = "#ifdef USE_FOG\n varying vec3 vFogRay;\n#endif";
	c.fog_vertex =
		"#ifdef USE_FOG\n vFogRay = mvPosition.xyz * mat3( viewMatrix );\n#endif";
	c.fog_pars_fragment = `
#ifdef USE_FOG
		uniform vec3 fogColor;
		varying vec3 vFogRay;
		uniform float fogNear;
		uniform float fogFar;
		float gAir = 1.0;
#ifndef CLEAR
#define CLEAR 1.0
#endif
		${MIST}
		${LAMPS}
#endif`;
	c.fog_fragment = /* glsl */ `
#ifdef USE_FOG
		{
			float d = length( vFogRay );
			vec3 ray = vFogRay / d;
			float f = 1.0 - exp( -pow( max( 0.0, d - fogNear ) / ( fogFar - fogNear ), 1.15 ) * 2.6 );
			float y = cameraPosition.y + vFogRay.y;
			float low = exp( -max( 0.0, y + 6.0 ) * 0.16 ) * smoothstep( fogNear, fogNear * 2.4, d ) * 0.5 * uAir[ 21 ].w;
			f = 1.0 - ( 1.0 - f ) * ( 1.0 - low );
			gl_FragColor.rgb = airOver( mix( gl_FragColor.rgb, mistColour( ray, fogColor, 0.0 ), clamp( f, 0.0, 1.0 ) * CLEAR * gAir * ( 1.0 - gClear ) ) + litAir( ray, d, fogNear ) * CLEAR * gAir * ( 1.0 - gClear ), ray, d, gAir );
			${BLEED}
		}
#endif`;
	// light is drawn, not measured: a surface is in it or out of it, and the edge
	// between the two is as rough as the surface
	for (const k of ["lambert", "basic", "standard", "phong"] as const) {
		((THREE.ShaderLib[k].uniforms as Record<string, THREE.IUniform>).uAir = {
			value: AIR_DATA,
		}),
			((THREE.ShaderLib[k].uniforms as Record<string, THREE.IUniform>).uGrit = {
				value: GRIT,
			}),
			((THREE.ShaderLib[k].uniforms as Record<string, THREE.IUniform>).uGrain =
				GRAIN_UNIFORMS.uGrain);
	}
	c.common =
		c.common +
		`
			${AIR_U}
			float gEdge = 0.0;
			float gRim = 0.0;
			float gClear = 0.0;
			vec3 gLamp = vec3( 0.0 );
			float gAsk = 1.0;
			vec3 gAns = vec3( 0.0 );
		`;
	c.lights_fragment_end =
		c.lights_fragment_end +
		/* glsl */ `
#ifdef USE_FOG
			if ( uAir[ 32 ].x > 0.5 || uAir[ 27 ].w > 0.003 ) {
				float shade = 1.0;
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
				if ( uAir[ 32 ].y > 0.5 && receiveShadow && vDirectionalShadowCoord[ 0 ].w > 0.0 ) {
					DirectionalLightShadow ls = directionalLightShadows[ 0 ];
					shade = smoothstep( 0.25, 0.75, getShadow( directionalShadowMap[ 0 ], ls.shadowMapSize, ls.shadowIntensity, ls.shadowBias, ls.shadowRadius, vDirectionalShadowCoord[ 0 ] ) );
				}
#endif
				gLamp = lampLight( cameraPosition + vFogRay, inverseTransformDirection( normal, viewMatrix ), shade );
			}
#endif${POOL}`;
	c.opaque_fragment =
		"outgoingLight += gLamp * diffuseColor.rgb * gAsk;\n" + c.opaque_fragment;
	c.lights_lambert_pars_fragment = c.lights_lambert_pars_fragment.replace(
		"float dotNL = saturate( dot( geometryNormal, directLight.direction ) );",
		`
			float nl = dot( geometryNormal, directLight.direction ) + gEdge * 0.55;
			float soft = max( fwidth( nl ), 0.012 );
			float dotNL = 0.74 * smoothstep( 0.10 - soft, 0.10 + soft, nl ) + 0.26 * smoothstep( 0.58 - soft, 0.58 + soft, nl );
		`,
	);
	c.lights_fragment_begin = c.lights_fragment_begin
		.replace(
			/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap([\s\S]*?)\) : 1\.0;/,
			(m) =>
				m
					.replace(
						"directLight.color *= ( directLight.visible && receiveShadow ) ?",
						"directLight.color *= ( directLight.visible && receiveShadow ) ? smoothstep( 0.3, 0.7,",
					)
					.replace(/\) : 1\.0;$/, ") ) : 1.0;"),
		)
		.replace("directLight.color = directLight.color;", "")
		.replace(
			/getDirectionalLightInfo\( directionalLight, directLight \);/g,
			(m) =>
				`${m}\n#ifdef USE_FOG\n if ( uAir_beamC.a > 0.0 ) directLight.color *= mix( 1.0, beamLit( cameraPosition + vFogRay ), uAir_beamC.a );\n#endif`,
		);
	// light that falls out through a door lies on the ground in a blade, as wide
	// as the door is open
	c.lights_fragment_end = `
		${c.lights_fragment_end}
#ifdef USE_FOG
		if ( uAir_blade.w > 0.0 ) {
			vec3 bp = cameraPosition + vFogRay;
			float bx = uAir_blade.x - bp.x;
			float bh = uAir_blade.z + max( bx, 0.0 ) * 0.10;
			float bl = step( 0.0, bx ) * smoothstep( bh + 0.5 + bx * 0.02, bh - 0.3, abs( bp.z - uAir_blade.y ) ) * exp( -bx * 0.028 );
			vec3 bn = inverseTransformDirection( geometryNormal, viewMatrix );
			float bf = 0.25 + 0.75 * smoothstep( -0.05, 0.25, bn.x + bn.y * 0.35 );
			reflectedLight.directDiffuse += uAir_bladeC.rgb * uAir_blade.w * bl * bf * BRDF_Lambert( diffuseColor.rgb );
		}
#endif`;
	c.lights_pars_begin = c.lights_pars_begin.replace(
		"float hemiDiffuseWeight = 0.5 * dotNL + 0.5;",
		`
			float he = dotNL + gEdge * 0.5;
			float hemiDiffuseWeight = 0.16 + 0.34 * smoothstep( -0.32, -0.26, he ) + 0.5 * smoothstep( 0.42, 0.5, he );
			float side = dot( normal, normalize( vec3( -0.72, 0.30, 0.62 ) ) ) + gEdge * 0.4;
			hemiDiffuseWeight *= 0.62 + 0.38 * smoothstep( 0.36, 0.42, side );
		`,
	);
	c.tonemapping_pars_fragment = c.tonemapping_pars_fragment.replace(
		"vec3 CustomToneMapping( vec3 color ) { return color; }",
		/* glsl */ `
			/** Dusk: colour is kept as light goes up, blacks are black and a little cold. */
			vec3 CustomToneMapping( vec3 color ) {
				color = max( color, vec3( 0.0 ) ) * toneMappingExposure;
				const vec3 W = vec3( 0.2126, 0.7152, 0.0722 );
				vec3 c = 1.0 - exp( -color * 1.75 );
				float l = dot( c, W );
				c = mix( vec3( l ), c, 1.16 );
				c = max( c - 0.012, 0.0 ) * 1.02;
				c = mix( c, c * c * ( 3.0 - 2.0 * c ), 0.42 );
				c = mix( c, c * vec3( 0.95, 0.99, 1.07 ), 1.0 - smoothstep( 0.0, 0.22, l ) );
				return saturate( c );
			}
		`,
	);
}

/**
 * Everything about the light of a place, as numbers that can be eased from one
 * place to the next.
 */
export interface Sky {
	mist: number;
	top: number;
	near: number;
	far: number;
	sun: number;
	sunPower: number;
	above: number;
	below: number;
	fill: number;
	/** Size of the disc in the glow; 0 for none. */
	disc: number;
	/** 1 draws a ceiling instead of a sky. */
	roof: number;
	/**
	 * The one low light a quiet has: its colour as seen on the screen, how
	 * strong, how wide (0 a slot, 1 half the world), and how dark it is on the
	 * other side of the world (1 as light as here).
	 */
	low?: number;
	lowK?: number;
	/** How strong a place's own glow is (`glow`), and where. */
	glowPower?: number;
	glowAt?: [number, number, number];
	lowWide?: number;
	lee?: number;
	/**
	 * How much of it lies on what is far off, and not only on the sky: 0 out of
	 * doors, up to 1 where there are walls and no sky to see.
	 */
	lowIn?: number;
	/** How much torn cloud there is, 1 if nothing is said. */
	lid?: number;
	stars?: number;
	/** Below the horizon the sky again, upside down. */
	flip?: number;
	/** Light that gets round the full stop. */
	ring?: number;
	/** The colour of the air below the road, and how much. */
	deep?: number;
	deepness?: number;
	/** How much the mist lies in low places, 1 if nothing is said. */
	lie?: number;
	/** The window of a hall, and bars of light through its dust. */
	glow?: number;
	glowing?: number;
	beams?: number;
	beam?: number;
}

/**
 * The key light. Its shadow box follows the rider in whole texels, so shadows
 * stand still while the road moves.
 */
export class Sun {
	readonly light = new THREE.DirectionalLight(0xffe2bd, 2.6);
	readonly fill = new THREE.HemisphereLight(0xfff0d8, 0x2a221a, 1.15);
	private box = 34;
	/**
	 * Which way the light comes from: out of the bank, over the top of whatever
	 * stands before it. `stage/lamp.ts` turns it.
	 */
	readonly from = new THREE.Vector3(0.39, 0.74, -0.55);
	/**
	 * A lamp that throws shadows stands here and looks there, instead of a sun.
	 */
	lamp: {
		at: THREE.Vector3;
		to: THREE.Vector3;
		fov: number;
		far: number;
	} | null = null;
	private ortho: THREE.OrthographicCamera;
	private wide = new THREE.PerspectiveCamera(90, 1, 0.6, 160);
	constructor(size = 2048) {
		const s = this.light.shadow;
		this.light.castShadow = true;
		s.mapSize.set(size, size);
		Object.assign(s.camera, {
			left: -this.box,
			right: this.box,
			top: this.box * 0.72,
			bottom: -this.box * 0.72,
			near: 1,
			far: 130,
		});
		s.bias = -0.0007;
		s.normalBias = 0.05;
		s.radius = 1.4;
		s.camera.layers.enable(SHADOW_ONLY);
		this.ortho = s.camera;
		this.wide.layers.enable(SHADOW_ONLY);
	}
	add(scene: THREE.Scene) {
		scene.add(this.light, this.light.target, this.fill);
	}
	follow(x: number, y: number, z: number) {
		const sh = this.light.shadow as unknown as { camera: THREE.Camera };
		const l = this.lamp;
		if (l) {
			if (Math.abs(this.wide.fov - l.fov) > 0.01 || this.wide.far !== l.far) {
				this.wide.fov = l.fov;
				this.wide.far = l.far;
				this.wide.updateProjectionMatrix();
			}
			sh.camera = this.wide;
			this.light.position.copy(l.at);
			this.light.target.position.copy(l.to);
			this.light.updateMatrixWorld();
			this.light.target.updateMatrixWorld();
			return;
		}
		sh.camera = this.ortho;
		const texel = (2 * this.box) / this.light.shadow.mapSize.x;
		const s = (v: number) => Math.round(v / (texel * 8)) * texel * 8;
		const cx = s(x + 5);
		const cy = s(y);
		const cz = s(z - 6);
		this.light.target.position.set(cx, cy, cz);
		this.light.position.set(
			cx + this.from.x * 62,
			cy + this.from.y * 62,
			cz + this.from.z * 62,
		);
		this.light.updateMatrixWorld();
		this.light.target.updateMatrixWorld();
	}
}

const AIR_UNIFORMS = { uAir: { value: AIR_DATA }, uGrit: { value: GRIT } };
const NOISE2 = `
	float h2( vec2 p ) {
		p = fract( p * vec2( 0.1031, 0.1137 ) );
		p += dot( p, p.yx + 19.19 );
		return fract( p.x * p.y * 7.31 );
	}
	float g2( vec2 p ) {
		vec2 i = floor( p );
		vec2 f = fract( p );
		f = f * f * ( 3.0 - 2.0 * f );
		return mix( mix( h2( i ), h2( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h2( i + vec2( 0.0, 1.0 ) ), h2( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
	}
`;
/**
 * The end wall of the hall, further off than anything that is built: more
 * cases, a gallery, a vault that is lost in the dark, and one window as tall as
 * a mountain, in two leaves like an open book. It has no nearness, so it never
 * gets any closer, which is most of why it looks the size it does.
 */
const HALL = /* glsl */ `
	float cases( vec2 q, float w, float seed ) {
		float i = floor( q.x / w );
		float top = 0.06 + 0.24 * h2( vec2( i, seed ) );
		return step( q.y, top ) * step( 0.07, fract( q.x / w ) );
	}
	vec3 hall( vec3 r, vec3 mist ) {
		float az = atan( r.x, -r.z );
		float el = r.y / max( length( r.xz ), 0.001 );
		vec3 src = uAir_source.xyz;
		float ax = az - atan( src.x, -src.z );
		if ( ax > 3.1416 ) ax -= 6.2832;
		if ( ax < -3.1416 ) ax += 6.2832;
		float px = max( fwidth( el ), 0.0008 );
		float up = smoothstep( 0.02, 0.62, el );
		vec3 c = mix( mist, uTop, up );
		/* ribs of the vault, fading up */ float rib = abs( fract( az * 4.4 + 0.5 ) - 0.5 ) / 4.4;
		c *= 1.0 - 0.34 * smoothstep( 0.012 + px, 0.012, rib ) * smoothstep( 0.0, 0.12, el );
		/* two more depths of shelves, each a little nearer to the colour of the dust */ float a = cases( vec2( az + 9.0, el ), 0.155, 3.0 );
		float b = cases( vec2( az + 9.04, el * 0.72 ), 0.235, 8.0 );
		float rows = smoothstep( 0.0022 + px, 0.0022, abs( fract( el * 20.0 ) - 0.5 ) / 20.0 );
		c = mix( c, mix( mist, uTop, 0.24 + up * 0.5 ), a * 0.8 );
		c = mix( c, mix( mist, uTop, 0.42 + up * 0.4 ) * ( 1.0 - 0.10 * rows ), b * 0.8 );
		/* the window */ float s = abs( ax );
		float half1 = 0.128;
		float gut = 0.007;
		float top = 0.375 + 0.045 * sin( clamp( ( s - gut ) / ( half1 - gut ), 0.0, 1.0 ) * 2.6 + 0.35 );
		float in1 = smoothstep( half1 + px, half1 - px, s ) * smoothstep( gut - px, gut + px, s ) * smoothstep( top + px, top - px, el ) * smoothstep( -0.075 - px, -0.075 + px, el );
		float mx = abs( fract( ( s - gut ) / ( half1 - gut ) * 4.0 + 0.5 ) - 0.5 ) * ( half1 - gut ) / 4.0;
		float my = abs( fract( el * 21.0 + 0.5 ) - 0.5 ) / 21.0;
		float my2 = abs( fract( el * 5.25 + 0.5 ) - 0.5 ) / 5.25;
		float lead = max( max( smoothstep( 0.0011 + px, 0.0011, mx ), smoothstep( 0.0009 + px, 0.0009, my ) ), smoothstep( 0.0030 + px, 0.0030, my2 ) );
		vec2 cell = vec2( floor( ( s - gut ) / ( half1 - gut ) * 4.0 ) + sign( ax ) * 7.0, floor( el * 21.0 ) );
		float pane = h2( cell + 3.0 );
		float gone = step( 0.965, pane );
		vec3 light = mix( uAir_glow.rgb, vec3( 1.0 ), 0.35 + 0.4 * smoothstep( 0.0, 0.3, el ) ) * ( 0.90 + 0.10 * pane + 0.12 * gone );
		c = mix( c, light, in1 * ( 1.0 - 0.80 * lead ) );
		float frame = smoothstep( half1 + 0.016 + px, half1 + 0.016, s ) * smoothstep( top + 0.020 + px, top + 0.020, el ) * ( 1.0 - in1 ) * smoothstep( -0.09, -0.08, el );
		c = mix( c, mix( mist, uTop, 0.75 ), frame * 0.85 );
		return c;
	}
`;
/**
 * The mirror: a black lake under torn cloud, and what was drowned in it. A town
 * too far off to have windows; before it pylons that still carry their wires,
 * and spires; and near by, the lamps of a street that goes on below. Everything
 * in it is asked for by how high above the water it is, and below the line of
 * the water the same thing is asked for again, so nothing is there twice and
 * nothing is drawn but the sky.
 */
const LAKE = /* glsl */ `
	float lH( float n ) {
		return fract( fract( n * 0.61803 + 0.137 ) * ( fract( n * 0.31831 ) + 3.71 ) * 41.7 );
	}
	float lBar( float d, float w, float px ) {
		return smoothstep( w + px, w - px * 0.3, abs( d ) );
	}
	/** Roofs and blocks, a skyline: and gaps where it went down altogether. */ float lTown( float s, float y, float px ) {
		float a = 0.0;
		{
			float fk = 0.0;
			float w = 47.0;
			float q = s / w;
			float i = floor( q );
			float x = ( fract( q ) - 0.5 ) * w;
			float h = lH( i + 31.0 * fk );
			float big = smoothstep( 0.20, 0.75, lH( floor( i / 5.0 ) + 50.0 * fk ) );
			if ( big < 0.02 ) return 0.0;
			float half1 = w * ( 0.38 + 0.12 * lH( i + 5.0 ) );
			float top = 6.0 + ( 12.0 + 84.0 * h * h * h ) * big;
			float kind = lH( i + 77.0 );
			if ( kind < 0.3 ) top -= ( x / half1 ) * 9.0 * h * big;
			else if ( kind < 0.42 ) top += 26.0 * step( abs( x - half1 * 0.3 ), 1.6 ) * big;
			else if ( kind < 0.6 ) top += 9.0 * step( abs( x ), half1 * 0.55 ) * big;
			if ( y > top + px ) return 0.0;
			a = max( a, smoothstep( top + px, top - px, y ) * smoothstep( half1 + px, half1 - px, abs( x ) ) * smoothstep( 0.02, 0.2, big ) );
		}
		return a;
	}
	/** Every so often a pylon, and between them a spire or a tower with its floors open. */ float lMid( float s, float y, float px ) {
		float W = 168.0;
		float q = s / W;
		float i = floor( q );
		float x = ( fract( q ) - 0.5 ) * W;
		float a = 0.0;
		if ( abs( x ) < 36.0 ) {
			float Y = y + 26.0 * lH( i + 3.0 );
			float X = x - ( lH( i + 9.0 ) - 0.5 ) * 0.17 * Y;
			if ( abs( X ) < 26.0 && Y < 108.0 ) {
				float w = mix( 11.0, 1.3, smoothstep( 0.0, 1.0, min( Y / 74.0, 1.0 ) ) );
				a = lBar( abs( X ) - w, 0.55, px );
				a = max( a, lBar( X, 0.4, px ) * step( 66.0, Y ) );
				if ( abs( X ) < w && Y < 100.0 ) {
					float c = Y / ( w * 1.5 + 2.5 );
					float f = fract( c );
					a = max( a, max( lBar( X - w * ( 2.0 * f - 1.0 ), 0.34, px ), lBar( X + w * ( 2.0 * f - 1.0 ), 0.34, px ) ) );
				}
				for ( int k = 0; k < 3; k++ ) {
					float fk = float( k );
					float L = 21.0 - fk * 4.0;
					float d = Y - 70.0 - fk * 13.0;
					float in1 = step( abs( X ), L );
					a = max( a, in1 * max( lBar( d, 0.5, px ), lBar( d - 3.4 * ( 1.0 - abs( X ) / L ), 0.4, px ) ) );
					a = max( a, lBar( abs( X ) - L, 0.35, px ) * step( abs( d + 2.2 ), 2.2 ) );
				}
				a *= smoothstep( 104.0 + px, 104.0 - px, Y );
			}
		}
		/* the wires, from arm to arm */ {
			float u = fract( q + 0.5 );
			float j = floor( q + 0.5 );
			float line = 66.0 - 26.0 * mix( lH( j + 2.0 ), lH( j + 3.0 ), u ) - 112.0 * u * ( 1.0 - u );
			float d = min( abs( y - line ), abs( y - line - 13.0 ) );
			if ( d < 0.10 + px && lH( j + 60.0 ) > 0.22 ) a = max( a, lBar( d, 0.10, px * 0.85 ) * 0.8 );
		}
		/* between two of them */ {
			float z = fract( q + 0.5 ) - 0.5;
			float j = floor( q + 0.5 ) + 200.0;
			float kind = lH( j );
			float xx = z * W - ( lH( j + 4.0 ) - 0.5 ) * 60.0;
			float le = ( lH( j + 6.0 ) - 0.5 ) * 0.22;
			float yy = y + 14.0 * lH( j + 8.0 );
			xx -= le * yy;
			if ( abs( xx ) > 46.0 ) return a;
			if ( kind < 0.42 ) {
				float b = max( smoothstep( 9.0 + px, 9.0 - px, abs( xx ) ) * step( yy, 41.0 ), smoothstep( 10.5 + px, 10.5 - px, abs( xx ) + max( 0.0, yy - 40.0 ) * 0.235 ) * step( 40.0, yy ) );
				b *= 1.0 - step( abs( abs( xx ) - 3.6 ), 1.6 ) * step( 27.0, yy ) * step( yy, 36.0 - pow( abs( abs( xx ) - 3.6 ), 2.0 ) );
				b = max( b, max( lBar( xx, 0.45, px ) * step( abs( yy - 88.0 ), 6.0 ), lBar( yy - 90.0, 0.45, px ) * step( abs( xx ), 2.6 ) ) );
				b = max( b, smoothstep( 30.0 + px, 30.0 - px, abs( xx - 22.0 ) + max( 0.0, yy - 12.0 ) * 1.1 ) * step( yy, 28.0 ) * step( abs( xx - 24.0 ), 17.0 ) );
				a = max( a, b );
			}
			else if ( kind < 0.74 ) {
				float top = 52.0 + 34.0 * lH( j + 2.0 ) + 5.0 * floor( 3.0 * aN( vec2( xx * 0.17, j ) ) );
				float b = step( abs( xx ), 13.0 ) * step( yy, top );
				float fl = fract( yy / 7.0 );
				float hole = step( 0.24, fl ) * step( 0.18, fract( ( xx + 13.0 ) / 5.2 ) ) * step( 0.55, lH( floor( yy / 7.0 ) * 3.0 + floor( ( xx + 13.0 ) / 5.2 ) + j ) ) * smoothstep( 1.4, 0.7, px );
				a = max( a, b * ( 1.0 - hole ) );
			}
		}
		return a;
	}
	/** The lamps of a street, and what is left of its fences. */ float lNear( float s, float y, float px ) {
		float W = 31.0;
		float q = s / W;
		float i = floor( q );
		float x = ( fract( q ) - 0.5 ) * W;
		float a = 0.0;
		if ( lH( i + 11.0 ) > 0.42 ) {
			float sg = lH( i + 2.0 ) > 0.5 ? 1.0 : -1.0;
			float h = 8.5 + 5.5 * lH( i + 4.0 );
			float X = ( x - ( lH( i ) - 0.5 ) * 12.0 - ( lH( i + 7.0 ) - 0.5 ) * 0.30 * y ) * sg;
			a = lBar( X, 0.13, px ) * step( y, h );
			vec2 c = vec2( X - 1.3, y - h );
			a = max( a, lBar( length( c ) - 1.3, 0.11, px ) * step( 0.0, c.y ) );
			a = max( a, step( abs( X - 2.6 ), 0.55 ) * step( abs( y - h + 0.15 ), 0.28 ) );
		}
		float g = s / 1.9;
		float gi = floor( g );
		if ( y < 2.7 && aN( vec2( gi * 0.055, 21.0 ) ) > 0.62 ) {
			float t = 1.0 + 1.6 * lH( gi ) * lH( gi + 40.0 );
			a = max( a, lBar( ( fract( g ) - 0.5 ) * 1.9 - ( lH( gi + 8.0 ) - 0.5 ) * 0.5 * y, 0.09, px ) * step( y, t ) );
			a = max( a, lBar( y - 0.75 - 0.2 * lH( gi + 3.0 ), 0.05, px ) );
		}
		return a;
	}
	/** One row of them, D metres off: how much of it is here. */
#define ROW( D, MOST, PAINT, INK, FOOT, HOLD ) { float H = eyeH + el * D; if ( abs( H ) < MOST ) { float down = step( H, 0.0 ); float s = az * D + cameraPosition.x * sg + slip * D * smoothstep( 0.0, 0.12, - H / D ); H = abs( H ); float a = PAINT( s, H, px * D ); if ( a > 0.01 ) { vec3 t = mix( air, ink, INK ); /* the foot of it stands in the breath of the water */ t = mix( t, air, FOOT * exp( - H / ( D * 0.022 ) ) ); c = mix( c, t * ( 1.0 - 0.20 * down ), a * mix( 1.0, HOLD * smoothstep( 0.55, 0.12, - el ), down ) ); } } }
	/** r is the way the eye looks, before the water has turned it round. */
	void lake( inout vec3 c, vec3 r, vec3 mist ) {
		float el = r.y / max( length( r.xz ), 0.001 );
		float px = max( fwidth( el ), 0.0004 );
		if ( abs( el ) > 0.27 ) return;
		float sg = uAir[ 3 ].y > 0.35 ? -1.0 : 1.0;
		float az = atan( r.x * sg, - r.z * sg );
		float eyeH = max( 1.0, cameraPosition.y - uAir[ 29 ].x );
		vec3 ink = vec3( 0.085, 0.050, 0.088 );
		vec3 air = mist * 0.92;
		/* on the water it trembles sideways, a row at a time */ float slip = el < 0.0 ? ( aN( vec2( log( max( - el, 0.002 ) ) * 40.0, uTime * 0.35 + az * 2.0 ) ) - 0.5 ) * 0.026 : 0.0;
		ROW( 1050.0, 126.0, lTown, 0.30, 0.42, 0.55 ) ROW( 430.0, 106.0, lMid, 0.64, 0.42, 0.95 ) ROW( 105.0, 16.0, lNear, 0.90, 0.10, 0.95 )
	}
	/** Torn cloud, very high: long rags that all run one way, lit along their under side by what is low. */
	vec3 rags( vec3 c, vec3 r, vec3 mist, vec3 top, float deep ) {
		float up = smoothstep( 0.05, 0.20, r.y ) * smoothstep( 0.30, 0.18, deep );
		if ( up < 0.01 ) return c;
		vec2 q = vec2( r.x + r.z * 0.35, r.z - r.x * 0.35 ) / ( r.y + 0.11 );
		q.x += uTime * 0.010;
		vec2 w = q + ( aN( q * 0.9 + 3.0 ) - 0.5 ) * vec2( 0.26, -0.20 );
		float n = aN( w * vec2( 0.55, 2.1 ) ) * 0.56 + aN( w * vec2( 1.9, 5.6 ) + 8.0 ) * 0.29;
		if ( n < 0.27 ) return c;
		float fine = aN( w * vec2( 6.5, 15.0 ) ) * 0.15;
		n += fine;
		float e = 0.010;
		if ( n < 0.41 ) return c;
		float a = smoothstep( 0.50 - e, 0.50 + e, n );
		vec3 lit = mix( mist, vec3( 0.98, 0.72, 0.62 ) * ( 0.30 + 0.75 * dot( mist, vec3( 0.33 ) ) ), 0.65 );
		c = mix( c, top * 0.62, smoothstep( 0.42 - e, 0.42 + e, n ) * up * 0.34 );
		if ( a < 0.01 ) return c;
		c = mix( c, mix( lit, top, smoothstep( 0.1, 0.55, r.y ) * 0.55 ), a * up * 0.46 );
		c = mix( c, mix( top, lit, 0.30 ), smoothstep( 0.60 - e, 0.60 + e, n ) * up * 0.55 );
		if ( n < 0.60 ) {
			vec2 v = w + vec2( 0.03, 0.10 );
			float n2 = aN( v * vec2( 0.55, 2.1 ) ) * 0.56 + aN( v * vec2( 1.9, 5.6 ) + 8.0 ) * 0.29 + fine;
			c = mix( c, lit * 1.18, a * ( 1.0 - smoothstep( 0.50, 0.545, n2 ) ) * up * smoothstep( 0.6, 0.1, r.y ) * 0.6 );
		}
		return c;
	}
`;
/**
 * For whoever else wants to draw it, after `AIR_GLSL`: needs `uTop`, `uAir` and
 * `uGrit`.
 */
export const HALL_GLSL = `${NOISE2}${HALL}`;
export { AIR_UNIFORMS };

/**
 * The sky: drawn last, only where nothing else is. It meets the mist exactly at
 * the horizon.
 */
export class Dome {
	readonly mesh: THREE.Mesh;
	readonly uniforms = {
		uMist: { value: new THREE.Color() },
		uTop: { value: new THREE.Color() },
		uDisc: { value: 1 },
		uRoof: { value: 0 },
		uTime: { value: 0 },
		uLid: { value: 1 },
		uStars: { value: 0 },
		uFlip: { value: 0 },
		uRing: { value: 0 },
		uStop: { value: new THREE.Vector4(0, 0, -1, 0.2) },
		...AIR_UNIFORMS,
	};
	constructor() {
		const m = new THREE.ShaderMaterial({
			uniforms: this.uniforms,
			depthWrite: false,
			side: THREE.BackSide,
			toneMapped: false,
			vertexShader: `
				varying vec3 vRay;
				void main() {
					vRay = position;
					vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1.0 );
					gl_Position = p.xyww;
					gl_Position.z *= 0.99999;
				}
			`,
			fragmentShader: /* glsl */ `
				varying vec3 vRay;
				uniform vec3 uMist;
				uniform vec3 uTop;
				uniform float uDisc;
				uniform float uRoof;
				uniform float uTime;
				uniform float uLid;
				uniform float uStars;
				uniform float uFlip;
				uniform float uRing;
				uniform vec4 uStop;
				${MIST}${NOISE2}${HALL}${LAKE}
				void main() {
					vec3 r = normalize( vRay );
					float under = step( r.y, 0.0 ) * uFlip;
					float shiver = 0.0;
					vec3 eye = cameraPosition;
					if ( under > 0.5 ) {
						vec2 q = r.xz / max( -r.y, 0.004 );
						float f = smoothstep( 0.0, 0.10, -r.y );
						shiver = ( aN( q * vec2( 1.2, 5.0 ) + vec2( uTime * 0.05, 0.0 ) ) - 0.5 ) * f;
						r = normalize( vec3( r.x, -r.y + shiver * 0.03, r.z ) );
						eye.y = 2.0 * uAir[ 29 ].x - eye.y;
					}
					float h = clamp( r.y, 0.0, 1.0 );
					vec3 mist = mistColour( r, uMist, 1.0 );
					vec3 top = uTop * uAir[ 9 ].w * uAir[ 23 ].x;
					vec3 c = mix( mist, top, smoothstep( 0.0, 0.5, h ) );
					/* a lid of cloud in torn sheets, each cut out with a knife: a paler edge, a darker belly */
					vec2 q = vec2( r.x, r.z ) / ( r.y + 0.16 );
					q.x += uTime * 0.006;
					float n = uFlip > 0.0 ? 0.0 : /* the lake has cloud of its own */ aN( q * vec2( 1.1, 2.6 ) ) * 0.55 + aN( q * vec2( 2.7, 6.0 ) + 4.0 ) * 0.3 + aN( q * vec2( 7.0, 13.0 ) ) * 0.15;
					float up = smoothstep( 0.035, 0.16, r.y ) * ( 1.0 - uRoof ) * uLid;
					float w = 0.012;
					c = mix( c, mix( top, mist, 0.25 ) * 0.9, smoothstep( 0.44 - w, 0.44 + w, n ) * up * 0.6 );
					c = mix( c, mix( top, mist, 0.75 ), smoothstep( 0.56 - w, 0.56 + w, n ) * up * 0.55 );
					{
						float g = smoothstep( 0.55, 1.0, dot( r.xz, uAir[ 16 ].xy ) / max( length( r.xz ), 0.001 ) ) * uAir[ 16 ].w * exp( -h * 4.2 );
						if ( g * up > 0.02 && n > 0.42 && n < 0.62 ) {
							float n2 = aN( ( q + uAir[ 16 ].xy * 0.10 ) * vec2( 1.1, 2.6 ) ) * 0.55 + aN( ( q + uAir[ 16 ].xy * 0.10 ) * vec2( 2.7, 6.0 ) + 4.0 ) * 0.3 + aN( q * vec2( 7.0, 13.0 ) ) * 0.15;
							float edge = smoothstep( 0.44 - w, 0.44 + w, n ) * ( 1.0 - smoothstep( 0.44 - w, 0.44 + w, n2 - 0.035 ) );
							c = mix( c, uAir[ 17 ].rgb * uAir[ 9 ].w, min( 1.0, edge * up * g * 1.5 ) );
						}
					}
					if ( uFlip > 0.0 ) {
						c = rags( c, r, mist, top, - normalize( vRay ).y );
						lake( c, normalize( vRay ), mist );
					}
					if ( uStars > 0.0 ) {
						vec2 sq = vec2( atan( r.x, -r.z ) * 60.0, asin( r.y ) * 60.0 );
						vec2 i = floor( sq );
						float k = h2( i );
						vec2 o = vec2( h2( i + 7.0 ), h2( i + 19.0 ) ) * 0.7 + 0.15;
						float d = length( fract( sq ) - o );
						c += uStars * uAir[ 23 ].x * step( 0.80, k ) * smoothstep( 0.05 + 0.05 * k * k, 0.02, d ) * smoothstep( 0.10, 0.4, r.y ) * ( 0.35 + 0.65 * h2( i + 3.0 ) ) * vec3( 0.85, 0.9, 1.0 );
					}
					if ( uRing > 0.0 ) {
						vec4 K = uAir[ 31 ];
						float d = acos( clamp( dot( r, uStop.xyz ), -1.0, 1.0 ) ) - uStop.w;
						float an = atan( r.y - uStop.y, r.x - uStop.x );
						vec2 cs = vec2( cos( an ), sin( an ) );
						float ray = aN( cs * 5.0 + 9.0 + uTime * 0.02 ) * 0.5 + aN( cs * 14.0 + 3.0 - uTime * 0.03 ) * 0.5;
						float thin = exp( -max( d, 0.0 ) * 46.0 );
						float k = exp( -max( d, 0.0 ) * ( 16.0 - 9.0 * ray ) / ( 0.35 + K.w ) ) * min( 1.0, 0.18 + K.w );
						/* long tongues */ float to = smoothstep( 0.55, 0.62, aN( cs * 9.0 + 31.0 ) ) * exp( -max( d, 0.0 ) * 5.5 / ( 0.2 + K.w ) ) * K.w;
						c = mix( c, mix( K.rgb * 0.75, K.rgb, k ), uRing * min( 1.0, k * 0.92 + to * 0.6 ) );
						c = mix( c, mix( K.rgb, vec3( 1.0 ), 0.75 ), uRing * thin );
					}
					if ( uRoof > 0.0 ) c = mix( c, min( hall( r, mist ) * uAir[ 9 ].w + litAir( r, 150.0, 30.0 ) * smoothstep( 0.6, 0.0, h ), 1.0 ), uRoof );
					/* the bank is written twice and not three times: each costs a newcomer a twentieth of a second. Written once, in a loop, it costs everybody 0.6 ms a frame */ bool alone = under > 0.5 && uAir[ 29 ].y > 0.0;
					vec4 T = uAir[ 6 ];
					if ( alone ) T = vec4( mix( uAir[ 30 ].rgb, T.rgb, uAir[ 61 ].y ), uAir[ 30 ].w );
					/* while somebody stands in his light the water shows that light, and not another */ c = airOf( c, eye, r, 400.0, alone ? uAir[ 29 ].y : 1.0, T, alone );
					{
						/* the lake is black: far out it holds the whole sky, and close by one looks into it */ float dp = smoothstep( 0.0, 0.34, - normalize( vRay ).y );
						c = mix( c, c * mix( vec3( 0.86, 0.82, 0.88 ), vec3( 0.30, 0.25, 0.32 ), dp ) + shiver * 0.05, under );
						c += vec3( 0.10, 0.075, 0.07 ) * uFlip * exp( - abs( normalize( vRay ).y ) * 130.0 ) * uAir[ 23 ].y;
					}
					if ( under > 0.5 ) {
						/* from high up whoever stands there has water behind him, not sky: his light stands between him and the water */ vec3 r0 = normalize( vRay );
						float dw = ( cameraPosition.y - uAir[ 29 ].x ) / max( - r0.y, 0.004 );
						c = airOf( c, cameraPosition, r0, dw, max( uAir[ 61 ].y, 0.35 ), uAir[ 6 ], false );
					}
					float gr = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5;
					c += gr * 0.008;
					gl_FragColor = vec4( c, 1.0 );
				}
			`,
		});
		this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), m);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 5;
		this.mesh.name = "sky";
	}
}

/**
 * The air in front, in sheets that stand across the view one behind the other.
 * Each point of a sheet asks the shadow map whether the light gets there, so a
 * giant throws its shadow through the dust and not only on the ground. The dust
 * has layers that lie flat and drift. One draw; the nearer half of the sheets
 * is thin, so nobody in front of the light turns grey.
 */
const SHEETS = 2;
export class Sheets {
	readonly mesh: THREE.Mesh;
	readonly uniforms: Record<string, THREE.IUniform>;
	constructor(
		sun: THREE.DirectionalLight,
		readonly n = SHEETS,
	) {
		const g = new THREE.InstancedBufferGeometry();
		const q = new THREE.PlaneGeometry(2, 2);
		g.index = q.index;
		g.setAttribute("position", q.getAttribute("position"));
		g.setAttribute(
			"k",
			new THREE.InstancedBufferAttribute(
				Float32Array.from({ length: n }, (_, i) => (i + 0.5) / n),
				1,
			),
		);
		g.instanceCount = n;
		this.uniforms = {
			...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
			uAir: { value: AIR_DATA },
			uGrit: { value: GRIT },
			uSunAt: { value: sun.shadow.matrix },
			uHue: { value: new THREE.Color() },
			uK: { value: 0.5 },
			uNear: { value: 9 },
			uFar: { value: 60 },
			uFloor: { value: 0 },
			uMid: { value: 0.8 },
			uLens: { value: new THREE.Vector2(1, 1) },
		};
		const m = new THREE.ShaderMaterial({
			uniforms: this.uniforms,
			lights: true,
			transparent: true,
			depthWrite: false,
			toneMapped: false,
			blending: THREE.CustomBlending,
			blendSrc: THREE.OneFactor,
			blendDst: THREE.OneMinusSrcColorFactor,
			vertexShader:
				"attribute float k; uniform vec4 uAir[ " +
				SLOTS +
				`
					];
					uniform float uFloor;
					uniform float uNear;
					uniform float uFar;
					uniform vec2 uLens;
					varying vec3 vAt;
					varying float vK;
					void main() {
						float z = uNear * pow( uFar / uNear, k );
						vK = k;
						vec4 b = viewMatrix * vec4( uAir[ 0 ].xyz, 1.0 );
						float R = uAir[ 0 ].w;
						vec2 lim = uLens * z * 1.02;
						vec2 lo = max( vec2( b.x - 2.7 * R, b.y - max( R, uAir[ 0 ].y - uFloor + 2.0 ) ), -lim );
						vec2 hi = min( b.xy + vec2( 2.7, 2.1 ) * R, lim );
						hi = max( hi, lo );
						vec4 v = vec4( mix( lo, hi, position.xy * 0.5 + 0.5 ), -z, 1.0 );
						vAt = ( inverse( viewMatrix ) * v ).xyz;
						gl_Position = projectionMatrix * v;
					}
				`,
			fragmentShader: `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
				${AIR_GLSL}
				varying vec3 vAt;
				varying float vK;
				uniform mat4 uSunAt;
				uniform vec3 uHue;
				uniform float uK;
				uniform float uFloor;
				uniform float uMid;
				void main() {
					float lit = 1.0;
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
					DirectionalLightShadow s = directionalLightShadows[ 0 ];
					lit = getShadow( directionalShadowMap[ 0 ], s.shadowMapSize, s.shadowIntensity, s.shadowBias, 3.0, uSunAt * vec4( vAt, 1.0 ) );
#endif
					float t = uAir[ 14 ].w;
					float y = vAt.y - uFloor;
					vec2 p = vec2( vAt.x + vAt.z * 0.6, y );
					float lay = aN( vec2( p.x * 0.05 + t * 0.10, y * 0.55 + vK * 5.0 ) ) * 0.6 + aN( vec2( p.x * 0.16 - t * 0.14, y * 1.3 + vK * 11.0 ) ) * 0.4;
					float body = 0.25 + 1.2 * smoothstep( 0.40, 0.60, lay );
					vec2 o = vec2( ( vAt.z - uAir[ 0 ].z ) * uAir[ 3 ].x - ( vAt.x - uAir[ 0 ].x ) * uAir[ 3 ].y, vAt.y - uAir[ 0 ].y ) / ( uAir[ 0 ].w * vec2( 2.1, 1.7 ) );
					float high = max( 0.0, exp( -dot( o, o ) ) * 1.24 - 0.24 ) * exp( -max( y, 0.0 ) * 0.085 ) * smoothstep( -2.5, 1.5, y );
					float a = lit * body * high * uK * 12.0 / ${SHEETS}.0 * mix( 0.16, 1.0, smoothstep( uMid - 0.12, uMid + 0.02, vK ) );
					gl_FragColor = vec4( uHue * a, 1.0 );
				}
			`,
		});
		this.mesh = new THREE.Mesh(g, m);
		this.mesh.frustumCulled = false;
		this.mesh.receiveShadow = true;
		this.mesh.renderOrder = 6;
		this.mesh.name = "sheets of air";
	}
}
const QUAD = () => {
	const g = new THREE.PlaneGeometry(2, 2);
	return g;
};
/**
 * Soft dark patches where things touch the ground, all in one draw. With the
 * shadow map off they still seat everything.
 */
export class Contacts {
	readonly mesh: THREE.InstancedMesh;
	private free: number[] = [];
	private m = new THREE.Matrix4();
	private q = new THREE.Quaternion();
	private up = new THREE.Vector3(0, 1, 0);
	constructor(readonly max = 420) {
		const mat = new THREE.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			polygonOffset: true,
			polygonOffsetFactor: -2,
			polygonOffsetUnits: -2,
			toneMapped: false,
			uniforms: weight,
			vertexShader: `
				${GIVE} varying vec2 vUv;
				varying float vD;
				void main() {
					vUv = position.xz;
					vec4 wp = instanceMatrix * vec4( position, 1.0 );
					if ( instanceMatrix[3].y > -90.0 ) wp.y -= sunk( instanceMatrix[3].xz );
					vec4 p = viewMatrix * wp;
					vD = -p.z;
					gl_Position = projectionMatrix * p;
				}
			`,
			fragmentShader: `
				varying vec2 vUv;
				varying float vD;
				void main() {
					float d = length( vUv );
					float a = 1.0 - smoothstep( 0.0, 1.0, d );
					gl_FragColor = vec4( 0.03, 0.045, 0.07, a * a * 0.6 * smoothstep( 90.0, 40.0, vD ) );
				}
			`,
		});
		this.mesh = new THREE.InstancedMesh(QUAD().rotateX(-Math.PI / 2), mat, max);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 2;
		this.mesh.name = "contact shadows";
		for (let i = max - 1; i >= 0; i--) {
			this.free.push(i);
			this.put(i, 0, -99, 0, 0);
		}
	}
	take() {
		return this.free.pop() ?? -1;
	}
	give(i: number) {
		if (i >= 0) {
			this.put(i, 0, -99, 0, 0);
			this.free.push(i);
		}
	}
	put(
		i: number,
		x: number,
		y: number,
		z: number,
		r: number,
		deep = r,
		n?: THREE.Vector3,
	) {
		if (i < 0) {
			return;
		}
		this.q.setFromUnitVectors(this.up, n ?? this.up);
		this.m.compose(
			new THREE.Vector3(x, y + 0.04, z),
			this.q,
			new THREE.Vector3(r, 1, deep),
		);
		this.mesh.setMatrixAt(i, this.m);
		this.mesh.instanceMatrix.addUpdateRange(i * 16, 16);
		this.mesh.instanceMatrix.needsUpdate = true;
	}
}
/**
 * Glow without a bloom pass: soft cards that face the camera, all in one draw.
 */
export class Halos {
	readonly mesh: THREE.Mesh;
	private a: THREE.InstancedBufferAttribute;
	private b: THREE.InstancedBufferAttribute;
	private free: number[] = [];
	readonly uniforms = { uTime: { value: 0 } };
	constructor(readonly max = 160) {
		const g = new THREE.InstancedBufferGeometry();
		const q = QUAD();
		g.index = q.index;
		g.setAttribute("position", q.getAttribute("position"));
		this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
		this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
		g.setAttribute("spot", this.a);
		g.setAttribute("light", this.b);
		g.instanceCount = max;
		const mat = new THREE.ShaderMaterial({
			uniforms: this.uniforms,
			transparent: true,
			depthWrite: false,
			blending: THREE.CustomBlending,
			blendSrc: THREE.OneFactor,
			blendDst: THREE.OneMinusSrcColorFactor,
			toneMapped: false,
			vertexShader: `
				attribute vec4 spot;
				attribute vec4 light;
				uniform float uTime;
				varying vec2 vUv;
				varying vec3 vC;
				void main() {
					vUv = position.xy;
					float f = 0.92 + 0.08 * sin( uTime * ( 1.5 + light.w * 3.0 ) + light.w * 40.0 );
					vC = light.rgb * f;
					vec4 p = viewMatrix * vec4( spot.xyz, 1.0 );
					p.xyz *= 1.0 - 0.6 * spot.w / max( length( p.xyz ), 1.0 );
					p.xy += position.xy * spot.w * step( 0.001, dot( light.rgb, vec3( 1.0 ) ) );
					gl_Position = projectionMatrix * p;
					vec4 far = projectionMatrix * vec4( p.xyz * ( 1.0 + ( 1.0 + 0.6 * spot.w ) / max( length( p.xyz ), 1.0 ) ), 1.0 );
					/* a glow lies behind the letters it stands beside */ gl_Position.z = far.z / far.w * gl_Position.w;
				}
			`,
			fragmentShader: `
				varying vec2 vUv;
				varying vec3 vC;
				void main() {
					float d = length( vUv );
					if ( d > 1.0 ) discard;
					float a = 1.0 - d;
					gl_FragColor = vec4( vC * ( a * a * 0.55 + a * a * a * a * 0.45 ), 1.0 );
				}
			`,
		});
		this.mesh = new THREE.Mesh(g, mat);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 6;
		this.mesh.name = "halos";
		for (let i = max - 1; i >= 0; i--) {
			this.free.push(i);
		}
	}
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
		r: number,
		colour: number,
		power = 1,
	) {
		if (i < 0) {
			return;
		}
		const c = new THREE.Color().setHex(colour, THREE.LinearSRGBColorSpace);
		this.a.setXYZW(i, x, y, z, r);
		this.b.setXYZW(i, c.r * power, c.g * power, c.b * power, (i * 0.618) % 1);
		for (const t of [this.a, this.b]) {
			t.addUpdateRange(i * 4, 4);
			t.needsUpdate = true;
		}
	}
}

/**
 * A real bloom pass, for comparison and for the high level: takes the finished
 * picture, keeps the brightest parts, spreads them, adds them back. No float
 * target and no second scene pass, so it costs one copy of the screen and six
 * small draws.
 */
export class Bloom {
	private grab: THREE.FramebufferTexture | null = null;
	private a: THREE.WebGLRenderTarget[] = [];
	private quad: THREE.Mesh;
	private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
	private scene = new THREE.Scene();
	private size = new THREE.Vector2();
	private mat = (frag: string, add = false) =>
		new THREE.ShaderMaterial({
			uniforms: {
				t: { value: null },
				d: { value: new THREE.Vector2() },
				power: { value: 1 },
			},
			vertexShader: `
				varying vec2 vUv;
				void main() {
					vUv = position.xy * 0.5 + 0.5;
					gl_Position = vec4( position.xy, 0.0, 1.0 );
				}
			`,
			fragmentShader: `
				varying vec2 vUv;
				uniform sampler2D t;
				uniform vec2 d;
				uniform float power;
				void main() {
					${frag}
				}
			`,
			depthTest: false,
			depthWrite: false,
			toneMapped: false,
			transparent: add,
			blending: add ? THREE.AdditiveBlending : THREE.NoBlending,
		});
	private pick = this.mat(
		`
			vec3 c = vec3( 0.0 );
			for ( int i = 0; i < 4; i++ ) for ( int j = 0; j < 4; j++ ) {
				vec3 s = texture2D( t, vUv + ( vec2( float( i ), float( j ) ) - 1.5 ) * d ).rgb;
				c += s * smoothstep( 0.8, 1.0, dot( s, vec3( 0.3, 0.59, 0.11 ) ) );
			}
			gl_FragColor = vec4( c / 16.0, 1.0 );
		`,
	);
	private blur = this.mat(
		`
			vec3 c = texture2D( t, vUv ).rgb * 0.227;
			c += ( texture2D( t, vUv + d * 1.385 ).rgb + texture2D( t, vUv - d * 1.385 ).rgb ) * 0.316;
			c += ( texture2D( t, vUv + d * 3.231 ).rgb + texture2D( t, vUv - d * 3.231 ).rgb ) * 0.07;
			gl_FragColor = vec4( c, 1.0 );
		`,
	);
	private out = this.mat(
		"gl_FragColor = vec4( texture2D( t, vUv ).rgb * power, 1.0 );",
		true,
	);
	constructor(
		private r: THREE.WebGLRenderer,
		readonly power = 0.55,
	) {
		this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.pick);
		this.quad.frustumCulled = false;
		this.scene.add(this.quad);
	}
	private pass(
		m: THREE.ShaderMaterial,
		from: THREE.Texture,
		to: THREE.WebGLRenderTarget | null,
		dx: number,
		dy: number,
		power = 1,
	) {
		m.uniforms.t.value = from;
		m.uniforms.d.value.set(dx, dy);
		m.uniforms.power.value = power;
		this.quad.material = m;
		this.r.setRenderTarget(to);
		this.r.render(this.scene, this.cam);
	}
	draw() {
		const s = this.r.getDrawingBufferSize(new THREE.Vector2());
		if (!s.equals(this.size)) {
			this.size.copy(s);
			this.grab?.dispose();
			this.a.forEach((t) => t.dispose());
			this.grab = new THREE.FramebufferTexture(s.x, s.y);
			this.grab.minFilter = this.grab.magFilter = THREE.LinearFilter;
			this.a = [4, 4, 12, 12].map(
				(k) =>
					new THREE.WebGLRenderTarget(Math.ceil(s.x / k), Math.ceil(s.y / k), {
						depthBuffer: false,
					}),
			);
		}
		const auto = this.r.autoClear;
		this.r.autoClear = false;
		const [a, b, c, d] = this.a;
		this.r.copyFramebufferToTexture(this.grab as THREE.FramebufferTexture);
		this.pass(this.pick, this.grab as THREE.Texture, a, 1 / s.x, 1 / s.y);
		this.pass(this.blur, a.texture, b, 1 / a.width, 0);
		this.pass(this.blur, b.texture, a, 0, 1 / a.height);
		this.pass(this.blur, a.texture, c, 1 / c.width, 0);
		this.pass(this.blur, c.texture, d, 0, 1 / c.height);
		this.pass(this.out, a.texture, null, 0, 0, this.power * 0.6);
		this.pass(this.out, d.texture, null, 0, 0, this.power);
		this.r.setRenderTarget(null);
		this.r.autoClear = auto;
	}
	dispose() {
		this.grab?.dispose();
		for (const t of this.a) {
			t.dispose();
		}
		for (const m of [this.pick, this.blur, this.out]) {
			m.dispose();
		}
		this.quad.geometry.dispose();
	}
}
