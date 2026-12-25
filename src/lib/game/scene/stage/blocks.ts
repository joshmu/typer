/** The sentence, as a causeway of blocks. Every letter alive is one instance of one mesh, so 600 letters cost one draw, plus one for shadows.
 * The face of each letter comes from the distance-field atlas and is raised in the shader, so it stays sharp at any size and does not crawl.
 * Everything that moves (rising, pressing down, the shake of a miss, falling) is worked out on the GPU from the time the state changed,
 * so a key press writes 64 bytes and nothing else.
 *
 * Shape: the walkway is a flat ridge along the back at y = 0. The letters lie on a face that leans towards the camera, in front of it.
 * So the camera can come down low enough to see the country, and the rider never stands on the words. */
import * as THREE from "three";
import type { Letter, Road } from "../../contract";
import { ATLAS, blockWidth, glyphAtlas, glyphOf, UNIT } from "../road/glyphs";
import { SHADOW_ONLY } from "../road/road";

export const TONES = {
	road: 0,
	choice: 1,
	help: 2,
	threat: 3,
	noun: 4,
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
}

export interface RoadOptions {
	/** Letters that can be alive at once. Space is taken once and never grows. */
	capacity?: number;
	/** How far the letters lean towards the camera, in radians. 0 lays them flat, like today. */
	lean?: number;
	/** Height of the land, so the blocks stand on it. Without it every block is 2.6 tall. */
	ground?: (x: number, z: number) => number;
	/** How far the letters stand up from the block. 0 prints them flat. */
	raise?: number;
}
const FACE = 1.16;
const FOOT = 0.31;
const STRIDE = 20;

/** The block: a rounded cross-section pulled along x. `edge` moves vertices out to the letter's own width without stretching the bevel.
 * The cross-section hangs from two corners, the front lip and the ridge, so each letter can lean by its own amount in the shader:
 * `prof` says which corner, how far along the leaning face, how far off it, and whether the face's own normal applies. */
function blockGeometry(simple = false): THREE.InstancedBufferGeometry {
	const r = 0.045;
	const zr = RIDGE.z + RIDGE.depth / 2;
	const zb = RIDGE.z - RIDGE.depth / 2;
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
	const g = new THREE.InstancedBufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
	g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
	g.setAttribute("edge", new THREE.Float32BufferAttribute(edge, 3));
	g.setAttribute("prof", new THREE.Float32BufferAttribute(pr, 4));
	g.setIndex(idx);
	return g;
}

