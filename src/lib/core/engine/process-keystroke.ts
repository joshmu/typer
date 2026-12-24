import { isCharMatch } from "../text/char-match";
import type {
	CharacterState,
	KeyOutcome,
	TypingState,
	WordState,
} from "../types";

const AUTO_ADVANCE_MISTAKE_THRESHOLD = 5;

/**
 * Whether a `KeyboardEvent.key` is one character. Every other key has a name
 * of two or more ("F5", "Enter", "Dead"), so nothing has to be listed.
 */
export function isCharacterKey(key: string): boolean {
	return key.length === 1 || (key.codePointAt(0) ?? 0) > 0xffff;
}

/**
 * Pure form of applyKeystroke: returns the next state and leaves `state`
 * untouched.
 */
export function processKeystroke(
	state: TypingState,
	key: string,
	timestamp: number,
): TypingState {
	const next: TypingState = {
		...state,
		keystrokes: { ...state.keystrokes },
		activity: {
			lastAt: state.activity.lastAt,
			seconds: [...state.activity.seconds],
			keys: [...state.activity.keys],
			errors: [...state.activity.errors],
		},
		words: state.words.map((w) => ({
			...w,
			characters: w.characters.map((c) => ({ ...c })),
		})),
	};
	applyKeystroke(next, key, timestamp);
	return next;
}

/**
 * Apply a keystroke to `state` in place. Only the current char, its word and
 * the neighbouring word are written, so a store can notify just those paths.
 * O(1) per keystroke; at most one word's letters when a word is left early.
 */
export function applyKeystroke(
	state: TypingState,
	key: string,
	timestamp: number,
): KeyOutcome {
	if (state.endTime !== null) return null;

	if (key === "Backspace") return handleBackspace(state) ? "backspace" : null;
	if (!isCharacterKey(key)) return null;

	const char =
		state.words[state.currentWordIndex]?.characters[state.currentCharIndex];
	if (!char) return null;

	if (char.expected === " " && key !== " ") return typeExtra(state, timestamp);
	if (key === " " && char.expected !== " ") {
		return endWordEarly(state, timestamp);
	}

	const isCorrect = isCharMatch(key, char.expected);
	char.typed = key;
	char.status = isCorrect ? "correct" : "incorrect";
	char.timestamp = timestamp;
	if (!isCorrect) char.mistakeCount++;
	countKey(state, timestamp, isCorrect);

	// Letter mode: block cursor on incorrect unless auto-advance threshold reached
	if (
		state.config.stopOnError === "letter" &&
		!isCorrect &&
		char.mistakeCount < AUTO_ADVANCE_MISTAKE_THRESHOLD
	) {
		return "incorrect";
	}

	advanceCursor(state, timestamp);
	return isCorrect ? "correct" : "incorrect";
}

/** A letter where the space belongs: counted, and the cursor stays put. */
function typeExtra(state: TypingState, timestamp: number): KeyOutcome {
	const word = state.words[state.currentWordIndex];
	word.extra++;
	word.characters[state.currentCharIndex].mistakeCount++;
	countKey(state, timestamp, false);
	return "incorrect";
}

/**
 * Space before the word is finished: the letters left are missed and the
 * cursor moves on, so a dropped letter costs one word, not the rest of the
 * text. It is one wrong keystroke, shown on the space. Stop on error word
 * starts the word again instead. Nothing typed in the word yet, nothing to end.
 */
function endWordEarly(state: TypingState, timestamp: number): KeyOutcome {
	const { currentCharIndex } = state;
	const { characters } = state.words[state.currentWordIndex];
	// A letter held by stop on error letter is typed, but not past the cursor
	if (currentCharIndex === 0 && characters[0].typed === null) return null;

	countKey(state, timestamp, false);
	if (state.config.stopOnError === "word") {
		resetWord(state, state.currentWordIndex);
		return "incorrect";
	}

	for (let i = currentCharIndex; i < characters.length; i++) {
		const char = characters[i];
		if (char.expected === " ") {
			char.typed = " ";
			char.status = "incorrect";
			char.timestamp = timestamp;
			char.mistakeCount++;
		} else {
			resetChar(char);
			char.status = "missed";
		}
	}
	leaveWord(state, timestamp);
	return "incorrect";
}

