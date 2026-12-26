// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Seventy-seven things that can lie on the road. Data only: rules.ts runs it
 * and doc.ts prints it, so the page a person reads is the game that runs. Three
 * kinds of sentence, and no fourth. "This counts as that as well" joins
 * families. "When I do this, that happens" is what it is for. "From now on
 * typing is like this" bends the hands. Nine are keepsakes: each belongs to one
 * place, is mostly found there, and lets me carry that place's own game away
 * with me.
 */
import type { Bend, Deed, Family, Find, Rarity, Rule, Want } from "./types";

type More = Partial<Pick<Find, "curse" | "bend" | "twice" | "home">> & {
	rules?: Rule[];
};
const out: Find[] = [];
const f = (
	family: Family,
	rarity: Rarity,
	wants: Want,
	id: string,
	name: string,
	line: string,
	more: More,
) => out.push({ id, name, line, family, rarity, wants, ...more });
const on = (d: Deed, ...fx: Rule["fx"]): Rule => ({ on: d, fx });
const nth = (d: Deed, each: number, ...fx: Rule["fx"]): Rule => ({
	on: d,
	each,
	fx,
});
const as = (deed: Deed) => ({ do: "deed" as const, deed });
const hold = (n: number) => ({ do: "hold" as const, n });
const push = (n: number) => ({ do: "push" as const, n });
const comma = (n = 1) => ({ do: "comma" as const, n });
const spare = (n = 1) => ({ do: "spare" as const, n });
const safe = { do: "safe" as const, n: 1 };
const burn = { do: "sky" as const, what: "fire" as const };
const freeze = { do: "sky" as const, what: "frost" as const };
const twice = { do: "twice" as const };

// ---- long words
f(
	"long",
	"common",
	"long word",
	"coat",
	"a long coat",
	"my long words are leaps as well",
	{ rules: [on("long", as("leap"), push(1))] },
);
f(
	"long",
	"common",
	"long word",
	"tablet",
	"a stone tablet",
	"the end reads every letter of a long word",
	{ rules: [on("long", hold(2.5))] },
);
f(
	"long",
	"common",
	"long word",
	"shortsword",
	"a short sword",
	"six letters are long enough",
	{ bend: { long: 6 } },
);
f(
	"long",
	"common",
	"long word",
	"seal",
	"a wax seal",
	"every other long word is worth a comma",
	{ rules: [nth("long", 2, comma())] },
);
f(
	"long",
	"common",
	"long word",
	"thread",
	"a red thread",
	"a long word forgives my next mistake",
	{ rules: [on("long", spare(), push(1))] },
);
f(
	"long",
	"common",
	"long word",
	"bridge",
	"a folding bridge",
	"a long word is a plank over what is next",
	{ rules: [on("long", safe)] },
);
f(
	"long",
	"common",
	"long word",
	"ember",
	"an ember scroll",
	"every other long word sets fire to what is next",
	{ rules: [nth("long", 2, burn)] },
);
f(
	"long",
	"common",
	"long word",
	"anvil",
	"an anvil on a chain",
	"when the end is close, i drop long words on it",
	{ rules: [{ on: "long", when: "near", fx: [hold(9)] }] },
);
f(
	"long",
	"rare",
	"long word",
	"brush",
	"a ghost brush",
	"after six letters a word writes itself",
	{ bend: { tail: 6 } },
);
f(
	"long",
	"turn",
	"long word",
	"blade",
	"a blade with two edges",
	"every long word happens twice",
	{ twice: ["long"] },
);
f(
	"long",
	"rare",
	"long word",
	"scroll",
	"an endless scroll",
	"every long word carries me on",
	{
		curse: "the road uses longer words, and a mistake costs one letter more",
		rules: [on("long", push(5))],
		bend: { wordy: true, slip: 1 },
	},
);
f(
	"long",
	"common",
	"any",
	"echo",
	"a caught echo",
	"once a stretch, the last thing i did comes back",
	{ home: "valley", rules: [on("line", { do: "again" })] },
);
f(
	"long",
	"common",
	"any",
	"page",
	"a torn page",
	"eight clean words, and i throw a page at it",
	{ home: "last", rules: [on("clean", hold(4))] },
);

