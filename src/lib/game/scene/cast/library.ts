import type { MakeBody } from "../../contract";
import { Actor, study } from "./actor";
import { FILES } from "./files";
import { type Baked, fetchRaw, release, unpack } from "./format";
import { inPieces, inTurn } from "./frame-budget";
import { type FxShapes, fxShapes } from "./fx";
import type { Nature } from "./nature";
import { CAST } from "./natures";

/** One body that has been loaded, for as many actors as want to play it. */
export interface Held {
	baked: Baked;
	shapes: FxShapes;
	/** How long it took to unpack. */
	ms: number;
	/** How many of it stand in the world. */
	using: number;
	/** The graphics card has it. */
	isSent: boolean;
	/** It goes when the last of them does. */
	isLeaving: boolean;
}

/** Everybody who is here, by name. */
export const held = new Map<string, Held>();
const coming = new Map<string, Promise<void>>();

const addressOf = (noun: string) => `/game/cast/${noun}.body?${FILES[noun][0]}`;

interface LoadOptions {
	/** Milliseconds of any frame it may take. Before play, a bigger one is sooner done. */
	budget?: number;
	/** Hears of every arrival. */
	each?: (name: string, bytes: number) => void;
}

/** Fetches and unpacks these and nobody else. Safe to ask twice, and to ask for one that is on its way. */
export async function load(
	names: readonly string[],
	{ budget = 4, each }: LoadOptions = {},
): Promise<void> {
	await Promise.all(
		names.map(async (name) => {
			const here = held.get(name);
			if (here) {
				here.isLeaving = false;
				each?.(name, 0);
				return;
			}
			await (coming.get(name) ?? send(name, budget));
			each?.(name, held.get(name)?.baked.bytes ?? 0);
		}),
	);
}

/** Sends for one. It is on its way until the promise settles. */
function send(name: string, budget: number): Promise<void> {
	const nature = CAST[name];
	if (!FILES[name] || !nature) {
		throw new Error(`there is no ${name}`);
	}
	const arrival = fetchRaw(addressOf(name))
		.then(({ raw, bytes }) =>
			inTurn(async () => {
				const { value, ms } = await inPieces(open(raw, nature), budget);
				value.baked.bytes = bytes;
				held.set(name, {
					...value,
					ms,
					using: 0,
					isSent: false,
					isLeaving: false,
				});
			}),
		)
		.finally(() => coming.delete(name));
	coming.set(name, arrival);
	return arrival;
}

/** Everything that has to be worked out about a file before its first actor can walk on. */
function* open(
	raw: ArrayBuffer,
	nature: Nature,
): Generator<void, { baked: Baked; shapes: FxShapes }> {
	const baked = yield* unpack(raw);
	yield;
	const shapes = fxShapes(baked);
	yield;
	yield* study(baked, nature);
	return { baked, shapes };
}

export const loaded = (noun: string) => held.has(noun);
export const everyone = () => Object.keys(CAST);

/** What is held, for measuring. */
export const stats = () =>
	[...held].map(([name, { baked, ms, using, isSent }]) => ({
		name,
		bytes: baked.bytes,
		ms: +ms.toFixed(1),
		using,
		sent: isSent,
	}));

/** A body standing at the origin, as it is by nature. It has to be loaded first. */
export function makeBody(noun: string): Actor {
	const here = held.get(noun);
	if (!here) {
		throw new Error(`the ${noun} has not been loaded`);
	}
	const actor = new Actor(here.baked, CAST[noun], here.shapes);
	here.using++;
	actor.onEnd = () => {
		here.using--;
		if (here.isLeaving && !here.using) {
			letGo(noun, here);
		}
	};
	return actor;
}
makeBody satisfies MakeBody;

function letGo(noun: string, gone: Held) {
	if (held.get(noun) === gone) {
		held.delete(noun);
	}
	release(gone.baked);
	gone.shapes.geometry.dispose();
}

/** Gives their memory back, here and on the graphics card. Bodies that still stand keep theirs until they are disposed of. */
export function drop(names: readonly string[]) {
	for (const name of names) {
		const here = held.get(name);
		if (here) {
			here.isLeaving = true;
			if (!here.using) {
				letGo(name, here);
			}
		}
	}
}
