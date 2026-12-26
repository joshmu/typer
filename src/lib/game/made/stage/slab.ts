// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What the road is made of. Everything that decides how a block looks is here,
 * as pieces of the block's own shader; where it stands, how it moves and what
 * state a letter is in stays in `blocks.ts`.
 */
import { ATLAS, CHARS } from "../../road/glyphs";
export interface Slab {
	id: string;
	/** Moves the corners of the block, before it is placed. */
	shape: string;
	/** By tone and state: what the stone, the letter and the light in it are. */
	tell: string;
	/** The surface. */
	face: string;
	emit: string;
}
const H1 = `
	float hh = fract( sin( iSay.w * 91.7 + edge.x * 3.1 + prof.x * 7.7 ) * 4375.8 );
`;
/**
 * Between two words there is only the walkway at the back: what carried a
 * letter there has gone.
 */
const GAP =
	"if ( iTurn.z < -0.5 ) { p.y -= top * ( 0.04 + hh * 0.30 ); if ( prof.x > 0.5 ) { p.z -= 0.62; p.y += top * 0.50; } }";
/** Letter and block coordinates, the same for every idea. */
const HEAD = /* glsl */ `
	gAir = 0.3;
	gAsk = 0.30;
	float soon = step( 3.0, vInk.a );
	float inkA = vInk.a - 4.0 * soon;
	float cover = 0.0;
	float side = 0.0;
	float plate = smoothstep( 0.9, 1.0, vLevel );
	float lettered = step( -0.5, vCell.z );
	float wx = vMine.y + vCell.x;
	float px0 = max( fwidth( wx ), fwidth( vDeep ) );
	float fine = 1.0 - smoothstep( 0.010, 0.045, px0 );
	float id = vMine.x;
	vec2 grid = uCell.x * vec2( ${ATLAS.cols}.0, ${ATLAS.rows}.0 );
	vec2 dx = dFdx( vCell.xy );
	vec2 dy = dFdy( vCell.xy );
	float px = 0.5 * ( length( dx ) + length( dy ) );
	dx /= grid;
	dy /= grid;
	float w = max( px * 0.62, 0.003 );
	float lit = vLit.a * plate * lettered;
	float small = vLit.a > 0.95 ? 1.20 : 1.0;
	vec2 pc0 = vec2( vCell.x, vCell.y - 0.02 ) * small + vec2( 0.0, 0.0 );
	bool onFace = vCell.y > -0.3 && vCell.y < 0.86 && lettered > 0.5 && abs( vLevel - 1.0 ) < 0.002;
	float isSide = abs( vSide.x ) > 0.5 ? 1.0 : 0.0;
	float deck = step( 0.5, vSide.y ) * ( 1.0 - plate );
	float under = step( vSide.y, -0.5 );
	vec2 q = plate > 0.5 ? vec2( wx, vCell.y * 1.3 + 7.0 ) : deck > 0.5 ? vec2( wx, vLow.z + 3.0 ) : vec2( isSide > 0.5 ? vLow.z + id * 9.0 : wx, - vDeep );
	vec2 v = vSee.xy / max( vSee.z, 0.25 );
	float near = smoothstep( 0.036, 0.018, px );
	float e = vHalf - abs( vCell.x );
	float foot = vLow.x - 0.5 - vDeep;
	/* how far it is to the ground */
`;
const COMMON_TELL = /* glsl */ `
	/* the letter to type now keeps its mark, and the mark its colour, while it is being got wrong: it shakes, and the block under it goes red for a moment. What has been typed is grey at once */
	vec3 hue = fu > 0 ? uFuel[ fu ] : vec3( 0.80 );
	{
		/* the field a word that may be chosen is written on: its own colour, deep, as signs along a road are, so that white can be read on it */ float hl = dot( hue, vec3( 0.2126, 0.7152, 0.0722 ) );
		hue = max( mix( vec3( hl ), hue, 1.75 ), 0.0 );
		hue *= 0.080 / max( dot( hue, vec3( 0.2126, 0.7152, 0.0722 ) ), 0.02 );
	}
	bool wrong = st > 2.5 && st < 3.5;
	bool here = wrong && st > 3.2;
	bool isNext = st > 0.5 && st < 1.5 || here;
	bool isDone = st > 1.5 && ! here;
	bool either = st > 1.15 && st < 1.5 || here && tone == 1;
	bool soon = st > 0.1 && st < 0.3;
	vec3 say = tone == 1 ? mix( vec3( 0.95 ), hue * 4.0, 0.16 ) : uInk[ tone ];
	vLit = either ? vec4( uEither * 0.94, 0.97 ) : isNext ? vec4( uHot, 1.0 ) : vec4( 0.0 );
`;
const CRACKED = /* glsl */ `
	if ( vCrack > 0.01 ) {
		vec2 k = q * 1.5 + id * 5.0;
		float c1 = abs( g2( k ) + 0.5 * g2( k * 2.7 + 3.0 ) - 0.75 );
		float c2 = abs( g2( k * 1.6 + 9.0 ) + 0.35 * g2( k * 5.0 ) - 0.68 );
		float wd = 0.022 * vCrack + px0 * 0.35;
		float ln = max( smoothstep( wd, wd * 0.3, c1 ), smoothstep( wd * 0.7, wd * 0.2, c2 ) * step( 0.55, vCrack ) );
		con *= 1.0 - 0.9 * ln;
		con += vec3( 0.06 ) * smoothstep( wd * 2.4, wd, c1 ) * ( 1.0 - ln ) * vCrack;
	}
`;

