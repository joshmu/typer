/**
 * The first question: who. A few names, and whoever types one is them. What has
 * been typed is kept here and nowhere else, from the first moments of the page.
 * The plain page and the game's own picture only show it, so neither has to
 * hand anything to the other, and no key is ever between them.
 */
import { layOut, type Spot } from "./standing";

// what made/stage/choose.ts asks this file for
export { AT, along, EYE, LEAN, lens, PIER } from "./standing";

export interface Name {
	/** What is typed. */
	id: string;
	/** As it is written when it is written properly. */
	name: string;
	/** What the rules call them. Once won, `hero:` and this are among the
	 * unlocks. */
	rule: string;
	/** What they say of themselves. */
	line: string;
	/** How they get along. */
	how: string;
	hue: number;
	/** How they are won. Without it they are there from the start. */
	won?: string;
}

export class Names {
	/** Whoever is being typed, by their place in `open`, or -1. */
	cur = -1;
	/** How many letters of that name. */
	typed = 0;
	/** When the last letter of a name went down, in milliseconds of the page. 0
	 * until then. */
	done = 0;
	/** When the last wrong key was. */
	wrong = Number.NEGATIVE_INFINITY;
	/** Told after every key. */
	readonly hear = new Set<() => void>();
	readonly open: Name[];
	readonly shut: Name[];
	/** Whoever Enter means: the one who went last time. */
	readonly usual: Name;
	private readonly at: Map<string, Spot>;

	constructor(
		readonly all: readonly Name[],
		{ unlocks = [], last }: { unlocks?: readonly string[]; last?: string } = {},
	) {
		const isOpen = ({ won, rule }: Name) =>
			!won || unlocks.includes(`hero:${rule}`);
		this.open = all.filter(isOpen);
		this.shut = all.filter((name) => !isOpen(name));
		this.usual = this.open.find(({ rule }) => rule === last) ?? this.open[0];
		this.at = layOut(all.map(({ id }) => id));
	}

	/** Where a name stands. */
	spot(id: string): Spot {
		return this.at.get(id) as Spot;
	}

	get who(): Name | null {
		return this.open[this.cur] ?? null;
	}

	/** A small letter, or "enter". True when it was taken. */
	key(key: string): boolean {
		if (this.done) return false;
		const isTaken = key === "enter" ? this.enter() : this.letter(key);
		if (!isTaken) this.wrong = performance.now();
		for (const listener of this.hear) listener();
		return isTaken;
	}

	/** Whoever is being typed, or the usual one, without the rest of the name. */
	private enter(): true {
		if (this.cur < 0) this.cur = this.open.indexOf(this.usual);
		this.typed = this.open[this.cur].id.length;
		this.done = performance.now();
		return true;
	}

	/** The next of the name being typed, or the first of another. */
	private letter(letter: string): boolean {
		const next = this.who?.id[this.typed];
		if (letter === next) {
			this.typed++;
		} else {
			const other = this.open.findIndex(({ id }) => id[0] === letter);
			if (other < 0 || other === this.cur) return false;
			this.cur = other;
			this.typed = 1;
		}
		if (this.typed === this.who?.id.length) this.done = performance.now();
		return true;
	}
}
