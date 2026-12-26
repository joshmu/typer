/**
 * Lays shader code out over lines. A formatter leaves strings alone, so a
 * shader would stay one line of two thousand letters, and every change to it a
 * diff of the whole. Only spaces and line breaks change, and the shading
 * language gives them no meaning.
 */
import { nodesOf, parse, splice } from "./spread.mjs";

const SPEAKS_GLSL =
	/\b(void|vec[234]|float|uniform|varying|attribute|mat[34]|gl_\w+)\b/;
/** Methods that look for their first argument, letter by letter. */
const SEARCHES = new Set([
	"endsWith",
	"includes",
	"indexOf",
	"lastIndexOf",
	"match",
	"replace",
	"replaceAll",
	"split",
	"startsWith",
]);
const WIDTH = 80;

export const isShader = (text) => /[;{]/.test(text) && SPEAKS_GLSL.test(text);

/** Code between two line breaks that mean something, over as many as it needs. */
class Layout {
	out = "";
	depth = 0;
	brackets = 0;
	/** In a line that begins with #, which ends where the line does. */
	directive = false;

	constructor(indent) {
		this.indent = indent;
	}

	get atStart() {
		return /(^|\n)[ \t]*$/.test(this.out);
	}

	line() {
		this.out = this.out.replace(/[ \t]+$/, "");
		if (this.out && !this.out.endsWith("\n")) this.out += "\n";
	}

	put(text) {
		if (this.atStart && !this.directive) {
			this.out = this.out.replace(/[ \t]+$/, "");
			this.out += this.indent + "\t".repeat(Math.max(0, this.depth));
		}
		this.out += text;
	}

	/** One piece of the text between two values that are put into it. */
	piece(text) {
		const token =
			/\\n|\n|\/\*[\s\S]*?\*\/|\/\/(?:(?!\\n)[^\n])*|[ \t]+|[;{}()]|\\[^n]|[^\s;{}()\\/]+|\//g;
		for (const [found] of text.matchAll(token)) this.take(found);
	}

	take(found) {
		if (found === "\n" || found === "\\n") {
			this.directive = false;
			this.line();
		} else if (this.directive) {
			this.out += found;
		} else if (/^[ \t]+$/.test(found)) {
			if (!this.atStart) this.out += " ";
		} else if (found.startsWith("#") && this.atStart) {
			this.directive = true;
			this.out += found;
		} else if (found.startsWith("//")) {
			this.put(found);
		} else {
			this.code(found);
		}
	}

	code(found) {
		if (found === "}") {
			this.depth--;
			this.line();
		}
		this.put(found);
		if (found === "(") this.brackets++;
		if (found === ")") this.brackets--;
		if (found === "{") this.depth++;
		if ("{};".includes(found) && this.brackets <= 0) this.line();
	}

	/** A value that is put into the text. Nobody knows what is in it. */
	value(text) {
		this.put(text);
	}
}

/** What a string says, written as it would be inside backticks. */
const asTemplate = (node, text) =>
	text
		.slice(node.start + 1, node.end - 1)
		.replaceAll("`", "\\`")
		.replaceAll("${", "\\${")
		.replaceAll('\\"', '"');

function laidOut(node, text, indent) {
	const layout = new Layout(indent);
	if (node.type === "Literal") {
		layout.piece(asTemplate(node, text));
	} else {
		node.quasis.forEach((quasi, i) => {
			layout.piece(quasi.value.raw);
			const value = node.expressions[i];
			if (value) layout.value(`\${${text.slice(value.start, value.end)}}`);
		});
	}
	return layout.out;
}

const isString = ({ type, value }) =>
	type === "TemplateLiteral" ||
	(type === "Literal" && typeof value === "string");

const wordsOf = (node) =>
	node.type === "Literal"
		? node.value
		: node.quasis.map((quasi) => quasi.value.raw).join(" ");

export function layShaders(name, text) {
	const changes = [];
	const outer = [];
	for (const [node, parent] of nodesOf(parse(name, text).program)) {
		if (!isString(node) || !isShader(wordsOf(node))) continue;
		if (node.end - node.start <= WIDTH) continue;
		// a text that is looked for has to stay as it is
		if (
			parent.type === "CallExpression" &&
			SEARCHES.has(parent.callee.property?.name) &&
			parent.arguments[0] === node
		)
			continue;
		// one inside another is a value of it
		if (outer.some(([from, to]) => node.start > from && node.end < to))
			continue;
		outer.push([node.start, node.end]);
		const lineStart = text.lastIndexOf("\n", node.start - 1) + 1;
		const [indent] = /^[ \t]*/.exec(text.slice(lineStart));
		const shader = laidOut(node, text, `${indent}\t`);
		const ends = shader.endsWith("\n") ? `${shader}${indent}` : shader;
		changes.push([node.start, node.end, `\`\n${ends}\``]);
	}
	return splice(text, changes);
}
