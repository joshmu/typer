import * as THREE from "three";
import type { Act, State } from "../../../contract";
import { clamp, damp } from "../../util";
import type { Actor } from "../actor";
import { clamp01, smoothstep } from "../easing";
import { type Arm, armsOf, NOWHERE, PALM } from "./arm";
import { Bite } from "./bite";
import { type Along, crawl } from "./crawl";
import { Hunger, type Scene } from "./hunger";
import { Reacher } from "./reach";

export type { Along } from "./crawl";

/** Where its mouth is and where its palm is, in the file's units: the one from its middle, the other from the wrist. */
const MOUTH = new THREE.Vector3(-1.02, 0.86, 0);
const IN_HAND = new THREE.Vector3(-0.44, -0.2, 0);

const ahead = new THREE.Vector3();
const behind = new THREE.Vector3();
const eye = new THREE.Vector3();
const seen = new THREE.Vector3();
const mouth = new THREE.Vector3();
const goal = new THREE.Vector3();
const held = new THREE.Vector3();
const inHand = new THREE.Vector3();
const toOwn = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const euler = new THREE.Euler();

/**
 * The end: a full stop that has got up and wants the rest of the sentence. It hauls itself along hand over hand, and its front hand is
 * exactly where it has got to, so how close it is needs no number: you watch the hand land on your letters. Far off it is a daft,
 * hopeful thing with its tongue out. Near, it isn't.
 *
 * The body is one of the cast (`makeBody("end")` sits and shows its moods), and this makes it come after you. Every place it is given or
 * gives is in the space that `root` stands in.
 */
export class End {
	/** Something in its way that it has hold of. null lets go. */
	grip: THREE.Vector3 | null = null;
	/** Someone is creeping past: it stops and listens. */
	hushed = false;
	/** Called when a hand has come down on the road at `s`. */
	slam: (s: number, at: THREE.Vector3) => void = () => {};
	/** Moves a landing to the middle of a real letter: gets where it wants to land, and gives where it may. */
	letterAt: (s: number) => number = (s) => s;
	/** The middle of its face, for a camera. */
	readonly head = new THREE.Vector3();
	/**
	 * How big it is drawn, against its true size: out of sight, in the open, and at your heels. At its true size it is five units tall and
	 * fills the left of the picture.
	 */
	sizes: [lurking: number, open: number, close: number] = [0.5, 0.66, 0.82];

	readonly hunger: Hunger;
	readonly arms: Arm[];
	/** What it is eating, and with which hand. */
	bite: Bite | null = null;
	private readonly reacher: Reacher;
	private wantedLurk = 0;
	private lastS = 0;
	/** How fast it goes, in world units a second. */
	private pace = 0;

	constructor(readonly actor: Actor) {
		this.hunger =
			actor.layer instanceof Hunger ? actor.layer : new Hunger(actor);
		actor.layer = this.hunger;
		this.arms = armsOf(actor);
		this.reacher = new Reacher(actor);
	}

	get root() {
		return this.actor.root;
	}

	get near() {
		return this.hunger.near;
	}

	/**
	 * 1 when it is far behind and only to be suspected; ease it down to 0 as it comes. It lies low, pulls its hands in, goes small, and
	 * looks up now and then.
	 */
	set lurk(share: number) {
		this.wantedLurk = clamp01(share);
	}

	get lurk() {
		return this.hunger.lurk;
	}

	/** One unit of its file in the world, as it is drawn now. Its ball is about two of them tall. */
	get scale() {
		return this.actor.inner.scale.y;
	}

	/** Along the road from its middle to its front hand. */
	get arm() {
		return (1.39 + PALM - 0.45 * this.hunger.lurk) * this.scale;
	}

	set(state: State, snap = false, said?: keyof State) {
		this.actor.set(state, snap, said);
	}

	act(what: Act | "swallow" | Scene) {
		if (what === "stagger" || what === "win") {
			this.hunger.play(what);
		} else if (what === "swallow") {
			this.hunger.swallow();
		} else {
			this.actor.act(what);
		}
	}

	/**
	 * Takes the letter at `at` off the road and eats it. `take` runs on every frame while the hand has it, with where the hand is, and
	 * `gone` when it is in the mouth. False if it is busy.
	 */
	grab(
		at: THREE.Vector3,
		take?: (hand: THREE.Vector3) => void,
		gone?: () => void,
	) {
		if (this.bite || this.hunger.isInScene) {
			return false;
		}
		const [right, left] = this.arms;
		const arm = right.at.distanceTo(at) < left.at.distanceTo(at) ? right : left;
		this.bite = new Bite(arm, at.clone(), take, gone);
		return true;
	}

