/**
 * A ride, as the stage wants to see it (made/stage/real.ts), with what the page
 * asks of it too: who rides it, what can turn up in it, and its last line.
 */

import { Rogue } from "../made/rogue/layer";
import type { StopKind } from "../made/rogue/types";
import { beHero } from "../made/rules/heroes";
import type { HeroId } from "../made/rules/paths";
import type { Setup } from "../made/rules/ride";
import type { News, Piece, View } from "../made/stage/brain";
import { Real } from "../made/stage/real";

/** What the rides before this one have opened: it decides what this one can
 * have in it. */
export interface Opened {
	/** How hard it is, 0 the easiest. */
	tier: number;
	/** Finds that may turn up. */
	open: string[];
	/** Stops the map may have. */
	kinds: StopKind[];
}

/** All that a ride starts from. The same setup and keys give the same ride. */
export interface RideSetup extends Setup {
	opened?: Opened;
}

/** The last gap of a ride, typed on its last page and not on the road. */
export interface LastLine {
	/** The one key wanted, while the last word of a ride that got away is
	 * finished. */
	key?: string;
	typed: string;
	next: string;
	rest: string;
	options: {
		typed: string;
		next: string;
		rest: string;
		/** Another was chosen. */
		passed: boolean;
	}[];
}

/** Whoever the rules have somebody for before anybody is chosen. */
const STRANGER: HeroId = "juno";

function rogueFor(
	{ opened, seed, saved, wpm }: RideSetup,
	hero = STRANGER,
): Rogue | null {
	if (!opened) return null;
	const rogue = new Rogue({ ...opened, hero });
	// it draws its map when it is first asked for the shape of the ride
	rogue.blocks({ run: (saved?.runs ?? 0) + 1, seed, wpm: wpm ?? 40 });
	return rogue;
}

export class RideBrain extends Real {
	declare readonly setup: RideSetup;

	/** `stays` keeps the picture in one country, whatever the ride says, so that
	 * a country can be looked at by itself. */
	constructor(
		{ hero, ...setup }: RideSetup,
		readonly stays?: string,
	) {
		super(setup, rogueFor(setup));
		if (hero) this.become(hero);
	}

	/**
	 * Somebody has been chosen, and nothing has been typed yet. The road is laid
	 * before anybody knows who will ride it, so a ride whose setup says who it is
	 * goes through here too, and is the same ride.
	 */
	become(hero: HeroId) {
		this.setup.hero = hero;
		this.ride.s.hero = beHero(hero);
		if (!this.rogue) return;
		Object.assign(this.rogue, rogueFor(this.setup, hero));
		this.rogue.clock = () => this.ride.s.time;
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

	/** The last word of a ride that got away, as far as it has been typed. */
	get lastWord(): { text: string; typed: number } | null {
		const { opt, j } = this.ride.s;
		return this.finishing && opt ? { text: opt.text, typed: j } : null;
	}

	lastLine(): LastLine {
		const { lines, cur, stage, i, j, opt } = this.ride.s;
		const line = lines[cur];
		if (line.scene !== "again") {
			const [wanted = ""] = this.wants();
			const key = wanted === " " ? "space" : wanted;
			return { key, typed: "", next: "", rest: "", options: [] };
		}
		const text = [line.link, line.result, line.setup].filter(Boolean).join(" ");
		const inText = stage === "text";
		const choosing = stage === "gap";
		const chosen = inText || choosing ? null : opt;
		return {
			...splitAt(text, inText ? i : text.length),
			options: line.gap.options.map((option) => {
				const isChosen = chosen?.text === option.text;
				const parts = splitAt(option.text, isChosen ? j : 0);
				const lit = choosing || isChosen;
				return {
					...parts,
					...(lit ? {} : { next: "", rest: option.text }),
					passed: !!chosen && !isChosen,
				};
			}),
		};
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

function splitAt(text: string, at: number) {
	return {
		typed: text.slice(0, at),
		next: text.slice(at, at + 1),
		rest: text.slice(at + 1),
	};
}
