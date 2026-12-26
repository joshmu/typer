// @vitest-environment node
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MADE } from "./plan.mjs";
import { filesIn, idOf } from "./port.mjs";

const ROOT = join(import.meta.dirname, "../../..");

describe("made files", () => {
	const { made } = JSON.parse(
		readFileSync(join(import.meta.dirname, "brought.json"), "utf8"),
	);
	const files = filesIn(join(ROOT, MADE)).map((file) => join(MADE, file));

	it("are as port.mjs left them", () => {
		expect(files).toEqual(Object.keys(made).toSorted());
		const touched = files.filter(
			(file) => idOf(readFileSync(join(ROOT, file), "utf8")) !== made[file],
		);
		expect(touched).toEqual([]);
	});

	it("have the ids that git gives them", () => {
		const id = execFileSync("git", ["hash-object", files[0]], { cwd: ROOT });
		expect(String(id).trim()).toBe(made[files[0]]);
	});

	it("say nothing of where the game is drafted", () => {
		const telling = /src\/(looks|deep)|experiments\/|\/Users\//;
		const said = files.filter((file) =>
			telling.test(readFileSync(join(ROOT, file), "utf8")),
		);
		expect(said).toEqual([]);
	});
});