// ---- even hands
f(
	"beat",
	"common",
	"even road",
	"watch",
	"a stopped watch",
	"three even words, and the end misses a step",
	{ rules: [on("beat", hold(0.8))] },
);
f(
	"beat",
	"common",
	"even road",
	"pulse",
	"a steady pulse",
	"nearly even is even",
	{ bend: { even: 0.2 } },
);
f(
	"beat",
	"common",
	"even road",
	"sandals",
	"iron sandals",
	"every beat is a leap",
	{ rules: [on("beat", as("leap"))] },
);
f(
	"beat",
	"common",
	"even road",
	"march",
	"a marching song",
	"every fourth beat, somebody falls in beside me",
	{ rules: [nth("beat", 4, as("friend"))] },
);
f(
	"beat",
	"common",
	"even road",
	"beads",
	"a string of beads",
	"every third beat is worth a comma",
	{ rules: [nth("beat", 3, comma())] },
);
f(
	"beat",
	"common",
	"even road",
	"charm",
	"a paper charm",
	"after every other beat, whatever is next lets me by",
	{ rules: [nth("beat", 2, safe)] },
);
f(
	"beat",
	"common",
	"even road",
	"flint",
	"a flint heart",
	"every other beat strikes a spark",
	{ rules: [nth("beat", 2, burn)] },
);
f(
	"beat",
	"rare",
	"even road",
	"drum",
	"a war drum",
	"every third beat plays the next word for me",
	{ rules: [nth("beat", 3, { do: "write", n: 1 })] },
);
f(
	"beat",
	"rare",
	"even road",
	"clock",
	"a water clock",
	"while my hands are even, the end can only walk",
	{ bend: { calm: 0.96 } },
);
f(
	"beat",
	"turn",
	"even road",
	"heart",
	"a second heart",
	"whatever i do after a beat happens twice",
	{ rules: [on("beat", twice)] },
);
f(
	"beat",
	"rare",
	"even road",
	"bell",
	"a cracked bell",
	"two even words are a beat, and a beat rings in its ears",
	{
		curse: "a mistake rings as well: one letter more",
		rules: [on("beat", hold(0.5))],
		bend: { beat: 2, slip: 1 },
	},
);
f(
	"beat",
	"common",
	"even road",
	"tide",
	"a tide table",
	"every beat, the water falls and i am carried out",
	{ home: "harbour", rules: [on("beat", push(0.8))] },
);
f(
	"beat",
	"common",
	"the end",
	"bite",
	"a bite mark",
	"i know when it bites: a beat while it is close makes it miss",
	{
		home: "circus",
		rules: [
			{ on: "beat", when: "near", fx: [hold(4.5)] },
			nth("beat", 4, comma()),
		],
	},
);

