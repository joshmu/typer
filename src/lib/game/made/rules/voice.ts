// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Everything the road can say. Data only: tell.ts picks and joins.
 *
 * The road is one long sentence, and I am the one it is about. The end is a
 * full stop that wants to finish it. Between two choices it always goes: LINK,
 * RESULT, then SETUP. so | i climb it because down is worse | into a demon that
 * is [ iron / wet / tiny ] The link is known before the choice, so the eye can
 * read on. The result says who did what to whom because of the word just typed.
 * The setup names the next thing and ends where a word goes.
 *
 * How it is said: somebody being hunted gives a plain account of it. An absurd
 * thing is a fact like any other. Nobody explains, nobody shouts, nobody is
 * cute. What is sad is said once. Every line is lower case a to z and spaces,
 * present tense, and true of the picture. It never names a creature that is not
 * there. N is who the clause is about, M is the other one, W is a word that is
 * true of me, H is what the end takes from me. Results are written with "the
 * N", and tell.ts says "it" when that is clear, and "which" when the link was
 * "which". So a line should not say "it" of anything but N. It also has to make
 * sense after "so" and after "and".
 *
 * Marks, never typed: a > b > c something that goes on: a the first time in a
 * run, then b, then c, then never again. +line only while the end has taken
 * nothing. -line only once it has.
 * ~line goes on from something I did: "so i step over it | and leave it". ^line
 * goes on from plain movement: "so i step over it | into a demon".
 */
import type { Axis } from "../../contract";
import type { HeroId } from "./paths";
import type { UpId } from "./upgrades";

const cut = (s: string) =>
	s
		.split(/[|\n]/)
		.map((x) => x.trim())
		.filter(Boolean);
export type Pole = `${Axis}${"+" | "-"}`;

/**
 * Said by the link: this came of that. The others are for when the way on needs
 * another first letter.
 */
export const LINKS = {
	so: "so",
	and: "and",
	which: "which",
	until: "until",
	but: "but",
	because: "because",
	where: "where",
} as const;
export const SPARE = [
	"then",
	"now",
	"of course",
	"no wonder",
	"meanwhile",
	"right away",
];

// ------------------------------------------------------------------ results

/** The first words of a run, after the first one ever. */
export const OPENERS =
	cut(`on the night i am finished|because i would not stop|since nobody told me to stop|instead of dying|one page before the end|long after i should stop
	while the end clears its throat|as the end begins to read|when the lights go out|with the end one street away|with my name half written|before i can finish the word|the night the story ends|with everything i own on|for reasons of its own`);
/** Before the word that came true instead of the one I said. */
export const MIRRORED = cut("i mean|or rather");

/** I get to a thing, and this is how I get past it. */
export const MEET: Record<string, string[]> = {
	step: cut(
		`i jump the N|i step over the N|i barely break step|i am past the N already|i take the N in one step|i go over the N at speed|i clear the N easily|i jump the N and land running|i step over the N without a word|i am over the N before it knows|i step over the N and it looks up|i step over the N like a threshold|one stride and the N is behind me`,
	),
	climb: cut(
		"it is all handholds|up i go|i go up the N|i climb the N by hand|i do not look down|the N has good handholds|i go up the N in the dark|the N is a long way up|hand over hand i go up|i climb the N by the scars|i climb the N and it lets me|i climb the N because down is worse|i climb the N and see home > i climb the N and home is smaller > i climb the N and home is gone",
	),
	ladder: cut(
		"the N has bolts enough|i climb the N by its rivets|i go up the N rung by rung|i climb the N and it rings like a hull|the N has rungs and i use them all",
	),
	slide: cut(
		"i go down fast|i let go|the N takes my feet|i go down the N sideways|i slide off the N|i slide over the N|i let go and slide|i go over the N on my back|i cross the N without one step|i slide the length of the N|there are faces under the ice|i slide over the N and cannot stop|the N is glass and i am late",
	),
	swim: cut(
		"i sink and kick|i go under|i swim the N|i come up for air|the N is cold all the way|i swim under the N|i swim the N in the dark|the N closes over me|the N tries to keep me|i swim the N with my eyes open|the N is deeper than the map says|i swim the N and come up elsewhere|i swim the N and count to ten > i swim the N and count to forty > i swim the N and stop counting",
	),
	through: cut(
		"i go through the N|the N was only paper|the N opens like a door|the N tears and i am out|i go straight through the N|i tear through the N|i walk through the N|the N lets the light in|i leave my shape in the N|i open the N and walk out|i go through the N like bad news|i read the N on my way through|i step into the N and out again",
	),
	carry: cut(
		"the N takes me on|i hold on|the N goes my way|i ride the N bareback|the N takes me with it|the N lets me hold on|the N takes my weight|the N kneels and i get on|the N runs for both of us|the N carries me and does not ask|the N carries me until i can stand|the N carries me for nothing|the N carries me and i nearly sleep|the N knows the way and says so",
	),
	tiptoe: cut(
		"i walk on glass|i go on tiptoe|i do not breathe|i hold my breath|i let the N sleep|i pass the N like weather|the N sleeps and i pass|i tread on nothing|i creep past the N|i pass and do not breathe|i go by without a word|i creep past the N and it dreams on|the N turns over and i wait|i pass so close i hear the N dream|i put each foot down like glass|i creep past the N and it says a name > i creep past the N and it says my name",
	),
	bite: cut(
		"the N is quicker|the N bites to the bone|the N has my arm|the N gets my sleeve|the N bites and holds on|the N has teeth and i have legs|i give the N a sleeve to keep|the N lets go and i do not ask why|i get past the N but not all of me|the N takes a piece of my coat",
	),
	nip: cut(
		"the N gets my heel|the N snaps at me|the N is small and means it|i jump the N and it jumps too|the N gets a taste of me|the N draws a little blood|the N has me by the bootlace",
	),
	singe: cut(
		"i smell burning|the N burns my sleeve off|the N burns my hand|the N leaves its mark on me|i pass the N too close|i go by the N with my coat alight|i smell burning and it is me|the N burns me and lights the way",
	),
	ring: cut(
		"the N tells|the N tells on me|the N calls my name|the N gives me away|the N says where i am|the N tells the end everything|now the end knows where i am|the N shouts and the end looks up|the N has told the end my name",
	),
	pass: cut(
		"neither looks|i edge past the N|i go round the N|neither of us looks|the N lets me by|we let each other be|the N has its own troubles|the N is running from it too|we pass like strangers|i nod to the N and it nods back|i do not ask the N anything|the N looks at me and thinks again",
	),
	warm: cut(
		"the N only warms my W hands|i hold my W hands to the N|for once the N is welcome|i stand by the N a second too long|the N is the first warm thing today",
	),
	tooth: cut(
		"the N breaks a tooth on me|the N bites W and thinks again|the N finds out i am W|i am too W for the N",
	),
	share: cut(
		"i give the N what i have|the N eats out of my hand|i feed the N and it lets me by|the N cannot bite a W face|i share the last of it with the N",
	),
	gone: cut(
		"the N is not there now|nothing is left of the N|i step through what is left|the N is a mark on the road|so much for the N",
	),
	ash: cut("the N sets my W coat alight|i burn like a page by the N"),
	mush: cut("the N soaks me and i am only W|i come apart in the N"),
	ice: cut("the N freezes me where i stand"),
	steam: cut("i go by the N in my own steam"),
};
/**
 * Lines that belong to one creature. Their histories are in the pictures: a
 * samurai whose armour is a castle with people living in it, a ghost that is a
 * front door, a harpy folded out of a letter.
 */
