// Written by scripts/game/port. The next run writes over any change made here.
/**
 * A hand put somewhere: on the road, on a knee, on a bag. The arm bends to let
 * it, by `k`.
 */
import * as THREE from "three";
import type { Puppet } from "../sculpt";

const A = new THREE.Quaternion();
const B = new THREE.Quaternion();
const C = new THREE.Quaternion();
export function reachMix(
	p: Puppet,
	n: "R" | "L",
	to: THREE.Vector3,
	pole: THREE.Vector3,
	k: number,
	turn = 0,
) {
	const u = p.b(`arm${n}`);
	const m = p.b(`fore${n}`);
	const h = p.b(`hand${n}`);
	A.copy(u.quaternion);
	B.copy(m.quaternion);
	C.copy(h.quaternion);
	p.reach(`arm${n}`, `fore${n}`, `hand${n}`, to, pole, 1);
	h.quaternion.identity();
	if (turn) {
		p.r(`hand${n}`, 0, 0, turn);
	}
	const w = Math.min(1, k);
	if (w < 1) {
		u.quaternion.slerpQuaternions(A, u.quaternion.clone(), w);
		m.quaternion.slerpQuaternions(B, m.quaternion.clone(), w);
		h.quaternion.slerpQuaternions(C, h.quaternion.clone(), w);
	}
}
/** Where a joint is, in the body's own space. */
export function placeOf(p: Puppet, n: string, out: THREE.Vector3) {
	out.set(0, 0, 0);
	let o: THREE.Object3D | null = p.b(n);
	while (o && o !== p.mesh) {
		o.updateMatrix();
		out.applyMatrix4(o.matrix);
		o = o.parent;
	}
	return out;
}
