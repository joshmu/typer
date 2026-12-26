/**
 * The picture: one renderer, one stage, and how finely they are drawn. Opening
 * it is a race between two things that take long and don't need each other:
 * shaders, which the graphics card compiles, and shapes, which workers make.
 */
import * as THREE from "three";
import type { Options } from "@/lib/game-options";
import { within } from "@/lib/utils/deadline";
import type { Names } from "../choosing/names";
import type { Happening } from "../contract";
import {
	LEVELS as DRAWS,
	drawnBySoftware,
	type Level,
	Quality,
	waitForGpu,
} from "../made/road/smooth";
import { Choose } from "../made/stage/choose";
import { Early } from "../made/stage/early";
import { LOOK } from "../made/stage/look";
import { PLACES } from "../made/stage/places";
import { done, paceBy, send } from "../made/stage/send";
import { Stage } from "../made/stage/stage";
import { lanesReady } from "../made/stage/strip";
import { clearTears, installTear, setTear } from "../made/stage/tear";
import { waysReady } from "../made/stage/ways";
import { fetchFace, hasFace } from "../road/glyphs";
import { holdBack, load, makeRider, warm } from "./cast";
import { CREATURES } from "./creatures";
import { installReach } from "./reach";
import type { RideBrain } from "./ride-brain";
import { beginWith, fetchRider, RIDERS } from "./riders";
import { want } from "./shapes/workshop";

/** Nothing here can be drawn: the browser has no WebGL 2 at all. */
export class NoPictureError extends Error {
	name = "NoPictureError";
}

/** The browser took the graphics memory away while the first picture was made. */
export class PictureLostError extends Error {
	name = "PictureLostError";
}

/** Seconds. Without its shaders a thing is drawn all the same, only later and
 * with a stop in the picture, so nobody waits longer for them than this. */
const SHADERS = 20;
/** Seconds until the first picture counts as drawn, whatever the card says.
 * Without one its shaders alone can take a minute. */
const DRAWN = 20;
const DRAWN_PLAINLY = 90;
/** So long at most the long shader waits until nothing moves. */
const STANDS_MS = 4000;
/** Seconds in which somebody can come before the ride goes on without him. */
const COMES = 15;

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

/** Below the lowest level: how finely a picture is drawn when even that takes
 * too long. Without a card it begins finer than that machine can do well, and
 * goes no lower than letters that can still be read. */
const THIN = { plain: 0.6, least: 0.4 };
/** A frame takes longer than this, and so many in a row: too long. */
const SLOW_MS = 90;
const LOOKS = 3;

/** Whether nothing but the processor draws here. Asking takes a while. */
let isPlainHere: boolean | undefined;
export function drawsPlainly(): boolean {
	isPlainHere ??= drawnBySoftware();
	return isPlainHere;
}

const isOver = (gl: WebGL2RenderingContext, fence: WebGLSync) =>
	gl.clientWaitSync(fence, 0, 0) !== gl.TIMEOUT_EXPIRED;

/** Until the card has drawn all it was given. The page can answer keys
 * meanwhile: without a graphics card this takes many seconds. */
async function drawnBy(renderer: THREE.WebGLRenderer, seconds = DRAWN) {
	const gl = renderer.getContext() as WebGL2RenderingContext;
	const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
	if (!fence) return;
	gl.flush();
	const until = performance.now() + seconds * 1000;
	do {
		await new Promise((done) => setTimeout(done, LOOK_AGAIN_MS));
	} while (!isOver(gl, fence) && performance.now() < until);
	gl.deleteSync(fence);
}

function rendererFor(isPlain: boolean): THREE.WebGLRenderer {
	try {
		return new THREE.WebGLRenderer({
			antialias: !isPlain,
			powerPreference: "high-performance",
			// from one place into the next: who is not to be covered leaves a mark
			stencil: true,
		});
	} catch (cause) {
		throw new NoPictureError("WebGL 2 gave no picture", { cause });
	}
}

/** Shaders that never say they are ready are not waited for. */
function hurry(renderer: THREE.WebGLRenderer) {
	const { compileAsync } = renderer;
	renderer.compileAsync = (what, camera, scene) =>
		within(
			SHADERS,
			compileAsync.call(renderer, what, camera, scene),
			"a shader",
		).catch((error) => {
			console.warn("Come True goes on without waiting:", error);
			return what;
		});
}