/**
 * What every stone has in common, so that it is read the same whatever it is
 * made of: the light on its edges, the field of a word that may be chosen, the
 * one mark, the letter. `con` is the stone, `down` how far below the edge,
 * `open` the crack beside it. `letter` is how the letter itself is made.
 */
const finish = (letter = "") => /* glsl */ `
	/* the edge that faces the light: however dark it is, the road he stands on is seen */ float edgeL = plate > 0.5 ? smoothstep( 0.755, 0.80, vCell.y ) : deck > 0.5 ? 0.45 + 0.55 * smoothstep( 0.10, 0.0, abs( vLow.z + 0.19 ) ) : 0.0;
	slabLight += ( uAir[ 13 ].rgb * uAir[ 13 ].w * 0.10 + uAir[ 19 ].rgb * 0.35 ) * edgeL * ( 0.5 + 0.8 * t1 ) * ( 1.0 - open );
	/* the next letter burns: its light lies on the ones beside it */ if ( uNext.w > 0.5 && vLit.a < 0.95 ) {
		float far = distance( cameraPosition + vFogRay, uNext.xyz + vec3( 0.0, -0.3, 0.4 ) );
		slabLight += uHot * exp( - far * far * 1.7 ) * con * 2.4;
	}
	diffuseColor.rgb = con * ( plate > 0.5 ? 1.0 - 0.8 * uPlain : 1.0 );
	float fall = step( 0.98, vLit.a ) * lettered * ( 1.0 - plate ) * ( 1.0 - deck ) * ( 1.0 - isSide );
	slabLight += vLit.rgb * fall * exp( - max( down, 0.0 ) * 6.0 ) * ( con * 5.0 + 0.02 ) + vBody * fall * 0.7;
	float lipd0 = min( vCell.y + 0.262, 0.800 - vCell.y );
	if ( onFace ) {
		float worn = mix( 1.0, smoothstep( 0.93, 0.86, aN( q * 11.0 + 3.0 ) * 0.60 + n3 * 0.40 ), near * ( 1.0 - uPlain ) );
		float a0 = inkAt( pc0, dx, dy );
		if ( vCell.z > ${CHARS.length - 0.5} ) {
			/* a space that is next: a low bar with its ends turned up, as on the key */ vec2 b = vec2( vHalf - 0.055 - abs( vCell.x ), vCell.y );
			a0 = min( b.x, min( b.y + 0.06, ( b.x < 0.3 * vHalf ? 0.17 : 0.055 ) - b.y ) );
		}
		float rough = ( n2 - 0.5 ) * 0.010 * near * ( 1.0 - uPlain );
		cover = smoothstep( -w, w, a0 + rough );
		float lipd = min( min( vCell.y + 0.262, 0.800 - vCell.y ), e - jag * 0.45 );
		float field = smoothstep( 0.0, 0.010 + px, lipd + rough * 1.5 );
		vec3 pl = mix( vBody, vLit.rgb, vLit.a );
		float hot = step( 0.95, vLit.a );
		float under2 = step( 0.001, dot( pl, vec3( 1.0 ) ) ) * field * mix( 0.35 + 0.65 * worn, 1.0, hot );
		float k = cover * mix( 0.12 + 0.88 * worn, 1.0, hot );
		/* first the field, if the word has one. A marked plate is light itself: the same in every light, whatever stands beside it */ diffuseColor.rgb = mix( diffuseColor.rgb, pl * ( 1.0 - hot ) * ( 0.42 + 0.18 * t1 ), under2 );
		slabLight = mix( slabLight, pl * mix( 0.52 + 0.12 * n1, 1.06, hot ), under2 );
		/* then the letter. Paint has a thickness: a lit edge above, a dark one below */ float hi = vCell.z > ${CHARS.length - 0.5} ? cover : smoothstep( -w, w, inkAt( pc0 + vec2( 0.0, 0.016 ), dx, dy ) + rough );
		vec3 pc = vInk.rgb * mix( 0.92 + 0.12 * n1, 1.0, hot );
		${letter} diffuseColor.rgb = mix( diffuseColor.rgb, pc * ( 1.0 - hot ), k );
		slabLight = mix( slabLight, pc * inkA * ( 1.0 + 0.25 * ( cover - hi ) * near ), k );
		gAir *= 1.0 - max( hot * field, 0.7 * max( k, under2 ) );
	}
	/* after a space that is next, the edge of the plate says where it goes on */ if ( soon > 0.5 && plate > 0.5 ) {
		float d = min( e - jag * 0.45, lipd0 );
		slabLight = mix( slabLight, uHot * 0.62, smoothstep( 0.045 + px, 0.030, d ) * smoothstep( 0.0, 0.008 + px, d ) );
	}
	gEdge = ( n2 - 0.5 ) * 0.30;
`;

