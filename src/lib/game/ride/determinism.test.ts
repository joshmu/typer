import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The same setup and the same keys must give the same ride in every browser,
 * or today's page is not the same for everyone, and a saved ride cannot be
 * played again. So nothing here may ask for the time, a random number or the
 * page, and nothing may come from outside this folder but the contract.
 */
const FOLDER = join(process.cwd(), "src/lib/game/ride");
const SOURCES = readdirSync(FOLDER).filter(
	(name) => name.endsWith(".ts") && !name.endsWith(".test.ts"),
);

const IMPURE =
	/Math\.random|crypto\.|\bDate[.(]|new Date|performance\.|setTimeout|setInterval|requestAnimationFrame|\b(window|document|navigator|localStorage|sessionStorage|globalThis)\./;

/** Browsers may round these differently in the last place. */
const INEXACT =
	/Math\.(sin|cos|tan|asin|acos|atan2?|sinh|cosh|tanh|hypot|exp|expm1|log|log2|log10|log1p|pow|cbrt)\b/;
/** Stand-in players are not part of the game, so their waits may differ. */
const MAY_BE_INEXACT = ["hands.ts"];

describe("the ride is deterministic", () => {
	it.each(SOURCES)("%s is pure", (name) => {
		const source = readFileSync(join(FOLDER, name), "utf8");
		expect(source).not.toMatch(IMPURE);
		if (!MAY_BE_INEXACT.includes(name)) {
			expect(source).not.toMatch(INEXACT);
		}
	});

	it.each(SOURCES)("%s imports nothing from outside", (name) => {
		const source = readFileSync(join(FOLDER, name), "utf8");
		const imported = [...source.matchAll(/(?:from|import\()\s*"([^"]+)"/g)]
			.map(([, path]) => path)
			.filter((path) => path !== "../contract");
		for (const path of imported) {
			expect(path).toMatch(/^\.\/[a-z-]+$/);
		}
	});
});
