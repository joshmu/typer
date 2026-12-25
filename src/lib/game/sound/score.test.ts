import { describe, expect, it } from "vitest";
import type { Axis, Happening } from "../contract";
import { FakeAudioContext, FakeGain } from "./fake-audio-context";
import { createScore, type GameScore } from "./score";

const FRAME = 1 / 60;
const AXES: Axis[] = ["size", "heat", "noise", "heart", "body", "water"];

const met = (how: string, letters: number): Happening => ({
	kind: "met",
	how,
	thing: "wolf",
	letters,
});
const chain = (what: string, depth: number): Happening => ({
	kind: "chain",
	what,
	a: "wolf",
	b: "church",
	depth,
});

/** One of everything the rules can say, except the end of the ride. */
const EVERYTHING: Happening[] = [
	{ kind: "key", good: true, streak: 1, ch: "a" },
	{ kind: "key", good: true, streak: 2, ch: " " },
	{ kind: "key", good: true, streak: 90 },
	{ kind: "key", good: false, streak: 0 },
	...AXES.flatMap((axis): Happening[] => [
		{ kind: "said", word: "w", axis, dir: 1, of: "wolf" },
		{ kind: "said", word: "w", axis, dir: -1, of: "the end" },
		{ kind: "said", word: "w", axis, dir: 1, of: "me" },
	]),
	{ kind: "said", word: "blue", axis: null, dir: 1, of: "wolf" },
	...["steam", "ice", "ash", "mush", "catch", "melt", "chill", "wake"].map(
		(what, i) => chain(what, i + 1),
	),
	...["eat", "shatter", "something new"].map((what) => chain(what, 1)),
	...["gone", "through", "fire", "warm", "slide", "crack", "tiptoe"].map(
		(how) => met(how, 0),
	),
	...["carry", "share", "something new"].map((how) => met(how, 10)),
	...["climb", "swim", "bite", "tooth", "ring", "step", "squeeze"].map((how) =>
		met(how, -9),
	),
	{ kind: "held", thing: "piano", letters: 14 },
	...["library", "harbour", "winter", "nursery", "circus", "last", "attic"].map(
		(id): Happening => ({ kind: "place", id }),
	),
	{ kind: "hurt", hp: 2 },
	{ kind: "hurt", hp: 1 },
];

function advance(score: GameScore, ctx: FakeAudioContext, seconds: number) {
	const end = ctx.currentTime + seconds;
	while (ctx.currentTime < end) {
		ctx.advanceTo(ctx.currentTime + FRAME);
		score.advance(FRAME);
	}
}

function type(score: GameScore, ctx: FakeAudioContext, text: string) {
	let streak = 0;
	for (const ch of text) {
		advance(score, ctx, 0.12);
		score.hear({ kind: "key", good: true, streak: ++streak, ch });
	}
}

/** A short ride with one of everything in it. */
function playRide(score: GameScore, ctx: FakeAudioContext, won = true) {
	type(score, ctx, "once upon a road there was a wolf ");
	score.danger(0.9);
	for (const happening of EVERYTHING) {
		score.hear(happening);
		type(score, ctx, "and so i go ");
	}
	advance(score, ctx, 4);
	score.hear({ kind: "over", won });
	advance(score, ctx, 1);
}

function started(volume?: number) {
	const ctx = new FakeAudioContext();
	const score = createScore();
	if (volume !== undefined) {
		score.volume(volume);
	}
	score.start(ctx.asContext, 96);
	return { ctx, score };
}

/** The last gain before the speakers. */
function outputOf(ctx: FakeAudioContext) {
	const [output] = [...ctx.destination.inputs].slice(-1);
	if (!(output instanceof FakeGain)) {
		throw new Error("nothing feeds the speakers");
	}
	return output.gain;
}

/** Long enough for the fade of `stop` to have ended. */
const letFadeOut = (ctx: FakeAudioContext) =>
	ctx.advanceTo(ctx.currentTime + 2);

