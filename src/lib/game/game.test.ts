import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_OPTIONS } from "@/lib/game-options";
import { freshRide } from "./choices";
import { Names } from "./choosing/names";
import type { Listener } from "./game";
import type { Game } from "./index";
import type { HeroId } from "./made/rules/paths";
import { WHO } from "./made/stage/who";
import { fakeWorld } from "./testing/fake-world";

const opening = vi.hoisted(() => vi.fn());
vi.mock("./scene/world", () => ({
	World: { open: opening },
	NoPictureError: class extends Error {},
	PictureLostError: class extends Error {},
	drawsPlainly: () => false,
}));
const wanted = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock("./scene/shapes/workshop", () => ({ want: wanted }));

const listener = () =>
	({
		phase: vi.fn(),
		asking: vi.fn(),
		goes: vi.fn(),
		notice: vi.fn(),
		road: vi.fn(),
		ending: vi.fn(),
		lastLine: vi.fn(),
		chosen: vi.fn(),
		record: vi.fn(),
		picture: vi.fn(),
	}) satisfies Listener;

const { play } = DEFAULT_OPTIONS;
const ride = (hero?: HeroId, seed = 7) => ({
	...freshRide({ play, quiet: false, seed }),
	hero,
});

function visit(isLeft = () => false) {
	const host = document.createElement("div");
	const asked = {
		first: ride(),
		names: new Names(WHO, {}),
		options: DEFAULT_OPTIONS,
		isAloud: false,
		listener: listener(),
		isLeft,
	};
	return { host, asked };
}

/** Lets everything go on that waits for nothing but a promise. */
const settled = () => new Promise((done) => setTimeout(done));

/** Frames come when a test says so. */
let frames: FrameRequestCallback[] = [];
let now = 0;
function frame(milliseconds: number) {
	now += milliseconds;
	for (const run of frames.splice(0)) run(now);
}

