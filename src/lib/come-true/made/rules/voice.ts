// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Everything the road can say. Data only: tell.ts picks and joins.
 *
 * The road is one long sentence, told by one odd person about one day. Between
 * two choices it always goes: LINK, RESULT, then SETUP. so | i hop over it |
 * into a demon that is [ iron / wet / tiny ] The link is known before the
 * choice, so the eye can read on. The result says who did what to whom because
 * of the word just typed. The setup names the next thing and ends where a word
 * goes.
 *
 * Every line is lower case a to z and spaces, present tense, and earns its
 * letters: it says what happened or it is funny, and best both. N is who the
 * clause is about, M is the other one, W is a word that is true of me. Results
 * are written with "the N", and tell.ts says "it" when that is clear, and
 * "which" when the link was "which". So a line should not say "it" of anything
 * but N.
 *
 * Marks, never typed: a > b > c a joke that comes back changed: a the first
 * time in a run, then b, then c, then never again. +line only while I have my
 * hat. -line only once the end has it.
 * ~line goes on from something I did: "so i hop over it | and leave it". ^line
 * goes on from plain movement: "so i hop over it | into a demon".
 */
import type { Axis } from "../../contract";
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
	"oh",
	"oddly",
	"naturally",
	"no wonder",
	"of course",
];

// ------------------------------------------------------------------ results

/** The first words of a run, after the first one ever. */
export const OPENERS = cut(
	"one wet monday|on my day off|one windy night|before breakfast|the next day|one quiet sunday|at the crack of dawn|after a bad lunch|on monday|late for work",
);
/** Before the word that came true instead of the one I said. */
export const MIRRORED = cut("i mean|or rather");

