import { DISCARD_ABSENT } from "./shader-common";

/** The codes in vInfo.x are KIND in scripts/game/models/blender/kit.py. Colour is stored as its square root. */
const WHAT_IT_IS = /* glsl */ `
float paper = uStuff.x, iron = uStuff.y, ice = uStuff.z, wet = uStuff.w, burn = uFate.x;
int kind = int( vInfo.x + .5 );
bool isSkin = kind == 0, isEye = kind == 1, isPupil = kind == 2, isMouth = kind == 3, isHorn = kind == 4;
bool isLamp = kind == 5, isLid = kind == 6, isCloth = kind == 7, isWater = kind == 8;
vec3 base = vColor.rgb * vColor.rgb;
float shade = vColor.a;
float gloss = 0.;
vec3 lit = vec3( 0. );
float tone = dot( base, vec3( .3, .59, .11 ) );
${DISCARD_ABSENT}
// how much of the body one pixel covers, so that lines never get thinner than that
float pixel = max( length( fwidth( vRest ) ) * .7, 1e-5 );
`;

const FLESH = /* glsl */ `
float grain = noise3( vRest * 6. ) * .6 + noise3( vRest * 19. ) * .4;
if ( isSkin || isCloth ) base *= 1. + ( grain - .5 ) * .22 * ( 1. - max( iron, paper ) );

bool isLava = isEye && vColor.r > .95 && vColor.b < .4;
if ( isLava && uDryness.z > 0. ) base = mix( base, vec3( .05, .042, .046 ) * ( .6 + grain ), uDryness.z * .95 );
if ( isEye ) {
	lit += base * .10;
	gloss = .5;
	if ( tone > .5 ) {
		float furious = clamp( uAngry - 1., 0., 1. );
		base = mix( base, base * vec3( 1., .72, .60 ), min( uAngry, 1. ) * .55 );
		base = mix( base, vec3( .80, .035, .01 ), furious * .92 );
		lit += vec3( .34, .012, .002 ) * furious * ( .7 + .3 * sin( uTime * 7. ) );
	}
}
if ( isPupil ) gloss = .35;
if ( isWater ) {
	base = vec3( .62, .82, .88 );
	lit += base * .28;
	gloss = .6;
}
`;

/** Something hot by nature that has gone out: its warm colours turn to ash. */
const GONE_OUT = /* glsl */ `
if ( uDryness.z > 0. && ! isEye && ! isPupil ) {
	float hot = saturate( ( base.r - base.b * 1.6 - .12 ) * 3. );
	base = mix( base, mix( base, vec3( tone ), .55 ) * vec3( .62, .66, .74 ), uDryness.z * .55 );
	if ( isLamp || isWater || isMouth ) base = mix( base, vec3( .055, .045, .05 ) + .05 * grain, uDryness.z * hot * .92 );
}
`;

/** No water left in it: bleached, dusty on top, and cracked like a river bed. The face is spared some of it, or nobody could read it. */
const DRY = /* glsl */ `
float flake = 1.;
if ( uDryness.x > 0. && ! isEye && ! isPupil && ! isLamp && ! isWater ) {
	float dry = uDryness.x, drier = uDryness.y;
	float offFace = smoothstep( .45, 1.1, distance( vRest, uFace.xyz ) / uFace.w );
	float scale = 3.4 / max( uHeight, 1. );
	vec3 p = vRest * scale + noise3( vRest * 3. ) * .5;
	float inside = flakes( p );
	float edge = pixel * scale * 1.6;
	flake = 1. - smoothstep( .09 + .06 * drier + edge, .02, inside ) * dry * ( isMouth ? .2 : 1. ) * mix( .25, 1., offFace ) * smoothstep( .26 - .2 * drier, .5, noise3( vRest * 1.7 + 9. ) );
	float up = smoothstep( - .3, .8, normalize( vFlat ).y );
	vec3 dust = vec3( .60, .47, .30 ) * ( .62 + .55 * grain );
	vec3 pale = mix( vec3( tone ), base, .55 );
	base = mix( base, dust * .28 + pale * 1.15, dry * ( .80 + .15 * drier ) * ( iron > .5 ? .5 : 1. ) );
	base = mix( base, dust * 1.15, dry * up * ( .42 + .3 * drier ) * smoothstep( .30, .62, noise3( vRest * 4. + 2. ) * .7 + grain * .3 ) * mix( .4, 1., offFace ) );
}
`;

