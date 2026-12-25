// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What the world does when something heavy comes down on it: dust in solid, lit
 * lumps that are eaten away and never fade; and the edge of a blow, seen for a
 * moment in the air.
 */
import * as THREE from "three";
import { GRAIN } from "../road/grain";
/**
 * What comes up out of the ground is the ground: its colour, set by the place.
 */
export const DUST = { uDust: { value: new THREE.Vector3(0.62, 0.58, 0.49) } };
const NOISE = /* glsl */ `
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
export class Dust {
	readonly mesh: THREE.Mesh;
	private a: THREE.InstancedBufferAttribute;
	private b: THREE.InstancedBufferAttribute;
	private c: THREE.InstancedBufferAttribute;
	private next = 0;
	private time = 0;
	private until = 0;
	private uTime = { value: 0 };
	private seed = 1;
	constructor(readonly max = 110) {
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
		this.a = row("from");
		this.b = row("fly");
		this.c = row("look");
		g.instanceCount = max;
		for (let i = 0; i < max; i++) {
			this.a.setW(i, 1e6);
		}
		const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
		m.customProgramCacheKey = () => "heavy-dust";
		m.onBeforeCompile = (s) => {
			s.uniforms.uTime = this.uTime;
			s.uniforms.uDust = DUST.uDust;
			s.vertexShader = s.vertexShader
				.replace(
					"#include <common>",
					`
#include <common>
						attribute vec4 from;
						attribute vec4 fly;
						attribute vec4 look;
						uniform float uTime;
						varying vec3 vP;
						varying float vAge;
						varying float vTone;
						varying vec3 vBall;
						${NOISE}
						float lump( vec3 p, float k ) {
							return abs( n3( p * 1.5 + k ) - 0.35 ) * 1.05 + abs( n3( p * 3.4 + k * 1.7 ) - 0.5 ) * 0.75;
						}
					`,
				)
				.replace(
					"#include <beginnormal_vertex>",
					`
						float age = ( uTime - from.w ) / fly.w;
						float on = step( 0.0, age ) * step( age, 1.0 );
						float grow = 1.0 - exp( -age * 4.5 );
						vec3 d = position;
						float rk = look.y * 31.0;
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
						vBall = normalMatrix * d;
						vP = d * 1.7 + look.y * 17.0;
						vAge = age;
						vTone = look.z;
						vec3 go = fly.xyz * ( 1.0 - exp( -age * 2.6 ) ) * fly.w * 0.55;
						vec3 transformed = from.xyz + go + d * ( 0.55 + 0.75 * l0 ) * look.x * ( 0.25 + 0.95 * grow ) * vec3( 1.15, 0.85, 1.0 ) * on;
						transformed.y += look.w * age * age;
					`,
				);
			// earth thrown up, not smoke: solid, torn at the rim, billows inside
			// billows, in two tones. The dark one is the dusk's, the light one the
			// word's, and it is on the side the word burns
			s.fragmentShader = s.fragmentShader
				.replace(
					"#include <common>",
					`
#include <common>
						uniform vec3 uDust;
						varying vec3 vP;
						varying float vAge;
						varying float vTone;
						varying vec3 vBall;
						${NOISE}`,
				)
				.replace(
					"#include <color_fragment>",
					`
						float bite = n3( vP * 1.1 ) * 0.7 + n3( vP * 3.1 ) * 0.3;
						if ( bite < smoothstep( 0.12, 1.0, vAge ) * 0.98 - 0.02 ) discard;
						diffuseColor.rgb = vec3( 0.12 );
						gAsk = 0.45;
					`,
				)
				.replace(
					"#include <normal_fragment_maps>",
					`
						{
							float rimw = abs( dot( normalize( vViewPosition ), normalize( vBall ) ) );
							float tear = n3( vP * 2.6 + 9.0 ) * 0.7 + n3( vP * 7.0 ) * 0.3;
							if ( rimw < ( tear - 0.12 ) * ( 0.8 + 0.7 * vAge ) ) discard;
							vec3 p = vP * 1.5;
							float e = 0.2;
							float a = n3( p );
							vec3 gr = vec3( n3( p + vec3( e, 0.0, 0.0 ) ), n3( p + vec3( 0.0, e, 0.0 ) ), n3( p + vec3( 0.0, 0.0, e ) ) ) - a;
							normal = normalize( normal - ( viewMatrix * vec4( gr, 0.0 ) ).xyz * 1.1 );
						}
					`,
				)
				.replace(
					"vec3 totalEmissiveRadiance = emissive;",
					"vec3 totalEmissiveRadiance = vec3( 0.0 );",
				)
				.replace(
					"#include <aomap_fragment>",
					`
