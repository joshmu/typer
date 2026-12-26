// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What a run has in its pockets, watched from outside once a frame: a comma
 * earned or spent, something found, one given for another. Each has its small
 * sound.
 */
interface Run {
	run?: {
		build: { purse?: boolean; commas: number; finds: { id: string }[] };
	} | null;
}
export class Pockets {
	private commas = -1;
	private finds = "";
	private n = 0;
	private of: object | null = null;
	constructor(private readonly ui: (what: string, gain?: number) => void) {}
	look(r: Run | null | undefined): void {
		const b = r?.run?.build;
		if (!b) {
			this.of = null;
			return;
		}
		const n = b.purse ? b.commas : 0;
		const ids = b.finds.map((f) => f.id).join(" ");
		const many = b.finds.length;
		if (this.of !== b) {
			this.of = b;
			this.commas = n;
			this.finds = ids;
			this.n = many;
			return;
		}
		if (n > this.commas) {
			this.ui("comma");
		} else if (n < this.commas) {
			this.ui("spend");
		}
		if (ids !== this.finds) {
			this.ui(many > this.n ? "find" : "trade", many > this.n ? 1.4 : 1);
		}
		this.commas = n;
		this.finds = ids;
		this.n = many;
	}
}
