// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What the lanes say. Each clause is something happening to me now, and those
 * side by side are ways of getting through the same thing. Of somebody big only
 * the part that matters is there: a hand, a jaw, a tail. Somebody small is
 * there whole, and within reach. {closing} is what the part is doing; when a
 * word is true of its owner, that word stands there instead: under a {closing}
 * hand, under a burning hand.
 */
import type { PlaceId } from "./content";

const cut = (s: string) => s.split("|");
type Kind = "up" | "over" | "down" | "in" | "on" | "teeth" | "near";
type Parts = Partial<Record<Kind, string[]>>;
const parts = (o: Partial<Record<Kind, string>>): Parts =>
	Object.fromEntries(Object.entries(o).map(([k, v]) => [k, cut(v)]));
/** How I get past it, by the rules, and which of its clauses that is. */
const KIND: Record<string, Kind> = {
	climb: "up",
	ladder: "up",
	step: "over",
	slide: "down",
	swim: "in",
	through: "in",
	carry: "on",
	bite: "teeth",
	nip: "teeth",
};
/**
 * Somebody big. `ways` are the other ways past the same one: what the lane
 * beside it says, when nobody stands there.
 */
const BIG: Record<string, { parts: Parts; ways: string[] }> = {
	demon: {
		ways: cut(
			"over the wrist|between the fingers|under the rope|round the thumb",
		),
		parts: parts({
			up: "up a {bent} arm|climbing a {long} arm|over {cold} knuckles",
			over: "over {cold} knuckles",
			near: "under a {closing} hand|between {slow} fingers|past a {painted} mask|round a {heavy} wrist|over a {turning} palm|along a {tight} rope|down a {hanging} sleeve",
			teeth:
				"out of a {closing} hand|under a {closing} hand|between {tight} fingers",
			on: "on a {lifted} hand|riding a {lifted} hand",
			in: "through a {thin} mask|into a {hollow} mask and out",
			down: "down a {long} arm|sliding off a {smooth} horn",
		}),
	},
	whale: {
		ways: cut(
			"over the harpoons|under the rain|between the ropes|round the tail",
		),
		parts: parts({
			up: "up a {rising} tail|over a {rising} back|climbing a {torn} net",
			near: "under a {passing} belly|past a {white} eye|beneath a {falling} tail",
			teeth: "out of a {shutting} jaw|under a {falling} tail",
			on: "on a {rolling} back|holding a {trailing} rope|riding a {rolling} back",
			in: "through a {falling} sea|under a {breaking} wave|into a {dark} throat and out",
			down: "down a {long} tail|sliding off a {smooth} flank",
		}),
	},
	boar: {
		ways: cut(
			"over the fence|under the bell|between the tusks|round the hooves",
		),
		parts: parts({
			up: "up a {splintered} gate|over a {torn} fence|climbing {matted} bristles",
			near: "past a {lowered} tusk|under a {swinging} bell|between {digging} hooves",
			teeth:
				"over a {lowered} tusk|between {digging} hooves|under a {hooked} tusk",
			on: "on a {charging} back|holding a {broken} gate|riding a {broken} gate",
			in: "through a {broken} gate|into {matted} bristles",
			down: "down a {bristling} back|sliding off a {curved} tusk",
		}),
	},
	mech: {
		ways: cut("between the legs|under the ivy|over the foot|round the boiler"),
		parts: parts({
			up: "up a {riveted} leg|over a {turning} shoulder|climbing a {hot} pipe",
			near: "under a {falling} hammer|past a {searching} eye|between {walking} legs",
			teeth:
				"under a {falling} hammer|round a {grinding} fist|out of a {closing} fist",
			on: "on a {moving} shoulder|riding a {rising} fist",
			in: "through a {rusted} chest|into a {cold} boiler and out",
			down: "down a {hanging} cable|sliding down a {bent} arm",
		}),
	},
	dragon: {
		ways: cut("under the jaw|over the stairs|between the pines|round the lamp"),
		parts: parts({
			up: "up a {crumbling} stair|over {shifting} slates|climbing a {folded} wing",
			near: "under a {folding} wing|past a {smoking} nostril|between {parted} teeth",
			teeth:
				"through a {closing} jaw|between {parted} teeth|under a {snapping} jaw",
			on: "on a {rising} wing|riding a {rising} wing",
			in: "through a {torn} wing|into a {hot} throat and out",
			down: "down a {steep} spine|sliding down a {scaled} tail",
		}),
	},
	shrine: {
		ways: cut(
			"under the bell|over the offerings|between the steps|round the gate",
		),
		parts: parts({
			up: "up {cracked} steps|over a {leaning} gate|climbing a {red} beam",
			near: "under a {swinging} bell|between {walking} pillars|past a {standing} gate",
			teeth: "between {closing} doors|under a {falling} beam",
			on: "on a {walking} roof|riding a {walking} roof",
			in: "through a {torn} screen|between {open} doors",
			down: "down a {steep} roof|sliding off {loose} tiles",
		}),
	},
	moon: {
		ways: cut(
			"over the nails|between the craters|round the rim|under the glow",
		),
		parts: parts({
			up: "up a {cold} crater|over a {nailed} crack|climbing {bent} nails",
			near: "under a {sinking} moon|round the {dark} side|past a {nailed} crack",
			teeth: "over a {closing} crack|under a {sinking} moon",
			on: "on a {turning} moon|riding a {turning} moon",
			in: "through a {hollow} moon|into a {deep} crack and out",
			down: "down a {white} slope|sliding round a {smooth} rim",
		}),
	},
	kite: {
		ways: cut("under the tail|over the string|between the ribs|round the knot"),
		parts: parts({
			up: "up a {shaking} string|over a {dipping} wing|climbing a {long} tail",
			near: "under a {diving} kite|past a {whipping} tail|round a {tight} string",
			teeth: "under a {diving} kite|past a {whipping} tail",
			on: "on a {climbing} string|holding a {whipping} tail|riding a {climbing} kite",
			in: "through a {torn} wing|into a {folded} wing and out",
			down: "down a {slack} string|sliding down a {long} tail",
		}),
	},
	tree: {
		ways: cut(
			"between the keys|over the roots|under the leaves|round the gate",
		),
		parts: parts({
			up: "up a {split} trunk|over a {reaching} root|climbing {low} branches",
			near: "under a {reaching} branch|past a {watching} eye|between {hanging} keys",
			teeth: "over a {closing} root|under a {falling} branch",
			on: "on a {bending} branch|holding a {bending} branch|riding a {bending} branch",
			in: "through a {hollow} trunk|into a {hollow} trunk and out",
			down: "down a {smooth} trunk|sliding down a {long} root",
		}),
	},
	train: {
		ways: cut(
			"along the ribs|over the couplings|under the lamp|between the wheels",
		),
		parts: parts({
			up: "up a {swaying} ladder|over a {rocking} roof|climbing a {hot} boiler",
			near: "past {screaming} wheels|under a {white} lamp|between {moving} carriages",
			teeth: "between {closing} doors|past {screaming} wheels",
			on: "on a {rocking} roof|holding a {cold} rail|riding a {rocking} roof",
			in: "through a {empty} carriage|into a {lit} window and out",
			down: "down a {long} roof|sliding along a {cold} rail",
		}),
	},
	samurai: {
		ways: cut(
			"between the roofs|over the scabbard|under the lamps|round the heel",
		),
		parts: parts({
			up: "up a {raised} blade|over a {tiled} shoulder|climbing a {steep} roof",
			near: "under a {falling} sword|past {lit} windows|round a {planted} heel",
			teeth: "under a {falling} sword|past a {turning} blade",
			on: "on a {resting} blade|riding a {tiled} shoulder",
			in: "through a {sliding} door|into a {lit} hall and out",
			down: "down a {long} blade|sliding off a {steep} roof",
		}),
	},
	harpy: {
		ways: cut(
			"under the wing|between the feathers|over the claws|round the nest",
		),
		parts: parts({
			up: "up a {beating} wing|over a {spread} wing|climbing {loose} feathers",
			over: "over a {spread} wing|jumping a {folded} wing",
			near: "under a {beating} wing|past a {reaching} claw|between {falling} feathers|round a {turning} wing",
			teeth:
				"between {closing} claws|out of a {closing} claw|under a {diving} claw",
			on: "on a {lifted} wing|holding a {climbing} claw|riding a {lifted} wing",
			in: "through a {folding} wing|under a {folding} wing",
			down: "down a {long} feather|sliding off a {smooth} wing",
		}),
	},
	shark: {
		ways: cut(
			"over the splash|under the fin|between two rows of teeth|round the gills",
		),
		parts: parts({
			up: "up a {rising} back|over a {cutting} fin|climbing a {rough} back",
			over: "over a {cutting} fin|jumping a {breaking} splash",
			near: "past a {cutting} fin|under a {breaking} splash|round a {circling} fin|ahead of a {circling} fin",
			teeth:
				"between {closing} teeth|out of a {closing} jaw|over a {rising} jaw",
			on: "holding a {cutting} fin|on a {rolling} back|riding a {rising} back",
			in: "through a {breaking} splash|into a {wide} jaw and out",
			down: "down a {rough} back|sliding off a {cutting} fin",
		}),
	},
	river: {
		ways: cut(
			"over the chimneys|between the roofs|under the spray|along the bank",
		),
		parts: parts({
			up: "up a {standing} wave|over a {rising} coil",
			near: "under a {hanging} wave|past a {drowned} window|along a {high} bank",
			teeth: "out of a {closing} coil|under a {falling} wave",
			on: "on a {slow} wave|riding a {long} coil",
			in: "through a {drowned} street|under a {falling} wave|into a {dark} coil and out",
			down: "down a {long} coil|sliding down a {still} wave",
		}),
	},
};
/**
 * Small by the numbers, and huge to look at: they live by their size until I
 * call them tiny.
 */
