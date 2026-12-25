import * as THREE from "three";
import { orderAlong, type SkinMesh } from "./draw-order";

/** What a body can be made of. Each has a skin of its own on the same bones. Solid ice is not one of them: it is a shell round any. */
export type Stuff = "flesh" | "paper" | "iron";
export const STUFFS: Stuff[] = ["flesh", "paper", "iron"];

/** The kind of track that turns a joint. 1 shifts it and 2 scales it. */
export const TURN = 0;
/** One joint through one clip. `start` is where its numbers begin in `Baked.track`. */
export type Track = [bone: number, kind: number, rows: number, start: number];

export interface Clip {
	fps: number;
	frames: number;
	loop: boolean;
	tracks: Track[];
}

export type BoneShare = [bone: number, share: number];

/** A place on the skin where something can grow. */
export interface Anchor {
	at: [number, number, number];
	size: number;
	/** The bones it rides on. */
	bones: BoneShare[];
}

export interface BakedBone {
	name: string;
	/** -1 for one that hangs on no other. */
	parent: number;
	at: THREE.Vector3;
	/** From the joint to the middle of a pupil. Only pupils have it. */
	reach?: THREE.Vector3;
}

/** One body as it comes from its file, shared by every actor that plays it. */
export interface Baked {
	name: string;
	bones: BakedBone[];
	inverses: THREE.Matrix4[];
	clips: Record<string, Clip>;
	/** The numbers of every clip, one after another. */
	track: Int16Array;
	/** The room its flesh takes at rest. */
	box: THREE.Box3;
	/** World units to one unit of the file. */
	scale: number;
	/** How far it is turned from the road to the reader, in radians. */
	turn: number;
	/** Size of its flames. */
	blaze: number;
	/** Size of its puddle. */
	pool: number;
	mouth: THREE.Vector3;
	mouthBone: number;
	/** Where it dribbles, if that is not where it shouts. */
	maw: Pick<Anchor, "at" | "bones"> | null;
	/** One geometry for each stuff. They share every array but the list of triangles. */
	skins: Record<Stuff, SkinMesh>;
	ice: THREE.BufferGeometry;
	flames: Anchor[];
	drips: Anchor[];
	/** How much was fetched. */
	bytes: number;
}

const NUMBERS = { Int8Array, Uint8Array, Int16Array } as const;
type Numbers = Int8Array | Uint8Array | Int16Array;

/** The JSON at the front of a file, as `scripts/game/models/bake.mjs` writes it. */
interface Header {
	name: string;
	/** Positions are stored as shares of this many units. */
	span: number;
	/** How many points come before the first that belongs to one triangle only. */
	loose: number;
	bones: [
		name: string,
		parent: number,
		x: number,
		y: number,
		z: number,
		reachX?: number,
		reachY?: number,
		reachZ?: number,
	][];
	clips: Record<
		string,
		{
			fps: number;
			n: number;
			loop: boolean;
			tracks: [bone: number, kind: number, rows: number][];
		}
	>;
	arrays: Record<
		string,
		[kind: keyof typeof NUMBERS, size: number, count: number]
	>;
	box: [[number, number, number], [number, number, number]];
	flames: number[];
	drips: number[];
	turn: number;
	blaze: number;
	pool: number;
	scale: number;
	mouth: [number, number, number];
	mouthBone: string;
	maw?: [number, number, number];
	mawBone?: string;
}

/** Fetches one and unzips it. Neither is work for this thread. */
export async function fetchRaw(url: string) {
	const response = await fetch(url);
	if (!response.ok) {
		throw new Error(`${url}: ${response.status}`);
	}
	const zipped = await response.arrayBuffer();
	const raw = await new Response(
		new Blob([zipped]).stream().pipeThrough(new DecompressionStream("gzip")),
	).arrayBuffer();
	return { raw, bytes: zipped.byteLength };
}

/** Numbers are stored one component after another, each as its difference from the one before, and wide ones with their low bytes first. */
function undoDeltas(
	source: Uint8Array,
	into: Numbers,
	size: number,
	count: number,
) {
	const isWide = into.BYTES_PER_ELEMENT === 2;
	const points = count / size;
	for (let component = 0; component < size; component++) {
		let last = 0;
		let from = component * points;
		let to = component;
		for (let i = 0; i < points; i++, from++, to += size) {
			if (isWide) {
				const delta = source[from] | (source[count + from] << 8);
				last = ((last + delta) << 16) >> 16;
			} else {
				last += source[from];
			}
			into[to] = last;
		}
	}
}

function* readArrays(
	raw: ArrayBuffer,
	header: Header,
	start: number,
): Generator<void, Record<string, Numbers>> {
	const arrays: Record<string, Numbers> = {};
	let offset = start;
	for (const [key, [kind, size, count]] of Object.entries(header.arrays)) {
		const Kind = NUMBERS[kind];
		const source = new Uint8Array(raw, offset, count * Kind.BYTES_PER_ELEMENT);
		offset += source.length;
		const numbers = new Kind(count);
		undoDeltas(source, numbers, size, count);
		arrays[key] = numbers;
		yield;
	}
	return arrays;
}

