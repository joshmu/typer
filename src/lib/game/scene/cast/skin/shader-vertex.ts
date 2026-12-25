import { VARYINGS } from "./shader-common";

export const VERTEX_HEAD = /* glsl */ `
attribute vec4 aInfo;
attribute vec3 aMiddle;
${VARYINGS}
vec3 spin( vec3 v, vec3 axis, float angle ) {
	float c = cos( angle ), s = sin( angle );
	return v * c + cross( axis, v ) * s + axis * dot( axis, v ) * ( 1. - c );
}
`;

/** Shape at rest, before the bones move it. Stands in for three.js's `begin_vertex`. */
export const VERTEX_AT_REST = /* glsl */ `
vec3 transformed = position;
vRest = position;
vInfo = vec4( aInfo.x, aInfo.y / 255., aInfo.z / 100., aInfo.w );
vFlat = normal;
vCorner = vec3( 1. );
float seed = fract( dot( aMiddle, vec3( 7.13, 3.71, 5.37 ) ) * 3.1 );

if ( aInfo.w > .5 ) {
	// which corner of its triangle this is, and which of the three sides are no real folds: those are pushed out of reach
	float code = aInfo.w - 1.;
	float corner = mod( code, 4. );
	float flatSides = floor( code / 4. + .01 );
	vCorner = vec3( corner < .5 ? 1. : 0., corner > .5 && corner < 1.5 ? 1. : 0., corner > 1.5 ? 1. : 0. )
		+ vec3( mod( flatSides, 2. ), mod( floor( flatSides / 2. ), 2. ), floor( flatSides / 4. ) ) * 2.;
}

#ifdef SHELL
{
	// ice grows from the ground up, one facet at a time, and said twice it swells
	float height = clamp( aMiddle.y / uHeight, 0., 1. );
	float grown = smoothstep( height * .62 + seed * .14, height * .62 + seed * .14 + .24, uStuff.z );
	vec3 thick = position;
	if ( uTwice.x > 0. ) {
		vec3 middle = vec3( uMiddle.x, uHeight * .42, 0. );
		vec3 out3 = position - middle;
		thick += out3 * vec3( .16, .15, .30 ) * uTwice.x + normalize( out3 + .001 ) * .07 * uTwice.x;
		thick.y = max( thick.y, min( position.y, .05 ) );
	}
	vec3 facet = aMiddle + ( thick - position );
	transformed = facet + ( thick - facet ) * grown - normal * ( 1. - grown ) * .10;
}
#else
if ( aInfo.w < .5 && aInfo.x < .5 && uStuff.y < .5 ) {
	// what hangs loose sags when it is wet, and stirs
	float loose = vInfo.y;
	transformed.y -= loose * loose * uStuff.w * .13;
	transformed.xz += loose * loose * vec2( sin( uTime * 2.1 + position.x * 3. ), cos( uTime * 1.7 + position.y * 3. ) ) * .012 * ( 1. - uStuff.z ) * ( 1. + uFate.x * 1.5 );
}
transformed += normal * uLoud * ( 1. - .8 * uStuff.y ) * sin( position.x * 11. + uTime * 38. ) * .007;
#endif

if ( uFate.w >= 0. ) {
	// broken: every facet tumbles about its own middle, and shrinks away
	vec3 axis = normalize( vec3( seed - .5, fract( seed * 7.3 ) - .5, fract( seed * 13.7 ) - .5 ) + .001 );
	transformed = aMiddle + spin( transformed - aMiddle, axis, uFate.w * ( 3. + 8. * fract( seed * 5.1 ) ) ) * ( 1. - smoothstep( .8, 1.3, uFate.w ) );
}
`;

/** Shape in the pose, after the bones. Goes behind three.js's `skinning_vertex`. */
export const VERTEX_POSED = /* glsl */ `
if ( uSplit > 0. ) {
	// torn along its length, the halves fall open like a book
	float side = aMiddle.z < 0. ? - 1. : 1.;
	vSide = side;
	float angle = side * uSplit * .62;
	vec3 hinge = vec3( 0., 0., side * .10 );
	vec3 q = transformed - hinge;
	transformed = hinge + vec3( q.x, max( q.y * cos( angle ) - q.z * sin( angle ), .02 ), q.y * sin( angle ) + q.z * cos( angle ) );
}

if ( uFate.w >= 0. && aInfo.w < .5 ) {
	transformed = vec3( 0. );
} else if ( uFate.w >= 0. ) {
	vec3 away = normalize( aMiddle - uMiddle + vec3( 0., .25, 0. ) );
	float t = uFate.w;
	float speed = 1.4 + 2.4 * fract( seed * 3.7 );
	transformed += away * speed * ( 1. - exp( - t * 3. ) ) * .42;
	transformed.y += t * 1.5 - t * t * 5.;
	transformed.y = max( transformed.y, .02 + .05 * seed );
}

if ( uFate.y > 0. ) {
	// melted: it sinks from the top, spreads, and soaks away
	float melted = uFate.y;
	float left = 1. - melted * melted * .97;
	float high = smoothstep( 0., 1., transformed.y / uHeight );
	float y = max( 0., transformed.y * mix( left, max( 0., 1. - melted * 1.25 ), high ) );
	float wide = 1. + melted * .8 * ( 1. - .6 * high );
	transformed = vec3( ( transformed.x - uMiddle.x ) * wide + uMiddle.x, y + .01, transformed.z * wide );
	transformed.xz += sin( transformed.zx * 5. + seed ) * .05 * melted;
	transformed.y -= smoothstep( .70, .95, melted ) * .12;
}
`;