export const BY: Record<string, Partial<Record<string, string[]>>> = {
	wolf: {
		bite: cut("the N has wanted this all night|the N does what it is for"),
		carry: cut("the N runs and i lie flat"),
		climb: cut("i go up the N by the fur"),
		tiptoe: cut("i pass the N and its ears move"),
	},
	demon: {
		tiptoe: cut("i creep under its hand|the N smiles behind its mask"),
		climb: cut("i climb the N by its rope|i climb the N and its mask slips"),
		bite: cut("the N takes its mask off"),
		carry: cut("the N takes off its mask for me"),
	},
	scarecrow: {
		pass: cut(
			"the N has moved since i looked|the N stands the wrong way round",
		),
		tiptoe: cut("the N was facing the other way"),
		bite: cut("the N was not holding a stick"),
		climb: cut("i climb the N and it leans to help"),
	},
	whale: {
		climb: cut(
			"i climb the N by its harpoons|i climb the N by the ropes of lost boats",
		),
		swim: cut("it rains under the N and i swim"),
		carry: cut("one of the boats on the N has a seat"),
		slide: cut("i slide off the N like rain"),
	},
	slime: {
		swim: cut("i swim the N and pass somebody"),
		step: cut("i step over the N and its helmet"),
		climb: cut("there is somebody in the N and i wave"),
		bite: cut("the N tries me for size"),
	},
	harpy: {
		ring: cut("the N reads out my name|the N reads me aloud"),
		through: cut("i read the N and wish i had not"),
		climb: cut("i go up between its claws"),
		carry: cut("i ride up on one wing"),
		step: cut("i go under the wing and over the N"),
	},
	boar: {
		ring: cut("the bell in the N will not stop"),
		climb: cut("i climb the fence the N wears"),
		bite: cut("the N comes through like a village"),
		carry: cut("i ride the N by its garden gate"),
	},
	mech: {
		ladder: cut("i climb the N by the ivy"),
		ring: cut("the siren on the N still works"),
		carry: cut("the N has new orders and i am them"),
		tiptoe: cut("the N sleeps at its post"),
		climb: cut("i go under the hammer and up"),
		pass: cut("the N asks which side i am on"),
	},
	dragon: {
		climb: cut("i take the stairs up its back|i run out through its jaw"),
		tiptoe: cut("i cross the N as if it were land"),
		singe: cut("somebody left the N lit"),
		ring: cut("the pines on the N shake"),
	},
	lantern: {
		singe: cut("the flame in the N leans at me"),
		step: cut("i step over the N and my shadow jumps"),
		pass: cut("the N watches me with its one flame"),
	},
	spider: {
		nip: cut("the N puts a stitch in me"),
		bite: cut("the N measures me for a coat"),
		step: cut("i step over the N and its thread"),
		climb: cut("i climb the N needle by needle"),
	},
	ghost: {
		through: cut("i let myself in and out|the N holds its breath for me"),
		pass: cut("the N keeps its door shut"),
		carry: cut("the N leaves the door open for me"),
	},
	wisp: {
		carry: cut("i follow the N and it is right"),
		singe: cut("the N wants me to follow"),
		step: cut("the N moves over to light my feet"),
	},
	shrine: {
		climb: cut("i go up the N step by step"),
		ring: cut("the bell in the N says where i am"),
		tiptoe: cut("i pass the N with my head down"),
		carry: cut("the N stands up with me on it"),
	},
	shark: {
		bite: cut("the N comes up through the road"),
		nip: cut("the N comes up through the road"),
		step: cut("i jump the fin and keep running"),
		pass: cut("the ground closes over the N"),
	},
	moon: {
		slide: cut("i slide down the N between nails"),
		climb: cut("i climb the N by its nails"),
		pass: cut("the N is nearer than it should be"),
	},
	kite: {
		through: cut("i go through the N and it sighs"),
		carry: cut("the N takes me up on its string"),
		pass: cut("i do not see who holds the N"),
	},
	hornet: {
		nip: cut("the N goes in one sleeve and out"),
		step: cut("i go over the N like a thrown knife"),
		ring: cut("the N writes my name in the air"),
	},
	tree: {
		carry: cut("the N has a key for me"),
		climb: cut("i climb the N ring by ring"),
		pass: cut("the N is minding a gate that is gone"),
	},
	train: {
		ladder: cut("i board the N and get off again"),
		climb: cut("i board the N and get off again"),
		ring: cut("the N sounds its horn at me"),
		carry: cut("nobody drives and nobody asks"),
		singe: cut("the N does not stop here"),
	},
	samurai: {
		ladder: cut("i go up the N roof by roof"),
		climb: cut("i run up the blade"),
		tiptoe: cut("the windows of the N stay dark"),
		ring: cut("every window in the N lights up"),
		carry: cut("the people in the N let me in"),
		through: cut("i go through the N by the front door"),
	},
	river: {
		swim: cut("there is a town under the N|i swim the N past a church clock"),
		carry: cut("the N puts me down dry"),
		slide: cut("i can see roofs under the N"),
	},
	yeti: {
		carry: cut("the N holds me as if i might melt"),
		pass: cut("the N is colder than it means to be"),
		bite: cut("the N does not know its strength"),
		slide: cut("the N holds out a hand and i slide"),
	},
	firefly: {
		singe: cut("the N wants to start something"),
		step: cut("the N looks up at me and glows"),
		tiptoe: cut("the N dreams of a bigger fire"),
	},
};
/** How I get past the end itself, once, on the last page. */
export const LAST: Record<string, string[]> = {
	step: cut("i step over it like any full stop|it fits under one foot"),
	climb: cut("over the top of it i go|it is my last climb"),
	ladder: cut("i climb out of it rivet by rivet"),
	slide: cut("i cross before it shuts"),
	swim: cut("i swim through it and come up"),
	through: cut("i go in at its mouth and out|there is a door in it after all"),
	carry: cut("it carries me out of itself|it sets me down past itself"),
	tiptoe: cut("i let it sleep and turn the page|it dreams it has me"),
	bite: cut("it bites and i am still talking|it gets everything but this"),
	nip: cut("it bites and i am still talking"),
	singe: cut("it burns and so do i and i go on"),
	ring: cut("it says my name and i answer"),
	pass: cut("neither of us stops|it moves over and i go by"),
	warm: cut("it is warmer than i was told"),
	tooth: cut("it breaks its teeth on me"),
	share: cut("it takes my hand and lets go"),
	ash: cut("it burns and so do i and i go on"),
	mush: cut("i come apart and go on"),
	ice: cut("it is cold and i go on"),
	steam: cut("i lose it in the steam"),
	gone: cut("there is nothing there|it is not there any more"),
};
/** The same, after "and": the short way. */
export const SHORT: Record<string, string> = {
	step: "i step over it",
	climb: "i have to climb it",
	ladder: "i climb its rungs",
	slide: "i slide over it",
	swim: "i have to swim it",
	through: "i walk through it",
	carry: "it carries me",
	tiptoe: "i creep past it",
	bite: "it bites me",
	nip: "it gets my heel",
	singe: "it burns me",
	ring: "it gives me away",
	pass: "i edge past it",
	warm: "it warms me",
	tooth: "it bites iron",
	share: "it lets me by",
	gone: "nothing is left",
	ash: "i catch fire",
	mush: "i come apart",
	ice: "i freeze",
	steam: "i steam",
};
/** What rubbed off on me just now. */
export const RUBBED = cut("and i come away W|and leaves me W");
/** One thing does something to another. A did it, B had it done. */
export const CHAIN: Record<string, string[]> = {
	steam: cut(
		"the B puts the A out|the A hisses at the B|the A boils the B away",
	),
	catch: cut(
		"the A sets fire to the B|the B catches fire off the A|the A lights the B",
	),
	melt: cut("the A melts the B|the A thaws the B out"),
	chill: cut("the A freezes the B|the cold goes from the A to the B"),
	wake: cut("the A wakes the B|the B opens its eyes|the A wakes the hungry B"),
	shatter: cut("the A shatters the B|the A breaks the B with one note"),
	calm: cut("the A calms the B|the A talks the B down"),
	crack: cut(
		"the A goes through the floor|the A falls through and is gone|the A leaves a hole in the B",
	),
	wave: cut("the A makes a wave|the A sends a wave over us"),
	snow: cut("the A brings the snow down|the A speaks and the snow comes down"),
	drift: cut("the B drifts off|the B lets go of the ground"),
	flees: cut("the B runs for it|the B cannot stay here"),
	glad: cut("the B is at home here|the B stops looking for the door"),
	eat: cut("the A eats the B|there was a B here|the A swallows the B whole"),
};
export const CHAIN_SELF: Record<string, string[]> = {
	steam: cut("the A goes out|the A puts itself out"),
	ice: cut(
		"the A sets like iron|the A freezes right through|the A goes hard as a bell|i can see my face in the A|the A stops halfway through a breath|the A would ring if i touched it",
	),
	ash: cut("the A burns to ash|the A burns like a letter"),
	mush: cut("the A comes apart|the A is pulp"),
};
/** Short enough to be the second half. */
export const CHAIN_SHORT: Record<string, string> = {
	steam: "it all turns to steam",
	catch: "sets fire to the B",
	melt: "melts the B",
	chill: "freezes the B",
	ice: "it sets hard",
	ash: "it burns to ash",
	mush: "it comes apart",
	wake: "wakes the B",
	shatter: "shatters the B",
	calm: "calms the B",
	eat: "eats the B",
	crack: "falls through",
	wave: "makes a wave",
	snow: "brings the snow down",
	drift: "off it drifts",
	flees: "the B runs",
	glad: "the B is at home",
};
/** I say a word of something I have left behind: how it will hold the end. */
export const HOLD: Record<Pole, string[]> = {
	"size+": cut(
		"the end is stuck|the N holds the end up|the end walks into the N|the end has to eat the N in pieces|the end asks the N to move",
	),
	"size-": cut(
		"the N is one bite|the end does not even chew|the end never notices the N|the end swallows the N like a pill",
	),
	"heat+": cut(
		"the end is burnt|the N burns the end|the end burns its mouth|the N burns and the end waits",
	),
	"heat-": cut(
		"the N numbs the end|the end freezes to the N|the N goes down like a stone|the N gives the end toothache",
	),
	"water+": cut(
		"the N goes down|the N goes down easily|the end drinks the N|the end drinks the N in one go",
	),
	"water-": cut(
		"the end chokes|the end chokes on the N|the N is dust in its mouth|the end has to stop and cough",
	),
	"noise+": cut(
		"they have words|the N shouts at the end|the end shouts back|the N and the end have words|the N warns everyone but me",
	),
	"noise-": cut(
		"the N sleeps on|the N never wakes up|the N sleeps through its own end|nobody wakes the N in time",
	),
	"heart+": cut(
		"the N lets the end by|the N holds the door for the end|the N is kind to the end too",
	),
	"heart-": cut(
		"the N bites back|the N bites the end|the N goes for its hand|the end meets something like itself",
	),
	"body+": cut(
		"iron is not food|the end breaks a tooth|the end breaks a tooth on the N|the end is still chewing the N",
	),
	"body-": cut(
		"the N tears|the N tears from end to end|the end reads the N and eats it|the end turns the N like a page",
	),
};
/** The same, once the player knows that the end wears what it ate. */
export const RUBS: Record<Pole, string[]> = {
	"size+": cut(
		"the end puts on weight|the end grows on it|the end is stuck|the N blocks the end|the end eats the N and grows|the end needs more road now",
	),
	"size-": cut(
		"the end is smaller now|the end is less of an end|the N makes the end small|the end eats the N and shrinks|for once i look down on the end",
	),
	"heat+": cut(
		"the end gets warm|the end catches fire|the N lights the end|the end eats the N and hurries|the end comes on burning",
	),
	"heat-": cut(
		"the end goes cold|the end shivers|the end has to go slowly|the end eats the N and goes blue|the cold gets into the end",
	),
	"water+": cut(
		"the end is soaked|the end drips|the N soaks the end|the end is full of the N|the end drinks the N and drips",
	),
	"water-": cut(
		"the end chokes|the end coughs|the end dries out|the end eats the N and coughs|the end has only dust for a voice",
	),
	"noise+": cut(
		"the end hums|the end roars|the end finds its voice|the end now sounds like the N|the end eats the N and roars|i hear the N inside the end",
	),
	"noise-": cut(
		"the end slows to a doze|the end nods|the end loses the thread|the N puts the end to sleep|the end eats the N and nods",
	),
	"heart+": cut(
		"the end lowers its hand|the end says sorry|the end eats the N and is sorry|the end asks me if i am tired|the end goes quiet and kind",
	),
	"heart-": cut(
		"the end licks its hand|the end wants more|the N bites back|the end is still hungry|the end eats the N and looks at me|the end has a taste for it now",
	),
	"body+": cut(
		"the end clanks|the end sinks a little|the N turns the end to iron|the end eats the N and clanks|the road bends under the end",
	),
	"body-": cut(
		"the end goes thin|i can see through the end|the N turns the end to paper|the wind gets hold of the end",
	),
};
/** What a word does to the end. */
export const END: Record<Pole, string[]> = {
	"size+": cut(
		"the end is weather now|the end fills the sky|the end covers the sun|the end has no edges now|the end is all there is behind me|-the end is too big to wear my H",
	),
	"size-": cut(
		"the end is knee high|the end is a dot|the end has to hurry|the end falls in my footprint|the end is down there somewhere|the end is no bigger than a full stop|the end has to run to keep up|-the end drags my H behind it",
	),
	"heat+": cut(
		"the end picks up speed|the end runs|the end comes faster|the end breaks into a run|i can feel the end on my back|the end lights the road for us both|the end comes on like daylight|-the end sets fire to my H",
	),
	"heat-": cut(
		"the end takes its time|the end slows|the end slows down|the end comes on in pieces|i hear the end crack as it walks|the end stops to blow on its hands|the end stops between two steps|-the end breathes on my H and wipes it",
	),
	"water+": cut(
		"the end leaks|the end wades|the end wades after me|the end is all rain now|the end leaves the road wet|i can hear the end dripping|-the end wrings out what it took",
	),
	"water-": cut(
		"the end has dust in it|the end coughs|the end stops to cough|the end croaks my name|the end has to stop and cough|the end leaves a trail of dust",
	),
	"noise+": cut(
		"the end howls|the end roars|the end says my name|the end clears its throat|the end reads out the last page|the end shouts what it will do|-the end tells everyone about my H",
	),
	"noise-": cut(
		"the end nods|the end dreams|the end dreams of me|the end shuts one eye|the end walks in its sleep|the end follows me in its dream|the end is quiet and that is worse|-the end sleeps on my H",
	),
	"heart+": cut(
		"the end smiles|the end waits|the end waits for me|the end says please|the end wishes me well|the end lifts one hand|the end says take your time|the end asks me if i am tired|the end says it is nothing personal|the end says it only wants to help|-the end is sorry about my H",
	),
	"heart-": cut(
		"the end drools ink|the end runs at me|the end opens wider|the end has stopped being polite|the end wants me and nothing else|the end is done with waiting|-the end is done with my H",
	),
	"body+": cut(
		"the end shakes the road|the end rings as it comes|the end comes through the wall|the road bends under the end|the end is iron and in no hurry",
	),
	"body-": cut(
		"the end tears on the wire|the wind takes the end back a mile|the end folds itself to follow me|-the end chases my H in the wind",
	),
};
/**
 * The word on it met the word before, and that stops it dead. The best thing I
 * can do to it.
 */
