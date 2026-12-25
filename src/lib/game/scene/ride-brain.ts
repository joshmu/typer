import type { Happening, State } from "../contract";
import { PLACES } from "../ride/content";
import { type Event, type Line, Ride, type Setup } from "../ride/ride";
import type { Option } from "../ride/upgrades";
import { type Thing, tell, thing } from "../ride/world";
import type { Brain, Piece, View, Way } from "./stage/brain";

/** Meetings the ground itself takes part in. Any other is a thing done on it. */
const GROUND = new Set([
	"gone",
	"through",
	"slide",
	"swim",
	"climb",
	"ladder",
	"step",
	"pass",
	"carry",
	"tiptoe",
]);
/** They belong to a scene, and no place changes them. */
const OF_A_SCENE = new Set(["hill", "editor", "bridge"]);
/** Events of the ride that the stage has no picture for. */
const UNSEEN = new Set(["laid", "scene", "learnt", "again"]);
const LAST_CHAPTER = "boss: end";
const LAST_PAGE = "last";
/** Lines behind the rider that are still worth showing. */
const LINES_BEHIND = 3;
const PIECES_REMEMBERED = 80;

/** The last gap of a ride, typed on its last page and not on the road. */
export interface LastLine {
	/** The one key wanted, while the last word of a ride that got away is finished. */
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

/**
 * A ride, as the stage wants to see it. It decides nothing and only renames: a
 * ride has lines, the stage wants pieces, and both say the same thing.
 *
 * A second answer to a gap can change what comes next, so a stretch that is
 * laid but not reached may be laid again. A piece is therefore known by its
 * words, and the stage takes up one that is gone from `road()`.
 */
export class RideBrain implements Brain {
	readonly ride: Ride;
	/** Every event of the ride, those the stage does not show as well. */
	onEvent: (event: Event) => void = () => {};

	private pieces: Piece[] = [];
	private readonly remembered = new Map<string, Piece>();
	/** The country of the last piece laid. */
	private place = "field";
	private lastPageBegun = false;
	/** What was typed at the gap in front, one answer after another. */
	private answers: Option[] = [];
	/** The pieces for a second and a third answer, and the line they follow. */
	private further: Piece[] = [];
	private furtherLine = -1;
	private readonly passes = new WeakMap<Line, string[]>();

	constructor(readonly setup: Setup) {
		this.ride = Ride.start(setup);
		this.sync();
	}

	road(): readonly Piece[] {
		return this.pieces;
	}

	wants(): string[] {
		return this.ride.wants();
	}

	view(): View {
		const view = this.ride.view();
		const show = (one: Thing, met: boolean) => ({
			noun: one.noun,
			state: stateOf(one),
			met,
		});
		return {
			place: this.isOnLastPage ? LAST_PAGE : view.place,
			law: view.place,
			row: [
				...view.behind.map((one) => show(one, true)),
				...view.ahead.map((one) => show(one, false)),
				...(view.mail ? [show(view.mail, false)] : []),
				show(view.end, false),
			],
			end: stateOf(view.end),
			me: stateOf(view.me),
			hat: view.hat,
			lead: view.lead,
			held: view.eaten > 0 && view.behind.length ? view.behind[0].noun : "",
			over: view.over,
			wants: this.wants(),
			pace: Math.max(3, view.wpm / 12),
		};
	}

	get danger(): number {
		return this.ride.view().danger;
	}

	key(letter: string): Happening[] {
		return this.show(this.ride.key(letter));
	}

	tick(seconds: number): Happening[] {
		return this.show(this.ride.tick(seconds));
	}

	/** It has got away, and the last word is still being typed. */
	get finishing(): boolean {
		const { over, lines, lineIndex } = this.ride.state;
		return over === "won" && lines[lineIndex].scene !== "again";
	}

