// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The library. No sky: one window, very high up, and it follows the words. What
 * comes through it is a hard shaft that falls across the shelves, and a word
 * changes the glass.
 */
import * as THREE from "three";
import { AIR_DATA } from "../../road/light";
import { ease, type Flavour, lerp, type Mood, type World } from "./types";

let mesh: THREE.InstancedMesh | null = null;
const uniforms = {
	uHue: { value: new THREE.Color() },
	uK: { value: 0 },
	uTime: { value: 0 },
	uAir: { value: AIR_DATA },
};
const P = new THREE.Vector3();
let spread = 0;
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const S = new THREE.Vector3();
const D = new THREE.Vector3();
const A = new THREE.Vector3();
/**
 * Where the library is a hall with its own beams and its own great window (52
 * to 57 of the air), nothing is added: the word is what comes through the
 * glass. The beams, the window and the blade of light across the floor take its
 * colour; there is no burst, because there is no sky. They are written afresh
 * every frame, so they may be painted over.
 */
function hall(w: World, m: Mood) {
	const { word: q } = w;
	const k = q.live
		? (w.calm ? ease(0, 1.4, q.t) : ease(0.1, 0.34, q.t)) *
			(1 - 0.45 * ease(1.6, 5, q.t))
		: 0;
	const gone = q.live && q.t < 0.14 && !w.calm ? 0.25 : 1;
	m.bank = lerp(1, 0.16, k);
	m.keep = 0.8 * k;
	m.took = 0;
	m.low = lerp(1, 0.4, k);
	const D = AIR_DATA;
	const to = (i: number, c: THREE.Color, a: number, up = 1) => {
		D[i * 4] = lerp(D[i * 4], c.r * up, a);
		D[i * 4 + 1] = lerp(D[i * 4 + 1], c.g * up, a);
		D[i * 4 + 2] = lerp(D[i * 4 + 2], c.b * up, a);
	};
	to(53, q.hue, 0.92 * k);
	to(57, q.hue, 0.85 * k);
	to(55, q.hue, 0.8 * k);
	D[52 * 4 + 2] *= (1 + 3.4 * k) * gone;
	D[53 * 4 + 3] = Math.min(1, D[53 * 4 + 3] * (1 + k));
	D[57 * 4 + 3] *= (1 + 0.8 * k) * gone;
	m.sun = gone * (1 + 0.2 * k);
}
const library: Flavour = {
	id: "library",
	make() {
		const g = new THREE.PlaneGeometry(1, 1, 1, 1);
		const m = new THREE.ShaderMaterial({
			uniforms,
			transparent: true,
			depthWrite: false,
			toneMapped: false,
			side: THREE.DoubleSide,
			blending: THREE.CustomBlending,
			blendSrc: THREE.OneFactor,
			blendDst: THREE.OneMinusSrcColorFactor,
			vertexShader: `
				varying vec2 vUv;
				varying float vI;
				varying vec3 vW;
				void main() {
					vUv = uv;
					vI = float( gl_InstanceID );
					vec4 w = instanceMatrix * vec4( position, 1.0 );
					vW = w.xyz;
					gl_Position = projectionMatrix * viewMatrix * w;
				}
			`,
			fragmentShader: `
				varying vec2 vUv;
				varying float vI;
				varying vec3 vW;
				uniform vec3 uHue;
				uniform float uK;
				uniform float uTime;
				float h( vec2 p ) {
					p = fract( p * vec2( 0.1031, 0.1137 ) );
					p += dot( p, p.yx + 19.19 );
					return fract( p.x * p.y * 7.31 );
				}
				float n( vec2 p ) {
					vec2 i = floor( p ), f = fract( p );
					f = f * f * ( 3.0 - 2.0 * f );
					return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y );
				}
				void main() {
					float x = abs( vUv.x - 0.5 ) * 2.0;
					float pane = smoothstep( 1.0, 0.985, x ) * ( 1.0 - 0.75 * smoothstep( 0.035, 0.025, abs( fract( vUv.x * 3.0 ) - 0.5 ) ) );
					float dust = 0.55 + 0.6 * n( vec2( vUv.x * 5.0 + vI * 7.0, vUv.y * 9.0 + uTime * 0.05 ) ) * n( vec2( vUv.x * 17.0 - uTime * 0.03, vUv.y * 40.0 ) + 4.0 );
					float fall = smoothstep( 0.0, 0.18, vUv.y ) * mix( 0.55, 1.0, vUv.y );
					gl_FragColor = vec4( uHue * pane * dust * fall * uK * ( 1.0 - 0.22 * vI ), 1.0 );
				}
			`,
		});
		mesh = new THREE.InstancedMesh(g, m, 3);
		mesh.frustumCulled = false;
		mesh.renderOrder = 6;
		mesh.name = "library: the window";
		return mesh;
	},
	fuel: (f) => ({
		takes: undefined,
		beams: Math.min(f.beams, 0.2),
		size: f.size * 0.9,
	}),
	frame(w, m, dt) {
		if (AIR_DATA[52 * 4 + 2] > 0) {
			hall(w, m);
			uniforms.uK.value = 0;
			if (mesh) {
				mesh.visible = false;
			}
			return;
		}
		const { word, n, r } = w;
		const on = word.live;
		const open = on
			? w.calm
				? ease(0, 1.6, word.t)
				: ease(0.16, 0.42, word.t)
			: 1;
		const target = on
			? w.at
			: P.copy(w.me).addScaledVector(r, 5).addScaledVector(n, 5);
		spread += ((on && word.fresh ? 1.7 : 1) - spread) * (1 - Math.exp(-dt * 6));
		m.bank = on ? 0.42 : 0.7;
		m.keep = on ? 0.7 : 0;
		m.took = 0;
		m.low = on ? 0.5 : 0.8;
		m.sun = on ? 1.25 : 1;
		m.fill = on && word.t < 0.2 && !w.calm ? 0.4 : 0.75;
		w.sunFrom = D.copy(n)
			.multiplyScalar(0.42)
			.addScaledVector(r, -0.36)
			.setY(0.83)
			.normalize();
		if (!mesh) {
			return;
		}
		uniforms.uTime.value = w.clock;
		uniforms.uHue.value.copy(word.hue).lerp(word.core, on ? 0.12 : 0.35);
		uniforms.uK.value = on
			? lerp(0.1, 0.56, open) * (word.fresh ? 1 : 0.7)
			: 0.2;
		for (let i = 0; i < 3; i++) {
			const L = 62;
			const wide = [7.5, 3.0, 2.2][i] * spread;
			A.copy(target)
				.addScaledVector(r, [0, 9.5, -8][i] * spread)
				.addScaledVector(n, 2 + i * 5);
			A.y = w.me.y - 2.5;
			const x = S.copy(r);
			const z = new THREE.Vector3().crossVectors(x, D).normalize();
			const x2 = new THREE.Vector3().crossVectors(D, z).normalize();
			M.makeBasis(x2, D, z);
			Q.setFromRotationMatrix(M);
			A.addScaledVector(D, L / 2);
			M.compose(A, Q, S.set(wide, L, 1));
			mesh.setMatrixAt(i, M);
		}
		mesh.instanceMatrix.needsUpdate = true;
		void UP;
	},
};
export default library;
