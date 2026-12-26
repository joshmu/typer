// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What a word does to the shape of a thing. One kit for everybody: it reads the
 * body that was sculpted, standing as it stands, and makes from it a shell of
 * ice, plates of iron, a folded sheet, fire, and hanging water. Nobody has to
 * draw these again for the next character. What a body does with itself (lies
 * down, bows, opens its mouth) is its own business and is in its own file.
 * `heavy.ts` calls `stateUniforms` and `wearStates`, and that is all it knows.
 */

import * as THREE from "three";
import type { State } from "../../contract";
import { shaped } from "../road/shaped";
import { CELLS, cellMap } from "./cells";
import {
	clamp,
	M,
	type Part,
	type Puppet,
	type Sculpt,
	smooth,
} from "./sculpt";
import {
	birdKit,
	dripKit,
	fireKit,
	iceKit,
	ironKit,
	type Kit,
	Posed,
	paperKit,
	puffKit,
} from "./statekit";

/**
 * All 0 to 1, or to 2 when it was said twice or said of what is so by nature.
 */
export interface Weights {
	ice: number;
	burn: number;
	wet: number;
	dry: number;
	paper: number;
	iron: number;
	asleep: number;
	loud: number;
	kind: number;
	hungry: number;
	tiny: number;
	huge: number;
}
/**
 * How far this is from what it is by nature. `said`: the word was said of
 * something that is already so, and must still be heard.
 */
export function weigh(s: State, n: State, said?: keyof State): Weights {
	const u = (v: number) => clamp(v, 0, 2);
	const o = (k: keyof State, d: 1 | -1) =>
		said === k && Math.sign(s[k]) === d && s[k] === n[k] ? 1 : 0;
	return {
		ice: u(Math.min(0, n.heat) - s.heat + o("heat", -1)),
		burn: u(s.heat - Math.max(0, n.heat) + o("heat", 1)),
		wet: u(s.water - Math.max(0, n.water) + o("water", 1)),
		dry: u(Math.min(0, n.water) - s.water + o("water", -1)),
		paper: u(Math.min(0, n.body) - s.body + o("body", -1)),
		iron: u(s.body - Math.max(0, n.body) + o("body", 1)),
		asleep: u(Math.min(0, n.noise) - s.noise),
		loud: u(s.noise - Math.max(0, n.noise) + o("noise", 1)),
		kind: u(s.heart - Math.max(0, n.heart) + o("heart", 1)),
		hungry: u(Math.min(0, n.heart) - s.heart + o("heart", -1)),
		tiny: u(n.size - s.size + o("size", -1)),
		huge: u((s.size - n.size) / 2),
	};
}

// ---- the card
/** 1 draws everybody as a flat black shape: for looking at outlines. */
export const INK = { value: 0 };
/** 1 under `?calm`: nothing rattles or trembles. */
export const QUIET = { value: 0 };
/** The colour of the ground here, for the slabs that iron pushes up. */
export const EARTH = { value: new THREE.Color(0xc9b98e) };
export interface StateUniforms {
	/** ice, burning, wet, paper */
	uWear: { value: THREE.Vector4 };
	/** iron; how far hair stands up; how far it hangs; how much of it there is */
	uForm: { value: THREE.Vector4 };
	uNow: { value: number };
	/** How hot it is by nature, where it is hot. */
	uHot: { value: number };
	/** Lit windows, eyes, furnaces: how many of them, 0 to 1. */
	uLamp: { value: number };
	/** Birds down on it. */
	uKind: { value: number };
	/** Where breath, steam and smoke go, and how fast. */
	uJet: { value: THREE.Vector4 };
	/** How much of it, how wide, how it rises, how dark. */
	uPuff: { value: THREE.Vector4 };
}
export const stateUniforms = (): StateUniforms => ({
	uWear: { value: new THREE.Vector4() },
	uForm: { value: new THREE.Vector4(0, 0, 0, 1) },
	uNow: { value: 0 },
	uHot: { value: 0 },
	uLamp: { value: 1 },
	uKind: { value: 0 },
	uJet: { value: new THREE.Vector4(-1, 0.3, 0, 1) },
	uPuff: { value: new THREE.Vector4(1, 0.3, 0.3, 0) },
});

const DECL = `
	attribute vec4 grow;
	uniform vec4 uWear;
	uniform vec4 uForm;
	uniform float uNow;
	uniform vec4 uJet;
	uniform vec4 uPuff;
	uniform float uKind;
	varying vec4 vGrow;
`;
/** Before the bones: hair, crystals, plates. */
const SHAPE = /* glsl */ `
	/* what drips off by nature does not, once it is dry */ if ( uWear.z < -0.4 && surf.x > ${M.water}.0 - 0.5 && surf.x < ${M.water}.0 + 0.5 ) transformed = vec3( 0.0 );
	float gK = grow.x, gT = grow.y, gL = grow.z, gS = grow.w;
	vGrow = grow;
	if ( gK > 0.5 && gK < 2.5 ) {
		float fine = step( gK, 1.5 );
		vec3 at = transformed - flow * gT * gL;
		vec3 d = normalize( flow + normal * uForm.y * fine * ( 0.7 + 0.5 * gS ) );
		d = normalize( d + normal * max( 0.0, 0.09 - dot( d, normal ) ) );
		d = normalize( mix( d, vec3( flow.x * 0.16, -1.0, flow.z * 0.16 ), uForm.z * mix( 0.30, 0.96, fine ) * ( 0.75 + 0.25 * gS ) ) );
		float left = uForm.w * ( 1.0 - min( uWear.y, 1.0 ) * smoothstep( 0.15, 0.6, gS ) * mix( 0.62, 0.92, fine ) ) * ( 1.0 + 0.45 * uForm.z * fine ) * ( 1.0 - min( uForm.x, 1.0 ) );
		transformed = at + d * gT * gL * left;
		if ( uForm.x > 0.99 ) transformed = at - normal * 0.02;
	}
	else if ( gK > 2.5 && gK < 3.5 ) {
		float g = smoothstep( gS * 0.4, gS * 0.4 + 0.6, uWear.x );
		transformed -= flow * gT * gL * ( 1.0 - g );
	}
	else if ( gK > 3.5 && gK < 4.5 ) transformed -= normal * 0.22 * ( 1.0 - min( uWear.x, 1.0 ) );
	else if ( gK > 7.5 && gK < 8.5 ) {
		float g = clamp( ( uForm.x - gS * 0.45 ) / 0.55, 0.0, 1.0 );
		g = g * g;
		transformed += flow * ( 1.0 - g ) * gL;
	}
	else if ( gK > 10.5 ) {
		float g = clamp( ( uKind - gS * 0.55 ) / 0.45, 0.0, 1.0 );
		g = 1.0 - ( 1.0 - g ) * ( 1.0 - g );
		transformed += flow * ( 1.0 - g );
		transformed.y += 0.02 * gL + 0.012 * max( 0.0, sin( uNow * 5.0 + gS * 40.0 ) ) * step( 0.82, sin( uNow * 0.7 + gS * 50.0 ) );
	}
	else if ( gK > 8.5 && gK < 9.5 ) {
		float g = clamp( uWear.z, 0.0, 1.0 );
		transformed.xz = mix( vec2( gL, gT ), transformed.xz, 0.25 + 0.75 * g );
		transformed.y -= 0.2 * ( 1.0 - g );
	}
`;
/** After the bones, where down is down: fire, water, breath. */
const HANG = /* glsl */ `
	if ( gK > 4.5 && gK < 5.5 ) {
		float b = min( uWear.y, 1.3 );
		float ph = uNow * ( 0.95 + 0.5 * fract( gS * 7.0 ) ) + gS * 17.0;
		float c = fract( ph );
		float t = gT;
		float reach = mix( 0.62, 1.0, smoothstep( 0.0, 0.35, c ) );
		float hi = max( t - 0.62, 0.0 ) / 0.38;
		t = min( t, 0.62 ) + hi * ( reach - 0.62 );
		float y = t * 0.85 + hi * smoothstep( 0.25, 1.0, c ) * 0.75;
		float w = pow( max( 1.0 - gT, 0.0 ), 1.30 ) * ( 0.95 + 0.30 * sin( gT * 7.0 - uNow * 5.0 + gS * 20.0 ) ) * ( 1.0 - 0.75 * pow( 1.0 - min( gT / 0.14, 1.0 ), 2.0 ) );
		w *= 1.0 - 0.94 * smoothstep( 0.15, 0.7, c ) * exp( -pow( ( gT - 0.62 ) / 0.12, 2.0 ) );
		w *= 1.0 - step( 0.62, gT ) * smoothstep( 0.6, 1.0, c );
		w += step( 0.63, gT ) * 0.35 * sin( 3.1416 * hi ) * smoothstep( 0.1, 0.4, c ) * ( 1.0 - smoothstep( 0.6, 1.0, c ) );
		float L = gL * b * ( 0.85 + 0.3 * sin( ph * 2.1 ) );
		transformed += flow * w * gL * 0.112 * b + vec3( y * y * 0.50 + 0.17 * y * sin( uNow * 6.0 + gS * 9.0 - gT * 7.0 ), y, 0.10 * y * sin( uNow * 7.0 + gS * 70.0 - gT * 5.0 ) ) * L;
	}
	else if ( gK > 5.5 && gK < 6.5 ) {
		float w = clamp( uWear.z, 0.0, 1.0 );
		float down = max( transformed.y - 0.02, 0.03 );
		float c = fract( uNow * ( 0.35 + 0.3 * gS ) + gS * 13.0 );
		float L = min( gL, down ) * w * ( 0.72 + 0.28 * smoothstep( 0.0, 0.7, c ) );
		float R = 0.030 + 0.022 * fract( gS * 5.0 );
		if ( gT < 0.8 ) {
			float t = gT / 0.8;
			transformed += flow * R * w * ( 1.3 * exp( -t * 5.0 ) + 0.34 + 0.95 * exp( -pow( ( t - 0.88 ) / 0.10, 2.0 ) ) * step( t, 0.99 ) - 0.34 * step( 0.99, t ) );
			transformed.y -= t * L;
			transformed.x += 0.02 * t * sin( uNow * 2.0 + gS * 30.0 );
		}
		else {
			float t = ( gT - 0.8 ) / 0.2;
			float f = smoothstep( 0.7, 1.0, c );
			transformed += flow * R * 1.25 * w * sin( 3.1416 * t ) * step( 0.7, c );
			transformed.y -= min( L + f * f * ( down - L ) + ( t - 0.5 ) * R * 3.4, down );
		}
	}
	else if ( gK > 9.5 && gK < 10.5 ) {
		float ph = uNow * uJet.w;
		float t = gT;
		float am = min( uPuff.x, 1.0 );
		float a = t * 6.5 - ph * 4.0 + gS * 20.0;
		vec3 c = uJet.xyz * ( 1.25 * t ) + vec3( 0.55, 1.0, 0.0 ) * uPuff.z * t * t * 1.3;
		c.xz += vec2( sin( a ) + 0.45 * sin( a * 2.3 + gS * 9.0 ), cos( a * 0.9 + gS * 5.0 ) ) * uPuff.y * 1.15 * pow( t, 1.3 );
		float an = atan( flow.z, flow.x );
		float roll = t * 24.0 - ph * 15.0 + gS * 30.0;
		float lump = 1.0 + 0.34 * abs( sin( roll * 0.5 + 0.9 * sin( an + a ) ) ) + 0.30 * abs( sin( an * 1.5 + roll * 0.25 ) ) + 0.16 * sin( an * 5.0 - roll * 1.3 ) - 0.2;
		float R = gL * ( 0.30 + 2.5 * pow( t, 0.85 ) ) * smoothstep( 0.0, 0.03, t ) * ( 1.0 + 0.35 * uPuff.w );
		vec3 up = normalize( uJet.xyz + vec3( 0.0, uPuff.z * t, 0.0 ) + 0.0001 );
		vec3 sx = normalize( cross( up, vec3( 0.13, 0.2, 1.0 ) ) );
		vec3 sz = cross( sx, up );
		transformed += ( c + ( sx * flow.x + sz * flow.z ) * R * lump + up * R * 0.45 * cos( roll + 1.3 * sin( an + a ) ) ) * am;
	}
	else if ( gK > 6.5 && gK < 7.5 ) {
		float age = fract( uNow * uJet.w * ( 0.8 + 0.4 * gT ) + gS );
		vGrow.y = age;
		vec3 s = vec3( fract( gS * 17.3 ), fract( gS * 41.7 ), fract( gS * 73.1 ) ) - 0.5;
		float go = 1.0 - exp( -age * 2.4 );
		float lump = 0.82 + 0.20 * sin( flow.x * 3.1 + gS * 50.0 ) * sin( flow.y * 3.4 + gS * 20.0 ) + 0.13 * sin( flow.z * 5.0 + flow.x * 4.0 + gS * 9.0 );
		transformed += uJet.xyz * go + s * uPuff.y * go * 2.0 + vec3( 0.25, 1.0, 0.0 ) * uPuff.z * age * age + flow * vec3( 1.0, 1.0 + 0.7 * uPuff.w, 1.0 ) * lump * gL * min( uPuff.x, 1.0 ) * ( 0.22 + 1.1 * go ) * smoothstep( 0.0, 0.05, age ) * ( 1.0 - 0.12 * uPuff.w );
	}
`;
const FRAG = /* glsl */ `
	varying vec4 vGrow;
	uniform vec4 uWear;
	uniform vec4 uForm;
	uniform float uNow;
	uniform float uHot;
	uniform float uLamp;
	uniform vec4 uPuff;
	uniform float uInk;
	uniform vec3 uEarth;
	float gThin = 0.0;
	float gSpec = 0.0;
	float gTight = 0.9;
	float gBump = 0.0;
	bool gFlat = false;
	vec3 gGlow = vec3( 0.0 );
	float ridge( vec3 p ) {
		return 1.0 - abs( n3( p ) * 2.0 - 1.0 );
	}
	${CELLS}vec3 ember( float k ) {
		return mix( mix( vec3( 0.55, 0.03, 0.0 ), vec3( 1.9, 0.36, 0.03 ), smoothstep( 0.0, 0.55, k ) ), vec3( 2.6, 1.5, 0.55 ), smoothstep( 0.55, 1.0, k ) );
	}
	vec3 bumped( vec3 n, vec3 v, float h ) {
		vec3 sx = dFdx( v ), sy = dFdy( v );
		vec3 r1 = cross( sy, n ), r2 = cross( n, sx );
		float det = dot( sx, r1 );
		vec3 g = sign( det ) * ( dFdx( h ) * r1 + dFdy( h ) * r2 );
		return normalize( abs( det ) * n - g );
	}
`;
/**
 * What things are made of, after `heavy.ts` has coloured what it knows. `q` is
 * the place on it in world size, `far` the size of a point of the picture
 * there, `fine` 1 near by.
 */
