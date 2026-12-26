/**
 * How the letters that matter look in the picture. Nothing is guessed from
 * boxes: every letter is painted in a colour of its own, and the pixels where
 * it should be are read back.
 */
import * as THREE from "three";
import { type Stage, X_HEIGHT } from "../made/stage/stage";
import type { LetterSeen } from "./contract";

export type Reading = ReturnType<Stage["reading"]>["next"][number];

/** Nearer than this to the edge is off the picture. */
const MARGIN = 6;
/** Where on a letter to look, as shares of its width and in world units up. */
const ACROSS = [-0.2, 0, 0.2];
const UP = [-0.2, 0, 0.2];
/** Shares of 255 a colour may be off by. Red counts letters, green rows. */
const RED_SLACK = 4;
const GREEN_SLACK = 2;
/** One flake of snow is not a thing in the way. */
const MOSTLY = 0.4;

export class LettersSeen {
	private target = new THREE.WebGLRenderTarget(1, 1, {
		stencilBuffer: true,
	});
	private pixels = new Uint8Array(4);
	private readonly scratch = new THREE.Vector3();

	constructor(
		private readonly stage: Stage,
		private readonly renderer: THREE.WebGLRenderer,
	) {}

	/** Paints the picture for reading. Call it before `see`. */
	paint() {
		const { stage, renderer, target } = this;
		if (target.width !== innerWidth || target.height !== innerHeight) {
			target.setSize(innerWidth, innerHeight);
			this.pixels = new Uint8Array(innerWidth * innerHeight * 4);
		}
		// Light and dust in the air are not things in the way. What they take from
		// a letter is contrast, and that is measured in the real picture.
		const air = [stage.lamp.sheets, stage.dust, stage.country.halos];
		const shown = air.map(({ mesh }) => mesh.visible);
		const probe = stage.road.uniforms.uProbe;
		for (const { mesh } of air) mesh.visible = false;
		probe.value = 1;
		renderer.setRenderTarget(target);
		renderer.render(stage.scene, stage.camera);
		const { width, height } = target;
		renderer.readRenderTargetPixels(target, 0, 0, width, height, this.pixels);
		renderer.setRenderTarget(null);
		probe.value = 0;
		air.forEach(({ mesh }, i) => {
			mesh.visible = shown[i];
		});
	}

	see(letter: Reading): LetterSeen {
		const bottom = this.onScreen(letter, 0, -X_HEIGHT / 2);
		const top = this.onScreen(letter, 0, X_HEIGHT / 2);
		const x = (bottom.x + top.x) / 2;
		const y = (bottom.y + top.y) / 2;
		const isIn = (at: number, size: number) =>
			at > MARGIN && at < size - MARGIN;
		return {
			id: letter.id,
			letter: letter.ch,
			px: Math.hypot(top.x - bottom.x, top.y - bottom.y),
			x,
			y,
			onScreen: isIn(x, innerWidth) && isIn(y, innerHeight),
			covered: this.isCovered(letter),
		};
	}

	/** The plate that is lit when a space has to be typed: in the middle of its
	 * block, and as high up as a letter would be. */
	space(): { x: number; y: number; px: number } | null {
		const { stage } = this;
		const next = stage.path[stage.pos];
		if (next?.ch !== " ") return null;
		const mid = stage.face(next);
		mid.y += next.plank.y;
		const middle = mid.clone().project(stage.camera);
		const top = mid.clone();
		top.y += X_HEIGHT;
		top.project(stage.camera);
		return {
			x: (middle.x * 0.5 + 0.5) * innerWidth,
			y: (0.5 - middle.y * 0.5) * innerHeight,
			px: ((top.y - middle.y) * innerHeight) / 2,
		};
	}

	/** A place on the face of a letter, in CSS pixels. */
	private onScreen({ mid, along, up }: Reading, across: number, high: number) {
		const point = this.scratch
			.copy(mid)
			.addScaledVector(along, across)
			.addScaledVector(up, high)
			.project(this.stage.camera);
		return {
			x: (point.x * 0.5 + 0.5) * innerWidth,
			y: (0.5 - point.y * 0.5) * innerHeight,
		};
	}

	private isCovered(letter: Reading): boolean {
		// the colour that the road's shader gives this row, see `vId` in blocks.ts
		const row = this.stage.road.rowOf(letter.id);
		const red = Math.round(((row % 16) / 16 + 0.03) * 255);
		const green = Math.round((Math.floor(row / 16) / 64 + 0.008) * 255);
		let looked = 0;
		let hidden = 0;
		for (const share of ACROSS) {
			for (const high of UP) {
				const { x, y } = this.onScreen(letter, share * letter.w, high);
				const column = Math.round(x);
				const line = Math.round(innerHeight - y);
				if (column < 0 || line < 0) continue;
				if (column >= innerWidth || line >= innerHeight) continue;
				looked++;
				const at = (line * innerWidth + column) * 4;
				const isIts =
					Math.abs(this.pixels[at] - red) <= RED_SLACK &&
					Math.abs(this.pixels[at + 1] - green) <= GREEN_SLACK;
				if (!isIts) hidden++;
			}
		}
		return looked > 0 && hidden / looked > MOSTLY;
	}
}
