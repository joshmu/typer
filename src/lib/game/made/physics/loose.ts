// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Small loose stuff: chips that fly, bounce, skid and lie, and dust that the
 * air carries. Too light to push anything, so they are points with a size, but
 * each has a mass, a ground and a wind. Chips take their speed from what threw
 * them; dust gives its speed up to the air within a moment and after that goes
 * where the air goes, so a blow can be seen to pass through it.
 */
import * as THREE from "three";
import { GRAIN } from "../road/grain";
import type { Air } from "./air";
import { dice } from "./hull";
import { G } from "./solver";

const a3 = { x: 0, y: 0, z: 0 };
/** Chips and drops. */
export class Chips {
	readonly mesh: THREE.Mesh;
	private p: Float32Array;
	private v: Float32Array;
	private life: Float32Array;
	private inst: THREE.InstancedBufferAttribute;
	private turn: THREE.InstancedBufferAttribute;
	private hue: THREE.InstancedBufferAttribute;
	private spin: Float32Array;
	private kind: Uint8Array;
	private lie: Uint8Array;
	private next = 0;
	readonly rnd = dice(77);
	private c = new THREE.Color();
	/** Still moving. */
	awake = 0;
	private live = 0;
	/** Told when a drop of water lands. */
	plop: ((x: number, z: number, v: number, m: number) => void) | null = null;
	constructor(
		readonly max: number,
		private floor: (x: number, z: number) => number,
	) {
		const g = new THREE.InstancedBufferGeometry();
		const ico = new THREE.IcosahedronGeometry(0.5, 0);
		const q = ico.getAttribute("position");
		const P = new Float32Array(q.array);
		for (let i = 0; i < P.length; i += 3) {
			/* a flake, not a ball */
			P[i] *= 1.25;
			P[i + 1] *= 0.55;
			P[i + 2] *= 0.9;
			if (P[i] > 0.3) {
				P[i + 1] += 0.1;
			}
		}
		g.setAttribute("position", new THREE.BufferAttribute(P, 3));
		g.computeVertexNormals();
		const row = (n: string) => {
			const t = new THREE.InstancedBufferAttribute(
				new Float32Array(max * 4),
				4,
			);
			t.setUsage(THREE.DynamicDrawUsage);
			g.setAttribute(n, t);
			return t;
		};
		this.inst = row("aAt");
		this.turn = row("aTurn");
		this.hue = row("aHue");
		g.instanceCount = max;
		this.p = new Float32Array(max * 3);
		this.v = new Float32Array(max * 3);
		this.life = new Float32Array(max);
		this.spin = new Float32Array(max * 2);
		this.kind = new Uint8Array(max);
		this.lie = new Uint8Array(max);
		const m = new THREE.MeshLambertMaterial();
		m.customProgramCacheKey = () => "physics-chips";
		m.onBeforeCompile = (s) => {
			s.vertexShader = s.vertexShader
				.replace(
					"#include <common>",
					`
#include <common>
						attribute vec4 aAt;
						attribute vec4 aTurn;
						attribute vec4 aHue;
						varying vec4 vC;
						mat3 about( vec3 u, float a ) {
							float c = cos( a ), s = sin( a ), t = 1.0 - c;
							return mat3( t * u.x * u.x + c, t * u.x * u.y + s * u.z, t * u.x * u.z - s * u.y, t * u.x * u.y - s * u.z, t * u.y * u.y + c, t * u.y * u.z + s * u.x, t * u.x * u.z + s * u.y, t * u.y * u.z - s * u.x, t * u.z * u.z + c );
						}
					`,
				)
				.replace(
					"#include <beginnormal_vertex>",
					`
						mat3 tn = about( normalize( aTurn.xyz ), aTurn.w );
						vec3 objectNormal = tn * normal;
						vC = aHue;
					`,
				)
				.replace(
					"#include <begin_vertex>",
					`
						vec3 transformed = tn * ( position * mix( vec3( 1.0 ), vec3( 0.55, 1.1, 0.7 ), step( 0.5, aHue.w ) ) ) * aAt.w + aAt.xyz;
					`,
				);
			s.fragmentShader = s.fragmentShader
				.replace("#include <common>", "#include <common>\nvarying vec4 vC;")
				.replace("#include <color_fragment>", "diffuseColor.rgb = vC.rgb;")
				.replace(
					"vec3 totalEmissiveRadiance = emissive;",
					"vec3 totalEmissiveRadiance = vC.rgb * ( vC.w > 0.5 ? 0.35 : 0.05 );",
				);
		};
		this.mesh = new THREE.Mesh(g, m);
		this.mesh.frustumCulled = false;
		this.mesh.name = "chips";
		this.mesh.receiveShadow = true;
	}
	clear() {
		this.life.fill(0);
		this.live = 0;
		for (let i = 0; i < this.max; i++) {
			this.inst.setW(i, 0);
		}
		this.inst.needsUpdate = true;
	}
	/** `kind` 0 is stone, 1 is water. */
	put(
		x: number,
		y: number,
		z: number,
		vx: number,
		vy: number,
		vz: number,
		size: number,
		life: number,
		kind = 0,
	) {
		const i = this.next;
		this.next = (i + 1) % this.max;
		const r = this.rnd;
		const k = i * 3;
		this.p[k] = x;
		this.p[k + 1] = y;
		this.p[k + 2] = z;
		this.v[k] = vx;
		this.v[k + 1] = vy;
		this.v[k + 2] = vz;
		this.life[i] = life;
		this.kind[i] = kind;
		this.lie[i] = 0;
		this.spin[i * 2] = r() * 6;
		this.spin[i * 2 + 1] = (r() - 0.5) * 22;
		this.inst.setW(i, size);
		this.turn.setXYZW(i, r() - 0.5, r() - 0.5, r() - 0.5 || 0.1, 0);
		this.hue.setXYZW(i, this.c.r, this.c.g, this.c.b, kind);
		this.turn.needsUpdate = this.hue.needsUpdate = true;
		this.live = this.max;
	}
	colour(c: number, k = 1) {
		this.c.setHex(c).multiplyScalar(k);
		return this;
	}
	/** Thrown out of a point: up and away from `(nx, nz)`'s other side. */
	spray(
		x: number,
		y: number,
		z: number,
		n: number,
		speed: number,
		size: number,
		up = 1,
		dx = 0,
		dz = 0,
		spread = 1,
		kind = 0,
	) {
		const r = this.rnd;
		for (let k = 0; k < n; k++) {
			const a = r() * Math.PI * 2;
			const s = speed * (0.35 + 0.65 * Math.sqrt(r()));
			/* small ones go fast */
			const w = size * (0.35 + 0.9 * r() * r());
			const f = s * Math.sqrt(size / (w + size * 0.6));
			this.put(
				x + Math.cos(a) * size * 2,
				y,
				z + Math.sin(a) * size * 2,
				Math.cos(a) * f * 0.6 * spread + dx * f,
				f * up * (0.4 + 0.8 * r()),
				Math.sin(a) * f * 0.6 * spread + dz * f,
				w,
				3 + r() * 5,
				kind,
			);
		}
	}
	step(h: number, air: Air) {
		if (!this.live) {
			return;
		}
		const { p, v, life, spin, lie } = this;
		let up = 0;
		let any = false;
		for (let i = 0; i < this.max; i++) {
			if (life[i] <= 0) {
				continue;
			}
			any = true;
			life[i] -= h;
			if (life[i] <= 0) {
				this.inst.setW(i, 0);
				continue;
			}
			if (lie[i]) {
				continue;
			}
			up++;
			const k = i * 3;
			const size = this.inst.getW(i);
			air.at(p[k], p[k + 1], p[k + 2], a3);
			const wet = this.kind[i] === 1;
			const rx = a3.x - v[k];
			const ry = a3.y - v[k + 1];
			const rz = a3.z - v[k + 2];
			const f = Math.min(
				0.4,
				((0.01 * Math.sqrt(rx * rx + ry * ry + rz * rz) + 0.02) /
					(size + 0.02)) *
					h,
			);
			v[k] += rx * f;
			v[k + 1] += ry * f - G * h;
			v[k + 2] += rz * f;
			p[k] += v[k] * h;
			p[k + 1] += v[k + 1] * h;
			p[k + 2] += v[k + 2] * h;
			spin[i * 2] += spin[i * 2 + 1] * h;
			const g = this.floor(p[k], p[k + 2]) + size * 0.22;
			if (p[k + 1] < g) {
				const vn = v[k + 1];
				p[k + 1] = g;
				if (wet) {
					life[i] = 0;
					this.inst.setW(i, 0);
					this.plop?.(p[k], p[k + 2], -vn, size);
					continue;
				}
				if (vn < 0) {
					v[k + 1] = -vn * 0.26;
				}
				v[k] *= 0.62;
				v[k + 2] *= 0.62;
				spin[i * 2 + 1] = spin[i * 2 + 1] * 0.5 + v[k] * 3;
				const e = 0.3;
				const sx =
					this.floor(p[k] + e, p[k + 2]) - this.floor(p[k] - e, p[k + 2]);
				const sz =
					this.floor(p[k], p[k + 2] + e) - this.floor(p[k], p[k + 2] - e);
				if (Math.abs(sx) + Math.abs(sz) > 0.42) {
					/* too steep to stay */
					v[k] -= sx * G * h * 6;
					v[k + 2] -= sz * G * h * 6;
				} else if (
					Math.abs(v[k + 1]) < 0.35 &&
					v[k] * v[k] + v[k + 2] * v[k + 2] < 0.05
				) {
					lie[i] = 1;
				}
			}
		}
		this.awake = up;
		if (!any) {
			this.live = 0;
		}
	}
	/** The floor has moved under those that lie. */
	stir() {
		this.lie.fill(0);
	}
	show(ahead: number) {
		if (!this.live) {
			this.mesh.visible = false;
			return;
		}
		this.mesh.visible = true;
		const a = this.inst.array as Float32Array;
		const t = this.turn.array as Float32Array;
		for (let i = 0; i < this.max; i++) {
			if (this.life[i] <= 0) {
				continue;
			}
			const k = i * 3;
			const o = i * 4;
			const s = this.lie[i] ? 0 : ahead;
			a[o] = this.p[k] + this.v[k] * s;
			a[o + 1] = this.p[k + 1] + this.v[k + 1] * s;
			a[o + 2] = this.p[k + 2] + this.v[k + 2] * s;
			if (this.life[i] < 0.4) {
				a[o + 3] *= 0.9;
			}
			t[o + 3] = this.spin[i * 2];
		}
		this.inst.needsUpdate = this.turn.needsUpdate = true;
	}
}
export const NOISE = /* glsl */ `
	float h31( vec3 p ) {
		p = fract( p * vec3( 0.1031, 0.1130, 0.0973 ) );
		p += dot( p, p.yzx + 33.33 );
		return fract( ( p.x + p.y ) * p.z );
	}
	${GRAIN}
	float n3( vec3 p ) {
		return grain3( p );
	}
`;
/**
 * Dust: solid, lit lumps that are eaten away and never fade. The same picture
 * as before; now the air moves them.
 */