/**
 * Torn road. Tarmac over stones over broken concrete, black and heavy; the
 * letters are road paint, laid thick and worn by what has gone over them. A
 * word that may be chosen is written on a field of its own colour, as signs
 * along a road are.
 */
const ROAD: Slab = {
	id: "tar",
	shape: `
		{
			${H1} float top = 1.0 - edge.y;
			p.x += edge.x * 0.020;
			p.y += top * ( ( iSay.w - 0.5 ) * 0.11 + ( hh - 0.5 ) * 0.07 );
			p.z += prof.x * ( hh - 0.5 ) * 0.14;
			${GAP}
		}
	`,
	tell: `
		${COMMON_TELL} vBody = tone == 1 ? hue : vec3( 0.0 );
		vInk = vec4( say * 0.94, tone == 5 ? 0.16 : tone == 6 ? 0.36 : 0.60 );
		if ( isDone ) {
			vInk = vec4( vec3( 0.140, 0.143, 0.148 ), 0.48 );
			vBody = mix( vBody, vec3( dot( vBody, vec3( 0.3, 0.59, 0.11 ) ) ), 0.6 ) * 0.28;
			if ( wrong ) vInk.rgb *= mix( vec3( 0.62, 0.40, 0.40 ), vec3( 1.9, 0.55, 0.60 ), exp( - age * 2.6 ) );
			/* red as it is missed, and then quieter than what was typed */
		}
		if ( isNext ) {
			vInk = vec4( vec3( 0.002 ), 0.0 );
			vBody = here ? uMiss * exp( - age * 7.0 ) : vec3( 0.0 );
		}
		if ( uPlain > 0.5 && ! isNext && ! isDone && tone != 5 ) {
			vInk = vec4( vec3( 1.0 ), 0.95 );
			vBody *= 0.6;
		}
		if ( soon ) vInk.a += 4.0;
	`,
	face: /* glsl */ `
		${HEAD}
		/* tarmac: stones in it that show where wheels have polished it, and black seams where it was mended */
		float n1 = aN( q * 2.3 + id * 3.0 ), n2 = aN( q * 12.0 ), n3 = aN( q * vec2( 34.0, 31.0 ) );
		float mid = 1.0 - smoothstep( 0.02, 0.09, px0 );
		float stone = smoothstep( 0.60, 0.78, n3 * 0.72 + n2 * 0.28 ) * fine;
		float wheel = smoothstep( 0.42, 0.66, n1 );
		float t1 = smoothstep( 0.52 - 0.02 - px0, 0.52 + 0.02 + px0, n1 * 0.75 + n2 * 0.25 ), t2 = smoothstep( 0.68 - 0.02 - px0, 0.68 + 0.02 + px0, n1 * 0.75 + n2 * 0.25 );
		vec3 tarc = vec3( 0.0170, 0.0175, 0.0195 ) + vec3( 0.011, 0.0112, 0.0118 ) * t1 + vec3( 0.014 ) * t2 + vec3( 0.045, 0.046, 0.048 ) * stone * ( 0.25 + 0.9 * wheel );
		float seam = abs( aN( q * 1.3 + 17.0 ) - 0.5 + ( n2 - 0.5 ) * 0.05 );
		tarc *= 1.0 - 0.75 * smoothstep( 0.022 + px0 * 0.4, 0.012, seam );
		vec3 con = tarc;
		float down = isSide > 0.5 ? vDeep - 0.30 - 0.55 * clamp( vLow.z + 0.19, 0.0, 0.9 ) : vDeep - vLow.y * 1.16;
		float bite = aN( vec2( q.x * 5.0 + id * 9.0, 5.0 ) ) * 0.65 + aN( vec2( q.x * 17.0, 9.0 ) ) * 0.35;
		float crust = 0.07 + 0.24 * bite;
		if ( plate < 0.5 && deck < 0.5 ) {
			/* where it was torn off: the crust hangs over, and what it lay on has broken away under it in upright faces */
			float below = down - crust;
			float f1 = aN( vec2( q.x * 5.5 + id * 5.0, q.y * 0.9 ) ), f2 = aN( vec2( q.x * 13.0, q.y * 2.6 + 4.0 ) );
			float fa = f1 * 0.7 + f2 * 0.3;
			float pw = 0.015 + px0 * 2.0;
			vec3 lowr = vec3( 0.098, 0.097, 0.094 ) * ( 0.55 + 0.75 * smoothstep( 0.44 - pw, 0.44 + pw, fa ) + 0.80 * smoothstep( 0.62 - pw, 0.62 + pw, fa ) );
			float peb = smoothstep( 0.66, 0.72, n2 ) * smoothstep( 0.30, 0.22, below ) * mid;
			lowr = mix( lowr, vec3( 0.21, 0.20, 0.185 ), peb * 0.8 );
			lowr *= mix( 0.16, 1.0, smoothstep( 0.045, 0.060 + px0, below - 0.05 * bite ) );
			lowr *= mix( 1.0, 0.45, smoothstep( 0.5, 2.6, below ) ) * ( 0.80 + 0.40 * n3 * mid ) * 1.15;
			float rust = smoothstep( 0.66, 0.72, aN( vec2( q.x * 6.0, q.y * 0.30 + 9.0 ) ) ) * smoothstep( 0.2, 0.5, below );
			lowr = mix( lowr, vec3( 0.075, 0.030, 0.012 ), rust * 0.6 );
			con = mix( con, lowr, smoothstep( 0.0, 0.010 + px0, below ) );
			con += vec3( 0.055 ) * smoothstep( 0.022, 0.006, abs( below + 0.014 ) ) * mid;
		}
		if ( under > 0.5 ) con = vec3( 0.05 ) * ( 0.5 + n2 );
		/* cracks go down between the letters, no two alike */ float jag = 0.008 + 0.050 * aN( vec2( q.y * 8.0 + id * 31.0, sign( vCell.x ) * 3.0 + id * 9.0 ) );
		float open = ( 1.0 - smoothstep( jag * 0.45 - px, jag * 0.45 + px, e ) ) * ( 1.0 - isSide );
		con *= 1.0 - 0.92 * open;
		con += vec3( 0.035 ) * smoothstep( 0.022, 0.0, abs( e - jag * 0.45 - 0.014 ) ) * ( 1.0 - isSide ) * mid * n2;
		${CRACKED}
		/* dust has settled where it stands, and lies along the walkway */ float dust = smoothstep( 1.1, 0.0, foot + ( n1 - 0.5 ) * 0.9 ) * ( 1.0 - plate ) * ( 1.0 - deck );
		con = mix( con, vec3( 0.155, 0.150, 0.140 ), dust * 0.55 );
		if ( deck > 0.5 ) con += vec3( 0.026, 0.025, 0.023 ) * smoothstep( 0.53, 0.56 + px0, aN( q * vec2( 1.6, 5.0 ) ) * 0.8 + n2 * 0.2 );
		${finish()}`,
	emit: "totalEmissiveRadiance += slabLight + diffuseColor.rgb * ( 1.0 - plate ) * ( uAir[ 19 ].rgb * 1.1 + 0.012 );",
};