export const large = (noun: string, size: number): boolean =>
	size > 0 || (size > -2 && (noun === "harpy" || noun === "shark"));
/**
 * Somebody small, whole and in reach. {} is only there when a word is true of
 * them.
 */
const SMALL: Record<string, Parts> = {
	wolf: parts({
		teeth:
			"with a {} wolf at my heel|outrunning a {} wolf|out of reach of a {} wolf",
		near: "beside a {running} wolf|under the nose of a {} wolf|with a {} wolf at my side|past a {listening} wolf",
		over: "over a {crouching} wolf|jumping a {crouching} wolf",
		on: "riding a {running} wolf|holding a {running} wolf",
		down: "sliding past a {stiff} wolf|across a {stiff} wolf",
		in: "through a {thin} wolf|tearing a {thin} wolf open",
	}),
	scarecrow: parts({
		teeth: "out of the arms of a {} scarecrow",
		near: "as a {} scarecrow turns|in reach of a {} scarecrow|past a {turning} scarecrow",
		over: "over a {fallen} scarecrow|jumping a {fallen} scarecrow",
		on: "with a {} scarecrow holding on",
		down: "sliding under a {} scarecrow",
		in: "through a {ragged} scarecrow",
	}),
	slime: parts({
		teeth: "with a {} slime on my boot|jumping a {} slime",
		near: "round a {spreading} slime|under a {dripping} slime|between two halves of a {} slime|past a {swelling} slime",
		over: "over a {spreading} slime|jumping a {} slime",
		on: "on a {bouncing} slime",
		down: "sliding on a {} slime|across a {stiff} slime",
		in: "through a {} slime and up|swimming a {} slime",
	}),
	harpy: parts({
		teeth: "ducking a {diving} harpy|with a {} harpy in my hair",
		near: "under a {circling} harpy|as a {} harpy turns|ducking a {} harpy",
		over: "over a {folded} harpy|jumping a {folded} harpy",
		on: "holding a {climbing} harpy|under a {climbing} harpy",
		down: "sliding under a {} harpy",
		in: "through a {folded} harpy|tearing a {} harpy open",
	}),
	lantern: parts({
		teeth: "ducking a {swinging} lantern",
		near: "ducking a {swinging} lantern|as a {} lantern swings|too close to a {} lantern",
		over: "over a {dropped} lantern|kicking over a {} lantern",
		on: "swinging a {} lantern|holding up a {} lantern",
		down: "sliding past a {} lantern",
		in: "through a {broken} lantern",
	}),
	spider: parts({
		teeth: "with a {} spider on my back|shaking off a {} spider",
		near: "between the knees of a {} spider|under a {sewing} spider|as a {} spider sews",
		over: "jumping a {sewing} spider|over a {sewing} spider",
		on: "on the thread of a {} spider",
		down: "down the thread of a {} spider",
		in: "through the web of a {} spider",
	}),
	ghost: parts({
		teeth: "as a {} ghost slams shut|out of a {closing} ghost",
		near: "as a {} ghost swings open|before a {} ghost can shut|past a {closing} ghost",
		over: "over the step of a {} ghost",
		on: "swinging on a {} ghost",
		down: "sliding under a {} ghost",
		in: "through a {closing} ghost|into a {} ghost and out",
	}),
	wisp: parts({
		teeth: "with a {} wisp in my sleeve",
		near: "with a {} wisp in my face|chasing a {} wisp|as a {} wisp goes by",
		over: "over a {} wisp at speed|jumping a {} wisp",
		on: "chasing a {} wisp|with a {} wisp ahead of me",
		down: "sliding after a {} wisp",
		in: "through a {} wisp",
	}),
	shark: parts({
		teeth: "with a {} shark under me|jumping a {rising} shark",
		near: "ahead of a {circling} shark|beside the fin of a {} shark",
		over: "over a {rising} shark|jumping a {rising} shark",
		on: "holding the fin of a {} shark",
		down: "sliding over a {} shark",
		in: "through the splash of a {} shark",
	}),
	hornet: parts({
		teeth: "with a {} hornet at my ear|swatting a {} hornet",
		near: "with a {} hornet at my ear|ducking a {} hornet",
		over: "jumping a {} hornet|over a {low} hornet",
		on: "after a {} hornet",
		down: "sliding under a {} hornet",
		in: "through a {thin} hornet",
	}),
	yeti: parts({
		teeth: "out of the arms of a {} yeti",
		near: "as a {} yeti reaches out|under the arm of a {} yeti|past a {melting} yeti",
		over: "over a {} yeti in the snow",
		on: "in the arms of a {} yeti|holding a {} yeti by the hand",
		down: "sliding past a {} yeti|across a {} yeti",
		in: "through a {melting} yeti",
	}),
	firefly: parts({
		teeth: "with a {} firefly in my collar",
		near: "with a {} firefly in my hand|as a {} firefly lights|chasing a {} firefly",
		over: "over a {} firefly at speed|jumping a {} firefly",
		on: "chasing a {} firefly",
		down: "sliding after a {} firefly",
		in: "through a {} firefly",
	}),
};
/** The place itself, happening. At least seven different first letters each. */
export const SCENERY: Record<PlaceId, string[]> = {
	field: cut(
		"under falling wires|over a snapped cable|through flying straw|between leaning letters|along a swinging wire|round a turning sail|past my own footprints|into the straw and out|down a ditch at speed|beside my own shadow|across a burning strip",
	),
	library: cut(
		"under a falling shelf|over sliding books|between closing covers|through a storm of pages|along a tipping shelf|past a page about me|into a gap in the books|down a rolling ladder|round a toppling stack|across a turning page",
	),
	harbour: cut(
		"under a breaking wave|over a swinging anchor|between grinding hulls|along a snapping chain|past a ship coming through|down a flooding stair|round a rolling buoy|into the spray and out|across a sinking jetty|through standing rain",
	),
	winter: cut(
		"under frozen lightning|over cracking ice|through hanging snow|between stopped birds|along a spreading crack|past my own cold breath|down a sliding drift|round a stopped wave|into the white and out|across a lake that gives",
	),
	nursery: cut(
		"under a closed eye|over a turning wrist|between two breaths|through a long sigh|along a trembling lash|past a hand that shuts|round a slow knuckle|down a moving fold|into the dark and out|across a rising chest",
	),
	circus: cut(
		"over the teeth|under the jaw|between two bites|along the tongue|through falling embers|past an opening cage|round the edge of the fire|down the gums|into a gap in the teeth|across a cracking floor",
	),
	valley: cut(
		"under a swinging bell|over the drop|through rising leaves|between my own echoes|along a crumbling ledge|past my own voice|round a falling stone|down a broken stair|into a cloud and out|across a missing arch",
	),
	mirror: cut(
		"under myself|over my own feet|through my reflection|between up and down|along the waterline|past me going the other way|round half a stair|down into the sky|into the water and out|across a spreading ring",
	),
	last: cut(
		"under the full stop|over falling print|through loosening letters|between the last words|along a tearing margin|past the last comma|round a hole in the line|down a breaking line|into a blank and out|across a page being pulled",
	),
};
/** If all else is taken: every letter that a way of going can begin with. */
const PLAIN: Record<Kind | "any", string[]> = {
	up: ["climbing a N", "up and over a N", "over a N"],
	over: [
		"vaulting a N",
		"jumping a N",
		"clearing a N",
		"kicking off a N",
		"up and over a N",
		"leaping a N",
	],
	down: [
		"sliding off a N",
		"bouncing off a N",
		"glancing off a N",
		"tumbling over a N",
		"wheeling round a N",
		"down and past a N",
		"past a N on my back",
	],
	in: [
		"straight through a N",
		"through a N",
		"into a N and out",
		"bursting a N",
		"tearing a N open",
	],
	on: ["riding a N", "holding on to a N", "carried by a N", "on a N"],
	teeth: [
		"shaking off a N",
		"ducking a N",
		"losing a N",
		"out of reach of a N",
	],
	near: [
		"dodging a N",
		"swerving round a N",
		"brushing past a N",
		"inches from a N",
		"just missing a N",
		"too close to a N",
		"ducking a N",
		"a step ahead of a N",
	],
	any: [
		"past a N",
		"under a N",
		"round a N",
		"behind a N",
		"with a N at my side",
		"along with a N",
		"over a N",
		"down past a N",
		"through a N",
		"in with a N",
	],
};
export interface About {
	noun: string;
	/** True of it, and not of everybody here. */
	word: string;
	big: boolean;
	how: string;
}
/**
 * The clause for somebody: its first letter is not in `used`, it is under
 * `most` letters if one is, and it has not been on the road if one has not.
 * `seen` is what has been, the last first, and `last` the word that the clause
 * before it in this lane begins with.
 */
