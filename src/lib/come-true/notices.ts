/** What a find has just done, in as few words as there are. How it looks is the
 * page's. */
import { FINDS } from "./made/rogue/finds";
import type { Told } from "./made/rogue/layer";

export interface Notice {
	title: string;
	text: string;
	/** A place, a new word, or a find that is mine or gone. The rest only says
	 * that a find is at work, and gives way. */
	big: boolean;
}

function didWhat(told: Told): string {
	switch (told.do) {
		case "hold":
		case "pause":
			return "the end stops";
		case "push":
			return told.n > 0 ? "I get ahead" : "it costs me";
		case "write":
			return "it writes itself";
		case "comma":
			return told.n > 0 ? "a comma" : "";
		case "spare":
			return "forgives one";
		case "safe":
			return "lets me by";
		case "slow":
			return "the end is slower";
		case "twice":
			return "again";
		case "friend":
			return "a friend";
		case "sky":
			return "the air changes";
		case "lunge":
			return "the end jumps";
		case "hat":
			return "my hat back";
		default:
			return "";
	}
}

/** Null for what isn't worth a word. */
export function noticeOf(told: Told): Notice | null {
	if (told.do === "taken") {
		const { name, line } = FINDS[told.id];
		return { title: name, text: line, big: true };
	}
	if (told.do === "struck") {
		const title = `struck out, ${FINDS[told.id].name}`;
		return { title, text: "until the editor is behind me", big: true };
	}
	const text = didWhat(told);
	const by = told.do === "pause" ? "a comma" : FINDS[told.by]?.name;
	return text && by ? { title: by, text, big: false } : null;
}