/**
 * Split stone. Paler, and broken along its layers; the letters are cut to a
 * line down the middle of each stroke, and there is light in the cut. Typed,
 * the light goes out.
 */
const STONE: Slab = {
	id: "stone",
	shape: `
		{
			${H1} float top = 1.0 - edge.y;
			p.x += edge.x * 0.020;
			p.y += top * ( ( iSay.w - 0.5 ) * 0.13 + ( hh - 0.5 ) * 0.11 );
			p.z += ( prof.x - 0.4 ) * ( hh - 0.5 ) * 0.16;
			${GAP}
		}
	`,
	tell: ROAD.tell,
	face: /* glsl */ `
		${HEAD}
		/* it splits in layers: flat faces, one behind the other, each a little lighter or darker */
		float n1 = aN( q * vec2( 1.5, 2.6 ) + id * 3.0 ), n2 = aN( q * vec2( 8.0, 12.0 ) ), n3 = aN( q * 37.0 );
		float mid = 1.0 - smoothstep( 0.02, 0.09, px0 );
		float cl = n1 * 0.72 + n2 * 0.28;
		float pw = 0.012 + px0;
		float t1 = smoothstep( 0.46 - pw, 0.46 + pw, cl ), t2 = smoothstep( 0.60 - pw, 0.60 + pw, cl );
		vec3 rock = mix( vec3( 0.205, 0.208, 0.202 ), vec3( 0.250, 0.230, 0.198 ), fract( id * 0.37 ) );
		vec3 con = rock * ( 0.55 + 0.40 * t1 + 0.55 * t2 ) * mix( 1.0, 0.78 + 0.44 * n3, fine );
		con += rock * 0.8 * smoothstep( 0.02, 0.0, abs( cl - 0.46 ) ) * mid;
		float down = isSide > 0.5 ? vDeep - 0.30 : vDeep - vLow.y * 1.16;
		if ( plate > 0.5 ) {
			/* the side that is written on has been rubbed flat, and is dark */ con = vec3( 0.0270, 0.0300, 0.0340 ) * ( 0.75 + 0.40 * t1 + 0.35 * t2 ) + vec3( 0.020 ) * smoothstep( 0.70, 0.80, n3 ) * fine;
		}
		else if ( deck < 0.5 ) con *= mix( 1.0, 0.42, smoothstep( 0.6, 2.8, vDeep ) );
		if ( under > 0.5 ) con = vec3( 0.05 ) * ( 0.5 + n2 );
		float jag = 0.012 + 0.060 * aN( vec2( q.y * 7.0 + id * 31.0, sign( vCell.x ) * 3.0 + id * 9.0 ) );
		float open = ( 1.0 - smoothstep( jag * 0.45 - px, jag * 0.45 + px, e ) ) * ( 1.0 - isSide );
		float lipS = plate > 0.5 ? min( vCell.y + 0.265, 0.805 - vCell.y ) : 1.0;
		/* and its corners have broken off, where it is pale inside */ float chip = max( smoothstep( jag + 0.030 + px, jag + 0.022, e ) * ( 1.0 - isSide ), smoothstep( 0.012 + 0.060 * n2 + px, 0.010 + 0.060 * n2, lipS ) ) * smoothstep( 0.46, 0.54, aN( q * 4.0 + 7.0 ) );
		/* a pale edge is left all round what was rubbed flat */ float rim = plate * max( smoothstep( 0.040 + 0.030 * n2 + px, 0.036 + 0.030 * n2, lipS ), smoothstep( jag * 0.45 + 0.026 + px, jag * 0.45 + 0.020, e ) );
		con = mix( con, rock * ( 0.75 + 0.45 * n3 + 0.30 * t2 ), max( chip * 0.8, rim ) );
		con *= 1.0 - 0.94 * open;
		${CRACKED}
		${finish(`if ( vCell.z < ${CHARS.length - 0.5} ) { float ax = inkAt( pc0 + vec2( 0.012, 0.0 ), dx, dy ), ay = inkAt( pc0 + vec2( 0.0, 0.012 ), dx, dy ); float way = dot( vec2( ax - a0, ay - a0 ), vec2( 0.55, 0.83 ) ) / 0.012; float lee = smoothstep( -0.15 - 6.0 * px, 0.15 + 6.0 * px, way ); pc *= mix( 1.0, mix( mix( 0.72, 0.96, step( 0.001, dot( vBody, vec3( 1.0 ) ) ) ), 1.06, lee ), near * ( 1.0 - hot ) * ( 1.0 - uPlain ) ); }`)}`,
	emit: ROAD.emit,
};