// ---- fire and ice
f(
	"weather",
	"common",
	"fire",
	"smoke",
	"a smoke bomb",
	"when something burns, the end goes the long way round",
	{ rules: [on("fire", hold(6))] },
);
f(
	"weather",
	"common",
	"frost",
	"iceblade",
	"a blade of ice",
	"when something freezes, i slide",
	{ rules: [on("frost", push(5))] },
);
f(
	"weather",
	"common",
	"gap word",
	"scale",
	"a dragon scale",
	"burning is always one of the words",
	{ bend: { always: ["burning"] } },
);
f(
	"weather",
	"common",
	"gap word",
	"claw",
	"a yeti claw",
	"frozen is always one of the words",
	{ bend: { always: ["frozen"] } },
);
f(
	"weather",
	"common",
	"fire",
	"boiler",
	"a cracked boiler",
	"fire after ice is steam, and the end is lost in it",
	{
		rules: [
			{ on: "fire", when: "steam", fx: [hold(5)] },
			{ on: "frost", when: "steam", fx: [hold(6)] },
		],
	},
);
f(
	"weather",
	"common",
	"any",
	"coal",
	"a live coal",
	"eight clean words, and what is next catches fire",
	{ rules: [on("clean", burn)] },
);
f(
	"weather",
	"common",
	"gap",
	"coldfeet",
	"cold feet",
	"every other leap, i bring the winter down with me",
	{ rules: [nth("leap", 2, freeze)] },
);
f(
	"weather",
	"common",
	"fire",
	"fireflies",
	"a jar of fireflies",
	"every other fire shows me a dropped comma",
	{ rules: [nth("fire", 2, comma())] },
);
f(
	"weather",
	"rare",
	"fire",
	"fuse",
	"a long fuse",
	"fire makes my next deed happen twice",
	{ rules: [on("fire", twice)] },
);
f(
	"weather",
	"turn",
	"fire",
	"storm",
	"a two headed storm",
	"whatever burns also freezes, and what freezes burns",
	{ rules: [on("fire", as("frost")), on("frost", as("fire"))] },
);
f(
	"weather",
	"rare",
	"fire",
	"fever",
	"a fever",
	"every stretch ends in flames, and it burns its hands",
	{
		curse: "they singe me too: two letters a stretch",
		rules: [on("line", burn, hold(4), push(-2))],
	},
);
f(
	"weather",
	"common",
	"fire",
	"shelf",
	"a burning shelf",
	"when something burns, it falls and is a bridge",
	{ home: "library", rules: [on("fire", safe, push(3))] },
);
f(
	"weather",
	"common",
	"frost",
	"blackice",
	"black ice",
	"what freezes throws the end off its feet, every other time",
	{ home: "winter", rules: [nth("frost", 2, hold(8))] },
);

// ---- company
f(
	"herd",
	"common",
	"kind",
	"hand",
	"an open hand",
	"kind is always one of the words",
	{ bend: { always: ["kind"] } },
);
f(
	"herd",
	"common",
	"kind",
	"pack",
	"a pack at my heels",
	"each stretch, the end stops to count my friends",
	{
		rules: [
			{
				on: "line",
				when: "company",
				fx: [{ do: "hold", n: 0.4, per: "herd" }],
			},
		],
	},
);
f(
	"herd",
	"common",
	"kind",
	"shield",
	"a shared shield",
	"each new friend takes my next mistake",
	{ rules: [on("friend", spare())] },
);
f(
	"herd",
	"common",
	"kind",
	"saddle",
	"a war saddle",
	"a new friend carries me over what is next",
	{ rules: [on("friend", safe)] },
);
f(
	"herd",
	"common",
	"kind",
	"crest",
	"a family crest",
	"every other friend brings me a comma",
	{ rules: [nth("friend", 2, comma())] },
);
f(
	"herd",
	"common",
	"kind",
	"torch",
	"a torch for two",
	"my friends arrive burning",
	{ rules: [on("friend", burn)] },
);
f(
	"herd",
	"common",
	"gap",
	"flute",
	"a bone flute",
	"every fourth leap somebody follows",
	{ rules: [nth("leap", 4, as("friend"))] },
);
f(
	"herd",
	"common",
	"the end",
	"promise",
	"a blood promise",
	"when the end is close, a friend goes back for me",
	{
		rules: [
			{ on: "near", when: "company", fx: [{ do: "friend", n: -1 }, hold(7)] },
		],
	},
);
f(
	"herd",
	"rare",
	"kind",
	"feather",
	"a harpy feather",
	"when there are three with me, they type the small words",
	{ bend: { small: 2 } },
);
f(
	"herd",
	"turn",
	"kind",
	"crown",
	"a wolf crown",
	"nobody who joins me comes alone",
	{ twice: ["friend"] },
);
f(
	"herd",
	"rare",
	"any",
	"cub",
	"a demon on a rope",
	"once a stretch it bites the end",
	{
		curse: "it eats a comma each time, and bites me when there is none",
		rules: [
			{ on: "line", when: "comma", fx: [comma(-1), hold(7)] },
			{ on: "line", when: "broke", fx: [push(-2)] },
		],
	},
);
f(
	"herd",
	"common",
	"any",
	"guide",
	"a local guide",
	"every third favour from a place is a person",
	{ rules: [nth("place", 3, as("friend"))] },
);
f(
	"herd",
	"common",
	"kind",
	"twin",
	"a twin in the glass",
	"every other friend is there twice",
	{
		home: "mirror",
		rules: [nth("friend", 2, { do: "friend", n: 1 }, push(2), hold(2))],
	},
);

