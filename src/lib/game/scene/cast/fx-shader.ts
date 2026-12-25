/**
 * How everything that leaves a body moves. Each shape rides a place on the skin (`aAnchor`), and the rest is worked out here from the
 * clock and from what has been said of the body.
 *
 * aFx: which kind it is (KIND in `fx-shapes.ts`), its number among its kind, its size, and a share of its own, 0 to 1.
 * uPuff: how much smoke or dust there is, and whether it is dust. uAim: which way it shouts, in radians above straight ahead.
 * uSay: said twice, of how it feels: asleep, kind, hungry, loud.
 */
export const FX_VERTEX_HEAD = /* glsl */ `
attribute vec3 aAnchor;
attribute vec4 aFx;
varying vec3 vShape;
varying vec4 vFx;
uniform float uTime, uHeight, uUnit, uLoud, uAsleep, uTurn, uAim;
uniform vec2 uPuff;
uniform vec3 uDryness, uMiddle, uBox;
uniform vec4 uStuff, uFate, uTwice, uSay;

mat2 turn( float a ) {
	float c = cos( a ), s = sin( a );
	return mat2( c, s, - s, c );
}
`;

const FLAME = /* glsl */ `
	float burn = uFate.x * ( 1. - smoothstep( .75, 1., uFate.z ) ) * ( 1. - uFate.y );
	float caught = smoothstep( own * .6, own * .6 + .4, uFate.x );
	float flicker = .78 + .22 * sin( uTime * ( 10. + 5. * own ) + number * 2.3 );
	float tall = burn * caught * size * flicker * ( 1. + uFate.z * .5 ) * ( 1. + .55 * uTwice.y ) / small;
	float up = max( q.y, 0. );
	q.xz *= .58 * ( 1. - .22 * sin( uTime * 6. + number + up * 5. ) );
	q.y *= 1.25 + .25 * sin( uTime * 7. + number * 1.3 );
	q.x += sin( uTime * 6. + number + up * 3. ) * .13 * up + up * up * .22;
	q.z += cos( uTime * 5. + number * 1.7 + up * 3. ) * .10 * up;
	// on something vast they would hide the words beside it
	q *= tall * mix( 1., .5, smoothstep( 1.4, 2.6, uUnit ) );
	q.y -= tall * .12;
	vFx.y = up;
`;

/** Water, or sand from something dry. */
const DRIP = /* glsl */ `
	float t = fract( uTime * ( .55 + .3 * own ) + own );
	float ground = transformed.y;
	float fall = min( ground, max( 0., t - .35 ) * max( 0., t - .35 ) * 14. );
	float s = max( uStuff.w * ( 1. + .5 * uTwice.z ), uDryness.x * ( .75 + .5 * uDryness.y ) ) * ( 1. - uStuff.z ) * smoothstep( 0., .3, t ) * ( 1. - step( .99, fall / max( ground, .01 ) ) );
	float isSand = step( uStuff.w, uDryness.x * .99 );
	q *= size * s * mix( vec3( .8, 1.25 + fall * .25, .8 ), vec3( .8 ), isSand );
	offset.y = - fall;
	offset.x = isSand * fall * .5;
	vFx.y = isSand;
`;

/** Water, a sheet of ice, or a bed of cracked mud, small enough not to lie under the words. */
const PUDDLE = /* glsl */ `
	float s = size * max( max( max( uStuff.w * ( 1. + .38 * uTwice.z ), uStuff.z * ( .78 + .3 * uTwice.x ) ), uFate.y * 1.25 ), uDryness.x * ( .95 + .25 * uDryness.y ) ) * ( 1. - smoothstep( .93, 1., uFate.y ) );
	vFx.y = step( max( uStuff.w, uStuff.z ), uDryness.x * .99 ) * step( uFate.y, .01 );
	float a = atan( position.z, position.x + .0001 );
	q *= vec3( s, 1., s * .72 ) * .62;
	q.xz *= 1. + .10 * sin( a * 3. + 1. ) + .05 * sin( a * 5. );
	offset.y = .02;
`;

/** Letters z that drift up and away from the words. */
const SNORE = /* glsl */ `
	float t = fract( uTime * .30 + number / 3. );
	float s = uAsleep * ( 1. + .7 * uSay.x ) * size * smoothstep( 0., .15, t ) * ( 1. - smoothstep( .82, 1., t ) ) * ( .45 + .95 * t ) / small;
	q.xy = turn( sin( uTime * 1.6 + number * 2. ) * .28 - .12 ) * q.xy;
	q *= s;
	q *= .8;
	offset = vec3( - .10 - t * .40 + sin( uTime * 1.3 + number ) * .08, t * 1.35, .1 ) / small;
`;

