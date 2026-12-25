/**
 * The picture: one renderer, one stage, and how finely they are drawn. Opening
 * it is a race between two things that take long and don't need each other:
 * shaders, which the graphics card compiles, and shapes, which workers make.
 */
import * as THREE from "three";
import { drawnBySoftware, Quality, waitForGpu } from "../made/road/smooth";
import { Early } from "../made/stage/early";
import { LOOK } from "../made/stage/look";
import { PLACES } from "../made/stage/places";
import { send } from "../made/stage/send";
import { Stage } from "../made/stage/stage";
import { lanesReady } from "../made/stage/strip";
import { clearTears, installTear, setTear } from "../made/stage/tear";
import { waysReady } from "../made/stage/ways";
import { holdBack, load, warm } from "./cast";
import { CREATURES } from "./creatures";
import type { RideBrain } from "./ride-brain";
import { riderBy } from "./riders";
import { want } from "./shapes/workshop";

/** Nothing here can be drawn: the browser has no WebGL 2 at all. */
export class NoPictureError extends Error {
	name = "NoPictureError";
}

export interface Opening {
	/** The first ride, laid while everything is made. */
	brain: RideBrain;
	calm: boolean;
	size: () => [width: number, height: number];
}

/** Says how long a part of the opening took, for whoever measures it. */
async function timed(name: string, work: Promise<unknown>) {
	const start = performance.now();
	await work;
	performance.measure(name, { start });
}

export class World {
	readonly canvas: HTMLCanvasElement;
	/** The next to come, once the ones before are on the card. */
	private coming: Promise<void> = Promise.resolve();

	private constructor(
		readonly renderer: THREE.WebGLRenderer,
		readonly stage: Stage,
		readonly quality: Quality,
		private readonly early: Early,
		private readonly size: Opening["size"],
	) {
		this.canvas = renderer.domElement;
	}

	static async open({ brain, calm, size }: Opening): Promise<World> {
		const canvas = document.createElement("canvas");
		if (!canvas.getContext("webgl2")) {
			throw new NoPictureError("WebGL 2 is not available");
		}
		const isPlain = drawnBySoftware();
		LOOK.grade();
		installTear();
		const renderer = new THREE.WebGLRenderer({
			antialias: !isPlain,
			powerPreference: "high-performance",
		});
		LOOK.renderer(renderer);
		// asked now, while the card has nothing to do: later the answer would have
		// to wait behind the shaders
		renderer.capabilities.getMaxAnisotropy();

		const { place } = brain.view();
		const early = new Early({ first: place });
		const { country } = early;
		const quality = new Quality(
			renderer,
			country.sun,
			(crowding) => {
				country.crowding = crowding;
			},
			size,
		);
		quality.set(isPlain ? "low" : "high");
		// Whoever is met first walks in a moment later: nobody waits for him.
		void load(brain.company);
		const rested = Promise.withResolvers<void>();
		holdBack(rested.promise);
		await Promise.all([
			timed("shaders", early.ready(renderer)),
			want(`rider ${riderBy().id}`),
			want("end"),
			want(`place ${place}`),
		]);

		const start = performance.now();
		const stage = new Stage({ calm, early, first: place });
		const world = new World(renderer, stage, quality, early, size);
		world.fit();
		stage.start(brain);
		if (!isPlain) await quality.choose(() => world.draw());
		stage.start(brain);
		world.draw();
		waitForGpu(renderer);
		performance.measure("first picture", { start });
		world.coming = world.finish(rested.resolve);
		return world;
	}

	fit() {
		const [width, height] = this.size();
		if (!width || !height) return;
		const { stage, quality } = this;
		stage.tall = height;
		stage.camera.aspect = width / height;
		stage.camera.updateProjectionMatrix();
		quality.set(quality.level);
	}

	draw() {
		this.renderer.render(this.stage.scene, this.stage.camera);
	}

	/** Has somebody made and sent to the card, a little in each frame. */
	invite(nouns: readonly string[]) {
		const { renderer, stage } = this;
		this.coming = this.coming
			.then(() => load(nouns))
			.then(() => warm(renderer, stage.scene, stage.camera))
			// Whoever is missing is asked for again when the road gets to him.
			.catch((error) =>
				console.warn("Come True could not make a body:", error),
			);
	}

	/** Whatever the opening picture could do without, while somebody rides. */
	private async finish(rested: () => void) {
		const { renderer, stage, early } = this;
		const put = (things: THREE.Object3D[]) =>
			send(renderer, stage.scene, stage.camera, things);
		await early.rest(renderer);
		rested();
		await put([
			stage.country.root,
			stage.doors.root,
			stage.end.root,
			stage.rider.root,
		]);
		await put([...lanesReady(), ...waysReady()]);
		await warm(renderer, stage.scene, stage.camera);
		for (const id of Object.keys(PLACES)) {
			await want(`place ${id}`);
			await put(stage.country.add(id));
		}
	}

	/** Everybody and every place, here and on the card. For a ride that is stepped
	 * by a script, where nothing may arrive in its own time. */
	async gather() {
		const { renderer, stage, early } = this;
		await Promise.all([
			this.coming,
			load(Object.keys(CREATURES)),
			...Object.keys(PLACES).map((id) => want(`place ${id}`)),
		]);
		for (const id of Object.keys(PLACES)) stage.country.add(id);
		await early.rest(renderer, true);
		await this.warm();
	}

	/** Draws everything there is once, in this light. */
	private async warm() {
		const { stage, renderer } = this;
		const { country, doors, scene, camera } = stage;
		const hidden: THREE.Object3D[] = [];
		scene.traverse((object) => {
			if (object.visible) return;
			hidden.push(object);
			object.visible = true;
		});
		setTear(0, 0, 0, 0, 0, 1, 1, 1, 1);
		country.showAll(true);
		for (const door of doors.root.children) {
			(door as THREE.InstancedMesh).count = 1;
		}
		await warm(renderer, scene, camera, true);
		waitForGpu(renderer);
		clearTears();
		country.showAll(false);
		doors.clear();
		for (const object of hidden) object.visible = false;
		this.draw();
		waitForGpu(renderer);
	}
}
