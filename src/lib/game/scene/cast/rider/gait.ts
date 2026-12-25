import { clamp, damp } from "../../util";
import type { Actor } from "../actor";
import { clamp01, smoothstep } from "../easing";
import type { Layer } from "../nature";
import type { Poser } from "../pose";
import { sizeOf } from "../size";
import { frozenness, type Mood, type Weights } from "../weights";
import { Feet } from "./feet";
import { STILL_AIR, wearHatAndScarf } from "./scarf";
import {
	chooseStride,
	fastestLegs,
	legsFor,
	type Mix,
	type Mode,
	plantedShareOf,
	REACH,
	reachOf,
} from "./strides";

/** Legs and what they push. The rest of the body can go on being asleep, or marching, whatever the legs have to do to keep up. */
const LEGS = /^(body|hips|thigh|shin|foot|hem)/;
/** In world units a second. Slower than this is standing. */
const STANDING = 0.12;
const STUMBLE_SECONDS = 0.74;

/** Moves the shares that are worn now towards the ones that are wanted. */
function ease(worn: Map<string, number>, wanted: Mix, dt: number) {
	const isFirst = !worn.size;
	for (const [clip, share] of worn) {
		if (!wanted.some(([name]) => name === clip)) {
			const left = damp(share, 0, 14, dt);
			if (left < 0.005) {
				worn.delete(clip);
			} else {
				worn.set(clip, left);
			}
		}
	}
	for (const [clip, share] of wanted) {
		const from = worn.get(clip) ?? (isFirst ? share : 0);
		worn.set(clip, damp(from, share, 14, dt));
	}
}

/**
 * What makes the rider go. Steps are played by distance and never by time, so a foot that is down stays on its letter at 20 words a
 * minute and at 160.
 */
export class Gait implements Layer {
	mode: Mode = "run";
	/** World units a second. */
	speed = 0;
	/** A lean into a bend, in radians, + towards the camera. */
	bank = 0;
	/** Where it is in its stride, 0 to 1. */
	phase = 0;

	/** 0 standing, 1 going. */
	private going = 0;
	/** What the legs and the rest of the body are doing. */
	private readonly above = new Map<string, number>();
	private readonly below = new Map<string, number>();
	/** Seconds into a hop or a stumble, or -1. */
	private hopTime = -1;
	private hopSeconds = 0.5;
	private stumbleTime = -1;

	/** Its true scale, its speed in its own units, and loops a second, all from the last step. */
	private unit = 1;
	private ownSpeed = 0;
	private rate = 1;

	/** The scarf is late for every rise and fall. */
	private time = 0;
	private wind = 0;
	private lag = 0;
	private lagSpeed = 0;
	private lastY = 0;

	/** Null until it has first taken a step. */
	feet: Feet | null = null;
	/** 0: the clips have the feet. 1: the road has them. */
	grip = 0;

	constructor(readonly actor: Actor) {
		this.splitClips();
	}

	/** Cuts the legs of every stride from the rest of it, once for each file. */
	private splitClips() {
		const { clips, bones } = this.actor.b;
		if (clips["run above"]) {
			return;
		}
		for (const name of Object.keys(REACH)) {
			const clip = clips[name];
			const isLeg = ([bone]: (typeof clip.tracks)[number]) =>
				LEGS.test(bones[bone].name);
			clips[`${name} above`] = {
				...clip,
				tracks: clip.tracks.filter((track) => !isLeg(track)),
			};
			clips[`${name} below`] = { ...clip, tracks: clip.tracks.filter(isLeg) };
		}
	}

	hop(seconds: number) {
		this.hopTime = 0;
		this.hopSeconds = seconds;
	}

	/** One that has hardly begun is not begun again. */
	stumble() {
		if (this.stumbleTime < 0 || this.stumbleTime > 0.3) {
			this.stumbleTime = 0;
		}
	}

	/** How much of a hop it is, 0 to 1. */
	private get hopping() {
		const { hopTime, hopSeconds } = this;
		return hopTime < 0
			? 0
			: smoothstep(0, 0.07, hopTime) *
					(1 - smoothstep(hopSeconds - 0.08, hopSeconds + 0.02, hopTime));
	}

	private get moving() {
		return Math.max(this.going, this.hopping);
	}

	private get isCarried() {
		return this.mode !== "run" && this.mode !== "tiptoe";
	}

	// ---- before the pose

