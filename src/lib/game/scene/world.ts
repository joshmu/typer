/**
 * The picture: one renderer, one stage, and how finely they are drawn. Opening
 * it is a race between two things that take long and don't need each other:
 * shaders, which the graphics card compiles, and shapes, which workers make.
 */
import * as THREE from "three";
import type { Options } from "@/lib/game-options";
import type { Names } from "../choosing/names";
import {
	drawnBySoftware,
	type Level,
	Quality,
	waitForGpu,
} from "../made/road/smooth";
import { Choose } from "../made/stage/choose";
import { Early } from "../made/stage/early";
import { LOOK } from "../made/stage/look";
import { PLACES } from "../made/stage/places";
import { send } from "../made/stage/send";
import { Stage } from "../made/stage/stage";
import { lanesReady } from "../made/stage/strip";
import { clearTears, installTear, setTear } from "../made/stage/tear";
import { waysReady } from "../made/stage/ways";
import { holdBack, load, makeRider, warm } from "./cast";
import { CREATURES } from "./creatures";
import type { RideBrain } from "./ride-brain";
import { beginWith } from "./riders";
import { want } from "./shapes/workshop";

/** Nothing here can be drawn: the browser has no WebGL 2 at all. */
export class NoPictureError extends Error {
	name = "NoPictureError";
}

export interface Opening {
	/** The first ride, laid while everything is made. */
	brain: RideBrain;
	/** Who rides it, or stands in front while the names are asked for. */
	rider: string;
	/** Everybody who can be asked for in the first picture. */
	asked: readonly string[];
	options: Options;
	size: () => [width: number, height: number];
}

/** Says how long a part of the opening took, for whoever measures it. */
async function timed(name: string, work: Promise<unknown>) {
	const start = performance.now();
	await work;
	performance.measure(name, { start });
}

const LOOK_AGAIN_MS = 8;

/** Until the card has drawn all it was given. The page can answer keys
 * meanwhile: without a graphics card this takes many seconds. */
async function drawnBy(renderer: THREE.WebGLRenderer) {
	const gl = renderer.getContext() as WebGL2RenderingContext;
	const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
	if (!fence) return;
	gl.flush();
	while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
		await new Promise((done) => setTimeout(done, LOOK_AGAIN_MS));
	}
	gl.deleteSync(fence);
}

/** The page has asked the system already. */
const isCalmIn = ({ picture }: Options) => picture.calm === "on";

const LEVELS = { low: "low", medium: "middle", high: "high" } as const;

export class World {
	readonly canvas: HTMLCanvasElement;
	/** The next to come, once the ones before are on the card. */
	private coming: Promise<void> = Promise.resolve();
	/** A script steps the ride: everybody is here, and nobody comes later. */
	private isHeld = false;
	/** How it is to be drawn, and what was best when nobody had said so. */
	private wanted: Options["picture"]["quality"] = "auto";
	private measured: Level = "high";
	/** Which of all that was drawn was the picture. */
	private drawn = -1;
	/** Whoever is on the road. */
	private rider: string;

	private constructor(
		readonly renderer: THREE.WebGLRenderer,
		readonly stage: Stage,
		readonly quality: Quality,
		private readonly early: Early,
		/** How large the place is that it is shown in. */
		private readonly frame: { size: Opening["size"] },
		private isCalm: boolean,
		/** No graphics card behind WebGL, so everything is drawn more simply. */
		readonly isPlain: boolean,
		rider: string,
	) {
		this.canvas = renderer.domElement;
		this.rider = rider;
	}