describe("a visit", () => {
	let stand: ReturnType<typeof fakeWorld>;

	beforeEach(() => {
		// the world is kept from one visit to the next
		vi.resetModules();
		stand = fakeWorld();
		opening.mockReset();
		wanted.mockClear();
		frames = [];
		now = 0;
		vi.spyOn(performance, "now").mockImplementation(() => now);
		vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) =>
			frames.push(run),
		);
		vi.stubGlobal("cancelAnimationFrame", () => {
			frames = [];
		});
	});
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it("that was left while the world was made takes nothing from the next one", async () => {
		const { openGame } = await import("./index");
		const made = Promise.withResolvers<typeof stand.world>();
		opening.mockReturnValue(made.promise);
		let isLeft = false;
		const first = visit(() => isLeft);
		const second = visit();
		const opened = [
			openGame(first.host, first.asked),
			openGame(second.host, second.asked),
		];
		isLeft = true;
		made.resolve(stand.world);
		expect(await opened[0]).toBeNull();
		const game = (await opened[1]) as Game;
		expect(second.host.contains(stand.canvas)).toBe(true);

		// and one that has gone for good can't be left again
		const third = visit();
		const next = (await openGame(third.host, third.asked)) as Game;
		game.close();
		expect(third.host.contains(stand.canvas)).toBe(true);
		stand.stage.hear({ kind: "place", id: "harbour" });
		expect(next).not.toBe(game);
		next.close();
		expect(third.host.contains(stand.canvas)).toBe(false);
	});

	it("that is left while its ride is laid takes nothing from the next one", async () => {
		const { openGame } = await import("./index");
		opening.mockResolvedValue(stand.world);
		const first = visit();
		const second = visit();
		stand.fake.isSlow = true;
		const left = openGame(first.host, first.asked);
		await settled();
		stand.fake.isSlow = false;
		const next = (await openGame(second.host, second.asked)) as Game;
		const { laid } = stand.stage;
		const { hear } = stand.stage;
		// whoever left waited for a body all this time, and then closes the door
		stand.fake.sent[0].come();
		(await left)?.close();
		expect(second.host.contains(stand.canvas)).toBe(true);
		expect(stand.stage.hear).toBe(hear);
		expect(laid.at(-1)).toBe(next.brain);
	});

	async function open() {
		const { openGame } = await import("./index");
		opening.mockResolvedValue(stand.world);
		const { host, asked } = visit();
		const { names: _, ...rest } = asked;
		const game = (await openGame(host, {
			...rest,
			first: ride("juno"),
		})) as Game;
		return { game, told: rest.listener };
	}

	it("lays the ride that was asked for last, whoever comes first", async () => {
		const { game, told } = await open();
		stand.fake.isSlow = true;
		void game.begin(ride("wizard" as HeroId, 1));
		void game.begin(ride("juno", 2));
		const [slow, quick] = stand.fake.sent;
		quick.come();
		await settled();
		expect(game.brain.setup.seed).toBe(2);
		slow.come();
		await settled();
		expect(game.brain.setup.seed).toBe(2);

		// nor does one come that was asked for before the page was left
		const { length } = stand.stage.laid;
		void game.begin(ride("juno", 3));
		game.close();
		stand.fake.sent[2].come();
		await settled();
		expect(stand.stage.laid).toHaveLength(length);
		expect(told.phase).not.toHaveBeenCalledWith("choosing");
	});

	it("rides the road that lies there already, once, and hears what was told of it", async () => {
		const { openGame } = await import("./index");
		opening.mockResolvedValue(stand.world);
		stand.fake.laid = [{ kind: "place", id: "harbour" }];
		const { host, asked } = visit();
		const game = (await openGame(host, asked)) as Game;
		const first = game.brain;
		expect(stand.stage.laid).toHaveLength(0);
		await game.begin(ride("juno"));
		expect(asked.listener.notice).not.toHaveBeenCalled();
		expect(stand.stage.laid).toEqual([game.brain]);
		expect(game.brain).not.toBe(first);

		// the name of the place is said, though it was laid before anybody listened
		stand.fake.laid = [{ kind: "place", id: "harbour" }];
		await game.begin(ride("juno"));
		game.move(0.02);
		expect(asked.listener.notice).toHaveBeenCalledWith(
			expect.objectContaining({ title: "the harbour" }),
		);
	});

	it("takes the laid road when nobody is asked for, so that no later ride does", async () => {
		stand.fake.laid = [];
		const { game } = await open();
		expect(stand.fake.laid).toBeNull();
		expect(stand.fake.stood).toBe(1);
		const { brain } = game;
		await game.begin(ride("juno", 2));
		expect(game.brain).not.toBe(brain);
		expect(game.brain.setup.seed).toBe(2);
	});

	it("asks with whoever went last time on the road, and fetches nobody else for it", async () => {
		const { openGame } = await import("./index");
		opening.mockResolvedValue(stand.world);
		const { host, asked } = visit();
		const names = new Names(WHO, { last: "machine" });
		await openGame(host, { ...asked, names });
		expect(stand.fake.riders).toEqual(["toll"]);
	});

	it("sends for whoever was typed before its code was here", async () => {
		const { openGame } = await import("./index");
		opening.mockResolvedValue(stand.world);
		const { host, asked } = visit();
		asked.names.key("t");
		await openGame(host, asked);
		expect(wanted).toHaveBeenCalledWith("me toll", true);
		// and whoever is typed instead
		asked.names.key("j");
		expect(wanted).toHaveBeenLastCalledWith("me juno", true);
	});

	it("lays another road when the picture was lost before it was seen", async () => {
		const { openGame } = await import("./index");
		const { PictureLostError } = await import("./scene/world");
		opening.mockRejectedValueOnce(new PictureLostError());
		opening.mockResolvedValueOnce(stand.world);
		const { host, asked } = visit();
		await openGame(host, asked);
		const [first, second] = opening.mock.calls.map(([{ brain }]) => brain);
		expect(second).not.toBe(first);
	});

	it("takes no more time for keys that are drawn at once", async () => {
		const { game } = await open();
		stand.fake.quality.eager = true;
		frame(0);
		const { clock } = stand.stage;
		for (let i = 0; i < 40; i++) {
			const [letter] = game.brain.wants();
			game.press(letter);
			if (i % 10 === 0) game.press(game.brain.wants()[0]);
			frame(8);
		}
		expect(stand.stage.clock - clock).toBeCloseTo(0.32, 2);
	});
});
