// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Seeded numbers whose whole state is one integer, so a ride can be saved as
 * plain JSON. Same generator as src/core/util.ts.
 */
export interface Seed {
	s: number;
}
export const seed = (n: number): Seed => ({ s: n >>> 0 });
export function next(r: Seed): number {
	r.s = (r.s + 0x6d2b79f5) >>> 0;
	let t = r.s;
	t = Math.imul(t ^ (t >>> 15), t | 1);
	t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const int = (r: Seed, n: number) => Math.floor(next(r) * n);
export const pick = <T>(r: Seed, xs: readonly T[]): T => xs[int(r, xs.length)];
export function shuffle<T>(r: Seed, xs: readonly T[]): T[] {
	const a = [...xs];
	for (let i = a.length - 1; i > 0; i--) {
		const j = int(r, i + 1);
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}
/** A number from some words, for dates and for keys. */
export function hash(s: string): number {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) {
		h = Math.imul(h ^ s.charCodeAt(i), 16777619);
	}
	return h >>> 0;
}
