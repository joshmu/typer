import type { Event, Setup } from "./ride/ride";
import type { RideBrain } from "./scene/ride-brain";

export interface RecordedChoice {
	line: number;
	scene: string;
	place: string;
	/** Seconds into the ride. */
	at: number;
	about: string[];
	options: string[];
	said: string;
	/** From the last letter before it to its own first letter. */
	paused: number;
	/** How long the options had been in the picture by then. */
	shown: number;
	/** Wrong keys while deciding. */
	fumbles: number;
}

/**
 * A ride key by key. It stays in this browser unless its rider copies or saves
 * it. `Ride.replay(setup, log.keys, log.steps)` plays it again exactly.
 */
export interface RideRecord {
	kind: "come true ride";
	version: 1;
	/** When, as an ISO date. It also tells one record from another. */
	began: string;
	run: number;
	seed: number;
	/** Without the book, which would be kept again in every record. */
	setup: Setup;
	screen: string;
	quality: string;
	/** Seconds, the key, and whether it was right. */
	keys: [at: number, letter: string, right: 0 | 1][];
	choices: RecordedChoice[];
	mistakes: {
		at: number;
		typed: string;
		wanted: string;
		line: number;
		place: string;
	}[];
	hurts: { at: number; line: number; place: string }[];
	places: { at: number; place: string }[];
	ended: {
		how: "won" | "caught" | "left";
		at: number;
		line: number;
		scene: string;
		place: string;
		why: string;
		letters: number;
		wpm: number;
	} | null;
	sentence: string;
	log: { keys: [steps: number, key: string][]; steps: number };
	/** What was chosen on the last page, which begins the next ride. */
	next?: string;
}

/** Fewer keys than this is somebody looking in, not a ride. */
const FEWEST_KEYS = 5;
const round = (seconds: number) => Number(seconds.toFixed(3));

/** Watches one ride at a time and writes down what the hands did. */
export class RideRecorder {
	private record: RideRecord | null = null;
	private brain: RideBrain | null = null;
	/** When the first key came, on the page's own clock. */
	private startedAt: number | null = null;
	private lastRight = 0;
	private optionsSince: number | null = null;
	private fumbles = 0;
	/** Whether the key just handed on was right, once the ride has said so. */
	private judged: boolean | null = null;

	constructor(private readonly clock = () => performance.now()) {}

	begin(brain: RideBrain, run: number, quality: string) {
		const { setup } = brain;
		this.brain = brain;
		this.startedAt = null;
		this.lastRight = 0;
		this.optionsSince = null;
		this.fumbles = 0;
		this.record = {
			kind: "come true ride",
			version: 1,
			began: new Date().toISOString(),
			run,
			seed: setup.seed,
			setup: setup.saved
				? { ...setup, saved: { ...setup.saved, book: [] } }
				: setup,
			screen: `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}`,
			quality,
			keys: [],
			choices: [],
			mistakes: [],
			hurts: [],
			places: [],
			ended: null,
			sentence: "",
			log: { keys: [], steps: 0 },
		};
	}

	/** Told every frame whether the options in front can be seen. */
	look(optionsShown: boolean) {
		if (!optionsShown) this.optionsSince = null;
		else this.optionsSince ??= this.now;
	}

	/** Hands one key on, and notes what came of it. */
	key(letter: string, press: () => void) {
		const { record, brain } = this;
		if (!record || !brain) return press();
		this.startedAt ??= this.clock();
		const { ride } = brain;
		const { stage } = ride.state;
		const wanted = ride.wants();
		const deciding = stage === "gap" || stage === "branch";
		const offered = ride.state.options.map((option) => option.text);
		this.judged = null;
		press();
		// A doubled space is forgiven and means nothing, so it is not a key.
		if (this.judged === null) return;

		const at = round(this.now);
		const { view, line } = this.whereNow();
		const right: boolean = this.judged;
		record.keys.push([at, letter, right ? 1 : 0]);
		if (!right) {
			record.mistakes.push({
				at,
				typed: letter,
				wanted: wanted.join("/"),
				line: view.line,
				place: view.place,
			});
			if (deciding) this.fumbles++;
			return;
		}
		const { chosen, optionLetters } = ride.state;
		if (
			deciding &&
			ride.state.stage === "word" &&
			chosen &&
			optionLetters === 1
		) {
			record.choices.push({
				line: line.n,
				scene: line.scene,
				place: view.place,
				at,
				about: line.gap.on,
				options: offered,
				said: chosen.text,
				paused: round(at - this.lastRight),
				shown: this.optionsSince === null ? 0 : round(at - this.optionsSince),
				fumbles: this.fumbles,
			});
			this.optionsSince = null;
		}
		this.fumbles = 0;
		this.lastRight = at;
	}

	/** Gives the record when this event is a time to keep it. */
	hear(event: Event): RideRecord | null {
		const { record, brain } = this;
		if (!record || !brain) return null;
		const at = round(this.now);
		const { line, place } = brain.ride.view();
		switch (event.kind) {
			case "key":
				// One key can put a letter right and type another.
				this.judged ||= event.good;
				return null;
			case "hurt":
				record.hurts.push({ at, line, place });
				return null;
			case "place":
				record.places.push({ at, place: event.id });
				return null;
			case "over":
				return this.end(event.won ? "won" : "caught");
			case "again":
				record.next = brain.ride.lines().at(-1)?.said;
				record.log = brain.ride.log();
				return record;
			default:
				return null;
		}
	}

	/** Null when there is nothing to keep, or it has ended already. */
	end(how: "won" | "caught" | "left"): RideRecord | null {
		const { record, brain } = this;
		if (!record || !brain || record.ended) return null;
		if (record.keys.length < FEWEST_KEYS) return null;
		const { view, line } = this.whereNow();
		record.ended = {
			how,
			at: round(this.now),
			line: view.line,
			scene: line.scene,
			place: view.place,
			why: view.why,
			letters: Math.round(view.ground),
			wpm: Math.round(view.wpm),
		};
		record.sentence = brain.ride.sentence().join("\n\n");
		record.log = brain.ride.log();
		return record;
	}

	private get now(): number {
		return this.startedAt === null ? 0 : (this.clock() - this.startedAt) / 1000;
	}

	/** Where the hands are, leaving out the last gap: that is on the page. */
	private whereNow() {
		const { ride } = this.brain as RideBrain;
		const view = ride.view();
		const lines = ride.lines();
		const here = lines[Math.min(view.line, lines.length - 1)];
		const line = here.scene === "again" ? lines[here.n - 1] : here;
		return { view, line };
	}
}
