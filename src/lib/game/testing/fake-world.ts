/** A world without a picture, for tests of what goes on in front of it. */
import type { Happening } from "../contract";
import type { RideBrain } from "../scene/ride-brain";
import type { World } from "../scene/world";

export function fakeWorld() {
	const canvas = document.createElement("canvas");
	/** Whose body was sent for, and what brings it. */
	const sent: { id: string; come: () => void }[] = [];
	const stage = {
		clock: 0,
		brain: null as RideBrain | null,
		/** Each ride that was laid. */
		laid: [] as RideBrain[],
		hear: (_: unknown) => {},
		acted: (_: unknown) => {},
		director: { id: "road" },
		finale: null,
		ears: undefined,
		quiet: true,
		priced: undefined,
		start(brain: RideBrain) {
			stage.brain = brain;
			stage.laid.push(brain);
		},
		update(seconds: number) {
			stage.clock += seconds;
			stage.brain?.tick(seconds);
		},
		key(letter: string) {
			stage.brain?.key(letter);
		},
		idea() {},
		get view() {
			return stage.brain?.ride.view() ?? { over: "" };
		},
	};
	const world = {
		canvas,
		stage,
		sent,
		/** What was told of the ride that lies there already, if one does. */
		laid: null as Happening[] | null,
		/** Who every ride was asked for. */
		riders: [] as string[],
		/** How often it was said that nothing moves. */
		stood: 0,
		/** Bodies are here at once, unless a test holds them back. */
		isSlow: false,
		quality: { level: "high", eager: false },
		enter(host: HTMLElement) {
			host.prepend(canvas);
		},
		takeLaid() {
			const { laid } = world;
			world.laid = null;
			return laid;
		},
		ride(id: string) {
			world.riders.push(id);
			if (!world.isSlow) return Promise.resolve();
			return new Promise<void>((come) => sent.push({ id, come }));
		},
		ask: () => ({
			ready: false,
			update() {},
			go() {},
			leave() {},
			after: () => false,
		}),
		invite() {},
		stands() {
			world.stood++;
		},
		chosen() {},
		draw() {},
		drawInTime() {},
		paced() {},
		fit() {},
		mend() {},
		setOptions() {},
	};
	return { ...world, world: world as unknown as World, fake: world };
}
