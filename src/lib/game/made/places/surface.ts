// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What things are made of, up close. One function for every prop in every
 * place: the grain is measured in metres on the thing itself, so a hull forty
 * metres high has the same rivets as a bollard, and more of them. `c` is the
 * colour, `gEdge` roughens where light meets dark (see `road/light.ts`),
 * `gHeat` is light of its own. Every fine mark fades before it is smaller than
 * a pixel, so nothing crawls.
 */
import { GRAIN } from "../road/grain";
export const MAT = {
	none: 0,
	concrete: 1,
	plate: 2,
	strata: 3,
	ice: 4,
	plaster: 5,
	sea: 6,
	iron: 7,
	cloth: 8,
	bone: 9,
	ink: 10,
	fall: 11,
	salt: 12,
} as const;
export const NOISE = /* glsl */ `
	float k31( vec3 p ) {
		p = fract( p * vec3( 0.1031, 0.1130, 0.0973 ) );
		p += dot( p, p.yzx + 33.33 );
		return fract( ( p.x + p.y ) * p.z );
	}
	${GRAIN}
	float k3( vec3 p ) {
		return grain3( p );
	}
	/** A line every whole number of v, w wide, that thins out instead of flickering. */
	float rule( float v, float w ) {
		float d = abs( fract( v + 0.5 ) - 0.5 );
		float a = fwidth( v );
		return smoothstep( w + a, w, d ) * min( 1.0, w * 2.2 / max( a, 0.0001 ) );
	}
`;
/** `NOISE` goes before it. */
export const SURFACE = /* glsl */ `
	vec3 gHeat = vec3( 0.0 );
	float gWet = 0.0;
	void surface( inout vec3 c, vec3 p, vec3 n, float m, float t ) {
		vec3 a = abs( n );
		vec2 q = a.y > 0.72 ? p.xz : ( a.z > a.x ? p.xy : p.zy );
		float px = length( fwidth( p ) );
		float fine = 1.0 - smoothstep( 0.02, 0.09, px );
		float mid = 1.0 - smoothstep( 0.10, 0.45, px );
		float side = 1.0 - smoothstep( 0.5, 0.8, a.y );
		if ( m < 1.5 ) {
			/* concrete: poured in lifts against boards, tied, stained, spalled */
			float lift = floor( p.y / 2.4 );
			float w = k3( p * 0.5 );
			float run = k3( vec3( q.x * 1.3, p.y * 0.07, lift * 0.0 + p.z * 0.4 ) );
			float board = k31( vec3( floor( p.y / 0.3 ), lift, 3.0 ) );
			c *= 0.80 + 0.24 * w + ( board - 0.5 ) * 0.14 * mid * side;
			c *= 1.0 - 0.42 * smoothstep( 0.55, 0.8, run ) * side;
			c *= 1.0 - 0.5 * rule( p.y / 2.4, 0.018 ) * side;
			vec2 h = fract( vec2( q.x / 1.8, p.y / 1.2 + 0.25 ) ) - 0.5;
			float hole = smoothstep( 0.05, 0.035, length( h * vec2( 1.8, 1.2 ) ) );
			c *= 1.0 - 0.7 * hole * mid * side;
			float spall = smoothstep( 0.66, 0.70, k3( p * 0.9 + 4.0 ) * 0.7 + k3( p * 3.1 ) * 0.3 );
			c = mix( c, c * vec3( 0.80, 0.70, 0.60 ), spall );
			gEdge += ( k3( p * 2.2 ) - 0.5 ) * 0.35 - spall * 0.2;
		}
		else if ( m < 2.5 ) {
			/* ship's plate: strakes, rivets, rust that has run down from every seam */
			float row = floor( p.y / 1.7 );
			float bx = p.x / 4.6 + mod( row, 2.0 ) * 0.5 + k31( vec3( row, 1.0, 2.0 ) ) * 0.2;
			float tone = k31( vec3( floor( bx ), row, 7.0 ) );
			c *= 0.62 + 0.70 * tone;
			float seam = max( rule( p.y / 1.7, 0.02 ), rule( bx, 0.007 ) * side );
			c *= 1.0 - 0.55 * seam;
			vec2 r = vec2( fract( p.x / 0.34 ) - 0.5, ( abs( fract( p.y / 1.7 + 0.5 ) - 0.5 ) * 1.7 - 0.13 ) / 0.34 );
			float riv = smoothstep( 0.22, 0.12, length( r ) );
			c *= 1.0 + 0.35 * riv * fine * side;
			c *= 1.0 - 0.4 * smoothstep( 0.34, 0.24, length( r - vec2( 0.04, -0.10 ) ) ) * ( 1.0 - riv ) * fine * side;
			float run = k3( vec3( p.x * 1.7, p.y * 0.09, p.z * 0.6 ) ) * 0.65 + k3( vec3( p.x * 5.1, p.y * 0.22, 3.0 ) ) * 0.35;
			float patchy = k3( p * 0.22 + 5.0 );
			float rust = smoothstep( 0.52, 0.72, run * 0.6 + patchy * 0.5 );
			c = mix( c, vec3( 0.16, 0.055, 0.022 ) * ( 0.7 + 0.8 * run ), rust * 0.85 );
			c = mix( c, vec3( 0.40, 0.17, 0.06 ), smoothstep( 0.62, 0.8, run ) * rust * 0.6 );
			gEdge += ( tone - 0.5 ) * 0.16 + ( run - 0.5 ) * 0.2;
			gWet = 0.7;
		}
		else if ( m < 3.5 ) {
			/* rock laid down in beds, some hard, some soft, split by frost; moss on whatever faces up */
			float y = p.y + k3( p * vec3( 0.05, 0.02, 0.05 ) ) * 4.0 + k3( p * 0.4 ) * 0.5;
			float bed = k3( vec3( y * 0.62, 1.0, 2.0 ) );
			float thin = k3( vec3( y * 3.1, p.x * 0.05, 4.0 ) );
			c *= 0.58 + 0.62 * bed + 0.24 * ( thin - 0.5 ) * mid;
			c *= 1.0 - 0.30 * smoothstep( 0.06, 0.02, abs( bed - 0.5 ) ) * mid;
			float j = abs( k3( vec3( q.x * 0.5, p.y * 0.10, 9.0 ) ) - 0.5 );
			c *= 1.0 - 0.28 * smoothstep( 0.03, 0.008, j ) * side * mid;
			float g = k3( p * 3.5 );
			c *= 0.86 + 0.28 * g;
			float moss = smoothstep( 0.35, 0.6, n.y + ( k3( p * 0.8 ) - 0.5 ) * 0.8 );
			c = mix( c, vec3( 0.075, 0.115, 0.025 ) * ( 0.6 + g ), moss * 0.75 );
			gEdge += ( bed - 0.5 ) * 0.5 + ( g - 0.5 ) * 0.25;
		}
		else if ( m < 4.5 ) {
			/* ice: deep where it is thick, white where it has cracked, frost on every ledge */
			float d = k3( p * 0.35 );
			float k = abs( k3( p * vec3( 0.7, 0.45, 0.7 ) + 3.0 ) - 0.5 );
			float k2 = abs( k3( p * 2.3 + 8.0 ) - 0.5 );
			c *= 0.72 + 0.6 * d;
			c = mix( c, vec3( 0.86, 0.94, 1.0 ), smoothstep( 0.03, 0.006, k ) * 0.75 + smoothstep( 0.03, 0.01, k2 ) * 0.4 * mid );
			vec2 b = fract( q * 1.4 ) - 0.5;
			c = mix( c, vec3( 0.9 ), smoothstep( 0.12, 0.07, length( b + ( k31( vec3( floor( q * 1.4 ), 1.0 ) ) - 0.5 ) * 0.6 ) ) * step( 0.7, k31( vec3( floor( q * 1.4 ), 5.0 ) ) ) * fine * 0.8 );
			c = mix( c, vec3( 0.93, 0.97, 1.0 ), smoothstep( 0.25, 0.6, n.y + ( d - 0.5 ) * 0.6 ) );
			gHeat += gAns * ( 0.22 + 1.3 * smoothstep( 0.09, 0.01, k ) + 0.7 * smoothstep( 0.06, 0.01, k2 ) * mid );
			c = mix( c, c * 0.55 + gAns * 0.3, min( 1.0, dot( gAns, vec3( 0.6 ) ) ) );
			gEdge += ( d - 0.5 ) * 0.3;
			gWet = 0.8;
		}
		else if ( m < 5.5 ) {
			/* the sleepers: skin like old plaster. Pores, hairline cracks, dust settled on whatever faces up, damp run down from the eyes */
			float w = k3( p * 0.45 );
			float pore = k3( p * 7.0 );
			float pit = k3( p * 17.0 );
			float line = abs( k3( p * vec3( 1.1, 2.6, 2.6 ) + 2.0 ) + ( k3( p * 5.4 ) - 0.5 ) * 0.25 - 0.5 );
			c *= 0.88 + 0.18 * w + 0.12 * ( pore - 0.5 ) * mid;
			c *= 1.0 - 0.10 * smoothstep( 0.05, 0.0, line ) * mid;
			c *= 1.0 - 0.16 * smoothstep( 0.62, 0.78, pit ) * fine;
			float vein = abs( k3( p * vec3( 0.30, 0.42, 0.42 ) + 11.0 ) - 0.5 );
			c = mix( c, c * vec3( 0.78, 0.82, 0.98 ), smoothstep( 0.035, 0.008, vein ) * smoothstep( 0.5, 0.7, w ) * 0.6 );
			gEdge += ( w - 0.5 ) * 0.03 + ( pore - 0.5 ) * 0.10 * mid;
			gWet = 0.12;
		}
		else if ( m < 6.5 ) {
			/* the sea, standing up. Water climbs the face of it and thins towards the top, where the day comes through */
			float cap = c.r;
			float h = clamp( ( p.y + 4.0 ) / 40.0, 0.0, 1.0 );
			vec3 f = vec3( p.x * 0.10 + k3( p * 0.05 ) * 1.1, ( p.y - t * 5.0 ) * 0.022, 0.0 );
			float s = k3( f * 2.0 );
			float s2 = k3( f * vec3( 6.0, 5.0, 1.0 ) + 9.0 );
			float s3 = k3( f * vec3( 22.0, 9.0, 1.0 ) + 4.0 );
			cap = smoothstep( 0.42, 0.72, cap + ( s2 - 0.5 ) * 0.55 + ( s3 - 0.5 ) * 0.35 );
			c *= 0.55 + 0.6 * s + 0.35 * s2;
			float vein = smoothstep( 0.05, 0.0, abs( s * 0.6 + s2 * 0.4 - 0.5 ) );
			c = mix( c, vec3( 0.50, 0.78, 0.70 ), vein * ( 0.12 + 0.35 * h ) * ( 0.5 + s3 ) );
			float foam = smoothstep( 0.80 - 0.30 * h * h, 0.92, s3 * 0.35 + s2 * 0.4 + h * h * 0.42 );
			c = mix( c, vec3( 0.82, 0.93, 0.90 ), foam );
			foam = max( foam, cap );
			c = mix( c, vec3( 0.86, 0.96, 0.93 ) * ( 0.72 + 0.4 * s3 ), cap );
			/* and somebody is in there. Only when there is light behind him: a head with its jaw down, a long back that bends as it comes, a fin, two arms that trail, a tail like a sail */ float bx = mod( p.x - t * 2.4 + 85.0, 170.0 ) - 85.0;
			float spine = 26.0 + 4.6 * sin( bx * 0.062 - t * 0.9 ) * smoothstep( 40.0, -10.0, bx ) + 2.0 * sin( t * 0.4 );
			float by = p.y - spine;
			float wob = ( s2 - 0.5 ) * 1.1;
			float back = 5.4 * smoothstep( -64.0, -4.0, bx ) * smoothstep( 40.0, 20.0, bx ) + 1.7 * smoothstep( -66.0, -50.0, bx ) * smoothstep( 46.0, 34.0, bx );
			float d = abs( by ) - back;
			vec2 hd = vec2( bx - 44.0, by - 0.6 );
			d = min( d, length( hd * vec2( 0.62, 1.0 ) ) - 4.6 );
			float jaw = ( hd.x - 1.0 ) * 0.42;
			d = max( d, - ( abs( hd.y + 1.6 + jaw * 0.35 ) - max( 0.0, jaw ) ) );
			/* the mouth */
			float fin = max( by - back - 8.5 + ( bx - 8.0 ) * 0.55, max( - ( bx - 2.0 ) * 0.9, by - back - 7.5 ) );
			d = min( d, max( fin, - by ) );
			float ax = 26.0 - bx;
			float arm = abs( by + 4.5 + ax * 0.42 + 1.6 * sin( ax * 0.18 + t * 0.7 ) ) - 1.25 * smoothstep( 40.0, 10.0, ax );
			d = min( d, max( arm, max( - ax, ax - 40.0 ) ) );
			float tl = - 56.0 - bx;
			d = min( d, max( abs( by ) - tl * 0.85, max( - tl, tl - 13.0 + abs( by ) * 0.4 ) ) );
			float beast = smoothstep( 0.9, -0.7, d + wob );
			float eye = smoothstep( 0.75, 0.55, length( vec2( bx - 45.6, by - 2.4 ) ) );
			beast *= 1.0 - eye;
			float day = uAir[ 23 ].x;
			float in1 = 1.0 - 0.94 * beast;
			vec3 through = vec3( 0.10, 0.34, 0.29 ) * pow( h, 1.6 ) * ( 0.5 + s ) * day * day + gAns * ( 0.34 + 0.75 * h ) * ( 0.30 + 0.75 * s + 0.55 * vein ) * ( 0.55 + 0.45 * s2 );
			gHeat += through * in1 * ( 1.0 - foam * 0.6 ) + c * cap * 0.35 * day;
			c *= mix( 0.55, 1.0, in1 );
			gEdge += ( s2 - 0.5 ) * 0.5;
		}
		else if ( m < 7.5 ) {
			/* iron that has been too hot for too long: scale, pits, and a dull red where it goes down into the fire */
			float s = k3( p * vec3( 1.6, 0.5, 1.6 ) );
			float g = k3( p * 7.0 );
			float k = abs( k3( p * 0.9 + 6.0 ) - 0.5 );
			c *= 0.55 + 0.7 * s + 0.3 * g * fine;
			float scale = smoothstep( 0.58, 0.62, k3( p * 1.3 + 2.0 ) * 0.7 + g * 0.3 );
			c = mix( c, c * vec3( 1.8, 1.15, 0.8 ), scale );
			c *= 1.0 - 0.7 * smoothstep( 0.03, 0.01, k ) * mid;
			float bolt = smoothstep( 0.13, 0.09, length( ( fract( q / vec2( 1.4, 2.8 ) ) - 0.5 ) * vec2( 1.4, 2.8 ) ) );
			c *= 1.0 + 0.7 * bolt * mid * side;
			gEdge += ( s - 0.5 ) * 0.4 + ( g - 0.5 ) * 0.3;
			gWet = 0.35;
		}
		else if ( m < 8.5 ) {
			/* cloth: woven, creased, thin where it has been handled */
			float cr = k3( p * vec3( 0.5, 0.22, 0.5 ) );
			float weave = sin( q.x * 60.0 ) * sin( q.y * 60.0 );
			c *= 0.72 + 0.5 * cr + 0.10 * weave * fine;
			gEdge += ( cr - 0.5 ) * 0.7;
		}
		else if ( m < 9.5 ) {
			/* tooth: grown in rings, grooved, brown at the root, chipped at the edge */
			float s = k3( vec3( q.x * 2.4, p.y * 0.16, 2.0 ) );
			float s2 = k3( vec3( q.x * 9.0, p.y * 0.5, 5.0 ) );
			float ring = k3( vec3( p.y * 0.9, 1.0, 8.0 ) );
			c *= 0.60 + 0.5 * s + 0.22 * s2 * mid + 0.18 * ( ring - 0.5 );
			float k = abs( k3( vec3( q.x * 0.9, p.y * 0.12, 4.0 ) ) - 0.5 );
			c *= 1.0 - 0.75 * smoothstep( 0.03, 0.006, k );
			gEdge += ( s - 0.5 ) * 0.6;
			gWet = 0.5;
		}
		else if ( m < 10.5 ) {
			/* ink, dried */
			float s = k3( p * 0.12 );
			float k = abs( k3( p * 0.35 + 5.0 ) - 0.5 );
			c *= 0.7 + 0.6 * s;
			c *= 1.0 - 0.6 * smoothstep( 0.02, 0.005, k );
			gEdge += ( s - 0.5 ) * 0.2;
			gWet = 0.35;
			gClear = 1.0;
		}
		else if ( m < 11.5 ) {
			/* water falling */
			float s = k3( vec3( p.x * 3.0, ( p.y + t * 16.0 ) * 0.10, 1.0 ) );
			float s2 = k3( vec3( p.x * 9.0, ( p.y + t * 20.0 ) * 0.22, 3.0 ) );
			c *= 0.55 + 0.6 * s + 0.35 * s2;
			gHeat += c * 0.35;
		}
		else {
			/* salt: blown smooth, set in thin shells */
			float y = p.y + k3( p * 0.5 ) * 1.2;
			float s = k3( vec3( y * 2.0, 1.0, 3.0 ) );
			float g = k3( p * 5.0 );
			c *= 0.80 + 0.26 * s + 0.12 * g * fine;
			gEdge += ( s - 0.5 ) * 0.4;
		}
	}
`;