export const END_REACTS: Record<string, string[]> = {
	ash: cut("the end goes up in smoke|the end burns down and starts again"),
	mush: cut("the end falls apart|the end has to pull itself together"),
	ice: cut("the end freezes solid|the end stops in mid step"),
	steam: cut("the end hisses and stops|i lose the end in the steam"),
};
export const ME_REACTS: Record<string, string[]> = {
	ash: cut("i burn for a while|my coat goes up in smoke"),
	mush: cut("i come apart|i come apart and keep going"),
	ice: cut("i set hard where i stand"),
	steam: cut("i hiss and keep going|i walk out of my own steam"),
};
/** What a word does to me. */
export const ME: Record<Pole, string[]> = {
	"size+": cut(
		"i am too tall for this|i block the sun|i block out the light|i duck under the wires|birds go round me|i can see tomorrow from here|i step over a wood",
	),
	"size-": cut(
		"i am knee high|i shout and nobody hears|a pebble is a hill now|the grass closes over me",
	),
	"heat+": cut(
		"i give off light|i smoke a little|i light my own way|i leave burnt footprints|moths follow me > only one moth follows me|i smoke a little and run on",
	),
	"heat-": cut(
		"i go blue|i cannot feel my hands|my teeth keep time|my breath stays where i left it",
	),
	"water+": cut(
		"i run like paint|i am all rain|i leave a wet road|i am mostly rain",
	),
	"water-": cut(
		"i shed dust|i would burn well|my knees creak|my voice is mostly dust",
	),
	"noise+": cut(
		"i echo|i am heard|i shout my own name|lights go on as i pass|the whole road knows i am here",
	),
	"noise-": cut(
		"i dream i run|i dream i am running|i run with my eyes shut|my feet go on without me",
	),
	"heart+": cut(
		"i let it go|i wave back|i forgive the road|i nearly wait for the end|i hold a gate for the end|i leave the gate open behind me",
	),
	"heart-": cut(
		"i bite my tongue|i eat the map|i eat my own words|i could eat the road|i look at everything twice",
	),
	"body+": cut(
		"the road dents|i ring at every step|rust is a problem for later",
	),
	"body-": cut(
		"i fold in the wind|i keep out of the rain|i can be read from behind",
	),
};
/**
 * What a word does to something still ahead, or to something when no end is
 * coming.
 */
