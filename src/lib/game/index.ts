import type { Options } from "@/lib/game-options";
import type { Names } from "./choosing/names";
import { Game, type Listener } from "./game";
import { RideBrain, type RideSetup } from "./scene/ride-brain";
import { idOfRule } from "./scene/riders";
import { want } from "./scene/shapes/workshop";
import { PictureLostError, World } from "./scene/world";

export interface GameOptions {
	first: RideSetup;
	/** Who rides is asked first, unless there are no names. */
	names?: Names;
	/** Stay in this country, whatever the ride says. For tests. */
	place?: string;
	/** What the player wants, and whether anything is to be heard. */
	options: Options;
	isAloud: boolean;
	listener: Listener;
	/** Whether the page has been left while all this was fetched. */
	isLeft?: () => boolean;
}

let kept: Promise<World> | undefined;
/** Whoever has the world now. */
let visit: Game | undefined;

/**
 * Opens the game inside an element. This is the only way in: the page loads
 * this module when it is needed, and nothing else on the site ever does.
 *
 * The world is made once and kept. Its shaders and shapes take seconds to
 * prepare, so leaving the page only takes the picture out of it, and coming
 * back puts the same one in again. Null when the page was left meanwhile.
 */
export async function openGame(
	host: HTMLElement,
	{ first, names, place, options, isAloud, listener, isLeft }: GameOptions,
): Promise<Game | null> {
	const size = (): [number, number] => [host.clientWidth, host.clientHeight];
	const brain = new RideBrain(first, place);
	const before = await kept?.catch(() => undefined);
	if (!before) {
		const rider = names?.usual.id ?? idOfRule(first.hero);
		const asked = names?.open.map(({ id }) => id) ?? [];
		const opening = { brain, rider, asked, options, size };
		kept = World.open(opening).catch((error) => {
			// a busy card can lose a picture once: a new one often holds
			if (!(error instanceof PictureLostError)) throw error;
			// the first one has moved this ride on already
			return World.open({ ...opening, brain: new RideBrain(first, place) });
		});
		// whoever is being typed comes before all who aren't in the picture
		const fetchTyped = () => {
			const { who } = names ?? {};
			if (who) want(`me ${who.id}`, true).catch(() => {});
		};
		fetchTyped();
		names?.hear.add(fetchTyped);
	}
	const world = await (kept as Promise<World>);
	if (isLeft?.()) return null;
	// there is one world, and only one page may have its hands on it
	visit?.close();
	world.enter(host, size);
	const game = new Game(world, brain, listener);
	visit = game;
	game.setOptions(options, isAloud);
	if (names) await game.ask(first, names);
	else await game.begin(first);
	return game;
}

export { chosenRide, freshRide, newSeed, pageAgain, rideFor } from "./choices";
export { readFriendPage, writeFriendPage } from "./friend-link";
export type { Ending, Game, Listener, Pace, Phase } from "./game";
export { UNLOCKS } from "./made/rules/scenes";
export { addEnded, newProgress } from "./progress";
export { drawsPlainly, NoPictureError, PictureLostError } from "./scene/world";
