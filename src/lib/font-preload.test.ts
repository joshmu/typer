import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fontPreloads } from "./font-preload";

const read = (path: string) =>
	readFileSync(join(import.meta.dirname, "../..", path), "utf-8");

describe("fonts", () => {
	it("load nothing render-blocking from another origin", () => {
		expect(read("index.html")).not.toMatch(
			/rel="(?:stylesheet|preconnect)"[^>]*https?:|fonts\.g/,
		);
	});

	it("preload the two Latin files every page uses, and only those", () => {
		expect(
			fontPreloads([
				"assets/index-abc.js",
				"assets/roboto-mono-latin-ext-wght-normal-1.woff2",
				"assets/roboto-mono-latin-wght-normal-2.woff2",
				"assets/urbanist-latin-ext-wght-normal-3.woff2",
				"assets/urbanist-latin-wght-normal-4.woff2",
			]).map((tag) => tag.attrs),
		).toEqual(
			[
				"/assets/roboto-mono-latin-wght-normal-2.woff2",
				"/assets/urbanist-latin-wght-normal-4.woff2",
			].map((href) => ({
				rel: "preload",
				href,
				as: "font",
				type: "font/woff2",
				crossorigin: "",
			})),
		);
	});

	it("fails the build if a font is renamed or dropped", () => {
		expect(() => fontPreloads(["assets/index-abc.js"])).toThrow(/latin/);
	});
});
