/**
 * The one way into the new game, while it is put together. It has the new rules
 * and the new stage, one rider, and one body that plays everybody who has not
 * been brought in yet. What is still missing is in docs/game-move.md.
 */
import { Game, type Phase, type Setup } from "./game";
import { RideBrain } from "./scene/ride-brain";
import { World } from "./scene/world";

export type { Game, Phase } from "./game";
export { NoPictureError } from "./scene/world";

export interface Opening {
	first: Setup;
	/** Stay in this country, whatever the ride says. */
	place?: string;
	calm: boolean;
	onPhase: (phase: Phase) => void;
}

/** Opens the game inside an element. */
export async function openGame(
	host: HTMLElement,
	{ first, place, calm, onPhase }: Opening,
): Promise<Game> {
	const brain = new RideBrain(first, place);
	const size = (): [number, number] => [host.clientWidth, host.clientHeight];
	const world = await World.open({ brain, calm, size });
	host.prepend(world.canvas);
	return new Game(world, brain, onPhase);
}
