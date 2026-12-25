// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What the road stands on inside the library: a viaduct over nothing, built of
 * shut books laid flat, eight leaves thick, on arches. It is laid as the
 * sentence is laid, and its working end is ragged. One ribbon of sections
 * across the road. The arches and the ragged end are cut in the shader, so a
 * longer road costs no more geometry than a short one.
 */
import * as THREE from "three";
import type { Track } from "../track";

/**
 * The top of it lies this far under the road's own line, and the floor this far
 * under that.
 */
export const DECK = 1.3;
export const DEEP = 27;
/**
 * Its edges, metres to the left of the road: near the reader, and on the far
 * side.
 */
export const NEAR = -2.7;
export const FAR = 7.4;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const STEP = 0.9;
const MOST = 170;
/**
 * Across: where, how far down, which way it faces (0 up, 1 to the reader, 2
 * away), and what it is (0 paving, 1 kerb, 2 wall, 3 an inner leaf).
 */
const PROFILE: [v: number, down: number, face: number, what: number][] = [
	[NEAR - 0.35, 0, 0, 0],
	[-0.6, 0, 0, 0],
	[FAR - 0.7, 0, 0, 0],
	[NEAR - 0.35, 0, 1, 1],
	[NEAR - 0.35, 0.62, 1, 1],
	[NEAR, 0.62, 1, 2],
	[NEAR, DEEP, 1, 2],
	...[-1.1, 0.6, 2.3, 4.0, 5.7].flatMap(
		(v) =>
			[
				[v, 0.62, 1, 3],
				[v, DEEP, 1, 3],
			] as [number, number, number, number][],
	),
	[FAR, -0.42, 2, 2],
	[FAR, DEEP, 2, 2],
	[FAR - 0.7, 0, 1, 1],
	[FAR - 0.7, -0.42, 1, 1],
	[FAR - 0.7, -0.42, 0, 1],
	[FAR, -0.42, 0, 1],
];
/** Which neighbours in the profile are joined. */
const JOIN = [
	[0, 1],
	[1, 2],
	[3, 4],
	[5, 6],
	[7, 8],
	[9, 10],
	[11, 12],
	[13, 14],
	[15, 16],
	[17, 18],
	[19, 20],
	[21, 22],
].filter(([, b]) => b < PROFILE.length);

/**
 * The channel a river comes through on, where there is no ground for it either:
 * a lip each side of the water, and the same arches under it.
 */