const PAPER = /* glsl */ `
if ( paper > 0. ) {
	if ( isSkin && vInfo.w > .5 ) {
		// a written page, folded up. Each sheet has its own shade, and its lines run its own way
		float own = vInfo.y;
		vec3 sheet = mix( vec3( 1.0, .985, .94 ), vec3( .70, .69, .69 ), smoothstep( .10, .015, tone ) * .55 );
		sheet *= .93 + .09 * own;
		vec3 n = normalize( vFlat );
		vec3 along = normalize( abs( n.y ) > .9 ? vec3( 1., 0., .3 ) : cross( n, vec3( 0., 1., 0. ) ) );
		along = normalize( along + cross( n, along ) * ( fract( own * 7.3 ) - .5 ) * .9 );
		vec2 place = vec2( dot( vRest, along ), dot( vRest, cross( n, along ) ) ) + own * 9.;

		float line = place.y * 11.5;
		float row = floor( line );
		float word = step( .30, noise3( vec3( place.x * 9., row * 5.3, own * 31. ) ) ) * step( .2, fract( place.x * 26. + noise3( vec3( place.x * 30., row, 1. ) ) * .5 ) );
		float ink = smoothstep( .28, .36, fract( line ) ) * smoothstep( .72, .64, fract( line ) ) * word * step( .42, fract( own * 5.7 ) );
		sheet *= 1. - ink * .26 * smoothstep( .030, .010, pixel );

		vec3 toSide = vCorner / max( fwidth( vCorner ), vec3( 1e-5 ) );
		float fold = min( toSide.x, min( toSide.y, toSide.z ) ) * pixel;
		float width = max( .011, pixel * .9 );
		sheet *= 1. - .16 * smoothstep( .12, .0, fold ) * step( .5, fract( own * 3.1 + .2 ) );
		sheet = mix( sheet, vec3( .58, .57, .58 ), smoothstep( width * 1.4, width * .4, fold ) * .55 );
		sheet = mix( sheet, sheet * vec3( .93, .74, .45 ), uDryness.x * ( .55 + .45 * smoothstep( .45, .6, grain ) ) );
		sheet *= mix( 1., .92 + .16 * step( .5, fract( own * 5.1 ) ), uTwice.w );

		base = mix( base, sheet, paper );
		lit += sheet * vec3( .19, .19, .205 ) * paper * ( 1. - burn ) * ( 1. - ice );
		shade = mix( shade, .35 + .65 * shade, paper );
	} else if ( isLid ) {
		base = mix( base, tone < .012 ? vec3( .10, .09, .09 ) : vec3( .86, .83, .77 ), paper );
	} else if ( isHorn ) {
		base = mix( base, tone < .05 ? vec3( .10, .09, .09 ) : vec3( .93, .91, .86 ), paper );
	} else if ( isMouth ) {
		base = mix( base, base * .5 + vec3( .30, .20, .18 ), paper * .8 );
	} else if ( isEye ) {
		base = mix( base, base * .5 + vec3( .42, .40, .36 ), paper * ( tone > .5 ? .8 : .25 ) );
	} else if ( isLamp ) {
		base = mix( base, vec3( .95, .80, .50 ), paper );
	} else if ( isCloth ) {
		base = mix( base, base * .75 + vec3( .40, .39, .36 ), paper );
	}
}
`;

/** vInfo.z is 1 on a worn edge of a plate and 2 on a rivet. */
const IRON = /* glsl */ `
if ( iron > 0. ) {
	float worn = vInfo.z;
	vec3 metal = mix( vec3( .050, .055, .068 ), vec3( .215, .225, .245 ), smoothstep( .01, .55, tone ) );
	metal *= .86 + .28 * noise3( vRest * vec3( 3., 22., 3. ) );
	float rust = isSkin ? smoothstep( .50, .78, noise3( vRest * vec3( 5., 1.6, 5. ) ) * .55 + noise3( vRest * 13. ) * .25 + ( 1. - shade ) * .35 + worn * .10 ) : 0.;
	metal = mix( metal, vec3( .235, .085, .030 ), rust * .62 );
	if ( isSkin ) {
		float stud = step( 1.5, worn );
		metal = mix( metal, vec3( .36, .37, .38 ), clamp( worn, 0., 1. ) * ( 1. - stud ) * .28 );
		metal = mix( metal, vec3( .42, .43, .44 ), stud * .8 );
	}
	if ( isSkin || isLid || isMouth || isHorn ) {
		if ( isHorn && tone > .3 ) metal = vec3( .50, .51, .52 );
		if ( isLid ) metal = tone < .012 ? vec3( .012 ) : vec3( .13, .135, .15 );
		base = mix( base, metal, iron );
		gloss = max( gloss, iron * ( .92 - rust * .7 ) );
	}
	if ( isEye && tone > .1 ) lit += iron * ( 1. - ice ) * vec3( 1., .55, .16 ) * ( tone > .5 ? .22 : .7 );
	if ( isCloth ) base = mix( base, base * .7, iron );
}
`;