/** Rings that grow as they leave the mouth, thin enough to read through. */
const SHOUT = /* glsl */ `
	float t = fract( uTime * 1.4 + number / 3. );
	float fat = uLoud * ( 1. - smoothstep( .7, 1., t ) ) * smoothstep( 0., .12, t );
	vec3 middle = normalize( vec3( q.xy, 0. ) );
	q = middle * ( .30 + .85 * t ) + ( q - middle ) * ( .24 + .3 * fat ) * step( .02, fat ) * fat;
	q *= step( .02, fat );
	q.xy = turn( - uAim ) * q.xy;
`;

const DROOL = /* glsl */ `
	float t = fract( uTime * ( .5 + .2 * own ) + number * .27 );
	float ground = max( transformed.y, 0. );
	float hang = smoothstep( 0., .45, t );
	float fall = min( ground, max( 0., t - .5 ) * max( 0., t - .5 ) * 16. );
	float s = uSay.z * smoothstep( 0., .2, t ) * ( 1. - step( .99, fall / max( ground, .01 ) ) );
	q *= size * s * vec3( .8, 1. + 2.6 * hang * step( fall, .01 ) + fall * .3, .8 );
	q.y -= size * hang * 1.4 * s;
	offset = vec3( ( number - 1.5 ) * .05, - fall, ( number - 1.5 ) * .09 );
`;

/** Butterflies, circling. Both wings of one have the same number. */
const WING = /* glsl */ `
	float t = uTime * ( .55 + .12 * own ) + number * 1.047;
	float s = size * uSay.y * ( 1.15 + .35 * own ) / small;
	q.x *= .22 + .78 * abs( sin( uTime * ( 7. + 3. * own ) + number ) );
	q *= s;
	q.xy = turn( .5 * sin( t * 1.7 + number ) + .35 * cos( t ) ) * q.xy;
	float isLow = step( 1.5, mod( number, 3. ) );
	offset = vec3(
		cos( t ) * max( uBox.x * .42, .55 ),
		.22 + .22 * sin( uTime * 1.9 + number * 2.1 ) - .28 * isLow * uHeight * .5,
		sin( t ) * max( uBox.z * .5, .5 ) + .1
	);
`;

/** Strokes that stand out all round a body that shouts twice. */
const JOLT = /* glsl */ `
	float a = ( number / 8. - .5 ) * 3.3 + .22 * sin( number * 5. );
	float t = fract( uTime * 1.6 + .5 * mod( number, 2. ) );
	float s = uSay.w * smoothstep( 0., .2, t ) * ( 1. - smoothstep( .55, 1., t ) );
	vec2 radius = vec2( uBox.x * .5 + .12, uHeight * .5 + .14 );
	float len = ( .34 + .22 * mod( number, 2. ) ) * min( uHeight * .5, 1.2 );
	q = vec3( q.x * len * 1.7, q.y * len, q.z * len ) * s;
	q.xy = turn( a ) * q.xy;
	offset = vec3( sin( a ) * radius.x * ( 1. + .10 * t ), cos( a ) * radius.y * ( 1. + .12 * t ), - .25 );
`;

/** Smoke from the top of it, or dust where it digs its heels in. */
const PUFF = /* glsl */ `
	bool isDust = uPuff.y > .5;
	float t = fract( uTime * ( isDust ? 1.4 : .42 ) + number / 6. );
	q *= uPuff.x * size * smoothstep( 0., .2, t ) * ( 1. - smoothstep( .55, 1., t ) ) * ( isDust ? 1.1 : .8 + 1.6 * t ) * min( uHeight / 2.2, 1.1 );
	offset = isDust
		? vec3( uHeight * .3 + t * .7, .08 + t * .22, sin( number * 9. ) * .5 )
		: vec3( ( sin( number * 5. ) * .30 + t * .7 ) * uHeight * .5, uHeight * ( .80 + t * .85 ), cos( number * 3. ) * .25 );
	vFx.w = uPuff.y;
`;

/**
 * `transformed` holds the anchor, already moved by the bones for whatever rides on them. Goes in place of three.js's `skinning_vertex`,
 * which it brings along.
 */