const CHANNEL: typeof PROFILE = [
	[-1, 0.95, 1, 1],
	[-1, -0.3, 1, 1],
	[-1, -0.3, 0, 1],
	[-2.5, -0.3, 0, 1],
	[-2.5, -0.3, 1, 1],
	[-2.5, 0.4, 1, 1],
	[-2.3, 0.4, 1, 2],
	[-2.3, DEEP, 1, 2],
	[1, 0.95, 2, 1],
	[1, -0.3, 2, 1],
	[1, -0.3, 0, 1],
	[2.5, -0.3, 0, 1],
	[2.5, -0.3, 2, 1],
	[2.5, 0.4, 2, 1],
	[2.3, 0.4, 2, 2],
	[2.3, DEEP, 2, 2],
	[-1.4, -0.03, 0, 4],
	[1.4, -0.03, 0, 4],
];
export class Viaduct {
	readonly mesh: THREE.Mesh;
	readonly uniforms = {
		uFrom: { value: -1e6 },
		uEnd: { value: 0 },
		uCut: { value: new THREE.Vector4(0, 0, 0, 0) },
		uIce: { value: 0 },
		uTime: { value: 0 },
	};
	private want = 0;
	private p = new THREE.Vector3();
	private a = new Float32Array(MOST);
	private n = 0;
	constructor(
		private profile = PROFILE,
		private join = JOIN,
	) {
		const PROFILE = profile;
		const JOIN = join;
		const R = PROFILE.length;
		const g = new THREE.BufferGeometry();
		for (const [k, s] of [
			["position", 3],
			["normal", 3],
			["at", 4],
		] as const) {
			const t = new THREE.BufferAttribute(new Float32Array(MOST * R * s), s);
			t.setUsage(THREE.DynamicDrawUsage);
			g.setAttribute(k, t);
		}
		const idx: number[] = [];
		for (let i = 0; i + 1 < MOST; i++) {
			for (const [a, b] of JOIN) {
				const p = i * R;
				const q = p + R;
				idx.push(p + a, q + a, p + b, q + a, q + b, p + b);
			}
		}
		g.setIndex(idx);
		const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
		m.customProgramCacheKey = () => "viaduct";
		m.onBeforeCompile = (s) => {
			Object.assign(s.uniforms, this.uniforms);
			s.vertexShader = s.vertexShader
				.replace(
					"#include <common>",
					`
#include <common>
						attribute vec4 at;
						varying vec4 vWhere;
						varying vec3 vPlace;
					`,
				)
				.replace(
					"#include <begin_vertex>",
					"#include <begin_vertex>\nvWhere = at; vPlace = position;",
				);
			s.fragmentShader = s.fragmentShader
				.replace(
					"#include <common>",
					/* glsl */ `
#include <common>
						varying vec4 vWhere;
						varying vec3 vPlace;
						uniform float uFrom;
						uniform float uEnd;
						uniform vec4 uCut;
						uniform float uIce;
						uniform float uTime;
						float vh( vec2 p ) {
							p = fract( p * vec2( 0.1031, 0.1137 ) );
							p += dot( p, p.yx + 19.19 );
							return fract( p.x * p.y * 7.31 );
						}
						float vn( vec2 p ) {
							vec2 i = floor( p );
							vec2 f = fract( p );
							f = f * f * ( 3.0 - 2.0 * f );
							return mix( mix( vh( i ), vh( i + vec2( 1.0, 0.0 ) ), f.x ), mix( vh( i + vec2( 0.0, 1.0 ) ), vh( i + 1.0 ), f.x ), f.y );
						}
					`,
				)
				.replace(
					"#include <color_fragment>",
					/* glsl */ `
						float u = vWhere.x;
						float y = vWhere.y;
						float v = vWhere.z;
						float what = floor( vWhere.w + 0.5 );
						float px = max( fwidth( u ), fwidth( what < 0.5 ? v : y ) );
						float mid = 1.0 - smoothstep( 0.10, 0.4, px );
						float fine = 1.0 - smoothstep( 0.02, 0.08, px );
						gEdge = 0.0;
						vec3 c;
						/* the arches, and the ring of books on end that holds each one up */ float P = 13.5;
						float ax = ( fract( u / P ) - 0.5 ) * P;
						float R = 4.5;
						float spring = 7.3;
						float ay = spring - y;
						float inside = ay > 0.0 ? R - length( vec2( ax, ay ) ) : R - abs( ax );
						float isWall = step( 1.5, what ) * step( what, 3.5 );
						if ( isWall > 0.5 && inside > 0.0 ) discard;
						float cell = 4.3;
						float row = floor( y / 0.66 );
						float col = floor( u / cell + vh( vec2( row, 2.0 ) ) * 3.0 );
						float raggedAt = what < 0.5 ? floor( v / 1.9 ) : row;
						float shift = what < 0.5 ? floor( u / 2.6 + vh( vec2( raggedAt, 5.0 ) ) ) : col;
						float bite = vh( vec2( shift, raggedAt ) );
						if ( u > uEnd - bite * ( what < 0.5 ? 3.0 : 2.0 + 0.35 * max( y, 0.0 ) ) || u < uFrom ) discard;
						if ( uCut.w > 0.0 ) {
							vec2 d = vPlace.xz - uCut.xy;
							float al = d.x * sin( uCut.z ) + d.y * cos( uCut.z );
							float aq = abs( d.x * cos( uCut.z ) - d.y * sin( uCut.z ) - sin( al * 0.1 ) * 2.2 * smoothstep( 4.0, 20.0, abs( al ) ) );
							if ( aq < uCut.w * ( 1.0 + 0.012 * abs( al ) ) + 0.7 + bite * 1.1 && y < 2.4 ) discard;
						}
						if ( what > 3.5 ) {
							/* the river: black water with the window in it, or ice with the dust of the place on it */ float r1 = vn( vec2( v * 1.6, u * 0.42 - uTime * 0.7 ) );
							float r2 = vn( vec2( v * 4.0, u * 1.3 - uTime * 1.3 ) );
							float cr = abs( vn( vPlace.xz * 0.42 + 3.0 ) - 0.5 ) + abs( vn( vPlace.xz * 1.3 ) - 0.5 ) * 0.25;
							c = mix( mix( vec3( 0.035, 0.052, 0.050 ), vec3( 0.10, 0.13, 0.12 ), step( 0.62, r1 * 0.6 + r2 * 0.4 ) ), mix( mix( vec3( 0.20, 0.27, 0.29 ), vec3( 0.40, 0.48, 0.49 ), vn( vPlace.xz * vec2( 0.5, 0.8 ) ) ), vec3( 0.72, 0.78, 0.78 ), smoothstep( 0.05, 0.02, cr ) ), uIce );
						}
						else if ( what < 0.5 ) {
							/* paving: covers taken off and laid down, printed side up here and there, worn along the middle */ vec2 k = vec2( u / 2.6 + vh( vec2( floor( v / 1.9 ), 5.0 ) ), v / 1.9 );
							vec2 id = floor( k );
							vec2 f = abs( fract( k ) - 0.5 );
							float j = max( smoothstep( 0.485 - px * 0.4, 0.497, f.x ), smoothstep( 0.478 - px * 0.5, 0.494, f.y ) );
							float t = vh( id + 3.0 );
							float n = vn( vec2( u * 0.7, v * 0.9 ) );
							float n2 = vn( vec2( u, v ) * 5.0 );
							c = mix( vec3( 0.235, 0.205, 0.155 ), vec3( 0.40, 0.355, 0.27 ), t * 0.6 + 0.4 * n );
							c *= 0.84 + 0.26 * n + 0.14 * n2 * fine;
							/* most are printed side up. The print has been walked off along the middle and is kept away from the words */ float line = v * 5.4;
							float ln = fract( line );
							float word = step( 0.26, vn( vec2( u * 4.6, floor( line ) * 7.0 ) ) ) * step( f.x, 0.40 ) * step( f.y, 0.39 );
							float ink = step( 0.30, t ) * word * smoothstep( 0.22, 0.30, ln ) * smoothstep( 0.68, 0.60, ln ) * smoothstep( 0.6, 2.4, v ) * ( 0.35 + 0.65 * vn( vec2( u, v ) * 0.6 + 3.0 ) );
							c *= 1.0 - 0.42 * ink * mid;
							/* a sheet or two standing proud at the joint, and a corner turned */ c *= 1.0 - 0.30 * smoothstep( 0.44, 0.452, max( f.x, f.y ) ) * fine;
							c *= 1.0 - 0.78 * j;
							vec2 cr = 0.5 - f;
							float dog = step( 0.80, vh( id + 8.0 ) ) * step( cr.x * 2.6 + cr.y * 1.9, 0.36 );
							c = mix( c, c * 0.55, dog * mid );
							float damp = smoothstep( 0.60, 0.74, vn( vec2( u * 0.23, v * 0.4 ) + 5.0 ) );
							c *= mix( vec3( 1.0 ), vec3( 0.72, 0.66, 0.58 ), damp );
							gEdge = ( n - 0.5 ) * 0.2;
						}
						else {
							float w = fract( u / cell + vh( vec2( row, 2.0 ) ) * 3.0 );
							float h = fract( y / 0.66 );
							float t = vh( vec2( col, row ) + 11.0 );
							float ends = min( w, 1.0 - w ) * cell;
							float spine = step( 0.62, t );
							float board = max( smoothstep( 0.17, 0.12, h ), smoothstep( 0.85, 0.90, h ) );
							float s1 = vn( vec2( u * 0.35, y * 16.0 ) );
							float s2 = vn( vec2( u * 0.7, y * 46.0 ) );
							vec3 leaf = mix( vec3( 0.30, 0.235, 0.145 ), vec3( 0.44, 0.36, 0.235 ), s1 ) * ( 0.75 + 0.4 * s2 * fine + 0.12 * ( 1.0 - fine ) );
							vec3 hide = mix( vec3( 0.055, 0.040, 0.028 ), vec3( 0.095, 0.075, 0.052 ), vh( vec2( col, row ) + 5.0 ) );
							c = mix( leaf, hide, max( board, spine ) );
							c *= 1.0 - 0.8 * smoothstep( 0.10 + px, 0.04, ends ) * mid;
							c *= 1.0 - 0.7 * smoothstep( 0.05 + px, 0.0, min( h, 1.0 - h ) * 0.66 ) * mid;
							float bands = spine * smoothstep( 0.07, 0.03, abs( fract( w * 5.0 ) - 0.5 ) * cell / 5.0 );
							c += bands * 0.03 * mid;
							if ( isWall > 0.5 && inside > -1.25 ) {
								float a = atan( ax, max( ay, 0.0 ) + 0.001 ) * R;
								if ( ay < 0.0 ) a = ay;
								float q = ay > 0.0 ? a / 0.74 : ay / 0.74;
								float vb = vh( vec2( floor( q ), floor( u / P ) ) );
								float vf = abs( fract( q ) - 0.5 );
								c = mix( mix( vec3( 0.05, 0.037, 0.026 ), vec3( 0.12, 0.094, 0.062 ), vb ), vec3( 0.40, 0.32, 0.20 ) * ( 0.7 + 0.5 * vn( vec2( q * 14.0, inside * 0.5 ) ) ), step( 0.70, vb ) );
								c *= 1.0 - 0.8 * smoothstep( 0.42, 0.48, vf ) * mid;
								c *= 1.0 - 0.7 * smoothstep( -1.13, -1.22, inside );
							}
							float wet = vn( vec2( u * 1.3, y * 0.10 ) );
							c *= 0.60 + 0.55 * wet;
							c *= 1.0 - 0.45 * smoothstep( 1.8, 0.7, y ) * isWall;
							if ( what > 2.5 ) c *= 0.35;
							if ( what < 1.5 ) c = mix( vec3( 0.10, 0.078, 0.054 ), vec3( 0.21, 0.168, 0.11 ), vn( vec2( u * 0.6, y * 3.0 ) ) ) * ( 1.0 - 0.7 * smoothstep( 0.06, 0.02, abs( fract( u / 3.4 ) - 0.5 ) * 3.4 ) * mid );
							gEdge = ( s1 - 0.5 ) * 0.3;
						}
						diffuseColor.rgb = c;
					`,
				)
				.replace(
					"#include <aomap_fragment>",
					`
#include <aomap_fragment>
						if ( vWhere.w > 3.5 ) {
							vec3 v2 = normalize( vFogRay );
							float fr = pow( 1.0 - max( -v2.y, 0.0 ), 3.0 );
							totalEmissiveRadiance += fr * mistColour( vec3( v2.x, -v2.y, v2.z ), fogColor ) * mix( 0.55, 0.28, uIce );
						}
					`,
				);
		};
		this.mesh = new THREE.Mesh(g, m);
		this.mesh.frustumCulled = false;
		this.mesh.receiveShadow = true;
		this.mesh.name = "viaduct";
		this.mesh.visible = false;
	}
	/**
	 * Lay it along the road from `u0` to `u1`, wherever `here` says there is no
	 * ground.
	 */
	lay(t: Track, u0: number, u1: number, here: (x: number) => boolean) {
		const PROFILE = this.profile;
		const JOIN = this.join;
		const g = this.mesh.geometry;
		const pos = g.getAttribute("position") as THREE.BufferAttribute;
		const nor = g.getAttribute("normal") as THREE.BufferAttribute;
		const at = g.getAttribute("at") as THREE.BufferAttribute;
		const R = PROFILE.length;
		const P = pos.array as Float32Array;
		const N = nor.array as Float32Array;
		const A = at.array as Float32Array;
		let n = 0;
		let from = 1e9;
		const first = Math.ceil(Math.max(u0, t.start) / STEP) * STEP;
		for (let u = first; u <= u1 + STEP && n < MOST; u += STEP) {
			t.land(u, this.p);
			const { x, y, z } = this.p;
			if (!here(x)) {
				if (n) {
					break;
				}
				continue;
			}
			from = Math.min(from, u);
			const h = t.heading(u);
			const sx = -Math.sin(h);
			const sz = -Math.cos(h);
			this.a[n] = u;
			PROFILE.forEach(([v, down, face, what], i) => {
				const j = (n * R + i) * 3;
				P[j] = x + sx * v;
				P[j + 1] = y - DECK - down;
				P[j + 2] = z + sz * v;
				N[j] = face ? (face === 1 ? -sx : sx) : 0;
				N[j + 1] = face ? 0 : 1;
				N[j + 2] = face ? (face === 1 ? -sz : sz) : 0;
				const k = (n * R + i) * 4;
				A[k] = u;
				A[k + 1] = down;
				A[k + 2] = v;
				A[k + 3] = what;
			});
			n++;
		}
		this.n = n;
		this.mesh.visible = n > 1;
		g.setDrawRange(0, Math.max(0, n - 1) * JOIN.length * 6);
		this.uniforms.uFrom.value = from;
		this.want = Math.min(u1, n ? this.a[n - 1] : u1);
		if (
			this.uniforms.uEnd.value > this.want ||
			this.want - this.uniforms.uEnd.value > 60
		) {
			this.uniforms.uEnd.value = this.want;
		}
		for (const b of [pos, nor, at]) {
			b.clearUpdateRanges();
			b.addUpdateRange(0, n * R * b.itemSize);
			b.needsUpdate = true;
		}
	}
	/**
	 * Lay it as a channel for a river instead: straight on both ways, with the
	 * same bend in it as the water.
	 */
	channel(
		c:
			| { x: number; z: number; yaw: number; half: number; y: number }
			| undefined,
	) {
		if (!c) {
			this.mesh.visible = false;
			this.held = "";
			return;
		}
		const key = [c.x, c.z, c.yaw, c.half, c.y].map((v) => v.toFixed(2)).join();
		if (key === this.held) {
			return;
		}
		this.held = key;
		const wave = (al: number) => {
			const k = clamp01((Math.abs(al) - 4) / 16);
			return Math.sin(al * 0.1) * 2.2 * k * k * (3 - 2 * k);
		};
		const cs = Math.cos(c.yaw);
		const sn = Math.sin(c.yaw);
		const g = this.mesh.geometry;
		const [P, N, A] = ["position", "normal", "at"].map(
			(k) => (g.getAttribute(k) as THREE.BufferAttribute).array as Float32Array,
		);
		const R = this.profile.length;
		let n = 0;
		for (let al = -120; al <= 80; al += 2) {
			const h = c.half * (1 + 0.012 * Math.abs(al));
			const mid = wave(al);
			const lip = clamp01((-1 - al) / 5);
			/*
			 * on the reader's side of the road there is no lip, or it would stand in
			 * front of the words
			 */
			this.profile.forEach(([v, down, face, what], i) => {
				const q = mid + Math.sign(v) * (h + Math.abs(v) - 0.85);
				const j = (n * R + i) * 3;
				P[j] = c.x + q * cs + al * sn;
				P[j + 1] =
					c.y - (down < 0 && what !== 4 ? down * lip + (1 - lip) * 0.12 : down);
				P[j + 2] = c.z - q * sn + al * cs;
				const s = Math.sign(v) * (Math.abs(v) > 1.5 ? 1 : -1);
				N[j] = face ? s * cs : 0;
				N[j + 1] = face ? 0 : 1;
				N[j + 2] = face ? -s * sn : 0;
				const k = (n * R + i) * 4;
				A[k] = al;
				A[k + 1] = Math.max(0, down);
				A[k + 2] = v;
				A[k + 3] = what;
			});
			n++;
		}
		this.mesh.visible = true;
		g.setDrawRange(0, (n - 1) * this.join.length * 6);
		this.uniforms.uFrom.value = -1e6;
		this.want = this.uniforms.uEnd.value = 1e6;
		for (const k of ["position", "normal", "at"]) {
			const b = g.getAttribute(k) as THREE.BufferAttribute;
			b.clearUpdateRanges();
			b.needsUpdate = true;
		}
	}
	private held = "";
	/**
	 * The working end goes forward at the pace of somebody setting stones, only
	 * very fast.
	 */
	update(
		dt: number,
		cut: { x: number; z: number; yaw: number; half: number } | undefined,
	) {
		const e = this.uniforms.uEnd;
		e.value += (this.want - e.value) * (1 - Math.exp(-dt * 3.2));
		if (cut) {
			this.uniforms.uCut.value.set(cut.x, cut.z, cut.yaw, cut.half);
		} else {
			this.uniforms.uCut.value.w = 0;
		}
	}
}
export const channel = () =>
	new Viaduct(
		CHANNEL,
		CHANNEL.map((_, i) => [i, i + 1]).filter((_, i) => i % 2 === 0),
	);