export const SHOW: Record<Pole, string[]> = {
	"size+": cut(
		"the N leaves no room|the N shuts out the day|the N fills the road|the N blocks the sky|the N puts out the sun|the N is weather now",
	),
	"size-": cut(
		"the N is a dot|the N has to look up|i nearly lose the N|the N would fit in my hand|the N is a dot on the road",
	),
	"heat+": cut(
		"the N catches light|the N glows|the N lights my face|the N gives off light|the N lights the road|the N burns and does not mind",
	),
	"heat-": cut(
		"the N stiffens|the N goes blue|the N goes white and still|the N stops in mid step|the N creaks with cold",
	),
	"water+": cut(
		"the N is soaked|the N leaks|the N runs at the edges|the N has its own rain",
	),
	"water-": cut(
		"the N creaks|the N cracks|the N sheds dust|the N would go up like a match",
	),
	"noise+": cut(
		"the N speaks up|the N shouts|the N clears its throat|the N breaks a window|the N raises its voice|they can hear the N for miles",
	),
	"noise-": cut(
		"the N lies down|the N lies down where it is|the N forgets me|the N says something in its sleep",
	),
	"heart+": cut(
		"the N lets me near|the N moves over for me|the N thinks of somebody|the N makes room|the N lowers its head|the N looks sorry for me",
	),
	"heart-": cut(
		"the N wants me|the N sees me|the N counts my legs|the N has seen me|the N shows its teeth|the N stops blinking",
	),
	"body+": cut(
		"the N puts on weight|the N shuts like a gate|the N grows rivets|the N rings when it moves",
	),
	"body-": cut(
		"the N tears a little|the N has writing on it|the light comes through the N",
	),
};
/** One word for everybody. */
export const ALL: Record<Pole, string[]> = {
	"size+": cut("there is no room for us all"),
	"size-": cut("the grass closes over us"),
	"heat+": cut("nobody needs a light"),
	"heat-": cut("nobody can feel their hands"),
	"water+": cut("nobody here is dry"),
	"water-": cut("any spark would do for us"),
	"noise+": cut("nobody hears a thing"),
	"noise-": cut("the road goes quiet"),
	"heart+": cut("nobody wants to go first"),
	"heart-": cut("we all look at each other"),
	"body+": cut("we sound like a war"),
	"body-": cut("we all fear the wind"),
};
/** One word for two of them. */
export const BOTH: Record<Pole, string[]> = {
	"size+": cut("they fight over the sky|there is no room for me"),
	"size-": cut("i nearly lose them both|i could pocket the pair"),
	"heat+": cut("they light the road|they burn in turn"),
	"heat-": cut("they freeze to each other|they both go blue"),
	"water+": cut("they run into each other|they both drip"),
	"water-": cut("they both creak|one spark would do it"),
	"noise+": cut("they shout each other down|i cannot hear myself run"),
	"noise-": cut("they breathe in turn|they sleep back to back"),
	"heart+": cut("they both make room|they say after you"),
	"heart-": cut("they look at each other|they both look at me"),
	"body+": cut("they ring like two bells|they both grow rivets"),
	"body-": cut("they rustle like a letter|they both flap"),
};
/** The hill is a whale, and I am standing on it. */
export const HILL: Record<Pole, string[]> = {
	"size+": cut(
		"the hill goes up and i go too|i can see the last page from here",
	),
	"size-": cut("the hill sinks under me|the hill is more of a step"),
	"heat+": cut("the hill smokes|my boots begin to smoke"),
	"heat-": cut("i lose my footing|it snows on this hill only"),
	"water+": cut("i sink to my knees|the hill has a tide"),
	"water-": cut("the hill cracks|the grass dies under my feet"),
	"noise+": cut("i feel it in my teeth|the hill booms and birds go up"),
	"noise-": cut("the hill sighs in its sleep|the hill breathes slower"),
	"heart+": cut("the hill holds still for me|the hill knows i am here"),
	"heart-": cut("i walk a little faster|the hill looks at my feet"),
	"body+": cut("my boots ring|the hill rings like a hull"),
	"body-": cut("the hill rustles|i nearly put a foot through it"),
};
/** What I said of the editor is crossed out. Always after "but". */
export const CROSSED = cut(
	"the N strikes that out|the N says no|the N has a note|the N cuts that|the N wants it shorter|the N writes see me|the N doubts that|the N has seen better",
);

