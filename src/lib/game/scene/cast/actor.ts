import * as THREE from "three";
import type { Act, Body, State } from "../../contract";
import { damp } from "../util";
import { Acting } from "./acts";
import { bulk, exaggerate, fidget, proportion } from "./bearing";
import { BodyClock, Squash } from "./body-clock";
import { Clearance, probesOf } from "./clearance";
import { smoothstep } from "./easing";
import type { Baked } from "./format";
import { Fx, type FxShapes } from "./fx";
import { Hearing } from "./hearing";
import type { Layer, Nature } from "./nature";
import { OPTIONS } from "./options";
import { Poser } from "./pose";
import { upperOf } from "./ridge";
import { Skins } from "./skin/skins";
import { Way } from "./way";
import {
	EXAGGERATED_AT,
	frozenness,
	HELD_AT,
	type Mood,
	moodShares,
	stuffOf,
	thirstOf,
	type Weights,
} from "./weights";

let born = 1;

/** What an actor would otherwise work out about its file the first time it is asked, a piece at a time. */
export function* study(baked: Baked, nature: Nature): Generator<void, void> {
	probesOf(baked, nature.clear ?? []);
	yield;
	for (const stuff of ["flesh", "iron", "paper"] as const) {
		upperOf(baked.skins[stuff].geometry);
		yield;
	}
	upperOf(baked.ice);
}

/** One body standing in the world. It shows the state it is given, and decides nothing. */
export class Actor implements Body {
	readonly root = new THREE.Group();
	/** Holds the body in the file's own units. */
	readonly inner = new THREE.Group();
	readonly bounds: { width: number; height: number; depth: number };
	readonly pose: Poser;
	/** What it shows now, on its way to what it has been told. */
	readonly weights: Weights;
	/** What else is moving it, if anything is. */
	layer: Layer | null = null;
	/** Drawn at this share of its true size, and its road with it. The rules know nothing of it. */
	fit = 1;
	/** Called when it is thrown away. */
	onEnd: (() => void) | null = null;

	private readonly hearing: Hearing;
	private readonly acting = new Acting();
	private readonly clock: BodyClock;
	private readonly squash = new Squash();
	private readonly skeleton: THREE.Skeleton;
	private readonly skins: Skins;
	private readonly fx: Fx;
	private readonly clearance: Clearance;
	private readonly way: Way;
	/** A share of its own, 0 to 1, so that no two bodies move together. */
	private readonly own = (born++ * 0.618) % 1;
	private size = 1;
	private dt = 0;
	private readonly remembered = new Map<string, number>();

	constructor(
		/** Its file. */
		readonly b: Baked,
		readonly nature: Nature,
		shapes: FxShapes,
	) {
		this.clock = new BodyClock(this.own * 10);
		this.pose = new Poser(b);
		this.inner.add(...this.pose.roots);
		this.skeleton = new THREE.Skeleton(this.pose.bones, b.inverses);
		const room = b.box.getSize(new THREE.Vector3()).multiplyScalar(b.scale);
		this.bounds = {
			width: room.x,
			height: b.box.max.y * b.scale,
			depth: room.z,
		};
		this.hearing = new Hearing(nature.natural);
		this.weights = { ...this.hearing.target };
		this.skins = new Skins(
			b,
			this.skeleton,
			this.inner,
			() =>
				OPTIONS.dress &&
				(this.weights.asleep > 0.01 || this.weights.kind > 0.01),
		);
		this.fx = new Fx(shapes, this.skeleton, this.skins.uniforms, b);
		this.inner.add(this.fx.mesh);
		this.clearance = new Clearance(b, nature.clear ?? []);
		this.way = new Way(this, this.hearing, this.clearance);
		this.root.add(this.inner);
		this.set(this.now, true);
		OPTIONS.made?.(this.root);
	}

	// ---- what it is told

	get now(): State {
		return this.hearing.state;
	}

