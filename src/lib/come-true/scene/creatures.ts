/**
 * Everybody who can stand on the road, and where their body is. Each is code of
 * its own that is fetched when they are first needed. To bring one in: add its
 * line, run scripts/game/port, and bodies.test.ts holds it to what a body has
 * to do.
 */
import type { Told } from "./bodies";

type Make = () => Told;

export const CREATURES: Record<string, () => Promise<Make>> = {
	demon: async () => {
		const { Demon } = await import("../made/bodies/demon");
		return () => new Demon();
	},
};

/** Whoever has not been brought in yet is played by this one. */
const STAND_IN = "demon";

/** The body a thing of the story has. */
export const bodyOf = (noun: string): string =>
	noun in CREATURES ? noun : STAND_IN;