// ---- lanes and leaps
f(
	"lanes",
	"common",
	"lanes",
	"heel",
	"a spring heel",
	"changing lane is a leap",
	{ rules: [on("hop", as("leap"))] },
);
f(
	"lanes",
	"common",
	"lanes",
	"hook",
	"a chain hook",
	"i pull the lane i leave from under the end",
	{ rules: [on("hop", hold(9))] },
);
f(
	"lanes",
	"common",
	"lanes",
	"barefoot",
	"bare feet",
	"i change lane and nobody hears it",
	{ bend: { freeHop: true } },
);
f(
	"lanes",
	"common",
	"lanes",
	"map",
	"half a map",
	"there is a third lane that nobody drew",
	{ bend: { third: true } },
);
f(
	"lanes",
	"common",
	"lanes",
	"lives",
	"nine lives",
	"a change of lane forgives a mistake",
	{ rules: [on("hop", spare())] },
);
f(
	"lanes",
	"common",
	"lanes",
	"glove",
	"a thieving glove",
	"every other change of lane finds a comma",
	{ rules: [nth("hop", 2, comma())] },
);
f(
	"lanes",
	"common",
	"gap",
	"boots",
	"heavy boots",
	"i land, and the end loses its footing",
	{ rules: [on("leap", hold(6.5))] },
);
f(
	"lanes",
	"common",
	"lanes",
	"cloak",
	"a winter cloak",
	"every other change of lane lets the frost in",
	{ rules: [nth("hop", 2, freeze)] },
);
f(
	"lanes",
	"rare",
	"gap",
	"wing",
	"a stolen wing",
	"every other leap carries me over a word",
	{ rules: [nth("leap", 2, { do: "write", n: 1 })] },
);
f(
	"lanes",
	"turn",
	"lanes",
	"secondshadow",
	"a second shadow",
	"i am in the lane beside me too, and take what lies there",
	{ bend: { both: true }, twice: ["hop"] },
);
f(
	"lanes",
	"rare",
	"lanes",
	"soles",
	"hot soles",
	"a change of lane carries me on",
	{
		curse: "standing still burns: two letters for each step in the same lane",
		rules: [on("hop", push(7))],
		bend: { still: 2 },
	},
);
f(
	"lanes",
	"common",
	"lanes",
	"scythe",
	"a scythe",
	"every other change of lane cuts me a way through",
	{ home: "field", rules: [nth("hop", 2, safe, push(7))] },
);

