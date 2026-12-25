import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Anchor, Baked } from "./format";

/** What a small shape is. `fx-shader.ts` moves each kind in its own way and knows them by these numbers. */
const KIND = {
	flame: 0,
	drip: 1,
	puddle: 2,
	snore: 3,
	shout: 4,
	puff: 5,
	drool: 6,
	wing: 7,
	jolt: 8,
} as const;

const COLOR = {
	flame: 0xffffff,
	drip: 0x7fbccb,
	puddle: 0x1d4a5c,
	snore: 0xf4e6c8,
	shout: 0xffc77a,
	puff: 0xffffff,
	drool: 0xd8e6d2,
	wing: [0x3f9fc4, 0x9fdcec],
	jolt: 0xffd9a0,
};

/** Flames come in these sizes, in turn. A few tall ones among many small are what makes a fire and not a row of candles. */
const FLAME_SIZES = [0.88, 0.4, 0.62, 0.32, 0.8, 0.46, 0.36];

type Place = Pick<Anchor, "at" | "bones">;

const points = (list: [number, number][]) =>
	list.map(([x, y]) => new THREE.Vector2(x, y));

const flameShape = () =>
	new THREE.LatheGeometry(
		points([
			[0.02, 0],
			[0.4, 0.14],
			[0.47, 0.32],
			[0.3, 0.62],
			[0.0, 1.12],
		]),
		5,
	);

/** A letter z. */
const snoreShape = () =>
	new THREE.ExtrudeGeometry(
		new THREE.Shape(
			points([
				[-0.5, 0.5],
				[0.5, 0.5],
				[0.5, 0.26],
				[-0.12, -0.26],
				[0.5, -0.26],
				[0.5, -0.5],
				[-0.5, -0.5],
				[-0.5, -0.26],
				[0.12, 0.26],
				[-0.5, 0.26],
			]),
		),
		{ depth: 0.26, bevelEnabled: false },
	).translate(0, 0, -0.13);

/** A thick arc that opens towards -X. */
const shoutShape = () =>
	new THREE.TorusGeometry(1, 0.07, 4, 7, 1.25).rotateZ(Math.PI - 0.625);

/** One wing of a butterfly, hinged on x = 0. The other is the same, turned over. */
const wingShape = () =>
	new THREE.ShapeGeometry(
		new THREE.Shape(
			points([
				[0, -0.1],
				[0.55, -0.62],
				[0.95, -0.42],
				[0.72, 0.02],
				[1.1, 0.42],
				[0.86, 0.86],
				[0.3, 0.72],
				[0, 0.16],
			]),
		),
	);

/** A stroke of noise: thin at the near end and fat at the far one. */
const joltShape = () =>
	new THREE.ExtrudeGeometry(
		new THREE.Shape(
			points([
				[-0.05, 0],
				[0.05, 0],
				[0.16, 1],
				[-0.16, 1],
			]),
		),
		{ depth: 0.12, bevelEnabled: false },
	).translate(0, 0, -0.06);

/** The same few numbers for every point of a shape. */
function repeated(
	values: number[],
	count: number,
	Numbers: typeof Float32Array | typeof Uint8Array = Float32Array,
) {
	const all = new Numbers(count * values.length);
	for (let i = 0; i < count; i++) {
		all.set(values, i * values.length);
	}
	return new THREE.BufferAttribute(all, values.length);
}

