/** Seeded random numbers. The whole state is one integer, so everything drawn from a seed can be drawn again. Mulberry32. */
export interface Random {
	state: number;
}

export const createRandom = (seed: number): Random => ({ state: seed >>> 0 });

/** From 0 up to, but never, 1. */
export function nextFloat(random: Random): number {
	random.state = (random.state + 0x6d2b79f5) >>> 0;
	let t = random.state;
	t = Math.imul(t ^ (t >>> 15), t | 1);
	t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** From 0 up to, but never, `limit`. */
export const nextInt = (random: Random, limit: number): number =>
	Math.floor(nextFloat(random) * limit);

export const pick = <T>(random: Random, items: readonly T[]): T =>
	items[nextInt(random, items.length)];

export function shuffle<T>(random: Random, items: readonly T[]): T[] {
	const shuffled = [...items];
	for (let i = shuffled.length - 1; i > 0; i--) {
		const j = nextInt(random, i + 1);
		[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
	}
	return shuffled;
}

/** A number made from some text (FNV-1a), to seed a generator with a date or a line number. */
export function hash(text: string): number {
	let h = 2166136261;
	for (let i = 0; i < text.length; i++) {
		h = Math.imul(h ^ text.charCodeAt(i), 16777619);
	}
	return h >>> 0;
}
