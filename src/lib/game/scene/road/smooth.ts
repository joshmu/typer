/** Smoothness: find out what draws the picture, and pick a quality level from measured frames. */
import type * as THREE from "three";
import type { Sun } from "./light";

export type Level = "high" | "middle" | "low";

interface Settings {
	/** The most pixels to draw per CSS pixel. */
	pixelRatio: number;
	/** Width of the shadow map, 0 for no shadows. */
	shadow: number;
	/** Share of the small, numerous props to draw. */
	crowd: number;
}

const LEVELS: Record<Level, Settings> = {
	high: { pixelRatio: 2, shadow: 2048, crowd: 1 },
	middle: { pixelRatio: 1.35, shadow: 1024, crowd: 0.7 },
	low: { pixelRatio: 0.85, shadow: 0, crowd: 0.35 },
};

/** Best first. */
const ORDER: Level[] = ["high", "middle", "low"];

/** Share of a frame that drawing may take for a level to be good enough before play. The rest is for the game. */
const COMFORTABLE = 0.6;
/** Share of a frame that leaves room to draw a second one in it. */
const CHEAP = 0.42;
/** Frames looked at together during play, about two seconds of them. */
const WINDOW = 120;
/** The frame, counted from the fastest of the window, that has to be slow before the level drops: a quarter of them must be. */
const JUDGED = 90;
const TOO_SLOW = 1.35;
/** Longer gaps than this, in milliseconds, are a hidden tab or a stall, not a slow picture. */
const STALL = 250;

/** True when there is no graphics card behind WebGL. Ask before making the renderer: edge smoothing cannot be turned off later, and without
 * a card it doubles the cost of a frame. The letters do not need it, because their edges are smoothed in the shader. */
export function drawnBySoftware(): boolean {
	const gl = document.createElement("canvas").getContext("webgl2");
	if (!gl) {
		return true;
	}
	const info = gl.getExtension("WEBGL_debug_renderer_info");
	const name = String(
		gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
	);
	gl.getExtension("WEBGL_lose_context")?.loseContext();
	return /swiftshader|llvmpipe|software|basic render/i.test(name);
}

/** Wait until the graphics card has really finished, not just been told. Reading a pixel back is the only call that waits. */
export function waitForGpu(
	renderer: THREE.WebGLRenderer,
	pixel = new Uint8Array(4),
) {
	const gl = renderer.getContext();
	gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
}

/** `crowd` is told what share of the small props to draw, `size` gives the canvas in CSS pixels, `budget` is one frame in milliseconds. */
export class Quality {
	level: Level = "high";
	private frames: number[] = [];
	private frameCost = 0;

	constructor(
		private renderer: THREE.WebGLRenderer,
		private sun: Sun,
		private crowd: (share: number) => void,
		private size: () => [number, number],
		readonly budget = 1000 / 60,
	) {}

	set(level: Level) {
		const settings = LEVELS[level];
		this.level = level;
		this.renderer.setPixelRatio(
			Math.min(devicePixelRatio, settings.pixelRatio),
		);
		this.renderer.setSize(...this.size(), false);
		this.crowd(settings.crowd);
		const { light } = this.sun;
		if (settings.shadow) {
			light.shadow.mapSize.set(settings.shadow, settings.shadow);
		}
		light.castShadow = settings.shadow > 0;
		this.frames.length = 0;
	}

	/** Before play: draw the fullest scene at each level, waiting for the card, and keep the best level that is comfortable.
	 * Returns the milliseconds a frame took at each level it tried. */
	async choose(draw: () => void, count = 8): Promise<Record<string, number>> {
		const costs: Record<string, number> = {};
		for (const level of ORDER) {
			this.set(level);
			// The first frame at a new size also makes buffers, so it is not counted.
			this.time(draw);
			const times = Array.from({ length: count }, () => this.time(draw));
			times.sort((a, b) => a - b);
			costs[level] = +times[Math.floor(count * 0.75)].toFixed(2);
			this.frameCost = costs[level];
			if (costs[level] < this.budget * COMFORTABLE) {
				break;
			}
			// Let the page breathe between levels.
			await new Promise((done) => setTimeout(done));
		}
		return costs;
	}

	/** Milliseconds until a frame is really finished. */
	private time(draw: () => void) {
		const start = performance.now();
		draw();
		waitForGpu(this.renderer);
		return performance.now() - start;
	}

	/** True when a frame is cheap enough to draw one more the moment a key goes down, instead of waiting for the next screen refresh.
	 * It brings the letter up to a frame sooner. */
	get eager() {
		return this.frameCost > 0 && this.frameCost < this.budget * CHEAP;
	}

	/** During play: step down after two bad seconds. It never steps back up by itself, so the picture does not flicker between levels. */
	frame(ms: number) {
		if (ms > STALL) {
			return;
		}
		this.frames.push(ms);
		if (this.frames.length < WINDOW) {
			return;
		}
		const sorted = this.frames.sort((a, b) => a - b);
		const slow = sorted[JUDGED] > this.budget * TOO_SLOW;
		this.frames.length = 0;
		const next = ORDER[ORDER.indexOf(this.level) + 1];
		if (slow && next) {
			this.set(next);
		}
	}
}
