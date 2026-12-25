/** A ride, as the stage wants to see it, with what the page asks of it too. */
import type { Setup } from "../made/rules/ride";
import type { News, Piece, View } from "../made/stage/brain";
import { Real } from "../made/stage/real";

export class RideBrain extends Real {
	/** `stays` keeps the picture in one country, whatever the ride says, so that
	 * a country can be looked at by itself. */
	constructor(
		setup: Setup,
		readonly stays?: string,
	) {
		super(setup);
	}

	view(): View {
		const view = super.view();
		return this.stays ? { ...view, place: this.stays, law: undefined } : view;
	}

	road(): Piece[] {
		const pieces = super.road();
		if (this.stays) for (const piece of pieces) piece.place = undefined;
		return pieces;
	}

	key(letter: string): News[] {
		return this.withoutBorders(super.key(letter));
	}

	tick(seconds: number): News[] {
		return this.withoutBorders(super.tick(seconds));
	}

	private withoutBorders(news: News[]): News[] {
		return this.stays ? news.filter(({ kind }) => kind !== "place") : news;
	}

	/** It has got away, and the last word is still being typed. */
	get finishing(): boolean {
		const { over, lines, cur } = this.ride.s;
		return over === "won" && lines[cur].scene !== "again";
	}

	/** What is written on the road from the next letter to the next choice. */
	get textAhead(): string {
		const { stage, lines, cur, i, j, opt } = this.ride.s;
		if (stage === "text") {
			const { link, result, setup } = lines[cur];
			return [link, result, setup].filter(Boolean).join(" ").slice(i);
		}
		if (stage === "word") return opt?.text.slice(j) ?? "";
		return stage === "space" || stage === "joint" ? " " : "";
	}

	/** The words on offer, or nothing where this is not a choice. */
	get options(): string[] {
		const { stage, opts } = this.ride.s;
		const isChoice = stage === "gap" || stage === "branch";
		return isChoice ? opts.map(({ text }) => text) : [];
	}

	/** Everybody on the road now, or already in its words. */
	get company(): string[] {
		const { ahead, behind, under, mail, coming } = this.ride.view();
		const standing = [...ahead, ...behind, under, mail];
		return [...standing.flatMap((one) => (one ? [one.noun] : [])), ...coming];
	}
}
