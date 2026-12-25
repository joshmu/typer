import * as THREE from "three";
import type { V3 } from "./model";
import { propMaterials } from "./prop-material";

const NOWHERE = -1;

/** Many of one prop: one mesh with room for `max`. A slot is a number the caller keeps. A seat is the slot's row in the buffers.
 * Standing props are kept packed in the first seats, so only those are drawn. */
export class Crowd {
	readonly mesh: THREE.InstancedMesh;
	/** Per seat: a number of its own, what it does, its speed, and when it arrived. */
	readonly kind: THREE.InstancedBufferAttribute;
	private seatOf: Int32Array;
	private slotIn: Int32Array;
	private standing = 0;
	private share = 1;

	private matrix = new THREE.Matrix4();
	private rotation = new THREE.Quaternion();
	private euler = new THREE.Euler();
	private position = new THREE.Vector3();
	private scale = new THREE.Vector3();

	/** The crowd owns `geometry` from here on and disposes of it. */
	constructor(
		readonly geometry: THREE.BufferGeometry,
		readonly max: number,
		shadow: boolean,
	) {
		this.seatOf = new Int32Array(max).fill(NOWHERE);
		this.slotIn = new Int32Array(max);
		this.kind = new THREE.InstancedBufferAttribute(
			new Float32Array(max * 4),
			4,
		);
		geometry.setAttribute("iKind", this.kind);
		const materials = propMaterials();
		this.mesh = new THREE.InstancedMesh(geometry, materials.picture, max);
		this.mesh.customDepthMaterial = materials.shadow;
		this.mesh.frustumCulled = false;
		this.mesh.castShadow = shadow;
		this.mesh.receiveShadow = true;
		this.fit();
	}

	/** How many stand, whether or not they are thinned out. */
	get live() {
		return this.standing;
	}

	/** Draw only this share of them: the cheap way to thin out grass. */
	set thin(share: number) {
		this.share = share;
		this.fit();
	}

	/** Stand one here, or move the one already in this slot. */
	put(
		slot: number,
		x: number,
		y: number,
		z: number,
		scale: V3,
		yaw: number,
		own: number,
		does = 0,
		speed = 1,
		born = -9,
	) {
		const seat =
			this.seatOf[slot] === NOWHERE ? this.sit(slot, own) : this.seatOf[slot];
		this.matrix.compose(
			this.position.set(x, y, z),
			this.rotation.setFromEuler(this.euler.set(0, yaw, 0, "YXZ")),
			this.scale.set(...scale),
		);
		this.mesh.setMatrixAt(seat, this.matrix);
		this.kind.setXYZW(seat, own, does, speed, born);
		this.upload(seat);
		this.fit();
	}

	hide(slot: number) {
		const seat = this.seatOf[slot];
		if (seat === NOWHERE) {
			return;
		}
		this.standing--;
		this.seatOf[slot] = NOWHERE;
		if (seat !== this.standing) {
			this.move(this.standing, seat);
		}
		this.fit();
	}

	/** Show it even when empty, so its buffers and shader can be made ready before play. `show(false)` ends that. */
	show(on: boolean) {
		if (on) {
			this.mesh.visible = true;
			this.mesh.count = Math.max(1, this.standing);
		} else {
			this.fit();
		}
	}

	/** The materials are shared by every crowd and stay: see `disposePropMaterials`. */
	dispose() {
		this.mesh.removeFromParent();
		this.mesh.dispose();
		this.geometry.dispose();
	}

	/** Take a seat at random among those standing, so that thinning leaves gaps everywhere and not one bare patch. */
	private sit(slot: number, own: number) {
		const seat = Math.floor(own * 0.999 * (this.standing + 1));
		if (seat !== this.standing) {
			this.move(seat, this.standing);
		}
		this.standing++;
		this.seatOf[slot] = seat;
		this.slotIn[seat] = slot;
		return seat;
	}

	private move(from: number, to: number) {
		this.mesh.instanceMatrix.array.copyWithin(
			to * 16,
			from * 16,
			from * 16 + 16,
		);
		this.kind.array.copyWithin(to * 4, from * 4, from * 4 + 4);
		const slot = this.slotIn[from];
		this.slotIn[to] = slot;
		this.seatOf[slot] = to;
		this.upload(to);
	}

	private upload(seat: number) {
		this.mesh.instanceMatrix.addUpdateRange(seat * 16, 16);
		this.mesh.instanceMatrix.needsUpdate = true;
		this.kind.addUpdateRange(seat * 4, 4);
		this.kind.needsUpdate = true;
	}

	private fit() {
		this.mesh.count = Math.ceil(this.standing * this.share);
		this.mesh.visible = this.standing > 0;
	}
}
