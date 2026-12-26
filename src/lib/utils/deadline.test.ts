import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TooLateError, within } from "./deadline";

const never = () => new Promise<never>(() => {});

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
});

it("gives what came in time, and how it failed", async () => {
	await expect(within(1, Promise.resolve(7), "seven")).resolves.toBe(7);
	const broken = Promise.reject(new Error("broken"));
	await expect(within(1, broken, "it")).rejects.toThrow("broken");
	expect(vi.getTimerCount()).toBe(0);
});

it("fails when it takes too long, and says what did", async () => {
	const late = expect(within(3, never(), "the ferry")).rejects.toThrow(
		new TooLateError("the ferry took over 3 s"),
	);
	await vi.advanceTimersByTimeAsync(2900);
	expect(vi.getTimerCount()).toBe(1);
	await vi.advanceTimersByTimeAsync(200);
	await late;
	expect(vi.getTimerCount()).toBe(0);
});

it("doesn't count the time that the page stood still", async () => {
	vi.useRealTimers();
	const slow = new Promise((done) => setTimeout(done, 900, "here"));
	const waited = within(1, slow, "it");
	const until = performance.now() + 1500;
	while (performance.now() < until);
	await expect(waited).resolves.toBe("here");
});
