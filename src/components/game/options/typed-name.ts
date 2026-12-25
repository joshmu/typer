/**
 * Typing the name of something to get to it, as riders are chosen. A letter
 * goes on with the name that was begun if it can, and else begins another.
 */
export interface TypedName {
	/** The letters so far, or "". */
	typed: string;
	/** Whose name they begin: the first that fits. */
	name?: string;
}

export const NOTHING: TypedName = { typed: "" };

export function typeName(
	{ typed }: TypedName,
	letter: string,
	names: readonly string[],
): TypedName {
	for (const now of [typed + letter, letter]) {
		const name = names.find((each) => each.startsWith(now));
		if (name && now.trim()) return { typed: now, name };
	}
	return NOTHING;
}
