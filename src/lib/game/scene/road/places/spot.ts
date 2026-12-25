import type { Rng } from "../../util";
import { FULL_TURN } from "./land-maths";
import type { Kind } from "./place";

/** Where one prop stands and how it looks. */
export interface Spot {
	x: number;
	z: number;
	size: number;
	tall: number;
	yaw: number;
	/** Height above the road, for things in the air. */
	air: number;
	/** A number of its own, 0 to 1, that keeps it out of step with its neighbours. */
	own: number;
	/** False for the ones a kind's `chance` leaves out. */
	here: boolean;
}

/** The spot of the `n`th prop of a kind. It depends on the generator alone, so the same seed always grows the same country.
 * The draws must stay in this order, and `yaw` always draws its fallback, or every spot after it would move. */
export function spot(kind: Kind, n: number, rng: Rng): Spot {
	const jitter = kind.jitter ?? 0.42;
	const within = (range: [number, number] | undefined, otherwise: number) =>
		range ? rng.range(range[0], range[1]) : otherwise;
	return {
		x: (n + (rng.next() - 0.5) * 2 * jitter) * kind.step,
		z: within(kind.z, 0),
		size: within(kind.size, 1),
		tall: within(kind.tall, 1),
		yaw: within(kind.yaw, rng.next() * FULL_TURN),
		air: within(kind.air, 0),
		own: rng.next(),
		here: rng.next() < (kind.chance ?? 1),
	};
}
