import * as THREE from "three";
import { smoothstep } from "../easing";
import type { Baked } from "../format";
import type { Poser } from "../pose";

/** The furthest a foot may travel while it is down, in the file's units. */
const LONGEST_STEP = 0.92;
/** How far a leg may be stretched before the foot lets go of the road. */
const MOST_STRETCH = 1.35;

const vectors = (count: number) =>
	Array.from({ length: count }, () => new THREE.Vector3());
const quaternions = (count: number) =>
	Array.from({ length: count }, () => new THREE.Quaternion());

/** One leg: which bones it is, how long they are at rest, and where its foot has been. */
interface Leg {
	thigh: number;
	shin: number;
	foot: number;
	/** From the hip to the knee, and from the knee to the ankle, at rest. */
	upper: THREE.Vector3;
	lower: THREE.Vector3;
	ankle: THREE.Vector3;
	/** The outline of the sole from the side, and the ball of the foot, both from the ankle. */
	sole: THREE.Vector3[];
	ball: THREE.Vector3;
	/** When in the loop it lands. */
	landsAt: number;
	isDown: boolean;
	/** How far the ankle has to move from where the clip has it: now, when it last left the ground, and when it last landed. */
	offset: THREE.Vector3;
	left: THREE.Vector3;
	landed: THREE.Vector3;
}

function soleOf(baked: Baked, foot: number) {
	const { position, skinIndex, skinWeight } =
		baked.skins.flesh.geometry.attributes;
	const { at } = baked.bones[foot];
	const lowest = new Map<number, THREE.Vector3>();
	for (let i = 0; i < position.count; i++) {
		if (skinIndex.getX(i) !== foot || skinWeight.getX(i) < 0.8) {
			continue;
		}
		const point = new THREE.Vector3().fromBufferAttribute(position, i).sub(at);
		const slice = Math.round(point.x / 0.05);
		const low = lowest.get(slice);
		if (!low || point.y < low.y) {
			lowest.set(slice, point);
		}
	}
	const sole = [...lowest.values()].filter((point) => point.y < -at.y + 0.1);
	const flat = Math.min(...sole.map((point) => point.y)) + 0.018;
	const ball = sole
		.filter((point) => point.y < flat)
		.reduce((front, point) => (point.x < front.x ? point : front))
		.clone();
	return { sole, ball };
}

function legOf(
	baked: Baked,
	pose: Poser,
	side: "R" | "L",
	landsAt: number,
): Leg {
	const numberOf = (name: string) => pose.names.get(name + side) as number;
	const placeOf = (name: string) => baked.bones[numberOf(name)].at;
	const foot = numberOf("foot");
	const [offset, left, landed] = vectors(3);
	return {
		thigh: numberOf("thigh"),
		shin: numberOf("shin"),
		foot,
		upper: placeOf("shin").clone().sub(placeOf("thigh")),
		lower: placeOf("foot").clone().sub(placeOf("shin")),
		ankle: placeOf("foot").clone(),
		...soleOf(baked, foot),
		landsAt,
		isDown: false,
		offset,
		left,
		landed,
	};
}

export interface Stride {
	/** Where in the loop it is, 0 to 1. */
	phase: number;
	/** How much road goes by in one loop, in the file's units. */
	loop: number;
	/** For how much of a loop each foot is down. */
	planted: number;
	/** 0: the clips have the feet. 1: the road has them. */
	grip: number;
	/**
	 * What to multiply a length on the road by to get one on the body, along the road and across it. They differ because paper is thinner
	 * than it is long, and iron is wider.
	 */
	along: number;
	across: number;
}

// the hip, knee and ankle as the clips have them, and the turns that take each bone there
const [hip, knee, ankle] = vectors(3);
const [upperTurn, lowerTurn, footTurn, bodyTurn] = quaternions(4);
const [target, scratch, rolled, toTarget, bend, newKnee, newAnkle] = vectors(7);
const [was, wanted] = vectors(2);
const swing = new THREE.Quaternion();
const [bodyMatrix, upperMatrix, lowerMatrix] = Array.from(
	{ length: 3 },
	() => new THREE.Matrix4(),
);

/**
 * Feet belong to the road and not to the clip. While one is down it goes back at exactly the road's speed, along the road and not along
 * the body, which is turned a little to the reader. In the air it is eased from where it left to where it will land.
 */
export class Feet {
	readonly legs: readonly Leg[];

	constructor(
		private readonly baked: Baked,
		private readonly pose: Poser,
	) {
		this.legs = [legOf(baked, pose, "R", 0), legOf(baked, pose, "L", 0.5)];
	}

	/** Call it when the bones have been set. Moves both legs so that the feet are where the road has them. */
	plant(stride: Stride) {
		const { bones } = this.pose;
		const root = bones[0];
		const body = bones[this.baked.bones[this.legs[0].thigh].parent];
		root.updateMatrix();
		body.updateMatrix();
		bodyMatrix.multiplyMatrices(root.matrix, body.matrix);
		bodyTurn.copy(root.quaternion).multiply(body.quaternion);
		const height = body.scale.y * root.scale.y;
		// a body that is very fast lifts its feet sooner, or a foot would be dragged past where the leg can reach
		const planted = Math.min(
			stride.planted,
			LONGEST_STEP / Math.max(0.01, stride.loop),
		);
		for (const leg of this.legs) {
			this.measure(leg);
			this.follow(leg, stride, planted, height);
			target.copy(ankle).addScaledVector(leg.offset, stride.grip);
			this.reach(leg);
		}
	}