const SHINE = /* glsl */ `gSpec = mt == ${M.lacquer}.0 ? 0.6 : mt == ${M.iron}.0 || mt == ${M.brass}.0 ? 0.35 : 0.0;`;
const STUFF = /* glsl */ `
	{
		float near = 1.0 - smoothstep( 0.004, 0.018, far );
		vec3 base = vHue;
		/* a group of points on the card pays for every way that any of them goes. So everybody who has cells looks for them together, in one place, each with a size of his own */
		vec2 c = vec2( 0.3, 0.5 ), c2 = c;
		float hs = 0.0;
		{
			vec3 cp = q, cq = q;
			float big = 0.0, small = 0.0;
			if ( mt == ${M.horn}.0 ) {
				hs = max( 15.0 / max( uSize, 1.0 ), 3.4 );
				cp *= hs;
				cq *= hs * 3.7;
				big = 1.0;
				small = step( 1.6, uSize ) * fine;
			}
			else if ( mt == ${M.rock}.0 ) {
				cp *= 1.7;
				big = 1.0;
			}
			else if ( mt == ${M.steel}.0 ) {
				cp *= 5.5;
				big = 1.0;
			}
			else if ( mt == ${M.mask}.0 ) {
				hs = 0.4 + 0.6 / max( uSize, 1.0 );
				cp = q * 2.3 * hs + n3( q * 1.4 ) * 0.7;
				cq *= 10.0 * hs;
				big = 1.0;
				small = fine;
			}
			if ( big > 0.0 ) c = cells( cp );
			if ( small > 0.0 ) c2 = cells( cq );
		}
		/* a jump to the one that is wanted, not twenty questions on the way there */ switch ( int( mt ) ) {
			case ${M.feather}: {
				vec3 f = normalize( vFlow );
				vec3 a = q - f * dot( q, f );
				float barb = sin( ( dot( q, f ) + length( a ) * 0.0 ) * 60.0 + n3( q * 6.0 ) * 5.0 ) * smoothstep( 0.09, 0.20, vGrow.z );
				float w = n3( q * 3.1 );
				float mess = n3( a * 22.0 );
				diffuseColor.rgb = base * ( 0.80 + 0.22 * w + 0.16 * ( mess - 0.5 ) ) * ( 1.0 - 0.16 * barb * near );
				diffuseColor.rgb *= 0.5 + 0.5 * open;
				gEdge = ( mess - 0.5 ) * 0.4 + ( w - 0.5 ) * 0.25;
				gBump = barb * 0.0012 * near;
				gThin = 0.16;
			}
			break;
			case ${M.horn}: {
				float g = n3( q * vec3( 9.0, 3.0, 9.0 ) * ( hs / 15.0 + 0.1 ) );
				float chip = smoothstep( 0.62, 0.7, n3( q * hs * 0.75 ) );
				float edge = smoothstep( 0.02, 0.16, c.x );
				diffuseColor.rgb = base * ( 0.62 + 0.5 * g ) * ( 0.62 + 0.38 * edge ) * ( 0.75 + 0.5 * c.y ) * ( 1.0 - 0.25 * fine * ( 1.0 - smoothstep( 0.02, 0.14, c2.x ) ) );
				diffuseColor.rgb = mix( diffuseColor.rgb, base * 1.7 + 0.02, chip * 0.30 );
				diffuseColor.rgb *= 0.4 + 0.6 * open;
				gBump = smoothstep( 0.0, 0.22, c.x ) * 0.105 / hs + 0.02 / hs * smoothstep( 0.0, 0.2, c2.x ) * fine;
				gSpec = 0.30;
				gTight = 0.86;
				gEdge = ( g - 0.5 ) * 0.25 + ( c.y - 0.5 ) * 0.2;
			}
			break;
			case ${M.cast}: {
				float peel = n3( q * 9.0 );
				float grit = n3( q * 34.0 );
				float pit = smoothstep( 0.70, 0.80, n3( q * 15.0 + 3.0 ) );
				float w = n3( q * 1.3 + 4.0 );
				diffuseColor.rgb = base * ( 0.62 + 0.45 * peel + 0.22 * ( grit - 0.5 ) * fine + 0.3 * w ) * ( 1.0 - 0.6 * pit * fine );
				float rust = smoothstep( 0.50, 0.66, n3( vec3( q.x * 7.0, q.y * 0.9, q.z * 7.0 ) + 8.0 ) * 0.55 + n3( q * 5.0 ) * 0.25 + w * 0.2 );
				diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.17, 0.062, 0.022 ) * ( 0.6 + peel ), rust * 0.62 );
				float soot = smoothstep( 1.15, 0.45, q.y / uSize + ( peel - 0.5 ) * 0.4 );
				diffuseColor.rgb *= 1.0 - 0.72 * soot;
				diffuseColor.rgb *= 0.35 + 0.65 * open;
				gBump = ( peel * 0.013 + grit * 0.004 * fine - pit * 0.014 );
				gEdge = ( peel - 0.5 ) * 0.34 + ( grit - 0.5 ) * 0.2 * fine;
				gSpec = 0.20 * ( 1.0 - rust ) * ( 1.0 - 0.6 * soot );
				gTight = 0.84;
				float hot = uHot * smoothstep( 0.80, 0.48, q.y / uSize + ( w - 0.5 ) * 0.30 + ( peel - 0.5 ) * 0.16 ) * smoothstep( 0.24, 0.52, q.y / uSize + ( w - 0.5 ) * 0.2 ) * smoothstep( 1.02, 0.55, length( q.xz ) / uSize );
				if ( hot > 0.0 ) {
					vec2 c = cells( q * 5.0 );
					gGlow += ember( hot * 0.62 ) * hot * ( 0.30 + 0.70 * smoothstep( 0.30, 0.0, c.x ) ) * 0.8;
				}
			}
			break;
			case ${M.steel}: {
				float s = n3( q * vec3( 60.0, 4.0, 60.0 ) );
				float w = n3( q * 2.0 );
				float r = smoothstep( 0.56, 0.72, n3( vec3( q.x * 6.0, q.y * 0.7, q.z * 6.0 ) ) * 0.45 + n3( q * 0.9 + 5.0 ) * 0.55 );
				diffuseColor.rgb = base * ( 0.78 + 0.20 * c.y + 0.22 * ( s - 0.5 ) * fine ) * ( 0.8 + 0.4 * w );
				diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.20, 0.075, 0.025 ) * ( 0.7 + 0.6 * s ), r * 0.55 );
				gBump = -smoothstep( 0.0, 0.5, c.x ) * 0.006;
				gSpec = 0.55 * ( 1.0 - r );
				gTight = 0.88;
				gGloss = 0.55;
				gEdge = ( w - 0.5 ) * 0.2;
			}
			break;
			case ${M.earth}: {
				float s = n3( vec3( q.x * 2.0, q.y * 13.0, q.z * 2.0 ) );
				float p = n3( q * 7.0 );
				vec3 top = uEarth * ( 0.72 + 0.4 * p );
				vec3 cut = uEarth * vec3( 0.50, 0.42, 0.34 ) * ( 0.55 + 0.7 * s );
				diffuseColor.rgb = mix( cut, top, open );
				diffuseColor.rgb *= 1.0 - 0.4 * smoothstep( 0.62, 0.7, n3( q * 16.0 ) ) * fine;
				gEdge = ( p - 0.5 ) * 0.6;
				gBump = p * 0.03;
			}
			break;
			case ${M.ice}: {
				if ( ! gl_FrontFacing ) discard;
				vec3 v = normalize( vViewPosition );
				float face = abs( dot( v, normalize( vNormal ) ) );
				vec3 look = q - inverseTransformDirection( v, viewMatrix ) * 0.22;
				float crack = smoothstep( 0.965, 0.995, ridge( look * vec3( 1.7, 1.1, 1.7 ) ) ) + 0.7 * smoothstep( 0.95, 0.99, ridge( q * 3.3 + 7.0 ) ) * fine;
				float bub = smoothstep( 0.80, 0.86, n3( look * 24.0 ) ) * fine;
				float frost = smoothstep( 0.34, 0.62, inverseTransformDirection( normalize( vNormal ), viewMatrix ).y * 0.62 + n3( q * 5.0 ) * 0.5 );
				float grain = n3( q * 70.0 );
				float deep = n3( look * 1.4 );
				diffuseColor.rgb = mix( vec3( 0.12, 0.30, 0.38 ), vec3( 0.36, 0.60, 0.68 ), deep ) * base * 1.25;
				diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.95, 1.0 ), clamp( crack * 0.85 + bub * 0.5 + frost * ( 0.55 + 0.45 * grain ), 0.0, 1.0 ) );
				diffuseColor.a = clamp( 0.30 + 0.62 * pow( 1.0 - face, 1.6 ) + 0.5 * crack + 0.6 * frost + 0.25 * bub, 0.0, 0.97 );
				gThin = 0.75;
				gSpec = 1.1;
				gTight = 0.92;
				gBump = n3( q * 4.0 ) * 0.02 + grain * frost * 0.003;
				gEdge = ( deep - 0.5 ) * 0.2;
			}
			break;
			case ${M.paper}: {
				vec2 p = vFlow.xy * uSize;
				float fib = n3( vec3( p * vec2( 26.0, 60.0 ), 1.0 ) );
				float tone = n3( vec3( p * 0.9, 3.0 ) );
				diffuseColor.rgb = base * ( 0.93 + 0.10 * tone + 0.05 * ( fib - 0.5 ) );
				/* it is a page out of the book: lines of print, too small to read, in paragraphs with a ragged end */ float row = p.y * 9.0;
				float ln = floor( row );
				float on = step( 0.36, fract( row ) ) * step( fract( row ), 0.74 );
				float word = step( 0.26, n3( vec3( p.x * 13.0, ln * 7.1, 0.0 ) ) );
				float ends = step( fract( p.x * 0.34 + 0.1 ), 0.62 + 0.30 * h31( vec3( ln, 2.0, 5.0 ) ) ) * step( 0.16, h31( vec3( floor( ln / 6.0 ), ln - 6.0 * floor( ln / 6.0 ) < 0.5 ? 0.0 : 1.0, 9.0 ) ) );
				vec2 cu = vec2( fract( p.x * 24.0 ), clamp( ( fract( row ) - 0.36 ) / 0.38, 0.0, 1.0 ) );
				float ch = h31( vec3( floor( p.x * 24.0 ), ln, 3.0 ) );
				float stem = step( abs( cu.x - ( ch > 0.5 ? 0.22 : 0.68 ) ), 0.10 ) * step( cu.y, ch > 0.62 || ch < 0.2 ? 1.0 : 0.66 );
				float bowl = step( abs( length( ( cu - vec2( 0.45, 0.33 ) ) * vec2( 1.0, 1.05 ) ) - 0.27 ), 0.085 ) * step( ch, 0.86 ) * ( fract( ch * 9.0 ) > 0.4 ? 1.0 : step( 0.3, cu.y ) );
				float bar = step( abs( cu.y - 0.36 ), 0.07 ) * step( 0.7, fract( ch * 5.0 ) ) * step( 0.15, cu.x ) * step( cu.x, 0.75 );
				float glyph = mix( 0.42, max( stem, max( bowl, bar ) ), near );
				diffuseColor.rgb *= 1.0 - 0.72 * on * word * ends * glyph * ( 1.0 - smoothstep( 0.02, 0.06, far ) );
				float rim = 1.0 - open;
				diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.97, 0.96, 0.92 ), smoothstep( 0.80, 0.86, rim + ( fib - 0.5 ) * 0.3 ) );
				diffuseColor.rgb *= 0.90;
				gThin = 0.46;
				gEdge = ( tone - 0.5 ) * 0.1;
				gBump = fib * 0.0012 * near;
			}
			break;
			case ${M.flame}: {
				float e = 1.0 - abs( dot( normalize( vViewPosition ), normalize( vNormal ) ) );
				vec3 w = q * 1.0;
				float lick = n3( vec3( w.x * 2.2, w.y * 1.0 - uNow * 3.2, w.z * 2.2 ) ) * 0.65 + n3( vec3( w.x * 6.0, w.y * 2.4 - uNow * 6.0, w.z * 6.0 ) ) * 0.35;
				float k = 0.87 - vGrow.y * 0.84 + 0.80 * ( lick - 0.5 ) - 0.10 * e - 0.55 * smoothstep( 0.20, 0.02, vGrow.y );
				if ( vGrow.x > 4.5 && vGrow.x < 5.5 ) {
					/* fire has no skin: it is torn from its tip down and at both sides, in streaks that run up, or it is a bulb */ /* measured round the tongue and along it, so that a tall one is torn as finely as a small one */ vec3 fw = vec3( vFlow.x * 1.5, vGrow.y * 4.2 - uNow * 1.9, vFlow.z * 1.5 ) + vGrow.w * 19.0;
					float tear = n3( fw ) * 0.66 + n3( fw * vec3( 2.7, 2.1, 2.7 ) ) * 0.34;
					float gone = 0.20 + 0.30 * vGrow.y + 0.62 * e + 0.22 * smoothstep( 0.20, 0.0, vGrow.y );
					if ( tear < gone ) discard;
					k = 0.10 + ( tear - gone ) * 1.75 - 0.06 * vGrow.y;
				}
				diffuseColor.rgb = vec3( 0.0 );
				gGlow += k > 1.04 ? vec3( 3.0, 2.9, 2.5 ) : k > 0.66 ? vec3( 2.8, 2.45, 1.10 ) : k > 0.34 ? vec3( 2.5, 1.75, 0.30 ) : k > 0.12 ? vec3( 1.30, 0.72, 0.07 ) : vec3( 0.16, 0.07, 0.02 );
			}
			break;
			case ${M.water}: {
				diffuseColor.rgb = base * ( 0.75 + 0.35 * n3( q * 3.0 ) );
				gThin = 0.5;
				gSpec = 1.3;
				gTight = 0.90;
				gGloss = 1.0;
				if ( vGrow.x > 8.5 ) {
					/* the pool: a dark thing with the ground in it, that shows the sky only where it is stirred. Lit like the rest it is snow */ float d = length( q.xz * vec2( 0.8, 1.0 ) );
					float w = n3( q * 2.0 );
					float rip = sin( d * 9.0 - uNow * 5.0 + w * 3.0 );
					float sheet = smoothstep( 0.52, 0.60, n3( vec3( q.x * 0.55, 1.0, q.z * 2.2 ) + vec3( uNow * 0.05, 0.0, 0.0 ) ) * 0.8 + rip * 0.06 + w * 0.12 );
					diffuseColor.rgb = mix( vec3( 0.018, 0.027, 0.032 ), vec3( 0.045, 0.066, 0.078 ), w );
					diffuseColor.a = 0.86;
					gBump = rip * 0.010;
					gEdge = rip * 0.12;
					gThin = 0.0;
					gSpec = 0.9;
					gTight = 0.95;
					gGloss = 0.2 + 1.1 * sheet;
					gPlane = 0.12;
					open = 0.12;
				}
			}
			break;
			case ${M.smoke}: {
				gFlat = vGrow.x > 9.5;
				vec3 sf = vGrow.x > 9.5 ? vec3( vFlow.xz * 0.8, vGrow.y * 7.0 - uNow * 1.1 ) : vFlow;
				float bite = n3( sf * 2.6 + vGrow.w * 30.0 ) * 0.62 + n3( sf * 6.0 + vGrow.w * 11.0 ) * 0.38;
				if ( bite < smoothstep( 0.12 - 0.3 * uPuff.w, 1.0 - 0.18 * uPuff.w, vGrow.y ) * 0.98 + ( 1.0 - min( uPuff.x * 2.5, 1.0 ) ) * 0.5 - 0.05 ) discard;
				diffuseColor.rgb = mix( vec3( 0.52, 0.55, 0.57 ) * ( 0.75 + 0.5 * bite ), mix( vec3( 0.022, 0.020, 0.021 ), vec3( 0.15, 0.145, 0.15 ), smoothstep( 0.1, 0.9, vGrow.y ) ), uPuff.w );
				gGlow += ember( 0.35 ) * uPuff.w * smoothstep( 0.22, 0.02, vGrow.y ) * 0.7;
				gThin = 0.45;
				gEdge = ( bite - 0.5 ) * 0.7;
			}
			break;
			case ${M.rock}: {
				float w = n3( q * 0.9 + 2.0 );
				float bed = q.y * 5.0 + 0.9 * n3( q * 0.7 ) + 0.35 * n3( q * 3.0 );
				float layer = h31( vec3( floor( bed ), 3.0, 7.0 ) );
				float seam = smoothstep( 0.16, 0.02, abs( fract( bed ) - 0.5 ) * 2.0 - 0.0 );
				float p = n3( q * 8.0 );
				float crack = smoothstep( 0.045, 0.01, c.x );
				diffuseColor.rgb = base * ( 0.62 + 0.42 * layer + 0.3 * w ) * ( 0.8 + 0.35 * p ) * ( 1.0 - 0.55 * crack ) * ( 1.0 - 0.35 * seam * fine );
				float up = inverseTransformDirection( normalize( vNormal ), viewMatrix ).y * ( gl_FrontFacing ? 1.0 : -1.0 );
				float lich = smoothstep( 0.60, 0.68, n3( q * 2.3 + 11.0 ) * 0.6 + n3( q * 9.0 ) * 0.4 );
				diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.20, 0.21, 0.15 ) * ( 0.7 + 0.6 * p ), lich * 0.65 );
				float ms = smoothstep( 0.35, 0.55, up * 0.75 + ( w - 0.5 ) * 0.8 + ( p - 0.5 ) * 0.35 );
				diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.055, 0.075, 0.030 ) * ( 0.6 + 0.9 * n3( q * 21.0 ) ), ms );
				diffuseColor.rgb *= 0.35 + 0.65 * open;
				gBump = ( layer * 0.02 + p * 0.012 - crack * 0.02 ) * ( 1.0 - ms ) + ms * n3( q * 17.0 ) * 0.02;
				gEdge = ( p - 0.5 ) * 0.5;
			}
			break;
			case ${M.wood}: {
				vec3 f = normalize( vFlow );
				vec3 a = q - f * dot( q, f ) * 0.94;
				float g = n3( a * 13.0 );
				float g2 = n3( a * 44.0 + 3.0 );
				float split = smoothstep( 0.80, 0.88, n3( a * 8.0 + 9.0 ) );
				float w = n3( q * 1.6 );
				diffuseColor.rgb = base * ( 0.60 + 0.42 * g + 0.20 * ( g2 - 0.5 ) * fine + 0.35 * w ) * ( 1.0 - 0.7 * split );
				diffuseColor.rgb *= 0.35 + 0.65 * open;
				gBump = g * 0.010 - split * 0.016;
				gEdge = ( g - 0.5 ) * 0.4;
			}
			break;
			case ${M.tile}: {
				float w = n3( q * 2.1 );
				float p = n3( q * 11.0 );
				float ageing = smoothstep( 0.62, 0.70, n3( vec3( q.x * 4.0, q.y * 1.1, q.z * 4.0 ) ) * 0.6 + n3( q * 7.0 ) * 0.4 );
				diffuseColor.rgb = base * ( 0.70 + 0.45 * w + 0.2 * p );
				diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.16, 0.17, 0.155 ), ageing * 0.45 );
				diffuseColor.rgb *= 0.35 + 0.65 * open;
				/* where one round tile ends on the next: drawn along the slope, the steps themselves are folded flat */ float seam = fract( ( dot( q, vFlow ) - q.y ) * 8.0 );
				float joint = 0.8 * smoothstep( 0.90, 0.92, seam ) * smoothstep( 0.75, 0.9, open ) * fine;
				diffuseColor.rgb *= 1.0 - 0.9 * joint;
				gGloss = 0.34 * ( 1.0 - ageing ) * ( 1.0 - joint );
				gSpec = 0.45 * ( 1.0 - ageing ) * ( 1.0 - joint );
				gTight = 0.86;
				gBump = p * 0.004;
				gEdge = ( p - 0.5 ) * 0.3;
			}
			break;
			case ${M.lamp}: {
				float on = smoothstep( vGrow.w - 0.10, vGrow.w + 0.02, uLamp ) * ( 1.0 - min( uWear.x, 1.0 ) * 0.75 ) * ( 1.0 - min( uWear.y, 1.0 ) * 0.0 );
				float dirt = n3( q * 6.0 ) * 0.5 + n3( q * 23.0 ) * 0.5;
				float flick = 0.94 + 0.06 * sin( uNow * 3.0 + vGrow.w * 40.0 ) * sin( uNow * 7.3 + vGrow.w * 9.0 );
				diffuseColor.rgb = base * 0.05;
				gGlow += base * on * flick * ( 0.62 + 0.55 * dirt ) * 1.35 * open;
			}
			break;
			case ${M.mossy}: {
				float peel = n3( q * 6.0 );
				float grit = n3( q * 26.0 );
				float w = n3( q * 1.1 + 4.0 );
				float flake = smoothstep( 0.52, 0.56, n3( q * 1.7 + 6.0 ) * 0.55 + peel * 0.30 + grit * 0.15 );
				vec3 rust = mix( vec3( 0.115, 0.040, 0.017 ), vec3( 0.21, 0.085, 0.028 ), peel ) * ( 0.65 + 0.6 * grit );
				diffuseColor.rgb = mix( base * ( 0.78 + 0.35 * w + 0.12 * ( grit - 0.5 ) ), rust, flake );
				float lip = smoothstep( 0.505, 0.52, n3( q * 1.7 + 6.0 ) * 0.55 + peel * 0.30 + grit * 0.15 ) * ( 1.0 - flake );
				diffuseColor.rgb += base * lip * 0.7;
				float run = smoothstep( 0.60, 0.72, n3( vec3( q.x * 6.0, q.y * 0.55, q.z * 6.0 ) + 3.0 ) );
				diffuseColor.rgb *= 1.0 - 0.5 * run;
				float up = inverseTransformDirection( normalize( vNormal ), viewMatrix ).y * ( gl_FrontFacing ? 1.0 : -1.0 );
				float ms = smoothstep( 0.42, 0.56, up * 0.62 + ( w - 0.5 ) * 0.75 + ( peel - 0.5 ) * 0.45 + 0.05 );
				float mt2 = n3( q * 19.0 );
				diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.030, 0.048, 0.016 ), vec3( 0.105, 0.135, 0.040 ), mt2 ), ms );
				diffuseColor.rgb *= 0.35 + 0.65 * open;
				gSpec = 0.25 * ( 1.0 - flake ) * ( 1.0 - ms );
				gTight = 0.85;
				gBump = ( 1.0 - ms ) * ( flake * -0.010 + grit * 0.005 * fine ) + ms * ( 0.02 + mt2 * 0.022 );
				gEdge = ( peel - 0.5 ) * 0.4;
			}
			break;
			case ${M.ember}: {
				float w = n3( q * 2.0 - vec3( 0.0, uNow * 0.35, 0.0 ) );
				float k = clamp( uHot, 0.0, 1.6 );
				diffuseColor.rgb = vec3( 0.02, 0.012, 0.01 ) + base * 0.0;
				gGlow += ember( clamp( ( 0.22 + 0.55 * w ) * k * open, 0.0, 1.0 ) ) * min( k, 1.0 ) * open * ( 0.55 + 0.6 * w );
			}
			break;
			case ${M.wing}: {
				float w = n3( q * 1.7 );
				float p = n3( q * 6.0 );
				vec3 f = normalize( vFlow );
				vec3 a = q - f * dot( q, f ) * 0.9;
				float vein = smoothstep( 0.09, 0.02, abs( n3( a * 2.6 + p * 0.25 ) - 0.5 ) );
				float wr = n3( a * 9.0 );
				diffuseColor.rgb = base * ( 0.66 + 0.4 * w + 0.25 * wr );
				diffuseColor.rgb = mix( diffuseColor.rgb, base * 0.45, vein * 0.6 );
				diffuseColor.rgb *= 0.4 + 0.6 * open;
				gThin = 0.50;
				gBump = wr * 0.012 + vein * 0.012;
				gEdge = ( wr - 0.5 ) * 0.4;
			}
			break;
			case ${M.gel}: {
				if ( ! gl_FrontFacing ) discard;
				vec3 v = normalize( vViewPosition );
				float face = abs( dot( v, normalize( vNormal ) ) );
				if ( vGrow.w > 0.5 ) {
					/* the kind that has a thick middle of its own colour behind it: where you look straight in there is nothing to draw, and what hangs there is black and near; where you look along it, it is dark. Leaving the middle out is most of what it used to cost */ float e = 1.0 - face, ir = min( uForm.x, 1.0 );
					if ( e < 0.28 && ir < 0.01 && uWear.x < 0.01 ) discard;
					float slow = n3( q / uSize * 3.2 + vec3( 0.0, uNow * 0.22, uNow * 0.07 ) );
					float ring = smoothstep( 0.36, 0.62, e + ( slow - 0.5 ) * 0.14 ), clear = smoothstep( 0.28, 0.42, e );
					diffuseColor.rgb = base * mix( 1.0, 0.22, ring );
					diffuseColor.a = mix( ( 0.34 + 0.60 * ring ) * clear, 1.0, ir );
					gGlow += base * 0.22 * ( 1.0 - ring ) * clear * ( 1.0 - ir );
					gThin = 0.5 * ( 1.0 - ir );
					gSpec = 1.1 * ( 1.0 - ring ) * clear;
					gTight = 0.955;
					gGloss = 0.14 * clear + 0.5 * ir;
					gPlane = 0.0;
					gBump = slow * 0.030;
					break;
				}
				vec3 look = q - inverseTransformDirection( v, viewMatrix ) * 0.16 * uSize;
				vec3 l = look / uSize;
				float mur = n3( l * 5.0 + vec3( 0.0, -uNow * 0.10, uNow * 0.05 ) );
				float mote = smoothstep( 0.80, 0.86, n3( l * 24.0 + vec3( 0.0, -uNow * 0.5, 0.0 ) ) );
				float skinv = n3( q / uSize * 6.0 + vec3( 0.0, uNow * 0.5, 0.0 ) );
				float rim = pow( 1.0 - face, 1.7 );
				vec3 d = l - vec3( -0.06, 0.98, 0.10 );
				float lamp = exp( -dot( d, d ) * 5.5 ) * uLamp * ( 0.92 + 0.08 * sin( uNow * 6.0 ) );
				diffuseColor.rgb = base * ( 0.45 + 0.8 * mur ) + mote * vec3( 0.10, 0.13, 0.07 );
				diffuseColor.a = clamp( 0.46 + 0.50 * rim + 0.20 * mur + 0.30 * mote + 0.12 * lamp, 0.0, 0.97 );
				gGlow += base * ( 0.60 * rim + 0.10 * mur ) + vec3( 0.95, 0.42, 0.09 ) * lamp * ( 0.30 + 0.6 * mur );
				gThin = 0.85;
				gSpec = 1.8;
				gTight = 0.90;
				gGloss = 0.8;
				gBump = skinv * 0.020;
				gEdge = ( mur - 0.5 ) * 0.2;
			}
			break;
			case ${M.flood}: {
				vec3 f = normalize( vFlow );
				float along = dot( q, f );
				vec3 a = q - f * along;
				float ice = min( uWear.x, 1.0 ), run = uNow * 1.7 * ( 1.0 - ice );
				float face = abs( dot( normalize( vViewPosition ), normalize( vNormal ) ) );
				float rim = pow( 1.0 - face, 2.0 );
				float cord = n3( a * 1.9 + f * ( along - run ) * 0.22 );
				float vein = n3( a * 5.5 + f * ( along - run * 1.5 ) * 0.42 + 7.0 );
				float lace = n3( a * 9.0 + f * ( along - run * 1.2 ) * 3.0 );
				float white = smoothstep( 0.0, 0.10, vGrow.y * 0.95 + cord * 0.42 + vein * 0.52 + lace * 0.34 - 1.0 + 0.08 * rim );
				diffuseColor.rgb = base * ( 0.45 + 0.75 * cord + 0.35 * vein );
				diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.46, 0.56, 0.56 ) * ( 0.34 + 0.55 * lace + 0.55 * vein ), white );
				diffuseColor.a = clamp( 0.50 + 0.42 * rim + 0.22 * ( cord - 0.4 ) + 0.9 * white, 0.0, 0.98 );
				gGlow += base * 0.30 * rim + vec3( 1.0, 0.44, 0.10 ) * vGrow.z * uLamp * smoothstep( 0.45, 0.75, cord ) * 0.30 * ( 1.0 - white );
				gThin = 0.80;
				gSpec = 1.2;
				gTight = 0.91;
				gGloss = 0.80 * ( 1.0 - white ) * smoothstep( 0.42, 0.60, vein * 0.6 + lace * 0.4 );
				gBump = cord * 0.075 + vein * ( 0.026 - 0.016 * white ) + white * 0.03 * lace;
				gEdge = ( vein - 0.5 ) * 0.3;
			}
			break;
			case ${M.hide}: {
				float w = n3( q * 0.34 + 3.0 ), p = n3( q * 1.7 ), g = n3( q * 7.5 );
				float fold = abs( n3( vec3( q.x * 0.42, q.y * 1.5, q.z * 1.5 ) + p * 0.35 ) - 0.5 );
				float cut = smoothstep( 0.055, 0.008, fold );
				float crust = smoothstep( 0.60, 0.70, w * 0.62 + g * 0.42 );
				diffuseColor.rgb = base * ( 0.48 + 0.55 * p + 0.35 * ( g - 0.4 ) ) * ( 1.0 - 0.70 * cut );
				diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.20, 0.205, 0.17 ) * ( 0.45 + 0.9 * g ), crust * 0.75 );
				diffuseColor.rgb *= 0.30 + 0.70 * open;
				gBump = ( p * 0.05 + g * 0.018 * fine - cut * 0.05 + crust * 0.03 * g );
				gSpec = 0.55 * ( 1.0 - crust );
				gTight = 0.88;
				gGloss = 0.22 * ( 1.0 - crust ) * smoothstep( 0.45, 0.6, p );
				gEdge = ( w - 0.5 ) * 0.5 + ( p - 0.5 ) * 0.30;
			}
			break;
			case ${M.eye}: {
				/* no white to it and no round black in the middle: a pond with something at the bottom. The colour lies deeper than the skin of it, so it moves when you do */ vec2 e = vFlow.xy;
				float r = length( e ), a = atan( e.y, e.x );
				vec3 v = normalize( vViewPosition ), nv = normalize( vNormal );
				vec2 d = e * ( 0.80 + 0.10 * r );
				float cloud = n3( vec3( d * 2.1, 3.0 + uNow * 0.03 ) ) * 0.6 + n3( vec3( d * 6.0, 7.0 ) ) * 0.4;
				float fib = n3( vec3( cos( a ) * 9.0, sin( a ) * 9.0, r * 2.2 ) );
				/* a slot, lying on its side, with blunt ends and a frayed edge */ float px = e.x / 0.60, py = ( e.y + 0.05 * e.x * e.x + 0.022 * ( fib - 0.5 ) ) / ( 0.150 * uLamp );
				px *= px;
				py *= py;
				float slot = smoothstep( 1.12, 0.90, px * px * px + py * py ), halo = smoothstep( 3.6, 0.9, px * px * 0.7 + py * 0.55 );
				vec3 c0 = mix( vec3( 0.006, 0.009, 0.010 ), vec3( 0.062, 0.072, 0.060 ), smoothstep( 0.30, 0.72, cloud * 0.8 + fib * 0.25 ) * ( 1.0 - 0.75 * smoothstep( 0.45, 1.05, r ) ) );
				c0 += vec3( 0.050, 0.052, 0.034 ) * halo * ( 0.5 + 0.7 * fib );
				c0 *= 1.0 - 0.99 * slot;
				diffuseColor.rgb = c0 * 0.6;
				gGlow += c0 * 0.85 * ( 1.0 - 0.6 * min( uForm.x, 1.0 ) ) * ( 1.0 + 1.1 * min( uWear.y, 1.0 ) );
				/* what is reflected in it is the light of the word, as a low sky, and the edge of the lid stands dark in that */ float up = e.y + 0.10 * ( cloud - 0.5 ) - 0.12 * e.x * e.x;
				float hor = smoothstep( 0.24, 0.29, up ) * ( 1.0 - smoothstep( 0.36, 0.62, up ) ) * smoothstep( 0.95, 0.5, abs( e.x ) );
				gGlow += ( uAir[ 13 ].rgb * 0.16 + vec3( 0.012 ) ) * hor * ( 1.0 - 0.6 * slot );
				gSpec = 0.0;
				gGloss = 0.12;
				gPlane = 0.0;
			}
			break;
			case ${M.mask}: {
				float hair = smoothstep( 0.020, 0.004, c.x ) * smoothstep( 0.35, 0.6, n3( q * 0.8 + 2.0 ) );
				float craze = smoothstep( 0.05, 0.0, c2.x ) * fine;
				float w = n3( q * 1.6 );
				float g = n3( q * vec3( 6.0, 22.0, 22.0 ) );
				float gone = smoothstep( 0.655, 0.670, n3( q * 1.35 + 5.0 ) * 0.60 + n3( q * 4.6 ) * 0.26 + c.y * 0.14 + ( 1.0 - open ) * 0.05 );
				vec3 wood = vec3( 0.058, 0.049, 0.038 ) * ( 0.55 + 0.9 * g );
				diffuseColor.rgb = base * ( 0.80 + 0.24 * w ) * ( 1.0 - 0.75 * hair ) * ( 1.0 - 0.30 * craze );
				float soot = smoothstep( 0.60, 0.8, n3( vec3( q.x * 4.0, q.y * 0.8, q.z * 4.0 ) ) );
				diffuseColor.rgb *= 1.0 - 0.40 * soot;
				diffuseColor.rgb = mix( diffuseColor.rgb, wood, gone );
				diffuseColor.rgb *= 0.16 + 0.84 * open;
				float dance = 0.92 + 0.08 * sin( uNow * 5.0 ) * sin( uNow * 2.3 );
				/* the candles are under it */ float under = 0.45 + 0.55 * smoothstep( 0.45, -0.5, inverseTransformDirection( normalize( vNormal ), viewMatrix ).y );
				gGlow += diffuseColor.rgb * vec3( 1.0, 0.66, 0.36 ) * 0.34 * under * dance * open * ( 1.0 - min( uWear.x + abs( uWear.z ) + uWear.y + uForm.x, 1.0 ) );
				gBump = -gone * 0.012 - hair * 0.006 + g * gone * 0.008;
				gSpec = 0.35 * ( 1.0 - gone );
				gTight = 0.88;
				gEdge = ( w - 0.5 ) * 0.2;
			}
			break;
			case ${M.leaf}: {
				float w = n3( q * 3.0 );
				diffuseColor.rgb = base * ( 0.6 + 0.8 * w ) * ( 0.45 + 0.55 * open );
				gThin = 0.35;
				gEdge = ( w - 0.5 ) * 0.5;
			}
			break;
			default: {
				${SHINE}
			}
		}
		if ( vGrow.x < 2.5 && ( mt != ${M.paper}.0 || uWear.w < 0.5 ) ) {
			/* what is paper by nature gets wet and burns like anybody */
			float ir = min( uForm.x, 1.0 );
			if ( ir > 0.0 && mt != ${M.bone}.0 ) {
				diffuseColor.rgb = mix( diffuseColor.rgb, ( mt == ${M.mask}.0 ? vec3( 0.13, 0.14, 0.15 ) * ( 0.10 + 0.90 * open * open ) : vec3( 0.045, 0.05, 0.056 ) ) * ( 0.6 + 0.8 * n3( q * 6.0 ) ), ir * 0.9 );
				gSpec = max( gSpec, 0.3 * ir );
				if ( mt == ${M.flood}.0 ) {
					/* water that has been cast: nothing is seen through it, and where it ran it is beaten */ float b = n3( q * vec3( 2.0, 3.4, 2.0 ) );
					diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.050, 0.058, 0.066 ) * ( 0.55 + 0.9 * b ), ir );
					diffuseColor.a = mix( diffuseColor.a, 1.0, ir );
					gThin *= 1.0 - ir;
					gGlow *= 1.0 - ir;
					gGloss = mix( gGloss, 0.75, ir );
					gBump += b * 0.05 * ir;
				}
				if ( mt == ${M.mask}.0 ) gGloss = max( gGloss, 0.5 * ir );
			}
			float wt = min( uWear.z, 1.0 );
			if ( wt > 0.0 ) {
				float run = n3( vec3( q.x * 11.0, q.y * 0.9 + uNow * 0.9, q.z * 11.0 ) );
				float bead = smoothstep( 0.72, 0.80, n3( q * vec3( 17.0, 11.0, 17.0 ) + vec3( 0.0, uNow * 0.35, 0.0 ) ) );
				diffuseColor.rgb *= 1.0 - 0.55 * wt;
				gSpec = max( gSpec, wt * ( 0.75 + 0.9 * bead ) );
				gTight = 0.90;
				gGloss = max( gGloss, wt * ( 0.35 + 0.65 * smoothstep( 0.55, 0.66, run ) ) );
				gBump += ( run * 0.010 + bead * 0.012 ) * wt;
				if ( mt == ${M.fur}.0 ) {
					vec3 fl = normalize( vFlow );
					vec3 al = q - fl * dot( q, fl ) * 0.9;
					float st = n3( al * 15.0 );
					gBump += st * 0.030 * wt * fine;
					diffuseColor.rgb *= 0.55 + 0.9 * mix( 0.5, st, fine );
				}
			}
			/* dry: the other end of the same number. All of it is the colour of dust, and it has split like the bottom of a pond */
			float dr = clamp( -uWear.z, 0.0, 1.0 );
			if ( dr > 0.0 && mt != ${M.lamp}.0 && mt != ${M.eye}.0 && mt != ${M.flood}.0 ) {
				vec2 c = cells( q * vec3( 2.7, 3.4, 2.7 ) / max( uSize, 0.3 ) );
				float n = n3( q * 2.2 / max( uSize, 0.3 ) );
				float gap = smoothstep( 0.115, 0.045, c.x ) * ( vGrow.x < 0.5 ? 1.0 : 0.0 );
				float lit = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) );
				vec3 dust = vec3( 0.86, 0.70, 0.47 ) * ( 0.42 + 0.45 * c.y + 0.35 * n ) * ( 0.80 + 0.65 * min( lit, 0.6 ) );
				diffuseColor.rgb = mix( diffuseColor.rgb, dust, dr * 0.80 );
				diffuseColor.rgb *= 1.0 - 0.93 * gap * dr;
				if ( mt == ${M.gel}.0 ) diffuseColor.a = mix( diffuseColor.a, 1.0, 0.85 * dr );
				gSpec *= 1.0 - dr;
				gGloss *= 1.0 - dr;
				gThin *= 1.0 - 0.8 * dr;
				gBump += ( smoothstep( 0.0, 0.16, c.x ) * 0.030 + n * 0.006 ) * dr;
			}
			float ic = min( uWear.x, 1.0 );
			if ( ic > 0.0 ) {
				float up = inverseTransformDirection( normalize( vNormal ), viewMatrix ).y * ( gl_FrontFacing ? 1.0 : -1.0 );
				bool vast = vGrow.z > 8.5;
				float fr = n3( q * ( vast ? 0.9 : 5.0 ) );
				float rime = smoothstep( 0.42, 0.58, up * ( vast ? 0.62 : 0.42 ) + fr * 0.62 + ( vast ? 0.05 : 0.16 * n3( q * 19.0 ) ) );
				diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.55, 0.85, 1.0 ) + vec3( 0.01, 0.03, 0.045 ), ic );
				diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.55, 0.70, 0.78 ) * ( 0.65 + 0.6 * fr ), rime * ic * ( mt == ${M.lamp}.0 ? 0.3 : 0.85 ) );
				gSpec = max( gSpec, 0.7 * ic );
				gGloss = max( gGloss, 0.55 * ic * ( 1.0 - rime ) );
			}
			float bn = min( uWear.y, 1.0 );
			if ( bn > 0.0 && vGrow.z > 8.5 ) {
				/* somebody as large as that is black in front of his own fire, not cracked all over */ if ( mt != ${M.eye}.0 ) {
					diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.010, 0.009, 0.009 ), bn * 0.86 );
					gBump *= 1.0 - 0.5 * bn;
					gPlane *= 1.0 - 0.55 * bn;
					gSpec *= 1.0 - bn;
					gGloss *= 1.0 - bn;
				}
			}
			else if ( bn > 0.0 ) {
				vec2 c = cells( q * vec3( 3.4, 2.2, 3.4 ) );
				float n = n3( q * 1.6 + vec3( 0.0, -uNow * 0.12, 0.0 ) );
				float e = n3( q * 1.15 + 3.0 ) * 0.52 + n3( q * 5.0 ) * 0.33 + n3( q * 14.0 ) * 0.15;
				float cut = bn * 0.34;
				if ( vGrow.x > 0.5 && e < cut + 0.05 ) discard;
				if ( mt != ${M.iron}.0 && mt != ${M.brass}.0 && mt != ${M.cast}.0 && vGrow.x < 0.5 && e < cut ) discard;
				float ash = smoothstep( 0.60, 0.8, n3( q * 3.0 + 9.0 ) );
				float gr = n3( q * vec3( 30.0, 9.0, 30.0 ) );
				vec3 coal = vec3( 0.026, 0.024, 0.024 ) * ( 0.5 + 1.5 * c.y ) * ( 0.6 + 0.8 * gr ) + vec3( 0.20, 0.195, 0.19 ) * ash * ( 0.25 + 0.5 * gr ) * 0.6;
				gBump += gr * 0.006 * bn;
				diffuseColor.rgb = mix( diffuseColor.rgb, coal, bn * 0.96 );
				float pulse = 0.75 + 0.25 * sin( uNow * 2.2 + n * 9.0 );
				float vein = smoothstep( 0.055, 0.006, c.x ) * smoothstep( 0.40, 0.70, n );
				float lip = smoothstep( cut + 0.022, cut + 0.003, e ) * step( cut - 0.001, e );
				gGlow += ( ember( 0.15 + 0.6 * n ) * vein * pulse * 0.55 + ember( 0.45 ) * lip * 0.8 ) * bn;
				gBump += smoothstep( 0.0, 0.2, c.x ) * 0.02 * bn;
				gSpec *= 1.0 - bn;
				gGloss *= 1.0 - bn;
			}
		}
		gBump *= 1.0 - smoothstep( 0.012, 0.045, far );
	}
`;
/**
 * Whoever wears the long shader and hides all that is behind him is drawn
 * quickest without blending. For the card that is another shader, half a second
 * of it, though the picture is the same. So until it is there (`Early.solid`)
 * he is blended like the rest.
 */