/** I get to a thing, and this is how I get past it. */
export const MEET: Record<string, string[]> = {
	step: cut(`one hop does it|i skip over the N|i hop over the N twice|i barely see the N|it is a small hop|i hop over the N|i step over the N|i leap over the N|i hop right over the N|i hop over the N and bow|i step over the N and say sorry|i hop over the N on one leg|i hop over the N and feel tall|i clear the N by a mile|the N comes up to my knee|i step over the N like a puddle
		+i tip my hat and hop|+i hold my hat and hop|-i tip no hat and hop|-i hop by with cold ears`),
	climb: cut(
		"up i go|up and up i go|it is all uphill|i climb the N slowly|i have to climb the N|the N is a long climb|i climb the N the hard way|i climb the N until noon > i climb the N until four > i climb the N until bedtime|i climb the N and fall off the N|i climb the N and need a nap|i climb the N and regret it|i climb the N and forget why|i climb the N and see my house > i climb the N and wave at my house",
	),
	ladder: cut(
		"i climb the N by its bolts|i climb the N rung by rung|i clang up and over the N|it is mostly ladder|i go up the N like a plumber|the N has rungs and i need them all",
	),
	slide: cut(
		"i slip over the N|it is all downhill|i hold on and slide|i slide over the N|i skate over the N|i slide across the N|i skate over the N on one leg|i slide off the N backwards|i glide over the N like a waiter|i slide over the N on my dignity|i skate over the N in my socks|i slide over the N and shout whee",
	),
	swim: cut(
		"i swim for it|i hold my nose|i get very wet|i have to swim the N|i swim the N for ages|the N is a long swim|i swim the N on my back|i swim the N and lose a shoe > i swim the N and lose the other shoe > i swim the N barefoot|i swim the N and swallow a fish > i swim the N and the fish gets out|i paddle over the N with a spoon",
	),
	through: cut(
		"i step inside the N|i go through the N|i walk through the N|i rip through the N|i walk right through the N|i tear a hole in the N|i put my foot through the N|i open the N at page nine > i open the N at page ten|i cut a small door in the N|i post myself through the N|i read the N and walk on",
	),
	carry: cut(
		"i get a lift|we go together|the N takes me along|the N carries me|the N gives me a lift|the N picks me up and runs|the N carries me and hums|the N lets me drive > the N lets me drive again > the N asks who taught me to drive|the N gives me a lift and a mint|i ride on the N and wave|the N gives me a ride for nothing",
	),
	tiptoe: cut(
		"i creep by|i say shh|i take my boots off|i say nothing and pass|i tiptoe past the N|i creep past the N|i creep past the N in my socks|i tuck the N in and creep off|i hold my breath and pass the N|i pass the N a pillow|i creep past the N on all fours",
	),
	bite: cut(
		"i say ow|the N has a nibble|i lose a sleeve|the N bites me|the N bites my leg > the N bites my other leg|the N eats my sandwich > the N eats my other sandwich > the N eats the paper bag|the N eats one of my boots > the N eats the other boot|the N eats my bus ticket|the N bites me and pulls a face|the N bites me to say hello",
	),
	nip: cut(
		"the N nips me|the N nips my toe|the N bites my heel|i hop over the N but the N nips me|the N goes for my ankles|the N eats a crumb off my knee",
	),
	singe: cut(
		"i am toast|i smell burning|the N burns me|the N burns my hand|the N singes my eyebrows > the N cannot find my eyebrows|the N sets fire to my coat > the N sets fire to the same coat|the N toasts me on both sides|the N burns my toast and me",
	),
	ring: cut(
		"the N tells on me|the N rats on me|the N gives me away|the N tells the end where i am|the N shouts and the end looks up|the N shouts out my address|the N calls the end over",
	),
	pass: cut(
		"we nod|we squeeze by|i squeeze past the N|i edge past the N|i go round the N with a cough|i nod and go round the N|we both step left > we both step right > we both step left again|+i lift my hat and pass|-i lift no hat and pass",
	),
	warm: cut(
		"the N only warms my W feet|i dry my socks on the N|i make tea on the N|i toast a bun on the N|the N is nice on my W knees",
	),
	tooth: cut(
		"the N breaks a tooth on me|the N bites W and is sorry|i am too W for the N to chew",
	),
	share: cut(
		"i share my lunch with the N > i share my last crust with the N|i have tea with the hungry N|the N cannot bite a W face",
	),
	gone: cut(
		"nothing is left of the N|i step over what is left|i sweep the N up|so much for the N",
	),
	ash: cut("the N sets fire to my W coat|i go up in smoke by the N"),
	mush: cut("the N soaks me and i am only W|i go soggy in the N"),
	ice: cut("the N freezes me stiff"),
	steam: cut("i let off steam with the N"),
};
/** The same, after "and": the short way. */
export const SHORT: Record<string, string> = {
	step: "i hop over it",
	climb: "i have to climb it",
	ladder: "i climb its rungs",
	slide: "i slide over it",
	swim: "i have to swim it",
	through: "i walk through it",
	carry: "it carries me",
	tiptoe: "i tiptoe past it",
	bite: "it bites me",
	nip: "it nips my toe",
	singe: "it burns me",
	ring: "it gives me away",
	pass: "i edge past it",
	warm: "it warms me",
	tooth: "it bites iron",
	share: "it shares my lunch",
	gone: "that is that",
	ash: "i catch fire",
	mush: "i go soggy",
	ice: "i freeze",
	steam: "i steam",
};
/** What rubbed off on me just now. */
export const RUBBED = cut("and i come off W|and leaves me W");
/** One thing does something to another. A did it, B had it done. */
export const CHAIN: Record<string, string[]> = {
	steam: cut(
		"the B puts the A out|the A hisses at the B|the A boils the B dry",
	),
	catch: cut(
		"the A sets fire to the B|the B catches fire off the A|the A lights the B",
	),
	melt: cut("the A melts the B|the A thaws the B out"),
	chill: cut("the A freezes the B|the B catches cold off the A"),
	wake: cut("the A wakes the B|the B wakes up hungry|the A wakes the hungry B"),
	shatter: cut("the A shatters the B|the A shouts the B to bits"),
	calm: cut("the A calms the B|the A hugs the B|the A tells the B a story"),
	crack: cut(
		"the A goes through the floor|the A falls through and is gone|the A leaves a hole in the B",
	),
	wave: cut("the A makes a wave|the A wets everybody"),
	snow: cut("the A brings the snow down|the A shouts and down comes the snow"),
	drift: cut("the B floats off|the B drifts away in its sleep"),
	flees: cut("the B is off|the B cannot stand it here"),
	glad: cut("the B likes it here|the B feels at home"),
	eat: cut(
		"the A eats the B|the A has the B for lunch|the A swallows the B whole",
	),
};
export const CHAIN_SELF: Record<string, string[]> = {
	steam: cut("the A hisses and goes out|the A puts itself out"),
	ice: cut(
		"the A sets like iron|the A freezes right through|the A goes hard as nails|the A clinks|the A rings like a glass|the A could skate on itself|i can see myself in the A|the A opens as an ice rink",
	),
	ash: cut("the A burns to ash|the A goes up in smoke"),
	mush: cut("the A turns to mush|the A goes soggy"),
};
/** Short enough to be the second half. */
export const CHAIN_SHORT: Record<string, string> = {
	steam: "it all turns to steam",
	catch: "sets fire to the B",
	melt: "melts the B",
	chill: "freezes the B",
	ice: "it sets hard",
	ash: "it burns to ash",
	mush: "it turns to mush",
	wake: "wakes the B",
	shatter: "shatters the B",
	calm: "calms the B",
	eat: "eats the B",
	crack: "falls through",
	wave: "makes a wave",
	snow: "brings the snow down",
	drift: "off it floats",
	flees: "off goes the B",
	glad: "the B likes it here",
};
/** I say a word of something I have left behind: how it will hold the end. */
export const HOLD: Record<Pole, string[]> = {
	"size+": cut(
		"the end is stuck|the end says excuse me|the N blocks the end|the end walks into the N|the end asks the N to move|the end eats the N in slices|the end meets the N head on",
	),
	"size-": cut(
		"the N is only a crumb|the N goes in one bite|the end eats the N by mistake|the end swallows the N like a pill|the end never sees the N|the end asks if that was lunch",
	),
	"heat+": cut(
		"the end says ouch|the N burns the end|the end burns its tongue|the end has to blow on the N|the end sends out for water",
	),
	"heat-": cut(
		"the end gets brain freeze|the end licks the N and sticks|the N gives the end toothache|the end sucks the N like a sweet",
	),
	"water+": cut(
		"the end drinks the N|the end drinks the N in one go|the end asks for a straw|the end has the N as soup",
	),
	"water-": cut(
		"the N is all crumbs|the end chokes on the N|the end chews and chews|the end asks for butter",
	),
	"noise+": cut(
		"they have a row|the N shouts at the end|the end shouts back|the end covers its ears|the end has a word with the N",
	),
	"noise-": cut(
		"the N gets eaten in bed|the N snores inside the end|the N sleeps through being eaten|the end eats the N on tiptoe",
	),
	"heart+": cut(
		"the N waves the end by|the N lets the end by|the N holds the door for the end|the N offers the end some cake|the N says after you",
	),
	"heart-": cut(
		"the N bites back|the N bites the end|the N bites the end on the nose|the end meets its match|the N asks the end to lunch",
	),
	"body+": cut(
		"the N takes ages to chew|the end breaks a tooth|the end breaks a tooth on the N|the end sends the N back|the end goes to the dentist > the end goes back to the dentist > the end sells the dentist a tooth",
	),
	"body-": cut(
		"the N tears|the N folds|the end reads the N and eats it|the end eats the N like toast|the end screws the N up",
	),
};
/** The same, once the player knows that the end wears what it ate. */
export const RUBS: Record<Pole, string[]> = {
	"size+": cut(
		"the end swells|the end is stuck|the N blocks the end|the end eats the N and swells|the end lets out its belt > the end needs a new belt|the end eats the N in slices",
	),
	"size-": cut(
		"the end shrinks|the end eats the N and shrinks|the N makes the end tiny|the end is no bigger than lunch",
	),
	"heat+": cut(
		"the end heats up|the end gets heartburn|the N lights the end|the end eats the N and hurries|the end catches fire",
	),
	"heat-": cut(
		"the end shivers|the end gets cold feet > the end asks for warmer socks|the N chills the end|the end eats the N and goes blue",
	),
	"water+": cut(
		"the end drips|the end drinks the N and drips|the N soaks the end|the end needs a towel",
	),
	"water-": cut(
		"the end coughs|the end gets a dry throat|the N makes the end cough|the end coughs up dust",
	),
	"noise+": cut(
		"the end burps|the end hums the N|the end eats the N and yells|the end gets the hiccups",
	),
	"noise-": cut(
		"the end yawns|the end needs a nap > the end needs a longer nap|the end nods off over the N|the end eats the N and yawns",
	),
	"heart+": cut(
		"the end says sorry|the end eats the N and is sorry|the end writes the N a card|the end goes soft|the end hands out biscuits",
	),
	"heart-": cut(
		"the N bites back|the end drools|the N bites the end|the end wants seconds > the end wants thirds|the end eats the N and looks at me",
	),
	"body+": cut(
		"the end needs oil|the end sticks to a magnet|the end sinks in a little|the end eats the N and clanks|the N turns the end to iron|the end starts to rust|the end clanks",
	),
	"body-": cut(
		"the end flaps|the end eats the N and flaps|the N turns the end to paper|the end goes thin|the end folds in the wind",
	),
};
/** What a word does to the end. */
export const END: Record<Pole, string[]> = {
	"size+": cut(
		"the end needs a wider road|the end fills the sky|the end ducks under the clouds|the end blocks out the sun|-the end is too big for my hat",
	),
	"size-": cut(
		"the end squeaks|the end takes tiny steps|the end trips on twigs|the end falls in a footprint|the end climbs a pebble to look for me|-the end gets lost in my hat",
	),
	"heat+": cut(
		"the end comes on faster|the end steams along|the end speeds up|the end runs for the sea and i am on the way|the end comes on like a rash|-the end sets fire to my hat",
	),
	"heat-": cut(
		"the end dawdles|the end slows down|the end stops to find a glove > the end stops to find the other glove|the end stamps its feet|-the end pulls my hat down over its ears",
	),
	"water+": cut(
		"the end drips|the end squelches|the end leaves puddles|the end squelches after me|-the end wrings out my hat",
	),
	"water-": cut(
		"the end coughs|the end has to cough|the end stops for a drink > the end stops for another drink|the end croaks my name",
	),
	"noise+": cut(
		"the end sings|the end sings the wrong words > the end sings the second verse|the end shouts my name|the end hums as it runs|-the end sings about my hat",
	),
	"noise-": cut(
		"the end nods off|the end yawns|the end sleepwalks after me|the end snores in step|-the end pulls my hat over its eyes",
	),
	"heart+": cut(
		"the end waves|the end waits for me|the end slows down to wave|the end picks me a flower > the end picks me another flower|the end asks how i am|-the end says sorry about my hat|-the end tips my hat to me",
	),
	"heart-": cut(
		"the end drools|the end runs at me|the end ties on a napkin|the end smells my sandwich|the end licks its lips|-the end starts to eat my hat",
	),
	"body+": cut(
		"the end clanks|the end rings like a till|the end clanks after me|the end walks through a wall|the end shakes the road",
	),
	"body-": cut(
		"the end flaps|the end gets caught in a gate|the end flaps about|the end snags on a hedge|the end blows off the road|-the end chases my hat in the wind",
	),
};
/**
 * The word on it met the word before, and that stops it dead. The best thing I
 * can do to it.
 */
