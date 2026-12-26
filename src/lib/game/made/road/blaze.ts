// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The light a word burns in, behind whoever it was said of. It is air with
 * light in it and not a shape stuck on the sky: the shape is only where the
 * light is thickest. So one edge is hard where it is cut off by something near
 * and soft where it runs out into the dust, no two of its layers end in the
 * same place, it is brighter towards where it comes from, slow folds go through
 * it, and the dusk lies across the foot of it. `BLAZE` goes into the air every
 * material and the sky read (`light.ts`); `BLEED` and `POOL` are what it does
 * to what stands before it: it eats the edges, and it lies on the ground.
 */
export const BLAZE = /* glsl */ `
	/** How far out a point lies in the shape of a word, 0 in the heart, 0.72 at the edge. 1 a spark, 2 tongues, 3 splinters of ice, 4 a low sun behind blinds, 5 jaws, 6 iron plates, 7 torn sheets, 8 paint running, 9 cracked clay, 10 first light over cloud. */
	float aR( float n ) {
		return fract( sin( n * 127.1 + 3.7 ) * 4375.85 );
	}
	float splinter( vec2 p, float an, float n, float turn, float len, float thin ) {
		float q = an * n + turn;
		float i = floor( q );
		float a = ( i + 0.5 + 0.5 * ( aR( i + n ) - 0.5 ) - turn ) / n * 6.2832;
		vec2 d = vec2( sin( a ), cos( a ) );
		float u = dot( p, d );
		return max( u, 0.0 ) / ( len * ( 0.45 + 0.75 * aR( i * 3.0 + n ) ) ) + abs( p.x * d.y - p.y * d.x ) / ( thin * ( 0.6 + 0.8 * aR( i + 9.0 ) ) );
	}
	float blazeShape( vec2 p, float id, float t ) {
		float l = length( p ), an = atan( p.x, p.y ) / 6.2832;
		if ( id < 1.5 ) return min( l * 1.7, min( abs( p.x ) * 7.0 + abs( p.y ) * 0.50, abs( p.y ) * 7.0 + abs( p.x ) * 0.50 ) + 0.10 );
		if ( id < 2.5 ) {
			float y = p.y + 0.5;
			float g = aN( vec2( p.x * 3.4 + 9.0, y * 1.2 - t * 1.5 ) ) * 0.95 + aN( vec2( p.x * 8.0 + 3.0, y * 2.4 - t * 2.6 ) ) * 0.42 - 0.66;
			return length( vec2( p.x * 1.05, p.y < 0.0 ? p.y : p.y * 0.60 ) ) + g * smoothstep( -0.5, 1.1, p.y ) * 0.95;
		}
		if ( id < 3.5 ) return 0.72 * min( l * 1.45, min( splinter( p, an, 9.0, 0.3, 1.75, 0.20 ), splinter( p, an, 17.0, 0.1, 1.05, 0.12 ) ) );
		if ( id < 4.5 ) {
			float b = p.y * 6.5 + t * 0.12;
			float s = smoothstep( 0.35, -0.75, p.y );
			return l * 0.92 + step( 1.0 - 0.55 * s, fract( b ) ) * 0.62 * step( 0.02, s );
		}
		if ( id < 5.5 ) {
			/* a throat with the light at the bottom of it, wider than he is. The teeth are only what stands in its way: long, short, leaning, none like the next, sharp at the point and lost in the light at the root, and it is slowly closing */
			float x = p.x / 1.62;
			float h = 0.94 * ( 0.94 + 0.06 * sin( t * 0.55 ) ) * sqrt( max( 0.0, 1.0 - x * x ) );
			float up = step( 0.0, p.y );
			float y = abs( p.y );
			float q = ( p.x + ( h - y ) * ( aR( floor( p.x * 0.9 ) + 3.0 ) - 0.5 ) * 0.5 ) * 2.2 + 0.46 * sin( p.x * 2.9 + up * 2.0 + 0.7 ) + up * 0.43 + 20.0;
			float i = floor( q );
			float mid = 0.30 + 0.40 * aR( i + up * 40.0 );
			float f = fract( q );
			float tri = clamp( ( f < mid ? f / mid : ( 1.0 - f ) / ( 1.0 - mid ) ) * 1.25 - 0.12, 0.0, 1.0 );
			float len = aR( i * 2.0 + up * 17.0 );
			/* some are broken off short */ float tip = h * ( 1.0 - ( 0.20 + 0.72 * len * len ) * tri );
			float dim = aR( i * 3.0 + up * 11.0 + 5.0 );
			/* one tooth stands near and is sharp, the next is far back in the dust */ float bite = smoothstep( 0.0, mix( 0.014, 0.62, smoothstep( 0.30, 0.95, dim ) ), y - tip ) * smoothstep( h + 0.10, h - 0.16, y );
			return max( l * 0.70, 0.72 + ( y - h - 0.01 ) * 1.1 ) + ( 0.30 + 0.26 * l ) * bite * step( 0.02, tri );
		}
		if ( id < 6.5 ) {
			/* plates of iron, not teeth of a wheel: each its own length, and it goes round a notch at a time */ float q = an * 14.0 + ( floor( t * 0.6 ) + smoothstep( 0.0, 0.10, fract( t * 0.6 ) ) ) * 0.5833;
			float i = mod( floor( q ), 14.0 );
			float e = 0.56 + 0.80 * aR( i + 2.0 );
			float gap = smoothstep( 0.05, 0.02, abs( fract( q ) - 0.04 ) * l );
			return max( l * 0.80 / mix( e, 1.0, smoothstep( 0.62, 0.45, l ) ), gap * 0.80 * smoothstep( 0.46, 0.50, l ) );
		}
		if ( id < 7.5 ) {
			vec2 a = vec2( p.x * 0.985 - p.y * 0.17, p.y * 0.985 + p.x * 0.17 );
			vec2 b = vec2( p.x * 0.97 + p.y * 0.24, p.y * 0.97 - p.x * 0.24 );
			float g = ( aN( p * 5.0 ) - 0.5 ) * 0.10 + ( aN( p * 17.0 ) - 0.5 ) * 0.05;
			return min( max( abs( a.x ) * 0.66, abs( a.y ) * 0.86 ), max( abs( b.x ) * 0.86, abs( b.y ) * 0.70 ) ) + g;
		}
		if ( id < 8.5 ) {
			float c = p.x * 6.0;
			float i = floor( c );
			float d = aR( i ) * 1.7 + 0.12 * sin( t * 0.7 + i * 2.0 );
			return length( vec2( p.x, p.y < 0.0 ? p.y / ( 1.0 + max( 0.0, d ) ) : p.y ) );
		}
		if ( id < 9.5 ) {
			/* a pan of dry mud: plates with straight sides, and the dark between them wider the further out */ vec2 g = p * 1.25 + ( vec2( aN( p * 0.9 + 4.0 ), aN( p * 0.9 + 31.0 ) ) - 0.5 ) * 1.7;
			vec3 e = abs( fract( vec3( g.x + 0.21, dot( g, vec2( 0.5, 0.866 ) ), dot( g, vec2( -0.5, 0.866 ) ) + 0.37 ) * vec3( 1.0, 1.15, 0.9 ) ) - 0.5 );
			float b = 0.5 - max( e.x, max( e.y, e.z ) );
			return l * 0.92 + 0.55 * smoothstep( 0.022 + 0.030 * l, 0.008 + 0.016 * l, b ) * smoothstep( 0.10, 0.45, l );
		}
		/* a sun not quite up, and banks of cloud before it, each with a hard bright back */ vec2 top = vec2( - 0.06, - 0.40 ) + ( vec2( aN( vec2( p.x * 1.6 + t * 0.03, 3.0 ) ), aN( vec2( p.x * 2.1 + 5.0 - t * 0.02, 9.0 ) ) ) - 0.5 ) * 0.62 + ( aN( vec2( p.x * 5.2, 14.0 ) ) - 0.5 ) * 0.22;
		vec2 in2 = smoothstep( vec2( 0.006 ), vec2( -0.006 ), p.yy - top ) * smoothstep( vec2( -0.55 ), vec2( 0.0 ), p.yy - top );
		float s = length( vec2( p.x * 0.80, p.y + 0.06 ) );
		return s * mix( 1.15, 0.84, smoothstep( 0.2, 0.7, s ) ) + 0.36 * ( in2.x + in2.y );
	}
	/** One bank of lit dust, seen from \`eye\`. */
	vec3 wordBank( vec3 c, vec3 eye, vec3 ray, float d, float keep, vec4 A, vec4 N, vec4 C ) {
		if ( C.w < 0.004 ) return c;
		vec3 n = vec3( N.x, 0.0, N.y );
		float den = dot( ray, n );
		if ( den < 0.02 ) return c;
		float s = dot( A.xyz - eye, n ) + N.z;
		float w = smoothstep( s, s + N.w, d * den ) * keep * C.w;
		if ( w < 0.004 ) return c;
		vec3 was = c;
		vec3 q = eye + ray * ( ( s + N.w * 0.5 ) / den ) - A.xyz;
		vec2 uv = vec2( q.z * N.x - q.x * N.y, q.y ) / A.w;
		float t = uAir[ 14 ].w;
		if ( uAir[ 18 ].y > 0.002 ) {
			// the first instant of a big word: it goes out from behind him over the whole sky, in torn sheets, and then runs back into the burst
			vec4 K = uAir[ 18 ];
			float rr = length( uv ) * A.w;
			float an = atan( uv.x, uv.y );
			float tear = ( aN( vec2( an * 2.2 + 30.0, rr * 0.03 ) ) - 0.5 ) * 0.5 * smoothstep( 14.0, 70.0, K.x ) + ( aN( vec2( an * 9.0 + 60.0, rr * 0.06 ) ) - 0.5 ) * 0.30 + ( aN( vec2( an * 23.0 + 90.0, rr * 0.1 ) ) - 0.5 ) * 0.12;
			float tk = 1.0 - smoothstep( 0.985, 1.0, rr * ( 1.0 + tear ) / K.x );
			if ( tk > 0.0 ) {
				float cl = aN( vec2( ray.x * 2.4 - ray.z * 1.4 + 5.0, ray.y * 11.0 ) ) * 0.50 + aN( vec2( ray.x * 5.0 - ray.z * 3.0 + 3.0 * aN( vec2( ray.y * 16.0, ray.x * 2.0 ) ), ray.y * 38.0 ) ) * 0.32 + aN( vec2( ray.x * 12.0 - ray.z * 7.0 + 4.0 * aN( vec2( ray.y * 30.0, 3.0 ) ), ray.y * 120.0 ) ) * 0.18 + ray.y * 0.50;
				vec3 k0 = mix( C.rgb, C.rgb * C.rgb, 0.12 );
				k0 = mix( k0, C.rgb * 0.74, smoothstep( 0.50, 0.515, cl ) );
				k0 = mix( k0, C.rgb * C.rgb * 0.46, smoothstep( 0.68, 0.695, cl ) );
				float lines = smoothstep( 0.66, 0.70, aN( vec2( an * 26.0, 4.0 ) ) ) * smoothstep( 0.8, 2.4, length( uv ) );
				k0 = mix( k0, mix( C.rgb, uAir[ 9 ].rgb, 0.45 ), lines * 0.5 * ( 1.0 - smoothstep( 0.68, 0.70, cl ) ) );
				c = mix( c, k0, tk * K.y * keep * smoothstep( s, s + N.w, d * den ) * mix( 0.70, 1.0, smoothstep( 60.0, 240.0, d ) ) );
			}
		}
		vec4 S = uAir[ 10 ];
		float shaped = step( 0.5, uAir[ 61 ].x );
		float L = uAir[ 15 ].y;
		{
			float far = length( vec2( uv.x / mix( max( S.x, 1.0 ), 1.0, max( shaped, L ) ), uv.y ) );
			if ( far > 2.75 ) return c;
		}
		vec4 F = uAir[ 11 ];
		vec2 g = uv * F.xy + F.zw;
		float hp = uAir[ 15 ].x;
		float torn = hp > 0.99 || shaped > 0.5 || L > 0.98 ? 0.0 : aN( g ) * 0.58 + aN( g * 2.7 + 7.0 ) * 0.28 + aN( g * 7.3 + 3.0 ) * 0.14 - 0.5;
		float heap = 0.6;
		float r = length( vec2( uv.x / S.x, uv.y ) );
		float r0 = r;
		float ang = atan( uv.x, uv.y + 0.55 );
		if ( hp > 0.01 && shaped < 0.5 && L < 0.98 ) {
			float a2 = atan( uv.x / S.x, uv.y + 0.45 );
			vec3 bl = 1.0 - abs( vec3( aN( vec2( a2 * 2.6 + 11.0, r0 * 0.55 - t * 0.10 ) ), aN( vec2( a2 * 7.0 + 5.0, r0 * 1.1 - t * 0.16 ) ), aN( vec2( a2 * 17.0 + 2.0, r0 * 2.4 - t * 0.22 ) ) ) - 0.5 ) * 2.0;
			bl *= bl;
			float d0 = length( vec2( uv.x / S.x, uv.y + 0.45 ) );
			bl = mix( vec3( 0.4 ), bl, smoothstep( vec3( 0.25, 0.55, 0.8 ), vec3( 0.9, 1.2, 1.4 ), vec3( d0 ) ) );
			/* the folds run out from one point, and are not seen to */ heap = bl.x * 0.52 + bl.y * 0.32 + bl.z * 0.16;
		}
		r += mix( torn, ( 0.75 - heap * 1.25 ), hp ) * S.y;
		{
			float id = uAir[ 61 ].x;
			vec3 B = uAir[ 62 ].xyz;
			vec2 p = uv;
			if ( B.x > 0.01 ) {
				/* below the water it is a row of slats that will not hold still */ float dn = uAir[ 61 ].w - ( q.y + A.y );
				if ( dn > 0.0 ) p.x += ( aN( vec2( floor( dn * 1.7 ) * 3.7, t * 0.5 ) ) - 0.5 ) * 1.1 * B.x * min( 1.0, dn * 0.5 + 0.3 );
			}
			if ( id > 0.5 ) {
				r = blazeShape( p, id, t );
				r0 = length( p );
			}
			else if ( B.x > 0.01 ) r += length( vec2( p.x / S.x, p.y ) ) - r0;
			if ( B.y > 0.01 ) {
				/* hung from a lamp out of sight: outside its cone it is darker, and the side of the cone is no line */ float cw = 0.34 + 0.62 * ( 1.5 - uv.y );
				r = mix( r, r + 0.75 * smoothstep( 0.80, 1.45, abs( uv.x ) / max( 0.05, cw ) + 0.18 * ( aN( vec2( uv.x * 2.0, uv.y * 1.5 + t * 0.06 ) ) - 0.5 ) ) + 1.6 * smoothstep( -1.0, -1.6, uv.y ), B.y );
			}
			if ( B.z > 0.01 ) {
				/* fed from below */ r += B.z * ( - 0.34 * smoothstep( 0.5, -0.9, uv.y ) + ( aN( vec2( uv.x * 4.0, uv.y * 1.3 - t * 1.3 ) ) - 0.45 ) * mix( 0.55, 0.22, shaped ) * smoothstep( 0.0, 1.0, uv.y ) );
			}
		}
		/* the word breaks out of the plain round that stood there: it runs outward from the middle, and what it has passed has the word's own shape */ float turn = shaped > 0.5 ? uAir[ 61 ].z : 1.0;
		float lead = 0.0;
		if ( turn < 0.999 ) {
			float f = turn * 2.3;
			float ragged = r0 + 0.22 * ( aN( vec2( ang * 5.0 + 11.0, 2.0 + t * 0.2 ) ) - 0.5 );
			r = mix( r, r0 * 0.80, smoothstep( f - 0.34, f, ragged ) );
			lead = exp( - pow( ( ragged - f + 0.16 ) / 0.09, 2.0 ) ) * ( 1.0 - turn ) * step( r0, 1.3 );
		}
		r = mix( r, r0 * 0.80, L );
		float r1 = min( r, 9.0 );
		/* what goes through it: large, slow, and never the same twice */ float slow = aN( uv * 0.95 + vec2( 3.0 + t * 0.045, uAir[ 61 ].x * 5.0 - t * 0.03 ) );
		float fold = aN( vec2( ang * 2.6 + slow * 1.6 + 40.0, length( uv ) * 1.7 - t * 0.17 ) );
		// layers of heavier dust lie across it, low down, and drift
		float ly = uv.y > 0.55 ? 0.0 : aN( vec2( q.x * 0.045 + q.z * 0.045 + t * 0.05, q.y * 0.42 / max( A.w * 0.07, 0.6 ) ) );
		float lay = smoothstep( 0.53, 0.56, ly ) * smoothstep( 0.55, -0.35, uv.y );
		float ring = 0.0;
		if ( S.w > 0.0 ) {
			vec3 o = abs( vec3( r ) - uAir[ 12 ].xyz );
			vec3 k = ( 1.0 - smoothstep( vec3( 0.6 ), vec3( 1.0 ), o / uAir[ 12 ].w ) ) * step( vec3( 0.02 ), uAir[ 12 ].xyz ) * ( 1.0 - smoothstep( vec3( 0.7 ), vec3( 2.3 ), uAir[ 12 ].xyz ) );
			ring = max( k.x, max( k.y, k.z ) ) * S.w;
		}
		/* where the edge is hard and where it runs out: it changes along it, and what is hard outside is soft within */ float away = smoothstep( 0.36, 0.66, slow + 0.16 * uv.y );
		float stir = ( fold - 0.5 ) * 0.10;
		float e1 = mix( 0.008, 0.26, away * away ), e0 = mix( 0.12, 0.010, away ), e2 = mix( 0.05, 0.40, away );
		float g0 = 1.0 - smoothstep( 0.36 - e0, 0.36 + e0, r1 + stir * 0.35 );
		float g1 = 1.0 - smoothstep( 0.72 - e1 * 0.6, 0.72 + e1, r1 );
		float dawn = step( 9.5, uAir[ 61 ].x );
		float sun = length( vec2( uv.x, uv.y + 0.02 ) );
		float g2 = 1.0 - smoothstep( 1.06 - e2 * 0.5, 1.06 + e2, r1 - stir * 1.6 );
		float g3 = exp( - max( r1 - 0.60, 0.0 ) * 1.55 ) * smoothstep( 3.0, 1.2, length( uv ) );
		/* brighter towards where it comes from, in two or three flat steps that the folds pull about */ /* first light: a round sun, and no folds in the air round it; its foot has not cleared the mist yet */ if ( dawn > 0.5 ) g0 = ( 1.0 - smoothstep( 0.292, 0.306, sun ) ) * smoothstep( -0.20, 0.16, uv.y ) * step( r1, 0.9 );
		float heat = clamp( 1.0 - mix( r1, max( sun, r1 - 0.30 ), dawn ) / 0.95 + ( fold - 0.5 ) * 0.42 * ( 1.0 - dawn ), 0.0, 1.0 );
		vec3 deep = mix( C.rgb, C.rgb * C.rgb, 0.60 );
		vec3 k = mix( C.rgb * C.rgb * 0.62, deep * 0.88, g2 );
		vec3 body = mix( deep * 0.96, C.rgb, smoothstep( 0.20 - 0.15 * dawn, 0.23 + 0.03 * dawn, heat ) );
		body = mix( body, mix( C.rgb, uAir[ 9 ].rgb, 0.30 ), smoothstep( 0.47, 0.50, heat ) * 0.85 );
		k = mix( k, body, g1 );
		k = mix( k, mix( uAir[ 9 ].rgb, C.rgb, 0.10 * smoothstep( 0.1, 0.36, r1 ) ), g0 );
		float a = g3 * 0.62;
		a = max( a, g2 * mix( 0.62, 0.78, fold ) );
		a = mix( a, 0.94, g1 );
		a = mix( a, 0.98, g0 );
		if ( S.w > 0.0 ) {
			float rw = abs( fract( r * 5.5 - t * 1.1 ) - 0.5 );
			float re = mix( 0.02, 0.16, away );
			k *= 1.0 - 0.27 * S.w * smoothstep( 0.32 - re, 0.32 + re, rw ) * ( 1.0 - g0 );
		}
		k = mix( k, uAir[ 9 ].rgb, ring * 0.75 );
		a = max( a, ring * 0.8 );
		// beams: it is thrown past whoever stands in it, in straight edges from one point low behind him, and dies as it goes
		float bz = max( S.z, 0.34 * shaped ) * smoothstep( -0.25, 0.1, uv.y ) * ( 1.0 - g1 );
		if ( bz > 0.01 ) {
			float b1 = aN( vec2( ang * 4.2 + t * 0.035, 3.5 ) );
			float bm = smoothstep( 0.54, 0.72, b1 ) * ( 0.75 + 0.5 * step( 0.66, b1 ) );
			bm *= smoothstep( 2.8, 0.7, r0 ) * smoothstep( 0.6, 1.5, length( vec2( uv.x, uv.y + 0.55 ) ) ) * bz;
			k = mix( k, mix( C.rgb, uAir[ 9 ].rgb, 0.25 * bm ), bm * 0.8 );
			a = max( a, a + ( 1.0 - a ) * bm * 0.52 );
		}
		k = mix( k, uAir[ 9 ].rgb, lead * 0.75 );
		if ( L > 0.001 ) {
			/* the plain light of a place, before anything has been said: one round. It is near on one side and far on the other, so its edge is a line here and dust there */ float far = smoothstep( 0.30, 0.62, slow + 0.10 * uv.y );
			float ed = mix( 0.012, 0.32, far * far );
			float d1 = 1.0 - smoothstep( 1.0 - ed * 0.5, 1.0 + ed, r0 + stir * 0.3 * far );
			float q0 = 1.0 - smoothstep( 0.80 - ed * 0.4, 0.812 + ed * 0.8, r0 );
			g1 = mix( g1, q0, L );
			g2 = mix( g2, d1, L );
			g3 = mix( g3, max( d1, g3 * 0.45 ), L );
			vec3 pk = mix( C.rgb * mix( 0.55, 0.76, d1 ), C.rgb, smoothstep( 0.24, 0.27, heat ) );
			pk = mix( pk, mix( C.rgb, uAir[ 9 ].rgb, 0.5 ), smoothstep( 0.52, 0.55, heat ) );
			k = mix( k, pk, L );
			a = mix( a, max( d1 * 0.96, g3 * 0.42 ), L );
		}
		/* whoever is pale or burning stands before the dusk: the light keeps its shape, and goes down towards the middle, where he is */ {
			float pit = smoothstep( 1.02, 0.30, length( vec2( uv.x * 0.86, uv.y ) ) + ( slow - 0.5 ) * 0.30 + stir );
			vec3 dk = mix( C.rgb * C.rgb * 0.12, was, 0.22 );
			k = mix( k, mix( min( k * 1.22 + 0.03, 1.0 ), dk, pit * 0.92 ), uAir[ 62 ].w );
		}
		k *= mix( 1.0, 0.80 + 0.30 * smoothstep( 0.15, 0.7, heap ), hp * ( 1.0 - g0 ) );
		// each heap is darker where it folds into the next
		/* the dusk lies across the foot of it, in front */ {
			vec3 hz = mix( was, C.rgb * C.rgb * 0.62, 0.55 );
			k = mix( k, hz, lay * mix( 0.62, 0.0, g0 ) * ( 0.35 + 0.65 * shaped ) );
			a *= 1.0 - 0.25 * lay;
		}
		/* the light is inside what is there, and not in front of it */ float kept = uAir[ 23 ].z;
		if ( kept > 0.0 ) {
			float l = dot( was, vec3( 0.3, 0.59, 0.11 ) );
			vec3 thru = was * 0.25 + k * smoothstep( 0.02, 0.55, l * 1.5 ) * ( 0.55 + 0.9 * l );
			k = mix( k, thru, kept );
		}
		return mix( c, k, a * w );
	}
	/** What stands before it: light comes round its edges, and the air between it and the reader has a little in it, most of it low. */
	vec3 blazeBefore( vec3 c, vec3 ray, float d, float keep, float rim ) {
		vec4 C = uAir[ 6 ];
		if ( C.w * keep < 0.02 || uAir[ 61 ].x + uAir[ 15 ].y < 0.02 ) return c;
		vec4 A = uAir[ 0 ], N = uAir[ 3 ];
		vec3 n = vec3( N.x, 0.0, N.y );
		float den = dot( ray, n );
		if ( den < 0.02 ) return c;
		float s = dot( A.xyz - cameraPosition, n ) + N.z;
		float front = 1.0 - smoothstep( s - 0.5, s + N.w * 0.5, d * den );
		float close = smoothstep( s - A.w * 3.2, s - 0.5, d * den );
		if ( front * close < 0.01 ) return c;
		vec3 q = cameraPosition + ray * ( s / den ) - A.xyz;
		vec2 uv = vec2( q.z * N.x - q.x * N.y, q.y ) / A.w;
		if ( dot( uv, uv ) > 4.0 ) return c;
		float b = exp( - dot( uv, uv ) * 0.95 ) * C.w * keep * front * close * ( 1.0 - uAir[ 62 ].w * 0.7 );
		c = mix( c, mix( C.rgb, uAir[ 9 ].rgb, 0.35 ), b * rim * 0.80 );
		return c + ( 1.0 - c ) * C.rgb * b * ( 0.020 + 0.10 * smoothstep( 0.35, -0.75, uv.y ) * 0.6 );
	}
`;
/** Goes last into three's fog. */
export const BLEED =
	"gl_FragColor.rgb = blazeBefore( gl_FragColor.rgb, ray, d, gAir, gRim );";
