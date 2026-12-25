/** The ride as text for the book: one sentence, a paragraph for each place. */
import { type Line, type RideState, textOf } from "./ride-state";

/** Setups that run straight on from the result, without a breath. */
const RUNS_ON =
	/^((and )?(into|leave|call|swear|meet|bump|say|hope)|straight|only) /;

/** The text of a line up to its gap, with the comma that nobody types where the road steps. */
export function pause({ link, result, setup }: Line): string {
	const head = [link, result].filter(Boolean).join(" ");
	const comma = result && !RUNS_ON.test(setup) ? "," : "";
	return `${head}${comma} ${setup} `.trimStart();
}

/** What stands in the book after a choice. */
export const stop = ({ next }: Line): string =>
	next === "until" || next === "because" ? " " : ", ";

/** Up to and including the line `upTo`. The one the rider is on goes as far as he has got. */
export function sentenceOf(
	ride: RideState,
	upTo = ride.lineIndex + 1,
): string[] {
	const { lines, lineIndex, stage, letterIndex } = ride;
	const paragraphs = [""];
	let { place } = lines[0];
	for (const line of lines.slice(0, upTo + 1)) {
		if (line.scene === "again") {
			break;
		}
		if (line.place !== place) {
			paragraphs.push("");
			place = line.place;
		}
		let text = `${pause(line)}${line.said}${stop(line)}`;
		if (line.cut !== undefined) {
			text = pause(line).slice(0, line.cut + 1);
		} else if (line.n === lineIndex && stage === "text") {
			text = textOf(line).slice(0, letterIndex);
		}
		paragraphs[paragraphs.length - 1] += text;
	}
	return paragraphs
		.map((text) => text.trim().replace(/,$/, ""))
		.filter(Boolean);
}
