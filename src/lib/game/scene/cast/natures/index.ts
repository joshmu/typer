import { end } from "../end/nature";
import type { Nature } from "../nature";
import { me } from "../rider/nature";
import { bear, bee, goose, moose, perch, snail, whale, wolf } from "./animals";
import { balloon, bridge, church, crane, train } from "./built";
import { editor, ghost, snowman } from "./figures";
import { candle, chair, kettle, piano, toast } from "./household";
import { hill, moon, nettle, river, tree, volcano } from "./land";

/**
 * Everybody, by the name of their file: the things in the game's table, the rider and the end. Add new ones last. Each body starts its
 * clock a little after the one made before it, so in another order `scripts/game/models/feet.ts` would catch everybody at another moment
 * and every road would shift.
 */
export const CAST: Record<string, Nature> = {
	wolf,
	whale,
	church,
	goose,
	bear,
	moose,
	snail,
	bee,
	perch,
	piano,
	kettle,
	chair,
	candle,
	toast,
	train,
	volcano,
	crane,
	moon,
	balloon,
	me,
	end,
	ghost,
	snowman,
	editor,
	river,
	tree,
	nettle,
	bridge,
	hill,
};