export const solid = { on: false };
/**
 * Everything the states need of the one material. Called last, on whatever
 * `heavy.ts` has made of the shader.
 */
export function wearStates(
	s: {
		vertexShader: string;
		fragmentShader: string;
		uniforms: Record<string, unknown>;
	},
	plain = false,
) {
	s.uniforms.uInk = INK;
	s.uniforms.uEarth = EARTH;
	shapeStates(s, plain);
	const need = (from: string, a: string, b: string) => {
		if (!from.includes(a)) {
			throw new Error(`states: the material has no ${a}`);
		}
		return from.replace(a, b);
	};
	if (!plain) {
		s.uniforms.uCells = { value: cellMap() };
	}
	let f = s.fragmentShader;
	f = need(
		f,
		"float gGloss = 0.0;",
		`
			float gGloss = 0.0;
			${plain ? "float gThin = 0.0; float gSpec = 0.0; float gTight = 0.9; uniform float uInk;" : FRAG}`,
	);
	f = need(f, "#include <alphamap_fragment>", plain ? SHINE : STUFF);
	if (!plain) {
		f = need(
			f,
			"#include <normal_fragment_maps>",
			"if ( gFlat ) { normal = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) ); if ( dot( normal, vViewPosition ) < 0.0 ) normal = -normal; } if ( gBump != 0.0 ) normal = bumped( normal, -vViewPosition, gBump );",
		);
	}
	// light also comes through thin things from behind, and off hard ones,
	// whichever light it is and wherever it hangs
	f = need(
		f,
		"#include <lights_lambert_pars_fragment>",
		THREE.ShaderChunk.lights_lambert_pars_fragment.replace(
			"reflectedLight.directDiffuse += irradiance",
			`
				if ( gThin > 0.0 ) {
					float through = dot( -geometryNormal, directLight.direction );
					irradiance = max( irradiance, gThin * smoothstep( -0.55, 0.45, through ) * directLight.color );
				}
				if ( gSpec > 0.0 ) {
					vec3 hv = normalize( directLight.direction + geometryViewDir );
					float sp = smoothstep( gTight, gTight + 0.05, dot( hv, geometryNormal ) + gEdge * 0.05 );
					reflectedLight.directDiffuse += directLight.color * sp * gSpec * 0.22;
				}
				reflectedLight.directDiffuse += irradiance`,
		),
	);
	f = need(
		f,
		"vec3 totalEmissiveRadiance = emissive;",
		"vec3 totalEmissiveRadiance = emissive;",
	);
	if (!plain) {
		f = need(
			f,
			"#include <opaque_fragment>",
			"outgoingLight += gGlow;\n#include <opaque_fragment>",
		);
	}
	f = need(
		f,
		"#include <dithering_fragment>",
		"if ( uInk > 0.5 ) gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );",
	);
	s.fragmentShader = f;
}
function shapeStates(s: { vertexShader: string }, plain = false) {
	s.vertexShader = s.vertexShader
		.replace("#include <common>", `#include <common>\n${DECL}`)
		.replace(
			"#include <skinning_vertex>",
			`${SHAPE}\n#include <skinning_vertex>\n${plain ? "" : HANG}`,
		);
}
/** The same shape in its own shadow. */
/**
 * The hill lies under the road: it counts as further off than it is, so that
 * its tail does not swing across what is to be read. Both times it is drawn, or
 * the second finds the first in front of it and stays black.
 */
