/** Things that still stand when I turn off the road. They are safe from the end, and wait as I left them. */
import { NOUNS } from "./content";
import type { RideState } from "./ride-state";
import { thingsBehind } from "./world-state";

const MOST_FRIENDS = 4;

export function befriendWhatStands({ plan, world }: RideState) {
	for (const it of thingsBehind(world)) {
		if (!NOUNS[it.noun].fixed) {
			plan.friends = [
				...plan.friends.filter((friend) => friend.noun !== it.noun),
				{ ...it },
			].slice(-MOST_FRIENDS);
		}
	}
}
