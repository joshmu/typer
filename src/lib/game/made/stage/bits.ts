// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Debris: every chip, spark and drop in the game from one mesh and one draw.
 * The path of each is worked out on the graphics card from when it was thrown,
 * so a burst of twenty writes twenty small rows once and then costs nothing.
 * The oldest are used again, so it never grows. `arc` throws from one thing to
 * another, so that what does something to a neighbour can be seen to do it.
 */

import * as THREE from "three";
import { dressed } from "./look";

export class Bits {
	readonly mesh: THREE.Mesh;
	private rows: Record<
		"from" | "fly" | "look" | "last",
		THREE.InstancedBufferAttribute
	>;
	private next = 0;
	private time = 0;
	private until = 0;
	private uTime = { value: 0 };
	private colour = new THREE.Color();
	constructor(
		readonly max = 256,
		private floor?: (x: number, z: number) => number,
	) {
		const box = new THREE.BoxGeometry(1, 1, 1);
		const g = new THREE.InstancedBufferGeometry();
		g.index = box.index;
		g.setAttribute("position", box.getAttribute("position"));
		g.setAttribute("normal", box.getAttribute("normal"));
		const row = (n: string, size: number) => {
			const t = new THREE.InstancedBufferAttribute(
				new Float32Array(max * size),
				size,
			);
			t.setUsage(THREE.DynamicDrawUsage);
			g.setAttribute(n, t);
			return t;
		};
		this.rows = {
			from: row("from", 4),
			fly: row("fly", 4),
			look: row("look", 4),
			last: row("last", 2),
		};
		g.instanceCount = max;
		const m = new THREE.MeshLambertMaterial();
		m.customProgramCacheKey = () => "stage-bits";
		m.onBeforeCompile = (s) => {
			s.uniforms.uTime = this.uTime;
			s.vertexShader = s.vertexShader
				.replace(
					"#include <common>",
					`
#include <common>
						attribute vec4 from;
						attribute vec4 fly;
						attribute vec4 look;
						attribute vec2 last;
						uniform float uTime;
						varying vec4 vC;
						mat2 bt( float a ) {
							float c = cos( a );
							float s = sin( a );
							return mat2( c, s, -s, c );
						}
					`,
				)
				.replace(
					"#include <beginnormal_vertex>",
					`
						float t = uTime - from.w;
						vec3 objectNormal = normal;
						vec3 p = position;
						float spin = 6.0 + fract( look.w * 13.0 ) * 6.0;
						p.yz = bt( t * spin ) * p.yz;
						objectNormal.yz = bt( t * spin ) * objectNormal.yz;
						p.xy = bt( t * spin * 0.7 ) * p.xy;
						objectNormal.xy = bt( t * spin * 0.7 ) * objectNormal.xy;
					`,
				)
				.replace(
					"#include <begin_vertex>",
					`
						float sz = ( 0.07 + 0.13 * fract( look.w * 7.0 ) ) * smoothstep( last.x, last.x * 0.7, t ) * step( 0.0, t ) * abs( last.y );
						sz *= 1.0;
						p *= vec3( 1.9, 0.75, 1.15 ) * ( 0.7 + 0.6 * fract( look.w * 5.0 ) );
						vec3 c = from.xyz + fly.xyz * t;
						float y = from.y + fly.y * t - 10.0 * t * t;
						c.y = fly.w + abs( y - fly.w ) * ( y < fly.w ? 0.22 : 1.0 );
						vec3 transformed = c + p * sz;
						vC = vec4( look.rgb, last.y < 0.0 ? 1.1 : 0.05 );
					`,
				)
				.replace(
					"#include <project_vertex>",
					`
#include <project_vertex>
						/* nothing thrown about may cross a letter: in the air it counts as five metres further off than it is, so it goes behind the road */ {
							vec4 far = projectionMatrix * ( mvPosition - vec4( 0.0, 0.0, 5.0 * smoothstep( -0.05, 0.10, transformed.y - fly.w ), 0.0 ) );
							gl_Position.z = far.z / far.w * gl_Position.w;
						}
					`,
				);
			s.fragmentShader = s.fragmentShader
				.replace("#include <common>", "#include <common>\nvarying vec4 vC;")
				.replace("#include <color_fragment>", "diffuseColor.rgb = vC.rgb;")
				.replace(
					"vec3 totalEmissiveRadiance = emissive;",
					"vec3 totalEmissiveRadiance = vC.rgb * vC.a;",
				);
		};
		this.mesh = new THREE.Mesh(g, m);
		this.mesh.frustumCulled = false;
		this.mesh.name = "bits";
		dressed(this.mesh, "bits");
		for (let i = 0; i < max; i++) {
			this.rows.from.setW(i, 1e6);
		}
	}
	private put(
		at: THREE.Vector3,
		v: [number, number, number],
		y: number,
		life: number,
		size: number,
		wait = 0,
	) {
		const i = this.next;
		this.next = (this.next + 1) % this.max;
		const r = this.rows;
		const { colour } = this;
		r.from.setXYZW(i, at.x, at.y, at.z, this.time + wait);
		r.fly.setXYZW(i, v[0], v[1], v[2], y);
		r.look.setXYZW(i, colour.r, colour.g, colour.b, Math.random());
		r.last.setXY(i, life, size);
		for (const t of Object.values(r)) {
			t.addUpdateRange(i * t.itemSize, t.itemSize);
			t.needsUpdate = true;
		}
		this.until = Math.max(this.until, this.time + wait + life);
	}
	/** All ways at once. `glows` for sparks. */
	burst(at: THREE.Vector3, colour: number, n = 14, power = 1, glows = false) {
		this.colour.setHex(colour);
		const y = (this.floor?.(at.x, at.z) ?? at.y - 3) + 0.08;
		const any = () => (Math.random() - 0.5) * 6 * power;
		for (let k = 0; k < n; k++) {
			this.put(
				at,
				[any(), (2 + Math.random() * 5) * power, any()],
				y,
				1.25,
				glows ? -1 : 1,
			);
		}
	}
	/** A fan of sparks one way, small and quick, that bounce where `y` is. */
	spray(
		at: THREE.Vector3,
		v: THREE.Vector3,
		colour: number,
		n: number,
		y: number,
	) {
		this.colour.setHex(colour);
		for (let k = 0; k < n; k++) {
			const q = 0.5 + Math.random() * 1.1;
			this.put(
				at,
				[
					v.x * q + (Math.random() - 0.5) * 1.6,
					v.y * q + Math.random() * 1.2,
					v.z * q + (Math.random() - 0.5) * 1.6,
				],
				y,
				0.3 + Math.random() * 0.35,
				-(0.34 + Math.random() * 0.4),
			);
		}
	}
	/** Low and outwards from a ring, like dust from under something heavy. */
	ring(at: THREE.Vector3, r: number, colour: number, n = 30) {
		this.colour.setHex(colour);
		const p = new THREE.Vector3();
		for (let k = 0; k < n; k++) {
			const a = (k / n) * Math.PI * 2 + Math.random() * 0.2;
			p.set(at.x + Math.cos(a) * r, at.y + 0.1, at.z + Math.sin(a) * r * 0.8);
			const v = 3 + Math.random() * 4;
			this.put(
				p,
				[Math.cos(a) * v, 1.5 + Math.random() * 3, Math.sin(a) * v],
				at.y - 0.2,
				1,
				1.9,
			);
		}
	}
	/**
	 * Pieces of something that was built: few, big, and they come down. `side`
	 * keeps them on the far side of the words.
	 */
	rubble(
		at: THREE.Vector3,
		colour: number,
		n: number,
		power: number,
		size: number,
	) {
		this.colour.setHex(colour);
		const y = (this.floor?.(at.x, at.z) ?? at.y - 3) - 1;
		for (let k = 0; k < n; k++) {
			this.put(
				at,
				[
					(Math.random() - 0.5) * 7 * power,
					(2.5 + Math.random() * 6) * power,
					(-0.15 - Math.random()) * 5 * power,
				],
				y,
				1.5,
				size * (0.5 + Math.random()),
			);
		}
	}
	/** From one thing to another in a stream, landing after `seconds`. */
	arc(
		from: THREE.Vector3,
		to: THREE.Vector3,
		colour: number,
		n = 16,
		seconds = 0.34,
		glows = false,
	) {
		this.colour.setHex(colour);
		const any = (k: number) => (Math.random() - 0.5) * k;
		const at = new THREE.Vector3();
		for (let k = 0; k < n; k++) {
			at.set(from.x + any(0.8), from.y + any(0.9), from.z + any(0.8));
			const T = seconds * (0.85 + Math.random() * 0.3);
			this.put(
				at,
				[
					(to.x + any(0.9) - at.x) / T,
					(to.y + any(0.9) - at.y + 8 * T * T) / T,
					(to.z + any(0.9) - at.z) / T,
				],
				at.y - 30,
				T,
				glows ? -1.7 : 1.7,
				(k / n) * 0.16,
			);
		}
	}
	update(dt: number) {
		this.time += dt;
		this.uTime.value = this.time;
		this.mesh.visible = this.time < this.until;
	}
	dispose() {
		this.mesh.geometry.dispose();
		(this.mesh.material as THREE.Material).dispose();
		this.mesh.removeFromParent();
	}
}
