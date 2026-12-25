import * as THREE from "three";

const VERTEX = /* glsl */ `
varying vec2 vUv;
varying float vDepth;
void main() {
	vUv = position.xz;
	vec4 p = viewMatrix * instanceMatrix * vec4( position, 1.0 );
	vDepth = -p.z;
	gl_Position = projectionMatrix * p;
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying float vDepth;
void main() {
	float dark = 1.0 - smoothstep( 0.0, 1.0, length( vUv ) );
	gl_FragColor = vec4( 0.05, 0.04, 0.06, dark * dark * 0.62 * smoothstep( 70.0, 30.0, vDepth ) );
}
`;

/** Lifts a patch clear of the ground it lies on. */
const LIFT = 0.04;
const UP = new THREE.Vector3(0, 1, 0);

/** Soft dark patches where things touch the ground, all in one draw. They seat everything even when shadows are off.
 * `take` a number, `put` that patch somewhere, and `give` the number back. */
export class Contacts {
	readonly mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
	private free: number[] = [];
	private matrix = new THREE.Matrix4();
	private rotation = new THREE.Quaternion();
	private position = new THREE.Vector3();
	private scale = new THREE.Vector3();

	constructor(readonly max = 420) {
		const material = new THREE.ShaderMaterial({
			vertexShader: VERTEX,
			fragmentShader: FRAGMENT,
			transparent: true,
			depthWrite: false,
			polygonOffset: true,
			polygonOffsetFactor: -2,
			polygonOffsetUnits: -2,
			toneMapped: false,
		});
		const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
		this.mesh = new THREE.InstancedMesh(flat, material, max);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 2;
		this.mesh.name = "contact shadows";
		for (let i = max - 1; i >= 0; i--) {
			this.give(i);
		}
	}

	/** -1 when all are in use. `put` and `give` ignore -1, so nobody has to check. */
	take() {
		return this.free.pop() ?? -1;
	}

	give(i: number) {
		if (i >= 0) {
			this.put(i, 0, -99, 0, 0);
			this.free.push(i);
		}
	}

	/** `radius` is its size along x and `depth` along z, before it is tilted to lie along the ground's `normal`. */
	put(
		i: number,
		x: number,
		y: number,
		z: number,
		radius: number,
		depth = radius,
		normal: THREE.Vector3 = UP,
	) {
		if (i < 0) {
			return;
		}
		this.matrix.compose(
			this.position.set(x, y + LIFT, z),
			this.rotation.setFromUnitVectors(UP, normal),
			this.scale.set(radius, 1, depth),
		);
		this.mesh.setMatrixAt(i, this.matrix);
		this.mesh.instanceMatrix.addUpdateRange(i * 16, 16);
		this.mesh.instanceMatrix.needsUpdate = true;
	}

	dispose() {
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
		this.mesh.dispose();
	}
}