/** Fails when the graphics memory goes, until `work` is done. */
async function unlessLost<T>(canvas: HTMLCanvasElement, work: Promise<T>) {
	const lost = Promise.withResolvers<never>();
	const onLost = () => lost.reject(new PictureLostError());
	canvas.addEventListener("webglcontextlost", onLost);
	try {
		return await Promise.race([work, lost.promise]);
	} finally {
		canvas.removeEventListener("webglcontextlost", onLost);
	}
}

/** The page has asked the system already. */
const isCalmIn = ({ picture }: Options) => picture.calm === "on";

const LEVELS = { low: "low", medium: "middle", high: "high" } as const;

/** The code of everybody there is, so that a ride goes on when the connection
 * doesn't. What they are made of is only made when they are met. */
async function fetchEverybody() {
	const all = [
		...Object.values(CREATURES),
		...RIDERS.map((id) => () => fetchRider(id)),
	];
	for (const fetchOne of all) {
		// whoever is missing is asked for again when he is needed
		await fetchOne().catch(() => {});
	}
}

export class World {
	readonly canvas: HTMLCanvasElement;
	/** The next to come, once the ones before are on the card. */
	private coming: Promise<void> = Promise.resolve();
	/** The ride it was opened on, and what was told while that was laid: nobody
	 * listened yet. */
	private opened: { brain: RideBrain; told: Happening[] } | null = null;
	/** Nothing moves: nobody has typed a letter yet, or he who was chosen waits
	 * for the first one of the road. */
	private readonly still = Promise.withResolvers<void>();
	/** A script steps the ride: everybody is here, and nobody comes later. */
	private isHeld = false;
	/** How it is to be drawn, and what was best when nobody had said so. */
	private wanted: Options["picture"]["quality"] = "auto";
	private measured: Level = "high";
	/** The last thing that a player wanted. */
	private asked: Options | null = null;
	/** Pixels that the screen had to a pixel of the page when it was fitted. */
	private density = 0;
	/** Which of all that was drawn was the picture. */
	private drawn = -1;
	/** Whoever is on the road. */
	private rider: string;
	/** Who was sent for last. */
	private wantedRider: string;
	/** A frame that the card is still at, and how long the ones before took. */
	private sent: { fence: WebGLSync; at: number } | null = null;
	private took: number[] = [];

	private constructor(
		readonly renderer: THREE.WebGLRenderer,
		readonly stage: Stage,
		readonly quality: Quality,
		private readonly early: Early,
		/** How large the place is that it is shown in, and what share of the
		 * lowest level's points it is drawn with, each way. */
		private readonly frame: { size: Opening["size"]; thin: number },
		private isCalm: boolean,
		/** No graphics card behind WebGL, so everything is drawn more simply. */
		readonly isPlain: boolean,
		rider: string,
	) {
		this.canvas = renderer.domElement;
		this.rider = rider;
		this.wantedRider = rider;
	}

	static async open(opening: Opening): Promise<World> {
		if (!document.createElement("canvas").getContext("webgl2")) {
			throw new NoPictureError("WebGL 2 is not available");
		}
		const isPlain = drawsPlainly();
		LOOK.grade();
		installTear();
		installReach();
		const renderer = rendererFor(isPlain);
		hurry(renderer);
		if (isPlain) paceBy(() => drawnBy(renderer));
		LOOK.renderer(renderer);
		// asking after each shader holds up the page until the card has it
		renderer.debug.checkShaderErrors = import.meta.env.DEV;
		// asked now, while the card has nothing to do: later the answer would have
		// to wait behind the shaders
		renderer.capabilities.getMaxAnisotropy();
		const making = World.make(opening, renderer, isPlain);
		try {
			return await unlessLost(renderer.domElement, making);
		} catch (error) {
			renderer.dispose();
			throw error;
		}
	}