export const END_REACTS: Record<string, string[]> = {
	ash: cut("the end goes up in smoke|the end burns down and starts over"),
	mush: cut("the end falls apart and sulks|the end goes soggy and stops"),
	ice: cut("the end freezes in mid step|the end freezes solid"),
	steam: cut("the end hisses and stops|the end boils over and stops"),
};
export const ME_REACTS: Record<string, string[]> = {
	ash: cut("i go up in smoke|my coat goes up in smoke"),
	mush: cut("i go soggy|i fall apart and dry off"),
	ice: cut("i freeze in my wet coat"),
	steam: cut("i hiss like hot soup|i let off steam and feel better"),
};
/** What a word does to me. */
export const ME: Record<Pole, string[]> = {
	"size+": cut(
		"i block the view|i bump into clouds|i duck under the moon|i can see next week|birds sit on me|+birds nest in my hat",
	),
	"size-": cut(
		"i squeak|i trip on a crumb|i need a ladder for a pebble|the grass is a forest|i shout and nobody hears|+i could sleep in my hat",
	),
	"heat+": cut(
		"i crackle|i glow a bit|moths follow me > more moths follow me|i smoke a little|i light my own way|i go well with cheese",
	),
	"heat-": cut(
		"i shiver|my nose falls asleep|my teeth chatter in tune|i grow an icicle > i grow a second icicle|i cannot feel my aunt",
	),
	"water+": cut(
		"i drip|i leave puddles|i squelch|i drip on everybody|a fish swims out of my sleeve",
	),
	"water-": cut(
		"i creak|i creak like a gate|i crumble a little|i cough up dust",
	),
	"noise+": cut(
		"i sing|i shout my own name|i sing and dogs join in|i can hear myself think|windows open to look",
	),
	"noise-": cut(
		"i snore|i dream that i am typing > i dream that i am still typing|i snore as i go|my feet go on without me",
	),
	"heart+": cut(
		"i pat a gate|i forgive a puddle|i say sorry to a hedge > i say sorry to the same hedge|i wave at the trees|i write to my aunt at last",
	),
	"heart-": cut(
		"i drool|i eye a hedge|i eat my words|i eat my map > i eat my ticket|i look at my sandwich",
	),
	"body+": cut("i clank|i clank as i go|i ring when i sneeze|i rust a little"),
	"body-": cut(
		"i flap|i crease|i flap in the wind|i hold on to my corners|the wind folds me in half|i write a list on my arm",
	),
};
/**
 * What a word does to something still ahead, or to something when no end is
 * coming.
 */