/** After "where". */
export const LAW: Record<string, string[]> = {
	library: cut(
		"everything is paper|even the floor is paper|somebody has moved my page",
	),
	harbour: cut(
		"everything is wet|even the dust is wet|the tide is where i left it",
	),
	winter: cut(
		"everything is frozen|even the smoke has stopped|the birds are still in the air|it is still the same second",
	),
	nursery: cut(
		"everything is asleep|nothing has woken in years|something turns over",
	),
	circus: cut("everything is hungry|nobody has been fed|my seat is still warm"),
	valley: cut(
		"words echo|everything is said twice|my last words are still here",
	),
	last: cut(
		"there is only one page left|there is no more road after this|the light goes out",
	),
	mirror: cut("words come true backwards|yes means no|i have already left"),
};
/**
 * Where I have got to, the first time: its name, and what it is like to be in
 * it. After "and".
 */
export const ARRIVE: Record<string, string[]> = {
	field: cut(
		"the field hides nobody|in the field nothing hides|the field is mostly wire and sky|the field lets everyone see me",
	),
	library: cut(
		"the library is all paper|the library folds under me|in the library even stone tears|the library turns a page on me",
	),
	harbour: cut(
		"the harbour is wet to the bone|the sea stands up in the harbour|in the harbour nobody is dry|the harbour has let the sea in",
	),
	winter: cut(
		"winter stops in mid air|in winter even fire is frozen|the winter holds its breath|it has been winter for one second",
	),
	nursery: cut(
		"the nursery is all asleep|the nursery breathes|the nursery breathes in and out|in the nursery nobody is awake|the nursery turns over once",
	),
	circus: cut(
		"the circus has not been fed|the circus is a mouth|the circus smiles at me|the circus shuts like a mouth|the circus would love to have me|in the circus the seats have teeth",
	),
	valley: cut(
		"the valley says it after me|the valley has my voice|in the valley i am said twice|the valley answers before i ask",
	),
	mirror: cut(
		"the mirror means the opposite|in the mirror yes means no|the mirror takes me the wrong way|the mirror has me back to front",
	),
};
/**
 * For the card as I come to a place, under its name: what it does, in one line.
 * Not typed, and no full stop at its end: that is who hunts me.
 */
export const CARDS: Record<string, string> = {
	field: "nothing here is written yet",
	library: "all of it is paper. so is whatever follows you in",
	harbour: "the sea stood up. nobody leaves dry",
	winter: "it stopped in the middle of a second",
	nursery: "it is asleep. type softly",
	circus: "it has not been fed",
	valley: "whatever you say here, you say twice",
	mirror: "it takes you to mean the opposite",
	last: "there is nothing after this",
};
/**
 * Setting off, or going another way than I was because the thing under me is
 * another thing now. After "so" or "and".
 */
export const OFF: Record<string, string[]> = {
	through: cut(
		"down i go in the dark|it is warm and it breathes|i count the teeth going in",
	),
	short: cut(
		"nobody sees me go|i am through before the light|doors were never the problem",
	),
	close: cut(
		"it looks everywhere but here|it goes by and i smell ink|i stand where it is looking from",
	),
	secret: cut(
		"there is a door in the dark|somebody left a light for me|nobody has been here for years",
	),
	run: cut(
		"i run for it|i get my breath|i lean into it|there is road left|i do not look round|the road holds|i keep to the road|nothing hurts yet|i run as if it helped|there is only road again|my legs remember this|i pass my own footprints|i run because it is running|i run the way water does|nobody tells me to stop",
	),
	leap: cut(
		"i jump the gaps|i take a run at it|the road is in pieces|i jump what is missing|i take the gaps at speed|i jump and the road catches up|there is less road than air|the road falls away behind me",
	),
	climb: cut(
		"i start to climb|up i go|i go up by the cracks|hand over hand i go up|i go up and so does the wind|the only way out is up",
	),
	dive: cut(
		"i let go|i let go of the road|i fall on purpose|the letters come up to meet me|i fall and there is time to think",
	),
	slide: cut(
		"down i go|i sit and slide|i let the slope do the work|the ground lets go of me|down i go on my back",
	),
	swing: cut(
		"i hang on by one hand|i swing out over nothing|the road hangs and so do i|i let my weight decide",
	),
	ride: cut(
		"i hold tight|i climb on|i get on|i hold on|it knows the way|it runs and i hold on|one of us knows the way|i get on and it lets me",
	),
	swim: cut(
		"i dive under|i go under|the cold takes my breath|the water closes over me|i open my eyes down there",
	),
	glide: cut(
		"the air takes me|the wind has me|i let go of the ground|i weigh almost nothing|off i drift",
	),
	break: cut("i do not slow down|in the way is a wall"),
	turn: cut(
		"back i go|i run at it|it did not expect that|i pass myself coming",
	),
};
/** What the hard word did, either way. W is the word. */
export const WALLED = cut(
	"the wall goes first|the W gets through|nothing is left but the W|the W holds and the wall does not|the wall has a W in it now|nobody will want the W back",
);
/**
 * Hard to type and worth it. No two alike in the first letter are ever offered
 * together.
 */
