import { clamp } from "../util";
import { smoothstep } from "./easing";
import { frozenness, type Weights } from "./weights";

/** How often iron ticks, in ticks a second. */
const TICKS = 1.9;

/** Time runs differently for different bodies: big things live slowly, iron ticks, and ice and paper stop. */
export class BodyClock {
	/** Seconds in the world. */
	world: number;
	/** Seconds as the body lives them. */
	own = 0;
	/** How far it is out of time: 1 in ice and as paper. */
	stillness = 0;
	private slow: number;

	constructor(start: number) {
		this.world = start;
		this.slow = start;
	}

	get isStill() {
		return this.stillness > 0.5;
	}

	pass(dt: number, weights: Weights, size: number) {
		const { burn, iron, paper } = weights;
		this.stillness = Math.max(frozenness(weights), paper * (1 - burn));
		this.slow +=
			(dt / Math.max(0.55, size ** 0.55)) *
			(1 + 0.5 * burn - 0.45 * iron) *
			(1 - this.stillness);
		const beats = this.slow * TICKS;
		const ticking =
			Math.floor(beats) / TICKS + smoothstep(0, 0.45, beats % 1) / TICKS;
		this.own = this.slow + (ticking - this.slow) * iron;
	}
}

/** Squashed below 0 and stretched above it, on a spring that is stiffer for hard things. */
export class Squash {
	value = 0;
	private speed = 0;

	push(speed: number) {
		this.speed -= speed;
	}

	rest() {
		this.value = 0;
		this.speed = 0;
	}

	pass(dt: number, weights: Weights) {
		const { iron, paper } = weights;
		const ice = frozenness(weights);
		const stiffness = 170 + iron * 500 + ice * 600;
		const loss = 11 - paper * 5 + iron * 8 + ice * 20;
		// in short steps, or one slow frame would throw it off its spring
		const steps = Math.max(1, Math.ceil(dt / 0.008));
		for (let i = 0; i < steps; i++) {
			this.speed +=
				((-this.value * stiffness - this.speed * loss) * dt) / steps;
			this.value = clamp(this.value + (this.speed * dt) / steps, -0.35, 0.35);
		}
	}
}