	/** `y` is how high the rider stands. */
	step(dt: number, y: number) {
		const { weights, now, b } = this.actor;
		this.time += dt;
		const isSkating = frozenness(weights) > 0.5;
		const isGoing = this.isCarried || this.speed > STANDING;
		this.going = damp(this.going, isGoing ? 1 : 0, isGoing ? 16 : 9, dt);

		this.unit = b.scale * sizeOf(now.size);
		this.ownSpeed = this.speed / this.unit;
		const stride = chooseStride(this.mode, weights, this.ownSpeed);
		ease(this.above, stride, dt);
		ease(this.below, legsFor(stride, this.ownSpeed, now.size), dt);
		const isGliding =
			this.mode === "ride" || this.mode === "slide" || isSkating;
		this.rate = isGliding
			? 0.7 + 0.12 * this.speed
			: Math.min(
					fastestLegs(now.size),
					this.ownSpeed / Math.max(0.3, reachOf(this.below)),
				);
		this.phase = (this.phase + dt * this.rate) % 1;

		if (this.hopTime >= 0) {
			this.hopTime += dt;
			if (this.hopTime > this.hopSeconds + 0.02) {
				this.hopTime = -1;
			}
		}
		if (this.stumbleTime >= 0) {
			this.stumbleTime += dt;
			if (this.stumbleTime > STUMBLE_SECONDS) {
				this.stumbleTime = -1;
			}
		}
		this.blow(dt, y);
	}

	private blow(dt: number, y: number) {
		const rise = clamp((y - this.lastY) / Math.max(dt, 1e-3), -9, 9);
		this.lastY = y;
		this.lagSpeed += ((-rise * 0.1 - this.lag) * 90 - this.lagSpeed * 9) * dt;
		this.lag = clamp(this.lag + this.lagSpeed * dt, -0.9, 0.9);
		this.wind = damp(this.wind, 1 - Math.exp(-this.speed / 1.6), 6, dt);
	}

	// ---- while the pose is made

	keep(_mood: Mood, share: number) {
		return share ? 1 - this.moving : 1;
	}

	add(pose: Poser) {
		const { moving, hopping } = this;
		if (moving <= 0.001) {
			return;
		}
		const { clips } = this.actor.b;
		const secondsOf = (name: string) => {
			const clip = clips[name];
			return clip ? clip.frames / clip.fps : 1;
		};
		const lay = (mix: Map<string, number>, part: "above" | "below") => {
			let sum = 0;
			for (const share of mix.values()) {
				sum += share;
			}
			for (const [clip, share] of mix) {
				if (share > 0.004) {
					pose.addMood(
						`${clip} ${part}`,
						this.phase * secondsOf(clip),
						(moving * (1 - hopping) * share) / (sum || 1),
					);
				}
			}
		};
		lay(this.above, "above");
		lay(this.below, "below");
		if (hopping > 0) {
			// not quite to the end, where a clip that goes round would begin again
			const share = clamp01(this.hopTime / this.hopSeconds);
			pose.addMood("hop", share * secondsOf("hop") * 0.9999, moving * hopping);
		}
	}

	/** After the clips: hat, scarf, a lean into the bend, and arms going round. */
	dress(pose: Poser, weights: Weights) {
		const { time, wind, lag, going } = this;
		wearHatAndScarf(pose, weights, { time, wind, lag, going });
		if (this.bank) {
			pose.turn("body", this.bank, 0, 0);
		}
		if (this.stumbleTime >= 0) {
			pose.layAct(
				"stumble",
				this.stumbleTime,
				(1 - weights.ice) * (1 - 0.4 * weights.iron),
			);
		}
	}

	/** When the bones are set: puts the feet on the road. */
	after(pose: Poser) {
		const { actor } = this;
		const isOnFoot =
			!this.isCarried &&
			frozenness(actor.weights) < 0.5 &&
			this.speed > STANDING;
		const wanted = isOnFoot
			? this.going * (1 - this.hopping) * (this.stumbleTime >= 0 ? 0.6 : 1)
			: 0;
		// taken hold of over a few frames, and let go at once
		this.grip =
			wanted > this.grip ? Math.min(wanted, this.grip + 0.08) : wanted;
		if (this.grip < 0.01) {
			return;
		}
		this.feet ??= new Feet(actor.b, pose);
		this.feet.plant({
			phase: this.phase,
			loop: this.ownSpeed / Math.max(0.05, this.rate),
			planted: plantedShareOf(this.below),
			grip: this.grip,
			along: this.unit / actor.inner.scale.x,
			across: this.unit / actor.inner.scale.z,
		});
	}
}

/** The rider's hat and scarf when nothing makes him go. */
export const dressStanding = (pose: Poser, weights: Weights, time: number) =>
	wearHatAndScarf(pose, weights, { ...STILL_AIR, time });
