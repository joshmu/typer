/**
 * What is said over the world while somebody types, which is very little: where
 * I have come to, a new way to speak, what a find is and that it works, and the
 * commas in hand. One thing at a time. How it looks is the page's.
 */
import { FINDS } from "./made/rogue/finds";
import type { Rogue, Told } from "./made/rogue/layer";

export interface Notice {
	kind: "news" | "find" | "commas";
	title: string;
	/** A smaller line under it, or "". */
	text: string;
}

/** Seconds that each stands, and how long it can wait for its turn: what has
 * waited longer is not said at all. */
const SHOWN = { news: 2.6, find: 1.3, commas: 1.6 };
const PATIENCE = { news: 8, find: 1, commas: 3 };
/** The same for what waits for a quiet moment. */
const PATIENT = 14;
/** Between one and the next. */
const APART = 0.45;
/** Seconds until a find says again that it works. */
const REMINDED = 40;
/** Something that costs commas is near: they stay as long as it is. */
const ASKED = 0.5;
/** Commas are drawn up to here, and then counted. */
const DRAWN = 9;

interface Waiting {
	notice: Notice;
	until: number;
	/** Whether this is the moment for it. */
	when?: () => boolean;
}

/** Whether a find did something worth its name. A comma can be seen. */
const isSaid = (told: Told): told is Extract<Told, { by: string }> =>
	!!told.by && !["caught", "comma", "deed"].includes(told.do);

const commasAs = (count: number) =>
	count <= DRAWN ? ",".repeat(count) || "0" : `, ${count}`;

export class NoticeBoard {
	private waiting: Waiting[] = [];
	private now: Notice | null = null;
	private clock = 0;
	/** When what stands now goes, and when the next may come. */
	private goes = 0;
	private free = 0;
	/** Commas in hand, or null while nobody has been told of them. */
	private commas: number | null = null;
	private readonly reminded = new Map<string, number>();

	constructor(private readonly show: (notice: Notice | null) => void) {}

	clear() {
		this.waiting = [];
		this.reminded.clear();
		this.commas = null;
		this.goes = this.free = 0;
		if (this.now) this.put(null);
	}

	/** Said when its turn comes, if that is soon enough. */
	say(title: string, text = "", kind: Notice["kind"] = "news") {
		this.waiting.push({
			notice: { kind, title, text },
			until: this.clock + PATIENCE[kind],
		});
	}

	/** Said when `when` says that there is room for it, and whatever else waits
	 * may go first. */
	sayWhen(when: () => boolean, title: string, text = "") {
		this.waiting.push({
			notice: { kind: "news", title, text },
			until: this.clock + PATIENT,
			when,
		});
	}

	/** Every step of the ride. `isPriced`: something near costs commas. */
	tick(seconds: number, rogue: Rogue | null, isPriced: boolean) {
		this.clock += seconds;
		if (rogue) this.watch(rogue, isPriced);
		if (this.now && this.clock >= this.goes) this.put(null);
		if (this.now || this.clock < this.free) return;
		this.waiting = this.waiting.filter(({ until }) => until > this.clock);
		const next = this.waiting.find(({ when }) => !when || when());
		if (!next) return;
		this.waiting = this.waiting.filter((one) => one !== next);
		this.put(next.notice, SHOWN[next.notice.kind]);
	}

	private put(notice: Notice | null, seconds = 0) {
		this.now = notice;
		this.goes = this.clock + seconds;
		if (!notice) this.free = this.clock + APART;
		this.show(notice);
	}

	private watch(rogue: Rogue, isPriced: boolean) {
		const { build } = rogue.run;
		const commas = build.purse ? build.commas : null;
		if (commas !== this.commas) {
			const isNew = this.commas !== null && commas !== null;
			this.commas = commas;
			if (isNew) this.say(commasAs(commas), "", "commas");
		} else if (isPriced && commas) this.remindOf(commas);
		for (const told of rogue.shown().top) this.tell(told);
	}

	private remindOf(commas: number) {
		if (this.now?.kind === "commas") {
			this.goes = Math.max(this.goes, this.clock + ASKED);
		} else if (!this.now && !this.waiting.length) {
			this.put({ kind: "commas", title: commasAs(commas), text: "" }, ASKED);
		}
	}

	private tell(told: Told) {
		if (told.do === "taken") {
			const { name, line } = FINDS[told.id];
			this.say(name, line);
		} else if (told.do === "struck") {
			const { name } = FINDS[told.id];
			this.say(`struck out, ${name}`, "until the editor is behind me");
		} else if (isSaid(told) && FINDS[told.by]) {
			const last = this.reminded.get(told.by) ?? Number.NEGATIVE_INFINITY;
			if (this.clock - last < REMINDED) return;
			this.reminded.set(told.by, this.clock);
			this.say(FINDS[told.by].name, "", "find");
		}
	}
}
