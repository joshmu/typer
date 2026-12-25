// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The sentence, as a causeway of blocks. Every letter alive is one instance of
 * one mesh, so 600 letters cost one draw, plus one for shadows. The face of
 * each letter comes from the distance-field atlas and is raised in the shader,
 * so it stays sharp at any size and does not crawl. Everything that moves
 * (rising, pressing down, the shake of a miss, falling) is worked out on the
 * GPU from the time the state changed, so a key press writes 64 bytes and
 * nothing else.
 *
 * Shape: the walkway is a flat ridge along the back at y = 0. The letters lie
 * on a face that leans towards the camera, in front of it. So the camera can
 * come down low enough to see the country, and the rider never stands on the
 * words.
 */

import * as THREE from "three";
import type { Letter, Road } from "../../contract";
import {
	ATLAS,
	blockWidth,
	CHARS,
	glyphAtlas,
	glyphOf,
	UNIT,
} from "../../road/glyphs";
import { SHADOW_ONLY } from "../../scene/layers";
import { dressed, LOOK } from "./look";

export const TONES = {
	road: 0,
	choice: 1,
	help: 2,
	threat: 3,
	noun: 4,
	/** Another lane: there, and out of the way. */
	far: 5,
	/** Another lane, now that it can be taken. */
	near: 6,
} as const;
export const STATES = {
	ahead: 0,
	next: 1,
	done: 2,
	missed: 3,
	crumbling: 4,
} as const;
/** Where the rider walks, in letter space: behind the words. */
export const RIDGE = { z: -0.42, depth: 0.46 };

/** A letter that may be any size, for words that leave the road. */
export interface Block extends Letter {
	scale?: number;
	/** The letter has been knocked out of it. */
	hole?: boolean;
	/** Nothing is written on it any more. */
	blank?: boolean;
	/**
	 * It is one of several first letters that may be typed next, and not the only
	 * one.
	 */
	either?: boolean;
	/**
	 * Struck wrong, and still the one to be typed: it goes red and keeps its
	 * mark.
	 */
	still?: boolean;
	/**
	 * It comes after a space that is to be typed: the edge of its plate says
	 * where to go on.
	 */
	soon?: boolean;
	/** The kind of word it belongs to, as a row of `LOOK.fuel`; 0 for none. */
	fuel?: number;
}

export interface RoadOptions {
	/** Letters that can be alive at once. Space is taken once and never grows. */
	capacity?: number;
	/**
	 * How far the letters lean towards the camera, in radians. 0 lays them flat,
	 * like today.
	 */
	lean?: number;
	/**
	 * Height of the land, so the blocks stand on it. Without it every block is
	 * 2.6 tall.
	 */
	ground?: (x: number, z: number) => number;
	/** How far the letters stand up from the block. 0 prints them flat. */
	raise?: number;
}
/** How far the deck goes down between two words. */
const GAP_DOWN = 0.5;
const FACE = 1.16;
const FOOT = 0.31;
const STRIDE = 20;

/**
 * The block: a rounded cross-section pulled along x. `edge` moves vertices out
 * to the letter's own width without stretching the bevel. The cross-section
 * hangs from two corners, the front lip and the ridge, so each letter can lean
 * by its own amount in the shader: `prof` says which corner, how far along the
 * leaning face, how far off it, and whether the face's own normal applies.
 */
function blockGeometry(simple = false): THREE.InstancedBufferGeometry {
	const r = 0.045;
	const zr =
		RIDGE.z +
		RIDGE.depth /
			2; /* a deck, not a wall: wide enough to carry something that weighs what the end weighs */
	const zb = -1.22;
	type P = {
		z: number;
		y: number;
		lip: number;
		along: number;
		slope: number;
		nz: number;
		ny: number;
		v: number;
		low: number;
	};
	const at = (o: Partial<P>): P => ({
		z: 0,
		y: 0,
		lip: 0,
		along: 0,
		slope: 0,
		nz: 0,
		ny: 0,
		v: 0,
		low: 0,
		...o,
	});
	const prof: P[] = [
		at({ lip: 1, nz: 1, v: -FOOT - r * 2, low: 1 }),
		at({ lip: 1, y: -r, nz: 1, v: -FOOT - r * 2 }),
		at({ lip: 1, along: r, slope: 1, v: r - FOOT }),
		at({ z: zr, along: -r, slope: 1, v: FACE - r - FOOT }),
		at({ z: zr - r, ny: 1, v: FACE - FOOT + r * 2 }),
		at({ z: zb + r, ny: 1, v: FACE - FOOT + r * 2 }),
		at({ z: zb, y: -r, nz: -1, v: FACE - FOOT + r * 3 }),
		at({ z: zb, nz: -1, v: FACE - FOOT + r * 3, low: 1 }),
	];
	const pos: number[] = [];
	const nor: number[] = [];
	const edge: number[] = [];
	const pr: number[] = [];
	const idx: number[] = [];
	const m = prof.length;
	const rings: [number, number, boolean][] = simple
		? [
				[-1, r, false],
				[1, -r, false],
			]
		: [
				[-1, 0, true],
				[-1, r, false],
				[1, -r, false],
				[1, 0, true],
			];
	for (const [side, dx, cap] of rings) {
		for (const p of prof) {
			const q = cap ? r : 0;
			pos.push(dx, p.y - p.ny * q, p.z - p.nz * q);
			if (cap) {
				nor.push(side, 0, 0);
			} else {
				nor.push(0, p.ny, p.nz);
			}
			edge.push(side, p.low, p.v);
			pr.push(p.lip, p.along, -p.slope * q, cap ? 0 : p.slope);
		}
	}
	for (let k = 0; k + 1 < rings.length; k++) {
		for (let i = 0; i + 1 < m; i++) {
			const a = k * m + i;
			const b = a + 1;
			const c = a + m;
			const d = c + 1;
			idx.push(a, c, b, b, c, d);
		}
	}
	for (const [k, flip] of [
		[0, true],
		[rings.length - 1, false],
	] as const) {
		for (let i = 1; i + 1 < m; i++) {
			idx.push(k * m, k * m + (flip ? i + 1 : i), k * m + (flip ? i : i + 1));
		}
	}
	/* underneath, which is seen once it falls */
	{
		const at = pos.length / 3;
		for (const [x, k] of [
			[-1, 0],
			[1, 0],
			[1, m - 1],
			[-1, m - 1],
		] as const) {
			const p = prof[k];
			pos.push(0, p.y, p.z);
			nor.push(0, -1, 0);
			edge.push(x, 1, k ? 1.2 : 0);
			pr.push(p.lip, p.along, 0, 0);
		}
		idx.push(at, at + 2, at + 1, at, at + 3, at + 2);
	}
	const g = new THREE.InstancedBufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
	g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
	g.setAttribute("edge", new THREE.Float32BufferAttribute(edge, 3));
	g.setAttribute("prof", new THREE.Float32BufferAttribute(pr, 4));
	g.setIndex(idx);
	return g;
}

