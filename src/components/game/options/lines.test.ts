import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createScore } from "@/lib/game/made/sound/score";
import { CHOICES, DEFAULT_OPTIONS } from "@/lib/game-options";
import { ALOUD, PAGES, RESET, WAITING } from "./lines";
import { NOTHING, typeName } from "./typed-name";

/** What the page does by itself. */
const OWN = new Set(["all", "hints", "wpm", "pauseAway"]);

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

	it("wait only for what the draft doesn't know yet", () => {
		const read = (file: string) =>
			readFileSync(`src/lib/game/made/${file}`, "utf8");
		const scene = read("stage/options.ts").split("export function read")[1];
		const isKnown = (id: string, key: string) =>
			id === "sound"
				? "options" in createScore()
				: key === "pressure"
					? /\bpressure\?/.test(read("rules/ride.ts"))
					: scene.includes(`.${key}`);
		const waiting = PAGES.flatMap(({ id, lines }) =>
			lines.filter(({ key }) => !OWN.has(key) && !isKnown(id, key)),
		);
		expect(waiting.map(({ key }) => key)).toEqual([...WAITING]);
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