const WET = /* glsl */ `
if ( wet > 0. && ! isEye && ! isPupil ) {
	float run = noise3( vec3( vRest.x * 8., vRest.y * 2. + uTime * .55, vRest.z * 8. ) );
	float soaked = wet * ( 1. - .5 * paper );
	base *= mix( 1., .50 + .18 * run, soaked );
	base = mix( base, base * vec3( .82, 1.0, 1.10 ), soaked );
	gloss = max( gloss, soaked * ( .50 + .5 * smoothstep( .55, .75, run ) ) );
}
`;

/** What is inside the block of ice. The block itself is the shell. */
const IN_ICE = /* glsl */ `
if ( ice > 0. ) {
	vec3 cold = mix( vec3( .006, .026, .060 ), vec3( .17, .40, .55 ), smoothstep( .0, .70, dot( base, vec3( .3, .59, .11 ) ) ) );
	if ( isEye || isPupil ) cold = base * vec3( .62, .84, .95 );
	float face = smoothstep( 1.15, .55, distance( vRest, uFace.xyz ) / uFace.w );
	base = mix( base, cold, ice * mix( .92, .45, face ) );
	lit += base * face * ice * .10;
	gloss *= 1. - ice * .6;
	lit += cold * ice * .10;
}
`;

const BURNING = /* glsl */ `
if ( burn > 0. && ! isEye && ! isPupil ) {
	float height = vRest.y / uHeight;
	float slow = noise3( vRest * 3.6 - vec3( 0., uTime * .25, 0. ) );
	float beat = .75 + .25 * sin( uTime * 5. + slow * 9. );
	// iron glows from below and does not turn to coal
	float chars = 1. - iron;
	vec3 coal = vec3( .014, .011, .011 ) + .022 * grain;
	base = mix( base, mix( coal, base * .3, paper * .4 ), burn * chars * ( isSkin || isCloth ? .97 : .75 ) );
	float vein = smoothstep( .042, .0, abs( noise3( vRest * 7. + 7. ) - .5 ) ) * smoothstep( .85, .15, height + slow * .3 );
	lit += vec3( 2.4, .50, .05 ) * vein * burn * beat * chars * .9 * smoothstep( .56, .72, noise3( vRest * 2.6 + 3. ) );
	if ( vInfo.w < .5 ) lit += vec3( 2.2, .42, .04 ) * pow( vInfo.y, 16. ) * burn * chars * ( .3 + .7 * slow );
	if ( paper > .5 && vInfo.w > .5 ) {
		// the folds catch first
		vec3 toSide = vCorner / max( fwidth( vCorner ), vec3( 1e-5 ) );
		lit += vec3( 2.4, .62, .08 ) * smoothstep( .035, .0, min( toSide.x, min( toSide.y, toSide.z ) ) * pixel ) * burn * beat * .8 * smoothstep( .46, .66, noise3( vRest * 2.6 + vec3( 0., - uTime * .3, 4. ) ) );
	}
	float heat = smoothstep( .95, .02, height + slow * .35 );
	lit += iron * burn * mix( vec3( .42, .02, .0 ), vec3( 1.7, .36, .03 ), heat * heat ) * heat * ( .8 + .2 * beat );
}
`;

const FINISH = /* glsl */ `
if ( isLamp ) lit += base * ( 1. - .96 * uDryness.z ) * ( 1.0 + .25 * sin( uTime * 3. ) ) * ( 1. - uAsleep * .92 ) * ( 1. - .7 * ice ) * ( 1. + uKind * .9 );
if ( isMouth ) lit += base * .06;
lit += vec3( 2.6, 1.25, .35 ) * glow;
if ( uTear.y > 0. ) base = mix( base, vec3( .97, .95, .9 ), smoothstep( 1.45, 1.05, tearDistance( vRest ) ) );
base *= mix( 1., mix( .26, 1., flake ), 1. - .55 * burn );
base *= mix( vec3( .30, .235, .26 ), vec3( 1. ), shade );
`;

/**
 * The colour of every point, whatever the body is made of: paint first, and then one layer for each thing that has been said of it.
 * Leaves behind `base`, `lit` (light of its own), `gloss` and `pixel`. Stands in for three.js's `color_fragment`.
 */
export const BODY_COLOR = /* glsl */ `
${WHAT_IT_IS}
#ifndef SHELL
${FLESH}${GONE_OUT}${DRY}${PAPER}${IRON}${WET}${IN_ICE}${BURNING}${FINISH}
#else
base = vec3( 1. );
if ( uTear.y > 0. || uSplit > 0. ) discard;
#endif
diffuseColor.rgb = base;
`;
