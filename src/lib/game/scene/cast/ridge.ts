import type * as THREE from "three";
import type { Baked } from "./format";
import type { Poser } from "./pose";

/** How finely the outline is kept along the road, in world units, and how many steps of it there are room for. */
const STEP = 0.12;
const STEPS = 512;
/** What the shader calls skin. Eyes, horns, lamps and the like are not anything to ride on. */
const SKIN = 0;

/** The part of a skin that a road could ever rest on: what does not face the ground, and nothing but skin. */
interface Upper {
	position: ArrayLike<number>;
	skinIndex: ArrayLike<number>;
	skinWeight: ArrayLike<number>;
	/** Which points of the skin these are, and which three of them make each triangle. */
	points: Uint16Array;
	triangles: Uint16Array;
	/** Where the points are in the pose that was looked at last. */
	posed: Float32Array;
}

const known = new WeakMap<THREE.BufferGeometry, Upper>();

/** Worked out once for each skin. */
export function upperOf(geometry: THREE.BufferGeometry): Upper {
	const had = known.get(geometry);
	if (had) {
		return had;
	}
	const { position, skinIndex, skinWeight, aInfo, normal } =
		geometry.attributes;
	const index = geometry.index?.array;
	const count = index ? index.length : position.count;
	const numberOf = new Int32Array(position.count).fill(-1);
	const points: number[] = [];
	const triangles: number[] = [];
	const keep = (point: number) => {
		if (numberOf[point] < 0) {
			numberOf[point] = points.length;
			points.push(point);
		}
		return numberOf[point];
	};
	for (let i = 0; i < count; i += 3) {
		const a = index ? index[i] : i;
		const b = index ? index[i + 1] : i + 1;
		const c = index ? index[i + 2] : i + 2;
		const facesDown = normal.getY(a) + normal.getY(b) + normal.getY(c) < -1.2;
		if (aInfo.getX(a) === SKIN && !facesDown) {
			triangles.push(keep(a), keep(b), keep(c));
		}
	}
	const upper = {
		position: position.array,
		skinIndex: skinIndex.array,
		skinWeight: skinWeight.array,
		points: new Uint16Array(points),
		triangles: new Uint16Array(triangles),
		posed: new Float32Array(points.length * 3),
	};
	known.set(geometry, upper);
	return upper;
}

/**
 * The highest a body reaches at each step along the road, read off its own skin. `cover` adds one skin in one pose, and may be called
 * for as many as there are moments to look at. Everything here runs over thousands of points, so it is written out plainly.
 */
export class Ridge {
	private readonly tops = new Float32Array(STEPS).fill(-1e9);
	/** For each bone, the upper three rows of the matrix that takes a point of the skin at rest to where it is now. */
	private readonly matrices: Float32Array;
	private readonly outline: number[] = [];

	/** `room`: half the width of the strip that counts, in world units. */
	constructor(
		private readonly baked: Baked,
		private readonly room: number,
	) {
		this.matrices = new Float32Array(baked.bones.length * 12);
	}

	private put(x: number, y: number) {
		const step = Math.round(x / STEP) + STEPS / 2;
		if (step >= 0 && step < STEPS && y > this.tops[step]) {
			this.tops[step] = y;
		}
	}

	/** Takes the bones as they stand. Their world matrices have to be up to date. */
	take(pose: Poser) {
		const { matrices } = this;
		for (let bone = 0; bone < pose.bones.length; bone++) {
			const e = pose.bones[bone].matrixWorld.elements;
			const { at } = this.baked.bones[bone];
			for (let row = 0; row < 3; row++) {
				const i = bone * 12 + row * 4;
				matrices[i] = e[row];
				matrices[i + 1] = e[row + 4];
				matrices[i + 2] = e[row + 8];
				matrices[i + 3] =
					e[row + 12] - e[row] * at.x - e[row + 4] * at.y - e[row + 8] * at.z;
			}
		}
	}

