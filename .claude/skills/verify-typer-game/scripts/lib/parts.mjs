/** "0-20,41-60" as pairs of seconds, in order, inside the ride, not crossing. */
export function partsOf(text, length) {
	let from = 0;
	return text.split(",").flatMap((part) => {
		const [a, b] = part.split("-").map(Number);
		if (!(b > a)) throw new Error(`${part} is not a part, as in 4-12`);
		const start = Math.max(a, from);
		const end = Math.min(b, length);
		if (end <= start) return [];
		from = end;
		return [[start, end]];
	});
}
