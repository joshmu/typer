/**
 * Brings the shapes of the road's letters from the draft: two typefaces, cut
 * there to the widths of the blocks. Each is a file of numbers here.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "../../..");
/** Served with the site, because the licence goes wherever the letters go. */
const LICENCES = join(ROOT, "public/licences");
const HOME = join(ROOT, "src/lib/game/road/faces");
/** What a player calls each, its files in the draft, and its name. */
const FROM = [
	["game", "face", "Archivo Black"],
	["clear", "clear", "Atkinson Hyperlegible Next"],
];
export const FACES = FROM.map(([face]) => join(HOME, `${face}.ts`));

export function writeFaces(draft) {
	const read = (name) => readFileSync(join(draft, "road", name), "utf8");
	for (const [face, from, name] of FROM) {
		const licence = read(`${from}.OFL.txt`);
		const file = `${name.toLowerCase().replaceAll(" ", "-")}.txt`;
		writeFileSync(join(LICENCES, file), licence);
		const letters = Object.entries(JSON.parse(read(`${from}.json`))).map(
			([letter, { x, o }]) => {
				const outline = { left: x[0], right: x[1], path: o.trim() };
				return `${JSON.stringify(letter)}: ${JSON.stringify(outline)},`;
			},
		);
		const text = `// Written by scripts/game/port. The next run writes over any change made here.
/** @license Letters cut from ${name}. ${licence.split("\n")[0].trim()}.
 * SIL Open Font License 1.1: /licences/${file} */
import type { Outline } from "../letters";

export const OUTLINES: Record<string, Outline> = {
${letters.join("\n")}
};
`;
		writeFileSync(join(HOME, `${face}.ts`), text);
	}
}
