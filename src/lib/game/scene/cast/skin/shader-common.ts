/** What the vertex, fragment and shadow shaders of a body share: its uniforms, noise, and which parts of it are not there. */
export const COMMON = /* glsl */ `
uniform float uTime, uHeight, uUnit, uLoud, uAngry, uAsleep, uSplit, uKind;
uniform vec3 uDryness, uMiddle, uWipe;
uniform vec4 uStuff, uFate, uTear, uTwice, uFace;

float hash( vec3 p ) {
	p = fract( p * vec3( .1031, .11369, .13787 ) );
	p += dot( p, p.yzx + 19.19 );
	return fract( ( p.x + p.y ) * p.z );
}

float noise3( vec3 p ) {
	vec3 i = floor( p ), f = fract( p );
	f = f * f * ( 3. - 2. * f );
	return mix(
		mix(
			mix( hash( i ), hash( i + vec3( 1, 0, 0 ) ), f.x ),
			mix( hash( i + vec3( 0, 1, 0 ) ), hash( i + vec3( 1, 1, 0 ) ), f.x ),
			f.y
		),
		mix(
			mix( hash( i + vec3( 0, 0, 1 ) ), hash( i + vec3( 1, 0, 1 ) ), f.x ),
			mix( hash( i + vec3( 0, 1, 1 ) ), hash( i + vec3( 1, 1, 1 ) ), f.x ),
			f.y
		),
		f.z
	);
}

// Mud that has dried out: 0 on a crack, 1 well inside a flake. Looks only at the eight nearest cells, which is enough for a crack.
float flakes( vec3 p ) {
	vec3 i = floor( p - .5 ), f = p - i;
	float nearest = 9., second = 9.;
	for ( int k = 0; k < 8; k ++ ) {
		vec3 cell = vec3( k & 1, ( k >> 1 ) & 1, k >> 2 );
		vec3 middle = cell + .5 + ( vec3( hash( i + cell ), hash( i + cell + 17.3 ), hash( i + cell + 41.7 ) ) - .5 ) * .9;
		float d = length( middle - f );
		if ( d < nearest ) {
			second = nearest;
			nearest = d;
		} else second = min( second, d );
	}
	return second - nearest;
}

// How far a point is from the middle of the tear, in radii of it: below 1 it is gone.
float tearDistance( vec3 p ) {
	float across = - ( p.x - uMiddle.x ) * sin( uTear.w ) + p.z * cos( uTear.w );
	return length( vec2( across / uTear.y, ( p.y - uTear.x ) / uTear.z ) );
}

// Whether this point of the body at rest has burnt away, been wiped by a change, or been torn out. glow is how near the edge it is.
bool isAbsent( vec3 p, out float glow ) {
	glow = 0.;
	float height = p.y / uHeight;
	if ( uFate.z > 0. ) {
		float ragged = noise3( p * 3.6 ) * .7 + noise3( p * 9. ) * .3;
		float d = ragged - ( uFate.z * 1.6 - .3 - height * .3 );
		if ( d < 0. ) return true;
		glow = smoothstep( .09, 0., d );
	}
	if ( uWipe.y != 0. ) {
		float d = ( p.x + ( noise3( p * 7. ) - .5 ) * .18 - uWipe.x ) * uWipe.y;
		if ( d < 0. ) return true;
		glow = max( glow, smoothstep( .10, 0., d ) * uWipe.z );
	}
	if ( uTear.y > 0. ) {
		if ( tearDistance( p ) + ( noise3( p * 6. ) - .5 ) * .5 + ( noise3( p * 17. ) - .5 ) * .2 < 1. ) return true;
	}
	return false;
}
`;

/**
 * vRest: where this point is at rest, so that patterns stay put on a moving body. vFlat: which way it faces at rest.
 * vInfo: what it is made of, a number to vary by, how near an edge it is, and above 0 on a triangle that shares no points.
 * vCorner: for the creases, how far this is from each side of its triangle. vSide: which half of a body torn in two, -1 or 1.
 */
export const VARYINGS = /* glsl */ `
varying vec3 vRest, vCorner, vFlat;
varying vec4 vInfo;
varying float vSide;
`;

/** Leaves out what is not there. Uses the names `COMMON` and `VARYINGS` bring. */
export const DISCARD_ABSENT = /* glsl */ `
float glow;
if ( isAbsent( vRest, glow ) || ( uSplit > 0. && abs( vSide ) < .99 ) ) discard;
`;