export const OFF = `
	if ( uShow > 1.1 && uShow < 1.5 ) {
		vec4 off = projectionMatrix * vec4( mvPosition.xyz * ( 1.0 + 5.0 / max( length( mvPosition.xyz ), 1.0 ) ), 1.0 );
		gl_Position.z = off.z / off.w * gl_Position.w;
	}
`;
export function shadowOf(u: object, first = false) {
	const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
	m.customProgramCacheKey = () => (first ? "heavy-first" : "heavy-shadow");
	/*
	 * three writes 0.5 here for whoever has edges smoothed by coverage, which
	 * would be another shader
	 */
	Object.defineProperty(m, "alphaTest", { get: () => 0, set: () => {} });
	m.onBeforeCompile = (s) => {
		Object.assign(s.uniforms, u);
		s.vertexShader = s.vertexShader.replace(
			"#include <common>",
			"#include <common>\nattribute vec3 flow; attribute vec2 surf;",
		);
		if (first) {
			s.vertexShader = s.vertexShader
				.replace("#include <common>", "#include <common>\nuniform float uShow;")
				.replace(
					"#include <project_vertex>",
					`#include <project_vertex>\n${OFF}`,
				);
		}
		shapeStates(s);
	};
	return m;
}

// ---- what one body wears
/**
 * What the kit has to be told about a body, because its numbers don't say. All
 * in its own measure, standing at rest.
 */
