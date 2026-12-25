import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createScore } from "@/lib/game/made/sound/score";
import { Stage } from "@/lib/game/made/stage/stage";
import { CHOICES, DEFAULT_OPTIONS } from "@/lib/game-options";
import { ALOUD, PAGES, READY, RESET } from "./lines";
import { NOTHING, typeName } from "./typed-name";

const lines = PAGES.flatMap(({ lines }) => lines);

describe("the lines of the menu", () => {
	it("have every option once, as what it is", () => {
		for (const { id, lines } of PAGES) {
			const usual: Record<string, unknown> = DEFAULT_OPTIONS[id];
			expect(lines.map(({ key }) => key)).toEqual(Object.keys(usual));
			for (const line of lines) {
				const isChoice = line.key in CHOICES;
				const kind = isChoice
					? "choice"
					: typeof usual[line.key] === "number"
						? "level"
						: "switch";
				expect([line.name, line.kind]).toEqual([line.name, kind]);
				if (line.kind === "choice") {
					const choices = CHOICES[line.key as keyof typeof CHOICES];
					expect(line.called).toHaveLength(choices.length);
				}
			}
		}
	});

	it("can each be reached by typing the name", () => {
		const names = [
			...lines.map(({ name }) => name),
			...[ALOUD, RESET],
			...PAGES.map(({ id }) => id),
		];
		expect(new Set(names).size).toBe(names.length);
		for (const name of names) {
			const { name: found } = [...name].reduce(
				(now, letter) => typeName(now, letter, names),
				NOTHING,
			);
			expect(found).toBe(name);
		}
	});

	it("are shown when the part of the game they are for knows them", () => {
		const rules = readFileSync("src/lib/game/made/rules/ride.ts", "utf8");
		expect(READY).toEqual({
			page: true,
			scene: "options" in Stage.prototype,
			score: "options" in createScore(),
			rules: /\bpressure\?/.test(rules),
		});
	});
});

describe("typeName", () => {
	const names = ["music", "mono", "size"];

	it("begins another name when the letter doesn't go on with this one", () => {
		const mono = typeName(typeName(NOTHING, "m", names), "o", names);
		expect(mono).toEqual({ typed: "mo", name: "mono" });
		expect(typeName(mono, "s", names)).toEqual({ typed: "s", name: "size" });
		expect(typeName(mono, "x", names)).toEqual(NOTHING);
	});
});
