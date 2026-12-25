/** One key at a time: whether it is right, what it forgives, and what it does. A choice is never guessed for the player. */
import { choose, waysToGoOn } from "./choosing";
import { wordTyped } from "./ending";
import { applyMove } from "./moves";
import { currentLine, type RideState, textOf } from "./ride-state";
import { keepDistance, reachMarks, rideOn } from "./riding";
import type { Option } from "./upgrades";

/** One letter or a space. Anything longer, "Backspace" for one, does nothing and costs nothing. */
export function typeKey(ride: RideState, key: string) {
	if (ride.stage === "done" || key.length !== 1) {
		return;
	}
	ride.keyLog.push([ride.stepsSinceKey, key]);
	ride.stepsSinceKey = 0;
	ride.began = true;
	const letter = key.toLowerCase();
	const { filledIn } = ride;
	ride.filledIn = "";
	if (lettersWanted(ride).includes(letter)) {
		typeWanted(ride, letter);
	} else if (letter === filledIn || isSpareSpace(ride, letter)) {
		return;
	} else if (!forgive(ride, letter)) {
		typeWrong(ride, letter);
		return;
	}
	ride.wrongLetter = "";
	ride.wrongLetters = 0;
}

const firstLetters = (options: Option[]) => options.map(({ text }) => text[0]);

const nextLineLetter = ({ lines, lineIndex }: RideState): string[] => {
	const next = lines[lineIndex + 1];
	return next ? [textOf(next)[0]] : [];
};

const chosenText = ({ chosen }: RideState): string => chosen?.text ?? "";

/** Letters that would be right now. */
export function lettersWanted(ride: RideState): string[] {
	switch (ride.stage) {
		case "text":
			return [textOf(currentLine(ride))[ride.letterIndex]];
		case "word":
			return [chosenText(ride)[ride.optionLetters]];
		case "gap":
			return firstLetters(ride.options);
		case "branch":
			return [...firstLetters(ride.options), ...nextLineLetter(ride)];
		case "space":
		case "joint":
			return [" "];
		case "done":
			return [];
	}
}

/** Letters that would be right after the space that is wanted now. */
function lettersAfterSpace(ride: RideState): string[] {
	switch (ride.stage) {
		case "text": {
			const line = currentLine(ride);
			const letter = textOf(line)[ride.letterIndex + 1];
			return letter ? [letter] : firstLetters(line.gap.options);
		}
		case "word":
			return [chosenText(ride)[ride.optionLetters + 1]];
		case "space":
			return firstLetters(ride.chosen?.followedBy ?? []);
		default:
			return [...firstLetters(ride.options), ...nextLineLetter(ride)];
	}
}

/** The letter `distance` further on in this line or this choice, if it goes that far. */
function letterAhead(ride: RideState, distance: number): string | undefined {
	switch (ride.stage) {
		case "text":
			return textOf(currentLine(ride))[ride.letterIndex + distance];
		case "word":
			return chosenText(ride)[ride.optionLetters + distance];
		default:
			return undefined;
	}
}

/** A right letter. If it and the wrong one before it were typed the wrong way round, both count. */
function typeWanted(ride: RideState, letter: string) {
	const { wrongLetter } = ride;
	const isSwapped = !!wrongLetter && wrongLetter === letterAhead(ride, 1);
	typeRight(ride, letter);
	if (
		isSwapped &&
		lettersWanted(ride)[0] === wrongLetter &&
		ride.stage !== "gap"
	) {
		typeRight(ride, wrongLetter);
		ride.filledIn = wrongLetter;
	}
}

/** One space too many. */
function isSpareSpace(ride: RideState, letter: string): boolean {
	if (letter !== " ") {
		return false;
	}
	switch (ride.stage) {
		case "text":
			return (
				ride.letterIndex === 0 ||
				textOf(currentLine(ride))[ride.letterIndex - 1] === " "
			);
		case "word":
			return chosenText(ride)[ride.optionLetters - 1] === " ";
		case "gap":
		case "branch":
			return true;
		default:
			return false;
	}
}

