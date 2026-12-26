import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PACKS } from "./packs";
import { SOUNDS, STORE } from "./store";

describe("the way to the store", () => {
	const { rewrites } = JSON.parse(readFileSync("vercel.json", "utf8"));

	it("comes before the page that answers for everything else", () => {
		expect(rewrites[0]).toEqual({
			source: `${SOUNDS}/:path*`,
			destination: `${STORE}/:path*`,
		});
		expect(rewrites.at(-1).destination).toBe("/index.html");
	});

	it("leaves code that is gone out of what that page answers for", () => {
		const page = new RegExp(`^${rewrites.at(-1).source}$`);
		for (const path of ["/", "/game", "/no/such-page", "/assets"]) {
			expect(path).toMatch(page);
		}
		expect("/assets/GameShell-gone.js").not.toMatch(page);
	});
});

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

	const answer = (body: BodyInit, status: number, type: string) => {
		const headers = { "content-type": type };
		const fetched = vi.fn(async (_url: string) => {
			return new Response(body, { status, headers });
		});
		vi.stubGlobal("fetch", fetched);
		return fetched;
	};

	it("are asked for at the site's own address", async () => {
		const fetched = answer(new Uint8Array(3), 200, "audio/mpeg");
		expect((await PACKS.load("field.0123456789.mp3")).byteLength).toBe(3);
		expect(fetched.mock.calls[0][0]).toBe("/sounds/field.0123456789.mp3");
	});

	it("are missing when the store has none", async () => {
		answer("Not found", 404, "text/plain");
		await expect(PACKS.load("gone.mp3")).rejects.toThrow("is not there");
	});

	it("are missing when a page comes in place of one", async () => {
		answer("<!doctype html>", 200, "text/html; charset=utf-8");
		await expect(PACKS.load("gone.mp3")).rejects.toThrow("is not there");
	});

	it("are missing when one never comes", async () => {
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
