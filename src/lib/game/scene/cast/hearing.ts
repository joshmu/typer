import type { State } from "../../contract";
import { sizeOf } from "./size";
import { type Weights, weigh } from "./weights";

/** What there is to see of a word when it lands. */
interface Heard {
	/** Some number moved. */
	isChanged: boolean;
	/** It was asleep and is not any more. */
	isWoken: boolean;
	/** The word was about a number that could not move. */
	isAgain: boolean;
	/** Its size may have changed without its state changing, so roads worked out before are wrong. */
	isReshaped: boolean;
}

/** What a body has been told, and what that means for how it looks. */
export class Hearing {
	state: State;
	target: Weights;
	/** Numbers that are already as far as they can go and were said again: it goes a little further anyway, until they change. */
	private readonly over: Partial<Record<keyof State, number>> = {};
	/** Wet things freeze as hard as iron, and the rules write that down as iron. It is not: it is the same thing in a block of ice. */
	private isBlock = false;

	constructor(private readonly natural: State) {
		this.state = { ...natural };
		this.target = weigh(this.state, natural);
	}

	/** `said`: the number a word was just said about, if one was. */
	hear(state: State, said?: keyof State): Heard {
		const before = this.state;
		let isReshaped = false;
		for (const axis of Object.keys(this.over) as (keyof State)[]) {
			if (state[axis] !== before[axis]) {
				delete this.over[axis];
				isReshaped = true;
			}
		}
		const isAgain = said !== undefined && state[said] === before[said];
		if (isAgain) {
			this.over[said] = 1;
			isReshaped = true;
		}
		this.state = { ...state };
		this.isBlock =
			state.heat <= -2 &&
			(this.isBlock || (before.body < 1 && before.water > 0));
		this.target = weigh(this.asSeen(state), this.natural);
		if (this.over.water && state.water > 0) {
			this.target.wet2 = 1;
		}
		if (this.over.heart && state.heart < 0) {
			this.target.hungry2 = 1.5;
		}
		const axes = Object.keys(state) as (keyof State)[];
		return {
			isChanged: axes.some((axis) => state[axis] !== before[axis]),
			isWoken: before.noise < 0 && state.noise >= 0,
			isAgain,
			isReshaped,
		};
	}

	/** The state as the eye takes it: solid ice stays what it was inside. */
	asSeen(state: State): State {
		const { natural } = this;
		const isIce =
			state.heat <= -2 &&
			state.body === 1 &&
			natural.body < 1 &&
			(this.isBlock || natural.water > 0);
		return isIce ? { ...state, body: Math.min(0, natural.body) } : state;
	}

	/** How big it is drawn in this state, against size 0. `fit` is a share of that. */
	sizeIn(state: State, fit: number) {
		const more = this.over.size && state.size === this.state.size ? 1 : 0;
		return (
			fit *
			sizeOf(state.size) *
			(state.size > 0 ? 1 + 0.2 * more : 1 - 0.32 * more) *
			(this.over.heart && state.heart < 0 ? 1.18 : 1)
		);
	}

	/** Whoever asks it for its state while `work` goes on is given this one. */
	pretend(state: State, work: () => void) {
		const told = this.state;
		this.state = state;
		work();
		this.state = told;
	}
}