export interface Nature {
	noun: string;
	/** Its own way of being paper, for somebody whom folding makes a lump of. */
	sheets?: (src: Posed) => Kit;
	/** What lies on top of it when it is folded. */
	laid?: (s: Sculpt) => void;
	/** How many faces it has as armour, and as folded paper. */
	plates?: number;
	folds?: number;
	/**
	 * How fine the skin is that both are cut from: more for thin things held away
	 * from the body.
	 */
	grain?: number;
	state: State;
	/** Has its own way of being dry, and is not to be given the usual one. */
	drains?: boolean;
	/** Kilograms as it stands. */
	kg: number;
	/**
	 * Joints that swing one from another, from the root out: how stiff, and how
	 * soon it is still.
	 */
	chains: { name: string; joints: string[]; stiff: number; damp: number }[];
	/**
	 * What it stands on: the joint, the middle of the sole, half its length and
	 * width.
	 */
	soles: {
		bone: string;
		at: readonly [number, number, number];
		half: [number, number];
	}[];
	/** Where its breath comes out, and which way. */
	mouth: {
		bone: string;
		at: [number, number, number];
		dir: [number, number, number];
	};
	/** Eyes, to be cut out of the paper: x, y, radius. */
	eyes?: [number, number, number][];
	/**
	 * Wheels, to be cut out of the paper: x, y, outer and inner radius, how many
	 * spokes.
	 */
	spokes?: [number, number, number, number, number][];
	/** Hot at rest: a kettle has a fire in it. */
	hot?: number;
	/** Hair stood up at rest. */
	raise?: number;
	/**
	 * Joints that are not plated when the rest is: hoops, handles, a face. They
	 * go dark and are iron as they are.
	 */
	bare?: string[];
	/**
	 * Frozen, where a skin of ice as thick as a hand would make a lump of it:
	 * `bare` leaves the skin off, and it is rime and shards. Which way they burst
	 * (`wind`), how close together (`gap`), how long at least and at most, both
	 * in its own heights, from where on it, and how much of its feet is locked in
	 * (`mound`, 1 by itself).
	 */
	ice?: {
		bare?: boolean;
		wind?: readonly [number, number, number];
		gap?: number;
		long?: readonly [number, number];
		from?: (
			x: number,
			y: number,
			z: number,
			nx: number,
			ny: number,
			nz: number,
		) => boolean;
		mound?: number;
		drops?: number;
	};
	/**
	 * How far it goes on below the ground, for what stands in a hole: it is paper
	 * down there too, and there is no puddle and no broken turf round it.
	 */
	deep?: number;
	/**
	 * For somebody who is very much longer than he is high: how large the flames
	 * are beside what they would be, how many, and from where on him they may
	 * come.
	 */
	fire?: {
		scale?: number;
		many?: number;
		from?: (x: number, y: number, z: number) => boolean;
	};
	/**
	 * Which way the bands of iron run along a joint, how many, and of how many
	 * sides, where its own shape would mislead.
	 */
	cased?: Record<
		string,
		{ along: [number, number, number]; bands?: number; sides?: number }
	>;
}
interface Kits {
	ice: Kit;
	iron: Kit;
	paper: Kit;
	fire: Kit;
	drip: Kit;
	smoke: Kit;
	voice: Kit;
	birds: Kit;
	ms: Record<string, number>;
}
const made = new Map<string, Kits>();
/** Everything that can come off a body, in every state: for the physics. */
export const partsOf = (
	noun: string,
	body: THREE.BufferGeometry,
): Record<string, Part[]> => {
	const k = made.get(noun);
	return {
		body: body.userData.parts ?? [],
		ice: k?.ice.parts ?? [],
		iron: k?.iron.parts ?? [],
		paper: k?.paper.parts ?? [],
	};
};
export const kitCost = (noun: string) => {
	const k = made.get(noun);
	return (
		k && {
			ms: k.ms,
			tris: Object.fromEntries(
				(
					[
						"ice",
						"iron",
						"paper",
						"fire",
						"drip",
						"smoke",
						"voice",
						"birds",
					] as const
				).map((n) => [n, k[n].tris]),
			),
		}
	);
};