	lastLine(): LastLine {
		const { state } = this.ride;
		const line = state.lines[state.lineIndex];
		if (line.scene !== "again") {
			const [wanted = ""] = this.wants();
			const key = wanted === " " ? "space" : wanted;
			return { key, typed: "", next: "", rest: "", options: [] };
		}
		const text = [line.link, line.result, line.setup].filter(Boolean).join(" ");
		const inText = state.stage === "text";
		const choosing = state.stage === "gap";
		const chosen = inText || choosing ? null : state.chosen;
		return {
			...splitAt(text, inText ? state.letterIndex : text.length),
			options: line.gap.options.map((option) => {
				const isChosen = chosen?.text === option.text;
				const parts = splitAt(option.text, isChosen ? state.optionLetters : 0);
				const lit = choosing || isChosen;
				return {
					...parts,
					...(lit ? {} : { next: "", rest: option.text }),
					passed: !!chosen && !isChosen,
				};
			}),
		};
	}

	private show(events: Event[]): Happening[] {
		if (!events.length) return [];
		this.sync();
		for (const event of events) this.onEvent(event);
		const shown = events.filter(
			(event) => !UNSEEN.has(event.kind),
		) as Happening[];
		if (this.isOnLastPage && !this.lastPageBegun) {
			this.lastPageBegun = true;
			shown.push({ kind: "place", id: LAST_PAGE });
		}
		return shown;
	}

	/**
	 * The last chapter is told on a page of its own, whatever country the ride
	 * is in. The law stays that country's.
	 */
	private get isOnLastPage(): boolean {
		const { over, lines, lineIndex } = this.ride.state;
		if (over !== "won" && lines[lineIndex]?.scene === LAST_CHAPTER) return true;
		return this.place === LAST_PAGE && !!over;
	}

	private sync() {
		const { lineIndex } = this.ride.state;
		const first = Math.max(0, lineIndex - LINES_BEHIND);
		this.pieces = this.ride
			.lines()
			.slice(first)
			// The last gap is typed on the page at the end, not on the road.
			.filter((line) => line.scene !== "again")
			.flatMap((line) => this.piecesOf(line));
		this.forgetOld();
	}

	private piecesOf(line: Line): Piece[] {
		const { state } = this.ride;
		const out = this.textPieces(line);
		if (line.cut !== undefined || (state.over && !line.said)) return out;
		out.push(...this.choicePieces(line));
		if (line.n === this.ride.lines().length - 1 && line.next) {
			const { next, gap } = line;
			out.push(this.piece(`${line.n + 1}w ${next}`, "waits", next, gap.on));
		}
		return out;
	}

	/** The words before the gap: a link that was already waiting, then two clauses. */
	private textPieces(line: Line): Piece[] {
		const { gap, met, setup } = line;
		const out: Piece[] = [];
		const ridden = this.riddenOf(line);
		let at = 0;
		const put = (piece: Piece) => {
			const { length } = piece.text;
			piece.ridden = clamp(ridden - at, 0, length + 1);
			piece.missed = line.missed
				.filter((missed) => missed >= at && missed <= at + length)
				.map((missed) => missed - at);
			at += length + 1;
			out.push(piece);
		};

		const waiting = line.n ? this.ride.lines()[line.n - 1].next : "";
		const opening = [line.link, line.result].filter(Boolean).join(" ");
		const waited = !!waiting && opening.startsWith(waiting);
		if (waited) {
			put(this.piece(`${line.n}w ${waiting}`, "waits", waiting, gap.on));
		}
		const clause = waited ? opening.slice(waiting.length).trim() : opening;

		const ways = [
			...met.map((meeting) => this.wayPast(meeting)),
			...this.goneBy(line).map((noun) => ({
				noun,
				how: noun === "bridge" ? "over" : "pass",
				with: [],
			})),
		];
		const place = () => {
			const country = line.scene === LAST_CHAPTER ? LAST_PAGE : line.place;
			const isNew = country !== this.place;
			this.place = country;
			return isNew ? { place: country } : {};
		};
		const lit = [...gap.on, ...line.coming, ...met.map(({ noun }) => noun)];
		if (clause) {
			const about = met.map(({ noun }) => noun);
			put(
				this.piece(`${line.n}a ${clause}`, "road", clause, about, () => ({
					ends: true,
					nouns: wordsIn(clause, lit),
					way: ways.shift(),
					...place(),
				})),
			);
		}
		if (setup) {
			put(
				this.piece(`${line.n}b ${setup}`, "road", setup, gap.on, () => ({
					nouns: wordsIn(setup, lit),
					way: ways.shift(),
					...place(),
				})),
			);
		}
		return out;
	}

