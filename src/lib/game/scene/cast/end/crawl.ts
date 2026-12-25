import type * as THREE from "three";
import { clamp01, smoothstep } from "../easing";
import { type Arm, evenly, NOWHERE, PALM } from "./arm";

/** Where the road is at `s`, written into `out`, in the space the root stands in. Gives its heading: radians, 0 along +x, about y. */
export type Along = (s: number, out: THREE.Vector3) => number;

export interface CrawlStep {
	dt: number;
	along: Along;
	/** How far along the road it has got, in steps. */
	beat: number;
	/** How long one step is. */
	stride: number;
	/** One unit of its file in the world. */
	unit: number;
	/** 0 far, 1 at your heels: it lifts its hands higher. */
	near: number;
	letterAt(s: number): number;
	slam(s: number, at: THREE.Vector3): void;
}

/** Where a hand lands for a step: on a letter, a little to its own side of the road. */
function aim(arm: Arm, { along, stride, unit, letterAt }: CrawlStep) {
	const letter = letterAt(arm.step * stride);
	arm.yaw = along(letter - PALM * unit, arm.to);
	arm.to.x += Math.sin(arm.yaw) * arm.side * 0.2 * unit;
	arm.to.z += Math.cos(arm.yaw) * arm.side * 0.2 * unit;
}

/**
 * Hand over hand: an even step along the road, each hand taking every other one. All of it is worked out from how far it has got, so a
 * hand never slips.
 */
export function crawl(arms: Arm[], step: CrawlStep) {
	const { beat, dt, stride, unit, near } = step;
	const whole = Math.floor(beat);
	for (const arm of arms) {
		const odd = arm.side > 0 ? 0 : 1;
		const last = whole - ((((whole - odd) % 2) + 2) % 2);
		const next = last + 2;
		const isInAir = beat > next - 1 + 0.12;
		const now = isInAir ? next : last;
		if (arm.step !== now) {
			const isFirst = arm.step === NOWHERE;
			arm.step = now;
			if (isFirst) {
				aim(arm, step);
				arm.from.copy(arm.to);
			} else {
				arm.from.copy(arm.at);
				aim(arm, step);
			}
			arm.progress = isInAir || !isFirst ? 0 : 1;
		}

		const was = arm.progress;
		arm.progress = isInAir
			? Math.max(was, smoothstep(0.12, 1, clamp01(beat - (next - 1))))
			: Math.min(1, was + dt * 5);
		if (was < 1 && arm.progress >= 0.999) {
			arm.progress = 1;
			step.slam(step.letterAt(arm.step * stride), arm.to);
		}

		const { progress } = arm;
		const lift = Math.sin(Math.PI * Math.min(1, progress));
		arm.at.lerpVectors(arm.from, arm.to, evenly(progress));
		arm.at.y += lift * (0.75 + 0.35 * near) * unit;
		arm.curl =
			progress < 1
				? 0.75 * (1 - progress) * lift - 0.35 * progress * lift
				: 0.34 * clamp01((beat - now) / 0.5);
		arm.roll = progress < 1 ? 0.9 * lift * (1 - progress * 0.4) : 0;
		arm.hold = 1;
	}
}