export function clause(
	x: About,
	used: ReadonlySet<string>,
	seen: ReadonlySet<string>,
	most: number,
	last = "",
): string {
	const kind = KIND[x.how] ?? "near";
	const word = x.word === "asleep" ? "sleeping" : x.word;
	const own = x.big ? BIG[x.noun]?.parts : SMALL[x.noun];
	const say = (t: string) =>
		t
			.replace(/\{(\w*)\} /, (_, d: string) =>
				word || d ? `${word || d} ` : "",
			)
			.replace(/\ba N\b/, `a ${word ? `${word} ` : ""}${x.noun}`)
			.replace(/\ba (?=[aeiou])/g, "an ");
	const free = (xs: readonly string[] = []) =>
		xs.map(say).filter((t) => !used.has(t[0]));
	const turn = (xs: string[]) => {
		const k = (seen.size * 5 + x.noun.length) % (xs.length || 1);
		return [...xs.slice(k), ...xs.slice(0, k)];
	};
	const mine = free(own?.[kind]);
	const more = x.big
		? [...free(own?.near), ...free(BIG[x.noun]?.ways)]
		: turn(free(PLAIN[kind]));
	const fits = (t: string) => t.length <= most;
	const fresh = (t: string) => !seen.has(t);
	const all = [...mine, ...more];
	const other = (t: string) => t.split(" ")[0] !== last;
	const news = [
		...all.filter((t) => fits(t) && fresh(t) && other(t)),
		...all.filter((t) => fits(t) && fresh(t)),
		...mine.filter(fresh),
	];
	if (news.length) {
		return news[0];
	}
	// all of it has been said: what was said longest ago
	const old = [...seen];
	const one = (all.some(fits) ? all.filter(fits) : all).sort(
		(p, q) => old.indexOf(q) - old.indexOf(p),
	)[0];
	return one ?? free(PLAIN[kind])[0] ?? (free(PLAIN.any)[0] as string);
}
/**
 * Nobody stands there: another way past whoever stands beside it, or the place.
 * `from` is where in the list to begin.
 */
export function empty(
	place: PlaceId,
	beside: string | null,
	from: string,
	used: ReadonlySet<string>,
	seen: ReadonlySet<string>,
	most: number,
): string {
	const all = SCENERY[place];
	const k = Math.max(0, all.indexOf(from));
	const ring = [...all.slice(k), ...all.slice(0, k)].filter(
		(t) => !used.has(t[0]),
	);
	const ways = (beside ? (BIG[beside]?.ways ?? []) : []).filter(
		(t) => !used.has(t[0]) && !seen.has(t),
	);
	const old = [...seen];
	return (
		ways[0] ??
		ring.find((t) => !seen.has(t) && t.length <= most) ??
		ring.find((t) => !seen.has(t)) ??
		[...ring].sort((p, q) => old.indexOf(q) - old.indexOf(p))[0]
	);
}