	/** Where the clips have this leg, in the space the root stands in. */
	private measure(leg: Leg) {
		const { bones } = this.pose;
		const thigh = bones[leg.thigh];
		const shin = bones[leg.shin];
		const foot = bones[leg.foot];
		thigh.updateMatrix();
		shin.updateMatrix();
		upperMatrix.multiplyMatrices(bodyMatrix, thigh.matrix);
		lowerMatrix.multiplyMatrices(upperMatrix, shin.matrix);
		hip.copy(thigh.position).applyMatrix4(bodyMatrix);
		knee.copy(shin.position).applyMatrix4(upperMatrix);
		ankle.copy(foot.position).applyMatrix4(lowerMatrix);
		upperTurn.copy(bodyTurn).multiply(thigh.quaternion);
		lowerTurn.copy(upperTurn).multiply(shin.quaternion);
		footTurn.copy(lowerTurn).multiply(foot.quaternion);
	}

	/** Works out `leg.offset`. */
	private follow(leg: Leg, stride: Stride, planted: number, height: number) {
		const { turn } = this.baked;
		const cos = Math.cos(turn);
		const sin = Math.sin(turn);
		// how high the ankle has to be for the lowest point of the sole, from heel to toe, to touch the ground
		let clearance = -9;
		for (const point of leg.sole) {
			scratch.copy(point).multiplyScalar(height).applyQuaternion(footTurn);
			clearance = Math.max(clearance, -scratch.y);
		}
		const since = (stride.phase - leg.landsAt + 1) % 1;
		if (since < planted) {
			const along = (0.5 - since / planted) * (stride.loop * planted);
			const across = -sin * leg.ankle.x + cos * leg.ankle.z;
			// it is the ball of the foot that stays put, and the heel rolls over it
			rolled.copy(leg.ball).applyQuaternion(footTurn).sub(leg.ball);
			scratch.set(
				(along * cos - across * sin) * stride.along - rolled.x,
				clearance,
				(along * sin + across * cos) * stride.across - rolled.z,
			);
			leg.offset.subVectors(scratch, ankle);
			if (!leg.isDown) {
				leg.isDown = true;
				leg.landed.copy(leg.offset);
			}
			leg.left.copy(leg.offset);
			return;
		}
		leg.isDown = false;
		const share = smoothstep(0, 1, (since - planted) / (1 - planted));
		leg.offset.lerpVectors(leg.left, leg.landed, share);
		leg.offset.y = Math.max(leg.offset.y, clearance + 0.02 - ankle.y);
	}

	/** Bends the knee so that the ankle is at `target`, and leaves the foot as it was in the world. */
	private reach(leg: Leg) {
		const { bones } = this.pose;
		const thigh = bones[leg.thigh];
		const shin = bones[leg.shin];
		const foot = bones[leg.foot];
		toTarget.subVectors(target, hip);
		const upper = leg.upper.length() * thigh.scale.y;
		const lower = leg.lower.length() * shin.scale.y;
		const distance = Math.max(0.02, toTarget.length());
		const stretch = Math.min(
			MOST_STRETCH,
			Math.max(1, distance / ((upper + lower) * 0.985)),
		);
		const a = upper * stretch;
		const b = lower * stretch;
		toTarget.normalize();
		const reach = Math.min(distance, (a + b) * 0.999);
		// how far along the line from hip to ankle the knee is, and how far out from it
		const along = (a * a + reach * reach - b * b) / (2 * reach);
		const out = Math.sqrt(Math.max(0, a * a - along * along));
		bend.subVectors(knee, hip);
		bend.addScaledVector(toTarget, -bend.dot(toTarget));
		if (bend.lengthSq() < 1e-5) {
			bend.set(-1, 0, 0).applyQuaternion(bodyTurn);
		}
		bend.normalize();
		newKnee
			.copy(hip)
			.addScaledVector(toTarget, along)
			.addScaledVector(bend, out);
		newAnkle.copy(hip).addScaledVector(toTarget, reach);

		this.aim(thigh, upperTurn, bodyTurn, leg.upper, hip, newKnee);
		lowerTurn.copy(upperTurn).multiply(shin.quaternion);
		this.aim(shin, lowerTurn, upperTurn, leg.lower, newKnee, newAnkle);
		foot.quaternion.copy(swing.copy(lowerTurn).invert().multiply(footTurn));
		shin.position.copy(leg.upper).multiplyScalar(stretch);
		foot.position.copy(leg.lower).multiplyScalar(stretch);
	}

	/** Turns a bone, and `turn` with it, so that what was along `rest` runs from `from` to `to`. */
	private aim(
		bone: THREE.Bone,
		turn: THREE.Quaternion,
		parentTurn: THREE.Quaternion,
		rest: THREE.Vector3,
		from: THREE.Vector3,
		to: THREE.Vector3,
	) {
		was.copy(rest).applyQuaternion(turn).normalize();
		wanted.subVectors(to, from).normalize();
		turn.premultiply(swing.setFromUnitVectors(was, wanted));
		bone.quaternion.copy(swing.copy(parentTurn).invert().multiply(turn));
	}
}
