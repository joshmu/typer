import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { SimEvent } from "./events";
import {
	eventsHash,
	type InputLog,
	type LoggedEvent,
	runReplay,
	stateHash,
} from "./replay";
import { createInitialState } from "./state";
import { type GameEvent, step } from "./step";

const FIXTURE_DIR = join(
	process.cwd(),
	"src",
	"lib",
	"horde",
	"sim",
	"__fixtures__",
);

/**
 * Build a deterministic "type the first enemy to death" log by probing the
 * sim: advance untyped until an enemy is alive, read its word, then script
 * the keystrokes. Because the sim is a pure deterministic fold, replaying
 * this log from scratch reproduces the exact same enemy and word.
 */
function buildFirstKillLog(seed: number): InputLog {
	let s = createInitialState(seed);
	let tick = 0;
	while (s.enemies.filter((e) => e.alive).length === 0 && tick < 4000) {
		s = step(s, []);
		tick = s.tick;
	}
	const enemy = s.enemies.find((e) => e.alive);
	const word = enemy ? enemy.words[enemy.wordIndex] : "";
	const events = [...word].map((key, i) => ({ tick: tick + 1 + i, key }));
	return { seed, ticks: tick + word.length + 30, events };
}

/**
 * A long deterministic run: play several waves, scripting a burst of the most
 * common letters each tick so combos, multi-hp reassignment and powerup typing
 * all fire. Since round 7 every wave clears into a FROZEN "perk-choice" phase
 * that only a perk event leaves, the log is built by PROBING the sim: on a
 * perk-choice tick it emits (and applies) a `perk` pick so the run keeps
 * advancing through waves — accumulating perks whose effects then feed the hash —
 * instead of stalling at the first upgrade screen. Still fully deterministic.
 */
function buildDeepRunLog(seed: number): InputLog {
	const letters = "etaoinshrdlucmfwypvbgkjqxz";
	const events: LoggedEvent[] = [];
	let s = createInitialState(seed);
	for (let tick = 1; tick <= 2400; tick++) {
		let ev: GameEvent;
		let logged: LoggedEvent;
		if (s.wavePhase === "perk-choice") {
			// always take the first card — a deterministic, meaningful choice
			ev = { type: "perk", index: 0 };
			logged = { tick, perk: 0 };
		} else {
			const key = letters[tick % letters.length];
			ev = { type: "key", key };
			logged = { tick, key };
		}
		events.push(logged);
		s = step(s, [ev]);
	}
	return { seed, ticks: 2400, events };
}

describe("replay", () => {
	it("replays a probed kill deterministically", () => {
		const log = buildFirstKillLog(42);
		const a = runReplay(log);
		const b = runReplay(log);
		expect(a.kills).toBeGreaterThanOrEqual(1);
		expect(stateHash(a)).toBe(stateHash(b));
	});

	it("throws when an event tick falls outside 1..ticks", () => {
		const tooEarly: InputLog = {
			seed: 42,
			ticks: 10,
			events: [{ tick: 0, key: "a" }],
		};
		const tooLate: InputLog = {
			seed: 42,
			ticks: 10,
			events: [{ tick: 11, key: "a" }],
		};
		expect(() => runReplay(tooEarly)).toThrow();
		expect(() => runReplay(tooLate)).toThrow();
	});

	it("hash changes when the seed changes", () => {
		const base: InputLog = { seed: 42, ticks: 600, events: [] };
		const other: InputLog = { seed: 43, ticks: 600, events: [] };
		expect(stateHash(runReplay(base))).not.toBe(stateHash(runReplay(other)));
	});

	it("matches the golden fixture hash", async () => {
		const fixture = await import("./__fixtures__/replay-first-kill.json");
		const events: SimEvent[] = [];
		const result = runReplay(fixture.log as InputLog, events);
		expect(stateHash(result)).toBe(fixture.expectedHash);
		expect(eventsHash(events)).toBe(fixture.expectedEventsHash);
		expect(result.kills).toBe(fixture.expectedKills);
	});

	it("deep run is deterministic across replays", () => {
		const log = buildDeepRunLog(42);
		expect(stateHash(runReplay(log))).toBe(stateHash(runReplay(log)));
	});

	it("two replays of the same log report identical sim events", () => {
		const log = buildDeepRunLog(42);
		const a: SimEvent[] = [];
		const b: SimEvent[] = [];
		const withEvents = runReplay(log, a);
		runReplay(log, b);
		expect(a.length).toBeGreaterThan(0);
		expect(a).toEqual(b);
		expect(stateHash(withEvents)).toBe(stateHash(runReplay(log)));
	});

	it("matches the deep-run golden fixture", async () => {
		const fixture = await import("./__fixtures__/replay-deep-run.json");
		const events: SimEvent[] = [];
		const result = runReplay(fixture.log as InputLog, events);
		expect(stateHash(result)).toBe(fixture.expectedHash);
		expect(eventsHash(events)).toBe(fixture.expectedEventsHash);
		expect(result.wave).toBe(fixture.expectedWave);
	});

	// Env-guarded: regenerates the committed fixture from the current sim.
	// Run: RECORD_FIXTURE=1 pnpm test:run -- src/lib/horde/sim/replay.test.ts
	it("[record] regenerate golden fixture", () => {
		if (!process.env.RECORD_FIXTURE) return;
		const log = buildFirstKillLog(42);
		const events: SimEvent[] = [];
		const result = runReplay(log, events);
		const fixture = {
			log,
			expectedHash: stateHash(result),
			expectedEventsHash: eventsHash(events),
			expectedKills: result.kills,
		};
		writeFileSync(
			join(FIXTURE_DIR, "replay-first-kill.json"),
			`${JSON.stringify(fixture, null, "\t")}\n`,
		);
	});

	it("[record] regenerate deep-run fixture", () => {
		if (!process.env.RECORD_FIXTURE) return;
		const log = buildDeepRunLog(42);
		const events: SimEvent[] = [];
		const result = runReplay(log, events);
		const fixture = {
			log,
			expectedHash: stateHash(result),
			expectedEventsHash: eventsHash(events),
			expectedWave: result.wave,
		};
		writeFileSync(
			join(FIXTURE_DIR, "replay-deep-run.json"),
			`${JSON.stringify(fixture, null, "\t")}\n`,
		);
	});
});
