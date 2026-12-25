/** What a scene is made of, as data. A beat is one stretch of road and one gap. Between the word before and this gap the rider may get
 * to things (`meet`), and things may turn up (`brings`, in the order they are reached). Nothing here knows a rule. */
import type { State } from "../contract";
import type { SetupId } from "./voice";

/** Someone in a scene. N, M and K are cast from the place. "back" is the thing just passed. "mail" was written about before. */
export type Who =
	| "N"
	| "M"
	| "K"
	| "bridge"
	| "hill"
	| "editor"
	| "back"
	| "mail"
	| "end"
	| "me";

/** What a gap asks for. */
export type GapKind =
	"word" | "cast" | "place" | "learn" | "sell" | "buy" | "ending" | "again";

export interface Beat {
	/** Which setups of `voice.ts` can lead to the gap. */
	setup: SetupId;
	/** Exact words instead, for page one and the lessons. */
	line?: string;
	/** What comes of each word, where that is written by hand too. */
	outcome?: {
		link: string;
		says: Record<string, string>;
		/** How I must get past it for those words to be true. If I do not, the ordinary voice speaks instead. */
		how?: Record<string, string>;
	};
	/** Who the word will be said of. */
	on: Who[];
	/** "word" if left out. */
	gap?: GapKind;
	meet?: Who[];
	/** Goes behind me without being met. */
	pass?: Who[];
	brings?: Who[];
	/** They come in front of this one. */
	before?: Who;
	/** The end holds the pen: the words are ones it would like. */
	red?: true;
	/** Whatever is said does not stick. */
	undone?: true;
	/** The road bends back: the last thing passed is ahead again. */
	loopsBack?: true;
	/** The end swallows everything behind me before this. */
	endFinishesFirst?: true;
	/** Only these words. */
	words?: string[];
	/** Only these nouns in these parts. */
	cast?: Partial<Record<Who, string>>;
	/** With these qualities. */
	arrivesAs?: Partial<Record<Who, Partial<State>>>;
	/** N is somebody I left standing earlier, if there is anybody. */
	oldFriend?: true;
	/** And there was. Set when the part is cast. */
	friendFound?: true;
	/** The end is a long way off. */
	rest?: true;
}