describe("a ride", () => {
	it.each([true, false])("never schedules in the past (won: %s)", (won) => {
		const { ctx, score } = started();
		playRide(score, ctx, won);
		score.volume(0.5);
		score.stop();
		letFadeOut(ctx);

		const late = ctx.scheduled.filter(({ askedAt, at }) => at < askedAt);
		expect(ctx.scheduled.length).toBeGreaterThan(1000);
		expect(late).toEqual([]);
	});

	it.each(
		EVERYTHING.map((happening) => [JSON.stringify(happening), happening]),
	)("makes a sound for %s", (_, happening) => {
		const { ctx, score } = started();
		const before = ctx.voices.length;
		score.hear(happening as Happening);
		expect(ctx.voices.length).toBeGreaterThan(before);
	});

	it.each([true, false])(
		"ends once, and then hears no more (won: %s)",
		(won) => {
			const { ctx, score } = started();
			type(score, ctx, "a wolf ");
			score.hear({ kind: "over", won });
			const atTheEnd = ctx.voices.length;
			score.hear({ kind: "over", won: !won });
			for (const happening of EVERYTHING) {
				score.hear(happening);
			}
			expect(ctx.voices).toHaveLength(atTheEnd);
		},
	);

	it("schedules the same for the same ride, on the first start and on the next", () => {
		const first = started();
		playRide(first.score, first.ctx);
		first.score.stop();

		const again = new FakeAudioContext();
		first.score.start(again.asContext, 96);
		playRide(first.score, again);
		first.score.stop();

		const second = started();
		playRide(second.score, second.ctx);
		second.score.stop();

		expect(second.ctx.scheduled).toEqual(first.ctx.scheduled);
		expect(again.scheduled).toEqual(first.ctx.scheduled);
	});

	it("plays nothing of its own while the player is safe and still", () => {
		const { ctx, score } = started();
		advance(score, ctx, 5);
		expect(ctx.voices).toHaveLength(0);
	});

	it("plays nothing while the context is not running", () => {
		const { ctx, score } = started();
		ctx.state = "suspended";
		type(score, ctx, "a wolf ");
		expect(ctx.voices).toHaveLength(0);
	});

	it("piles up no changes while the context is not running", () => {
		const { ctx, score } = started();
		ctx.state = "suspended";
		const scheduled = ctx.scheduled.length;
		score.danger(1);
		for (let frame = 0; frame < 60; frame++) {
			score.advance(FRAME);
		}
		expect(ctx.scheduled).toHaveLength(scheduled);
	});

	it("lets go of a note when it has rung out", () => {
		const { ctx, score } = started();
		const quiet = ctx.connectedNodes.length;
		score.hear({ kind: "key", good: true, streak: 1, ch: "a" });
		expect(ctx.connectedNodes.length).toBeGreaterThan(quiet);
		advance(score, ctx, 2);
		expect(ctx.connectedNodes).toHaveLength(quiet);
	});
});

describe("volume", () => {
	it("is full, and left alone, unless it is set", () => {
		const { ctx, score } = started();
		playRide(score, ctx);
		expect(outputOf(ctx).value).toBe(1);
		expect(outputOf(ctx).changes).toEqual([]);
	});

	it("is there from the first note when it was set before the start", () => {
		const { ctx } = started(0.3);
		expect(outputOf(ctx).value).toBe(0.3);
		expect(outputOf(ctx).changes).toEqual([]);
	});

	it("eases to a new level in about 50 ms", () => {
		const { ctx, score } = started();
		advance(score, ctx, 1);
		score.volume(0.4);

		const [change] = outputOf(ctx).changes;
		expect(change.target).toBe(0.4);
		expect(change.at).toBe(ctx.currentTime);
		const leftAfter50Ms = Math.exp(-0.05 / change.timeConstant);
		expect(leftAfter50Ms).toBeCloseTo(0.05, 2);
	});

	it.each([
		[-1, 0],
		[7, 1],
	])("takes %s as %s", (asked, target) => {
		const { ctx, score } = started();
		score.volume(asked);
		expect(outputOf(ctx).changes[0].target).toBe(target);
	});

	it("is kept from one ride to the next, also when set between them", () => {
		const { score } = started();
		score.volume(0.6);
		const second = new FakeAudioContext();
		score.start(second.asContext, 96);
		expect(outputOf(second).value).toBe(0.6);

		score.stop();
		score.volume(0.2);
		const third = new FakeAudioContext();
		score.start(third.asContext, 96);
		expect(outputOf(third).value).toBe(0.2);
	});
});

