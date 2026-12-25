// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What the water of the mirror makes of whoever has the picture: himself once
 * more, upside down under his own feet, dark, and drawn out into slats the
 * further down he goes. It is not the scene again: only his body, in one flat
 * colour, without his hair, his ice or his smoke.
 */
import * as THREE from "three";
import type { Star } from "./frame";

const LESS = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/**
 * The same body, and only the faces that are there whatever has been said of
 * him; of somebody very finely made not every hair and nail.
 */
function less(g: THREE.BufferGeometry) {
	let o = LESS.get(g);
	if (o) {
		return o;
	}
	const G = g.getAttribute("grow");
	const I = (g.index as THREE.BufferAttribute).array;
	const out = new Uint32Array(I.length);
	let n = 0;
	for (let i = 0; i + 2 < I.length; i += 3) {
		if (G && (G.getX(I[i]) > 0 || G.getX(I[i + 1]) > 0)) {
			continue;
		}
		out[n++] = I[i];
		out[n++] = I[i + 1];
		out[n++] = I[i + 2];
	}
	o = new THREE.BufferGeometry();
	for (const k of ["position", "skinIndex", "skinWeight"]) {
		o.setAttribute(k, g.getAttribute(k));
	}
	o.setIndex(new THREE.BufferAttribute(out.slice(0, n), 1));
	LESS.set(g, o);
	return o;
}
export class Double {
	readonly mesh: THREE.SkinnedMesh;
	private of: THREE.SkinnedMesh | null = null;
	private u = {
		uWater: { value: 0 },
		uTall: { value: 1 },
		uAt: { value: new THREE.Vector3() },
		uTime: { value: 0 },
		uK: { value: 0 },
	};
	constructor() {
		const m = new THREE.ShaderMaterial({
			uniforms: this.u,
			transparent: true,
			side: THREE.DoubleSide,
			toneMapped: false,
			depthFunc: THREE.LessDepth,
			/*
			 * all of it lies at one depth, so every point of the picture takes it
			 * once, however often he crosses himself
			 */
			vertexShader: `
#include <common>
#include <skinning_pars_vertex>
				uniform float uWater;
				uniform vec3 uAt;
				uniform float uTime;
				varying float vDown;
				varying vec2 vW;
				void main() {
#include <skinbase_vertex>
#include <begin_vertex>
#include <skinning_vertex>
					vec4 w = modelMatrix * vec4( transformed, 1.0 );
					vDown = w.y - uWater;
					w.y = uWater - vDown;
					vW = w.xz;
					vec4 c = projectionMatrix * viewMatrix * vec4( uAt.x, uWater, uAt.z, 1.0 );
					gl_Position = projectionMatrix * viewMatrix * w;
					vW = vec2( gl_Position.x / gl_Position.w, vDown );
					gl_Position.z = c.z / c.w * gl_Position.w;
				}
			`,
			fragmentShader: `
				uniform float uTall;
				uniform float uTime;
				uniform float uK;
				varying float vDown;
				varying vec2 vW;
				float h1( float n ) {
					return fract( sin( n * 127.1 + 3.7 ) * 4375.85 );
				}
				void main() {
					if ( vDown < 0.0 ) discard;
					float k = vDown / uTall;
					/* the water between him and the reader is never quite still: it takes him away in long thin slats, more of them the nearer they are */ float row = pow( k, 0.8 ) * 46.0 - uTime * 0.25;
					float i = floor( row );
					float f = abs( fract( row ) - 0.5 ) * 2.0;
					float cut = smoothstep( 0.12, 0.95, k ) * ( 0.35 + 0.65 * h1( i ) ) * ( 0.75 + 0.25 * sin( vW.x * 9.0 + i * 2.4 + uTime * 0.7 ) );
					float a = smoothstep( cut - 0.10, cut + 0.10, 1.0 - f + 0.06 );
					a *= 0.90 * ( 1.0 - 0.72 * smoothstep( 0.10, 1.0, k ) ) * uK;
					if ( a < 0.01 ) discard;
					gl_FragColor = vec4( 0.022, 0.014, 0.026, a );
				}
			`,
		});
		const g = new THREE.BufferGeometry();
		g.setAttribute(
			"position",
			new THREE.BufferAttribute(new Float32Array(9), 3),
		);
		g.setAttribute(
			"skinIndex",
			new THREE.BufferAttribute(new Uint16Array(12), 4),
		);
		g.setAttribute(
			"skinWeight",
			new THREE.BufferAttribute(new Float32Array(12), 4),
		);
		this.mesh = new THREE.SkinnedMesh(g, m);
		this.mesh.bind(new THREE.Skeleton([new THREE.Bone()]), new THREE.Matrix4());
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 4;
		this.mesh.name = "his double in the water";
		this.mesh.visible = false;
	}
	/** `foot` is where he meets the water, `on` how far he is there. */
	update(
		q: Star | null,
		foot: number,
		tall: number,
		on: number,
		clock: number,
	) {
		const p = (
			q?.body as unknown as { p?: { mesh?: THREE.SkinnedMesh } } | undefined
		)?.p?.mesh;
		this.mesh.visible = !!p?.isSkinnedMesh && on > 0.01;
		if (!p || !this.mesh.visible || !q) {
			return;
		}
		if (this.of !== p) {
			this.of = p;
			this.mesh.geometry = less(p.geometry);
			this.mesh.bind(
				p.skeleton,
				p.bindMatrix,
			); /* it stands nowhere itself, so the bones put it straight into the world */
		}
		const u = this.u;
		u.uWater.value = foot;
		u.uTall.value = tall;
		u.uAt.value.copy(q.root.getWorldPosition(u.uAt.value));
		u.uTime.value = clock;
		u.uK.value = on;
	}
}
