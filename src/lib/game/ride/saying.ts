/** Makes what was said come true: a word, or what an upgrade does instead of a word. */
import type { Happening } from "../contract";
import { PLACES, wordFor } from "./content";
import { stuns } from "./holding";
import { gainLead, type Outcome, react, rubOff } from "./outcome";
import { REACTING } from "./tuning";
import type { Hit } from "./upgrades";
import { type Thing, tell, thing } from "./world";
import { findThing, landsAs, type World } from "./world-state";

export function sayHits(
	world: World,
	outcome: Outcome,
	said: Hit[],
	holds: number | undefined,
) {
	const hits = said.map(
		(hit): Hit =>
			"say" in hit ? { ...hit, say: landsAs(world, hit.say) } : hit,
	);
	const main = hits[0];
	if (main && "say" in main && main.times) {
		spreadByLaw(world, hits, main);
		const first = said[0];
		world.lastWord = "say" in first ? wordFor(first.say) : "";
		world.nextWordIsStrong = false;
	}
	for (const hit of hits) {
		applyHit(world, outcome, hit);
	}
	if (main && "hush" in main) {
		world.nextWordIsStrong = true;
	}
	world.endStandsStill += holds ?? 0;
	react(world, outcome);
}

type SayHit = Extract<Hit, { say: unknown }>;

/** Some places make a word land on more than the thing it was said of. */
function spreadByLaw(world: World, hits: Hit[], main: SayHit) {
	const law = PLACES[world.place];
	const isHit = (name: string) =>
		hits.some((hit) => "to" in hit && hit.to === name);
	const index = world.things.findIndex((it) => it.noun === main.to);
	const next = index < 0 ? null : world.things[index + 1];
	if (law.echo && next && !isHit(next.noun)) {
		hits.push({ ...main, to: next.noun, times: 1 });
	}
	if (law.end && !isHit("end")) {
		hits.push({ ...main, to: "end", times: 1 });
	}
}

function applyHit(world: World, outcome: Outcome, hit: Hit) {
	const said = (word: string, of: string): Happening => ({
		kind: "said",
		word,
		axis: null,
		dir: 1,
		of,
	});
	if ("hush" in hit) {
		outcome.events.push(said("itself", hit.hush));
		return;
	}
	const target = findThing(world, hit.to);
	if (!target) {
		return;
	}
	if ("become" in hit) {
		if (!world.things.some((it) => it.noun === hit.become)) {
			Object.assign(target, { ...thing(hit.become), at: target.at });
			outcome.events.push(said(hit.become, hit.to));
		}
	} else if ("like" in hit) {
		const model = findThing(world, hit.like);
		if (model) {
			copyQualities(model, target);
			outcome.events.push(said(`like ${hit.like}`, hit.to));
		}
	} else if ("swap" in hit) {
		if (swapPlaces(world, target, hit.swap)) {
			outcome.events.push(said("swapped", hit.to));
		}
	} else {
		applyWord(world, outcome, target, hit);
	}
}

function copyQualities(from: Thing, to: Thing) {
	const { size, heat, water, noise, heart, body, mark } = from;
	Object.assign(to, { size, heat, water, noise, heart, body, mark });
}

function swapPlaces(world: World, one: Thing, otherNoun: string): boolean {
	const { things } = world;
	const i = things.indexOf(one);
	const j = things.findIndex((it) => it.noun === otherNoun);
	if (i < 0 || j < 0) {
		return false;
	}
	[things[i].at, things[j].at] = [things[j].at, things[i].at];
	[things[i], things[j]] = [things[j], things[i]];
	if (i === 0 || j === 0) {
		world.eaten = 0;
	}
	return true;
}

/** A word on a half eaten thing means the end has to start on most of it again. */
const EATEN_AFTER_WORD = 0.35;

function applyWord(
	world: World,
	outcome: Outcome,
	target: Thing,
	{ to, say, times, stays }: SayHit,
) {
	if (!times) {
		makeItStay(world, target);
		return;
	}
	if (target.who === "thing") {
		for (let i = 0; i < times; i++) {
			tell(target, say);
		}
		if (stays) {
			target.stays = true;
		}
		if (world.things[0] === target && world.passed > 0) {
			world.eaten = Math.min(world.eaten, EATEN_AFTER_WORD);
		}
	} else {
		const reactions = rubOff(world, target, say, !!stays, {
			outright: true,
			times,
		});
		if (target.who === "end") {
			world.endStandsStill += stuns(reactions);
		}
		outcome.addChain(reactions);
		if (target.who === "me") {
			for (const { id } of reactions) {
				gainLead(world, outcome, REACTING[id] ?? 0);
			}
		}
	}
	outcome.events.push({
		kind: "said",
		word: wordFor(say),
		axis: say[0],
		dir: say[1],
		of: to,
	});
}

function makeItStay(world: World, target: Thing) {
	if (target.who === "thing") {
		target.stays = true;
	} else if (target.who === "me") {
		world.myWordOutlasts = 1;
	} else {
		world.endWordOutlasts = 1;
	}
}