	/** `said`: the number a word was just said about. With it, a word that changes nothing is still seen to be heard. */
	set(state: State, snap = false, said?: keyof State) {
		const heard = this.hearing.hear(state, said);
		if (heard.isReshaped) {
			this.way.forget();
		}
		this.skins.wear(stuffOf(this.hearing.target), snap);
		if (snap) {
			this.remembered.clear();
			Object.assign(this.weights, this.hearing.target);
			this.size = this.hearing.sizeIn(state, this.fit);
			this.squash.rest();
			this.update(0);
			return;
		}
		if (heard.isAgain) {
			this.act("become");
			this.squash.push(2.5);
		}
		if (heard.isChanged) {
			this.act(heard.isWoken ? "wake" : "become");
		}
	}

	act(what: Act) {
		if (!this.acting.begin(what)) {
			return;
		}
		if (what === "arrive") {
			// whole again, whatever became of it
			const fate = this.skins.uniforms.uFate.value;
			fate.set(fate.x, 0, 0, -1);
		}
		if (what === "become") {
			this.squash.push(3.2);
		}
	}

	/** A small knock: a landing, a step, a key. */
	nudge(speed: number) {
		this.squash.push(speed);
	}

	/** The road over, along or through it in this state, or null if there is none. */
	path: Body["path"] = (state, how) => this.way.find(state, how);

	// ---- what natures ask of it

	/** Seconds into an act, or -1 when it is not happening. */
	secondsInto(what: Act) {
		return this.acting.secondsInto(what);
	}

	/**
	 * A number it remembers between frames and lets go of slowly, for what depends on a state that the weights leave out. For a pose that
	 * is only being tried out, it is there already.
	 */
	eased(pose: Poser, key: string, target: number, rate = 8) {
		if (pose !== this.pose) {
			return target;
		}
		const from = this.remembered.get(key) ?? target;
		const next = damp(from, target, rate, this.dt);
		const value = Math.abs(target - next) < 0.004 ? target : next;
		this.remembered.set(key, value);
		return value;
	}

	// ---- every frame

	update(seconds: number) {
		const dt = Math.min(seconds, 0.1);
		this.dt = dt;
		this.clock.world += dt;
		this.approach(dt);
		this.clock.pass(dt, this.weights, this.size);
		this.squash.pass(dt, this.weights);
		const moods = this.strikePose();
		this.meetItsFate();
		this.place();
		this.paint(moods.loud);
		this.tear();
		this.updateFx();
	}

	/** Moves everything it shows a little towards what it has been told. */
	private approach(dt: number) {
		const { weights, hearing } = this;
		const { target, state } = hearing;
		for (const key of Object.keys(weights) as (keyof Weights)[]) {
			weights[key] =
				Math.abs(weights[key] - target[key]) < 0.002
					? target[key]
					: damp(weights[key], target[key], 9, dt);
		}
		this.size = damp(this.size, hearing.sizeIn(state, this.fit), 10, dt);
		this.acting.pass(dt * (1 - 0.25 * weights.iron));
	}

	/** Moods averaged, an act laid over them, and then what depends on numbers. Gives how much of each mood shows. */
	private strikePose() {
		const { pose, weights, nature, layer, clock } = this;
		pose.reset();
		const thirst = Math.max(0, thirstOf(weights, nature));
		const moods = moodShares(weights, nature, thirst);
		for (const mood of Object.keys(moods) as Mood[]) {
			const kept = layer ? layer.keep(mood, moods[mood]) : 1;
			pose.addMood(mood, this.timeOf(mood), moods[mood] * kept);
		}
		layer?.add(pose);
		pose.closeMoods();
		if (!layer) {
			const time = clock.isStill ? EXAGGERATED_AT : clock.own;
			exaggerate(pose, weights, moods, time);
		}
		this.layAct();
		proportion(pose, weights);
		const dress = OPTIONS.dress ? 1 : 0;
		const pop = 1 + this.squash.value;
		pose.scale("cap", Math.max(0.001, weights.asleep * dress * pop));
		pose.scale("bow", Math.max(0.001, weights.kind * dress * pop));
		fidget(pose, weights, clock.world, this.size, this.own);
		nature.extra?.(pose, weights, clock.own, this);
		pose.holdLimits(nature.limits);
		this.clearance.hold(pose);
		pose.commit();
		this.clearance.settle(pose, this.inner.matrixWorld, this.dt);
		layer?.after?.(pose);
		return moods;
	}

