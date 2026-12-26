/**
 * Makes the shapes that are sculpted from numbers. Each job builds one thing in
 * the way that the scene would, for the shapes it leaves in made/road/shaped.ts.
 * It runs in a worker, or in the page where there are no workers.
 */
import type { Puppet } from "../../made/bodies/sculpt";
import { shaped } from "../../made/road/shaped";
import type { Rider } from "../bodies";
import { CREATURES } from "../creatures";

/** `me` is a rider: the word that made/stage/choose.ts has for one. */
export type Job = "end" | `${"me" | "body" | "place"} ${string}`;

/** Triangles of a rider who is seen from far away. */
const FAR = 7500;
type Lighter = typeof import("../../made/bodies/fewer").lighter;
let lighter: Lighter | undefined;

/** The code that a job needs in the page as well as in a worker. */
export async function fetchFor(job: Job): Promise<void> {
	const [what, who] = job.split(" ");
	if (what === "me") {
		const { fetchRider } = await import("../riders");
		await fetchRider(who);
		({ lighter } = await import("../../made/bodies/fewer"));
	} else if (what === "body") await CREATURES[who]();
}

/** The shape for a rider who is seen from far away, in place of his own. */
export function farOf(id: string, rider: Rider) {
	const { mesh, bones } = (rider as unknown as { p: Puppet }).p;
	return shaped(`far rider: ${id}`, () => {
		if (!lighter) throw new Error(`${id} has not been fetched`);
		return lighter(mesh.geometry, bones, FAR);
	});
}

export async function make(job: Job): Promise<void> {
	await fetchFor(job);
	const [what, who] = job.split(" ");
	if (what === "end") {
		const { End } = await import("../../made/bodies/end");
		new End();
	} else if (what === "me") {
		const { riderBy } = await import("../riders");
		const kind = riderBy(who);
		kind.taken();
		const rider = kind.make();
		// who has to be won is first seen from far off
		if (kind.won) farOf(who, rider);
		rider.dispose();
	} else if (what === "body") {
		const create = await CREATURES[who]();
		create().dispose();
	} else {
		const { placeShapes } = await import("../../made/stage/places");
		placeShapes(who);
	}
}