const damp = (a: number, b: number, r: number, dt: number) =>
	Math.abs(a - b) < 0.002 ? b : a + (b - a) * (1 - Math.exp(-r * dt));
const BUF = new THREE.Vector2();
type Named =
	"gel" | "birds" | "ice" | "iron" | "fire" | "drip" | "smoke" | "voice";
export class Wear {
	readonly w: Weights;
	private want: Weights;
	private now = 0;
	private over: keyof State | undefined;
	private last: State;
	private flesh: THREE.BufferGeometry;
	/**
	 * The same points in fewer faces: from a long way off, and behind ice, fire
	 * or iron.
	 */
	private far: THREE.BufferGeometry | null = null;
	/** How high it stands in the picture, in points of it. */
	private high = 1e9;
	private small = false;
	private smoke!: StateUniforms;
	private voice!: StateUniforms;
	private mats: THREE.Material[] = [];
	private shook = 9;
	private gelled: THREE.BufferGeometry | null = null;
	private first!: THREE.SkinnedMesh;
	/** What its iron is drawn with. */
	private plate!: THREE.Material;
	/**
	 * With nothing on it, and with something: the short way of drawing it and the
	 * long.
	 */
	private bare?: THREE.Material;
	private worn?: THREE.Material;
	private kindly = 0;
	private tall = 1;
	/** Hair, on top of what the state says: 1 stands up, below 0 lies flat. */
	raise = 0;
	/** How hard it is breathing out just now. */
	breath = 0;
	/** Told when plates have shut and it has come down on the ground. */
	landed: () => void = () => {};
	private plated = false;
	private base = 1;
	readonly extra = {} as Record<Named, THREE.SkinnedMesh>;
	private kits!: Kits;
	private size: { uSize: { value: number } }[] = [];
	constructor(
		private p: Puppet,
		private u: StateUniforms & object,
		readonly nature: Nature,
		private material: (u: object, plain?: boolean) => THREE.Material,
		private fresh: () => StateUniforms & { uSize: { value: number } },
	) {
		this.flesh = p.mesh.geometry;
		this.last = { ...nature.state };
		this.want = weigh(nature.state, nature.state);
		this.w = { ...this.want };
	}
	/**
	 * Last thing in a body's constructor. `stand` sets its joints for the weights
	 * in `w`, at once: ice is made for the way it stands when it is frozen, and
	 * so on.
	 */
	make(stand: () => void) {
		const { p, u, nature } = this;
		let k = made.get(nature.noun);
		if (!k) {
			const ms: Record<string, number> = {};
			const as = (n?: keyof Weights) => {
				for (const q of Object.keys(this.w) as (keyof Weights)[]) {
					this.w[q] = q === n ? 1 : 0;
				}
				stand();
				return new Posed(p, this.flesh, nature);
			};
			const t = (
				n: string,
				pose: keyof Weights | undefined,
				f: (p: Posed) => Kit,
			): Kit => {
				const a = performance.now();
				const geo = shaped(`${nature.noun}: ${n}`, () => {
					const q = f(as(pose));
					q.geo.userData = { parts: q.parts, tris: q.tris };
					return q.geo;
				});
				ms[n] = +(performance.now() - a).toFixed(1);
				return { geo, parts: geo.userData.parts, tris: geo.userData.tris };
			};
			k = {
				ice: t("ice", "ice", iceKit),
				iron: t("iron", "iron", ironKit),
				paper: t("paper", "paper", paperKit),
				fire: t("fire", "burn", fireKit),
				drip: t("drip", "wet", dripKit),
				smoke: t("smoke", "burn", (q) => puffKit(q, "top")),
				voice: t("voice", "loud", (q) => puffKit(q, "mouth")),
				birds: t("birds", "kind", birdKit),
				ms,
			};
			for (const q of Object.keys(this.w) as (keyof Weights)[]) {
				this.w[q] = 0;
			}
			stand();
			made.set(nature.noun, k);
		} else {
			stand();
		}
		this.base = p.mesh.scale.y || 1;
		this.kits = k;
		const { material, fresh } = this;
		const add = (n: Named, m: THREE.Material, shadow: boolean) => {
			const o = new THREE.SkinnedMesh(
				n === "gel"
					? (this.gelled as THREE.BufferGeometry)
					: (k as Kits)[n].geo,
				m,
			);
			o.bind(p.mesh.skeleton, new THREE.Matrix4());
			o.frustumCulled = false;
			o.castShadow = shadow;
			o.receiveShadow = n === "iron" || n === "drip";
			o.visible = false;
			o.name = n;
			if (shadow) {
				o.customDepthMaterial = shade;
			}
			p.mesh.add(o);
			return o;
		};
		{
			const l = this.flesh.userData.far as Uint16Array | undefined;
			if (l) {
				const g = (this.far = new THREE.BufferGeometry());
				for (const [n, x] of Object.entries(this.flesh.attributes)) {
					g.setAttribute(n, x);
				}
				g.setIndex(new THREE.BufferAttribute(l, 1));
				p.mesh.onBeforeRender = (r, _s, c) => {
					const m = p.mesh.matrixWorld.elements;
					const v = c.matrixWorldInverse.elements;
					const z = -(v[2] * m[12] + v[6] * m[13] + v[10] * m[14] + v[14]);
					r.getDrawingBufferSize(BUF);
					this.high =
						(this.tall * c.projectionMatrix.elements[5] * BUF.y * 0.5) /
						Math.max(0.1, z);
				};
			}
		}
		{
			const from = this.flesh.userData.gel as number | undefined;
			if (from !== undefined) {
				const cut = (a: number, b: number) => {
					const g = new THREE.BufferGeometry();
					for (const [n, x] of Object.entries(this.flesh.attributes)) {
						g.setAttribute(n, x);
					}
					const ix = (this.flesh.index as THREE.BufferAttribute).array;
					g.setIndex(new THREE.BufferAttribute(ix.slice(a, b), 1));
					return g;
				};
				this.gelled = cut(
					from,
					(this.flesh.index as THREE.BufferAttribute).count,
				);
				this.flesh = cut(0, from);
				p.mesh.geometry = this.flesh;
			}
		}
		const shade = shadowOf(u);
		p.mesh.customDepthMaterial = shade;
		{
			/*
			 * where it is, before what it looks like: a mane is thirty hairs deep,
			 * and only the first is worth working out
			 */
			const m = shadowOf(u, true);
			m.colorWrite = false;
			m.polygonOffset = true;
			m.polygonOffsetFactor = 1;
			m.polygonOffsetUnits = 2;
			/*
			 * not less: the two shaders round differently, and with 0 and 1 whatever
			 * is steep and close got holes with the sky in them
			 */
			const o = new THREE.SkinnedMesh(this.flesh, m);
			o.bind(p.mesh.skeleton, new THREE.Matrix4());
			o.frustumCulled = false;
			o.renderOrder = -5;
			o.name = "first";
			p.mesh.add(o);
			this.first = o;
			this.mats.push(m);
		}
		const same = p.mesh.material as THREE.Material;
		const glass = material(u);
		glass.transparent = true;
		glass.forceSinglePass = true;
		/* its back is left out in the shader */
		const a = fresh();
		const b = fresh();
		this.smoke = a;
		this.voice = b;
		const ms = material(a);
		const mv = material(b);
		this.mats.push(shade, glass, ms, mv);
		/*
		 * plates are solid, and lie over each other and over their own backs. Drawn
		 * as glass is, the card worked every one of them out and laid it over the
		 * last: up to 1.7 ms of a picture in which somebody large wears them
		 */
		const iron = (this.plate = material(u));
		(iron.userData.solid as { value: number }).value = 1;
		this.mats.push(iron);
		Object.assign(this.extra, {
			ice: add("ice", glass, true),
			iron: add("iron", iron, true),
			fire: add("fire", same, false),
			drip: add("drip", same, false),
			smoke: add("smoke", ms, false),
			voice: add("voice", mv, false),
			birds: add("birds", same, true),
		});
		this.extra.birds.receiveShadow = false;
		if (this.gelled) {
			this.extra.gel = add("gel", glass, true);
			this.extra.gel.renderOrder = 1;
			/*
			 * only the nearest of it, or it is worked out again for every fold behind
			 */
			const m = shadowOf(u, true);
			m.colorWrite = false;
			m.forceSinglePass = true;
			m.polygonOffset = true;
			m.polygonOffsetFactor = 1;
			m.polygonOffsetUnits = 2;
			const o = new THREE.SkinnedMesh(this.gelled, m);
			o.bind(p.mesh.skeleton, new THREE.Matrix4());
			o.frustumCulled = false;
			o.renderOrder = 0.9;
			o.name = "first glass";
			this.extra.gel.add(o);
			this.mats.push(m);
		}
		this.extra.ice.renderOrder = 2;
		/*
		 * nothing on it yet: the short way of drawing it will do, unless it is made
		 * of something only the long way knows
		 */
		{
			const surf = this.flesh.getAttribute("surf");
			let odd = false;
			for (let i = 0; i < surf.count && !odd; i++) {
				const m = Math.round(surf.getX(i));
				odd = (m >= M.ice && m <= M.cast) || m >= M.rock;
			}
			/*
			 * the pass before has said where it is. If this one does not say it
			 * again, the card can leave out whatever is hidden before it works out a
			 * colour, though the shader may throw points away
			 */
			this.worn = material(u);
			this.worn.depthWrite = false;
			/* and nothing behind it shows, so nothing has to be read back */
			(this.worn.userData.solid as { value: number }).value = 1;
			this.mats.push(this.worn);
			if (!odd) {
				this.bare = material(u, true);
				this.bare.depthWrite = false;
				this.mats.push(this.bare);
			}
			p.mesh.material = this.bare ?? this.worn;
			if (odd) {
				this.half(p, shade, material);
			}
		}
		this.size = [u as never, a, b];
	}
	/**
	 * Most of nearly everybody is made of what the short way of drawing knows:
	 * iron, cloth, bone, fur. So with nothing on them they are drawn in two
	 * pieces, and only the piece that needs the long way pays for it; it costs
	 * three times as much. A spirit says no: it changes its own shape for a
	 * rougher one.
	 */
	whole = false;
	private rest?: THREE.SkinnedMesh;
	private short?: THREE.Material;
	private pieces = new Map<
		THREE.BufferGeometry,
		[THREE.BufferGeometry, THREE.BufferGeometry]
	>();
	private half(
		p: Puppet,
		shade: THREE.Material,
		material: (u: object, plain?: boolean) => THREE.Material,
	) {
		for (const g of this.far ? [this.flesh, this.far] : [this.flesh]) {
			const ix = (g.index as THREE.BufferAttribute).array;
			const surf = g.getAttribute("surf");
			const easy: number[] = [];
			const hard: number[] = [];
			for (let i = 0; i < ix.length; i += 3) {
				const m = Math.round(surf.getX(ix[i]));
				(m < M.ice || (m > M.cast && m < M.rock) ? easy : hard).push(
					ix[i],
					ix[i + 1],
					ix[i + 2],
				);
			}
			if (easy.length < ix.length * 0.2) {
				return;
			}
			const of = (l: number[]) => {
				const o = new THREE.BufferGeometry();
				for (const [n, x] of Object.entries(g.attributes)) {
					o.setAttribute(n, x);
				}
				o.setIndex(
					new THREE.BufferAttribute(
						ix instanceof Uint16Array ? new Uint16Array(l) : new Uint32Array(l),
						1,
					),
				);
				return o;
			};
			this.pieces.set(g, [of(easy), of(hard)]);
		}
		this.short = material(this.u, true);
		this.short.depthWrite = false;
		this.mats.push(this.short);
		const o = (this.rest = new THREE.SkinnedMesh(this.flesh, this.worn));
		o.bind(p.mesh.skeleton, new THREE.Matrix4());
		o.frustumCulled = false;
		o.castShadow = o.receiveShadow = true;
		o.customDepthMaterial = shade;
		o.visible = false;
		o.name = "the rest";
		p.mesh.add(o);
	}
	/**
	 * The state as the game tells it. `said` is the number a word was just about.
	 */
	set(s: State, snap = false, said?: keyof State) {
		if (said && s[said] === this.last[said]) {
			this.over = said;
		} else if (this.over && s[this.over] !== this.last[this.over]) {
			this.over = undefined;
		}
		this.last = { ...s };
		this.want = weigh(s, this.nature.state, this.over);
		if (snap) {
			this.kindly = Math.min(1, this.want.kind);
			Object.assign(this.w, this.want);
			this.plated = this.w.iron > 0.5;
		}
	}
	/** 1 alive, 0 stopped: its own clock should run at this rate. */
	get alive() {
		return (
			Math.max(0, 1 - Math.min(1, this.w.ice)) *
			(1 - 0.75 * Math.min(1, this.w.paper))
		);
	}
	/**
	 * Call after the joints are set. `k` is how large it is drawn, `tall` its
	 * height at size one.
	 */
	update(dt: number, k: number, tall: number) {
		if (!this.kits) {
			return;
		}
		const { w, want, u, p } = this;
		this.now += dt;
		for (const n of Object.keys(w) as (keyof Weights)[]) {
			w[n] = damp(w[n], want[n], n === "iron" ? 11 : 9, dt);
		}
		const one = (v: number) => Math.min(1, v);
		const hush = Math.sqrt(Math.max(1, k / 1.3));
		this.tall = k * tall;
		const paper = one(w.paper);
		const iron = one(w.iron) * (1 - paper);
		const burn = w.burn;
		const ice = w.ice * (paper > 0.5 && burn > 0.5 ? 0 : 1);
		u.uNow.value = this.now / hush;
		const dry = this.nature.drains ? 0 : w.dry;
		u.uWear.value.set(ice, burn, w.wet - dry, paper);
		const flat = -0.7 * w.kind - 0.5 * w.asleep;
		u.uForm.value.set(
			iron,
			(this.nature.raise ?? 0) + this.raise + flat,
			one(w.wet),
			1 - 0.0 * paper,
		);
		u.uHot.value = damp(
			u.uHot.value,
			(this.nature.hot ?? 0) *
				(1 - one(w.ice)) *
				(1 - 0.8 * one(w.wet)) *
				(this.last.heat > 0 ? 1 : 0) *
				(1 + 0.9 * burn),
			6,
			dt,
		);
		const show = (n: Named, on: boolean) => {
			this.extra[n].visible = on;
		};
		if (this.extra.gel) {
			show("gel", paper < 0.5);
		}
		this.kindly = damp(
			this.kindly,
			one(want.kind) * (1 - one(w.burn)),
			want.kind > 0.5 ? 1.5 : 7,
			dt,
		);
		u.uKind.value = this.kindly;
		show("birds", this.kindly > 0.02 && paper < 0.5);
		show("ice", ice > 0.01);
		show("iron", iron > 0.01);
		show("fire", burn > 0.01);
		show("drip", w.wet > 0.01 && paper < 0.5);
		const way = solid.on ? THREE.NoBlending : THREE.CustomBlending;
		this.plate.blending = way;
		if (this.worn) {
			this.worn.blending = way;
		}
		const clean = Math.max(ice, iron, burn, w.wet, dry, paper) <= 0.003;
		if (this.bare && this.worn) {
			p.mesh.material = clean ? this.bare : this.worn;
		}
		// it is folded flat, and what opens again is paper
		this.small = this.high < (this.small ? 300 : 260);
		const geo =
			paper > 0.5
				? this.kits.paper.geo
				: this.far && (this.small || ice > 0.97 || burn > 0.97 || iron > 0.97)
					? this.far
					: this.flesh;
		{
			const two = clean && !this.whole ? this.pieces.get(geo) : undefined;
			if (this.rest) {
				this.rest.visible = !!two;
				if (two) {
					this.rest.geometry = two[1];
				}
				p.mesh.material = (two ? this.short : this.worn) as THREE.Material;
			}
			const it = two ? two[0] : geo;
			if (p.mesh.geometry !== it) {
				p.mesh.geometry = it;
			}
			if (this.first.geometry !== geo) {
				this.first.geometry = geo;
			}
		}
		this.first.visible = !(paper > 0 && burn > 0.01);
		/* there are holes in it then */
		(p.mesh.material as THREE.Material).depthWrite = !this.first.visible;
		p.mesh.receiveShadow = paper <= 0.5;
		if (paper > 0 && paper < 1) {
			p.mesh.scale.z *= Math.max(0.04, Math.abs(paper * 2 - 1));
		}
		const T = this.now;
		if (paper > 0) {
			const gust = Math.max(0, Math.sin(T * 0.9)) ** 3;
			const n = paper / hush;
			p.mesh.rotation.x =
				0.05 * n * Math.sin(T * 1.9) + 0.1 * gust * n * Math.sin(T * 6.5);
			p.mesh.rotation.z = (0.03 * Math.sin(T * 1.3) + 0.05 * gust) * n;
			p.mesh.position.y = k * tall * (0.012 + 0.03 * gust) * paper;
		} else {
			p.mesh.rotation.set(0, 0, 0);
			p.mesh.position.y = 0;
		}
		if (iron > 0) {
			p.mesh.position.y -= k * tall * 0.028 * iron * iron;
		}
		if (iron > 0.93 && !this.plated) {
			this.plated = true;
			this.shook = 0;
			this.landed();
		}
		if (iron < 0.4) {
			this.plated = false;
		}
		this.shook += dt;
		if (this.shook < 0.5) {
			p.mesh.position.y -=
				k * tall * 0.02 * Math.exp(-this.shook * 9) * Math.cos(this.shook * 40);
		}
		if (burn > 0 && paper < 0.5) {
			p.mesh.position.x =
				0.006 * k * (1 - QUIET.value) * one(burn) * Math.sin(T * 31);
		} else {
			p.mesh.position.x = 0;
		}
		const sm = Math.max(one(burn), 0);
		this.smoke.uNow.value = this.voice.uNow.value = this.now / hush;
		show(
			"smoke",
			sm > 0.02 ||
				(Math.max(w.wet, w.loud) > 0.3 && (this.nature.hot ?? 0) > 0),
		);
		const steam = sm > 0.02 ? 0 : Math.max(one(w.wet), one(w.loud));
		const sk = this.nature.fire?.scale ?? 1;
		this.smoke.uPuff.value.set(
			sm > 0.02 ? sm : steam,
			tall * 0.07 * sk,
			tall * 0.42,
			sm > 0.02 ? 1 : 0,
		);
		this.smoke.uJet.value.set(tall * 0.24, tall * 0.46, 0, 0.42);
		const v = this.breath * (1 - one(w.ice)) * (1 - paper);
		show("voice", v > 0.02);
		this.voice.uPuff.value.set(v, tall * 0.1, tall * 0.22, 0);
		for (const s of this.size) {
			s.uSize.value = k;
		}
	}
	/**
	 * Which way the breath goes, as far as it goes, in the body's own measure.
	 */
	aim(x: number, y: number, z: number, rate = 0.9) {
		this.voice?.uJet.value.set(x, y, z, rate);
	}
	/** What it weighs now. */
	get mass() {
		const n = this.nature.kg;
		const w = this.w;
		const k = Math.max(0.1, (this.p.mesh.scale.y || 1) / this.base) ** 3;
		return (
			n *
			k *
			(w.paper > 0.5 ? 0.004 : 1) *
			(w.iron > 0.5 ? 3.2 : 1) *
			(w.ice > 0.5 ? 1.5 : 1) *
			(w.wet > 0.5 ? 1.12 : 1)
		);
	}
	parts() {
		return partsOf(this.nature.noun, this.flesh);
	}
	dispose() {
		for (const m of this.mats) {
			m.dispose();
		}
	}
}
export { smooth };
