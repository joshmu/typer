// Written by scripts/game/port. The next run writes over any change made here.
/**
 * From one place into the next. There is never a line in the picture with one
 * country on this side of it and another on that side: something goes over
 * everything but the rider and his words, from the side he is going to, and
 * when it has gone by it is another place. What it is belongs to the place he
 * comes to: a wave, a curtain, a page being turned, a lid that shuts and opens,
 * torn sheets of snow. It is one draw over the whole picture, only while it
 * lasts. Whoever is not to be covered has left his mark in the stencil
 * (`uncovered`).
 */
import * as THREE from "three";
import { PLACES } from "./places";

const KIND: Record<string, number> = {
	harbour: 1,
	mirror: 1,
	circus: 2,
	last: 4,
	library: 3,
	field: 3,
	valley: 3,
	nursery: 4,
	winter: 5,
};
/**
 * Seconds: until all is covered, until the other place is let go of, until it
 * is all there.
 */
const SHUT = 0.4;
const HOLD = 0.6;
const OPEN = 1.02;
const srgb = (h: number, k = 1) => {
	const c = new THREE.Color();
	c.setHex(h, THREE.LinearSRGBColorSpace);
	return c.multiplyScalar(k);
};
export class Passage {
	readonly mesh: THREE.Mesh;
	/** Seconds since it began, or -1. */
	t = -1;
	private slow = 1;
	private mid: (() => void) | null = null;
	private u = {
		uK: { value: new THREE.Vector2() },
		uKind: { value: 1 },
		uT: { value: 0 },
		uDeep: { value: new THREE.Color() },
		uLow: { value: new THREE.Color() },
		uAspect: { value: 1.6 },
	};
	constructor() {
		const m = new THREE.ShaderMaterial({
			uniforms: this.u,
			transparent: true,
			depthTest: false,
			depthWrite: false,
			toneMapped: false,
			fog: false,
			stencilWrite: true,
			stencilWriteMask: 0,
			stencilFunc: THREE.NotEqualStencilFunc,
			stencilRef: 1,
			vertexShader: `
				varying vec2 vP;
				void main() {
					vP = position.xy * 0.5 + 0.5;
					gl_Position = vec4( position.xy, 0.0, 1.0 );
				}
			`,
			fragmentShader: /* glsl */ `
				varying vec2 vP;
				uniform vec2 uK;
				uniform float uKind;
				uniform float uT;
				uniform vec3 uDeep;
				uniform vec3 uLow;
				uniform float uAspect;
				float h1( float n ) {
					return fract( sin( n * 127.1 + 3.7 ) * 4375.85 );
				}
				float n1( float x ) {
					float i = floor( x );
					float f = x - i;
					f = f * f * ( 3.0 - 2.0 * f );
					return mix( h1( i ), h1( i + 1.0 ), f );
				}
				/** How far along it is at this height: the line of its edge, in widths of the picture. */
				float edge( float y, float n ) {
					if ( uKind < 1.5 ) {
						float c = 0.30 * pow( y, 1.6 ) - 0.16;
						return c - 0.030 * sin( y * 7.0 + uT * 7.0 + n ) - 0.016 * abs( sin( y * 31.0 + n * 3.0 + uT * 3.0 ) ) - 0.03 * n1( y * 17.0 + n * 9.0 );
					}
					if ( uKind < 2.5 ) return 0.05 * sin( y * 4.0 - uT * 6.0 + n ) * ( 1.2 - y ) - 0.05 * ( 1.0 - y ) * ( 1.0 - y );
					if ( uKind < 3.5 ) return 0.24 * ( y - 0.5 ) + 0.05 * sin( y * 3.1 );
					return 0.34 * ( h1( floor( y * 13.0 ) + n * 31.0 ) - 0.5 ) + 0.02 * n1( y * 90.0 );
				}
				void main() {
					vec2 p = vP;
					float a;
					float rim;
					vec3 c = uDeep;
					float w = 1.5 * fwidth( p.x );
					if ( uKind < 0.5 ) {
						gl_FragColor = vec4( uDeep, uK.x * ( 1.0 - uK.y ) );
						return;
					}
					if ( uKind > 3.5 && uKind < 4.5 ) {
						/* two lids, and what is between them */
						float open = max( 1.0 - uK.x, uK.y );
						float x = ( p.x - 0.5 ) * 1.15;
						float half_ = 0.86 * open * sqrt( max( 0.0, 1.0 - x * x ) ) * ( 1.0 + 0.5 * open ) ;
						float d = abs( p.y - 0.48 + 0.10 * x * x ) - half_ + 0.02 * ( 1.0 - open );
						w = 1.5 * fwidth( p.y );
						a = smoothstep( - w, w, d );
						rim = a * smoothstep( 0.014, 0.0, d ) * step( 0.03, open );
						float lash = abs( fract( x * 22.0 + d * 1.3 * sign( x ) ) - 0.5 );
						c += uLow * 0.10 * smoothstep( 0.16, 0.10, lash ) * smoothstep( 0.20, 0.04, d ) + uLow * 0.045 * smoothstep( 0.02, 0.0, abs( fract( d * 7.0 ) - 0.5 ) - 0.40 );
					}
					else {
						float f1 = 1.34 - 1.68 * uK.x + edge( p.y, 0.0 ), f2 = 1.34 - 1.68 * uK.y + edge( p.y, 5.0 );
						float d1 = p.x - f1, d2 = f2 - p.x;
						float d = min( d1, d2 );
						a = smoothstep( - w, w, d );
						rim = a * smoothstep( uKind < 1.5 ? 0.010 : 0.005, 0.0, d );
						if ( uKind < 1.5 ) {
							/* its own streaks run up it and over */ float s = p.x - edge( p.y, 0.0 ) * 1.0 + 1.68 * uK.x;
							float l = abs( fract( s * 6.0 + 0.12 * sin( p.y * 5.0 + uT * 4.0 ) ) - 0.5 );
							c += uLow * ( 0.13 * smoothstep( 0.10, 0.02, l ) * n1( p.y * 9.0 + floor( s * 6.0 ) * 7.0 ) + 0.06 * smoothstep( 0.2, 1.0, p.y ) );
							float foam = smoothstep( 0.075, 0.0, d1 ) * step( 0.55, n1( d1 * 160.0 + p.y * 50.0 ) * 0.6 + n1( p.y * 120.0 ) * 0.4 );
							c = mix( c, uLow * 0.85, foam * 0.8 );
						}
						else if ( uKind < 2.5 ) {
							/* folds of heavy cloth */ float s = p.x + 1.68 * uK.x * 0.8 + 0.015 * sin( p.y * 4.0 - uT * 6.0 );
							float g = 0.5 + 0.5 * sin( s * 62.0 + 1.3 * sin( s * 23.0 ) );
							c += uLow * 0.26 * g * g * ( 0.35 + 0.65 * p.y );
							c += uLow * 0.5 * smoothstep( 0.012, 0.0, abs( p.y - 0.055 - 0.012 * sin( s * 62.0 ) ) );
						}
						else if ( uKind < 3.5 ) {
							/* a leaf as large as the sky: lines of print, and light on the curl of it */ float s = p.x + 1.68 * uK.x;
							float ln = p.y * 30.0 + s * 2.0;
							float wd = step( 0.24, h1( floor( ln ) * 7.0 + floor( s * 24.0 ) ) );
							c += uLow * 0.10 * wd * smoothstep( 0.18, 0.14, abs( fract( ln ) - 0.5 ) );
							c = mix( c, uLow * 0.72, smoothstep( 0.055, 0.0, d1 ) * 0.75 + 0.5 * smoothstep( 0.030, 0.0, d2 ) );
						}
						else {
							float row = floor( p.y * 13.0 );
							c += uLow * 0.16 * h1( row + 3.0 ) + uLow * 0.10 * step( 0.72, n1( p.y * 90.0 + row ) );
						}
					}
					c = mix( c, uLow, rim * 0.85 );
					gl_FragColor = vec4( c, a );
				}
			`,
		});
		this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 1e4;
		this.mesh.visible = false;
		this.mesh.name = "passage";
	}
	/**
	 * He comes to a place. `mid` is called once, when nothing of the old one can
	 * be seen any more.
	 */
	go(id: string, calm: boolean, mid: () => void) {
		this.mid?.();
		const { sky } = PLACES[id];
		this.u.uKind.value = calm ? 0 : (KIND[id] ?? 3);
		this.u.uDeep.value.copy(srgb(sky.mist, 0.13));
		this.u.uLow.value.copy(srgb(sky.low ?? sky.mist));
		this.slow = calm ? 1.7 : 1;
		this.mid = mid;
		this.t = 0;
	}
	/** From before it covers anything until it is gone. */
	get on() {
		return this.t >= 0;
	}
	/** The part of it when all is dark. */
	get shut() {
		return this.t >= SHUT * this.slow && this.t < HOLD * this.slow;
	}
	reset() {
		this.t = -1;
		this.mid = null;
		this.mesh.visible = false;
	}
	update(dt: number, aspect: number) {
		if (this.t < 0) {
			return;
		}
		this.t += dt;
		const t = this.t / this.slow;
		this.u.uT.value = this.t;
		this.u.uAspect.value = aspect;
		const e = (a: number, b: number) => {
			const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
			return k * k * (3 - 2 * k);
		};
		this.u.uK.value.set(e(0, SHUT), e(HOLD, OPEN));
		this.mesh.visible = t < OPEN;
		if (this.mid && t >= SHUT) {
			const m = this.mid;
			this.mid = null;
			m();
		}
		if (t >= OPEN) {
			this.t = -1;
		}
	}
}
/** Nothing goes over these. */
export function uncovered(o: THREE.Object3D) {
	o.traverse((x) => {
		const m = (x as THREE.Mesh).material;
		for (const q of m ? (Array.isArray(m) ? m : [m]) : []) {
			if (!q.transparent && !q.stencilWrite) {
				q.stencilWrite = true;
				q.stencilRef = 1;
				q.stencilFunc = THREE.AlwaysStencilFunc;
				q.stencilZPass = THREE.ReplaceStencilOp;
			}
		}
	});
}