/**
 * Goes last into three's lights: how much of a surface is edge, and the light
 * of the word where it lies on the ground.
 */
export const POOL = /* glsl */ `
#ifdef USE_FOG
	{
		vec4 PC = uAir[ 6 ];
		if ( PC.w > 0.02 && uAir[ 61 ].x + uAir[ 15 ].y > 0.02 ) {
			gRim = smoothstep( 0.62, 1.0, 1.0 - abs( dot( normal, normalize( vViewPosition ) ) ) + gEdge * 0.15 );
			vec3 wp = cameraPosition + vFogRay;
			vec2 g = ( wp.xz - uAir[ 0 ].xz ) / uAir[ 0 ].w;
			float fall = exp( - dot( g, g ) * 0.30 );
			float up = smoothstep( 0.15, 0.55, inverseTransformDirection( normal, viewMatrix ).y + gEdge * 0.3 );
			if ( fall * up > 0.02 ) {
				float pat = aN( wp.xz * 0.36 + vec2( uAir[ 14 ].w * 0.05, 0.0 ) );
				float ring = smoothstep( 0.30, 0.34, fall * ( 0.55 + 0.9 * pat ) ) * 0.55 + smoothstep( 0.55, 0.60, fall * ( 0.55 + 0.9 * pat ) ) * 0.45;
				gLamp += PC.rgb * PC.rgb * PC.w * up * ( 0.25 * fall + 0.75 * ring ) * 0.85 * ( 1.0 - 0.6 * uAir[ 62 ].w ) * ( uAir[ 61 ].x > 0.5 ? 1.0 : 0.22 );
				/* the plain round only just reaches the ground, and the shadow of whoever stands there stays */
			}
		}
	}
#endif`;
/**
 * The end's own light, a black sun: one disc the ball stands in the middle of.
 * Hard where it is near, and running out into the dust where it is not.
 */