/** Placing and moving a block. Shared by the picture and its shadow. */
const POSE =
	/* glsl */
	`
attribute vec3 edge; attribute vec4 prof;
attribute vec4 iPlace; // x, y, z, width
attribute vec4 iTurn;  // yaw, pitch, letter, height
attribute vec4 iSay;   // tone, state, state before, a number of its own
attribute vec4 iWhen;  // born, changed, tone before, unused
attribute vec4 iPose;  // lean of the face, bank of the road, ink brightness, unused
uniform float uTime; uniform vec4 uQuake; // where, when, how much
float easeOut( float k ) { k = 1.0 - clamp( k, 0.0, 1.0 ); return 1.0 - k * k * k; }
float easeBack( float k ) { k = clamp( k, 0.0, 1.0 ) - 1.0; return 1.0 + 2.1 * k * k * k + 1.1 * k * k; }
float settle( float s ) { return s < 0.5 ? 0.0 : s < 1.5 ? 0.1 : s < 2.5 ? -0.13 : s < 3.5 ? -0.05 : 0.0; }
void blockPose( inout vec3 p, inout vec3 n ) {
	float age = uTime - iWhen.y; float born = uTime - iWhen.x; float s = iSay.y; float r = iSay.w;
	float cl = cos( iPose.x ); float sl = sin( iPose.x ); p.x += edge.x * ( iPlace.w * 0.5 - 0.022 );
	if ( prof.x > 0.5 ) { p.z += ${(RIDGE.z + RIDGE.depth / 2).toFixed(3)} + cl * ${FACE}; p.y -= sl * ${FACE}; }
	p.z += - cl * prof.y + sl * prof.z; p.y += sl * prof.y + cl * prof.z; if ( prof.w > 0.5 ) n = vec3( 0.0, cl, sl );
	p.y = mix( p.y, - iTurn.w, edge.y );
	float dy = mix( settle( iSay.z ), settle( s ), easeOut( age / 0.13 ) );
	dy -= ( 1.0 - easeBack( born / 0.5 ) ) * 3.4;
	float roll = 0.0; float tip = iPose.y;
	if ( s > 1.5 && s < 2.5 ) dy -= 0.14 * sin( min( age / 0.16, 1.0 ) * PI );
	if ( s > 2.5 && s < 3.5 ) { float w = exp( -age * 9.0 ); p.x += sin( age * 62.0 ) * 0.1 * w; roll = ( r - 0.5 ) * 0.09 * easeOut( age * 5.0 ) + sin( age * 48.0 ) * 0.05 * w; }
	if ( s > 3.5 && iSay.x > 0.5 && iSay.x < 1.5 ) { float f = max( 0.0, age - r * 0.05 ); dy -= 30.0 * f * f; tip -= 2.2 * f; } // an option nobody took drops out of the way at once
	else if ( s > 3.5 ) { float shiver = min( age, r * 0.22 ); p.x += sin( uTime * 70.0 + r * 40.0 ) * 0.035 * step( age, r * 0.22 ); float f = max( 0.0, age - r * 0.22 ); dy -= 9.0 * f * f + shiver * 0.3; roll = ( r - 0.5 ) * 3.4 * f; tip = ( fract( r * 7.3 ) - 0.35 ) * 2.6 * f; }
	float c; float q;
	c = cos( roll ); q = sin( roll ); p.xy = mat2( c, q, -q, c ) * p.xy; n.xy = mat2( c, q, -q, c ) * n.xy;
	c = cos( tip ); q = sin( tip ); p.yz = mat2( c, q, -q, c ) * p.yz; n.yz = mat2( c, q, -q, c ) * n.yz;
	c = cos( iTurn.y ); q = sin( iTurn.y ); if ( edge.y > 0.5 && s < 3.5 ) p.x *= c; else { p.xy = mat2( c, q, -q, c ) * p.xy; n.xy = mat2( c, q, -q, c ) * n.xy; } // posts stay upright on a slope, only the tops lean
	c = cos( iTurn.x ); q = sin( iTurn.x ); p.xz = mat2( c, -q, q, c ) * p.xz; n.xz = mat2( c, -q, q, c ) * n.xz;
	if ( iPose.w > 0.0 ) p *= iPose.w; // a word in the air can be any size
	if ( uQuake.w > 0.0 && iPose.w == 0.0 ) { float d = distance( iPlace.xz, uQuake.xy ); float a = uTime - uQuake.z - d / 24.0; if ( a > 0.0 ) dy += -uQuake.w * exp( -a * 3.4 - d * 0.05 ) * sin( min( a * 11.0, 40.0 ) ); } // something heavy came down: the road goes down and up, nearest first
	p += iPlace.xyz; p.y += dy;
}
`;
const hex = (c: number) => new THREE.Color(c);