	private timeOf(mood: Mood) {
		const { clock } = this;
		if (mood === "frozen") {
			// what is frozen shivers on in the world's own time
			return clock.world;
		}
		return clock.isStill ? (HELD_AT[mood] ?? 0) : clock.own;
	}

	private layAct() {
		const { current, clip } = this.acting;
		const track = clip && this.b.clips[clip.name];
		if (!track) {
			return;
		}
		const { weights } = this;
		const isDrowsy =
			weights.asleep > 0.5 && current !== "wake" && current !== "become";
		this.pose.layAct(
			clip.name,
			(clip.share * track.frames) / track.fps,
			(1 - 0.85 * frozenness(weights)) *
				(isDrowsy ? 0.3 : 1) *
				(1 - 0.35 * weights.iron) *
				smoothstep(0, 0.05, this.acting.time + 0.03),
		);
	}

	/** Breaking, burning up and melting go on in the shader. */
	private meetItsFate() {
		const { acting } = this;
		const fate = this.skins.uniforms.uFate.value;
		const broken = acting.secondsInto("shatter");
		if (broken >= 0) {
			fate.w = broken;
		} else if (acting.isLeaving && fate.w >= 0) {
			// long over: nothing of it is left
			fate.w = 9;
		}
		const burnt = acting.shareOf("burnUp");
		if (burnt >= 0) {
			fate.z = burnt * 1.02;
		}
		const melted = acting.shareOf("melt");
		if (melted >= 0) {
			fate.y = smoothstep(0, 1, melted);
		}
	}

	/** Size, squash, and lying flat. */
	private place() {
		const { b, weights, clock, acting } = this;
		const unit = this.size * b.scale;
		const squash = this.squash.value;
		const swell =
			weights.loud2 *
			(1 - clock.stillness) *
			Math.max(0, Math.sin(clock.own * 10));
		const [along, up, across] = bulk(weights, swell);
		this.inner.rotation.set(-this.flatness() * Math.PI * 0.5, b.turn, 0);
		this.inner.scale.set(
			unit * (1 - squash * 0.5) * along,
			unit * (1 + squash) * up,
			unit * (1 - squash * 0.5) * across,
		);
		const hasLeft = acting.isLeaving && acting.shareOf("leave") > 0.98;
		this.inner.visible = !(acting.isGone || hasLeft);
	}

	/** Things come and go by standing up from the page and falling back on it: 0 standing, 1 flat on its back. */
	private flatness() {
		const leaving = this.acting.shareOf("leave");
		if (leaving >= 0) {
			return smoothstep(0.45, 1, leaving);
		}
		const arriving = this.acting.shareOf("arrive");
		if (arriving >= 0) {
			// a little too far, and back
			const past = smoothstep(0, 0.72, arriving) - 1;
			return 1 - (1 + 2.4 * past ** 3 + 1.4 * past ** 2);
		}
		const { y: melted, z: burnt, w: broken } = this.skins.uniforms.uFate.value;
		return this.acting.isLeaving && broken < 0 && !burnt && !melted ? 1 : 0;
	}

