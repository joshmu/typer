import type * as THREE from "three";
import { Sun } from "./light";
import { type Level, Quality } from "./smooth";

/** The few calls `Quality` makes on a renderer. */
function fakeRenderer() {
	const gl = { readPixels: vi.fn(), RGBA: 0, UNSIGNED_BYTE: 0 };
	return {
		setPixelRatio: vi.fn(),
		setSize: vi.fn(),
		getContext: () => gl,
	};
}

function setUp() {
	const renderer = fakeRenderer();
	const sun = new Sun();
	const crowd = vi.fn();
	const quality = new Quality(
		renderer as unknown as THREE.WebGLRenderer,
		sun,
		crowd,
		() => [800, 450],
	);
	return { renderer, sun, crowd, quality };
}

const play = (quality: Quality, frames: number[]) => {
	for (const ms of frames) {
		quality.frame(ms);
	}
};
const steady = (ms: number, count = 120) => Array<number>(count).fill(ms);

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe("Quality.set", () => {
	it("sizes the canvas, the shadows and the crowd", () => {
		vi.stubGlobal("devicePixelRatio", 3);
		const { renderer, sun, crowd, quality } = setUp();
		quality.set("middle");
		expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(1.35);
		expect(renderer.setSize).toHaveBeenLastCalledWith(800, 450, false);
		expect(sun.light.shadow.mapSize.x).toBe(1024);
		expect(crowd).toHaveBeenLastCalledWith(0.7);
		quality.set("low");
		expect(sun.light.castShadow).toBe(false);
		quality.set("high");
		expect(sun.light.castShadow).toBe(true);
	});

	it("never draws more pixels than the screen has", () => {
		vi.stubGlobal("devicePixelRatio", 1);
		const { renderer, quality } = setUp();
		quality.set("high");
		expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(1);
	});
});

describe("Quality.frame", () => {
	it("stays where it is while frames are quick", () => {
		const { quality } = setUp();
		play(quality, steady(16.7, 1200));
		expect(quality.level).toBe("high");
	});

	it("steps down once for each window of slow frames, and stops at low", () => {
		const { quality } = setUp();
		play(quality, steady(30, 119));
		expect(quality.level).toBe("high");
		play(quality, [30]);
		expect(quality.level).toBe("middle");
		play(quality, steady(30));
		expect(quality.level).toBe("low");
		play(quality, steady(30, 600));
		expect(quality.level).toBe("low");
	});

	it("puts up with a window in which fewer than a quarter are slow", () => {
		const { quality } = setUp();
		play(quality, [...steady(30, 29), ...steady(12, 91)]);
		expect(quality.level).toBe("high");
		play(quality, [...steady(30, 30), ...steady(12, 90)]);
		expect(quality.level).toBe("middle");
	});

	it("does not count a hidden tab as a slow picture", () => {
		const { quality } = setUp();
		play(quality, steady(2000, 600));
		expect(quality.level).toBe("high");
	});

	it("never climbs back up", () => {
		const { quality } = setUp();
		play(quality, [...steady(30), ...steady(4, 1200)]);
		expect(quality.level).toBe("middle");
	});
});

describe("Quality.choose", () => {
	/** Draw frames that take the given time at each level, on a clock of our own. */
	async function chooseWith(cost: Record<Level, number>) {
		let now = 0;
		vi.spyOn(performance, "now").mockImplementation(() => now);
		const { quality } = setUp();
		const costs = await quality.choose(() => {
			now += cost[quality.level];
		});
		return { quality, costs };
	}

	it.each([
		[{ high: 3, middle: 2, low: 1 }, "high", true],
		[{ high: 7.1, middle: 4, low: 2 }, "high", false],
		[{ high: 9.9, middle: 6, low: 3 }, "high", false],
		[{ high: 10.1, middle: 6, low: 3 }, "middle", true],
		[{ high: 25, middle: 15, low: 7.5 }, "low", false],
	] as const)("with frames of %j picks %s", async (cost, level, eager) => {
		const { quality } = await chooseWith(cost);
		expect(quality.level).toBe(level);
		expect(quality.eager).toBe(eager);
	});

	it("reports only the levels it tried", async () => {
		const { costs } = await chooseWith({ high: 25, middle: 6, low: 3 });
		expect(costs).toEqual({ high: 25, middle: 6 });
	});

	it("is not eager before anything has been measured", () => {
		expect(setUp().quality.eager).toBe(false);
	});
});
