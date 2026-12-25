/** How far apart two anchors have to be before being further apart is worth nothing more. */
const FAR = 1.2;

const heaviest = (weights) =>
	weights.reduce((best, weight) => (weight[1] > best[1] ? weight : best))[0];

/**
 * Chooses up to `count` places on the skin, well spread, where something can grow: flames or drips. `wants` says how much one wants to
 * be at a point, and 0 rules it out. Gives them as one flat list, fifteen numbers for each: place, direction, size, and four pairs of
 * bone and weight.
 */
export function spreadOver(points, bones, count, wants) {
	const open = points
		.map((point) => {
			const [x, y] = point.at;
			const bone = bones[heaviest(point.weights)].name;
			return { ...point, size: wants({ x, y, up: point.normal[1], bone }) };
		})
		.filter((point) => point.size > 0);
	const distance = open.map(() => 9);
	const chosen = [];
	while (chosen.length < count && open.length) {
		let best = 0;
		let most = -1;
		open.forEach((point, i) => {
			const worth = Math.min(distance[i], FAR) * point.size;
			if (worth > most) {
				most = worth;
				best = i;
			}
		});
		if (distance[best] < 0.02) {
			break;
		}
		const next = open[best];
		chosen.push(next);
		open.forEach(({ at }, i) => {
			distance[i] = Math.min(
				distance[i],
				Math.hypot(at[0] - next.at[0], at[1] - next.at[1], at[2] - next.at[2]),
			);
		});
	}
	return chosen
		.flatMap(({ at, normal, size, weights }) => [
			...at,
			...normal,
			size,
			...weights.flat(),
		])
		.map((value) => +value.toFixed(3));
}