	/** Puts it on the road at `s` as if it had never been anywhere else. */
	reset(s = 0) {
		this.hunger.reset();
		this.hunger.lurk = this.wantedLurk;
		this.grip = null;
		this.bite = null;
		this.lastS = s;
		for (const arm of this.arms) {
			arm.step = NOWHERE;
			arm.progress = 1;
			arm.hold = 0;
		}
	}

	/** `s`: how far along the road its front hand has got. `prey`: who it wants. `near`: 0 far to 1 on their heels. */
	update(
		seconds: number,
		along: Along,
		s: number,
		prey: THREE.Vector3,
		near: number,
	) {
		const dt = Math.min(seconds, 0.1);
		const { hunger, actor, arms } = this;
		const { wet, iron } = actor.weights;
		const unit = this.scale || 1;
		this.feel(dt, s, near);

		const stride = 0.95 * unit * (1 - 0.25 * wet - 0.2 * iron);
		const beat = s / stride;
		hunger.phase = (((beat / 2) % 1) + 1) % 1;
		crawl(arms, {
			dt,
			along,
			beat,
			stride,
			unit,
			near: hunger.near,
			letterAt: (at) => this.letterAt(at),
			slam: (at, place) => this.slam(at, place),
		});
		const yaw = this.follow(along, s, beat, unit);
		this.lookAt(this.bite ? this.bite.arm.at : prey, dt);
		this.eat(dt, unit);
		hunger.passMeal(dt);
		actor.update(dt);
		this.setHands(unit, yaw);
		this.findHead();
	}

	/** How near it is, how much it hides, and what it is busy with. */
	private feel(dt: number, s: number, near: number) {
		const { hunger, actor } = this;
		const { asleep, ice } = actor.weights;
		hunger.time += dt;
		hunger.near = damp(hunger.near, near, 3.5, dt);
		const isInTheOpen = this.grip || hunger.isInScene;
		hunger.lurk = damp(
			hunger.lurk,
			this.wantedLurk * (isInTheOpen ? 0 : 1),
			1.6,
			dt,
		);
		const [lurking, open, close] = this.sizes;
		actor.fit =
			open +
			(close - open) * hunger.near +
			(lurking - open) * hunger.lurk * (1 - hunger.near);

		const speed = Math.abs(s - this.lastS) / Math.max(dt, 1e-4);
		this.pace = damp(this.pace, speed, 5, dt);
		this.lastS = s;
		hunger.passScene(dt);
		const { isInScene } = hunger;
		const able = isInScene ? 0 : (1 - asleep) * (1 - ice * 0.9);
		const isPulling = this.grip !== null;
		const isListening = this.hushed && !isPulling;
		const isCrawling = !isInScene && this.pace >= 0.15;
		hunger.pull = damp(hunger.pull, isPulling ? able : 0, 9, dt);
		hunger.listen = damp(hunger.listen, isListening ? able : 0, 8, dt);
		hunger.crawl = damp(hunger.crawl, isCrawling ? 1 : 0, 7, dt);
	}

	/** The body follows its hands, and lurches a little after each one comes down. Gives the way the road runs under it. */
	private follow(along: Along, s: number, beat: number, unit: number) {
		const { root, b, weights } = this.actor;
		const lurch =
			Math.sin((beat % 1) * Math.PI * 2 - 0.9) *
			0.07 *
			unit *
			smoothstep(0, 1.5, this.pace);
		const middle = s - this.arm - 0.12 * unit * weights.asleep + lurch;
		const yaw = along(middle, root.position);
		along(middle + 0.9 * unit, ahead);
		along(middle - 0.9 * unit, behind);
		const pitch = clamp(
			Math.atan2(
				ahead.y - behind.y,
				Math.hypot(ahead.x - behind.x, ahead.z - behind.z),
			),
			-0.5,
			0.5,
		);
		// over a dip it lies across the edges and does not sink in
		root.position.y += Math.max(0, (ahead.y + behind.y) / 2 - root.position.y);
		root.quaternion
			.setFromEuler(euler.set(0, yaw, 0))
			.multiply(turn.setFromEuler(euler.set(0, 0, pitch)))
			.multiply(turn.setFromEuler(euler.set(0, Math.PI - b.turn, 0)));
		return yaw;
	}