#include <aomap_fragment>
						\t{
							vec3 to = normalize( ( viewMatrix * vec4( uAir[ 3 ].x * 0.5, 0.95, uAir[ 3 ].y * 0.5, 0.0 ) ).xyz );
							float l = dot( normal, to );
							float s = max( fwidth( l ), 0.02 );
							float hi = smoothstep( 0.30 - s, 0.30 + s, l ), top = smoothstep( 0.80 - s, 0.80 + s, l );
							reflectedLight.directDiffuse *= 0.12;
							reflectedLight.indirectDiffuse *= 0.10;
							vec3 low = uAir[ 14 ].rgb * mix( 0.34, 0.12, vTone );
							totalEmissiveRadiance = low + ( uAir[ 13 ].rgb * uAir[ 13 ].w * 0.055 + low * 0.25 ) * hi + uAir[ 13 ].rgb * uAir[ 13 ].w * 0.09 * top;
						}
					`,
				);
		};
		this.mesh = new THREE.Mesh(g, m);
		this.mesh.frustumCulled = false;
		this.mesh.name = "dust";
		this.mesh.renderOrder = 3;
	}
	private r() {
		this.seed =
			(Math.imul(this.seed ^ (this.seed >>> 15), 2246822519) + 3266489917) >>>
			0;
		return this.seed / 4294967296;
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
		this.a.setXYZW(i, x, y, z, this.time + wait);
		this.b.setXYZW(i, vx, vy, vz, life);
		this.c.setXYZW(i, size, this.r(), dark, rise);
		for (const t of [this.a, this.b, this.c]) {
			t.addUpdateRange(i * 4, 4);
			t.needsUpdate = true;
		}
		this.until = Math.max(this.until, this.time + wait + life);
	}
	/** Out from under a foot. `away` keeps it to the far side of the words. */
	stamp(
		x: number,
		y: number,
		z: number,
		wide: number,
		n: number,
		dark = 0,
		away = true,
	) {
		for (let k = 0; k < n; k++) {
			const a = (k / n) * Math.PI * 2 + this.r() * 0.7;
			const s = Math.sin(a);
			if (away && s > 0.25) {
				continue;
			}
			const v = wide * (0.9 + this.r() * 0.9);
			this.put(
				x + Math.cos(a) * wide * 0.55,
				y,
				z + s * wide * 0.4,
				Math.cos(a) * v,
				wide * (0.15 + this.r() * 0.45),
				s * v * 0.8,
				wide * (0.28 + this.r() * 0.26),
				1.3 + this.r() * 1.2,
				dark,
				this.r() * 0.08,
			);
		}
	}
	update(dt: number) {
		this.time += dt;
		this.uTime.value = this.time;
		this.mesh.visible = this.time < this.until;
	}
}
/** The front of a blow: a thin bright skin, only ever behind the words. */
export class Shell {
	readonly mesh: THREE.Mesh;
	private m: THREE.ShaderMaterial;
	private t = 9;
	private n = 0;
	constructor() {
		this.m = new THREE.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide,
			toneMapped: false,
			uniforms: {
				uK: { value: 0 },
				uFrom: { value: new THREE.Vector3() },
				uSide: { value: new THREE.Vector3(0, 0, 1) },
			},
			vertexShader: `
				varying vec3 vN;
				varying vec3 vV;
				varying vec3 vW;
				void main() {
					vec4 w = modelMatrix * vec4( position, 1.0 );
					vW = w.xyz;
					vN = normalize( mat3( modelMatrix ) * normal );
					vV = normalize( cameraPosition - w.xyz );
					gl_Position = projectionMatrix * viewMatrix * w;
				}
			`,
			fragmentShader: `
				varying vec3 vN;
				varying vec3 vV;
				varying vec3 vW;
				uniform float uK;
				uniform vec3 uFrom;
				uniform vec3 uSide;
				void main() {
					if ( dot( vW - uFrom, uSide ) > -0.5 ) discard;
					float e = 1.0 - abs( dot( normalize( vN ), vV ) );
					float a = smoothstep( 0.86, 0.985, e ) * 0.9 + smoothstep( 0.4, 1.0, e ) * 0.14;
					gl_FragColor = vec4( vec3( 1.0 ), min( 1.0, a * 1.5 ) * uK );
				}
			`,
		});
		this.mesh = new THREE.Mesh(
			new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.55),
			this.m,
		);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 4;
		this.mesh.visible = false;
		this.mesh.name = "shell";
	}
	go(at: THREE.Vector3, road: THREE.Vector3, side: THREE.Vector3, n: number) {
		this.t = 0;
		this.n = n;
		this.mesh.position.copy(at);
		this.m.uniforms.uFrom.value.copy(road);
		this.m.uniforms.uSide.value.copy(side);
	}
	update(dt: number) {
		this.t += dt;
		const k = this.t / 0.5;
		this.mesh.visible = k < 1;
		if (k < 1) {
			this.mesh.scale.setScalar(6 + 30 * (1 - (1 - k) ** 2));
			this.m.uniforms.uK.value = this.n * (1 - k) ** 1.4;
		}
	}
}
