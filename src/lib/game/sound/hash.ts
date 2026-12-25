/** A whole number from a name, always the same for the same name. */
export function hashOf(name: string): number {
	let hash = 0;
	for (const letter of name) {
		hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
	}
	return hash;
}