/** Placing and moving a block. Shared by the picture and its shadow. */
const POSE = /* glsl */ `
	attribute vec3 edge;
	attribute vec4 prof;
	attribute vec4 iPlace;
	// x, y, z, width
	attribute vec4 iTurn;
	// yaw, pitch, letter, height
	attribute vec4 iSay;
	// tone, state, state before, a number of its own
	attribute vec4 iWhen;
	// born, changed, tone before, how much its foot spreads
	attribute vec4 iPose;
	// lean of the face, bank of the road, ink brightness, unused
	attribute vec4 iSpin;
	// how it is turned, once it has come loose. All 0 while it is part of the road
	attribute vec4 iDyn;
	// in the road: sag, lean, hidden, cracked. Loose: 0, y and z of its middle of mass, cracked
	float gDown = 0.0;
	uniform float uTime;
	uniform vec4 uQuake;
	// where, when, how much
	float easeOut( float k ) {
		k = 1.0 - clamp( k, 0.0, 1.0 );
		return 1.0 - k * k * k;
	}
	float easeBack( float k ) {
		k = clamp( k, 0.0, 1.0 ) - 1.0;
		return 1.0 + 2.1 * k * k * k + 1.1 * k * k;
	}
	float settle( float s ) {
		return s < 0.5 ? 0.0 : s < 1.5 ? 0.24 : s < 2.5 ? -0.13 : s < 3.5 ? -0.05 : 0.0;
	}
	void blockPose( inout vec3 p, inout vec3 n ) {
		float age = uTime - iWhen.y;
		float born = uTime - iWhen.x;
		float s = iSay.y;
		float r = iSay.w;
		float cl = cos( iPose.x );
		float sl = sin( iPose.x );
		p.x += edge.x * ( iPlace.w * 0.5 - 0.022 );
		if ( prof.x > 0.5 ) {
			p.z += ${(RIDGE.z + RIDGE.depth / 2).toFixed(3)} + cl * ${FACE};
			p.y -= sl * ${FACE};
		}
		p.z += - cl * prof.y + sl * prof.z;
		p.y += sl * prof.y + cl * prof.z;
		if ( prof.w > 0.5 ) n = vec3( 0.0, cl, sl );
		if ( dot( iSpin, iSpin ) > 0.5 ) {
			p.y = mix( p.y, - iTurn.w, edge.y );
			gDown = - p.y;
			p -= vec3( 0.0, iDyn.y, iDyn.z );
			p += 2.0 * cross( iSpin.xyz, cross( iSpin.xyz, p ) + iSpin.w * p );
			n += 2.0 * cross( iSpin.xyz, cross( iSpin.xyz, n ) + iSpin.w * n );
			p += iPlace.xyz;
			return;
		}
		p.y = mix( p.y, - iTurn.w, edge.y );
		gDown = - p.y;
		p.x += edge.x * edge.y * iWhen.w;
		p.z += edge.y * iWhen.w * ( prof.x > 0.5 ? 0.35 : -0.6 );
		// the ones that stand on the ground spread out as they go down
		float dy = mix( settle( iSay.z ), settle( s ), easeOut( age / 0.13 ) );
		if ( iPose.w > 0.0 ) dy -= ( 1.0 - easeBack( born / 0.42 ) ) * 2.2;
		// only words in the air. A slab is dropped, by physics/deck.ts
		dy += iDyn.x;
		float roll = 0.0;
		float tip = iPose.y + iDyn.y;
		if ( s > 1.5 && s < 2.5 ) dy -= 0.14 * sin( min( age / 0.16, 1.0 ) * PI );
		if ( s > 2.5 && s < 3.5 ) {
			float w = exp( -age * 9.0 );
			p.x += sin( age * 62.0 ) * 0.1 * w;
			roll = ( r - 0.5 ) * 0.09 * easeOut( age * 5.0 ) + sin( age * 48.0 ) * 0.05 * w;
		}
		if ( s > 3.5 && iSay.x > 0.5 && iSay.x < 1.5 ) {
			float f = max( 0.0, age - r * 0.05 );
			dy -= 30.0 * f * f;
			p.z -= 2.6 * smoothstep( 0.0, 0.16, f );
			tip -= 2.2 * f;
		}
		// an option nobody took drops out of the way at once
		else if ( s > 3.5 ) {
			float shiver = min( age, r * 0.22 );
			p.x += sin( uTime * 70.0 + r * 40.0 ) * 0.035 * step( age, r * 0.22 );
			float f = max( 0.0, age - r * 0.22 );
			dy -= 9.0 * f * f + shiver * 0.3;
			roll = ( r - 0.5 ) * 3.4 * f;
			tip = ( fract( r * 7.3 ) - 0.35 ) * 2.6 * f;
		}
		float c;
		float q;
		c = cos( roll );
		q = sin( roll );
		p.xy = mat2( c, q, -q, c ) * p.xy;
		n.xy = mat2( c, q, -q, c ) * n.xy;
		c = cos( tip );
		q = sin( tip );
		p.yz = mat2( c, q, -q, c ) * p.yz;
		n.yz = mat2( c, q, -q, c ) * n.yz;
		c = cos( iTurn.y );
		q = sin( iTurn.y );
		if ( edge.y > 0.5 && s < 3.5 ) p.x *= c;
		else {
			p.xy = mat2( c, q, -q, c ) * p.xy;
			n.xy = mat2( c, q, -q, c ) * n.xy;
		}
		// posts stay upright on a slope, only the tops lean
		c = cos( iTurn.x );
		q = sin( iTurn.x );
		p.xz = mat2( c, -q, q, c ) * p.xz;
		n.xz = mat2( c, -q, q, c ) * n.xz;
		if ( iPose.w > 0.0 ) p *= iPose.w;
		// a word in the air can be any size
		if ( uQuake.w > 0.0 && iPose.w == 0.0 ) {
			float d = distance( iPlace.xz, uQuake.xy );
			float a = uTime - uQuake.z - d / 24.0;
			if ( a > 0.0 ) dy += -uQuake.w * exp( -a * 3.4 - d * 0.05 ) * sin( min( a * 11.0, 40.0 ) );
		}
		// something heavy came down: the road goes down and up, nearest first
		if ( iDyn.z > 0.5 ) p *= 0.0;
		p += iPlace.xyz;
		p.y += dy;
	}
`;
const hex = (c: number) => new THREE.Color(c);

