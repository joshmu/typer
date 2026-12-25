/** A ride in the middle, as text. */
import type { RideState } from "./ride-state";

/** Goes up when the shape of `RideState` changes, so that an old ride is refused and not misread. */
const SAVE_VERSION = 1;

export const saveRide = (ride: RideState): string =>
	JSON.stringify({ version: SAVE_VERSION, ...ride, pending: [] });

export function resumeRide(text: string): RideState {
	const { version, ...ride } = JSON.parse(text) as RideState & {
		version?: unknown;
	};
	if (version !== SAVE_VERSION) {
		throw new Error(
			`Cannot resume this ride: it was saved as version ${version ?? "unknown"}, and this is version ${SAVE_VERSION}.`,
		);
	}
	return ride;
}
