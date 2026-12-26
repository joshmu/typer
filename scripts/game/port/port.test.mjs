// @vitest-environment node
import { describe, expect, it } from "vitest";
import { askedAfter } from "./port.mjs";
import { firstDifference } from "./same.mjs";
import { layShaders } from "./shader.mjs";
import { reword, spread, wrapComments } from "./spread.mjs";

describe("spread", () => {
	it("gives a comment the line before what it explains", () => {
		const drafted = "interface A { x: number; /** Its lean. */ tilt: number }";
		expect(spread("a.ts", drafted).split("\n")).toEqual([
			"interface A { x: number; ",
			"/** Its lean. */",
			" tilt: number }",
		]);
	});

	it("puts a comment that ends a line above what is on that line", () => {
		const drafted = "export const G = 8.83; /** Units. */\nlet a = 1;";
		expect(spread("a.ts", drafted)).toBe(
			"/** Units. */\nexport const G = 8.83; \nlet a = 1;",
		);
	});

	it("leaves a comment inside an expression where it is", () => {
		const drafted = "const f = () => { return /* never */ 1; };";
		expect(spread("a.ts", drafted)).toBe(drafted);
	});
});

describe("wrapComments", () => {
	const long = "Every shape goes to the card in a frame of its own";

	it("keeps lines under eighty letters and paragraphs apart", () => {
		const text = `/** ${long}. ${long}.\n * ${long}. */\nlet a = 1;\n`;
		const wrapped = wrapComments("a.ts", text).split("\n");
		expect(Math.max(...wrapped.map((line) => line.length))).toBeLessThan(81);
		expect(wrapped.filter((line) => line === " */")).toHaveLength(1);
	});

	it("changes nothing the second time", () => {
		const once = wrapComments("a.ts", `/** ${long}, ${long}. */\nlet a = 1;\n`);
		expect(wrapComments("a.ts", once)).toBe(once);
	});
});

describe("reword", () => {
	it("changes comments and never code", () => {
		const text = '/* see lane */ const a = "lane"; // lane';
		const said = reword("a.ts", text, (words) => words.replace("lane", "road"));
		expect(said).toBe('/* see road */ const a = "lane"; // road');
	});
});

describe("askedAfter", () => {
	const drafted =
		'import { Hill } from "../heavy/hill"; import { Wolf } from "../heavy/wolf"; const a = t?.body instanceof Hill || !(b instanceof Wolf);';

	it("asks who somebody is without his code", () => {
		expect(askedAfter("stage/a.ts", drafted)).toBe(
			'import { isHill, isWolf } from "./cast";  const a = isHill(t?.body) || !(isWolf(b));',
		);
	});

	it("leaves whoever makes one alone", () => {
		expect(askedAfter("heavy/own.ts", drafted)).toBe(drafted);
	});
});

describe("layShaders", () => {
	const fill = "x".repeat(80);

	it("puts a statement on a line and leaves directives whole", () => {
		const text = `const s = "#define N 3; // ${fill}\\nfloat f( float a ) { for ( int i = 0; i < N; i++ ) a += 1.0; return a; }";`;
		expect(layShaders("a.ts", text).split("\n")).toEqual([
			"const s = `",
			`#define N 3; // ${fill}`,
			"\tfloat f( float a ) {",
			"\t\tfor ( int i = 0; i < N; i++ ) a += 1.0;",
			"\t\treturn a;",
			"\t}",
			"`;",
		]);
	});

	it("leaves a text alone that another is searched for", () => {
		const text = `s.replace("float ${fill}; vec3 b;", "c");`;
		expect(layShaders("a.ts", text)).toBe(text);
	});
});

describe("firstDifference", () => {
	const drafted =
		'import { b } from "./b"; import { a } from "./a"; let x = 1, y = 2; if (a) b(x + y);';

	it("lets layout, types and the order of imports through", async () => {
		const laid = `import { a } from "./a";\nimport { b } from "./b";\n// sum\nlet x: number = 1;\nlet y = 2;\nif (a) {\n\tb(x + y);\n}\n`;
		expect(await firstDifference("a.ts", drafted, laid)).toBeNull();
	});

	it.each([
		["a number", "y = 2", "y = 3"],
		["an operator", "x + y", "x - y"],
		["where something comes from", '"./a"', '"./c"'],
	])("finds %s that changed", async (_what, was, is) => {
		const other = drafted.replace(was, is);
		expect(await firstDifference("a.ts", drafted, other)).not.toBeNull();
	});

	it("finds a line break that ends a directive", async () => {
		const shader = (end) => `f(\`#define A 1${end}float b = 2.0;\`);`;
		const apart = await firstDifference("a.ts", shader("\n"), shader(" "));
		expect(apart).not.toBeNull();
	});
});