export class Dust {
	readonly mesh: THREE.Mesh;
	private a: THREE.InstancedBufferAttribute;
	private b: THREE.InstancedBufferAttribute;
	private next = 0;
	private p: Float32Array;
	private v: Float32Array;
	private age: Float32Array;
	private life: Float32Array;
	private rise: Float32Array;
	private rnd = dice(5);
	awake = 0;
	constructor(
		readonly max = 110,
		private floor: (x: number, z: number) => number = () => -1e9,
	) {
		const ico = new THREE.IcosahedronGeometry(1, 3);
		const g = new THREE.InstancedBufferGeometry();
		g.setAttribute("position", ico.getAttribute("position"));
		g.setAttribute("normal", ico.getAttribute("normal"));
		const row = (n: string) => {
			const t = new THREE.InstancedBufferAttribute(
				new Float32Array(max * 4),
				4,
			);
			t.setUsage(THREE.DynamicDrawUsage);
			g.setAttribute(n, t);
			return t;
		};
		this.a = row("aAt");
		this.b = row("aLook");
		g.instanceCount = max;
		this.p = new Float32Array(max * 3);
		this.v = new Float32Array(max * 3);
		this.age = new Float32Array(max).fill(9);
		this.life = new Float32Array(max).fill(1);
		this.rise = new Float32Array(max);
		for (let i = 0; i < max; i++) {
			this.a.setW(i, 9);
		}
		const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
		m.customProgramCacheKey = () => "physics-dust";
		m.onBeforeCompile = (s) => {
			s.vertexShader = s.vertexShader
				.replace(
					"#include <common>",
					`
#include <common>
						attribute vec4 aAt;
						attribute vec4 aLook;
						varying vec3 vP;
						varying float vAge;
						varying float vTone;
						${NOISE}
						float lump( vec3 p, float k ) {
							return abs( n3( p * 1.5 + k ) - 0.35 ) * 1.05 + abs( n3( p * 3.4 + k * 1.7 ) - 0.5 ) * 0.75;
						}
					`,
				)
				.replace(
					"#include <beginnormal_vertex>",
					`
						float age = aAt.w;
						float on = step( 0.0, age ) * step( age, 1.0 );
						vec3 d = position;
						float rk = aLook.y * 31.0 + age * 0.5;
						float l0 = lump( d, rk );
						vec3 t1 = normalize( cross( d, vec3( 0.31, 0.9, 0.2 ) ) );
						vec3 t2 = cross( d, t1 );
						float l1 = lump( normalize( d + t1 * 0.16 ), rk );
						float l2 = lump( normalize( d + t2 * 0.16 ), rk );
						vec3 objectNormal = normalize( d - ( t1 * ( l1 - l0 ) + t2 * ( l2 - l0 ) ) * 6.0 );
					`,
				)
				.replace(
					"#include <begin_vertex>",
					`
						vP = d * 1.7 + aLook.y * 17.0;
						vAge = age;
						vTone = aLook.z;
						vec3 transformed = aAt.xyz + d * ( 0.55 + 0.75 * l0 ) * aLook.x * vec3( 1.15, 0.85, 1.0 ) * on;
					`,
				);
			s.fragmentShader = s.fragmentShader
				.replace(
					"#include <common>",
					`
#include <common>
						varying vec3 vP;
						varying float vAge;
						varying float vTone;
						${NOISE}`,
				)
				.replace(
					"#include <color_fragment>",
					`
						float bite = n3( vP * 1.3 ) * 0.65 + n3( vP * 3.7 ) * 0.35;
						if ( bite < smoothstep( 0.22, 1.0, vAge ) * 0.98 - 0.06 ) discard;
						diffuseColor.rgb = mix( vec3( 0.62, 0.58, 0.49 ), vec3( 0.045, 0.05, 0.056 ), vTone );
						diffuseColor.rgb *= clamp( 0.22 + 4.0 * dot( uAir[ 14 ].rgb, vec3( 0.3, 0.5, 0.2 ) ), 0.22, 0.9 );
						/* no paler than the air of the place */ totalEmissiveRadiance = diffuseColor.rgb * 0.30;
						gEdge = ( n3( vP * 3.0 ) - 0.5 ) * 0.5;
					`,
				);
		};
		this.mesh = new THREE.Mesh(g, m);
		this.mesh.frustumCulled = false;
		this.mesh.name = "dust";
		this.mesh.receiveShadow = true;
		this.big = new Float32Array(max);
		this.look = new Float32Array(max * 2);
	}
	private look = new Float32Array(0);
	private big: Float32Array;
	clear() {
		this.age.fill(9);
		for (let i = 0; i < this.max; i++) {
			this.a.setW(i, 9);
		}
		this.a.needsUpdate = true;
	}
	put(
		x: number,
		y: number,
		z: number,
		vx: number,
		vy: number,
		vz: number,
		size: number,
		life: number,
		dark = 0,
		wait = 0,
		rise = 0.6,
	) {
		const i = this.next;
		this.next = (i + 1) % this.max;
		const k = i * 3;
		this.p[k] = x;
		this.p[k + 1] = y;
		this.p[k + 2] = z;
		this.v[k] = vx;
		this.v[k + 1] = vy;
		this.v[k + 2] = vz;
		this.age[i] = -wait / life;
		this.life[i] = life;
		this.rise[i] = rise;
		this.big[i] = size;
		this.look[i * 2] = this.rnd();
		this.look[i * 2 + 1] = dark;
	}
	/** Out from under something. `away` keeps it to the far side of the words. */
	stamp(
		x: number,
		y: number,
		z: number,
		wide: number,
		n: number,
		dark = 0,
		away = true,
	) {
		const r = this.rnd;
		for (let k = 0; k < n; k++) {
			const a = (k / n) * Math.PI * 2 + r() * 0.7;
			const s = Math.sin(a);
			if (away && s > 0.25) {
				continue;
			}
			const v = wide * (1.2 + r() * 1.2);
			this.put(
				x + Math.cos(a) * wide * 0.55,
				y,
				z + s * wide * 0.4,
				Math.cos(a) * v,
				wide * (0.15 + r() * 0.45),
				s * v * 0.8,
				wide * (0.28 + r() * 0.26),
				0.65 + r() * 0.7,
				dark,
				0,
				0.8,
			);
		}
	}
	step(h: number, air: Air) {
		let up = 0;
		const { p, v, age } = this;
		for (let i = 0; i < this.max; i++) {
			if (age[i] >= 1) {
				continue;
			}
			up++;
			const was = age[i];
			age[i] += h / this.life[i];
			if (was < 0) {
				continue;
			}
			const k = i * 3;
			const s = this.big[i];
			air.at(p[k], p[k + 1] + s * 0.4, p[k + 2], a3);
			/* the bigger the cloud the longer it keeps its own way */
			const f = 1 - Math.exp((-h * 1.9) / (0.35 + s * 0.45));
			v[k] += (a3.x * 0.8 - v[k]) * f;
			v[k + 1] += (a3.y + this.rise[i] * (0.8 - 1.7 * was) - v[k + 1]) * f;
			/* up while it is hot from the blow, then down */
			v[k + 2] += (a3.z * 0.8 - v[k + 2]) * f;
			p[k] += v[k] * h;
			p[k + 1] += v[k + 1] * h;
			p[k + 2] += v[k + 2] * h;
			const g = this.floor(p[k], p[k + 2]) + s * 0.18;
			if (p[k + 1] < g) {
				p[k + 1] = g;
				if (v[k + 1] < 0) {
					/* it spreads where it lands */
					const q = -v[k + 1] * 0.5;
					const l = Math.hypot(v[k], v[k + 2]) + 0.1;
					v[k] += (v[k] / l) * q;
					v[k + 2] += (v[k + 2] / l) * q;
					v[k + 1] = 0;
				}
			}
		}
		this.awake = up;
	}
	show(ahead: number) {
		this.mesh.visible = this.awake > 0;
		if (!this.awake) {
			return;
		}
		const a = this.a.array as Float32Array;
		const b = this.b.array as Float32Array;
		let n = 0;
		for (let i = 0; i < this.max; i++) {
			const g = this.age[i];
			if (g >= 1 || g < 0) {
				continue;
			}
			/* only those there are, packed */
			const o = n++ * 4;
			const k = i * 3;
			b[o + 1] = this.look[i * 2];
			b[o + 2] = this.look[i * 2 + 1];
			a[o] = this.p[k] + this.v[k] * ahead;
			a[o + 1] = this.p[k + 1] + this.v[k + 1] * ahead;
			a[o + 2] = this.p[k + 2] + this.v[k + 2] * ahead;
			a[o + 3] = g;
			b[o] = this.big[i] * (0.25 + 0.95 * (1 - Math.exp(-Math.max(0, g) * 9)));
		}
		(this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount =
			Math.max(1, n);
		this.mesh.visible = n > 0;
		this.a.needsUpdate = this.b.needsUpdate = true;
	}
}
