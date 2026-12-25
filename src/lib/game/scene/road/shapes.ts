/** Geometry that three.js does not come with. */
import * as THREE from "three";

type Corner = [number, number, number];

/** The eight corners of a box as signs, in x, y, z. */
const CORNERS: Corner[] = Array.from({ length: 8 }, (_, bits) => [
	bits & 1 ? 1 : -1,
	bits & 2 ? 1 : -1,
	bits & 4 ? 1 : -1,
]);

/** Each corner has three vertices, one per axis, and each belongs to the face that looks along that axis. */
const vertexOf = (axis: number, corner: Corner) =>
	axis * 8 +
	(corner[0] > 0 ? 1 : 0) +
	(corner[1] > 0 ? 2 : 0) +
	(corner[2] > 0 ? 4 : 0);

/** A corner with the sign `along` on `axis`, and `next` and `last` on the two axes after it. */
function cornerAt(axis: number, along: number, next: number, last: number) {
	const corner: Corner = [0, 0, 0];
	corner[axis] = along;
	corner[(axis + 1) % 3] = next;
	corner[(axis + 2) % 3] = last;
	return corner;
}

/** A box with one bevel all round, and normals that make the bevel look turned. 44 triangles. */
export function bevelBox(
	width: number,
	height: number,
	depth: number,
	bevel: number,
): THREE.BufferGeometry {
	const half = [width / 2, height / 2, depth / 2];
	const inset = Math.min(bevel, ...half.map((v) => v * 0.95));
	const positions: number[] = [];
	const normals: number[] = [];
	const index: number[] = [];
	for (let axis = 0; axis < 3; axis++) {
		for (const corner of CORNERS) {
			for (let k = 0; k < 3; k++) {
				positions.push(corner[k] * (k === axis ? half[k] : half[k] - inset));
				normals.push(k === axis ? corner[k] : 0);
			}
		}
	}

	const vertex = (n: number) => new THREE.Vector3().fromArray(positions, n * 3);
	/** The box is convex and centred, so a triangle that looks towards the middle is the wrong way round. */
	const triangle = (a: number, b: number, c: number) => {
		const from = vertex(a);
		const normal = vertex(b).sub(from).cross(vertex(c).sub(from));
		const outwards = normal.dot(from.add(vertex(b)).add(vertex(c))) >= 0;
		index.push(a, ...(outwards ? [b, c] : [c, b]));
	};
	for (let axis = 0; axis < 3; axis++) {
		for (const side of [-1, 1]) {
			const at = (next: number, last: number) =>
				vertexOf(axis, cornerAt(axis, side, next, last));
			triangle(at(-1, -1), at(1, -1), at(1, 1));
			triangle(at(-1, -1), at(1, 1), at(-1, 1));
		}
	}
	for (let edge = 0; edge < 3; edge++) {
		const next = (edge + 1) % 3;
		const last = (edge + 2) % 3;
		for (const x of [-1, 1]) {
			for (const y of [-1, 1]) {
				const at = (axis: number, end: number) =>
					vertexOf(axis, cornerAt(edge, end, x, y));
				triangle(at(next, -1), at(next, 1), at(last, 1));
				triangle(at(next, -1), at(last, 1), at(last, -1));
			}
		}
	}
	for (const corner of CORNERS) {
		triangle(vertexOf(0, corner), vertexOf(1, corner), vertexOf(2, corner));
	}
	return indexed(positions, normals, index);
}

/** A ball cut from an icosahedron. `rough` above 0 makes it a lump: hand-cut rather than turned. */
export function lump(
	radius: number,
	detail: number,
	rough: number,
): THREE.BufferGeometry {
	const ball = new THREE.IcosahedronGeometry(radius, detail);
	const position = ball.getAttribute("position");
	const point = new THREE.Vector3();
	for (let i = 0; i < position.count; i++) {
		point.fromBufferAttribute(position, i);
		const bump =
			Math.sin((point.x * 5.1) / radius + 1) *
				Math.sin((point.y * 4.3) / radius + 2) +
			Math.sin((point.z * 6.7) / radius);
		point.multiplyScalar(1 + rough * bump * 0.5);
		position.setXYZ(i, point.x, point.y, point.z);
	}
	const welded = weld(position);
	welded.computeVertexNormals();
	return welded;
}

/** Join corners that share a place, so that a lump shades smoothly. */
function weld(
	position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
) {
	const seen = new Map<string, number>();
	const positions: number[] = [];
	const index: number[] = [];
	for (let i = 0; i < position.count; i++) {
		const point = [position.getX(i), position.getY(i), position.getZ(i)];
		const key = point.map((v) => v.toFixed(3)).join();
		let vertex = seen.get(key);
		if (vertex === undefined) {
			vertex = positions.length / 3;
			seen.set(key, vertex);
			positions.push(...point);
		}
		index.push(vertex);
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute(
		"position",
		new THREE.Float32BufferAttribute(positions, 3),
	);
	geometry.setIndex(index);
	return geometry;
}

/** A flat card with a front and a back. With `normal`, both sides are lit as if they faced that way. */
export function card(
	points: Corner[],
	normal: Corner | null,
): THREE.BufferGeometry {
	const count = points.length;
	const first = new THREE.Vector3(...points[0]);
	const face = new THREE.Vector3(...points[1])
		.sub(first)
		.cross(new THREE.Vector3(...points[2]).sub(first))
		.normalize();
	const front = normal ?? [face.x, face.y, face.z];
	const back = normal ?? [-face.x, -face.y, -face.z];
	const index: number[] = [];
	for (let i = 1; i + 1 < count; i++) {
		index.push(0, i, i + 1, count, count + i + 1, count + i);
	}
	return indexed(
		[...points, ...points].flat(),
		[...points.map(() => front), ...points.map(() => back)].flat(),
		index,
	);
}

function indexed(positions: number[], normals: number[], index: number[]) {
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute(
		"position",
		new THREE.Float32BufferAttribute(positions, 3),
	);
	geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
	geometry.setIndex(index);
	return geometry;
}