	private static async make(
		{ brain, rider, asked, options, size }: Opening,
		renderer: THREE.WebGLRenderer,
		isPlain: boolean,
	): Promise<World> {
		const calm = isCalmIn(options);
		const { place } = brain.view();
		const early = new Early({ first: place });
		const { country } = early;
		const frame = { size, thin: isPlain ? THIN.plain : 1 };
		const quality = new Quality(
			renderer,
			country.sun,
			(crowding) => {
				country.crowding = crowding;
			},
			() => frame.size(),
		);
		quality.onChange = (level) => {
			if (level !== "low" || frame.thin === 1) return;
			const finest = Math.min(devicePixelRatio, DRAWS.low.dpr);
			renderer.setPixelRatio(finest * frame.thin);
			renderer.setSize(...frame.size(), false);
		};
		quality.set(isPlain ? "low" : "high");
		// Whoever is met first walks in once the first picture is there.
		const rested = Promise.withResolvers<void>();
		holdBack(rested.promise);
		beginWith(rider);
		const theRider = want(`me ${rider}`);
		const shaders = early.ready(renderer);
		// Until the shaders are there every processor is at them. Whoever is typed
		// meanwhile is sent for by his name.
		const others = () => {
			// whoever doesn't come is asked for again when he is chosen
			for (const other of asked) want(`me ${other}`).catch(() => {});
		};
		shaders.then(others, others);
		await Promise.all([
			timed("shaders", shaders),
			theRider,
			want("end"),
			want(`place ${place}`),
		]);
		load(brain.company).catch(() => {});
		// Without a card nobody says when a shader is ready, and the first thing
		// that asks for an answer holds up the page until all of them are.
		if (isPlain) {
			await timed("plain shaders", drawnBy(renderer, DRAWN_PLAINLY));
		}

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
		early.leave();
		const told: Happening[] = [];
		stage.hear = (happening) => told.push(happening);
		stage.start(brain);
		world.opened = { brain, told };
		world.draw();
		await drawnBy(renderer, isPlain ? DRAWN_PLAINLY : DRAWN);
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
		this.setFace(options);
	}

