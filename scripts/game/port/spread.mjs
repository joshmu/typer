/**
 * Puts one thing on a line. The game is drafted in very long lines, with the
 * comment that explains a thing in the same line as the thing. A formatter
 * leaves such a comment wherever it falls, often behind the wrong name, so it
 * gets a line of its own before the formatter runs.
 */
import { parseSync } from "vite";

/** What a comment in front of it explains. */
const EXPLAINED = new Set([
	"AccessorProperty",
	"MethodDefinition",
	"Property",
	"PropertyDefinition",
	"SpreadElement",
	"SwitchCase",
	"TSAbstractMethodDefinition",
	"TSAbstractPropertyDefinition",
	"TSCallSignatureDeclaration",
	"TSEnumMember",
	"TSIndexSignature",
	"TSMethodSignature",
	"TSParameterProperty",
	"TSPropertySignature",
]);
const isExplained = ({ type }) =>
	EXPLAINED.has(type) ||
	type.endsWith("Statement") ||
	(type.endsWith("Declaration") && type !== "TSTypeParameterDeclaration");

/** Every node below this one, each with its parent. */
export function* nodesOf(node, parent = null) {
	yield [node, parent];
	for (const [key, value] of Object.entries(node)) {
		if (key === "type") continue;
		for (const child of Array.isArray(value) ? value : [value]) {
			if (typeof child?.type === "string") yield* nodesOf(child, node);
		}
	}
}

export function parse(name, text) {
	const { program, comments, errors } = parseSync(name, text);
	if (errors.length) throw new Error(`${name}: ${errors[0].message}`);
	return { program, comments };
}

/** Replaces [from, to) with a text, all at once. */
export function splice(text, changes) {
	let out = "";
	let at = 0;
	for (const [from, to, put] of changes.sort((a, b) => a[0] - b[0])) {
		out += text.slice(at, from) + put;
		at = to;
	}
	return out + text.slice(at);
}

/** Changes what the comments say, and nothing else. */
export const reword = (name, text, change) =>
	splice(
		text,
		parse(name, text).comments.map(({ value, start, end, type }) => [
			start + 2,
			type === "Block" ? end - 2 : end,
			change(value),
		]),
	);

/** The largest thing on this line that ends just before a place in it. */
function endingAt(explained, text, at) {
	const line = text.lastIndexOf("\n", at - 1) + 1;
	return explained
		.filter(({ start, end }) => start >= line && end <= at)
		.filter(({ end }) => !text.slice(end, at).replace(/[;,\s]/g, ""))
		.sort((a, b) => a.start - b.start)[0];
}

export function spread(name, text) {
	const { program, comments } = parse(name, text);
	const explained = [];
	for (const [node, parent] of nodesOf(program)) {
		if (!isExplained(node)) continue;
		// an export begins before what it exports
		explained.push(parent?.type.startsWith("Export") ? parent : node);
	}
	const starts = new Set(explained.map(({ start }) => start));
	const changes = [];
	for (const { type, start, end } of comments) {
		if (type !== "Block") continue;
		const next = end + text.slice(end).search(/\S|$/);
		if (!starts.has(next) && !text.startsWith("/*", next)) continue;
		const before = text.slice(text.lastIndexOf("\n", start - 1) + 1, start);
		const isLast = text.slice(end, next).includes("\n");
		const of = before.trim() && isLast && endingAt(explained, text, start);
		if (of) {
			changes.push([of.start, of.start, `${text.slice(start, end)}\n`]);
			changes.push([start, end, ""]);
			continue;
		}
		if (before.trim()) changes.push([start, start, "\n"]);
		if (!isLast) changes.push([end, end, "\n"]);
	}
	return splice(text, changes);
}

const WIDTH = 80;

function wrap(words, width) {
	const lines = [];
	let line = "";
	for (const word of words) {
		if (line && line.length + 1 + word.length > width) {
			lines.push(line);
			line = word;
		} else {
			line += line ? ` ${word}` : word;
		}
	}
	return line ? [...lines, line] : lines;
}

/** A line that was full, or that breaks off in a sentence, goes on in the next. */
const goesOn = (line) => line.length > 100 || /[^.:;!?)`]$/.test(line);
const standsAlone = (line) => /^([-*|#]|\d+[.)] |$)/.test(line);

function paragraphsOf(comment) {
	const paragraphs = [];
	let last = "";
	for (const line of comment.replace(/^\*/, "").split("\n")) {
		const text = line.replace(/^\s*\*? ?/, "").trim();
		if (last && goesOn(last) && !standsAlone(text)) {
			paragraphs.push(`${paragraphs.pop()} ${text}`);
		} else {
			paragraphs.push(text);
		}
		last = text;
	}
	return paragraphs;
}

/** Long comments that have a line to themselves, over as many as they need. */
export function wrapComments(name, text) {
	const changes = [];
	for (const { type, value, start, end } of parse(name, text).comments) {
		const lineStart = text.lastIndexOf("\n", start - 1) + 1;
		const lineEnd = (text.indexOf("\n", end) + 1 || text.length + 1) - 1;
		const indent = text.slice(lineStart, start);
		if (indent.trim() || text.slice(end, lineEnd).trim()) continue;
		const column = indent.replace(/\t/g, "  ").length;
		if (type === "Line") {
			if (column + end - start <= WIDTH) continue;
			const lines = wrap(value.trim().split(/\s+/), WIDTH - column - 3);
			changes.push([start, end, `// ${lines.join(`\n${indent}// `)}`]);
			continue;
		}
		const longest = text
			.slice(lineStart, end)
			.split("\n")
			.map((line) => line.replace(/\t/g, "  ").length);
		if (Math.max(...longest) <= WIDTH) continue;
		const opening = value.startsWith("*") ? "/**" : "/*";
		const lines = paragraphsOf(value).flatMap((line) =>
			line.trim() ? wrap(line.trim().split(/\s+/), WIDTH - column - 3) : [""],
		);
		while (lines[0] === "") lines.shift();
		while (lines.at(-1) === "") lines.pop();
		const body = lines.map((line) => `${indent} *${line ? ` ${line}` : ""}`);
		changes.push([start, end, `${opening}\n${body.join("\n")}\n${indent} */`]);
	}
	return splice(text, changes);
}
