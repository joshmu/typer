/**
 * Hands that type about as unevenly as a person does. They see what a person
 * sees: the text up to the next choice, and the words on offer.
 *
 * They are for making a ride that is fair to look at and to measure. They say
 * nothing about whether it is fun, and they choose without understanding.
 */
import { inspect } from "./browser.mjs";
import { randomFrom } from "./random.mjs";

/** Seconds a key at one word a minute, a word being five letters. */
const SECONDS_AT_ONE_WPM = 12;
/** How much longer a key takes at the start of a word, and for the space. */
const WORD_START = 1.2;
const SPACE = 1.1;
/** One hand after the other is quicker than the same hand twice. */
const OTHER_HAND = 0.92;
const SAME_HAND = 1.08;
/** The spread of single keys, and how far the pace wanders over a sentence. */
const UNEVEN = 0.28;
const WANDERS = 0.12;
const REMEMBERS = 0.93;
/** Seconds to look at a choice, and more for every word of it. */
const LOOK = 0.3;
const READ_WORD = 0.11;
/** Seconds lost on noticing a wrong key. */
const STUMBLE = 0.28;

/** Wrong keys in a hundred at a speed: Dhakal and others, 2018. */
const SLIPS = [
	[21, 5.8],
	[52, 3.1],
	[90, 1.8],
	[120, 1.4],
];
/** Of wrong keys: put right at once, typed on past, and swapped with the next. */
const PUT_RIGHT = 0.5;
const TYPED_PAST = 0.35;

const LEFT = "qwertasdfgzxcvb";
const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

function slipRate(wpm) {
	const after = SLIPS.findIndex(([speed]) => wpm <= speed);
	if (after === 0) return SLIPS[0][1] / 100;
	if (after < 0) return SLIPS.at(-1)[1] / 100;
	const [[slow, more], [fast, fewer]] = SLIPS.slice(after - 1, after + 1);
	const share = (wpm - slow) / (fast - slow);
	return (more + (fewer - more) * share) / 100;
}

/** The keys beside this one. */
function beside(letter) {
	const row = ROWS.find((keys) => keys.includes(letter)) ?? "";
	const at = row.indexOf(letter);
	return [row[at - 1], row[at + 1]].filter(Boolean);
}

const isLetter = (key) => key !== undefined && key !== " ";

export class Hands {
	#random;
	#pace = 0;
	#last = " ";
	/** Keys the fingers have already decided on. */
	#decided = [];
	#stumbled = false;
	/** Keys that went wrong on purpose, and keys that were right when pressed. */
	slips = 0;
	right = 0;

	/** `choose` is "any", "first", "last", or a word to take whenever it is there. */
	constructor({ wpm, seed, choose = "any" }) {
		this.wpm = wpm;
		this.choose = choose;
		this.#random = randomFrom(seed * 7919 + wpm);
	}

	/** The next key, and the seconds until it goes down. Null: nothing to type. */
	next({ text, options, wants }) {
		if (this.#decided.length) return this.#key(this.#decided.shift());
		if (options.length > 0) return this.#choice(options);
		const letter = text[0] ?? wants[0];
		if (letter === undefined) return null;
		if (isLetter(letter) && this.#random() < slipRate(this.wpm)) {
			return this.#slip(letter, text[1]);
		}
		return this.#key(letter);
	}

	#key(letter, more = 0) {
		const stumble = this.#stumbled ? STUMBLE : 0;
		this.#stumbled = false;
		const wait = this.#wait(letter) + stumble + more;
		this.#last = letter;
		return { key: letter, wait };
	}

	#choice(options) {
		const words = options.join(" ").split(" ").length;
		const reading = (LOOK + READ_WORD * words) * this.#about(0.3);
		return this.#key(this.#pick(options)[0], reading);
	}

	#pick(options) {
		if (this.choose === "first") return options[0];
		if (this.choose === "last") return options.at(-1);
		const wished = options.find((option) => option === this.choose);
		return wished ?? options[Math.floor(this.#random() * options.length)];
	}

	#slip(letter, then) {
		const near = beside(letter).filter((key) => key !== then);
		if (!near.length) return this.#key(letter);
		this.slips++;
		const kind = this.#random();
		const canGoOn = isLetter(then) && then !== letter;
		if (canGoOn && kind > PUT_RIGHT + TYPED_PAST) {
			this.#decided = [letter];
			return this.#key(then);
		}
		if (canGoOn && kind > PUT_RIGHT) this.#decided = [then];
		else this.#stumbled = true;
		const wrong = near[Math.floor(this.#random() * near.length)];
		const wait = this.#key(wrong).wait;
		this.#stumbled = !this.#decided.length;
		return { key: wrong, wait };
	}

	#wait(letter) {
		this.#pace = this.#pace * REMEMBERS + this.#normal() * WANDERS * 0.37;
		const isOther = LEFT.includes(letter) !== LEFT.includes(this.#last);
		const place =
			letter === " "
				? SPACE
				: this.#last === " "
					? WORD_START
					: isOther
						? OTHER_HAND
						: SAME_HAND;
		const average = SECONDS_AT_ONE_WPM / this.wpm;
		return average * 0.96 * place * Math.exp(this.#pace) * this.#about(UNEVEN);
	}

	/** Around 1, never below 0, now and then a good deal more. */
	#about(spread) {
		return Math.exp(this.#normal() * spread - (spread * spread) / 2);
	}

	#normal() {
		return (
			Math.sqrt(-2 * Math.log(1 - this.#random())) *
			Math.cos(2 * Math.PI * this.#random())
		);
	}
}

const pause = (seconds) =>
	new Promise((done) => setTimeout(done, Math.max(0, seconds * 1000)));

/**
 * Types with real keys until `done(now)` says so. Gives back what is there then.
 * `now` is what the game's `inspect()` says before each key.
 */
export async function typeUntil(page, hands, done) {
	let due = performance.now();
	for (;;) {
		const now = await inspect(page);
		if (done(now)) return now;
		const press = hands.next(now);
		if (!press) {
			// The last shot of a ride, or the breath before the next one.
			await pause(0.1);
			due = performance.now();
			continue;
		}
		due += press.wait * 1000;
		await pause((due - performance.now()) / 1000);
		if (now.wants.includes(press.key)) hands.right++;
		await page.keyboard.press(press.key === " " ? "Space" : press.key);
		// A late key is late. Nobody types faster to catch up.
		due = Math.max(due, performance.now() - 20);
	}
}
