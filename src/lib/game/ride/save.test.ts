import { describe, expect, it } from "vitest";
import { Hands, rideWith, savedByRun } from "./hands";
import { Ride, type Setup } from "./ride";
import { settle, type Thing, tell, thing } from "./world";

const setup: Setup = { seed: 5, wpm: 70, saved: savedByRun(6) };

/** A whale turned to ice, which will be soft again when it melts. */
function icedWhale(): Thing {
	const whale = thing("whale");
	tell(whale, ["heat", -1]);
	settle([whale]);
	return whale;
}

describe("saving", () => {
	it("goes on from the middle as if nothing had happened", () => {
		const whole = rideWith(new Hands("planner", 70, 5), setup);
		const { keys } = whole.log();
		const half = keys.length >> 1;
		const { ride } = Ride.replay(setup, keys.slice(0, half));
		const resumed = Ride.resume(ride.save());
		for (const [steps, key] of keys.slice(half)) {
			for (let i = 0; i < steps; i++) {
				resumed.tick(1 / 60);
			}
			resumed.key(key);
		}
		expect(resumed.sentence()).toEqual(whole.sentence());
		expect(resumed.page()).toEqual(whole.page());
	});

	it("refuses a ride of another version", () => {
		const state = JSON.parse(Ride.start(setup).save());
		expect(state.version).toBe(1);
		const older = JSON.stringify({ ...state, version: 0 });
		expect(() => Ride.resume(older)).toThrow(/version 0.*version 1/);
		expect(() => Ride.resume("{}")).toThrow(/version unknown/);
	});

	it("keeps what is under the ice, for friends too", () => {
		const whale = icedWhale();
		expect([whale.body, whale.thaws]).toEqual([1, 0]);
		const ride = Ride.start({ ...setup, keep: whale });
		ride.tick(0);
		const resumed = Ride.resume(ride.save());
		expect(resumed.state).toEqual(ride.state);
		expect(resumed.view().friends).toEqual([whale]);
		expect(resumed.friendPage().things).toEqual([whale]);
	});
});
