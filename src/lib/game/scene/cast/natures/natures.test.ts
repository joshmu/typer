// @vitest-environment node
import { describe, expect, it } from "vitest";
import { NOUNS } from "../../../ride/content";
import { FILES } from "../files";
import { readBody } from "../testing";
import { CAST } from ".";

it("has a body for every thing in the game, for the rider and for the end", () => {
	const wanted = [...Object.keys(NOUNS), "me", "end"].sort();
	expect(Object.keys(CAST).sort()).toEqual(wanted);
	expect(Object.keys(FILES).sort()).toEqual(wanted);
});

describe.each(Object.entries(CAST))("the nature of the %s", (noun, nature) => {
	it("names only joints that its file has", () => {
		const joints = readBody(noun).bones.map(({ name }) => name);
		const named = [
			...Object.keys(nature.limits ?? {}),
			...(nature.clear ?? []),
		];
		expect(joints).toEqual(expect.arrayContaining(named));
	});
});