describe("stop", () => {
	it("fades out instead of cutting off", () => {
		const { ctx, score } = started();
		const output = outputOf(ctx);
		score.stop();
		expect(output.changes.at(-1)?.target).toBe(0);
		expect(ctx.destination.inputs.size).toBe(1);
	});

	it.each([true, false])(
		"leaves nothing running or connected, even with an ending still to come (won: %s)",
		(won) => {
			const { ctx, score } = started();
			playRide(score, ctx, won);
			expect(ctx.runningSources.length).toBeGreaterThan(5);
			score.stop();
			letFadeOut(ctx);
			expect(ctx.runningSources).toHaveLength(0);
			expect(ctx.connectedNodes).toHaveLength(0);
			expect(ctx.destination.inputs.size).toBe(0);
		},
	);

	it("lets everything go at once when the context is not running, since its clock stands still", () => {
		const { ctx, score } = started();
		type(score, ctx, "a wolf ");
		ctx.state = "suspended";
		score.stop();
		expect(ctx.connectedNodes).toHaveLength(0);
		const waiting = ctx.runningSources.filter((source) => source.onended);
		expect(waiting).toHaveLength(0);
	});

	it("does nothing before the start or a second time", () => {
		const score = createScore();
		score.stop();
		const ctx = new FakeAudioContext();
		score.start(ctx.asContext, 96);
		score.stop();
		const scheduled = ctx.scheduled.length;
		score.stop();
		expect(ctx.scheduled).toHaveLength(scheduled);
	});

	it("is deaf to whatever the game still says", () => {
		const { ctx, score } = started();
		score.stop();
		const nodes = ctx.nodes.length;
		const scheduled = ctx.scheduled.length;
		for (const happening of EVERYTHING) {
			score.hear(happening);
		}
		score.danger(1);
		score.advance(FRAME);
		score.volume(0.5);
		expect(ctx.nodes).toHaveLength(nodes);
		expect(ctx.scheduled).toHaveLength(scheduled);
	});
});

describe("start again", () => {
	it("holds no more nodes after ten starts than after one", () => {
		const { ctx, score } = started();
		const once = ctx.connectedNodes.length;
		const runningOnce = ctx.runningSources.length;
		for (let start = 2; start <= 10; start++) {
			type(score, ctx, "a wolf that is ");
			score.stop();
			score.start(ctx.asContext, 96);
		}
		letFadeOut(ctx);
		expect(ctx.connectedNodes).toHaveLength(once);
		expect(ctx.runningSources).toHaveLength(runningOnce);
		expect(ctx.destination.inputs.size).toBe(1);

		score.stop();
		letFadeOut(ctx);
		expect(ctx.connectedNodes).toHaveLength(0);
		expect(ctx.runningSources).toHaveLength(0);
	});

	it("plays on another context, and leaves the first", () => {
		const { ctx: first, score } = started();
		type(score, first, "a wolf ");
		const second = new FakeAudioContext();
		// without a stop: starting is enough
		score.start(second.asContext, 120);
		letFadeOut(first);
		expect(first.connectedNodes).toHaveLength(0);
		expect(first.runningSources).toHaveLength(0);

		type(score, second, "a wolf ");
		expect(second.voices.length).toBeGreaterThan(6);
	});
});
