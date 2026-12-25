/**
 * Makes the shapes that are sculpted from numbers. Each job builds one thing in
 * the way that the scene would, for the shapes it leaves in made/road/shaped.ts.
 * It runs in a worker, or in the page where there are no workers.
 */
import { bodyOf, CREATURES } from "../creatures";

export type Job = "end" | `${"rider" | "body" | "place"} ${string}`;

export async function make(job: Job): Promise<void> {
	const [what, who] = job.split(" ");
	if (what === "end") {
		const { End } = await import("../../made/bodies/end");
		new End();
	} else if (what === "rider") {
		const { riderBy } = await import("../riders");
		const kind = riderBy(who);
		kind.taken();
		kind.make().dispose();
	} else if (what === "body") {
		const create = await CREATURES[bodyOf(who)]();
		create().dispose();
	} else {
		const { placeShapes } = await import("../../made/stage/places");
		placeShapes(who);
	}
}
