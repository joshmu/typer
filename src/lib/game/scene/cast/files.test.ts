// @vitest-environment node
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { FILES } from "./files";
import { BODIES } from "./testing";

it("lists exactly the bodies that are there, with their marks and sizes", () => {
	const there = Object.fromEntries(
		readdirSync(BODIES).map((file) => {
			const body = readFileSync(`${BODIES}/${file}`);
			const mark = createHash("sha256").update(body).digest("hex").slice(0, 8);
			return [file.replace(/\.body$/, ""), [mark, body.length]];
		}),
	);
	expect(FILES).toEqual(there);
});
