// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Shapes that take long to work out are worked out once and kept by name.
 * Anybody may work them out: a worker does it while the page opens and sends
 * them over (`scene/shapes/workshop.ts`), and whoever asks before they have
 * come makes them on the spot. So everything that sculpts goes through
 * `shaped`, and nothing else has to know. The same name must always give the
 * same shape.
 */
import * as THREE from "three";

const kept = new Map<string, THREE.BufferGeometry>();
let news: string[] = [];
export function shaped(
	name: string,
	make: () => THREE.BufferGeometry,
): THREE.BufferGeometry {
	let g = kept.get(name);
	if (!g) {
		g = make();
		kept.set(name, g);
		news.push(name);
	}
	return g;
}
interface Flat {
	name: string;
	at: [string, ArrayBufferView, number, boolean][];
	index: ArrayBufferView | null;
	user: Record<string, unknown>;
	box: number[] | null;
	ball: number[] | null;
}
/**
 * Everything made since the last time, as plain arrays, and what has to change
 * hands with them.
 */
export function pack(): { flat: Flat[]; hands: ArrayBuffer[] } {
	const hands = new Set<ArrayBuffer>();
	const own = (a: ArrayBufferView) => {
		hands.add(a.buffer as ArrayBuffer);
		return a;
	};
	const flat = news.map((name): Flat => {
		const g = kept.get(name) as THREE.BufferGeometry;
		kept.delete(name);
		const b = g.boundingBox;
		const s = g.boundingSphere;
		return {
			name,
			at: Object.entries(g.attributes).map(([k, a]) => [
				k,
				own((a as THREE.BufferAttribute).array),
				a.itemSize,
				a.normalized,
			]),
			index: g.index && own(g.index.array),
			user: g.userData,
			box: b && [...b.min.toArray(), ...b.max.toArray()],
			ball: s && [...s.center.toArray(), s.radius],
		};
	});
	news = [];
	return { flat, hands: [...hands] };
}
/** The other side of `pack`. What is already here stays. */
export function unpack(flat: Flat[]) {
	for (const f of flat) {
		if (kept.has(f.name)) {
			continue;
		}
		const g = new THREE.BufferGeometry();
		for (const [k, a, n, whole] of f.at) {
			g.setAttribute(k, new THREE.BufferAttribute(a as Float32Array, n, whole));
		}
		if (f.index) {
			g.setIndex(new THREE.BufferAttribute(f.index as Uint16Array, 1));
		}
		g.userData = f.user;
		if (f.box) {
			g.boundingBox = new THREE.Box3(
				new THREE.Vector3().fromArray(f.box),
				new THREE.Vector3().fromArray(f.box, 3),
			);
		}
		if (f.ball) {
			g.boundingSphere = new THREE.Sphere(
				new THREE.Vector3().fromArray(f.ball),
				f.ball[3],
			);
		}
		kept.set(f.name, g);
	}
}
