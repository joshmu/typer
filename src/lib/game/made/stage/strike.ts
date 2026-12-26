// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What the editor does to a word: a red line through it, in the air and along
 * the ground before it, drawn from its end to its beginning. A brush that was
 * too full and then runs dry; it doesn't glow and it isn't orange.
 */
import * as THREE from "three";

const mat = () =>
	new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		side: THREE.DoubleSide,
		uniforms: {
			uP: { value: 0 },
			uGone: { value: 0 },
			uLong: { value: 6 },
			uSeed: { value: 0 },
		},
		vertexShader: `
			varying vec2 vU;
			void main() {
				vU = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}
		`,
		fragmentShader: `
			varying vec2 vU;
			uniform float uP;
			uniform float uGone;
			uniform float uLong;
			uniform float uSeed;
			float h( vec2 p ) {
				return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
			}
			float n( vec2 p ) {
				vec2 i = floor( p ), f = fract( p );
				f = f * f * ( 3.0 - 2.0 * f );
				return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y );
			}
			void main() {
				float x = vU.x * uLong, along = vU.x, y = vU.y * 2.0 - 1.0;
				if ( along > uP ) discard;
				float bow = 0.16 * sin( along * 5.0 + uSeed ) + 0.10 * ( n( vec2( x * 0.6, uSeed ) ) - 0.5 );
				y -= bow;
				float edge = 0.62 + 0.20 * n( vec2( x * 2.2, uSeed + 3.0 ) ) + 0.10 * n( vec2( x * 9.0, 7.0 ) ) - 0.30 * smoothstep( 0.55, 1.0, along ) - 0.35 * smoothstep( 0.06, 0.0, along );
				if ( abs( y ) > edge ) discard;
				/* the hairs of the brush, where it runs dry */ float dry = smoothstep( 0.35, 1.0, along ) * 0.75 + uGone * 1.2;
				float hair = n( vec2( x * 0.8, y * 17.0 + uSeed ) ) * 0.7 + n( vec2( x * 5.0, y * 30.0 ) ) * 0.3;
				if ( hair < dry - 0.12 ) discard;
				vec3 c = mix( vec3( 0.20, 0.004, 0.014 ), vec3( 0.36, 0.008, 0.022 ), n( vec2( x * 1.3, y * 5.0 ) ) );
				c *= 1.0 - 0.45 * smoothstep( edge - 0.22, edge, abs( y ) );
				gl_FragColor = vec4( c, 1.0 );
#include <tonemapping_fragment>
#include <colorspace_fragment>
			}
		`,
	});
export class Strike {
	readonly root = new THREE.Group();
	private air = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat());
	private road = new THREE.Mesh(
		new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
		mat(),
	);
	private t = 99;
	constructor() {
		for (const m of [this.air, this.road]) {
			m.frustumCulled = false;
			m.renderOrder = 6;
			m.position.y = -500;
			this.root.add(m);
		}
		this.root.visible = false; /* its shader is sent when he can ride already */
	}
	/** From one end of a word to the other. */
	go(a: THREE.Vector3, b: THREE.Vector3, high: number) {
		const d = b.clone().sub(a);
		const l0 = d.length();
		const long = l0 + 2.9;
		const yaw = Math.atan2(-d.z, d.x);
		/*
		 * further past its beginning than past its end, where he still has to read
		 */
		const mid = a
			.clone()
			.lerp(b, 0.5)
			.addScaledVector(d, 0.75 / (l0 || 1));
		const n = new THREE.Vector3(
			Math.sin(yaw + Math.PI),
			0,
			Math.cos(yaw + Math.PI),
		);
		this.t = 0;
		this.root.visible = true;
		const pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
		for (const [m, w, o] of [
			[this.air, high, 0],
			[this.road, high * 1.7, 1],
		] as const) {
			m.rotation.set(0, yaw, pitch, "YZX");
			m.scale.set(long * (o ? 1.25 : 1), o ? 1 : w, o ? w : 1);
			m.position.copy(mid).addScaledVector(n, o ? 1.9 : 0.75);
			m.position.y -= o ? 1.55 : 0.42;
			const u = m.material.uniforms;
			u.uLong.value = long;
			u.uSeed.value = (long * 7.3 + o * 3) % 6;
			u.uP.value = 0;
			u.uGone.value = 0;
		}
	}
	/** Where a ground is, so that it lies on it. */
	lie(y: number) {
		this.road.position.y = y + 0.05;
	}
	update(dt: number) {
		if (this.t > 9) {
			return;
		}
		this.t += dt;
		const t = this.t;
		for (const [m, late, stay] of [
			[this.air, 0, 1.15],
			[this.road, 0.07, 3.6],
		] as const) {
			const u = m.material.uniforms;
			const q = Math.min(1, Math.max(0, (t - late) / 0.2));
			u.uP.value = 1 - (1 - q) ** 2;
			u.uGone.value = Math.max(0, (t - stay) / 0.7);
			if (m === this.air && t > stay) {
				m.position.y -= dt * 2.2 * (t - stay);
			}
			if (t > stay + 0.75) {
				m.position.y = -500;
			}
		}
		if (t > 5) {
			this.clear();
		}
	}
	clear() {
		this.t = 99;
		this.root.visible = false;
		this.air.position.y = this.road.position.y = -500;
	}
}
