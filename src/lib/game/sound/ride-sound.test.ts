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
		// half as loud, which is about a third
		expect(score.volume.mock.lastCall?.[0]).toBeCloseTo(0.32, 2);
		expect(score.who).toHaveBeenLastCalledWith("wizard");
		expect(score.hear).toHaveBeenLastCalledWith({
			kind: "place",
			id: "library",
		});
	});

	it("is quiet while the ride waits or the switch is off", async () => {
		const sound = new RideSound();
		sound.set(true, MIX);
		sound.wake();
		await settled();
		const [context] = Context.made;
		sound.wait(true);
		await settled();
		expect(context.state).toBe("suspended");
		sound.wait(false);
		expect(context.state).toBe("running");
		sound.set(false, MIX);
		await settled();
		expect(context.state).toBe("suspended");
	});

	it("plays an example though the ride waits, and is quiet again", async () => {
		const sound = new RideSound();
		sound.set(true, MIX);
		sound.wake();
		await settled();
		sound.wait(true);
		await settled();
		const [context] = Context.made;
		sound.sample("music");
		await settled();
		expect(context.state).toBe("running");
		await vi.advanceTimersByTimeAsync(5000);
		expect(context.state).toBe("suspended");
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
