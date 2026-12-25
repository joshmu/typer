// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Smoothness: build every shader and upload every buffer before play, and pick
 * a quality level from measured frames.
 */
import * as THREE from "three";
import type { Sun } from "./light";

export type Level = "high" | "middle" | "low";
export const LEVELS: Record<
	Level,
	{
		dpr: number;
		shadow: number;
		/** Draw shadows every n frames. */
		every: number;
		crowd: number;
	}
> = {
	high: { dpr: 1.75, shadow: 2048, every: 1, crowd: 1 },
	middle: { dpr: 1.35, shadow: 1024, every: 1, crowd: 0.7 },
	low: { dpr: 0.85, shadow: 0, every: 0, crowd: 0.35 },
};
/**
 * What the high level gives up first, before anything is taken out of the
 * picture: how finely it is drawn. Nobody sees one of these steps happen.
 */
const FINE = [
	/* not 2: next to it hardly to be told apart, and a sixth dearer */ 1.75, 1.6,
	1.5,
];
const ORDER: Level[] = ["high", "middle", "low"];

/**
 * True when there is no graphics card behind WebGL. Ask before making the
 * renderer: edge smoothing cannot be turned off later, and without a card it
 * doubles the cost of a frame. The letters do not need it, because their edges
 * are smoothed in the shader.
 */
export function drawnBySoftware(): boolean {
	const gl = document.createElement("canvas").getContext("webgl2");
	if (!gl) {
		return true;
	}
	const e = gl.getExtension("WEBGL_debug_renderer_info");
	const name = String(
		gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
	);
	gl.getExtension("WEBGL_lose_context")?.loseContext();
	return /swiftshader|llvmpipe|software|basic render/i.test(name);
}
/** Wait until the graphics card has really finished, not just been told. */
export function waitForGpu(r: THREE.WebGLRenderer, px = new Uint8Array(4)) {
	const gl = r.getContext();
	gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
}

/**
 * Compile the scene's materials off the main thread, then draw it once for
 * real. The drawing matters: three compiles shadow shaders only when a shadow
 * is first drawn (`WebGLRenderer.compile` in r188 never looks at
 * `customDepthMaterial`), and buffers go up on first use.
 */
export async function warm(
	r: THREE.WebGLRenderer,
	scene: THREE.Scene,
	camera: THREE.Camera,
	all?: (on: boolean) => void,
) {
	all?.(true);
	await r.compileAsync(scene, camera);
	r.render(scene, camera);
	waitForGpu(r);
	all?.(false);
	r.render(scene, camera);
	waitForGpu(r);
}

export class Quality {
	level: Level = "high";
	private frames: number[] = [];
	/** Which of `FINE`. */
	fine = 0;
	private rest = 0;
	private frameCost = 0;
	onChange: (l: Level) => void = () => {};
	constructor(
		private r: THREE.WebGLRenderer,
		private sun: Sun,
		private crowd: (k: number) => void,
		private size: () => [number, number],
		readonly budget = 1000 / 60,
	) {}
	set(l: Level, fine = 0) {
		const q = LEVELS[l];
		this.level = l;
		this.fine = fine;
		this.rest = 20;
		this.r.setPixelRatio(
			Math.min(devicePixelRatio, l === "high" ? FINE[fine] : q.dpr),
		);
		this.r.setSize(...this.size(), false);
		this.crowd(q.crowd);
		const s = this.sun.light;
		if (q.shadow) {
			s.shadow.mapSize.set(q.shadow, q.shadow);
		}
		s.castShadow = q.shadow > 0;
		this.frames.length = 0;
		this.onChange(l);
	}
	/**
	 * Before play: draw the fullest scene at each level, waiting for the card,
	 * and keep the best one that fits in 60% of a frame.
	 */
	async choose(draw: () => void, n = 8): Promise<Record<string, number>> {
		const seen: Record<string, number> = {};
		for (const l of ORDER) {
			this.set(l);
			draw();
			waitForGpu(this.r);
			const t: number[] = [];
			for (let i = 0; i < n; i++) {
				const a = performance.now();
				draw();
				waitForGpu(this.r);
				t.push(performance.now() - a);
			}
			t.sort((a, b) => a - b);
			seen[l] = +t[Math.floor(n * 0.75)].toFixed(2);
			this.frameCost = seen[l];
			if (seen[l] < this.budget * 0.6) {
				break;
			}
			await new Promise((f) => setTimeout(f));
		}
		return seen;
	}
	/**
	 * True when a frame is cheap enough to draw one more the moment a key goes
	 * down, instead of waiting for the next screen refresh. It brings the letter
	 * up to a frame sooner.
	 */
	get eager() {
		return this.frameCost > 0 && this.frameCost < this.budget * 0.42;
	}
	/**
	 * During play: a step down when a second had too many frames that came late.
	 * First only the resolution, 1.75 to 1.6 to 1.5; then shadows and how much
	 * stands about. It goes by missed frames, because the time between frames
	 * says nothing else. It never steps back up by itself, so the picture does
	 * not flicker between levels.
	 */
	frame(ms: number) {
		if (ms > 250) {
			return;
		}
		/* the frames after a step are its own doing */
		if (this.rest > 0) {
			this.rest--;
			return;
		}
		this.frames.push(ms);
		if (this.frames.length < 60) {
			return;
		}
		let late = 0;
		for (const f of this.frames) {
			if (f > this.budget * 1.4) {
				late++;
			}
		}
		this.frames.length = 0;
		if (late < 9) {
			return;
		}
		if (this.level === "high") {
			for (let k = this.fine + 1; k < FINE.length; k++) {
				if (FINE[k] < Math.min(devicePixelRatio, FINE[this.fine]) - 0.05) {
					this.set("high", k);
					return;
				}
			}
		}
		const i = ORDER.indexOf(this.level);
		if (i < 2) {
			this.set(ORDER[i + 1]);
		}
	}
}
