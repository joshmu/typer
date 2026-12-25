/** What the stage needs from whoever is running the story. The demo's `story.ts` and the real game both speak this. */
import type { Happening, State } from "../../contract";

/** How the rider will get past something, known as soon as the word is chosen, so the ground can change before he is there. */
export interface Way {
	noun: string;
	/** What the ground does: over, for something the road has to cross without meeting it; climb, ladder, slip, slide, crack, carry, through, step, stub, swim, sink, tiptoe, pass, gone. */
	how: string;
	/** What else happens there: bite, ring, singe, tooth, share, warm. */
	with: string[];
}
/** One stretch of road. A space follows every piece and is counted in `ridden`. Pieces are only ever added at the end or dropped from the front. */
export interface Piece {
	id: string;
	/** `also` is a second answer to the same gap: rows that stand over the road just after the first word, and drop into it if one is taken. */
	kind: "road" | "choice" | "waits" | "also";
	/** For a choice, what was said, once it has been. */
	text: string;
	/** The clause stops here: the road steps down, and the next clause starts a step up. */
	ends?: boolean;
	/** Words to light, as [from, to) in `text`: the things this is about. */
	nouns?: [number, number][];
	/** Who the choice is about, or who is met here. */
	about: string[];
	/** It is behind the rider, or it is the end. */
	behind?: boolean;
	ridden: number;
	/** Letters passed over wrong. */
	missed: number[];
	options?: string[];
	/** Written by the end, in red. */
	red?: boolean;
	/** For `also`: the piece it follows, and whether it is too late to take it. */
	after?: string;
	shut?: boolean;
	/** Who comes to stand here, in road order, as they are before anything happens to them. */
	brings?: {
		noun: string;
		state: State;
		/** Only written about: it stands a long way off, and is not met here. */
		far?: boolean;
		/** The road has come round to somebody who was behind. */
		again?: boolean;
		/** I pick it up, and it goes with me until the road passes it by. */
		rides?: boolean;
	}[];
	/** Nothing that is said here stays said: the words are crossed out. */
	undone?: boolean;
	/** What sort of gap: a word, a place, an upgrade, somebody to come. */
	asks?: string;
	/** Which scene it is from, for the bosses. */
	scene?: string;
	way?: Way;
	/** The road changes country from here on. */
	place?: string;
	/** The road turns right round and goes back the way it came, about somebody who stands in the middle. */
	round?: { noun: string; state: State };
}
export interface View {
	place: string;
	/** Whose law holds, when that is not the country in the picture. */
	law?: string;
	row: { noun: string; state: State; met: boolean }[];
	end: State;
	me: State;
	/** The rider still has his hat: a life in hand. Left out, he has. */
	hat?: boolean;
	/** Letters between the rider and the end's front hand. */
	lead: number;
	/** Who is holding the end, or "". */
	held: string;
	over: "" | "won" | "lost";
	/** Keys that would be right now. */
	wants: string[];
	/** Typing speed, letters a second. */
	pace: number;
}
export interface Brain {
	road(): readonly Piece[];
	view(): View;
	key(ch: string): Happening[];
	tick(dt: number): Happening[];
}
