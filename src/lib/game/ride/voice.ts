/** Everything the road can say. Data only: `teller.ts` picks, and `results.ts` says what happened.
 *
 * The road is one long sentence, told by one odd person about one day. Between two choices it always goes LINK, RESULT, SETUP:
 *   so  |  i hop over it  |  into a bear that is  [ iron / wet / tiny ]
 * The link is known before the choice, so the eye can read on. The result says who did what to whom because of the word just typed.
 * The setup names the next thing and ends where a word goes.
 *
 * Writing a line: lower case a to z and spaces, present tense. It says what happened or it is funny, and best both.
 * It does not explain what the picture shows, and it claims nothing that the picture will never have.
 * N is who the clause is about, M is the other one, W is a word that is true of me. Results are written with "the N", and are
 * turned into "it" where that is clear, and into "which" where the link was "which". So a line should not say "it" of anything but N.
 *
 * Marks at the start of a line are never typed:
 *   +line  only while I have my hat.   -line  only once the end has it.
 *   ~line  goes on from something I did: "so i hop over it | and leave it".
 *   ^line  goes on from plain movement: "so i hop over it | into a bear".
 * And a > b > c is a joke that comes back changed: a the first time in a ride, then b, then c, then never again.
 *
 * Memories of what a player has read hold a hash of each line with its shelf (`lineKey`), so an edited line counts as unread. */
import type { Axis } from "../contract";
import type { UpId } from "./upgrades";

/** Lines are kept in one string, with bars or line ends between them, so that a whole shelf can be read at a glance. */
const phrases = (shelf: string) =>
	shelf
		.split(/[|\n]/)
		.map((line) => line.trim())
		.filter(Boolean);

/** A quality and which way it goes: "heat-" is cold. */
export type Pole = `${Axis}${"+" | "-"}`;

/** The word that says how a result came of the choice before it. */
export const LINKS = {
	so: "so",
	and: "and",
	which: "which",
	until: "until",
	but: "but",
	because: "because",
	where: "where",
} as const;
/** For when every link starts with a letter that could be typed instead. They mean nothing in particular. */
export const SPARE_LINKS = [
	"then",
	"oh",
	"oddly",
	"naturally",
	"no wonder",
	"of course",
];

// ------------------------------------------------------------------ results

/** The first words of a run, after the first one ever. */
export const OPENERS = phrases(
	"one wet monday|on my day off|one windy night|before breakfast|the next day|one quiet sunday|at the crack of dawn|after a bad lunch|on monday|late for work",
);
/** Before the word that came true instead of the one I said. */
export const MIRRORED = phrases("i mean|or rather");