/** One shape at one place on a body. `number` tells it from the others of its kind. */
function placed(
	shape: THREE.BufferGeometry,
	kind: keyof typeof KIND,
	{ at, bones }: Place,
	size: number,
	number: number,
	color: number,
) {
	const { position, normal } = (shape.index ? shape.toNonIndexed() : shape)
		.attributes;
	const { count } = position;
	const four = [0, 1, 2, 3].map((i) => bones[i] ?? [0, 0]);
	const { r, g, b } = new THREE.Color(color);
	const seed = (number * 0.618) % 1;
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", position);
	geometry.setAttribute("normal", normal);
	geometry.setAttribute("aAnchor", repeated(at, count));
	geometry.setAttribute(
		"aFx",
		repeated([KIND[kind], number, size, seed], count),
	);
	geometry.setAttribute(
		"skinIndex",
		repeated(
			four.map(([bone]) => bone),
			count,
			Uint8Array,
		),
	);
	geometry.setAttribute(
		"skinWeight",
		repeated(
			four.map(([, share]) => share),
			count,
		),
	);
	geometry.setAttribute("color", repeated([r, g, b], count));
	return geometry;
}

export interface FxShapes {
	geometry: THREE.BufferGeometry;
	/** How many points of it are flames. They come first, so that a body that is not on fire can leave them out. */
	flames: number;
	total: number;
}

/** Everything that can ever leave one body, in one geometry. */
export function fxShapes(baked: Baked): FxShapes {
	const { box, blaze, pool, mouth, mouthBone, maw } = baked;
	const size = box.getSize(new THREE.Vector3());
	const middle = (box.min.x + box.max.x) / 2;
	const onRoot = (x: number, y: number): Place => ({
		at: [x, y, 0],
		bones: [[0, 1]],
	});
	const onMouth: Place = { at: mouth.toArray(), bones: [[mouthBone, 1]] };
	const overMouth: Place = {
		at: [mouth.x + 0.35, mouth.y + 0.75, mouth.z + 0.15],
		bones: onMouth.bones,
	};
	const repeat = <T>(count: number, make: (number: number) => T) =>
		Array.from({ length: count }, (_, number) => make(number));

	const flame = flameShape();
	const flames = baked.flames.map((anchor, i) => {
		const share = FLAME_SIZES[i % FLAME_SIZES.length];
		const tall = ((share * anchor.size * size.y) / 2.1) * blaze;
		return placed(flame, "flame", anchor, tall, i, COLOR.flame);
	});

	const drop = new THREE.OctahedronGeometry(1, 0);
	const puddle = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
	const snore = snoreShape();
	const shout = shoutShape();
	const puff = new THREE.SphereGeometry(1, 7, 5);
	const bead = new THREE.SphereGeometry(1, 6, 4);
	const wings = [wingShape(), wingShape().scale(-1, 1, 1)];
	const jolt = joltShape();
	const rest = [
		...baked.drips.map((anchor, i) =>
			placed(drop, "drip", anchor, 0.05, i, COLOR.drip),
		),
		placed(
			puddle,
			"puddle",
			onRoot(0, 0),
			size.x * 0.44 * pool,
			0,
			COLOR.puddle,
		),
		...repeat(3, (i) =>
			placed(snore, "snore", overMouth, 0.34, i, COLOR.snore),
		),
		...repeat(3, (i) => placed(shout, "shout", onMouth, 1, i, COLOR.shout)),
		...repeat(6, (i) =>
			placed(puff, "puff", onRoot(middle, 0), 0.15, i, COLOR.puff),
		),
		...repeat(4, (i) =>
			placed(bead, "drool", maw ?? onMouth, 0.055, i, COLOR.drool),
		),
		...repeat(6, (i) =>
			wings.map((wing) =>
				placed(
					wing,
					"wing",
					onRoot(middle, box.max.y),
					0.17,
					i,
					COLOR.wing[i % 3 === 1 ? 1 : 0],
				),
			),
		).flat(),
		...repeat(9, (i) =>
			placed(jolt, "jolt", onRoot(middle, box.max.y * 0.5), 1, i, COLOR.jolt),
		),
	];

	const countOf = (parts: THREE.BufferGeometry[]) =>
		parts.reduce((sum, part) => sum + part.attributes.position.count, 0);
	const geometry = mergeGeometries([...flames, ...rest]);
	return {
		geometry,
		flames: countOf(flames),
		total: geometry.attributes.position.count,
	};
}
