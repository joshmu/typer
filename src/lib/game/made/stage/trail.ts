// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The way he has just come, as one stroke of light behind him: always there,
 * thin at its end, in the colour that whatever is behind him is not. So he can
 * be found at a glance, however far off the camera is. One mesh, one draw.
 */
import * as THREE from "three";

const N = 40;
const UP = new THREE.Vector3();
const D = new THREE.Vector3();
const W = new THREE.Vector3();
export class Trail {
	readonly mesh: THREE.Mesh;
	readonly colour = new THREE.Color(1, 1, 1);
	/**
	 * 0 to 1: how much of it has been taken by what is behind him, from its far
	 * end on.
	 */
	eaten = 0;
	private pts = Array.from({ length: N }, () => new THREE.Vector3());
	private n = 0;
	private pos: THREE.BufferAttribute;
	private col: THREE.BufferAttribute;
	private t = 0;
	private k = 0;
	constructor() {
		const g = new THREE.BufferGeometry();
		this.pos = new THREE.BufferAttribute(new Float32Array(N * 6), 3);
		this.col = new THREE.BufferAttribute(new Float32Array(N * 8), 4);
		this.pos.setUsage(THREE.DynamicDrawUsage);
		this.col.setUsage(THREE.DynamicDrawUsage);
		g.setAttribute("position", this.pos);
		g.setAttribute("color", this.col);
		const ix: number[] = [];
		for (let i = 0; i < N - 1; i++) {
			const a = i * 2;
			ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
		}
		g.setIndex(ix);
		this.mesh = new THREE.Mesh(
			g,
			new THREE.MeshBasicMaterial({
				vertexColors: true,
				transparent: true,
				depthWrite: false,
				side: THREE.DoubleSide,
				forceSinglePass: true,
				fog: false,
			}),
		);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 4;
		this.mesh.name = "trail";
	}
	reset() {
		this.n = 0;
	}
	/**
	 * `at` the middle of his back, `speed` how fast he goes: standing still there
	 * is hardly any of it.
	 */
	update(
		dt: number,
		at: THREE.Vector3,
		camera: THREE.Camera,
		speed: number,
		wide: number,
		on: boolean,
	) {
		this.t += dt;
		const { pts } = this;
		if (!this.n || pts[0].distanceTo(at) > 9) {
			for (const p of pts) {
				p.copy(at);
			}
			this.n = N;
		}
		if (pts[1].distanceTo(at) > 0.24) {
			const last = pts.pop() as THREE.Vector3;
			pts.unshift(last.copy(at));
		} else {
			pts[0].copy(at);
		}
		this.k +=
			((on ? Math.min(1, 0.35 + speed * 0.12) : 0) - this.k) *
			(1 - Math.exp(-dt * 4));
		UP.setFromMatrixColumn(camera.matrixWorld, 1);
		const { r, g, b } = this.colour;
		for (let i = 0; i < N; i++) {
			const q = i / (N - 1);
			const p = pts[i];
			const next = pts[Math.min(N - 1, i + 1)];
			const prev = pts[Math.max(0, i - 1)];
			D.subVectors(prev, next);
			if (D.lengthSq() < 1e-6) {
				D.set(1, 0, 0);
			}
			W.setFromMatrixColumn(camera.matrixWorld, 2).cross(D).normalize();
			const w = wide * (1 - q) ** 0.8 * Math.min(1, q * 9 + 0.25);
			const wave = Math.sin(q * 9 - this.t * 6) * 0.16 * q * wide * 3;
			const x = p.x + W.x * wave;
			const y = p.y + W.y * wave;
			const z = p.z + W.z * wave;
			this.pos.setXYZ(i * 2, x + W.x * w, y + W.y * w, z + W.z * w);
			this.pos.setXYZ(i * 2 + 1, x - W.x * w, y - W.y * w, z - W.z * w);
			const e = Math.max(0, Math.min(1, (q - (1.05 - this.eaten * 1.25)) * 5));
			const a =
				this.k *
				((1 - q) ** 1.3 * 0.85 * (1 - e) +
					e * 0.9 * (1 - q) ** 0.5 * this.eaten);
			const r1 = r + (0.95 - r) * e;
			const g1 = g + (0.03 - g) * e;
			const b1 = b + (0.07 - b) * e;
			this.col.setXYZW(i * 2, r1, g1, b1, a);
			this.col.setXYZW(i * 2 + 1, r1, g1, b1, a * 0.55);
		}
		this.pos.needsUpdate = this.col.needsUpdate = true;
		this.mesh.visible = this.k > 0.02;
	}
}
