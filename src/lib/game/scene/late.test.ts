// @vitest-environment node
import { describe, expect, it } from "vitest";
import { freshRide } from "../choices";
import { Stage } from "../made/stage/stage";
import { spot } from "../made/stage/track";
import { holdBack, isHill } from "./cast";
import { RideBrain } from "./ride-brain";
import { fetchRider } from "./riders";

/**
 * Whoever comes into a ride for the first time is still being made when the road
 * gets to him, and something stands in for him until then. The stage knows a
 * hill, a bridge and the editor by who they are, and has rules of its own for
 * each. It has to know them as well when they came late: the tail of a hill it
 * took for anybody lay before the words that were to be typed.
 */
const PATIENCE = 120_000;
const STEP = 0.05;
/** In this one a hill is met early, and it is the first: after so many letters,
 * of which only the last are ridden here. */
const SEED = 32;
const BEFORE = 860;
/** More letters than the rest takes. */
const LETTERS = 300;

/** Seconds until it stands. */
const GETS_UP = 3;

const NEVER =
	"it never came to that. If no hill is met there any more, take another seed";

const breath = () => new Promise((next) => setTimeout(next));

async function rideToHill() {
	await fetchRider("vellum");
	const stage = new Stage();
	const brain = new RideBrain({
		...freshRide({ seed: SEED, quiet: true }),
		hero: "wizard",
	});
	for (let typed = 0; typed < BEFORE; typed++) {
		brain.tick(2 * STEP);
		brain.key(brain.wants()[0]);
	}
	expect(brain.company).not.toContain("hill");
	stage.start(brain);
	const hill = () => stage.things.find(({ noun }) => noun === "hill");
	/** Types until that is so. Whoever is ready comes in between. */
	const rideUntil = async (done: () => boolean) => {
		for (let typed = 0; !done(); typed++) {
			if (typed > LETTERS) throw new Error(NEVER);
			stage.update(STEP);
			stage.update(STEP);
			await breath();
			stage.key(brain.wants()[0]);
		}
	};
	await rideUntil(() => brain.company.includes("hill"));
	return { stage, hill, rideUntil };
}

type Ride = Awaited<ReturnType<typeof rideToHill>>;

/** The road goes over its back, it has got up, and the picture is its own. */
async function expectToBeRidden({ stage, hill, rideUntil }: Ride) {
	const { track } = stage;
	const here = () => track.uAt(stage.shownS);
	await rideUntil(() => here() > (hill()?.u ?? Number.POSITIVE_INFINITY));
	const it = hill();
	if (!it || !isHill(it.body)) throw new Error("it is not a hill");
	// all the way up, and the road with it
	for (let s = 0; s < GETS_UP; s += STEP) stage.update(STEP);
	expect(stage.framing.boss).toBe(it);
	expect(it.body.awake).toBe(true);
	expect(it.lies).toBeDefined();
	const road = track.at(stage.shownS, spot()).pos.y;
	const top = it.h * it.body.tallness;
	expect(road - it.body.root.position.y).toBeGreaterThan(top);
}

describe("a hill that comes late", () => {
	it("is a hill as soon as it is here", { timeout: PATIENCE }, async () => {
		const ride = await rideToHill();
		await ride.rideUntil(() => !!ride.hill());
		// it is still being made
		expect(isHill(ride.hill()?.body)).toBe(false);
		await ride.rideUntil(() => isHill(ride.hill()?.body));
		expect(ride.hill()?.body.root.parent).toBe(ride.stage.scene);
		await expectToBeRidden(ride);
	});

	it("has the road laid again if that was done without it", {
		timeout: PATIENCE,
	}, async () => {
		const come = Promise.withResolvers<void>();
		holdBack(come.promise);
		const ride = await rideToHill();
		const { hill, rideUntil } = ride;
		await rideUntil(() => !!hill()?.swell);
		expect(isHill(hill()?.body)).toBe(false);
		const before = hill()?.swell;
		come.resolve();
		await rideUntil(() => isHill(hill()?.body));
		expect(hill()?.swell).not.toBe(before);
		await expectToBeRidden(ride);
	});
});
