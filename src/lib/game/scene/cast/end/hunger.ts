import * as THREE from "three";
import type { Actor } from "../actor";
import { smoothstep } from "../easing";
import type { Layer } from "../nature";
import type { Poser } from "../pose";
import type { Mood, Weights } from "../weights";

/** Clips that take over the whole body, and how long they are in seconds. */
export type Scene = "stagger" | "win";
const SCENE_SECONDS: Record<Scene, number> = {
	stagger: 50 / 30,
	win: 110 / 30,
};
const CHEW_SECONDS = 0.72;
const SWALLOW_SECONDS = 1.6;
/** Lying low, it looks up once in this many seconds. */
const PEEK_EVERY = 4.6;
/** How much of a mood that is not its own hunger gives way to crawling. */
const GIVES_WAY = 0.35;
/** The start of something that is timed from here on. 0 is not happening at all. */
const BEGUN = 1e-3;

/** What moves the end besides its moods: crawling, looming, pulling, listening, and eating. */
export class Hunger implements Layer {
	/** Seconds. */
	time = 0;
	/** 0 far, 1 at your heels. */
	near = 0;
	/** 0 out in the open. 1 lying low a long way back, looking up now and then to see if you are still there. */
	lurk = 0;
	/** How much it crawls, listens, and pulls at something in its way. Each 0 to 1. */
	crawl = 0;
	listen = 0;
	pull = 0;
	/** Where it is in its crawl, 0 to 1. */
	phase = 0;
	/** Which way its pupils are turned, in radians: across, and up and down. */
	readonly look = new THREE.Vector2();
	/** How far its mouth is held open for something on its way in. */
	gape = 0;

	private scene: Scene | null = null;
	private sceneTime = 0;
	private chewing = 0;
	private swallowing = 0;
	/** How much of the moods asked about so far was idle or hungry. */
	private ownShare = 0;

	constructor(private readonly actor: Actor) {}

	get isInScene() {
		return this.scene !== null;
	}

	play(scene: Scene) {
		this.scene = scene;
		this.sceneTime = 0;
	}

	/** Something is in its mouth: shut it, chew, and swallow. */
	chew() {
		this.gape = 0;
		this.chewing = BEGUN;
	}

	swallow() {
		this.swallowing = BEGUN;
	}

	reset() {
		this.scene = null;
		this.near = 0;
		this.crawl = 0;
		this.pull = 0;
		this.listen = 0;
		this.swallowing = 0;
	}

	/** Winning is the last thing it does, and it stays that way. */
	passScene(dt: number) {
		if (this.scene) {
			this.sceneTime += dt;
			if (this.scene !== "win" && this.sceneTime > SCENE_SECONDS[this.scene]) {
				this.scene = null;
			}
		}
	}

	passMeal(dt: number) {
		if (this.chewing > 0) {
			this.chewing += dt;
			if (this.chewing > CHEW_SECONDS) {
				this.chewing = 0;
				this.swallow();
			}
		}
		if (this.swallowing > 0) {
			this.swallowing += dt;
			if (this.swallowing > SWALLOW_SECONDS) {
				this.swallowing = 0;
			}
		}
	}

	/** How much of it a scene has taken over. */
	private get staged() {
		if (!this.scene) {
			return 0;
		}
		const long = SCENE_SECONDS[this.scene];
		const isOver =
			this.scene === "win" ? 0 : smoothstep(long - 0.15, long, this.sceneTime);
		return smoothstep(0, 0.08, this.sceneTime) * (1 - isOver);
	}

	/** How much it stands over you, which it does not do when it is kind. */
	private get looming() {
		const { ice, asleep, kind } = this.actor.weights;
		return (
			smoothstep(0.35, 0.95, this.near) *
			(1 - Math.max(ice, asleep)) *
			(1 - kind)
		);
	}

	private get busy() {
		return Math.max(this.crawl, this.pull, this.listen, this.looming);
	}

	keep(mood: Mood, share: number) {
		const isOwn = mood === "hungry" || mood === "idle";
		if (isOwn) {
			this.ownShare += share;
		}
		const left = isOwn ? 1 - this.busy : 1 - this.busy * GIVES_WAY;
		return (1 - this.staged) * left;
	}

	add(pose: Poser) {
		const { staged, looming, time } = this;
		if (this.scene) {
			const long = SCENE_SECONDS[this.scene];
			pose.addMood(this.scene, Math.min(this.sceneTime, long * 0.9999), staged);
		}
		const own = this.ownShare;
		this.ownShare = 0;
		const free = (1 - staged) * this.busy * (own + (1 - own) * GIVES_WAY);
		if (free <= 0.001) {
			return;
		}
		const { clips } = this.actor.b;
		const secondsOf = (name: string) => clips[name].frames / clips[name].fps;
		const breath = (this.phase + 0.03 * Math.sin(time * 5) + 1) % 1;
		const pull = this.pull;
		const listen = this.listen * (1 - pull);
		const rest = Math.max(0, 1 - pull - listen);
		pose.addMood("pull", (time * 0.9) % secondsOf("pull"), free * pull);
		pose.addMood("listen", time % secondsOf("listen"), free * listen);
		pose.addMood("loom", breath * secondsOf("loom"), free * rest * looming);
		pose.addMood(
			"crawl",
			breath * secondsOf("crawl"),
			free * rest * (1 - looming),
		);
	}

	/** What belongs to no clip: where it looks, lying low, and what its mouth is doing. */
	express(pose: Poser, weights: Weights) {
		const { ice, asleep } = weights;
		const awake = (1 - 0.9 * asleep) * (1 - this.staged);
		for (const side of "RL") {
			pose.turn(`pupil${side}`, 0, this.look.x * awake, this.look.y * awake);
		}
		if (this.lurk > 0.01) {
			this.lieLow(pose, Math.max(ice, asleep));
		}
		if (this.gape > 0.001) {
			pose.turn("crown", 0, 0, -0.55 * this.gape * (1 - ice));
			pose.turn("jaw", 0, 0, 0.18 * this.gape * (1 - ice));
			pose.scale("fangs", 1, 1 + this.gape, 1);
			pose.scale("lowfangs", 1, 1 + this.gape, 1);
		}
		if (this.swallowing > 0) {
			pose.layAct("swallow", this.swallowing, 1 - ice);
		}
		if (this.chewing > 0) {
			const bite =
				Math.abs(Math.sin(this.chewing * 13)) *
				smoothstep(0, 0.12, this.chewing);
			pose.turn("crown", 0, 0, 0.16 - 0.26 * bite);
			pose.scale("ball", 1 + 0.03 * bite, 1 - 0.05 * bite, 1 + 0.03 * bite);
		}
	}

	private lieLow(pose: Poser, still: number) {
		const share = (this.time % PEEK_EVERY) / PEEK_EVERY;
		const peek =
			smoothstep(0.62, 0.68, share) * (1 - smoothstep(0.9, 0.98, share));
		const low = this.lurk * (1 - 0.85 * peek) * (1 - still) * (1 - this.staged);
		const breath = Math.sin(this.time * 2.1) * 0.02 * low;
		pose.scale("body", 1 + 0.13 * low, 1 - 0.36 * low + breath, 1 + 0.13 * low);
		pose.turn("crown", 0, 0, 0.14 * low - 0.12 * this.lurk * peek);
		pose.turn("body", 0, 0, 0.1 * low);
		for (const side of "RL") {
			pose.scale(`pupil${side}`, 1 + 0.25 * this.lurk * peek);
		}
	}
}