export const WALLS = cut(
	"sledgehammer|locomotive|battleship|cannonball|thunderclap|gravestone|juggernaut|guillotine|trebuchet|meteorite|cathedral|hurricane|landslide|rhinoceros|gravedigger|typewriter|grandmother|lighthouse|bulldozer|chandelier|harpsichord|blacksmith|motorcycle|tombstone|dictionary|wheelbarrow|xylophone|jackhammer",
);
/**
 * On a glide a line opens with a short word or a long one. Either means the
 * same.
 */
export const PAIRS: [string, string][] = [
	["so", "consequently"],
	["and", "furthermore"],
	["then", "eventually"],
	["now", "meanwhile"],
	["still", "regardless"],
	["so", "accordingly"],
	["and", "nevertheless"],
	["then", "unexpectedly"],
];
/**
 * On a swing a line opens with one of three: which one will be done at the top?
 */
export const THREES: string[][] = [
	["so", "later", "eventually"],
	["and", "still", "unexpectedly"],
	["once", "again", "consequently"],
	["now", "later", "furthermore"],
	["then", "meanwhile", "unfortunately"],
	["so", "again", "nevertheless"],
	["now", "soon", "unavoidably"],
];
/** A word for the place itself. */
export const GROUND: Record<Pole, string[]> = {
	"size+": cut("the map gives up|the N has no far side now"),
	"size-": cut("i cross the N in one step|the N would fit in a drawer"),
	"heat+": cut("the N is on fire|the N burns at both ends"),
	"heat-": cut("the N freezes over|the N stops in mid breath"),
	"water+": cut("the N fills up|the N is up to my knees"),
	"water-": cut("the N dries out|the N cracks like a plate"),
	"noise+": cut("the N shouts it back|the whole N wakes up"),
	"noise-": cut("the N goes quiet|the N holds its breath"),
	"heart+": cut("the N lets me by|the N takes my side"),
	"heart-": cut("the N has teeth|the N turns on us all"),
	"body+": cut("the N turns to iron|my steps ring in the N"),
	"body-": cut("the N rustles|my foot goes through the N|the N folds in half"),
};
/**
 * After "because". Not a manual: the road shows how it is done, and this is why
 * anyone would.
 */
export const LEARNT: Record<UpId, string[]> = {
	not: cut("no is also a word|some things are not"),
	again: cut("it did not hear me|once is not enough"),
	both: cut("nobody else will|the next one is shy"),
	pocket: cut("it is still warm|i may need it again"),
	clean: cut("my hands are steady|i have earned it"),
	long: cut("the end reads slowly|the end reads every letter"),
	me: cut("i am here too|i felt left out"),
	small: cut("small ones are quick|one is never enough"),
	stay: cut("words wear off|i am tired of saying it"),
	alike: cut("like calls to like|names decide things"),
	borrow: cut("nobody is using it|i will give it back"),
	hush: cut("it was here first|it has done nothing wrong"),
	aside: cut("it is not my fight|i would rather not say"),
	rhyme: cut("nobody looked behind it|a face is a lid"),
	like: cut("they are alike at night|i have seen enough of them"),
	swap: cut("nobody is looking|one of them has to"),
};
/**
 * After what an upgrade does that is not a word: it has just been said, so
 * nobody says it again.
 */
export const TURNED: Record<"itself" | "become" | "like" | "swap", string[]> = {
	itself: cut(
		"nobody can argue|the N was never in doubt|the N looks at me properly",
	),
	become: cut("i knew it all along|the N had me fooled|the N looks relieved"),
	like: cut("i cannot tell them apart|the N denies it|one of them minds"),
	swap: cut(
		"neither of them says a word|i lose count|the N did not ask to move",
	),
};
export const NOUN_IN = cut(
	"the N steps into the light|the N has been waiting|the N knows my name|nobody sent for the N",
);
export const SOLD = cut("nobody will be W again|W is gone from the world");
export const BOUGHT = cut("W is mine now|i keep W where i can reach it");