	/** Tells the shader what it shows. `loud`: how much of the loud mood there is. */
	private paint(loud: number) {
		const { weights, nature, skins, clock } = this;
		const { uniforms } = skins;
		const ice = frozenness(weights);
		const fate = uniforms.uFate.value;
		const isBroken = fate.w >= 0;
		skins.update(this.dt, ice, weights.wet, isBroken);
		fate.x = weights.burn * (1 - weights.ice);
		uniforms.uTime.value = clock.world;
		uniforms.uUnit.value = this.size * this.b.scale;
		uniforms.uLoud.value = this.shouting(loud * (1 - clock.stillness));
		uniforms.uAngry.value =
			(weights.hungry + weights.hungry2) * (1 - weights.asleep);
		uniforms.uTwice.value.set(
			weights.ice2,
			weights.burn2,
			weights.wet2,
			weights.paper2,
		);
		// something hot by nature that no longer is
		const goneOut =
			nature.natural.heat > 0
				? this.eased(this.pose, "out", this.now.heat > 0 ? 0 : 1, 5)
				: 0;
		uniforms.uDryness.value.set(
			weights.dry * (1 - 0.7 * weights.ice) * (nature.parches ? 0.25 : 1),
			weights.dry2,
			goneOut,
		);
		uniforms.uKind.value = weights.kind;
		uniforms.uAsleep.value = weights.asleep * (this.acting.isLeaving ? 0 : 1);
		skins.shell.visible =
			ice > 0.02 && !fate.z && !fate.y && (!isBroken || fate.w < 1.3);
	}

	/** All of `loudness` while its loud clip has the mouth open, and nothing while it is shut. */
	private shouting(loudness: number) {
		const frames = this.b.clips.loud?.frames ?? 1;
		const share = ((this.clock.own * 15) / frames) % 1;
		return (
			loudness *
			smoothstep(0.12, 0.2, share) *
			(1 - smoothstep(0.68, 0.78, share))
		);
	}

	/** Paper tears for whoever goes through it: a hole where there is a door, or else in two from end to end. It stays torn. */
	private tear() {
		const { uTear, uSplit } = this.skins.uniforms;
		const { door } = this.nature;
		const met = this.secondsInto("met");
		if (met >= 0 && this.weights.paper > 0.5) {
			const open = smoothstep(0.05, 0.3, met);
			if (door) {
				uTear.value.set(
					0.45 * door.high,
					door.wide * 0.62 * open,
					door.high * 0.68 * open,
					0,
				);
			} else {
				uSplit.value = 1 - (1 - open) ** 2;
			}
		} else if (this.weights.paper < 0.5 || this.acting.current === "arrive") {
			uTear.value.set(0, 0, 0, 0);
			uSplit.value = 0;
		}
	}

	private updateFx() {
		const { weights, acting } = this;
		const { asleep, wet, hungry, hungry2 } = weights;
		const { uFate, uDryness } = this.skins.uniforms;
		const ice = frozenness(weights);
		const alive = 1 - this.clock.stillness;
		const straining = acting.secondsInto("strain");
		this.fx.update(this.dt, {
			smoke: Math.max(
				uFate.value.x * (acting.current === "burnUp" ? 1.4 : 1),
				0.55 * uDryness.value.z * (1 - ice) * (1 - wet),
			),
			dust: straining > 0.15 && straining < 1.35 ? 1 : 0,
			aim: this.nature.voice ?? 0.3,
			asleep: weights.asleep2 * (1 - ice),
			kind: weights.kind2 * (OPTIONS.dress ? 1 : 0) * (1 - ice),
			hungry: Math.min(1.4, hungry * 0.5 * (1 - asleep) + hungry2) * alive,
			loud: weights.loud2 * alive * (1 - asleep),
		});
	}

	// ---- leaving

	private leave() {
		this.root.removeFromParent();
		this.skeleton.dispose();
		this.onEnd?.();
		this.onEnd = null;
	}

	/** Leaves the world but keeps its materials, for the one body that stays so that three.js does not forget their shaders. */
	retire() {
		this.leave();
		const nothing = new THREE.BufferGeometry();
		this.root.traverse((node) => {
			if (node instanceof THREE.Mesh) {
				node.geometry = nothing;
			}
		});
	}

	dispose() {
		this.leave();
		this.skins.dispose();
		this.fx.dispose();
	}
}
