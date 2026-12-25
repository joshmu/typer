import { Game, type Listener } from "./game";
import type { Setup } from "./ride/ride";
import { RideBrain } from "./scene/ride-brain";
import { World } from "./world";

export interface GameOptions {
	first: Setup;
	calm: boolean;
	listener: Listener;
	/** 0 to 1, while the world is being made. */
	onProgress: (share: number) => void;
}

let kept: Promise<World> | undefined;

/**
 * Opens the game inside an element. This is the only way in: the page loads
 * this module when it is needed, and nothing else on the site ever does.
 *
 * The world is made once and kept. Its shaders and bodies take seconds to
 * prepare, so leaving the page only takes the picture out of it, and coming
 * back puts the same one in again.
 */
export async function openGame(
	host: HTMLElement,
	{ first, calm, listener, onProgress }: GameOptions,
): Promise<Game> {
	const size = (): [number, number] => [host.clientWidth, host.clientHeight];
	const brain = new RideBrain(first);
	const again = kept;
	kept ??= World.open({
		brain,
		run: (first.saved?.runs ?? 0) + 1,
		known: first.saved?.known,
		calm,
		size,
		onProgress,
	});
	let world: World;
	try {
		world = await kept;
	} catch (error) {
		kept = undefined;
		throw error;
	}
	world.calm(calm);
	world.enter(host, size);
	if (again) world.stage.start(brain);
	onProgress(1);
	return new Game(world, brain, listener);
}

export { freshRide, newSeed, pageAgain, rideFor } from "./choices";
export { readFriendPage, writeFriendPage } from "./friend-link";
export type { Caption, Ending, Game, Listener, Phase } from "./game";
export { newSaved } from "./ride/ride";
export { UNLOCKS } from "./ride/scenes";
export { NoPictureError } from "./world";