	/** Letters of a line's text that are ridden: all, none, or up to the hands. */
	private riddenOf(line: Line): number {
		const { lineIndex, stage, letterIndex } = this.ride.state;
		if (line.n > lineIndex) return 0;
		const here = line.n === lineIndex && stage === "text";
		return here ? letterIndex : Number.POSITIVE_INFINITY;
	}

	private choicePieces(line: Line): Piece[] {
		const { lineIndex, chosen } = this.ride.state;
		const choice = this.choiceOf(line);
		if (line.n === lineIndex) {
			if (!choice.text && line.said) {
				this.answers = [];
				this.further = [];
				this.furtherLine = line.n;
				choice.text = chosen?.text ?? line.said;
			}
			if (!choice.text) return [choice];
			this.answer(line, choice);
			return [choice, ...this.further];
		}
		if (line.n < lineIndex) choice.ridden = choice.text.length + 1;
		if (line.n !== this.furtherLine) return [choice];
		for (const piece of this.further) {
			if (piece.text) piece.ridden = piece.text.length + 1;
			else piece.shut = true;
		}
		return [choice, ...this.further];
	}

	private choiceOf(line: Line): Piece {
		const { gap, setup, scene, coming } = line;
		const words = gap.options.map((option) => option.text);
		const id = `${line.n}c ${setup} ${words.join("/")}`;
		return this.piece(id, "choice", "", gap.on, () => {
			const isFirstOf = (id: string) =>
				scene === id && this.ride.lines()[line.n - 1]?.scene !== id;
			// The end is in front as well, on the last page.
			const front = scene === LAST_CHAPTER && gap.on[0] === "end";
			// The road comes round again to somebody who was behind.
			const again = isFirstOf("roundabout");
			// Somebody is picked up, and comes along until the road passes them by.
			const rides = isFirstOf("passenger");
			const who = front ? ["end"] : again ? gap.on : coming;
			return {
				options: gap.blank ? [] : words,
				red: gap.red,
				behind: !again && !front && !coming.length && gap.on.length > 0,
				ends: true,
				asks: gap.kind,
				scene,
				undone: !!gap.undone,
				brings: who.map((noun) => ({
					noun,
					state: this.stateWhenLaid(noun),
					...(this.isWrittenAbout(noun, line) ? { far: true } : {}),
					...(again ? { again: true } : {}),
					...(rides ? { rides: true } : {}),
				})),
			};
		});
	}

	private stateWhenLaid(noun: string): State {
		if (noun === "end") return stateOf(this.ride.view().end);
		return stateOf(this.present(noun) ?? this.asItArrives(noun));
	}

	/** Somebody in a letter stands a long way off, and is not met here. */
	private isWrittenAbout(noun: string, line: Line): boolean {
		if (this.ride.view().mail?.noun === noun) return true;
		return line.scene === "letter" && line.gap.on[0] === noun;
	}

	/**
	 * Second and third answers to one gap. One key can both leave out a space
	 * and choose, so an answer may turn up before its rows were ever shown.
	 */
	private answer(line: Line, choice: Piece) {
		const { stage, chosen, options } = this.ride.state;
		const isAnswered = stage !== "text" && stage !== "gap" && !!line.said;
		if (chosen && isAnswered && this.answers.at(-1) !== chosen) {
			this.answers.push(chosen);
			const nth = this.answers.length;
			const open = this.openRows();
			if (nth > 1 && open) open.text = chosen.text;
			else if (nth > 1) {
				this.addRows(line, nth, choice, chosen.text, [chosen.text]);
			}
		}

		const more =
			stage === "joint" || stage === "branch"
				? options
				: stage === "word" || stage === "space"
					? chosen?.followedBy
					: undefined;
		if (more?.length && !this.openRows()) {
			const words = more.map((option) => option.text);
			this.addRows(line, this.answers.length + 1, choice, "", words);
		}

		const said = [choice, ...this.further.filter((piece) => piece.text)];
		const latest = this.answers.length - 1;
		said.forEach((piece, i) => {
			const { length } = piece.text;
			const isPast = i < latest || stage === "branch" || stage === "gap";
			if (isPast) piece.ridden = length + 1;
			else if (i > latest) piece.ridden = 0;
			else {
				const { optionLetters } = this.ride.state;
				piece.ridden =
					stage === "word" ? Math.min(optionLetters, length) : length;
			}
		});
	}

