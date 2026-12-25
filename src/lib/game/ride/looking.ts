/** A ride as pictures and pages need to see it. Everything here is a copy, and safe to keep. */
import { currentLine, hasHat, type Line, type RideState } from "./ride-state";
import type { Option } from "./upgrades";
import type { Thing } from "./world";
import { leadOf, thingsAhead, thingsBehind } from "./world-state";

/** A part of the road: text, a gap, or the link that waits for a choice. */
export interface Piece {
	line: number;
	kind: "road" | "choice" | "waits";
	text: string;
	/** The clause stops here: a step or a bend. */
	ends: boolean;
	/** Who it is about. */
	about: string[];
	/** Letters of it already ridden. */
	ridden: number;
	missed: number[];
	options?: Option[];
	red?: true;
	blank?: true;
}

/** The road from a line on: what was typed, what is next, and what waits for a choice. */
export function roadOf(
	ride: RideState,
	from = Math.max(0, ride.lineIndex - 2),
): Piece[] {
	const pieces: Piece[] = [];
	for (const line of ride.lines.slice(from)) {
		pieces.push(...textPieces(ride, line));
		if (line.cut !== undefined) {
			continue;
		}
		pieces.push(choicePiece(ride, line));
		if (line.n === ride.lines.length - 1 && !ride.over) {
			pieces.push({
				line: line.n + 1,
				kind: "waits",
				text: line.next,
				ends: false,
				about: line.gap.on,
				ridden: 0,
				missed: [],
			});
		}
	}
	return pieces;
}

/** One piece for the link and result, and one for the setup. */
function textPieces(ride: RideState, line: Line): Piece[] {
	const { link, result, setup, cut, missed, gap, n } = line;
	const ridden = lettersRidden(ride, line);
	const head = [link, result].filter(Boolean).join(" ");
	const aboutHead = n ? ride.lines[n - 1].gap.on : [];
	const pieces: Piece[] = [];
	let start = 0;
	const add = (whole: string, ends: boolean, about: string[]) => {
		if (!whole) {
			return;
		}
		const from = start;
		start += whole.length + 1;
		const text =
			cut === undefined ? whole : whole.slice(0, Math.max(0, cut - from));
		if (text) {
			pieces.push({
				line: n,
				kind: "road",
				text,
				ends,
				about,
				ridden: Math.max(0, Math.min(text.length, ridden - from)),
				missed: missed
					.filter((at) => at >= from && at < from + whole.length)
					.map((at) => at - from),
			});
		}
	};
	add(head, !!result, aboutHead);
	add(setup, false, gap.on);
	return pieces;
}

function lettersRidden(
	{ lineIndex, stage, letterIndex }: RideState,
	{ n }: Line,
): number {
	if (n > lineIndex) {
		return 0;
	}
	return n === lineIndex && stage === "text"
		? letterIndex
		: Number.POSITIVE_INFINITY;
}

function choicePiece(ride: RideState, line: Line): Piece {
	const { stage, chosen, lineIndex } = ride;
	const { n, said, gap } = line;
	const isDone = n < lineIndex;
	const isOpen = n === lineIndex && stage !== "text";
	const untyped =
		isOpen && stage === "word" && chosen
			? chosen.text.length - ride.optionLetters
			: 0;
	let options: Option[] | undefined = gap.options;
	if (isOpen) {
		options = stage === "space" ? chosen?.followedBy : ride.options;
	}
	return {
		line: n,
		kind: "choice",
		text: said,
		ends: true,
		about: gap.on,
		ridden: isOpen || isDone ? said.length - untyped : 0,
		missed: [],
		...(isDone ? {} : { options }),
		...(gap.red ? { red: true } : {}),
		...(gap.blank ? { blank: true } : {}),
	};
}

export type View = ReturnType<typeof viewOf>;

/** What a picture needs to stand everything in its place. */
export function viewOf(ride: RideState) {
	const { world, plan } = ride;
	const line = currentLine(ride);
	const lead = leadOf(world);
	const copy = (it: Thing) => ({ ...it });
	return {
		time: ride.time,
		wpm: ride.lettersPerSecond * 12,
		run: ride.run,
		place: ride.place,
		chapter: line.chapter,
		scene: line.scene,
		ground: world.riderAt,
		lead,
		cap: world.maxLead,
		/** 0 is safe, 1 is caught. */
		danger: ride.setup.quiet
			? 0
			: Math.max(0, Math.min(1, 1 - lead / world.maxLead)),
		hat: hasHat(ride),
		me: copy(world.me),
		end: copy(world.end),
		behind: thingsBehind(world).map(copy),
		ahead: thingsAhead(world).map(copy),
		mail: world.mail && copy(world.mail),
		/** Not on the road yet, but already in its words. */
		coming: [
			...(line.marks.length ? line.coming : []),
			...(ride.lines[ride.lineIndex + 1]?.coming ?? []),
		],
		eaten: world.eaten,
		held: ride.held,
		ups: [...world.upgrades],
		sold: [...world.soldWords],
		bought: world.boughtWord,
		off: [...world.untaught],
		friends: plan.friends.map(copy),
		streak: world.streak,
		stage: ride.stage,
		line: ride.lineIndex,
		over: ride.over,
		why: ride.why,
		choosing: ride.stage === "gap" && !ride.over,
	};
}
