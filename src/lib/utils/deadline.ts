/** Something that was waited for did not come in time. */
export class TooLateError extends Error {
	name = "TooLateError";
}

/** The same, but it fails when it takes longer than `seconds`: whoever waits
 * for it then does something else, and nobody waits for ever. */
export function within<T>(
	seconds: number,
	work: Promise<T>,
	what: string,
): Promise<T> {
	return new Promise((done, failed) => {
		const late = () =>
			failed(new TooLateError(`${what} took over ${seconds} s`));
		const timer = setTimeout(late, seconds * 1000);
		void work.then(done, failed).finally(() => clearTimeout(timer));
	});
}