	static async open(opening: Opening): Promise<World> {
		const { brain, rider, asked, options } = opening;
		const calm = isCalmIn(options);
		if (!document.createElement("canvas").getContext("webgl2")) {
			throw new NoPictureError("WebGL 2 is not available");
		}
		const isPlain = drawnBySoftware();
		LOOK.grade();
		installTear();
		const renderer = new THREE.WebGLRenderer({
			antialias: !isPlain,
			powerPreference: "high-performance",
			// from one place into the next: who is not to be covered leaves a mark
			stencil: true,
		});
		LOOK.renderer(renderer);
		// asking after each shader holds up the page until the card has it
		renderer.debug.checkShaderErrors = import.meta.env.DEV;
		// asked now, while the card has nothing to do: later the answer would have
		// to wait behind the shaders
		renderer.capabilities.getMaxAnisotropy();

		const { place } = brain.view();
		const early = new Early({ first: place });
		const { country } = early;
		const frame = { size: opening.size };
		const quality = new Quality(
			renderer,
			country.sun,
			(crowding) => {
				country.crowding = crowding;
			},
			() => frame.size(),
		);
		quality.set(isPlain ? "low" : "high");
		// Whoever is met first walks in once the first picture is there.
		const rested = Promise.withResolvers<void>();
		holdBack(rested.promise);
		beginWith(rider);
		const theRider = want(`me ${rider}`);
		for (const other of asked) void want(`me ${other}`);
		await Promise.all([
			timed("shaders", early.ready(renderer)),
			theRider,
			want("end"),
			want(`place ${place}`),
		]);
		void load(brain.company);

		const start = performance.now();
		const stage = new Stage({ calm, early, first: place });
		const world = new World(
			renderer,
			stage,
			quality,
			early,
			frame,
			calm,
			isPlain,
			rider,
		);
		world.fit();
		stage.start(brain);
		if (!isPlain) await quality.choose(() => world.draw());
		stage.start(brain);
		world.draw();
		await drawnBy(renderer);
		performance.measure("first picture", { start });
		world.coming = world.finish(rested.resolve);
		return world;
	}

	/** What a player wants of the picture. */
	setOptions(options: Options) {
		const wanted = options.picture.quality;
		if (wanted !== this.wanted) {
			if (this.wanted === "auto") this.measured = this.quality.level;
			this.wanted = wanted;
			this.quality.set(wanted === "auto" ? this.measured : LEVELS[wanted]);
		}
		this.isCalm = isCalmIn(options);
		this.stage.options(options);
	}

	/** Counts a frame, and draws more simply when they take too long, unless a
	 * player has said how it is to be. */
	paced(milliseconds: number) {
		if (this.wanted === "auto") this.quality.frame(milliseconds);
	}

	/** Moves the picture into the page, sized for wherever it is now. */
	enter(host: HTMLElement, size: Opening["size"]) {
		this.frame.size = size;
		host.prepend(this.canvas);
		this.fit();
	}

	/** For good, when another is made in its place. */
	close() {
		this.canvas.remove();
		this.renderer.dispose();
		this.renderer.forceContextLoss();
	}

	/** Puts somebody else on the road, once they are here. */
	async ride(id: string) {
		if (id === this.rider) return;
		await want(`me ${id}`, true);
		this.rider = id;
		this.stage.become_(makeRider(id));
	}

	/** The first question, in the picture. `say` is told what to write under it.
	 * On a stepped clock everybody stands there at once. */
	ask(names: Names, say: (title: string, text: string) => void): Choose {
		const { renderer, stage, isCalm } = this;
		return new Choose(stage, names, say, isCalm, (object) =>
			send(renderer, stage.scene, stage.camera, [object]),
		);
	}

	/** Whoever was chosen has gone over to the road by himself. */
	chosen(id: string) {
		this.rider = id;
	}

	/** The browser took the graphics memory and gave back an empty one. */
	async restore() {
		await this.warm();
	}

	fit() {
		const [width, height] = this.frame.size();
		if (!width || !height) return;
		const { stage, quality } = this;
		stage.tall = height;
		stage.camera.aspect = width / height;
		stage.camera.updateProjectionMatrix();
		quality.set(quality.level);
	}

	draw() {
		this.renderer.render(this.stage.scene, this.stage.camera);
		this.drawn = this.renderer.info.render.frame;
	}

	/** Draws again if something else has been drawn since. Whoever is still
	 * being sent to the card is drawn once where nobody sees it, and the browser
	 * then forgets the picture that was there. */
	mend() {
		if (this.renderer.info.render.frame !== this.drawn) this.draw();
	}

	/** Has somebody made and sent to the card, a little in each frame. */
	invite(nouns: readonly string[]) {
		if (this.isHeld) return;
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
		await put([...lanesReady(), ...waysReady(), stage.passage.mesh]);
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
		this.isHeld = true;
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
