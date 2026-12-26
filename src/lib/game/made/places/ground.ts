// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The surface under the road, for each place. Runs after the land has its
 * colour, inside the land's own shader: `tinted` is in the picture's own
 * colours and can be changed at will.
 */
import { NOISE } from "./surface";
export const GROUND_PARS = /* glsl */ `
	${NOISE}
	uniform vec4 uBorder;
	/* where one place ends and the next begins: x, which way, what the ground is before it and after it */
	vec3 gGlow = vec3( 0.0 );
	float gOpen = 1.0;
	uniform vec4 uVeil;
	/* which side of that line is not to be seen for what it is, and what it is shown as */
	float veiled( vec3 at ) {
		return uVeil.x == 0.0 ? 0.0 : step( 0.0, ( at.x - uBorder.x ) * uBorder.y * uVeil.x );
	}
	float surfAt( vec3 at ) {
		if ( veiled( at ) > 0.5 ) return uVeil.x > 0.0 ? uBorder.z : uBorder.w;
		return ( at.x - uBorder.x ) * uBorder.y < 0.0 ? uBorder.z : uBorder.w;
	}
	void ground( inout vec3 c, inout vec4 mk, vec3 at, float steep, float s, float t ) {
		/* on the side of a cliff the pattern runs down it, or it would be drawn out into stripes */ vec2 q = steep > 0.45 ? vec2( at.x + at.z, at.y ) : at.xz;
		float px = length( fwidth( at ) );
		float fine = 1.0 - smoothstep( 0.05, 0.22, px );
		float mid = 1.0 - smoothstep( 0.2, 1.1, px );
		/* what repeats is for the far land, above the line of the eye: behind the words and the rider the ground is plain */ float open = gOpen;
		vec3 plain = c;
		if ( s < 0.5 ) return;
		if ( s < 1.5 ) {
			/* the sea bed: ripples the last tide left, worm casts, weed, a skin of water */
			float w = k3( vec3( q * 0.16, 1.0 ) );
			float rp = sin( q.y * 1.7 + sin( q.x * 0.23 + w * 5.0 ) * 1.6 + w * 7.0 );
			float a = open * 0.5 * ( 1.0 - smoothstep( 0.3, 1.6, fwidth( q.y * 1.7 ) ) );
			c *= 0.74 + 0.5 * w;
			c *= 1.0 + 0.26 * rp * a;
			c = mix( c, vec3( 0.34, 0.52, 0.50 ), smoothstep( 0.55, 0.95, -rp ) * a * 0.35 );
			float weed = smoothstep( 0.60, 0.78, k3( vec3( q * vec2( 0.5, 1.4 ), 7.0 ) ) * 0.7 + k3( vec3( q * vec2( 3.0, 7.0 ), 2.0 ) ) * 0.35 );
			c = mix( c, vec3( 0.07, 0.13, 0.08 ), weed * mix( 0.22, 0.6, open ) );
			vec2 g = fract( q * 1.6 ) - 0.5;
			float r = k31( vec3( floor( q * 1.6 ), 2.0 ) );
			gEdge += rp * 0.35 * a;
		}
		else if ( s < 2.5 ) {
			/* rock, standing on nothing */
			float y = at.y + k3( at * 0.1 ) * 3.0;
			float bed = k3( vec3( y * 0.9, 1.0, 2.0 ) );
			float g = k3( at * 1.9 );
			float g2 = k3( at * 6.5 );
			vec3 rock = vec3( 0.50, 0.50, 0.36 ) * ( 0.5 + 0.7 * bed ) * ( 0.8 + 0.4 * g );
			float st = smoothstep( 0.25, 0.5, steep );
			c = mix( c * ( 0.70 + 0.5 * g + 0.25 * ( g2 - 0.5 ) * fine ), rock, st );
			float k = abs( k3( vec3( q * 0.6, 4.0 ) ) - 0.5 );
			c *= 1.0 - 0.6 * smoothstep( 0.03, 0.01, k ) * mid;
			float tuft = smoothstep( 0.62, 0.7, k3( vec3( q * 3.2, 6.0 ) ) );
			c = mix( c, vec3( 0.46, 0.56, 0.20 ), tuft * ( 1.0 - st ) * 0.7 * mid );
			gEdge += ( bed - 0.5 ) * 0.5 * st + ( g - 0.5 ) * 0.3;
		}
		else if ( s < 3.5 ) {
			/* a blanket: woven of rope, quilted, and mended by somebody with a needle as long as a tree */
			float cr = k3( vec3( q * vec2( 0.22, 0.5 ), 1.0 ) );
			float wx = sin( q.x * 5.0 ), wy = sin( q.y * 5.0 + step( 0.0, wx ) * 3.14 );
			float a = 0.4 * open * ( 1.0 - smoothstep( 0.4, 1.4, px * 5.0 ) );
			c *= 0.62 + 0.72 * cr;
			c *= 1.0 + 0.16 * wy * a;
			vec2 u = mat2( 0.96, 0.28, -0.28, 0.96 ) * q;
			float seam = rule( u.y / 17.0, 0.009 );
			c *= 1.0 - 0.55 * seam;
			float st = smoothstep( 0.075, 0.055, abs( fract( u.y / 17.0 + 0.5 ) - 0.5 ) * 2.0 ) * smoothstep( 0.13, 0.10, abs( fract( u.x / 1.6 ) - 0.5 ) );
			c = mix( c, vec3( 0.74, 0.75, 0.93 ), st * mid * 0.85 );
			float pt = k31( vec3( floor( u.x / 23.0 ), floor( u.y / 17.0 + 0.5 ), 3.0 ) );
			c = mix( c, c * vec3( 0.80, 0.78, 1.12 ), step( 0.72, pt ) );
			gEdge += ( cr - 0.5 ) * 0.4 + wy * 0.15 * a;
		}
		else if ( s < 4.5 ) {
			/* a crust on a fire. Plates of slag, and what is under them */
			float w = k3( vec3( q * 0.30, 1.0 ) );
			float k = abs( k3( vec3( q * 0.42 + w, 5.0 ) ) - 0.5 );
			float k2 = abs( k3( vec3( q * 1.5, 9.0 ) ) - 0.5 );
			float g = k3( vec3( q * 3.0, 2.0 ) );
			c *= 0.60 + 0.6 * w + 0.3 * ( g - 0.5 ) * mid;
			float deep = smoothstep( -7.0, -13.0, at.y );
			float breath = 0.75 + 0.25 * sin( t * 0.7 + w * 12.0 );
			float cr = smoothstep( 0.045 + deep * 0.10, 0.004, k ) + smoothstep( 0.03, 0.004, k2 ) * 0.3 * mid;
			c *= 1.0 - 0.6 * smoothstep( 0.09, 0.03, k );
			gGlow += mix( vec3( 0.40, 0.022, 0.010 ), vec3( 0.75, 0.060, 0.022 ), deep ) * cr * breath * ( 0.35 + 1.6 * deep );
			float skinK = k3( vec3( q * 0.10 + t * 0.03, t * 0.08 ) );
			gGlow += deep * vec3( 0.20, 0.012, 0.008 ) * smoothstep( 0.35, 0.75, skinK ) * 0.9;
			{
				float ak = min( 1.0, dot( gAns, vec3( 0.7 ) ) );
				gGlow = mix( gGlow, gAns * ( 1.5 * cr + 1.2 * deep * smoothstep( 0.30, 0.7, skinK ) ), ak );
			}
			/* it goes down while somebody stands before it */ gGlow *= ( 0.50 - 0.34 * uAir[ 61 ].y ) * mix( 0.55, 1.0, gOpen ) * ( 1.0 - 0.55 * deep );
			gEdge += ( g - 0.5 ) * 0.4 + ( w - 0.5 ) * 0.3;
		}
		else if ( s < 5.5 ) {
			/* snow over ice: cut by one wind, then stopped */
			float w = k3( vec3( q * 0.13, 1.0 ) );
			float cut1 = k3( vec3( q.x * 0.35 + q.y * 0.2, q.y * 2.6 - q.x * 0.3, 3.0 ) );
			float sh = smoothstep( 0.52, 0.60, cut1 ) * ( 1.0 - smoothstep( 0.4, 1.2, fwidth( q.y * 2.6 ) ) );
			c *= 0.93 + 0.10 * w;
			c = mix( c, c * vec3( 0.74, 0.85, 0.95 ), sh * 0.75 );
			vec2 id = floor( q * 9.0 );
			float sp = step( 0.985, k31( vec3( id, 4.0 ) ) ) * smoothstep( 0.35, 0.1, length( fract( q * 9.0 ) - 0.5 ) ) * fine;
			c = mix( c, vec3( 1.0 ), sp );
			gEdge += ( cut1 - 0.5 ) * 0.35;
		}
		else if ( s < 6.5 ) {
			/* salt: a floor of plates that dried from the middle, and past it water that is not there */
			vec2 g = q * 0.62;
			vec2 i = floor( g );
			vec2 f = fract( g );
			float d1 = 9.0, d2 = 9.0;
			for ( int y = -1; y <= 1; y++ ) for ( int x = -1; x <= 1; x++ ) {
				vec2 o = vec2( float( x ), float( y ) );
				float h = k31( vec3( i + o, 1.0 ) );
				vec2 r = o + vec2( h, fract( h * 17.3 ) ) - f;
				float d = dot( r, r );
				if ( d < d1 ) {
					d2 = d1;
					d1 = d;
				}
				else if ( d < d2 ) d2 = d;
			}
			float e = sqrt( d2 ) - sqrt( d1 );
			float a = 1.0 - smoothstep( 0.15, 0.6, px );
			float rim = smoothstep( 0.13, 0.03, e ) * a;
			c *= 0.94 + 0.10 * k3( vec3( q * 1.7, 3.0 ) );
			c = mix( c, vec3( 1.0, 0.95, 0.93 ), rim * mix( 0.30, 0.7, open ) );
			c *= 1.0 - 0.14 * smoothstep( 0.24, 0.13, e ) * ( 1.0 - rim ) * a;
			gEdge += rim * 0.3;
		}
		else {
			/* black glass with every sentence that ever ended here still in it, very faint */
			float w = k3( vec3( q * 0.1, 1.0 ) );
			float l = q.y * 0.9 + q.x * 0.02;
			float ln = floor( l );
			float sx = q.x * 0.62 + k31( vec3( ln, 3.0, 1.0 ) ) * 9.0;
			float word = step( 0.22, k31( vec3( floor( sx ), ln, 5.0 ) ) ) * step( 0.16, fract( sx ) );
			float tall = 0.16 + 0.12 * k31( vec3( floor( q.x * 4.0 ), ln, 2.0 ) );
			word *= mix( 1.0, step( 0.24, fract( q.x * 4.0 ) ), mid );
			float fw = fwidth( l );
			float line = smoothstep( tall, tall - max( 0.05, fw ), abs( fract( l ) - 0.5 ) ) * ( 1.0 - smoothstep( 0.35, 0.9, fw ) );
			c *= 0.7 + 0.5 * w;
			float lit = line * word * smoothstep( 0.30, 0.62, w + 0.12 * sin( t * 0.4 + q.x * 0.05 ) );
			c = mix( c, vec3( 0.80, 0.75, 0.66 ), lit * 0.40 );
			float k = abs( k3( vec3( q * 0.23, 8.0 ) ) - 0.5 );
			c *= 1.0 - 0.8 * smoothstep( 0.012, 0.003, k );
			gEdge += ( w - 0.5 ) * 0.2;
		}
		c = mix( mix( plain, vec3( dot( plain, vec3( 0.333 ) ) ), 0.2 ) * 0.82, c, 0.40 + 0.60 * open );
		gEdge *= 0.35 + 0.65 * open;
	}
`;