// ------------------------------------------------------------------ setups.
// Each ends where a word goes.
export const SETUPS = {
	/** Something new. */
	arrive:
		cut(`^into a N that is|^straight into a N that is|~and meet a N that is|~only to find a N that is
		but a N is|then a N is|now a N is|ahead a N is|here a N is|in my way a N is|on the road a N is|round the bend a N is|out of the dark a N is|where the road turns a N is
		a N looks up and is|a N turns round and is|a N steps out and is|a N has been waiting and is|a N bars the road and is
		a N the end missed is|a N older than the road is|a N that was here first is|a N nobody believes in is|a N the maps leave out is|a N from page one is|a N on its way home is|a N running the other way is|a N i used to fear is|a N that lost someone is|a N without a story is
		the last N there is is|the only N for miles is|i hear a N that is|i nearly miss a N that is
		my mother feared a N that is > my mother was right and a N is > my mother never met a N that is
		i ask the way and a N is > i ask the way again and a N is > i stop asking and a N is`),
	/** Two that touch. I reach N first. */
	pair: cut(
		"by a M a N is|beside a M a N is|next to a M a N is|a M hides a N that is|a M guards a N that is|a M has hold of a N that is|a M is afraid of a N that is|a M will not leave a N that is|a M leans on a N that is|a M circles a N that is",
	),
	/** Already here, and next. */
	next: cut(
		"and the N is|but the N is|while the N is|and still the N is|the N is next and is|that leaves the N which is|nobody told the N which is|close behind the N is|i had forgotten the N which is",
	),
	/** Behind me now. The end gets to it next. */
	leave: cut(
		"~and leave the N|~leaving the N|~and call the N|~calling the N|i leave the N|and i leave the N|behind me the N is|i look back and the N is|i tell the end the N is|the end gets a N that is",
	),
	end: cut(
		"the N is|and the N is|but the N is|now the N is|behind me the N is|i hear the N and it is|i pretend the N is|i hope the N is|i look and the N is|by now the N is|nearer now the N is|~and tell the N it is|the N hears me and is > the N sees me and is > the N knows me and is",
	),
	me: cut(
		"i am|i feel|by now i am|tonight i am|people say i am|underneath i am|if anyone asks i am|in this light i am|it turns out i am|i used to be someone and now i am|-without my H i am",
	),
	"bridge.on": cut(
		"on a bridge a N is|a N on the bridge is|a N holds a bridge and is|a bridge has a N on it that is",
	),
	"bridge.end": cut(
		"the bridge is|and the bridge is|~and leave the bridge|i leave the bridge|the end gets a bridge that is",
	),
	"queue.first": cut("a M hunts a N that is|a M follows a N that is"),
	"queue.last": cut(
		"behind them a N is|and after them a N is|a N watches them both and is",
	),
	"sky.all": cut(
		"all at once we are all|a bell rings and we are all|the light goes and we are all|word comes that we are all",
	),
	"rider.on": cut(
		"i carry a N that is|on my back a N is|a N will not let go and is",
	),
	"rider.off": cut(
		"i put down my N which is|~and put down my N which is|the N lets go at last and is",
	),
	"letter.send": cut(
		"i write home that a N is|far away a N is|i put in writing that a N is",
	),
	"letter.come": cut(
		"the N i wrote about is|the N got my letter and is|i was right and the N is",
	),
	"cast.who": cut(
		"out of the dark comes a|something moves and it is a|there are eyes and behind them a|the dust clears and there stands a",
	),
	"cast.mood": cut(
		"the N is|up close the N is|in this light the N is|it is late and the N is",
	),
	"red.it": cut(
		"in red ink a N is|the end says a N is|the end writes that a N is",
	),
	"red.me": cut(
		"the end says i am|in red ink i am|the end insists i am|the end would like me to be",
	),
	both: cut("a N and a M are both|here a N and a M are both"),
	"shop.sell": cut("i sell the word|i give up the word|nothing will ever be"),
	"shop.buy": cut("in return i get|i spend it all on|what i get for it is"),
	"round.again": cut(
		"back round to a N that is|i am back at a N that is|the road bends back to a N that is|the same N is",
	),
	friend: cut(
		"the same N is|here again the N is|the N has waited and is|the N came after me and is|the N knows me and is|i know that N and it is",
	),
	"mirror.it": cut(
		"in the mirror a N is|upside down a N is|on the other side a N is",
	),
	"valley.it": cut(
		"a N calls to a M and is|i tell a M that a N is|a N answers a M and is",
	),
	"hill.one": cut(
		"ahead a hill is|then a hill is|now a hill is|the road is a hill and is|i climb a hill that is|the road becomes a hill and is|a hill gets up and is|the only way is a hill that is",
	),
	"hill.two": cut(
		"it breathes and is|it has a pulse and is|it opens an eye and is|it is a whale and is|it has harpoons in it and is",
	),
	"hill.three": cut(
		"from the top it is|between its eyes it is|on the way down it is|the grass ends and it is|at the tail it is",
	),
	"hill.four": cut(
		"i leave the hill|behind me the hill is|~and leave the hill|i am off the hill which is",
	),
	"editor.one": cut(
		"an N has read me and is|an N in my way is|then an N is|out steps an N who is|an N wants changes and is|the N of all this is|an N with a red pen is",
	),
	"editor.by": cut(
		"beside it a N is|it overlooks a N that is|under its desk a N is|it never read the N which is",
	),
	"editor.next": cut(
		"then a N is|behind it a N is|to its left a N is|not yet cut a N is",
	),
	"last.end": cut(
		"ahead the N is|the N is here first and is|i look up and the N is|on the last page the N is|the road stops and the N is",
	),
	"last.word": cut(
		"the N arrives and is|here comes the N which is|the N bends down and is|it is time and the N is",
	),
	/** The last thing I say. The full stop goes after it, if I let it. */
	"last.how": cut(
		"where the full stop goes i write|the last word is mine and it is|it wants a last word so i say|it leans in and i say|one word more fits and it is|-it has all the rest so i write",
	),
	/**
	 * The road parts, and the end is a long way back: what it has cost so far.
	 * One story in four parts, a run at a time. What comes next is a verb.
	 */
	chapter:
		cut(`the end ate page one so i > it ate the day i was born so i > it ate everyone i knew and i > it ate my name and still i
		there were ten of us so i > there are five of us and i > there are two of us and i > there is only me now so i
		the end wants me to stop so i > the end says we could rest but i > it says nobody reads this but i > it has said please and i
		four pages left and i > three pages left and i > two pages left for me and i > one page left and i`),
	/** The road parts, with the end at my heels. */
	fork: cut(`the road forks and i|there is no sign so i|there is no time so i|the signs lie so i|time is short so i|no way is good so i|i am not ready but i|the road ends here so i|nobody can help me so i|i could stop here but i|others went home but i|it knows this road so i|every way is wrong so i|i should turn back but i|somebody has to run so i|nobody is looking so i|it is getting dark so i
		the road splits and i > the road splits again and i > the road gives up so i|-the end has my H already so i`),
	/** Of what I am on. */
	under: cut(
		"under me the N is|halfway along the N is|i look down and the N is|from here the N is|i feel that the N is|i hold on and the N is|by now the N is",
	),
	/** Of the whole place. */
	place: cut(
		"all at once the N is|now the N is|if i say so the N is|at a word the N is|i call the N|from here on the N is",
	),
	/** From in there. */
	inside: cut(
		"it is dark in here and the N is|from the inside the N is|i knock and the N is|i tell its teeth the N is",
	),
	wall: cut(
		"i hit the wall like a|there is no door so i use a|the wall says no so i bring a|the wall did not expect a|what goes through walls is a",
	),
	"turn.under": cut(
		"over my head the N is|from underneath the N is|this close the N is|i go under the N which is",
	),
	"learn.to": cut(
		"i may|from now on i may|i have learnt to|nobody stops me when i",
	),
	"again.i": cut("but this time i|and then i|once more i|the ink is wet so i"),
} satisfies Record<string, string[]>;
/**
 * When the last thing named is the one I mean, "it" is clear, and that is how
 * people talk.
 */
export const LEAVE_IT = cut(
	"~and leave it|~leaving it|~and call it|~calling it|and i leave it|behind me it is|i look back and it is|the last i see of it is",
);
/** After "which i step over": the thing is already in hand. */
export const LEAVE_WHICH = cut("~and leave|~and call");
export type SetupId = keyof typeof SETUPS;
/**
 * The last word of the run. BACK is only there once the end has taken
 * something.
 */
export const BACK = "what it took";
export const ENDINGS = ["and", "not yet", "my name", BACK] as const;
/**
 * The end has something of mine. It only has to be said once, and everybody
 * goes on about it afterwards.
 */
export const HAT = cut("the end takes my H|the end has my H|there goes my H");
export const CAUGHT = cut(
	"it finishes my sentence for me|the end gets the last word|and there it stops|that was the end",
);

// ------------------------------------------------------------------ who I am

/**
 * What the end takes from each of them, and the lines nobody else says. The key
 * is the shelf they stand on beside everybody's.
 */
