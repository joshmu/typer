import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Job } from "./making";

/** How the workers behave, set by each test. */
const how = vi.hoisted(() => ({
	answer: (_worker: { onmessage: unknown; onerror: unknown }) => {},
	hired: 0,
	made: [] as string[],
	fails: false,
}));

vi.mock("./maker?worker", () => ({
	default: class {
		onmessage: unknown = null;
		onerror: unknown = null;
		terminate() {}
		constructor() {
			how.hired++;
		}
		postMessage() {
			how.answer(this);
		}
	},
}));
vi.mock("./making", () => ({
	fetchFor: async () => {},
	make: async (job: Job) => {
		how.made.push(job);
		if (how.fails) throw new Error("no such thing");
	},
}));

const say = (one: unknown, what: unknown) =>
	queueMicrotask(() => (one as (event: unknown) => void)(what));
const MINUTE = 60_000;

describe("the workshop", () => {
	let want: (job: Job) => Promise<void>;
	beforeEach(async () => {
		vi.useFakeTimers();
		vi.stubGlobal("Worker", class {});
		vi.resetModules();
		Object.assign(how, { hired: 0, made: [], fails: false });
		({ want } = await import("./workshop"));
	});

	it("has it made beside the page", async () => {
		how.answer = (worker) =>
			say(worker.onmessage, { data: { flat: [], milliseconds: 1 } });
		await want("body wolf");
		expect(how.hired).toBe(1);
		expect(how.made).toEqual([]);
	});

	it.each([
		["cannot do it", (worker) => say(worker.onmessage, { data: null })],
		["breaks", (worker) => say(worker.onerror, { preventDefault: () => {} })],
		["never answers", () => {}],
	] as [string, typeof how.answer][])(
		"does it in the page when a worker %s",
		async (_, answer) => {
			how.answer = answer;
			const both = Promise.all([want("body wolf"), want("me toll")]);
			await vi.advanceTimersByTimeAsync(MINUTE);
			await both;
			expect(how.made.toSorted()).toEqual(["body wolf", "me toll"]);
		},
	);

	it("says when it can't be made at all, and tries again when asked", async () => {
		how.answer = (worker) => say(worker.onmessage, { data: null });
		how.fails = true;
		await expect(want("body wolf")).rejects.toThrow("no such thing");
		how.fails = false;
		await expect(want("body wolf")).resolves.toBeUndefined();
	});
});