export class BlockRoad implements Road {
	readonly root = new THREE.Group();
	readonly mesh: THREE.Mesh;
	private shade: THREE.Mesh;
	private data: THREE.InstancedInterleavedBuffer;
	private arr: Float32Array;
	private dyn: THREE.InstancedInterleavedBuffer;
	private dar: Float32Array;
	private moved = 0;
	private slot = new Map<number, number>();
	private owner: Int32Array;
	private count = 0;
	private nextId = 1;
	private time = 0;
	private kept = new Map<number, Letter>();
	readonly uniforms = {
		uTime: { value: 0 },
		uQuake: { value: new THREE.Vector4() },
		uAtlas: { value: glyphAtlas() },
		uRaise: { value: 0.055 },
		uCell: {
			value: new THREE.Vector3(
				ATLAS.span * UNIT,
				ATLAS.low * UNIT,
				2 * ATLAS.reach * UNIT,
			),
		},
		/**
		 * One colour per tone (road, choice, help, threat) for the block and for
		 * the letter on it.
		 */
		uBlock: { value: LOOK.letters.block.map(hex) },
		uInk: { value: LOOK.letters.ink.map(hex) },
		uHot: { value: hex(LOOK.letters.hot) },
		uMiss: { value: hex(LOOK.letters.miss) },
		uGlow: { value: 1 },
		uEither: { value: hex(0xf7f9f7) },
		/** 1: no wear on the letters, black and white. */
		uPlain: { value: 0 },
		uFuel: {
			value: Array.from({ length: 14 }, (_, i) => {
				const f = Object.values(LOOK.fuel)[i];
				return f ? hex(f.hue).lerp(hex(0xffffff), 0.28) : hex(0xd9dcd8);
			}),
		},
		/**
		 * For measuring: paints every letter in a colour of its own, so what covers
		 * it can be counted.
		 */
		uProbe: { value: 0 },
	};
	readonly capacity: number;
	readonly lean: number;
	private ground?: RoadOptions["ground"];
	constructor(o: RoadOptions = {}) {
		this.capacity = o.capacity ?? 900;
		this.ground = o.ground;
		this.arr = new Float32Array(this.capacity * STRIDE);
		this.owner = new Int32Array(this.capacity);
		this.uniforms.uRaise.value = o.raise ?? 0.055;
		this.data = new THREE.InstancedInterleavedBuffer(this.arr, STRIDE, 1);
		this.data.setUsage(THREE.DynamicDrawUsage);
		this.lean = o.lean ?? 0.8;
		this.dar = new Float32Array(this.capacity * 8);
		this.dyn = new THREE.InstancedInterleavedBuffer(this.dar, 8, 1);
		this.dyn.setUsage(THREE.DynamicDrawUsage);
		const dress = (g: THREE.InstancedBufferGeometry) => {
			["iPlace", "iTurn", "iSay", "iWhen", "iPose"].forEach((n, i) =>
				g.setAttribute(
					n,
					new THREE.InterleavedBufferAttribute(this.data, 4, i * 4),
				),
			);
			g.setAttribute(
				"iSpin",
				new THREE.InterleavedBufferAttribute(this.dyn, 4, 0),
			);
			g.setAttribute(
				"iDyn",
				new THREE.InterleavedBufferAttribute(this.dyn, 4, 4),
			);
			g.instanceCount = 0;
			return g;
		};
		const mat = new THREE.MeshLambertMaterial();
		mat.customProgramCacheKey = () => "road-block";
		/* nothing that goes over the picture goes over the words */
		mat.stencilWrite = true;
		mat.stencilRef = 1;
		mat.stencilZPass = THREE.ReplaceStencilOp;
		mat.onBeforeCompile = (s) => {
			Object.assign(s.uniforms, this.uniforms);
			s.vertexShader = s.vertexShader
				.replace(
					"#include <common>",
					`
#include <common>
						${POSE}
						uniform vec3 uBlock[7];
						uniform vec3 uInk[7];
						uniform vec3 uFuel[14];
						uniform vec3 uHot;
						uniform vec3 uEither;
						uniform float uPlain;
						uniform vec3 uMiss;
						uniform float uGlow;
						varying vec3 vCell;
						varying vec3 vBody;
						varying vec4 vInk;
						varying vec3 vSee;
						varying vec3 vAcross;
						varying vec3 vUpward;
						varying float vDeep;
						varying float vHalf;
						varying vec3 vId;
						varying float vLevel;
						varying vec3 vSide;
						varying vec2 vMine;
						varying float vPier;
						varying float vCrack;
					`,
				)
				.replace(
					"#include <beginnormal_vertex>",
					`
						vec3 objectNormal = normal;
						vec3 posed = position;
						blockPose( posed, objectNormal );
					`,
				)
				.replace("#include <begin_vertex>", "vec3 transformed = posed;")
				.replace(
					"#include <fog_vertex>",
					/* glsl */ `
#include <fog_vertex>
						int tone = int( iSay.x + 0.5 );
						int was = int( iWhen.z + 0.5 );
						float age = uTime - iWhen.y;
						float st = iSay.y;
						/* what is to be typed now, and what has been typed, is told at once */ float k = st > 0.5 && st < 2.5 ? 1.0 : easeOut( age / 0.16 );
						vec3 body = mix( uBlock[ was ], uBlock[ tone ], k );
						vec3 ink = mix( uInk[ was ], uInk[ tone ], k );
						float glow = tone == 1 ? 0.0 : tone == 5 ? 0.16 : tone == 6 ? 0.40 : 0.62;
						float lift = 0.0;
						int fu = int( iPose.z + 0.5 );
						if ( tone == 1 && fu > 0 ) body = mix( body, uFuel[ fu ], k );
						if ( st > 0.5 && st < 1.5 ) {
							/* one letter in the picture is the next: its whole plate is lit, whatever plate it was, and it stands up. Where there is a choice the first letter of each has the other mark: a white plate */ body = st > 1.15 ? uEither : uHot;
							ink = vec3( 0.006 );
							glow = -1.0;
						}
						if ( uPlain > 0.5 && st < 0.5 ) {
							if ( tone == 1 ) {
								body = mix( body, vec3( 0.9 ), 0.35 );
								ink = vec3( 0.0 );
							}
							else if ( tone != 5 ) {
								body = vec3( 0.002 );
								ink = vec3( 1.0 );
								glow = 0.95;
							}
						}
						if ( st > 1.5 && st < 2.5 ) {
							body *= 0.80;
							ink = mix( body, ink, 0.34 );
							ink = mix( ink, vec3( dot( ink, vec3( 0.3, 0.59, 0.11 ) ) ), 0.7 );
							glow = 0.0;
						}
						if ( st > 2.5 && st < 3.5 ) {
							float hurt = exp( -age * 2.2 );
							body = mix( body * 0.8, uMiss, 0.75 * hurt );
							ink = mix( mix( body, ink, 0.5 ), vec3( 1.0 ), hurt );
							glow = 0.5 * hurt;
							if ( st > 3.2 ) {
								body = mix( uHot, uMiss, 0.7 * hurt );
								ink = vec3( 0.006 );
								glow = -1.0;
							}
						}
						if ( st > 3.5 && tone != 1 ) {
							body *= 0.8;
							ink = mix( ink, vec3( 0.3 ), 0.5 );
						}
						vBody = tone == 1 ? body : body + uHot * lift * 0.1 * uGlow;
						vInk = vec4( ink, glow < 0.0 ? glow : glow * uGlow + ( st > 0.1 && st < 0.3 ? 4.0 : 0.0 ) );
						float ch = iTurn.z;
						vCell = vec3( ( position.x + edge.x * ( iPlace.w * 0.5 - 0.022 ) ), edge.z, ch );
						vHalf = iPlace.w * 0.5;
						vId = vec3( mod( float( gl_InstanceID ), 16.0 ) / 16.0 + 0.03, floor( float( gl_InstanceID ) / 16.0 ) / 64.0 + 0.008, 0.5 );
						vLevel = prof.w;
						vSide = normal;
						vPier = iWhen.w;
						vMine = vec2( iSay.w, iPlace.x + iPlace.z * 0.37 + posed.x * 0.0 );
						vDeep = clamp( gDown, 0.0, 40.0 );
						vCrack = iDyn.w;
						float cy = cos( iTurn.x );
						float sy = sin( iTurn.x );
						float cp = cos( iTurn.y );
						float sp = sin( iTurn.y );
						vec3 ax = vec3( cp * cy, sp, -cp * sy );
						vec3 up = vec3( 0.0, sin( iPose.x ), - cos( iPose.x ) );
						up = vec3( up.z * sy - sp * up.y * cy, up.y * cp, up.z * cy + sp * up.y * sy );
						if ( prof.w > 0.5 && st < 1.5 && iPose.w == 0.0 ) {
							vec4 near = projectionMatrix * vec4( mvPosition.xyz * ( 1.0 - min( 0.4, ( 1.1 + 5.0 * smoothstep( 0.6, 0.0, uTime - iWhen.x ) ) / max( length( mvPosition.xyz ), 1.0 ) ) ), 1.0 );
							gl_Position.z = near.z / near.w * gl_Position.w;
						}
						/* what has come loose never tumbles in front of what is still to be read */ if ( dot( iSpin, iSpin ) > 0.5 ) {
							vec4 far = projectionMatrix * vec4( mvPosition.xyz * ( 1.0 + 5.0 / max( length( mvPosition.xyz ), 1.0 ) ), 1.0 );
							gl_Position.z = far.z / far.w * gl_Position.w;
						}
						vAcross = normalMatrix * ax;
						vUpward = normalMatrix * up;
						vec3 toEye = -mvPosition.xyz;
						vSee = vec3( dot( toEye, vAcross ), dot( toEye, vUpward ), dot( toEye, transformedNormal ) );
					`,
				);
			s.fragmentShader = s.fragmentShader
				.replace(
					"#include <common>",
					/* glsl */ `
#include <common>
						uniform sampler2D uAtlas;
						uniform vec3 uCell;
						uniform float uRaise;
						uniform float uGlow;
						varying vec3 vCell;
						varying vec3 vBody;
						varying vec4 vInk;
						varying vec3 vSee;
						varying vec3 vAcross;
						varying vec3 vUpward;
						varying float vDeep;
						varying float vHalf;
						varying vec3 vId;
						varying float vLevel;
						varying vec3 vSide;
						varying vec2 vMine;
						varying float vPier;
						varying float vCrack;
						uniform float uProbe;
						uniform vec3 uHot;
						uniform float uPlain;
						float vPale = 0.0;
						float gSoon = 0.0;
						float h2( vec2 p ) {
							p = fract( p * vec2( 0.1031, 0.1137 ) );
							p += dot( p, p.yx + 19.19 );
							return fract( p.x * p.y * 7.31 );
						}
						float g2( vec2 p ) {
							vec2 i = floor( p );
							vec2 f = fract( p );
							f = f * f * ( 3.0 - 2.0 * f );
							return mix( mix( h2( i ), h2( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h2( i + vec2( 0.0, 1.0 ) ), h2( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
						}
						/** Distance to the edge of the letter in world units, positive inside. */
						float inkAt( vec2 p, vec2 dx, vec2 dy ) {
							vec2 q = vec2( p.x / uCell.x + 0.5, ( p.y - uCell.y ) / uCell.x );
							vec2 inside = step( vec2( 0.02 ), q ) * step( q, vec2( 0.98 ) );
							q = clamp( q, 0.02, 0.98 );
							float ch = floor( vCell.z + 0.5 );
							vec2 cell = vec2( mod( ch, ${ATLAS.cols}.0 ), floor( ch / ${ATLAS.cols}.0 ) );
							vec2 grid = vec2( ${ATLAS.cols}.0, ${ATLAS.rows}.0 );
							return ( textureGrad( uAtlas, ( cell + q ) / grid, dx, dy ).r - 0.5 ) * uCell.z * inside.x * inside.y - ( 1.0 - inside.x * inside.y ) * 0.1;
						}
					`,
				)
				.replace(
					"#include <color_fragment>",
					/* glsl */ `
						diffuseColor.rgb = vBody;
						gAir = 0.3;
						gAsk = 0.30;
						float cover = 0.0;
						float side = 0.0;
						float dim = 1.0;
						float plate = smoothstep( 0.9, 1.0, vLevel ) * step( -0.5, vCell.z );
						float shut = 1.0;
						float wx = vMine.y + vCell.x;
						float px0 = max( fwidth( wx ), fwidth( vDeep ) );
						float fine = 1.0 - smoothstep( 0.01, 0.045, px0 );
						float rim = smoothstep( 0.0, 0.05, vHalf - abs( vCell.x ) );
						vec2 grid = uCell.x * vec2( ${ATLAS.cols}.0, ${ATLAS.rows}.0 );
						vec2 dx = dFdx( vCell.xy );
						vec2 dy = dFdy( vCell.xy );
						float px = 0.5 * ( length( dx ) + length( dy ) );
						dx /= grid;
						dy /= grid;
						if ( vCell.y > -0.3 && vCell.y < 0.84 && abs( vCell.x ) < vHalf - 0.03 && vCell.z > -0.5 && abs( vLevel - 1.0 ) < 0.002 ) {
							// only the flat of the face: seen end on, half a pixel of the rounded edge is half a letter, and it drew a dotted line
							vec2 lean = vSee.xy / max( vSee.z, 0.2 ) * uRaise * smoothstep( 0.036, 0.018, px );
							// small letters lie flat, so the dot of an i stays a dot
							float w = max( px * 0.62, 0.003 );
							float top = inkAt( vCell.xy + lean, dx, dy );
							cover = smoothstep( -w, w, top );
							if ( uRaise > 0.0 ) {
								float a = inkAt( vCell.xy + lean * 0.66, dx, dy );
								float b = inkAt( vCell.xy + lean * 0.33, dx, dy );
								float c = inkAt( vCell.xy, dx, dy );
								side = max( smoothstep( -w, w, a ), max( smoothstep( -w, w, b ), smoothstep( -w, w, c ) ) );
								float drop = inkAt( vCell.xy + vec2( -0.045, 0.05 ), dx, dy );
								diffuseColor.rgb *= 1.0 - 0.45 * smoothstep( -0.05, 0.03, drop ) * ( 1.0 - side ) * smoothstep( 0.03, 0.09, vHalf - abs( vCell.x ) );
							}
							else side = cover;
							diffuseColor.rgb = mix( diffuseColor.rgb, vInk.rgb * 0.5, side );
							diffuseColor.rgb = mix( diffuseColor.rgb, vInk.rgb, cover );
							dim = max( dim, cover );
						}
						/* the space itself, when it is next: a low bar with its ends turned up, as on the key */ if ( vInk.a < -0.5 && vCell.z > ${CHARS.length - 0.5} && plate > 0.5 ) {
							vec2 b = vec2( abs( vCell.x ) / max( vHalf - 0.055, 0.05 ), vCell.y );
							float bar = step( b.x, 1.0 ) * smoothstep( -0.06 - px, -0.06, b.y ) * ( 1.0 - smoothstep( mix( 0.055, 0.17, step( 0.70, b.x ) ), mix( 0.055, 0.17, step( 0.70, b.x ) ) + px, b.y ) );
							cover = max( cover, bar );
							diffuseColor.rgb = mix( diffuseColor.rgb, vInk.rgb, bar );
							dim = max( dim, bar );
						}
						if ( vInk.a > 3.0 && plate > 0.5 ) {
							float e = min( vHalf - 0.02 - abs( vCell.x ), min( vCell.y + 0.29, 0.83 - vCell.y ) );
							float ln = 1.0 - smoothstep( 0.045, 0.045 + px, e );
							diffuseColor.rgb = mix( diffuseColor.rgb, uHot, ln * 0.9 );
							dim = max( dim, ln );
							gSoon = ln;
						}
						if ( plate < 0.5 ) {
							// poured concrete: the boards it was cast between, the holes of the ties, what the rain has run down it
							float wide = vSide.x != 0.0 ? 0.0 : 1.0;
							float across = vSide.x != 0.0 ? vCell.y * 1.7 + vMine.x * 9.0 : wx;
							float deck = step( 0.5, vSide.y );
							vec3 con = mix( vec3( 0.40, 0.415, 0.42 ), vec3( 0.56, 0.565, 0.55 ), g2( vec2( across * 0.7, vDeep * 0.5 ) + vMine.x * 3.0 ) );
							con *= 1.0 + ( 0.32 * g2( vec2( across * 9.0, vDeep * 11.0 ) ) - 0.16 ) * fine * ( 1.0 - deck );
							{
								float ag = g2( vec2( across * 34.0, vDeep * 38.0 ) );
								con *= 1.0 + ( smoothstep( 0.62, 0.8, ag ) * 0.18 - smoothstep( 0.36, 0.2, ag ) * 0.24 ) * fine * ( 1.0 - deck );
								/* sand and stones in it */ float hair = abs( g2( vec2( across * 1.9, vDeep * 1.6 ) + 9.0 ) - 0.5 ) + abs( g2( vec2( across * 7.0, vDeep * 6.0 ) ) - 0.5 ) * 0.25;
								con *= 1.0 - 0.55 * smoothstep( 0.030, 0.012, hair ) * fine * ( 1.0 - deck ) * step( 0.55, fract( vMine.x * 5.0 ) );
							}
							con *= 0.94 + 0.12 * step( 0.5, fract( vMine.x * 7.0 ) );
							float board = abs( fract( vDeep / 0.46 ) - 0.5 ) * 0.92;
							con *= 1.0 - 0.42 * smoothstep( 0.022 + px0, 0.008, 0.46 - board ) * ( 1.0 - deck ) * wide;
							float run = g2( vec2( across * 5.0, vDeep * 0.22 ) );
							con *= 1.0 - 0.5 * smoothstep( 0.55, 0.8, run ) * smoothstep( 3.0, 0.2, vDeep ) * ( 1.0 - deck );
							vec2 tie = vec2( vCell.x, mod( vDeep, 0.92 ) - 0.62 );
							con *= 1.0 - 0.75 * smoothstep( 0.042 + px0, 0.034, length( tie ) ) * wide * ( 1.0 - deck ) * step( 0.36, vHalf );
							if ( vSide.z > 0.5 && vPier > 0.1 && vDeep > 1.0 && vDeep < 2.6 ) {
								vec2 f = vec2( vCell.x, 1.95 - vDeep ) * 1.3;
								float a = smoothstep( -0.004, 0.004, inkAt( f, dx, dy ) ) * step( 0.016, abs( f.x + 0.02 ) );
								con = mix( con, vec3( 0.03, 0.035, 0.04 ), a * 0.78 * ( 0.55 + 0.45 * smoothstep( 0.3, 0.45, g2( f * 9.0 + vMine.x * 40.0 ) ) ) );
							}
							float chip = g2( vec2( across * 13.0, vDeep * 9.0 ) );
							float arris = max( smoothstep( 0.05 + 0.05 * chip, 0.02, vHalf - abs( vCell.x ) ) * wide, smoothstep( 0.075, 0.02 + 0.03 * chip, vDeep ) * ( 1.0 - deck ) ) * smoothstep( 0.30, 0.45, chip );
							con = mix( con, con * vec3( 0.42, 0.27, 0.18 ), smoothstep( 0.62, 0.8, g2( vec2( across * 1.7, vDeep * 0.6 + 4.0 ) ) ) * 0.55 * ( 1.0 - deck ) );
							float seam = smoothstep( 0.0, 0.03 + px0, vHalf - abs( vCell.x ) );
							con *= mix( 1.0, mix( 0.25, 1.0, seam ), wide );
							con *= 1.0 + 0.7 * arris;
							con *= mix( 1.0, 0.55, smoothstep( 0.6, 3.0, vDeep ) * 0.6 );
							if ( deck > 0.5 ) {
								con *= 1.08;
								float grit = g2( vec2( wx * 22.0, vCell.y * 31.0 ) );
								con *= 0.9 + 0.2 * grit * fine;
							}
							if ( vSide.y < -0.5 ) {
								float st = smoothstep( 0.5, 0.6, g2( vec2( wx * 14.0, vCell.y * 15.0 ) ) );
								con = mix( vec3( 0.42, 0.42, 0.40 ), vec3( 0.17, 0.175, 0.18 ), st ) * ( 0.7 + 0.5 * g2( vec2( wx * 5.0, vCell.y * 4.0 ) ) );
								vec2 rb = vec2( mod( wx, 0.24 ) - 0.12, mod( vCell.y, 0.34 ) - 0.17 );
								con = mix( con, vec3( 0.16, 0.08, 0.045 ), smoothstep( 0.026, 0.02, length( rb ) ) );
							}
							// where it broke off: stones in paste, and the ends of the steel
							if ( vCrack > 0.01 ) {
								vec2 k = vec2( across + vMine.x * 5.0, vDeep ) * 1.5;
								float c1 = abs( g2( k ) + 0.5 * g2( k * 2.7 + 3.0 ) - 0.75 );
								float c2 = abs( g2( k * 1.6 + 9.0 ) + 0.35 * g2( k * 5.0 ) - 0.68 );
								float wd = 0.022 * vCrack + px0 * 0.35;
								float ln = max( smoothstep( wd, wd * 0.3, c1 ), smoothstep( wd * 0.7, wd * 0.2, c2 ) * step( 0.55, vCrack ) );
								con *= 1.0 - 0.88 * ln;
								con += vec3( 0.10 ) * smoothstep( wd * 2.4, wd, c1 ) * ( 1.0 - ln ) * vCrack;
							}
							diffuseColor.rgb = mix( con, diffuseColor.rgb, uGlow * 0.0 );
							gEdge = ( g2( vec2( across * 6.0, vDeep * 6.0 ) ) - 0.5 ) * 0.22;
						}
						else {
							// the plate the letter stands on: rolled steel, bolted at the corners, bright where it has been knocked
							float wear = uPlain > 0.5 ? 1.0 : g2( vec2( wx * 3.0, vCell.y * 26.0 ) );
							float inkless = 1.0 - max( side, cover );
							diffuseColor.rgb *= 1.0 - inkless * 0.22 * ( 1.0 - wear );
							vec2 b = vec2( vHalf - 0.075 - abs( vCell.x ), min( vCell.y + 0.245, 0.785 - vCell.y ) );
							float bolt = length( b );
							float isBolt = smoothstep( 0.03 + px0, 0.022, bolt ) * inkless * step( 0.24, vHalf ) * ( 1.0 - uPlain );
							diffuseColor.rgb = mix( diffuseColor.rgb, mix( diffuseColor.rgb * 0.35, vec3( 0.42, 0.45, 0.47 ), step( b.y, 0.004 ) ), isBolt );
							float lip = smoothstep( 0.03 + px0, 0.012, min( vHalf - 0.02 - abs( vCell.x ), min( vCell.y + 0.29, 0.83 - vCell.y ) ) );
							diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.5 + 0.10, lip * inkless * step( 0.45, g2( vec2( wx * 5.0, vCell.y * 5.0 ) ) ) );
							gEdge = 0.0;
						}
						if ( plate > 0.5 && vBody.g > 0.3 ) {
							vPale = 1.0;
						}
						diffuseColor.rgb *= dim * mix( 0.6, 1.0, max( rim, max( side, 1.0 - plate ) ) );
					`,
				)
				.replace(
					"#include <dithering_fragment>",
					"if ( uProbe > 0.5 ) gl_FragColor = vec4( vId, 1.0 );",
				)
				.replace(
					"vec3 totalEmissiveRadiance = emissive;",
					"vec3 totalEmissiveRadiance = vec3( 0.0 );",
				)
				.replace(
					"#include <emissivemap_fragment>",
					"totalEmissiveRadiance += diffuseColor.rgb * ( 1.0 - plate ) * ( uAir[ 19 ].rgb * 1.1 + 0.012 ); totalEmissiveRadiance += uHot * gSoon * 0.6; totalEmissiveRadiance += diffuseColor.rgb * vPale * 0.42; if ( vInk.a < -0.5 && plate > 0.5 ) totalEmissiveRadiance += vBody * 0.85 * ( 1.0 - max( cover, side ) ); totalEmissiveRadiance += vInk.rgb * max( vInk.a > 3.0 ? vInk.a - 4.0 : vInk.a, 0.0 ) * ( cover + ( side - cover ) * 0.25 );",
				);
		};
		const shadow = new THREE.MeshDepthMaterial();
		shadow.customProgramCacheKey = () => "road-shadow";
		shadow.onBeforeCompile = (s) => {
			s.uniforms.uTime = this.uniforms.uTime;
			s.uniforms.uQuake = this.uniforms.uQuake;
			s.vertexShader = s.vertexShader
				.replace("#include <common>", `#include <common>\n${POSE}`)
				.replace(
					"#include <begin_vertex>",
					`
						vec3 transformed = position;
						vec3 idle = vec3( 0.0 );
						blockPose( transformed, idle );
					`,
				);
		};
		this.mesh = new THREE.Mesh(dress(blockGeometry()), mat);
		this.mesh.frustumCulled = false;
		this.mesh.receiveShadow = true;
		this.mesh.name = "road";
		dressed(this.mesh, "letters");
		this.shade = new THREE.Mesh(dress(blockGeometry(true)), mat);
		this.shade.customDepthMaterial = shadow;
		this.shade.castShadow = true;
		this.shade.frustumCulled = false;
		this.shade.layers.set(SHADOW_ONLY);
		this.shade.name = "road shadow";
		this.root.add(this.mesh, this.shade);
	}
	get size() {
		return this.count;
	}
	/**
	 * The row a letter is drawn from, which is the colour it wears under
	 * `uProbe`.
	 */
	rowOf(id: number) {
		return this.slot.get(id) ?? -1;
	}
	private touch(i: number) {
		this.data.addUpdateRange(i * STRIDE, STRIDE);
		this.data.needsUpdate = true;
	}
	private tall(l: Letter) {
		return l.post !== undefined
			? l.post
			: l.ch === " "
				? 0.5
				: this.ground
					? Math.max(0.7, l.y - this.ground(l.x, l.z) + 0.5)
					: 2.6;
	}
	private write(i: number, l: Letter) {
		const a = this.arr;
		const o = i * STRIDE;
		const gap = l.ch === " ";
		a[o] = l.x;
		/*
		 * a space that is to be typed has a plate as well, with nothing on it: the
		 * cell after the last
		 */
		const bar = l.state === "next" && (gap || !!(l as Block).blank);
		a[o + 1] = l.y - (gap && !bar ? GAP_DOWN : 0);
		a[o + 2] = l.z;
		a[o + 3] = blockWidth(l.ch);
		a[o + 4] = l.yaw;
		a[o + 5] = l.pitch;
		a[o + 6] = bar
			? CHARS.length
			: glyphOf((l as Block).blank ? " " : (l as Block).hole ? "-" : l.ch);
		a[o + 7] = this.tall(l);
		a[o + 15] = a[o + 7] > 6 ? 0.95 : 0;
		a[o + 16] = l.tilt ?? this.lean;
		a[o + 17] = l.roll ?? 0;
		a[o + 18] = (l as Block).fuel ?? 0;
		a[o + 19] = (l as Block).scale ?? 0;
	}
	add(l: Block, delay = 0): number {
		if (this.count >= this.capacity) {
			throw new Error(
				`The road holds ${this.capacity} letters at once. Remove some, or ask for more when it is made.`,
			);
		}
		const id = this.nextId++;
		const i = this.count++;
		const o = i * STRIDE;
		this.slot.set(id, i);
		this.owner[i] = id;
		const own = { ...l };
		this.kept.set(id, own);
		this.write(i, own);
		const a = this.arr;
		a[o + 8] = TONES[l.tone];
		a[o + 9] = a[o + 10] = STATES[l.state];
		a[o + 11] = (Math.imul(id, 2654435761) >>> 0) / 4294967296;
		a[o + 12] = this.time + delay;
		a[o + 13] = this.time - 9;
		a[o + 14] = TONES[l.tone];
		this.dar.fill(0, i * 8, i * 8 + 8);
		this.moved = 3;
		this.touch(i);
		this.fit();
		return id;
	}
	set(id: number, c: Partial<Block>) {
		const i = this.slot.get(id);
		const l = this.kept.get(id);
		if (i === undefined || !l) {
			return;
		}
		const a = this.arr;
		const o = i * STRIDE;
		const state = c.state !== undefined && c.state !== l.state;
		const tone = c.tone !== undefined && c.tone !== l.tone;
		if (state || tone) {
			a[o + 10] = STATES[l.state];
			a[o + 14] = TONES[l.tone];
			a[o + 13] = this.time;
		}
		Object.assign(l, c);
		a[o + 9] =
			STATES[l.state] +
			(l.state === "next" && (l as Block).either
				? 0.3
				: l.state === "ahead" && (l as Block).soon
					? 0.2
					: l.state === "missed" && (l as Block).still
						? 0.3
						: 0);
		a[o + 8] = TONES[l.tone];
		this.write(i, l);
		this.touch(i);
	}
	remove(id: number) {
		const i = this.slot.get(id);
		if (i === undefined) {
			return;
		}
		const last = --this.count;
		if (i !== last) {
			this.arr.copyWithin(i * STRIDE, last * STRIDE, (last + 1) * STRIDE);
			this.dar.copyWithin(i * 8, last * 8, (last + 1) * 8);
			this.moved = 3;
			const o = this.owner[last];
			this.owner[i] = o;
			this.slot.set(o, i);
			this.touch(i);
		}
		this.slot.delete(id);
		this.kept.delete(id);
		this.fit();
	}
	/**
	 * Where a slab of the road is, against where it belongs: how far down or up,
	 * how far over, whether it is there yet, how cracked.
	 */
	flex(id: number, y: number, lean: number, hidden: boolean, crack: number) {
		const i = this.slot.get(id);
		if (i === undefined) {
			return;
		}
		const d = this.dar;
		const o = i * 8;
		d[o] = d[o + 1] = d[o + 2] = d[o + 3] = 0;
		d[o + 4] = y;
		d[o + 5] = lean;
		d[o + 6] = hidden ? 1 : 0;
		d[o + 7] = crack;
		this.moved = 3;
	}
	/**
	 * It has come loose, and is here, turned like this. `cy`, `cz`: its middle of
	 * mass, from the middle of its back edge. `deep`: how much of it is left.
	 */
	loose(
		id: number,
		x: number,
		y: number,
		z: number,
		qx: number,
		qy: number,
		qz: number,
		qw: number,
		cy: number,
		cz: number,
		deep: number,
		crack: number,
	) {
		const i = this.slot.get(id);
		if (i === undefined) {
			return;
		}
		const d = this.dar;
		const o = i * 8;
		d[o] = qx;
		d[o + 1] = qy;
		d[o + 2] = qz;
		d[o + 3] = qw;
		d[o + 4] = 0;
		d[o + 5] = cy;
		d[o + 6] = cz;
		d[o + 7] = crack;
		const a = this.arr;
		const p = i * STRIDE;
		a[p] = x;
		a[p + 1] = y;
		a[p + 2] = z;
		if (a[p + 7] !== deep || a[p + 15]) {
			a[p + 7] = deep;
			a[p + 15] = 0;
		}
		this.touch(i);
		this.moved = 3;
	}
	/**
	 * Something heavy has come down here: the letters round it go down with it
	 * and come up again, `n` deep.
	 */
	quake(x: number, z: number, n: number) {
		this.uniforms.uQuake.value.set(x, z, this.time, n);
	}
	/** Take everything away and start again, using the same memory. */
	clear() {
		this.count = 0;
		this.slot.clear();
		this.kept.clear();
		this.fit();
	}
	/** Everything goes up or down together. */
	shift(dy: number) {
		for (const l of this.kept.values()) {
			l.y += dy;
		}
		for (let i = 0; i < this.count; i++) {
			this.arr[i * STRIDE + 1] += dy;
		}
		this.data.addUpdateRange(0, this.count * STRIDE);
		this.data.needsUpdate = true;
	}
	/** What a letter is now. */
	get(id: number) {
		return this.kept.get(id) as Block | undefined;
	}
	/**
	 * Letters that appear without rising out of the ground, for a scene that
	 * starts in the middle.
	 */
	settle() {
		for (let i = 0; i < this.count; i++) {
			this.arr[i * STRIDE + 12] = this.time - 9;
			this.arr[i * STRIDE + 13] = this.time - 9;
		}
		this.data.addUpdateRange(0, this.count * STRIDE);
		this.data.needsUpdate = true;
	}
	private fit() {
		for (const m of [this.mesh, this.shade]) {
			(m.geometry as THREE.InstancedBufferGeometry).instanceCount = this.count;
		}
	}
	update(dt: number) {
		this.time += dt;
		this.uniforms.uTime.value = this.time;
		if (this.moved > 0) {
			this.moved--;
			this.dyn.clearUpdateRanges();
			this.dyn.addUpdateRange(0, this.count * 8);
			this.dyn.needsUpdate = true;
		}
	}
	dispose() {
		for (const m of [this.mesh, this.shade]) {
			m.geometry.dispose();
			(m.material as THREE.Material).dispose();
			m.customDepthMaterial?.dispose();
		}
		this.root.removeFromParent();
	}
}