/** I get to a thing, and this is how I get past it. By `How` in `meeting.ts`. */
export const MEET: Record<string, string[]> = {
	step: phrases(`one hop does it|i skip over the N|i hop over the N twice|i barely see the N|it is a small hop|i hop over the N|i step over the N|i leap over the N|i hop right over the N|i hop over the N and bow|i step over the N and say sorry|i hop over the N on one leg|i hop over the N and feel tall|i clear the N by a mile|the N comes up to my knee|i step over the N like a puddle
		+i tip my hat and hop|+i hold my hat and hop|-i tip no hat and hop|-i hop by with cold ears`),
	climb: phrases(
		"up i go|up and up i go|it is all uphill|i climb the N slowly|i have to climb the N|the N is a long climb|i climb the N the hard way|i climb the N until noon > i climb the N until four > i climb the N until bedtime|i climb the N and fall off the N|i climb the N and need a nap|i climb the N and regret it|i climb the N and forget why|i climb the N and see my house > i climb the N and wave at my house",
	),
	ladder: phrases(
		"i climb the N by its bolts|i climb the N rung by rung|i clang up and over the N|it is mostly ladder|i go up the N like a plumber|the N has rungs and i need them all",
	),
	slide: phrases(
		"i slip over the N|it is all downhill|i hold on and slide|i slide over the N|i skate over the N|i slide across the N|i skate over the N on one leg|i slide off the N backwards|i glide over the N like a waiter|i slide over the N on my dignity|i skate over the N in my socks|i slide over the N and shout whee",
	),
	swim: phrases(
		"i swim for it|i hold my nose|i get very wet|i have to swim the N|i swim the N for ages|the N is a long swim|i swim the N on my back|i swim the N and lose a shoe > i swim the N and lose the other shoe > i swim the N barefoot|i swim the N and swallow a fish > i swim the N and the fish gets out|i paddle over the N with a spoon",
	),
	through: phrases(
		"i step inside the N|i go through the N|i walk through the N|i rip through the N|i walk right through the N|i tear a hole in the N|i put my foot through the N|i open the N at page nine > i open the N at page ten|i cut a small door in the N|i post myself through the N|i read the N and walk on",
	),
	carry: phrases(
		"i get a lift|we go together|the N takes me along|the N carries me|the N gives me a lift|the N picks me up and runs|the N carries me and hums|the N lets me drive > the N lets me drive again > the N asks who taught me to drive|the N gives me a lift and a mint|i ride on the N and wave|the N gives me a ride for nothing",
	),
	tiptoe: phrases(
		"i creep by|i say shh|i take my boots off|i say nothing and pass|i tiptoe past the N|i creep past the N|i creep past the N in my socks|i tuck the N in and creep off|i hold my breath and pass the N|i pass the N a pillow|i creep past the N on all fours",
	),
	bite: phrases(
		"i say ow|the N has a nibble|i lose a sleeve|the N bites me|the N bites my leg > the N bites my other leg|the N eats my sandwich > the N eats my other sandwich > the N eats the paper bag|the N eats one of my boots > the N eats the other boot|the N eats my bus ticket|the N bites me and pulls a face|the N bites me to say hello",
	),
	nip: phrases(
		"the N nips me|the N nips my toe|the N bites my heel|i hop over the N but the N nips me|the N goes for my ankles|the N eats a crumb off my knee",
	),
	singe: phrases(
		"i am toast|i smell burning|the N burns me|the N burns my hand|the N singes my eyebrows > the N cannot find my eyebrows|the N sets fire to my coat > the N sets fire to the same coat|the N toasts me on both sides|the N burns my toast and me",
	),
	ring: phrases(
		"the N tells on me|the N rats on me|the N gives me away|the N tells the end where i am|the N shouts and the end looks up|the N shouts out my address|the N calls the end over",
	),
	pass: phrases(
		"we nod|we squeeze by|i squeeze past the N|i edge past the N|i go round the N with a cough|i nod and go round the N|we both step left > we both step right > we both step left again|+i lift my hat and pass|-i lift no hat and pass",
	),
	warm: phrases(
		"the N only warms my W feet|i dry my socks on the N|i make tea on the N|i toast a bun on the N|the N is nice on my W knees",
	),
	tooth: phrases(
		"the N breaks a tooth on me|the N bites W and is sorry|i am too W for the N to chew",
	),
	share: phrases(
		"i share my lunch with the N > i share my last crust with the N|i have tea with the hungry N|the N cannot bite a W face",
	),
	gone: phrases(
		"nothing is left of the N|i step over what is left|i sweep the N up|so much for the N",
	),
	ash: phrases("the N sets fire to my W coat|i go up in smoke by the N"),
	mush: phrases("the N soaks me and i am only W|i go soggy in the N"),
	ice: phrases("the N freezes me stiff"),
	steam: phrases("i let off steam with the N"),
};
/** The same in few letters, to go after "and". */
export const MEET_BRIEFLY: Record<string, string> = {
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
export const RUBBED = phrases("and i come off W|and leaves me W");
/** One thing does something to another. A did it, B had it done. By rule in `world.ts`. */
export const CHAIN: Record<string, string[]> = {
	steam: phrases(
		"the B puts the A out|the A hisses at the B|the A boils the B dry",
	),
	catch: phrases(
		"the A sets fire to the B|the B catches fire off the A|the A lights the B",
	),
	melt: phrases("the A melts the B|the A thaws the B out"),
	chill: phrases("the A freezes the B|the B catches cold off the A"),
	wake: phrases(
		"the A wakes the B|the B wakes up hungry|the A wakes the hungry B",
	),
	shatter: phrases("the A shatters the B|the A shouts the B to bits"),
	calm: phrases("the A calms the B|the A hugs the B|the A tells the B a story"),
	eat: phrases(
		"the A eats the B|the A has the B for lunch|the A swallows the B whole",
	),
};
/** A rule that happens within one thing. */
export const CHAIN_SELF: Record<string, string[]> = {
	steam: phrases("the A hisses and goes out|the A puts itself out"),
	ice: phrases(
		"the A sets like iron|the A freezes right through|the A goes hard as nails|the A clinks|the A rings like a glass|the A could skate on itself|i can see myself in the A|the A opens as an ice rink",
	),
	ash: phrases("the A burns to ash|the A goes up in smoke"),
	mush: phrases("the A turns to mush|the A goes soggy"),
};
/** Short enough to be the second half. */
export const CHAIN_BRIEFLY: Record<string, string> = {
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
};
/** I say a word of something I have left behind: how it will hold the end. */
export const HOLD: Record<Pole, string[]> = {
	"size+": phrases(
		"the end is stuck|the end says excuse me|the N blocks the end|the end walks into the N|the end asks the N to move|the end eats the N in slices|the end meets the N head on",
	),
	"size-": phrases(
		"the N is only a crumb|the N goes in one bite|the end eats the N by mistake|the end swallows the N like a pill|the end never sees the N|the end asks if that was lunch",
	),
	"heat+": phrases(
		"the end says ouch|the N burns the end|the end burns its tongue|the end has to blow on the N|the end sends out for water",
	),
	"heat-": phrases(
		"the end gets brain freeze|the end licks the N and sticks|the N gives the end toothache|the end sucks the N like a sweet",
	),
	"water+": phrases(
		"the end drinks the N|the end drinks the N in one go|the end asks for a straw|the end has the N as soup",
	),
	"water-": phrases(
		"the N is all crumbs|the end chokes on the N|the end chews and chews|the end asks for butter",
	),
	"noise+": phrases(
		"they have a row|the N shouts at the end|the end shouts back|the end covers its ears|the end has a word with the N",
	),
	"noise-": phrases(
		"the N gets eaten in bed|the N snores inside the end|the N sleeps through being eaten|the end eats the N on tiptoe",
	),
	"heart+": phrases(
		"the N waves the end by|the N lets the end by|the N holds the door for the end|the N offers the end some cake|the N says after you",
	),
	"heart-": phrases(
		"the N bites back|the N bites the end|the N bites the end on the nose|the end meets its match|the N asks the end to lunch",
	),
	"body+": phrases(
		"the N takes ages to chew|the end breaks a tooth|the end breaks a tooth on the N|the end sends the N back|the end goes to the dentist > the end goes back to the dentist > the end sells the dentist a tooth",
	),
	"body-": phrases(
		"the N tears|the N folds|the end reads the N and eats it|the end eats the N like toast|the end screws the N up",
	),
};
/** The same, once the player knows that the end wears what it ate. */
export const RUBS: Record<Pole, string[]> = {
	"size+": phrases(
		"the end swells|the end is stuck|the N blocks the end|the end eats the N and swells|the end lets out its belt > the end needs a new belt|the end eats the N in slices",
	),
	"size-": phrases(
		"the end shrinks|the end eats the N and shrinks|the N makes the end tiny|the end is no bigger than lunch",
	),
	"heat+": phrases(
		"the end heats up|the end gets heartburn|the N lights the end|the end eats the N and hurries|the end catches fire",
	),
	"heat-": phrases(
		"the end shivers|the end gets cold feet > the end asks for warmer socks|the N chills the end|the end eats the N and goes blue",
	),
	"water+": phrases(
		"the end drips|the end drinks the N and drips|the N soaks the end|the end needs a towel",
	),
	"water-": phrases(
		"the end coughs|the end gets a dry throat|the N makes the end cough|the end coughs up dust",
	),
	"noise+": phrases(
		"the end burps|the end hums the N|the end eats the N and yells|the end gets the hiccups",
	),
	"noise-": phrases(
		"the end yawns|the end needs a nap > the end needs a longer nap|the end nods off over the N|the end eats the N and yawns",
	),
	"heart+": phrases(
		"the end says sorry|the end eats the N and is sorry|the end writes the N a card|the end goes soft|the end hands out biscuits",
	),
	"heart-": phrases(
		"the N bites back|the end drools|the N bites the end|the end wants seconds > the end wants thirds|the end eats the N and looks at me",
	),
	"body+": phrases(
		"the end needs oil|the end sticks to a magnet|the end sinks in a little|the end eats the N and clanks|the N turns the end to iron|the end starts to rust|the end clanks",
	),
	"body-": phrases(
		"the end flaps|the end eats the N and flaps|the N turns the end to paper|the end goes thin|the end folds in the wind",
	),
};
/** What a word does to the end. */
export const END: Record<Pole, string[]> = {
	"size+": phrases(
		"the end needs a wider road|the end fills the sky|the end ducks under the clouds|the end blocks out the sun|-the end is too big for my hat",
	),
	"size-": phrases(
		"the end squeaks|the end takes tiny steps|the end trips on twigs|the end falls in a footprint|the end climbs a pebble to look for me|-the end gets lost in my hat",
	),
	"heat+": phrases(
		"the end comes on faster|the end steams along|the end speeds up|the end runs for the sea and i am on the way|the end comes on like a rash|-the end sets fire to my hat",
	),
	"heat-": phrases(
		"the end dawdles|the end slows down|the end stops to find a glove > the end stops to find the other glove|the end stamps its feet|-the end pulls my hat down over its ears",
	),
	"water+": phrases(
		"the end drips|the end squelches|the end leaves puddles|the end squelches after me|-the end wrings out my hat",
	),
	"water-": phrases(
		"the end coughs|the end has to cough|the end stops for a drink > the end stops for another drink|the end croaks my name",
	),
	"noise+": phrases(
		"the end sings|the end sings the wrong words > the end sings the second verse|the end shouts my name|the end hums as it runs|-the end sings about my hat",
	),
	"noise-": phrases(
		"the end nods off|the end yawns|the end sleepwalks after me|the end snores in step|-the end pulls my hat over its eyes",
	),
	"heart+": phrases(
		"the end waves|the end waits for me|the end slows down to wave|the end picks me a flower > the end picks me another flower|the end asks how i am|-the end says sorry about my hat|-the end tips my hat to me",
	),
	"heart-": phrases(
		"the end drools|the end runs at me|the end ties on a napkin|the end smells my sandwich|the end licks its lips|-the end starts to eat my hat",
	),
	"body+": phrases(
		"the end clanks|the end rings like a till|the end clanks after me|the end walks through a wall|the end shakes the road",
	),
	"body-": phrases(
		"the end flaps|the end gets caught in a gate|the end flaps about|the end snags on a hedge|the end blows off the road|-the end chases my hat in the wind",
	),
};
/** The word on the end reacted with the one before, and that stops it dead. */
export const END_REACTS: Record<string, string[]> = {
	ash: phrases("the end goes up in smoke|the end burns down and starts over"),
	mush: phrases("the end falls apart and sulks|the end goes soggy and stops"),
	ice: phrases("the end freezes in mid step|the end freezes solid"),
	steam: phrases("the end hisses and stops|the end boils over and stops"),
};
/** The same, on me. */
export const ME_REACTS: Record<string, string[]> = {
	ash: phrases("i go up in smoke|my coat goes up in smoke"),
	mush: phrases("i go soggy|i fall apart and dry off"),
	ice: phrases("i freeze in my wet coat"),
	steam: phrases("i hiss like a kettle|i let off steam and feel better"),
};
/** What a word does to me. */
export const ME: Record<Pole, string[]> = {
	"size+": phrases(
		"i block the view|i bump into clouds|i duck under the moon|i can see next week|birds sit on me|+birds nest in my hat",
	),
	"size-": phrases(
		"i squeak|i trip on a crumb|i need a ladder for a pebble|the grass is a forest|i shout and nobody hears|+i could sleep in my hat",
	),
	"heat+": phrases(
		"i crackle|i glow a bit|moths follow me > more moths follow me|i smoke a little|i light my own way|i go well with cheese",
	),
	"heat-": phrases(
		"i shiver|my nose falls asleep|my teeth chatter in tune|i grow an icicle > i grow a second icicle|i cannot feel my aunt",
	),
	"water+": phrases(
		"i drip|i leave puddles|i squelch|i drip on everybody|a fish swims out of my sleeve",
	),
	"water-": phrases(
		"i creak|i creak like a gate|i crumble a little|i cough up dust",
	),
	"noise+": phrases(
		"i sing|i shout my own name|i sing and dogs join in|i can hear myself think|windows open to look",
	),
	"noise-": phrases(
		"i snore|i dream that i am typing > i dream that i am still typing|i snore as i go|my feet go on without me",
	),
	"heart+": phrases(
		"i pat a gate|i forgive a puddle|i say sorry to a hedge > i say sorry to the same hedge|i wave at the trees|i write to my aunt at last",
	),
	"heart-": phrases(
		"i drool|i eye a hedge|i eat my words|i eat my map > i eat my ticket|i look at my sandwich",
	),
	"body+": phrases(
		"i clank|i clank as i go|i ring when i sneeze|i rust a little",
	),
	"body-": phrases(
		"i flap|i crease|i flap in the wind|i hold on to my corners|the wind folds me in half|i write a list on my arm",
	),
};
/** What a word does to something still ahead, or to something when no end is coming. */
export const SHOW: Record<Pole, string[]> = {
	"size+": phrases(
		"the N blocks the view|the N fills the road|the N hides the sun|the N gets as big as a town",
	),
	"size-": phrases(
		"the N squeaks|the N would fit in a teacup|i nearly lose the N|the N shrinks to a dot",
	),
	"heat+": phrases(
		"the N glows|the N crackles|the N lights the road|the N goes up like a bonfire",
	),
	"heat-": phrases(
		"the N shivers|the N grows icicles|the N goes blue|the N cannot feel its feet",
	),
	"water+": phrases(
		"the N squelches|the N drips|the N springs a leak|the N makes a puddle",
	),
	"water-": phrases(
		"the N cracks a little|the N creaks|the N puffs out dust|the N asks for a drink",
	),
	"noise+": phrases(
		"the N hums|the N starts to sing|the N shouts good morning|the N breaks a window",
	),
	"noise-": phrases(
		"the N yawns|the N snores|the N lies down|the N mutters in its sleep",
	),
	"heart+": phrases(
		"the N waves|the N smiles at me|the N asks after my aunt|the N says sorry to everyone",
	),
	"heart-": phrases(
		"the N drools|the N licks its lips|the N asks what is in my bag|the N looks at my sandwich",
	),
	"body+": phrases(
		"the N clanks|the N clangs|the N grows rivets|the N rings when i knock",
	),
	"body-": phrases(
		"the N flaps|the N rustles|the N turns a page|the N folds itself in half",
	),
};
/** One word for everybody. */
export const ALL: Record<Pole, string[]> = {
	"size+": phrases("it gets crowded"),
	"size-": phrases("the grass is a forest"),
	"heat+": phrases("nobody needs a coat"),
	"heat-": phrases("we clink when we wave"),
	"water+": phrases("we all want a towel"),
	"water-": phrases("we all want a drink"),
	"noise+": phrases("nobody hears a thing"),
	"noise-": phrases("the road goes quiet"),
	"heart+": phrases("we all shake hands"),
	"heart-": phrases("we all look at each other"),
	"body+": phrases("we sound like a kitchen"),
	"body-": phrases("we all fear the wind"),
};
/** One word for two of them. */
export const BOTH: Record<Pole, string[]> = {
	"size+": phrases("they fight for the sky|there is no room for me"),
	"size-": phrases("i put them in my pocket|i need my glasses"),
	"heat+": phrases("they light the road|they crackle in turn"),
	"heat-": phrases("they stick together|they both go blue"),
	"water+": phrases("they share a puddle|they both drip"),
	"water-": phrases("they both creak|they share a cough"),
	"noise+": phrases("they sing in two keys|they have a sing off"),
	"noise-": phrases("they snore in turn|they share a pillow"),
	"heart+": phrases("they say after you|they both smile at me"),
	"heart-": phrases("they toss a coin for me|they both look at me"),
	"body+": phrases("they clang like bells|they both grow rivets"),
	"body-": phrases("they rustle like a letter|they both flap"),
};
/** The hill is a whale, and I am standing on it. */
export const HILL: Record<Pole, string[]> = {
	"size+": phrases(
		"i can see my aunt from here|i can see the sea|the hill goes up and i go too",
	),
	"size-": phrases(
		"it is more of a step|the hill sinks like a cushion|the hill is more of a bump",
	),
	"heat+": phrases(
		"i hop from foot to foot|the hill smokes|my boots melt a little",
	),
	"heat-": phrases("i skid|it snows on us both|i lose my footing"),
	"water+": phrases(
		"i sink to my knees|the hill squirts water at the sky|the grass goes soggy",
	),
	"water-": phrases(
		"it crumbles a little|the hill cracks like old bread|the grass goes brown",
	),
	"noise+": phrases(
		"i feel it in my teeth|the hill booms and my knees shake|the hill sings one low note",
	),
	"noise-": phrases(
		"it rolls over in bed|the hill snores under my boots|the hill sighs in its sleep",
	),
	"heart+": phrases("it likes my boots|the hill wags its tail|the hill hums"),
	"heart-": phrases(
		"i walk a little faster|the hill opens one eye|the hill rumbles like a stomach",
	),
	"body+": phrases(
		"it needs a tin opener|the hill clangs when i stamp|my boots ring",
	),
	"body-": phrases(
		"i write my name on it|the hill rustles|the hill crackles under me",
	),
};
/** What I said of the editor does not stick. Always after "but". */
export const CROSSED = phrases(
	"the N crosses that out|the N says no|the N tuts|the N has a query|the N says see above|the N writes no in the margin|the N would put it differently|the N sighs and rubs that out",
);

/** The law of a place. After "where". */
export const LAW: Record<string, string[]> = {
	library: phrases(
		"everything is paper|the bricks are paper|even the tea is paper",
	),
	harbour: phrases("everything is wet|the dust is damp|everybody has wet feet"),
	winter: phrases(
		"everything is frozen|the smoke has frozen|even the soup is ice",
	),
	nursery: phrases(
		"everything is asleep|the clock is asleep|nothing is awake yet",
	),
	circus: phrases(
		"everything is hungry|nobody has had lunch|the cakes are nervous",
	),
	valley: phrases("words echo|every word goes on a bit"),
	mirror: phrases("words come true backwards|yes means no"),
};
/** Why I would want an upgrade. After "because". How it works is `UPGRADES[id].text`, for the page to show. */
export const LEARNT: Record<UpId, string[]> = {
	not: phrases("it is not wednesday|nobody said not to"),
	again: phrases("because|i may"),
	both: phrases("the next one is shy|two is company"),
	pocket: phrases("i have a pocket|it is still warm"),
	clean: phrases("my hands are clean|three is a mean number"),
	long: phrases("the end reads slowly|the end looks them up"),
	me: phrases("i felt left out|i am here too"),
	small: phrases("they are small|one is never enough"),
	stay: phrases("words wear off|i never do"),
	alike: phrases("bears burn better|wet whales weigh more"),
	borrow: phrases("i always give them back|a kettle has some spare"),
	hush: phrases("it was here first|it has done nothing wrong"),
	aside: phrases("of the weather|i would rather not say"),
	rhyme: phrases("a bear is nearly a chair|it is a moose or a goose"),
	like: phrases("they are all alike to me|i know what i like"),
	swap: phrases("nobody is looking|the queue is long"),
};
/** After an upgrade did something that is not a word. What it did has just been typed, so these do not say it again. */
export const TURNED: Record<"itself" | "become" | "like" | "swap", string[]> = {
	itself: phrases(
		"nobody can argue|the N looks pleased|the N was never in doubt|the N nods at me|everyone agrees",
	),
	become: phrases(
		"i knew it all along|the N had me fooled|the N looks relieved|nobody says a word",
	),
	like: phrases(
		"i cannot tell them apart|one of them is cross|the N wants no thanks|the N denies it",
	),
	swap: phrases(
		"nobody says thank you|the view is better|i lose count|the N likes it there",
	),
};
/** Somebody I chose comes on. */
export const NOUN_IN = phrases(
	"the N takes a bow|the N forgets its lines|the N asks where to stand|the crowd goes quiet",
);
/** In the shop, W is the word itself. */
export const SOLD = phrases("W goes in a paper bag|nobody will miss W");
export const BOUGHT = phrases("i keep W in my pocket|W fits me nicely");

// ------------------------------------------------------------------ setups

/** The clause that names the next thing. Each ends where a word goes. */
export const SETUPS = {
	/** Something new. */
	arrive:
		phrases(`^into a N that is|^and into a N that is|^straight into a N that is|~and meet a N that is|~and bump into a N that is|~only to find a N that is|~and say good day to a N that is
		and a N is|but a N is|then a N is|some N is|a lost N is|a spare N is|a second hand N is|a passing N is|a famous N is|one more N is|a N i know is|here a N is|up ahead a N is|in my way a N is|by the road a N is|round the bend a N is
		i meet a N that is|here comes a N that is|i trip on a N that is|i am late for a N that is|i am sold a N that is|somebody parks a N that is|the post brings a N that is
		a N swears it is|a N tells me it is|a N wants a word and is|a N i once bit is|a N i never liked is|a N from my school is|a N with my name is|a N nobody ordered is|a N who knows my aunt is|a N late for work is|a N about my age is|a N i dreamt about is|a N i owe money to is
		my dentist the N is|my landlord the N is|my cousin the N is|my boss the N is|my lawyer the N is|my old teacher the N is
		my aunt sends a N that is > my aunt sends one more N that is > my aunt sends her last N that is`),
	/** Two that touch. I reach N first. */
	pair: phrases(
		"by a M a N is|next to a M a N is|a M brings a N that is|a M walks a N that is|a M blames a N that is|a M lends me a N that is|a M argues with a N that is|a M is married to a N that is|a M dances with a N that is|a M hides behind a N that is",
	),
	/** Already here, and next. */
	next: phrases(
		"and the N is|but the N is|while the N is|the N is next and is|next door the N is|its friend the N is|and even the N is|that leaves the N which is",
	),
	/** Behind me now. The end gets to it next. */
	leave: phrases(
		"~and leave the N|~leaving the N|~and call the N|~calling the N|i leave the N|and i leave the N|i call the N|behind me the N is|i look back and the N is|i tell the end the N is|i lend the end a N that is|the end gets a N that is|i wave and the N is",
	),
	end: phrases(
		"the N is|and the N is|but the N is|i call the N|i tell the N it is|i hope the N is|i hear the N is|i pretend the N is|behind me the N is|if you ask me the N is|~and tell the N it is|~and hope the N is|my aunt thinks the N is > my aunt still thinks the N is",
	),
	me: phrases(
		"i feel|i am|on mondays i am|the doctor says i am > a second doctor says i am|my aunt thinks i am > my aunt is sure i am|my ticket says i am|it turns out i am|i forgot to say i am|people say i am|for some reason i am",
	),
	"bridge.on": phrases(
		"on a bridge a N is|a N on a bridge is|a N guards a bridge and is",
	),
	"bridge.end": phrases(
		"the bridge is|and the bridge is|~and leave the bridge|i leave the bridge|the end gets a bridge that is",
	),
	"queue.first": phrases("a M waits for a N that is|a M follows a N that is"),
	"queue.last": phrases(
		"last a N is|behind them a N is|a N pushes in and is|after them a N is",
	),
	"sky.all": phrases(
		"today we are all|the king says we are all|the forecast says we are all|a bell rings and we are all",
	),
	"rider.on": phrases(
		"i carry a N that is|i adopt a N that is|on my back a N is|a N wants a lift and is",
	),
	"rider.off": phrases(
		"my N gets off and is|i put down my N which is|~and put down my N which is|the N hops off and is",
	),
	"letter.send": phrases(
		"far away a N is|i write home that a N is|i write to a N that is|i tell my aunt that a N is",
	),
	"letter.come": phrases(
		"the N i wrote about is|the N writes back and is|the N from my letter is",
	),
	"cast.who": phrases(
		"on stage comes a|the curtain opens on a|under a sheet is a|the hero is played by a|who should it be but a",
	),
	"cast.mood": phrases(
		"the N is|on stage the N is|tonight the N is|the crowd hears the N is",
	),
	"red.it": phrases(
		"in red ink a N is|the end says a N is|the end writes that a N is",
	),
	"red.me": phrases(
		"the end says i am|the end claims i am|the end insists i am|in red ink i am",
	),
	both: phrases(
		"a N and a M are both|here a N and a M are both|a N and its M are both",
	),
	"shop.sell": phrases(
		"i sell the word|nothing will ever be|a shop buys the word",
	),
	"shop.buy": phrases("i swap it for|i spend it all on|in return i get"),
	"round.again": phrases(
		"back round to a N that is|i am back at a N that is|the road loops to a N that is|the same old N is",
	),
	friend: phrases(
		"the same N is|here again the N is|my old friend the N is|the N has waited and is|i know that N and it is|the N remembers me and is",
	),
	"mirror.it": phrases(
		"in the mirror a N is|upside down a N is|a N walks backwards and is",
	),
	"valley.it": phrases(
		"a N shouts at a M and is|i tell a M that a N is|a N waves to a M and is",
	),
	"hill.one": phrases(
		"i climb a hill that is|up ahead a hill is|in my way a hill is|the road climbs a hill that is",
	),
	"hill.two": phrases(
		"it breathes and is|it has a tail and is|it is a whale and is",
	),
	"hill.three": phrases("it is also|from the top it is|between its ears it is"),
	"hill.four": phrases(
		"i leave the hill|~and leave the hill|behind me the hill is|the end gets a hill that is",
	),
	"editor.one": phrases(
		"a paper editor is|in my way a paper editor is|a paper editor wants a word and is",
	),
	"editor.by": phrases(
		"beside it a N is|it misses a N that is|behind its back a N is",
	),
	"editor.next": phrases(
		"then a N is|on its left a N is|round it peeps a N that is",
	),
	"last.end": phrases(
		"in front the N is|on the last page the N is|the N is in front and is",
	),
	"last.word": phrases(
		"here comes the N which is|the N arrives and is|one word left and the N is|my last word is that the N is",
	),
	"last.how": phrases("that is how i got|which is how i got"),
	"fork.to":
		phrases(`i catch a bus to the > the bus goes on to the > the bus gets lost in the > i get off and walk to the
		a sign points to the > the next sign says the > a sign shrugs at the > no sign says the
		my ticket says the > my ticket also says the > the back of it says the > in pencil it says the
		i turn off to the > i back into the > i fall into the > i give up and try the`),
	"learn.to":
		phrases(`my aunt lets me > my aunt also lets me > my aunt now makes me > my aunt says i must
		i learn to > i also learn to > i even learn to > i still have time to
		i may > i may also > i may even > i might as well`),
	"again.i": phrases("or else i|but next time i|but in another story i"),
} satisfies Record<string, string[]>;
/** Setups for when the last thing named is the one I mean, so "it" is clear. */
export const LEAVE_IT = phrases(
	"~and leave it|~leaving it|~and call it|~calling it|~and swear it is|~swearing it is|and i leave it|and i call it|behind me it is|i look back and it is|i would say it is",
);
/** Setups for after "which i hop over", where the thing needs no name at all. */
export const LEAVE_WHICH = phrases("~and leave|~and leave behind me|~and call");
export type SetupId = keyof typeof SETUPS;
/** What the last gap of a finished story offers: how I got there. */
export const ENDINGS = [
	"home",
	"away with it",
	"my hat back",
	"famous",
] as const;
/** The end takes my hat instead of me. Said once, right after it happens. */
export const HAT = phrases(
	"the end takes my hat|the end has my hat|there goes my hat",
);
/** The last clause of a story that was caught. */
export const CAUGHT = phrases(
	"that is the end|the end catches me|the end eats the rest of the page|the end gets there first",
);