	cover(upper: Upper) {
		this.bend(upper);
		const { triangles, posed } = upper;
		for (let i = 0; i < triangles.length; i += 3) {
			this.addTriangle(
				posed,
				triangles[i] * 3,
				triangles[i + 1] * 3,
				triangles[i + 2] * 3,
			);
		}
	}

	/** The same sum that the graphics card does, for the few points that matter. */
	private bend({ position, skinIndex, skinWeight, points, posed }: Upper) {
		const m = this.matrices;
		for (let i = 0; i < points.length; i++) {
			const point = points[i];
			const px = position[point * 3];
			const py = position[point * 3 + 1];
			const pz = position[point * 3 + 2];
			let x = 0;
			let y = 0;
			let z = 0;
			for (let j = point * 4; j < point * 4 + 4; j++) {
				const share = skinWeight[j] / 255;
				if (!share) {
					continue;
				}
				const b = skinIndex[j] * 12;
				x += share * (m[b] * px + m[b + 1] * py + m[b + 2] * pz + m[b + 3]);
				y += share * (m[b + 4] * px + m[b + 5] * py + m[b + 6] * pz + m[b + 7]);
				z +=
					share * (m[b + 8] * px + m[b + 9] * py + m[b + 10] * pz + m[b + 11]);
			}
			posed[i * 3] = x;
			posed[i * 3 + 1] = y;
			posed[i * 3 + 2] = z;
		}
	}

	/** `a`, `b` and `c` are where its corners begin in `p`. */
	private addTriangle(p: Float32Array, a: number, b: number, c: number) {
		const { room } = this;
		const za = p[a + 2];
		const zb = p[b + 2];
		const zc = p[c + 2];
		if (
			(za > room && zb > room && zc > room) ||
			(za < -room && zb < -room && zc < -room)
		) {
			return;
		}
		const isInside =
			Math.abs(za) <= room && Math.abs(zb) <= room && Math.abs(zc) <= room;
		const isShort =
			Math.abs(p[a] - p[b]) < STEP &&
			Math.abs(p[b] - p[c]) < STEP &&
			Math.abs(p[c] - p[a]) < STEP;
		if (isInside && isShort) {
			this.put(p[a], p[a + 1]);
			this.put(p[b], p[b + 1]);
			this.put(p[c], p[c + 1]);
			return;
		}
		const { outline } = this;
		outline.length = 0;
		for (const corner of [a, b, c]) {
			outline.push(p[corner], p[corner + 1], p[corner + 2]);
		}
		this.trim(1);
		this.trim(-1);
		this.walk();
	}

	/** Cuts off the part of the outline that sticks out of the strip on one side. */
	private trim(side: 1 | -1) {
		const { outline, room } = this;
		const old = outline.splice(0);
		for (let i = 0; i < old.length; i += 3) {
			const j = (i + 3) % old.length;
			const here = room - side * old[i + 2];
			const there = room - side * old[j + 2];
			if (here >= 0) {
				outline.push(old[i], old[i + 1], old[i + 2]);
			}
			if (here * there < 0) {
				const share = here / (here - there);
				for (let k = 0; k < 3; k++) {
					outline.push(old[i + k] + (old[j + k] - old[i + k]) * share);
				}
			}
		}
	}

	/** Along every edge of the outline, in steps short enough to miss none. */
	private walk() {
		const { outline } = this;
		for (let i = 0; i < outline.length; i += 3) {
			const j = (i + 3) % outline.length;
			const dx = outline[j] - outline[i];
			const dy = outline[j + 1] - outline[i + 1];
			const steps = Math.max(1, Math.ceil(Math.abs(dx) / STEP));
			for (let step = 0; step < steps; step++) {
				this.put(
					outline[i] + (dx * step) / steps,
					outline[i + 1] + (dy * step) / steps,
				);
			}
		}
	}

	/** [x, y] from front to back, in world units. */
	get line(): [x: number, y: number][] {
		const line: [number, number][] = [];
		for (let step = 0; step < STEPS; step++) {
			if (this.tops[step] > -1e8) {
				line.push([(step - STEPS / 2) * STEP, this.tops[step]]);
			}
		}
		return line;
	}
}