export const SHOW: Record<Pole, string[]> = {
	"size+": cut(
		"the N blocks the view|the N fills the road|the N hides the sun|the N gets as big as a town",
	),
	"size-": cut(
		"the N squeaks|the N would fit in a teacup|i nearly lose the N|the N shrinks to a dot",
	),
	"heat+": cut(
		"the N glows|the N crackles|the N lights the road|the N goes up like a bonfire",
	),
	"heat-": cut(
		"the N shivers|the N grows icicles|the N goes blue|the N cannot feel its feet",
	),
	"water+": cut(
		"the N squelches|the N drips|the N springs a leak|the N makes a puddle",
	),
	"water-": cut(
		"the N cracks a little|the N creaks|the N puffs out dust|the N asks for a drink",
	),
	"noise+": cut(
		"the N hums|the N starts to sing|the N shouts good morning|the N breaks a window",
	),
	"noise-": cut(
		"the N yawns|the N snores|the N lies down|the N mutters in its sleep",
	),
	"heart+": cut(
		"the N waves|the N smiles at me|the N asks after my aunt|the N says sorry to everyone",
	),
	"heart-": cut(
		"the N drools|the N licks its lips|the N asks what is in my bag|the N looks at my sandwich",
	),
	"body+": cut(
		"the N clanks|the N clangs|the N grows rivets|the N rings when i knock",
	),
	"body-": cut(
		"the N flaps|the N rustles|the N turns a page|the N folds itself in half",
	),
};
/** One word for everybody. */
export const ALL: Record<Pole, string[]> = {
	"size+": cut("it gets crowded"),
	"size-": cut("the grass is a forest"),
	"heat+": cut("nobody needs a coat"),
	"heat-": cut("we clink when we wave"),
	"water+": cut("we all want a towel"),
	"water-": cut("we all want a drink"),
	"noise+": cut("nobody hears a thing"),
	"noise-": cut("the road goes quiet"),
	"heart+": cut("we all shake hands"),
	"heart-": cut("we all look at each other"),
	"body+": cut("we sound like a kitchen"),
	"body-": cut("we all fear the wind"),
};
/** One word for two of them. */
export const BOTH: Record<Pole, string[]> = {
	"size+": cut("they fight for the sky|there is no room for me"),
	"size-": cut("i put them in my pocket|i need my glasses"),
	"heat+": cut("they light the road|they crackle in turn"),
	"heat-": cut("they stick together|they both go blue"),
	"water+": cut("they share a puddle|they both drip"),
	"water-": cut("they both creak|they share a cough"),
	"noise+": cut("they sing in two keys|they have a sing off"),
	"noise-": cut("they snore in turn|they share a pillow"),
	"heart+": cut("they say after you|they both smile at me"),
	"heart-": cut("they toss a coin for me|they both look at me"),
	"body+": cut("they clang like bells|they both grow rivets"),
	"body-": cut("they rustle like a letter|they both flap"),
};
/** The hill is a whale, and I am standing on it. */
export const HILL: Record<Pole, string[]> = {
	"size+": cut(
		"i can see my aunt from here|i can see the sea|the hill goes up and i go too",
	),
	"size-": cut(
		"it is more of a step|the hill sinks like a cushion|the hill is more of a bump",
	),
	"heat+": cut(
		"i hop from foot to foot|the hill smokes|my boots melt a little",
	),
	"heat-": cut("i skid|it snows on us both|i lose my footing"),
	"water+": cut(
		"i sink to my knees|the hill squirts water at the sky|the grass goes soggy",
	),
	"water-": cut(
		"it crumbles a little|the hill cracks like old bread|the grass goes brown",
	),
	"noise+": cut(
		"i feel it in my teeth|the hill booms and my knees shake|the hill sings one low note",
	),
	"noise-": cut(
		"it rolls over in bed|the hill snores under my boots|the hill sighs in its sleep",
	),
	"heart+": cut("it likes my boots|the hill wags its tail|the hill hums"),
	"heart-": cut(
		"i walk a little faster|the hill opens one eye|the hill rumbles like a stomach",
	),
	"body+": cut(
		"it needs a tin opener|the hill clangs when i stamp|my boots ring",
	),
	"body-": cut(
		"i write my name on it|the hill rustles|the hill crackles under me",
	),
};
/** What I said of the editor is crossed out. Always after "but". */
export const CROSSED = cut(
	"the N crosses that out|the N says no|the N tuts|the N has a query|the N says see above|the N writes no in the margin|the N would put it differently|the N sighs and rubs that out",
);

