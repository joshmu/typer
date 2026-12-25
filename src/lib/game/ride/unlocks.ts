/** What doing something once in a sentence opens. None makes the rider stronger. */
export interface Unlock {
	id: string;
	opens: string;
	/** What has to happen in a run. `feats.ts` watches for it. */
	by: string;
	/** On the empty spine in the book. */
	hint: string;
}
export const UNLOCKS: Unlock[] = [
	{
		id: "today",
		opens: "Today's page: one seed for everyone",
		by: "ride three runs",
		hint: "the same story for everybody",
	},
	{
		id: "retell",
		opens:
			"Say it differently: the same things in the same places, in other words",
		by: "finish two runs",
		hint: "it could have gone another way",
	},
	{
		id: "blank",
		opens:
			"Your own words: no words are offered, and any of the twelve will do",
		by: "say ten different words in one run",
		hint: "a page with nothing suggested",
	},
	{
		id: "kettle",
		opens: "Ride as a kettle: small, hot and iron",
		by: "be burning when a run changes place",
		hint: "a story told by something hot",
	},
	{
		id: "ghost",
		opens: "Ride as a ghost: you are paper",
		by: "go through three things in one run",
		hint: "a story told by something thin",
	},
	{
		id: "whale",
		opens: "Ride as a whale: big and wet",
		by: "hop over a whale",
		hint: "a story told by something large",
	},
	{
		id: "snowman",
		opens: "Ride as a snowman: kind and frozen",
		by: "thaw a snowman, and meet it",
		hint: "a story told by something cold",
	},
	{
		id: "liar",
		opens:
			"The liar's version: the mirror's law, from the first word to the last",
		by: "leave the mirror with a long lead",
		hint: "not one word of this is true",
	},
	{
		id: "short",
		opens: "A short story: one place, then the last page",
		by: "get off the hill",
		hint: "brief",
	},
	{
		id: "friend",
		opens:
			"A page for a friend: my old friends wait in it, and my words are the red ink",
		by: "have an old friend turn up on the last page",
		hint: "written by somebody you know",
	},
];