// ---- tempting the end
f(
	"brink",
	"common",
	"the end",
	"flag",
	"a red flag",
	"two commas each time i get away",
	{ rules: [nth("dare", 1, comma(2))] },
);
f(
	"brink",
	"common",
	"the end",
	"cape",
	"a torn cape",
	"when it reaches for me, a change of lane makes it miss",
	{ rules: [{ on: "hop", when: "near", fx: [hold(6)] }] },
);
f(
	"brink",
	"common",
	"the end",
	"shadow",
	"a long shadow",
	"close begins further away",
	{ bend: { near: 13 } },
);
f(
	"brink",
	"common",
	"the end",
	"mask",
	"a mirror mask",
	"when it comes close, it stops to look at itself",
	{ rules: [on("near", hold(4))] },
);
f(
	"brink",
	"common",
	"the end",
	"burntbridge",
	"a burnt bridge",
	"getting away sets the road on fire",
	{ rules: [on("dare", burn, push(4.5))] },
);
f(
	"brink",
	"common",
	"the end",
	"flare",
	"a signal flare",
	"when it comes close, somebody runs towards me",
	{ rules: [on("near", as("friend"))] },
);
f(
	"brink",
	"common",
	"the end",
	"faith",
	"a leap of faith",
	"getting away is a leap, and a long one",
	{ rules: [on("dare", as("leap"), push(4))] },
);
f(
	"brink",
	"rare",
	"the end",
	"fang",
	"a broken fang",
	"each time i get away it is slower for good",
	{ rules: [on("dare", { do: "slow", n: 0.005 })] },
);
f(
	"brink",
	"rare",
	"any",
	"scar",
	"an old scar",
	"close, or with something of mine, it is held longer by all i do",
	{ bend: { scar: 1.8 } },
);
f(
	"brink",
	"turn",
	"the end",
	"deathwish",
	"a death wish",
	"while it is close, everything i do happens twice",
	{ twice: "near" },
);
f(
	"brink",
	"rare",
	"the end",
	"chain",
	"a short chain",
	"it is tied to me, and each stretch it trips",
	{
		curse: "i can never be far ahead of it",
		rules: [on("line", hold(3))],
		bend: { cap: 24 },
	},
);
f(
	"brink",
	"common",
	"any",
	"omen",
	"a bad omen",
	"when a place turns on me, it turns on the end first",
	{ rules: [on("trouble", hold(8))] },
);
f(
	"brink",
	"common",
	"any",
	"lamp",
	"a black lamp",
	"while nothing burns, the end has to feel its way",
	{ home: "nursery", bend: { dark: 0.95 } },
);

export const FINDS: Record<string, Find> = Object.fromEntries(
	out.map((x) => [x.id, x]),
);
export const FIND_LIST = out.map((x) => x.id);
const deedsOf = (x: Find): Set<Deed> =>
	new Set<Deed>([
		...(x.rules ?? []).map((r) => r.on),
		...(Array.isArray(x.twice) ? x.twice : []),
	]);
const bends: Partial<Record<keyof Bend, Deed>> = {
	long: "long",
	even: "beat",
	beat: "beat",
	near: "near",
	cap: "near",
	freeHop: "hop",
	third: "hop",
	both: "hop",
	wordy: "long",
};
/** What a find makes more of. */
export function makes(x: Find): Set<Deed> {
	const o = new Set<Deed>();
	for (const r of x.rules ?? []) {
		for (const e of r.fx) {
			if (e.do === "deed") {
				o.add(e.deed);
			}
			if (e.do === "sky") {
				o.add(e.what);
			}
			if (e.do === "twice") {
				o.add(r.on);
			}
		}
	}
	for (const k of Object.keys(x.bend ?? {}) as (keyof Bend)[]) {
		const d = bends[k];
		if (d) {
			o.add(d);
		}
	}
	for (const w of x.bend?.always ?? []) {
		o.add(w === "burning" ? "fire" : w === "frozen" ? "frost" : "friend");
	}
	if (x.bend?.near || x.bend?.cap) {
		o.add("dare");
	}
	if (Array.isArray(x.twice)) {
		for (const d of x.twice) {
			o.add(d);
		}
	}
	return o;
}
/**
 * One feeds the other, by the rules alone. A guess that hands can make while
 * running; what it is really worth is measured.
 */
export const feeds = (a: Find, b: Find): boolean => {
	const need = deedsOf(b);
	for (const d of makes(a)) {
		if (need.has(d)) {
			return true;
		}
	}
	return false;
};