/** After "where". */
export const LAW: Record<string, string[]> = {
	library: cut(
		"everything is paper|the bricks are paper|even the tea is paper",
	),
	harbour: cut("everything is wet|the dust is damp|everybody has wet feet"),
	winter: cut("everything is frozen|the smoke has frozen|even the soup is ice"),
	nursery: cut("everything is asleep|the clock is asleep|nothing is awake yet"),
	circus: cut(
		"everything is hungry|nobody has had lunch|the cakes are nervous",
	),
	valley: cut("words echo|every word goes on a bit"),
	last: cut(
		"there is only one page left|the page is nearly over|this page has no number",
	),
	mirror: cut("words come true backwards|yes means no"),
};
/** Where I have got to: the way in, and what is true there. */
export const INTO: Record<string, string[]> = {
	up: cut("up in the N W|high in the N W"),
	down: cut("down in the N W|deep in the N W"),
	side: cut("over in the N W|off in the N W"),
	on: cut("in the N W|on in the N W"),
	back: cut("back in the N W"),
};
export const THERE: Record<string, string> = {
	field: "nothing is up",
	library: "all is paper",
	harbour: "all is wet",
	winter: "all is frozen",
	nursery: "all is asleep",
	circus: "all are hungry",
	valley: "words echo",
	mirror: "yes means no",
};
/**
 * Setting off, or going another way than I was because the thing under me is
 * another thing now. After "so" or "and".
 */
