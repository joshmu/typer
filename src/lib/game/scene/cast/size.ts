import { clamp } from "../util";

/** World size for each step of `size`, from -2 to 3. One curve for everything, so that tiny is always smaller than ordinary. */
const STEPS = [0.3, 0.48, 1, 1.36, 1.95, 2.75];

export function sizeOf(size: number) {
	const place = clamp(size + 2, 0, 5);
	const step = Math.floor(place);
	return (
		STEPS[step] +
		((STEPS[step + 1] ?? STEPS[step]) - STEPS[step]) * (place - step)
	);
}