	private openRows(): Piece | undefined {
		return this.further.find((piece) => !piece.text && !piece.shut);
	}

	private addRows(
		line: Line,
		nth: number,
		choice: Piece,
		text: string,
		options: string[],
	) {
		this.further.push(
			this.piece(`${line.n}x${nth}`, "also", text, [], () => ({
				options,
				after: this.further.at(-1)?.id ?? choice.id,
			})),
		);
	}

	/** The same object for the same words, because the stage keeps hold of it. */
	private piece(
		id: string,
		kind: Piece["kind"],
		text: string,
		about: string[],
		more: () => Partial<Piece> = () => ({}),
	): Piece {
		const known = this.remembered.get(id);
		if (known) return known;
		const piece = { id, kind, text, about, ridden: 0, missed: [], ...more() };
		this.remembered.set(id, piece);
		return piece;
	}

	private forgetOld() {
		const extra = this.remembered.size - PIECES_REMEMBERED;
		if (extra <= 0) return;
		const shown = new Set(this.pieces.map((piece) => piece.id));
		for (const id of [...this.remembered.keys()].slice(0, extra)) {
			if (!shown.has(id)) this.remembered.delete(id);
		}
	}

	private present(noun: string): Thing | undefined {
		const { ahead, behind, mail } = this.ride.view();
		return [...ahead, ...behind, ...(mail ? [mail] : [])].find(
			(one) => one.noun === noun,
		);
	}

	/** Laid before it has come into the world: what it will be when it does. */
	private asItArrives(noun: string): Thing {
		const arriving = thing(noun);
		const law = PLACES[this.ride.view().place].arrive;
		if (law && !OF_A_SCENE.has(noun)) tell(arriving, law);
		return arriving;
	}

	/**
	 * Whoever this line goes by without meeting. Read when it is laid, because
	 * the ride forgets each one once it has happened.
	 */
	private goneBy(line: Line): string[] {
		const known = this.passes.get(line);
		if (known) return known;
		const nouns = line.marks
			.flatMap((mark) => mark.moves)
			.flatMap((move) => (move.do === "pass" ? [move.noun] : []));
		this.passes.set(line, nouns);
		return nouns;
	}

	/** What the ground does about a meeting, from the one word the ride has for it. */
	private wayPast({ noun, how, way }: Line["met"][number]): Way {
		if (GROUND.has(how)) return { noun, how, with: [] };
		const { ahead, behind, me, end } = this.ride.view();
		const met =
			noun === "end"
				? end
				: ([...ahead, ...behind].find((one) => one.noun === noun) ??
					thing(noun));
		return { noun, how: groundFor(way, met, me), with: [how] };
	}
}

function groundFor(
	way: Line["met"][number]["way"],
	met: Thing,
	me: Thing,
): string {
	if (way === "through") return "through";
	if (way === "along") return "pass";
	if (met.water > 0 && met.size > 0) return "swim";
	if (met.size > me.size) return "climb";
	return met.heat < 0 ? "slide" : "step";
}

function stateOf({ size, heat, noise, heart, body, water }: Thing): State {
	return { size, heat, noise, heart, body, water };
}

/** Where these words stand in a text, to be lit: [from, to). */
function wordsIn(text: string, words: string[]): [number, number][] {
	const found: [number, number][] = [];
	let at = 0;
	for (const word of text.split(" ")) {
		if (words.includes(word)) found.push([at, at + word.length]);
		at += word.length + 1;
	}
	return found;
}

function splitAt(text: string, at: number) {
	return {
		typed: text.slice(0, at),
		next: text.slice(at, at + 1),
		rest: text.slice(at + 1),
	};
}

const clamp = (value: number, least: number, most: number) =>
	Math.max(least, Math.min(most, value));
