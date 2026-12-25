import * as THREE from "three";

/** Two flat triangles that meet at less than this angle, in degrees, are one facet, and no crease is drawn between them. */
const CREASE = 9;

const emptyPoints = () => ({
	position: [],
	normal: [],
	color: [],
	skinIndex: [],
	skinWeight: [],
	/** What it is made of, a number for the shader to vary by, how near an edge, and which corner of a loose triangle. */
	info: [],
});

/** The points of one mesh of the model, with its bones numbered as the skeleton has them. */
function readMesh(mesh, indexOf) {
	const { attributes, index } = mesh.geometry;
	const { position, normal, color, skinIndex, skinWeight, _kind } = attributes;
	const joints = mesh.skeleton.bones.map((bone) => indexOf.get(bone.name));
	const triple = (attribute, i) => [
		attribute.getX(i),
		attribute.getY(i),
		attribute.getZ(i),
	];
	const points = Array.from({ length: position.count }, (_, i) => ({
		at: triple(position, i),
		normal: triple(normal, i),
		color: [0, 1, 2, 3].map((j) => color.getComponent(i, j)),
		/** See KIND in kit.py: what it is made of, how loose it hangs, how near an edge it is. */
		kind: triple(_kind, i),
		weights: [0, 1, 2, 3].map((j) => [
			joints[skinIndex.getComponent(i, j)],
			skinWeight.getComponent(i, j),
		]),
	}));
	return { points, index: Array.from(index.array) };
}

function push(into, { at, color, weights }, normal, info) {
	into.position.push(...at);
	into.normal.push(...normal);
	into.color.push(...color);
	const sum = weights.reduce((total, [, weight]) => total + weight, 0) || 1;
	for (const [bone, weight] of weights) {
		into.skinIndex.push(weight > 0 ? bone : 0);
		into.skinWeight.push(weight / sum);
	}
	into.info.push(...info);
	return into.position.length / 3 - 1;
}

/** Points shared between triangles, for round skins. Gives the list of triangles. */
function addSmooth({ points, index }, into) {
	const base = into.position.length / 3;
	for (const point of points) {
		const [stuff, loose, edge] = point.kind;
		push(into, point, point.normal, [
			stuff,
			Math.round(loose * 255),
			Math.round(Math.min(edge, 2) * 100),
			0,
		]);
	}
	return index.map((i) => i + base);
}

const sidesOf = ([a, b, c]) => [
	[a, b],
	[b, c],
	[c, a],
];

/** Triangles with an area, which way each faces, and for every side which triangles share it. */
function facetsOf({ points, index }) {
	const placeOf = (i) =>
		points[i].at.map((value) => Math.round(value * 2000)).join();
	const keyOf = (from, to) => [placeOf(from), placeOf(to)].sort().join("|");
	const triangles = [];
	const normals = [];
	const sharing = new Map();
	for (let i = 0; i < index.length; i += 3) {
		const triangle = index.slice(i, i + 3);
		const [a, b, c] = triangle.map(
			(corner) => new THREE.Vector3(...points[corner].at),
		);
		const normal = b.sub(a).cross(c.sub(a));
		if (normal.length() < 1e-7) {
			continue;
		}
		triangles.push(triangle);
		normals.push(normal.normalize());
		for (const [from, to] of sidesOf(triangle)) {
			const key = keyOf(from, to);
			sharing.set(key, [...(sharing.get(key) ?? []), triangles.length - 1]);
		}
	}
	return {
		triangles,
		normals,
		across: (from, to) => sharing.get(keyOf(from, to)),
	};
}

/**
 * Every triangle on its own, for folded and broken skins. Each corner knows its number and which sides of its triangle are real folds,
 * so that the shader can draw the creases; triangles that lie in one plane get one number to vary by, so that they look like one sheet.
 */
function addFlat(mesh, into) {
	const { points } = mesh;
	const { triangles, normals, across } = facetsOf(mesh);
	const isCrease = (from, to) => {
		const [one, other, ...more] = across(from, to);
		return (
			other === undefined ||
			more.length > 0 ||
			normals[one].angleTo(normals[other]) > (CREASE * Math.PI) / 180
		);
	};

	const parent = triangles.map((_, i) => i);
	const sheetOf = (i) => {
		if (parent[i] !== i) {
			parent[i] = sheetOf(parent[i]);
		}
		return parent[i];
	};
	for (const triangle of triangles) {
		for (const [from, to] of sidesOf(triangle)) {
			if (!isCrease(from, to)) {
				const [one, other] = across(from, to);
				parent[sheetOf(one)] = sheetOf(other);
			}
		}
	}

	const list = [];
	triangles.forEach((triangle, t) => {
		const [a, b, c] = triangle;
		const flatSides =
			(isCrease(b, c) ? 0 : 1) |
			(isCrease(c, a) ? 0 : 2) |
			(isCrease(a, b) ? 0 : 4);
		const seed = Math.floor(((sheetOf(t) * 0.61803) % 1) * 255);
		triangle.forEach((i, corner) => {
			const info = [points[i].kind[0], seed, 0, 1 + corner + flatSides * 4];
			list.push(push(into, points[i], normals[t].toArray(), info));
		});
	});
	return list;
}

/** What is worn hangs on bones of its own, and gets a list of its own, so that it can be left out. */
function splitWorn(list, { skinIndex }, wornBones) {
	const face = [];
	const worn = [];
	for (let i = 0; i < list.length; i += 3) {
		const isWorn = wornBones.has(skinIndex[list[i] * 4]);
		(isWorn ? worn : face).push(...list.slice(i, i + 3));
	}
	return { face, worn };
}

/**
 * One set of points that flesh, paper and iron share, with a list of triangles for each, and a second set for the ice.
 * `loose` is how many points come before the first that belongs to one triangle only.
 */
export function bakeSkins(meshes, bones) {
	const indexOf = new Map(bones.map(({ name }, i) => [name, i]));
	const read = (name) => readMesh(meshes[name], indexOf);
	const points = emptyPoints();
	const ice = emptyPoints();

	const flesh = read("flesh");
	const fleshList = addSmooth(flesh, points);
	const faceList = addSmooth(read("face"), points);
	const ironList = addSmooth(read("iron"), points);
	const loose = points.position.length / 3;
	const paperList = addFlat(read("paper"), points);
	addFlat(read("ice"), ice);

	const wornBones = new Set(["cap", "bow"].map((name) => indexOf.get(name)));
	const { face, worn } = splitWorn(faceList, points, wornBones);
	return {
		points,
		ice,
		loose,
		lists: { flesh: fleshList, face, worn, paper: paperList, iron: ironList },
		/** The points where something may grow. 0 is skin; eyes, teeth and lamps are not. */
		flesh: flesh.points.filter((point) => point.kind[0] === 0),
	};
}
