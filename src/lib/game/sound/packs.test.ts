import { afterEach, describe, expect, it, vi } from "vitest";
import { PACKS } from "./packs";

describe("recorded sounds", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.useRealTimers();
	});

	it("have a hash in each name, so that a file can be kept for good", () => {
		for (const { file } of Object.values(PACKS.index).flat()) {
			expect(file).toMatch(/^[\w-]+\.[0-9a-f]{10}\.mp3$/);
		}
	});

	it("come from the store, without anybody's cookies", async () => {
		const fetched = vi.fn(async (_url: string, _how: RequestInit) => {
			return new Response(new Uint8Array(3));
		});
		vi.stubGlobal("fetch", fetched);
		expect((await PACKS.load("field.0123456789.mp3")).byteLength).toBe(3);
		const [url, how] = fetched.mock.calls[0];
		expect(url).toMatch(/^https:.*\/field\.0123456789\.mp3$/);
		expect(how.credentials).toBe("omit");
	});

	it("fail when one is not there, or never comes, so that others are made", async () => {
		vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
		await expect(PACKS.load("gone.mp3")).rejects.toThrow("404");

		vi.useFakeTimers();
		vi.stubGlobal("fetch", () => new Promise(() => {}));
		const late = expect(PACKS.load("late.mp3")).rejects.toThrow("took over");
		await vi.advanceTimersByTimeAsync(120_000);
		await late;
	});

	it("are left out for somebody who saves data", async () => {
		const fetched = vi.fn();
		vi.stubGlobal("fetch", fetched);
		vi.stubGlobal("navigator", { connection: { saveData: true } });
		await expect(PACKS.load("field.mp3")).rejects.toThrow("save data");
		expect(fetched).not.toHaveBeenCalled();
	});
});
