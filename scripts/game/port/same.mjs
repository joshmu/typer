/**
 * Whether two files are the same program. Both are cut down to what a machine
 * needs, which takes away comments, layout, types, spare braces and the way
 * declarations are grouped. What is left is compared, and the spaces inside a
 * shader are the only difference that is let through.
 */
import { minifySync, transformWithOxc } from "vite";
import { isShader } from "./shader.mjs";
import { nodesOf, parse } from "./spread.mjs";

/** A line that begins with # ends where it ends. Any other goes on. */
const tight = (text) =>
	isShader(text)
		? text
				.split("\n")
				.map((line) => {
					const code = line.replace(/\s+/g, "");
					return code.startsWith("#") ? `\n${code}\n` : code;
				})
				.join("")
				.replace(/\n+/g, "\n")
				.trim()
		: text;

async function bare(name, text) {
	const { code } = await transformWithOxc(text, name, {
		target: "esnext",
		typescript: { onlyRemoveTypeImports: true },
	});
	const { code: small, errors } = minifySync(name.replace(/ts$/, "js"), code, {
		mangle: false,
		compress: { target: "esnext", keepNames: { function: true, class: true } },
	});
	if (errors?.length) throw new Error(`${name}: ${errors[0].message}`);
	return small;
}

/** An import, or an export of what another file has. */
const isPassage = ({ type, source, specifiers }) =>
	type === "ImportDeclaration" ||
	type === "ExportAllDeclaration" ||
	(type === "ExportNamedDeclaration" && (!!source || specifiers.length > 0));

/** What comes in and goes on. The formatter has an order of its own for it. */
const passagesOf = ({ body }) =>
	body
		.filter(isPassage)
		.flatMap(({ type, source, specifiers = [] }) => {
			const names = specifiers.map(({ imported, local, exported }) =>
				[imported, local, exported].map((one) => one?.name).join(" "),
			);
			return ["", ...names].map((name) => `${type} ${source?.value} ${name}`);
		})
		.filter((word, i, all) => all.indexOf(word) === i)
		.sort();

/** Everything the program says: what comes in, then the rest in order. */
async function wordsOf(name, text) {
	const { program } = parse("bare.js", await bare(name, text));
	const words = passagesOf(program);
	const rest = {
		...program,
		body: program.body.filter((node) => !isPassage(node)),
	};
	for (const [node, parent] of nodesOf(rest)) {
		// a string and a template with nothing put into it are the same
		if (node.type === "TemplateElement") continue;
		if (node.type === "TemplateLiteral" || typeof node.value === "string") {
			const said = node.quasis
				? node.quasis.map(({ value }) => value.cooked).join("\0")
				: node.value;
			words.push(`"${tight(said)}"`);
			continue;
		}
		const { type, name, value, operator, kind, computed, optional } = node;
		words.push(
			[type, name, value, operator, kind, computed, optional]
				.map((part) =>
					part && typeof part === "object" ? (part.type ?? "") : String(part),
				)
				.join(" "),
			String(parent && Object.keys(parent).find((key) => parent[key] === node)),
		);
	}
	return words;
}

/** Null when they are the same, or the first place where they part. */
export async function firstDifference(name, one, other) {
	const [a, b] = [await wordsOf(name, one), await wordsOf(name, other)];
	const at = a.findIndex((word, i) => word !== b[i]);
	if (at < 0 && a.length === b.length) return null;
	const from = Math.max(0, at - 6);
	return { was: a.slice(from, at + 3), is: b.slice(from, at + 3) };
}