export const FX_VERTEX = /* glsl */ `
if ( aFx.x != 2. && aFx.x != 5. && aFx.x < 6.5 ) {
#include <skinning_vertex>
}
int kind = int( aFx.x + .5 );
float number = aFx.y, size = aFx.z, own = aFx.w;
vec3 q = position;
vec3 offset = vec3( 0. );
vShape = position;
vFx = vec4( aFx.x, 0., own, 1. );
// small bodies keep flames and letters that can be read, and vast ones are not buried in them
float small = pow( clamp( uUnit / 1.5, .35, 2. ), .35 );
if ( kind == 0 ) {${FLAME}}
else if ( kind == 1 ) {${DRIP}}
else if ( kind == 2 ) {${PUDDLE}}
else if ( kind == 3 ) {${SNORE}}
else if ( kind == 4 ) {${SHOUT}}
else if ( kind == 6 ) {${DROOL}}
else if ( kind == 7 ) {${WING}}
else if ( kind == 8 ) {${JOLT}}
else {${PUFF}}

// letters, shouts, butterflies and strokes face the reader, whichever way the body stands
if ( kind == 3 || kind == 4 ) q.xz = turn( uTurn ) * q.xz;
if ( kind == 7 ) q.xz = turn( uTurn ) * q.xz;
if ( kind == 8 ) {
	q.xz = turn( uTurn ) * q.xz;
	offset.xz = turn( uTurn ) * offset.xz;
}
transformed += offset + q;
`;

export const FX_FRAGMENT_HEAD = /* glsl */ `
varying vec3 vShape;
varying vec4 vFx;
uniform float uTime;
uniform vec3 uDryness;
uniform vec4 uStuff;

float hash2( vec2 p ) {
	return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
}

// Cracked mud: 0 on a crack, more inside a flake.
float mud( vec2 p ) {
	vec2 i = floor( p ), f = p - i;
	float nearest = 9., second = 9.;
	for ( int x = - 1; x <= 1; x ++ ) for ( int y = - 1; y <= 1; y ++ ) {
		vec2 cell = vec2( x, y );
		vec2 middle = cell + .5 + ( vec2( hash2( i + cell ), hash2( i + cell + 7.7 ) ) - .5 ) * .85;
		float d = length( middle - f );
		if ( d < nearest ) {
			second = nearest;
			nearest = d;
		} else second = min( second, d );
	}
	return second - nearest;
}
`;

const FLAME_COLOR = /* glsl */ `
	float facing = abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) );
	float h = vFx.y + ( 1. - facing ) * .30;
	vec3 c = mix( vec3( 1., .66, .16 ), vec3( 1., .30, .025 ), smoothstep( .12, .60, h ) );
	c = mix( c, vec3( .72, .09, .015 ), smoothstep( .70, 1.20, h ) );
	lit = c * 1.0;
	diffuseColor.rgb = c * .15;
`;

const MUD_COLOR = /* glsl */ `
	vec2 p = vShape.xz * 5.5;
	float flake = mud( p );
	if ( length( vShape.xz ) > .97 - .22 * hash2( floor( p ) ) ) discard;
	diffuseColor.rgb = mix( vec3( .20, .12, .065 ), vec3( .66, .51, .33 ) * ( .85 + .3 * hash2( floor( p + .5 ) ) ), smoothstep( .05, .16, flake ) );
	lit = vec3( 0. );
`;

/** Rings spread on water, and stop when it freezes. */
const WATER_COLOR = /* glsl */ `
	float rings = 0.;
	for ( int i = 0; i < 3; i ++ ) {
		float a = float( i ) * 2.3;
		vec2 middle = vec2( cos( a ), sin( a ) ) * .45;
		float t = fract( uTime * .6 + float( i ) * .37 );
		rings += smoothstep( .035, .0, abs( length( vShape.xz - middle ) - t * .5 ) ) * ( 1. - t );
	}
	rings *= 1. - uStuff.z;
	diffuseColor.rgb = mix( diffuseColor.rgb * .8, vec3( .55, .78, .84 ), rings * .6 + smoothstep( .9, .99, length( vShape.xz ) ) * .35 );
	diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .24, .46, .58 ), uStuff.z * .9 );
	lit = diffuseColor.rgb * .25;
`;

/** Goes in place of three.js's `color_fragment`, which it brings along, and leaves behind `lit`, the light each shape gives by itself. */
export const FX_FRAGMENT_COLOR = /* glsl */ `
#include <color_fragment>
int kind = int( vFx.x + .5 );
vec3 lit = vec3( 0. );
if ( kind == 0 ) {${FLAME_COLOR}}
if ( kind == 1 ) {
	if ( vFx.y > .5 ) diffuseColor.rgb = vec3( .62, .46, .26 );
	lit = diffuseColor.rgb * .35;
}
if ( kind == 2 && vFx.y > .5 ) {${MUD_COLOR}}
else if ( kind == 2 ) {${WATER_COLOR}}
if ( kind == 3 || kind == 4 || kind == 8 ) lit = diffuseColor.rgb * .55;
if ( kind == 6 ) lit = diffuseColor.rgb * .3;
if ( kind == 7 ) lit = diffuseColor.rgb * .5;
if ( kind == 5 ) {
	diffuseColor.rgb = vFx.w > .5 ? vec3( .62, .53, .40 ) : mix( vec3( .13, .115, .115 ), vec3( .80, .82, .84 ), uDryness.z );
	lit = diffuseColor.rgb * .15;
}
`;