/** Mistakes that the hands have already moved on from, so the road does too. Returns false if it was none of these. */
function forgive(ride: RideState, letter: string): boolean {
	const { wrongLetter, wrongLetters } = ride;
	const leftOutSpace =
		lettersWanted(ride).includes(" ") &&
		lettersAfterSpace(ride).includes(letter);
	if (leftOutSpace) {
		typeRight(ride, " ");
		typeRight(ride, letter);
		return true;
	}
	if (!wrongLetters) {
		return false;
	}
	if (skipTo(ride, letter, wrongLetters)) {
		return true;
	}
	const leftOutLetter =
		wrongLetter === letterAhead(ride, 1) &&
		letter === letterAhead(ride, 2) &&
		letterAhead(ride, 0) !== " ";
	if (leftOutLetter) {
		passOver(ride, 1);
		typeRight(ride, wrongLetter);
		typeRight(ride, letter);
		return true;
	}
	// The word came out wrong, and the space bar says it is over.
	return letter === " " && [1, 2, 3].some((count) => skipTo(ride, " ", count));
}

const MOST_SKIPPED = 3;

/** Goes on after `count` letters that were never typed right, if what was typed now comes after them and they are in one word. */
function skipTo(ride: RideState, letter: string, count: number): boolean {
	if (count > MOST_SKIPPED || letterAhead(ride, count) !== letter) {
		return false;
	}
	for (let i = 0; i < count; i++) {
		if ((letterAhead(ride, i) ?? " ") === " ") {
			return false;
		}
	}
	passOver(ride, count);
	typeRight(ride, letter);
	return true;
}

/** Passed over, not ridden: no ground is won. */
function passOver(ride: RideState, count: number) {
	for (let i = 0; i < count; i++) {
		if (ride.stage === "text") {
			currentLine(ride).missed.push(ride.letterIndex);
			ride.letterIndex++;
			reachMarks(ride);
		} else {
			ride.optionLetters++;
		}
	}
}

function typeWrong(ride: RideState, letter: string) {
	const { world } = ride;
	ride.wrongLetter = letter;
	ride.wrongLetters++;
	applyMove(world, { do: "key", good: false });
	ride.pending.push({ kind: "key", good: false, streak: 0, ch: letter });
	ride.losses.push({
		cause: "slip",
		what: letter,
		letters: 1,
		at: world.riderAt,
	});
	keepDistance(ride);
}

function typeRight(ride: RideState, letter: string) {
	const { world } = ride;
	applyMove(world, { do: "key", good: true });
	ride.idleTime = 0;
	ride.pending.push({
		kind: "key",
		good: true,
		streak: world.streak,
		ch: letter,
	});
	switch (ride.stage) {
		case "text":
			typeText(ride, letter);
			break;
		case "gap":
			choose(ride, optionStarting(ride, letter) as Option);
			break;
		case "word":
			typeChosen(ride, letter);
			break;
		case "space":
			currentLine(ride).said += " ";
			openGap(ride, ride.chosen?.followedBy ?? []);
			wordTyped(ride);
			break;
		case "joint":
			ride.stage = "branch";
			wordTyped(ride);
			break;
		case "branch": {
			const option = optionStarting(ride, letter);
			if (option) {
				choose(ride, option);
			} else {
				rideOn(ride);
			}
			break;
		}
	}
}

const optionStarting = ({ options }: RideState, letter: string) =>
	options.find(({ text }) => text[0] === letter);

function openGap(ride: RideState, options: Option[]) {
	ride.stage = "gap";
	ride.options = options;
	ride.listened = 0;
}

function typeText(ride: RideState, letter: string) {
	ride.letterIndex++;
	reachMarks(ride);
	if (letter === " ") {
		wordTyped(ride);
	}
	// Being caught there moves the rider to the last line, which is not typed through yet.
	const line = currentLine(ride);
	if (ride.stage === "text" && ride.letterIndex >= textOf(line).length) {
		openGap(ride, line.gap.options);
	}
}

function typeChosen(ride: RideState, letter: string) {
	ride.optionLetters++;
	if (letter === " ") {
		wordTyped(ride);
	}
	if (ride.stage === "word" && ride.optionLetters >= chosenText(ride).length) {
		finishChoice(ride, ride.chosen as Option);
	}
}

/** The choice is typed out. */
function finishChoice(ride: RideState, option: Option) {
	if (option.followedBy) {
		ride.stage = "space";
	} else if (ride.next) {
		ride.stage = "done";
		ride.pending.push({ kind: "again", setup: ride.next });
	} else {
		ride.stage = "joint";
		ride.options = waysToGoOn(ride, option);
	}
}