/**
 * Cast iron. Black, each piece its own height, seams from the mould and rust
 * where water stands; the letters are ground bright. They stand up by the
 * thickness of a coin and no more: a taller one hides the letter behind it, and
 * "firefly" is not read any more.
 */
const IRON: Slab = {
	id: "iron",
	shape: `
		{
			${H1} float top = 1.0 - edge.y;
			float hu = fract( iSay.w * 17.3 );
			p.x -= edge.x * 0.004;
			p.y += top * ( hu - 0.5 ) * 0.13;
			p.z += ( fract( iSay.w * 5.7 ) - 0.5 ) * 0.03;
			${GAP}
		}
	`,
	tell: ROAD.tell,
	face: /* glsl */ `
		${HEAD}
		float n1 = aN( q * vec2( 1.6, 2.1 ) + id * 7.0 ), n2 = aN( q * vec2( 15.0, 19.0 ) ), n3 = aN( vec2( q.x * 6.0, q.y * 60.0 ) );
		float mid = 1.0 - smoothstep( 0.02, 0.09, px0 );
		float t1 = smoothstep( 0.40, 0.60, n1 );
		vec3 con = vec3( 0.0165, 0.0180, 0.0215 ) * ( 0.7 + 0.7 * n1 ) * mix( 1.0, 0.7 + 0.6 * n2, fine );
		float down = isSide > 0.5 ? vDeep - 0.30 : vDeep - vLow.y * 1.16;
		float rust = smoothstep( 0.50, 0.64, n1 * 0.62 + n2 * 0.22 + 0.16 * aN( vec2( q.x * 9.0, q.y * 0.6 ) ) + 0.10 * smoothstep( 0.4, 1.6, down ) );
		con = mix( con, mix( vec3( 0.090, 0.034, 0.013 ), vec3( 0.150, 0.066, 0.026 ), n2 ), rust * ( plate > 0.5 ? 0.10 : 0.80 ) );
		float lipS = plate > 0.5 ? min( vCell.y + 0.265, 0.805 - vCell.y ) : 1.0;
		float jag = 0.012;
		float open = ( 1.0 - smoothstep( 0.004, 0.010 + px, e ) ) * ( 1.0 - isSide );
		float arris = max( smoothstep( 0.030 + px, 0.012, e ) * ( 1.0 - isSide ), smoothstep( 0.030 + px, 0.012, lipS ) ) * smoothstep( 0.35, 0.55, aN( q * 6.0 ) );
		con += vec3( 0.105, 0.108, 0.112 ) * arris * mid;
		con *= 1.0 - 0.9 * open;
		if ( plate < 0.5 && deck < 0.5 ) {
			/* the nick that says which way up, a rib, and the seam of the mould */ float nick = max( smoothstep( 0.035 + px0, 0.028, abs( down - 0.24 ) ), smoothstep( 0.022 + px0, 0.016, abs( down - 0.37 ) ) );
			con *= 1.0 - 0.85 * nick;
			con += vec3( 0.055 ) * smoothstep( 0.012 + px0, 0.004, abs( down - 0.285 ) ) * mid;
			float seam = smoothstep( 0.012 + px0, 0.004, abs( isSide > 0.5 ? vLow.z : vCell.x - 0.05 ) );
			con += vec3( 0.030, 0.029, 0.028 ) * seam * mid;
			con *= mix( 1.0, 0.45, smoothstep( 0.8, 3.0, vDeep ) );
		}
		if ( under > 0.5 ) con = vec3( 0.03 );
		if ( deck > 0.5 ) {
			/* a tread plate */ vec2 g = fract( vec2( q.x + q.y, q.x - q.y ) * 3.2 ) - 0.5;
			float way = step( 0.5, fract( ( floor( ( q.x + q.y ) * 3.2 ) + floor( ( q.x - q.y ) * 3.2 ) ) * 0.5 ) );
			vec2 g2d = mix( g, g.yx, way );
			con += vec3( 0.050, 0.051, 0.054 ) * smoothstep( 0.02 + px0 * 3.0, 0.0, abs( g2d.x ) - 0.08 ) * smoothstep( 0.36, 0.30, abs( g2d.y ) ) * mid;
		}
		${CRACKED}
		${finish("pc *= mix( 1.0, 0.90 + 0.16 * n3, near * ( 1.0 - hot ) * ( 1.0 - uPlain ) );")}`,
	emit: ROAD.emit,
};

/** What the road can be made of (`words.blocks`). */
export const SLABS: Record<"road" | "stone" | "iron", Slab> = {
	road: ROAD,
	stone: STONE,
	iron: IRON,
};
/** What it is made of. */
export const SLAB: Slab = ROAD;
