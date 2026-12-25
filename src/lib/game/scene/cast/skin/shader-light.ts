/** Light on the body itself: something to reflect, and a soft edge against the sky. */
const ON_BODY = /* glsl */ `
outgoingLight += sky * gloss * mix( uStuff.y > .5 ? .30 : .05, .78, rim ) * mix( .3, 1., vColor.a );
if ( vInfo.x < .5 ) outgoingLight += diffuseColor.rgb * rim * vec3( .55, .45, .38 ) * ( 1. - max( uStuff.y, uStuff.x ) ) * vColor.a;
`;

/** A block of ice, with cracks and bubbles in it, snow on top, and a clear window with a rime of frost in front of the face. */
const ON_ICE = /* glsl */ `
vec3 light = outgoingLight;
vec3 towards = normalize( inverseTransformDirection( - viewDirection, viewMatrix ) );
vec3 toSide = vCorner / max( fwidth( vCorner ), vec3( 1e-5 ) );
float edge = smoothstep( max( .022, pixel * 1.3 ), 0., min( toSide.x, min( toSide.y, toSide.z ) ) * pixel );
vec3 deep = vRest + towards * .25;
float crack = smoothstep( .035, .0, abs( noise3( deep * 2.2 + 3. ) - .5 ) );
float bubble = smoothstep( .80, .86, noise3( deep * 12. ) );
float snow = smoothstep( .80, .92, facing.y + ( noise3( vRest * 3.4 + 5. ) - .54 ) * .8 + ( noise3( vRest * 13. ) - .5 ) * .12 );
float bright = saturate( dot( light, vec3( .33 ) ) );

vec3 c = mix( vec3( .010, .12, .30 ), vec3( .20, .56, .80 ), saturate( bright * .75 + vInfo.y * .35 - .15 ) );
c += vec3( .50, .78, .92 ) * ( rim * .50 + edge * .16 + crack * .16 + bubble * .30 ) + sky * ( .06 + .5 * rim );
c = mix( c, vec3( .93, .97, 1. ) * ( .42 + .62 * bright ), snow );

float face = smoothstep( 1.2, .75, distance( vRest, uFace.xyz ) / uFace.w + ( noise3( vRest * 9. ) - .5 ) * .35 );
float rime = smoothstep( .0, .35, face ) * smoothstep( .85, .45, face );
c = mix( c, vec3( .90, .96, 1. ) * ( .5 + .5 * bright ), rime * .55 );
outgoingLight = c;

float isThere = smoothstep( .02, .12, uStuff.z );
diffuseColor.a = saturate( .40 + .50 * rim + edge * .24 + crack * .16 + bubble * .2 + snow * .75 + ( vInfo.x > .5 ? .35 : 0. ) + uTwice.x * .16 )
	* isThere * ( 1. - .82 * smoothstep( .4, .9, face ) ) + rime * .4 * isThere;
`;

/**
 * The last of the light. A sky and a ground made of three colours give metal, water and ice something to reflect, with no texture.
 * Goes in front of three.js's `opaque_fragment`, which it brings along.
 */
export const LAST_LIGHT = /* glsl */ `
{
	vec3 viewDirection = normalize( vViewPosition );
	vec3 facing = inverseTransformDirection( normal, viewMatrix );
	vec3 mirrored = inverseTransformDirection( reflect( - viewDirection, normal ), viewMatrix );
	float rim = pow( 1. - saturate( dot( normal, viewDirection ) ), 3. );
	vec3 sky = mix( vec3( .10, .08, .07 ), vec3( .70, .60, .48 ), smoothstep( - .12, .10, mirrored.y ) );
	sky = mix( sky, vec3( .30, .40, .52 ), smoothstep( .12, .80, mirrored.y ) );
	sky += vec3( 2.6, 2.2, 1.6 ) * pow( saturate( dot( mirrored, normalize( vec3( - .42, .82, .45 ) ) ) ), 22. );
#ifndef SHELL
${ON_BODY}
#else
${ON_ICE}
#endif
}
#include <opaque_fragment>
`;