export class BlockRoad implements Road {
	readonly root = new THREE.Group();
	readonly mesh: THREE.Mesh;
	private shade: THREE.Mesh;
	private data: THREE.InstancedInterleavedBuffer;
	private arr: Float32Array;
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
		/** One colour per tone (road, choice, help, threat) for the block and for the letter on it. */
		uBlock: {
			value: [
				hex(0x3a3229),
				hex(0xd6c8a8),
				hex(0x2f5563),
				hex(0x5a1f30),
				hex(0x3a3229),
			],
		},
		uInk: {
			value: [
				hex(0xf6eedc),
				hex(0x17130e),
				hex(0xe4f6fb),
				hex(0xffe3ea),
				hex(0xffc070),
			],
		},
		uHot: { value: hex(0xffb35c) },
		uMiss: { value: hex(0xf0466e) },
		uGlow: { value: 1 },
		/** For measuring: paints every letter in a colour of its own, so what covers it can be counted. */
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
		const dress = (g: THREE.InstancedBufferGeometry) => {
			["iPlace", "iTurn", "iSay", "iWhen", "iPose"].forEach((n, i) => {
				g.setAttribute(
					n,
					new THREE.InterleavedBufferAttribute(this.data, 4, i * 4),
				);
			});
			g.instanceCount = 0;
			return g;
		};
		const mat = new THREE.MeshLambertMaterial();
		mat.customProgramCacheKey = () => "road-block";
		mat.onBeforeCompile = (s) => {
			Object.assign(s.uniforms, this.uniforms);
			s.vertexShader = s.vertexShader
				.replace(
					"#include <common>",
					`#include <common>\n${POSE}\nuniform vec3 uBlock[5]; uniform vec3 uInk[5]; uniform vec3 uHot; uniform vec3 uMiss; uniform float uGlow;
varying vec3 vCell; varying vec3 vBody; varying vec4 vInk; varying vec3 vSee; varying vec3 vAcross; varying vec3 vUpward; varying float vDeep; varying float vHalf; varying vec3 vId; varying float vLevel;`,
				)
				.replace(
					"#include <beginnormal_vertex>",
					"vec3 objectNormal = normal; vec3 posed = position; blockPose( posed, objectNormal );",
				)
				.replace("#include <begin_vertex>", "vec3 transformed = posed;")
				.replace(
					"#include <fog_vertex>",
					/* glsl */
					`#include <fog_vertex>
	int tone = int( iSay.x + 0.5 ); int was = int( iWhen.z + 0.5 ); float age = uTime - iWhen.y; float k = easeOut( age / 0.16 ); float st = iSay.y;
	vec3 body = mix( uBlock[ was ], uBlock[ tone ], k ); vec3 ink = mix( uInk[ was ], uInk[ tone ], k ); float glow = tone == 1 ? 0.0 : 0.30; float lift = 0.0;
	if ( st > 0.5 && st < 1.5 ) { ink = tone == 1 ? mix( ink, vec3( 0.58, 0.13, 0.01 ), k ) : mix( ink, uHot, k ); glow = tone == 1 ? 0.0 : mix( glow, 0.95, k ); lift = k; }
	if ( st > 1.5 && st < 2.5 ) { float hot = 1.0 - easeOut( age / 0.5 ); ink = mix( mix( body, ink, 0.34 ), uHot, hot ); glow = hot * 0.9; body *= 0.86; lift = hot * 0.5; }
	if ( st > 2.5 && st < 3.5 ) { float hurt = exp( -age * 2.2 ); body = mix( body * 0.8, uMiss, 0.75 * hurt ); ink = mix( mix( body, ink, 0.5 ), vec3( 1.0 ), hurt ); glow = 0.5 * hurt; }
	if ( st > 3.5 && tone != 1 ) { body = mix( body, uMiss, 0.55 * easeOut( age * 4.0 ) ); ink = mix( ink, uMiss, 0.5 ); }
	vBody = tone == 1 ? body : body + uHot * lift * 0.1 * uGlow; vInk = vec4( ink, glow * uGlow );
	float ch = iTurn.z; vCell = vec3( ( position.x + edge.x * ( iPlace.w * 0.5 - 0.022 ) ), edge.z, ch ); vHalf = iPlace.w * 0.5; vId = vec3( mod( float( gl_InstanceID ), 16.0 ) / 16.0 + 0.03, floor( float( gl_InstanceID ) / 16.0 ) / 64.0 + 0.008, 0.5 );
	vLevel = prof.w; vDeep = clamp( -posed.y + iPlace.y + ( transformed.y - posed.y ), 0.0, 9.0 );
	float cy = cos( iTurn.x ); float sy = sin( iTurn.x ); float cp = cos( iTurn.y ); float sp = sin( iTurn.y );
	vec3 ax = vec3( cp * cy, sp, -cp * sy ); vec3 up = vec3( 0.0, sin( iPose.x ), - cos( iPose.x ) ); up = vec3( up.z * sy - sp * up.y * cy, up.y * cp, up.z * cy + sp * up.y * sy );
	vAcross = normalMatrix * ax; vUpward = normalMatrix * up; vec3 toEye = -mvPosition.xyz; vSee = vec3( dot( toEye, vAcross ), dot( toEye, vUpward ), dot( toEye, transformedNormal ) );`,
				);
			s.fragmentShader = s.fragmentShader
				.replace(
					"#include <common>",
					/* glsl */
					`#include <common>
uniform sampler2D uAtlas; uniform vec3 uCell; uniform float uRaise; uniform float uGlow;
varying vec3 vCell; varying vec3 vBody; varying vec4 vInk; varying vec3 vSee; varying vec3 vAcross; varying vec3 vUpward; varying float vDeep; varying float vHalf; varying vec3 vId; varying float vLevel; uniform float uProbe;
/** Distance to the edge of the letter in world units, positive inside. */
float inkAt( vec2 p, vec2 dx, vec2 dy ) {
	vec2 q = vec2( p.x / uCell.x + 0.5, ( p.y - uCell.y ) / uCell.x ); vec2 inside = step( vec2( 0.02 ), q ) * step( q, vec2( 0.98 ) ); q = clamp( q, 0.02, 0.98 ); float ch = floor( vCell.z + 0.5 );
	vec2 cell = vec2( mod( ch, ${ATLAS.cols}.0 ), floor( ch / ${ATLAS.cols}.0 ) ); vec2 grid = vec2( ${ATLAS.cols}.0, ${ATLAS.rows}.0 );
	return ( textureGrad( uAtlas, ( cell + q ) / grid, dx, dy ).r - 0.5 ) * uCell.z * inside.x * inside.y - ( 1.0 - inside.x * inside.y ) * 0.1;
}`,
				)
				.replace(
					"#include <color_fragment>",
					/* glsl */
					`
	diffuseColor.rgb = vBody; float cover = 0.0; float side = 0.0; float dim = mix( 1.0, 0.5, smoothstep( 0.3, 3.4, vDeep ) );
	float rim = smoothstep( 0.0, 0.05, vHalf - abs( vCell.x ) );
	vec2 grid = uCell.x * vec2( ${ATLAS.cols}.0, ${ATLAS.rows}.0 ); vec2 dx = dFdx( vCell.xy ); vec2 dy = dFdy( vCell.xy ); float px = 0.5 * ( length( dx ) + length( dy ) ); dx /= grid; dy /= grid;
	if ( vCell.y > -0.3 && vCell.y < 0.84 && abs( vCell.x ) < vHalf - 0.03 && vCell.z > -0.5 && abs( vLevel - 1.0 ) < 0.002 ) { // only the flat of the face: seen end on, half a pixel of the rounded edge is half a letter, and it drew a dotted line
		vec2 lean = vSee.xy / max( vSee.z, 0.2 ) * uRaise * smoothstep( 0.036, 0.018, px ); // small letters lie flat, so the dot of an i stays a dot
		 float w = max( px * 0.62, 0.003 );
		float top = inkAt( vCell.xy + lean, dx, dy ); cover = smoothstep( -w, w, top );
		if ( uRaise > 0.0 ) {
			float a = inkAt( vCell.xy + lean * 0.66, dx, dy ); float b = inkAt( vCell.xy + lean * 0.33, dx, dy ); float c = inkAt( vCell.xy, dx, dy ); side = max( smoothstep( -w, w, a ), max( smoothstep( -w, w, b ), smoothstep( -w, w, c ) ) );
			float drop = inkAt( vCell.xy + vec2( -0.045, 0.05 ), dx, dy ); diffuseColor.rgb *= 1.0 - 0.45 * smoothstep( -0.05, 0.03, drop ) * ( 1.0 - side ) * smoothstep( 0.03, 0.09, vHalf - abs( vCell.x ) );
		} else side = cover;
		diffuseColor.rgb = mix( diffuseColor.rgb, vInk.rgb * 0.5, side ); diffuseColor.rgb = mix( diffuseColor.rgb, vInk.rgb, cover ); dim = max( dim, cover );
	}
	diffuseColor.rgb *= dim * mix( 0.82, 1.0, max( rim, side ) );`,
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
					"totalEmissiveRadiance += vInk.rgb * vInk.a * ( cover + ( side - cover ) * 0.25 );",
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
					"vec3 transformed = position; vec3 idle = vec3( 0.0 ); blockPose( transformed, idle );",
				);
		};
		this.mesh = new THREE.Mesh(dress(blockGeometry()), mat);
		this.mesh.frustumCulled = false;
		this.mesh.receiveShadow = true;
		this.mesh.name = "road";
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
	/** The row a letter is drawn from, which is the colour it wears under `uProbe`. */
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
		a[o + 1] = l.y - (gap ? 0.16 : 0);
		a[o + 2] = l.z;
		a[o + 3] = blockWidth(l.ch);
		a[o + 4] = l.yaw;
		a[o + 5] = l.pitch;
		a[o + 6] = glyphOf(l.ch);
		a[o + 7] = this.tall(l);
		a[o + 16] = l.tilt ?? this.lean;
		a[o + 17] = l.roll ?? 0;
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
		a[o + 15] = 0;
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
		a[o + 9] = STATES[l.state];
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
			const o = this.owner[last];
			this.owner[i] = o;
			this.slot.set(o, i);
			this.touch(i);
		}
		this.slot.delete(id);
		this.kept.delete(id);
		this.fit();
	}
	/** Something heavy has come down here: the letters round it go down with it and come up again, `n` deep. */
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
	/** Letters that appear without rising out of the ground, for a scene that starts in the middle. */
	settle() {
		for (let i = 0; i < this.count; i++) {
			this.arr[i * STRIDE + 12] = this.time - 9;
			this.arr[i * STRIDE + 13] = this.time - 9;
		}
		this.data.clearUpdateRanges();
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
