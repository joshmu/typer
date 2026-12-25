import * as THREE from "three";
import { clamp } from "../util";
import { type Baked, type Clip, TURN } from "./format";

/** For each kind of track: how many numbers a row has, and what one step of a stored number stands for. */
const ROW_SIZE = [4, 3, 3];
const ROW_UNIT = [1 / 32767, 1 / 8000, 1 / 8000];
const SHIFT = 1;

const quaternion = new THREE.Quaternion();
const vector = new THREE.Vector3();
const euler = new THREE.Euler();

/**
 * Mixes clips into one pose. Every clip is stored as a change from rest in plain world axes, so moods can be averaged, acts laid on top by
 * multiplying, and code can add its own turns in the same axes afterwards.
 *
 * In this order: `reset`, `addMood` for each mood, `closeMoods`, then `layAct`, `turn`, `shift`, `scale` and `limit` as needed, and
 * `commit` to set the bones.
 */
export class Poser {
	readonly bones: THREE.Bone[];
	/** The number of each bone, by its name. */
	readonly names = new Map<string, number>();
	private readonly count: number;
	private readonly turns: Float32Array;
	private readonly shifts: Float32Array;
	private readonly scales: Float32Array;
	/** How much of the average of each bone's turn is there so far. */
	private readonly shares: Float32Array;
	private readonly row = new Float32Array(4);

	constructor(readonly baked: Baked) {
		this.count = baked.bones.length;
		this.turns = new Float32Array(this.count * 4);
		this.shifts = new Float32Array(this.count * 3);
		this.scales = new Float32Array(this.count * 3);
		this.shares = new Float32Array(this.count);
		this.bones = baked.bones.map(({ name }, i) => {
			const bone = new THREE.Bone();
			bone.name = name;
			this.names.set(name, i);
			return bone;
		});
		baked.bones.forEach(({ parent }, i) => {
			if (parent >= 0) {
				this.bones[parent].add(this.bones[i]);
			}
		});
		this.reset();
		this.commit();
	}

	/** The bones that hang on no other. */
	get roots() {
		return this.bones.filter((_, i) => this.baked.bones[i].parent < 0);
	}

	/** A bone that is known to be there. */
	bone(name: string): THREE.Bone {
		return this.bones[this.names.get(name) as number];
	}

	reset() {
		this.turns.fill(0);
		this.shifts.fill(0);
		this.scales.fill(0);
		this.shares.fill(0);
	}

	/** One track at one moment, between the two nearest frames. The array it gives is used again by the next call. */
	private read(
		clip: Clip,
		kind: number,
		rows: number,
		start: number,
		time: number,
	) {
		const { fps, frames, loop } = clip;
		const at =
			rows === 1
				? 0
				: loop
					? (((time * fps) % frames) + frames) % frames
					: clamp(time * fps, 0, frames);
		const from = Math.min(rows - 1, Math.floor(at));
		const to = Math.min(rows - 1, from + 1);
		const share = at - from;
		const { track } = this.baked;
		for (let i = 0; i < ROW_SIZE[kind]; i++) {
			const value = track[start + i * rows + from];
			this.row[i] =
				(value + (track[start + i * rows + to] - value) * share) *
				ROW_UNIT[kind];
		}
		return this.row;
	}

	/** Averages in a mood. The weights of all moods together should come to 1, and what is missing is rest. */
	addMood(name: string, time: number, weight: number) {
		const clip = this.baked.clips[name];
		if (!clip || weight <= 0.001) {
			return;
		}
		for (const [bone, kind, rows, start] of clip.tracks) {
			const row = this.read(clip, kind, rows, start, time);
			if (kind === TURN) {
				const i = bone * 4;
				// the same turn can be written with either sign: add up only ones of the same
				const signed = row[3] < 0 ? -weight : weight;
				this.turns[i] += row[0] * signed;
				this.turns[i + 1] += row[1] * signed;
				this.turns[i + 2] += row[2] * signed;
				this.turns[i + 3] += row[3] * signed;
				this.shares[bone] += weight;
			} else {
				const i = bone * 3;
				const into = kind === SHIFT ? this.shifts : this.scales;
				const rest = kind === SHIFT ? 0 : 1;
				into[i] += (row[0] - rest) * weight;
				into[i + 1] += (row[1] - rest) * weight;
				into[i + 2] += (row[2] - rest) * weight;
			}
		}
	}

	/** Finishes the average: once, after the moods and before the acts. */
	closeMoods() {
		const { turns } = this;
		for (let bone = 0; bone < this.count; bone++) {
			const i = bone * 4;
			turns[i + 3] += 1 - Math.min(1, this.shares[bone]);
			const length =
				Math.hypot(turns[i], turns[i + 1], turns[i + 2], turns[i + 3]) || 1;
			for (let j = 0; j < 4; j++) {
				turns[i + j] /= length;
			}
		}
		for (let i = 0; i < this.scales.length; i++) {
			this.scales[i] += 1;
		}
	}