/** The middle of each loose triangle, for breaking apart. A point that triangles share only knows itself. */
function middles(position: Float32Array, loose: number) {
	const middle = position.slice();
	for (let i = loose * 3; i < position.length; i += 9) {
		for (let j = 0; j < 3; j++) {
			const mean =
				(position[i + j] + position[i + 3 + j] + position[i + 6 + j]) / 3;
			middle[i + j] = mean;
			middle[i + 3 + j] = mean;
			middle[i + 6 + j] = mean;
		}
	}
	return middle;
}

function* readPoints(
	arrays: Record<string, Numbers>,
	prefix: string,
	span: number,
	loose: number,
): Generator<void, THREE.BufferGeometry> {
	const stored = arrays[`${prefix}position`];
	const position = new Float32Array(stored.length);
	const unit = span / 32767;
	for (let i = 0; i < position.length; i++) {
		position[i] = stored[i] * unit;
	}
	const geometry = new THREE.BufferGeometry();
	const add = (
		name: string,
		numbers: Numbers | Float32Array,
		size: number,
		isShare = false,
	) =>
		geometry.setAttribute(
			name,
			new THREE.BufferAttribute(numbers, size, isShare),
		);
	add("position", position, 3);
	add("normal", arrays[`${prefix}normal`], 3, true);
	add("color", arrays[`${prefix}color`], 4, true);
	add("skinIndex", arrays[`${prefix}skinIndex`], 4);
	add("skinWeight", arrays[`${prefix}skinWeight`], 4, true);
	add("aInfo", arrays[`${prefix}info`], 4);
	yield;
	add("aMiddle", middles(position, loose), 3);
	return geometry;
}

/** Fifteen numbers each: place, direction, size, and four pairs of bone and share. The direction is only for whoever reads the file. */
function readAnchors(numbers: number[]): Anchor[] {
	const anchors: Anchor[] = [];
	for (let i = 0; i < numbers.length; i += 15) {
		const bones = [7, 9, 11, 13].map(
			(j): BoneShare => [numbers[i + j], numbers[i + j + 1]],
		);
		anchors.push({
			at: [numbers[i], numbers[i + 1], numbers[i + 2]],
			size: numbers[i + 6],
			bones: bones.filter(([, share]) => share > 0),
		});
	}
	return anchors;
}

function readClips(header: Header): Record<string, Clip> {
	const rowSize = [4, 3, 3];
	const clips: Record<string, Clip> = {};
	let start = 0;
	for (const [name, { fps, n, loop, tracks }] of Object.entries(header.clips)) {
		clips[name] = {
			fps,
			frames: n,
			loop,
			tracks: tracks.map(([bone, kind, rows]) => {
				const track: Track = [bone, kind, rows, start];
				start += rows * rowSize[kind];
				return track;
			}),
		};
	}
	return clips;
}

const readBones = (header: Header): BakedBone[] =>
	header.bones.map(([name, parent, x, y, z, ...reach]) => ({
		name,
		parent,
		at: new THREE.Vector3(x, y, z),
		reach: reach[0] === undefined ? undefined : new THREE.Vector3(...reach),
	}));

/** Turns a file into geometry a little at a time. Every `yield` is a place to stop until the next frame. */
export function* unpack(raw: ArrayBuffer): Generator<void, Baked> {
	const length = new DataView(raw).getUint32(0, true);
	const header: Header = JSON.parse(
		new TextDecoder().decode(new Uint8Array(raw, 4, length)),
	);
	yield;
	const arrays = yield* readArrays(raw, header, 4 + length);
	const points = yield* readPoints(arrays, "", header.span, header.loose);
	yield;
	const [min, max] = header.box;
	const skins = {} as Record<Stuff, SkinMesh>;
	for (const stuff of STUFFS) {
		skins[stuff] = orderAlong(
			points,
			[arrays[`list.${stuff}`], arrays["list.face"]],
			arrays["list.worn"],
			min[0],
			max[0],
		);
		yield;
	}
	const ice = yield* readPoints(arrays, "ice.", header.span, 0);
	yield;
	const bones = readBones(header);
	const numberOf = (name?: string) =>
		bones.findIndex((bone) => bone.name === name);
	return {
		name: header.name,
		bones,
		inverses: bones.map(({ at }) =>
			new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z),
		),
		clips: readClips(header),
		track: arrays.clips as Int16Array,
		box: new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max)),
		scale: header.scale,
		turn: header.turn,
		blaze: header.blaze,
		pool: header.pool,
		mouth: new THREE.Vector3(...header.mouth),
		mouthBone: numberOf(header.mouthBone),
		maw: header.maw
			? { at: header.maw, bones: [[numberOf(header.mawBone), 1]] }
			: null,
		skins,
		ice,
		flames: readAnchors(header.flames),
		drips: readAnchors(header.drips),
		bytes: 0,
	};
}

/** Gives the graphics card back everything it was sent of this body. */
export function release(baked: Baked) {
	for (const stuff of STUFFS) {
		baked.skins[stuff].geometry.dispose();
	}
	baked.ice.dispose();
}