export const SUN = /* glsl */ `
	float r = length( uv );
	if ( r > 3.2 ) continue;
	float t = uAir[ 14 ].w;
	float sl = aN( uv * 0.8 + vec2( 5.0 + t * 0.035, 2.0 - t * 0.02 ) );
	float away = smoothstep( 0.40, 0.68, sl + 0.10 * uv.y );
	float g = ( aN( uv * 3.4 + 3.0 ) - 0.5 ) * 0.055;
	float an = atan( uv.x, uv.y );
	float fo = aN( vec2( an * 2.6 + sl * 1.6 + 40.0, r * 1.5 - t * 0.16 ) );
	float d0 = 1.0 - smoothstep( 1.0 - 0.006 - 0.10 * away, 1.0 + 0.006 + 0.22 * away, r + g );
	float d1 = 1.0 - smoothstep( 1.34 - 0.01 - 0.16 * away, 1.34 + 0.01 + 0.36 * away, r + g * 2.2 );
	float d2 = exp( - max( 0.0, r - 1.05 ) * 1.5 ) * 0.55;
	float ly = uv.y > 0.4 ? 0.0 : smoothstep( 0.53, 0.56, aN( vec2( ( q.x + q.z ) * 0.045 - t * 0.05, q.y * 0.5 ) ) ) * smoothstep( 0.4, -0.5, uv.y );
	vec3 k = mix( C.rgb * 0.42, C.rgb * 0.62, d1 );
	float heat = 1.0 - r * 0.62 + ( fo - 0.5 ) * 0.5;
	vec3 bd = mix( C.rgb * 0.80, C.rgb * 0.98, smoothstep( 0.24, 0.27, heat ) );
	bd = mix( bd, C.rgb * 1.22 + vec3( 0.03, 0.05, 0.04 ), smoothstep( 0.52, 0.55, heat ) );
	k = mix( k, bd, d0 );
	k = mix( k, mix( c, C.rgb * 0.40, 0.6 ), ly * 0.5 );
	c = mix( c, k, max( max( d2, d1 * 0.80 ), d0 ) * w );
	continue;
`;
