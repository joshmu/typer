import * as THREE from "three";
import { forgetCard } from "./scene/cast/index";
import type { Company } from "./scene/company";
import type { RideBrain } from "./scene/ride-brain";
import { installLight } from "./scene/road/light";
import { drawnBySoftware, Quality, waitForGpu } from "./scene/road/smooth";
import { leave, needs, prepare, rest, warm } from "./scene/stage/cast";
import { Stage } from "./scene/stage/stage";
import { clearTears, installTear, setTear } from "./scene/stage/tear";

/** Nothing here can be drawn: the browser has no WebGL 2 at all. */
export class NoPictureError extends Error {
	name = "NoPictureError";
}

export interface Opening {
	/** The first ride, laid behind the title while everything is prepared. */
	brain: RideBrain;
	run: number;
	known?: readonly string[];
	calm: boolean;
	size: () => [width: number, height: number];
	/** 0 to 1. */
	onProgress: (share: number) => void;
}

// How the wait is shared out: fetching bodies is most of it, then shaders.
const FETCHED = 0.75;
const WARMED = 0.95;

/** The picture: one renderer, one stage, and how finely they are drawn. */
export class World {
	readonly canvas = document.createElement("canvas");
	/** No graphics card behind WebGL, so everything is drawn more simply. */
	readonly plain = drawnBySoftware();
	readonly renderer: THREE.WebGLRenderer;
	readonly stage: Stage;
	readonly quality: Quality;

	private constructor(private size: Opening["size"]) {
		installLight();
		installTear();
		this.renderer = new THREE.WebGLRenderer({
			canvas: this.canvas,
			antialias: !this.plain,
			powerPreference: "high-performance",
		});
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = THREE.PCFShadowMap;
		this.renderer.toneMapping = THREE.CustomToneMapping;
		this.renderer.toneMappingExposure = 1;
		this.stage = new Stage();
		this.quality = new Quality(
			this.renderer,
			this.stage.country.sun,
			(crowding) => {
				this.stage.country.crowding = crowding;
			},
			() => this.size(),
		);
	}

	static async open(opening: Opening): Promise<World> {
		const { onProgress } = opening;
		if (!document.createElement("canvas").getContext("webgl2")) {
			throw new NoPictureError("WebGL 2 is not available");
		}
		// The rider and the end have to be here before there can be a stage.
		const others = await prepare(opening.run, opening.known, (done, of) =>
			onProgress((done / of) * FETCHED),
		);
		const world = new World(opening.size);
		world.calm(opening.calm);
		world.quality.set(world.plain ? "low" : "high");
		world.fit();
		world.stage.start(opening.brain);
		await world.warm();
		onProgress(WARMED);
		if (!world.plain) await world.quality.choose(() => world.draw());
		world.stage.start(opening.brain);
		world.draw();
		waitForGpu(world.renderer);
		onProgress(1);
		world.invite(others);
		return world;
	}

	/** Moves the picture into the page, sized for wherever it is now. */
	enter(host: HTMLElement, size: Opening["size"]) {
		this.size = size;
		host.prepend(this.canvas);
		this.fit();
	}

	/** A steadier camera, for people who ask their system for less motion. */
	calm(on: boolean) {
		this.stage.director.swing = on ? 0 : 1;
	}

	fit() {
		const [width, height] = this.size();
		if (!width || !height) return;
		this.stage.tall = height;
		this.stage.camera.aspect = width / height;
		this.stage.camera.updateProjectionMatrix();
		this.quality.set(this.quality.level);
	}

	draw() {
		this.renderer.render(this.stage.scene, this.stage.camera);
	}

	/** Who a run meets on page one, and then in its first places. */
	inviteFor(run: number, known?: readonly string[]) {
		const { now, soon, later } = needs(run, known);
		this.invite([...now, ...soon, ...later]);
	}

	/** Lets go of whoever has been left behind, and fetches whoever is next. */
	receive({ stay, fetch }: Company) {
		if (stay) leave(stay);
		this.invite(fetch);
	}

	/** Fetches the rest of a run's bodies, a few milliseconds of a frame at a time. */
	invite(names: readonly string[]) {
		rest(names, this.renderer, this.stage.scene, this.stage.camera).catch(
			// Whoever is missing is asked for again when the road gets to them.
			(error) => console.warn("Come True could not fetch a body:", error),
		);
	}

	/** The browser took the graphics memory and gave back an empty one. */
	async restore() {
		forgetCard();
		await this.warm();
	}

	/**
	 * Draws everything there is once, in this light, so that no shader is built
	 * and no buffer is sent while somebody is typing.
	 */
	async warm() {
		const { stage, renderer } = this;
		const hidden: THREE.Object3D[] = [];
		stage.scene.traverse((object) => {
			if (object.visible) return;
			hidden.push(object);
			object.visible = true;
		});
		setTear(0, 0, 0, 0, 0, 1, 1, 1, 1);
		stage.country.showAll(true);
		await warm(renderer, stage.scene, stage.camera);
		waitForGpu(renderer);
		clearTears();
		stage.country.showAll(false);
		for (const object of hidden) object.visible = false;
		this.draw();
		waitForGpu(renderer);
	}
}
