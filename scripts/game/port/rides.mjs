/**
 * Rides, written down from the draft by every run of port.mjs, so that a test
 * can ride the same ones here and hear the same events (rides.test.mjs).
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "vite";

export const RIDES = join(import.meta.dirname, "rides.json");

/** Different riders, stories, numbers of runs, and ways to begin. */
const PLANS = [
	{ seed: 7, hero: "wizard", runs: 0 },
	{ seed: 11, hero: "juno", runs: 2, tier: 0 },
	{ seed: 12, hero: "machine", runs: 5, tier: 1, hands: { slow: 5 } },
	{ seed: 13, hero: "ink", runs: 9, tier: 2, hands: { slips: 0.002 } },
	{
		seed: 14,
		hero: "ione",
		runs: 9,
		tier: 3,
		wpm: 90,
		pressure: "gentle",
		hands: { slow: 3 },
	},
	{ seed: 15, hero: "crow", runs: 9, tier: 0, wpm: 70, hands: { slips: 0 } },
	{
		seed: 16,
		hero: "armour",
		runs: 12,
		tier: 4,
		wpm: 110,
		hands: { slips: 0 },
	},
	{ seed: 17, hero: "puppet", runs: 4, tier: 0, quiet: true },
	{ seed: 18, hero: "fox", runs: 3, voice: 2, liar: true, lanes: "fewer" },
	{ seed: 19, hero: "deep", runs: 1, mode: "daily", date: "2026-03-01" },
];
/** Enough for the longest to get away. */
const LETTERS = 9000;

/** The same row of numbers from 0 to 1 for the same seed. */
function chanceFrom(seed) {
	let at = seed;
	return () => {
		at = (at * 48271) % 2147483647;
		return at / 2147483647;
	};
}

/** Events hold what they are about, which can hold them in turn. */
function asText(event) {
	const inside = [];
	return JSON.stringify(event, function (_, value) {
		if (typeof value === "function") return undefined;
		if (value === null || typeof value !== "object") return value;
		while (inside.length && inside.at(-1) !== this) inside.pop();
		if (inside.includes(value)) return "again";
		inside.push(value);
		return value;
	});
}

/**
 * Types a ride with hands that are the same every time: they slip, stop to
 * think and are faster at some words than at others.
 */
export function rideThrough(brain, seed, { slow = 1, slips = 0.02 } = {}) {
	const chance = chanceFrom(seed);
	const events = createHash("sha1");
	const heard = {};
	brain.told = (event) => {
		heard[event.kind] = (heard[event.kind] ?? 0) + 1;
		events.update(asText(event));
	};
	for (let typed = 0; typed < LETTERS; typed++) {
		const thinks = chance() < slips / 2;
		brain.tick(slow * (thinks ? 1.5 : 0.06 + chance() * 0.12));
		const wants = brain.wants();
		if (!wants.length || brain.ride.s.over) break;
		const slipped = chance() < slips;
		const wrong = ["q", "z", "x"].find((letter) => !wants.includes(letter));
		brain.key(slipped ? wrong : wants[Math.floor(chance() * wants.length)]);
	}
	return {
		heard,
		events: events.digest("hex"),
		over: brain.ride.s.over,
		found: brain.rogue?.run.build.finds.map(({ id }) => id) ?? [],
		says: brain.ride.sentence(),
	};
}

/** Rides them all in the draft, and keeps how they went. */
export async function writeRides(draft) {
	const server = await createServer({
		configFile: false,
		root: draft,
		logLevel: "error",
		server: { middlewareMode: true, ws: false, watch: null },
		optimizeDeps: { noDiscovery: true, include: [] },
	});
	try {
		const [
			{ Real },
			{ Rogue },
			{ newSaved },
			{ beHero },
			{ FIND_LIST },
			{ nextKinds },
		] = await Promise.all(
			[
				"stage/real.ts",
				"rogue/layer.ts",
				"core/ride.ts",
				"core/heroes.ts",
				"rogue/finds.ts",
				"rogue/legacy.ts",
			].map((file) => server.ssrLoadModule(`/${file}`)),
		);
		/** As the page lays one: before anybody is chosen to ride it. */
		const layRide = ({ hero, opened, ...setup }) => {
			const rogueOf = (rider) => new Rogue({ ...opened, hero: rider });
			const rogue = opened ? rogueOf("juno") : null;
			const brain = new Real(setup, rogue);
			setup.hero = hero;
			brain.ride.s.hero = beHero(hero);
			if (rogue) {
				Object.assign(rogue, rogueOf(hero));
				// asked first, it draws the map that the road was laid for
				const { seed, saved, wpm = 40 } = setup;
				rogue.blocks({ run: saved.runs + 1, seed, wpm });
				rogue.clock = () => brain.ride.s.time;
			}
			return brain;
		};
		const rides = PLANS.map(({ runs, tier, hands, ...rest }) => {
			const setup = { ...rest, saved: { ...newSaved(), runs } };
			if (tier !== undefined) {
				setup.opened = { tier, open: FIND_LIST, kinds: nextKinds({ runs }) };
			}
			const brain = layRide(structuredClone(setup));
			return { setup, hands, went: rideThrough(brain, setup.seed, hands) };
		});
		writeFileSync(RIDES, `${JSON.stringify(rides, null, "\t")}\n`);
	} finally {
		await server.close();
	}
}