	/** Lays an act over the moods. */
	layAct(name: string, time: number, weight: number) {
		const clip = this.baked.clips[name];
		if (!clip || weight <= 0.001) {
			return;
		}
		for (const [bone, kind, rows, start] of clip.tracks) {
			const row = this.read(clip, kind, rows, start, time);
			if (kind === TURN) {
				this.turnBone(
					bone,
					quaternion
						.set(
							row[0] * weight,
							row[1] * weight,
							row[2] * weight,
							1 - weight + row[3] * weight,
						)
						.normalize(),
				);
				continue;
			}
			const i = bone * 3;
			for (let j = 0; j < 3; j++) {
				if (kind === SHIFT) {
					this.shifts[i + j] += row[j] * weight;
				} else {
					this.scales[i + j] *= 1 + (row[j] - 1) * weight;
				}
			}
		}
	}

	private turnBone(bone: number, by: THREE.Quaternion) {
		const i = bone * 4;
		const { turns } = this;
		const x = turns[i];
		const y = turns[i + 1];
		const z = turns[i + 2];
		const w = turns[i + 3];
		turns[i] = by.w * x + by.x * w + by.y * z - by.z * y;
		turns[i + 1] = by.w * y - by.x * z + by.y * w + by.z * x;
		turns[i + 2] = by.w * z + by.x * y - by.y * x + by.z * w;
		turns[i + 3] = by.w * w - by.x * x - by.y * y - by.z * z;
	}

	/**
	 * A further turn, in radians about three.js axes: z + drops the nose, y + turns it to the camera. This and the three below leave a
	 * body alone that has no such bone.
	 */
	turn(name: string, x: number, y: number, z: number) {
		const bone = this.names.get(name);
		if (bone !== undefined) {
			this.turnBone(bone, quaternion.setFromEuler(euler.set(x, y, z)));
		}
	}

	shift(name: string, x: number, y: number, z: number) {
		const bone = this.names.get(name);
		if (bone === undefined) {
			return;
		}
		this.shifts[bone * 3] += x;
		this.shifts[bone * 3 + 1] += y;
		this.shifts[bone * 3 + 2] += z;
	}

	/** With one number, the same in every direction. */
	scale(name: string, x: number, y = x, z = x) {
		const bone = this.names.get(name);
		if (bone === undefined) {
			return;
		}
		this.scales[bone * 3] *= x;
		this.scales[bone * 3 + 1] *= y;
		this.scales[bone * 3 + 2] *= z;
	}

	/** Never turn a joint further than this, however many moods and acts agree. */
	limit(name: string, most: number) {
		const bone = this.names.get(name);
		if (bone === undefined) {
			return;
		}
		const i = bone * 4;
		const { turns } = this;
		const sign = Math.sign(turns[i + 3]) || 1;
		const half = Math.acos(Math.min(1, Math.abs(turns[i + 3])));
		if (half <= most / 2) {
			return;
		}
		const k = (Math.sin(most / 2) / Math.sin(half)) * sign;
		for (let j = 0; j < 3; j++) {
			turns[i + j] *= k;
		}
		turns[i + 3] = Math.cos(most / 2);
	}

	holdLimits(limits: Record<string, number> = {}) {
		for (const [joint, most] of Object.entries(limits)) {
			this.limit(joint, most);
		}
	}

	/** Sets the bones. */
	commit() {
		const { turns, shifts, scales } = this;
		for (let i = 0; i < this.count; i++) {
			const bone = this.bones[i];
			const { at, parent, reach } = this.baked.bones[i];
			const t = i * 4;
			const s = i * 3;
			if (reach) {
				// a pupil shrinks towards the front of the eye and not towards its joint, or it would sink in
				quaternion.set(turns[t], turns[t + 1], turns[t + 2], turns[t + 3]);
				vector
					.set(
						reach.x * (1 - scales[s]),
						reach.y * (1 - scales[s + 1]),
						reach.z * (1 - scales[s + 2]),
					)
					.applyQuaternion(quaternion);
				shifts[s] = vector.x;
				shifts[s + 1] = vector.y;
				shifts[s + 2] = vector.z;
			}
			vector.copy(at);
			if (parent >= 0) {
				vector.sub(this.baked.bones[parent].at);
			}
			bone.position.set(
				vector.x + shifts[s],
				vector.y + shifts[s + 1],
				vector.z + shifts[s + 2],
			);
			bone.quaternion.set(turns[t], turns[t + 1], turns[t + 2], turns[t + 3]);
			// before the first `closeMoods` a scale is still 0, which is meant to be rest
			bone.scale.set(scales[s] || 1, scales[s + 1] || 1, scales[s + 2] || 1);
		}
	}
}
