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
	private cast = false;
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
		/* somebody else has a say in it now */
		if (l !== this.level) {
			this.was = null;
			this.well = 0;
		}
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
		/*
		 * once anything has been drawn with shadows it stays so, and on the low
		 * level they are only empty and never drawn: without them everything lit
		 * would need another shader, three seconds of them
		 */
		if (q.shadow) {
			this.cast = true;
		}
		s.castShadow = this.cast;
		s.shadow.autoUpdate = q.shadow > 0;
		s.shadow.intensity = q.shadow ? 1 : 0;
		this.frames.length = 0;
		this.onChange(l);
	}
	/**
	 * What a frame costs, asked of the card while the picture is there already, a
	 * few in a row: after each by itself it dozes off and says two to three times
	 * as much. Before the first picture it was asked for a third of a second, on
	 * a computer that was busy opening the page, and a quick one got the low
	 * level for good. So everybody begins high. `step`: somebody whose card is
	 * far too slow doesn't have to wait until enough frames have come late.
	 */
	async judge(draw: () => void, done: () => Promise<unknown>, step = true) {
		let best = Infinity;
		for (let k = 0; k < 3; k++) {
			await new Promise((f) => setTimeout(f, 120));
			await done();
			const a = performance.now();
			for (let i = 0; i < 4; i++) {
				draw();
			}
			await done();
			best = Math.min(best, (performance.now() - a) / 4);
		}
		this.frameCost = best;
		if (step && this.level === "high" && best > this.budget * 1.3) {
			this.down(best > this.budget * 2.6 ? "low" : "middle");
		}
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
	 * Milliseconds since the first frame, how it was drawn before the start made
	 * it go down, and how many good seconds there have been since.
	 */
	private age = 0;
	private was: [Level, number] | null = null;
	private well = 0;
	private down(l: Level, fine = 0) {
		const was: [Level, number] | null =
			this.was ?? (this.age < 15000 ? [this.level, this.fine] : null);
		this.set(l, fine);
		this.was = was;
	}
	/**
	 * During play: a step down when a second had too many frames that came late.
	 * First only the resolution, 1.75 to 1.6 to 1.5; then shadows and how much
	 * stands about. It goes by missed frames, because the time between frames
	 * says nothing else. It goes back up once, when it went down in the first
	 * seconds, while the page was still opening, and all has been well for a
	 * while since; if that was wrong it goes down again and stays.
	 */
	frame(ms: number) {
		this.age += ms;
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
		if (late < 3 && this.was) {
			if (++this.well >= 5) {
				const { was } = this;
				this.age = Infinity;
				this.set(...was);
				this.was = null;
			}
			return;
		}
		this.well = 0;
		if (late < 9) {
			return;
		}
		if (this.level === "high") {
			for (let k = this.fine + 1; k < FINE.length; k++) {
				if (FINE[k] < Math.min(devicePixelRatio, FINE[this.fine]) - 0.05) {
					this.down("high", k);
					return;
				}
			}
		}
		const i = ORDER.indexOf(this.level);
		if (i < 2) {
			this.down(ORDER[i + 1]);
		}
	}
}