	/** At whoever it is after, or at what it is about to eat. */
	private lookAt(at: THREE.Vector3, dt: number) {
		const { actor, hunger } = this;
		const { inner, root, b, pose } = actor;
		inner.updateWorldMatrix(true, false);
		toOwn.copy(inner.matrixWorld).invert();
		const pupil = b.bones[pose.names.get("pupilR") as number].at;
		seen.copy(at);
		root.parent?.localToWorld(seen);
		seen
			.applyMatrix4(toOwn)
			.sub(eye.set(pupil.x, pupil.y, 0))
			.normalize();
		const across = clamp(Math.atan2(seen.z, -seen.x), -0.45, 0.45);
		const down = clamp(
			-Math.atan2(seen.y, Math.hypot(seen.x, seen.z)),
			-0.3,
			0.42,
		);
		const { look, listen } = hunger;
		look.x = damp(look.x, across * (1 - listen), 8, dt);
		look.y = damp(look.y, down * (1 - listen), 8, dt);
	}

	private eat(dt: number, unit: number) {
		const { bite, hunger } = this;
		if (!bite) {
			hunger.gape = damp(hunger.gape, 0, 14, dt);
			return;
		}
		const { root, inner } = this.actor;
		root.parent?.updateWorldMatrix(true, false);
		mouth.copy(MOUTH).applyMatrix4(inner.matrixWorld);
		root.parent?.worldToLocal(mouth);
		const stage = bite.advance(dt, unit, mouth, (at, place) =>
			this.slam(at, place),
		);
		if (stage === "back") {
			hunger.gape = damp(hunger.gape, 1, 16, dt);
		} else if (stage === "over") {
			bite.gone?.();
			hunger.chew();
			this.bite = null;
			// the hand starts again from wherever the road wants it
			bite.arm.step = NOWHERE;
		}
	}

	/** When the bones are set: puts the hands where they are on the road, or round what it has hold of. */
	private setHands(unit: number, yaw: number) {
		const { actor, hunger, reacher, bite } = this;
		if (hunger.isInScene) {
			return;
		}
		const { asleep, ice, loud, kind } = actor.weights;
		reacher.begin();
		const isStanding = 1 - smoothstep(0.2, 1.4, this.pace);
		const free =
			1 -
			Math.max(
				asleep,
				ice,
				hunger.listen * 0.999,
				Math.max(loud, kind) * isStanding,
			);
		for (const arm of this.arms) {
			// listening, it leans on its left hand and cups its ear with the other
			const isLeaning = hunger.listen > 0.02 && arm.side < 0;
			const hold = isLeaning ? 1 - Math.max(asleep, ice) : arm.hold * free;
			goal.copy(arm.at);
			if (this.grip) {
				const strain = Math.sin(hunger.time * 31 + arm.side) * 0.012;
				held.copy(this.grip);
				held.y += (arm.side * 0.16 + strain) * unit;
				held.x += Math.sin(yaw) * arm.side * 0.34 * unit;
				held.z += Math.cos(yaw) * arm.side * 0.34 * unit;
				goal.lerp(held, hunger.pull);
			}
			goal.y += 0.25 * unit;
			reacher.reach(arm, {
				goal,
				hold,
				yaw: arm.yaw || yaw,
				grip: hunger.pull,
			});
			if (hold >= 0.002 && bite?.arm === arm && bite.hasLetter && bite.take) {
				bite.take(this.handOf(arm));
			}
		}
	}

	/** The middle of its closed hand. The same vector every time. */
	private handOf(arm: Arm) {
		const { root, pose } = this.actor;
		const hand = pose.bones[arm.joints[4]];
		hand.updateWorldMatrix(true, false);
		inHand.copy(IN_HAND).applyMatrix4(hand.matrixWorld);
		root.parent?.worldToLocal(inHand);
		return inHand;
	}

	private findHead() {
		const { inner, root, pose } = this.actor;
		inner.updateWorldMatrix(true, true);
		this.head.setFromMatrixPosition(pose.bone("eyeR").matrixWorld);
		root.parent?.worldToLocal(this.head);
	}

	dispose() {
		this.actor.dispose();
	}
}