/** Counts a character key, right or wrong; the first one starts the test. */
function countKey(
	state: TypingState,
	timestamp: number,
	isCorrect: boolean,
): void {
	if (isCorrect) state.keystrokes.correct++;
	else state.keystrokes.incorrect++;
	if (state.startTime === null) state.startTime = timestamp;
	recordKey(state, timestamp, isCorrect);
}

/** Counts a character key in its second. O(1): idle seconds are not stored. */
function recordKey(
	state: TypingState,
	timestamp: number,
	isCorrect: boolean,
): void {
	const activity = state.activity;
	activity.lastAt = timestamp;
	const second = Math.max(
		0,
		Math.floor((timestamp - (state.startTime ?? timestamp)) / 1000),
	);
	let last = activity.seconds.length - 1;
	if (last < 0 || second > activity.seconds[last]) {
		activity.seconds.push(second);
		activity.keys.push(0);
		activity.errors.push(0);
		last += 1;
	}
	activity.keys[last]++;
	if (!isCorrect) activity.errors[last]++;
}

function advanceCursor(state: TypingState, timestamp: number): void {
	const { currentWordIndex, words } = state;
	const currentWord = words[currentWordIndex];
	const nextCharIndex = state.currentCharIndex + 1;

	// Still within the current word
	if (nextCharIndex < currentWord.characters.length) {
		state.currentCharIndex = nextCharIndex;
		return;
	}

	// Word complete: if word mode has errors, reset the word
	if (
		state.config.stopOnError === "word" &&
		(currentWord.extra > 0 ||
			currentWord.characters.some((c) => c.status === "incorrect"))
	) {
		resetWord(state, currentWordIndex);
		return;
	}

	leaveWord(state, timestamp);
}

/** Moves to the next word, or past the end of the last one. */
function leaveWord(state: TypingState, timestamp: number): void {
	const { currentWordIndex, words } = state;
	const currentWord = words[currentWordIndex];
	currentWord.isActive = false;

	// Last word complete: end the test, except time mode, which ends only at
	// its limit
	if (currentWordIndex >= words.length - 1) {
		state.currentCharIndex = currentWord.characters.length;
		if (state.mode.type !== "time") state.endTime = timestamp;
		return;
	}

	words[currentWordIndex + 1].isActive = true;
	state.currentWordIndex = currentWordIndex + 1;
	state.currentCharIndex = 0;
}

function resetChar(char: CharacterState): void {
	char.typed = null;
	char.status = "pending";
	char.timestamp = null;
}

function resetWord(state: TypingState, wordIndex: number): void {
	const word = state.words[wordIndex];
	for (const char of word.characters) {
		resetChar(char);
		char.mistakeCount = 0;
	}
	word.extra = 0;
	state.currentCharIndex = 0;
}

/**
 * Erases the character before `end`, and with it any letters an early Space
 * skipped, so the cursor returns to where the word was left. Returns the
 * cursor's new index.
 */
function eraseBefore(word: WordState, end: number): number {
	let i = end - 1;
	resetChar(word.characters[i]);
	while (i > 0 && word.characters[i - 1].status === "missed") {
		i--;
		resetChar(word.characters[i]);
	}
	return i;
}

/** Returns false when there was nothing to delete. */
function handleBackspace(state: TypingState): boolean {
	const { currentWordIndex, currentCharIndex, words } = state;

	const currentWord = words[currentWordIndex];
	const currentChar = currentWord?.characters[currentCharIndex];

	if (currentChar?.expected === " " && currentWord.extra > 0) {
		currentWord.extra--;
		return true;
	}

	// In stop-on-error letter mode, the current char may be marked
	// incorrect without advancing the cursor — reset it in place
	if (currentChar?.status === "incorrect" && currentChar.typed !== null) {
		resetChar(currentChar);
		return true;
	}

	// Can't backspace at the very start
	if (currentWordIndex === 0 && currentCharIndex === 0) return false;

	if (currentCharIndex > 0) {
		// Backspace within current word
		state.currentCharIndex = eraseBefore(currentWord, currentCharIndex);
		return true;
	}

	// At start of word — go back to where the previous word was left
	const prevWord = words[currentWordIndex - 1];
	currentWord.isActive = false;
	prevWord.isActive = true;
	state.currentWordIndex = currentWordIndex - 1;
	state.currentCharIndex = eraseBefore(prevWord, prevWord.characters.length);
	return true;
}
