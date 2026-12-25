/** What a run is made of, for the page that comes while it waits: where I am,
 * the road behind and ahead, and all that I carry. */
import { FINDS } from "./made/rogue/finds";
import type { Rogue } from "./made/rogue/layer";
import { SIGNS } from "./made/rogue/map";
import { here, type Run } from "./made/rogue/run";
import { rulesOf, TIERS } from "./made/rogue/tiers";

/** `ahead` can still be reached from here, and `off` no more. */
export type Way = "me" | "gone" | "ahead" | "off";

export interface MapStop {
	id: string;
	way: Way;
	/** Columns from the left. */
	col: number;
	/** -1 down by the water, 0, 1 up in the hills. */
	level: number;
	/** The second of two beside each other. */
	lane: number;
	boss: boolean;
	/** What the signs say of it, where they can be read from here. */
	sign?: string;
}

export interface MapRoad {
	from: string;
	to: string;
	way: Exclude<Way, "me">;
}

export interface Pockets {
	where: string;
	/** What makes this run harder than the first ones. */
	tier: string;
	finds: {
		id: string;
		name: string;
		line: string;
		curse?: string;
		struck: boolean;
	}[];
	stops: MapStop[];
	roads: MapRoad[];
}

const BOSSES = { hill: "the hill", editor: "the editor", end: "the end" };

export function pocketsOf({ run }: Rogue): Pockets {
	const at = here(run);
	return {
		where: at.boss ? BOSSES[at.boss] : `${SIGNS[at.kind]}, in the ${at.place}`,
		tier: run.tier ? TIERS[run.tier].line : "",
		finds: run.build.finds.map(({ id, crossed }) => {
			const { name, line, curse } = FINDS[id];
			return { id, name, line, curse, struck: !!crossed };
		}),
		...mapOf(run),
	};
}

/** Commas in hand, or null while nobody has been told of them. */
export const commasOf = ({ run }: Rogue): number | null =>
	run.build.purse ? run.build.commas : null;

function mapOf(run: Run): Pick<Pockets, "stops" | "roads"> {
	const { nodes } = run.map;
	const been = new Set(run.been);
	const open = reachable(run);
	const from = nodes[run.at];
	const { sight } = rulesOf(run.tier);
	const wayOf = (id: string): Way => {
		if (id === run.at) return "me";
		if (been.has(id)) return "gone";
		return open.has(id) ? "ahead" : "off";
	};
	const all = Object.values(nodes);
	const stops = all.map(({ id, col, level, lane, boss, kind }): MapStop => {
		const isNear = col > from.col && col <= from.col + sight;
		const isTold = open.has(id) && isNear && kind !== "road";
		const sign = boss ? BOSSES[boss] : SIGNS[kind];
		const isRead = isTold || (!!boss && open.has(id));
		return {
			id,
			way: wayOf(id),
			col,
			level: boss ? 0 : level,
			lane: boss ? 0 : lane,
			boss: !!boss,
			...(isRead ? { sign } : {}),
		};
	});
	const roads = all.flatMap(({ id, to }) =>
		to
			.filter((next) => nodes[next])
			.map((next): MapRoad => {
				if (been.has(id) && been.has(next)) {
					return { from: id, to: next, way: "gone" };
				}
				return { from: id, to: next, way: open.has(id) ? "ahead" : "off" };
			}),
	);
	return { stops, roads };
}

/** Every stop that a road from here still leads to, and this one. */
function reachable({ map, at }: Run): Set<string> {
	const found = new Set([at]);
	// a set gives what is added while it is walked through
	for (const id of found) {
		for (const next of map.nodes[id]?.to ?? []) found.add(next);
	}
	return found;
}
