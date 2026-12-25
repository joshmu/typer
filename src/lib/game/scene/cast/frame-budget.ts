/** Long work done a few milliseconds a frame, so that it can go on while somebody is playing. */

/** The next frame, or soon after it if the page is not being drawn. */
const nextFrame = () =>
	new Promise<void>((resolve) => {
		requestAnimationFrame(() => resolve());
		setTimeout(resolve, 50);
	});

/** How long without any work before the next piece is taken to be in a new frame, in milliseconds. */
const IDLE = 200;

let spent = 0;
let frameBegan = Number.NEGATIVE_INFINITY;

/**
 * Runs a generator to its end, and waits for the next frame wherever `budget` milliseconds of this one have been spent. `ms` is what the
 * pieces took together.
 */
export async function inPieces<T>(
	work: Generator<void, T>,
	budget: number,
): Promise<{ value: T; ms: number }> {
	let ms = 0;
	for (;;) {
		if (performance.now() - frameBegan > IDLE) {
			frameBegan = performance.now();
			spent = 0;
		}
		if (spent >= budget) {
			await nextFrame();
			frameBegan = performance.now();
			spent = 0;
		}
		const began = performance.now();
		const step = work.next();
		const took = performance.now() - began;
		spent += took;
		ms += took;
		if (step.done) {
			return { value: step.value, ms };
		}
	}
}

let last: Promise<unknown> = Promise.resolve();

/** One after another, so that two loads at once still take only one share of a frame. */
export function inTurn<T>(work: () => Promise<T>): Promise<T> {
	const result = last.then(work, work);
	last = result.catch(() => {});
	return result;
}