export interface Own {
	takes: string;
	says: Record<string, string[]>;
}
export const NOBODY: Own = { takes: "name", says: {} };
const own = (takes: string, says: Record<string, string>): Own => ({
	takes,
	says: Object.fromEntries(Object.entries(says).map(([k, v]) => [k, cut(v)])),
});
export const OWN: Record<HeroId, Own> = {
	/** Vellum. Sits in the air on a turning page. */
	wizard: own("horns", {
		opener: "in the chapter after walking|since i gave up walking",
		chapter:
			"i have not touched the road and i > my feet are for show so i > the end wants me on foot but i > my page is nearly full now but i",
		hat: "the end blows out my horns|the end puts out the light in my horns",
		"off.run":
			"i turn a page and go|my robe gets there after me|i go on without my feet",
		"off.climb": "up is only another page",
		"me.size+": "my hem covers the road",
		"me.noise-": "i talk in my sleep and stay up",
		"me.body-": "i can sit on myself now",
		"me.body+": "it takes longer words to lift me",
		"meet.step": "i drift over the N",
		"meet.pass": "i float round the N and bow",
		me: "under the robe i am",
		"last.how": "i turn the page and on it i write",
	}),
	/** Toll. Carries a bell to a town that is not there. */
	machine: own("bell", {
		opener:
			"with a bell for a town that is gone|with the bell still on my back",
		chapter:
			"i was told to bring the bell so i > the town is not on this road and i > the town is not on any road but i > nobody told me to put it down so i",
		hat: "the end takes my bell and rings it",
		"off.run":
			"i was not given brakes|the bell swings and i follow|half a ton does not turn round",
		"me.noise+": "the bell says it before i do",
		"me.body+": "i was this already",
		"me.heart+": "i was not built for this",
		"me.heat+": "my rivets glow",
		"meet.tiptoe": "i hold the tongue of the bell",
		"meet.step": "i go over the N and the bell rings",
		me: "according to the plate i am",
		"last.how": "i ring the bell once and it says",
	}),
	/** Juno Adeyemi. One foot and one blade. */
	juno: own("cap", {
		opener: "against medical advice|the year i was meant to rest",
		chapter:
			"they said i might stand so i > they said i might walk so i > they said not to run so i > they said nothing about this so i",
		hat: "the end takes my cap and tries it on",
		"off.run":
			"one foot and one blade|nobody is timing this|i lean and the road tilts",
		"me.body+": "one leg was iron already",
		"me.heart-": "i run like somebody owes me",
		"me.water-": "i have run on less than this",
		"me.noise-": "i have raced in my sleep before",
		"meet.step": "i take the N like a hurdle",
		"meet.pass": "i pass the N on the outside",
		me: "on the start line i am",
		"last.how": "they said i would stop and i said",
	}),
	/** Mrs Holt. A fox who was a person for eleven years. */
	fox: own("face", {
		opener: "after eleven years as a person|on four legs when nobody looks",
		chapter:
			"i was a person eleven years so i > i had neighbours then and i > i had a chair and a good coat but i > i forget what they called me so i",
		hat: "the end takes the face i wore|the end has the face i wore",
		"off.run":
			"i drop the manners and run|on four legs this is easy|the coat runs with me in it",
		"me.heart-": "i stop pretending",
		"me.heart+": "i remember how to say please",
		"me.size-": "this is my real height",
		"me.noise+": "it is not a word i shout",
		"meet.bite": "the N bites and i bite back",
		"meet.tiptoe": "the N does not hear a fox",
		me: "under the good coat i am",
		"last.how": "in my best handwriting i put",
	}),
	/** Ione Vasari. Stopped halfway through "I do". */
	ione: own("veil", {
		opener: "halfway through saying i do|in this dress",
		chapter:
			"they asked me if i would and i > i said i and not the rest so i > the cake is stale by now and i > somebody still has the ring and i",
		hat: "the end lifts my veil|the end takes my veil",
		"off.run":
			"i have the hem in one hand|i run in this dress|the music has stopped by now",
		"me.water+": "the dress weighs what i do",
		"me.heat+": "the lace goes first",
		"me.heart+": "i nearly finish the word",
		"me.body-": "i could be an invitation",
		"meet.bite": "the N gets a yard of lace",
		"meet.pass": "the N asks if i am late",
		me: "under all this lace i am",
		"last.how": "it asks me if i do and i say",
	}),
	/** Nobody. Armour, and nothing in it. */
	armour: own("helm", {
		opener: "with nobody in the armour|since there is nobody to stop",
		chapter:
			"there is nobody in here and i > somebody used to be in here so i > i do not remember who but i > they left a light on in here so i",
		hat: "the end takes my helm and looks in",
		"off.run":
			"nobody runs|i run and most of me arrives|the left boot goes and i follow",
		"me.water+": "i can hear it inside me",
		"me.body+": "i was hoping for skin",
		"me.noise-": "nobody is asleep in here",
		"me.size-": "i rattle in myself",
		"meet.bite": "the N bites and finds nobody",
		"meet.step": "the N hears two boots and no man",
		me: "on the inside i am",
		"last.how": "it opens the helm and finds",
	}),
	/** Crake. Two hundred years of bad news. */
	crow: own("feathers", {
		opener: "with a letter addressed to me|two hundred years into the round",
		chapter:
			"the letter is for me so i > i have not opened it yet and i > i know the handwriting so i > it is open and it is blank so i",
		hat: "the end takes the feathers i steer by",
		"off.run": "two hops and the coat opens|i have never been late",
		"off.glide": "this is what i am for",
		"me.noise+": "it is not a song",
		"me.body-": "i could deliver myself",
		"me.heat-": "i have delivered in worse",
		"me.heart+": "i bring good news for once",
		"meet.pass": "there is nothing for the N today",
		"meet.tiptoe": "i leave the N a card",
		"meet.step": "i hop the N and tip a wing",
		me: "it says here that i am",
		"last.how": "the letter is open and it says",
	}),
	/** Pavane. Hung from above. */
	puppet: own("face", {
		opener: "when the strings began to run|on the end of eight strings",
		chapter:
			"somebody up there pulls and i > somebody up there is tired so i > there are three strings left and i > nobody holds the strings but i",
		hat: "the end unhooks my face|the end hangs up my face",
		"off.run":
			"i am pulled and i agree|the hand above me hurries|my feet are for show",
		"me.heart+": "i bow and it is not my idea",
		"me.body+": "the strings complain",
		"me.noise-": "somebody lets me hang",
		"me.size+": "the strings get shorter",
		"meet.step": "i am lifted over the N",
		"meet.bite": "the N bites through a string",
		me: "whoever moves me says i am",
		"last.how": "i cut the last string and write",
	}),
	/** Atrament. Was meant to be the full stop, and ran. */
	ink: own("seal", {
		opener: "instead of being the full stop|while i am still wet",
		chapter:
			"i was meant to stop here so i > the end has a hole my shape and i > it was a steady quiet job but i > the end says i can come back but i",
		hat: "the end takes my seal",
		"off.run":
			"i run the way ink runs|i leave a line behind me|i spill and call it running",
		"me.water+": "i get away from myself",
		"me.water-": "i could dry here and be true",
		"me.size-": "this is the size i was meant to be",
		"me.size+": "i am more of a blot",
		"meet.through": "i soak into the N and out of it",
		"meet.pass": "i pour round the N",
		"meet.step": "i pour over the N",
		me: "before i dry i am",
		"last.how": "i was going to be the full stop but i write",
	}),
	/** Benthe. Brings up the one light at the bottom of the sea. */
	deep: own("lamp", {
		opener: "a long way up from the dark|with the only light there was",
		chapter:
			"i said i would bring a light so i > people are waiting for it so i > they have waited a long time and i > i cannot see where i began but i",
		hat: "the end puts out my lamp|the end takes my lamp",
		"off.run":
			"i take hold of the air and pull|one arm lets go and seven do not|up here everything falls",
		"me.water+": "at last i can breathe",
		"me.water-": "this is how air feels",
		"me.noise-": "the lamp dims and i drift",
		"me.size+": "the light reaches further",
		"meet.swim": "this part i know|i swim the N and rest a little",
		"meet.step": "i go over the N with arms to spare",
		me: "by my own light i am",
		"last.how": "i hold up the light and it says",
	}),
};
