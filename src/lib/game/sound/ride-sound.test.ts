import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_OPTIONS } from "@/lib/game-options";
import { RideSound } from "./ride-sound";

const MIX = { ...DEFAULT_OPTIONS.sound, all: 0.5 };

const score = vi.hoisted(() => ({
	start: vi.fn(),
	stop: vi.fn(),
	volume: vi.fn(),
	who: vi.fn(),
	hear: vi.fn(),
	begin: vi.fn(),
	choose: vi.fn(),
	options: vi.fn(),
	pause: vi.fn(),
	sample: vi.fn(),
	ui: vi.fn(),
	danger: vi.fn(),
	look: vi.fn(),
	advance: vi.fn(),
	end: vi.fn(),
}));
const openScore = vi.hoisted(() => vi.fn());
vi.mock("./open", () => ({ openScore }));

class Context {
	static made: Context[] = [];
	state = "running";
	constructor() {
		Context.made.push(this);
	}
	resume = vi.fn(async () => {
		this.state = "running";
	});
	suspend = vi.fn(async () => {
		this.state = "suspended";
	});
	close = vi.fn(async () => {
		this.state = "closed";
	});
}

const settled = () => vi.advanceTimersByTimeAsync(1000);

describe("RideSound", () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.stubGlobal("AudioContext", Context);
		Context.made = [];
		vi.clearAllMocks();
		openScore.mockReturnValue(score);
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it("makes nothing before a key, and nothing for a key while it is off", async () => {
		const sound = new RideSound();
		sound.set(false, MIX);
		sound.restart("wizard", "winter");
		sound.wake();
		await settled();
		sound.set(true, MIX);
		await settled();
		expect(Context.made).toHaveLength(0);
		expect(openScore).not.toHaveBeenCalled();
	});

	it("begins with the first key it may be heard at, where the ride is by then", async () => {
		const sound = new RideSound();
		sound.set(true, MIX);
		sound.restart("wizard", "winter");
		sound.wake();
		sound.wake();
		sound.hear({ kind: "place", id: "library" });
		await settled();
		expect(Context.made).toHaveLength(1);
		expect(openScore).toHaveBeenCalledOnce();
		expect(score.options).toHaveBeenLastCalledWith(MIX);
		expect(score.volume).toHaveBeenLastCalledWith(1);
		expect(score.who).toHaveBeenLastCalledWith("wizard");
		expect(score.hear).toHaveBeenLastCalledWith({
			kind: "place",
			id: "library",
		});
	});

	/** One that has been playing for a second. */
	async function playing(options = MIX) {
		const sound = new RideSound();
		sound.set(true, options);
		sound.wake();
		await settled();
		return { sound, context: Context.made[0] };
	}

	it("waits with the ride, and an example can still be heard", async () => {
		const { sound, context } = await playing();
		sound.wait(true);
		await settled();
		expect(score.pause).toHaveBeenLastCalledWith(true);
		expect(context.state).toBe("running");
		sound.sample("music");
		expect(score.sample).toHaveBeenLastCalledWith("music");
		sound.wait(false);
		expect(score.pause).toHaveBeenLastCalledWith(false);
	});

	it("is silent while the switch is off", async () => {
		const { sound, context } = await playing();
		sound.set(false, MIX);
		await settled();
		expect(context.state).toBe("suspended");
		sound.set(true, MIX);
		expect(context.state).toBe("running");
	});

	it("is silent for whoever looks at something else, unless he wants it", async () => {
		const { sound, context } = await playing();
		sound.wait(true, true);
		await settled();
		expect(context.state).toBe("suspended");
		sound.wait(true);
		expect(context.state).toBe("running");

		sound.set(true, { ...MIX, away: true });
		sound.wait(true, true);
		await settled();
		expect(context.state).toBe("running");
	});

	it("plays the example that was asked for before there was a score", async () => {
		const sound = new RideSound();
		sound.set(true, MIX);
		sound.sample("air");
		expect(score.sample).not.toHaveBeenCalled();
		await settled();
		expect(score.sample).toHaveBeenLastCalledWith("air");
	});

	it("says when a comma is earned", async () => {
		const { sound } = await playing();
		const build = { purse: true, commas: 0, finds: [] };
		sound.advance(0.016, 0, {}, { run: { build } });
		expect(score.ui).not.toHaveBeenCalled();
		build.commas = 1;
		sound.advance(0.016, 0, {}, { run: { build } });
		expect(score.ui).toHaveBeenLastCalledWith("comma", undefined);
	});

	it("tries again when it could not be fetched, and holds on to nothing", async () => {
		const warned = vi.spyOn(console, "warn").mockImplementation(() => {});
		openScore.mockImplementationOnce(() => {
			throw new Error("no connection");
		});
		const { sound, context } = await playing();
		expect(context.state).toBe("closed");
		expect(warned).toHaveBeenCalledOnce();
		// not at every key
		sound.wake();
		await settled();
		expect(openScore).toHaveBeenCalledOnce();
		await vi.advanceTimersByTimeAsync(10_000);
		sound.wake();
		await settled();
		expect(openScore).toHaveBeenCalledTimes(2);
		expect(score.volume).toHaveBeenLastCalledWith(1);
		expect(Context.made[1].state).toBe("running");
	});

	it("ends the worker that draws the sounds when the page is left", async () => {
		const { sound } = await playing();
		sound.close();
		await settled();
		expect(score.end).toHaveBeenCalledOnce();
	});

	it("leaves nothing behind when the page is left while it is fetched", async () => {
		const sound = new RideSound();
		sound.set(true, MIX);
		sound.wake();
		vi.advanceTimersByTime(0);
		sound.close();
		await settled();
		expect(openScore).not.toHaveBeenCalled();
		expect(Context.made[0].state).toBe("closed");
	});
});