export const OFF: Record<string, string[]> = {
	through: cut(
		"down i go in the dark|it is warm and it smells|i mind the teeth",
	),
	short: cut(
		"nobody sees me go|i am out the other side|it is quicker by keyhole",
	),
	close: cut(
		"it looks everywhere but here|i hold my breath and it goes by|it steps right over me",
	),
	secret: cut(
		"there is a door in the dark|it is only me and the light|nobody has been here for years",
	),
	run: cut(
		"on i go|off i trot|i take the flat bit|i jog on with a stitch|my feet know this one|i walk on and whistle|it is only road again|i go on as if nothing was",
	),
	leap: cut(
		"i hop from bit to bit|it is mostly gaps|the road comes in pieces|i mind the gaps",
	),
	climb: cut(
		"up i go|up and up i go|i go up by the ears|i go up hand over hand|it is all uphill",
	),
	dive: cut(
		"down i go|i fall and quite like it|i go down head first|i fall past my own hat|it is a long way down",
	),
	slide: cut(
		"whee|down i slide|i cannot stop|i go down on my coat|my feet go first",
	),
	swing: cut(
		"i swing for it|i hang on by one hand|i swing like a bell|my hat stays and i swing",
	),
	ride: cut(
		"it knows the way|up on its back i get|off we trot|we take turns to steer",
	),
	swim: cut(
		"i hold my nose|in i go up to the hat|blub says i|i swim with my boots on",
	),
	glide: cut(
		"i float off|the wind has opinions|off i drift|i hold on by one corner",
	),
	break: cut("i roll up my sleeves|i spit on my hands|in the way is a wall"),
	turn: cut(
		"back i go|i pass myself coming|i turn on my heel|i go back for a look",
	),
};
/** What the hard word did, either way. W is the word. */
export const WALLED = cut(
	"nobody wants the W back|it was a good W|in i go with bits of W|the W will never be the same|so much for the W|i bow and hide the W",
);
/**
 * Hard to type and worth it. No two alike in the first letter are ever offered
 * together.
 */
export const WALLS = cut(
	"sledgehammer|wheelbarrow|encyclopedia|accordion|trombone|umbrella|rhinoceros|blancmange|cucumber|dictionary|flamingo|xylophone|kangaroo|lawnmower|pineapple|harmonica|jellyfish|marshmallow|grandfather|typewriter|nightingale|octopus|vegetable|yardstick|zookeeper|quarterback|mackerel|haddock",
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
	["oh", "unfortunately"],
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
	["oh", "again", "consequently"],
	["now", "later", "furthermore"],
	["then", "meanwhile", "unfortunately"],
	["so", "again", "nevertheless"],
	["now", "soon", "unavoidably"],
];
/** A word for the place itself. */
export const GROUND: Record<Pole, string[]> = {
	"size+": cut(
		"the N goes on for miles|i need a bigger map|the N has a hill in it now",
	),
	"size-": cut(
		"the N fits on a tray|i cross the N in one step|i nearly step on the N",
	),
	"heat+": cut(
		"the N is on fire|the N crackles at both ends|nobody needs a coat",
	),
	"heat-": cut(
		"the N freezes over|icicles grow all over the N|the N gets out its skates",
	),
	"water+": cut("the N fills up|the N is up to my knees|the N springs a leak"),
	"water-": cut("the N dries out|the N goes to dust|the N cracks like a plate"),
	"noise+": cut("the N sings|the whole N shouts|the N wakes the neighbours"),
	"noise-": cut("the N nods off|the whole N snores|the N goes quiet"),
	"heart+": cut(
		"the N gives me a biscuit|the N is glad i came|everyone in the N waves",
	),
	"heart-": cut(
		"the N licks its lips|the N looks at my sandwich|the N has teeth",
	),
	"body+": cut("the N clangs|the N turns to iron|i ring when i walk on the N"),
	"body-": cut("the N rustles|i put my foot through the N|the N folds in half"),
};
/**
 * After "because". Not a manual: the road shows how it is done, and this is why
 * anyone would.
 */
export const LEARNT: Record<UpId, string[]> = {
	not: cut("it is not wednesday|nobody said not to"),
	again: cut("because|i may"),
	both: cut("the next one is shy|two is company"),
	pocket: cut("i have a pocket|it is still warm"),
	clean: cut("my hands are clean|three is a mean number"),
	long: cut("the end reads slowly|the end looks them up"),
	me: cut("i felt left out|i am here too"),
	small: cut("they are small|one is never enough"),
	stay: cut("words wear off|i never do"),
	alike: cut("demons do burn better|wet whales weigh more"),
	borrow: cut("i always give them back|a lantern has some spare"),
	hush: cut("it was here first|it has done nothing wrong"),
	aside: cut("of the weather|i would rather not say"),
	rhyme: cut("a demon is mostly scarecrow|nobody looked behind it"),
	like: cut("they are all alike to me|i know what i like"),
	swap: cut("nobody is looking|the queue is long"),
};
/**
 * After what an upgrade does that is not a word: it has just been said, so
 * nobody says it again.
 */