	/** Other letters are fetched first, and until then the road has its own. */
	private setFace(options: Options) {
		this.asked = options;
		const { words } = options;
		if (hasFace(words.face)) return this.stage.options(options);
		this.stage.options({ ...options, words: { ...words, face: "game" } });
		fetchFace(words.face)
			.then(() => this.asked === options && this.stage.options(options))
			.catch((error) => console.warn("Come True keeps its letters:", error));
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

	/** What was told while this ride was laid, if it is the one that the world was
	 * opened on, with this rider. Laying it again would hold up the first picture
	 * by a tenth of a second. Whoever lays a ride asks, so it is given once at
	 * most and nobody gets a road that has been ridden. */
	takeLaid(brain: RideBrain, rider: string): Happening[] | null {
		const { opened } = this;
		this.opened = null;
		return opened?.brain === brain && this.rider === rider ? opened.told : null;
	}

	/** Puts somebody else on the road, once they are here. */
	async ride(id: string) {
		this.wantedRider = id;
		if (id === this.rider) return;
		try {
			await within(COMES, want(`me ${id}`, true), id);
		} catch (error) {
			// the ride is the same whoever is seen on it
			console.warn(`${id} could not come:`, error);
			return;
		}
		// somebody else was sent for meanwhile
		if (this.wantedRider !== id) return;
		this.rider = id;
		this.stage.become_(makeRider(id));
	}

	/** The first question, in the picture. `say` is told what to write under it.
	 * On a stepped clock everybody stands there at once. */
	ask(names: Names, say: (title: string, text: string) => void): Choose {
		const { renderer, stage, isCalm } = this;
		return new Choose(stage, names, say, isCalm, (object) =>
			// at once when somebody is being typed already: he is waited for
			send(renderer, stage.scene, stage.camera, [object], !!names.typed),
		);
	}

	/** Whoever was chosen has gone over to the road by himself. */
	chosen(id: string) {
		this.rider = id;
		this.wantedRider = id;
	}

	/** The browser took the graphics memory and gave back an empty one. */
	async restore() {
		if (!this.isPlain) return this.warm();
		// only what is in the picture: all of it takes minutes without a card
		this.draw();
		await drawnBy(this.renderer, DRAWN_PLAINLY);
	}

	fit() {
		const [width, height] = this.frame.size();
		if (!width || !height) return;
		const { stage, quality } = this;
		stage.tall = height;
		stage.camera.aspect = width / height;
		stage.camera.updateProjectionMatrix();
		// The canvas is emptied by this, and the page waits for the card: not for
		// nothing.
		const { canvas, renderer } = this;
		const ratio = renderer.getPixelRatio();
		const isAsBefore =
			this.density === devicePixelRatio &&
			canvas.width === Math.floor(width * ratio) &&
			canvas.height === Math.floor(height * ratio);
		this.density = devicePixelRatio;
		if (!isAsBefore) quality.set(quality.level, quality.fine);
	}

	draw() {
		this.renderer.render(this.stage.scene, this.stage.camera);
		this.drawn = this.renderer.info.render.frame;
	}

	/** Draws, unless the card is still at the frame before: on a slow computer
	 * frames would stand in line, and a key would wait behind all of them. */
	drawInTime() {
		if (!this.isPlain && this.quality.level !== "low") return this.draw();
		const gl = this.renderer.getContext() as WebGL2RenderingContext;
		if (this.sent) {
			const { fence, at } = this.sent;
			const took = performance.now() - at;
			if (!isOver(gl, fence) && took < DRAWN * 1000) return;
			gl.deleteSync(fence);
			this.sent = null;
			this.thinOut(took);
		}
		const at = performance.now();
		this.draw();
		const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
		gl.flush();
		if (fence) this.sent = { fence, at };
	}

	/** The quickest of a few counts, since one can have been held up. */
	private thinOut(milliseconds: number) {
		const { took, frame, quality } = this;
		if (took.push(milliseconds) < LOOKS) return;
		const quickest = Math.min(...took.splice(0));
		if (quickest < SLOW_MS || frame.thin <= THIN.least) return;
		const share = Math.sqrt(SLOW_MS / quickest);
		frame.thin = Math.max(THIN.least, frame.thin * share);
		quality.set(quality.level);
	}

	/** Draws again if something else has been drawn since. Whoever is still
	 * being sent to the card is drawn once where nobody sees it, and the browser
	 * then forgets the picture that was there. */
	mend() {
		if (this.renderer.info.render.frame !== this.drawn) this.draw();
	}

	/** Now is the moment for whatever stops the picture. */
	stands() {
		// not in the frame that is just being drawn
		requestAnimationFrame(() => setTimeout(this.still.resolve));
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

	/** Once everybody who was sent for until now is on the card. */
	settled(): Promise<void> {
		return this.coming;
	}

	/** Whatever the opening picture could do without, while somebody rides. */
	private async finish(rested: () => void) {
		const { renderer, stage, early } = this;
		const put = (things: THREE.Object3D[]) =>
			send(renderer, stage.scene, stage.camera, things);
		try {
			// The long shader stops the picture for half a second, so it is finished
			// while nothing moves yet, and nobody who needs it walks in before.
			const late = new Promise((next) => setTimeout(next, STANDS_MS));
			await Promise.race([this.still.promise, late]);
			await early.rest(renderer);
		} catch (error) {
			// the picture can go meanwhile, and everybody else is still wanted
			console.warn("Come True:", error);
		} finally {
			rested();
		}
		void fetchEverybody();
		// what a frame costs, now that the card has time to say it
		const judge = () =>
			this.quality.judge(
				() => this.draw(),
				() => done(renderer),
				this.wanted === "auto",
			);
		const steps: (() => Promise<unknown>)[] = [
			// without a card a dozen pictures would hold the page up for seconds
			...(this.isPlain ? [] : [judge]),
			() =>
				put([
					stage.country.root,
					stage.doors.root,
					stage.end.root,
					stage.rider.root,
				]),
			() =>
				put([
					...lanesReady(),
					...waysReady(),
					stage.passage.mesh,
					stage.red.root,
				]),
			() => warm(renderer, stage.scene, stage.camera),
			// without a card each holds up the picture for seconds, and most rides
			// see three or four of them
			...(this.isPlain ? [] : Object.keys(PLACES)).map((id) => async () => {
				await want(`place ${id}`);
				await put(stage.country.add(id));
				// the water there shows whoever has the picture a second time
				if (id === "mirror") await put([stage.framing.double.mesh]);
			}),
		];
		// what fails here is made when it is met, with a stop in the picture
		for (const step of steps) {
			await step().catch((error) => console.warn("Come True:", error));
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
		// Without a card all of it takes minutes, and there is no hurry: whatever is
		// new stops the clock too.
		if (!this.isPlain) await this.warm();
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
