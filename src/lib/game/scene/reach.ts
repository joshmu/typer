import * as THREE from "three";

/** So many points of a body say how far it reaches. */
const ENOUGH = 400;

/**
 * three.js asks how far each body reaches before it sorts them, and works that
 * out from every point of it, in the frame in which it is first drawn: around
 * ten milliseconds. Only the order of drawing goes by it, so some of its points,
 * as it was laid out, are near enough.
 */
export function installReach() {
	THREE.SkinnedMesh.prototype.computeBoundingSphere = function (
		this: THREE.SkinnedMesh,
	) {
		const { geometry } = this;
		geometry.boundingSphere ??= reachOf(geometry);
		this.boundingSphere = geometry.boundingSphere.clone();
	};
}

function reachOf(geometry: THREE.BufferGeometry): THREE.Sphere {
	const points = geometry.getAttribute("position");
	const step = Math.max(1, Math.floor(points.count / ENOUGH));
	const box = new THREE.Box3();
	const point = new THREE.Vector3();
	for (let i = 0; i < points.count; i += step) {
		box.expandByPoint(point.fromBufferAttribute(points, i));
	}
	return box.getBoundingSphere(new THREE.Sphere());
}
