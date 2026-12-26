/** The letters of the names that somebody may type, as `LettersSeen` looks at
 * them: where each lies on the face of its block. */
import { Vector3 } from "three";
import { along, face } from "../choosing/standing";
import type { Choose } from "../made/stage/choose";
import { type Stage, X_HEIGHT } from "../made/stage/stage";
import { blockWidth } from "../road/letters";
import type { Reading } from "./letters-seen";

export function lettersOf({ road }: Stage, choose: Choose): Reading[] {
	const { names, ids } = choose;
	return names.open.flatMap(({ id: name }, i) => {
		const spot = names.spot(name);
		const [, , , big] = spot;
		return along(name, spot).map((x, k) => {
			const id = ids[i][k];
			// the first of each stands up, as the next letter does on the road
			const lift = road.over(id) * big;
			const at = (up: number) => new Vector3(...face(x, spot, [0, up], lift));
			return {
				id,
				ch: name[k],
				w: blockWidth(name[k]) * big,
				mid: at(X_HEIGHT / 2),
				along: new Vector3(1, 0, 0),
				// as long as a metre is on it, for whoever measures along it
				up: at(1).sub(at(0)),
				ready: true,
			};
		});
	});
}
