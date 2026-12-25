/** How long a thing holds the end, and how fast the end comes on afterwards. */
import { CHEWING, GRIP, HASTE, STUNNED, WATCHING } from "./tuning";
import {
	ALL_TAUGHT,
	isAwake,
	type Reaction,
	type Thing,
	type Untaught,
} from "./world";

/** Every rule of holding, in words. */
export const HOLDING: { id: string; says: string }[] = [
	{ id: "bulk", says: "the bigger it is, the longer it holds" },
	{ id: "hard", says: "iron, hunger, noise and dust chew slowly" },
	{ id: "soft", says: "paper, kindness, sleep and water go down easily" },
	{ id: "after", says: "the end wears the word it last ate" },
	{ id: "react", says: "that word reacts with the next one" },
	{ id: "slow", says: "cold, sleepy, kind or dry, it comes slower" },
	{ id: "fast", says: "burning or hungrier, it comes faster" },
	{
		id: "grip",
		says: "paper or tiny it is easily held, iron or enormous it is not",
	},
	{ id: "eaten", says: "a hungry thing bigger than the end eats it" },
	{ id: "watch", says: "it stops to watch each new kind of reaction" },
];

/** Letters of lead a thing buys when the end reaches it. */
export function chew(
	it: Thing,
	end: Thing,
	untaught: Untaught = ALL_TAUGHT,
): number {
	if (it.gone) {
		return 0;
	}
	const temper = isAwake(it)
		? Math.max(0, -it.heart) * CHEWING.hungry +
			Math.max(0, it.noise) * CHEWING.loud
		: 0;
	const toughness =
		1 +
		(it.body > 0 ? CHEWING.iron : -CHEWING.paper) * it.body +
		temper +
		Math.max(0, it.heart) * CHEWING.kind +
		Math.max(0, -it.noise) * CHEWING.asleep +
		(it.water > 0 ? CHEWING.wet : it.water < 0 ? CHEWING.dry : 0);
	return (
		CHEWING.bySize[it.size + 2] *
		Math.max(CHEWING.least, toughness) *
		(untaught.includes("grip") ? 1 : grip(end))
	);
}

/** How well anything can hold the end, by what it wears. */
const grip = (end: Thing): number =>
	(end.body > 0 ? GRIP.iron : end.body < 0 ? GRIP.paper : 1) *
	(end.size > 2 ? GRIP.big : end.size < 2 ? GRIP.small : 1);

const power = (amount: number, more: number, less: number): number =>
	amount > 0 ? more ** amount : amount < 0 ? less ** -amount : 1;

/** How fast the end comes, by what it wears. It is hungry to begin with, so its heart counts from there. */
export const haste = (end: Thing): number =>
	power(end.heat, HASTE.hot, HASTE.cold) *
	power(end.noise, 1, HASTE.asleep) *
	power(end.heart > 0 ? end.heart : end.heart + 1, HASTE.kind, HASTE.hungry) *
	power(end.water, 1, HASTE.dry);

/** Letters the end stands still to watch a chain: only the different kinds count. */
export const watches = (reactions: { id: string }[]): number =>
	new Set(reactions.map((reaction) => reaction.id)).size * WATCHING;

/** Letters the end stands still when what it wears reacts with what it ate. */
export const stuns = (reactions: Reaction[]): number =>
	reactions.reduce((sum, { id }) => sum + (STUNNED[id] ?? 0), 0);
