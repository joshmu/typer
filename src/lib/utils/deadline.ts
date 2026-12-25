/** Something that was waited for did not come in time. */
export class TooLateError extends Error {
	name = "TooLateError";
}

const LOOK_MS = 250;

/**
 * The same, but it fails when it takes longer than `seconds`: whoever waits for
 * it then does something else, and nobody waits for ever.
 *
 * Only time in which the page could have heard of it counts. When a page stands
 * still for ten seconds, on a slow computer, what was on its way has not been
 * late: so this looks again and again, and counts how often.
 */
export function within<T>(
	seconds: number,
	work: Promise<T>,
	what: string,
): Promise<T> {
	return new Promise((done, failed) => {
		let left = (seconds * 1000) / LOOK_MS;
		const looking = setInterval(() => {
			if (--left > 0) return;
			failed(new TooLateError(`${what} took over ${seconds} s`));
			clearInterval(looking);
		}, LOOK_MS);
		void work.then(done, failed).finally(() => clearInterval(looking));
	});
}
