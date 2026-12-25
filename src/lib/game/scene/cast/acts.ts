import type { Act } from "../../contract";
import { clamp01 } from "./easing";

/** How long each act takes, in seconds. */
const ACT_SECONDS: Record<Act, number> = {
	arrive: 0.75,
	notice: 1.35,
	become: 0.7,
	met: 1,
	strain: 1.5,
	eat: 1.55,
	wake: 0.95,
	leave: 0.8,
	shatter: 1.3,
	burnUp: 1.7,
	melt: 1.5,
	cheer: 1.55,
};

/** The clip an act plays. Some borrow one from another act, and `shatter` has none. */
const ACT_CLIP: Partial<Record<Act, string>> = {
	arrive: "become",
	notice: "notice",
	become: "become",
	met: "met",
	strain: "strain",
	eat: "eat",
	wake: "wake",
	leave: "leave",
	burnUp: "strain",
	melt: "strain",
	cheer: "cheer",
};

/** After one of these it is gone, until it arrives again. */
const LAST_ACTS: Act[] = ["leave", "shatter", "burnUp", "melt"];

/** Which act a body is in the middle of, if any. */
export class Acting {
	current: Act | null = null;
	/** Seconds since it began. */
	time = 0;
	/** It has done the last thing it does, or is doing it. */
	isLeaving = false;

	/** False if it cannot: what has left does nothing more until it arrives. */
	begin(what: Act): boolean {
		if (this.isLeaving && what !== "arrive") {
			return false;
		}
		if (what === "strain" && this.current === "strain") {
			// already at it: go on from the middle, and do not dig in again
			this.time = Math.min(this.time, 0.45);
		} else {
			this.current = what;
			this.time = 0;
		}
		this.isLeaving = LAST_ACTS.includes(what);
		return true;
	}

	pass(seconds: number) {
		if (this.current) {
			this.time += seconds;
			if (this.time > ACT_SECONDS[this.current]) {
				this.current = null;
			}
		}
	}

	get isGone() {
		return this.isLeaving && !this.current;
	}

	/** Seconds into an act, or -1 when it is not happening. */
	secondsInto(what: Act) {
		return this.current === what ? this.time : -1;
	}

	/** The clip it plays, and how far into it, as a share. */
	get clip() {
		const name = this.current && ACT_CLIP[this.current];
		return this.current && name
			? { name, share: this.time / ACT_SECONDS[this.current] }
			: null;
	}

	/** The same as a share of it, 0 to 1, or -1. */
	shareOf(what: Act) {
		return this.current === what ? clamp01(this.time / ACT_SECONDS[what]) : -1;
	}
}