export const TURNED: Record<"itself" | "become" | "like" | "swap", string[]> = {
	itself: cut(
		"nobody can argue|the N looks pleased|the N was never in doubt|the N nods at me|everyone agrees",
	),
	become: cut(
		"i knew it all along|the N had me fooled|the N looks relieved|nobody says a word",
	),
	like: cut(
		"i cannot tell them apart|one of them is cross|the N wants no thanks|the N denies it",
	),
	swap: cut(
		"nobody says thank you|the view is better|i lose count|the N likes it there",
	),
};
export const NOUN_IN = cut(
	"the N takes a bow|the N forgets its lines|the N asks where to stand|the crowd goes quiet",
);
export const SOLD = cut("W goes in a paper bag|nobody will miss W");
export const BOUGHT = cut("i keep W in my pocket|W fits me nicely");

// ------------------------------------------------------------------ setups.
// Each ends where a word goes.
export const SETUPS = {
	/** Something new. */
	arrive:
		cut(`^into a N that is|^and into a N that is|^straight into a N that is|~and meet a N that is|~and bump into a N that is|~only to find a N that is|~and say good day to a N that is
		and a N is|but a N is|then a N is|some N is|a lost N is|a spare N is|a second hand N is|a passing N is|a famous N is|one more N is|a N i know is|here a N is|up ahead a N is|in my way a N is|by the road a N is|round the bend a N is
		i meet a N that is|here comes a N that is|i trip on a N that is|i am late for a N that is|i am sold a N that is|somebody parks a N that is|the post brings a N that is
		a N swears it is|a N tells me it is|a N wants a word and is|a N i once bit is|a N i never liked is|a N from my school is|a N with my name is|a N nobody ordered is|a N who knows my aunt is|a N late for work is|a N about my age is|a N i dreamt about is|a N i owe money to is
		my dentist the N is|my landlord the N is|my cousin the N is|my boss the N is|my lawyer the N is|my old teacher the N is
		my aunt sends a N that is > my aunt sends one more N that is > my aunt sends her last N that is`),
	/** Two that touch. I reach N first. */
	pair: cut(
		"by a M a N is|next to a M a N is|a M brings a N that is|a M walks a N that is|a M blames a N that is|a M lends me a N that is|a M argues with a N that is|a M is married to a N that is|a M dances with a N that is|a M hides behind a N that is",
	),
	/** Already here, and next. */
	next: cut(
		"and the N is|but the N is|while the N is|the N is next and is|next door the N is|its friend the N is|and even the N is|that leaves the N which is",
	),
	/** Behind me now. The end gets to it next. */
	leave: cut(
		"~and leave the N|~leaving the N|~and call the N|~calling the N|i leave the N|and i leave the N|i call the N|behind me the N is|i look back and the N is|i tell the end the N is|i lend the end a N that is|the end gets a N that is|i wave and the N is",
	),
	end: cut(
		"the N is|and the N is|but the N is|i call the N|i tell the N it is|i hope the N is|i hear the N is|i pretend the N is|behind me the N is|if you ask me the N is|~and tell the N it is|~and hope the N is|my aunt thinks the N is > my aunt still thinks the N is",
	),
	me: cut(
		"i feel|i am|on mondays i am|the doctor says i am > a second doctor says i am|my aunt thinks i am > my aunt is sure i am|my ticket says i am|it turns out i am|i forgot to say i am|people say i am|for some reason i am",
	),
	"bridge.on": cut(
		"on a bridge a N is|a N on a bridge is|a N guards a bridge and is",
	),
	"bridge.end": cut(
		"the bridge is|and the bridge is|~and leave the bridge|i leave the bridge|the end gets a bridge that is",
	),
	"queue.first": cut("a M waits for a N that is|a M follows a N that is"),
	"queue.last": cut(
		"last a N is|behind them a N is|a N pushes in and is|after them a N is",
	),
	"sky.all": cut(
		"today we are all|the king says we are all|the forecast says we are all|a bell rings and we are all",
	),
	"rider.on": cut(
		"i carry a N that is|i adopt a N that is|on my back a N is|a N wants a lift and is",
	),
	"rider.off": cut(
		"my N gets off and is|i put down my N which is|~and put down my N which is|the N hops off and is",
	),
	"letter.send": cut(
		"far away a N is|i write home that a N is|i write to a N that is|i tell my aunt that a N is",
	),
	"letter.come": cut(
		"the N i wrote about is|the N writes back and is|the N from my letter is",
	),
	"cast.who": cut(
		"on stage comes a|the curtain opens on a|under a sheet is a|the hero is played by a|who should it be but a",
	),
	"cast.mood": cut(
		"the N is|on stage the N is|tonight the N is|the crowd hears the N is",
	),
	"red.it": cut(
		"in red ink a N is|the end says a N is|the end writes that a N is",
	),
	"red.me": cut(
		"the end says i am|the end claims i am|the end insists i am|in red ink i am",
	),
	both: cut(
		"a N and a M are both|here a N and a M are both|a N and its M are both",
	),
	"shop.sell": cut("i sell the word|nothing will ever be|a shop buys the word"),
	"shop.buy": cut("i swap it for|i spend it all on|in return i get"),
	"round.again": cut(
		"back round to a N that is|i am back at a N that is|the road loops to a N that is|the same old N is",
	),
	friend: cut(
		"the same N is|here again the N is|my old friend the N is|the N has waited and is|i know that N and it is|the N remembers me and is",
	),
	"mirror.it": cut(
		"in the mirror a N is|upside down a N is|a N walks backwards and is",
	),
	"valley.it": cut(
		"a N shouts at a M and is|i tell a M that a N is|a N waves to a M and is",
	),
	"hill.one": cut(
		"i climb a hill that is|up ahead a hill is|in my way a hill is|the road climbs a hill that is",
	),
	"hill.two": cut(
		"it breathes and is|it has a tail and is|it is a whale and is",
	),
	"hill.three": cut("it is also|from the top it is|between its ears it is"),
	"hill.four": cut(
		"i leave the hill|~and leave the hill|behind me the hill is|the end gets a hill that is",
	),
	"editor.one": cut(
		"a paper editor is|in my way a paper editor is|a paper editor wants a word and is",
	),
	"editor.by": cut(
		"beside it a N is|it misses a N that is|behind its back a N is",
	),
	"editor.next": cut(
		"then a N is|on its left a N is|round it peeps a N that is",
	),
	"last.end": cut(
		"in front the N is|on the last page the N is|the N is in front and is",
	),
	"last.word": cut(
		"here comes the N which is|the N arrives and is|one word left and the N is|my last word is that the N is",
	),
	"last.how": cut("that is how i got|which is how i got"),
	/** The road parts. What comes next is a verb. */
	fork: cut(`the road forks and i|the road gives up so i|here the road ends so i|there is no sign so i|the sign has blown off so i|i toss a coin and then i
		the road splits and i > the road splits again and i > the road cannot decide so i > the road leaves it to me so i
		my aunt would go home but i > my aunt would sit down but i > my aunt would write a letter but i
		the map is upside down so i > the map is a menu so i > i eat the map and i`),
	/** Of what I am on. */
	under: cut(
		"under me the N is|halfway along the N is|i look down and the N is|i pat the N which is|i feel that the N is|from here the N is|i ask the N and it is|i am still on the N which is",
	),
	/** Of the whole place. */
	place: cut(
		"all at once the N is|i tell everyone the N is|i look round and the N is|if i say so the N is|they say the N is|by order the N is|the whole of the N is",
	),
	/** From in there. */
	inside: cut(
		"it is dark in here and the N is|from the inside the N is|i knock and the N is|i tell its teeth the N is",
	),
	wall: cut(
		"i knock it down with a|i go at it with a|i run at it holding a|i find no door and use a|all i have on me is a",
	),
	"turn.under": cut(
		"over my head the N is|from underneath the N is|i go under the N which is",
	),
	"learn.to":
		cut(`my aunt lets me > my aunt also lets me > my aunt now makes me > my aunt says i must
		i learn to > i also learn to > i even learn to > i still have time to
		i may > i may also > i may even > i might as well`),
	"again.i": cut("or else i|but next time i|but in another story i"),
} satisfies Record<string, string[]>;
/**
 * When the last thing named is the one I mean, "it" is clear, and that is how
 * people talk.
 */
export const LEAVE_IT = cut(
	"~and leave it|~leaving it|~and call it|~calling it|~and swear it is|~swearing it is|and i leave it|and i call it|behind me it is|i look back and it is|i would say it is",
);
/** After "which i hop over": the thing is already in hand. */
export const LEAVE_WHICH = cut("~and leave|~and leave behind me|~and call");
export type SetupId = keyof typeof SETUPS;
export const ENDINGS = [
	"home",
	"away with it",
	"my hat back",
	"famous",
] as const;
/**
 * The end has my hat. It only has to be said once, and everybody goes on about
 * it afterwards.
 */
export const HAT = cut(
	"the end takes my hat|the end has my hat|there goes my hat",
);
export const CAUGHT = cut(
	"that is the end|the end catches me|the end eats the rest of the page|the end gets there first",
);
